'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),jsdom=require('jsdom');
(async()=>{
 const html=fs.readFileSync(ROOT+'/public/board_start.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const errors=[],d=new jsdom.JSDOM(html,{url:'http://localhost/board_start.html',runScripts:'outside-only',virtualConsole:new jsdom.VirtualConsole().on('jsdomError',e=>errors.push(String(e)))}),w=d.window;
 const listeners=new Map(),packets=[],profile={userId:700001,clientId:'desktop-menu-fixture',name:'測試船長',avatar:1,title:'試航',coins:0};let inviteCount=0,lobby;
 const socket={id:'desktop-fixture',connected:true,on(name,fn){const a=listeners.get(name)||[];a.push(fn);listeners.set(name,a);return this;},emit(name,message,cb){packets.push({name,message});if(name==='BOARD_ROOM_LIST')cb?.({ok:true,rooms:[]});else if(name==='BOARD_CAMPAIGN_LIST')cb?.({ok:true,campaigns:[]});else if(name==='BOARD_JOIN_ROOM'){lobby={roomCode:message.roomCode,roomName:message.mode==='foxy-party'?'弗克西派對':'航海房',mode:message.mode||'board',hostUserId:700001,hostName:profile.name,players:[{...profile,isHost:true,isMe:true,ready:false}],maxPlayers:4,chat:[]};cb?.({ok:true,lobby,rooms:[]});}else cb?.({ok:true});return this;}};
 w.scrollTo=()=>{};w.matchMedia=()=>({matches:false});w.BoardShared={init:()=>({profile}),getRooms:()=>[],getLobby:()=>lobby,setRoomContext(){},saveLobby:v=>lobby=v,avatarUrlById:()=>'',getState:()=>({socialReady:true}),saveRooms(){},attachSocket(){},showToast(){},openFriends(){inviteCount++;}};
 w.__qaEntry={ready:true,socket};
 const formalSource=fs.readFileSync(ROOT+'/public/js/board_start.js','utf8'),needle='const entrySession = await runBoardEntryGate(query);';assert.equal(formalSource.split(needle).length,2);
 const fixture=formalSource.replace(needle,'const entrySession = window.__qaEntry;');assert.equal(fixture.replace('const entrySession = window.__qaEntry;',needle),formalSource);
 w.eval(fixture);await new Promise(r=>setTimeout(r,20));
 const click=id=>{const b=w.document.getElementById(id);assert(b,id);b.click();};const state=()=>w.__BOARD_START_DEBUG__.getState();const checks=[];
 function check(name,ok){checks.push({name,ok});assert(ok,name);}
 check('home includes original-styled party entry',w.document.getElementById('openFoxyPartyBtn').classList.contains('home-menu-btn'));
 click('openFoxyPartyBtn');check('party chooser visible without entering voyage',state().currentView==='foxyParty'&&!w.document.getElementById('foxyPartyMenu').hidden);
 check('puzzle games remain disabled',w.document.querySelector('#foxyPartyMenu button[disabled]').textContent.includes('準備中'));
 click('foxyPartyFightBtn');click('createBoardRoomBtn');await new Promise(r=>setTimeout(r,0));
 check('new party room uses existing authenticated room command',packets.some(p=>p.name==='BOARD_JOIN_ROOM'&&p.message.create&&p.message.mode==='foxy-party'&&p.message.profile.userId===700001));
 check('party lobby is visible with invite action',state().lobby.mode==='foxy-party'&&!w.document.getElementById('foxyPartyInviteBtn').hidden);
 click('foxyPartyInviteBtn');check('invite opens existing friend UI',inviteCount===1);
 click('leaveLobbyBtn');click('openBoardFlowBtn');click('createBoardRoomBtn');check('normal create after party does not send mode',!Object.hasOwn(packets.filter(p=>p.name==='BOARD_JOIN_ROOM'&&p.message.create).at(-1).message,'mode'));
 check('DOM has no runtime errors',errors.length===0);
 d.window.close();const report={checks,packets,errors,sourceSha256:crypto.createHash('sha256').update(formalSource).digest('hex'),qaDifference:'Only entry-gate await receives synthetic account/socket; all authored menu/lobby event handlers remain byte exact. Not a real account or invitation transmission.'};console.log(JSON.stringify({checks:checks.length,errors}));
})().catch(e=>{console.error(e);process.exitCode=1;});
