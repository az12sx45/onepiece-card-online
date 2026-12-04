// Only the two selected fighters load painted art. URLs are owned by the caller's feature base.
const sheets = Object.freeze({
  'loki': {bytes:310540,sha256:'880c702e2ac21f4a43d13439add0e0b36a3da9219f22206378686719f6b31ddd'},
  'corazon': {bytes:201366,sha256:'95dab601b72724304d7c9c42821f297e7da72972c082bede9881f6fa9b8ba689'},
  'sabo': {bytes:277006,sha256:'2701e41e9932e597f451a772e3a522cf9b6790f2114bce42dabf5f34dbef04b3'},
  'uta': {bytes:217650,sha256:'72905fbb3b66b5cad1bb43d3248c7c8655e5835c030f330b07a95fa6dadc35c2'},
  'carrot': {bytes:243418,sha256:'e76469ee1978a41a02b780f5fb1029ce15b5a7a3856db157e1e973fe48b31c33'},
  'rocks': {bytes:179702,sha256:'87147db88098079eefbde837ecf179ef74f88b89683e0c05784af4289f2ed1b1'},
  'yamato': {bytes:309932,sha256:'20fccc513ecaaa2fcc6f593c2f3e57bb6faabf96385ae49ddd251b0472d6e31f'},
  'lucci-cp0': {bytes:213756,sha256:'6f2da8f2f9ad8628e0f85bc50a55f1ec265dcb9d55e339b7fbca799dff0b1044'},
  'luffy-newworld': {bytes:246790,sha256:'3dc3a808600a992644a08053861e1ce79a83e21f7d4e3c13922d5427c250e0ab'}
});
const decoded = new Map();
const pending = new Map();
const retryAt = new Map();
const timeoutMs=12000, retryMs=3000;
let configuration;

function release(config) {
  config.controller.abort();
  config.detach?.();
  if (configuration!==config) return;
  configuration=undefined;
  pending.clear();
  retryAt.clear();
  for (const bitmap of decoded.values()) bitmap.close?.();
  decoded.clear();
}

// Pass the captured native fetch: the self-host provider fetch intentionally rejects owned WebP URLs.
export function configurePaintedArt({baseUrl,fetch:fetcher,signal}={}) {
  const base=new URL(baseUrl);
  if (!/^https?:$/.test(base.protocol)||base.username||base.password||base.search||base.hash)
    throw new TypeError('Painted art requires an absolute HTTP(S) feature base');
  if (typeof fetcher!=='function') throw new TypeError('Painted art requires an explicit fetch');
  if (signal!=null && (typeof signal.addEventListener!=='function'||typeof signal.removeEventListener!=='function'))
    throw new TypeError('Painted art signal must be an AbortSignal');
  if (!base.pathname.endsWith('/')) base.pathname+='/';
  if (configuration) release(configuration);
  const config={base:base.href,fetcher,controller:new AbortController()};
  configuration=config;
  if (signal) {
    const abort=()=>release(config);
    config.detach=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    if (signal.aborted) abort();
  }
}

function requireCurrent(config,request) {
  if (configuration!==config||config.controller.signal.aborted||request?.signal.aborted)
    throw new DOMException('Painted art session ended','AbortError');
}

function prepare(id) {
  if (!Object.hasOwn(sheets,id)) return Promise.resolve();
  if (decoded.has(id)) return Promise.resolve(decoded.get(id));
  if (pending.has(id)) return pending.get(id);
  const config=configuration;
  if (!config) return Promise.reject(new Error('Painted art is not configured'));
  if (Date.now()<(retryAt.get(id)||0)) return Promise.reject(new Error(`Painted art ${id}: retry cooling down`));
  const request=new AbortController();
  const abortRequest=()=>request.abort();
  config.controller.signal.addEventListener('abort',abortRequest,{once:true});
  let timer,abortDeadline,timeoutError;
  const deadline=new Promise((resolve,reject)=>{
    abortDeadline=()=>reject(timeoutError||new DOMException('Painted art session ended','AbortError'));
    request.signal.addEventListener('abort',abortDeadline,{once:true});
    timer=setTimeout(()=>{
      timeoutError=new Error(`Painted art ${id}: timed out after ${timeoutMs}ms`);
      request.abort();
    },timeoutMs);
  });
  const work=Promise.resolve().then(async()=>{
    requireCurrent(config,request);
    const response=await config.fetcher(new URL(`attack-art/${id}.webp`,config.base).href,
      {signal:request.signal,credentials:'same-origin'});
    if (!response.ok) throw new Error(`Painted art ${id}: HTTP ${response.status}`);
    const bytes=await response.arrayBuffer();
    requireCurrent(config,request);
    if (bytes.byteLength!==sheets[id].bytes) throw new Error(`Painted art ${id}: byte length mismatch`);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const sha256=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    if (sha256!==sheets[id].sha256) throw new Error(`Painted art ${id}: SHA-256 mismatch`);
    requireCurrent(config,request);
    const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
    try { requireCurrent(config,request); }
    catch (error) { bitmap.close?.(); throw error; }
    decoded.set(id,bitmap);
    return bitmap;
  });
  const job=Promise.race([work,deadline]);
  pending.set(id,job);
  const finish=()=>{
    clearTimeout(timer);
    request.signal.removeEventListener('abort',abortDeadline);
    config.controller.signal.removeEventListener('abort',abortRequest);
    if (pending.get(id)===job) pending.delete(id);
  };
  job.then(()=>{finish();if (configuration===config) retryAt.delete(id);},()=>{
    finish();
    if (configuration===config&&!config.controller.signal.aborted) retryAt.set(id,Date.now()+retryMs);
  });
  return job;
}

