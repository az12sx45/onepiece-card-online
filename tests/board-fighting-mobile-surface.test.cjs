const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const folder=path.resolve(__dirname,'../public/board-fighting');
const source=fs.readFileSync(path.join(folder,'bootstrap.js'),'utf8'),html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
function setup(){
  const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://owned.example/board-fighting/index.html'}),w=dom.window;
  const from=source.indexOf('function installGameplayInteractionGuard('),to=source.indexOf('function keyData(',from);
  assert(from>=0&&to>from);
  const api=w.eval(`(()=>{${source.slice(from,to)};return {installGameplayInteractionGuard}})()`);
  const abort=new w.AbortController();
  return {dom,w,doc:w.document,api,abort,dispose(){abort.abort();w.close()}};
}
for(const type of ['contextmenu','selectstart','dragstart'])test(`game ${type} is cancelled, without stopping propagation`,()=>{
  const f=setup();try{f.api.installGameplayInteractionGuard(f.doc.body,f.abort.signal);let bubbled=false;f.w.addEventListener(type,()=>bubbled=true);const e=new f.w.Event(type,{bubbles:true,cancelable:true});f.doc.getElementById('identity').dispatchEvent(e);assert.equal(e.defaultPrevented,true);assert.equal(bubbled,true);}finally{f.dispose()}
});
for(const tag of ['input','textarea','select','contenteditable'])test(`${tag} retains normal native text gestures`,()=>{
  const f=setup();try{const e=f.doc.createElement(tag==='contenteditable'?'div':tag);if(tag==='contenteditable'){e.contentEditable='true';Object.defineProperty(e,'isContentEditable',{value:true});}f.doc.body.append(e);f.api.installGameplayInteractionGuard(f.doc.body,f.abort.signal);for(const type of ['contextmenu','selectstart','dragstart']){const event=new f.w.Event(type,{bubbles:true,cancelable:true});e.dispatchEvent(event);assert.equal(event.defaultPrevented,false);}}finally{f.dispose()}
});
test('guard neither cancels touch pointers nor persists after disposal',()=>{const f=setup();try{f.api.installGameplayInteractionGuard(f.doc.body,f.abort.signal);const target=f.doc.querySelector('[data-code]');const pointer=new f.w.Event('pointerdown',{bubbles:true,cancelable:true});target.dispatchEvent(pointer);assert.equal(pointer.defaultPrevented,false);f.abort.abort();const menu=new f.w.Event('contextmenu',{bubbles:true,cancelable:true});target.dispatchEvent(menu);assert.equal(menu.defaultPrevented,false);}finally{f.dispose()}});

test('complete arena fits horizontally and vertically without filling the gutters',()=>{
  const f=setup();
  try {
    const canvas=f.doc.getElementById('screen');
    assert.equal(canvas.width,640);
    assert.equal(canvas.height,360);
    assert.equal(f.doc.getElementById('scene-backdrop'),null);
    assert.match(html,/aspect-ratio:16\/9;width:min\(/);
    assert.match(html,/env\(safe-area-inset-left\)/);
    assert.match(html,/min-width:44px;min-height:44px/);
    assert.match(html,/body :read-write,input,textarea,select\{user-select:text/);
  } finally { f.dispose(); }
});
