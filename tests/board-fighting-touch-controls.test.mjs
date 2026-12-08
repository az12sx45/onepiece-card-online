// Real DOM listeners and the owned controller source run here. Engine rendering,
// physical WebView capture/latency and genuine multitouch are separate browser QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { combatMoveKey } from '../public/board-fighting/combat-links.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const [source, html] = await Promise.all([
  readFile(new URL('../public/board-fighting/bootstrap.js', import.meta.url),'utf8'),
  readFile(new URL('../public/board-fighting/index.html', import.meta.url),'utf8')
]);
function section(start, end) {
  const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
  assert.ok(from>=0 && to>from, `actual source boundary ${start}`);
  return source.slice(from,to);
}
function harness(options={}) {
  const dom=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'https://owned.example/board-fighting/index.html'});
  const {window}=dom, {document}=window;
  const active=new Set(), events=[];
  window.addEventListener('keydown',e=>{active.add(e.code);events.push(['down',e.code]);});
  window.addEventListener('keyup',e=>{active.delete(e.code);events.push(['up',e.code]);});
  window.matchMedia=()=>({matches:options.touch!==false});
  const visualViewport=new window.EventTarget();
  Object.assign(visualViewport,{width:640,height:360,offsetLeft:0,offsetTop:0});
  Object.defineProperty(window,'visualViewport',{value:visualViewport,configurable:true});
  const captured=new Map();
  window.HTMLElement.prototype.setPointerCapture=function(id){captured.set(id,this);};
  window.HTMLElement.prototype.hasPointerCapture=function(id){return captured.get(id)===this;};
  window.HTMLElement.prototype.releasePointerCapture=function(id){if(captured.get(id)!==this)return;captured.delete(id);this.dispatchEvent(pointer('lostpointercapture',id));};
  const request={protocol:1,eventId:'test-event',matchId:'test-match',nonce:'0123456789abcdef0123456789abcdef',role:options.role??'host',mode:options.mode??'versusCpu'};
  window.__qaHost={request};
  window.__qaRoomUpdates=[];
  window.combatMoveKey=combatMoveKey;
  const install=window.eval(`(function(){const host=window.__qaHost;let request=host.request;let pendingRoomCode=null;let touchControls;let releasingInputs=false;let session={releaseInputs(){},updateRoom(code){window.__qaRoomUpdates.push(code);}};
    ${section('function keyData(', 'function close(')}
    ${section("window.addEventListener('blur',", "window.addEventListener('po-fighting-room-update',")}
    ${section("window.addEventListener('po-fighting-room-update',", 'touchControls=createTouchControls(')}
    return function(root){touchControls=createTouchControls(root);return{controls:touchControls,releaseInputs,fitViewport};};})()`);
  const handle=install(document.getElementById('touch'));
  function pointer(type,id,x=0,y=0,extra={}) {
    const event=new window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});
    Object.defineProperties(event,{pointerId:{value:id},pointerType:{value:'touch'},...Object.fromEntries(Object.entries(extra).map(([key,value])=>[key,{value}]))});
    return event;
  }
  const sticks=[...document.querySelectorAll('[data-joystick]')];
  for(let index=0;index<sticks.length;index++)sticks[index].getBoundingClientRect=()=>({left:20+index*400,top:200,width:120,height:120,right:140+index*400,bottom:320});
  return {window,document,active,events,captured,sticks,handle,pointer,
    dispatch(element,type,id,x,y,extra){return element.dispatchEvent(pointer(type,id,x,y,extra));},
    button(code){return document.querySelector(`[data-code="${code}"]`);},
    dispose(){handle.controls.dispose();window.close();}};
}
const sorted = set => [...set].sort();

