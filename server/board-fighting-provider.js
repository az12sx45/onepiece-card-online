'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createSelfHost, bounded, fingerprint, hash, OWN_ORIGIN, PREFIX, ENTRY_SHA } = require('./board-fighting-self-host');
const { createBoardFightingIceService } = require('./board-fighting-ice');
const FEATURE_NAMES = ['index.html','bootstrap.js','adapter.js','patcher.js','provider-contract.js','engine-session.js','zh-TW.json','display.json','roster.json'];
const PAINTED_ATLASES = Object.freeze([
  'attack-art/carrot.webp',
  'attack-art/corazon.webp',
  'attack-art/loki.webp',
  'attack-art/lucci-cp0.webp',
  'attack-art/luffy-newworld.webp',
  'attack-art/rocks.webp',
  'attack-art/sabo.webp',
  'attack-art/uta.webp',
  'attack-art/yamato.webp',
]);
const VIEWER_INPUT_MAX_BYTES = 2 * 1024 * 1024;
const PAINTED_SOURCE_MAX_BYTES = 64 * 1024;
const PAINTED_ATLAS_MAX_BYTES = 512 * 1024;
const PAINTED_BUNDLE_MAX_BYTES = 6 * 1024 * 1024;
const CACHE_TTL_MS = 60000, FAILURE_COOLDOWN_MS = 5000;
function check(value, code) { if (!value) throw new Error(code); }
function createProvider(options = {}) {
  check(!options.painted || options.signature || options.restoreOriginal, 'PAINTED_PACK');
  const paintedInputs = options.painted ? ['painted-attacks.js', ...PAINTED_ATLASES] : [];
  const featureNames = (options.signature||options.restoreOriginal) ? [FEATURE_NAMES[0], ...(options.opfa ? ['installed-content.json','installed-moves.json','installed-entry.mjs','installed-picker.mjs','opfa-select/roster.json','installed-net.mjs','ikemen-match.mjs','ikemen-web-match.mjs','ikemen-touch.mjs','combat-links.mjs','roster-art.mjs','historic-roster.json'] : []), 'signature-effects.js', ...paintedInputs, ...FEATURE_NAMES.slice(1)] : FEATURE_NAMES;
  function featureLimit(name) {
    if (PAINTED_ATLASES.includes(name)) return PAINTED_ATLAS_MAX_BYTES;
    if (name === 'painted-attacks.js') return PAINTED_SOURCE_MAX_BYTES;
    return VIEWER_INPUT_MAX_BYTES;
  }
  const featureRoot = options.featureRoot || path.join(__dirname, '../public/board-fighting');
  const host = createSelfHost(options);
  const legacy = (options.opfa||options.expansion||options.batch3||options.signature) ? createSelfHost(options.legacyOptions) : null
  const previous = (options.batch3||options.signature||options.restoreOriginal) ? createSelfHost({...options.batch1Options,expansion:true}) : null;
  const previous62=(options.signature||options.restoreOriginal) ? createSelfHost({...options.batch3Options,batch3:true}) : null;
  const roster61 = options.opfa ? createSelfHost({...options.opfaRoster61Options,opfaRoster61:true}) : null;
  const mixed = options.opfa ? createSelfHost({...options.opfaMixedOptions,opfaMixed:true}) : null;
  const update25 = options.opfa ? createSelfHost({...options.opfaU25Options,opfaU25:true}) : null;
  const update24 = options.opfa ? createSelfHost({...options.opfaU24Options,opfaU24:true}) : null;
  const update23 = options.opfa ? createSelfHost({...options.opfaU23Options,opfaU23:true}) : null;
  const update22 = options.opfa ? createSelfHost({...options.opfaU22Options,opfaU22:true}) : null;
  const previousOpfa = options.opfa ? createSelfHost({...options.opfaR44Options,opfaR44:true}) : null;
  const previousSignature = options.restoreOriginal ? createSelfHost({...options.signatureOptions,signature:true}) : null;
  const ice = options.iceService || createBoardFightingIceService(options.iceOptions);
  check(typeof ice.httpHandler === 'function', 'ICE_HANDLER');
  let cache = null, pending = null, retryAt = 0, mainPromise = null, featureCache = null;
  function local() {
    const pack = host.load();
    const statKey = pack.signature + ':' + fingerprint([...featureNames,'viewer-build.json','bootstrap.bundle.js'].map(n=>path.join(featureRoot,n)));
    if (featureCache?.statKey === statKey) return featureCache.value;
    const files = Object.fromEntries(featureNames.map(n => [n, bounded(path.join(featureRoot,n), featureLimit(n))]));
    const viewer = JSON.parse(bounded(path.join(featureRoot,'viewer-build.json'),65536));
    const bundle = bounded(path.join(featureRoot,'bootstrap.bundle.js'),options.painted?PAINTED_BUNDLE_MAX_BYTES:VIEWER_INPUT_MAX_BYTES);
    if(options.painted){
      check(Array.isArray(viewer.inputs)&&viewer.inputs.length===featureNames.length
        &&featureNames.every((name,index)=>viewer.inputs[index]===name),'OWNED_INPUT_ORDER');
      for(const atlas of PAINTED_ATLASES){
        const bytes=files[atlas];
        check(bytes.length>=20&&bytes.toString('ascii',0,4)==='RIFF'
          &&bytes.toString('ascii',8,12)==='WEBP'&&bytes.readUInt32LE(4)===bytes.length-8,'OWNED_WEBP');
      }
    }
    const crypto = require('node:crypto'), own = crypto.createHash('sha256');
    for (const name of featureNames) own.update(name+'\0').update(files[name]);
    check(viewer.schema === 1 && /^[a-f0-9]{64}$/.test(viewer.build) && own.digest('hex') === viewer.build && hash(bundle) === viewer.bundleSha256, 'OWNED_BUILD');
    const locale = JSON.parse(files['zh-TW.json']), displayText = files['display.json'].toString('utf8'), display = JSON.parse(displayText), roster = JSON.parse(files['roster.json']);
    check(roster.schema === 1 && roster.fighters?.length === pack.fighterCount && new Set(roster.fighters.map(f=>f.id)).size === pack.fighterCount && roster.fighters.every(f=>/^[A-Za-z0-9._:-]{1,128}$/.test(f.id) && typeof f.name === 'string' && f.name.length > 0 && f.name.length <= 80 && typeof f.title === 'string'), 'ROSTER');
    if(options.restoreOriginal)check(hash(files['roster.json'])===(options.opfa?'6a1f25be7d4c7804ac5f92fca6cac42461410b1c1318c381a8e649612f543a18':'adff5d79a47844bca0d03fdb4d4c8046dcd28feb7af36fa8cad8c099f725442b'),'ROSTER_PIN');
    if(options.signature)check(hash(files['roster.json'])==='d15226d72aad6e18c539dfd5afa8de166e0c71f1d1debf84c84a4a4f595d3e3f','ROSTER_PIN');
    if(options.batch3)check(hash(files['roster.json'])==='37a3e837eeb924260ba5966154a935b0548e9cef33641f0012707fb1e92d3e38','ROSTER_PIN');
    if(options.expansion)check(hash(files['roster.json'])==='ca1e5792d4f299ce694bec7af7c48f150a7d0f2f155154fda8f8335f1295250b','ROSTER_PIN');
    // Original source URL remains provenance. The self-hosted URL is different;
    // the independently pinned character body SHA must remain identical.
    check(roster.source?.sha256 === pack.rows.get(pack.config.modules.characters)?.sha256, 'ROSTER_BODY');
    check(Object.keys(locale).length === 953 && Object.keys(display).length >= 100, 'LOCALE');
    const value = { pack, files, viewer, locale, display, displayText, roster, signature: pack.signature+':'+viewer.build };
    featureCache = { statKey, value }; return value;
  }
  function invalid() { cache = null; retryAt = Date.now()+FAILURE_COOLDOWN_MS; }
  async function resolveProvider({ force = false } = {}) {
    let input;
    try { input = local(); } catch (error) { invalid(); throw error; }
    if (!force && cache && cache.signature === input.signature && Date.now()-cache.at < CACHE_TTL_MS) return cache.value;
    if (pending) return pending;
    pending = (async () => {
      if (!mainPromise) {
        const flight = host.readText(input.pack.rows.get(input.pack.config.entryPath));
        mainPromise = flight;
        void flight.catch(() => { if (mainPromise === flight) mainPromise = null; });
      }
      const source = await mainPromise;
      check(hash(source) === ENTRY_SHA, 'MAIN_BODY');
      const contractPath = path.join(featureRoot,'provider-contract.js');
      delete require.cache[require.resolve(contractPath)];
      const { inspectProviderContract } = require(contractPath);
      inspectProviderContract(source);
      const keys = [...source.matchAll(/"([^"\r\n]+)":\{fr:`((?:\\.|[^`])*)`,en:`((?:\\.|[^`])*)`\}/g)].map(m=>m[1]);
      check(keys.length === 953 && new Set(keys).size === keys.length && keys.every(k=>typeof input.locale[k] === 'string'), 'LOCALE_KEYS');
      const specs = [...new Set([...source.matchAll(/["'`](\.\/(?:app|scenes|online|characters|stage)[^"'`]*\.js)["'`]/g)].map(m=>m[1]))];
      for (const role of ['app','scenes','online','characters','stage']) {
        const found = specs.filter(s=>s.slice(2).startsWith(role+'-'));
        check(found.length === 1 && 'assets/'+found[0].slice(2) === input.pack.config.modules[role], 'MODULE_COHORT');
      }
      check(local().signature === input.signature, 'LOCAL_COHORT_CHANGED');
      const localeDigest = hash(JSON.stringify(input.locale)), displayDigest = hash(input.displayText), viewer = input.viewer;
      const prefix=input.pack.prefix;
      const modules = Object.fromEntries(Object.entries(input.pack.config.modules).map(([k,v])=>[k,OWN_ORIGIN+prefix+v]));
      const value = { protocol:1, available:true,
        version:`one-piexel-zh-v1:${ENTRY_SHA.slice(0,16)}.${localeDigest.slice(0,8)}.${displayDigest.slice(0,8)}.${viewer.build.slice(0,8)}`,
        viewerBuild:viewer.build, fighters:input.roster.fighters.map(({id,name,title})=>({id,name,title})),
        entry:OWN_ORIGIN+prefix+input.pack.config.entryPath, sha256:ENTRY_SHA,
        bytes:input.pack.rows.get(input.pack.config.entryPath).bytes, modules,
        localeKeys:keys.length, displayLabels:Object.keys(input.display).length,
        localeSha256:localeDigest, displaySha256:displayDigest, checkedAt:new Date().toISOString(),
        selfHost:{schema:1,pack:input.pack.config.pack,manifest:prefix+'manifest.json',manifestSha256:input.pack.config.manifestSha256} };
      cache = { at:Date.now(), signature:input.signature, value }; retryAt=0; return value;
    })().catch(error=>{ invalid(); throw error; }).finally(()=>{ pending=null; });
    return pending;
  }
  function getProviderSnapshot() {
    let input;
    try { input=local(); } catch { invalid(); return {protocol:1,available:false,code:'PROVIDER_UNAVAILABLE',retryAfterMs:FAILURE_COOLDOWN_MS}; }
    if (cache && cache.signature === input.signature && Date.now()-cache.at < CACHE_TTL_MS) return cache.value;
    cache=null;
    if (!pending && Date.now()<retryAt) return {protocol:1,available:false,code:'PROVIDER_UNAVAILABLE',retryAfterMs:Math.max(1,Math.min(FAILURE_COOLDOWN_MS,retryAt-Date.now()))};
    if (!pending) void resolveProvider().catch(()=>{});
    return {protocol:1,available:false,code:'PROVIDER_PENDING',retryAfterMs:500};
  }
  function registerProviderRoutes(app) {
    // Vendor rejection must happen before the broad owned static middleware.
    app.use('/board-fighting/vendor',(req,res)=>{
      const request=req.originalUrl||req.url;
      if(legacy&&typeof request==='string'&&request.startsWith(PREFIX))return legacy.gateway(req,res);
      if(previous&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-c401417ca10919ff/'))return previous.gateway(req,res);
      if(previous62&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-6945f204695781f6/'))return previous62.gateway(req,res);
      if(previousSignature&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-05f818462466d60b/'))return previousSignature.gateway(req,res);
      if(roster61&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-829f510252426c9f/'))return roster61.gateway(req,res);
      if(mixed&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-25f23d4e96471a19/'))return mixed.gateway(req,res);
      if(update25&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-5c0f360f10a83772/'))return update25.gateway(req,res);
      if(update24&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-bb205d4e8450fd64/'))return update24.gateway(req,res);
      if(update23&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-df04861983a083e8/'))return update23.gateway(req,res);
      if(update22&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-da7173153e701232/'))return update22.gateway(req,res);
      if(previousOpfa&&typeof request==='string'&&request.startsWith('/board-fighting/vendor/one-piexel-848d-694696f300817447/'))return previousOpfa.gateway(req,res);
      return host.gateway(req,res);
    });
    app.all('/board-fighting/ice',ice.httpHandler);
    app.use('/board-fighting/fighters',(_req,res)=>res.status(404).end());
    app.use('/board-fighting',(_req,res,next)=>{res.set('Access-Control-Allow-Origin','*');next();});
    app.use('/board-fighting',(options.express || require('express')).static(featureRoot,{index:'index.html',setHeaders(res){res.setHeader('Cache-Control','no-store');}}));
    const providerResponse = async (_req,res)=>{
      res.set('Cache-Control','no-store');res.set('Access-Control-Allow-Origin','*');
      try { res.json(await resolveProvider()); }
      catch { res.status(503).json({protocol:1,available:false,code:'PROVIDER_UNAVAILABLE'}); }
    };
    app.get('/api/board-fighting/provider',providerResponse);
    app.get('/board-fighting/previous-provider.json',providerResponse);
    getProviderSnapshot();
  }
  return { resolveProvider, getProviderSnapshot, registerProviderRoutes };
}
const defaultProvider = createProvider({ opfa:true, restoreOriginal:true, painted:true });
const { configureInstalledProvider } = require('./board-installed-content');
module.exports = { ...configureInstalledProvider(defaultProvider), createProvider };
