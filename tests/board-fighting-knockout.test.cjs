'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),F=require(path.join(ROOT,'public/js/board_fighting_event.js'));
const old3=require(path.join(ROOT,'tests/fixtures/board-fighting-schema3.js')),old2=require(path.join(ROOT,'tests/fixtures/board-fighting-schema2.js'));
const fighters=JSON.parse(fs.readFileSync(path.join(ROOT,'public/board-fighting/roster.json'),'utf8')).fighters;
const V='knockout-fixture-version',clone=x=>JSON.parse(JSON.stringify(x));let serial=0;
function game(count=1,humans=[0]){return {seed:'knockout-state',phase:'main',round:3,currentPlayerIndex:0,resolutionLock:true,players:Array.from({length:count},(_,i)=>({id:'world-'+i,name:'船長'+i,controller:humans.includes(i)?'human':'cpu',coins:1000,inventory:{items:{}},crew:[{id:'crew-'+i,hp:50}],location:{kind:'route',routeId:'route-fixture',tileIndex:2}}))};}
function rng(seed=13){return max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};}
function context(g,extra={}){return {controlledPlayerIds:g.players.map(p=>p.id),canStart:true,canResume:true,isHost:true,providerAvailable:true,competitionVersion:2,fighters,randomInt:rng(),...extra};}
function start(g,mod=F,ctx=context(g),extra={}){return mod.apply(g,{type:'start',commandId:'start-'+(++serial),eventId:mod.eventIdFor(g,'tile-fixture'),tileId:'tile-fixture',providerVersion:V,transport:'online',briefingVersion:2,...extra},ctx).game;}
function command(g,type,extra={}){const t=g.activeFightingTournament;return {type,commandId:type+'-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,...extra};}
function act(g,type,extra={},mod=F,ctx=context(g)){return mod.apply(g,command(g,type,extra),ctx).game;}
function draft(g,mod=F,ctx=context(g)){
 const t=g.activeFightingTournament;if(t.briefingPending)g=act(g,t.competitionChoice?'choose-competition':'complete-briefing',{playerId:t.source.playerId,...(t.competitionChoice?{offerSlotId:'competition-0'}:{})},mod,ctx);
 for(let n=0;g.activeFightingTournament.status==='drafting';n++){assert(n<4);const pid=mod.draftCurrent(g.activeFightingTournament).playerId;g=act(g,'draw',{playerId:pid},mod,ctx);g=act(g,'lock',{playerId:pid},mod,ctx);}return g;
}
function ready(g,mod=F,ctx=context(g)){const t=g.activeFightingTournament,m=mod.currentMatch(t);for(const pid of mod.readyPlayers(t,m))if(!m.ready.includes(pid))g=act(g,'ready',{playerId:pid,matchId:m.id,attempt:m.attempt},mod,ctx);return g;}
function complete(g,side=0,mod=F,ctx=context(g)){
 g=ready(g,mod,ctx);const t=g.activeFightingTournament,m=mod.currentMatch(t);
 for(const pid of mod.requiredReporters(t,m)){
  const nonce='nonce-'+(++serial);g=act(g,'opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce,providerVersion:V},mod,ctx);
  g=act(g,'result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce,providerVersion:V,winnerSide:side,p1Character:mod.draftEntry(t,m.p1)?.character||'legacy-a',p2Character:mod.draftEntry(t,m.p2)?.character||'legacy-b',stage:'fixture-stage'},mod,ctx);
 }return g;
}
function quickCommand(g,extra={}){const t=g.activeFightingTournament,m=F.currentMatch(t);return command(g,'quick-cpu',{commandId:`fighting-quick:${t.eventId}:${m.id}:${m.attempt}`,playerId:t.source.playerId,matchId:m.id,attempt:m.attempt,...extra});}
function quick(g,side=0,extra={}){return F.apply(g,quickCommand(g),context(g,{quickCpuAuthority:'server',randomInt:max=>{assert.equal(max,2);return side;},...extra}));}
function allCpu(){return draft(start(game(1,[])));}
function finish(g,choose=()=>0){for(let i=0;g.activeFightingTournament.status!=='ranking';i++){assert(i<4);g=complete(g,choose(F.currentMatch(g.activeFightingTournament),g.activeFightingTournament));}return g;}
function current(g){return F.currentMatch(g.activeFightingTournament);}

for(const count of [1,2,3,4])test(`new ${count}-world game has four tournament seats, four matches and unchanged world state`,()=>{
 const before=game(count),next=start(before),t=next.activeFightingTournament;
 assert.equal(F.schemaVersion,4);assert.equal(t.schemaVersion,4);assert.equal(t.participants.length,4);assert.equal(t.participants.filter(p=>p.origin==='world').length,count);assert.deepEqual(next.players,before.players);assert(!before.activeFightingTournament);
 assert.deepEqual(t.rounds.map(r=>[r.label,r.matches.length]),[['準決賽',2],['季軍戰',1],['冠軍戰',1]]);
 const first=t.rounds[0].matches;assert.equal(new Set(first.flatMap(m=>[m.p1,m.p2])).size,4);assert(t.rounds.slice(1).every(r=>r.matches[0].p1===null&&r.matches[0].p2===null));
 assert.deepEqual(t.competitionChoice.offers.map(o=>o.kind),['fighting','fighting']);assert.equal(t.briefingPending,true);assert(t.draft.entries.every(e=>e.character===null));assert.deepEqual(F.normalize(t,next),t);
});

test('semifinal winners/losers bind distinct placement matches, each entrant plays exactly twice',()=>{
 let g=draft(start(game(4,[0,1,2,3]))),t=g.activeFightingTournament;const a=clone(current(g));g=complete(g,0);assert.equal(g.activeFightingTournament.rounds[1].matches[0].p1,null);
 const b=clone(current(g));g=complete(g,1);t=g.activeFightingTournament;assert.deepEqual([current(g).p1,current(g).p2],[a.p2,b.p1]);assert.deepEqual([t.rounds[2].matches[0].p1,t.rounds[2].matches[0].p2],[a.p1,b.p2]);
 g=complete(g,0);assert.equal(current(g).label,'冠軍戰');g=complete(g,1);t=g.activeFightingTournament;
 assert.equal(t.status,'ranking');assert.deepEqual(F.standings(t).map(p=>p.playerId),[b.p2,a.p1,a.p2,b.p1]);assert.deepEqual(F.standings(t).map(p=>p.rank),[1,2,3,4]);assert(F.standings(t).every(p=>p.played===2&&!p.tied));assert.deepEqual(F.normalize(t,g),t);
 const ranks=new Map(F.standings(t).map(p=>[p.playerId,p.rank]));for(const p of g.players){assert.equal(p.coins,ranks.get(p.id)===2?1300:ranks.get(p.id)>=3?800:1000);assert.equal(p.inventory.items.evolution_material_chest||0,ranks.get(p.id)===1?1:0);}
});

test('all four place outcomes grant only world assets and preserve IDs, crew, position and world turn',()=>{
 for(const desired of [1,2,3,4]){
  const base=game(1),pid=base.players[0].id;base.players[0].coins=50;
  const g=finish(draft(start(base)),(m)=>{if(![m.p1,m.p2].includes(pid))return 0;const wantsWin=m.label.startsWith('準決賽')?desired<=2:desired===1||desired===3;return (m.p1===pid)===wantsWin?0:1;});
  const t=g.activeFightingTournament;assert.equal(F.standings(t).find(p=>p.playerId===pid).rank,desired);assert.equal(g.players.length,1);assert.equal(g.players[0].coins,desired===2?350:desired>=3?0:50);assert.equal(g.players[0].inventory.items.evolution_material_chest||0,desired===1?1:0);
  assert.deepEqual(g.players[0].crew,base.players[0].crew);assert.deepEqual(g.players[0].location,base.players[0].location);assert.equal(g.currentPlayerIndex,base.currentPlayerIndex);assert.equal(g.round,base.round);
  assert(t.rewards.filter(r=>r.playerId!==pid).every(r=>r.eligible===false&&r.coins===0&&r.items.length===0));
  const forged=clone(t);forged.rewards.find(r=>!r.eligible).eligible=true;assert.throws(()=>F.normalize(forged,g),/fighting_changed_rewards/);
 }
});

test('new bracket rejects altered slots, premature placement play, generated identity or world-source forgery',()=>{
 const g=draft(start(game(1))),t=g.activeFightingTournament;
 for(const mutate of [v=>{v.rounds[1].matches[0].p1=v.participants[0].id;},v=>{v.rounds[0].matches.reverse();},v=>{v.rounds[1].label='決賽';},v=>{v.participants.find(p=>p.origin==='tournament').controller='human';},v=>{v.source.playerId=v.participants.find(p=>p.origin==='tournament').id;}]){const bad=clone(t);mutate(bad);assert.throws(()=>F.normalize(bad,g),/fighting_/);}
 assert.equal(F.matchReady(t,t.rounds[1].matches[0]),false);
});

test('agreed human draw archives exact nonce proof and rematches same characters without ranking, money or RNG',()=>{
 let g=draft(start(game(4,[0,1,2,3]))),m=clone(current(g));const before=clone(g),characters=clone(g.activeFightingTournament.draft.entries),ctx=context(g,{randomInt:()=>assert.fail('draw must not randomize a winner')});
 g=complete(g,2,F,ctx);const now=current(g);assert.equal(now.id,m.id);assert.equal(now.attempt,2);assert.equal(now.result,null);assert.equal(now.drawCount,1);assert.equal(now.replays.length,1);assert(now.replays[0].reports.every(r=>r.winnerSide===2));assert.equal(now.replays[0].openings.length,2);assert.deepEqual(now.openings,[]);assert.deepEqual(now.ready,[]);assert.deepEqual(now.reports,[]);assert.equal(now.roomCode,'');assert.equal(g.activeFightingTournament.status,'preparing');assert.deepEqual(g.activeFightingTournament.draft.entries,characters);assert.deepEqual(g.players,before.players);assert.equal(g.activeFightingTournament.rewards,null);assert.deepEqual(F.normalize(g.activeFightingTournament,g),g.activeFightingTournament);
 assert.throws(()=>act(g,'opened',{playerId:m.p1,matchId:m.id,attempt:1,nonce:'late-old-attempt',providerVersion:V}),/fighting_wrong_match/);
 const forged=clone(g.activeFightingTournament);forged.rounds[0].matches[0].replays[0].reports[0].winnerSide=0;assert.throws(()=>F.normalize(forged,g),/fighting_unconfirmed_draw_replay/);
 g=complete(g,1);assert.notEqual(current(g).id,m.id);assert.equal(g.activeFightingTournament.rounds[0].matches[0].result.method,'engine');
});

test('draw histories remain bounded across reconnect, without limiting fair rematches',()=>{
 let g=draft(start(game(1,[])));for(let i=0;i<18;i++)g=complete(g,2);
 const m=current(g);assert.equal(m.attempt,19);assert.equal(m.drawCount,18);assert.equal(m.replays.length,16);assert.equal(m.replays[0].attempt,3);assert.deepEqual(F.normalize(g.activeFightingTournament,g),g.activeFightingTournament);g=complete(g,0);assert.notEqual(current(g).id,m.id);
});

test('fair quick result is authoritative, saved exactly once, replayable after reconnect and never a forged engine report',()=>{
 const g=allCpu(),m=current(g),cmd=quickCommand(g);let rolls=0;const ctx=context(g,{quickCpuAuthority:'server',randomInt:n=>{rolls++;assert.equal(n,2);return 1;}});
 const first=F.apply(g,cmd,ctx),t=first.game.activeFightingTournament,result=t.rounds[0].matches[0].result;assert.equal(rolls,1);assert.deepEqual(result,{winnerSide:1,winnerId:m.p2,method:'fair-draw',authority:'server',commandId:cmd.commandId,actorId:t.source.playerId});assert.deepEqual(t.rounds[0].matches[0].reports,[]);assert.deepEqual(t.rounds[0].matches[0].openings,[]);assert.deepEqual(F.normalize(t,first.game),t);
 const restored=clone(first.game),dupe=F.apply(restored,{...cmd,expectedRevision:0,baseVersion:-1},ctx);assert.equal(dupe.changed,false);assert.equal(dupe.duplicate,true);assert.equal(rolls,1);assert.strictEqual(dupe.game,restored);
 assert.throws(()=>F.apply(restored,{...cmd,playerId:'forged-world-source'},ctx),/fighting_conflicting_retry/);assert.equal(rolls,1);
});

test('quick is never allowed for human matches, arbitrary source/authority, client winner/nonce or stale attempt',()=>{
 const g=allCpu(),cases=[{playerId:'foxy-cpu:1'},{attempt:0},{winnerSide:1},{nonce:'client-nonce'},{nativeClosed:true},{character:'luffy'}];let rolls=0;const ctx=context(g,{quickCpuAuthority:'server',randomInt:()=>{rolls++;return 0;}});
 for(const x of cases)assert.throws(()=>F.apply(g,quickCommand(g,x),ctx),/fighting_/);for(const extra of [{quickCpuAuthority:'local'},{quickCpuAuthority:undefined},{canResume:false}])assert.throws(()=>F.apply(g,quickCommand(g),{...ctx,...extra}),/fighting_/);assert.equal(rolls,0);
 const human=draft(start(game(4,[0,1,2,3])));assert.throws(()=>quick(human),/fighting_quick_cpu_only/);
});

test('watched match cannot be quick-settled; retry isolates late results and allows new unopened attempt',()=>{
 let g=allCpu();const m=clone(current(g)),pid=g.activeFightingTournament.source.playerId;g=act(g,'opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'watch-nonce',providerVersion:V});assert.throws(()=>quick(g),/fighting_quick_unopened_only/);
 g=act(g,'retry',{playerId:pid,matchId:m.id,attempt:m.attempt});assert.equal(current(g).attempt,2);g=quick(g).game;
 assert.throws(()=>act(g,'result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'watch-nonce',providerVersion:V,winnerSide:1}),/fighting_wrong_match/);assert.equal(g.activeFightingTournament.rounds[0].matches[0].result.method,'fair-draw');
});

test('engine result first wins; quick result first likewise cannot be replaced by a late native result',()=>{
 const g=allCpu(),m=clone(current(g)),settled=complete(g,0);assert.throws(()=>F.apply(settled,quickCommand(g,{expectedRevision:settled.activeFightingTournament.revision}),context(g,{quickCpuAuthority:'server',randomInt:()=>assert.fail('late quick cannot roll')})),/fighting_wrong_match/);
 const q=quick(g,1).game;assert.throws(()=>act(q,'opened',{playerId:g.players[0].id,matchId:m.id,attempt:m.attempt,nonce:'late-open',providerVersion:V}),/fighting_wrong_match/);assert.equal(q.activeFightingTournament.rounds[0].matches[0].result.winnerId,m.p2);
});

test('all four quick CPU matches create unique final ranks and only one source-world reward',()=>{
 let g=allCpu();for(let i=0;i<4;i++)g=quick(g,i%2).game;const t=g.activeFightingTournament;assert.equal(t.status,'ranking');assert.deepEqual(F.standings(t).map(r=>r.rank),[1,2,3,4]);assert.equal(t.rounds.flatMap(r=>r.matches).length,4);assert(t.rounds.flatMap(r=>r.matches).every(m=>m.result.method==='fair-draw'));assert.equal(t.rewards.filter(r=>r.eligible).length,1);assert.deepEqual(F.normalize(t,g),t);
});

test('explicit local private authority can draw, online authority cannot masquerade as local',()=>{
 const base=game(1,[]);let g=draft(start(base,F,context(base),{transport:'local'}));assert.throws(()=>quick(g),/fighting_quick_authority_required/);g=quick(g,0,{quickCpuAuthority:'local'}).game;assert.equal(g.activeFightingTournament.rounds[0].matches[0].result.authority,'local');
});

test('placement rank rewards and one world turn resume remain fenced against ordinary snapshots',()=>{
 let g=finish(draft(start(game(1))));const t=g.activeFightingTournament;g=act(g,'resume',{playerId:t.source.playerId});const resumed=F.completeResume(g).game;resumed.currentPlayerIndex=0;resumed.round++;
 assert.equal(resumed.players.length,1);assert.equal(resumed.activeFightingTournament,null);assert.equal(resumed.fightingEventReceipts.length,1);assert(F.permitsSnapshot(g,resumed,'fighting-resume'));assert(!F.permitsSnapshot(g,resumed,'ordinary-sync'));const bad=clone(resumed);bad.players[0].coins++;assert(!F.permitsSnapshot(g,bad,'fighting-resume'));
});

for(const version of [1,2,3])test(`active schema${version} retains original round-robin schedule, draw rules and assets with new module`,()=>{
 const legacy=version===3?old3:old2,base=game(3,[]),ctx=context(base);if(version===1)delete ctx.fighters;
 let old=start(base,legacy,ctx,version===1?{briefingVersion:undefined}:{});if(version!==1)old=draft(old,legacy,ctx);
 const original=clone(old.activeFightingTournament);assert.equal(original.schemaVersion,version);assert.deepEqual(F.normalize(original,old),original);assert.deepEqual(F.rewardPlan(original),legacy.rewardPlan(original));
 const beforeSerial=serial,nextNew=complete(clone(old),2,F,ctx);serial=beforeSerial;const nextOld=complete(clone(old),2,legacy,ctx);assert.deepEqual(nextNew,nextOld);assert.equal(nextNew.activeFightingTournament.rounds[0].matches[0].result.winnerSide,2);assert(!('method' in nextNew.activeFightingTournament.rounds[0].matches[0].result));
 assert.throws(()=>F.apply(old,quickCommand(old),{...ctx,quickCpuAuthority:'server'}),/fighting_quick_requires_knockout/);
 assert.match(F.markup(original,{controlledPlayerIds:base.players.map(p=>p.id),canResume:true}),/每兩位玩家交手一次/);
});

test('rules, match names, placement placeholders and fair draw provenance are visible; transient launch lock disables every action',()=>{
 const before=allCpu(),t=before.activeFightingTournament,opts={canResume:true,controlledPlayerIds:before.players.map(p=>p.id)},normal=F.markup(t,opts);assert.match(normal,/兩場準決賽/);assert.match(normal,/共四場/);assert.match(normal,/平手時保留抽角並重賽/);assert.match(normal,/快速結算CPU對戰（公平抽籤）/);assert.match(normal,/觀看對戰/);assert.match(normal,/等待準決賽結果/);assert.doesNotMatch(normal,/每兩位玩家交手一次|勝 3 分/);
 const locked=F.markup(t,{...opts,interactionLocked:true});for(const b of locked.match(/<button\b[^>]*>/g)||[])assert.match(b,/\bdisabled\b/);assert.match(normal,/<button[^>]*data-fighting-action="quick-cpu"/);assert.deepEqual(before.activeFightingTournament,t);
 const cancelled=act(before,'cancel',{playerId:t.source.playerId});assert.doesNotMatch(F.markup(cancelled.activeFightingTournament,opts),/data-fighting-action="quick-cpu"/);
 const settled=quick(before).game;assert.match(F.markup(settled.activeFightingTournament,opts),/快速結算・公平抽籤/);
});

test('schema4 CPU bout waits for explicit watch; strict native request and genuine closed fixture preserve legacy3 auto-open',async()=>{
 for(const [mod,auto] of [[F,false],[old3,true]]){
  let g=draft(start(game(1,[]),mod),mod),requests=[],queue=[];const bridge={protocol:1,providerVersion:V,available:()=>true,open:async r=>{requests.push(clone(r));return {opened:true,nonce:'watch-fixture-nonce'};},poll:async()=>queue.splice(0),close:async b=>{queue.push({protocol:1,type:'closed',...b,data:{reason:'native-close'}});return {closed:true};}};
  const errors=[],runner=F.createRunner({getTournament:()=>g.activeFightingTournament,controlledPlayerIds:()=>g.players.map(p=>p.id),getBridge:()=>bridge,send:async c=>{g=F.apply(g,command(g,c.type,c),context(g)).game;},onError:e=>errors.push(e.code||e.message),closePolls:1});
  await runner.tick();assert.equal(requests.length,auto?1:0);if(!auto)await runner.open();assert.equal(requests.length,1);assert.equal(requests[0].mode,'cpuVsCpu');for(const side of ['p1','p2'])assert.deepEqual(Object.keys(requests[0][side]).sort(),['character','controller','name','playerId']);assert(!JSON.stringify(requests[0]).includes('origin'));assert.equal(g.activeFightingTournament.rounds[0].matches[0].openings[0].playerId,g.players[0].id);await runner.close();assert.equal(runner.state(),null);assert.deepEqual(errors,[]);
 }
});