test('joystick crosses its dead zone, produces true diagonals and releases replaced directions',()=>{
  const f=harness();try{
    const stick=f.sticks[0];
    f.dispatch(stick,'pointerdown',1,80,260);assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointermove',1,83,263);assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointermove',1,120,220);assert.deepEqual(sorted(f.active),['KeyD','KeyW']);
    f.dispatch(stick,'pointermove',1,40,300);assert.deepEqual(sorted(f.active),['KeyA','KeyS']);
    f.dispatch(stick,'pointermove',1,80,260);assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointermove',1,160,260);assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(stick,'pointerup',1,160,260);assert.deepEqual(sorted(f.active),[]);
    assert.equal(stick.querySelector('.joystick-thumb').style.transform,'translate(0px, 0px)');
  }finally{f.dispose();}
});

test('a second finger cannot steal the stick while several attack fingers retain independent keys',()=>{
  const f=harness();try{
    const stick=f.sticks[0];
    f.dispatch(stick,'pointerdown',1,120,260);
    f.dispatch(stick,'pointerdown',2,40,260);
    f.dispatch(stick,'pointermove',2,40,260);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(f.button('KeyC'),'pointerdown',3);
    f.dispatch(f.button('KeyB'),'pointerdown',4);
    assert.deepEqual(sorted(f.active),['KeyB','KeyC','KeyD']);
    f.dispatch(f.button('KeyC'),'pointerup',3);
    assert.deepEqual(sorted(f.active),['KeyB','KeyD']);
    f.dispatch(stick,'pointerup',2);assert.deepEqual(sorted(f.active),['KeyB','KeyD']);
    f.dispatch(stick,'pointerup',1);assert.deepEqual(sorted(f.active),['KeyB']);
    f.dispatch(f.button('KeyB'),'pointerup',4);assert.deepEqual(sorted(f.active),[]);
  }finally{f.dispose();}
});

test('two fingers sharing one attack release it only after the last pointer leaves',()=>{
  const f=harness();try{
    const button=f.button('KeyC');
    f.dispatch(button,'pointerdown',10);f.dispatch(button,'pointerdown',11);
    assert.deepEqual(f.events.filter(e=>e[1]==='KeyC'),[['down','KeyC']]);
    f.dispatch(button,'pointercancel',10);assert.deepEqual(sorted(f.active),['KeyC']);assert.ok(button.classList.contains('pressed'));
    f.dispatch(button,'lostpointercapture',11);assert.deepEqual(sorted(f.active),[]);assert.ok(!button.classList.contains('pressed'));
    assert.deepEqual(f.events.filter(e=>e[1]==='KeyC'),[['down','KeyC'],['up','KeyC']]);
  }finally{f.dispose();}
});

for(const eventType of ['blur','orientationchange','po-fighting-release-inputs','resize'])test(`${eventType} clears actual held direction/action keys and pointer ownership`,()=>{
  const f=harness();try{
    f.dispatch(f.sticks[0],'pointerdown',21,120,220);f.dispatch(f.button('KeyG'),'pointerdown',22);
    assert.equal(f.active.size,3);
    f.window.dispatchEvent(new f.window.Event(eventType));
    assert.deepEqual(sorted(f.active),[]);assert.equal(f.captured.size,0);
    assert.equal(f.document.querySelectorAll('.pressed').length,0);
    f.dispatch(f.sticks[0],'pointermove',21,40,260);assert.deepEqual(sorted(f.active),[]);
  }finally{f.dispose();}
});

test('hidden document, lost capture, window pointer-up and disposal each release held keys',()=>{
  const f=harness();try{
    f.dispatch(f.sticks[0],'pointerdown',30,120,220);
    Object.defineProperty(f.document,'hidden',{value:true,configurable:true});
    f.document.dispatchEvent(new f.window.Event('visibilitychange'));assert.equal(f.active.size,0);
    f.dispatch(f.sticks[0],'pointerdown',31,120,220);f.dispatch(f.sticks[0],'lostpointercapture',31);assert.equal(f.active.size,0);
    f.dispatch(f.button('KeyV'),'pointerdown',32);f.window.dispatchEvent(f.pointer('pointerup',32));assert.equal(f.active.size,0);
    f.dispatch(f.button('KeyG'),'pointerdown',33);f.handle.controls.dispose();assert.equal(f.active.size,0);
    f.dispatch(f.button('KeyG'),'pointerdown',34);assert.equal(f.active.size,0);
  }finally{f.dispose();}
});

