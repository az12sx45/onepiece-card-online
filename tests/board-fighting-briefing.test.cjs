// The selected Board functions now share the authored party predicate. Load
// that exact declaration into each narrow VM fixture, retaining all assertions.
function runBoardFixture(code,context,options){
 const board=require('node:fs').readFileSync(require('node:path').join(__dirname,'../public/js/board_game.js'),'utf8');
 const helper=board.match(/^function isFoxyParty\(\) \{[^\r\n]+\}/m);
 if(!helper)throw Error('Missing authored party predicate');
 const nav=board.match(/^function handleFoxyPartyLobbyNavigation[\s\S]*?^}/m);
 if(!nav)throw Error('Missing authored party navigation');
 return require('node:vm').runInContext(helper[0]+'\n'+nav[0]+'\n'+code,context,options);
}
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const fighting=require("../public/js/board_fighting_event"),{createBoardFightingService}=require("../server/board-fighting");
const legacyFighting=require("./fixtures/board-fighting-schema2");
const schema3Fighting=require("./fixtures/board-fighting-schema3");
const fighters=JSON.parse(fs.readFileSync(path.join(__dirname,"../public/board-fighting/roster.json"),"utf8")).fighters;
const V="briefing-provider-v1";let serial=0;
// These are explicit state/transport fixtures. No engine winner, physical phone,
// native viewer, audio playback or visual-layout acceptance is claimed.
function game(count=4,cpus=[]){return{seed:"briefing-regression",phase:"main",round:2,currentPlayerIndex:0,resolutionLock:true,players:Array.from({length:count},(_,i)=>({id:`p${i+1}`,name:`船長${i+1}`,controller:cpus.includes(i)?"cpu":"human",coins:1200,hp:119,maxHp:119,crew:[],inventory:{items:{}},location:{kind:"route",routeId:"route-a",tileIndex:3}})),boardData:{seaTiles:[{id:"sea-a-3",routeId:"route-a",index:3}]}};}
function context(g,randomInt=max=>max-1){return{controlledPlayerIds:g.players.map(p=>p.id),canStart:true,canResume:true,isHost:true,providerAvailable:true,fighters,randomInt};}
function start(g,ctx=context(g),extra={briefingVersion:1}){return fighting.apply(g,{type:"start",commandId:`briefing-start-${++serial}`,eventId:fighting.eventIdFor(g,"sea-a-3"),tileId:"sea-a-3",providerVersion:V,transport:"local",...extra},ctx).game;}
function startLegacy(g,ctx=context(g),extra={}){return legacyFighting.apply(g,{type:"start",commandId:`briefing-legacy-start-${++serial}`,eventId:legacyFighting.eventIdFor(g,"sea-a-3"),tileId:"sea-a-3",providerVersion:V,transport:"local",...extra},ctx).game;}
function command(g,type,extra={}){const t=g.activeFightingTournament;return{type,commandId:`briefing-command-${++serial}`,eventId:t.eventId,expectedRevision:t.revision,...extra};}
function complete(g,ctx=context(g)){return fighting.apply(g,command(g,"complete-briefing",{playerId:g.activeFightingTournament.source.playerId,commandId:`fighting-briefing:${g.activeFightingTournament.eventId}`}),ctx);}

