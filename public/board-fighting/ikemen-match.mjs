// Translate the selected Board fighters into an installed Ikemen Quick VS bout.
// Only the host supplies the catalog and settings. A renderer never supplies a filename.
const relativeDef = /^(?:[A-Za-z0-9_ -]+\/)*[A-Za-z0-9_ -]+\.def$/i;
const modeControllers = {
  local: ['human/human'],
  online: ['human/human'],
  versusCpu: ['human/cpu', 'cpu/human'],
  cpuVsCpu: ['cpu/cpu'],
};

export function describeBout(catalog, request, { stageId, resultFile, cpuLevel = 8, seconds = 99 } = {}) {
  if (!Object.hasOwn(modeControllers, request.mode)) throw new Error('unsupported_local_mode');
  const players = [request.p1, request.p2];
  const pair = players.map(player => player?.controller).join('/');
  if (!modeControllers[request.mode].includes(pair)) throw new Error('mode_controller_mismatch');
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 999 ||
      !Number.isInteger(cpuLevel) || cpuLevel < 1 || cpuLevel > 8 ||
      !/^save\/voyage-[a-zA-Z0-9_-]+\/result\.txt$/.test(resultFile)) {
    throw new Error('invalid_local_match_options');
  }
  const picks = players.map(player => {
    const rows = catalog.fighters.filter(fighter => !fighter.variantOf && fighter.id === player.character);
    if (rows.length !== 1 || !rows[0].definition.startsWith('chars/') || !relativeDef.test(rows[0].definition)) {
      throw new Error('unknown_fighter_definition');
    }
    return rows[0];
  });
  // Some East Blue select.def entries do not name a home stage. Both peers
  // must select the same stage even when neither fighter has a home stage.
  const home = picks[0].stages[0] ?? picks[1].stages[0];
  let stage = catalog.stages[0];
  if (stageId) stage = catalog.stages.find(row => row.id === stageId);
  else if (home) stage = catalog.stages.find(row => row.definition === home);
  if (!stage || !stage.definition.startsWith('stages/') || !relativeDef.test(stage.definition)) {
    throw new Error('stage_selection_required');
  }

  const args = [];
  for (const [index, pick] of picks.entries()) {
    const side = '-p' + (index + 1);
    const level = players[index].controller === 'cpu' ? cpuLevel : 0;
    const input = index === 1 && pair === 'cpu/human' ? 1 : index + 1;
    args.push(side, pick.definition.slice('chars/'.length), side + '.ai', String(level), side + '.input', String(input));
  }
  args.push('-s', stage.definition, '-rounds', '1', '-time', String(seconds), '-log', resultFile);
  if (request.mode === 'online') args.push('-ip', request.role === 'host' ? '' : 'peer');
  return { args, mode: request.mode, p1Character: picks[0].id, p2Character: picks[1].id, stage: stage.id };
}

// The game writes this table only after game() returns. An abort may also return
// control to Lua, so require both a complete table and a completed scoring round.
export function readOneRoundResult(text, engineOutcome) {
  if (typeof text !== 'string' || text.length > 262144) throw new Error('invalid_match_stats');
  const lines = text.trimEnd().split(/\r?\n/);
  if (!/^table: 0x[0-9a-f]+ \{$/i.test(lines[0]) || lines.at(-1) !== '}')
    throw new Error('incomplete_match_stats');
  const fields = new Map();
  const modern = lines.some(line => line.startsWith('  ["WinSide"] => '));
  const names = {WinSide:'winTeam', MatchTime:'matchTime', LastRound:'lastRound', Draws:'draws'};
  function put(name, value) {
    if (fields.has(name)) throw new Error('ambiguous_match_stats');
    const number = Number(value);
    if (!Number.isSafeInteger(number) || (name !== 'winTeam' && number < 0)) {
      throw new Error('invalid_match_stats');
    }
    fields.set(name, number);
  }
  for (let i = 1; i < lines.length - 1; i++) {
    const classic = /^  \[(winTeam|p1wins|p2wins|lastRound|matchTime|draws)\] => (-?\d+)$/.exec(lines[i]);
    if (classic) {
      if (modern) throw new Error('mixed_match_stats');
      put(classic[1], classic[2]);
      continue;
    }
    if (!modern) continue;
    const scalar = /^  \["(WinSide|MatchTime|LastRound|Draws)"\] => (-?\d+)$/.exec(lines[i]);
    if (scalar) put(names[scalar[1]], scalar[2]);
    if (/^  \["Wins"\] => table: 0x[0-9a-f]+ \{$/i.test(lines[i])) {
      for (let side = 1; side <= 2; side++) {
        const item = /^ +\[([12])\] => (\d+)$/.exec(lines[++i] || '');
        if (!item || Number(item[1]) !== side) throw new Error('invalid_win_counts');
        put('p' + side + 'wins', item[2]);
      }
      if (!/^ +\}$/.test(lines[++i] || '')) throw new Error('invalid_win_counts');
    }
  }
  if (fields.size !== 6 || fields.get('lastRound') < 1 || fields.get('matchTime') < 1)
    throw new Error('no_completed_round');
  const winner = fields.get('winTeam');
  const p1 = fields.get('p1wins'), p2 = fields.get('p2wins');
  if (engineOutcome !== undefined && ![0, 1, 2].includes(engineOutcome)) {
    throw new Error('match_cancelled_or_interrupted');
  }
  if (winner === 0 && p1 === 1 && p2 === 0 && (engineOutcome === undefined || engineOutcome === 1)) return 0;
  if (winner === 1 && p2 === 1 && p1 === 0 && (engineOutcome === undefined || engineOutcome === 2)) return 1;
  // After two tied rounds this engine awards one win to each side. Its independent
  // game() return distinguishes a finished tie (0) from escape (-1) or a restart (-2).
  if (modern && engineOutcome === 0 && winner === -1 && p1 === 1 && p2 === 1 &&
      fields.get('draws') >= 1 && fields.get('lastRound') >= 2) return 2;
  throw new Error('no_decisive_result');
}

export function matchResultMessage(binding, bout, stats, engineOutcome) {
  if (!binding?.eventId || !binding.matchId || !binding.nonce || !binding.providerVersion)
    throw new Error('missing_match_binding');
  return {protocol:1, eventId:binding.eventId, matchId:binding.matchId, nonce:binding.nonce,
    type:'match-result', data:{winnerSide:readOneRoundResult(stats, engineOutcome),mode:bout.mode,
      p1Character:bout.p1Character,p2Character:bout.p2Character,stage:bout.stage,providerVersion:binding.providerVersion}};
}
