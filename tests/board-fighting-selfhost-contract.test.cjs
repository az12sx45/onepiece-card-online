const test=require('node:test'),assert=require('node:assert/strict'),tools=require('../public/board-fighting/provider-contract.js');
const origin='https://onepiece-card-online.onrender.com',pack='one-piexel-848-test',prefix=`${origin}/board-fighting/vendor/${pack}/`;
function fixture(){const engine=tools.SELFHOST_ENGINE,files=[engine.entry,...Object.values(engine.modules)].map(x=>({...x,bytes:x.bytes??100,contentType:'application/javascript'}));files.push({path:'sprites/luffy.png',bytes:1,sha256:'0'.repeat(64),contentType:'image/png',version:'qHe29R_Q'});const metadata={protocol:1,available:true,entry:prefix+engine.entry.path,bytes:engine.entry.bytes,sha256:engine.entry.sha256,modules:Object.fromEntries(Object.entries(engine.modules).map(([k,v])=>[k,prefix+v.path])),selfHost:{schema:1,pack,manifest:prefix+'manifest.json',manifestSha256:'1'.repeat(64)}};return{metadata,index:{schema:1,pack,files:files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)}};}
test('fixed 848 source family uses one same-origin pack; no engine bytes are relabelled',()=>{const f=fixture(),r=tools.validateSelfHostPack(f.index,f.metadata,origin+'/board-fighting/');assert.equal(r.entry,f.metadata.entry);assert.equal(r.resolve('/sprites/luffy.png?v=qHe29R_Q').url,prefix+'sprites/luffy.png');assert.equal(r.resolve(new URL('https://www.one-piexel.gg/sprites/luffy.png?v=qHe29R_Q')).url,prefix+'sprites/luffy.png');assert.equal(r.resolve(new Request(prefix+'sprites/luffy.png')).url,prefix+'sprites/luffy.png')});
for(const [label,mutate] of [
 ['foreign manifest origin',f=>f.metadata.selfHost.manifest='https://other.example/manifest.json'],
 ['manifest query',f=>f.metadata.selfHost.manifest+='?url=https://evil.example'],
 ['encoded traversal',f=>f.metadata.selfHost.pack='%2e%2e'],
 ['unknown transport field',f=>f.metadata.selfHost.proxy='https://evil.example'],
 ['entry source changed',f=>f.metadata.sha256='0'.repeat(64)],
 ['module origin changed',f=>f.metadata.modules.app='https://www.one-piexel.gg/assets/app-lbiGHvqq.js'],
 ['missing module role',f=>delete f.metadata.modules.online],
 ['extra module role',f=>f.metadata.modules.worker=prefix+'assets/worker.js'],
 ['wrong source SHA',f=>f.index.files[1].sha256='f'.repeat(64)],
 ['row traversal',f=>f.index.files.push({path:'assets/../private.js',bytes:3,sha256:'a'.repeat(64),contentType:'application/javascript'})],
 ['row case alias',f=>f.index.files.push({...f.index.files.at(-1),path:'sprites/LUFFY.png'})],
 ['unknown row field',f=>f.index.files.at(-1).proxy='anything'],
 ['row query',f=>f.index.files.at(-1).path+='?v=qHe29R_Q'],
 ['wrong pack',f=>f.index.pack='other'],
])test(`reject ${label}`,()=>{const f=fixture();mutate(f);assert.throws(()=>tools.validateSelfHostPack(f.index,f.metadata,origin+'/board-fighting/'))});
for(const raw of ['https://attacker.example/sprites/luffy.png','https://www.one-piexel.gg/sprites/luffy.png?v=wrong','/sprites/luffy.png?private=secret',prefix+'sprites/luffy.png?v=qHe29R_Q','/sprites/%6cuffy.png','/sprites/missing.png','/api/account','https://name:password@onepiece-card-online.onrender.com/sprites/luffy.png','/sprites/luffy.png#fragment'])test(`reject non-allowlisted resource ${raw.split('?')[0]}`,()=>{const f=fixture(),r=tools.validateSelfHostPack(f.index,f.metadata,origin+'/board-fighting/');assert.throws(()=>r.resolve(raw))});

test('known shared menu atlas PNG is an allowlisted own resource',()=>{const f=fixture();f.index.files.push({path:'assets/menu-atlas-kvxHkXyV.png',bytes:1,sha256:'2'.repeat(64),contentType:'image/png'});f.index.files.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);const r=tools.validateSelfHostPack(f.index,f.metadata,origin+'/board-fighting/');assert.equal(r.resolve('/assets/menu-atlas-kvxHkXyV.png').url,prefix+'assets/menu-atlas-kvxHkXyV.png')});
test('production metadata never accepts HTTP or a relative engine entry',()=>{const f=fixture();assert.throws(()=>tools.validateSelfHostProvider(f.metadata,'http://127.0.0.1:5277/board-fighting/'));f.metadata.entry='/board-fighting/vendor/'+pack+'/'+tools.SELFHOST_ENGINE.entry.path;assert.throws(()=>tools.validateSelfHostProvider(f.metadata,origin+'/board-fighting/'))});
