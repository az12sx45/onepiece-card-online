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

export function repeatedLightMoves(fighter, actor) {
  const result = [], seen = new Set();
  let key = combatMoveKey(fighter, actor, 'lightA');
  while (key && !seen.has(key) && result.length < 3) {
    const move = fighter.moves[key];
    if (!move) break;
    result.push(key); seen.add(key);
    const route = move.voyageCancels?.find(r => r.input === 'lightA' &&
      (!r.baseFormOnly || !actor?.voyageForm) && (!r.requiresSecondGear || actor?.voyageGearActive));
    const next = route?.to || move.voyageFreeInputs?.lightA?.[1] ||
      move.chain?.find(slot => slot.startsWith('light'));
    key = next && combatMoveKey(fighter, actor, next);
  }
  return result;
}

export function guideMoveKey(fighter, actor, slot) {
  if (slot === 'lightB' || slot === 'lightC')
    return repeatedLightMoves(fighter, actor)[slot === 'lightB' ? 1 : 2];
  return combatMoveKey(fighter, actor, slot);
}