test('fight hides and disables confirmation; result releases actions and leaves confirmation available',()=>{
  const f=harness();try{
    const confirm=f.button('Enter');
    f.dispatch(f.button('KeyG'),'pointerdown',40);f.handle.controls.setPhase('fight');assert.equal(f.active.size,0);
    assert.equal(f.window.getComputedStyle(confirm).display,'none');
    f.dispatch(confirm,'pointerdown',41);assert.equal(f.active.size,0);
    f.dispatch(f.button('KeyG'),'pointerdown',42);f.handle.controls.setPhase('result');assert.equal(f.active.size,0);
    assert.equal(f.window.getComputedStyle(f.document.querySelector('.player-controls')).display,'none');
    f.dispatch(f.button('KeyG'),'pointerdown',43);assert.equal(f.active.size,0);
    assert.notEqual(f.window.getComputedStyle(confirm).display,'none');f.dispatch(confirm,'pointerdown',44);assert.deepEqual(sorted(f.active),['Enter']);
  }finally{f.dispose();}
});

test('local two-player controls preserve both original keyboard maps and neutral release independently',()=>{
  const f=harness({mode:'local'});try{
    assert.equal(f.sticks.length,2);
    f.dispatch(f.sticks[0],'pointerdown',50,120,220);
    f.dispatch(f.sticks[1],'pointerdown',51,440,300);
    f.dispatch(f.button('KeyC'),'pointerdown',52);f.dispatch(f.button('KeyI'),'pointerdown',53);
    assert.deepEqual(sorted(f.active),['ArrowDown','ArrowLeft','KeyC','KeyD','KeyO','KeyW']);
    f.dispatch(f.sticks[1],'pointerup',51);assert.deepEqual(sorted(f.active),['KeyC','KeyD','KeyO','KeyW']);
    f.handle.releaseInputs();assert.equal(f.active.size,0);
  }finally{f.dispose();}
});

for(const options of [{touch:false},{role:'spectator',mode:'online'},{mode:'cpuVsCpu'}])test(`non-playable touch UI cannot press gameplay keys ${JSON.stringify(options)}`,()=>{
  const f=harness(options);try{
    assert.ok(f.document.getElementById('touch').hidden);f.dispatch(f.button('KeyC'),'pointerdown',60);assert.equal(f.active.size,0);
  }finally{f.dispose();}
});

test('visual viewport bounds are written without changing original intrinsic arena dimensions',()=>{
  const f=harness();try{
    Object.defineProperty(f.window,'visualViewport',{value:{width:852,height:393,offsetLeft:4,offsetTop:7},configurable:true});
    f.handle.fitViewport();
    const style=f.document.documentElement.style;
    assert.equal(style.getPropertyValue('--viewport-width'),'852px');assert.equal(style.getPropertyValue('--viewport-height'),'393px');
    assert.equal(style.getPropertyValue('--viewport-left'),'4px');assert.equal(style.getPropertyValue('--viewport-top'),'7px');
    assert.equal(f.document.getElementById('screen').width,640);assert.equal(f.document.getElementById('screen').height,360);
  }finally{f.dispose();}
});

test('visual viewport resize clears an active stick and uses the new visible bounds',()=>{
  const f=harness();try{
    f.dispatch(f.sticks[0],'pointerdown',70,120,220);
    Object.assign(f.window.visualViewport,{width:852,height:393});
    f.window.visualViewport.dispatchEvent(new f.window.Event('resize'));
    assert.equal(f.active.size,0);assert.equal(f.captured.size,0);
    assert.equal(f.document.documentElement.style.getPropertyValue('--viewport-width'),'852px');
  }finally{f.dispose();}
});

