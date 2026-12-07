'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const sourceRoot=path.resolve(__dirname,'..');
const F=require(path.join(sourceRoot,'public/js/board_fighting_event.js')),old=require(path.join(sourceRoot,'tests/fixtures/board-fighting-schema2.js'));
const fighters=JSON.parse(fs.readFileSync(sourceRoot+'/public/board-fighting/roster.json','utf8')).fighters;
const V='four-seat-fixture-version';let serial=0;
const clone=value=>JSON.parse(JSON.stringify(value));
function game(count=1,humans=[0]){return {seed:'four-seat-state',phase:'main',round:3,currentPlayerIndex:0,resolutionLock:true,players:Array.from({length:count},(_,i)=>({id:'world-'+i,name:'船長'+i,controller:humans.includes(i)?'human':'cpu',coins:1000,inventory:{items:{}},crew:[{id:'crew-'+i,hp:50}],location:{kind:'route',routeId:'route-fixture',tileIndex:2}})),boardData:{seaTiles:[{id:'tile-fixture',routeId:'route-fixture',index:2}]}};}
function rng(seed=13){return max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};}
function context(g,extra={}){return {controlledPlayerIds:g.players.map(p=>p.id),canStart:true,canResume:true,isHost:true,providerAvailable:true,competitionVersion:2,fighters,randomInt:rng(),...extra};}
function start(g,mod=F,ctx=context(g),extra={}){return mod.apply(g,{type:'start',commandId:'start-'+(++serial),eventId:mod.eventIdFor(g,'tile-fixture'),tileId:'tile-fixture',providerVersion:V,transport:'online',briefingVersion:2,...extra},ctx).game;}
function cmd(g,type,extra={}){const t=g.activeFightingTournament;return {type,commandId:type+'-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,...extra};}
function act(g,type,extra={},mod=F,ctx=context(g)){return mod.apply(g,cmd(g,type,extra),ctx).game;}
function draftAll(g,mod=F,ctx=context(g)){
 let t=g.activeFightingTournament;
 if(t.briefingPending){g=act(g,t.competitionChoice?'choose-competition':'complete-briefing',{playerId:t.source.playerId,...(t.competitionChoice?{offerSlotId:'competition-0'}:{})},mod,ctx);}
 for(let n=0;g.activeFightingTournament.status==='drafting';n++){
  assert(n<4,'draft must finish with at most four world humans');const e=mod.draftCurrent(g.activeFightingTournament);assert.equal(g.activeFightingTournament.participants.find(p=>p.id===e.playerId).controller,'human');
  g=act(g,'draw',{playerId:e.playerId},mod,ctx);g=act(g,'lock',{playerId:e.playerId},mod,ctx);
 }
 return g;
}
function completeCurrent(g,winnerSide,mod=F,ctx=context(g)){
 const t=g.activeFightingTournament,m=mod.currentMatch(t);assert(m);
 for(const pid of mod.readyPlayers(t,m))if(!g.activeFightingTournament.rounds.flatMap(r=>r.matches).find(r=>r.id===m.id).ready.includes(pid))g=act(g,'ready',{playerId:pid,matchId:m.id,attempt:m.attempt},mod,ctx);
 for(const pid of mod.requiredReporters(g.activeFightingTournament,m)){
  const nonce='nonce-'+pid+'-'+(++serial);g=act(g,'opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce,providerVersion:V},mod,ctx);
  const now=g.activeFightingTournament;
  g=act(g,'result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce,providerVersion:V,winnerSide,p1Character:mod.draftEntry(now,m.p1)?.character||'legacy-a',p2Character:mod.draftEntry(now,m.p2)?.character||'legacy-b',stage:'stage-fixture'},mod,ctx);
 }
 return g;
}
function finish(g,sideFor,mod=F,ctx=context(g)){for(let n=0;g.activeFightingTournament.status!=='ranking';n++){assert(n<6);g=completeCurrent(g,sideFor(mod.currentMatch(g.activeFightingTournament),g.activeFightingTournament),mod,ctx);}return g;}

for(const count of [1,2,3,4])test(`world ${count} creates fixed four seats and six pairings without world mutations`,()=>{
 const g=game(count),before=clone(g),next=start(g),t=next.activeFightingTournament;
 assert.equal(t.schemaVersion,3);assert.equal(t.participants.length,4);assert.equal(t.participants.filter(p=>p.origin==='world').length,count);
 assert.equal(t.participants.filter(p=>p.origin==='tournament').length,4-count);assert.equal(new Set(t.participants.map(p=>p.id)).size,4);assert.deepEqual(g,before);assert.deepEqual(next.players,before.players);
 assert.deepEqual(F.normalize(clone(t),next),t);assert.equal(t.rounds.length,3);assert.equal(t.rounds.flatMap(r=>r.matches).length,6);
 const pairings=t.rounds.flatMap(r=>r.matches).map(m=>[m.p1,m.p2].sort().join('|'));assert.equal(new Set(pairings).size,6);
 for(const p of t.participants)assert.equal(t.rounds.flatMap(r=>r.matches).filter(m=>[m.p1,m.p2].includes(p.id)).length,3);
 assert(t.draft.entries.every(e=>e.history.length===0&&!e.locked));assert.equal(t.briefingPending,true);assert.deepEqual(t.competitionChoice.offers.map(o=>o.kind),['fighting','fighting']);
});

test('synthetic IDs remain collision-safe and names deterministic even for a world reserved-looking ID',()=>{
 const g=game(2);g.players[0].id='foxy-cpu:1';g.players[1].id='foxy-cpu:2';const t=start(g).activeFightingTournament;
 assert.deepEqual(t.participants.filter(p=>p.origin==='tournament').map(p=>p.id).sort(),['foxy-cpu:3','foxy-cpu:4']);assert.deepEqual(F.normalize(t,{...g,activeFightingTournament:t}),t);
});

test('new normalization rejects generated CPU identity, origin, controller and source forgery',()=>{
 const g=start(game(1)),base=g.activeFightingTournament;
 for(const mutate of [
  t=>{t.participants.find(p=>p.origin==='tournament').id='forged-cpu';},
  t=>{t.participants.find(p=>p.origin==='tournament').controller='human';},
  t=>{t.participants.find(p=>p.origin==='world').origin='tournament';},
  t=>{const a=t.participants.find(p=>p.origin==='world'),b=t.participants.find(p=>p.origin==='tournament');[a.origin,b.origin]=[b.origin,a.origin];},
  t=>{t.source.playerId=t.participants.find(p=>p.origin==='tournament').id;},
  t=>{t.participants.pop();}
 ]){const t=clone(base);mutate(t);assert.throws(()=>F.normalize(t,g),/fighting_/);}
});

test('four-seat briefing keeps CPU histories empty until second-card selection, then auto-drafts each added CPU without charge',()=>{
 const g0=game(1),ctx=context(g0,{randomInt:max=>max-1}),g1=start(g0,F,ctx),t=g1.activeFightingTournament;
 assert(t.draft.entries.every(e=>e.character===null&&e.history.length===0));const g2=act(g1,'choose-competition',{playerId:t.source.playerId,offerSlotId:'competition-1'},F,ctx);
 assert.equal(g2.players[0].coins,1000);assert.equal(g2.activeFightingTournament.challengeKind,'fighting');assert.equal(g2.activeFightingTournament.competitionChoice.selectedSlotId,'competition-1');
 const done=draftAll(g2,F,ctx);assert.equal(done.activeFightingTournament.status,'preparing');assert(done.activeFightingTournament.draft.entries.every(e=>e.locked&&e.history.length===1));assert.equal(new Set(done.activeFightingTournament.draft.entries.map(e=>e.character)).size,4);assert.equal(done.players[0].coins,1000);
});

test('world rerolls still cost 200, stop at three and cannot manipulate a generated CPU draft',()=>{
 let g=start(game(1)),t=g.activeFightingTournament;g=act(g,'choose-competition',{playerId:t.source.playerId,offerSlotId:'competition-0'});
 const pid=F.draftCurrent(g.activeFightingTournament).playerId;assert.equal(pid,g.players[0].id);g=act(g,'draw',{playerId:pid});for(let i=0;i<3;i++)g=act(g,'reroll',{playerId:pid});
 assert.equal(g.players[0].coins,400);assert.equal(F.draftEntry(g.activeFightingTournament,pid).history.length,4);assert.throws(()=>act(g,'reroll',{playerId:pid}),/fighting_cannot_reroll/);
 const derived=g.activeFightingTournament.participants.find(p=>p.origin==='tournament');assert.throws(()=>act(g,'draw',{playerId:derived.id}),/fighting_not_draft_player/);
});

test('all six matches settle four-place ranking but only original world wallets and items',()=>{
 const g0=game(1),worldId=g0.players[0].id;let g=draftAll(start(g0));
 g=finish(g,m=>m.p1===worldId?0:m.p2===worldId?1:0);
 const t=g.activeFightingTournament;assert.equal(t.status,'ranking');assert.equal(t.rewards.length,4);assert.equal(F.standings(t).find(r=>r.playerId===worldId).rank,1);
 assert.equal(g.players.length,1);assert.equal(g.players[0].coins,1000);assert.equal(g.players[0].inventory.items.evolution_material_chest,1);
 for(const r of t.rewards.filter(r=>r.playerId!==worldId))assert.deepEqual({eligible:r.eligible,coins:r.coins,items:r.items},{eligible:false,coins:0,items:[]});
 assert.deepEqual(g.players[0].location,g0.players[0].location);assert.deepEqual(g.players[0].crew,g0.players[0].crew);assert.deepEqual(F.normalize(t,g),t);
 const view=F.markup(t,{controlledPlayerIds:[worldId],canResume:true});assert.match(view,/競技CPU・不領獎懲/);
});

test('losing world entrant is fourth among CPU seats and fee clamps at zero',()=>{
 const g0=game(1),worldId=g0.players[0].id;g0.players[0].coins=50;let g=draftAll(start(g0));g=finish(g,m=>m.p1===worldId?1:m.p2===worldId?0:0);
 assert.equal(F.standings(g.activeFightingTournament).find(r=>r.playerId===worldId).rank,4);assert.equal(g.players[0].coins,0);assert.deepEqual(g.players[0].inventory.items,{});
});

test('all-draw tie gives each world first-place chest, generated first-place CPUs no prize',()=>{
 const g0=game(3,[0,1,2]);const g=finish(draftAll(start(g0)),()=>2),t=g.activeFightingTournament;
 assert(F.standings(t).every(r=>r.rank===1));assert(g.players.every(p=>p.coins===1000&&p.inventory.items.evolution_material_chest===1));assert.equal(t.rewards.filter(r=>r.eligible===false).length,1);assert.deepEqual(t.rewards.find(r=>r.eligible===false).items,[]);
});

test('stored schema3 reward eligibility cannot be forged into a synthetic claim',()=>{
 const g=finish(draftAll(start(game(1))),()=>2),t=clone(g.activeFightingTournament),r=t.rewards.find(r=>r.eligible===false);r.eligible=true;r.items=[{itemId:'evolution_material_chest',quantity:1}];assert.throws(()=>F.normalize(t,g),/fighting_changed_rewards/);
});

test('cancel and completeResume keep world roster and advance using original world count only',()=>{
 const g0=game(1),started=start(g0),t=started.activeFightingTournament;
 const cancelled=act(started,'cancel',{playerId:t.source.playerId});assert(cancelled.activeFightingTournament.draft.entries.every(e=>!e.character));
 const resume=F.completeResume(cancelled).game;resume.currentPlayerIndex=0;resume.round=4;
 assert.equal(resume.players.length,1);assert.deepEqual(resume.players,g0.players);assert(F.permitsSnapshot(cancelled,resume,'fighting-resume'));assert.equal(resume.fightingEventReceipts.length,1);
});

for(const count of [2,3])for(const version of [1,2])test(`legacy schema${version} active ${count}-world save and result remain byte-equivalent`,()=>{
 const g0=game(count,[]),ctx=context(g0),extra=version===1?{briefingVersion:undefined}:{};if(version===1)delete ctx.fighters;
 let g=start(g0,old,ctx,extra);if(version===2)g=draftAll(g,old,ctx);g=completeCurrent(g,0,old,ctx);
 const t=clone(g.activeFightingTournament),before=JSON.stringify(t);assert.equal(t.schemaVersion,version);assert.equal(t.participants.length,count);assert.equal(JSON.stringify(F.normalize(t,g)),before);assert.equal(JSON.stringify(t),before);
 assert.deepEqual(F.rewardPlan(t),old.rewardPlan(t));assert.equal(F.requiredReporters(t,t.rounds[0].matches[0])[0],old.requiredReporters(t,t.rounds[0].matches[0])[0]);
 assert.doesNotMatch(F.markup(t,{controlledPlayerIds:g.players.map(p=>p.id),canResume:true}),/本場固定四位/);
});

test('schema3 CPU-only reporters always use world source, never derived socket identity',()=>{
 const g=draftAll(start(game(1))),t=g.activeFightingTournament,derived=new Set(t.participants.filter(p=>p.origin==='tournament').map(p=>p.id));const cpuPairs=t.rounds.flatMap(r=>r.matches).filter(m=>derived.has(m.p1)&&derived.has(m.p2));assert.equal(cpuPairs.length,3);
 for(const m of cpuPairs){assert.deepEqual(F.requiredReporters(t,m),[g.players[0].id]);assert.equal(F.matchReady(t,m),true);assert.deepEqual(F.readyPlayers(t,m),[]);}
});

for(const sourceIndex of [0,1])test(`actual service source ${sourceIndex===0?'human':'world CPU under host'} controls CPU-only opened/result/retry using world IDs only`,()=>{
 const source=fs.readFileSync(sourceRoot+'/server/board-fighting.js','utf8'),module={exports:{}};
 const requireService=require('node:module').createRequire(path.join(sourceRoot,'server/board-fighting.js'));
 vm.runInNewContext('(function(require,module,exports){'+source+'\n})',{Buffer})(name=>name==='../public/js/board_fighting_event'?F:requireService(name),module,module.exports);
 const g0=game(2,[0]);g0.currentPlayerIndex=sourceIndex;const room={roomCode:'QA',gamePayload:{gameState:g0,battleState:null},gameVersion:1,sockets:new Map([['socket',{userId:'world-0',clientId:'client-0',host:true}]])},socket={id:'socket',data:{boardRoomCode:'QA'}};
 const service=module.exports.createBoardFightingService({rooms:new Map([['QA',room]]),io:{to:()=>({emit(){}})},stateSender:{broadcast(){},send(){}},canDrivePlayer:(p,r,m)=>p.controller==='cpu'?m.host:p.id===m.userId,isRoomHost:(r,m)=>m.host,sanitizeRoomCode:s=>s,resolveProvider:async()=>({available:true,version:V,fighters})});
 const capability=service.handle(socket,{type:'capability',roomCode:'QA',available:true,protocol:1,providerVersion:V,competitionVersion:2,tournamentVersion:F.schemaVersion});assert.equal(capability.capabilities.available,true);
 const started=service.handle(socket,{type:'start',roomCode:'QA',commandId:'service-start',eventId:F.eventIdFor(g0,'tile-fixture'),tileId:'tile-fixture',providerVersion:V,transport:'online',briefingVersion:2,baseVersion:1},{fighters});assert.equal(started.ok,true);
 room.gamePayload.gameState=draftAll(room.gamePayload.gameState);let g=room.gamePayload.gameState,t=g.activeFightingTournament;
 while(F.currentMatch(t)&&[F.currentMatch(t).p1,F.currentMatch(t).p2].some(pid=>t.participants.find(p=>p.id===pid).controller==='human')){g=completeCurrent(g,0);room.gamePayload.gameState=g;t=g.activeFightingTournament;}
 const m=F.currentMatch(t),ctx=service.context(room,socket);assert(m);assert.deepEqual(F.requiredReporters(t,m),[t.source.playerId]);assert(ctx.controlledPlayerIds.includes(t.source.playerId));assert(ctx.controlledPlayerIds.every(pid=>g.players.some(p=>p.id===pid)));assert(!ctx.controlledPlayerIds.some(pid=>t.participants.some(p=>p.id===pid&&p.origin==='tournament')));
 const derivedId=[m.p1,m.p2].find(pid=>t.participants.find(p=>p.id===pid).origin==='tournament');assert(derivedId);
 const before=clone(room.gamePayload),versionBefore=room.gameVersion;
 const bad=service.handle(socket,{...cmd(g,'opened',{playerId:derivedId,matchId:m.id,attempt:m.attempt,nonce:'forged-derived-nonce',providerVersion:V}),roomCode:'QA',baseVersion:room.gameVersion});assert.equal(bad.ok,false);assert.equal(bad.error,'fighting_not_participant');assert.equal(JSON.stringify(room.gamePayload),JSON.stringify(before));assert.equal(room.gameVersion,versionBefore);
 const accepted=service.handle(socket,{...cmd(g,'opened',{playerId:t.source.playerId,matchId:m.id,attempt:m.attempt,nonce:'service-real-reporter-nonce',providerVersion:V}),roomCode:'QA',baseVersion:room.gameVersion});assert.equal(accepted.ok,true);
 const retry=service.handle(socket,{...cmd(room.gamePayload.gameState,'retry',{playerId:t.source.playerId,matchId:m.id,attempt:m.attempt}),roomCode:'QA',baseVersion:room.gameVersion});assert.equal(retry.ok,true);
 let current=F.currentMatch(room.gamePayload.gameState.activeFightingTournament);assert.equal(current.attempt,m.attempt+1);assert.deepEqual(current.openings,[]);
 const opened=service.handle(socket,{...cmd(room.gamePayload.gameState,'opened',{playerId:t.source.playerId,matchId:m.id,attempt:current.attempt,nonce:'service-retry-nonce',providerVersion:V}),roomCode:'QA',baseVersion:room.gameVersion});assert.equal(opened.ok,true);
 const afterOpen=room.gamePayload.gameState.activeFightingTournament;
 const result=service.handle(socket,{...cmd(room.gamePayload.gameState,'result',{playerId:t.source.playerId,matchId:m.id,attempt:current.attempt,nonce:'service-retry-nonce',providerVersion:V,winnerSide:0,p1Character:F.draftEntry(afterOpen,m.p1).character,p2Character:F.draftEntry(afterOpen,m.p2).character,stage:'fixture-stage'}),roomCode:'QA',baseVersion:room.gameVersion});assert.equal(result.ok,true);assert(room.gamePayload.gameState.activeFightingTournament.rounds.flatMap(r=>r.matches).find(r=>r.id===m.id).result);
});

test('runner automatically opens derived CPU pair using explicit strict native keys and advances after scoped result plus true closed fixture',async()=>{
 let g=draftAll(start(game(1))),t=g.activeFightingTournament;
 while(F.currentMatch(t)&&[F.currentMatch(t).p1,F.currentMatch(t).p2].some(pid=>t.participants.find(p=>p.id===pid).controller==='human')){g=completeCurrent(g,0);t=g.activeFightingTournament;}
 const m=F.currentMatch(t),requests=[],queue=[],closed=[];let native=false;
 const bridge={protocol:1,providerVersion:V,available:()=>true,open:async request=>{requests.push(clone(request));native=true;return {opened:true,nonce:'native-cpu-pair-nonce'};},poll:async()=>queue.splice(0),close:async binding=>{closed.push(clone(binding));native=false;queue.push({protocol:1,type:'closed',...binding,data:{reason:'native-close'}});return {closed:true};}};
 const errors=[],runner=F.createRunner({getTournament:()=>g.activeFightingTournament,controlledPlayerIds:()=>g.players.map(p=>p.id),getBridge:()=>bridge,send:async command=>{g=F.apply(g,cmd(g,command.type,command),context(g)).game;},onError:error=>errors.push(error.code||error.message),closePolls:1});
 await runner.tick();assert.equal(requests.length,1);assert.equal(requests[0].mode,'cpuVsCpu');for(const side of ['p1','p2'])assert.deepEqual(Object.keys(requests[0][side]).sort(),['character','controller','name','playerId']);assert(!JSON.stringify(requests[0]).includes('origin'));
 assert.equal(g.activeFightingTournament.rounds.flatMap(r=>r.matches).find(r=>r.id===m.id).openings[0].playerId,g.players[0].id);
 queue.push({protocol:1,type:'match-result',eventId:t.eventId,matchId:m.id,nonce:'native-cpu-pair-nonce',data:{providerVersion:V,winnerSide:0,p1Character:requests[0].p1.character,p2Character:requests[0].p2.character,stage:'fixture-stage'}});
 await runner.tick();assert.equal(errors.length,0);assert(closed.some(binding=>binding.matchId===m.id));assert.notEqual(runner.state()?.matchId,m.id);assert(g.activeFightingTournament.rounds.flatMap(r=>r.matches).find(r=>r.id===m.id).result);
 // A following CPU-only bout may auto-open in that same tick. It must have a
 // new match binding; normal explicit cleanup drains its genuine closed fixture.
 await runner.close();assert.equal(native,false);assert.equal(runner.state(),null);
});
