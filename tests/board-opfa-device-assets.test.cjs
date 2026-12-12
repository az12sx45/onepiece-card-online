'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {openDeviceAssets} = require('../scripts/opfa/device-asset-reader.cjs');
const {localViewerHtml} = require('../scripts/opfa/build-local-viewer.cjs');
const {installedViewerHtml} = require('../server/board-installed-content.js');

test('local viewer artwork resolves relative to the session and retains WebAssembly and the peer broker',async ()=>{
  const template = await fs.readFile(path.join(__dirname,'../public/board-fighting/index.html'),'utf8');
  const raw = Buffer.from(installedViewerHtml(template));
  const digest = crypto.createHash('sha256').update(raw).digest('hex');
  const background = template.match(/https:\/\/onepiece-card-online\.onrender\.com(\/board-fighting\/vendor\/[^"]+\/stages\/dressrosa\.png)/)[1];
  const manifest = {files:[
    {path:'/board-fighting/index.html',bytes:raw.length,sha256:digest},
    {path:background,contentType:'image/png'}
  ]};
  const result = localViewerHtml(raw, manifest).toString();
  assert.doesNotMatch(result,/onepiece-card-online\.onrender\.com/);
  const image = result.match(/url\("(\.\/vendor\/[^"]+\/stages\/dressrosa\.png)"\)/)[1];
  assert.equal(new URL(image,'http://127.0.0.1:3131/test/board-fighting/index.html').pathname,'/test'+background);
  assert.match(result,/script-src 'self' 'wasm-unsafe-eval'/);
  assert.match(result,/connect-src 'self' https:\/\/0\.peerjs\.com wss:\/\/0\.peerjs\.com/);
  assert.match(result,/script defer src="\.\/bootstrap\.bundle\.js"/);
  assert.throws(()=>localViewerHtml(Buffer.concat([raw,Buffer.from('x')]),manifest),/differs/);
  assert.throws(()=>localViewerHtml(raw,{files:manifest.files.slice(0,1)}),/backdrop/);
});

test('read installed files using pinned identity, head, range, and local repair errors',async t=>{
  const store = await fs.mkdtemp(path.join(os.tmpdir(),'opfa-device-'));
  t.after(()=>fs.rm(store,{recursive:true,force:true}));
  const hash = input => crypto.createHash('sha256').update(input).digest('hex');
  const bytes = Buffer.from('0123456789');
  const pin = hash(bytes);
  const dir = path.join(store,'blobs','sha256',pin.slice(0,2));
  const file = path.join(dir,pin);
  const url = 'https://onepiece-card-online.onrender.com/board-fighting/test.zip';
  const manifest = JSON.stringify({schema:1,gameId:'board',
    files:[{path:'/board-fighting/test.zip',bytes:bytes.length,sha256:pin,contentType:'application/octet-stream'}]});
  await fs.mkdir(dir,{recursive:true});
  await fs.mkdir(path.join(store,'manifests'));
  await fs.writeFile(file,bytes);
  const manifestFile = path.join(store,'manifests',hash(manifest)+'.json');
  await fs.writeFile(manifestFile,manifest);
  const {respond} = await openDeviceAssets(store,hash(manifest));
  const req = (method,headers) => respond(new Request(url,{method,headers}));
  const head = await req('HEAD');
  assert.equal(head.headers.get('etag'),'"'+pin+'"');
  assert.equal(head.headers.get('content-length'),'10');
  assert.equal(await head.text(),'');
  for (const [range,want] of [['bytes=-3','789'],['bytes=2-5','2345'],['bytes=6-','6789']]) {
    const res=await req('GET',{range});
    assert.equal(res.status,206);assert.equal(await res.text(),want);
  }
  assert.equal(await (await req('GET',{range:'bytes=2-5','if-range':'"different"'})).text(),'0123456789');
  for (const range of ['bytes=10-','bytes=3-1','bytes=0-1,4-5','bytes=-0']) {
    const res = await req('GET',{range});
    assert.equal(res.status,416);assert.equal(res.headers.get('content-range'),'bytes */10');
  }
  assert.equal((await respond(new Request(url+'?other=1'))).status,404);
  assert.equal((await respond(new Request(url.replace('onepiece-card-online.onrender.com','example.invalid')))).status,404);
  assert.equal((await req('POST')).status,405);
  await fs.writeFile(file,'01234xx789');
  assert.equal((await req('GET')).status,503);
  await fs.unlink(file);
  assert.equal((await req('HEAD')).status,503);
  await fs.writeFile(manifestFile,manifest+' ');
  await assert.rejects(openDeviceAssets(store,hash(manifest)),/invalid OPFA manifest/);
});
