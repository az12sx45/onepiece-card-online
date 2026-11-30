'use strict';
// Actual index auth middleware/JOIN/helpers + actual state sender/shared service.
// Verified-login profile, sockets, lobby presentation and provider are in-memory
// fixtures. No real login/token/DB/network/App/save file or gameplay is exercised.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.INDEX_SOURCE||path.join(ROOT,'server/index.js'),'utf8');
const F=require(path.join(ROOT,'public/js/board_fighting_event.js'));
const oldF=require(path.join(ROOT,'tests/fixtures/board-fighting-schema2.js'));
const {createBoardFightingService}=require(process.env.SERVICE_SOURCE||path.join(ROOT,'server/board-fighting.js'));
const {createBoardStateSender}=require(path.join(ROOT,'server/board-state-wire.js'));
const wire=require(path.join(ROOT,'public/js/board_state_wire.js'));
const fighters=JSON.parse(fs.readFileSync(path.join(ROOT,'public/board-fighting/roster.json'))).fighters;
const clone=v=>JSON.parse(JSON.stringify(v)),UID=9001001,PEER=9001002,V='qa-reconnect-provider';
function extract(name){const r=new RegExp('^function '+name+'\\(','m'),m=r.exec(source);assert(m,'Missing actual helper '+name);const n=/\r?\nfunction /g;n.lastIndex=m.index+1;return source.slice(m.index,n.exec(source)?.index||source.length);}
const names=['sanitizeBoardRoomCode','authenticatedBoardProfile','normalizeBoardProfile','boardPlayerKey','upsertBoardPlayer','boardPlayerIsCpu','boardSocketIsRoomHost','boardActorMatchesSocket','boardSocketCanDriveActor','clearBoardCampaignDisconnectTimer','emitBoardLobby'];
if(source.includes('function rebindBoardWorldClientAfterJoin('))names.push('rebindBoardWorldClientAfterJoin');
const middlewareStart=source.indexOf('  socket.use((packet, next) => {'),middlewareEnd=source.indexOf('  socket.on("CHESS_ROOM_LIST"',middlewareStart);
const joinStart=source.indexOf('  socket.on("BOARD_JOIN_GAME",'),joinEnd=source.indexOf('  socket.on("BOARD_GAME_STATE",',joinStart);assert(middlewareStart>0&&middlewareEnd>middlewareStart&&joinEnd>joinStart);
function fixture({newClient='qa-new-device',worldClient='qa-old-device',peer=false,campaign=true,worldMutation,resolveProvider}={}){
 let order=0;const socketObjects=new Map(),roomMembers=new Set(),globalEvents=[],errors=[];
 const human={id:String(UID),userId:UID,clientId:worldClient,name:'QA Human',controller:'human',isCPU:false,coins:1200,inventory:{items:{qa_item:2}},crew:[{id:'qa_crew',hp:42}],equipment:{qa_slot:'qa_equipment'},location:{kind:'route',routeId:'qa-route',tileIndex:2}};
 const cpu={id:'-1001',userId:-1001,clientId:'board-cpu-QJID-1',name:'CPU1',isCPU:true,controller:'cpu',coins:800,inventory:{items:{}},location:{kind:'route',routeId:'qa-route',tileIndex:3}};
 const worldPlayers=[human,...(peer?[{...clone(human),id:String(PEER),userId:PEER,clientId:'qa-peer',name:'QA Peer'}]:[]),cpu];
 const game={seed:'qa-join-rebind',phase:'main',round:7,currentPlayerIndex:0,resolutionLock:true,players:worldPlayers,boardData:{seaTiles:[{id:'qa-tile',routeId:'qa-route',index:2}]},pendingMove:{qaPreserve:true}};
 if(worldMutation)worldMutation(game);
 const lobbyPlayers=[{userId:UID,clientId:worldClient,name:'QA Human',isCPU:false,online:false},...(peer?[{userId:PEER,clientId:'qa-peer',name:'QA Peer',isCPU:false,online:true}]:[]),{userId:-1001,clientId:cpu.clientId,name:'CPU1',isCPU:true,online:true}];
 const room={roomCode:'QJID',status:'playing',hostUserId:UID,maxPlayers:4,players:lobbyPlayers,sockets:new Map(),gamePayload:{schemaVersion:2,gameState:game,battleState:null,boardUiEvent:{qaPreserve:true}},gameVersion:11,gameSourceClientId:worldClient,gameUpdatedAt:1,updatedAt:1,fightingCapabilities:new Map(),...(campaign?{campaignId:'qa-campaign',campaignStartedHumanUserIds:[UID,...(peer?[PEER]:[])]}:{})};
 const io={sockets:{sockets:socketObjects,adapter:{rooms:new Map([['board:QJID',roomMembers]])}},emit:(event,payload)=>globalEvents.push({event,payload:clone(payload||{}),order:++order}),to:key=>({emit(event,payload){for(const id of io.sockets.adapter.rooms.get(key)||[]){socketObjects.get(id)?.emit(event,payload);}}})};
 const stateSender=createBoardStateSender();
 const context=vm.createContext({BOARD_DB_PERSISTENCE_ENABLED:true,boardRooms:new Map([[room.roomCode,room]]),io,boardStateSender:stateSender,console:{error:(...a)=>errors.push(a.map(String).join(' '))},Date,setTimeout,clearTimeout,
  serializeBoardLobby:r=>({roomCode:r.roomCode,status:r.status,players:clone(r.players)}),emitBoardRoomList:()=>globalEvents.push({event:'BOARD_ROOM_LIST',order:++order})});
 vm.runInContext(names.map(extract).join('\n'),context);
 const service=createBoardFightingService({rooms:context.boardRooms,io,stateSender,canDrivePlayer:context.boardSocketCanDriveActor,isRoomHost:context.boardSocketIsRoomHost,sanitizeRoomCode:context.sanitizeBoardRoomCode,resolveProvider:()=>{const p={available:true,version:V,fighters};return resolveProvider?resolveProvider(p):Promise.resolve(p);},randomInt:n=>n-1});context.boardFighting=service;
 const install=vm.runInContext('(function(socket){'+source.slice(middlewareStart,middlewareEnd)+source.slice(joinStart,joinEnd)+'\n})',context);
 function socket(id,uid,cid,{authenticated=true,inRoom=false,navigationPending=false}={}){
  const handlers=new Map(),middlewares=[],events=[];const s={id,connected:true,handshake:{address:'203.0.113.7'},data:{...(authenticated?{socialProfile:{userId:uid,name:'QA Auth '+uid,avatar:1}}:{}),...(inRoom?{boardRoomCode:room.roomCode,boardProfile:{userId:uid,clientId:cid,name:'QA Bound',avatar:1}}:{})},
   on:(event,handler)=>handlers.set(event,handler),use:handler=>middlewares.push(handler),emit:(event,payload)=>events.push({event,payload:clone(payload||{}),order:++order}),join:key=>{assert.equal(key,'board:QJID');roomMembers.add(id);},leave:key=>{assert.equal(key,'board:QJID');roomMembers.delete(id);},to:key=>({emit:(event,payload)=>{for(const peerId of roomMembers)if(peerId!==id)socketObjects.get(peerId)?.emit(event,payload);}})};
  socketObjects.set(id,s);if(inRoom){room.sockets.set(id,{userId:uid,clientId:cid,...(navigationPending?{campaignNavigationPending:true}:{})});roomMembers.add(id);}service.attach(s);install(s);stateSender.reset(s,wire.codec);
  const send=(event,payload)=>new Promise((resolve,reject)=>{const packet=[event,payload,resolve];let i=0;function next(){try{if(i<middlewares.length)return middlewares[i++](packet,next);Promise.resolve(handlers.get(event)(packet[1],resolve)).catch(reject);}catch(e){reject(e);}}next();});
  return{s,events,send};
 }
 const joined=socket('new-socket',UID,newClient);
 let peerSocket=null;if(peer){peerSocket=socket('peer-socket',PEER,'qa-peer',{inRoom:true});service.handle(peerSocket.s,{type:'capability',protocol:1,available:true,roomCode:room.roomCode,providerVersion:V,competitionVersion:2,tournamentVersion:3});}
 function join(extra={}){return joined.send('BOARD_JOIN_GAME',{roomCode:room.roomCode,profile:{userId:UID,clientId:newClient,name:'QA supplied'},stateEncoding:wire.codec,...extra});}
 function cap(sock=joined){return sock.send('BOARD_FIGHTING_ACTION',{type:'capability',roomCode:room.roomCode,protocol:1,available:true,providerVersion:V,competitionVersion:2,tournamentVersion:3});}
 return{room,game,human,cpu,io,stateSender,context,service,joined,peerSocket,socket,join,cap,errors,globalEvents,newClient};
}
function withoutHumanClient(payload){const p=clone(payload);for(const x of p.gameState.players)if(Number(x.userId||x.id)===UID&&!x.isCPU&&x.controller!=='cpu')delete x.clientId;return p;}

