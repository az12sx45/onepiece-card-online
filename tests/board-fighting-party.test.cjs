'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('../public/js/board_fighting_event');
const fighters=require('../public/board-fighting/roster.json').fighters;
const archivedFighters=require('../public/board-fighting/historic-roster.json').fighters;
let serial=0;
const clone=v=>JSON.parse(JSON.stringify(v));
const world=()=>({mode:'foxy-party',partyRoundId:'party-fixture-1',seed:'party-fixture-1',phase:'main',round:1,currentPlayerIndex:0,players:[{id:'1',userId:1,clientId:'fixture-host',name:'船長',coins:0,inventory:{items:{}},location:null}]});
const ctx=g=>({partyAuthority:true,canStart:true,canResume:true,isHost:true,providerAvailable:true,controlledPlayerIds:g.players.map(p=>p.id),fighters,randomInt:max=>(++serial)%max,quickCpuAuthority:'server'});
const start=(g,extra={},c=ctx(g))=>F.apply(g,{type:'start',commandId:'party-start-'+(++serial),eventId:F.eventIdFor(g),partyRoundId:g.partyRoundId,providerVersion:'fixture-version',transport:'online',...extra},c).game;
function act(g,type,extra={}){const t=g.activeFightingTournament;return F.apply(g,{type,commandId:'party-cmd-'+(++serial),eventId:t.eventId,expectedRevision:t.revision,...extra},ctx(g)).game;}
function draft(g){while(g.activeFightingTournament.status==='drafting'){const p=F.draftCurrent(g.activeFightingTournament).playerId;g=act(g,'draw',{playerId:p});g=act(g,'lock',{playerId:p});}return g;}
function complete(g){const m=F.currentMatch(g.activeFightingTournament);for(const p of F.readyPlayers(g.activeFightingTournament,m))g=act(g,'ready',{playerId:p,matchId:m.id,attempt:m.attempt});for(const p of F.requiredReporters(g.activeFightingTournament,m)){const nonce='fixture-native-'+(++serial);g=act(g,'opened',{playerId:p,matchId:m.id,attempt:m.attempt,nonce,providerVersion:'fixture-version'});g=act(g,'result',{playerId:p,matchId:m.id,attempt:m.attempt,nonce,providerVersion:'fixture-version',winnerSide:0,p1Character:F.draftEntry(g.activeFightingTournament,m.p1).character,p2Character:F.draftEntry(g.activeFightingTournament,m.p2).character,stage:'fixture-stage'});}return g;}
test('party start requires server authority and its exact current round, never a sea tile',()=>{
 const g=world(),before=clone(g),t=start(g).activeFightingTournament;
 assert.equal(t.source.kind,'party');assert.equal(t.eventId,'fighting-party:party-fixture-1');assert.equal(t.participants.length,4);assert.equal(t.briefingPending,undefined);assert.equal(t.competitionChoice,undefined);
 assert.throws(()=>start(g,{}, {...ctx(g),partyAuthority:false}),/fighting_invalid_party/);
 for(const bad of [{partyRoundId:'stale-round'},{tileId:'fake-sea'},{briefingVersion:2}])assert.throws(()=>start(g,bad),/fighting_invalid_party/);
 assert.deepEqual(g,before);assert.deepEqual(F.normalize(t,start(g)),t);
});
test('party grants at most three free rerolls and never touches the voyage wallet or inventory',()=>{
 let g=start(world());const pid=F.draftCurrent(g.activeFightingTournament).playerId;
 g=act(g,'draw',{playerId:pid});for(let i=0;i<3;i++)g=act(g,'reroll',{playerId:pid});
 assert.throws(()=>act(g,'reroll',{playerId:pid}),/fighting_cannot_reroll/);
 assert.equal(g.players[0].coins,0);assert.deepEqual(g.players[0].inventory,{items:{}});
 const html=F.markup(g.activeFightingTournament,{controlledPlayerIds:['1'],playerCoins:{'1':0},canResume:true});
 assert.match(html,/免費重抽/);assert.doesNotMatch(html,/花 200|進化素材寶箱|持有 0 貝里/);
});
test('four actual reducer bouts rank all seats with no rewards and no turn advance',()=>{
 const before=world();let g=draft(start(before));for(let i=0;i<4;i++)g=complete(g);
 const t=g.activeFightingTournament;assert.equal(t.status,'ranking');assert.deepEqual(F.standings(t).map(p=>p.rank),[1,2,3,4]);assert.deepEqual(t.rewards,[]);assert.deepEqual(g.players,before.players);assert.equal(g.round,1);
 const html=F.markup(t,{controlledPlayerIds:['1'],canResume:true});assert.match(html,/返回派對等待室/);assert.doesNotMatch(html,/進化素材寶箱|<th>獎勵/);
 g=act(g,'resume',{playerId:t.source.playerId});assert.equal(g.activeFightingTournament.status,'resuming');assert.deepEqual(g.players,before.players);
});
test('party marker cannot be introduced into a voyage or reused across new rounds',()=>{
 const g=start(world()),t=clone(g.activeFightingTournament);
 assert.throws(()=>F.normalize(t,{...g,mode:'voyage'}),/fighting_invalid_party/);
 assert.throws(()=>F.normalize(t,{...g,partyRoundId:'party-fixture-2'}),/fighting_invalid_party/);
 delete t.source.kind;assert.throws(()=>F.normalize(t,g),/fighting_invalid_party/);
});

