'use strict';
// Run against a published-sized, preinstalled store with real engine output.
// iOS bootstrap is supplied by the host project. The bridge receiver is a test double.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const {openDeviceAssets} = require('./device-asset-reader.cjs');
const [store,pin,engine,nativeHeader,out,mode='tournament'] = process.argv.slice(2);
const origin = 'https://onepiece-card-online.onrender.com';
const events = [], failures = [], pageErrors = [];
const report = {engine,manifest:pin,offline:true,events,failures,pageErrors,requests:0,rangeReads:0,localBytes:0};
async function run() {
  const assets = await openDeviceAssets(store,pin);
  let serve = req => assets.respond(req);
  if (process.env.OPFA_HOST_READER) {
    const raw = await fs.readFile(path.join(store,'manifests',pin+'.json'));
    const host = await require(process.env.OPFA_HOST_READER).openOfflinePack(raw,pin,store);
    serve = req => {
      const url = new URL(req.url);
      if (url.origin !== origin) return new Response(null,{status:404});
      return host.serve(req.method,url.pathname+url.search,req.headers);
    };
    report.publisherReader = true;
  }
  const request = {protocol:1,eventId:'foxy:offline:29',matchId:'foxy:offline:29:r1:m1',
    nonce:crypto.randomUUID(),providerVersion:assets.manifest.providerVersion,
    role:'host',mode:'versusCpu',roomCode:null,
    p1:{playerId:'cpu-3',name:'競技 CPU 3',controller:'cpu',character:'opfa-chopper'},
    p2:{playerId:'1',name:'船長',controller:'human',character:'opfa-kalifa'}};
  const expected = mode==='practice' ? ['opfa-kaku','opfa-donkrieg'] : [request.p1.character,request.p2.character];
  if (mode==='practice') {
    request.eventId='practice:offline'; request.matchId='practice:offline:1';
    request.p1={playerId:'1',name:'船長',controller:'human'};
    request.p2={playerId:'cpu-3',name:'競技 CPU 3',controller:'cpu'};
  }
  const bootstrap = (await fs.readFile(nativeHeader,'utf8')).split('R"POJS(')[1]
    .split(')POJS"')[0].replace('__PO_FIGHTING_REQUEST__',JSON.stringify(request));
  const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await playwright[engine].launch();
  const start = Date.now();
  let pulse, local;
  try {
    const nativeOrigin = process.env.OPFA_TEST_GODOT_ORIGIN;
    if (nativeOrigin || process.env.OPFA_TEST_LOOPBACK === '1') {
      if (nativeOrigin) {
        const url = new URL(nativeOrigin);
        if (url.origin !== nativeOrigin || url.hostname !== '127.0.0.1' || url.protocol !== 'http:' || !url.port)
          throw new Error('Expected a bound loopback test origin');
        local = {origin:nativeOrigin,path:'/board-fighting/index.html'};
      } else {
        local = await require('./check-loopback-server.cjs').openTestServer(assets,report);
      }
      report.transport = nativeOrigin ? 'iOS candidate Godot loopback HTTP and document-start script in Windows browser' :
        'real loopback HTTP, WebKit bridge test double';
      report.blockedNetworkRequests = [];
      report.offline = false;
    }
    const ctx = await browser.newContext({offline:!local,serviceWorkers:'block',viewport:{width:852,height:393},
      hasTouch:true,isMobile:true});
    await ctx.route('**/*',async route => {
      const r = route.request();
      if (local) {
        if (new URL(r.url()).origin === local.origin) return route.continue();
        report.blockedNetworkRequests.push(r.url());
        return route.abort();
      }
      try {
        const response = await serve(new Request(r.url(),{method:r.method(),headers:r.headers()}));
        if (!response.ok) throw new Error(r.method() + ' ' + r.url() + ': ' + response.status);
        const headers = Object.fromEntries(response.headers);
        const data = response.body ? Buffer.from(await response.arrayBuffer()) : undefined;
        report.requests++;
        if (response.status === 206) report.rangeReads++;
        report.localBytes += data?.length || 0;
        await route.fulfill({status:response.status,headers,body:data});
      } catch (e) {
        failures.push(String(e.message));
        await route.abort().catch(()=>{});
      }
    });
    const page = await ctx.newPage();
    if (nativeOrigin) page.on('response',async response=>{
      try {
        if (new URL(response.url()).origin !== nativeOrigin) return;
        report.requests++;
        if (response.status() === 206) report.rangeReads++;
        if (!response.ok()) failures.push(response.status()+' '+response.url());
        if (response.request().method() !== 'HEAD')
          report.localBytes += Number((await response.allHeaders())['content-length'] || 0);
      } catch (e) { failures.push(e.message); }
    });
    page.on('pageerror',e => pageErrors.push(e.message));
    report.consoleTail = [];
    page.on('console',m=>{
      report.consoleTail.push(m.text().slice(0,240));
      if (report.consoleTail.length > 24) report.consoleTail.shift();
    });
    page.on('requestfailed',r=>failures.push(r.url() + ' ' + r.failure()?.errorText));
    pulse = setInterval(async()=>{
      const state = await page.evaluate(()=>({phase:document.body.dataset.fightingPhase,
        text:document.querySelector('#status-text')?.textContent, lazy:window.__fsLazyStats})).catch(()=>null);
      console.log(JSON.stringify({elapsed:Date.now()-start,requests:report.requests,state,latest:report.consoleTail.slice(-2)}));
    },10000);
    await page.exposeFunction('recordNative',text=>{
      const event = JSON.parse(text);
      assert.equal(event.nonce,request.nonce);
      assert.equal(event.eventId,request.eventId);
      assert.equal(event.matchId,request.matchId);
      events.push({type:event.type,data:event.data,ms:Date.now()-start});
    });
    if (nativeOrigin) {
      if (bootstrap.split('__PO_FIGHTING_ORIGIN__').length!==2) throw new Error('Expected local-capable iOS document-start script');
      const script = bootstrap.replace('__PO_FIGHTING_ORIGIN__',JSON.stringify(nativeOrigin));
      await page.addInitScript({content:'window.webkit={messageHandlers:{poFighting:{postMessage:s=>window.recordNative(s)}}};\n'+script});
    } else if (local) {
      await page.addInitScript(({request,origin,path})=>{
        if (window.top === window && location.origin===origin && location.pathname===path)
          window.POFightingHost={protocol:1,request,postMessage:m=>window.recordNative(JSON.stringify(m))};
      },{request,origin:local.origin,path:local.path});
    } else {
      await page.addInitScript({content:'window.webkit={messageHandlers:{poFighting:{postMessage:s=>window.recordNative(s)}}};\n'+bootstrap});
    }
    await page.goto(local ? local.origin+local.path : origin+'/board-fighting/index.html',{waitUntil:'domcontentloaded'});
    if (local) {
      report.secureContext = await page.evaluate(()=>isSecureContext && typeof crypto.subtle?.digest==='function');
      assert.ok(report.secureContext);
      if (process.env.OPFA_TEST_SIGNED_CATALOG_B === '1') {
        report.signedCatalogView = await page.evaluate(async()=>{
          const image = new Image();
          image.src = new URL('revised-menu/qa-background.png',location.href).href;
          await image.decode();
          return {catalog:document.querySelector('meta[name="opfa-device-fixture"]')?.content,width:image.naturalWidth};
        });
        assert.equal(report.signedCatalogView.catalog,'signed-B');
        assert.ok(report.signedCatalogView.width > 0);
      }
    }
    await page.locator('#begin').tap();
    if (mode==='practice') {
      const pages = page.locator('.practice-pages'), cards = page.locator('[data-fighter-id]');
      await cards.first().waitFor();
      const ids=[];
      for(let i=0;i<8;i++) {
        ids.push(...await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.fighterId)));
        await cards.locator('img').evaluateAll(nodes=>Promise.all(nodes.map(n=>n.decode())));
        if(i<7) await pages.locator('[data-delta="1"]').tap();
      }
      assert.equal(new Set(ids).size,61);
      assert.ok(ids.every(id=>id.startsWith('opfa-')));
      report.selectorFighters=ids.length;
      for(const id of expected) {
        const goal=Math.floor(ids.indexOf(id)/8);
        const current=Number((await pages.locator('output').textContent()).split('/')[0])-1;
        for(let i=0;i<Math.abs(current-goal);i++)
          await pages.locator(goal<current?'[data-delta="-1"]':'[data-delta="1"]').tap();
        await page.locator('[data-fighter-id="'+id+'"]').tap();
        await page.locator('.picker-hero img').evaluate(img=>img.decode());
        await page.locator('.picker-confirm').tap();
      }
    }
    await page.waitForFunction(()=>document.body.dataset.fightingPhase==='fight',null,{timeout:180000});
    const button = page.locator('[data-control-side=p1] [data-opfa-input=a]');
    if (engine === 'webkit') await button.tap(); else await page.keyboard.press('u');
    // The original round timer counts game frames. A software renderer can take
    // longer than wall-clock match time even while the fighters are advancing.
    const deadline=Date.now()+12*60*1000;
    while (Date.now()<deadline && !events.some(e=>['error','match-result'].includes(e.type)))
      await page.waitForTimeout(1000);
    const result = events.find(e=>e.type==='match-result');
    assert.ok(result,'engine produced a result');
    assert.deepEqual([result.data.p1Character,result.data.p2Character],expected);
    assert.ok([0,1,2].includes(result.data.winnerSide));
    await page.locator('#return').tap();
    for(let n=0;n<30 && !events.some(e=>e.type==='closed');n++) await page.waitForTimeout(100);
    assert.deepEqual(events.map(e=>e.type),['ready','match-started','match-result','closed']);
    assert.equal(failures.length,0,failures.join('\n'));
    assert.equal(pageErrors.length,0,pageErrors.join('\n'));
    assert.ok(report.rangeReads>0);
    if (local) assert.deepEqual(report.blockedNetworkRequests,[]);
    report.ok=true;
  } finally { clearInterval(pulse); await browser.close(); await local?.close?.(); }
}
run().catch(e=>{ report.ok=false;report.error=e.message;process.exitCode=1; })
  .finally(async()=>{await fs.writeFile(path.resolve(out),JSON.stringify(report,null,2));console.log(JSON.stringify(report));});