test('actual authenticated JOIN repairs the stale human binding and enables the fresh capability ACK',async()=>{
 const f=fixture(),before=clone(f.room.gamePayload);assert.equal(f.context.boardActorMatchesSocket(f.human,{userId:UID,clientId:f.newClient}),false);
 const ack=await f.join({knownVersion:11,hasPendingState:true});assert.equal(ack.ok,true);assert.equal(f.room.fightingCapabilities.has(f.joined.s.id),false);assert.equal((await f.cap()).capabilities.available,true);assert.equal(ack.version,12);assert.equal(ack.stateCurrent,false);assert.equal(f.human.clientId,f.newClient);assert.equal(f.room.gameSourceClientId,'board-identity-authority');
 assert.deepEqual(withoutHumanClient(f.room.gamePayload),withoutHumanClient(before));assert.equal(f.cpu.clientId,before.gameState.players[1].clientId);assert.equal(f.context.boardActorMatchesSocket(f.human,{userId:UID,clientId:f.newClient}),true);assert.equal(f.context.boardActorMatchesSocket(f.human,{userId:UID,clientId:'qa-old-device'}),false);
 assert.equal(f.service.context(f.room,f.joined.s).controlledPlayerIds.includes(String(UID)),true);assert.equal(f.service.context(f.room,f.joined.s).canStart,true);
 const states=f.joined.events.filter(e=>e.event==='BOARD_GAME_STATE');assert.equal(states.length,1);assert.equal(states[0].payload.version,12);assert(states[0].payload.payload);assert.equal(states[0].payload.encoding,undefined);assert.equal(f.errors.length,0);
});
test('peer receives the new lobby before a forced full world, and all gameplay fields stay intact',async()=>{
 const f=fixture({peer:true});f.stateSender.send(f.peerSocket.s,{roomCode:f.room.roomCode,payload:f.room.gamePayload,version:11});f.peerSocket.events.length=0;const before=clone(f.room.gamePayload);await f.join();
 const lobby=f.peerSocket.events.find(e=>e.event==='BOARD_LOBBY'),state=f.peerSocket.events.find(e=>e.event==='BOARD_GAME_STATE');assert(lobby&&state);assert(lobby.order<state.order);assert.equal(state.payload.encoding,undefined);assert.equal(state.payload.payload.gameState.players[0].clientId,f.newClient);assert.equal(state.payload.version,12);assert.deepEqual(withoutHumanClient(f.room.gamePayload),withoutHumanClient(before));assert.equal((await f.cap()).capabilities.available,true);
});
test('an active different-client campaign connection is not taken over or mutated',async()=>{
 const f=fixture(),previous=f.socket('old-active',UID,'qa-old-device',{inRoom:true});f.room.fightingCapabilities.set(previous.s.id,{socketId:previous.s.id,available:true,providerVersion:V,competitionVersion:2,tournamentVersion:3});const before=clone(f.room.gamePayload);const result=await f.join();assert.equal(result.error,'campaign_already_connected');assert.deepEqual(f.room.gamePayload,before);assert.equal(f.room.gameVersion,11);assert(f.room.sockets.has(previous.s.id));assert(f.room.fightingCapabilities.has(previous.s.id));assert(!f.room.sockets.has(f.joined.s.id));
});
test('same-client navigation takeover keeps the existing fence and requires a new capability ACK',async()=>{
 const f=fixture({newClient:'qa-old-device'}),previous=f.socket('old-launcher',UID,'qa-old-device',{inRoom:true,navigationPending:true});await f.cap(previous);assert(f.room.fightingCapabilities.has(previous.s.id));const ack=await f.join();assert.equal(ack.ok,true);assert.equal(f.room.gameVersion,11);assert(!f.room.sockets.has(previous.s.id));assert(!f.io.sockets.adapter.rooms.get('board:QJID').has(previous.s.id));assert.equal(previous.s.data.boardRoomCode,'');assert(!f.room.fightingCapabilities.has(previous.s.id));assert(!f.room.fightingCapabilities.has(f.joined.s.id));assert.equal((await f.cap(previous)).error,'stale_socket');assert.equal((await f.cap()).capabilities.available,true);
});
test('repeat and same-client joins do not bump versions, clear valid capabilities or invalidate current pending state',async()=>{
 const f=fixture();await f.join();await f.cap();const version=f.room.gameVersion,cap=f.room.fightingCapabilities.get(f.joined.s.id),count=f.joined.events.filter(e=>e.event==='BOARD_GAME_STATE').length;
 const ack=await f.join({knownVersion:version,hasPendingState:true,profile:{userId:UID,clientId:'ignored-change-on-same-socket'}});assert.equal(ack.version,version);assert.equal(ack.stateCurrent,true);assert.equal(f.human.clientId,f.newClient);assert.equal(f.room.fightingCapabilities.get(f.joined.s.id),cap);assert.equal(f.joined.events.filter(e=>e.event==='BOARD_GAME_STATE').length,count);
 const same=fixture({newClient:'qa-old-device'});assert.equal((await same.join({knownVersion:11,hasPendingState:true})).stateCurrent,true);assert.equal(same.room.gameVersion,11);
});
test('an authority-label client ID cannot exploit the knownVersion plus-one pending exception',async()=>{
 const f=fixture({newClient:'board-identity-authority'});const ack=await f.join({knownVersion:11,hasPendingState:true});assert.equal(ack.version,12);assert.equal(ack.stateCurrent,false);assert(f.joined.events.some(e=>e.event==='BOARD_GAME_STATE'&&e.payload.payload));
});
test('verified identity overrides a foreign payload UID and unauthenticated joins stop before mutation',async()=>{
 const f=fixture();const ack=await f.join({profile:{userId:PEER,clientId:f.newClient,name:'spoofed'}});assert.equal(ack.ok,true);assert.equal(f.room.players[0].userId,UID);assert.equal(f.human.userId,UID);assert.equal(f.human.clientId,f.newClient);
 const denied=fixture();delete denied.joined.s.data.socialProfile;const before=clone(denied.room.gamePayload);assert.equal((await denied.join()).error,'auth_required');assert.deepEqual(denied.room.gamePayload,before);assert.equal(denied.room.gameVersion,11);assert(!denied.room.sockets.has(denied.joined.s.id));
});
test('foreign campaign members and proxy CPU slots keep their original rejection guards',async()=>{
 const f=fixture();f.room.campaignStartedHumanUserIds=[];assert.equal((await f.join()).error,'campaign_locked');assert.equal(f.human.clientId,'qa-old-device');
 const proxy=fixture();proxy.room.players[0].isCPU=true;proxy.room.players[0].isProxyCPU=true;assert.equal((await proxy.join()).error,'campaign_locked');assert.equal(proxy.human.clientId,'qa-old-device');assert.equal(proxy.room.gameVersion,11);
});
test('CPU/derived/ambiguous or foreign world rows are never rebound into a human identity',async()=>{
 for(const mutate of [g=>{g.players[0].isCPU=true;},g=>{g.players[0].controller='cpu';},g=>{g.players[0].isProxyCPU=true;},g=>{g.players[0].origin='tournament';},g=>{g.players.push({...clone(g.players[0]),id:'duplicate'});},g=>{g.players[0].userId=PEER;g.players[0].id=String(PEER);}]){
  const f=fixture({worldMutation:mutate}),before=clone(f.room.gamePayload);assert.equal((await f.join()).ok,true);assert.deepEqual(f.room.gamePayload,before);assert.equal(f.room.gameVersion,11);
 }
});
test('ordinary playing rooms fence the old session and repair only the authenticated world actor',async()=>{
 const f=fixture({campaign:false}),old=f.socket('ordinary-old',UID,'qa-old-device',{inRoom:true});await f.cap(old);const ack=await f.join();assert.equal(ack.ok,true);assert.equal(f.human.clientId,f.newClient);assert.equal(f.room.gameVersion,12);assert(!f.room.sockets.has(old.s.id));assert(!f.room.fightingCapabilities.has(old.s.id));assert(old.events.some(e=>e.event==='BOARD_SOCKET_FENCED'));assert.equal((await f.cap(old)).error,'stale_socket');
});
for(const schema of [1,2])test('legacy active schema'+schema+' remains byte-equivalent and normalizable through rebinding',async()=>{
 const f=fixture(),ctx={controlledPlayerIds:[String(UID),'-1001'],canStart:true,canResume:true,isHost:true,providerAvailable:true,competitionVersion:2,randomInt:n=>n-1,...(schema===2?{fighters}:{})};
 f.room.gamePayload.gameState=oldF.apply(f.game,{type:'start',commandId:'old-'+schema,eventId:oldF.eventIdFor(f.game,'qa-tile'),tileId:'qa-tile',providerVersion:V,transport:'online',...(schema===2?{briefingVersion:2}:{})},ctx).game;
 const before=JSON.stringify(f.room.gamePayload.gameState.activeFightingTournament);await f.join();const g=f.room.gamePayload.gameState,t=g.activeFightingTournament;assert.equal(g.players[0].clientId,f.newClient);assert.equal(JSON.stringify(t),before);assert.equal(JSON.stringify(F.normalize(t,g)),before);assert.equal(g.currentPlayerIndex,0);assert.equal(g.round,7);
});

