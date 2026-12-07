const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const {createServer}=require('node:http'),{createRequire}=require('node:module'),{once}=require('node:events');
const root=process.env.PARTY_SOURCE_ROOT||path.join(__dirname,'..');
const req=createRequire(path.join(process.env.PARTY_DEPENDENCY_ROOT||root,'package.json'));
const {Server}=req('socket.io');
globalThis.WebSocket ||=req('ws');
const {io:connect}=req(path.resolve(path.dirname(req.resolve('socket.io')),'../client-dist/socket.io.js'));
const source=fs.readFileSync(path.join(root,'server/index.js'),'utf8');
const http=createServer(),io=new Server(http,{serveClient:false,transports:['websocket']});
const rooms=new Map();const {createBoardFightingService,partyCapacity,supportedPartyProtocol}=require(path.join(root,"server/board-fighting"));
const ctx=vm.createContext({crypto,console,io,boardRooms:rooms,partyCapacity,supportedPartyProtocol,BOARD_DB_PERSISTENCE_ENABLED:true,
 emitBoardRoomList(){},serializeBoardRoomList:()=>[],makeBoardRoomCode:()=>'PARTY'});
for(const name of ['sanitizeBoardRoomCode','authenticatedBoardProfile','normalizeBoardProfile','createBoardRoom','boardPlayerKey','upsertBoardPlayer','serializeBoardLobby','boardPlayerIsCpu','boardSocketIsRoomHost','boardActorMatchesSocket','boardSocketCanDriveActor','emitBoardLobby','rebindBoardWorldClientAfterJoin']){
 const i=source.indexOf('function '+name+'('),j=source.indexOf('\n}',i);assert(i>=0&&j>i);vm.runInContext(source.slice(i,j+2),ctx);
}
const names=['BOARD_JOIN_ROOM','BOARD_LOBBY_READY','BOARD_START_GAME','BOARD_PARTY_RETURN','BOARD_JOIN_GAME'];
const wire=(start,end)=>{const i=source.indexOf(start),j=source.indexOf(end,i);assert(i>=0&&j>i);return source.slice(i,j)};
let code=wire('  socket.use((packet, next) => {','  socket.on("CHESS_ROOM_LIST"');
for(const name of names){const i=source.indexOf('  socket.on("'+name+'"'),j=source.indexOf('\n  });',i);assert(i>=0&&j>i);code+=source.slice(i,j+6)+'\n';}
const install=vm.runInContext('(socket=>{'+code+'})',ctx);
const F=require(path.join(root,'public/js/board_fighting_event'));
const fighters=require(path.join(root,'public/board-fighting/roster.json')).fighters;
function packIdentity(suffix) {
 const base=path.join(root,'config');
 const {pack}=JSON.parse(fs.readFileSync(path.join(base,'board-fighting-pack'+suffix+'.json'),'utf8'));
 const manifest=fs.readFileSync(path.join(base,'board-fighting-vendor-manifest'+suffix+'.json'));
 return {pack,manifestSha256:crypto.createHash('sha256').update(manifest).digest('hex')};
}
const currentPack=packIdentity('-opfa'), previousPack=packIdentity('-opfa-u24');
const provider={available:true,version:'fixture-version',fighters,selfHost:currentPack};
const {createBoardStateSender}=require(path.join(root,'server/board-state-wire'));

