import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {installSourceNormals} from './source-normal-links/install-source-normals.mjs';

const [source,destination,normalRoot,formsFile] = process.argv.slice(2);
const encode = value => Buffer.from(JSON.stringify(value)+'\n');
const hash = value => createHash('sha256').update(value).digest('hex');
const read = name => fs.readFileSync(path.join(source,name));
const raw = read('manifest.json');
assert.equal(hash(raw),'09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a');
const index=JSON.parse(raw),config=JSON.parse(read('pack-config.json')),roster=JSON.parse(read('roster.json'));
for(const row of index.files) {
  const bytes=read('files/'+row.path);assert.equal(bytes.length,row.bytes);assert.equal(hash(bytes),row.sha256,row.path);
}
assert(!fs.existsSync(destination),'Use a fresh output directory');fs.mkdirSync(destination,{recursive:true});
fs.writeFileSync(path.join(destination,'package.json'),encode({type:'module'}));
const {t:fighters}=await import(pathToFileURL(path.resolve(source,'files',config.modules.characters)));
const before=structuredClone(fighters);
const normals=fs.readdirSync(normalRoot).filter(name=>name.endsWith('-normals.json')).sort()
  .map(name=>JSON.parse(fs.readFileSync(path.join(normalRoot,name))));
const forms=JSON.parse(fs.readFileSync(formsFile)).fighters;
const additions=[...normals.map(d=>({id:d.id,png:d.png,anims:d.anims})),
  ...forms.map(d=>({id:d.id,png:d.atlas.png,anims:d.atlas.anims}))].map((r,row)=>({...r,row}));
const mergeFile=path.join(destination,'atlas-inputs.json');fs.writeFileSync(mergeFile,encode(additions));
const merger=fileURLToPath(new URL('./merge-source-atlases.py',import.meta.url));
const merged=spawnSync(process.env.PYTHON||'python',[merger,source,mergeFile,destination],{encoding:'utf8'});
assert.equal(merged.status,0,merged.stderr);
const atlasReport=JSON.parse(fs.readFileSync(path.join(destination,'atlas-merges.json')));
const offsets=new Map(atlasReport.flatMap(r=>r.offsets.map(o=>[o.row,o.y])));
for(const [i,addition] of additions.entries())for(const anim of Object.values(addition.anims))
  for(const frame of anim.frames)frame[1]+=offsets.get(i);