function startPacket(f,id='qa-auth-start'){const g=f.room.gamePayload.gameState;return{type:'start',roomCode:f.room.roomCode,commandId:id,eventId:F.eventIdFor(g,'qa-tile'),tileId:'qa-tile',providerVersion:V,transport:'online',briefingVersion:2,baseVersion:f.room.gameVersion};}
function command(f,type,id,extra={}){const t=f.room.gamePayload.gameState.activeFightingTournament;return{type,roomCode:f.room.roomCode,commandId:id,eventId:t.eventId,expectedRevision:t.revision,baseVersion:f.room.gameVersion,...extra};}
test('actual auth middleware profile is stripped only at service boundary; start, choice and draw succeed',async()=>{
 const f=fixture();await f.join();await f.cap();const packet=startPacket(f),wallet=f.room.gamePayload.gameState.players[0].coins;assert.equal(Object.hasOwn(packet,'profile'),false);
 const started=await f.joined.send('BOARD_FIGHTING_ACTION',packet);assert.equal(started.ok,true);assert.equal(packet.profile.userId,UID,'The real middleware injected its verified profile');assert.equal(started.payload.gameState.activeFightingTournament.schemaVersion,3);assert.equal(started.payload.gameState.activeFightingTournament.participants.length,4);
 f.joined.s.data.socialProfile={userId:UID,name:'QA changed auth display',avatar:2};const repeated=await f.joined.send('BOARD_FIGHTING_ACTION',packet);assert.equal(repeated.ok,true);assert.equal(repeated.duplicate,true,'Transport display changes must not change command fingerprint');assert.equal(packet.profile.name,'QA changed auth display');
 const chosen=await f.joined.send('BOARD_FIGHTING_ACTION',command(f,'choose-competition','qa-auth-choice',{playerId:String(UID),offerSlotId:'competition-1'}));assert.equal(chosen.ok,true);
 const before=JSON.stringify(f.room.gamePayload),version=f.room.gameVersion;const refused=await f.joined.send('BOARD_FIGHTING_ACTION',command(f,'draw','qa-auth-unknown',{playerId:String(UID),forgedSelection:'must-reject'}));assert.equal(refused.error,'fighting_client_selection_forbidden');assert.equal(JSON.stringify(f.room.gamePayload),before);assert.equal(f.room.gameVersion,version);
 assert.equal((await f.joined.send('BOARD_FIGHTING_ACTION',command(f,'draw','qa-auth-draw',{playerId:String(UID)}))).ok,true);assert.equal(f.room.gamePayload.gameState.players[0].coins,wallet);assert(!JSON.stringify(f.room.gamePayload.gameState.activeFightingTournament.receipts).includes('QA changed auth display'));
});
test('transport profile cannot select a foreign identity or pass without a server-owned auth marker',async()=>{
 const f=fixture();await f.join();await f.cap();const before=JSON.stringify(f.room.gamePayload),version=f.room.gameVersion;
 for(const profile of [{userId:PEER,clientId:f.newClient},{userId:UID,clientId:'foreign-client'},[]]){const result=f.service.handle(f.joined.s,{...startPacket(f),profile},{available:true,version:V,fighters});assert.equal(result.error,'stale_socket');assert.equal(JSON.stringify(f.room.gamePayload),before);assert.equal(f.room.gameVersion,version);}
 delete f.joined.s.data.socialProfile;assert.equal(f.service.handle(f.joined.s,{...startPacket(f),profile:{userId:UID,clientId:f.newClient}},{available:true,version:V,fighters}).error,'auth_required');assert.equal(JSON.stringify(f.room.gamePayload),before);
 const switched=fixture();await switched.join();await switched.cap();switched.joined.s.data.socialProfile={userId:PEER,name:'QA other account',avatar:1};assert.equal((await switched.joined.send('BOARD_FIGHTING_ACTION',startPacket(switched))).error,'stale_socket');assert.equal(switched.room.gameVersion,12);
});
test('an auth switch during provider await is checked again before an old room actor can act',async()=>{
 let release;const f=fixture({resolveProvider:provider=>new Promise(resolve=>{release=()=>resolve(provider);})});await f.join();await f.cap();const before=JSON.stringify(f.room.gamePayload),version=f.room.gameVersion;
 const waiting=f.joined.send('BOARD_FIGHTING_ACTION',startPacket(f));assert.equal(typeof release,'function');f.joined.s.data.socialProfile={userId:PEER,name:'QA switched while waiting',avatar:1};release();assert.equal((await waiting).error,'stale_socket');assert.equal(JSON.stringify(f.room.gamePayload),before);assert.equal(f.room.gameVersion,version);
});
