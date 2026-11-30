'use strict';

const { isIP } = require('node:net');

const MAX_BODY_BYTES = 64 * 1024;
const MAX_TIMEOUT_MS = 8000;
const MAX_CACHE_MS = 60000;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

function unavailable() {
  const error = new Error('ICE_UNAVAILABLE');
  error.code = 'ICE_UNAVAILABLE';
  return error;
}

function boundedOption(value, fallback, max) {
  return Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : fallback;
}

function validCredentialUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || /\s/.test(value) || CONTROL.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash ||
        url.pathname !== '/api/v1/turn/credentials' ||
        !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.metered\.live$/.test(url.hostname)) return null;
    // Reject raw dot segments, encoded paths and spelling that URL() normalizes.
    if (url.href !== value) return null;
    return url;
  } catch { return null; }
}

function validText(value, max) {
  return typeof value === 'string' && value.length > 0 && value.length <= max && !CONTROL.test(value);
}

function validIceUrl(value) {
  if (!validText(value, 2048) || /\s/.test(value)) return false;
  const match = /^(stun|stuns|turn|turns):([^/?#@]+)(?:\?transport=(udp|tcp))?$/.exec(value);
  if (!match || (match[3] && !match[1].startsWith('turn'))) return false;
  const authority = /^(\[[0-9a-fA-F:.]+\]|[A-Za-z0-9.-]+)(?::([0-9]{1,5}))?$/.exec(match[2]);
  if (!authority || (authority[2] && (Number(authority[2]) < 1 || Number(authority[2]) > 65535))) return false;
  const hostname = authority[1];
  if (hostname.startsWith('[')) return isIP(hostname.slice(1, -1)) === 6;
  return hostname.length <= 253 && hostname.split('.').every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

function normalizeIceServers(value) {
  // Metered's official GET returns the array directly. The wrapper is accepted
  // solely for injected provider adapters; it does not add or manufacture ICE.
  const rows = Array.isArray(value) ? value : value && typeof value === 'object' && value.iceServers;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 32) throw unavailable();
  let urlCount = 0, hasTURN = false;
  const result = rows.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        Object.keys(row).some(key => !['urls', 'username', 'credential'].includes(key))) throw unavailable();
    const urls = typeof row.urls === 'string' ? [row.urls] : row.urls;
    if (!Array.isArray(urls) || urls.length < 1 || urls.length > 8 ||
        !urls.every(validIceUrl) || (urlCount += urls.length) > 128) throw unavailable();
    const relay = urls.some(url => /^turns?:/.test(url));
    const hasUser = Object.hasOwn(row, 'username'), hasCredential = Object.hasOwn(row, 'credential');
    if (relay || hasUser || hasCredential) {
      if (!validText(row.username, 2048) || !validText(row.credential, 4096)) throw unavailable();
    }
    hasTURN ||= relay;
    const normalized = { urls: typeof row.urls === 'string' ? row.urls : [...urls] };
    if (hasUser || relay) normalized.username = row.username;
    if (hasCredential || relay) normalized.credential = row.credential;
    return normalized;
  });
  if (!hasTURN) throw unavailable();
  return result;
}

function cloneServers(rows) {
  return rows.map(row => ({ ...row, ...(Array.isArray(row.urls) ? { urls: [...row.urls] } : {}) }));
}

async function readBoundedJson(response, signal) {
  const declared = response.headers?.get('content-length');
  if (declared && (!/^[0-9]+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) throw unavailable();
  if (!response.body || typeof response.body.getReader !== 'function') throw unavailable();
  const reader = response.body.getReader();
  const cancel = () => { void Promise.resolve(reader.cancel()).catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      if (signal.aborted) throw unavailable();
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array) || (total += value.byteLength) > MAX_BODY_BYTES) throw unavailable();
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, total)));
  } finally {
    // Never await a hostile or broken stream's cancellation beyond our deadline.
    signal.removeEventListener('abort', cancel);
    cancel();
    try { reader.releaseLock(); } catch { /* An abort may still own a read. */ }
  }
}