installSourceNormals(fighters,normals);
for(const data of forms){
  const f=fighters.find(row=>row.id===data.id);assert(f);
  Object.assign(f.moves,data.moves);Object.assign(f.manifest.anims,data.atlas.anims);
  for(const [key,patch] of Object.entries(data.patchMoves)) {
    const move=f.moves[key];assert(move,key);
    f.moves[key]={...move,...patch,voyageFreeInputs:{...move.voyageFreeInputs,...patch.voyageFreeInputs}};
  }
  Object.assign(f.voyageForm.moves,data.formMoves);
  f.voyageGuide=[...(f.voyageGuide||[]),...data.guide];
}
// Original CMD form branches. Airborne button buffering uses airHeavy;
// contact tables normalize that physical button to heavy.
for(const id of ['opfa-kaku','opfa-jabura','opfa-sengoku']) {
  const f=fighters.find(row=>row.id===id);
  for(const key of ['form_airLight','form_airLight_short']) {
    const move=f.moves[key];assert(move,id+'/'+key);
    if(id==='opfa-sengoku')move.voyageFreeInputs={...move.voyageFreeInputs,airHeavy:[11,'airHeavy']};
    else move.voyageCancels=[...(move.voyageCancels||[]),{input:'heavy',to:'airHeavy',firstTick:0,hitOnly:false,baseFormOnly:false}];
  }
}
const patches=[];
for(const [i,f] of fighters.entries()) {
  const old=before[i];assert.equal(f.id,old.id);
  if(JSON.stringify(f)===JSON.stringify(old))continue;
  assert(f.id.startsWith('opfa-'),'Original fighter mutation');
  const moves=Object.fromEntries(Object.entries(f.moves).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(old.moves[k])));
  const anims=Object.fromEntries(Object.entries(f.manifest.anims).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(old.manifest.anims[k])));
  const patch={id:f.id,moves,anims,properties:{}};
  for(const [key,val] of Object.entries(f))if(!['id','moves','manifest'].includes(key)&&JSON.stringify(val)!==JSON.stringify(old[key]))patch.properties[key]=val;
  patches.push(patch);
}
function replace(text,from,to) {assert.equal(text.split(from).length,2,'Missing/ambiguous anchor '+from);return text.replace(from,()=>to);}
function patchMatch(text) {
  const runtime=fs.readFileSync(fileURLToPath(new URL('./source-contact-runtime.js',import.meta.url)),'utf8');
  text=replace(text,'function voyageTechniqueTick(match, fighter, move, events, enterMove) {',
    runtime+'\nfunction voyageTechniqueTick(match, fighter, move, events, enterMove) {\n  voyageSourceAirTick(match,fighter,move);');
  // Apply sequence-dependent hit properties before selecting air/ground velocity.
  text=replace(text,'function voyagePulseImpact(hit, actor, target, pulse) {',
    `function voyagePulseImpact(hit, actor, target, pulse) {
  if (hit.voyageAfterHits && (actor.voyageSourceHits||0)>=hit.voyageAfterHits.atLeast)
    hit={...hit,...hit.voyageAfterHits.properties};`);
  text=replace(text,'if(o.voyagePulse){n.voyagePulses=0;',
    'delete n.voyageSourceContactAt;delete n.voyageSourceInitialDone;delete n.voyageSourceAirLift;if(o.voyageCountHits)n.voyageSourceHits=0;if(o.voyagePulse){n.voyagePulses=0;');
  text=replace(text,'if(r.voyagePulse){if(h==="hit")t.voyagePulses++;',
    'if(r.voyageCountHits&&h==="hit")t.voyageSourceHits=(t.voyageSourceHits||0)+1;if(r.voyagePulse){if(h==="hit")t.voyagePulses++;');
  text=replace(text,'delete e.voyagePulses,','delete e.voyageSourceHits,delete e.voyagePulses,');
  text=replace(text,'w(t)?.voyageFollow||w(t)?.voyageCancels||w(t)?.voyageDuo||w(t)?.voyageJumpConfirm',
    'w(t)?.voyageFollow||w(t)?.voyageCancels||w(t)?.voyageDuo||w(t)?.voyageJumpConfirm||w(t)?.sourceAirPhysics?.confirmedAirHit');
  text=replace(text,'n.mode==="dash"?100:0;',
    'n.mode==="dash"?100:n.mode==="backdash"?105:0;');
  text=replace(text,'if(r.voyagePulse){if(h==="hit")t.voyagePulses++;',
    'if((h==="hit"||h==="block")&&r.voyageCancels?.some(route=>route.sourceContactMode==="contactEquals1"))t.voyageSourceContactAt=t.t;if(r.voyagePulse){if(h==="hit")t.voyagePulses++;');
  text=replace(text,'fighter.t>=route.firstTick && (!route.baseFormOnly',
    'fighter.t>=route.firstTick && (route.sourceContactMode!=="contactEquals1" || fighter.t-(fighter.voyageSourceContactAt??-1000)<=1) && (!route.baseFormOnly');
  text=replace(text,'function Qe(match, fighter) {',
    'function Qe(match, fighter) {\n  if (fighter.mode!=="move" && voyageSourceAirLocked(match,fighter)) return null;');
  text=replace(text,'||Nn(n)||Nn(r))return;let o=',
    '||Nn(n)||Nn(r)||voyageSuppressSourcePush(n,r)||voyageSuppressSourcePush(r,n))return;let o=');
  text=replace(text,'const slot=(!skipWindup&&a.moves[r]?.voyageWindup)||r;',
    'if(n.voyageShortHop&&a.voyageShortHopMoves?.[r])r=a.voyageShortHopMoves[r];const slot=(!skipWindup&&a.moves[r]?.voyageWindup)||r;');
  return text;
}
const injection=`\nfor(const patch of ${JSON.stringify(patches)}){const fighter=Q.find(row=>row.id===patch.id);Object.assign(fighter,patch.properties);Object.assign(fighter.moves,patch.moves);Object.assign(fighter.manifest.anims,patch.anims);}\n`;
for(const row of index.files) {
  let bytes=read('files/'+row.path);
  if(row.path===config.modules.characters)bytes=Buffer.from(replace(bytes.toString(),'for(let e of Q)e.neck',injection+'for(let e of Q)e.neck'));
  if(row.path==='assets/match-BXnBdzW3.js')bytes=Buffer.from(patchMatch(bytes.toString()));
  const out=path.join(destination,'files',row.path);
  if(atlasReport.some(a=>a.path===row.path))bytes=fs.readFileSync(out);
  else {fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,bytes);}
  row.bytes=bytes.length;row.sha256=hash(bytes);
}
config.assetSetSha256=hash(encode(index.files));config.pack='one-piexel-848d-'+config.assetSetSha256.slice(0,16);
index.pack=config.pack;config.manifestSha256=hash(encode(index));config.storagePrefix='board-fighting/vendor/'+config.pack+'/';
roster.source.url='/'+config.storagePrefix+config.modules.characters;
roster.source.sha256=index.files.find(r=>r.path===config.modules.characters).sha256;
for(const [name,obj] of [['manifest',index],['pack-config',config],['roster',roster],['source-contact-patches',patches]])fs.writeFileSync(path.join(destination,name+'.json'),encode(obj));
console.log(JSON.stringify({pack:config.pack,manifest:config.manifestSha256,changedFighters:patches.map(p=>p.id)}));
