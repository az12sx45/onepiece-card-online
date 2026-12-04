import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {createRosterArt, patchRosterArtModule, useVerifiedImports, skipTitleDemo, supportsVerifiedHostedBoot, individualPngPaths} from '../public/board-fighting/roster-art.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

function record(id) {
  return {images: {},manifest: {id,images: {face: {src: id + '-face.png'}}}};
}

test('only fighter cards defer, never common effects or combat sheets', () => {
  const loader = createRosterArt(new AbortController().signal);
  for (const key of ['face','portrait','art']) {
    assert.equal(loader.shouldDefer('fighter',key),true);
    assert.equal(loader.shouldDefer('common',key),false);
  }
  for (const key of ['profileIcons','wanted']) assert.equal(loader.shouldDefer('common',key),true);
  assert.equal(loader.shouldDefer('common','sheet'),false);
  for (const key of ['sheet','cutin','hurt']) assert.equal(loader.shouldDefer('fighter',key),false);
});

test('separate card owners, four pending fetches at most, duplicate draw reuses active fetch', async () => {
  const loader = createRosterArt(new AbortController().signal);
  const records = Array.from({length:6},(_,i) => record('fighter'+i));
  const started = [], finishes = [];
  function fetchCard(src) {
    started.push(src);
    return new Promise(resolve => finishes.push(() => resolve({src})));
  }
  for (const character of records) {
    assert.equal(loader.get(character,'face',fetchCard),undefined);
    loader.get(character,'face',fetchCard);
  }
  await tick();
  assert.equal(started.length,4);
  finishes.shift()();
  await tick();
  assert.equal(started.length,5);
  loader.setCovered(true);
  finishes.splice(0).forEach(finish => finish());
  await tick();
  assert.equal(started.length,5);
  assert.equal(loader.get(records[5],'face',fetchCard),undefined);
  loader.setCovered(false);
  loader.get(records[5],'face',fetchCard);
  await tick();
  finishes.shift()();
  await tick();
  assert.deepEqual(records.map(r => loader.get(r,'face',fetchCard).src),started);
});

test('closing viewer drops the queue and late results without changing the next room', async () => {
  const controller = new AbortController(), loader = createRosterArt(controller.signal);
  const records = Array.from({length:5},(_,i) => record('fighter'+i));
  const finishes = [];
  for (const r of records) loader.get(r,'face',() => new Promise(resolve => finishes.push(resolve)));
  await tick();
  controller.abort();
  finishes.forEach(done => done({}));
  await tick();
  assert.equal(finishes.length,4);
  assert.ok(records.every(r => !r.images.face));
});

test('failed card does not retry on every paint; a missing module anchor is rejected', async () => {
  const loader = createRosterArt(new AbortController().signal), r = record('test');
  let calls = 0;
  const load = async () => {calls++; throw Error('test failure');};
  loader.get(r,'face',load);
  await tick();
  for (let i=0;i<10;i++) loader.get(r,'face',load);
  await tick();
  assert.equal(calls,1);
  assert.throws(() => patchRosterArtModule('',{},'https://example.test/module.js'),/版本不符/);
});

test('module aliases reuse verified dependency bytes, also across a cycle', () => {
  const prefix='https://example.test/pack/';
  const paths=['assets/a.js','assets/b.js','assets/c.js'];
  const resources={files:new Map(paths.map(path=>[path,{path}])),resolve(url){
    const file=this.files.get(url.slice(prefix.length));
    if (!file) throw Error('unknown module');
    return {file,url};
  }};
  const preload='const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/b.js"])))=>i.map(i=>d[i]);';
  const a=useVerifiedImports(preload+'import "./b.js"; export const c=()=>import(`./c.js`);',resources,prefix+paths[0]);
  assert.ok(a.startsWith('const __vite__mapDeps=()=>[];'));
  assert.ok(a.includes('import "'+prefix+'assets/b.js"'));
  assert.ok(a.includes('import(`'+prefix+'assets/c.js`)'));
  const b=useVerifiedImports('import {a} from "./a.js"',resources,prefix+paths[1]);
  assert.equal(b,'import {a} from "'+prefix+'assets/a.js"');
  assert.throws(()=>useVerifiedImports('import("./unknown.js")',resources,prefix+paths[1]),/unknown/);
  const unknown=preload.replace('assets/b.js','assets/styles.css');
  assert.equal(useVerifiedImports(unknown,resources,prefix+paths[0]),unknown);
});
test('standalone title adapter rejects an unknown entry',()=>{
  assert.throws(()=>skipTitleDemo('start()'),/開場版本不符/);
});

const cohorts=['board-fighting-vendor-manifest.json','board-fighting-vendor-manifest-opfa-r44.json','board-fighting-vendor-manifest-opfa-u24.json','board-fighting-vendor-manifest-opfa.json'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
test('only exact four preserved pack and source pins enable verified direct boot',()=>{
  for(const file of cohorts){
    const raw=fs.readFileSync(new URL('../config/'+file,import.meta.url));const pack=JSON.parse(raw);
    const resources={files:new Map(pack.files.map(file=>[file.path,file]))};
    const manifest={selfHost:{pack:pack.pack,manifestSha256:hash(raw)}};
    assert.equal(supportsVerifiedHostedBoot(manifest,resources),true);
    assert.throws(()=>supportsVerifiedHostedBoot({selfHost:{...manifest.selfHost,manifestSha256:'0'.repeat(64)}},resources),/來源版本不符/);
    resources.files.set('assets/sprites-DmqNRs57.js',{...resources.files.get('assets/sprites-DmqNRs57.js'),sha256:'0'.repeat(64)});
    assert.throws(()=>supportsVerifiedHostedBoot(manifest,resources),/來源版本不符/);
  }
  assert.equal(supportsVerifiedHostedBoot({selfHost:{pack:'unverified-pack'}},{files:new Map()}),false);
});

test('151 direct original PNGs match every preserved manifest and proven native colors',()=>{
  const proof=JSON.parse(fs.readFileSync(new URL('../scripts/opfa/individual-menu-png-proof.json',import.meta.url)));
  assert.equal(proof.summary.mappedPaths,151);assert.equal(proof.summary.pixelOrDimensionMismatch,0);
  for(const file of cohorts){
    const pack=JSON.parse(fs.readFileSync(new URL('../config/'+file,import.meta.url)));
    const resources={files:new Map(pack.files.map(file=>[file.path,file]))};
    const paths=individualPngPaths(resources);assert.equal(paths.length,151);
    assert.deepEqual(paths.sort(),Object.keys(proof.allowlist).sort());
    assert(paths.includes('sprites/luffy-face.png'));assert(paths.includes('sprites/common.png'));
    for(const name of ['sprites/usopp-art.png','sprites/garp-face.png','sprites/garp-portrait.png','sprites/mihawk-face.png','sprites/mihawk-portrait.png','sprites/zoro-face.png','sprites/zoro-portrait.png'])assert(paths.includes(name));
    resources.files.set('sprites/luffy-face.png',{...resources.files.get('sprites/luffy-face.png'),sha256:'0'.repeat(64)});
    assert(!individualPngPaths(resources).includes('sprites/luffy-face.png'));
  }
});