function createBoardFightingIceService(options = {}) {
  const credentialUrl = options.credentialUrl ?? process.env.BOARD_FIGHTING_TURN_API_URL;
  const apiKey = options.apiKey ?? process.env.BOARD_FIGHTING_TURN_API_KEY;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const clock = options.now ?? Date.now;
  const endpoint = validCredentialUrl(credentialUrl);
  const configured = Boolean(endpoint && validText(apiKey, 4096) && !/\s/.test(apiKey) && typeof fetchImpl === 'function');
  const timeoutMs = Math.max(1, boundedOption(options.timeoutMs, MAX_TIMEOUT_MS, MAX_TIMEOUT_MS));
  const cacheTtlMs = boundedOption(options.cacheTtlMs, MAX_CACHE_MS, MAX_CACHE_MS);
  const failureCooldownMs = boundedOption(options.failureCooldownMs, 5000, MAX_CACHE_MS);
  let cache = null, pending = null, retryAt = 0, cacheTimer = null;

  function time() {
    const value = clock();
    return Number.isFinite(value) ? value : Date.now();
  }

  function clearCache() {
    cache = null;
    if (cacheTimer) clearTimeout(cacheTimer);
    cacheTimer = null;
  }

  function freshCache() {
    if (cache && time() >= cache.at && time() < cache.until) return cache;
    clearCache();
    return null;
  }

  async function fetchServers() {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => { controller.abort(); reject(unavailable()); }, timeoutMs);
    });
    const work = (async () => {
      const url = new URL(endpoint.href);
      url.searchParams.set('apiKey', apiKey);
      const response = await fetchImpl(url.href, {
        method: 'GET', redirect: 'error', credentials: 'omit', cache: 'no-store',
        headers: { Accept: 'application/json' }, signal: controller.signal
      });
      if (!response || response.status !== 200 || response.redirected ||
          (response.url && response.url !== url.href)) throw unavailable();
      return normalizeIceServers(await readBoundedJson(response, controller.signal));
    })();
    try { return await Promise.race([work, deadline]); }
    finally {
      clearTimeout(timer);
      // Also stop unread error/redirect/oversized responses, not only timeouts.
      controller.abort();
    }
  }

  function resolveIceServers() {
    if (!configured) return Promise.reject(unavailable());
    const current = freshCache();
    if (current) return Promise.resolve(cloneServers(current.servers));
    if (pending) return pending.then(cloneServers);
    if (time() < retryAt) return Promise.reject(unavailable());
    pending = (async () => {
      try {
        const servers = await fetchServers();
        clearCache();
        if (cacheTtlMs > 0) {
          const at = time();
          cache = { at, until: at + cacheTtlMs, servers };
          const saved = cache;
          cacheTimer = setTimeout(() => { if (cache === saved) clearCache(); }, cacheTtlMs);
          cacheTimer.unref?.();
        }
        retryAt = 0;
        return servers;
      } catch {
        clearCache();
        retryAt = time() + failureCooldownMs;
        // Do not attach the remote Error, response body or keyed URL as a cause.
        throw unavailable();
      } finally { pending = null; }
    })();
    return pending.then(cloneServers);
  }

  function getCapabilities() {
    const ready = Boolean(freshCache());
    return { configured, ready, hasTURN: ready };
  }

  async function httpHandler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    let body;
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      res.statusCode = 405;
      body = { iceServers: [], relayConfigured: false, code: 'METHOD_NOT_ALLOWED' };
    } else {
      try {
        body = { iceServers: await resolveIceServers(), relayConfigured: true };
        res.statusCode = 200;
      } catch {
        res.statusCode = 503;
        body = { iceServers: [], relayConfigured: false, code: 'ICE_UNAVAILABLE' };
      }
    }
    // req.query/req.body/req.url are intentionally never read or forwarded.
    res.end(JSON.stringify(body));
  }

  return { resolveIceServers, httpHandler, getCapabilities };
}

module.exports = { createBoardFightingIceService };
