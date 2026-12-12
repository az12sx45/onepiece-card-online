'use strict';

// Produce the complete OPFA catalog for the launcher's download transaction.
// Device routes match the viewer's existing same-origin URLs, including ZIP range reads.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { createReadStream } = require('node:fs');
const { pipeline } = require('node:stream/promises');
const { Readable, Transform } = require('node:stream');
const root = path.resolve(__dirname, '../..');
const feature = path.join(root, 'public/board-fighting');
const kit = require(path.join(feature, 'installed-content.json'));
const { openInstalledProvider, installedViewerHtml } = require('../../server/board-installed-content');

const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const mime = {'.js':'application/javascript','.wasm':'application/wasm','.json':'application/json',
  '.html':'text/html; charset=utf-8','.png':'image/png','.webp':'image/webp'};

async function digestFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

// CAS bodies become visible only after verifying all bytes. The version manifest
// is written last. Shared finished blobs remain reusable after an interrupted build.
async function storeBody(store, pin, size, source) {
  const target = path.join(store, 'blobs', 'sha256', pin.slice(0,2), pin);
  try {
    const stat = await fs.stat(target);
    if (stat.isFile() && stat.size === size && await digestFile(target) === pin) return;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await fs.mkdir(path.dirname(target), {recursive:true});
  const temp = target + '.' + crypto.randomUUID() + '.part';
  const handle = await fs.open(temp, 'wx');
  let length = 0;
  const hash = crypto.createHash('sha256');
  try {
    const check = new Transform({transform(chunk, enc, callback) {
      length += chunk.length;
      if (length > size) return callback(new Error('oversize body: ' + pin));
      hash.update(chunk);
      callback(null, chunk);
    }});
    try {
      const input = Buffer.isBuffer(source) ? Readable.from([source]) : createReadStream(source);
      await pipeline(input, check, handle.createWriteStream());
    } finally { await handle.close(); }
    if (length !== size || hash.digest('hex') !== pin) throw new Error('body mismatch: ' + pin);
    await fs.rename(temp, target);
  } finally { await fs.rm(temp, {force:true}); }
}

async function build(installation, runtime, vendorRoot, store) {
  const prefix = '/board-fighting/';
  const namespace = 'installed/' + kit.contentId + '/';
  const routes = new Map();
  const bodies = new Map();
  const runtimeFiles = Object.fromEntries([kit.archive.name,...Object.values(kit.files).map(([name]) => name)]
    .map(name => [name,path.join(runtime,name)]));
  const provider = await openInstalledProvider({installationRoot:installation,runtimeFiles,featureRoot:feature});
  const info = await provider.resolveProvider();
  const published = await readJson(path.join(root,'config/board-opfa-installed-public-readback-20261212.json'));
  if (published.version !== kit.version) throw new Error('published installation version mismatch');
  const verifiedMedia = new Map(published.objects.map(r => [r.sha256,r.bytes]));
  const mediaUsed = new Set();
  function add(name, data, bytes, pin) {
    if (!/^[a-f0-9]{64}$/.test(pin) || !Number.isSafeInteger(bytes) || bytes < 0 ||
        !/^[A-Za-z0-9._/-]+$/.test(name) || name.split('/').some(s => !s || s === '..' || s === '.'))
      throw new Error('invalid route: ' + name);
    const route = prefix + name;
    const row = {path:route,bytes,sha256:pin,contentType:mime[path.extname(name)] || 'application/octet-stream'};
    const old = routes.get(route);
    if (old && old.sha256 !== pin) throw new Error('ambiguous route: ' + name);
    routes.set(route,row);
    if (bodies.has(pin) && bodies.get(pin).bytes !== bytes) throw new Error('inconsistent length: ' + pin);
    if (!bodies.has(pin)) bodies.set(pin,{bytes,data});
  }
  function media(name,file,pin,bytes) {
    if (verifiedMedia.get(pin) !== bytes) throw new Error('unpublished or changed source: ' + name);
    mediaUsed.add(pin);
    add(namespace + name,file,bytes,pin);
  }
  async function buffer(name, bytes, expected) {
    const pin = sha(bytes);
    if (expected && expected !== pin) throw new Error('asset drift: ' + name);
    add(name,bytes,bytes.length,pin);
  }
  for (const [name,pin] of [[kit.archive.name,kit.archive.sha256],...Object.values(kit.files)]) {
    media(name,runtimeFiles[name],pin,(await fs.stat(runtimeFiles[name])).size);
  }
  const index = await readJson(runtimeFiles[kit.files.index[0]]);
  for (const [member,row] of Object.entries(index.files)) {
    if (row.base && !member.toLowerCase().endsWith('.dat')) continue;
    media('files/' + row.sha256,path.join(installation,member),row.sha256,row.bytes);
  }
  if (mediaUsed.size !== verifiedMedia.size) throw new Error('published installation not completely covered');
  await buffer('installed-provider.json',Buffer.from(JSON.stringify(info)));
  const html = installedViewerHtml(await fs.readFile(path.join(feature,'index.html'),'utf8'));
  await buffer('index.html',Buffer.from(html));
  const viewer = await readJson(path.join(feature,'viewer-build.json'));
  await buffer('bootstrap.bundle.js',await fs.readFile(path.join(feature,'bootstrap.bundle.js')),viewer.bundleSha256);
  const artRoot = path.join(feature,'opfa-select');
  const artCatalog = await fs.readFile(path.join(artRoot,'roster.json'));
  const art = JSON.parse(artCatalog);
  if (Object.keys(art).length !== info.fighters.length) throw new Error('selector roster count');
  await buffer('opfa-select/roster.json',artCatalog);
  await buffer('opfa-select/select.webp',await fs.readFile(path.join(artRoot,'select.webp')));
  for (const {id} of info.fighters) {
    if (!art[id]) throw new Error('missing original artwork: ' + id);
    for (const kind of ['face','art']) {
      const name = id + '-' + kind + '.png';
      await buffer('opfa-select/' + name,await fs.readFile(path.join(artRoot,name)),art[id][kind]);
    }
  }
  // CSS still references this backdrop before the OPFA-specific picker rule applies.
  const vendor = await readJson(path.join(root,'config/board-fighting-vendor-manifest.json'));
  const backdrop = vendor.files.find(r => r.path === 'stages/dressrosa.png');
  const backdropName = 'vendor/' + vendor.pack + '/' + backdrop.path;
  if (!html.includes(prefix + backdropName)) throw new Error('refresh CSS asset catalog');
  await buffer(backdropName,await fs.readFile(path.join(vendorRoot,backdrop.path)),backdrop.sha256);
  const catalog = {schema:1,gameId:'board',providerVersion:kit.version,viewerBuild:info.viewerBuild,
    contentId:kit.contentId,totalBytes:[...bodies.values()].reduce((sum,row) => sum + row.bytes,0),
    files:[...routes.values()].sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)};
  for (const [pin,{bytes,data}] of bodies) await storeBody(store,pin,bytes,data);
  const raw = Buffer.from(JSON.stringify(catalog) + '\n');
  const identity = sha(raw);
  const dir = path.join(store,'manifests');
  await fs.mkdir(dir,{recursive:true});
  const target = path.join(dir,identity + '.json');
  const temp = target + '.' + crypto.randomUUID() + '.part';
  try {
    await fs.writeFile(temp,raw,{flag:'wx'});
    await fs.rename(temp,target);
  } finally { await fs.rm(temp,{force:true}); }
  return {manifest:target,sha256:identity,routes:routes.size,objects:bodies.size,totalBytes:catalog.totalBytes};
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length !== 4) throw new Error('Usage: node build-device-install.cjs OPFA_ROOT RUNTIME VENDOR_FILES OUTPUT_STORE');
  build(...args.map(v => path.resolve(v))).then(result => console.log(JSON.stringify(result)))
    .catch(err => {console.error(err.message);process.exitCode = 1;});
}
module.exports = {build};
