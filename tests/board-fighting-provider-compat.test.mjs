// Run the real owned identity resolver and real build guard against the exact
// published V6 identity/data. This is transport compatibility, not fight QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const root=fileURLToPath(new URL('../',import.meta.url));
const folder=path.join(root,'public/board-fighting');
const source=fs.readFileSync(path.join(folder,'bootstrap.js'),'utf8');
const policyStart=source.indexOf('const LEGACY_PROVIDER_COMPATIBILITY =');
const policyEnd=source.indexOf('const status =',policyStart);
assert.ok(policyStart>=0&&policyEnd>policyStart);
const sha=value=>createHash('sha256').update(value).digest('hex');
const resolveIdentity=Function('sha256',source.slice(policyStart,policyEnd)+'\nreturn resolveProviderIdentity;')(async text=>sha(text));
const legacy='one-piexel-zh-v1:fda4580ee88fae5c.74442613.2b07a7a1.4f91e9c7';
const locale=JSON.parse(fs.readFileSync(path.join(folder,'zh-TW.json'),'utf8'));
const displayText=fs.readFileSync(path.join(folder,'display.json'),'utf8'),display=JSON.parse(displayText);
const roster=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/board-fighting-provider-848.json'),'utf8'));
const viewer=JSON.parse(fs.readFileSync(path.join(folder,'viewer-build.json'),'utf8'));
function manifest() {
  return reversion({protocol:1,available:true,entry:'https://www.one-piexel.gg/assets/index-BZY8ZNc4.js',
    sha256:'fda4580ee88fae5c3302fe1c93790b4a29ab22fc54b14955840c5c1203217c52',
    localeSha256:sha(JSON.stringify(locale)),displaySha256:sha(displayText),viewerBuild:viewer.build,
    modules:{app:'https://www.one-piexel.gg/assets/app-cfXt22ev.js',scenes:'https://www.one-piexel.gg/assets/scenes-85HxHTV0.js',online:'https://www.one-piexel.gg/assets/online-Opln6Pq2.js',characters:'https://www.one-piexel.gg/assets/characters-C7Id31YV.js',stage:'https://www.one-piexel.gg/assets/stage-vfMnfHIf.js'},
    fighters:roster.fighters.map(({id,name,title})=>({id,name,title}))});
}
function reversion(m) {m.version=`one-piexel-zh-v1:${m.sha256.slice(0,16)}.${m.localeSha256.slice(0,8)}.${m.displaySha256.slice(0,8)}.${m.viewerBuild.slice(0,8)}`;return m;}
const data=()=>({locale:structuredClone(locale),display:structuredClone(display)});

test('current and omitted identities use the current viewer while exact released4f91 retains its saved identity',async()=>{
  const m=manifest();assert.notEqual(m.version,legacy);
  assert.equal(await resolveIdentity(undefined,m,data()),m.version);
  assert.equal(await resolveIdentity(m.version,m,data()),m.version);
  const before=JSON.stringify(m);
  assert.equal(await resolveIdentity(legacy,m,data()),legacy);
  assert.equal(JSON.stringify(m),before,'the compatibility check must not rewrite metadata or saved state');
});

test('an arbitrary saved viewer suffix, malformed version and mismatched manifest build remain rejected',async()=>{
  const m=manifest();
  for(const requested of [null,'',123,legacy.replace('4f91e9c7','deadbeef'),legacy.replace('4f91e9c7','96e85ce1')])await assert.rejects(()=>resolveIdentity(requested,m,data()));
  await assert.rejects(()=>resolveIdentity(legacy,{...m,version:legacy},data()),/不一致/);
  await assert.rejects(()=>resolveIdentity(legacy,{...m,viewerBuild:'not-a-build'},data()),/不完整/);
});

test('a different engine, module URL, extra module, locale family or display family cannot use the legacy alias',async()=>{
  const cases=[
    m=>{m.entry='https://www.one-piexel.gg/assets/index-new.js';},
    m=>{m.sha256='a'.repeat(64);},
    m=>{m.localeSha256='b'.repeat(64);},
    m=>{m.displaySha256='c'.repeat(64);},
    m=>{m.modules.extra='https://www.one-piexel.gg/assets/extra.js';},
    m=>{m.available=false;},m=>{m.protocol=2;},
    ...['app','scenes','online','characters','stage'].map(role=>m=>{m.modules[role]='https://www.one-piexel.gg/assets/changed-'+role+'.js';})
  ];
  for(const change of cases){const m=manifest();change(m);reversion(m);await assert.rejects(()=>resolveIdentity(legacy,m,data()),/不相容/);}
});