test("CPU-first opt-in start persists untouched draw history until briefing confirmation",()=>{
  let randomCalls=0;const g0=game(4,[0,2]),ctx=context(g0,max=>{randomCalls++;return max-1;});
  const g=start(g0,ctx),t=g.activeFightingTournament,startCalls=randomCalls;
  assert.equal(t.briefingPending,true);assert.equal(t.status,"drafting");assert.equal(t.draft.cursor,0);
  assert(t.draft.entries.every(e=>e.character===null&&!e.locked&&e.history.length===0));
  assert.equal(fighting.matchReady(t,fighting.currentMatch(t)),false);
  const save=JSON.parse(JSON.stringify(g));assert.deepEqual(fighting.normalize(save.activeFightingTournament,save),t);
  for(const type of ["draw","reroll","lock"])assert.throws(()=>fighting.apply(g,command(g,type,{playerId:"p1"}),ctx),/fighting_briefing_pending/);
  assert.equal(randomCalls,startCalls);assert.deepEqual(g.players.map(p=>p.coins),[1200,1200,1200,1200]);
  const before=structuredClone(g),planned=JSON.stringify(t.rounds),order=JSON.stringify(t.draft.order),done=complete(save,ctx),next=done.game.activeFightingTournament;
  assert.equal(next.briefingPending,false);assert.equal(next.draft.cursor,1);assert.equal(fighting.draftEntry(next,"p1").locked,true);
  assert.deepEqual(fighting.draftEntry(next,"p3").history,[]);assert.equal(randomCalls,startCalls+1);
  assert.equal(JSON.stringify(next.rounds),planned);assert.equal(JSON.stringify(next.draft.order),order);assert.deepEqual(g,before);
  const retry=command(g,"complete-briefing",{playerId:"p1",commandId:`fighting-briefing:${t.eventId}`});
  const duplicate=fighting.apply(done.game,retry,ctx);assert.equal(duplicate.duplicate,true);assert.deepEqual(duplicate.game,done.game);assert.equal(randomCalls,startCalls+1);
  assert.throws(()=>fighting.apply(done.game,command(done.game,"complete-briefing",{playerId:"p1"}),ctx),/fighting_briefing_finished/);
});

test("briefing confirmation enforces resume ownership and rejects client-selected type or version",()=>{
  const g=start(game(2)),before=structuredClone(g);
  assert.throws(()=>complete(g,{...context(g),canResume:false}),/fighting_not_resume_driver/);
  for(const extra of [{challengeKind:"puzzle"},{character:fighters[0].id},{briefingVersion:1}])assert.throws(()=>fighting.apply(g,command(g,"complete-briefing",extra),context(g)),/client_selection_forbidden/);
  assert.deepEqual(g,before);
  for(const briefingVersion of [0,3,null,"1"])assert.throws(()=>start(game(2),context(game(2)),{briefingVersion}),/invalid_briefing/);
  const corrupt=structuredClone(g.activeFightingTournament);corrupt.briefingPending="true";assert.throws(()=>fighting.normalize(corrupt,g),/invalid_briefing/);
  const early=structuredClone(g.activeFightingTournament);early.draft.entries[0].character=fighters[0].id;early.draft.entries[0].history=[fighters[0].id];assert.throws(()=>fighting.normalize(early,g),/briefing_already_drafted/);
});

test("legacy clients and saves keep their prior draw path while new all-CPU games wait",()=>{
  const legacy=startLegacy(game(4,[0,2]),context(game(4,[0,2])),{}),t=legacy.activeFightingTournament;
  assert.equal(t.briefingPending,undefined);assert.equal(fighting.draftEntry(t,"p1").locked,true);assert.equal(t.draft.cursor,1);
  assert.deepEqual(fighting.normalize(JSON.parse(JSON.stringify(t)),legacy),t);
  const oldAllCpu=startLegacy(game(2,[0,1]),context(game(2,[0,1])),{});assert.equal(oldAllCpu.activeFightingTournament.status,"preparing");
  const modern=start(game(2,[0,1]));assert.equal(modern.activeFightingTournament.status,"drafting");assert(modern.activeFightingTournament.draft.entries.every(e=>!e.locked));
  const completeGame=complete(modern).game;assert.equal(completeGame.activeFightingTournament.status,"preparing");assert(completeGame.activeFightingTournament.draft.entries.every(e=>e.locked));
});

