'use strict';
// Actual shared service and pinned UMD; in-memory socket/authority/provider fixtures.
// No network, installed App, private account/save, native viewer or engine result.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const serviceSource=process.env.SHARED_SERVICE_SOURCE||path.join(ROOT,'server/board-fighting.js');
const F=require(path.join(ROOT,'public/js/board_fighting_event.js'));
const old=require(path.join(ROOT,'tests/fixtures/board-fighting-schema2.js'));
const fighters=JSON.parse(fs.readFileSync(path.join(ROOT,'public/board-fighting/roster.json'))).fighters;
const VERSION='qa-four-seat-handshake';let serial=0;
const clone=v=>JSON.parse(JSON.stringify(v));
function loadService(){
 const module={exports:{}};const source=fs.readFileSync(serviceSource,'utf8');
 vm.runInThisContext('(function(require,module,exports){'+source+'\n})',{filename:serviceSource})(name=>{
  if(name==='../public/js/board_fighting_event')return F;
  if(name==='node:crypto')return crypto;
  throw Error('Unexpected service dependency '+name);
 },module,module.exports);return module.exports.createBoardFightingService;
}
function world(count=2,humans=[0]){return{seed:'shared-schema-gate',phase:'main',round:3,currentPlayerIndex:0,resolutionLock:true,players:Array.from({length:count},(_,i)=>({id:'world-'+i,name:'QA '+i,controller:humans.includes(i)?'human':'cpu',isCPU:!humans.includes(i),clientId:'client-'+i,userId:101+i,coins:1000,inventory:{items:{}},location:{kind:'route',routeId:'route-qa',tileIndex:2}})),boardData:{seaTiles:[{id:'tile-qa',routeId:'route-qa',index:2}]}};}
function fixture({count=2,humans=[0],resolveProvider}={}){
 const game=world(count,humans),room={roomCode:'QSC3',sockets:new Map(),gamePayload:{gameState:game,battleState:null},gameVersion:11};
 const live=new Map(),listeners=new Map(),events=[],meta={clientId:'client-0',host:true};
 const socket={id:'socket-host',data:{boardRoomCode:room.roomCode},on:(n,h)=>listeners.set(n,h)};room.sockets.set(socket.id,meta);live.set(socket.id,{connected:true});
 const stats={providerCalls:0,broadcasts:0,sends:0,worldObjects:[]};
 const provider={available:true,version:VERSION,fighters};
 const service=loadService()({rooms:new Map([[room.roomCode,room]]),io:{sockets:{sockets:live},to:()=>({emit:(...args)=>events.push(args)})},stateSender:{broadcast(){stats.broadcasts++;},send(){stats.sends++;}},
  canDrivePlayer(p,r,m){assert(r.gamePayload.gameState.players.includes(p),'Only genuine world objects may reach actor helper');stats.worldObjects.push(p.id);return F.isCpu(p)?m.host===true:p.clientId===m.clientId;},
  isRoomHost:(r,m)=>m.host===true,sanitizeRoomCode:s=>String(s),randomInt:max=>max-1,
  resolveProvider:()=>{stats.providerCalls++;return resolveProvider?resolveProvider(provider):Promise.resolve(provider);}});
 service.attach(socket);
 function addSocket(id,clientId,host=false,connected=true){room.sockets.set(id,{clientId,host});live.set(id,{connected});return{id,data:{boardRoomCode:room.roomCode}};}
 function cap(s=socket,version,extra={}){if(arguments.length<2)version=3;return service.handle(s,{type:'capability',roomCode:room.roomCode,protocol:1,available:true,providerVersion:VERSION,competitionVersion:2,...(version===undefined?{}:{tournamentVersion:version}),...extra});}
 function start(extra={}){return{type:'start',roomCode:room.roomCode,commandId:'start-'+(++serial),eventId:F.eventIdFor(room.gamePayload.gameState,'tile-qa'),tileId:'tile-qa',providerVersion:VERSION,transport:'online',briefingVersion:2,baseVersion:room.gameVersion,...extra};}
 function action(type,extra={}){const t=room.gamePayload.gameState.activeFightingTournament;return{type,roomCode:room.roomCode,commandId:type+'-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,baseVersion:room.gameVersion,...extra};}
 function send(message){return new Promise((resolve,reject)=>{try{Promise.resolve(listeners.get('BOARD_FIGHTING_ACTION')(message,resolve)).catch(reject);}catch(e){reject(e);}});}
 return{room,live,socket,service,stats,provider,events,cap,start,action,send,addSocket};
}
async function bounded(p,ms=120){let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('bounded fixture timeout')),ms);})]);}finally{clearTimeout(timer);}}
function unchanged(f,before,version){assert.equal(JSON.stringify(f.room.gamePayload),before);assert.equal(f.room.gameVersion,version);assert.equal(f.stats.broadcasts,0);assert.equal(f.stats.sends,0);}

