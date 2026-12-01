'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(process.env.FOXY_PARTY_BOARD_SOURCE||path.join(root,'public/js/board_game.js'),'utf8'),F=require(path.join(root,'public/js/board_fighting_event.js'));
const fighters=require(path.join(root,'public/board-fighting/roster.json')).fighters;
function declaration(name){const start=new RegExp('^\\s*(?:async )?function '+name+'\\(','m').exec(source);assert(start,name);const at=start.index+start[0].indexOf(start[0].trimStart()),next=/\r?\n(?:  )?(?:async )?function /g;next.lastIndex=at+name.length+9;const end=next.exec(source),remote=source.indexOf('\n  const remotePlayback',at);return source.slice(at,Math.min(end?.index||source.length,remote<0?source.length:remote));}
function fixture(){
 let g={mode:'foxy-party',partyRoundId:'race-round',seed:'race-round',phase:'main',round:1,currentPlayerIndex:0,players:[{id:'host',userId:1,name:'房主',controller:'human',coins:0},{id:'guest',userId:2,name:'訪客',controller:'human',coins:0}]},serial=0;
 const context=()=>({partyAuthority:true,canStart:true,canResume:true,isHost:true,providerAvailable:true,controlledPlayerIds:g.players.map(p=>p.id),fighters,randomInt:max=>0,quickCpuAuthority:'server'});
 const apply=(type,extra={})=>{const t=g.activeFightingTournament;g=F.apply(g,{type,commandId:'nav-'+(++serial),eventId:t?.eventId||F.eventIdFor(g),expectedRevision:t?.revision,...extra},context()).game;};
 apply('start',{partyRoundId:g.partyRoundId,providerVersion:'navigation-fixture',transport:'online'});
 while(g.activeFightingTournament.status==='drafting'){const id=F.draftCurrent(g.activeFightingTournament).playerId;apply('draw',{playerId:id});apply('lock',{playerId:id});}
 let t=g.activeFightingTournament,m=F.currentMatch(t);for(const id of F.readyPlayers(t,m))apply('ready',{playerId:id,matchId:m.id,attempt:m.attempt});
 const reporter=F.requiredReporters(g.activeFightingTournament,m)[0];apply('opened',{playerId:reporter,matchId:m.id,attempt:m.attempt,nonce:'host-native-fixture',providerVersion:t.providerVersion});apply('room',{playerId:reporter,matchId:m.id,attempt:m.attempt,nonce:'host-native-fixture',matchRoomCode:'room-fixture'});
 const stats={close:0,poll:0,saved:[],sent:[],errors:[]};let release=false,binding;
 const bridge={protocol:1,providerVersion:t.providerVersion,available:()=>true,open:async req=>{binding={eventId:req.eventId,matchId:req.matchId,nonce:'guest-native-fixture'};return {opened:true,nonce:binding.nonce};},close:async()=>{stats.close++;return {closed:true};},poll:async()=>{stats.poll++;return release?[{protocol:1,...binding,type:'closed',data:{reason:'native-close'}}]:[];}};
 const env={startPartyPractice:{session:null},state:{gameState:g},boardLan:{roomCode:'NAVROOM',connected:false,enabled:true},window:{setInterval(fn){env.tick=fn;return 1;},addEventListener(){},location:{href:''}},document:{head:null},shared:{saveLobby:l=>stats.saved.push(l)},fightingTickBusy:false,fightingCapabilityKey:'',fightingModule:()=>F,refreshFightingCapability:async()=>{},fightingBridge:()=>bridge,fightingLocalControlledIds:()=>['guest'],fightingCommand:async c=>{stats.sent.push(c);},fightingError:e=>stats.errors.push(e.message),finishFightingResume(){},renderFightingUi(){}};
 // Use the real runner, with only the native transport replaced by an explicit
 // delayed-terminal fixture. ACK closed:true deliberately precedes real closed.
 const module={...F,createRunner:options=>F.createRunner({...options,closePolls:1,waitForClose:async()=>{}})};env.fightingModule=()=>module;
 vm.createContext(env);for(const n of ['pollPartyPractice','isFoxyParty','handleFoxyPartyLobbyNavigation','setupFightingEventFlow'])vm.runInContext(declaration(n),env);
 env.setupFightingEventFlow();
 return {env,stats,release:()=>{release=true;},message:{roomCode:'NAVROOM',partyRoundId:'race-round',lobby:{mode:'foxy-party',roomCode:'NAVROOM'}}};
}
const settle=async()=>{for(let i=0;i<4;i++)await new Promise(r=>setImmediate(r));};
test('guest retains authoritative return until actual native closed, then existing tick navigates exactly once',async()=>{
 const f=fixture();await settle();await f.env.fightingRunner.open(true);assert(f.env.fightingRunner.state(),'real runner opened');
 f.env.handleFoxyPartyLobbyNavigation(f.message);await settle();assert(f.stats.close>0);assert.equal(f.env.window.location.href,'');assert(f.env.handleFoxyPartyLobbyNavigation.pending);assert(f.env.fightingRunner.state(),'ACK must not clear binding');
 await f.env.tick();assert.equal(f.env.window.location.href,'');assert.equal(f.stats.saved.length,0);
 f.release();await f.env.tick();assert.equal(f.env.fightingRunner.state(),null);assert.equal(f.env.handleFoxyPartyLobbyNavigation.pending,null);assert.equal(f.stats.saved.length,1);assert.match(f.env.window.location.href,/board_start.html\?room=NAVROOM&view=lobby&party=1/);await f.env.tick();assert.equal(f.stats.saved.length,1);assert.deepEqual(f.stats.errors,[]);
});
test('late return from previous party round cannot close or navigate the current viewer',async()=>{
 const f=fixture();await settle();await f.env.fightingRunner.open(true);assert(f.env.fightingRunner.state());const before=f.stats.close;
 f.env.handleFoxyPartyLobbyNavigation({...f.message,partyRoundId:'previous-round'});assert.equal(f.stats.close,before);assert.equal(f.env.window.location.href,'');assert(!f.env.handleFoxyPartyLobbyNavigation.pending);
 f.env.handleFoxyPartyLobbyNavigation(f.message);await settle();f.env.state.gameState.partyRoundId='next-round';f.release();await f.env.tick();assert.equal(f.env.window.location.href,'');assert.equal(f.env.handleFoxyPartyLobbyNavigation.pending,null);assert.equal(f.stats.saved.length,0);
});
