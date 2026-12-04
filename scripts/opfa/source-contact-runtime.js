// Values use original MUGEN Y velocity (negative is upward); C() converts to
// the pinned engine's fixed-point units. State belongs to the combatant replay.
function voyageSourceAirTick(match, fighter, move) {
  const physics=move.sourceAirPhysics;
  if (!physics) return;
  if (!fighter.voyageSourceInitialDone) {
    fighter.voyageSourceInitialDone=true;
    if (physics.initial) {
      fighter.vx=Math.trunc(fighter.vx*(physics.initial.vxMul??1));
      if (physics.initial.vy!=null) fighter.vy=-C(physics.initial.vy);
    }
    const branch=physics.initialWhenPreviousSourceState;
    if (branch && fighter.voyageFromState===branch.state) {
      if (branch.vx!=null) fighter.vx=C(branch.vx)*fighter.facing;
      if (branch.vy!=null) fighter.vy=-C(branch.vy);
    }
    const offset=physics.initialOffsetWhenPreviousSourceState;
    if (offset && fighter.voyageFromState===offset.state) {
      if (offset.x!=null) fighter.x+=C(offset.x)*fighter.facing;
      if (offset.y!=null) fighter.y-=C(offset.y);
    }
  }
  const target=match.fighters[1-fighter.side];
  const lift=physics.confirmedAirHit;
  if (lift && fighter.voyageLanded && target.y>0 && !fighter.voyageSourceAirLift &&
      (lift.unlessPreviousSourceState==null || fighter.voyageFromState!==lift.unlessPreviousSourceState) &&
      (!lift.unlessDown || !((fighter.history[fighter.history.length-1]>>4)&n.down))) {
    fighter.vx=Math.trunc(fighter.vx*lift.vxMul);
    fighter.vy=-C(lift.vy);
    fighter.voyageSourceAirLift=true;
  }
  if (physics.shortHopBlock && fighter.voyageShortHop && fighter.connected &&
      target.y===0 && !fighter.voyageSourceHopLock)
    fighter.voyageSourceHopLock={at:match.tick};
}

function voyageSourceAirLocked(match, fighter) {
  const lock=fighter.voyageSourceHopLock;
  if (!lock) return false;
  const target=match.fighters[1-fighter.side];
  const recovering=target.mode==='hitstun'||target.mode==='juggle'||
    (target.mode==='blockstun' && match.tick-lock.at<=22);
  if (fighter.y<=0 || !recovering) {
    delete fighter.voyageSourceHopLock;
    return false;
  }
  return true;
}

function voyageSuppressSourcePush(fighter, target) {
  return fighter.mode==='move' && w(fighter)?.sourceAirPhysics?.suppressPush &&
    fighter.voyageShortHop && target.crouching;
}
