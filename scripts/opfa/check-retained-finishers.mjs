import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const [pack,previous]=process.argv.slice(2);
const load=(root,file)=>import(pathToFileURL(path.resolve(root,'files/assets',file)));
const {t:cast}=await load(pack,'characters-C7Id31YV.js');
const {t:oldCast}=await load(previous,'characters-C7Id31YV.js');
const setup=await load(pack,'match-BXnBdzW3.js');
const designs=JSON.parse(readFileSync(new URL('./signature-finisher-designs.json',import.meta.url)));
const results=[],issues=[];
// Regression against already-shipped finishers, allowing separately-audited normal repairs.
const needed=oldCast.filter(f=>designs.some(d=>d.id===f.id));
assert.deepEqual(designs.map(d=>d.id).sort(),needed.map(f=>f.id).sort());
assert.deepEqual(cast.map(c=>c.id),oldCast.map(c=>c.id));
function duel(f,design,form,side,low,far=0){
  const fighters=side?['luffy',f.id]:[f.id,'luffy'];
  const m=setup.r(...fighters,{roundsToWin:1});
  while(m.phase==='intro')setup.l(m,[0,0]);
  const actor=m.fighters[side],foe=m.fighters[1-side],dx=side?-1:1;
  actor.x=260*256;foe.x=actor.x+(far||36)*dx*256;actor.facing=dx;foe.facing=-dx;
  if(form)actor.voyageForm=true;
  actor.meter=design.cost-Number(low);
  const events=[];let after,projectileSeen=false;
  for(let frame=0;frame<230;frame++){
    const input=[0,0];input[side]=frame===4?258:frame<4?2:0;
    events.push(...setup.l(m,input));
    if(frame===4)after=actor.meter;
    if(m.projectiles.some(p=>p.owner===side))projectileSeen=true;
  }
  const moves=events.filter(e=>e.type==='move'&&e.side===side);
  const impacts=events.filter(e=>e.type==='hit'&&e.attacker===side&&e.signatureMotif===design.motif);
  const damage=foe.health===undefined?0:cast.find(c=>c.id==='luffy').health-foe.health;
  if(low){assert.equal(moves.length,0);assert.equal(after,design.cost-1);assert.equal(damage,0);}
  else {assert.equal(moves[0]?.slot,'ultimate');assert.equal(after,0);assert(damage>0,'no damage');assert(impacts.length>0,'no motif on hit');}
  return {side,form,low,far,after,damage,hits:impacts.length,projectileSeen};
}
for(const f of cast){
  const old=oldCast.find(c=>c.id===f.id),design=designs.find(d=>d.id===f.id);
  if(!design)continue;
  for(const key of ['ultimate','form_signatureFinish'])if(old.moves[key])assert.deepEqual(f.moves[key],old.moves[key]);
  assert.deepEqual(f.voyageSignature,old.voyageSignature);
  for(const [key,value] of Object.entries(old.voyageUltimateInputs||{}))assert.equal(f.voyageUltimateInputs[key],value);
  for(const form of f.voyageForm?[false,true]:[false])for(const side of [0,1])for(const low of [false,true]){
    try{results.push({id:f.id,...duel(f,design,form,side,low)});}
    catch(e){issues.push([f.id,side,form,low,e.message]);}
  }
}
console.log(JSON.stringify({roster:cast.length,finishers:designs.length,results,issues},null,2));
assert(!issues.length,'Finisher gameplay failures: '+JSON.stringify(issues));