test('only a room update matching protocol/event/match/nonce releases touch input',()=>{
  const f=harness();try{
    const exact={...f.window.__qaHost.request,roomCode:'ABC234'};
    f.dispatch(f.sticks[0],'pointerdown',71,120,220);
    for(const detail of [{...exact,protocol:2},{...exact,eventId:'other'},{...exact,matchId:'other'},{...exact,nonce:'other'}]){
      f.window.dispatchEvent(new f.window.CustomEvent('po-fighting-room-update',{detail}));
      assert.equal(f.active.size,2);assert.equal(f.window.__qaRoomUpdates.length,0);
    }
    f.window.dispatchEvent(new f.window.CustomEvent('po-fighting-room-update',{detail:exact}));
    assert.equal(f.active.size,0);assert.equal(f.captured.size,0);assert.deepEqual([...f.window.__qaRoomUpdates],['ABC234']);
  }finally{f.dispose();}
});

test('one finisher latches neutral or directional action at touch-down',()=>{
 const f=harness();try{
 const b=f.button('KeyG'),s=f.sticks[0];
 assert.equal(f.document.querySelectorAll('[data-super-code]').length,1);
 f.dispatch(b,'pointerdown',60);assert.deepEqual(sorted(f.active),['KeyG']);
 f.dispatch(s,'pointerdown',61,120,260);assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
 f.dispatch(b,'pointerup',60);f.dispatch(b,'pointerdown',62);assert.deepEqual(sorted(f.active),['KeyD','KeyH']);
 f.dispatch(s,'pointermove',61,40,260);assert.deepEqual(sorted(f.active),['KeyA','KeyH']);
 f.dispatch(s,'pointerup',61);assert.deepEqual(sorted(f.active),['KeyH']);assert.equal(b.textContent,'必殺');
 f.dispatch(b,'pointerup',62);f.dispatch(b,'pointerdown',63);assert.deepEqual(sorted(f.active),['KeyG']);
 }finally{f.dispose();}
});

test('edition finishers use the actor facing and preserve the current keyboard binding until the finger lifts',()=>{
  const f=harness();
  try {
    const definition={id:'opfa-kaku',moves:{team_call:{name:'六式聯擊',cost:134},ultimate2:{name:'超必',cost:200}},
      voyageUltimateInputs:{6:'team_call'},voyageCrew:{ally:'opfa-jabura'}};
    const actor={facing:-1,y:0,meter:200,voyageReserveHP:50};
    const keys=[{ultimate:['KeyQ'],ultimate2:['KeyT'],left:['KeyZ']}];
    f.handle.controls.configure(()=>({definition,actor,state:{}}),keys);
    f.dispatch(f.sticks[0],'pointerdown',1,40,260);
    assert.equal(f.button('KeyG').textContent,'搭檔');
    f.dispatch(f.button('KeyG'),'pointerdown',2);
    assert.deepEqual(sorted(f.active),['KeyQ','KeyZ']);
    keys[0].ultimate=['KeyX'];
    f.dispatch(f.sticks[0],'pointermove',1,120,260);
    f.dispatch(f.button('KeyG'),'pointerup',2);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(f.button('KeyG'),'pointerdown',3);
    assert.deepEqual(sorted(f.active),['KeyD','KeyT']);
    f.handle.releaseInputs();
    assert.equal(f.active.size,0);
  } finally {f.dispose();}
});
test('neutral unavailable, low meter, down finisher and missing grapple have specific feedback',()=>{
  const f=harness();
  try {
    const actor={facing:1,y:0,meter:20};
    const definition={id:'opfa-test',moves:{gear:{name:'變身',cost:67}},voyageUltimateInputs:{2:'gear'}};
    f.handle.controls.configure(()=>({actor,definition,state:{}}),null);
    const hint=f.document.getElementById('touch-move-hint');
    f.dispatch(f.button('KeyG'),'pointerdown',2);
    assert.match(hint.textContent,/下＋必殺/);assert.equal(f.active.size,0);
    f.dispatch(f.button('KeyG'),'pointerup',2);
    f.dispatch(f.sticks[0],'pointerdown',1,80,300);
    f.dispatch(f.button('KeyG'),'pointerdown',3);
    assert.deepEqual(sorted(f.active),['KeyG','KeyS']);assert.match(hint.textContent,/需要 67 氣力，目前 20/);
    f.handle.releaseInputs();
    f.dispatch(f.button('KeyF'),'pointerdown',4);
    assert.match(hint.textContent,/沒有收錄投技/);assert.equal(f.active.size,0);
    f.handle.releaseInputs();
    delete definition.voyageUltimateInputs;
    f.dispatch(f.button('KeyG'),'pointerdown',5);
    assert.match(hint.textContent,/沒有收錄此必殺技/);assert.equal(f.active.size,0);
  } finally {f.dispose();}
});

