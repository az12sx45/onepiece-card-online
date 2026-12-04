// Real HTTPS loopback gateway and browser navigation. No Playwright route or
// network interception: original immutable asset bytes travel over HTTP/TLS.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https');
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const [repo,frozen,r4,base,output]=process.argv.slice(2),pw=require(process.env.PW_PATH);
const qa=path.dirname(output);fs.mkdirSync(qa,{recursive:true});
const cert=path.join(qa,'localhost-cert.pem'),key=path.join(qa,'localhost-key.pem');
if(!fs.existsSync(cert)){
 const p=spawnSync('C:/Program Files/Git/usr/bin/openssl.exe',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{encoding:'utf8'});
 assert.equal(p.status,0,p.stderr);
}
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const packs=new Map([r4,base].map(p=>[json(path.join(p,'pack-config.json')).pack,p]));
const mime=p=>p.endsWith('.json')?'application/json':p.endsWith('.html')?'text/html':/\.m?js$/.test(p)?'application/javascript':p.endsWith('.png')?'image/png':p.endsWith('.ogg')?'audio/ogg':p.endsWith('.m4a')?'audio/mp4':'application/octet-stream';
const runs=new Map(),delayed=[],delayMs=Number(process.env.IMAGE_DELAY_MS||180),limit=2;let active=0;
function drain(){while(active<limit&&delayed.length){active++;const job=delayed.shift();setTimeout(()=>{job();active--;drain()},delayMs)}}
function runFor(req){const id=req.headers['x-qa-run']||'unknown';if(!runs.has(id))runs.set(id,{id,images:[],all:[],active:0,maxActive:0});return runs.get(id)}
async function provider(folder){
 const service=require(path.join(folder,'server/board-fighting-provider.js')).createProvider({restoreOriginal:true,painted:true,opfa:true,allowLocalTest:true,localFilesRoot:path.join(r4,'files')});
 const value=await service.resolveProvider();assert(value.available);return value;
}
const providers={};
let origin;
const server=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},async(req,res)=>{
 const stats=runFor(req),start=performance.now(),url=new URL(req.url,origin),variant=req.headers['x-qa-variant']||'candidate';
 stats.all.push({path:url.pathname,at:start});res.setHeader('Cache-Control','no-store');res.setHeader('Access-Control-Allow-Origin','*');
 if(url.pathname==='/api/board-fighting/provider'){
  const value=structuredClone(providers[variant]);value.entry=value.entry.replace('https://onepiece-card-online.onrender.com',origin);
  for(const key of Object.keys(value.modules))value.modules[key]=value.modules[key].replace('https://onepiece-card-online.onrender.com',origin);
  res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(value));
 }
 let file;
 if(url.pathname.startsWith('/board-fighting/vendor/')){
  const relative=url.pathname.slice('/board-fighting/vendor/'.length),slash=relative.indexOf('/'),pack=packs.get(relative.slice(0,slash));
  const asset=relative.slice(slash+1);if(pack)file=path.join(pack,asset==='manifest.json'?'':'files',asset);
 }else if(url.pathname.startsWith('/board-fighting/'))file=path.join(variant==='baseline'?frozen:repo,'public',url.pathname.slice(1));
 if(!file||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end('not found')}
 const send=()=>{if(res.destroyed)return;res.setHeader('Content-Type',mime(file));res.end(fs.readFileSync(file));};
 if(file.endsWith('.png')){
  stats.active++;stats.maxActive=Math.max(stats.maxActive,stats.active);const row={path:url.pathname,at:start};stats.images.push(row);
  delayed.push(()=>{row.finished=performance.now();stats.active--;send()});drain();
 }else send();
});
async function run(browserName,variant,historic=false){
 const id=browserName+'-'+variant+(historic?'-'+historic:''),browser=await pw[browserName].launch({headless:true});
 const selected=browserName==='webkit'&&!historic?'opfa-boahancock':'opfa-luffy-v2';
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:852,height:393},hasTouch:true,isMobile:true,extraHTTPHeaders:{'X-QA-Variant':variant,'X-QA-Run':id}});
 const page=await context.newPage(),errors=[],failed=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push({url:r.url(),error:r.failure()?.errorText}));
 await page.addInitScript(({historic,version,selected})=>{
  window.qaEvents=[];let adapter;
  Object.defineProperty(window,'__PO_ONE_PIEXEL__',{configurable:true,get:()=>adapter,set(value){adapter=value;if(value?.captureApp){const capture=value.captureApp;value.captureApp=app=>{window.qaApp=app;window.qaCapturedAt=performance.now();return capture(app)}}}});
  window.POFightingHost={protocol:1,request:{protocol:1,eventId:historic?'tournament:saved':'practice:lazy-http',matchId:'lazy-http',nonce:'lazy-http-20261204',mode:'versusCpu',role:'host',...(historic?{providerVersion:version}:{}),
    p1:{playerId:'qa1',name:'玩家',controller:'human',...(historic?{character:selected}:{})},p2:{playerId:'qa2',name:'陪練',controller:'cpu',...(historic?{character:'luffy'}:{})}},postMessage:event=>qaEvents.push(event)};
 },{historic,selected,version:providers.candidate.version.slice(0,-8)+({c17:'c17c9ee6',db5:'db5ae03b','9beb':'9beb5144','43bb':'43bbcc81'}[historic])});
 const started=performance.now();await page.goto(origin+'/board-fighting/index.html');await page.locator('#begin').tap({timeout:20000});
 await page.waitForFunction(()=>!!window.qaApp,null,{timeout:43000});
 const bootMs=performance.now()-started,stats=runs.get(id),imageRequestsAtCapture=stats.images.length;
 let identity=await page.evaluate(()=>({events:qaEvents,importMap:JSON.parse(document.querySelector('script[type="importmap"]').textContent),captureAt:qaCapturedAt}));
 assert.equal(Object.keys(identity.importMap.imports).length,26);
 assert(stats.all.filter(r=>r.path.endsWith('.js')&&r.path.includes('/vendor/')).every((r,i,a)=>a.findIndex(x=>x.path===r.path)===i),'duplicate module GET');
 if(historic)await page.waitForFunction(()=>qaApp.current?.state?.phase==='fight',null,{timeout:20000});
 else{
  await page.locator('#practice-picker[data-step="0"]:visible').waitFor();
  for(const[step,id]of [[0,selected],[1,'luffy']]){
   const picker=page.locator('#practice-picker[data-step="'+step+'"]:visible'),choices=picker.locator('.practice-roster button');
   const index=await choices.evaluateAll((buttons,id)=>buttons.findIndex(b=>b.querySelector('img')&& (b.querySelector('img').dataset.src||b.querySelector('img').src).endsWith('/'+id+'-face.png')),id);assert(index>=0);
   const nav=picker.locator('.practice-pages'),from=Number(await nav.getAttribute('data-page')),to=Math.floor(index/8);
   for(let k=0;k<Math.abs(to-from);k++)await nav.locator('[data-delta="'+Math.sign(to-from)+'"]').tap();
   await choices.nth(index).tap();await picker.locator('.picker-confirm').tap();
  }
  await page.waitForFunction(()=>qaApp.current?.state?.phase==='fight',null,{timeout:20000});
 }
 const verified=await page.evaluate(()=>({characters:qaApp.current.state.fighters.map(f=>f.char),phase:qaApp.current.state.phase,errors:qaEvents.filter(e=>e.type==='error'),ready:qaEvents.filter(e=>e.type==='ready')}));
 assert.deepEqual(verified.characters,[selected,'luffy']);assert.equal(verified.errors.length,0);assert.equal(verified.ready.length,1);
 if(historic)assert(verified.ready[0].data.providerVersion.endsWith({c17:'c17c9ee6',db5:'db5ae03b','9beb':'9beb5144','43bb':'43bbcc81'}[historic]));
 let selectedImages=null,completedIdentity=null;
 if(variant==='candidate'){
  selectedImages=await page.evaluate(async id=>{
   const map=JSON.parse(document.querySelector('script[type="importmap"]').textContent),url=Object.keys(map.imports).find(k=>k.endsWith('/sprites-DmqNRs57.js'));
   const sprites=(await import(url)).m;
   const roles=['face','portrait','art','cutin','cutin2'];
   const before=Object.fromEntries(roles.map(role=>[role,!!sprites.artOf(id,role)]));
   // artOf is the original UI role accessor. Its first call queues this role;
   // allow the real HTTPS request to finish, then verify later paints see it.
   const deadline=performance.now()+5000;
   while(!roles.every(role=>sprites.artOf(id,role))&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,25));
   return{before,after:Object.fromEntries(['face','portrait','art','cutin','cutin2'].map(role=>{const image=sprites.artOf(id,role);return[role,{ready:!!image,width:image?.width??0,height:image?.height??0}]})),sheetReady:sprites.sheetReady(id)};
  },selected);
  assert(selectedImages.sheetReady);for(const[role,image]of Object.entries(selectedImages.after))assert(image.ready&&image.width>0&&image.height>0,'blank selected '+selected+'/'+role);
  if(historic){
   // Saved tournaments are real matches. Practice is training and has no KO
   // result, so this fixture is deliberately limited to the historic matches.
   await page.evaluate(()=>{qaApp.current.cpu[1]=null;});
   await page.waitForFunction(()=>qaApp.current.state.fighters.every(f=>f.y===0&&['idle','walk','crouch','land'].includes(f.mode)),null,{timeout:5000});
   await page.evaluate(()=>{const s=qaApp.current.state; s.roundsToWin=1;s.fighters[0].x=150*256;s.fighters[1].x=175*256;s.fighters[1].health=1;});
   await page.keyboard.down('c');await page.waitForTimeout(130);await page.keyboard.up('c');
   await page.waitForFunction(()=>qaEvents.some(e=>e.type==='match-result'),null,{timeout:12000});
  }
  completedIdentity=await page.evaluate(()=>qaEvents.filter(e=>['ready','match-started','match-result'].includes(e.type)).map(e=>({type:e.type,eventId:e.eventId,matchId:e.matchId,nonce:e.nonce,providerVersion:e.data.providerVersion})));
  const expected=verified.ready[0].data.providerVersion;
  assert.deepEqual(completedIdentity.map(e=>e.type),historic?['ready','match-started','match-result']:['ready','match-started']);
  assert(completedIdentity.every(e=>e.providerVersion===expected&&e.matchId==='lazy-http'&&e.nonce==='lazy-http-20261204'));
 }
 assert.equal(errors.length,0,errors.join('\n'));
 const screenshot=path.join(qa,id+'.png');await page.screenshot({path:screenshot});
 const row={id,browser:browserName,variant,historic,bootMs,imageRequestsAtCapture,imageRequestsAfterFight:stats.images.length,maxOutstandingImages:stats.maxActive,
   originalAssetDelivery:'Real loopback HTTPS GET, original immutable PNG/module bytes; image latency '+delayMs+'ms, server concurrency '+limit+', no Playwright routes.',
   identity:verified,selected,selectedImages,completedIdentity,resultFixture:historic?'one-round opponent health1, staged distance; real input/attack/result callbacks':null,screenshot,errors,failedRequests:failed};
 await browser.close();return row;
}
(async()=>{
 providers.candidate=await provider(repo);providers.baseline=await provider(frozen);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='https://127.0.0.1:'+server.address().port;
 const outputData={status:'RUNNING',gateway:{origin,imageDelayMs:delayMs,imageConcurrency:limit},cases:[]};
 for(const[variant,browser,historic]of [['baseline','chromium',false],['candidate','chromium',false],['candidate','webkit',false],['candidate','webkit','db5'],['candidate','webkit','c17'],['candidate','webkit','9beb'],['candidate','webkit','43bb']]){
  const row=await run(browser,variant,historic);outputData.cases.push(row);fs.writeFileSync(output,JSON.stringify(outputData,null,2)+'\n');console.log(JSON.stringify({id:row.id,bootMs:row.bootMs,imageRequestsAtCapture:row.imageRequestsAtCapture}));
 }
 const baselineRow=outputData.cases[0];assert(baselineRow.imageRequestsAtCapture>0);
 for(const row of outputData.cases.slice(1)){const urls=runs.get(row.id).all.map(r=>r.path);assert(!urls.some(p=>p.includes('menu-atlas-')),'unnecessary atlas '+row.id);assert(!urls.some(p=>p.endsWith('.webp')),'unused painted art '+row.id);}
 for(const row of outputData.cases.slice(1))assert(row.imageRequestsAtCapture<30,row.id+' eager images');
 outputData.bootstrapBytes={baseline:fs.statSync(path.join(frozen,'public/board-fighting/bootstrap.bundle.js')).size,candidate:fs.statSync(path.join(repo,'public/board-fighting/bootstrap.bundle.js')).size};assert(outputData.bootstrapBytes.candidate<outputData.bootstrapBytes.baseline/10);
 outputData.status='PASS_REAL_HTTP_COLD_BOOT_SELECTED_CARDS_AND_HISTORIC_IDENTITIES';outputData.assetRequests=Object.fromEntries([...runs].map(([id,s])=>[id,s.all]));
 fs.writeFileSync(output,JSON.stringify(outputData,null,2)+'\n');server.close();console.log(outputData.status);
})().catch(error=>{console.error(error.stack);server.close();process.exitCode=1;});
