// Install exact source-compiled normals after supplemental atlas coordinates have
// been rebased into each fighter's one texture. No registry or pack I/O here.
const NO_STANDING_A_REPEAT = new Set([
  'opfa-bartholomewkuma','opfa-ivankov','opfa-eustasskid','opfa-akainu','opfa-doflamingo'
]);
const clone = value => JSON.parse(JSON.stringify(value));
const runtimeMoveFields = new Set(['name','anim','kind','stance','sfx','hits','durations','cost',
  'voyageSourceState','voyageSourceAction','voyageSourceShortHop','voyageSteps','voyageVelocity',
  'voyageDrag','voyageDragFrom','motion']);
function thinMove(move) {
  return Object.fromEntries(Object.entries(clone(move)).filter(([key])=>runtimeMoveFields.has(key)));
}
function check(condition, message) { if (!condition) throw new Error('Source normals: '+message); }
function link(move, input, to, firstTick, mode, freeInputKey=input) {
  if (mode==='none') {
    move.voyageFreeInputs={...move.voyageFreeInputs,[freeInputKey]:[firstTick,to]};
    return;
  }
  const route={input,to,firstTick,hitOnly:mode==='hit',baseFormOnly:true,sourceContactMode:mode};
  move.voyageCancels=[...(move.voyageCancels||[]).filter(r=>r.input!==input),route];
}
function preserveOtherCancels(old, current, excluded=['lightA']) {
  const routes=(old?.voyageCancels||[]).filter(route=>!excluded.includes(route.input));
  if(routes.length)current.voyageCancels=clone(routes);
  return current;
}
function sourceControllers(data,state) {
  return (data.runtimeRequirements||[]).filter(row=>row.state===state)
    .flatMap(row=>row.controllers||[]).map(ctrl=>({
      type:ctrl.type,fields:ctrl.fields||ctrl.parameters||{}
    }));
}
function predicates(ctrl) {
  return Object.entries(ctrl.fields).filter(([key])=>key.startsWith('trigger'))
    .flatMap(([,values])=>values).map(value=>value.replace(/\s+/g,'').toLowerCase());
}
function numberField(ctrl,key) {
  const value=ctrl?.fields[key]?.[0];
  check(value!=null && /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value),'non-numeric physics '+key);
  return Number(value);
}
function attachAirPhysics(data,move,state) {
  if(state===1050) {
    move.sourceAirPhysics={initial:{vxMul:.6,vy:-1.5}};
    move.voyageGravity={start:0,acceleration:.15};
    return;
  }
  if(![600,601,610,620].includes(state))return;
  const controllers=sourceControllers(data,state),physics={};
  const onAirHit=ctrl=>predicates(ctrl).includes('movehit=1') && predicates(ctrl).includes('p2statetype=a');
  const vx=controllers.find(ctrl=>ctrl.type==='velmul'&&onAirHit(ctrl));
  const vy=controllers.find(ctrl=>ctrl.type==='velset'&&onAirHit(ctrl));
  check(!!vx===!!vy,'unpaired source hit-lift '+data.id+'/'+state);
  if(vx&&vy) {
    const gates=predicates(vy),previous=gates.find(value=>/^prevstateno!=\d+$/.test(value));
    physics.confirmedAirHit={unlessDown:gates.includes('command!="holddown"'),
      vxMul:numberField(vx,'x'),vy:numberField(vy,'y'),once:vy.fields.persistent?.[0]==='0'};
    if(previous)physics.confirmedAirHit.unlessPreviousSourceState=Number(previous.split('!=')[1]);
  }
  const previousInitial=controllers.find(ctrl=>ctrl.type==='velset' &&
    predicates(ctrl).some(value=>/^prevstateno=\d+$/.test(value)) && predicates(ctrl).includes('time=0'));
  if(previousInitial)physics.initialWhenPreviousSourceState={
    state:Number(predicates(previousInitial).find(value=>/^prevstateno=\d+$/.test(value)).split('=')[1]),
    vx:numberField(previousInitial,'x'),vy:numberField(previousInitial,'y')};
  const previousOffset=controllers.find(ctrl=>ctrl.type==='posadd' &&
    predicates(ctrl).some(value=>/^prevstateno=\d+$/.test(value)) && predicates(ctrl).includes('time=0'));
  if(previousOffset)physics.initialOffsetWhenPreviousSourceState={
    state:Number(predicates(previousOffset).find(value=>/^prevstateno=\d+$/.test(value)).split('=')[1]),
    y:numberField(previousOffset,'y')};
  if(controllers.some(ctrl=>ctrl.type==='helper'&&ctrl.fields.id?.[0]==='690'))
    physics.shortHopBlock={helperId:690,onContactGroundTarget:true};
  if(controllers.some(ctrl=>ctrl.type==='playerpush'))physics.suppressPush=true;
  if(Object.keys(physics).length)move.sourceAirPhysics=physics;
}

