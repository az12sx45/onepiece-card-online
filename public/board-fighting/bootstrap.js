import { patchProviderEntry, sha256 } from './patcher.js';
import { createDisplayAdapter } from './adapter.js';
import { startEngineSession } from './engine-session.js';
import contractTools from './provider-contract.js';

// The released V6 UI used a different viewer hash with the exact same game,
// roster and translations. Keep only that audited saved-session identity; an
// unknown viewer or a changed simulation/data family must still fail closed.
const LEGACY_PROVIDER_COMPATIBILITY = Object.freeze({
  version:'one-piexel-zh-v1:fda4580ee88fae5c.74442613.2b07a7a1.4f91e9c7',
  entry:'https://www.one-piexel.gg/assets/index-BZY8ZNc4.js',
  sha256:'fda4580ee88fae5c3302fe1c93790b4a29ab22fc54b14955840c5c1203217c52',
  localeSha256:'74442613cc4353af1f2f16d9ceb3f908b62eebb1da0a2e83e9d1710be15ab624',
  displaySha256:'2b07a7a1cff4527512e20f9bdf10147d272fb7bb5922cbe7fceb4b5176cea8f9',
  displayCanonicalSha256:'960ae68ae9468a013db59429154211142e93accbe8bd39ed1014591f6119f842',
  fightersSha256:'06973b3a36bd5ef8f67ec0234eca438fe3422d6305e2783fe66f73fb7fadbd69',
  modules:Object.freeze({
    app:'https://www.one-piexel.gg/assets/app-cfXt22ev.js',
    scenes:'https://www.one-piexel.gg/assets/scenes-85HxHTV0.js',
    online:'https://www.one-piexel.gg/assets/online-Opln6Pq2.js',
    characters:'https://www.one-piexel.gg/assets/characters-C7Id31YV.js',
    stage:'https://www.one-piexel.gg/assets/stage-vfMnfHIf.js',
  }),
});
const SELFHOST_PROVIDER_ALIASES=Object.freeze([
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.00e41d25',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.24eb10ff',
]);
async function resolveProviderIdentity(requested, manifest, data) {
  const hashFields=['sha256','localeSha256','displaySha256','viewerBuild'];
  if (!manifest || hashFields.some(field=>typeof manifest[field]!=='string'||!/^[a-f0-9]{64}$/.test(manifest[field]))) throw new Error('格鬥版本資料不完整，請返回航程重試。');
  const current=`one-piexel-zh-v1:${manifest.sha256.slice(0,16)}.${manifest.localeSha256.slice(0,8)}.${manifest.displaySha256.slice(0,8)}.${manifest.viewerBuild.slice(0,8)}`;
  if (manifest.version!==current) throw new Error('格鬥版本資料不一致，請返回航程重試。');
  if (requested===undefined || requested===current) return current;
  // The fixed self-hosted 848 pack contains the exact former public engine.
  // Only this audited old UI identity may continue an already saved match.
  if (SELFHOST_PROVIDER_ALIASES.includes(requested) && manifest.selfHost?.schema===1
      && manifest.sha256===contractTools.SELFHOST_ENGINE.entry.sha256
      && manifest.localeSha256===LEGACY_PROVIDER_COMPATIBILITY.localeSha256
      && manifest.displaySha256===LEGACY_PROVIDER_COMPATIBILITY.displaySha256) {
    const [localeHash,displayHash,fightersHash]=await Promise.all([
      sha256(JSON.stringify(data.locale)),sha256(JSON.stringify(data.display)),sha256(JSON.stringify(manifest.fighters)),
    ]);
    if(localeHash===LEGACY_PROVIDER_COMPATIBILITY.localeSha256&&displayHash===LEGACY_PROVIDER_COMPATIBILITY.displayCanonicalSha256&&fightersHash===LEGACY_PROVIDER_COMPATIBILITY.fightersSha256)return requested;
    throw new Error('舊賽事的格鬥資料已變更，請返回航程。');
  }
  const legacy=LEGACY_PROVIDER_COMPATIBILITY;
  const sameSource=requested===legacy.version && manifest.protocol===1 && manifest.available===true
    && manifest.entry===legacy.entry && manifest.sha256===legacy.sha256
    && manifest.localeSha256===legacy.localeSha256 && manifest.displaySha256===legacy.displaySha256
    && manifest.modules && Object.keys(manifest.modules).length===Object.keys(legacy.modules).length
    && Object.entries(legacy.modules).every(([name,url])=>manifest.modules[name]===url)
    && Array.isArray(manifest.fighters) && manifest.fighters.length===53;
  if (!sameSource) throw new Error('這份舊賽事的格鬥版本不相容，請返回航程。');
  const [localeHash,displayHash,fightersHash]=await Promise.all([
    sha256(JSON.stringify(data.locale)),sha256(JSON.stringify(data.display)),sha256(JSON.stringify(manifest.fighters)),
  ]);
  if (localeHash!==legacy.localeSha256 || displayHash!==legacy.displayCanonicalSha256 || fightersHash!==legacy.fightersSha256) throw new Error('舊賽事的格鬥資料已變更，請返回航程。');
  return requested;
}

