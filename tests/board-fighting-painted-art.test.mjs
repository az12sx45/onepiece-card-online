import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {setImmediate as tick} from 'node:timers/promises';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const file=path.join(root,'public/board-fighting/painted-attacks.js');
const source=fs.readFileSync(file,'utf8');
const original=execFileSync('git',['show','34df55f88e475ae2fdb771b81bb93774095b6d49:public/board-fighting/painted-attacks.js'],{cwd:root,encoding:'utf8'});
const ids=['loki','corazon','sabo','uta','carrot','rocks','yamato','lucci-cp0','luffy-newworld'];
const assets=new Map(ids.map(id=>[id,fs.readFileSync(path.join(root,'public/board-fighting/attack-art',id+'.webp'))]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const plain=value=>JSON.parse(JSON.stringify(value));
const idOf=url=>path.posix.basename(new URL(url).pathname,'.webp');
const settle=async()=>{for(let n=0;n<4;n++)await tick();};
function harness(options={}) {
  const requests=[],bitmaps=[],timers=new Map();
  let now=100000,timerId=0;
  class ClockDate extends Date {static now(){return now;}}
  const makeBitmap=id=>{
    const image={id,width:640,height:640,closed:false,close(){this.closed=true;}};
    bitmaps.push(image);return image;
  };
  const fetcher=options.fetch||((url,init)=>{requests.push({url,init});return Promise.resolve(new Response(assets.get(idOf(url))));});
  const context=vm.createContext({URL,Blob,Response,AbortController,DOMException,crypto:webcrypto,
    Date:ClockDate,console,
    setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,at:now+ms});return id;},
    clearTimeout(id){timers.delete(id);},
    createImageBitmap:options.decode|| (async blob=>{
      const bytes=Buffer.from(await blob.arrayBuffer());
      const id=ids.find(key=>hash(assets.get(key))===hash(bytes));
      assert.ok(id,'decode receives exact original WebP');return makeBitmap(id);
    })});
  vm.runInContext(source.replace(/export function /g,'function ').replace(/export async function /g,'async function ')+
    '\nglobalThis.api={configurePaintedArt,preparePaintedArt,isPaintedArtReady,createPaintedAttacks};globalThis.allowlist=sheets;',context);
  const api=context.api;
  return {api,requests,bitmaps,timers,allowlist:plain(context.allowlist),fetcher,makeBitmap,
    configure(extra={}){api.configurePaintedArt({baseUrl:'https://owned.example/nested/board-fighting/',fetch:fetcher,...extra});},
    advance(ms){now+=ms;for(const [id,timer]of [...timers])if(timer.at<=now){timers.delete(id);timer.fn();}}};
}
function fighter(id,slot='lightA',frame=0){return {char:id,move:slot,frame,frameT:1,x:123*256,y:7*256,facing:-1};}
function canvas(){
  const ops=[];let alpha=.8;
  return {ops,save(){ops.push(['save']);},restore(){ops.push(['restore']);},translate(...v){ops.push(['translate',...v]);},
    scale(...v){ops.push(['scale',...v]);},rotate(...v){ops.push(['rotate',...v]);},
    get globalAlpha(){return alpha;},set globalAlpha(v){alpha=v;ops.push(['alpha',v]);},
    drawImage(image,...v){ops.push(['drawImage',image.id,...v]);}};
}

