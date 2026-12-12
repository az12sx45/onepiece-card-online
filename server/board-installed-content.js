'use strict';
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const {createGzip} = require('node:zlib');
const {pipeline} = require('node:stream/promises');
const {openPublishedInstallation} = require('./board-installed-storage');
const kit = require('../public/board-fighting/installed-content.json');

async function checkFile(file, expectedHash, expectedBytes) {
  const handle = await fsp.open(file,'r');
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || (expectedBytes !== undefined && expectedBytes !== stat.size)) throw Error('installed_file_size');
    const hash = crypto.createHash('sha256');
    for await (const part of handle.createReadStream({autoClose:false})) hash.update(part);
    if (hash.digest('hex') !== expectedHash) throw Error('installed_file_digest');
    return {file,sha256:expectedHash,bytes:stat.size,mtimeMs:stat.mtimeMs};
  } finally {await handle.close();}
}

function installedViewerHtml(html) {
  const directive = "script-src 'self' https://onepiece-card-online.onrender.com/board-fighting/";
  if (html.split(directive).length !== 2) throw Error('installed_viewer_csp_mismatch');
  return html.replace(directive, directive.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'"));
}

async function openInstalledProvider({installationRoot, runtimeFiles, featureRoot, publicReceipt, fetchObject}) {
  const storage = publicReceipt ? await openPublishedInstallation(publicReceipt, fetchObject) : null;
  const root = storage ? null : await fsp.realpath(installationRoot);
  const entries = new Map();
  const compressible = new Set([kit.files.core[0], kit.files.online[0], kit.files.index[0]]);
  const add = async (name, sha, bytes) => {
    const record = storage ? storage.descriptor(sha, bytes) : await checkFile(runtimeFiles[name],sha,bytes);
    entries.set(name,record);
  };
  await add(kit.archive.name,kit.archive.sha256,kit.archive.bytes);
  for (const [name,sha] of Object.values(kit.files)) await add(name,sha);
  const readJson = async file=>JSON.parse(await fsp.readFile(file,'utf8'));
  const loadIndex = row => storage ? storage.readIndex(row) : readJson(row.file);
  const [index, catalog] = await Promise.all([kit.files.index, kit.files.roster].map(([name]) => loadIndex(entries.get(name))));
  const all = await readJson(path.join(featureRoot,'roster.json'));
  const fighters = all.fighters.filter(f=>f.id.startsWith('opfa-')).map(({id,name,title})=>({id,name,title}));
  const ids = new Set(catalog.fighters.filter(f=>!f.variantOf).map(f=>f.id));
  if (ids.size !== 61 || fighters.length !== 61 || fighters.some(f=>!ids.has(f.id)) ||
      crypto.createHash('sha256').update(JSON.stringify(fighters)).digest('hex') !== kit.rosterSha256)
    throw Error('installed_roster_mismatch');
  for (const [name, row] of Object.entries(index.files)) {
    // The selector reads original movelists before the match archive is mounted.
    if (row.base && !name.toLowerCase().endsWith('.dat')) continue;
    const key='files/'+row.sha256;
    if (row.bytes >= 4096 && /\.(sff|snd|cns|cmd|air|def)$/i.test(name)) compressible.add(key);
    if (storage) {
      entries.set(key, storage.descriptor(row.sha256, row.bytes));
      continue;
    }
    const file = await fsp.realpath(path.resolve(root,name));
    const relative = path.relative(root,file);
    if (!relative || relative === '..' || relative.startsWith('..'+path.sep) || path.isAbsolute(relative)) throw Error('installed_file_outside_root');
    if (!entries.has(key)) entries.set(key,await checkFile(file,row.sha256,row.bytes));
  }
  storage?.finish();
  const viewer = await readJson(path.join(featureRoot,'viewer-build.json'));
  await checkFile(path.join(featureRoot,'bootstrap.bundle.js'),viewer.bundleSha256);
  const info = {protocol:1,available:true,version:kit.version,viewerBuild:viewer.build,fighters,
    installedContent:{indexSha256:kit.files.index[1],rosterSha256:kit.rosterSha256,modes:['versusCpu','cpuVsCpu','online','local']}};
  const mountPath='/board-fighting/installed/'+kit.contentId;
  const html = await fsp.readFile(path.join(featureRoot,'index.html'),'utf8');
  // Only an explicitly registered source-content provider serves this document.
  // The hosted legacy viewer and additional native CSP policies keep their own restrictions.
  const installedHtml = installedViewerHtml(html);
  function registerProviderRoutes(app) {
    app.get('/board-fighting/index.html',(_req,res)=>res.set('Cache-Control','no-store').type('html').send(installedHtml));
    app.get(['/api/board-fighting/provider','/board-fighting/installed-provider.json'],(_req,res)=>res.set({'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}).json(info));
    app.use(mountPath,async (req,res)=>{
      const key=req.url.slice(1);
      const item=entries.get(key);
      if (!['GET','HEAD'].includes(req.method)) return res.set('Allow','GET, HEAD').sendStatus(405);
      if (!item) return res.sendStatus(404);
      let handle;
      try {
        if (!storage) {
          handle=await fsp.open(item.file,'r');
          const stat=await handle.stat();
          if(stat.size!==item.bytes||stat.mtimeMs!==item.mtimeMs)return res.sendStatus(409);
        }
        const tag='"'+item.sha256+'"';
        res.set({'ETag':tag,'X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Cache-Control':'public, max-age=31536000, immutable','Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'ETag, Accept-Ranges, Content-Range'});
        res.type(key.endsWith('.wasm')?'application/wasm':key.endsWith('.js')?'application/javascript':key.endsWith('.json')?'application/json':'application/octet-stream');
        let first=0,last=item.bytes-1;
        if(req.headers.range && (!req.headers['if-range']||req.headers['if-range']===tag)){
          const parts=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
          if(!parts || !parts[1]&&!parts[2])return res.set('Content-Range','bytes */'+item.bytes).sendStatus(416);
          first=parts[1]?Number(parts[1]):Math.max(0,item.bytes-Number(parts[2]));
          last=parts[1]&&parts[2]?Math.min(Number(parts[2]),last):last;
          if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first>last||first>=item.bytes)
            return res.set('Content-Range','bytes */'+item.bytes).sendStatus(416);
          res.status(206).set('Content-Range','bytes '+first+'-'+last+'/'+item.bytes);
        }
        const canCompress = compressible.has(key);
        if (canCompress) res.vary('Accept-Encoding');
        const gzip = canCompress && !req.headers.range && req.acceptsEncodings('gzip','identity') === 'gzip';
        if (gzip) res.set({'Content-Encoding':'gzip', 'ETag':'W/'+tag});
        else res.set('Content-Length',String(last-first+1));
        if(storage) {
          await storage.send(item, req, res, res.statusCode===206 ? {first,last} : null, gzip);
          return;
        }
        if(req.method==='HEAD'||!item.bytes)return res.end();
        const input=handle.createReadStream({start:first,end:last,autoClose:false});
        if (gzip) await pipeline(input,createGzip({level:1}),res);
        else await pipeline(input,res);
      }catch(error){
        if(!res.headersSent && !res.destroyed) {
          res.removeHeader('Content-Encoding'); res.removeHeader('Content-Range'); res.removeHeader('Content-Length'); res.removeHeader('ETag');
          res.status(503).set('Cache-Control','no-store').end();
        } else if (!res.destroyed) res.destroy();
      }
      finally {if(handle)await handle.close();}
    });
  }
  return {resolveProvider:async()=>info,getProviderSnapshot:()=>info,registerProviderRoutes};
}
// The normal Board server owns both the capability advertised to the lobby
// and the HTTP resources used by the match. One verified installation supplies both.
function configureInstalledProvider(previous, env = process.env) {
  const publicReceipt = env.BOARD_OPFA_PUBLIC_RECEIPT;
  if (!publicReceipt && !env.BOARD_OPFA_INSTALLATION && !env.BOARD_OPFA_RUNTIME) return previous;
  if (publicReceipt && (env.BOARD_OPFA_INSTALLATION || env.BOARD_OPFA_RUNTIME)) throw Error('ambiguous_opfa_installation');
  if (!publicReceipt && (!env.BOARD_OPFA_INSTALLATION || !env.BOARD_OPFA_RUNTIME)) throw Error('incomplete_opfa_installation');
  const runtimeRoot = env.BOARD_OPFA_RUNTIME;
  const featureRoot = path.join(__dirname,'../public/board-fighting');
  const names = [kit.archive.name, ...Object.values(kit.files).map(([name]) => name)];
  const runtimeFiles = publicReceipt ? null : Object.fromEntries(names.map(name => [name, path.join(runtimeRoot, name)]));
  let current, failed = false;
  const ready = openInstalledProvider({installationRoot:env.BOARD_OPFA_INSTALLATION, runtimeFiles, featureRoot, publicReceipt})
    .then(provider => { current = provider; })
    .catch(error => { failed = true; console.error('OPFA installation could not be loaded:', error.message); });
  function getProviderSnapshot() {
    return current ? current.getProviderSnapshot() : { protocol:1, available:false,
      code:failed ? 'PROVIDER_UNAVAILABLE' : 'PROVIDER_PENDING', retryAfterMs:500 };
  }
  function registerProviderRoutes(app) {
    const original = require('express').Router();
    const mounted = ready.then(() => { if (current) current.registerProviderRoutes(original); });
    app.use((req,res,next) => {
      if (!(req.path === '/api/board-fighting/provider' || req.path === '/board-fighting/index.html' || req.path === '/board-fighting/installed-provider.json' ||
            req.path.startsWith('/board-fighting/installed/'))) return next();
      mounted.then(() => {
        if (!current) return res.status(503).set('Cache-Control','no-store').json(getProviderSnapshot());
        original(req,res,next);
      }).catch(next);
    });
    previous.registerProviderRoutes(app);
  }
  return {resolveProvider:async () => { await ready; return getProviderSnapshot(); },
    getProviderSnapshot,registerProviderRoutes};
}
module.exports={openInstalledProvider,configureInstalledProvider,installedViewerHtml};
