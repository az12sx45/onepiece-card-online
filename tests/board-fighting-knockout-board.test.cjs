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
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..'),source=fs.readFileSync(process.env.FOXY_KNOCKOUT_BOARD_SOURCE||path.join(ROOT,'public/js/board_game.js'),'utf8');
const F=require(path.join(ROOT,'public/js/board_fighting_event.js')),old3=require(path.join(ROOT,'tests/fixtures/board-fighting-schema3.js'));
const fighters=JSON.parse(fs.readFileSync(path.join(ROOT,'public/board-fighting/roster.json'),'utf8')).fighters,V='knockout-Board-fixture';let serial=0;
const clone=x=>JSON.parse(JSON.stringify(x)),defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
function extract(name){const m=new RegExp('^  (?:async )?function '+name+'\\(','m').exec(source);assert(m,name);const next=/\r?\n  (?:async )?function /g;next.lastIndex=m.index+4;const end=next.exec(source),remote=name==='setupFightingEventFlow'?source.indexOf('\n  const remotePlayback =',m.index):-1;return source.slice(m.index,remote>m.index?Math.min(remote,end?.index||source.length):end?.index||source.length);}
function base(count=1,humans=[]){return {seed:'knockout-board',phase:'main',round:3,currentPlayerIndex:0,resolutionLock:true,players:Array.from({length:count},(_,i)=>({id:'world-'+i,name:'船長'+i,controller:humans.includes(i)?'human':'cpu',coins:1000,inventory:{items:{}},crew:[],location:{kind:'route',routeId:'route-fixture',tileIndex:2}})),boardData:{seaTiles:[{id:'tile-fixture',routeId:'route-fixture',index:2}]}};}
function ctx(g){return {controlledPlayerIds:g.players.map(p=>p.id),canStart:true,canResume:true,isHost:true,providerAvailable:true,fighters,competitionVersion:2,randomInt:max=>max-1};}
function act(g,type,extra={},mod=F){const t=g.activeFightingTournament;return mod.apply(g,{type,commandId:'fixture-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,...extra},ctx(g)).game;}
function started(g=base(),mod=F){let next=mod.apply(g,{type:'start',commandId:'fixture-start-'+(++serial),eventId:mod.eventIdFor(g,'tile-fixture'),tileId:'tile-fixture',providerVersion:V,transport:'online',briefingVersion:2},ctx(g)).game;next=act(next,'choose-competition',{playerId:next.activeFightingTournament.source.playerId,offerSlotId:'competition-0'},mod);while(next.activeFightingTournament.status==='drafting'){const pid=mod.draftCurrent(next.activeFightingTournament).playerId;next=act(next,'draw',{playerId:pid},mod);next=act(next,'lock',{playerId:pid},mod);}return next;}
function fixture({g=started(),tournamentVersion=4,competitionVersion=2,local=false,runnerOpen=async()=>({opened:true}),runnerState=null,executeCommands=false,controlled=null}={}){
 const stats={html:[],options:[],commands:[],capabilities:[],opens:[],errors:[],scheduled:0,endTurns:0,post:0,contexts:[],authority:[]};let actions=[],byId=new Map(),classes=new Set(),stateValue=runnerState;
 const wrapped={...F,markup:(t,o)=>{stats.options.push({interactionLocked:o.interactionLocked,presentationStep:o.presentationStep});return F.markup(t,o);},apply:(game,c,x)=>{stats.contexts.push(x);return F.apply(game,c,x);}};
 const runner={open:(spectator)=>{stats.opens.push(spectator);return runnerOpen(spectator);},state:()=>stateValue,close:async()=>({closed:true}),tick:async()=>{}};
 const provider={protocol:1,available:true,version:V,fighters};
 function openModal(html,classNames=''){
  stats.html.push(html);classes=new Set(classNames.split(/\s+/));actions=[];byId=new Map();
  for(const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){
   const attrs=m[1],dataset={};for(const a of attrs.matchAll(/data-([a-z-]+)="([^"]*)"/g))dataset[a[1].replace(/-([a-z])/g,(_,s)=>s.toUpperCase())]=a[2];
   const b={dataset,disabled:/\bdisabled(?:\s|=|$)/.test(attrs),addEventListener(type,fn){this.listener=fn;},fire(){if(!this.disabled)return this.listener?.();}};if(dataset.fightingAction)actions.push(b);const id=attrs.match(/\bid="([^"]+)"/)?.[1];if(id)byId.set(id,b);
  }
 }
 const bridge={protocol:1,providerVersion:V,available:()=>true,open:async()=>({opened:false}),poll:async()=>[],close:async()=>({closed:true})};
 const env={Date,Uint32Array,console:{warn(){}},state:{gameState:g,battleState:null},profile:{clientId:'fixture-client'},window:{BOARD_FIGHTING_PROVIDER:provider,crypto:crypto.webcrypto,setTimeout,clearTimeout,setInterval:fn=>{env.tick=fn;return 1;},addEventListener(){}},fetch:async()=>({ok:true,json:async()=>clone(provider)}),boardLan:{enabled:!local,connected:true,applying:false,awaitingInitialState:false,version:5,roomCode:'QA',socket:{id:'fixture-socket',emit(name,msg,ack){stats.capabilities.push(clone(msg));ack?.({ok:true,capabilities:{available:true,providerVersion:V,tournamentVersion,competitionVersion,availablePlayerIds:g.players.filter(p=>p.controller==='human').map(p=>p.id)}});}}},
 fightingRemoteCapabilities:{available:true,providerVersion:V,tournamentVersion,competitionVersion},fightingNativeReady:true,fightingRawBridge:{protocol:1,available:async()=>true},fightingProviderProbeAt:Date.now(),fightingNativeProbeAt:Date.now(),fightingCapabilityKey:'',fightingStartPending:false,fightingUiError:'',fightingUiKey:'',fightingTickBusy:false,fightingPresentation:null,fightingResumeScheduled:null,fightingRunner:runner,fightingCommandSequence:0,fightingCommandTail:Promise.resolve(),
 fightingModule:()=>wrapped,fightingBridge:()=>bridge,fightingCanResume:()=>true,fightingLocalControlledIds:()=>controlled||env.state.gameState.players.map(p=>p.id),currentPlayer:()=>env.state.gameState.players[env.state.gameState.currentPlayerIndex],canBoardLanControlPlayerIdentity:()=>true,
 refs:{modal:{classList:{contains:x=>classes.has(x)},querySelectorAll:()=>actions}},document:{head:{appendChild(){}},getElementById:id=>id==='board-fighting-styles'?{}:byId.get(id)},openModal,closeModal(){classes.clear();},renderAll(){},scheduleFightingUi(){stats.scheduled++;},pushBoardLanState(){},pushBoardLanStateUnchecked(){},addLog(){},clearBoardLanQueuedState(){},applyBoardLanPayload(packet){stats.authority.push(clone(packet));env.state.gameState=packet.payload.gameState;env.boardLan.version=packet.version;env.renderFightingUi();},applyPostResolution(){stats.post++;},endTurn(o){stats.endTurns++;o.beforeAnnouncement?.();},fightingError(e){stats.errors.push(e.code||e.message);env.fightingUiKey='';env.scheduleFightingUi();},
 fightingCommand:async c=>{stats.commands.push(clone(c));if(executeCommands){const t=env.state.gameState.activeFightingTournament;env.state.gameState=F.apply(env.state.gameState,{...c,commandId:c.commandId||'actual-command-'+(++serial),eventId:c.eventId||t?.eventId,expectedRevision:t?.revision},ctx(env.state.gameState)).game;}return {ok:true};}};
 vm.createContext(env);for(const name of ['fightingRandomInt','refreshFightingCapability','fightingIsActive','fightingStartReady','fightingCardAvailable','normalizeFightingForGame','applyFightingAuthority','renderFightingUi','fightingStartSource','fightingStartSourceCurrent','showFightingStartFailure','startFightingSeaEvent','finishFightingResume','setupFightingEventFlow'])runBoardFixture(extract(name),env,{filename:'actual-Board-'+name+'.js'});
 return {env,stats,runner,button:action=>actions.find(b=>b.dataset.fightingAction===action),actions:()=>actions,byId:id=>byId.get(id),render(){env.renderFightingUi();},rerender(){env.fightingUiKey='';env.renderFightingUi();},setRunnerState:v=>{stateValue=v;},loadCommand(){runBoardFixture(extract('fightingCommand'),env,{filename:'actual-Board-fightingCommand.js'});}};
}
async function settle(){for(let i=0;i<4;i++)await new Promise(r=>setImmediate(r));}

test('party preflight failure keeps a readable retry entry without consuming a voyage event or advancing',()=>{
 const g=base(1,[0]);g.mode='foxy-party';g.partyRoundId='party-retry-fixture';g.seed=g.partyRoundId;
 const f=fixture({g}),tile={id:g.partyRoundId,kind:'party'};let rendered=0;
 f.env.localPlayerIsLobbyHost=()=>true;f.env.renderFoxyPartyEntry=()=>rendered++;
 const before=clone(g),source=f.env.fightingStartSource(g.players[0],tile);
 f.env.showFightingStartFailure(g.players[0],tile,new Error('fighting_players_not_ready'),source);
 assert.match(f.env.fightingUiError,/尚有選手|連線/);assert.equal(rendered,1);
 assert.equal(f.stats.post,0);assert.equal(f.stats.endTurns,0);assert.equal(f.stats.commands.length,0);assert.deepEqual(g,before);
});

test('actual Board schema4/room4 handshake keeps competition2 and starts opening plus two offers',async()=>{
 const f=fixture({g:base(2,[0]),executeCommands:true});await f.env.startFightingSeaEvent(f.env.currentPlayer(),f.env.state.gameState.boardData.seaTiles[0]);const t=f.env.state.gameState.activeFightingTournament;
 assert(t);assert.equal(t.schemaVersion,4);assert.equal(t.briefingPending,true);assert.equal(t.competitionChoice.offers.length,2);assert.equal(f.env.state.gameState.players.length,2);assert.equal(f.stats.capabilities[0].competitionVersion,2);assert.equal(f.stats.capabilities[0].tournamentVersion,4);assert.equal(f.stats.commands[0].briefingVersion,2);assert(f.env.fightingCapabilityKey.endsWith(':2:4'));assert.equal(f.stats.post,0);
});
test('mixed room tournament3 refuses start without consuming the card or silently lowering competition2',async()=>{
 const f=fixture({g:base(2,[0]),tournamentVersion:3,executeCommands:true});await f.env.startFightingSeaEvent(f.env.currentPlayer(),f.env.state.gameState.boardData.seaTiles[0]);assert(!f.env.state.gameState.activeFightingTournament);assert.equal(f.stats.commands.length,0);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.resolutionLock,true);assert(f.stats.html.some(h=>h.includes('F6-update_required')));assert(f.byId('fightingStartRetryBtn'));assert.equal(f.env.fightingStartReady(),false);
});
test('actual periodic capability tick advertises tournament4 independently from competition2',async()=>{
 const f=fixture();f.env.fightingCapabilityKey='fixture-socket:true:true:'+V+':2:3';f.env.setupFightingEventFlow();await settle();assert.equal(f.stats.capabilities.length,1);assert.equal(f.stats.capabilities[0].tournamentVersion,4);assert.equal(f.stats.capabilities[0].competitionVersion,2);assert(f.env.fightingCapabilityKey.endsWith(':2:4'));
});
test('old active schema3 renders and resumes under new Board without applying new-start version gate',()=>{
 let g=started(base(),old3);const t=clone(g.activeFightingTournament),f=fixture({g,tournamentVersion:3});f.env.normalizeFightingForGame();assert.deepEqual(f.env.state.gameState.activeFightingTournament,t);assert.equal(f.env.fightingStartReady(),false);f.render();assert.match(f.stats.html.at(-1),/每兩位玩家交手一次/);g=act(f.env.state.gameState,'cancel',{playerId:t.source.playerId});f.env.state.gameState=g;f.env.finishFightingResume();assert.equal(f.stats.endTurns,1);assert.equal(g.activeFightingTournament,null);assert.equal(g.fightingEventReceipts.length,1);assert.equal(g.players.length,1);
});
for(const outcome of ['resolve','reject'])test(`play launch busy lock survives authority rerender then ${outcome} finally releases all actions`,async()=>{
 const pending=defer(),f=fixture({runnerOpen:()=>pending.promise});f.render();const quick=f.button('quick-cpu');assert(quick&&!quick.disabled);f.button('play').fire();assert.equal(f.stats.opens.length,1);assert(f.env.renderFightingUi.viewerLaunchKey);assert(f.actions().every(b=>b.disabled));quick.fire();assert.equal(f.stats.commands.length,0);
 const update=clone(f.env.state.gameState);update.activeFightingTournament.revision++;f.env.applyFightingAuthority({payload:{gameState:update},version:6});assert.equal(f.stats.authority[0].sourceClientId,'board-fighting-authority');assert.equal(f.stats.authority[0].__skipTransientUiDelay,true);assert.equal(f.stats.options.at(-1).interactionLocked,true);assert(f.actions().every(b=>b.disabled));f.button('quick-cpu').fire();assert.equal(f.stats.commands.length,0);
 if(outcome==='resolve')pending.resolve({opened:true,nonce:'fixture-nonce'});else pending.reject(Error('fixture-open-failure'));await settle();assert.equal(f.env.renderFightingUi.viewerLaunchKey,'');assert(f.stats.scheduled>0);f.render();assert.equal(f.stats.options.at(-1).interactionLocked,false);assert(f.button('quick-cpu')&&!f.button('quick-cpu').disabled);assert.equal(f.stats.errors.length,outcome==='reject'?1:0);
});
test('spectate launch also locks actual rendered actions until its pending open finishes',async()=>{
 let g=started(base(4,[1,2,3]));while(true){const m=F.currentMatch(g.activeFightingTournament);if([m.p1,m.p2].every(pid=>g.players.find(p=>p.id===pid)?.controller==='human'))break;
  for(const pid of F.readyPlayers(g.activeFightingTournament,m))g=act(g,'ready',{playerId:pid,matchId:m.id,attempt:m.attempt});for(const pid of F.requiredReporters(g.activeFightingTournament,m)){g=act(g,'opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'spectator-fixture-'+pid,providerVersion:V});g=act(g,'result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'spectator-fixture-'+pid,providerVersion:V,winnerSide:0,p1Character:F.draftEntry(g.activeFightingTournament,m.p1).character,p2Character:F.draftEntry(g.activeFightingTournament,m.p2).character,stage:'fixture'});}}
 const m=F.currentMatch(g.activeFightingTournament),host=F.requiredReporters(g.activeFightingTournament,m)[0];for(const pid of F.readyPlayers(g.activeFightingTournament,m))g=act(g,'ready',{playerId:pid,matchId:m.id,attempt:m.attempt});g=act(g,'opened',{playerId:host,matchId:m.id,attempt:m.attempt,nonce:'spectate-host-opening',providerVersion:V});g=act(g,'room',{playerId:host,matchId:m.id,attempt:m.attempt,nonce:'spectate-host-opening',matchRoomCode:'fixture-room'});
 const pending=defer(),f=fixture({g,controlled:['world-0'],runnerOpen:()=>pending.promise});f.render();assert(f.button('spectate'));f.button('spectate').fire();assert.deepEqual(f.stats.opens,[true]);assert(f.env.renderFightingUi.viewerLaunchKey);f.rerender();assert(f.actions().every(b=>b.disabled));pending.resolve();await settle();assert.equal(f.env.renderFightingUi.viewerLaunchKey,'');f.render();assert(!f.button('spectate').disabled);
});
test('quick handler emits only source-world, current attempt and a short stable ID even for long event IDs',async()=>{
 const b=base();b.seed='s'.repeat(80);b.boardData.seaTiles[0].id='t'.repeat(60);const f=fixture({g:started(b)});f.render();f.button('quick-cpu').fire();await settle();const a=f.stats.commands[0],m=F.currentMatch(f.env.state.gameState.activeFightingTournament),sourceId=f.env.state.gameState.activeFightingTournament.source.playerId;
 assert.equal(a.type,'quick-cpu');assert.equal(a.playerId,sourceId);assert.equal(a.attempt,m.attempt);assert.equal(a.commandId,`fighting-quick:${String(m.id).slice(-180)}:${m.attempt}`);assert(a.commandId.length<=240);assert(`fighting-quick:${f.env.state.gameState.activeFightingTournament.eventId}:${m.id}:${m.attempt}`.length>240,'fixture covers the former duplicated-event length failure');assert(!('winnerSide'in a)&&!('nonce'in a)&&!('nativeClosed'in a));f.rerender();f.button('quick-cpu').fire();await settle();assert.equal(f.stats.commands[1].commandId,a.commandId);
 const next=F.apply(f.env.state.gameState,{...a,eventId:f.env.state.gameState.activeFightingTournament.eventId,expectedRevision:f.env.state.gameState.activeFightingTournament.revision}, {...ctx(f.env.state.gameState),quickCpuAuthority:'server'}).game;f.env.state.gameState=next;f.rerender();f.button('quick-cpu').fire();await settle();assert.notEqual(f.stats.commands[2].commandId,a.commandId);
});
test('quick handler rejects an already-open native runner without sending a winner command',()=>{
 const f=fixture({runnerState:{eventId:'fixture',nonce:'still-open'}});f.render();f.button('quick-cpu').fire();assert.equal(f.stats.commands.length,0);assert.deepEqual(f.stats.errors,['fighting_cpu_already_opened']);
});
test('actual local command passes explicit local quick authority and settles through the unchanged UMD',async()=>{
 const g=started();g.activeFightingTournament.transport='local';const f=fixture({g,local:true});f.loadCommand();const t=g.activeFightingTournament,m=F.currentMatch(t);await f.env.fightingCommand({type:'quick-cpu',commandId:`fighting-quick:${m.id.slice(-180)}:${m.attempt}`,playerId:t.source.playerId,matchId:m.id,attempt:m.attempt});assert.equal(f.stats.contexts.at(-1).quickCpuAuthority,'local');assert.equal(f.env.state.gameState.activeFightingTournament.rounds[0].matches[0].result.authority,'local');assert.equal(f.stats.capabilities.length,0);
});
