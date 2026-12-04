import test from 'node:test';
import assert from 'node:assert/strict';
import { repeatedLightSteps, lightStepHint } from '../public/board-fighting/combat-links.mjs';

test('one light button can reach all five stages, with each transition condition', () => {
  const fighter = {
    voyageGear: {slots:{lightA:'jab'}},
    moves: {
      lightA:{}, jab:{voyageCancels:[{input:'lightA',hitOnly:true,firstTick:5,to:'follow'}]},
      follow:{voyageFollow:{firstTick:5,inputs:{lightA:'rush'}}},
      rush:{voyageFreeInputs:{lightA:[21,'more']}}, more:{voyageFreeInputs:{lightA:[21,'end']}}, end:{}
    }
  };
  assert.deepEqual(repeatedLightSteps(fighter,{}).map(s=>s.key),['lightA']);
  const steps=repeatedLightSteps(fighter,{voyageGearActive:true});
  assert.deepEqual(steps.map(s=>s.key),['jab','follow','rush','more','end']);
  assert.match(lightStepHint(steps[1],2),/命中.*5 幀/);
  assert.match(lightStepHint(steps[3],4),/第 4 下.*21 幀.*揮空也可接/);
  assert.match(lightStepHint(steps[4],5),/第 5 下/);
});

test('contact and hold are different, loops never imply extra stages', () => {
  const fighter={moves:{
    lightA:{voyageCancels:[{input:'lightA',to:'next',firstTick:8,sourceContactMode:'contactEquals1'}]},
    next:{chain:['lightA']}
  }};
  const steps=repeatedLightSteps(fighter,{});
  assert.equal(steps.length,2);
  assert.match(lightStepHint(steps[1],2),/命中或被擋.*接觸當下/);
  fighter.moves.lightA={voyageHold:{button:16,strong:'next'}};
  assert.equal(repeatedLightSteps(fighter,{}).length,1);
});

test('inactive form, gear and absent targets do not fall back to a different move', () => {
  const fighter={
    voyageForm:{moves:{lightA:'form_start'}},
    moves:{
      form_start:{voyageCancels:[{input:'lightA',to:'extra',baseFormOnly:true}],chain:['lightB']},
      lightA:{voyageCancels:[{input:'lightA',to:'missing',requiresSecondGear:true}],chain:['lightB']},
      lightB:{},extra:{}
    }
  };
  assert.deepEqual(repeatedLightSteps(fighter,{voyageForm:true}).map(s=>s.key),['form_start']);
  assert.deepEqual(repeatedLightSteps(fighter,{}).map(s=>s.key),['lightA']);
});

test('ordinary chain prefers the exact slot and unreachable targets are omitted', () => {
  const fighter={moves:{lightA:{chain:['lightB','lightA']},lightB:{}}};
  assert.equal(repeatedLightSteps(fighter).length,1);
  fighter.moves.lightA={chain:['lightB']};
  assert.deepEqual(repeatedLightSteps(fighter).map(s=>s.key),['lightA','lightB']);
  delete fighter.moves.lightB;
  assert.equal(repeatedLightSteps(fighter).length,1);
});