const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const begin = document.getElementById('begin');
const returnButton = document.getElementById('return');
const host = window.POFightingHost;
let request;
let session;
let displayAdapter;
let started = false;
let closed = false;
let closedPosted = false;
let readyPosted = false;
let matchComplete = false;
let releasingInputs = false;
const abortController = new AbortController();
let touchControls;
let pendingRoomCode = null;
let stageBackdrop;
// Bundled as a classic script so the provider importmap is installed before
// the first ES module, including on WebKit versions with one importmap only.
const featureBase = new URL('.', document.currentScript.src);
const providerEndpoint = new URL('/api/board-fighting/provider', featureBase).href;

async function verifySelfHostCode(resources, rawFetch, signal) {
  const files=[...resources.files.values()].filter(file=>file.path.endsWith('.js'));
  const code=new Map();
  let next=0;
  await Promise.all(Array.from({length:Math.min(4,files.length)},async()=>{
    while(next<files.length){
      const file=files[next++],url=resources.prefix+file.path;
      const response=await rawFetch(url,{credentials:'omit',redirect:'error',cache:'force-cache',signal});
      if(!response.ok)throw new Error('格鬥模組無法載入。');
      const text=await response.text();
      if(new TextEncoder().encode(text).length!==file.bytes||await sha256(text)!==file.sha256)throw new Error('格鬥模組驗證失敗。');
      code.set(url,text);
    }
  }));
  return code;
}

