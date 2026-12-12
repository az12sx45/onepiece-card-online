'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const fighting=require('../public/js/board_fighting_event');
const kit=require('../public/board-fighting/installed-content.json');
const fighters=require('../public/board-fighting/roster.json').fighters;
const original=require('../public/board-fighting/opfa-select/roster.json');
const assetDir=path.resolve(__dirname,'../public/board-fighting/opfa-select');

test('the party chooser uses each original fighter for its face, illustration and confirmed pick',()=>{
  const ids=Object.keys(original);
  assert.equal(ids.length,61);
  const players=Array.from({length:4},(_,i)=>({id:String(i+1),userId:i+1,clientId:'source-test-'+i,
    name:'測試',controller:'human',coins:0,inventory:{items:{}}}));
  const game={mode:'foxy-party',partyRoundId:'source-test',seed:'source-test',phase:'main',round:1,currentPlayerIndex:0,players};
  const ctx={partyAuthority:true,canStart:true,isHost:true,providerAvailable:true,controlledPlayerIds:players.map(p=>p.id),fighters,randomInt:()=>0};
  const eventId=fighting.eventIdFor(game);
  const drafting=fighting.apply(game,{type:'start',commandId:'start-test',eventId,partyRoundId:game.partyRoundId,
    providerVersion:kit.version,transport:'online'},ctx).game;
  const tournament=drafting.activeFightingTournament;
  const playerId=fighting.draftCurrent(tournament).playerId;
  for(const id of ids){
    const html=fighting.markup(tournament,{freePartySelection:true,previewCharacter:id,controlledPlayerIds:ctx.controlledPlayerIds});
    assert.match(html,/class="fighting-tournament opfa-casting"/);
    assert.doesNotMatch(html,/\/vendor\/|class="party-face"/);
    const choices=Array.from(html.matchAll(/data-fighting-action="preview-character" data-fighting-character="([^"]+)"/g),m=>m[1]);
    assert.deepEqual(choices,ids);
    for(const kind of ['face','art']){
      const name=id+'-'+kind+'.png';
      assert(html.includes('/board-fighting/opfa-select/'+name));
      assert.equal(createHash('sha256').update(fs.readFileSync(path.join(assetDir,name))).digest('hex'),original[id][kind]);
    }
    const result=fighting.apply(drafting,{type:'pick-character',commandId:'choose-'+id,eventId,expectedRevision:tournament.revision,playerId,character:id},ctx).game;
    assert.equal(fighting.draftEntry(result.activeFightingTournament,playerId).character,id);
  }
});
