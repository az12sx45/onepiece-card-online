import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [baseline,candidate,output]=process.argv.slice(2);
async function load(root){
  const asset=name=>import(pathToFileURL(path.resolve(root,'files/assets',name)));
  const [{t:roster},{r:create,l:tick},{t:bits}]=await Promise.all([
    asset('characters-C7Id31YV.js'),asset('match-BXnBdzW3.js'),asset('types-7ZfLr-M1.js')]);
  return {roster,create,tick,bits};
}
const old=await load(baseline),next=await load(candidate);
assert.equal(next.roster.length,114);assert.deepEqual(next.roster.map(f=>f.id),old.roster.map(f=>f.id));
function replay(engine,id,side=0,options={}){
  const state=engine.create(...(side?['luffy',id]:[id,'luffy']));
  while(state.phase==='intro')engine.tick(state,[0,0]);
  state.training=true;state.fullMeter=true;
  const a=state.fighters[side],b=state.fighters[1-side],events=[];
  const facing=side?-1:1;a.x=160*256;a.facing=facing;b.facing=-facing;
  a.health=b.health=30000;a.meter=200;
  if(options.form)a.voyageForm=true;if(options.gear)a.voyageGearActive=true;
  for(let i=0;i<(options.ticks||180);i++){
    if(options.whiff)a.x=160*256;
    a.facing=facing;b.facing=-facing;b.x=a.x+facing*(options.whiff?180:29)*256;
    if(options.air){a.y=b.y=90*256;a.vy=b.vy=0;if(i===0)a.mode='air';}
    const keys=[0,0];keys[side]=options.keys?options.keys(i,{a,b,bits:engine.bits,back:side?engine.bits.right:engine.bits.left}):
      i>=5&&(options.hold||(i-5)%(options.interval||10)===0)?engine.bits.light:0;
    if(options.block)keys[1-side]=side?engine.bits.left:engine.bits.right;
    for(const event of engine.tick(state,keys))if(event.type==='move'&&event.side===side)
      events.push({tick:i,slot:event.slot,move:a.move,source:engine.roster.find(f=>f.id===id).moves[a.move]?.voyageSourceState});
  }
  return {events,state};
}
const report={originalReplays:0,normal:[],air:[],forms:[],limits:['Deterministic engine replay with a nearby training target; no physical iPhone run.','Not all source moves are covered by this repair.']};
for(const f of old.roster.filter(f=>!f.id.startsWith('opfa-')))for(const side of [0,1]){
  const options={keys:(i,{bits:k})=>i%42===0?k.up:i%35===0?k.special:i%29===0?k.heavy:i%13===0?k.light:0,ticks:600};
  assert.deepEqual(replay(next,f.id,side,options),replay(old,f.id,side,options),f.id+' changed');report.originalReplays++;
}
for(const id of ['opfa-luffy-v2','opfa-luffy-eastblue','opfa-sanji','opfa-sanji-eastblue','opfa-boahancock'])for(const side of [0,1]){
  const hit=replay(next,id,side),block=replay(next,id,side,{block:true}),whiff=replay(next,id,side,{whiff:true}),hold=replay(next,id,side,{hold:true});
  const has=run=>run.events.some(e=>e.source===201);
  assert(has(hit),id+' source201 hit '+JSON.stringify(hit.events));
  assert(has(block),id+' source201 block');assert(!has(hold),id+' held input creates extra edges');
  if(id==='opfa-sanji-eastblue')assert(has(whiff),id+' source aa must work on whiff');
  else assert(!has(whiff),id+' whiff should not contact cancel');
  report.normal.push({id,side,hit:hit.events,block:block.events,whiff:whiff.events});
}
for(const id of ['opfa-bartholomewkuma','opfa-ivankov','opfa-eustasskid','opfa-akainu','opfa-doflamingo']){
  const f=next.roster.find(f=>f.id===id);assert(!f.moves.lightA.voyageCancels?.some(r=>r.input==='lightA'),'invented aa '+id);
}
for(const id of ['opfa-luffy-v2','opfa-luffy-eastblue','opfa-sanji','opfa-sanji-eastblue'])for(const side of [0,1]){
  const run=replay(next,id,side,{air:true,interval:8});
  assert(run.events.some(e=>e.source===601),id+' source601 '+JSON.stringify(run.events));
  if(id.includes('luffy'))assert(run.events.some(e=>e.source===1050),id+' aerial Gatling '+JSON.stringify(run.events));
  report.air.push({id,side,moves:run.events});
}
for(const id of ['opfa-kaku','opfa-jabura','opfa-sengoku'])for(const side of [0,1]){
  const air=replay(next,id,side,{form:true,air:true,keys:(i,{bits:k})=>i===5?k.light:i>=13&&i%7===0?k.heavy:0});
  assert(air.events.some(e=>/airHeavy/.test(e.slot)),id+' form air heavy');
  report.forms.push({id,side,air:air.events});
}
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({originalReplays:report.originalReplays,normal:report.normal.length,air:report.air.length,forms:report.forms.length,output}));