export function installSourceNormals(roster, descriptors) {
  check(Array.isArray(roster)&&Array.isArray(descriptors),'expected arrays');
  const summary={installed:[],removedInventedStandingLinks:[],fallbackFrames:0};
  // The source has no 200->201 for these profiles. Remove only the added fake a
  // branch; source-backed b/c contact cancels are retained.
  for(const fighter of roster) {
    if(!NO_STANDING_A_REPEAT.has(fighter.id))continue;
    const old=fighter.moves.lightA,filtered=(old.voyageCancels||[]).filter(r=>r.input!=='lightA');
    const removed=(old.voyageCancels||[]).length-filtered.length;
    fighter.moves.lightA={...old,voyageCancels:filtered};
    fighter.voyageSourceNormals={version:1,noStandingARepeat:true};
    if(removed)summary.removedInventedStandingLinks.push({id:fighter.id,count:removed});
  }
  const seen=new Set();
  for(const data of descriptors) {
    check(!seen.has(data.id),'duplicate '+data.id);seen.add(data.id);
    const fighter=roster.find(row=>row.id===data.id);check(fighter,'missing '+data.id);
    const before=clone(fighter.moves),moves=Object.fromEntries(Object.entries(data.moves).map(([k,v])=>[k,thinMove(k.endsWith('_short')?{...v,voyageSourceShortHop:true}:v)]));
    check(data.fallbackFrames===0 || data.sourceEvidence || data.sourceControllers || data.proof,'missing source evidence '+data.id);
    for(const [key,move] of Object.entries(moves)) {
      const animation=data.anims[move.anim];check(animation,'missing animation '+data.id+'/'+key);
      check(move.durations.length===animation.frames.length,'duration/frame mismatch '+key);
      check(move.hits.every(hit=>hit.frames[0]>=0&&hit.frames[1]<move.durations.length),'hit outside source animation '+key);
      attachAirPhysics(data,move,move.voyageSourceState);
    }
    fighter.moves={...fighter.moves,...moves};
    fighter.manifest={...fighter.manifest,anims:{...fighter.manifest.anims,...clone(data.anims)}};
    const sourceKey=(state,short=false)=>Object.keys(moves).find(k=>moves[k].voyageSourceState===state && !!moves[k].voyageSourceShortHop===short && k.endsWith('_short')===short);
    const first=sourceKey(200),second=sourceKey(201);check(first&&second,'missing genuine 200/201 '+data.id);
    preserveOtherCancels(before.lightA,fighter.moves[first]);
    const oldSecond=Object.values(before).find(m=>m.voyageSourceState===201);
    preserveOtherCancels(oldSecond,fighter.moves[second]);
    fighter.moves.lightA=fighter.moves[first];
    const contactMode=data.id==='opfa-sanji-eastblue'?'none':
      data.id==='opfa-boahancock'||data.id==='opfa-sanji'?'contactEquals1':'contact';
    link(fighter.moves[first],'lightA',second,6,contactMode,'lightA');
    const states=[200,201];
    const airFirst=sourceKey(600),airSecond=sourceKey(601);
    if(airFirst&&airSecond) {
      preserveOtherCancels(before.airLight,fighter.moves[airFirst]);
      // Retains already-shipped Voyage cancel access until named source mapping
      // is completed. This compatibility flag is not proof of source equivalence.
      if(before.airLight?.cancelable===true)fighter.moves[airFirst].cancelable=true;
      fighter.moves.airLight=fighter.moves[airFirst];
      const isLuffy=data.id.startsWith('opfa-luffy-');
      const mode=isLuffy?(data.id==='opfa-luffy-eastblue'?'none':'contactEquals1'):'hit';
      link(fighter.moves[airFirst],'lightA',airSecond,isLuffy?6:8,mode,'airLight');
      const heavy=sourceKey(610);
      if(heavy) {
        fighter.moves.airHeavy=fighter.moves[heavy];
        if(before.airHeavy?.cancelable===true)fighter.moves[heavy].cancelable=true;
        // CMD has a wider b cancel than the in-state hit/time alternative.
        link(fighter.moves[airFirst],'heavy',heavy,0,'contact');
        link(fighter.moves[airSecond],'heavy',heavy,0,'contact');
        states.push(610);
      }
      const special=sourceKey(620);
      if(special) {
        fighter.moves.airSpecial=fighter.moves[special];
        for(const from of [airFirst,airSecond,heavy].filter(Boolean))link(fighter.moves[from],'specialN',special,0,'contact');
        states.push(620);
      }
      const gatling=sourceKey(1050);
      if(gatling) {
        link(fighter.moves[airSecond],'lightA',gatling,7,'none','airLight');
        states.push(1050);
      }
      const shortMap={...fighter.voyageShortHopMoves};
      for(const state of [600,601,610,620]) {
        const regular=sourceKey(state),short=sourceKey(state,true);
        if(!regular||!short)continue;
        shortMap[regular]=short;
        Object.assign(fighter.moves[short],clone({
          voyageCancels:fighter.moves[regular].voyageCancels||[],
          voyageFreeInputs:fighter.moves[regular].voyageFreeInputs||{}
        }));
        if(fighter.moves[regular].cancelable===true)fighter.moves[short].cancelable=true;
        const physical={600:'airLight',610:'airHeavy',620:'airSpecial'}[state];
        if(physical)shortMap[physical]=short;
      }
      fighter.voyageShortHopMoves=shortMap;
      states.push(600,601);
    }
    if(data.id==='opfa-boahancock') {
      // The new 201 is reachable only from source200 in this installment. Its
      // original prevstateno conditional therefore proves the 12-unit branch.
      fighter.moves[second].voyageSteps=[[0,12],[fighter.moves[second].durations[0],12]];
    }
    fighter.voyageSourceNormals={version:1,ground201:true,sourceStates:[...new Set(states)].sort((a,b)=>a-b),
      exactSpriteFrames:true,airRuntimeRequired:!!airFirst};
    fighter.voyageGuide=[...(fighter.voyageGuide||[]),['原版普通連段','普攻按第二次可接原版第二段；依角色保留接觸或空揮條件。']];
    summary.installed.push({id:data.id,sourceStates:fighter.voyageSourceNormals.sourceStates,
      ground:{from:200,to:201,firstTick:6,contactMode},airRuntimeRequired:!!airFirst});
  }
  return summary;
}
