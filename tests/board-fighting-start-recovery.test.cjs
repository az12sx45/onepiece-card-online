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
// QA-only execution of extracted Board listeners and the actual shared reducer.
// Injected browser UI/capability/renderer are explicit fixtures; no phone, native
// viewer, account, private save, server, network or game outcome is exercised.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto");
const ROOT=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(ROOT,"public/js/board_game.js"),"utf8");
const fighting=require(path.join(ROOT,"public/js/board_fighting_event.js"));
// Synthetic valid catalog: this regression exercises draft/state/version flow,
// not upstream engine IDs, artwork, roster correspondence or live availability.
const provider={protocol:1,available:true,version:"one-piexel-qa:fda4580ee88fae5c",fighters:Array.from({length:53},(_,i)=>({id:`qa_fighter_${i}`,name:`QA Fighter ${i}`,title:"Synthetic fixture"}))};
function extract(name){const pattern=new RegExp("^  (?:async )?function "+name+"\\(","m"),start=pattern.exec(source);assert(start,"missing actual function "+name);const next=/\r?\n  (?:async )?function /g;next.lastIndex=start.index+4;const end=next.exec(source);return source.slice(start.index,end?.index||source.length);}
assert.match(source,/function showFightingStartFailure\(/,"Run only against the frozen recovery candidate, not the older release");
function game(){return {seed:"failure-recovery-qa",phase:"main",round:5,currentPlayerIndex:0,resolutionLock:true,activeTrade:null,activeSpar:null,players:[{id:"p1",name:"QA船長",controller:"human",coins:1200,location:{kind:"route",routeId:"route-a",tileIndex:2}},{id:"p2",name:"QA電腦",controller:"cpu",isCPU:true,coins:1200,location:{kind:"route",routeId:"route-a",tileIndex:2}}],boardData:{seaTiles:[{id:"route-a-tile-2",routeId:"route-a",index:2,zone:"safe"}]}};}
function fixture(){
 const g=game(),stats={apply:0,post:0,refresh:0,nativeProbes:0,fetchOptions:[],errors:[],logs:[],modals:[],ui:[],postPlayers:[]},fault={available:true,reject:true,renderAfterCommit:false,refreshMutation:null,beforeRejectMutation:null};
 let buttons=new Map();const bridge={protocol:1,get providerVersion(){return env.window.BOARD_FIGHTING_PROVIDER.available?env.window.BOARD_FIGHTING_PROVIDER.version:"";},available:()=>env.fightingNativeReady===true&&fault.available,open:async()=>({opened:false}),poll:async()=>[],close:async()=>({closed:true})};
 const modal={innerHTML:"",classList:{contains:()=>false},querySelectorAll:()=>[...buttons.values()]};
 function openModal(html,classes){stats.modals.push({html,classes});modal.innerHTML=html;buttons=new Map();for(const match of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){const attrs=match[1],id=attrs.match(/\bid="([^"]+)"/)?.[1],b={id,disabled:/\bdisabled\b/.test(attrs),dataset:{},setAttribute(name,value){if(name==="disabled")this.disabled=true;},addEventListener(type,handler){if(type==="click")this.listener=handler;},async fire(){if(this.disabled)return;return this.listener?.({preventDefault(){},stopPropagation(){}});}};if(id)buttons.set(id,b);} }
 const module={...fighting,apply(...args){stats.apply++;if(fault.reject){if(fault.beforeRejectMutation)fault.beforeRejectMutation(env.state.gameState);throw Error("qa_start_transient_failure");}return fighting.apply(...args);}};
 const env={console:{warn:(...args)=>stats.logs.push(args.join(" "))},window:{BOARD_FIGHTING_PROVIDER:provider,crypto:crypto.webcrypto,setTimeout,clearTimeout},Uint32Array,Date,
 state:{gameState:g,battleState:null},profile:{clientId:"qa-recovery-listener"},boardLan:{enabled:false},refs:{modal},document:{getElementById:id=>buttons.get(id)||null},
 fightingRemoteCapabilities:{available:true,providerVersion:provider.version,competitionVersion:2,tournamentVersion:4,availablePlayerIds:["p1"]},fightingProviderProbeAt:Date.now(),fightingNativeProbeAt:Date.now(),fightingNativeReady:true,fightingRawBridge:{protocol:1,available:async()=>{stats.nativeProbes++;return fault.available;}},fetch:async(url,options)=>{stats.refresh++;stats.fetchOptions.push({url,options});await Promise.resolve();if(fault.refreshMutation)fault.refreshMutation(env.state.gameState);return {ok:true,json:async()=>structuredClone(provider)};},fightingCommandSequence:0,fightingCommandTail:Promise.resolve(),fightingStartPending:false,fightingUiError:"",fightingUiKey:"",fightingPresentation:null,
 fightingModule:()=>module,fightingBridge:()=>bridge,fightingCardAvailable:()=>fault.available,fightingCanResume:()=>true,currentPlayer:()=>env.state.gameState?.players[env.state.gameState.currentPlayerIndex],
 openModal,closeModal(){modal.innerHTML="";},applyPostResolution(player){stats.post++;stats.postPlayers.push(player?.id);},
 renderAll(){if(fault.renderAfterCommit)throw Error("qa_renderer_after_authority_commit");},scheduleFightingUi(){const t=env.state.gameState.activeFightingTournament;if(t)stats.ui.push(fighting.markup(t,{canResume:true}));},
 fightingError:error=>stats.errors.push(error?.code||error?.message),shared:{showToast:text=>stats.logs.push(text)}};
 vm.createContext(env);
 // Recovery-only helpers remain actual source. Any new dependency is intentionally
 // explicit: unresolved symbols fail these tests rather than silently mocking it.
 const helpers=[...source.matchAll(/^  (?:async )?function (fightingStart[A-Za-z0-9_$]*|showFightingStartFailure)\(/gm)].map(m=>m[1]);
 for(const name of [...new Set(["fightingRandomInt","fightingCommand","refreshFightingCapability",...helpers,"startFightingSeaEvent"])])runBoardFixture(extract(name),env,{filename:"actual-Board-"+name+".js"});
 const tile=g.boardData.seaTiles[0];
 return {g,tile,env,stats,fault,optionalButton:kind=>[...buttons.values()].find(b=>new RegExp(kind,"i").test(b.id||"")),button:kind=>{const b=[...buttons.values()].find(b=>new RegExp(kind,"i").test(b.id||""));assert(b,"missing "+kind+" button in actual failure markup");return b;},start:()=>env.startFightingSeaEvent(g.players[0],tile)};
}
async function settle(f){await f.env.fightingCommandTail;for(let i=0;i<4;i++)await new Promise(r=>setImmediate(r));await f.env.fightingCommandTail;}
test("transient start failure holds source turn and retries exactly once into actual pending tournament",async()=>{const f=fixture();await f.start();assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.g.round,5);assert.equal(f.g.currentPlayerIndex,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);const retry=f.button("retry");f.fault.reject=false;retry.fire();retry.fire();await settle(f);assert.equal(f.stats.apply,2);assert.equal(f.stats.post,0);const t=f.env.state.gameState.activeFightingTournament;assert.equal(t.status,"drafting");assert.equal(t.briefingPending,true);assert.equal(t.competitionChoice.offers.length,2);assert(t.draft.entries.every(e=>!e.locked&&e.history.length===0));assert(f.stats.ui.some(html=>html.includes('data-fighting-presentation="intro"')));});
test("explicit abandon is the only failure action that resolves the original sea event",async()=>{const f=fixture();await f.start();assert.equal(f.stats.post,0);const cancel=f.button("cancel|abandon");await cancel.fire();await cancel.fire();await settle(f);assert.equal(f.stats.post,1);assert.deepEqual(f.stats.postPlayers,["p1"]);assert.equal(f.stats.apply,1);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);});
test("capability temporarily false also holds the challenge and allows retry",async()=>{const f=fixture();f.fault.available=false;await f.start();assert.equal(f.stats.apply,0);assert.equal(f.stats.post,0);f.fault.available=true;f.fault.reject=false;await f.button("retry").fire();await settle(f);assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament.status,"drafting");});
test("authority commit followed by presentation failure preserves the active tournament",async()=>{const f=fixture();f.fault.reject=false;f.fault.renderAfterCommit=true;await f.start();assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament.status,"drafting");assert.deepEqual(f.stats.errors,["qa_renderer_after_authority_commit"]);assert.equal(f.optionalButton("retry"),undefined);});
test("late failure buttons cannot start or end a later round or another source turn",async()=>{for(const mutation of [g=>g.round++,g=>g.currentPlayerIndex=1,g=>{g.players[0].location.tileIndex=3;}]){const f=fixture();await f.start();const retry=f.button("retry"),cancel=f.button("cancel|abandon");mutation(f.env.state.gameState);f.fault.reject=false;await retry.fire();await cancel.fire();await settle(f);assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);}});
test("late buttons never operate a replacement voyage with a different identity",async()=>{const f=fixture();await f.start();const retry=f.button("retry"),cancel=f.button("cancel|abandon");f.env.state.gameState=structuredClone(f.g);f.env.state.gameState.seed="different-voyage";f.fault.reject=false;await retry.fire();await cancel.fire();await settle(f);assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);});
test("same-session ACK object replacement still permits retry after fresh capability probing",async()=>{const f=fixture();await f.start();const retry=f.button("retry");f.env.state.gameState=structuredClone(f.g);f.fault.reject=false;await retry.fire();await settle(f);assert.equal(f.stats.refresh,2);assert.equal(f.stats.nativeProbes,2);assert(f.stats.fetchOptions.every(row=>row.url==="/api/board-fighting/provider"&&row.options.cache==="no-store"));assert.equal(f.stats.apply,2);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament.status,"drafting");});
test("source changes while capability refresh awaits do not start a later turn",async()=>{const f=fixture();await f.start();f.fault.reject=false;f.fault.refreshMutation=g=>g.round++;await f.button("retry").fire();await settle(f);assert.equal(f.stats.refresh,2);assert.equal(f.stats.apply,1);assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);});

