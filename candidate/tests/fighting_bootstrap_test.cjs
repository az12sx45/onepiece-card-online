const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const raw=fs.readFileSync(path.join(__dirname,'../native/po_fighting_bootstrap.h'),'utf8');
const source=raw.match(/R"POJS\(([\s\S]*?)\)POJS"/)[1];
const request={protocol:1,eventId:'voyage-event-1',matchId:'match-1',nonce:'fresh-native-uuid',role:'host',mode:'versusCpu',roomCode:null,p1:{playerId:'p1',name:'玩家一',controller:'human'},p2:{playerId:'p2',name:'玩家二',controller:'cpu'}};
let checks=0;
function check(fn){fn();++checks;}
function context({origin='https://onepiece-card-online.onrender.com',pathname='/board-fighting/index.html',search='',frame=false,allowedOrigin='https://onepiece-card-online.onrender.com'}={}) {
  const sent=[],events=[],listeners={},documentListeners={};let paused=0;
  const window={webkit:{messageHandlers:{poFighting:{postMessage:x=>sent.push(JSON.parse(x))}}},addEventListener:(n,f)=>listeners[n]=f,dispatchEvent:e=>{events.push({type:e.type,detail:e.detail});return true;}};
  window.top=frame?{}:window;
  const document={hidden:false,addEventListener:(n,f)=>documentListeners[n]=f,querySelectorAll:()=>[{pause:()=>++paused}]};
  const sandbox=vm.createContext({window,document,location:{origin,pathname,search},CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}}});
  vm.runInContext(source.replace('__PO_FIGHTING_ORIGIN__',JSON.stringify(allowedOrigin)).replace('__PO_FIGHTING_REQUEST__',JSON.stringify(request)),sandbox,{timeout:1000});
  return{window,document,sent,events,listeners,documentListeners,get paused(){return paused;}};
}
const x=context();
check(()=>assert.equal(x.window.POFightingHost.protocol,1));
check(()=>assert.equal(x.window.POFightingHost.request.nonce,request.nonce));
check(()=>assert.equal(x.window.POFightingHost.request.p1.name,'玩家一'));
check(()=>assert.equal(Object.isFrozen(x.window.POFightingHost),true));
check(()=>assert.equal(Object.isFrozen(x.window.POFightingHost.request.p1),true));
check(()=>assert.equal(Object.getOwnPropertyDescriptor(x.window,'POFightingHost').configurable,false));
check(()=>assert.equal(Object.getOwnPropertyDescriptor(x.window,'POFightingHost').writable,false));
const message={protocol:1,eventId:request.eventId,matchId:request.matchId,nonce:request.nonce,type:'ready',data:{providerVersion:'sha256-known',locale:'zh-TW'}};
check(()=>assert.equal(x.window.POFightingHost.postMessage(message),true));
check(()=>assert.deepEqual(x.sent,[message]));
for(const change of [{nonce:'old-opening'},{eventId:'other-event'},{matchId:'other-match'},{protocol:2},{protocol:true},{type:'BOARD_GAME_STATE'},{type:'executeJavaScript'},{data:null},{data:[]},{data:'text'}])
  check(()=>assert.equal(x.window.POFightingHost.postMessage({...message,...change}),false));
check(()=>assert.equal(x.sent.length,1));
check(()=>assert.equal(x.window.POFightingHost.postMessage({...message,data:{message:'x'.repeat(8192)}}),false));
const circular={};circular.self=circular;
check(()=>assert.equal(x.window.POFightingHost.postMessage({...message,data:circular}),false));
for(const event of ['blur','orientationchange','pagehide']){x.listeners[event]();check(()=>assert.equal(x.events.at(-1).type,'po-fighting-release-inputs'));check(()=>assert.equal(x.events.at(-1).detail.reason,event));}
x.document.hidden=true;x.documentListeners.visibilitychange();check(()=>assert.equal(x.events.at(-1).detail.reason,'hidden'));
check(()=>assert.equal(x.paused,4));
for(const options of [{origin:'https://www.one-piexel.gg'},{origin:'https://onepiece-card-online.onrender.com.evil.test'},{pathname:'/start.html'},{search:'?token=forbidden'},{frame:true}])
  check(()=>assert.equal(context(options).window.POFightingHost,undefined));
const loopback='http://127.0.0.1:49231';
check(()=>assert.equal(context({origin:loopback,allowedOrigin:loopback}).window.POFightingHost.protocol,1));
for(const origin of ['http://127.0.0.1:49232','http://localhost:49231','https://onepiece-card-online.onrender.com'])
  check(()=>assert.equal(context({origin,allowedOrigin:loopback}).window.POFightingHost,undefined));
console.log(JSON.stringify({status:'PASS_EXACT_NATIVE_DOCUMENT_START_BOOTSTRAP',checks,sourceHeader:path.join(__dirname,'../native/po_fighting_bootstrap.h'),nativeExecution:false}));