test('a 5–8 seat party supports explicit character picks and plays through qualifiers and placement',()=>{
 for(const count of [5,6,7,8]){
  const g=world();
  while(g.players.length<count){
   const id=String(g.players.length+1);
   g.players.push({...g.players[0],id,userId:Number(id),name:'船員'+id,clientId:'party-'+id});
  }
  let current=start(g);
  assert.match(F.markup(current.activeFightingTournament,{freePartySelection:true,controlledPlayerIds:g.players.map(p=>p.id)}),/pick-character/);
  while(current.activeFightingTournament.status==='drafting'){
   const t=current.activeFightingTournament,entry=F.draftCurrent(t);
   const character=t.draft.fighters.find(f=>!t.draft.entries.some(e=>e.character===f.id)).id;
   assert.throws(()=>act(current,'pick-character',{playerId:entry.playerId,character:'missing-fighter'}),/fighting_invalid_character/);
   current=act(current,'pick-character',{playerId:entry.playerId,character});
  }
  assert.equal(current.activeFightingTournament.rounds[0].bye.length,8-count);
  for(let i=0;i<count;i++)current=complete(current);
  assert.equal(current.activeFightingTournament.status,'ranking');
  const ranks=F.standings(current.activeFightingTournament).map(r=>r.rank).sort((a,b)=>a-b);
  assert.deepEqual(ranks,[1,2,3,4,...Array(count-4).fill(5)]);
  assert.deepEqual(current.players,g.players);
 }
});

test('preview and move list cover the available roster without locking a fighter',()=>{
  const game=world();
  for(let i=2;i<=4;i++) game.players.push({...game.players[0],id:String(i),userId:i,clientId:'party-'+i});
  const t=start(game).activeFightingTournament;
  const before=clone(t);
  const options={freePartySelection:true,controlledPlayerIds:game.players.map(p=>p.id)};
  for(const [i,fighter] of t.draft.fighters.entries()){
    const focus={...options,selectionPage:Math.floor(i/6),previewCharacter:fighter.id};
    const preview=F.markup(t,focus);
    assert.ok(preview.includes('確定使用'+fighter.name));
    const guide=F.markup(t,{...focus,showGuide:true});
    assert.ok(guide.includes(fighter.name+'・招式表'));
    assert.ok(guide.includes('P 加 U 放必殺'));
    assert.ok(guide.includes('加 I 放超必'));
    assert.ok(guide.includes('加 O 投技'));
    assert.ok(!guide.includes('鍵盤預設 C'));
    assert.ok(guide.includes('data-fighting-action="close-guide"'));
    assert.ok(!guide.includes('data-fighting-action="pick-character"'));
  }
  assert.equal(t.draft.fighters.length,61);
  assert.deepEqual(t,before);
});