test("legacy schema3 early native open is benign and does not poison later CPU auto-open",async()=>{
  let g=schema3Fighting.apply(game(2,[0,1]),{type:"start",commandId:"briefing-legacy3-auto",eventId:schema3Fighting.eventIdFor(game(2,[0,1]),"sea-a-3"),tileId:"sea-a-3",providerVersion:V,transport:"local",briefingVersion:1},context(game(2,[0,1]))).game,opens=0;const errors=[],queue=[];
  const bridge={protocol:1,providerVersion:V,available:()=>true,open:async request=>{opens++;assert.equal(Object.hasOwn(request,"briefingVersion"),false);assert.equal(Object.hasOwn(request,"briefingPending"),false);assert(request.p1.character&&request.p2.character);return{opened:true,nonce:"briefing-native-unique-nonce"};},poll:async()=>queue.splice(0),close:async binding=>{queue.push({protocol:1,...binding,type:"closed",data:{reason:"fixture-closed"}});return{closed:true};}};
  const runner=fighting.createRunner({getTournament:()=>g.activeFightingTournament,controlledPlayerIds:()=>g.players.map(p=>p.id),getBridge:()=>bridge,send:async fields=>{g=fighting.apply(g,command(g,fields.type,fields),context(g)).game;},onError:e=>errors.push(e),waitForClose:async()=>{},closePolls:1});
  await runner.open();await runner.tick();assert.equal(opens,0);assert.deepEqual(errors,[]);
  g=complete(g).game;await runner.tick();assert.equal(opens,1);assert.deepEqual(errors,[]);assert.equal((await runner.close()).closed,true);
});

function authorityFixture(){
  const sockets=new Map([["source",{playerId:"p1",clientId:"source-client",isHost:false}],["host",{playerId:"p2",clientId:"host-client",isHost:true}]]),room={roomCode:"BRIEFQA",sockets,gamePayload:{gameState:game(2),battleState:null},gameVersion:0};
  room.fightingCapabilities=new Map([...sockets.keys()].map(socketId=>[socketId,{socketId,available:true,providerVersion:V,competitionVersion:2,tournamentVersion:4}]));
  const rooms=new Map([[room.roomCode,room]]),service=createBoardFightingService({rooms,io:{to:()=>({emit(){}})},stateSender:{broadcast(){},send(){}},canDrivePlayer:(p,_r,meta)=>meta.playerId===p.id,isRoomHost:(_r,meta)=>meta.isHost===true,sanitizeRoomCode:v=>String(v).toUpperCase(),resolveProvider:async()=>({available:true,version:V,fighters}),randomInt:max=>max-1});
  const source={id:"source",data:{boardRoomCode:room.roomCode}},host={id:"host",data:{boardRoomCode:room.roomCode}},provider={available:true,version:V,fighters};
  const initial=room.gamePayload.gameState,startMessage={type:"start",briefingVersion:1,commandId:"authority-start",eventId:fighting.eventIdFor(initial,"sea-a-3"),tileId:"sea-a-3",providerVersion:V,transport:"online",roomCode:room.roomCode,baseVersion:0};
  assert.equal(service.handle(source,startMessage,provider).ok,true);
  const packet=type=>({type,commandId:`authority-${type}`,eventId:room.gamePayload.gameState.activeFightingTournament.eventId,playerId:"p1",expectedRevision:room.gamePayload.gameState.activeFightingTournament.revision,roomCode:room.roomCode,baseVersion:room.gameVersion});
  return{room,service,source,host,packet};
}

