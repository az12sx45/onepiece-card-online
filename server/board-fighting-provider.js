'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { inspectProviderContract } = require('../public/board-fighting/provider-contract');
const ORIGIN = 'https://www.one-piexel.gg';
const FEATURE_ROOT = path.join(__dirname, '..', 'public', 'board-fighting');
let cache = null;
let pending = null;
let retryAt = 0;
const CACHE_TTL_MS = 60000;
const FAILURE_COOLDOWN_MS = 5000;
const checkedRosters = new Map();
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
async function textAt(url) {
  const parsed = new URL(url);
  if (parsed.origin !== ORIGIN || !['/', '/assets/'].some(prefix => prefix === '/' ? parsed.pathname === '/' : parsed.pathname.startsWith(prefix))) throw new Error('Provider URL rejected');
  const response = await fetch(parsed, { signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (!response.ok) throw new Error('格鬥來源暫時無法載入');
  const text = await response.text();
  if (Buffer.byteLength(text) > 2 * 1024 * 1024) throw new Error('格鬥來源大小超出限制');
  return text;
}
async function resolveProvider({ force = false } = {}) {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;
  if (pending) return pending;
  pending = (async () => {
    const html = await textAt(ORIGIN + '/');
    const entryPath = html.match(/src=["']([^"']*\/assets\/index-[^"']+\.js)["']/)?.[1];
    if (!entryPath) throw new Error('格鬥來源入口已變更');
    const entry = new URL(entryPath, ORIGIN).href;
    const source = await textAt(entry);
    inspectProviderContract(source);
    const keys = [...source.matchAll(/"([^"\r\n]+)":\{fr:`((?:\\.|[^`])*)`,en:`((?:\\.|[^`])*)`\}/g)].map(m => m[1]);
    const locale = JSON.parse(fs.readFileSync(path.join(FEATURE_ROOT, 'zh-TW.json'), 'utf8'));
    const displayText = fs.readFileSync(path.join(FEATURE_ROOT, 'display.json'), 'utf8');
    const display = JSON.parse(displayText);
    const roster = JSON.parse(fs.readFileSync(path.join(FEATURE_ROOT, 'roster.json'), 'utf8'));
    if (roster.schema !== 1 || roster.fighters?.length !== 53 || new Set(roster.fighters.map(f => f.id)).size !== 53 || roster.fighters.some(f => !/^[A-Za-z0-9._:-]{1,128}$/.test(f.id) || typeof f.name !== 'string' || !f.name || f.name.length > 80)) throw new Error('格鬥抽角名單需要更新');
    const viewer = JSON.parse(fs.readFileSync(path.join(FEATURE_ROOT, 'viewer-build.json'), 'utf8'));
    if (viewer.schema !== 1 || !/^[a-f0-9]{64}$/.test(viewer.build)) throw new Error('格鬥接入版本尚未建置');
    const ownDigest = crypto.createHash('sha256');
    for (const name of ['index.html','bootstrap.js','adapter.js','patcher.js','provider-contract.js','engine-session.js','zh-TW.json','display.json','roster.json']) ownDigest.update(name+'\0').update(fs.readFileSync(path.join(FEATURE_ROOT,name)));
    if (ownDigest.digest('hex') !== viewer.build || hash(fs.readFileSync(path.join(FEATURE_ROOT,'bootstrap.bundle.js'))) !== viewer.bundleSha256) throw new Error('格鬥接入檔案需要重新建置');
    if (keys.length !== new Set(keys).size || keys.length !== Object.keys(locale).length || keys.some(key => typeof locale[key] !== 'string')) throw new Error('繁體中文資料需要更新');
    if (Object.keys(display).length < 100) throw new Error('角色與招式翻譯尚未齊備');
    const dependencies = [...new Set([...source.matchAll(/["'`](\.\/(?:app|scenes|online|characters|stage)[^"'`]*\.js)["'`]/g)].map(m => new URL(m[1], entry).href))];
    const modules = {};
    for (const role of ['app', 'scenes', 'online', 'characters', 'stage']) {
      const matches = dependencies.filter(url => new URL(url).pathname.split('/').pop().startsWith(role + '-'));
      if (matches.length !== 1) throw new Error('格鬥模組介面需要更新');
      modules[role] = matches[0];
    }
    if (modules.characters !== roster.source.url) throw new Error('原作角色名單已更新，抽角暫停開放');
    if (!checkedRosters.has(modules.characters)) checkedRosters.set(modules.characters,hash(await textAt(modules.characters)));
    if (checkedRosters.get(modules.characters) !== roster.source.sha256) throw new Error('原作角色資料需要重新核對');
    const digest = hash(source);
    const localeDigest = hash(JSON.stringify(locale));
    const displayDigest = hash(displayText);
    const value = { protocol: 1, available: true, version: `one-piexel-zh-v1:${digest.slice(0,16)}.${localeDigest.slice(0,8)}.${displayDigest.slice(0,8)}.${viewer.build.slice(0,8)}`, viewerBuild: viewer.build, fighters: roster.fighters.map(({id,name,title})=>({id,name,title})), entry, sha256: digest, bytes: Buffer.byteLength(source), modules, localeKeys: keys.length, displayLabels: Object.keys(display).length, localeSha256: localeDigest, displaySha256: displayDigest, checkedAt: new Date().toISOString() };
    cache = { at: Date.now(), value };
    retryAt = 0;
    return value;
  })().catch(error => {
    retryAt = Date.now() + FAILURE_COOLDOWN_MS;
    throw error;
  }).finally(() => { pending = null; });
  return pending;
}
function getProviderSnapshot() {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.value;
  if (!pending && now < retryAt) return { protocol: 1, available: false, code: 'PROVIDER_UNAVAILABLE', retryAfterMs: Math.min(FAILURE_COOLDOWN_MS, Math.max(1, retryAt - now)) };
  // Reuse the resolver's single flight and cache; never expose expired metadata
  // or wait for the upstream fetch from the native runtime capability route.
  if (!pending) void resolveProvider().catch(() => {});
  return { protocol: 1, available: false, code: 'PROVIDER_PENDING', retryAfterMs: 500 };
}
function registerProviderRoutes(app) {
  // Only anonymous viewer resources are shareable. No Voyage API, account,
  // cookie or saved-state route receives this policy.
  app.use('/board-fighting', (_request,response,next) => {response.set('Access-Control-Allow-Origin','*');next();});
  app.use('/board-fighting', require('express').static(FEATURE_ROOT,{index:'index.html',setHeaders(response){response.setHeader('Cache-Control','no-store');}}));
  app.get('/api/board-fighting/provider', async (_request, response) => {
    response.set('Cache-Control', 'no-store');
    response.set('Access-Control-Allow-Origin','*');
    try { response.json(await resolveProvider()); }
    catch (error) { response.status(503).json({ protocol:1, available:false, code:'PROVIDER_UNAVAILABLE', message:String(error.message).slice(0,180) }); }
  });
  getProviderSnapshot();
}
module.exports = { resolveProvider, getProviderSnapshot, registerProviderRoutes };
