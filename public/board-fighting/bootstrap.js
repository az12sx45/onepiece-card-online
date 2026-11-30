import { patchProviderEntry, sha256 } from './patcher.js';
import { createDisplayAdapter } from './adapter.js';
import { startEngineSession } from './engine-session.js';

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
const held = new Map();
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
  if (type === 'match-result') { matchComplete = true; returnButton.textContent = '返回賽程'; }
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
function releaseInputs() {
  if (releasingInputs) return;
  releasingInputs = true;
  try {
    for (const code of new Set(held.values())) press(code, false);
    held.clear();
    document.querySelectorAll('.pressed').forEach(button => button.classList.remove('pressed'));
    session?.releaseInputs?.();
  } finally { releasingInputs = false; }
}
function close(reason = 'user') {
  if (closed) return;
  closed = true;
  releaseInputs();
  session?.dispose?.(reason);
  abortController.abort();
  displayAdapter?.clear();
  post('closed', { reason });
}
function fail(error) {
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
window.addEventListener('po-fighting-release-inputs', releaseInputs);
window.addEventListener('po-fighting-room-update', event => {
  const detail = event.detail;
  if (detail?.protocol !== 1 || detail.eventId !== request?.eventId || detail.matchId !== request?.matchId || detail.nonce !== request?.nonce) return;
  pendingRoomCode = detail.roomCode;
  session?.updateRoom?.(detail.roomCode);
});
if(host?.request?.mode==='local'){
  document.body.classList.add('local-touch');
  const sourceDpad=document.querySelector('.dpad');
  const secondDpad=sourceDpad.cloneNode(true);secondDpad.classList.add('p2-dpad');
  const directions=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  secondDpad.querySelectorAll('[data-code]').forEach((button,index)=>button.dataset.code=directions[index]);
  const sourceAttacks=document.querySelector('.attacks');
  const secondAttacks=sourceAttacks.cloneNode(true);secondAttacks.classList.add('p2-attacks');
  const attacks=['KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO'];
  secondAttacks.querySelectorAll('[data-code]').forEach((button,index)=>button.dataset.code=attacks[index]);
  document.getElementById('touch').append(secondDpad,secondAttacks);
}
document.querySelectorAll('[data-code]').forEach(button => {
  const release = event => {
    const code = held.get(event.pointerId);
    held.delete(event.pointerId);
    if (code && ![...held.values()].includes(code)) press(code, false);
    button.classList.remove('pressed');
  };
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    const code = button.dataset.code;
    if (![...held.values()].includes(code)) press(code, true);
    held.set(event.pointerId, code);
    button.classList.add('pressed');
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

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
  if (request.providerVersion && request.providerVersion !== manifest.version) throw new Error('格鬥版本剛更新，請返回航程重新準備。');
  request = Object.freeze({...request,providerVersion:manifest.version});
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
  const touch=matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0;
  document.body.classList.toggle('touch-mode',touch);
  document.getElementById('touch').hidden=!touch;
  // This owned control layer replaces the original no-touch gate, not its
  // physics/input system. Remove only that gate after original initialization.
  const observer=new MutationObserver(()=>document.getElementById('touch-gate')?.remove());
  observer.observe(document.body,{childList:true});
  abortController.signal.addEventListener('abort',()=>{observer.disconnect();URL.revokeObjectURL(blobUrl);},{once:true});
  post('ready',{providerVersion:manifest.version,locale:'zh-TW'});
  begin.hidden=false;
  statusText.textContent=request.role==='spectator'?'準備觀看這場格鬥賽。':request.p1?.character&&request.p2?.character?'本場使用已抽中並鎖定的角色。手機可用左右兩側的方向與招式按鈕。':'選擇船員後開始對戰。手機可用左右兩側的方向與招式按鈕。';
  begin.addEventListener('click',async()=>{
    if(started)return;started=true;begin.hidden=true;status.hidden=true;
    const timer=setTimeout(()=>{if(!capturedApp&&!closed)fail(new Error('格鬥載入逾時，請返回航程重試。'));},45000);
    abortController.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    try{await import(blobUrl);}catch(error){fail(error);}
  },{once:true});
  if(request.mode==='cpuVsCpu')begin.click();
}
initialize().catch(fail);
