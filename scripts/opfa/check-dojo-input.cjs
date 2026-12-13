'use strict';
const path = require('node:path');
module.exports = async function checkDojoInput({page,engine,mode,out,events,report,assert}) {
  const panel=page.locator('[data-control-side=p1]');
  const skill=panel.locator('[data-opfa-input=skill]');
  const light=panel.locator('[data-opfa-input=a]');
  const stick=panel.locator('[data-joystick]');
  const feedback=page.locator('#dojo-step');
  const screenshot=name=>page.screenshot({path:path.join(path.dirname(out),engine+'-'+mode+'-'+name+'.png')});
  async function point(el, dx=0) {
    const r=await el.boundingBox();
    assert.ok(r);
    return {x:r.x+r.width*(.5+dx),y:r.y+r.height*.5};
  }
  async function touch(el,type,id,pos) {
    await el.dispatchEvent(type,{pointerType:'touch',pointerId:id,isPrimary:true,bubbles:true,button:0,buttons:type==='pointerup'?0:1,clientX:pos.x,clientY:pos.y});
  }
  const desktop=process.env.OPFA_TEST_DESKTOP==='1';
  async function verifyDeck(){
    const trigger=panel.locator('.move-menu-key'), deck=panel.locator('.opfa-command-list');
    const activate=el=>desktop?el.click():el.tap();
    await page.evaluate(()=>{
      window.deckInputTrace=[];
      for(const type of ['keydown','keyup','pointerdown','pointerup']){
        window.addEventListener(type,e=>window.deckInputTrace.push([Math.round(performance.now()),type,e.code||e.target.closest?.('button')?.textContent]),true);
      }
    });
    await screenshot('hud');
    const startPos=await point(trigger);
    if(desktop){
      await page.mouse.move(startPos.x,startPos.y);
      await page.mouse.down();
    }else await touch(trigger,'pointerdown',42,startPos);
    const slot=deck.locator('[data-slot="4"]');
    const endPos=await point(slot);
    const initial=(report.actions||[]).length;
    if(desktop)await page.mouse.move(endPos.x,endPos.y,{steps:3});
    else await touch(trigger,'pointermove',42,endPos);
    assert.equal(await slot.evaluate(el=>el.classList.contains('move-aim')),true);
    assert.ok(!(report.actions||[]).slice(initial).some(s=>s.includes('ORIGINAL CHORD')));
    await screenshot('deck');
    if(desktop)await page.mouse.up();
    else await touch(trigger,'pointerup',42,endPos);
    async function checkAction(index,slot,state) {
      const deadline=Date.now()+30000;
      do{
        const rows=(report.actions||[]).slice(index);
        if(rows.some(s=>s==='QA ORIGINAL CHORD '+slot) && rows.some(s=>s.includes('QA STATE '+state+' ')))return;
        await page.waitForTimeout(160);
      }while(Date.now()<deadline);
      report.deckInputTrace=await page.evaluate(()=>window.deckInputTrace);
      assert.fail('no native slot '+slot+' and state '+state);
    }
    await checkAction(initial,4,1300);
    await activate(trigger);
    const source=require('../../public/board-fighting/dojo-catalog.json').fighters['opfa-kaku'].moves;
    const observed=[];
    for(let i=0;i<Math.ceil(source.length/6);i++){
      observed.push(...await deck.locator('[data-slot]').evaluateAll(els=>els.map(el=>[Number(el.dataset.slot),el.textContent])));
      if(i+1<Math.ceil(source.length/6))await activate(deck.locator('[data-page="1"]'));
    }
    assert.deepEqual(observed,source);report.deck=observed;
    const waitIdle=Date.now()+35000;
    while(!(report.actions||[]).slice(initial+1).some(s=>s.startsWith('QA STATE 0 ')) && Date.now()<waitIdle)await page.waitForTimeout(200);
    const second=(report.actions||[]).length;
    if(!desktop){
      const backwards=await point(stick,-.44);
      await touch(stick,'pointerdown',24,backwards);
    }
    await activate(deck.locator('[data-slot="15"]'));
    await checkAction(second,15,3000);
    if(!desktop)await touch(stick,'pointerup',24,await point(stick));
    assert.equal(await deck.isHidden(),true);
    report.deckInputTrace=await page.evaluate(()=>window.deckInputTrace);
  }
  if(mode==='training'){
    await verifyDeck();
    if(desktop){
      await page.locator('#return').click();
      await page.waitForTimeout(200);
      assert.deepEqual(events.map(e=>e.type),['ready','match-started','closed']);
      return;
    }
  }
  if(mode==='tutorials') {
    await feedback.waitFor({timeout:60000});
    report.steps=[await feedback.textContent()];
    await screenshot('lesson');
    for(let i=0;i<4;i++){
      const direction=i<2?1:-1,old=report.steps.at(-1);
      for(let attempt=0;attempt<3;attempt++){
        const pos=await point(stick,.42*direction);
        await touch(stick,'pointerdown',2,pos);
        await page.waitForTimeout(700);
        await touch(stick,'pointerup',2,pos);
        // Distinguish separate walks from the source fighter's double-tap dash
        // even on the slower software WebKit backend.
        await page.waitForTimeout(2800);
        if(await feedback.textContent()!==old)break;
      }
      const next=await feedback.textContent();
      assert.notEqual(next,old,'the engine observed the next walk and return to stance');
      report.steps.push(next);
    }
    assert.match(report.steps.at(-1),/完成/);
  } else {
    if(mode==='trials'){
      await feedback.waitFor({timeout:60000});
      report.firstStep=await feedback.textContent();
      assert.match(report.firstStep,/1\//);
      await screenshot('lesson-start');
      await feedback.evaluate(el=>{
        window.dojoObservedSteps=[el.textContent];
        new MutationObserver(()=>{
          if(window.dojoObservedSteps.at(-1)!==el.textContent)window.dojoObservedSteps.push(el.textContent);
        }).observe(el,{childList:true,subtree:true,characterData:true});
      });
    }
    if (mode==='trials'){
      await page.waitForTimeout(2000);
      const forward=await point(stick,.42);
      await touch(stick,'pointerdown',2,forward);
      await page.waitForTimeout(6000);
      await touch(stick,'pointerup',2,forward);
      for(let i=0;i<20;i++){
        const pos=await point(light);
        await touch(light,'pointerdown',7,pos);
        await page.waitForTimeout(120);
        await touch(light,'pointerup',7,pos);
        await page.waitForTimeout(150);
        report.steps=await page.evaluate(()=>window.dojoObservedSteps);
        if(report.steps.some(s=>/2\/6/.test(s)))break;
      }
      assert.ok(report.steps.some(s=>/2\/6/.test(s)),'original hit confirmed the first combo step');
    }
    const start=await point(skill), dest=await point(light);
    const chordCount=()=>(report.actions||[]).filter(v=>/ORIGINAL CHORD/.test(v)).length;
    const before=chordCount();
    const outside={x:page.viewportSize().width/2,y:page.viewportSize().height/2};
    await touch(skill,'pointerdown',12,start);
    await touch(skill,'pointermove',12,outside);
    await touch(skill,'pointerup',12,outside);
    await page.waitForTimeout(400);
    assert.equal(chordCount(),before,'dragging off the buttons cancels without firing');
    await touch(skill,'pointerdown',13,start);
    await touch(skill,'pointermove',13,dest);
    report.preview=await page.locator('#touch-move-hint').textContent();
    assert.match(report.preview,/放開・.+/);
    assert.equal(chordCount(),before,'preview alone must not release the move');
    const hintBox=await page.locator('#touch-move-hint').boundingBox();
    assert.ok(hintBox.height<page.viewportSize().height/5,'move preview must leave fighters visible');
    await screenshot('aim');
    await touch(skill,'pointerup',13,dest);
    if (mode==='training') {
      const deadline=Date.now()+20000;
      while(chordCount()===before && Date.now()<deadline)await page.waitForTimeout(160);
      assert.ok(chordCount()>before,'original engine recognized the shortcut');
    }
  }
  await page.locator('#return').tap();
  for(let i=0;i<30 && !events.some(e=>e.type==='closed');i++)await page.waitForTimeout(100);
  assert.deepEqual(events.map(e=>e.type),['ready','match-started','closed']);
};