function requestPaintedArt(id) {
  if (configuration&&Object.hasOwn(sheets,id)&&!decoded.has(id)&&!pending.has(id)&&Date.now()>=(retryAt.get(id)||0))
    prepare(id).catch(()=>{});
}

export function isPaintedArtReady(id) { return decoded.has(id); }

// A failed request/decode is reported, then cleared so the next call can retry it.
export async function preparePaintedArt(ids=[]) {
  const ready=[],failed=[],unsupported=[];
  await Promise.all([...new Set(typeof ids==='string'?[ids]:ids)].map(async id=>{
    if (!Object.hasOwn(sheets,id)) { unsupported.push(id); return; }
    try { await prepare(id); ready.push(id); }
    catch (error) { failed.push({id,error:String(error?.message||error)}); }
  }));
  return {ready,failed,unsupported};
}

const trajectory = {
  lightA:0, lightB:-0.18, lightC:0.22, lightUp:-0.85, crouchLight:0.04,
  airLight:0.32, heavy:0.14, heavyFwd:-0.08, heavyBack:-0.35, heavyUp:-0.92,
  airHeavy:0.65, crouchHeavy:0.08, specialF:0, specialB:-0.26,
  specialU:-0.87, specialD:0.03, airSpecial:0.52, throw:-0.42, throwBack:-0.72
};
function rowFor(slot) {
  if(slot==='ultimate2')return 3;
  if(slot==='ultimate')return 2;
  return /light/i.test(slot)?0:1;
}
function sprite(c,image,row,column,x,y,w,h,angle,facing,opacity=1) {
  const cell=image.width/4;
  c.save();
  try {
    c.translate(x,y); c.scale(facing,1); c.rotate(angle); c.globalAlpha*=opacity;
    c.drawImage(image,column*cell,row*cell,cell,cell,-w*.5,-h*.5,w,h);
  } finally { c.restore(); }
}
export function createPaintedAttacks(view,defs) {
  for(const fighter of view.state.fighters)requestPaintedArt(fighter.char);
  function fighter(c,f) {
    const image=decoded.get(f.char), move=defs.get(f.char)?.moves?.[f.move];
    if(!image)requestPaintedArt(f.char);
    if(!image||!move?.durations?.length)return false;
    const row=rowFor(f.move),hits=move.hits||[],index=f.frame;
    // Align each anticipation, active drawing and dissipating trace to live attack frames.
    const next=hits.find(hit=>hit.frames[1]>=index) || hits[hits.length-1];
    const first=next?.frames?.[0]??Math.floor(move.durations.length/2);
    const last=next?.frames?.[1]??first;
    const column=index<first-1?0:index<first?1:index<=last?2:3;
    const [left,bottom,right,top]=next?.box||[0,12,54,58];
    const span=Math.max(21,right-left),height=Math.max(23,top-bottom);
    const phase=[.38,.67,1,.83][column],worldX=f.x/256,ground=158-f.y/256;
    const reach=(right+left)*.5, centerY=(bottom+top)*.5;
    // A retreating support move stays centred on its user.
    const field=f.char==='corazon'&&f.move==='specialB';
    const x=field?worldX:worldX+f.facing*reach*(.60+.4*phase);
    const y=field?ground-37:ground-centerY;
    const tail=index>last?Math.max(0,1-(index-last-1+(f.frameT||0)/Math.max(1,move.durations[index]))/Math.max(1,move.durations.length-last-1)):1;
    if(tail>0)sprite(c,image,row,column,x,y,(field?86:span*1.14)*phase,
      (field?86:height*(row>=2?1.28:1.05))*phase,trajectory[f.move]||0,f.facing,Math.min(.96,tail));
    return true;
  }
  function projectiles(c) {
    for(const p of view.state.projectiles||[]) {
      const image=decoded.get(p.char);
      if(!image||p.dead)continue;
      const row=rowFor(p.def),size=row>=2?56:30;
      sprite(c,image,row,1+(Math.floor(p.t/4)%2),p.x/256,158-p.y/256,size,size*.63,
        Math.atan2(-p.vy,Math.abs(p.vx)||1),p.facing);
    }
  }
  function impact(c,event,age) {
    const image=decoded.get(event.id);
    if(!image)return false;
    const row=rowFor(event.slot),progress=age/13,size=(row>=2?49:row?31:20)*(1+progress*.65);
    sprite(c,image,row,progress<.25?2:3,event.x,event.y,size,size*.82,0,event.facing,1-progress);
    return true;
  }
  return {fighter,projectiles,impact};
}
