// Source-form regressions against the pack's actual engine. Actors start in an
// existing form; this does not replace entrance, browser or physical iOS QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [pack,output]=process.argv.slice(2);
assert(pack&&output,'usage: node check-source-form-branches.mjs PACK OUTPUT.json');
const config=JSON.parse(fs.readFileSync(path.join(pack,'pack-config.json')));
const asset=name=>import(pathToFileURL(path.resolve(pack,'files',name)));
const {t:roster}=await asset(config.modules.characters);
const {r:create,l:tick}=await asset('assets/match-BXnBdzW3.js');
const report={kind:'source-form-branches-pure-engine',pack:config.pack,manifestSha256:config.manifestSha256,createdAt:new Date().toISOString(),branches:[],multiHits:[],airLinks:[],findings:[],limits:['No browser or physical iOS run.','Actors start in the three already-published forms; entrance timing is separate.','Contact fixtures keep the dummy horizontally near or far; airborne-hit fixtures also hold its height.','These branches do not establish complete source move coverage.']};
function check(ok,message){if(!ok)report.findings.push(message);}
function profile(f,actor){return actor.voyageForm?{...f.moves,...Object.fromEntries(Object.entries({...f.voyageForm.moves,...(actor.voyageShortHop?f.voyageForm.shortHopMoves:{})}).map(([slot,key])=>[slot,f.moves[key]]))}:f.moves;}
function resolved(f,a){return a.move&&profile(f,a)[a.move];}
function ready(id,side,shortHop=false){
 const state=create(...(side?['luffy',id]:[id,'luffy']));while(state.phase==='intro')tick(state,[0,0]);
 state.training=true;state.fullMeter=true;const a=state.fighters[side],b=state.fighters[1-side],f=roster.find(r=>r.id===id),facing=side?-1:1;
 a.x=(side?400:160)*256;a.meter=200;a.voyageForm=true;a.voyageShortHop=shortHop;a.health=b.health=30000;b.guard=1000;
 return {state,a,b,f,side,facing,forward:side?4:8,back:side?8:4};
}
function frame(ctx,bits,options={}){
 const {a,b,state,side,facing,f}=ctx;
 a.facing=facing;b.facing=-facing;b.x=a.x+facing*(options.whiff?350:29)*256;
 if(options.actorAir){a.y=90*256;a.vy=0;if(a.mode==='idle')a.mode='air';}
 if(options.targetAir){b.y=(options.actorAir?90:30)*256;b.vy=0;if(b.mode==='idle')b.mode='air';}
 const effectiveKey=a.voyageForm&&((a.voyageShortHop&&f.voyageForm.shortHopMoves[a.move])||f.voyageForm.moves[a.move])||a.move;
 const from={mode:a.mode,key:a.move,effectiveKey,source:resolved(f,a)?.voyageSourceState,t:a.t,frame:a.frame,connected:a.connected,sourceHits:a.voyageSourceHits||0};
 const keys=[0,0];keys[side]=bits;keys[1-side]=options.block?(side?4:8):0;
 const events=tick(state,keys),moves=events.filter(e=>e.type==='move'&&e.side===side).map(e=>({slot:e.slot,key:a.move,source:resolved(f,a)?.voyageSourceState,from}));
 const hits=events.filter(e=>e.type==='hit'&&e.attacker===side).map(e=>({damage:e.damage,sourceHits:a.voyageSourceHits||0,targetMode:b.mode,targetY:b.y,targetVy:b.vy,hitstop:a.hitstop,frame:from.frame}));
 const blocks=events.filter(e=>e.type==='block').length;
 return {moves,hits,blocks,from};
}
function branch(id,side,entrySlot,targetState,threshold,followBits,mode){
 const ctx=ready(id,side),entryKey=ctx.f.voyageForm.moves[entrySlot];
 const target=Object.entries(ctx.f.moves).find(([,m])=>m.voyageSourceState===targetState)?.[0];
 if(!target){check(false,id+' missing source state '+targetState);return {id,side,mode,missingState:targetState};}
 const moves=[],hits=[];let sent=false;
 for(let i=0;i<230;i++){
  let bits=i===5?64|(entrySlot==='specialF'?ctx.forward:0):0;
  const entry=resolved(ctx.f,ctx.a)===ctx.f.moves[entryKey];
  if(!sent&&entry&&ctx.a.t>=(mode==='tooEarly'?1:threshold)){bits=followBits;sent=true;}
  const r=frame(ctx,bits,{whiff:mode!=='contact'});moves.push(...r.moves.map(e=>({tick:i,...e})));hits.push(...r.hits);
 }
 const follow=moves.filter(m=>m.source===targetState);
 if(mode==='tooEarly')check(follow.length===0,id+' early press reached '+targetState);
 else {
  check(sent&&follow.length>0,id+' '+mode+' failed source '+targetState+' side '+side);
  for(const move of follow)check(move.from.mode==='move'&&move.from.effectiveKey===entryKey&&move.from.t>=threshold-1,id+' bypassed source timing for '+targetState);
  if(mode==='whiff')check(hits.length===0&&follow.every(m=>!m.from.connected),id+' whiff branch was not a genuine miss');
 }
 return {id,side,mode,entrySlot,entryKey,targetState,target,threshold,moves,hits};
}
for(const side of [0,1])for(const mode of ['contact','whiff','tooEarly']){
 report.branches.push(branch('opfa-jabura',side,'specialN',2310,14,16,mode));
 report.branches.push(branch('opfa-sengoku',side,'specialF',2510,33,32,mode));
}
function multiHit(side,mode){
 const ctx=ready('opfa-sengoku',side),key=ctx.f.voyageForm.moves.specialF,move=ctx.f.moves[key];
 if(!move?.voyageCountHits){check(false,'Sengoku source2500 lacks hit counter');return {side,mode,missingCounter:true};}
 check(move.voyageSourceState===2500,'Sengoku forward special is not source2500');
 check(move.hits.length===4&&move.hits.every(h=>h.voyageAfterHits?.atLeast===3),'Sengoku hit-dependent property threshold missing');
 const moves=[],hits=[];let blocks=0;
 for(let i=0;i<220;i++){
  const active=resolved(ctx.f,ctx.a)===move;
  const whiff=mode==='lateOnly' ? !(active&&ctx.a.frame>=8) : mode==='skipFirst' ? !(active&&ctx.a.frame>=4) : false;
  const r=frame(ctx,i===5?(64|ctx.forward):0,{whiff,block:mode==='block',targetAir:mode==='air'});
  moves.push(...r.moves.map(e=>({tick:i,...e})));hits.push(...r.hits.map(e=>({tick:i,...e})));blocks+=r.blocks;
 }
 const wanted={ground:4,air:4,lateOnly:1,skipFirst:3,block:0}[mode];
 check(hits.length===wanted,'Sengoku '+mode+' expected '+wanted+' actual hits; got '+hits.length+' side '+side);
 if(mode==='block')check(blocks>0&&ctx.a.voyageSourceHits===0,'Blocks advanced Sengoku hit counter');
 for(const [index,hit] of hits.entries()){
  check(hit.sourceHits===index+1,'Sengoku counter disagrees with actual hits '+mode+' side '+side);
  if(mode==='air'){
   check(hit.targetVy>0&&(index<3?hit.targetVy<=2*256:hit.targetVy>3*256),'Sengoku air velocity selected wrong hit branch at '+(index+1));
  }else if(index<3)check(hit.targetY===0&&hit.targetVy===0&&hit.targetMode!=='juggle','Sengoku launched before fourth actual hit in '+mode);
  else check(hit.targetVy>4*256&&hit.targetMode==='juggle','Sengoku fourth actual hit failed to launch');
  if(index<3)check(hit.hitstop<12,'Sengoku selected finisher hitstop before fourth actual hit');
  else check(hit.hitstop>=12,'Sengoku fourth actual hit lacks finisher hitstop');
 }
 return {side,mode,key,hits,blocks,moves,counterAfter:ctx.a.voyageSourceHits||0};
}
for(const side of [0,1])for(const mode of ['ground','air','lateOnly','skipFirst','block'])report.multiHits.push(multiHit(side,mode));
for(const id of ['opfa-sengoku','opfa-jabura','opfa-kaku'])for(const side of [0,1])for(const shortHop of [false,true]){
 const ctx=ready(id,side,shortHop),moves=[];
 for(let i=0;i<65;i++){const r=frame(ctx,i===5?16:i>=12&&(i-12)%6===0?32:0,{actorAir:true,targetAir:true});moves.push(...r.moves.map(m=>({tick:i,...m})));}
 const follow=moves.find(m=>m.slot==='airHeavy'&&m.from.mode==='move');
 check(!!follow,id+' form air A→B did not cancel, side '+side+(shortHop?' short hop':''));
 if(follow&&id==='opfa-sengoku')check(follow.from.t>=10,id+' time>10 air cancel started early');
 if(follow&&id!=='opfa-sengoku')check(follow.from.connected,id+' air contact cancel on whiff');
 report.airLinks.push({id,side,shortHop,moves});
}
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({branches:report.branches.length,multiHits:report.multiHits.length,airLinks:report.airLinks.length,findings:report.findings,output},null,2));
if(report.findings.length)process.exitCode=1;
