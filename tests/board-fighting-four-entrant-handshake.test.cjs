"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto");
// In a repository this file lives in tests/. QA may point only this child
// process at a small exact-source fixture tree; no installed App is involved.
const ROOT=process.env.FOXY_HANDSHAKE_REPO||path.resolve(__dirname,".."),source=fs.readFileSync(path.join(ROOT,"public/js/board_game.js"),"utf8"),fighting=require(path.join(ROOT,"public/js/board_fighting_event.js")),old=require(path.join(ROOT,"tests/fixtures/board-fighting-schema2.js"));
const {createBoardFightingService}=require(path.join(ROOT,"server/board-fighting.js"));
const fighters=JSON.parse(fs.readFileSync(path.join(ROOT,"public/board-fighting/roster.json"),"utf8")).fighters;
const provider={protocol:1,available:true,version:"one-piexel-qa:four-seat-handshake",fighters};
function extractFrom(text,name,indent=""){const m=new RegExp("^"+indent+"(?:async )?function "+name+"\\(","m").exec(text);assert(m,"missing "+name);const re=new RegExp("\\r?\\n"+indent+"(?:async )?function ","g");re.lastIndex=m.index+4;const end=re.exec(text);const remote=name==="setupFightingEventFlow"?text.indexOf("\n  const remotePlayback =",m.index):-1;return text.slice(m.index,remote>m.index?Math.min(remote,end?.index||text.length):end?.index||text.length);}
function game(count=1,humans=[0]){return {seed:"four-seat-handshake",phase:"main",round:5,currentPlayerIndex:0,resolutionLock:true,activeTrade:null,activeSpar:null,players:Array.from({length:count},(_,i)=>({id:String(101+i),userId:humans.includes(i)?101+i:-1001-i,clientId:humans.includes(i)?"qa-device-"+i:"board-cpu-qa-"+i,name:"QA船長"+i,controller:humans.includes(i)?"human":"cpu",coins:1200,inventory:{items:{}},crew:[],location:{kind:"route",routeId:"route-a",tileIndex:2}})),boardData:{seaTiles:[{id:"route-a-tile-2",routeId:"route-a",index:2,zone:"safe"}]}};}
function fixture({count=1,humans=[0],peerVersion=3,omitAckVersion=false,clientModule=fighting,nativeResult=true,nativeThrows=false,providerReply=provider,fetchThrows=false,peerAvailable=true,peerProviderVersion=provider.version,ackProviderVersion=null}={}){
 const auth={},index=fs.readFileSync(path.join(ROOT,"server/index.js"),"utf8");vm.createContext(auth);
 for(const name of ["boardPlayerIsCpu","boardSocketIsRoomHost","boardActorMatchesSocket","boardSocketCanDriveActor"])vm.runInContext(extractFrom(index,name),auth);
 const g=game(count,humans),stats={fetches:0,post:0,messages:[],logs:[],modals:[],ui:[],providerCalls:0,sentStates:[],capabilityBroadcasts:[]},handlers={};let buttons=new Map();
 const socket={id:"qa-source-socket",connected:true,data:{boardRoomCode:"QAFOUR"},on:(name,fn)=>{handlers[name]=fn;}};
 const room={roomCode:"QAFOUR",hostUserId:101,players:g.players,sockets:new Map([[socket.id,{userId:101,clientId:"qa-device-0"}]]),gamePayload:{gameState:g,battleState:null},gameVersion:0};
 const sockets=new Map([[socket.id,socket]]),roomPeers=[];
 for(let i=1;i<count;i++)if(humans.includes(i)){const peer={id:"qa-peer-"+i,connected:true,data:{boardRoomCode:room.roomCode},on(){}};sockets.set(peer.id,peer);room.sockets.set(peer.id,{userId:101+i,clientId:"qa-device-"+i});roomPeers.push(peer);}
 const service=createBoardFightingService({rooms:new Map([[room.roomCode,room]]),io:{sockets:{sockets},to:()=>({emit:(name,value)=>{if(name==="BOARD_FIGHTING_CAPABILITIES")stats.capabilityBroadcasts.push(JSON.parse(JSON.stringify(value)));}})},stateSender:{broadcast(io,except,packet){stats.sentStates.push(packet);},send(socket,packet){stats.sentStates.push(packet);}},canDrivePlayer:auth.boardSocketCanDriveActor,isRoomHost:auth.boardSocketIsRoomHost,sanitizeRoomCode:value=>String(value),resolveProvider:async()=>{stats.providerCalls++;return provider;},randomInt:max=>max-1});
 service.attach(socket);
 for(const peer of roomPeers)service.handle(peer,{type:"capability",roomCode:room.roomCode,protocol:1,available:peerAvailable,providerVersion:peerProviderVersion,competitionVersion:2,tournamentVersion:peerVersion});
 const native={protocol:1,available:async()=>{if(nativeThrows)throw Error("qa-native-private-details");return nativeResult;}};
 const bridge={protocol:1,get providerVersion(){return env.window.BOARD_FIGHTING_PROVIDER?.available?env.window.BOARD_FIGHTING_PROVIDER.version:"";},available:()=>env.fightingNativeReady,open:async()=>({opened:false}),poll:async()=>[],close:async()=>({closed:true})};
 function openModal(html){stats.modals.push(html);buttons=new Map();for(const match of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){const id=match[1].match(/\bid="([^"]+)"/)?.[1];if(id){const button={id,disabled:false,addEventListener:(type,fn)=>{button.listener=fn;},fire:()=>{if(!button.disabled)return button.listener?.();}};buttons.set(id,button);}}}
 const env={console:{warn:(...args)=>stats.logs.push(args.join(" "))},Date,Uint32Array,window:{BOARD_FIGHTING_PROVIDER:structuredClone(provider),crypto:crypto.webcrypto,setTimeout,clearTimeout,setInterval:fn=>{env.savedInterval=fn;return 1;},addEventListener(){}},state:{gameState:g,battleState:null},profile:{clientId:"qa-device-0"},boardLan:{enabled:true,connected:true,awaitingInitialState:false,version:0,roomCode:room.roomCode,socket:{id:socket.id,emit(name,msg,ack){stats.messages.push(structuredClone(msg));void handlers[name](JSON.parse(JSON.stringify(msg)),value=>{const result=JSON.parse(JSON.stringify(value));if(msg.type==="capability"&&result.capabilities){if(omitAckVersion)delete result.capabilities.tournamentVersion;if(ackProviderVersion)result.capabilities.providerVersion=ackProviderVersion;}ack?.(result);});}}},
 fightingRemoteCapabilities:{available:false,providerVersion:""},fightingNativeReady:true,fightingRawBridge:native,fightingProviderProbeAt:Date.now(),fightingNativeProbeAt:Date.now(),fightingCapabilityKey:"",fightingStartPending:false,fightingUiError:"",fightingUiKey:"",fightingTickBusy:false,fightingCommandSequence:0,fightingCommandTail:Promise.resolve(),fightingRunner:null,
 fightingModule:()=>clientModule,fightingBridge:()=>bridge,currentPlayer:()=>env.state.gameState.players[env.state.gameState.currentPlayerIndex],fightingLocalControlledIds:()=>env.state.gameState.players.filter(p=>auth.boardSocketCanDriveActor(p,room,room.sockets.get(socket.id),"qa-device-0")).map(p=>p.id),
 fetch:async()=>{stats.fetches++;if(fetchThrows)throw Error("qa-provider-private-details");return {ok:true,json:async()=>structuredClone(providerReply)};},refs:{modal:{}},document:{head:{appendChild(){}},getElementById:id=>id==="board-fighting-styles"?{}:buttons.get(id)||null},openModal,closeModal(){},
 pushBoardLanState(){room.gamePayload.gameState=structuredClone(env.state.gameState);},
 applyFightingAuthority(result){if(result.payload)env.state.gameState=result.payload.gameState;if(result.version!==undefined)env.boardLan.version=result.version;},
 applyPostResolution(){stats.post++;},renderAll(){},scheduleFightingUi(){if(env.state.gameState.activeFightingTournament)stats.ui.push(clientModule.markup(env.state.gameState.activeFightingTournament,{canResume:true}));},renderFightingUi(){},finishFightingResume(){},fightingError:error=>stats.logs.push(error?.code||error?.message),shared:{showToast(){}}};
 vm.createContext(env);
 for(const name of ["fightingRandomInt","fightingCommand","fightingIsActive","fightingStartReady","fightingCardAvailable","refreshFightingCapability","fightingStartSource","fightingStartSourceCurrent","showFightingStartFailure","startFightingSeaEvent","normalizeFightingForGame","setupFightingEventFlow"])vm.runInContext(extractFrom(source,name,"  "),env,{filename:"actual-four-seat-Board-"+name+".js"});
 return {g,env,room,service,socket,roomPeers,stats,button:id=>buttons.get(id),start:()=>env.startFightingSeaEvent(env.state.gameState.players[env.state.gameState.currentPlayerIndex],g.boardData.seaTiles[0])};
}
async function settle(f){for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));await f.env.fightingCommandTail;}
for(const config of [{count:1,humans:[0]},{count:2,humans:[0]},{count:1,humans:[]}])test(`actual Board and service start ${config.count} world / ${config.humans.length} human as four seats with two offers`,async()=>{
 const f=fixture(config),before=JSON.stringify(f.g.players);await f.start();await settle(f);const t=f.env.state.gameState.activeFightingTournament;
 assert(t);assert.equal(t.schemaVersion,3);assert.equal(t.participants.length,4);assert.equal(f.env.state.gameState.players.length,config.count);assert.equal(JSON.stringify(f.env.state.gameState.players),before);assert.equal(f.env.state.gameState.currentPlayerIndex,0);assert.equal(f.env.state.gameState.round,5);
 assert.equal(t.briefingPending,true);assert.equal(t.competitionChoice.offers.length,2);assert.deepEqual(t.competitionChoice.offers.map(o=>o.kind),["fighting","fighting"]);assert(t.draft.entries.every(e=>e.history.length===0&&!e.locked));
 assert.equal(f.env.fightingRemoteCapabilities.competitionVersion,2);assert.equal(f.env.fightingRemoteCapabilities.tournamentVersion,3);assert(f.stats.ui.some(html=>html.includes('data-fighting-presentation="intro"')));assert.equal(f.stats.post,0);
 const cap=f.stats.messages.find(msg=>msg.type==="capability"),start=f.stats.messages.find(msg=>msg.type==="start");assert.equal(cap.competitionVersion,2);assert.equal(cap.tournamentVersion,3);assert.equal(start.briefingVersion,2);assert.equal(start.tournamentVersion,undefined);assert(f.env.fightingCapabilityKey.endsWith(":2:3"));
});
test("a mixed schema2 peer blocks new start without consuming challenge; updated peer enables one retry",async()=>{
 const f=fixture({count:2,humans:[0,1],peerVersion:2});await f.start();await settle(f);
 assert.equal(f.room.gamePayload.gameState.activeFightingTournament,undefined);assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);assert.equal(f.stats.providerCalls,0);assert.equal(f.stats.post,0);assert(f.stats.logs.some(line=>line.includes("fighting_update_required")));assert(f.stats.modals.some(html=>html.includes("請所有真人玩家更新")));assert(f.button("fightingStartRetryBtn"));
 const capability=f.service.capabilities(f.room);assert.equal(capability.competitionVersion,2);assert.equal(capability.tournamentVersion,2);assert.equal(f.env.fightingCardAvailable(),false);
 f.service.handle(f.roomPeers[0],{type:"capability",roomCode:f.room.roomCode,protocol:1,available:true,providerVersion:provider.version,competitionVersion:2,tournamentVersion:3});
 const retry=f.button("fightingStartRetryBtn");retry.fire();retry.fire();await settle(f);assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament.participants.length,4);assert.equal(f.env.state.gameState.activeFightingTournament.competitionChoice.offers.length,2);
});
test("an older-service shaped capability ACK without tournamentVersion is rejected and leaves the card",async()=>{
 const f=fixture({count:2,omitAckVersion:true});await f.start();await settle(f);assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);assert(f.stats.logs.some(line=>line.includes("fighting_update_required")));assert(f.button("fightingStartRetryBtn"));
});
test("old schema2 client claim is refused by new service without a new tournament or event resolution",async()=>{
 const f=fixture({count:2,clientModule:old});await f.start();await settle(f);assert.equal(f.env.fightingRemoteCapabilities.tournamentVersion,2);assert.equal(f.env.fightingCardAvailable(),false);assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);assert.equal(f.stats.post,0);assert.equal(f.room.gamePayload.gameState.activeFightingTournament,undefined);assert(f.stats.modals.some(html=>html.includes("請所有真人玩家更新")));
});
test("actual periodic tick advertises schema3 independently from competition2 and pins both in key",async()=>{
 const f=fixture({count:1});f.env.fightingCapabilityKey="qa-source-socket:true:true:"+provider.version+":2:2";f.env.setupFightingEventFlow();await settle(f);
 const caps=f.stats.messages.filter(msg=>msg.type==="capability");assert.equal(caps.length,1);assert.equal(caps[0].tournamentVersion,3);assert.equal(caps[0].competitionVersion,2);assert(f.env.fightingCapabilityKey.endsWith(":2:3"));assert.equal(f.env.fightingRemoteCapabilities.tournamentVersion,3);assert.equal(f.env.fightingRemoteCapabilities.competitionVersion,2);
 assert.equal(f.env.fightingCardAvailable(),true);assert.equal(f.stats.post,0);
});
test("new-start handshake gate does not rewrite or discard old active schema1/schema2 tournaments",()=>{
 for(const version of [1,2])for(const count of [2,3]){
  const f=fixture({count}),g=f.env.state.gameState,ctx={controlledPlayerIds:g.players.map(p=>p.id),canStart:true,canResume:true,isHost:true,providerAvailable:true,competitionVersion:2,randomInt:max=>max-1,...(version===2?{fighters}:{})};
  const created=old.apply(g,{type:"start",commandId:"legacy-start-"+version+"-"+count,eventId:old.eventIdFor(g,"route-a-tile-2"),tileId:"route-a-tile-2",providerVersion:provider.version,transport:"online",...(version===2?{briefingVersion:1}:{})},ctx).game;
  const original=JSON.stringify(created.activeFightingTournament);f.env.state.gameState=created;f.env.fightingRemoteCapabilities={available:true,providerVersion:provider.version,competitionVersion:2,tournamentVersion:2};
  assert.equal(f.env.fightingCardAvailable(),false);f.env.normalizeFightingForGame();assert.equal(JSON.stringify(f.env.state.gameState.activeFightingTournament),original);assert.equal(f.env.state.gameState.fightingRecoveryNotice,undefined);assert.equal(f.env.state.gameState.players.length,count);
 }
});
test("strict native false stays false and reports only its public native short code",async()=>{
 const f=fixture({nativeResult:false});await f.start();await settle(f);assert.equal(f.env.fightingNativeReady,false);assert.equal(f.env.refreshFightingCapability.nativeProbe.code,"NATIVE_UNAVAILABLE");assert.equal(f.env.fightingStartReady(),false);assert.equal(f.stats.messages.length,0);assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-native_unavailable")&&html.includes("格鬥介面：未就緒")));assert(!f.stats.modals.join("").includes("QA船長"));
});
test("non-boolean native result is classified instead of being promoted to available",async()=>{
 const f=fixture({nativeResult:1});await f.start();await settle(f);assert.equal(f.env.fightingNativeReady,false);assert.equal(f.env.refreshFightingCapability.nativeProbe.code,"NATIVE_INVALID_RESULT");assert.equal(f.env.refreshFightingCapability.nativeProbe.resultType,"number");assert.equal(f.stats.messages.length,0);assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-native_invalid_result")));
});
test("provider TIMEOUT survives refresh and differs from native unavailability",async()=>{
 const f=fixture({providerReply:{protocol:1,available:false,code:"PROVIDER_TIMEOUT"}});await f.start();await settle(f);assert.equal(f.env.fightingNativeReady,true);assert.equal(f.env.window.BOARD_FIGHTING_PROVIDER.code,"PROVIDER_TIMEOUT");assert.equal(f.stats.messages.length,0);assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-provider_timeout")&&html.includes("格鬥介面：就緒")&&html.includes("資料：載入逾時")));assert(!f.stats.modals.join("").includes("F6-native_"));
});
test("provider request failure is safely classified without raw exception details",async()=>{
 const f=fixture({fetchThrows:true});await f.start();await settle(f);assert.equal(f.env.window.BOARD_FIGHTING_PROVIDER.code,"PROVIDER_REQUEST_FAILED");assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-provider_request_failed")));assert(!f.stats.modals.join("").includes("qa-provider-private-details"));assert(!f.stats.logs.join("").includes("qa-provider-private-details"));
});
test("actual unready human peer reports ready count and preserves challenge without misclassifying native",async()=>{
 const f=fixture({count:2,humans:[0,1],peerAvailable:false});await f.start();await settle(f);assert.equal(f.env.fightingRemoteCapabilities.available,false);assert.equal(f.env.fightingRemoteCapabilities.availablePlayerIds.length,1);assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-players_not_ready")&&html.includes("真人連線：1/2")));assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);assert(!f.stats.modals.join("").includes("qa-device-"));
});
test("a stale shaped ACK with a different provider identity is a provider mismatch, not missing human",async()=>{
 const f=fixture({ackProviderVersion:"one-piexel-qa:different-provider"});await f.start();await settle(f);assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-provider_mismatch")));assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);
});
test("actual ready human peers with conflicting provider versions are distinguished from an unready peer",async()=>{
 const f=fixture({count:2,humans:[0,1],peerAvailable:true,peerProviderVersion:"one-piexel-qa:older-provider"});await f.start();await settle(f);assert.equal(f.env.fightingRemoteCapabilities.available,false);assert.equal(f.env.fightingRemoteCapabilities.availablePlayerIds.length,2);assert.equal(f.env.fightingRemoteCapabilities.providerVersion,"");assert.equal(f.stats.post,0);assert(f.stats.modals.some(html=>html.includes("F6-provider_mismatch")&&html.includes("真人連線：2/2")));assert(!f.stats.modals.join("").includes("F6-players_not_ready"));assert.equal(f.stats.messages.filter(msg=>msg.type==="start").length,0);
});