test('knockout tree shows qualifiers, byes and both placement routes through the champion reveal',()=>{
  for(const count of [4,5,6,7,8]) {
    const g=world();
    for(let i=2;i<=count;i++)g.players.push({...g.players[0],id:String(i),name:'船員'+i,userId:i,clientId:'party-'+i});
    let game=draft(start(g)), bouts=0;
    while(game.activeFightingTournament.status!=='ranking'){
      const t=game.activeFightingTournament,current=F.currentMatch(t);
      const html=F.markup(t,{animateEntrance:true});
      assert.ok(html.includes('arena-duel arena-enter'));
      assert.ok(html.includes('data-arena-match="'+current.id+'"'));
      assert.ok(!F.markup(t,{animateEntrance:false}).includes('arena-duel arena-enter'));
      assert.equal((html.match(/data-arena-bout=/g)||[]).length,count);
      assert.equal((html.match(/data-status="live"/g)||[]).length,1);
      assert.equal((html.match(/class="arena-bye"/g)||[]).length,count>4?8-count:0);
      if(bouts===0){assert.match(html,/準決賽 1 勝者/);assert.match(html,/準決賽 2 敗者/);}
      game=complete(game);bouts++;
    }
    const final=F.markup(game.activeFightingTournament);
    assert.equal(bouts,count);assert.match(final,/class="arena-podium"/);
    assert.equal((final.match(/data-status="done"/g)||[]).length,count);
    assert.doesNotMatch(final,/data-arena-match=/);
  }
});

test('party protocol 3 fills sixteen seeds and advances four rounds to the center',()=>{
 for(const humans of [1,8,16]){
  const g=world();g.partyProtocol=3;
  for(let i=2;i<=humans;i++)g.players.push({...g.players[0],id:String(i),name:'船員'+i,userId:i,clientId:'party-'+i});
  let current=draft(start(g));
  const tournament=()=>current.activeFightingTournament;
  assert.deepEqual(tournament().rounds.map(r=>r.matches.length),[8,4,2,1,1]);
  assert.equal(tournament().participants.filter(p=>p.origin==='tournament').length,16-humans);
  const markup=()=>F.markup(tournament(),{animateEntrance:true,canResume:true,controlledPlayerIds:g.players.map(p=>p.id)});
  assert.equal((markup().match(/data-stage="seed"/g)||[]).length,16);
  assert.equal((markup().match(/data-stage="champion"/g)||[]).length,1);
  for(let i=0;i<16;i++){
    const m=F.currentMatch(tournament());
    current=F.readyPlayers(tournament(),m).length ? complete(current) : act(current,"quick-cpu",{playerId:tournament().source.playerId,matchId:m.id,attempt:m.attempt});
    F.normalize(tournament(),current);
    if(i===0)assert.match(markup(),/data-advance="true"/);
  }
  assert.equal(tournament().status,'ranking');
  assert.deepEqual(F.standings(tournament()).map(r=>r.rank).sort((a,b)=>a-b),[1,2,3,4,5,5,5,5,9,9,9,9,9,9,9,9]);
  assert.deepEqual(g.players,current.players);
 }
});

test('new party draws only OPFA profiles while saved drafts retain their own catalog',()=>{
 const g=world(), current=start(g), t=current.activeFightingTournament;
 assert.equal(fighters.length,61);
 assert(fighters.every(f=>f.id.startsWith('opfa-')));
 const eligible=fighters;
 assert.equal(eligible.length,61);
 assert.deepEqual(t.draft.fighters.map(f=>f.id),eligible.map(f=>f.id));
 assert.ok(t.draft.entries.filter(e=>e.character).every(e=>e.character.startsWith('opfa-')));
 const saved=clone(draft(current));
 saved.activeFightingTournament.draft.fighters=F.catalog(archivedFighters);
 const entry=saved.activeFightingTournament.draft.entries[0];
 entry.character='kaku';entry.history=['kaku'];
 const restored=F.normalize(saved.activeFightingTournament,saved);
 assert.equal(restored.draft.fighters.length,114);
 assert.equal(F.draftEntry(restored,entry.playerId).character,'kaku');
});