function post(type, data = {}) {
  if (!host || !request) return;
  if (closed && type !== 'closed') return;
  // Bootstrap and engine initialization share one native opening.
  if (type === 'ready' && readyPosted) return;
  if (type === 'ready') readyPosted = true;
  if (type === 'closed' && closedPosted) return;
  if (type === 'closed') closedPosted = true;
  if (type === 'match-started') touchControls?.setPhase('fight');
  if (type === 'match-result') { matchComplete = true; returnButton.textContent = '返回賽程'; touchControls?.setPhase('result'); }
  const fields={ready:['providerVersion','locale'],'room-created':['roomCode'],'match-started':['mode','p1Character','p2Character','stage','providerVersion'],'match-result':['winnerSide','mode','p1Character','p2Character','stage','providerVersion'],closed:['reason'],error:['code','message']};
  if(!fields[type])return;
  const allowed={};
  for(const key of fields[type])if(Object.hasOwn(data,key))allowed[key]=data[key];
  if(type==='ready'){allowed.providerVersion=request.providerVersion;allowed.locale='zh-TW';}
  host.postMessage({ protocol:1, eventId:request.eventId, matchId:request.matchId, nonce:request.nonce, type, data:allowed });
}
// Prevent browser selection/callout only on this game's non-editable surface.
// Do not swallow pointer events: joystick and simultaneous actions own them.
// All runtime resources are fixed pack files; anonymous game APIs stay isolated.
function installSelfHostResourceMapping(resources, signal, rawFetch) {
  let disposed=Boolean(signal?.aborted);
  const sourceOrigins=[resources.origin,'https://po-fighting.invalid','https://www.one-piexel.gg'];
  const fail=()=>{throw new TypeError('匿名格鬥無法使用這項網路資源。');};
  const parse=raw=>{
    const text=typeof raw==='string'?raw:raw?.url??raw?.href;
    if(typeof text!=='string'||/[\\\x00-\x20]/.test(text))return fail();
    const url=new URL(text,resources.entry);
    if(url.username||url.password||url.hash)return fail();
    return url;
  };
  const broker=(url,websocket=false)=>{
    if(url.origin!==(websocket?'wss://0.peerjs.com':'https://0.peerjs.com'))return false;
    if(websocket?url.pathname!=='/peerjs':!/^\/peerjs\/(?:id|peers)$/.test(url.pathname))return false;
    const allowed=websocket?['key','id','token','version']:['ts','version'];
    const entries=[...url.searchParams];
    return new Set(entries.map(([key])=>key)).size===entries.length&&entries.every(([key,value])=>allowed.includes(key)&&/^[A-Za-z0-9_.:-]{1,256}$/.test(value));
  };
  const integrity=file=>'sha256-'+btoa(String.fromCharCode(...file.sha256.match(/../g).map(x=>parseInt(x,16))));
  const anonymous=(status,code,extra={})=>new Response(JSON.stringify({ok:false,authenticated:false,user:null,code,...extra}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  window.fetch=(input,options={})=>{
    if(disposed)return Promise.reject(new TypeError('格鬥頁面已關閉。'));
    let url,method;
    try{url=parse(input);method=String(options.method??input?.method??'GET').toUpperCase();}catch(error){return Promise.reject(error);}
    if(!['GET','HEAD'].includes(method))return Promise.resolve(anonymous(403,'ANONYMOUS_FIGHTING_ONLY'));
    const clean={...options,method,headers:undefined,body:undefined,credentials:'omit',redirect:'error',mode:'cors',referrerPolicy:'no-referrer',signal:options.signal??input?.signal??signal};
    if(broker(url))return rawFetch(url.href,clean);
    if(sourceOrigins.includes(url.origin)&&url.pathname.startsWith('/api/')){
      if(url.search)return Promise.resolve(anonymous(403,'ANONYMOUS_FIGHTING_ONLY'));
      if(url.pathname==='/api/ice')return rawFetch(resources.origin+'/board-fighting/ice',clean);
      if(url.pathname==='/api/country')return Promise.resolve(new Response(JSON.stringify({country:'FR',countryCode:'FR'}),{status:200,headers:{'Content-Type':'application/json'}}));
      return Promise.resolve(anonymous(401,'ANONYMOUS_FIGHTING_ONLY'));
    }
    try{const target=resources.resolve(input);return rawFetch(target.url,{...clean,integrity:integrity(target.file)});}catch(error){return Promise.reject(error);}
  };
  function mappedProperty(Prototype,name,extension){
    if(!Prototype)return;
    const descriptor=Object.getOwnPropertyDescriptor(Prototype,name);
    if(!descriptor?.set||!descriptor.configurable)return;
    Object.defineProperty(Prototype,name,{...descriptor,set(value){
      if(!value){this.removeAttribute(name);return;}
      try{
        if(disposed)return fail();
        const target=resources.resolve(String(value));
        if(!extension.test(target.file.path))return fail();
        if('crossOrigin' in this)this.crossOrigin='anonymous';
        descriptor.set.call(this,target.url);
      }catch{queueMicrotask(()=>this.dispatchEvent(new Event('error')));}
    }});
  }
  mappedProperty(globalThis.HTMLImageElement?.prototype,'src',/\.png$/);
  mappedProperty(globalThis.HTMLMediaElement?.prototype,'src',/\.(ogg|m4a)$/);
  mappedProperty(globalThis.HTMLSourceElement?.prototype,'src',/\.(ogg|m4a)$/);
  mappedProperty(globalThis.HTMLLinkElement?.prototype,'href',/\.js$/);
  mappedProperty(globalThis.HTMLScriptElement?.prototype,'src',/\.js$/);
  const setAttribute=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,value){
    const key=String(name).toLowerCase();
    if((key==='src'&&(this instanceof HTMLImageElement||this instanceof HTMLMediaElement||this instanceof HTMLScriptElement))||(key==='href'&&this instanceof HTMLLinkElement)){this[key]=value;return;}
    if(key==='srcset'&&(this instanceof HTMLImageElement||this.tagName==='SOURCE')){if(value)queueMicrotask(()=>this.dispatchEvent(new Event('error')));return;}
    return setAttribute.call(this,name,value);
  };
  for(const Prototype of [globalThis.HTMLImageElement?.prototype,globalThis.HTMLSourceElement?.prototype])if(Prototype){
    const srcset=Object.getOwnPropertyDescriptor(Prototype,'srcset');
    if(srcset?.set&&srcset.configurable)Object.defineProperty(Prototype,'srcset',{...srcset,set(value){if(value)queueMicrotask(()=>this.dispatchEvent(new Event('error')));else srcset.set.call(this,'');}});
  }
  if(typeof window.Audio==='function'){
    const OriginalAudio=window.Audio;
    const OwnedAudio=function(src){const audio=new OriginalAudio();if(src!==undefined)audio.src=src;return audio;};
    OwnedAudio.prototype=OriginalAudio.prototype;
    Object.setPrototypeOf(OwnedAudio,OriginalAudio);
    window.Audio=OwnedAudio;
  }
  if(typeof XMLHttpRequest==='function'){
    const open=XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open=function(method,url,...args){const target=parse(url);if(disposed||String(method).toUpperCase()!=='GET'||!broker(target))return fail();return open.call(this,method,target.href,...args);};
  }
  if(typeof WebSocket==='function'){
    const OriginalWebSocket=WebSocket;
    window.WebSocket=class extends OriginalWebSocket{constructor(url,...args){const target=parse(url);if(disposed||!broker(target,true))fail();super(target.href,...args);}};
  }
  for(const name of ['Worker','SharedWorker'])if(typeof window[name]==='function'){
    const Original=window[name];
    window[name]=class extends Original{constructor(url,...args){const target=resources.resolve(String(url));if(disposed||!target.file.path.endsWith('.js'))fail();super(target.url,...args);}};
  }
  if(typeof navigator.sendBeacon==='function')navigator.sendBeacon=()=>false;
  const dispose=()=>{disposed=true;};
  signal?.addEventListener('abort',dispose,{once:true});
  return {dispose};
}


function installGameplayInteractionGuard(root, signal) {
  const guard = event => {
    const element = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!element || !root.contains(element)) return;
    if (element.closest('input,textarea,select') || element.isContentEditable) return;
    event.preventDefault();
  };
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    root.addEventListener(type, guard, { capture:true, passive:false, signal });
  }
}

