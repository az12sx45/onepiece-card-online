import assert from 'node:assert/strict';
import test from 'node:test';
import { bindIkemenTouch } from '../public/board-fighting/ikemen-touch.mjs';
import { directionKeys, movesFor, shortcut } from '../public/board-fighting/dojo-controls.mjs';
import catalog from '../public/board-fighting/dojo-catalog.json' with { type: 'json' };

test('each installed easy command has a physical drag destination on either facing', () => {
  const destination = new Map([[0,'extra'],[1,'KeyU'],[2,'KeyI'],[4,'KeyO']]);
  const fighters=Object.keys(catalog.fighters);
  assert.equal(fighters.length,61);
  for (const id of fighters) {
    const moves=movesFor(id);
    for (const [slot,name] of moves) {
      for (const facing of [-1,1]) {
        const button=destination.get(Math.floor(slot/10));
        assert.ok(button,id+' '+slot);
        const row=shortcut(moves,button,[],directionKeys(slot%10,facing),facing);
        assert.equal(row?.slot,slot,id+' '+slot);
        assert.equal(row.name,name);
      }
    }
  }
});

function controls(options={}) {
  const callbacks = new Set();
  const window = new EventTarget();
  let clock=0;
  window.performance={now:()=>clock};
  window.setTimeout = setTimeout;
  window.clearTimeout = clearTimeout;
  window.requestAnimationFrame = fn => { callbacks.add(fn); return fn; };
  window.cancelAnimationFrame = fn => callbacks.delete(fn);
  const document = new EventTarget();
  document.defaultView = window;
  const panel = new Element();
  panel.ownerDocument = document;
  const buttons = new Map(['[data-joystick]','.light','.heavy','.special','.ultimate','.throw','.direct-super','[data-ikemen-bank]','[data-ikemen-start]']
    .map(s => [s, new Element()]));
  panel.querySelector = name => buttons.get(name);
  document.elementFromPoint = () => buttons.get('.light');
  const controller = new AbortController();
  const sent = [];
  bindIkemenTouch(panel, (code, down) => sent.push([code,down]), controller.signal,options);
  function pointer(button, type, id, x = 50, y = 50) {
    const e = new Event(type,{cancelable:true});
    Object.assign(e,{pointerId:id,button:0,clientX:x,clientY:y});
    buttons.get(button).dispatchEvent(e);
  }
  function frame() {
    const batch = [...callbacks];
    callbacks.clear();
    clock+=20;
    for (const callback of batch) callback(clock);
  }
  return { sent, pointer, frame, buttons, document, abort: () => controller.abort(), window };
}

class Element extends EventTarget {
  classList = { add() {}, remove() {} };
  firstElementChild = { style:{} };
  dataset = {};
  parentElement = {hidden:true};
  getBoundingClientRect() { return {left:0,top:0,width:100,height:100}; }
  setPointerCapture() {}
  setAttribute() {}
  removeAttribute() {}
  closest() { return this; }
}

function dojo(hints=[]){
  return controls({moves:[[14,'後方'],[15,'中立'],[4,'方向']],facing:()=>1,hint:text=>hints.push(text)});
}

test('the six attacks stay mapped after pressing tag, recovery and throw',()=>{
  const p=dojo();
  for(const [button,code] of [['[data-ikemen-bank]','KeyJ'],['.direct-super','KeyK'],['.throw','KeyL'],
    ['.light','KeyU'],['.heavy','KeyI'],['.special','KeyO'],['[data-ikemen-start]','Enter']]){
    p.pointer(button,'pointerdown',1);p.frame();
    p.pointer(button,'pointerup',1);p.frame();
    p.buttons.get(button).dispatchEvent(new Event('click'));
    assert.deepEqual(p.sent.slice(-2),[[code,true],[code,false]]);
  }
  p.abort();
});

test('letting go of movement while aiming updates the preview and clears the command direction',()=>{
  const hints=[],p=dojo(hints);
  p.pointer('[data-joystick]','pointerdown',1,5);p.frame();
  p.pointer('.ultimate','pointerdown',2);
  p.pointer('.ultimate','pointermove',2);
  assert.match(hints.at(-1),/後方/);
  p.pointer('[data-joystick]','pointerup',1);p.frame();
  assert.match(hints.at(-1),/中立/);
  assert.deepEqual(p.sent,[['KeyA',true],['KeyA',false]]);
  p.pointer('.ultimate','pointerup',2);
  for(let i=0;i<20;i++)p.frame();
  assert.deepEqual(p.sent.slice(2),[['KeyP',true],['KeyU',true],['KeyP',false],['KeyU',false]]);
  p.abort();
});

