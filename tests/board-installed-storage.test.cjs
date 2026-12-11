'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const http = require('node:http');
const { openPublishedInstallation } = require('../server/board-installed-storage');
const kit = require('../public/board-fighting/installed-content.json');

const body = Buffer.from('{"schema":1}\n');
const sha = createHash('sha256').update(body).digest('hex');
const row = {sha256:sha, bytes:body.length, etag:'"fixture-origin-etag"'};
async function receipt(t, rows, fetchObject, version = kit.version) {
  const dir = await mkdtemp(path.join(tmpdir(),'opfa-origin-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const file = path.join(dir,'receipt.json');
  await writeFile(file, JSON.stringify({schema:1,version,objects:rows}));
  return openPublishedInstallation(file,fetchObject);
}

test('source uses only pinned names and verifies both the bytes and the CDN ETag', async t => {
  const s = await receipt(t,[row], async (url, options) => {
    assert.equal(url,'https://game-assets.rihdi.tw/board-fighting/ikemen/sha256/'+sha);
    assert.equal(options.redirect,'error');
    assert.equal(options.headers['If-Match'],row.etag);
    return new Response(body,{headers:{'content-length':String(body.length),etag:row.etag}});
  });
  assert.throws(()=>s.finish());
  assert.throws(()=>s.descriptor(sha,1));
  assert.deepEqual(await s.readIndex(s.descriptor(sha,body.length)), {schema:1});
  s.finish();
});

test('a stale origin ETag, changed digest, missing and duplicate objects fail closed', async t => {
  for (const {data, etag} of [{data:body,etag:'"replaced"'},{data:Buffer.alloc(body.length),etag:row.etag}]) {
    const s = await receipt(t,[row],async()=>new Response(data,{headers:{'content-length':String(data.length),etag}}));
    await assert.rejects(s.readIndex(s.descriptor(sha)));
  }
  await assert.rejects(receipt(t,[row,row]));
  await assert.rejects(receipt(t,[{...row,etag:'W/"unverified"'}]));
  await assert.rejects(receipt(t,[row],null,'old-engine'));
  const empty=await receipt(t,[]); assert.throws(()=>empty.descriptor(sha));
});

test('partial reads require the exact origin byte range and support HEAD', async t => {
  const interval = {first:2,last:4};
  let wrongRange = false;
  const s = await receipt(t,[row],async(url,options) => {
    assert.equal(options.headers.Range,'bytes=2-4');
    return new Response(options.method==='HEAD'?null:body.subarray(2,5), {status:206,headers:{
      etag:row.etag,'content-length':'3','content-range':'bytes '+(wrongRange?'1-3':'2-4')+'/'+body.length
    }});
  });
  const object=s.descriptor(sha);s.finish();
  const listener=http.createServer(async(req,res)=>{
    try{res.statusCode=206;await s.send(object,req,res,interval);}
    catch{res.statusCode=503;res.end();}
  });
  await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{listener.close(resolve);listener.closeAllConnections();}));
  const url='http://127.0.0.1:'+listener.address().port;
  let reply=await fetch(url);assert.equal(reply.status,206);assert.deepEqual(Buffer.from(await reply.arrayBuffer()),body.subarray(2,5));
  reply=await fetch(url,{method:'HEAD'});assert.equal(reply.status,206);assert.equal((await reply.arrayBuffer()).byteLength,0);
  wrongRange=true;reply=await fetch(url);assert.equal(reply.status,503);
});