// Reuse the original engine's already requested stage Image for decorative
// gutters. Never enlarge the combat canvas or copy its fighters / HUD.
function createStageBackdrop(element, stageModule, moduleUrl, signal) {
  let generation = 0;
  let retryTimer;
  let pendingImage;
  let pendingLoad;
  let disposed = false;
  const moduleAddress = new URL(moduleUrl, location.href);
  const allowedOrigin = moduleAddress.origin;
  // Only this audited stage export family is used for scenery. Future engines
  // keep the original dark gutter until their background getter is checked.
  const knownScenery = /(?:^|\/)stage--hTMkePZ\.js$/.test(moduleAddress.pathname);
  function clear() {
    generation++;
    clearTimeout(retryTimer);
    if (pendingImage && pendingLoad) pendingImage.removeEventListener('load', pendingLoad);
    pendingImage = pendingLoad = null;
    element.style.backgroundImage = '';
    delete element.dataset.ready;
  }
  function setStage(stageId) {
    clear();
    if (disposed || !knownScenery || typeof stageId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(stageId) || typeof stageModule?.o !== 'function') return;
    const current = generation;
    const read = attempt => {
      if (disposed || current !== generation) return;
      let image;
      try { image = stageModule.o(stageId); } catch { return; }
      if (!image) {
        if (attempt < 50) retryTimer = setTimeout(() => read(attempt + 1), 100);
        return;
      }
      const paint = () => {
        if (disposed || current !== generation || !image.complete || !image.naturalWidth) return;
        let url;
        try { url = new URL(image.currentSrc || image.src, location.href); } catch { return; }
        if (!['http:', 'https:'].includes(url.protocol) || ![allowedOrigin, location.origin].includes(url.origin)) return;
        element.style.backgroundImage = `url(${JSON.stringify(url.href)})`;
        element.dataset.ready = '';
      };
      if (image.complete) paint();
      else {
        pendingImage = image;
        pendingLoad = paint;
        image.addEventListener('load', paint, { once:true });
      }
    };
    read(0);
  }
  function dispose() { if (disposed) return; clear(); disposed = true; }
  if (signal?.aborted) dispose();
  else signal?.addEventListener('abort', dispose, { once:true });
  return { setStage, clear, dispose };
}