test('held direction and throw availability follow the active form and facing without another stick event',async()=>{
  const f=harness();
  try {
    const definition={id:'opfa-test',moves:{ultimate:{},throw:{},team_call:{name:'搭檔'},form_finish:{}},
      voyageForm:{moves:{ultimate:'form_finish'}},voyageCrew:{baseOnly:true},
      voyageUltimateInputs:{2:'ultimate',6:'team_call'}};
    const actor={facing:1,y:0,meter:200,voyageReserveHP:100};
    f.handle.controls.configure(()=>({actor,definition,state:{}}));
    f.handle.controls.setPhase('fight');
    f.dispatch(f.sticks[0],'pointerdown',1,120,260);
    assert.equal(f.button('KeyG').textContent,'搭檔');
    actor.voyageForm=true;
    actor.facing=-1;
    await new Promise(resolve=>f.window.setTimeout(resolve,180));
    assert.equal(f.button('KeyG').textContent,'必殺');
    assert.equal(f.button('KeyF').textContent,'無投技');
    f.dispatch(f.button('KeyF'),'pointerdown',2);
    assert.deepEqual(sorted(f.active),['KeyD']);
    assert.match(f.document.getElementById('touch-move-hint').textContent,/目前型態/);
    actor.facing=1;
    f.dispatch(f.button('KeyG'),'pointerdown',3);
    assert.match(f.document.getElementById('touch-move-hint').textContent,/回到基本型態/);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.handle.releaseInputs();
    actor.voyageForm=false;
    f.dispatch(f.button('KeyF'),'pointerdown',4);
    assert.deepEqual(sorted(f.active),['KeyF']);
  } finally { f.dispose(); }
});

test('thumb jitter retains the engaged direction and release clears all hysteresis',()=>{
  const f=harness();try{
    const stick=f.sticks[0];
    f.dispatch(stick,'pointerdown',1,105,260);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(stick,'pointermove',1,104,271); // 24.6°, just over the sector boundary
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(stick,'pointermove',1,104,276);
    assert.deepEqual(sorted(f.active),['KeyD','KeyS']);
    f.dispatch(stick,'pointermove',1,86,266);
    assert.deepEqual(sorted(f.active),['KeyD','KeyS']);
    f.dispatch(stick,'pointermove',1,83,263);
    assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointermove',1,87,260); // previously held, now requires engagement
    assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointermove',1,60,260);
    assert.deepEqual(sorted(f.active),['KeyA']);
    f.dispatch(stick,'pointercancel',1,60,260);
    assert.deepEqual(sorted(f.active),[]);
    f.dispatch(stick,'pointerdown',2,87,260);
    assert.deepEqual(sorted(f.active),[]);
  }finally{f.dispose();}
});