test('resuming a mixed party draft offers only OPFA in the picker and authoritative draws', () => {
  let g=start(world());
  const t=g.activeFightingTournament;
  t.draft.fighters=F.catalog(archivedFighters);
  const current=F.draftCurrent(t);
  const picker=F.markup(t,{controlledPlayerIds:[current.playerId],freePartySelection:true,previewCharacter:'ace'});
  const ids=[...picker.matchAll(/data-fighting-action="preview-character" data-fighting-character="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(ids.length>=58 && ids.every(id=>id.startsWith('opfa-')));
  assert.ok(ids.includes('opfa-ace') && ids.includes('opfa-donkrieg'));
  const unchanged=clone(g);
  assert.throws(()=>act(g,'pick-character',{playerId:current.playerId,character:'ace'}),/fighting_invalid_character/);
  assert.deepEqual(g,unchanged);
  g=F.apply(g,{type:'pick-character',commandId:'mixed-pick',expectedRevision:t.revision,eventId:t.eventId,
    playerId:current.playerId,character:'opfa-donkrieg'},{...ctx(g),randomInt:()=>0}).game;
  assert.ok(g.activeFightingTournament.draft.entries.every(entry=>entry.character.startsWith('opfa-')));
});
test('pending retired draw is replaced free even at the reroll limit; confirmed history stays intact',()=>{
  const g=world();
  delete g.mode; delete g.partyRoundId;
  const tileId='sea-old', ctxStart={...ctx(g),randomInt:max=>max-1};
  const old=F.apply(g,{type:'start',commandId:'sea-pending',eventId:F.eventIdFor(g,tileId),tileId,providerVersion:'fixture-version',transport:'local'},ctxStart).game;
  const t=old.activeFightingTournament;
  t.draft.fighters=F.catalog(archivedFighters);
  const p=F.draftCurrent(t);
  p.history=['luffy','zoro','opfa-ace','ace']; p.character='ace';p.rerolls=3;
  const wallet=old.players[0].coins=0;
  const html=F.markup(t,{controlledPlayerIds:[p.playerId]});
  assert.ok(html.includes('免費抽取 OPFA') && !html.includes('data-fighting-action="lock"'));
  assert.throws(()=>act(old,'lock',{playerId:p.playerId}),/fighting_draw_first/);
  for(const type of ['draw','reroll']){
    const updated=act(old,type,{playerId:p.playerId});
    const entry=F.draftEntry(updated.activeFightingTournament,p.playerId);
    assert.ok(entry.character.startsWith('opfa-') && entry.character!=='opfa-ace');
    assert.deepEqual(entry.history.slice(0,-1),p.history.slice(0,-1));
    assert.equal(entry.rerolls,3);assert.equal(updated.players[0].coins,wallet);
    F.normalize(updated.activeFightingTournament,updated);
  }
});
test('an exclusively archived draft can exit without listing retired fighters; fresh draws require the original 61 IDs',()=>{
  const g=world(), active=start(g), t=active.activeFightingTournament;
  const legacy=archivedFighters.filter(f=>!f.id.startsWith('opfa-'));
  assert.throws(()=>start(g,{}, {...ctx(g),fighters:legacy}),/fighting_roster_unavailable/);
  const substituted=fighters.map(f=>f.id==='opfa-kaku'?{...f,id:'opfa-other'}:f);
  assert.throws(()=>start(g,{}, {...ctx(g),fighters:substituted}),/fighting_roster_unavailable/);
  t.draft.fighters=F.catalog(legacy);
  for(const e of t.draft.entries.filter(row=>row.locked)){e.character=legacy[t.draft.entries.indexOf(e)].id;e.history=[e.character];}
  const html=F.markup(t,{canResume:true,freePartySelection:true});
  assert.ok(html.includes('data-fighting-action="cancel"') && !html.includes('data-fighting-character'));
  assert.equal(act(active,'cancel',{playerId:t.source.playerId}).activeFightingTournament.outcome,'cancelled');
});
test('the active party loads portraits from its verified fighter pack',()=>{
  const t=start(world()).activeFightingTournament, owner=F.draftCurrent(t).playerId;
  const pack='one-piexel-848d-0123456789abcdef';
  const provider={available:true,version:t.providerVersion,fighters,selfHost:{pack}};
  const render=provider=>F.markup(t,{controlledPlayerIds:[owner],freePartySelection:true,provider});
  const images=[...render(provider).matchAll(/<img [^>]*src="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(images.length>1);
  assert.ok(images.every(src=>src.startsWith('https://onepiece-card-online.onrender.com/board-fighting/vendor/'+pack+'/sprites/opfa-')));
  for(const unverified of [{...provider,version:'other'},{...provider,available:false},{...provider,selfHost:{pack:'../foreign'}}]){
    assert.ok(!render(unverified).includes('/'+pack+'/'));
    assert.ok(render(unverified).includes('/one-piexel-848d-694696f300817447/'));
  }
});
