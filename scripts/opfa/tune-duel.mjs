// Voyage-specific tuning applied only to a new immutable combat pack.
export function tuneDuel(roster) {
  const captain = roster.find(f => f.id === 'opfa-donkrieg');
  const swordsman = roster.find(f => f.id === 'opfa-kaku');
  const cp9 = roster.find(f => f.id === 'kaku');
  // The captain can advance behind the lance. His shield absorbs interruption
  // during startup only; damage still applies and throws still beat armor.
  captain.moves.lance2.hits[0].damage = 24;
  captain.moves.lance3.hits[0].damage = 24;
  captain.moves.specialD.armor = [0, 0];
  captain.moves.specialF.motion = [[0, 2.8, 0], [1, 0, 0]];
  for (const slot of ['specialF','lance2','lance3']) {
    const inputs = captain.moves[slot].voyageFollow.inputs;
    inputs.specialF = inputs.heavy;
    inputs.specialN = inputs.heavy;
  }
  captain.voyageGuide.push(['大戰槍・四段', '前＋招式起手。打中後每段再按一次招式或重擊，可一路接到第四擊。']);
  // Preserve CP9's full extended nose hitbox, but allow a punish after a miss.
  cp9.moves.specialF.durations = [3,3,3,3,4,3,4,14,2,3];
  Object.assign(cp9.moves.specialF.hits[0], { damage:62, push:12, blockstun:8, hitstun:16 });
  swordsman.moves.specialF.hits[1].push = 7;
  swordsman.moves.specialF.voyageFollow = { firstTick:14, inputs:{heavy:'specialD'} };
  swordsman.voyageGuide.push(['交剪接逆踢', '基本型態用前＋招式，命中後按重擊接逆踢升空。']);
  // Move into range with the first kick, stop before the second kick lands.
  swordsman.moves.specialF.motion = [[0,2.8,0],[2,0,0],[3,2,0],[4,0,0]];
}