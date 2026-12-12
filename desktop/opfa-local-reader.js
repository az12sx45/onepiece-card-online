'use strict';

const crypto = require('node:crypto');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');

const digest = /^[a-f0-9]{64}$/;
const resource = /^\/board-fighting\/(?:[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/;
const mime = /^[a-zA-Z0-9!#$%&^_.+-]+\/[a-zA-Z0-9!#$%&^_.+-]+(?:; charset=utf-8)?$/i;
const required = ['index.html', 'installed-provider.json', 'bootstrap.bundle.js'];

function manifestFor(raw, trustedSha256) {
  if (!Buffer.isBuffer(raw) || !digest.test(trustedSha256) || raw.length > 8 * 1024 * 1024 ||
      crypto.createHash('sha256').update(raw).digest('hex') !== trustedSha256) throw new Error('offline_manifest_integrity');
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  if (data.schema !== 1 || data.gameId !== 'board' || typeof data.viewerBuild !== 'string' || !digest.test(data.viewerBuild) ||
      typeof data.contentId !== 'string' || !digest.test(data.contentId) || typeof data.providerVersion !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:+-]{0,127}$/.test(data.providerVersion) ||
      !Array.isArray(data.files) || data.files.length > 20000) throw new Error('offline_manifest_identity');
  const files = new Map(), objects = new Map();
  let sum = 0;
  for (const row of data.files) {
    if (typeof row.path !== 'string' || !resource.test(row.path) || files.has(row.path) ||
        !Number.isSafeInteger(row.bytes) || row.bytes < 1 || typeof row.sha256 !== 'string' || !digest.test(row.sha256) ||
        typeof row.contentType !== 'string' || !mime.test(row.contentType)) throw new Error('offline_manifest_resource');
    if (objects.has(row.sha256)) {
      if (objects.get(row.sha256) !== row.bytes) throw new Error('offline_manifest_alias');
    } else {
      sum += row.bytes;
      if (!Number.isSafeInteger(sum)) throw new Error('offline_manifest_size');
      objects.set(row.sha256, row.bytes);
    }
    files.set(row.path, Object.freeze({ bytes: row.bytes, sha256: row.sha256, contentType: row.contentType }));
  }
  if (sum !== data.totalBytes || required.some(name => !files.has('/board-fighting/' + name))) {
    throw new Error('offline_manifest_incomplete');
  }
  return { files, objects, identity: Object.freeze({
    providerVersion: data.providerVersion, viewerBuild: data.viewerBuild, contentId: data.contentId, totalBytes: sum
  }) };
}

function interval(value, size) {
  const fields = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!fields || (!fields[1] && !fields[2]) || fields.slice(1).some(part => part && !Number.isSafeInteger(Number(part)))) return null;
  const start = fields[1] ? Number(fields[1]) : Math.max(0, size - Number(fields[2]));
  const end = fields[1] && fields[2] ? Math.min(size - 1, Number(fields[2])) : size - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < size
    ? { start, end } : null;
}

function fingerprint(stat) {
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(':');
}

async function openOfflinePack(raw, trustedSha256, cacheRoot) {
  const { files, objects, identity } = manifestFor(raw, trustedSha256);
  const root = path.resolve(cacheRoot);
  const objectPath = hash => path.join(root, 'blobs', 'sha256', hash.slice(0, 2), hash);
  const verified = new Map();
  async function openObject(hash) {
    const file = objectPath(hash);
    const resolved = await fsp.realpath(file);
    if (resolved !== file || !(await fsp.lstat(file)).isFile()) throw new Error('offline_blob_path');
    return fsp.open(file, 'r');
  }
  for (const [hash, count] of objects) {
    const f = await openObject(hash);
    try {
      const before = await f.stat({ bigint: true });
      if (!before.isFile() || before.size !== BigInt(count)) throw new Error('offline_blob_size');
      const h = crypto.createHash('sha256');
      for await (const bytes of f.createReadStream({ autoClose: false })) h.update(bytes);
      const stamp = fingerprint(before);
      if (h.digest('hex') !== hash || stamp !== fingerprint(await f.stat({ bigint: true }))) {
        throw new Error('offline_blob_integrity');
      }
      verified.set(hash, stamp);
    } finally {
      await f.close();
    }
  }

  async function serve(method, key, incoming = new Headers()) {
    const empty = (status, headers) => new Response(null, { status, headers });
    if (method !== 'GET' && method !== 'HEAD') return empty(405, { Allow: 'GET, HEAD' });
    const row = files.get(key);
    if (!row) return empty(404);
    const f = await openObject(row.sha256).catch(() => null);
    if (!f) return empty(503);
    let streaming = false;
    try {
      const stat = await f.stat({ bigint: true });
      if (!stat.isFile() || fingerprint(stat) !== verified.get(row.sha256)) return empty(503);
      const tag = '"' + row.sha256 + '"';
      const headers = new Headers({
        'Content-Type': row.contentType, 'Accept-Ranges': 'bytes', ETag: tag,
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
      });
      const range = incoming.get('Range'), ifRange = incoming.get('If-Range');
      let selected = { start: 0, end: row.bytes - 1 }, status = 200;
      if (range && (!ifRange || ifRange === tag)) {
        selected = interval(range, row.bytes);
        if (!selected) {
          headers.set('Content-Range', 'bytes */' + row.bytes);
          return empty(416, headers);
        }
        status = 206;
        headers.set('Content-Range', 'bytes ' + selected.start + '-' + selected.end + '/' + row.bytes);
      }
      headers.set('Content-Length', String(selected.end - selected.start + 1));
      if (method === 'HEAD') return empty(status, headers);
      const stream = f.createReadStream({ ...selected, autoClose: true });
      streaming = true;
      return new Response(Readable.toWeb(stream), { status, headers });
    } finally {
      if (!streaming) await f.close();
    }
  }

  return { identity, serve };
}

module.exports = { manifestFor, openOfflinePack };