test("a late rejected start ACK does not rebind the failed challenge to a later round",async()=>{const f=fixture();f.fault.beforeRejectMutation=g=>g.round++;await f.start();assert.equal(f.g.round,6);f.fault.reject=false;assert.equal(f.optionalButton("retry"),undefined,"no failure UI may be rebound to the ACK-time round");await settle(f);assert.equal(f.stats.apply,1,"late failure must retain the original invocation source, not the ACK-time round");assert.equal(f.stats.post,0);assert.equal(f.env.state.gameState.activeFightingTournament,undefined);});

function extractFrom(text,name,indent=""){const m=new RegExp("^"+indent+"(?:async )?function "+name+"\\(","m").exec(text);assert(m,"missing "+name);const re=new RegExp("\\r?\\n"+indent+"(?:async )?function ","g");re.lastIndex=m.index+4;const end=re.exec(text);return text.slice(m.index,end?.index||text.length);}
async function lanVersionFixture(text,cachedOnly=false){
 const {createBoardFightingService}=require(path.join(ROOT,"server/board-fighting.js"));
 const index=fs.readFileSync(path.join(ROOT,"server/index.js"),"utf8"),auth={};vm.createContext(auth);
 for(const n of ["boardPlayerIsCpu","boardSocketIsRoomHost","boardActorMatchesSocket","boardSocketCanDriveActor"])runBoardFixture(extractFrom(index,n),auth);
 const g=game();Object.assign(g.players[0],{userId:101,clientId:"qa-lan-source"});Object.assign(g.players[1],{userId:-1001,clientId:"board-cpu-qa-1"});
 // Explicit version-transition fixture: synthetic valid 53-row roster, with only
 // a newer provider identity substituted. No upstream or network fetch is used.
 const newer={...provider,version:provider.version.replace("fda4580ee88fae5c","24fe000000000000")};assert.notEqual(newer.version,provider.version);
 const stats={fetch:0,post:0,logs:[],modals:[],messages:[],ui:[]},handlers={};
 const socket={id:"qa-recovery-socket",connected:true,data:{boardRoomCode:"QAFAIL"},on(name,cb){handlers[name]=cb;}};
 const room={roomCode:"QAFAIL",hostUserId:101,players:g.players,sockets:new Map([[socket.id,{userId:101,clientId:"qa-lan-source"}]]),gamePayload:{gameState:g,battleState:null},gameVersion:0};
 const service=createBoardFightingService({rooms:new Map([[room.roomCode,room]]),io:{sockets:{sockets:new Map([[socket.id,socket]])},to:()=>({emit(){}})},stateSender:{broadcast(){},send(){}},canDrivePlayer:auth.boardSocketCanDriveActor,isRoomHost:auth.boardSocketIsRoomHost,sanitizeRoomCode:x=>String(x),resolveProvider:async()=>newer});service.attach(socket);
 const oldCap={type:"capability",roomCode:room.roomCode,protocol:1,available:true,providerVersion:provider.version,competitionVersion:2,tournamentVersion:4};
 await handlers.BOARD_FIGHTING_ACTION(oldCap,()=>{});const remote=service.capabilities(room);assert.equal(remote.available,true);
 const bridge={protocol:1,get providerVersion(){return env.window.BOARD_FIGHTING_PROVIDER.available?env.window.BOARD_FIGHTING_PROVIDER.version:"";},available:()=>env.fightingNativeReady,open:async()=>({opened:false}),poll:async()=>[],close:async()=>({closed:true})};
 const raw={protocol:1,available:async()=>true};let buttonMap=new Map();
 const env={console:{warn:(...x)=>stats.logs.push(x.join(" "))},Date,Uint32Array,window:{BOARD_FIGHTING_PROVIDER:structuredClone(provider),crypto:crypto.webcrypto,setTimeout,clearTimeout},
 state:{gameState:g,battleState:null},profile:{clientId:"qa-lan-source"},boardLan:{enabled:true,connected:true,awaitingInitialState:false,version:0,roomCode:room.roomCode,socket:{id:socket.id,emit(name,msg,ack){stats.messages.push(structuredClone(msg));void handlers[name](JSON.parse(JSON.stringify(msg)),ack);}}},
 fightingRemoteCapabilities:remote,fightingNativeReady:true,fightingRawBridge:raw,fightingProviderProbeAt:Date.now(),fightingNativeProbeAt:Date.now(),fightingCapabilityKey:"",fightingStartPending:false,fightingUiError:"",fightingCommandSequence:0,fightingCommandTail:Promise.resolve(),
 fightingModule:()=>fighting,fightingBridge:()=>bridge,currentPlayer:()=>env.state.gameState.players[env.state.gameState.currentPlayerIndex],
 fetch:async()=>{stats.fetch++;return {ok:true,json:async()=>structuredClone(newer)};},
 refs:{modal:{}},document:{getElementById:id=>buttonMap.get(id)||null},openModal(html){stats.modals.push(html);buttonMap=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],{addEventListener(){},setAttribute(){}}]));},closeModal(){},
 pushBoardLanState(){room.gamePayload.gameState=structuredClone(env.state.gameState);},
 applyFightingAuthority(result){if(result.payload)env.state.gameState=result.payload.gameState;if(result.version!==undefined)env.boardLan.version=result.version;},
 applyPostResolution(){stats.post++;},renderAll(){},scheduleFightingUi(){if(env.state.gameState.activeFightingTournament)stats.ui.push(fighting.markup(env.state.gameState.activeFightingTournament,{canResume:true}));},
 fightingError:error=>stats.logs.push(error?.code||error?.message),shared:{showToast(){}}};
 vm.createContext(env);
 const names=["fightingRandomInt","fightingCommand","fightingIsActive","fightingCardAvailable","refreshFightingCapability","fightingStartReady","fightingStartSource","fightingStartSourceCurrent","showFightingStartFailure","startFightingSeaEvent"];
 for(const n of names)if(new RegExp("^  (?:async )?function "+n+"\\(","m").test(text))runBoardFixture(extractFrom(text,n,"  "),env,{filename:"actual-version-case-"+n+".js"});
 assert.equal(env.fightingCardAvailable(),true,"the cached capability legitimately includes the card before its provider changes");
 if(cachedOnly){try{await env.fightingCommand({type:"start",briefingVersion:2,eventId:fighting.eventIdFor(g,g.boardData.seaTiles[0].id),tileId:g.boardData.seaTiles[0].id,providerVersion:provider.version,transport:"online"});}catch(error){stats.logs.push(error?.code||error?.message);}}else await env.startFightingSeaEvent(g.players[0],g.boardData.seaTiles[0]);await env.fightingCommandTail;
 return {env,room,stats,newer};
}
test("actual LAN authority rejects a cached-version command, while forced refresh and capability ACK enter the competition",async()=>{
 const old=await lanVersionFixture(source,true);
 assert.equal(old.stats.fetch,0);assert.equal(old.room.gamePayload.gameState.activeFightingTournament,undefined);assert(old.stats.logs.some(x=>x.includes("fighting_provider_unavailable")));
 const fresh=await lanVersionFixture(source),t=fresh.room.gamePayload.gameState.activeFightingTournament;
 assert.equal(fresh.stats.fetch,1);assert.equal(t.providerVersion,fresh.newer.version);assert.equal(t.status,"drafting");assert.equal(t.briefingPending,true);assert.equal(t.competitionChoice.offers.length,2);assert.equal(fresh.stats.post,0);
 const messages=fresh.stats.messages;assert.equal(messages.filter(x=>x.type==="capability").length,1);assert.equal(messages.filter(x=>x.type==="start").length,1);assert.equal(messages[0].providerVersion,fresh.newer.version);assert.equal(messages[1].providerVersion,fresh.newer.version);assert(fresh.stats.ui.some(x=>x.includes('data-fighting-presentation="intro"')));
});

