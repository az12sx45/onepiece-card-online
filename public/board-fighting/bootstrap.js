import { patchProviderEntry, sha256 } from './patcher.js';
import { createDisplayAdapter } from './adapter.js';
import { startEngineSession } from './engine-session.js';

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
async function resolveProviderIdentity(requested, manifest, data) {
  const hashFields=['sha256','localeSha256','displaySha256','viewerBuild'];
  if (!manifest || hashFields.some(field=>typeof manifest[field]!=='string'||!/^[a-f0-9]{64}$/.test(manifest[field]))) throw new Error('格鬥版本資料不完整，請返回航程重試。');
  const current=`one-piexel-zh-v1:${manifest.sha256.slice(0,16)}.${manifest.localeSha256.slice(0,8)}.${manifest.displaySha256.slice(0,8)}.${manifest.viewerBuild.slice(0,8)}`;
  if (manifest.version!==current) throw new Error('格鬥版本資料不一致，請返回航程重試。');
  if (requested===undefined || requested===current) return current;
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
// Bundled as a classic script so the provider importmap is installed before
// the first ES module, including on WebKit versions with one importmap only.
const featureBase = new URL('.', document.currentScript.src);
const providerEndpoint = new URL('/api/board-fighting/provider', featureBase).href;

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
  abortController.abort();
  displayAdapter?.clear();
  post('closed', { reason });
}
function fail(error) {
  releaseInputs();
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
    fetch(providerEndpoint, {credentials:'omit', signal:abortController.signal}).then(async response => {const value=await response.json();if(!response.ok||!value.available)throw new Error(value.message??'格鬥版本暫時無法載入');return value;}),
    fetch(new URL('./zh-TW.json',featureBase), {credentials:'omit', signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('繁中資料無法載入');return response.json();}),
    fetch(new URL('./display.json',featureBase), {credentials:'omit', signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('角色與招式資料無法載入');return response.json();}),
  ]);
  const values=responses.map(result=>{if(result.status!=='fulfilled')throw result.reason;return result.value;});
  const [manifest, locale, display] = values;
  if (manifest.viewerBuild !== __PO_FIGHTING_BUILD__) throw new Error('格鬥接入剛更新，請返回航程重新進入。');
  const providerIdentity=await resolveProviderIdentity(request.providerVersion,manifest,{locale,display});
  // Native ready/results and the saved tournament must retain one identity.
  // The current manifest still pins the code/source actually loaded below.
  request = Object.freeze({...request,providerVersion:providerIdentity});
  const entryResponse=await fetch(manifest.entry,{credentials:'omit',signal:abortController.signal});
  if(!entryResponse.ok)throw new Error('原作格鬥程式暫時無法載入');
  const source=await entryResponse.text();
  if(await sha256(source)!==manifest.sha256)throw new Error('原作格鬥版本已變更，請返回航程重試。');
  displayAdapter=createDisplayAdapter({locale,display,expectedKeys:manifest.localeKeys,onMissing:key=>console.warn('Missing fighting label',key)});
  // Keep all game-relative resources/API on the original provider. Anonymous
  // private-room play does not receive Voyage account cookies or bootstrap.
  const nativeFetch=window.fetch.bind(window);
  const ownOrigin=location.origin;
  window.fetch=(input, options={})=>{
    let value=input;
    if(typeof input==='string' && /^\/(?:api|characters|stages|audio|assets|sprites)\//.test(input))value=new URL(input,'https://www.one-piexel.gg').href;
    const target=typeof value==='string'?new URL(value,location.href):new URL(value.url);
    return nativeFetch(value,target.origin!==ownOrigin?{...options,credentials:'omit'}:options);
  };
  // Provider sprites perform getImageData for palettes/chroma. Every provider
  // image must be anonymous-CORS before src is assigned, not merely redirected.
  const imageSource=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  const providerImage=raw=>{
    const text=String(raw);
    if(/^\/?(?:sprites|stages|characters|assets)\//.test(text))return new URL('/'+text.replace(/^\//,''),'https://www.one-piexel.gg').href;
    return text;
  };
  Object.defineProperty(HTMLImageElement.prototype,'src',{
    configurable:true,enumerable:imageSource.enumerable,
    get(){return imageSource.get.call(this);},
    set(value){const target=providerImage(value);if(target.startsWith('https://www.one-piexel.gg/'))this.crossOrigin='anonymous';imageSource.set.call(this,target);},
  });
  const linkHref=Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype,'href');
  Object.defineProperty(HTMLLinkElement.prototype,'href',{
    configurable:true,enumerable:linkHref.enumerable,
    get(){return linkHref.get.call(this);},
    set(value){const target=providerImage(value);if(target.startsWith('https://www.one-piexel.gg/'))this.crossOrigin='anonymous';linkHref.set.call(this,target);},
  });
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
      session=await startEngineSession({app,modules,request:startRequest,post,signal:abortController.signal});
      if(pendingRoomCode)session.updateRoom?.(pendingRoomCode);
    } catch(error){fail(error);}
  };
  globalThis.__PO_ONE_PIEXEL__={...displayAdapter,captureApp:app=>{queueMicrotask(()=>onApp(app));},bootFailed:fail};
  const patched=patchProviderEntry(source,manifest);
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
