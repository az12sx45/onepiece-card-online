import test from 'node:test';
import assert from 'node:assert/strict';
import {shortcut,directionKeys,relativeDirection,movesFor,lessonsFor,lessonGlyph,mobilePowerbarLayout} from '../public/board-fighting/dojo-controls.mjs';
import catalog from '../public/board-fighting/dojo-catalog.json' with {type:'json'};

test('neutral drag targets send an existing character command, including its exact attack mask',()=>{
  assert.equal(Object.keys(catalog.fighters).length,61);
  for(const id of Object.keys(catalog.fighters)){
    const moves=movesFor(id), choices=[];
    for(const button of ['KeyU','KeyI','KeyO']){
      const action=shortcut(moves,button,[],[],1);
      if(!action)continue;
      const mask=['KeyU','KeyI','KeyO'].reduce((s,k,i)=>s+(action.attacks.includes(k)?2**i:0),0);
      assert.ok(moves.some(([slot,name])=>slot===action.slot&&name===action.name));
      assert.equal(mask*10+relativeDirection(action.keys,1),action.slot);
      choices.push(action.slot);
    }
    assert.equal(new Set(choices).size,Math.min(3,choices.length),id);
  }
});
test('explicit stick and multi-key intent are preserved on both sides',()=>{
  const moves=movesFor('opfa-kaku');
  for(const facing of [-1,1]){
    for(const [slot] of moves){
      const keys=directionKeys(slot%10,facing), mask=Math.floor(slot/10);
      const attackers=['KeyU','KeyI','KeyO'].filter((_,i)=>mask&(1<<i));
      const result=shortcut(moves,attackers.at(-1)||'KeyP',attackers.slice(0,-1),keys,facing);
      assert.equal(result.slot,slot);
    }
    assert.equal(shortcut(moves,'KeyI',[],directionKeys(1,facing),facing),null);
    assert.equal(shortcut(moves,'KeyJ',[],[],facing),null);
  }
});
test('selectable lessons and trials retain original per-step checks',()=>{
  assert.equal(lessonGlyph('_QCB^Aa'),'下→後下→後 普攻');
  assert.equal(lessonGlyph('_Dd^Bb'),'下 重擊');
  const walking=lessonsFor('opfa-kaku','tutorials')[0];
  assert.equal(walking.title,'行走');
  assert.equal(walking.steps.length,4);
  assert.deepEqual(walking.steps[0].stateno,[20,0]);
  assert.ok(lessonsFor('opfa-kaku','trials')[0].steps.length>1);
  for(const c of catalog.lessons)for(const s of c.steps)assert.ok(s.stateno.length);
});
test('move both power meters equally, preserving counter offsets and the clock compass',()=>{
  const sample='[LifeBar]\np1.pos = 15,-100\n[Powerbar]\np1.pos = 15,-100\np1.bg0.anim = 250\np1.counter.offset = 60,780\np2.pos = 130,-100\np2.counter.offset = 1100,780\n[Face]\np2.pos = 130,-100\n';
  const layout=mobilePowerbarLayout(sample);
  assert.ok(layout.includes('[LifeBar]\np1.pos = 15,-100'));
  assert.ok(layout.includes('[Face]\np2.pos = 130,-100'));
  assert.ok(layout.includes('p1.pos = 15,-575'));
  assert.ok(layout.includes('p2.pos = 130,-575'));
  assert.ok(layout.includes('p1.bg0.offset = 0,475'));
  assert.ok(layout.includes('p2.counter.offset = 1100,780'));
  assert.throws(()=>mobilePowerbarLayout('[Powerbar]\np1.pos = 0,0\n'),/unknown_powerbar/);
});