test("forced start waits for an older tick refresh then refreshes again without a late tick overwriting the new identity",async()=>{
 const f=fixture(),pending=[],newer={...provider,version:provider.version.replace("fda4580ee88fae5c","24fe000000000000")};f.fault.reject=false;
 f.env.fetch=async()=>{f.stats.refresh++;return await new Promise(resolve=>pending.push(resolve));};
 const olderTick=f.env.refreshFightingCapability({force:true});assert.equal(pending.length,1);
 const start=f.start(),followerTick=f.env.refreshFightingCapability();assert.equal(f.stats.apply,0);
 pending[0]({ok:true,json:async()=>structuredClone(provider)});
 for(let i=0;i<4;i++)await new Promise(r=>setImmediate(r));assert.equal(pending.length,2);assert.equal(f.stats.apply,0);
 pending[1]({ok:true,json:async()=>structuredClone(newer)});
 await Promise.all([olderTick,start,followerTick]);await settle(f);
 assert.equal(f.stats.refresh,2);assert.equal(f.stats.apply,1);assert.equal(f.env.window.BOARD_FIGHTING_PROVIDER.version,newer.version);assert.equal(f.env.state.gameState.activeFightingTournament.providerVersion,newer.version);assert.equal(f.env.refreshFightingCapability.pending,null);
});
