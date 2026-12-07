'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fighting = require('../public/js/board_fighting_event');
const {fighters} = require('../public/board-fighting/roster.json');
const {build} = require('../public/board-fighting/viewer-build.json');
const designs = require('../scripts/opfa/signature-finisher-designs.json');

function draft(version) {
  const players = Array.from({length:4}, (_,i) => ({id:String(i+1), name:'玩家'+(i+1), userId:i+1}));
  const game = {mode:'foxy-party', partyProtocol:2, partyRoundId:'guide-01', phase:'main', players, round:1, currentPlayerIndex:0};
  return fighting.create(game, {partyRoundId:game.partyRoundId, providerVersion:version}, {fighters, partyAuthority:true, randomInt:()=>0});
}

test('each added finisher is listed with its ground input, cost and effect on the pre-match selection screen', () => {
  const t = draft('one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.' + build.slice(0,8));
  const before = JSON.stringify(t);
  for (const {id,name,cost,description} of designs) {
    const html = fighting.markup(t, {freePartySelection:true, showGuide:true, previewCharacter:id});
    assert.ok(html.includes('<tbody><tr><td>'+name+'</td><td>地面下＋必殺（S＋P＋U），'+(cost/100)+' 格氣。'+description+'</td></tr>'), id);
  }
  assert.equal(JSON.stringify(t), before);
});

test('a previously locked tournament keeps its original guide when resumed', () => {
  for (const suffix of ['3060b478','d18b5ab1','bb442d9a']) {
    const t = draft('one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.' + suffix);
    t.draft.fighters = fighting.catalog(fighters);
    for (const {id} of designs) {
      const html = fighting.markup(t, {freePartySelection:true, showGuide:true, previewCharacter:id});
      assert.ok(html.includes('招式表'), id);
      assert.ok(html.includes('鍵盤預設 C 普攻'), id);
      assert.ok(!html.includes('地面下＋必殺（鍵盤 S＋G）'), id);
    }
  }
});