test('one human world starts a four-seat schema3 only after a real capability3 ACK',async()=>{
 const f=fixture({count:1});const before=clone(f.room.gamePayload.gameState.players);const ack=f.cap();assert(ack.ok);assert.equal(ack.capabilities.available,true);assert.equal(ack.capabilities.tournamentVersion,3);assert.equal(ack.capabilities.competitionVersion,2);
 const result=await f.send(f.start());assert.equal(result.ok,true);const t=result.payload.gameState.activeFightingTournament;
 assert.equal(t.schemaVersion,3);assert.equal(t.participants.length,4);assert.equal(t.participants.filter(p=>p.origin==='world').length,1);assert.equal(t.competitionChoice.offers.length,2);assert.equal(t.briefingPending,true);assert.deepEqual(result.payload.gameState.players,before);assert.equal(result.version,12);
});
test('mixed operator schema2/3 rejects before mutation and succeeds after the second ACK3',async()=>{
 const f=fixture({humans:[0,1]}),guest=f.addSocket('socket-guest','client-1');f.cap();const ack=f.cap(guest,2);assert.equal(ack.capabilities.available,true);assert.equal(ack.capabilities.competitionVersion,2);assert.equal(ack.capabilities.tournamentVersion,2);
 const before=JSON.stringify(f.room.gamePayload),version=f.room.gameVersion;const rejected=await f.send(f.start());assert.deepEqual(rejected,{ok:false,error:'fighting_update_required'});assert.equal(f.stats.providerCalls,0);unchanged(f,before,version);
 assert.equal(f.cap(guest,3).capabilities.tournamentVersion,3);assert.equal((await f.send(f.start())).ok,true);assert.equal(f.stats.providerCalls,1);
});
test('missing and malformed schema markers fall back strictly to existing capability1/2',()=>{
 for(const [value,expected] of [[undefined,2],[null,2],['3',2],[true,2],[4,2],[0,2],[2.5,2],[1,1],[2,2],[3,3]]){
  const f=fixture({count:1});const ack=f.cap(f.socket,value);assert.equal(ack.capabilities.tournamentVersion,expected,JSON.stringify(value));assert.equal(f.room.fightingCapabilities.get(f.socket.id).tournamentVersion,expected);assert.equal(ack.capabilities.competitionVersion,2);
 }
 const legacy=fixture({count:1});assert.equal(legacy.cap(legacy.socket,undefined,{competitionVersion:1}).capabilities.tournamentVersion,1);
 const independent=fixture({count:1});assert.equal(independent.cap(independent.socket,3,{competitionVersion:1}).capabilities.competitionVersion,1);
});
test('a connected operator without capability blocks schema3; disconnected sockets and spectators do not',()=>{
 const f=fixture({count:1});f.cap();f.addSocket('shadow','client-0');assert.equal(f.service.capabilities(f.room).available,true);assert.equal(f.service.capabilities(f.room).tournamentVersion,0);
 f.live.get('shadow').connected=false;assert.equal(f.service.capabilities(f.room).tournamentVersion,3);
 const spectator=f.addSocket('spectator','unrelated');f.cap(spectator,1);assert.equal(f.service.capabilities(f.room).tournamentVersion,3);
 f.live.get(f.socket.id).connected=false;assert.equal(f.service.capabilities(f.room).tournamentVersion,0);
});
test('zero/five worlds, unavailable bridge and provider disagreement remain unavailable',()=>{
 for(const count of [0,5]){const f=fixture({count});const c=f.cap().capabilities;assert.equal(c.available,false);assert.equal(c.tournamentVersion,0);}
 const f=fixture({count:1});assert.equal(f.cap(f.socket,3,{available:false}).capabilities.tournamentVersion,0);
 const mixed=fixture({humans:[0,1]}),guest=mixed.addSocket('guest','client-1');mixed.cap();assert.equal(mixed.cap(guest,3,{providerVersion:'other-provider'}).capabilities.available,false);assert.equal(mixed.service.capabilities(mixed.room).tournamentVersion,0);
});
test('unsupported schema never waits for a rejected or nonresolving provider',async()=>{
 for(const resolveProvider of [()=>Promise.reject(Error('QA provider rejected')),()=>new Promise(()=>{})]){
  const f=fixture({resolveProvider});f.cap(f.socket,2);const before=JSON.stringify(f.room.gamePayload);const result=await bounded(f.send(f.start()));assert.equal(result.error,'fighting_update_required');assert.equal(f.stats.providerCalls,0);unchanged(f,before,11);
 }
});
test('the early attach gate preserves room membership, command bound and missing-game checks',async()=>{
 const f=fixture();f.cap();f.room.sockets.delete(f.socket.id);assert.equal((await f.send(f.start())).error,'stale_socket');assert.equal(f.stats.providerCalls,0);
 const large=fixture();large.cap();assert.equal((await large.send(large.start({extra:'x'.repeat(25000)}))).error,'fighting_command_too_large');assert.equal(large.stats.providerCalls,0);
 const missing=fixture();missing.cap();const command=missing.start();missing.room.gamePayload=null;assert.equal((await missing.send(command)).error,'fighting_game_not_started');assert.equal(missing.stats.providerCalls,0);
});
test('capability downgrade while provider awaits is checked again before committing',async()=>{
 let release;const f=fixture({resolveProvider:()=>new Promise(resolve=>{release=resolve;})});f.cap();const before=JSON.stringify(f.room.gamePayload);const waiting=f.send(f.start());assert.equal(f.stats.providerCalls,1);f.cap(f.socket,2);release(f.provider);assert.equal((await waiting).error,'fighting_update_required');unchanged(f,before,11);
});
test('supported schema keeps provider and client-selection validation intact',async()=>{
 const failed=fixture({resolveProvider:()=>Promise.reject(Error('QA provider failed'))});failed.cap();assert.equal((await failed.send(failed.start())).error,'fighting_provider_unavailable');assert.equal(failed.stats.providerCalls,1);
 const f=fixture();f.cap();assert.equal((await f.send(f.start({tournamentVersion:3}))).error,'fighting_client_selection_forbidden');assert.equal(f.room.gameVersion,11);
 const mismatched=fixture();mismatched.cap();assert.equal(mismatched.service.handle(mismatched.socket,mismatched.start({providerVersion:'different'}),mismatched.provider).error,'fighting_provider_mismatch');assert.equal(mismatched.room.gameVersion,11);
});
test('all-CPU schema3 uses the world source reporter and never grants generated IDs',async()=>{
 const f=fixture({count:1,humans:[]});assert.equal(f.cap().capabilities.tournamentVersion,3);assert.equal((await f.send(f.start())).ok,true);
 const pid=f.room.gamePayload.gameState.players[0].id;assert.equal((await f.send(f.action('choose-competition',{playerId:pid,offerSlotId:'competition-0'}))).ok,true);
 const t=f.room.gamePayload.gameState.activeFightingTournament,m=F.currentMatch(t),ctx=f.service.context(f.room,f.socket);assert.deepEqual(ctx.controlledPlayerIds,[pid]);assert.deepEqual(F.requiredReporters(t,m),[pid]);
 const derived=t.participants.find(p=>p.origin==='tournament').id;assert.equal((await f.send(f.action('opened',{playerId:derived,matchId:m.id,attempt:m.attempt,nonce:'qa-derived',providerVersion:VERSION}))).error,'fighting_not_participant');
 assert.equal((await f.send(f.action('opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'qa-world',providerVersion:VERSION}))).ok,true);
 assert.equal((await f.send(f.action('result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'qa-world',providerVersion:VERSION,winnerSide:0,p1Character:F.draftEntry(t,m.p1).character,p2Character:F.draftEntry(t,m.p2).character,stage:'qa-stage'}))).ok,true);
});
for(const schema of [1,2])test('active legacy schema'+schema+' accepts opened/result/resume without schema3 capability',async()=>{
 const f=fixture({count:2,humans:[]}),ctx={controlledPlayerIds:['world-0','world-1'],canStart:true,canResume:true,isHost:true,providerAvailable:true,competitionVersion:2,randomInt:max=>max-1,...(schema===2?{fighters}:{})};
 let g=old.apply(f.room.gamePayload.gameState,{type:'start',commandId:'legacy-start-'+(++serial),eventId:old.eventIdFor(f.room.gamePayload.gameState,'tile-qa'),tileId:'tile-qa',providerVersion:VERSION,transport:'online',...(schema===2?{briefingVersion:2}:{})},ctx).game;
 if(schema===2){const t=g.activeFightingTournament;g=old.apply(g,{type:'choose-competition',commandId:'legacy-choice-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,playerId:t.source.playerId,offerSlotId:'competition-0'},ctx).game;}
 assert.equal(g.activeFightingTournament.schemaVersion,schema);f.room.gamePayload.gameState=g;f.cap(f.socket,2);assert.equal(f.service.capabilities(f.room).tournamentVersion,2);
 const t=g.activeFightingTournament,m=F.currentMatch(t),pid=F.requiredReporters(t,m)[0];assert.equal((await f.send(f.action('opened',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'legacy-nonce',providerVersion:VERSION}))).ok,true);
 const result=await f.send(f.action('result',{playerId:pid,matchId:m.id,attempt:m.attempt,nonce:'legacy-nonce',providerVersion:VERSION,winnerSide:0,p1Character:old.draftEntry(t,m.p1)?.character||'legacy-a',p2Character:old.draftEntry(t,m.p2)?.character||'legacy-b',stage:'qa-stage'}));assert.equal(result.ok,true);assert.equal(result.payload.gameState.activeFightingTournament.status,'ranking');
 assert.equal((await f.send(f.action('resume',{playerId:t.source.playerId}))).ok,true);assert.equal(f.stats.providerCalls,0);assert.equal(f.room.gamePayload.gameState.activeFightingTournament.schemaVersion,schema);
});