test("real authority keeps pending reload immutable and lets host take over only after source disconnect",()=>{
  const f=authorityFixture(),g=f.room.gamePayload.gameState,t=g.activeFightingTournament,save=JSON.parse(JSON.stringify(g));
  assert.deepEqual(fighting.normalize(save.activeFightingTournament,save),t);assert.equal(f.service.context(f.room,f.host).canResume,false);
  const packet=f.packet("complete-briefing"),before=JSON.stringify(f.room.gamePayload),refused=f.service.handle(f.host,packet);
  assert.equal(refused.ok,false);assert.equal(refused.error,"fighting_not_resume_driver");assert.equal(JSON.stringify(f.room.gamePayload),before);
  f.room.sockets.delete(f.source.id);assert.equal(f.service.context(f.room,f.host).canResume,true);assert(!f.service.context(f.room,f.host).controlledPlayerIds.includes("p1"));
  assert.equal(f.service.handle(f.host,packet).ok,true);assert.equal(f.room.gamePayload.gameState.activeFightingTournament.briefingPending,false);
  assert.equal(f.service.handle(f.host,packet).duplicate,true);assert.deepEqual(f.room.gamePayload.gameState.players.map(p=>p.coins),[1200,1200]);
});

test("pending cancellation survives authority, normalize and completeResume without a reward",()=>{
  const f=authorityFixture();f.room.sockets.delete(f.source.id);assert.equal(f.service.handle(f.host,f.packet("cancel")).ok,true);
  const g=f.room.gamePayload.gameState,t=g.activeFightingTournament;assert.equal(t.status,"resuming");assert.equal(t.briefingPending,false);assert.equal(t.outcome,"cancelled");
  assert.deepEqual(fighting.normalize(t,g),t);const completed=fighting.completeResume(JSON.parse(JSON.stringify(g))).game;
  assert.equal(completed.activeFightingTournament,null);assert.equal(completed.resolutionLock,false);assert.deepEqual(completed.players.map(p=>p.coins),[1200,1200]);assert(completed.players.every(p=>!p.inventory.items.evolution_material_chest));
  assert.equal(completed.fightingEventReceipts.length,1);assert.equal(completed.fightingEventReceipts[0].outcome,"cancelled");
});

test("opening and category markup expose only local reveal then authorized confirmation",()=>{
  const g=start(game(4)),t=g.activeFightingTournament,options={canResume:true,controlledPlayerIds:g.players.map(p=>p.id)};
  const intro=fighting.markup(t,options),category=fighting.markup(t,{...options,presentationStep:"category"}),waiting=fighting.markup(t,{canResume:false,presentationStep:"category"});
  assert.match(intro,/data-fighting-presentation="intro"/);assert.match(intro,/class="fighting-presentation-art" src="images\/board\/events\/foxy_pk_card_v1.png"/);assert.match(intro,/data-fighting-action="reveal-category"/);assert.doesNotMatch(intro,/data-fighting-action="complete-briefing"/);
  assert.match(category,/data-fighting-presentation="category"/);assert.match(category,/foxy_pk_fighting_v1.png/);assert.match(category,/data-fighting-action="complete-briefing"/);assert.match(category,/益智賽事尚未開放/);
  for(const html of [intro,category,waiting]){assert.doesNotMatch(html,/data-fighting-action="(?:draw|reroll|lock|ready|play|spectate)"/);assert.equal((html.match(/fighting-captain-name/g)||[]).length,4);}
  assert.doesNotMatch(waiting,/data-fighting-action="(?:complete-briefing|cancel)"/);assert.match(waiting,/等待召集人/);
  assert.deepEqual(fighting.challengeKinds.filter(k=>k.enabled).map(k=>k.id),["fighting"]);
});