test('a settled stick casts on lift and stays held without a second dash edge',()=>{
  const p=dojo();
  p.pointer('[data-joystick]','pointerdown',1,5);p.frame();p.frame();
  p.pointer('.ultimate','pointerdown',2);p.pointer('.ultimate','pointermove',2);
  assert.deepEqual(p.sent,[['KeyA',true]]);
  p.pointer('.ultimate','pointerup',2);
  assert.deepEqual(p.sent,[['KeyA',true],['KeyP',true],['KeyU',true]]);
  for(let i=0;i<20;i++)p.frame();
  p.pointer('[data-joystick]','pointerup',1);
  assert.deepEqual(p.sent.filter(([code])=>code==='KeyA'),[['KeyA',true],['KeyA',false]]);
  p.abort();
});

test('releasing on throw sends a bare P command and does not trigger a throw',()=>{
  const p=dojo();
  p.document.elementFromPoint=()=>p.buttons.get('.throw');
  p.pointer('[data-joystick]','pointerdown',1,5);p.frame();
  p.pointer('.ultimate','pointerdown',2);
  p.pointer('.ultimate','pointerup',2);
  for(let i=0;i<20;i++)p.frame();
  assert.deepEqual(p.sent,[['KeyA',true],['KeyP',true],['KeyP',false]]);
  p.abort();
});

test('stick hysteresis filters jitter around neutral and the down-forward boundary',()=>{
  const p=dojo();
  p.pointer('[data-joystick]','pointerdown',1,59);
  assert.deepEqual(p.sent,[]);
  for(const [x,y] of [[62,50],[58,50],[90,68],[90,73],[90,66],[90,60],[56,50]]){
    p.pointer('[data-joystick]','pointermove',1,x,y);p.frame();
  }
  assert.deepEqual(p.sent,[['KeyD',true],['KeyS',true],['KeyS',false],['KeyD',false]]);
  p.abort();
});

test('a quick tap and immediate second tap expose distinct game input edges', () => {
  const p=controls();
  for(const id of [3,4]) {
    p.pointer('.light','pointerdown',id);
    p.pointer('.light','pointerup',id);
  }
  assert.deepEqual(p.sent,[['KeyU',true]]);
  for(let i=0;i<4;i++)p.frame();
  assert.deepEqual(p.sent,[['KeyU',true],['KeyU',false],['KeyU',true],['KeyU',false]]);
});

test('the held joystick and the last slide target reach the engine together on release', () => {
  const p=controls();
  p.pointer('[data-joystick]','pointerdown',1,95,50);
  p.pointer('.ultimate','pointerdown',2);
  p.pointer('.ultimate','pointermove',2);
  p.pointer('.light','pointerdown',3);
  p.frame();
  assert.deepEqual(p.sent,[['KeyD',true]]);
  p.pointer('.ultimate','pointerup',2);
  p.frame();
  assert.deepEqual(p.sent,[['KeyD',true],['KeyP',true],['KeyU',true]]);
  p.abort();
  assert.deepEqual(p.sent.slice(-3).sort(),[['KeyD',false],['KeyP',false],['KeyU',false]]);
});

test('cancelled and off-panel selections drop the chord; extended inputs are real held keys',()=>{
  const p=controls();
  p.pointer('.ultimate','pointerdown',1);
  p.pointer('.ultimate','pointercancel',1);
  p.pointer('.ultimate','pointerup',1);
  p.document.elementFromPoint=()=>null;
  p.pointer('.ultimate','pointerdown',2);
  p.pointer('.ultimate','pointerup',2);
  assert.deepEqual(p.sent,[]);
  p.buttons.get('[data-ikemen-bank]').dispatchEvent(new Event('click'));
  for(const [i,button] of ['.light','.heavy','.special','[data-ikemen-start]'].entries()){
    p.pointer(button,'pointerdown',9);p.frame();
    p.pointer(button,'pointerup',9);p.frame();
    const code=['KeyJ','KeyK','KeyL','Enter'][i];
    assert.deepEqual(p.sent.slice(-2),[[code,true],[code,false]]);
  }
  p.abort();
});

test('hiding the game flushes a held diagonal and discards unplayed taps', () => {
  const p=controls();
  p.pointer('[data-joystick]','pointerdown',1,95,95);
  p.pointer('.special','pointerdown',2);
  p.pointer('.special','pointerup',2);
  p.window.dispatchEvent(new Event('blur'));
  const after=[...p.sent];
  p.frame();
  assert.deepEqual(p.sent,after);
  for(const key of ['KeyD','KeyS','KeyO'])assert.deepEqual(p.sent.filter(([k])=>k===key),[[key,true],[key,false]]);
});