test('OPFA keys and touch share the joystick and all three skill chords', async () => {
  const f=harness({mode:'local'});
  try {
    f.handle.controls.configure(()=>null,null,true);
    f.handle.controls.setPhase('fight');
    const key=(type,code)=>f.window.dispatchEvent(new f.window.KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
    const button=(side,input)=>f.document.querySelector('[data-control-side="'+side+'"] [data-opfa-input="'+input+'"]');
    const skill=button('p1','skill');
    assert.equal(f.document.querySelector('[data-control-side=p1] .throw').hidden,true);
    for (const [keyCode,ordinary,skillCode] of [['KeyU','KeyC','KeyG'],['KeyI','KeyV','KeyH'],['KeyO','KeyB','KeyF']]) {
      key('keydown',keyCode);assert.deepEqual(sorted(f.active),[ordinary]);key('keyup',keyCode);
      key('keydown','KeyP');key('keydown',keyCode);assert.deepEqual(sorted(f.active),[skillCode]);
      key('keyup','KeyP');assert.deepEqual(sorted(f.active),[skillCode]);key('keyup',keyCode);
      assert.equal(f.active.size,0);
    }
    f.dispatch(f.sticks[0],'pointerdown',51,125,260);
    f.dispatch(skill,'pointerdown',52);
    f.dispatch(button('p1','a'),'pointerdown',53);
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
    f.dispatch(skill,'pointerup',52);f.dispatch(button('p1','a'),'pointerup',53);
    assert.deepEqual(sorted(f.active),['KeyD']);f.dispatch(f.sticks[0],'pointerup',51);
    f.dispatch(skill,'pointerdown',54);f.dispatch(skill,'pointercancel',54);assert.equal(f.active.size,0);
    f.dispatch(skill,'pointerdown',55);f.dispatch(skill,'pointerup',55);assert.deepEqual(sorted(f.active),['KeyB']);
    await new Promise(done=>setTimeout(done,100));assert.equal(f.active.size,0);
    key('keydown','Numpad0');key('keydown','Numpad2');assert.deepEqual(sorted(f.active),['KeyO']);
    f.handle.releaseInputs();assert.equal(f.active.size,0);
    key('keydown','KeyG');assert.equal(f.active.size,0);key('keyup','KeyG');
  } finally {f.dispose();}
});

test('OPFA one-thumb slide fires the selected chord once and skips the tap action', () => {
  const f=harness();
  try {
    f.handle.controls.configure(()=>null,null,true);
    f.handle.controls.setPhase('fight');
    const skill=f.button('KeyG'), target=f.button('KeyV');
    f.document.elementFromPoint=()=>target;
    f.dispatch(skill,'pointerdown',61);
    f.dispatch(skill,'pointermove',61,55,33);
    f.dispatch(skill,'pointermove',61,55,33);
    f.dispatch(skill,'pointerup',61);
    assert.deepEqual(f.events,[['down','KeyH'],['up','KeyH']]);
  } finally {f.dispose();}
});

test('current OPFA controls expose four independent skills with the stick and both local players',()=>{
  const f=harness({mode:'local'});
  try {
    f.handle.controls.configure(()=>null,null,true,true);
    f.handle.controls.setPhase('fight');
    const controls=side=>f.document.querySelector('[data-control-side="'+side+'"]');
    for(const [side,expected] of [['p1',['KeyB','KeyG','KeyH','KeyF']],['p2',['KeyL','KeyI','KeyO','KeyU']]]) {
      for(const [i,input] of ['c','finish','super','grab'].entries()) {
        const button=controls(side).querySelector('[data-opfa-input="'+input+'"]');
        assert.equal(button.hidden,false);
        f.dispatch(button,'pointerdown',80);
        assert.deepEqual(sorted(f.active),[expected[i]]);
        f.dispatch(button,'pointerup',80);
        assert.equal(f.active.size,0);
      }
    }
    f.dispatch(f.sticks[0],'pointerdown',81,124,260);
    const finish=controls('p1').querySelector('[data-opfa-input=finish]');
    f.dispatch(finish,'pointerdown',82);
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
    f.dispatch(finish,'pointercancel',82);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.handle.releaseInputs();assert.equal(f.active.size,0);
    const key=(type,code)=>f.window.dispatchEvent(new f.window.KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
    for(const [direct,expected] of [['KeyJ','KeyG'],['KeyK','KeyH'],['KeyL','KeyF'],['Numpad4','KeyI'],['Numpad5','KeyO'],['Numpad6','KeyU']]) {
      key('keydown',direct);assert.deepEqual(sorted(f.active),[expected]);key('keyup',direct);
    }
    key('keydown','KeyP');key('keydown','KeyU');assert.deepEqual(sorted(f.active),['KeyG']);
    key('keyup','KeyU');key('keyup','KeyP');assert.equal(f.active.size,0);
  } finally { f.dispose(); }
});

test('direct super reports missing form or insufficient meter without substituting a normal attack',()=>{
  const f=harness();
  try {
    const ctx={actor:{meter:100},state:{training:false},definition:{id:'opfa-test',moves:{ultimate2:{name:'測試超必',cost:200}}}};
    f.handle.controls.configure(()=>ctx,null,true,true);f.handle.controls.setPhase('fight');
    const button=f.document.querySelector('[data-opfa-input=super]');
    const hint=f.document.getElementById('touch-move-hint');
    f.dispatch(button,'pointerdown',86);assert.equal(f.active.size,0);assert.match(hint.textContent,/200/);
    f.dispatch(button,'pointerup',86);ctx.actor.meter=300;
    f.dispatch(button,'pointerdown',87);assert.deepEqual(sorted(f.active),['KeyH']);f.dispatch(button,'pointerup',87);
    ctx.actor.voyageForm=true;ctx.definition.voyageForm={moves:{}};
    f.handle.controls.setPhase('fight');assert.equal(button.getAttribute('aria-disabled'),'true');
    f.dispatch(button,'pointerdown',88);assert.equal(f.active.size,0);assert.match(hint.textContent,/目前型態沒有超必/);
  } finally {f.dispose();}
});

test('release gesture tracks the final target without firing on crossings or losing the held stick',async()=>{
  const f=harness({mode:'local'});
  try {
    f.handle.controls.configure(()=>null,null,true,true,true);
    f.handle.controls.setPhase('fight');
    const start=f.button('KeyG'), superButton=f.button('KeyH');
    let hit=start;
    f.document.elementFromPoint=()=>hit;
    f.dispatch(f.sticks[0],'pointerdown',100,120,260);
    f.dispatch(start,'pointerdown',101);
    hit=f.button('KeyF');f.dispatch(start,'pointermove',101);
    hit=superButton;f.dispatch(start,'pointermove',101);
    assert.deepEqual(f.events,[['down','KeyD']]);
    assert.equal(superButton.classList.contains('gesture-target'),true);
    f.dispatch(start,'pointerup',101);
    f.dispatch(f.window,'pointerup',101);
    assert.deepEqual(sorted(f.active),['KeyD','KeyH']);
    assert.equal(superButton.classList.contains('gesture-target'),false);
    await new Promise(done=>setTimeout(done,90));
    assert.deepEqual(sorted(f.active),['KeyD']);
    assert.deepEqual(f.events,[['down','KeyD'],['down','KeyH'],['up','KeyH']]);
    f.dispatch(f.sticks[0],'pointerup',100);
    hit=start;f.dispatch(start,'pointerdown',102);f.dispatch(start,'pointerup',102);
    assert.deepEqual(sorted(f.active),['KeyG']);
  } finally {f.dispose();}
});

test('release gesture cancels outside, across player panels, on capture loss and on focus loss',()=>{
  const f=harness({mode:'local'});
  try {
    f.handle.controls.configure(()=>null,null,true,true,true);
    f.handle.controls.setPhase('fight');
    const start=f.button('KeyG');
    for(const hit of [null,f.document.querySelector('[data-control-side=p2] .ultimate')]){
      f.document.elementFromPoint=()=>hit;
      f.dispatch(start,'pointerdown',111);f.dispatch(start,'pointerup',111);
    }
    f.document.elementFromPoint=()=>f.button('KeyH');
    for(const end of ['pointercancel','lostpointercapture','blur']){
      f.dispatch(start,'pointerdown',112);f.dispatch(start,'pointermove',112);
      if(end==='blur')f.window.dispatchEvent(new f.window.Event('blur'));
      else f.dispatch(start,end,112);
      f.dispatch(start,'pointerup',112);
      assert.equal(f.document.querySelector('.gesture-target'),null);
    }
    assert.deepEqual(f.events,[]);
  } finally {f.dispose();}
});

test('a released directional skill survives lifting the stick before the next battle frame',async()=>{
  const f=harness({mode:'versusCpu'});
  try {
    f.handle.controls.configure(()=>null,null,true,true,true);
    f.handle.controls.setPhase('fight');
    const callbacks=new Map();
    let nextFrame=0;
    f.window.requestAnimationFrame=cb=>{callbacks.set(++nextFrame,cb);return nextFrame;};
    f.window.cancelAnimationFrame=id=>callbacks.delete(id);
    const tick=()=>{const frame=[...callbacks.values()];callbacks.clear();frame.forEach(cb=>cb(f.window.performance.now()));};
    const start=f.button('KeyG'),light=f.button('KeyC');
    f.document.elementFromPoint=()=>light;
    f.dispatch(f.sticks[0],'pointerdown',120,120,260);
    f.dispatch(start,'pointerdown',121);
    f.dispatch(start,'pointermove',121);
    assert.deepEqual(sorted(f.active),['KeyD']);
    f.dispatch(start,'pointerup',121);
    f.dispatch(f.sticks[0],'pointerup',120);
    await new Promise(done=>setTimeout(done,70));
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
    tick();
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
    tick();
    assert.deepEqual(sorted(f.active),[]);
  } finally {f.dispose();}
});

test('steering again after casting overrides the latched direction and focus loss cancels the remaining pulse',()=>{
  const f=harness();
  try {
    f.handle.controls.configure(()=>null,null,true,true,true);
    f.handle.controls.setPhase('fight');
    const button=f.button('KeyG');
    f.document.elementFromPoint=()=>button;
    f.dispatch(f.sticks[0],'pointerdown',201,120,220);
    f.dispatch(button,'pointerdown',202);f.dispatch(button,'pointerup',202);
    f.dispatch(f.sticks[0],'pointermove',201,120,260);
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
    f.dispatch(f.sticks[0],'pointermove',201,40,260);
    assert.deepEqual(sorted(f.active),['KeyA','KeyG']);
    f.window.dispatchEvent(new f.window.Event('blur'));
    assert.deepEqual(sorted(f.active),[]);
  } finally {f.dispose();}
});

test('two thumbs lifted together keep the direction when the stick pointerup arrives first',()=>{
  const f=harness();try {
    f.handle.controls.configure(()=>null,null,true,true,true);
    f.handle.controls.setPhase('fight');
    const finish=f.button('KeyG');f.document.elementFromPoint=()=>f.button('KeyC');
    f.dispatch(f.sticks[0],'pointerdown',301,120,260);f.dispatch(finish,'pointerdown',302);
    f.dispatch(f.sticks[0],'pointerup',301);f.dispatch(finish,'pointerup',302);
    assert.deepEqual(sorted(f.active),['KeyD','KeyG']);
  } finally {f.dispose();}
});