function keyData(code) {
  return code.startsWith('Key') ? { key:code.slice(3).toLowerCase(), code } : { key:code, code };
}
function press(code, down) {
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { ...keyData(code), bubbles:true, cancelable:true }));
}
// Touch pointers share the original keyboard input. Each pointer owns its keys,
// so a joystick diagonal and several attack fingers can coexist without one
// finger releasing another finger's held action.
function createTouchControls(root) {
  const pointers = new Map();
  const sticks = [];
  const removers = [];
  let disposed = false;
  const on = (target, type, callback, options) => {
    target.addEventListener(type, callback, options);
    removers.push(() => target.removeEventListener(type, callback, options));
  };
  const isHeldByOther = (code, pointerId) => [...pointers.entries()].some(([id, pointer]) => id !== pointerId && pointer.codes.has(code));
  function setCodes(pointerId, codes) {
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    const previous = pointer.codes;
    pointer.codes = new Set(codes);
    for (const code of previous) if (!pointer.codes.has(code) && !isHeldByOther(code, pointerId)) press(code, false);
    for (const code of pointer.codes) if (!previous.has(code) && !isHeldByOther(code, pointerId)) press(code, true);
  }
  function releasePointer(pointerId) {
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    setCodes(pointerId, []);
    pointers.delete(pointerId);
    const stick = sticks.find(entry => entry.element === pointer.element);
    if (stick && stick.pointerId === pointerId) {
      stick.pointerId = null;
      stick.thumb.style.transform = 'translate(0px, 0px)';
      stick.element.classList.remove('pressed');
    } else if (![...pointers.values()].some(entry => entry.element === pointer.element)) pointer.element.classList.remove('pressed');
    try { if (pointer.element.hasPointerCapture?.(pointerId)) pointer.element.releasePointerCapture(pointerId); } catch (_) { /* Already cancelled by the browser. */ }
  }
  function releaseAll() { for (const pointerId of [...pointers.keys()]) releasePointer(pointerId); }
  function capture(element, event) {
    const phase = document.body.dataset.fightingPhase;
    if (disposed || root.hidden || phase === 'error' || pointers.has(event.pointerId) || (event.pointerType === 'mouse' && event.button !== 0)) return false;
    if ((phase === 'fight' && element.id === 'touch-confirm') || (phase === 'result' && element.closest('[data-control-side]'))) return false;
    event.preventDefault();
    pointers.set(event.pointerId, { element, codes:new Set() });
    try { element.setPointerCapture(event.pointerId); } catch (_) { /* Window pointer-up remains a release fallback. */ }
    element.classList.add('pressed');
    return true;
  }
  if (host?.request?.mode === 'local') {
    document.body.classList.add('local-touch');
    const second = root.querySelector('[data-control-side]').cloneNode(true);
    second.dataset.controlSide = 'p2';
    const stick = second.querySelector('[data-joystick]');
    Object.assign(stick.dataset, { up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight' });
    stick.setAttribute('aria-label', '玩家二方向搖桿');
    const attacks = ['KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO'];
    second.querySelectorAll('[data-code]').forEach((button,index) => button.dataset.code = attacks[index]);
    root.append(second);
  }
  root.querySelectorAll('[data-joystick]').forEach(element => {
    const stick = { element, thumb:element.querySelector('.joystick-thumb'), pointerId:null };
    sticks.push(stick);
    function move(event) {
      if (stick.pointerId !== event.pointerId) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const radius = Math.min(rect.width,rect.height) / 2;
      if (!(radius > 0)) { releasePointer(event.pointerId); return; }
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const distance = Math.hypot(x,y);
      const factor = distance > 0 ? Math.min(1, radius * .55 / distance) : 0;
      stick.thumb.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
      if (distance <= radius * .16) { setCodes(event.pointerId,[]); return; }
      // Nearest octant produces clean diagonals and a neutral dead zone.
      const octant = (Math.round(Math.atan2(y,x) / (Math.PI / 4)) + 8) % 8;
      const directions = [['right'],['right','down'],['down'],['down','left'],['left'],['left','up'],['up'],['up','right']];
      setCodes(event.pointerId,directions[octant].map(direction => element.dataset[direction]));
    }
    on(element,'pointerdown',event => {
      if (stick.pointerId !== null || !capture(element,event)) return;
      stick.pointerId = event.pointerId;
      move(event);
    });
    on(element,'pointermove',move);
    for (const type of ['pointerup','pointercancel','lostpointercapture']) on(element,type,event => releasePointer(event.pointerId));
  });
  root.querySelectorAll('[data-code]').forEach(button => {
    on(button,'pointerdown',event => { if (capture(button,event)) setCodes(event.pointerId,[button.dataset.code]); });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) on(button,type,event => releasePointer(event.pointerId));
  });
  // Captured pointer events normally arrive at their owner; the window fallback
  // also handles older WebViews that revoke capture while changing app focus.
  for (const type of ['pointerup','pointercancel']) on(window,type,event => releasePointer(event.pointerId));
  on(document,'visibilitychange',() => { if (document.hidden) releaseInputs(); });
  function setPhase(phase) {
    releaseAll();
    document.body.dataset.fightingPhase = phase;
  }
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
  const playable = host?.request?.role !== 'spectator' && host?.request?.mode !== 'cpuVsCpu';
  document.body.classList.toggle('touch-mode',touch);
  root.hidden = !touch || !playable;
  setPhase('menu');
  return { releaseAll, setPhase, dispose() { if (disposed) return; releaseAll(); disposed=true; removers.forEach(remove=>remove()); } };
}
function fitViewport() {
  const viewport = window.visualViewport;
  const values = { '--viewport-width':`${viewport?.width || innerWidth}px`, '--viewport-height':`${viewport?.height || innerHeight}px`, '--viewport-left':`${viewport?.offsetLeft || 0}px`, '--viewport-top':`${viewport?.offsetTop || 0}px` };
  for (const [name,value] of Object.entries(values)) if (document.documentElement.style.getPropertyValue(name) !== value) document.documentElement.style.setProperty(name,value);
}
function releaseInputs() {
  if (releasingInputs) return;
  releasingInputs = true;
  try {
    touchControls?.releaseAll();
    session?.releaseInputs?.();
  } finally { releasingInputs = false; }
}
function close(reason = 'user') {
  if (closed) return;
  closed = true;
  releaseInputs();
  session?.dispose?.(reason);
  touchControls?.dispose();
  stageBackdrop?.dispose();
  abortController.abort();
  displayAdapter?.clear();
  post('closed', { reason });
}
function fail(error) {
  releaseInputs();
  stageBackdrop?.clear();
  if (touchControls) touchControls.setPhase('error');
  status.hidden = false;
  begin.hidden = true;
  const message=String(error?.message??error);
  console.error('Fighting viewer failed:',message);
  statusText.textContent = /[\u3400-\u9fff]/.test(message)?message:'格鬥暫時無法載入，請返回航程後重試。';
  post('error', { code:'ENGINE_START_FAILED', message:statusText.textContent.slice(0,1024) });
}
returnButton.addEventListener('click', () => {
  if (started && !closed && !matchComplete && !window.confirm('離開這場對戰並返回航程？')) return;
  close('user');
});
window.addEventListener('pagehide', () => close('pagehide'));
window.addEventListener('blur', releaseInputs);
window.addEventListener('orientationchange', releaseInputs);
window.addEventListener('resize', () => { releaseInputs(); fitViewport(); });
window.visualViewport?.addEventListener('resize', () => { releaseInputs(); fitViewport(); });
window.visualViewport?.addEventListener('scroll', fitViewport);
window.addEventListener('po-fighting-release-inputs', releaseInputs);
window.addEventListener('po-fighting-room-update', event => {
  const detail = event.detail;
  if (detail?.protocol !== 1 || detail.eventId !== request?.eventId || detail.matchId !== request?.matchId || detail.nonce !== request?.nonce) return;
  releaseInputs();
  pendingRoomCode = detail.roomCode;
  session?.updateRoom?.(detail.roomCode);
});
touchControls=createTouchControls(document.getElementById('touch'));
installGameplayInteractionGuard(document.body, abortController.signal);
fitViewport();
if (typeof ResizeObserver === 'function') {
  const viewportObserver = new ResizeObserver(fitViewport);
  viewportObserver.observe(document.body);
  abortController.signal.addEventListener('abort',()=>viewportObserver.disconnect(),{once:true});
}

async function initialize() {
  if (!host || host.protocol !== 1 || typeof host.postMessage !== 'function') throw new Error('請從航海錄的格鬥事件進入。');
  request = host.request;
  if (!request || request.protocol !== 1 || !request.eventId || !request.matchId || !request.nonce) throw new Error('對戰場次資訊不完整，請返回航程重試。');
  document.getElementById('identity').textContent = `${request.p1?.name ?? '玩家一'}　對　${request.p2?.name ?? '玩家二'}`;
  const responses = await Promise.allSettled([
    fetch(providerEndpoint, {credentials:'omit',redirect:'error',signal:abortController.signal}).then(async response => {const value=await response.json();if(!response.ok||!value.available)throw new Error(value.message??'格鬥版本暫時無法載入');return value;}),
    fetch(new URL('./zh-TW.json',featureBase), {credentials:'omit',redirect:'error',signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('繁中資料無法載入');return response.json();}),
    fetch(new URL('./display.json',featureBase), {credentials:'omit',redirect:'error',signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('角色與招式資料無法載入');return response.json();}),
  ]);
  const values=responses.map(result=>{if(result.status!=='fulfilled')throw result.reason;return result.value;});
  const [manifest, locale, display] = values;
  if (manifest.viewerBuild !== __PO_FIGHTING_BUILD__) throw new Error('格鬥接入剛更新，請返回航程重新進入。');
  const ownSource=contractTools.validateSelfHostProvider(manifest,featureBase);
  const nativeFetch=window.fetch.bind(window);
  const indexResponse=await nativeFetch(ownSource.manifestUrl,{credentials:'omit',redirect:'error',signal:abortController.signal});
  if(!indexResponse.ok)throw new Error('格鬥自架資源清單無法載入。');
  const indexText=await indexResponse.text();
  if(indexText.length>2*1024*1024||await sha256(indexText)!==ownSource.manifestSha256)throw new Error('格鬥自架清單驗證失敗。');
  const resources=contractTools.validateSelfHostPack(JSON.parse(indexText),manifest,featureBase);
  const providerIdentity=await resolveProviderIdentity(request.providerVersion,manifest,{locale,display});
  // Native ready/results and the saved tournament must retain one identity.
  // The current manifest still pins the code/source actually loaded below.
  request = Object.freeze({...request,providerVersion:providerIdentity});
  const verifiedCode=await verifySelfHostCode(resources,nativeFetch,abortController.signal);
  const source=verifiedCode.get(resources.entry);
  if(typeof source!=='string')throw new Error('格鬥入口尚未驗證。');
  displayAdapter=createDisplayAdapter({locale,display,expectedKeys:manifest.localeKeys,onMissing:key=>console.warn('Missing fighting label',key)});
  // Static game files stay in this fixed own-origin pack. Broker traffic is
  // the existing public PeerJS service; account/ranked/ads are anonymous-only.
  installSelfHostResourceMapping(resources,abortController.signal,nativeFetch);
  let capturedApp;
  let modulePromise;
  const onApp = async app => {
    if(capturedApp)return;
    capturedApp=app;
    document.documentElement.lang='zh-Hant';
    try {
      const names=Object.keys(manifest.modules);
      const loaded=await Promise.allSettled(names.map(name=>import(manifest.modules[name])));
      const modules={};loaded.forEach((result,index)=>{if(result.status!=='fulfilled')throw result.reason;modules[names[index]]=result.value;});
      const startRequest={...request,roomCode:pendingRoomCode??request.roomCode};
      stageBackdrop=createStageBackdrop(document.getElementById('scene-backdrop'),modules.stage,manifest.modules.stage,abortController.signal);
      session=await startEngineSession({app,modules,request:startRequest,post:(type,data)=>{
        if(type==='match-started')stageBackdrop.setStage(data.stage);
        post(type,data);
      },signal:abortController.signal});
      if(pendingRoomCode)session.updateRoom?.(pendingRoomCode);
    } catch(error){fail(error);}
  };
  globalThis.__PO_ONE_PIEXEL__={...displayAdapter,captureApp:app=>{queueMicrotask(()=>onApp(app));},bootFailed:fail};
  const patched=patchProviderEntry(source,manifest,resources);
  const blobUrl=URL.createObjectURL(new Blob([patched],{type:'application/javascript'}));
  const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports:{[manifest.entry]:blobUrl}});document.head.append(map);
  // This owned control layer replaces the original no-touch gate, not its
  // physics/input system. Remove only that gate after original initialization.
  const observer=new MutationObserver(()=>document.getElementById('touch-gate')?.remove());
  observer.observe(document.body,{childList:true});
  abortController.signal.addEventListener('abort',()=>{observer.disconnect();URL.revokeObjectURL(blobUrl);},{once:true});
  post('ready',{providerVersion:manifest.version,locale:'zh-TW'});
  begin.hidden=false;
  statusText.textContent=request.role==='spectator'?'準備觀看這場格鬥賽。':request.p1?.character&&request.p2?.character?'本場使用已抽中並鎖定的角色。左側搖桿移動，右側按鈕出招。':'選擇船員後開始對戰。左側搖桿移動，右側按鈕出招。';
  begin.addEventListener('click',async()=>{
    if(started)return;started=true;begin.hidden=true;status.hidden=true;
    const timer=setTimeout(()=>{if(!capturedApp&&!closed)fail(new Error('格鬥載入逾時，請返回航程重試。'));},45000);
    abortController.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    try{await import(blobUrl);}catch(error){fail(error);}
  },{once:true});
  if(request.mode==='cpuVsCpu')begin.click();
}
initialize().catch(fail);
