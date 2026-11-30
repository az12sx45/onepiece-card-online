'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm'),Module=require('node:module');
const ROOT=path.resolve(__dirname,'..'),tools=require('../public/board-fighting/provider-contract.js');
const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'config/board-fighting-vendor-manifest.json')));
const raw=fs.readFileSync(path.join(__dirname,'fixtures/selfhost-entry-848.js'),'utf8');
const origin='https://onepiece-card-online.onrender.com',prefix=origin+'/board-fighting/vendor/'+manifest.pack+'/';
const metadata={protocol:1,available:true,entry:prefix+tools.SELFHOST_ENGINE.entry.path,bytes:tools.SELFHOST_ENGINE.entry.bytes,sha256:tools.SELFHOST_ENGINE.entry.sha256,modules:Object.fromEntries(Object.entries(tools.SELFHOST_ENGINE.modules).map(([role,row])=>[role,prefix+row.path])),selfHost:{schema:1,pack:manifest.pack,manifest:prefix+'manifest.json',manifestSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'config/board-fighting-vendor-manifest.json'))).digest('hex')}};
function actualResolvers(){
  const code=require('esbuild').buildSync({entryPoints:[process.env.BOARD_TEST_PATCHER||path.join(ROOT,'public/board-fighting/patcher.js')],write:false,bundle:true,platform:'node',format:'cjs'}).outputFiles[0].text;
  const filename=path.join(ROOT,'patcher-preload-test.cjs'),compiled=new Module(filename);compiled._compile(code,filename);
  const patched=compiled.exports.patchProviderEntry(raw,metadata,tools.validateSelfHostPack(manifest,metadata,origin+'/board-fighting/'));
  const bodies=[...patched.matchAll(/\((specifier=>\{[^{}]*\})\)/g)].filter(m=>m[1].includes('Unknown fighting module'));
  assert.equal(bodies.length,2,'Both actual import.meta.resolve expressions patched');
  return bodies.map(m=>vm.runInNewContext('('+m[1]+')',{URL}));
}
test('actual raw848 preload dependency roots resolve into the immutable selfhost pack',()=>{
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),tools.SELFHOST_ENGINE.entry.sha256);
  const list=JSON.parse(raw.match(/m\.f=(\[[^\]]+\])/)[1]);assert.equal(list.length,21);
  const allowed=new Set(manifest.files.filter(row=>row.path.endsWith('.js')).map(row=>row.path));
  for(const resolve of actualResolvers())for(const file of list){assert(allowed.has(file));assert.equal(resolve('/'+file),prefix+file,file);assert.equal(resolve(prefix+file),prefix+file);assert.equal(resolve('./'+file.replace(/^assets\//,'')),prefix+file);}
});
test('preload resolver keeps unknown resources, foreign origins and query aliases rejected',()=>{
  for(const resolve of actualResolvers())for(const value of ['/assets/missing.js','/assets/../private.js','/assets/%2e%2e/private.js','//attacker.example/assets/app-lbiGHvqq.js','https://attacker.example/assets/app-lbiGHvqq.js',prefix+'assets/app-lbiGHvqq.js?v=private','/assets/app-lbiGHvqq.js?private=1','/assets/app-lbiGHvqq.js#x','/assets/menu-atlas-kvxHkXyV.png','/api/account','/assets/app-lbiGHvqq.css'])assert.throws(()=>resolve(value),/Unknown fighting module/);
});
