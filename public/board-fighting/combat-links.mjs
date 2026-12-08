// Match the pinned engine's active table; versioned packs own battle changes.
export function combatMoveKey(fighter, actor, slot) {
  if (!fighter) return undefined;
  const form = actor?.voyageForm && fighter.voyageForm;
  if (form) {
    if (slot.startsWith('team_') && fighter.voyageCrew?.baseOnly) return undefined;
    const mapped = (actor.voyageShortHop && form.shortHopMoves?.[slot]) || form.moves[slot];
    return mapped || (/^(form_|team_)/.test(slot) ? slot : undefined);
  }
  const active=(actor?.voyageGearActive && fighter.voyageGear?.slots[slot]) || slot;
  return (actor?.voyageShortHop && fighter.voyageShortHopMoves?.[active]) || active;
}

// Use neutral light on each press. A held button, a directional attack and a
// second press after a hit are separate inputs in the combat runtime.
function nextLightStep(move, actor) {
  const free = move.voyageFreeInputs?.lightA;
  if (free) return { key:free[1], condition:'free', firstTick:free[0] };

  const routes = move.voyageCancels?.filter(route => route.input === 'lightA') || [];
  const route = routes.find(option => (!option.baseFormOnly || !actor?.voyageForm) &&
    (!option.requiresSecondGear || actor?.voyageGearActive));
  if (route) {
    return { key:route.to, condition:route.hitOnly ? 'hit' : 'contact', firstTick:route.firstTick,
      contactWindow:route.sourceContactMode === 'contactEquals1' };
  }
  const follow = move.voyageFollow;
  if (follow?.inputs?.lightA) return { key:follow.inputs.lightA, condition:'hit', firstTick:follow.firstTick };

  // The native chain handler defers to an explicit cancel even when its gate
  // is closed. When available it prefers the exact button before a light alias.
  if (routes.length || !move.chain) return undefined;
  const key = move.chain.includes('lightA') ? 'lightA' : move.chain.find(slot => slot.startsWith('light'));
  return key && { key, condition:'chain' };
}

export function repeatedLightSteps(fighter, actor) {
  const steps = [], seen = new Set();
  let step = { key:'lightA' };
  while (step) {
    const key = combatMoveKey(fighter, actor, step.key);
    const move = fighter?.moves[key];
    if (!move || seen.has(key)) break;
    steps.push({...step, key}); seen.add(key);
    step = nextLightStep(move, actor);
  }
  return steps;
}

export function lightStepHint(step, number, fighter) {
  if (number === 1) return '普攻';
  const press = '普攻第 ' + number + ' 下';
  const timing = step.firstTick ? '上一招滿 ' + step.firstTick + ' 幀' : '上一招出手後';
  if (step.condition === 'free') return press + '。' + timing + '再按，揮空也可接。';
  if (step.condition === 'hit') return press + '。須命中，' + timing + '再按。';
  if (step.condition === 'contact') {
    const queue=fighter?.voyageSourceThird?.easyNormalQueue;
    if (['opfa-brook','opfa-usopp-eastblue','opfa-sogeking'].includes(fighter?.id) &&
        queue?.limit===2 && queue?.ttl===90)
      return press + '。可先連點普攻；上一下命中或被擋後接出，揮空不接。';
    const window = step.contactWindow ? '，抓接觸當下再按。' : '再按。';
    return press + '。命中或被擋，' + timing + window;
  }
  return press;
}

export function repeatedLightMoves(fighter, actor) {
  return repeatedLightSteps(fighter, actor).map(step => step.key);
}

export function guideMoveKey(fighter, actor, slot) {
  if (slot === 'lightB' || slot === 'lightC')
    return repeatedLightMoves(fighter, actor)[slot === 'lightB' ? 1 : 2];
  return combatMoveKey(fighter, actor, slot);
}
