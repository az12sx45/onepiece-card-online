import assert from 'node:assert/strict';
import test from 'node:test';
import {describeBout} from '../public/board-fighting/ikemen-match.mjs';

const stages = ['Alubarna', 'Jabura_Room'].map(name => ({
  id: name.toLowerCase(), definition: 'stages/' + name + '.def',
}));
const catalog = {stages, fighters: [
  {id:'east', definition:'chars/East/East.def', stages:[]},
  {id:'kaku', definition:'chars/Kaku/Kaku.def', stages:[stages[1].definition]},
]};
function select(first, second, stageId) {
  return describeBout(catalog, {
    mode:'versusCpu', p1:{character:first, controller:'human'},
    p2:{character:second, controller:'cpu'},
  }, {resultFile:'save/voyage-test/result.txt', stageId}).stage;
}
test('automatic selection follows the first assigned home stage', () => {
  assert.equal(select('kaku','east'), 'jabura_room');
  assert.equal(select('east','kaku'), 'jabura_room');
});
test('two unassigned fighters have a deterministic original stage', () => {
  assert.equal(select('east','east'), 'alubarna');
});
test('practice honors an explicit choice and rejects unavailable stages', () => {
  assert.equal(select('kaku','kaku','alubarna'), 'alubarna');
  assert.throws(() => select('east','east','unlisted'), /stage_selection_required/);
});
