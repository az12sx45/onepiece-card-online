'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const { Readable, Transform, pipeline } = require('node:stream');
const { promisify } = require('node:util');
const pump = promisify(pipeline);
const PACK = 'one-piexel-848d-7cc20484d6f219cc';
const MANIFEST_SHA = '2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731';
const CONFIG_SHA = 'd715b36a333f58b4bbc3561910afa85e5b738bbacdd14a8f011fe498d8a32de9';
const ENTRY_SHA = '848da602217fcf3637b7ee72ee34b17626348e85a9f362a50145cb605b5609fa';
const ASSET_SET = '7cc20484d6f219cc7059c90fb0478fece59c2f768cc9c2dba88860e9cc4128f9';
const OWN_ORIGIN = 'https://onepiece-card-online.onrender.com';
const PREFIX = '/board-fighting/vendor/' + PACK + '/';
const STORAGE_BASE = 'https://game-assets.rihdi.tw' + PREFIX;
const LEGACY = Object.freeze({pack:PACK, manifest:MANIFEST_SHA, config:CONFIG_SHA, assetSet:ASSET_SET, files:1161, bytes:54281708, fighters:53});
const EXPANSION = Object.freeze({"pack":"one-piexel-848d-c401417ca10919ff","manifest":"3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa","config":"388f33adda6ab1b73960136580c6092b7761e72b066ee3335fa38549df168e55","assetSet":"c401417ca10919ffbe23e54d779fa6f74b46932a2cf58806c3c17520094bdcb1","files":1179,"bytes":55299238,"fighters":56});
const FINAL_PACK=Object.freeze({"pack":"one-piexel-848d-6945f204695781f6","manifest":"6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d","config":"b66cf810677a9b0d81109105f982051a3aa661f642adc0b4283932d9bb04da36","assetSet":"6945f204695781f6b4fb50af83560b123f440991f7165762c44c4db5ea6f925c","files":1215,"bytes":56957903,"fighters":62});
const SIGNATURE_PACK=Object.freeze({"pack":"one-piexel-848d-05f818462466d60b","manifest":"14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4","config":"30156a49f7cb071bff355e457d3ad01852619c7f5ff93d2b43d12db4b48e387e","assetSet":"05f818462466d60bd6b88bc9b79c5b528741f7c2aba99f68956fe484602bbf41","files":1215,"bytes":56958610,"fighters":62});
const OPFA_U22_PACK = Object.freeze({"pack":"one-piexel-848d-da7173153e701232","manifest":"dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92","config":"e8f72c06a65da74edf93e7a231946dc1623678d6795f9cbcbae82708768b407c","assetSet":"da7173153e701232c9d4390175781da53e1deddfd68b7519275cc5ef345dc08f","files":1527,"bytes":84798431,"fighters":114});
const OPFA_U23_PACK = Object.freeze({"pack":"one-piexel-848d-df04861983a083e8","manifest":"c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba","config":"66f8f44fb72a42cc414694d156cc280a3be2740f892009098f8579a1f0273cb6","assetSet":"df04861983a083e8b362b5e4888b44f18181246dcc39adc17c413b19641c95b2","files":1527,"bytes":84807864,"fighters":114});
const OPFA_U24_PACK = Object.freeze({"pack":"one-piexel-848d-bb205d4e8450fd64","manifest":"09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a","config":"1eb7fd69d0d2870f922f65de2c5739295f8e4c9d1741021914b8e0240d251a2e","assetSet":"bb205d4e8450fd64eac5f8a1bdc07d5c61f6e6f7aa1596261baf69c1b21adbd4","files":1527,"bytes":84832450,"fighters":114});
const OPFA_U25_PACK = Object.freeze({"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","config":"8c2da51a3ae300fa22c1fd433f4f6194372cc99f4c83b06db83523e0be5609c4","assetSet":"5c0f360f10a8377294039196b2ef7f7bdacc48b2c68c7cdfcadbf99db412fc5b","files":1527,"bytes":85236471,"fighters":114});
const OPFA_MIXED_PACK = Object.freeze({"pack":"one-piexel-848d-25f23d4e96471a19","manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","config":"032fb903aeec803c99291fb2952a1c52f34b3a512d70a7ea2e4181e34552baa4","assetSet":"25f23d4e96471a19ac216de28bb8dbd6c6ff523cfe88f170833a955e7b4e0b6f","files":1527,"bytes":85242941,"fighters":114});
const OPFA_ROSTER61 = Object.freeze({"pack":"one-piexel-848d-829f510252426c9f","manifest":"a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a","config":"34c8b3de2ea1ffa70a2aea57e1a034a0da29d2c21ca87bb783df50d321f0419d","assetSet":"829f510252426c9f597a37066366b2fc2b45498369e892ab49e56ffe82a8e4af","files":1527,"bytes":85244043,"fighters":61});
const OPFA_PACK = Object.freeze({"pack":"one-piexel-848d-2545b83a4795923a","manifest":"e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1","config":"a8b6eaf7947474876899e24c0cce7e27a964e3bd672fdbcac1b43582851bcd48","assetSet":"2545b83a4795923a556545d7657a3a679dc74fee66312135d0c4f5942e769efa","files":1587,"bytes":89352168,"fighters":61});
const OPFA_R44_PACK = Object.freeze({"pack":"one-piexel-848d-694696f300817447","manifest":"585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60","config":"e24893ca1e5098701dad7e46336dacae60a5ac1744cbacbf64cfc52f6f94e7af","assetSet":"694696f3008174472517fe2699537daa23eecea4e29528d9b61e44007d5aa06b","files":1527,"bytes":84797394,"fighters":114});
// Additional archives remain available for resuming matches. Only these
// previously supported cohorts and the active roster may start a tournament.
const TOURNAMENT_PACKS = [EXPANSION, SIGNATURE_PACK, OPFA_U24_PACK, OPFA_U25_PACK, OPFA_MIXED_PACK, OPFA_ROSTER61, OPFA_PACK];
function acceptsTournamentRoster(provider) {
  if (!Array.isArray(provider?.fighters)) return false;
  if (provider.installedContent) {
    const kit = require('../public/board-fighting/installed-content.json');
    return provider.version === kit.version && provider.installedContent.indexSha256 === kit.files.index[1] &&
      provider.fighters.length === 61 && hash(JSON.stringify(provider.fighters)) === kit.rosterSha256;
  }
  if (provider.fighters.length === LEGACY.fighters) return true;
  return TOURNAMENT_PACKS.some(pin => pin.fighters === provider.fighters.length &&
    pin.pack === provider.selfHost?.pack && pin.manifest === provider.selfHost?.manifestSha256);
}
function packPin(options) { return options.opfaRoster61 ? OPFA_ROSTER61 : options.opfaMixed ? OPFA_MIXED_PACK : options.opfaU25 ? OPFA_U25_PACK : options.opfaU24 ? OPFA_U24_PACK : options.opfaU23 ? OPFA_U23_PACK : options.opfaU22 ? OPFA_U22_PACK : options.opfaR44 ? OPFA_R44_PACK : options.opfa ? OPFA_PACK : options.signature === true ? SIGNATURE_PACK : options.batch3 === true ? FINAL_PACK : options.expansion === true ? EXPANSION : LEGACY; }
function suffix(options) { return options.opfaRoster61 ? '-opfa-roster61' : options.opfaMixed ? '-opfa-mixed114' : options.opfaU25 ? '-opfa-u25' : options.opfaU24 ? '-opfa-u24' : options.opfaU23 ? '-opfa-u23' : options.opfaU22 ? '-opfa-u22' : options.opfaR44 ? '-opfa-r44' : options.opfa ? '-opfa' : options.signature ? '-signature' : options.batch3 ? '-batch3' : options.expansion ? '-batch1' : ''; }
function configFile(options) { return options.configPath || path.join(__dirname, '../config/board-fighting-pack'+suffix(options)+'.json'); }
function manifestFile(options) { return options.manifestPath || path.join(__dirname, '../config/board-fighting-vendor-manifest'+suffix(options)+'.json'); }
const MIME = { '.js': 'text/javascript', '.png': 'image/png', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' };
const HASH = /^[a-f0-9]{64}$/;
const IMMUTABLE = 'public, max-age=31536000, immutable, no-transform';
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
const exact = (o, required, optional = []) => o && typeof o === 'object' && !Array.isArray(o) && required.every(k => Object.hasOwn(o, k)) && Object.keys(o).every(k => required.includes(k) || optional.includes(k));
function check(v, code) { if (!v) throw Object.assign(new Error(code), { code }); }
function noLinks(file, seen = new Set()) {
  for (let p = path.resolve(file); ; p = path.dirname(p)) {
    if (seen.has(p)) break;
    const stat = fs.lstatSync(p,{throwIfNoEntry:false});
    if (stat) check(!stat.isSymbolicLink(), 'SOURCE_SYMLINK');
    seen.add(p);
    if (p === path.dirname(p)) break;
  }
}
function bounded(file, max) { noLinks(file); const stat = fs.statSync(file); check(stat.isFile() && stat.size > 0 && stat.size <= max, 'LOCAL_SIZE'); return fs.readFileSync(file); }
function fingerprint(files) { const seen = new Set(); return files.map(file => { noLinks(file,seen); const s = fs.statSync(file,{bigint:true}); check(s.isFile(),'LOCAL_FILE'); return [file,s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':'); }).join('|'); }
function safePath(p) { return typeof p === 'string' && /^[A-Za-z0-9_./-]+$/.test(p) && !p.startsWith('/') && p.split('/').every(s => s && s !== '.' && s !== '..'); }
function loadPack(options = {}) {
  const pin=packPin(options), prefix='/board-fighting/vendor/'+pin.pack+'/';
  const configPath=configFile(options), manifestPath=manifestFile(options);
  const configRaw = bounded(configPath, 65536), manifestRaw = bounded(manifestPath, 1024 * 1024);
  check(hash(configRaw) === pin.config && hash(manifestRaw) === pin.manifest, 'PACK_PIN');
  const config = JSON.parse(configRaw), manifest = JSON.parse(manifestRaw);
  check(exact(config, ['schema','pack','manifestSha256','entryPath','modules','engineEntrySha256','storagePrefix','assetSetSha256','originalEngineProviderVersion']), 'CONFIG_FIELDS');
  check(config.schema === 1 && config.pack === pin.pack && config.manifestSha256 === pin.manifest && config.engineEntrySha256 === ENTRY_SHA && config.assetSetSha256 === pin.assetSet && config.storagePrefix === prefix.slice(1), 'CONFIG_IDENTITY');
  check(exact(config.modules, ['app','scenes','online','characters','stage']), 'MODULES');
  check(exact(manifest, ['schema','pack','files']) && manifest.schema === 1 && manifest.pack === pin.pack && Array.isArray(manifest.files) && manifest.files.length === pin.files, 'MANIFEST_FIELDS');
  const rows = new Map(); let bytes = 0;
  for (const row of manifest.files) {
    check(exact(row, ['path','bytes','sha256','contentType'], ['version']) && safePath(row.path) && !rows.has(row.path), 'MANIFEST_ROW');
    check(Number.isSafeInteger(row.bytes) && row.bytes > 0 && row.bytes <= 256 * 1024 * 1024 && HASH.test(row.sha256) && MIME[path.posix.extname(row.path)] === row.contentType, 'MANIFEST_BOUNDS');
    check(row.version === undefined || /^[A-Za-z0-9_-]{1,64}$/.test(row.version), 'MANIFEST_VERSION');
    rows.set(row.path, Object.freeze(row)); bytes += row.bytes;
  }
  check(bytes === pin.bytes && rows.get(config.entryPath)?.sha256 === ENTRY_SHA && Object.values(config.modules).every(p => rows.has(p) && p.endsWith('.js')), 'PACK_COHORT');
  return { config, manifest, manifestRaw, rows, prefix, fighterCount:pin.fighters, configPath, manifestPath, signature: hash(configRaw) + ':' + hash(manifestRaw) };
}
function loopback(address) { return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'; }
function rangeFor(header, size, audio) {
  if (header === undefined) return null;
  check(audio && typeof header === 'string' && !header.includes(','), 'RANGE');
  const m = /^bytes=(\d*)-(\d*)$/.exec(header); check(m && (m[1] || m[2]), 'RANGE');
  let start, end;
  if (!m[1]) { const suffix = Number(m[2]); check(Number.isSafeInteger(suffix) && suffix > 0, 'RANGE'); start = Math.max(0, size - suffix); end = size - 1; }
  else { start = Number(m[1]); end = m[2] ? Number(m[2]) : size - 1; check(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start < size && end >= start, 'RANGE'); end = Math.min(end, size - 1); }
  return { start, end, bytes: end - start + 1, contentRange: `bytes ${start}-${end}/${size}` };
}
function headers(res) { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Access-Control-Expose-Headers', 'ETag, Content-Length, Content-Range, Accept-Ranges'); }
function jsonError(res, status, code) { if (res.headersSent) return res.destroy(); headers(res); res.statusCode = status; res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ available: false, code })); }
function createSelfHost(options = {}) {
  const localRoot = options.localFilesRoot ? path.resolve(options.localFilesRoot) : null;
  check(!localRoot || options.allowLocalTest === true, 'LOCAL_TEST_ONLY');
  const prefix='/board-fighting/vendor/'+packPin(options).pack+'/';
  const defaultStorage='https://game-assets.rihdi.tw'+prefix;
  let storageBase = defaultStorage;
  if (options.storageBase !== undefined) {
    check(options.allowLocalTest === true, 'STORAGE_OVERRIDE_TEST_ONLY');
    const u = new URL(options.storageBase); check(u.protocol === 'http:' && ['127.0.0.1','[::1]'].includes(u.hostname) && !u.username && !u.password && !u.search && !u.hash && u.pathname === prefix, 'STORAGE_OVERRIDE_LOOPBACK');
    storageBase = u.href;
  }
  const sourceTimeoutMs = options.sourceTimeoutMs || 15000;
  check(Number.isSafeInteger(sourceTimeoutMs) && sourceTimeoutMs >= 50 && sourceTimeoutMs <= 30000, 'TIMEOUT_BOUND');
  const onSourceError = options.onSourceError || (() => console.warn('[board-fighting-self-host] SOURCE_UNAVAILABLE'));
  let inflight = 0, packCache = null, legacyRows = null;
  function currentPack() {
    const signature = fingerprint([configFile(options),manifestFile(options)]);
    if (packCache?.signature === signature) return packCache.value;
    const value = loadPack(options); packCache = { signature, value }; return value;
  }
  function localFile(row) { const file = path.join(localRoot, ...row.path.split('/')); noLinks(file); check(file.startsWith(localRoot + path.sep), 'LOCAL_SCOPE'); return file; }
  async function source(row, method, range, signal) {
    if (localRoot) {
      const file = localFile(row), stat = fs.statSync(file); check(stat.isFile() && stat.size === row.bytes, 'SOURCE_SIZE');
      return { statusCode: range ? 206 : 200, headers: { 'content-length': String(range?.bytes ?? row.bytes), ...(range ? { 'content-range': range.contentRange } : {}) }, body: method === 'HEAD' ? Readable.from([]) : fs.createReadStream(file, range ? { start: range.start, end: range.end, signal } : { signal }) };
    }
    // Expansion paths with identical immutable body metadata reuse the legacy
    // storage key. The public pack path and its manifest stay independent.
    let sourceUrl=storageBase+row.path;
    if((options.opfaRoster61||options.opfaMixed||options.opfaU25||options.opfaU24||options.opfaU23||options.opfaU22||options.opfaR44||options.opfa||options.expansion||options.batch3||options.signature)&&storageBase===defaultStorage){
      legacyRows ||= loadPack().rows;
      const old=legacyRows.get(row.path);
      if(old?.sha256===row.sha256&&old.bytes===row.bytes&&old.contentType===row.contentType)sourceUrl=STORAGE_BASE+row.path;
      else sourceUrl='https://game-assets.rihdi.tw/desktop/blobs/sha256/'+row.sha256.slice(0,2)+'/'+row.sha256;
    }
    const u = new URL(sourceUrl);
    check(u.href === sourceUrl && !u.search && !u.username && !u.password, 'SOURCE_FIXED_URL');
    return new Promise((resolve, reject) => {
      const request = (u.protocol === 'https:' ? https : http).request(u, { method, signal, headers: { 'Accept-Encoding': 'identity', ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}) } }, response => resolve({ statusCode: response.statusCode, headers: response.headers, body: response }));
      request.setTimeout(sourceTimeoutMs, () => request.destroy(new Error('SOURCE_TIMEOUT')));
      request.once('error', reject); request.end();
    });
  }
  function validateSource(s, row, range) {
    const size = range?.bytes ?? row.bytes;
    check(s.statusCode === (range ? 206 : 200), 'SOURCE_STATUS');
    check(s.headers['content-length'] === String(size), 'SOURCE_LENGTH');
    check(!s.headers['content-encoding'] || s.headers['content-encoding'] === 'identity', 'SOURCE_ENCODING');
    if (range) check(s.headers['content-range'] === range.contentRange, 'SOURCE_RANGE');
    else check(s.headers['content-range'] === undefined, 'SOURCE_UNEXPECTED_RANGE');
  }
  function integrity(row, range) {
    let count = 0, tail = null; const digest = crypto.createHash('sha256'), expected = range?.bytes ?? row.bytes;
    return new Transform({ transform(chunk, _encoding, done) {
      count += chunk.length;
      if (count > expected) return done(new Error('SOURCE_SIZE'));
      if (range) return done(null, chunk); // Partial bytes rely on previously verified immutable storage + TLS, not a full-file hash.
      digest.update(chunk); if (tail) this.push(tail); tail = chunk; done();
    }, flush(done) {
      if (count !== expected || (!range && digest.digest('hex') !== row.sha256)) return done(new Error('SOURCE_INTEGRITY'));
      if (tail) this.push(tail); done();
    } });
  }
  async function readText(row) {
    check(row && row.path.endsWith('.js') && row.bytes <= 2 * 1024 * 1024, 'TEXT_BOUND');
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), sourceTimeoutMs);
    let s;
    try {
      s = await source(row, 'GET', null, controller.signal); validateSource(s, row, null);
      const chunks = []; let size = 0;
      for await (const chunk of s.body) { size += chunk.length; check(size <= row.bytes, 'TEXT_SIZE'); chunks.push(chunk); }
      const raw = Buffer.concat(chunks, size); check(size === row.bytes && hash(raw) === row.sha256, 'TEXT_INTEGRITY');
      return new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } finally { clearTimeout(timer); s?.body.destroy(); }
  }
  async function gateway(req, res) {
    headers(res);
    if (!['GET','HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); return jsonError(res, 405, 'METHOD_NOT_ALLOWED'); }
    if ((localRoot || storageBase !== defaultStorage) && !loopback(req.socket.remoteAddress)) return jsonError(res, 403, 'LOCAL_TEST_ONLY');
    const raw = req.originalUrl || req.url;
    if (typeof raw !== 'string' || !raw.startsWith('/') || raw.includes('%') || raw.includes('\\') || raw.includes('#') || raw.includes('@')) return jsonError(res, 400, 'PATH_REJECTED');
    const [pathname, query, extra] = raw.split('?');
    if (extra !== undefined || !pathname.startsWith(prefix)) return jsonError(res, 404, 'NOT_FOUND');
    const relative = pathname.slice(prefix.length);
    if (!safePath(relative)) return jsonError(res, 400, 'PATH_REJECTED');
    let pack;
    try { pack = currentPack(); } catch { return jsonError(res, 503, 'PACK_UNAVAILABLE'); }
    const isManifest = relative === 'manifest.json', row = isManifest ? { path: relative, bytes: pack.manifestRaw.length, sha256: pack.config.manifestSha256, contentType: 'application/json' } : pack.rows.get(relative);
    if (!row) return jsonError(res, 404, 'NOT_FOUND');
    if (query !== undefined && (!row.version || query !== 'v=' + row.version)) return jsonError(res, 400, 'QUERY_REJECTED');
    let range;
    try { range = rangeFor(req.headers.range, row.bytes, row.contentType.startsWith('audio/')); }
    catch { res.setHeader('Content-Range', `bytes */${row.bytes}`); return jsonError(res, 416, 'RANGE_NOT_SATISFIABLE'); }
    const setEntity = () => {
      res.statusCode = range ? 206 : 200; res.setHeader('Content-Type', row.contentType); res.setHeader('ETag', '"' + row.sha256 + '"'); res.setHeader('Cache-Control', IMMUTABLE);
      res.setHeader('Content-Length', range?.bytes ?? row.bytes); if (row.contentType.startsWith('audio/')) res.setHeader('Accept-Ranges', 'bytes');
      if (range) res.setHeader('Content-Range', range.contentRange);
    };
    if (isManifest) { setEntity(); return res.end(req.method === 'HEAD' ? undefined : pack.manifestRaw); }
    if (inflight >= 64) return jsonError(res, 503, 'SOURCE_BUSY');
    inflight++;
    const controller = new AbortController(), abort = () => controller.abort(); res.once('close', abort);
    const timer = setTimeout(abort, 120000); let s;
    try {
      s = await source(row, req.method, range, controller.signal); validateSource(s, row, range); setEntity();
      if (req.method === 'HEAD') { s.body.destroy(); res.end(); }
      else await pump(s.body, integrity(row, range), res);
    } catch {
      s?.body.destroy(); onSourceError('SOURCE_UNAVAILABLE');
      if (res.destroyed) return;
      if (!res.headersSent) { res.removeHeader('Content-Length'); res.removeHeader('Content-Range'); res.removeHeader('ETag'); jsonError(res, 502, 'SOURCE_UNAVAILABLE'); }
      else res.destroy();
    } finally { inflight--; clearTimeout(timer); res.removeListener('close', abort); controller.abort(); }
  }
  async function ice(req, res) {
    headers(res); res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json');
    if (req.method !== 'GET') { res.statusCode = 405; res.setHeader('Allow','GET'); return res.end(JSON.stringify({ available:false, code:'METHOD_NOT_ALLOWED', iceServers:[], relayConfigured:false })); }
    let timer;
    try {
      check(options.iceServers !== undefined || typeof options.getIceServersFn === 'function', 'ICE_UNAVAILABLE');
      const value = await Promise.race([Promise.resolve(typeof options.getIceServersFn === 'function' ? options.getIceServersFn() : options.iceServers), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('ICE_TIMEOUT')), 2000); })]);
      check(Array.isArray(value) && value.length > 0 && value.length <= 16, 'ICE_UNAVAILABLE');
      const servers = value.map(v => { check(exact(v, ['urls'], ['username','credential']) && ['username','credential'].every(k=>!Object.hasOwn(v,k)||(typeof v[k]==='string'&&v[k].length<=2048&&!/[\x00-\x1f\x7f]/.test(v[k]))), 'ICE_SCHEMA'); const urls = Array.isArray(v.urls) ? v.urls : [v.urls]; check(urls.length > 0 && urls.length <= 8 && urls.every(u => typeof u === 'string' && u.length <= 512 && /^(?:stun|stuns|turn|turns):[^\s@]+$/.test(u)), 'ICE_URL'); return { ...v, urls: Array.isArray(v.urls) ? [...urls] : v.urls }; });
      const relayConfigured = servers.some(s => (Array.isArray(s.urls) ? s.urls : [s.urls]).some(u => /^turns?:/.test(u)));
      res.end(JSON.stringify({ iceServers: servers, available: true, relayConfigured }));
    } catch { res.statusCode = 503; res.end(JSON.stringify({ iceServers: [], available: false, code:'ICE_UNAVAILABLE', relayConfigured: false })); }
    finally { clearTimeout(timer); }
  }
  return { gateway, ice, readText, load: currentPack };
}
module.exports = { createSelfHost, loadPack, acceptsTournamentRoster, rangeFor, bounded, noLinks, fingerprint, hash, PACK, MANIFEST_SHA, CONFIG_SHA, ENTRY_SHA, OWN_ORIGIN, PREFIX, STORAGE_BASE, IMMUTABLE };