test('actual loaded locale, display and all53 fighter metadata must match the published data',async()=>{
  const changedLocale=data();changedLocale.locale[Object.keys(changedLocale.locale)[0]]+=' changed';
  await assert.rejects(()=>resolveIdentity(legacy,manifest(),changedLocale),/資料已變更/);
  const changedDisplay=data();changedDisplay.display[Object.keys(changedDisplay.display)[0]]='changed';
  await assert.rejects(()=>resolveIdentity(legacy,manifest(),changedDisplay),/資料已變更/);
  const changedFighter=manifest();changedFighter.fighters[0].name+=' changed';
  await assert.rejects(()=>resolveIdentity(legacy,changedFighter,data()),/資料已變更/);
  const missing=manifest();missing.fighters.pop();await assert.rejects(()=>resolveIdentity(legacy,missing,data()),/不相容/);
});

test('real native post stamps ready with the accepted saved identity and keeps strict result fields unchanged',async()=>{
  const m=manifest(),accepted=await resolveIdentity(legacy,m,data());
  const request=Object.freeze({protocol:1,eventId:'legacy-event',matchId:'legacy-match',nonce:'0123456789abcdef0123456789abcdef',providerVersion:accepted});
  const events=[];
  const host={postMessage(message){if(['ready','match-started','match-result'].includes(message.type))assert.equal(message.data.providerVersion,legacy);events.push(message);}};
  const declarations=source.match(/^let (?:closed|closedPosted|readyPosted|matchComplete) = false;/gm).join('\n');
  const from=source.indexOf('function post(type, data = {}) {'),to=source.indexOf('function keyData(',from);
  const post=Function('host','request','returnButton','touchControls',declarations+'\n'+source.slice(from,to)+'\nreturn post;')(host,request,{textContent:''},{setPhase(){}});
  post('ready',{providerVersion:m.version,locale:'wrong',extra:'not allowed'});
  post('ready',{providerVersion:m.version});
  post('match-started',{providerVersion:request.providerVersion,mode:'cpuVsCpu',p1Character:'luffy',p2Character:'zoro',stage:'marineford'});
  post('match-result',{providerVersion:request.providerVersion,winnerSide:1,mode:'cpuVsCpu',p1Character:'luffy',p2Character:'zoro',stage:'marineford',extra:'not allowed'});
  post('closed',{reason:'test'});
  assert.deepEqual(events.map(e=>e.type),['ready','match-started','match-result','closed']);
  assert.equal(events[0].data.locale,'zh-TW');assert.equal(events[0].data.extra,undefined);assert.equal(events[2].data.extra,undefined);
});

test('bootstrap freezes the resolved identity before starting the unchanged engine session',()=>{
  const resolveAt=source.indexOf('await resolveProviderIdentity(request.providerVersion,manifest,{locale,display})');
  const freezeAt=source.indexOf('request = Object.freeze({...request,providerVersion:providerIdentity})',resolveAt);
  const startAt=source.indexOf('session=await startEngineSession',freezeAt);
  assert.ok(resolveAt>=0&&freezeAt>resolveAt&&startAt>freezeAt);
  assert.ok(source.includes("if (currentManifest.viewerBuild !== __PO_FIGHTING_BUILD__ ||"));
  assert.match(source,/await verifySelfHostCode\(resources,/);
  assert.ok(source.includes('const source=verifiedCode.get(resources.entry)'));
  assert(source.indexOf('await verifySelfHostCode(resources,')<source.indexOf('const source=verifiedCode.get(resources.entry)'));
});

const buildScript=fs.readFileSync(path.join(root,'scripts/build-board-fighting.cjs'),'utf8');
for(const changed of ['engine-session.js','adapter.js','patcher.js','provider-contract.js','roster.json','zh-TW.json','display.json'])test(`actual build refuses changed compatibility authority ${changed} before bundling or writing`,()=>{
  let bundled=false,written=false;
  const fakeFs={...fs,readFileSync(p,...args){const value=fs.readFileSync(p,...args);if(path.basename(String(p))!==changed)return value;return Buffer.concat([Buffer.from(value),Buffer.from(' changed')]);},writeFileSync(){written=true;throw Error('Unexpected write');}};
  const env={__dirname:path.join(root,'scripts'),console:{log(){}},require(name){if(name==='node:fs')return fakeFs;if(name==='esbuild')return{buildSync(){bundled=true;throw Error('Unexpected bundle');}};return requireBuiltin(name);}};
  function requireBuiltin(name){if(name==='node:path')return path;if(name==='node:crypto')return{createHash};throw Error('Unexpected module '+name);}
  assert.throws(()=>vm.runInNewContext(buildScript,env,{filename:'actual-build-guard.cjs'}),new RegExp('Legacy provider compatibility audit input changed: '+changed.replace('.','\\.')));
  assert.equal(bundled,false);assert.equal(written,false);
});