test('nine closed URL rows match original on-disk bytes and SHA; module has no static art imports',()=>{
  const h=harness();assert.deepEqual(Object.keys(h.allowlist),ids);
  for(const id of ids){assert.equal(h.allowlist[id].bytes,assets.get(id).length);assert.equal(h.allowlist[id].sha256,hash(assets.get(id)));}
  assert.doesNotMatch(source,/^import\s/m);assert.doesNotMatch(source,/atob\(|data:image|base64/);
});

test('configuration is explicit and URL confined; r4/unconfigured rendering makes no request',async()=>{
  const h=harness(),view={state:{fighters:[fighter('loki'),fighter('corazon')]}};
  h.api.createPaintedAttacks(view,new Map());await settle();assert.equal(h.requests.length,0);
  assert.throws(()=>h.api.configurePaintedArt({fetch:h.fetcher}),/URL/);
  for(const baseUrl of ['file:///tmp/','data:text/plain,x','https://name:secret@owned.example/','https://owned.example/?query'])
    assert.throws(()=>h.configure({baseUrl}));
  assert.throws(()=>h.api.configurePaintedArt({baseUrl:'https://owned.example/'}),/explicit fetch/);
  h.configure();const result=await h.api.preparePaintedArt(['../loki','constructor','__proto__','opfa-luffy']);
  assert.equal(result.unsupported.length,4);assert.equal(h.requests.length,0);
});

test('scene loads selected two only and concurrent prewarm is deduplicated',async()=>{
  const h=harness();h.configure();
  h.api.createPaintedAttacks({state:{fighters:[fighter('loki'),fighter('corazon')]}},new Map());
  const [one,two]=await Promise.all([h.api.preparePaintedArt(['loki','loki','corazon']),h.api.preparePaintedArt(['corazon'])]);
  assert.equal(one.failed.length+two.failed.length,0);assert.equal(h.requests.length,2);
  assert.deepEqual(h.requests.map(r=>r.url).sort(),['corazon','loki'].map(id=>'https://owned.example/nested/board-fighting/attack-art/'+id+'.webp'));
  assert.ok(h.api.isPaintedArtReady('loki'));assert.ok(h.api.isPaintedArtReady('corazon'));
  assert.equal(h.api.isPaintedArtReady('sabo'),false);assert.equal(h.timers.size,0);
});

for(const failure of ['http','bytes','sha','decode'])test(`${failure} failure clears pending, cooldown prevents frame storms, next draw retries`,async()=>{
  let attempts=0;const calls=[];
  const h=harness({fetch:async(url,init)=>{
    attempts++;calls.push({url,init});
    if(attempts===1&&failure==='http')return new Response('',{status:503});
    if(attempts===1&&failure==='bytes')return new Response(new Uint8Array(1));
    if(attempts===1&&failure==='sha'){const bytes=Buffer.from(assets.get('loki'));bytes[100]^=1;return new Response(bytes);}
    return new Response(assets.get('loki'));
  },decode:async()=>{if(attempts===1&&failure==='decode')throw new Error('decode failed');return h.makeBitmap('loki');}});
  h.configure();const first=await h.api.preparePaintedArt(['loki']);assert.equal(first.failed.length,1);
  const view={state:{fighters:[fighter('loki')]}},defs=new Map([['loki',{moves:{lightA:{durations:[1]}}}]]);
  const draw=h.api.createPaintedAttacks(view,defs);
  for(let n=0;n<300;n++)assert.equal(draw.fighter(canvas(),view.state.fighters[0]),false);
  await settle();assert.equal(attempts,1);assert.equal(h.api.isPaintedArtReady('loki'),false);
  h.advance(3000);draw.fighter(canvas(),view.state.fighters[0]);
  const retried=await h.api.preparePaintedArt(['loki']);assert.equal(retried.failed.length,0);assert.equal(attempts,2);
  assert.equal(h.api.isPaintedArtReady('loki'),true);assert.equal(h.timers.size,0);
});

test('12s deadline covers a hanging fetch and body, then permits a bounded retry',async()=>{
  for(const stage of ['fetch','body']){
    let attempts=0,requestSignal;
    const h=harness({fetch:async(url,init)=>{
      attempts++;requestSignal=init.signal;
      if(attempts===1)return stage==='fetch'?new Promise(()=>{}):{ok:true,arrayBuffer:()=>new Promise(()=>{})};
      return new Response(assets.get('loki'));
    }});
    h.configure();const result=h.api.preparePaintedArt(['loki']);await settle();
    h.advance(11999);assert.equal(requestSignal.aborted,false);h.advance(1);
    const failed=await result;assert.match(failed.failed[0].error,/timed out after 12000ms/);assert.equal(requestSignal.aborted,true);
    const cooling=await h.api.preparePaintedArt(['loki']);assert.match(cooling.failed[0].error,/cooling down/);assert.equal(attempts,1);
    h.advance(3000);assert.equal((await h.api.preparePaintedArt(['loki'])).failed.length,0);assert.equal(attempts,2);
  }
});

test('abort settles promptly even if transport ignores signal; reconfigure cannot accept a late bitmap',async()=>{
  const hungSignal=new AbortController(),hung=harness({fetch:()=>new Promise(()=>{})});
  hung.configure({signal:hungSignal.signal});const hungResult=hung.api.preparePaintedArt(['loki']);await settle();
  hungSignal.abort();assert.equal((await hungResult).failed.length,1);assert.equal(hung.timers.size,0);
  let finishDecode;const signal=new AbortController();
  const h=harness({decode:()=>new Promise(resolve=>{finishDecode=resolve;})});h.configure({signal:signal.signal});
  const result=h.api.preparePaintedArt(['loki']);while(!finishDecode)await tick();
  signal.abort();assert.equal((await result).failed.length,1);assert.equal(h.timers.size,0);
  h.configure();const late=h.makeBitmap('old-loki');finishDecode(late);await settle();
  assert.equal(late.closed,true);assert.equal(h.api.isPaintedArtReady('loki'),false);
  finishDecode=undefined;const p=h.api.preparePaintedArt(['loki']);while(!finishDecode)await tick();
  const current=h.makeBitmap('new-loki');finishDecode(current);assert.equal((await p).ready.length,1);
  h.configure();assert.equal(current.closed,true);assert.equal(h.api.isPaintedArtReady('loki'),false);
});

test('aborted-at-configuration never fetches and owned feature base is used inside another iframe URL',async()=>{
  const h=harness(),c=new AbortController();c.abort();h.configure({signal:c.signal});
  assert.equal((await h.api.preparePaintedArt(['loki'])).failed.length,1);assert.equal(h.requests.length,0);
  h.configure({baseUrl:'https://owned.example/release/fighting'});await h.api.preparePaintedArt(['loki']);
  assert.equal(h.requests[0].url,'https://owned.example/release/fighting/attack-art/loki.webp');
});

test('all original draw math is byte-identical except guarded missing-image retry',()=>{
  const normal=s=>s.replace(/\r\n/g,'\n');
  const oldTail=normal(original.slice(original.indexOf('const trajectory =')));
  const newTail=normal(source.slice(source.indexOf('const trajectory =')))
    .replace('for(const fighter of view.state.fighters)requestPaintedArt(fighter.char);','for(const fighter of view.state.fighters)prepare(fighter.char);')
    .replace('    if(!image)requestPaintedArt(f.char);\n','');
  assert.equal(newTail,oldTail);
});

test('old and new canvas operations match every fighter slot, phase, field, projectile and impact',async()=>{
  const h=harness();h.configure();await h.api.preparePaintedArt(ids);
  const oldContext=vm.createContext({bitmaps:h.bitmaps});
  vm.runInContext('const decoded=new Map(bitmaps.map(b=>[b.id,b]));function prepare(){};'+
    original.slice(original.indexOf('const trajectory =')).replace(/export function /g,'function ')+
    '\nglobalThis.create=createPaintedAttacks;',oldContext);
  const slots=['lightA','lightB','lightC','lightUp','crouchLight','airLight','heavy','heavyFwd','heavyBack','heavyUp','airHeavy','crouchHeavy','specialF','specialB','specialU','specialD','airSpecial','throw','throwBack','ultimate','ultimate2'];
  const moves=Object.fromEntries(slots.map(slot=>[slot,{durations:Array(8).fill(3),hits:[{frames:[2,3],box:[-4,12,68,72]},{frames:[5,5],box:[5,7,40,31]}]}]));
  for(const id of ['loki','corazon']){
    const view={state:{fighters:[fighter(id)],projectiles:[{char:id,def:'ultimate',x:3321,y:5678,vx:-88,vy:61,t:13,facing:-1},{char:id,def:'specialB',x:3321,y:5678,vx:0,vy:-4,t:2,facing:1},{char:id,dead:true}]}};
    const defs=new Map([[id,{moves}]]),before=oldContext.create(view,defs),after=h.api.createPaintedAttacks(view,defs);
    for(const slot of slots)for(let frame=0;frame<8;frame++)for(const facing of [-1,1]){
      const a=canvas(),b=canvas(),f={...fighter(id,slot,frame),facing};
      assert.equal(after.fighter(a,f),before.fighter(b,f));assert.deepEqual(a.ops,b.ops);
    }
    const a=canvas(),b=canvas();before.projectiles(a);after.projectiles(b);assert.deepEqual(a.ops,b.ops);
    for(const slot of slots)for(const age of [0,2,5,12]){
      const a=canvas(),b=canvas(),event={id,slot,x:123,y:74,facing:-1};
      assert.equal(after.impact(a,event,age),before.impact(b,event,age));assert.deepEqual(a.ops,b.ops);
    }
  }
});

test('nine real original WebPs decode in Chromium and WebKit without network or generated art',async()=>{
  const require=createRequire(import.meta.url);
  const pw=require(process.env.PW_PATH||'C:/Users/王曜瑋/Documents/Codex/2026-11-29/one-piexel-https-www-one-piexel/work/browser-tools/node_modules/playwright-core');
  const payload=Object.fromEntries([...assets].map(([id,bytes])=>[id,bytes.toString('base64')]));
  for(const name of ['chromium','webkit']){
    const browser=await pw[name].launch({headless:true,...(name==='chromium'?{channel:'chrome'}:{})});
    try{
      const page=await browser.newPage();
      await page.route('https://painted.unit.invalid/',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Painted art local unit fixture</title>'}));
      await page.goto('https://painted.unit.invalid/');
      const result=await page.evaluate(async({payload,source})=>{
        const calls=[];
        const moduleUrl=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
        const api=await import(moduleUrl);URL.revokeObjectURL(moduleUrl);
        api.configurePaintedArt({baseUrl:'https://owned.example/nested/fighting/',fetch:async url=>{
          calls.push(url);const id=new URL(url).pathname.split('/').pop().replace(/\.webp$/,'');
          return new Response(Uint8Array.from(atob(payload[id]),c=>c.charCodeAt(0)));
        }});
        const selected=await api.preparePaintedArt(['loki','corazon','loki']);
        if(selected.failed.length||calls.length!==2||api.isPaintedArtReady('sabo'))throw new Error('selected-only real decode failed');
        const all=await api.preparePaintedArt(Object.keys(payload));
        if(all.failed.length||calls.length!==9)throw new Error('all-nine actual module integrity/decode failed');
        const result=[];
        for(const[id,base64]of Object.entries(payload)){
          const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
          const image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
          const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
          const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
          const pixels=ctx.getImageData(0,0,image.width,image.height).data;
          let visible=0;for(let n=3;n<pixels.length;n+=4)if(pixels[n])visible++;
          result.push({id,width:image.width,height:image.height,visible});image.close();
        }
        const view={state:{fighters:[{char:'loki'},{char:'corazon'}]}};
        const defs=new Map(Object.keys(payload).map(id=>[id,{moves:{lightA:{durations:[3,3,3,3],hits:[{frames:[1,2],box:[0,12,54,58]}]}}}]));
        const art=api.createPaintedAttacks(view,defs);
        for(const id of Object.keys(payload)){
          const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
          const ctx=canvas.getContext('2d');
          if(!art.fighter(ctx,{char:id,move:'lightA',frame:1,frameT:0,x:120*256,y:0,facing:1}))throw new Error(id+' module draw missing');
          if(!ctx.getImageData(0,0,320,180).data.some((value,n)=>n%4===3&&value>0))throw new Error(id+' module drew no visible pixel');
        }
        if(calls.some(url=>!url.startsWith('https://owned.example/nested/fighting/attack-art/')))throw new Error('wrong feature base');
        return result;
      },{payload,source});
      assert.equal(result.length,9);for(const image of result){assert.equal(image.width,640);assert.equal(image.height,640);assert.ok(image.visible>1000,`${name} ${image.id} has rendered pixels`);}
    }finally{await browser.close();}
  }
});
