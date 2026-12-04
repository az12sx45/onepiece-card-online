// Execute the pinned engine, with legal attack input followed by an injected
// previous-source-state replay context. This checks conditional physics, not
// whether the unconverted source105/3111 command paths are player-reachable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [pack,output]=process.argv.slice(2);
assert(pack&&output,'usage: node --experimental-default-type=module check-source-air-physics.mjs PACK OUTPUT.json');
const digest=body=>createHash('sha256').update(body).digest('hex');
const read=name=>fs.readFileSync(path.join(pack,name));
const config=JSON.parse(read('pack-config.json')),manifestBody=read('manifest.json'),manifest=JSON.parse(manifestBody);
assert.equal(digest(manifestBody),config.manifestSha256);
const proofs=[];
for(const name of [config.modules.characters,'assets/match-BXnBdzW3.js']){
 const row=manifest.files.find(r=>r.path===name),body=read('files/'+name);assert(row,name);assert.equal(body.length,row.bytes);assert.equal(digest(body),row.sha256);proofs.push(row);
}
const asset=name=>import(pathToFileURL(path.resolve(pack,'files',name)));
const {t:roster}=await asset(config.modules.characters),{r:create,l:tick}=await asset('assets/match-BXnBdzW3.js');
const report={pack:config.pack,manifestSha256:config.manifestSha256,criticalAssets:proofs,createdAt:new Date().toISOString(),lift:[],offset:[],previous105:[],findings:[],limits:['Real tick/dispatch/collision engine; no browser or physical iOS.','Previous-source-state context is injected after an actual legal attack input. Reachability from original source105/3111 is a separate unverified adapter concern.','Air-contact fixtures hold combatants at the same height and keep the target near; velocity remains engine-owned except an explicit once-only sentinel probe.']};
const check=(ok,msg)=>{if(!ok)report.findings.push(msg);};
function move(ctx){return ctx.f.moves[ctx.a.move];}
function enter(id,side,source,previous=0,down=false,near=false){
 const state=create(...(side?['luffy',id]:[id,'luffy']));while(state.phase==='intro')tick(state,[0,0]);
 state.training=true;state.fullMeter=true;const a=state.fighters[side],b=state.fighters[1-side],f=roster.find(r=>r.id===id),facing=side?-1:1;
 a.x=(side?400:160)*256;a.y=b.y=90*256;a.vx=4*256*facing;a.vy=b.vy=0;a.mode=b.mode='air';a.health=b.health=30000;
 const button={600:16,610:32,620:64}[source],events=[];
 for(let i=0;i<6;i++){
  a.y=b.y=90*256;a.vy=b.vy=0;a.facing=facing;b.facing=-facing;b.x=a.x+facing*(near?29:350)*256;
  const keys=[0,0];keys[side]=(down?2:0)|(i===5?button:0);
  events.push(...tick(state,keys));
 }
 const ctx={id,side,source,previous,down,state,a,b,f,facing};
 check(events.some(e=>e.type==='move'&&e.side===side)&&move(ctx)?.voyageSourceState===source,id+' legal attack dispatch failed source'+source+' side'+side);
 check(!a.voyageSourceInitialDone,id+' initial physics ran before replay context injection');
 a.voyageFromState=previous;
 return ctx;
}
function step(ctx,holdHeight=false,near=false){
 const {a,b,state,side,facing}=ctx;
 a.facing=facing;b.facing=-facing;b.x=a.x+facing*(near?29:350)*256;
 if(holdHeight){a.y=b.y=90*256;b.vy=0;}
 const keys=[0,0];keys[side]=ctx.down?2:0;
 const events=tick(state,keys);
 return {t:a.t,frame:a.frame,mode:a.mode,source:move(ctx)?.voyageSourceState,y:a.y,vx:a.vx,vy:a.vy,lift:!!a.voyageSourceAirLift,initial:!!a.voyageSourceInitialDone,landed:!!a.voyageLanded,connected:a.connected,hits:events.filter(e=>e.type==='hit'&&e.attacker===side).length};
}
function liftCase(id,side,source,previous=0,down=false){
 const ctx=enter(id,side,source,previous,down,true),trace=[];let hits=0,firstLift,once;
 for(let i=0;i<40;i++){
  const r=step(ctx,true,true);hits+=r.hits;trace.push(r);
  if(r.lift&&!firstLift){
   firstLift=r;
   // A second hit-lift application would overwrite this downward sentinel.
   ctx.a.vx=777*ctx.facing;ctx.a.vy=-64;
   once=step(ctx,true,true);trace.push({...once,sentinelProbe:true});hits+=once.hits;
   check(once.mode==='move'&&once.source===source&&once.vy<0,id+' source'+source+' reapplied lift in same attack');
  }
  if(r.mode!=='move'||r.source!==source)break;
 }
 const expected=previous!==105&&(!down||source===620);
 check(hits>0,id+' source'+source+' physics fixture did not actually hit');
 check(!!firstLift===expected,id+' source'+source+' wrong lift gate previous'+previous+' down'+down);
 if(firstLift){const expectedVy=source===600?1.5:2;check(Math.abs(firstLift.vy-expectedVy*256)<=128,id+' source'+source+' wrong lift velocity '+firstLift.vy);}
 return {id,side,source,previous,down,hits,expectedLift:expected,firstLift,once,trace};
}
for(const id of ['opfa-luffy-v2','opfa-luffy-eastblue'])for(const side of [0,1]){
 for(const source of [600,610,620])for(const down of [false,true])report.lift.push(liftCase(id,side,source,0,down));
 report.lift.push(liftCase(id,side,620,105,false));
 for(const source of [600,610,620]){
  const normal=enter(id,side,source,0),offset=enter(id,side,source,3111),a=[],b=[];
  for(let i=0;i<4;i++){a.push(step(normal));b.push(step(offset));}
  const deltas=a.map((s,i)=>b[i].y-s.y);
  check(deltas.every(y=>y===50*256),id+' source'+source+' previous3111 offset absent or repeated: '+deltas);
  report.offset.push({id,side,source,previous:3111,deltas,normal:a,offset:b});
 }
 const prev=enter(id,side,620,105),first=step(prev),second=step(prev);
 check(first.vx===-2*256*prev.facing,id+' source620 previous105 vx branch failed');
 check(first.vy>3*256&&first.vy<=4*256,id+' source620 previous105 vy branch failed');
 check(second.vy<first.vy,id+' source620 previous105 initial velocity reapplied');
 report.previous105.push({id,side,first,second});
}
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pack:report.pack,manifestSha256:report.manifestSha256,liftCases:report.lift.length,offsetCases:report.offset.length,previous105Cases:report.previous105.length,findings:report.findings,output},null,2));
if(report.findings.length)process.exitCode=1;