const boardSource=fs.readFileSync(path.join(__dirname,"../public/js/board_game.js"),"utf8");
function extract(name){const start=boardSource.indexOf(`  function ${name}(`)>=0?boardSource.indexOf(`  function ${name}(`):boardSource.indexOf(`  async function ${name}(`);assert(start>=0,name);const headers=/\r?\n  (?:async )?function /g;headers.lastIndex=start+4;const next=headers.exec(boardSource);return boardSource.slice(start,next?.index||boardSource.length);}
function boardUiFixture(){
  const g=start(game(2)),sent=[],modal={classes:"",html:"",buttons:[],classList:{contains:name=>modal.classes.includes(name)},querySelectorAll:()=>modal.buttons};
  const env={state:{gameState:g},refs:{modal},fightingPresentation:null,fightingUiKey:"",fightingUiError:"",fightingResumeScheduled:null,fightingRunner:null,fightingModule:()=>fighting,fightingCanResume:()=>true,fightingLocalControlledIds:()=>["p2"],fightingError:e=>{throw e;},document:{getElementById:()=>null},openModal:(html,classes)=>{modal.html=html;modal.classes=classes;modal.buttons=[...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map(([,attrs])=>{const button={disabled:/\bdisabled\b/.test(attrs),dataset:{fightingAction:attrs.match(/data-fighting-action="([^"]+)"/)?.[1],playerId:attrs.match(/data-player-id="([^"]+)"/)?.[1]},addEventListener:(_name,callback)=>{button.fire=callback;}};return button;});},fightingCommand:async packet=>{sent.push(structuredClone(packet));return{ok:true};},scheduleFightingUi:()=>env.renderFightingUi()};
  vm.createContext(env);runBoardFixture(extract("renderFightingUi"),env);return{g,env,modal,sent};
}

test("actual Board listeners reveal locally and bind one stable source command across renders",()=>{
  const f=boardUiFixture();f.env.renderFightingUi();const intro=f.modal.buttons.find(b=>b.dataset.fightingAction==="reveal-category");intro.fire();intro.fire();
  assert.equal(f.sent.length,0);assert.equal(f.env.fightingPresentation.step,"category");assert.match(f.modal.html,/data-fighting-presentation="category"/);
  const first=f.modal.buttons.find(b=>b.dataset.fightingAction==="complete-briefing");first.fire();first.fire();assert.equal(f.sent.length,1);assert.equal(first.disabled,true);
  assert.deepEqual(Object.keys(f.sent[0]).sort(),["commandId","playerId","type"]);assert.equal(f.sent[0].playerId,"p1");assert.equal(f.sent[0].commandId,`fighting-briefing:${f.g.activeFightingTournament.eventId}`);
  f.env.fightingUiKey="";f.env.renderFightingUi();f.modal.buttons.find(b=>b.dataset.fightingAction==="complete-briefing").fire();assert.deepEqual(f.sent[1],f.sent[0]);
  const firstPacket={...f.sent[0],eventId:f.g.activeFightingTournament.eventId,expectedRevision:0},next=fighting.apply(f.g,firstPacket,context(f.g)).game;
  assert.equal(fighting.apply(next,firstPacket,context(next)).duplicate,true);f.env.state.gameState=next;f.env.fightingUiKey="";f.env.renderFightingUi();assert.doesNotMatch(f.modal.html,/data-fighting-presentation/);
});

test("actual Board start opts into the briefing and sea card stays a neutral competition",async()=>{
  const sent=[],g=game(2),env={state:{gameState:g},boardLan:{enabled:false},fightingStartReady:()=>true,fightingStartPending:false,fightingUiError:"",fightingNativeReady:true,openModal(){},closeModal(){},refreshFightingCapability:async()=>{},fightingModule:()=>({...fighting,capability:()=>({available:true,providerVersion:V})}),fightingBridge:()=>null,fightingCommand:async packet=>{sent.push(structuredClone(packet));},scheduleFightingUi(){},console};
  vm.createContext(env);for(const name of ["fightingStartSource","fightingStartSourceCurrent","startFightingSeaEvent"])runBoardFixture(extract(name),env);await env.startFightingSeaEvent(g.players[0],g.boardData.seaTiles[0]);
  assert.equal(sent.length,1);assert.equal(sent[0].briefingVersion,2);assert.equal(sent[0].type,"start");assert.equal(env.fightingStartPending,false);
  const teaser=boardSource.match(/fighting: \{ type: "弗克西PK挑戰", teaser: "([^"]+)"/)[1];assert.match(teaser,/海盜競技賽/);assert.doesNotMatch(teaser,/格鬥|抽角/);
});