const stateSender=createBoardStateSender();const service=createBoardFightingService({rooms,io,stateSender,canDrivePlayer:ctx.boardSocketCanDriveActor,isRoomHost:ctx.boardSocketIsRoomHost,sanitizeRoomCode:ctx.sanitizeBoardRoomCode,resolveProvider:async()=>provider});
ctx.boardStateSender=stateSender;ctx.boardFighting=service;
io.on('connection',s=>{s.data.socialProfile={userId:Number(s.handshake.auth.uid),name:'QA'};install(s);service.attach(s);});
const clients=[], auxiliary=[]; const protocol=Number(process.argv[2]);const count=Number(process.argv[3]);
const call=(s,event,body)=>s.timeout(3000).emitWithAck(event,{roomCode:'PARTY',...body});
(async()=>{
 http.listen(0,'127.0.0.1');await once(http,'listening');
 for(let uid=801;uid<801+count;uid++){
  const s=connect('http://127.0.0.1:'+http.address().port,{auth:{uid},transports:['websocket'],reconnection:false});
  clients.push(s);await once(s,'connect',{signal:AbortSignal.timeout(5000)});
 }
 const [host,guest]=clients;
 assert.equal((await call(host,'BOARD_JOIN_ROOM',{create:true,mode:'foxy-party',partyProtocol:4})).error,'party_update_required');
 assert.equal((await call(host,'BOARD_JOIN_ROOM',{create:true,mode:'foxy-party',partyProtocol:protocol})).ok,true);
 assert.equal((await call(guest,'BOARD_JOIN_ROOM',protocol>1?{partyProtocol:protocol-1}:{})).error,'party_update_required');
 assert.equal(rooms.get('PARTY').players.length,1);
 for(const s of clients.slice(1))assert.equal((await call(s,'BOARD_JOIN_ROOM',{partyProtocol:protocol})).ok,true);
 if(protocol===3&&count===16){
  const overflow=connect('http://127.0.0.1:'+http.address().port,{auth:{uid:900},transports:['websocket'],reconnection:false});
  auxiliary.push(overflow);await once(overflow,'connect',{signal:AbortSignal.timeout(5000)});
  assert.equal((await call(overflow,'BOARD_JOIN_ROOM',{partyProtocol:3})).error,'full');
  assert.equal(rooms.get('PARTY').players.length,16);
 }
 assert.equal((await call(guest,'BOARD_START_GAME',{})).error,'host_only');
 assert.equal((await call(host,'BOARD_START_GAME',{})).error,'not_all_ready');
 const ready=async()=>{for(const s of clients.slice(1)) assert.equal((await call(s,'BOARD_LOBBY_READY',{ready:true})).ok,true);return {ok:true};};
 assert.equal((await ready()).ok,true);
 const start=async()=>{
  const nav=clients.map(s=>once(s,'BOARD_NAV_GAME',{signal:AbortSignal.timeout(3000)}));
  assert.equal((await call(host,'BOARD_START_GAME',{})).ok,true);
  const id=rooms.get('PARTY').partyRoundId;
  for(const [packet] of await Promise.all(nav)) assert.equal(packet.lobby.partyRoundId,id);
  assert.equal(rooms.get('PARTY').gamePayload.gameState.players.length,count);
  return id;
 };
 const first=await start();
 if(protocol===3){
  assert.equal((await call(guest,'BOARD_JOIN_GAME',{partyProtocol:2})).error,'party_update_required');
  const resumed=await call(guest,'BOARD_JOIN_GAME',{partyProtocol:3});
  assert.equal(resumed.ok,true,resumed.error);
  assert.equal(rooms.get('PARTY').gamePayload.gameState.partyProtocol,3);
  assert.equal(rooms.get('PARTY').gamePayload.gameState.players.length,count);
 }
 if(protocol>=2){
  const room=rooms.get('PARTY'),state=()=>room.gamePayload.gameState;
  let cap;
  for(const client of clients){
   cap=await call(client,'BOARD_FIGHTING_ACTION',{type:'capability',available:true,protocol:1,competitionVersion:2,tournamentVersion:protocol===3&&client===guest?3:4,providerVersion:'fixture-version'});
   assert.equal(cap.ok,true);
  }
  assert.equal(cap.capabilities.available,true);
  assert.equal(cap.capabilities.availablePlayerIds.length,count);
  let serial=0;
  const act=async(type,extra={},index=0)=>{
   const t=state().activeFightingTournament;
   const packet={type,commandId:'party-'+(++serial),eventId:t?.eventId||F.eventIdFor(state()),baseVersion:room.gameVersion,...extra};
   if(t)packet.expectedRevision=t.revision;
   const r=await call(clients[index],'BOARD_FIGHTING_ACTION',packet);
   assert.equal(r.ok,true,type+': '+r.error);
  };
  const indexOf=id=>Number(id)-801;
  const startFields={partyRoundId:first,providerVersion:'fixture-version',transport:'online'};
  if(protocol===3){
   assert.equal(cap.capabilities.tournamentVersion,3);
   const unchanged=room.gameVersion;
   const rejected=await call(host,'BOARD_FIGHTING_ACTION',{type:'start',commandId:'legacy-capability',eventId:F.eventIdFor(state()),baseVersion:unchanged,...startFields});
   assert.equal(rejected.error,'fighting_update_required');
   assert.equal(room.gameVersion,unchanged);
   assert.equal(state().activeFightingTournament,undefined);
   const upgraded=await call(guest,'BOARD_FIGHTING_ACTION',{type:'capability',available:true,protocol:1,competitionVersion:2,tournamentVersion:4,providerVersion:'fixture-version'});
   assert.equal(upgraded.capabilities.tournamentVersion,4);assert.equal(upgraded.capabilities.partyProtocol,3);
  }
  const beforeStartVersion=room.gameVersion;
  for(const selfHost of [undefined,{...currentPack,manifestSha256:previousPack.manifestSha256},
   {...previousPack,manifestSha256:currentPack.manifestSha256},{...currentPack,pack:'unlisted-pack'}]){
   provider.selfHost=selfHost;
   const reply=await call(host,'BOARD_FIGHTING_ACTION',{type:'start',commandId:'rejected-pack',
    eventId:F.eventIdFor(state()),baseVersion:beforeStartVersion,...startFields});
   assert.equal(reply.error,'fighting_provider_unavailable');
   assert.equal(room.gameVersion,beforeStartVersion);
   assert.equal(state().activeFightingTournament,undefined);
  }
  provider.selfHost=process.argv[4]==='previous'?previousPack:currentPack;
  await act('start',startFields);
  if(protocol===3){
   assert.equal(state().activeFightingTournament.schemaVersion,F.schemaVersion);
   assert.equal(state().activeFightingTournament.participants.length,16);
   assert.equal(state().activeFightingTournament.participants.filter(p=>p.origin==='tournament'&&p.controller==='cpu').length,16-count);
  }
  while(state().activeFightingTournament.status==='drafting'){
   const t=state().activeFightingTournament,entry=F.draftCurrent(t);
   const fighter=t.draft.fighters.find(f=>!t.draft.entries.some(e=>e.character===f.id));
   await act('pick-character',{playerId:entry.playerId,character:fighter.id},indexOf(entry.playerId));
  }
  if(protocol===3){
   const revision=state().activeFightingTournament.revision;
   const fullState=once(guest,'BOARD_GAME_STATE',{signal:AbortSignal.timeout(3000)});
   const rejoined=await call(guest,'BOARD_JOIN_GAME',{partyProtocol:3});
   assert.equal(rejoined.ok,true,rejoined.error);
   assert.equal(rejoined.stateCurrent,false);
   assert.equal(room.gameVersion,rejoined.version);
   const [snapshot]=await fullState;
   assert.equal(snapshot.version,rejoined.version);
   assert.equal(snapshot.payload.gameState.activeFightingTournament.revision,revision);
  }
  const bouts=protocol===3?16:count;let quick=0;for(let i=0;i<bouts;i++){
   const t=state().activeFightingTournament,m=F.currentMatch(t);
   assert.ok(m);
   const binding={matchId:m.id,attempt:m.attempt};
   if(protocol===3&&[m.p1,m.p2].every(id=>t.participants.find(p=>p.id===id)?.controller==='cpu')){
    await act('quick-cpu',{...binding,playerId:t.source.playerId});
    assert.equal(state().activeFightingTournament.rounds.flatMap(r=>r.matches).find(x=>x.id===m.id).result.method,'fair-draw');
    quick++;continue;
   }
   for(const playerId of F.readyPlayers(t,m))await act('ready',{...binding,playerId},indexOf(playerId));
   for(const playerId of F.requiredReporters(t,m)){
    const envelope={...binding,playerId,nonce:'qa-native-'+i+'-'+playerId,providerVersion:'fixture-version'};
    await act('opened',envelope,indexOf(playerId));
    await act('result',{...envelope,winnerSide:0,p1Character:F.draftEntry(t,m.p1).character,p2Character:F.draftEntry(t,m.p2).character,stage:'fixture-stage'},indexOf(playerId));
   }
  }
  const result=state().activeFightingTournament;
  assert.equal(result.status,'ranking');assert.equal(F.standings(result).length,protocol===3?16:count);if(protocol===3&&count===2)assert.ok(quick>0);if(count===16)assert.equal(quick,0);
  await act('resume',{playerId:result.source.playerId});
 }
 const back=clients.map(s=>once(s,'BOARD_NAV_LOBBY',{signal:AbortSignal.timeout(3000)}));
 assert.equal((await call(host,'BOARD_PARTY_RETURN',{partyRoundId:first,...(protocol>=2?{eventId:'fighting-party:'+first}:{})})).ok,true);
 for(const [packet] of await Promise.all(back)){assert.equal(packet.partyRoundId,first);assert.equal(packet.lobby.status,'waiting');}
 assert.equal((await ready()).ok,true);
 const second=await start();assert.notEqual(first,second);
 assert.equal((await call(host,'BOARD_PARTY_RETURN',{partyRoundId:first})).error,'party_round_not_finished');
 console.log('PASS: Socket.IO peers, mixed-version rejection, host/ready gates, both navigation events, second round and stale return');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{[...clients,...auxiliary].forEach(s=>s.disconnect());await new Promise(r=>io.close(r));});
