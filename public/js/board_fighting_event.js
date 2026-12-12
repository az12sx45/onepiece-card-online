(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.BoardFightingEvent = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const SCHEMA = 4;
  const draftSchema = (version) => version === 2 || version === 3 || version === SCHEMA;
  const seatSchema = (version) => version === 3 || version === SCHEMA;
  const ACTIONS = new Set(["quick-cpu", "choose-competition", "complete-briefing", "draw", "reroll", "lock", "pick-character", "ready", "opened", "room", "result", "retry", "cancel", "resume"]);
  const DRAFT_COST = 200, MAX_REROLLS = 3, CHEST_ID = "evolution_material_chest";
  const CHALLENGE_KINDS = Object.freeze([Object.freeze({ id: "fighting", enabled: true }), Object.freeze({ id: "puzzle", enabled: false })]);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const id = (value) => typeof value === "string" && /^[a-zA-Z0-9_:.\/-]{1,240}$/.test(value);
  const cpu = (player) => !!player && (player.controller === "cpu" || player.isCPU === true || player.isCpu === true || player.cpu === true || String(player.clientId || "").startsWith("board-cpu-"));
  function fail(code) { const error = new Error(code); error.code = code; throw error; }
  function requireValue(value, code) { if (!value) fail(code); }
  function currentPlayer(game) { return game?.players?.[Number(game.currentPlayerIndex || 0)] || null; }
  function eventIdFor(game, tileId) {
    const player = currentPlayer(game);
    if (game?.mode === "foxy-party") { requireValue(id(game.partyRoundId), "fighting_invalid_party"); return `fighting-party:${game.partyRoundId}`; }
    return `fighting:${String(game.seed || "voyage").replace(/[^a-zA-Z0-9_:.\/-]/g, "").slice(0, 80)}:${Math.max(1, Number(game.round || 1))}:${Number(game.currentPlayerIndex || 0)}:${String(player?.id || "")}:${String(tileId).replace(/[^a-zA-Z0-9_:.\/-]/g, "").slice(0, 60)}:${Math.max(0, Number(game.fightingEventSequence || 0)) + 1}`;
  }
  function allMatches(tournament) { return tournament.rounds.flatMap((round) => round.matches); }
  function currentMatch(tournament) { return allMatches(tournament).find((match) => !match.result) || null; }
  function active(tournament) { return !!tournament && ["drafting", "preparing", "playing", "ranking", "resuming"].includes(tournament.status); }
  function roster(game, minimum = 2) {
    requireValue(Array.isArray(game?.players) && game.players.length >= minimum && game.players.length <= (game.mode === "foxy-party" ? (game.partyProtocol === 3 ? 16 : 8) : 4), "fighting_players_required");
    const rows = game.players.map((player) => ({ id: String(player.id), name: String(player.name || "玩家").slice(0, 80), controller: cpu(player) ? "cpu" : "human" }));
    requireValue(rows.every((row) => id(row.id)) && new Set(rows.map((row) => row.id)).size === rows.length, "fighting_invalid_players");
    return rows;
  }
  function tournamentRoster(game) {
    const rows = roster(game, 1).map((player) => ({ ...player, origin: "world" })), used = new Set(rows.map((player) => player.id));
    for (let ordinal = 1; rows.length < (game.mode === "foxy-party" && game.partyProtocol === 3 ? 16 : 4); ordinal++) {
      const playerId = `foxy-cpu:${ordinal}`;
      if (used.has(playerId)) continue;
      rows.push({ id: playerId, name: `競技CPU ${ordinal}`, controller: "cpu", origin: "tournament" }); used.add(playerId);
    }
    return rows;
  }
  function tournamentCpu(tournament, playerId) {
    return seatSchema(tournament.schemaVersion) && playerOf(tournament, playerId)?.origin === "tournament";
  }
  function validateTournamentRoster(tournament, game = null) {
    const participants = tournament.participants, worlds = participants.filter((player) => player.origin === "world");
    const sixteen = tournament.source?.kind === "party" && participants.length === 16;
    requireValue((sixteen || participants.length <= 8 && participants.length === Math.max(4, worlds.length)) && worlds.length >= 1 && worlds.length <= (tournament.source?.kind === "party" ? (sixteen ? 16 : 8) : 4) && participants.every((player) => ["world", "tournament"].includes(player.origin)
      && typeof player.name === "string" && player.name.length > 0 && player.name.length <= 80), "fighting_invalid_four_player_roster");
    const expected = tournamentRoster({ players: worlds, partyProtocol: sixteen ? 3 : 2, mode: tournament.source?.kind === "party" ? "foxy-party" : undefined });
    requireValue(participants.filter((player) => player.origin === "tournament").every((player) => {
      const entry = expected.find((candidate) => candidate.id === player.id && candidate.origin === "tournament");
      return entry && player.controller === "cpu" && player.name === entry.name;
    }), "fighting_invalid_tournament_cpu");
    if (game) requireValue(worlds.length === game.players.length && worlds.every((player) => game.players.some((entry) => String(entry.id) === player.id)), "fighting_roster_changed");
  }
  function catalog(value) {
    requireValue(Array.isArray(value) && value.length >= 16 && value.length <= 114, "fighting_roster_unavailable");
    const rows = value.map((row) => ({ id: String(row?.id || ""), name: String(row?.name || ""), title: String(row?.title || ""), ...(row?.portrait ? { portrait: String(row.portrait) } : {}) }));
    requireValue(rows.every((row) => /^[a-zA-Z0-9_-]{1,80}$/.test(row.id) && row.name.length > 0 && row.name.length <= 100) && new Set(rows.map((row) => row.id)).size === rows.length, "fighting_invalid_roster");
    return rows;
  }
  // Primary OPFA DEF profiles. A saved draft can also contain retired engine IDs.
  const playableIds = new Set([
    "opfa-ace", "opfa-akainu", "opfa-aokiji", "opfa-arlong",
    "opfa-bartholomewkuma", "opfa-boahancock", "opfa-brook", "opfa-buggy",
    "opfa-chopper", "opfa-coby", "opfa-crocodile", "opfa-doflamingo",
    "opfa-donkrieg", "opfa-enel", "opfa-enel-amaru", "opfa-eustasskid",
    "opfa-franky", "opfa-geckomoria", "opfa-ivankov", "opfa-jabura",
    "opfa-jesusburgess", "opfa-jinbei", "opfa-jozu", "opfa-kaku",
    "opfa-kalifa", "opfa-kizaru", "opfa-kuro", "opfa-kurohige",
    "opfa-luffy-eastblue", "opfa-luffy-v2", "opfa-magellan", "opfa-marco",
    "opfa-mihawk", "opfa-missdoublefinger", "opfa-monkeydgarp", "opfa-mr1-daz-bones",
    "opfa-mr2-bon-kure", "opfa-mr3-galdino", "opfa-nami", "opfa-nami-eastblue",
    "opfa-nicorobin", "opfa-perona", "opfa-roblucci", "opfa-sanji",
    "opfa-sanji-eastblue", "opfa-sengoku", "opfa-shanks", "opfa-shiki",
    "opfa-shirohige", "opfa-smoker", "opfa-sogeking", "opfa-tashigi",
    "opfa-trafalgarlaw", "opfa-usopp", "opfa-usopp-eastblue", "opfa-vivi",
    "opfa-wapol", "opfa-wiper", "opfa-xdrake", "opfa-zoro-eastblue",
    "opfa-zorororonoa",
  ]);
  function playableFighters(rows) {
    return rows.filter(fighter => playableIds.has(fighter.id));
  }
  function newDraftCatalog(value) {
    const playable = playableFighters(catalog(value));
    requireValue(playable.length === playableIds.size, "fighting_roster_unavailable");
    return playable;
  }
  function pickIndex(context, max) {
    requireValue(typeof context.randomInt === "function" && Number.isSafeInteger(max) && max > 0, "fighting_rng_unavailable");
    const value = context.randomInt(max);
    requireValue(Number.isSafeInteger(value) && value >= 0 && value < max, "fighting_invalid_random");
    return value;
  }
  function shuffle(rows, context) {
    const result = [...rows];
    for (let i = result.length - 1; i > 0; i--) { const j = pickIndex(context, i + 1); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  }
  function draftEntry(t, playerId) { return t.draft?.entries.find((entry) => entry.playerId === String(playerId)) || null; }
  function draftCurrent(t) { return t?.draft ? draftEntry(t, t.draft.order[t.draft.cursor]) : null; }
  function drawCharacter(t, entry, context) {
    const occupied = t.draft.entries.filter((row) => row !== entry).map((row) => row.character);
    const choices = playableFighters(t.draft.fighters).filter((row) => !entry.history.includes(row.id) && !occupied.includes(row.id));
    requireValue(choices.length > 0, "fighting_roster_exhausted");
    entry.character = choices[pickIndex(context, choices.length)].id; entry.history.push(entry.character);
  }
  function autoDraft(t, context) {
    if (t.briefingPending === true) return;
    while (t.draft.cursor < t.draft.order.length) {
      const entry = draftCurrent(t);
      if (playerOf(t, entry.playerId)?.controller !== "cpu") break;
      drawCharacter(t, entry, context); entry.locked = true; t.draft.cursor++;
    }
    if (t.draft.cursor === t.draft.order.length) t.status = "preparing";
  }
  function schedule(eventId, participants) {
    const rotation = participants.map((player) => player.id);
    if (rotation.length % 2) rotation.push(null);
    const rounds = [], matches = [];
    for (let round = 1; round < rotation.length; round++) {
      const row = { round, bye: [], matches: [] };
      for (let i = 0; i < rotation.length / 2; i++) {
        const a = rotation[i], b = rotation[rotation.length - 1 - i];
        if (a === null || b === null) row.bye.push(a ?? b);
        else {
          const match = { id: `${eventId}:r${round}:m${row.matches.length + 1}`, round, p1: a, p2: b, attempt: 1, ready: [], openings: [], reports: [], roomCode: "", result: null };
          row.matches.push(match); matches.push(match);
        }
      }
      rounds.push(row); rotation.splice(1, 0, rotation.pop());
    }
    let best = null, bestMask = 0;
    for (let mask = 0; mask < 2 ** matches.length; mask++) {
      const exposure = new Map(participants.map((player) => [player.id, 0]));
      matches.forEach((match, index) => { const sign = mask & (1 << index) ? -1 : 1; exposure.set(match.p1, exposure.get(match.p1) + sign); exposure.set(match.p2, exposure.get(match.p2) - sign); });
      const balances = [...exposure.values()];
      const score = [Math.max(...balances.map(Math.abs)), balances.reduce((sum, n) => sum + n * n, 0)];
      if (!best || score[0] < best[0] || score[0] === best[0] && score[1] < best[1]) { best = score; bestMask = mask; }
    }
    matches.forEach((match, index) => { if (bestMask & (1 << index)) [match.p1, match.p2] = [match.p2, match.p1]; });
    return rounds;
  }
  function knockoutSchedule(eventId, participants, rounds = []) {
    const ids = participants.map((player) => player.id);
    const match = (round, index, label, p1, p2) => ({ id: `${eventId}:r${round}:m${index}`, round, label, p1, p2, attempt: 1, ready: [], openings: [], reports: [], roomCode: "", result: null, drawCount: 0, replays: [] });
    if (ids.length === 16) {
      const resultOf = (round, index, loser = false) => {
        const bout = rounds[round]?.matches[index];
        return !bout?.result ? null : loser ? (bout.result.winnerId === bout.p1 ? bout.p2 : bout.p1) : bout.result.winnerId;
      };
      return ["十六強", "八強", "準決賽", "季軍戰", "冠軍戰"].map((label, r) => ({
        round: r + 1, label, bye: [],
        matches: Array.from({length: [8,4,2,1,1][r]}, (_, i) => {
          const side = k => r === 0 ? ids[i * 2 + k] : resultOf(Math.min(r - 1, 2), i * 2 + k, r === 3);
          const a = side(0), b = side(1);
          return match(r + 1, i + 1, label + (r < 3 ? ' ' + (i + 1) : ''), a && b ? a : null, a && b ? b : null);
        })
      }));
    }
    if (ids.length > 4) {
      const preliminaryCount = ids.length - 4;
      const bye = ids.slice(preliminaryCount * 2);
      const preliminary = Array.from({ length: preliminaryCount }, (_, index) =>
        match(1, index + 1, "預賽", ids[index * 2], ids[index * 2 + 1]));
      const winners = preliminary.map((bout, index) => {
        const result = rounds[0]?.matches[index]?.result;
        return result?.winnerSide === 0 ? bout.p1 : result?.winnerSide === 1 ? bout.p2 : null;
      });
      const qualifiers = winners.every(Boolean) ? [...winners, ...bye] : [null, null, null, null];
      const finalRounds = knockoutSchedule(eventId, qualifiers.map((id) => ({ id })), rounds.slice(1));
      return [{ round: 1, label: "預賽", bye, matches: preliminary }, ...finalRounds.map((round) => ({
        ...round, round: round.round + 1,
        matches: round.matches.map((bout, index) => match(round.round + 1, index + 1, bout.label, bout.p1, bout.p2)),
      }))];
    }
    const first = [match(1, 1, "準決賽1", ids[0], ids[1]), match(1, 2, "準決賽2", ids[2], ids[3])];
    const results = rounds[0]?.matches || [];
    const decided = first.map((planned, index) => {
      const side = results[index]?.result?.winnerSide;
      return [0, 1].includes(side) ? { winner: side === 0 ? planned.p1 : planned.p2, loser: side === 0 ? planned.p2 : planned.p1 } : null;
    });
    const bound = decided.every(Boolean);
    return [{ round: 1, label: "準決賽", bye: [], matches: first },
      { round: 2, label: "季軍戰", bye: [], matches: [match(2, 1, "季軍戰", bound ? decided[0].loser : null, bound ? decided[1].loser : null)] },
      { round: 3, label: "冠軍戰", bye: [], matches: [match(3, 1, "冠軍戰", bound ? decided[0].winner : null, bound ? decided[1].winner : null)] }];
  }
  function bindKnockoutPlacements(tournament) {
    if (tournament.schemaVersion !== SCHEMA) return;
    const expected = knockoutSchedule(tournament.eventId, tournament.participants, tournament.rounds);
    for (const [round, plan] of expected.entries()) {
      for (const [index, planned] of plan.matches.entries()) {
        const match = tournament.rounds[round].matches[index];
        match.p1 = planned.p1;
        match.p2 = planned.p2;
      }
    }
  }
  function knockoutStandings(tournament) {
    const rows = tournament.participants.map((player) => ({ playerId: player.id, name: player.name, points: 0, wins: 0, draws: 0, losses: 0, played: 0, headToHeadPoints: 0, rank: null, tied: false, phase: "準決賽待決" }));
    const find = (playerId) => rows.find((player) => player.playerId === playerId), matches = allMatches(tournament);
    for (const match of matches) {
      if (!match.p1 || !match.p2) continue;
      const a = find(match.p1), b = find(match.p2), draws = Number(match.drawCount || 0);
      a.played += draws; b.played += draws; a.draws += draws; b.draws += draws;
      if (match.result) {
        const winner = find(match.result.winnerId), loser = winner === a ? b : a;
        a.played++; b.played++; winner.wins++; loser.losses++; winner.points += 3;
      }
    }
    if (tournament.participants.length > 4) {
      for (const round of tournament.rounds.slice(0,-3)) for (const bout of round.matches) {
        if (bout.result) {
          const loser = find(bout.result.winnerSide === 0 ? bout.p2 : bout.p1);
          loser.rank = tournament.participants.length === 16 ? round.matches.length + 1 : 5;
          loser.tied = tournament.rounds[0].matches.length > 1;
          loser.phase = "預賽淘汰";
        }
      }
    }
    for (const [match, winnerRank, loserRank, phase] of [[matches.at(-2), 3, 4, "季軍戰待決"], [matches.at(-1), 1, 2, "冠軍戰待決"]]) {
      if (!match.p1 || !match.p2) continue;
      find(match.p1).phase = phase; find(match.p2).phase = phase;
      if (match.result) {
        find(match.result.winnerId).rank = winnerRank;
        find(match.result.winnerId === match.p1 ? match.p2 : match.p1).rank = loserRank;
      }
    }
    for (const row of rows) if (row.rank !== null) row.phase = "名次已定";
    return rows.sort((a, b) => (a.rank ?? 5) - (b.rank ?? 5));
  }
  function validateDrawReplay(tournament, match, replay) {
    const fields = ["attempt", "ready", "openings", "reports", "roomCode"], required = requiredReporters(tournament, match), humans = readyPlayers(tournament, match);
    requireValue(replay && !Array.isArray(replay) && Object.keys(replay).length === fields.length && Object.keys(replay).every((key) => fields.includes(key))
      && Number.isSafeInteger(replay.attempt) && replay.attempt >= 1 && replay.attempt < match.attempt, "fighting_invalid_draw_replay");
    requireValue(Array.isArray(replay.ready) && new Set(replay.ready).size === replay.ready.length && replay.ready.every((playerId) => humans.includes(playerId)) && humans.every((playerId) => replay.ready.includes(playerId))
      && Array.isArray(replay.openings) && replay.openings.length === required.length && new Set(replay.openings.map((entry) => entry.playerId)).size === required.length
      && Array.isArray(replay.reports) && replay.reports.length === required.length && new Set(replay.reports.map((entry) => entry.playerId)).size === required.length
      && typeof replay.roomCode === "string" && replay.roomCode.length <= 100, "fighting_invalid_draw_replay");
    for (const opening of replay.openings) requireValue(required.includes(opening.playerId) && id(opening.nonce) && opening.providerVersion === tournament.providerVersion, "fighting_invalid_draw_replay");
    for (const report of replay.reports) requireValue(required.includes(report.playerId) && report.winnerSide === 2 && replay.openings.some((opening) => opening.playerId === report.playerId && opening.nonce === report.nonce), "fighting_unconfirmed_draw_replay");
  }
  function validateQuickResult(tournament, match) {
    const result = match.result, fields = ["winnerSide", "winnerId", "method", "authority", "commandId", "actorId"];
    requireValue(result && Object.keys(result).length === fields.length && Object.keys(result).every((key) => fields.includes(key)) && result.method === "fair-draw"
      && result.authority === (tournament.transport === "online" ? "server" : "local") && id(result.commandId) && result.actorId === tournament.source.playerId
      && [match.p1, match.p2].every((playerId) => playerOf(tournament, playerId)?.controller === "cpu")
      && match.ready.length === 0 && match.openings.length === 0 && match.reports.length === 0 && match.roomCode === "", "fighting_invalid_quick_result");
  }
  function replayDraw(tournament, match) {
    const replay = clone({ attempt: match.attempt, ready: match.ready, openings: match.openings, reports: match.reports, roomCode: match.roomCode });
    match.replays = [...match.replays, replay].slice(-16); match.drawCount++;
    match.attempt++; match.ready = []; match.openings = []; match.reports = []; match.roomCode = ""; match.result = null;
    tournament.status = "preparing"; tournament.error = "本場平手，請重新準備再戰；不以抽籤決定真人勝負。";
  }
  function commitMatch(next, tournament, match, result) {
    match.result = result; bindKnockoutPlacements(tournament); tournament.error = "";
    if (!currentMatch(tournament)) {
      tournament.status = "ranking"; tournament.outcome = "completed"; tournament.rewards = rewardPlan(tournament);
      for (const reward of tournament.rewards) {
        const player = next.players.find((entry) => String(entry.id) === reward.playerId);
        if (!player) { requireValue(tournamentCpu(tournament, reward.playerId) && reward.eligible === false && reward.coins === 0 && reward.items.length === 0, "fighting_invalid_reward_player"); continue; }
        player.coins = Math.max(0, Number(player.coins || 0) + reward.coins);
        for (const item of reward.items || []) {
          player.inventory = player.inventory && typeof player.inventory === "object" ? player.inventory : {};
          player.inventory.items = player.inventory.items && typeof player.inventory.items === "object" ? player.inventory.items : {};
          player.inventory.items[item.itemId] = Math.max(0, Math.round(Number(player.inventory.items[item.itemId] || 0))) + item.quantity;
        }
      }
      next.turnStep = "弗克西PK挑戰・排名結算";
    } else tournament.status = "preparing";
  }

  function playerOf(tournament, playerId) { return tournament.participants.find((player) => player.id === String(playerId)); }
  function sourceUnchanged(game, tournament) {
    return game.phase === tournament.source.phase && Number(game.currentPlayerIndex || 0) === tournament.source.playerIndex
      && Number(game.round || 1) === tournament.source.round && String(currentPlayer(game)?.id) === tournament.source.playerId;
  }
  function requiredReporters(tournament, match) {
    if (tournament.transport === "local") return [tournament.source.playerId];
    const humans = [match.p1, match.p2].filter((playerId) => playerOf(tournament, playerId)?.controller === "human");
    return humans.length ? humans : [seatSchema(tournament.schemaVersion) ? tournament.source.playerId : match.p1];
  }
  function readyPlayers(tournament, match) {
    return [match.p1, match.p2].filter((playerId) => playerOf(tournament, playerId)?.controller === "human");
  }
  function matchReady(tournament, match) { return !!match && id(match.p1) && id(match.p2) && tournament.briefingPending !== true && tournament.status !== "drafting" && readyPlayers(tournament, match).every((playerId) => match.ready.includes(playerId)); }
  function create(game, options = {}, context = {}) {
    const isFoxy = Array.isArray(context.fighters), participants = isFoxy ? shuffle(tournamentRoster(game), context) : roster(game), sourcePlayer = currentPlayer(game);
    requireValue(game.phase === "main" && sourcePlayer && !game.activeFightingTournament, "fighting_busy");
    const party = game.mode === "foxy-party";
    requireValue(!party || context.partyAuthority === true && options.partyRoundId === game.partyRoundId && !Object.hasOwn(options, "tileId") && options.briefingVersion === undefined, "fighting_invalid_party");
    requireValue(party || options.partyRoundId === undefined, "fighting_invalid_party");
    requireValue((party || id(String(options.tileId || ""))) && typeof options.providerVersion === "string" && options.providerVersion.length > 0 && options.providerVersion.length <= 160, "fighting_provider_unavailable");
    requireValue(options.briefingVersion === undefined || [1, 2].includes(options.briefingVersion) && isFoxy, "fighting_invalid_briefing");
    const briefingVersion = options.briefingVersion === 2 && context.competitionVersion !== 2 ? 1 : options.briefingVersion;
    const eventId = eventIdFor(game, options.tileId);
    const tournament = {
      schemaVersion: isFoxy ? SCHEMA : 1, eventId, revision: 0, status: isFoxy ? "drafting" : "preparing", transport: options.transport === "online" ? "online" : "local",
      providerVersion: options.providerVersion, participants,
      source: { ...(party ? { kind: "party", partyRoundId: game.partyRoundId } : { tileId: String(options.tileId) }), playerId: String(sourcePlayer.id), playerIndex: Number(game.currentPlayerIndex || 0), round: Number(game.round || 1), phase: game.phase, location: clone(sourcePlayer.location || null) },
      rounds: isFoxy ? knockoutSchedule(eventId, participants) : schedule(eventId, participants), receipts: [], rewards: null, outcome: null, error: "",
    };
    if (isFoxy) {
      tournament.challengeKind = "fighting";
      tournament.draft = { fighters: newDraftCatalog(context.fighters), order: shuffle(participants.map((p) => p.id), context), cursor: 0,
        entries: participants.map((p) => ({ playerId: p.id, character: null, history: [], rerolls: 0, locked: false })) };
      if ([1, 2].includes(briefingVersion)) tournament.briefingPending = true;
      else autoDraft(tournament, context);
      if (briefingVersion === 2) {
        const enabled = CHALLENGE_KINDS.filter((kind) => kind.enabled).map((kind) => kind.id);
        requireValue(enabled.length > 0, "fighting_competition_unavailable");
        tournament.challengeKind = null;
        tournament.competitionChoice = { version: 1, offers: Array.from({ length: 2 }, (_, index) => ({ slotId: `competition-${index}`, kind: enabled[pickIndex(context, enabled.length)] })), selectedSlotId: null };
      }
    }
    return tournament;
  }
  function normalizeCompetitionChoice(t) {
    const choice = t.competitionChoice;
    if (choice === undefined) return null;
    requireValue(draftSchema(t.schemaVersion) && choice && typeof choice === "object" && !Array.isArray(choice)
      && Object.keys(choice).length === 3 && Object.keys(choice).every((key) => ["version", "offers", "selectedSlotId"].includes(key))
      && choice.version === 1 && Array.isArray(choice.offers) && choice.offers.length === 2, "fighting_invalid_competition_offers");
    const enabled = CHALLENGE_KINDS.filter((kind) => kind.enabled).map((kind) => kind.id);
    requireValue(choice.offers.every((offer, index) => offer && typeof offer === "object" && !Array.isArray(offer)
      && Object.keys(offer).length === 2 && Object.keys(offer).every((key) => ["slotId", "kind"].includes(key))
      && offer.slotId === `competition-${index}` && enabled.includes(offer.kind))
      && new Set(choice.offers.map((offer) => offer.slotId)).size === 2
      && (choice.selectedSlotId === null || choice.offers.some((offer) => offer.slotId === choice.selectedSlotId)), "fighting_invalid_competition_offers");
    return choice;
  }
  function normalize(value, game = null) {
    if (value == null) return null;
    requireValue(value && [1, 2, 3, SCHEMA].includes(value.schemaVersion) && id(value.eventId), "fighting_invalid_save");
    const tournament = clone(value);
    requireValue(["drafting", "preparing", "playing", "ranking", "resuming"].includes(tournament.status), "fighting_invalid_status");
    requireValue(Number.isSafeInteger(tournament.revision) && tournament.revision >= 0, "fighting_invalid_revision");
    requireValue(["online", "local"].includes(tournament.transport) && typeof tournament.providerVersion === "string" && tournament.providerVersion.length > 0, "fighting_invalid_provider");
    if (tournament.source?.kind === "party") {
      requireValue(tournament.schemaVersion === SCHEMA && id(tournament.source.partyRoundId) && tournament.eventId === `fighting-party:${tournament.source.partyRoundId}` && tournament.source.tileId === undefined, "fighting_invalid_party");
      if (game) requireValue(game.mode === "foxy-party" && game.partyRoundId === tournament.source.partyRoundId, "fighting_invalid_party");
    } else if (game) requireValue(game.mode !== "foxy-party", "fighting_invalid_party");
    const participants = tournament.participants;
    requireValue(Array.isArray(participants) && participants.length >= 2 && participants.length <= (tournament.source?.kind === "party" && tournament.schemaVersion === SCHEMA ? 16 : 4) && participants.every((p) => id(p.id) && ["human", "cpu"].includes(p.controller)), "fighting_invalid_players");
    requireValue(new Set(participants.map((p) => p.id)).size === participants.length, "fighting_duplicate_players");
    if (seatSchema(tournament.schemaVersion)) validateTournamentRoster(tournament, game);
    if (draftSchema(tournament.schemaVersion)) {
      const competition = normalizeCompetitionChoice(tournament);
      requireValue((tournament.challengeKind === "fighting" || competition && tournament.challengeKind === null) && tournament.draft && Array.isArray(tournament.draft.entries), "fighting_invalid_draft");
      requireValue(tournament.briefingPending === undefined || typeof tournament.briefingPending === "boolean", "fighting_invalid_briefing");
      const draft = tournament.draft, fighters = catalog(draft.fighters), ids = participants.map((p) => p.id);
      requireValue(Array.isArray(draft.order) && draft.order.length === ids.length && new Set(draft.order).size === ids.length && draft.order.every((pid) => ids.includes(pid))
        && Number.isSafeInteger(draft.cursor) && draft.cursor >= 0 && draft.cursor <= ids.length && draft.entries.length === ids.length, "fighting_invalid_draft_order");
      requireValue(new Set(draft.entries.map((entry) => entry.playerId)).size === ids.length, "fighting_invalid_draft_players");
      for (const entry of draft.entries) {
        requireValue(ids.includes(entry.playerId) && Array.isArray(entry.history) && entry.history.length <= MAX_REROLLS + 1 && new Set(entry.history).size === entry.history.length
          && entry.history.every((cid) => fighters.some((fighter) => fighter.id === cid)) && entry.character === (entry.history.at(-1) || null)
          && Number.isSafeInteger(entry.rerolls) && entry.rerolls === Math.max(0, entry.history.length - 1) && typeof entry.locked === "boolean", "fighting_invalid_draft_entry");
        const position = draft.order.indexOf(entry.playerId);
        requireValue(position < draft.cursor ? entry.locked && !!entry.character : !entry.locked, "fighting_invalid_draft_lock");
        if (position > draft.cursor) requireValue(entry.history.length === 0, "fighting_premature_draw");
      }
      if (tournament.briefingPending === true) requireValue(tournament.status === "drafting" && draft.cursor === 0
        && draft.entries.every((entry) => entry.history.length === 0 && entry.character === null && !entry.locked), "fighting_briefing_already_drafted");
      if (competition) {
        requireValue(typeof tournament.briefingPending === "boolean", "fighting_invalid_competition_choice");
        if (competition.selectedSlotId === null) {
          requireValue(tournament.challengeKind === null && draft.cursor === 0 && draft.entries.every((entry) => entry.history.length === 0 && !entry.locked)
            && (tournament.briefingPending === true && tournament.status === "drafting" || tournament.briefingPending === false && tournament.status === "resuming" && tournament.outcome === "cancelled"), "fighting_invalid_competition_choice");
        } else {
          const selected = competition.offers.find((offer) => offer.slotId === competition.selectedSlotId);
          requireValue(tournament.briefingPending === false && tournament.challengeKind === selected.kind && selected.kind === "fighting", "fighting_invalid_competition_choice");
        }
      }
      const characters = draft.entries.map((entry) => entry.character).filter(Boolean);
      requireValue(new Set(characters).size === characters.length, "fighting_duplicate_character");
      if (!["drafting", "resuming"].includes(tournament.status)) requireValue(draft.cursor === ids.length, "fighting_draft_unfinished");
      if (tournament.status === "drafting") requireValue(draft.cursor < ids.length, "fighting_draft_already_complete");
    } else requireValue(!tournament.draft && !tournament.competitionChoice && !tournament.briefingPending && tournament.status !== "drafting", "fighting_invalid_legacy_draft");
    requireValue(tournament.source && id(tournament.source.playerId) && participants.some((p) => p.id === tournament.source.playerId)
      && Number.isSafeInteger(tournament.source.playerIndex) && Number.isSafeInteger(tournament.source.round) && tournament.source.round >= 1, "fighting_invalid_source");
    if (seatSchema(tournament.schemaVersion)) requireValue(playerOf(tournament, tournament.source.playerId)?.origin === "world" && tournament.source.playerIndex >= 0
      && tournament.source.playerIndex < participants.filter((player) => player.origin === "world").length, "fighting_invalid_source");
    requireValue(Array.isArray(tournament.rounds) && tournament.rounds.every((round) => round && Array.isArray(round.matches)), "fighting_invalid_schedule");
    const expected = tournament.schemaVersion === SCHEMA ? knockoutSchedule(tournament.eventId, participants, tournament.rounds) : schedule(tournament.eventId, participants), planned = expected.flatMap((r) => r.matches), actual = allMatches(tournament);
    requireValue(expected.length === tournament.rounds.length && planned.length === actual.length, "fighting_invalid_schedule");
    if (tournament.schemaVersion === SCHEMA) requireValue(expected.every((round, index) => tournament.rounds[index].label === round.label && Array.isArray(tournament.rounds[index].bye) && JSON.stringify(tournament.rounds[index].bye) === JSON.stringify(round.bye)), "fighting_invalid_bracket");
    let pending = false;
    actual.forEach((match, index) => {
      const p = planned[index];
      requireValue(["id", "round", "p1", "p2"].every((key) => match[key] === p[key]) && Number.isSafeInteger(match.attempt) && match.attempt >= 1, "fighting_changed_match");
      if (tournament.schemaVersion === SCHEMA) {
        requireValue(match.label === p.label && Number.isSafeInteger(match.drawCount) && match.drawCount >= 0 && match.drawCount < match.attempt && Array.isArray(match.replays) && match.replays.length === Math.min(16, match.drawCount), "fighting_invalid_draw_history");
        let previousAttempt = 0; for (const replay of match.replays) { validateDrawReplay(tournament, match, replay); requireValue(replay.attempt > previousAttempt, "fighting_invalid_draw_history"); previousAttempt = replay.attempt; }
        if (!match.p1 || !match.p2) requireValue(match.p1 === null && match.p2 === null && match.attempt === 1 && match.drawCount === 0 && !match.result && match.ready.length === 0 && match.openings.length === 0 && match.reports.length === 0 && match.roomCode === "", "fighting_premature_bracket_match");
      }
      requireValue(Array.isArray(match.ready) && match.ready.length <= 2 && match.ready.every((pid) => [match.p1, match.p2].includes(pid)) && new Set(match.ready).size === match.ready.length, "fighting_invalid_ready");
      requireValue(Array.isArray(match.openings) && match.openings.length <= 2 && Array.isArray(match.reports) && match.reports.length <= 2, "fighting_invalid_reports");
      requireValue(typeof match.roomCode === "string" && match.roomCode.length <= 100, "fighting_invalid_room");
      if (match.result) {
        requireValue(!pending && (tournament.schemaVersion === SCHEMA ? [0, 1] : [0, 1, 2]).includes(match.result.winnerSide) && match.result.winnerId === (match.result.winnerSide === 2 ? null : match.result.winnerSide === 0 ? match.p1 : match.p2), "fighting_invalid_result");
        if (tournament.schemaVersion === SCHEMA && match.result.method === "fair-draw") validateQuickResult(tournament, match);
        else {
          if (tournament.schemaVersion === SCHEMA) requireValue(match.result.method === "engine" && Object.keys(match.result).length === 3, "fighting_invalid_result_method");
          const required = requiredReporters(tournament, match);
          requireValue(required.every((pid) => match.reports.some((r) => r.playerId === pid)) && match.reports.every((r) => r.winnerSide === match.result.winnerSide), "fighting_unconfirmed_result");
        }
      } else pending = true;
      for (const opening of match.openings) requireValue(id(opening.playerId) && id(opening.nonce) && requiredReporters(tournament, match).includes(opening.playerId) && opening.providerVersion === tournament.providerVersion, "fighting_invalid_opening");
      requireValue(new Set(match.openings.map((r) => r.playerId)).size === match.openings.length, "fighting_duplicate_opening");
      for (const report of match.reports) requireValue(requiredReporters(tournament, match).includes(report.playerId) && [0, 1, 2].includes(report.winnerSide) && match.openings.some((o) => o.playerId === report.playerId && o.nonce === report.nonce), "fighting_invalid_report");
      requireValue(new Set(match.reports.map((r) => r.playerId)).size === match.reports.length, "fighting_duplicate_report");
    });
    requireValue(Array.isArray(tournament.receipts) && tournament.receipts.length <= 96, "fighting_invalid_receipts");
    if (["ranking", "resuming"].includes(tournament.status) && tournament.outcome !== "cancelled") requireValue(!pending && Array.isArray(tournament.rewards), "fighting_unfinished_ranking");
    if (seatSchema(tournament.schemaVersion) && ["ranking", "resuming"].includes(tournament.status) && tournament.outcome !== "cancelled")
      requireValue(JSON.stringify(tournament.rewards) === JSON.stringify(rewardPlan(tournament)), "fighting_changed_rewards");
    if (game) {
      requireValue(sourceUnchanged(game, tournament), "fighting_source_turn_changed");
      if (!seatSchema(tournament.schemaVersion)) requireValue(participants.length === game.players.length && participants.every((p) => game.players.some((gp) => String(gp.id) === p.id)), "fighting_roster_changed");
    }
    return tournament;
  }
  function standings(tournament) {
    if (tournament.schemaVersion === SCHEMA) return knockoutStandings(tournament);
    const rows = tournament.participants.map((p) => ({ playerId: p.id, name: p.name, points: 0, wins: 0, draws: 0, losses: 0, played: 0, headToHeadPoints: 0 }));
    const find = (pid) => rows.find((p) => p.playerId === pid), completed = allMatches(tournament).filter((m) => m.result);
    for (const match of completed) {
      const a = find(match.p1), b = find(match.p2); a.played++; b.played++;
      if (match.result.winnerId === null) { a.points++; b.points++; a.draws++; b.draws++; }
      else { const winner = find(match.result.winnerId), loser = winner === a ? b : a; winner.points += 3; winner.wins++; loser.losses++; }
    }
    const ordered = [];
    for (const points of [...new Set(rows.map((p) => p.points))].sort((a, b) => b - a)) {
      const group = rows.filter((p) => p.points === points), ids = group.map((p) => p.playerId);
      for (const match of completed) if (ids.includes(match.p1) && ids.includes(match.p2)) {
        if (match.result.winnerId === null) { find(match.p1).headToHeadPoints++; find(match.p2).headToHeadPoints++; }
        else find(match.result.winnerId).headToHeadPoints += 3;
      }
      group.sort((a, b) => b.headToHeadPoints - a.headToHeadPoints);
      for (let index = 0; index < group.length;) {
        let end = index + 1; while (end < group.length && group[end].headToHeadPoints === group[index].headToHeadPoints) end++;
        const rank = ordered.length + 1; ordered.push(...group.slice(index, end).map((row) => ({ ...row, rank, tied: end - index > 1 }))); index = end;
      }
    }
    return ordered;
  }
  function rewardPlan(tournament) {
    if (tournament.source?.kind === "party") return [];
    if (draftSchema(tournament.schemaVersion)) {
      const rows = standings(tournament), slots = [0, 300, -200, -200];
      return rows.map((row) => {
        const tied = rows.filter((r) => r.rank === row.rank).length, eligible = !tournamentCpu(tournament, row.playerId);
        return { playerId: row.playerId, rank: row.rank, coins: !eligible || row.rank === 1 ? 0 : Math.floor(slots.slice(row.rank - 1, row.rank - 1 + tied).reduce((sum, n) => sum + n, 0) / tied),
          items: eligible && row.rank === 1 ? [{ itemId: CHEST_ID, quantity: 1 }] : [], ...(seatSchema(tournament.schemaVersion) ? { eligible } : {}) };
      });
    }
    const slots = { 2: [1100, 300], 3: [1100, 600, 0], 4: [1100, 600, 250, 0] }[tournament.participants.length];
    const rows = standings(tournament);
    return rows.map((row) => { const count = rows.filter((r) => r.rank === row.rank).length; return { playerId: row.playerId, rank: row.rank, coins: Math.floor(slots.slice(row.rank - 1, row.rank - 1 + count).reduce((sum, n) => sum + n, 0) / count) }; });
  }
  function controlled(context, playerId) { return (context.controlledPlayerIds || []).map(String).includes(String(playerId)); }
  function fingerprint(command) { const copy = { ...command }; delete copy.baseVersion; delete copy.expectedRevision; return JSON.stringify(copy); }
  function apply(game, command, context = {}) {
    requireValue(command && id(command.commandId) && typeof command.type === "string", "fighting_invalid_command");
    if (["start", "choose-competition", "complete-briefing", "draw", "reroll", "lock"].includes(command.type)) {
      const allowed = ["type", "commandId", "eventId", "expectedRevision", "baseVersion", "roomCode", "playerId", "tileId", "providerVersion", "transport", "matchId", "attempt"];
      if (command.type === "start") allowed.push("briefingVersion", "partyRoundId");
      if (command.type === "choose-competition") allowed.push("offerSlotId");
      if (command.type === "pick-character") allowed.push("character");
      requireValue(Object.keys(command).every((key) => allowed.includes(key)), "fighting_client_selection_forbidden");
    }
    if (command.type === "quick-cpu") {
      const allowed = ["type", "commandId", "eventId", "expectedRevision", "baseVersion", "roomCode", "playerId", "matchId", "attempt"];
      requireValue(Object.keys(command).every((key) => allowed.includes(key)), "fighting_client_selection_forbidden");
    }
    const before = game.activeFightingTournament;
    if (command.type === "start") {
      if (before) {
        const existing = normalize(before, game).receipts.find((r) => r.commandId === command.commandId);
        if (existing && existing.fingerprint === fingerprint(command)) return { game, changed: false, duplicate: true };
        fail("fighting_busy");
      }
      requireValue(context.canStart === true, "fighting_not_source_actor");
      requireValue(!game.activeTrade && !game.activeSpar && !context.hasBattle && context.providerAvailable === true, "fighting_busy_or_unavailable");
      const next = clone(game), tournament = create(game, command, context);
      requireValue(command.eventId === tournament.eventId, "fighting_wrong_event");
      tournament.receipts.push({ commandId: command.commandId, fingerprint: fingerprint(command) });
      next.activeFightingTournament = tournament;
      next.fightingEventSequence = Math.max(0, Number(game.fightingEventSequence || 0)) + 1;
      next.resolutionLock = true; next.turnStep = tournament.briefingPending === true ? "弗克西PK挑戰・賽事開幕" : tournament.status === "drafting" ? "弗克西PK挑戰・抽選角色" : "弗克西PK挑戰・準備上場";
      return { game: next, changed: true };
    }
    requireValue(ACTIONS.has(command.type), "fighting_unknown_action");
    const tournament = normalize(before, game);
    requireValue(tournament && command.eventId === tournament.eventId, "fighting_wrong_event");
    const existing = tournament.receipts.find((r) => r.commandId === command.commandId);
    if (existing) { requireValue(existing.fingerprint === fingerprint(command), "fighting_conflicting_retry"); return { game, changed: false, duplicate: true }; }
    if (command.type === "choose-competition") {
      requireValue(context.canResume === true, "fighting_not_resume_driver");
      const choice = tournament.competitionChoice;
      requireValue(choice && command.playerId === tournament.source.playerId && choice.offers.some((offer) => offer.slotId === command.offerSlotId), "fighting_invalid_competition_choice");
      // A second view may have clicked another valid slot before the first ACK.
      // The saved first selection wins; late valid choices are harmless no-ops.
      if (choice.selectedSlotId !== null) return { game, changed: false, duplicate: true };
    }
    requireValue(command.expectedRevision === tournament.revision, "fighting_stale_revision");
    const next = clone(game), t = next.activeFightingTournament, match = currentMatch(t);
    if (["cancel", "resume"].includes(command.type)) {
      requireValue(context.canResume === true, "fighting_not_resume_driver");
      if (command.type === "resume") requireValue(t.status === "ranking", "fighting_unfinished");
      else requireValue(["drafting", "preparing", "playing"].includes(t.status), "fighting_cannot_cancel_finished");
      t.status = "resuming"; t.outcome = command.type === "cancel" ? "cancelled" : "completed";
      if (t.briefingPending === true) t.briefingPending = false;
    } else if (command.type === "choose-competition") {
      requireValue(t.status === "drafting" && t.briefingPending === true, "fighting_briefing_finished");
      const selected = t.competitionChoice.offers.find((offer) => offer.slotId === command.offerSlotId);
      t.competitionChoice.selectedSlotId = selected.slotId; t.challengeKind = selected.kind;
      t.briefingPending = false; autoDraft(t, context);
      next.turnStep = t.status === "drafting" ? "弗克西PK挑戰・抽選角色" : "弗克西PK挑戰・準備上場";
    } else if (command.type === "complete-briefing") {
      requireValue(context.canResume === true, "fighting_not_resume_driver");
      requireValue(!t.competitionChoice, "fighting_competition_choice_required");
      requireValue(draftSchema(t.schemaVersion) && t.status === "drafting" && t.briefingPending === true, "fighting_briefing_finished");
      t.briefingPending = false; autoDraft(t, context);
      next.turnStep = t.status === "drafting" ? "弗克西PK挑戰・抽選角色" : "弗克西PK挑戰・準備上場";
    } else if (["draw", "reroll", "lock", "pick-character"].includes(command.type)) {
      requireValue(t.briefingPending !== true, "fighting_briefing_pending");
      const entry = draftCurrent(t), actorId = String(command.playerId || "");
      requireValue(draftSchema(t.schemaVersion) && t.status === "drafting" && entry && entry.playerId === actorId && controlled(context, actorId), "fighting_not_draft_player");
      requireValue(playerOf(t, actorId)?.controller === "human" && !entry.locked, "fighting_draft_locked");
      const player = next.players.find((row) => String(row.id) === actorId);
      if (command.type === "pick-character") {
        requireValue(t.source.kind === "party", "fighting_invalid_party");
        requireValue(playableIds.has(command.character) && t.draft.fighters.some((fighter) => fighter.id === command.character), "fighting_invalid_character");
        requireValue(!t.draft.entries.some((other) => other !== entry && other.character === command.character), "fighting_character_taken");
        entry.character = command.character;
        entry.history = [entry.character];
        entry.rerolls = 0;
        entry.locked = true;
        t.draft.cursor++;
        autoDraft(t, context);
      } else if (command.type === "lock") {
        requireValue(playableIds.has(entry.character), "fighting_draw_first"); entry.locked = true; t.draft.cursor++; autoDraft(t, context);
      } else {
        const replaceLegacy = entry.character && !playableIds.has(entry.character);
        if (replaceLegacy) {
          // Replace the pending roll without using a reroll or charging the save.
          entry.history.pop();
        } else if (command.type === "draw") requireValue(entry.history.length === 0, "fighting_already_drawn");
        else requireValue(entry.history.length > 0 && entry.rerolls < MAX_REROLLS && (t.source.kind === "party" || Number(player.coins || 0) >= DRAFT_COST), "fighting_cannot_reroll");
        drawCharacter(t, entry, context);
        if (command.type === "reroll" && !replaceLegacy) { if (t.source.kind !== "party") player.coins = Math.max(0, Number(player.coins || 0) - DRAFT_COST); entry.rerolls++; }
      }
      next.turnStep = t.status === "drafting" ? "弗克西PK挑戰・抽選角色" : "弗克西PK挑戰・準備上場";
    } else if (command.type === "quick-cpu") {
      requireValue(t.schemaVersion === SCHEMA, "fighting_quick_requires_knockout");
      requireValue(match && ["preparing", "playing"].includes(t.status) && command.matchId === match.id && command.attempt === match.attempt, "fighting_wrong_match");
      requireValue(context.canResume === true && command.playerId === t.source.playerId && playerOf(t, command.playerId)?.origin === "world", "fighting_not_resume_driver");
      requireValue(context.quickCpuAuthority === (t.transport === "online" ? "server" : "local"), "fighting_quick_authority_required");
      requireValue(matchReady(t, match) && [match.p1, match.p2].every((playerId) => playerOf(t, playerId)?.controller === "cpu"), "fighting_quick_cpu_only");
      requireValue(match.ready.length === 0 && match.openings.length === 0 && match.reports.length === 0 && match.roomCode === "", "fighting_quick_unopened_only");
      const winnerSide = pickIndex(context, 2);
      commitMatch(next, t, match, { winnerSide, winnerId: winnerSide === 0 ? match.p1 : match.p2, method: "fair-draw", authority: context.quickCpuAuthority, commandId: command.commandId, actorId: command.playerId });
    } else {
      requireValue(match && ["preparing", "playing"].includes(t.status) && command.matchId === match.id && command.attempt === match.attempt, "fighting_wrong_match");
      const actorId = String(command.playerId || "");
      requireValue(controlled(context, actorId), "fighting_not_participant");
      if (command.type === "ready") {
        requireValue(readyPlayers(t, match).includes(actorId), "fighting_not_human_side");
        if (!match.ready.includes(actorId)) match.ready.push(actorId);
        if (matchReady(t, match)) t.status = "playing";
      } else if (command.type === "retry") {
        requireValue([match.p1, match.p2].includes(actorId) || context.isHost === true || context.canResume === true, "fighting_not_participant");
        match.attempt++; match.ready = []; match.openings = []; match.reports = []; match.roomCode = "";
        t.status = "preparing"; t.error = String(command.reason || "對戰已中止，請重新準備。").slice(0, 180);
      } else {
        requireValue(matchReady(t, match) && requiredReporters(t, match).includes(actorId), "fighting_not_reporter");
        if (command.type === "opened") {
          requireValue(id(command.nonce) && command.providerVersion === t.providerVersion, "fighting_invalid_native_opening");
          const prior = match.openings.find((o) => o.playerId === actorId);
          requireValue(!prior || prior.nonce === command.nonce, "fighting_opening_requires_retry");
          if (!prior) match.openings.push({ playerId: actorId, nonce: command.nonce, providerVersion: command.providerVersion });
          t.status = "playing";
        } else {
          const opening = match.openings.find((o) => o.playerId === actorId && o.nonce === command.nonce);
          requireValue(opening, "fighting_unbound_result");
          if (command.type === "room") {
            requireValue(actorId === requiredReporters(t, match)[0] && typeof command.matchRoomCode === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(command.matchRoomCode), "fighting_invalid_room");
            requireValue(!match.roomCode || match.roomCode === command.matchRoomCode, "fighting_room_changed"); match.roomCode = command.matchRoomCode;
          } else {
            requireValue([0, 1, 2].includes(command.winnerSide) && command.providerVersion === t.providerVersion, "fighting_invalid_result");
            if (t.draft) requireValue(command.p1Character === draftEntry(t, match.p1)?.character && command.p2Character === draftEntry(t, match.p2)?.character, "fighting_wrong_character");
            const prior = match.reports.find((r) => r.playerId === actorId);
            requireValue(!prior || prior.winnerSide === command.winnerSide && prior.nonce === command.nonce, "fighting_conflicting_result");
            if (!prior) match.reports.push({ playerId: actorId, nonce: command.nonce, winnerSide: command.winnerSide, p1Character: String(command.p1Character || "").slice(0, 60), p2Character: String(command.p2Character || "").slice(0, 60), stage: String(command.stage || "").slice(0, 60) });
            const required = requiredReporters(t, match), reports = required.map((pid) => match.reports.find((r) => r.playerId === pid));
            if (reports.every(Boolean)) {
              if (!reports.every((r) => r.winnerSide === reports[0].winnerSide)) t.error = "兩端勝負回報不同，請重新對戰或取消賽事。";
              else {
                const winnerSide = reports[0].winnerSide;
                if (t.schemaVersion === SCHEMA && winnerSide === 2) replayDraw(t, match);
                else commitMatch(next, t, match, { winnerSide, winnerId: winnerSide === 2 ? null : winnerSide === 0 ? match.p1 : match.p2, ...(t.schemaVersion === SCHEMA ? { method: "engine" } : {}) });
              }
            }
          }
        }
      }
    }
    t.revision++;
    t.receipts.push({ commandId: command.commandId, fingerprint: fingerprint(command) });
    if (t.receipts.length > 96) t.receipts.splice(0, t.receipts.length - 96);
    next.resolutionLock = true;
    normalize(t, next);
    return { game: next, changed: true };
  }
  function completeResume(game) {
    const t = normalize(game.activeFightingTournament, game);
    requireValue(t?.status === "resuming", "fighting_not_resuming");
    const next = clone(game);
    next.fightingEventReceipts = [...(Array.isArray(next.fightingEventReceipts) ? next.fightingEventReceipts : []).filter((r) => r?.eventId !== t.eventId), { eventId: t.eventId, source: clone(t.source), outcome: t.outcome, rewards: clone(t.rewards), turnAdvanced: true }].slice(-16);
    next.activeFightingTournament = null; next.resolutionLock = false;
    return { game: next, eventId: t.eventId, source: clone(t.source) };
  }
  function permitsSnapshot(previous, next, reason) {
    const before = previous?.activeFightingTournament, after = next?.activeFightingTournament;
    if (!before && !after) return true;
    if (reason === "load-save") { if (after) normalize(after, next); return true; }
    if (!before) return false;
    normalize(before, previous);
    if (before.status === "resuming" && !after && reason === "fighting-resume") {
      const expectedIndex = (before.source.playerIndex + 1) % previous.players.length;
      const expectedRound = before.source.round + (expectedIndex === 0 ? 1 : 0);
      const receipt = (next.fightingEventReceipts || []).find((r) => r.eventId === before.eventId);
      return Number(next.currentPlayerIndex) === expectedIndex && Number(next.round) === expectedRound && receipt?.turnAdvanced === true
        && receipt.outcome === before.outcome && JSON.stringify(receipt.source) === JSON.stringify(before.source) && JSON.stringify(receipt.rewards) === JSON.stringify(before.rewards)
        && next.players.length === previous.players.length
        && previous.players.every((p) => next.players.some((n) => String(n.id) === String(p.id) && Number(n.coins || 0) === Number(p.coins || 0) && JSON.stringify(n.location) === JSON.stringify(p.location)
          && JSON.stringify(n.inventory?.items || {}) === JSON.stringify(p.inventory?.items || {})));
    }
    // Dedicated fighting commands own tournament/reward changes. A normal full
    // snapshot may refresh unrelated presentation but cannot overwrite them.
    return JSON.stringify(before) === JSON.stringify(after) && sourceUnchanged(next, before)
      && previous.players.every((p) => {
        const n = next.players.find((row) => String(row.id) === String(p.id));
        return n && ["coins", "hp", "maxHp"].every((field) => Number(n[field] || 0) === Number(p[field] || 0))
          && ["location", "crew", "items", "inventory"].every((field) => JSON.stringify(n[field]) === JSON.stringify(p[field]));
      });
  }
  function capability(bridge) {
    try {
      const providerVersion = String(bridge?.providerVersion || bridge?.capabilities?.providerVersion || "");
      return { available: !!bridge && bridge.protocol === 1 && typeof bridge.available === "function" && bridge.available() === true && ["open", "poll", "close"].every((name) => typeof bridge[name] === "function") && providerVersion.length > 0 && providerVersion.length <= 160, providerVersion };
    } catch (_) { return { available: false, providerVersion: "" }; }
  }
  function escape(value) { return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  // Slot names and localized moves from the pinned 848d fighter definitions.
  const guideInputs = {
  "lightA": "普攻",
  "lightB": "普攻 ×2",
  "lightC": "普攻 ×3",
  "lightUp": "↑ ＋ 普攻",
  "heavy": "重擊",
  "heavyFwd": "前 ＋ 重擊",
  "heavyBack": "後 ＋ 重擊",
  "heavyUp": "↑ ＋ 重擊",
  "crouchLight": "↓ ＋ 普攻",
  "crouchHeavy": "↓ ＋ 重擊",
  "airLight": "空中・普攻",
  "airHeavy": "空中・重擊",
  "airSpecial": "空中・招式",
  "airSpecialU": "空中・↑ ＋ 招式",
  "airSpecialF": "空中・前 ＋ 招式",
  "airSpecialD": "空中・↓ ＋ 招式",
  "specialN": "招式",
  "specialF": "前 ＋ 招式",
  "specialU": "↑ ＋ 招式",
  "specialUF": "斜上前 ＋ 招式",
  "specialD": "↓ ＋ 招式",
  "specialB": "後 ＋ 招式",
  "throw": "近身・投技",
  "throwBack": "近身・後 ＋ 投技",
  "ultimate": "必殺・1 格氣",
  "ultimate2": "超必・2 格氣"
};
  const guideNames = {
    "opfa-kalifa":{"lightA":"輕擊","lightB":"輕擊追加","crouchLight":"蹲輕擊","airLight":"空中輕擊","heavy":"荊棘鞭掃擊","specialN":"荊棘之路","ultimate":"泡沫光束","ultimate2":"泡沫綿羊","specialD":"潮汐波","airSpecialD":"空中潮汐波","specialB":"黃金泡沫","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-arlong":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"鋸齒旋風","contact_201":"輕擊追擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-jozu":{"lightA":"輕擊","lightB":"輕擊追加","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","heavy":"鑽石突肩","specialN":"鑽石肘擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-sengoku":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"消失突進","form_lightA":"大佛正拳","form_lightB":"正拳追加","form_heavy":"大佛掌打","form_airLight":"空中佛拳","form_airLight_short":"空中佛拳","form_airHeavy":"空中佛掌","form_airHeavy_short":"空中佛掌","form_specialN":"突進佛掌","form_220":"變身・大佛","specialB":"變身・大佛","form_225":"解除・大佛","form_620":"變身・大佛","airSpecial":"變身・大佛","form_625":"解除・大佛","contact_201":"輕擊追擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"海軍聯手・出擊","team_rush":"鐵拳推進","team_broadside":"升空夾擊・艦砲齊射"},"opfa-wiper":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"香狄亞突進膝擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","contact_201":"輕擊追擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-tashigi":{"lightA":"輕擊","lightB":"輕擊追加","crouchLight":"蹲輕擊","airLight":"空中輕擊","heavy":"架刀反擊","specialN":"刀鞘撞擊","strength_215":"蹲姿中攻擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-jesusburgess":{"lightA":"炸藥拳（長按蓄力）","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"旋風金臂勾","voyageGather":"炸藥拳・蓄力","voyageStrong":"炸藥拳・蓄力釋放","contact_202":"輕擊追擊"},"opfa-missdoublefinger":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"指刺・前方","contact_201":"輕擊追擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"刃刺合擊","team_dash":"雙人逼近","team_open":"刀刺起手","team_cross":"交叉穿刺","team_spin":"旋刃突刺","team_finish":"鋼刃終擊"},"opfa-mr1-daz-bones":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"原子衝撞","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"刃刺合擊","team_dash":"雙人逼近","team_open":"刀刺起手","team_cross":"交叉穿刺","team_spin":"旋刃突刺","team_finish":"鋼刃終擊"},"opfa-jabura":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"魔天狼","form_lightA":"狼爪","form_heavy":"狼牙踢","form_crouchLight":"低位爪擊","form_airLight":"空中狼爪","form_airLight_short":"空中狼爪","form_airHeavy":"空中狼踢","form_airHeavy_short":"空中狼踢","form_specialN":"指槍","form_220":"變身・人狼","specialB":"變身・人狼","form_225":"解除・人狼","form_620":"變身・人狼","airSpecial":"變身・人狼","form_625":"解除・人狼","dashLight":"衝刺輕擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"六式聯擊","team_rush":"雙人突進","team_flurry":"交錯亂打","team_retreat":"雙人撤步","team_finish":"六式夾擊"},"opfa-kaku":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"嵐腳・白雷","form_lightA":"麒麟雙刀","form_lightB":"雙刀追加","form_heavy":"麒麟踢","form_crouchLight":"頸擊","form_crouchHeavy":"上挑踢","form_airLight":"空中雙刀","form_airLight_short":"空中雙刀","form_airHeavy":"空中踢擊","form_airHeavy_short":"空中踢擊","form_specialN":"鼻槍","form_220":"變身・長頸鹿","specialB":"變身・長頸鹿","form_225":"解除・長頸鹿","form_620":"變身・長頸鹿","airSpecial":"變身・長頸鹿","form_625":"解除・長頸鹿","dashLight":"衝刺輕擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"六式聯擊","team_rush":"雙人突進","team_flurry":"交錯亂打","team_retreat":"雙人撤步","team_finish":"六式夾擊"},"opfa-brook":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"波爾卡連突","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-nicorobin":{"lightA":"輕擊","lightB":"輕擊追加","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"百花掌","dashLight":"衝刺輕擊","heavy":"一輪花・掌擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-franky":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"強力右拳"},"opfa-buggy":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"四分五裂車","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-monkeydgarp":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"愛之拳（長按蓄力）","voyageGather":"愛之拳・蓄力","voyageStrong":"愛之拳・蓄力釋放","dashLight":"衝刺輕擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出","team_call":"海軍聯手・出擊","team_rush":"鐵拳推進","team_broadside":"升空夾擊・艦砲齊射"},"opfa-mr2-bon-kure":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"爆擊連踢","strength_220":"立姿強攻擊","dashLight":"衝刺輕擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-perona":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"傘擊","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"熊西衝擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-mr3-galdino":{"lightA":"輕擊","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"燭火攻擊","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-ace":{"lightA":"輕擊","lightB":"輕擊追加","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"火焰迴旋踢","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-kuro":{"lightA":"輕擊","heavy":"重擊","crouchLight":"蹲輕擊","crouchHeavy":"蹲重擊","airLight":"空中輕擊","airHeavy":"空中重擊","specialN":"貓爪旋風","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-geckomoria":{"lightA":"輕擊","lightB":"輕擊追加","crouchLight":"蹲輕擊","airLight":"空中輕擊","specialN":"大剪斬","heavy":"影爪","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-coby":{"lightA":"右直拳","lightB":"掌擊","lightC":"旋轉反手擊","crouchLight":"下段勾拳","crouchHeavy":"旋轉橫掃","heavy":"海軍勾拳","heavyFwd":"俯衝踢","heavyBack":"嵐腳","airLight":"跳膝","airHeavy":"空中嵐腳","airSpecial":"剃・俯衝","specialN":"指槍","specialF":"剃","specialU":"跳躍昇龍拳","specialD":"拼命俯衝","specialB":"到此為止！！","ultimate":"六式・克比與貝魯梅伯","ultimate2":"見聞色・覺醒","throw":"連續拳","throwBack":"背摔","specialUF":"突進肩撞","shoulderDrive":"肩撞追擊・前衝","shoulderLift":"肩撞追擊・挑空","dashHeavy":"衝刺重擊","dashLight":"衝刺輕擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-usopp":{"lightA":"掌擊","lightB":"兜之突刺","lightC":"兜・棍棒打擊","crouchLight":"下段兜擊","crouchHeavy":"橡皮筋鞭擊","heavy":"騙人布重錘","heavyFwd":"騙人布鐵槌「5 噸」","heavyBack":"重錘旋轉","heavyUp":"上升旋轉","airLight":"兜之翻滾","airHeavy":"空中騙人布重錘","airSpecial":"綠星","specialN":"必殺・鉛星","specialF":"必殺・火藥星","specialD":"必殺・辣椒星","specialB":"必殺・撒菱地獄","specialU":"兜・騙人布翻滾","ultimate":"騙人布鐵槌「10 噸」","ultimate2":"狙擊王・火鳥星","throw":"衝擊貝","throwBack":"背摔","specialUF":"躍起鐵鎚","hammerImpact":"落鎚","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-marco":{"lightA":"旋轉踢","lightB":"火焰橫掃","lightC":"直踢","lightUp":"上挑踵擊","crouchLight":"貼地踢擊","crouchHeavy":"不死鳥滑踢","heavy":"利爪","heavyFwd":"俯衝利爪","heavyBack":"上升翼擊","heavyUp":"天空爪","airLight":"跳膝","airHeavy":"火焰弧月斬","airSpecial":"鳳凰印","specialN":"青炎","specialF":"不死鳥飛行","specialB":"不死鳥翻踢","specialU":"不死鳥飛升","specialD":"翼之衝鋒","ultimate":"不死鳥・再生火焰","ultimate2":"鳳凰印・巨大不死鳥俯衝","throw":"反轉利爪","throwBack":"背摔","specialUF":"不死鳥・昇空擒摔","phoenixCarry":"不死鳥・空中抱摔","phoenixSlam":"不死鳥・落地摔擊","phoenixRebound":"不死鳥・翻身撤離","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-enel":{"lightA":"雷指","lightB":"雷神棍反擊","lightUp":"天空火花","lightC":"棍棒翻擊","crouchLight":"下段突刺","crouchHeavy":"雷電橫掃","heavy":"黃金杖・橫擊","heavyFwd":"雷神三叉戟","heavyBack":"雷鳥・雷球","heavyUp":"天空螺旋","airLight":"電擊掌","airHeavy":"空中斬","airSpecial":"雷光俯衝","specialN":"雷鳥","specialF":"雷獸・光束","specialB":"雷龍","specialU":"雷獸・1 000 000 伏特","specialD":"神之制裁","ultimate":"萬雷","ultimate2":"二億伏特雷神","throw":"放電","throwBack":"背摔","thunderRush":"電光穿身","thunderBrake":"電光穿身・收勢","dashLight":"衝刺輕擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-trafalgarlaw":{"lightA":"近身點踢","lightB":"迴旋踢","lightUp":"上挑踢擊","lightC":"刀鞘反擊","crouchLight":"蹲姿斬擊","crouchHeavy":"強力橫掃","heavy":"鬼哭・居合","heavyFwd":"鬼哭・俯衝斬","heavyBack":"鬼哭・大弧斬","heavyUp":"鬼哭・天空突刺","airLight":"空中踢擊","airHeavy":"鬼哭・反轉斬","airSpecial":"鬼哭・旋風","specialN":"高周波手術刀","specialF":"注射射擊","specialU":"指揮棒","specialD":"屠宰場・電擊休克","specialB":"手術空間・屠宰場","ultimate":"手術空間・切斷","ultimate2":"K・手術空間・穿刺波動","throw":"心脈切割","throwBack":"背摔","kickDrive":"踏步迴踢","swordDraw":"鬼哭・拔刀","swordLift":"鬼哭・挑空斬","swordLow":"鬼哭・低身斬","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-crocodile":{"lightA":"沙掌","lightB":"踢擊","lightUp":"黃金弧月上挑斬","lightC":"黃金鉤","crouchLight":"下段勾拳","crouchHeavy":"地乾","heavy":"黃金鉤・弧月斬","heavyFwd":"飛鉤","heavyBack":"沙之軀","heavyUp":"弧月形沙丘","airLight":"空中掌擊","airHeavy":"沙刃","airSpecial":"俯衝弧月斬","specialN":"新月形沙丘","specialF":"毒鉤","specialU":"沙漠寶刀","specialD":"沙漠寶刀","specialB":"沙嵐","ultimate":"沙嵐・重","ultimate2":"沙漠金剛寶刀","throw":"侵蝕輪迴・木乃伊化","throwBack":"背摔","specialUF":"沙漠囚籠","clinch":"沙漠囚籠・吸乾","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-jinbei":{"lightA":"快掌","lightB":"正拳","lightUp":"海流昇龍拳","lightC":"擊水","crouchLight":"下段掌擊","crouchHeavy":"鯊魚爪","heavy":"蓄力拳","heavyFwd":"鯨鯊踵擊","heavyBack":"水之長槍","heavyUp":"上挑掌","airLight":"滑翔拳","airHeavy":"海流翻擊","airSpecial":"俯衝旋風","specialN":"擊水・驟雨","specialF":"鮫瓦正拳","specialU":"海流拳","specialD":"千枚瓦掌底","specialB":"魚人空手・破防","ultimate":"魚人空手奧義・武賴貫","ultimate2":"鯨鯊演舞","throw":"魚人柔術・水心","throwBack":"背摔","specialUF":"一本背摔","clinch":"一本背摔・過肩拋","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-luffy-v2":{"lightA":"橡膠拳","lightB":"橡膠子彈","lightC":"橡膠手槍","crouchLight":"橡膠陀螺","crouchHeavy":"橡膠戰斧","heavy":"噴射橡膠手槍","heavyFwd":"噴射橡膠火箭砲","heavyBack":"橡膠鐮刀","heavyUp":"橡膠印章","airLight":"橡膠火山","airHeavy":"橡膠機關槍・墜擊","airSpecial":"橡膠火箭砲・墜擊","specialN":"橡膠手槍・近程","specialB":"橡膠機關槍","specialF":"噴射橡膠子彈","specialU":"橡膠暴風雨","specialD":"橡膠煙火","ultimate":"三檔・巨人槍","ultimate2":"三檔・巨人戰斧","throw":"橡膠抓取","throwBack":"背摔","pistolWindup":"橡膠手槍・蓄勢","pistolMiddle":"橡膠手槍・中程","pistolLong":"橡膠手槍・遠程","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","gearSecond":"二檔・啟動","jetJab":"JET 直拳","jetJabFollow":"JET 連拳","jetStrong":"JET 重拳","jetFinish":"JET 機關槍・終擊","jetGatling":"JET 機關槍","jetGatlingMore":"JET 機關槍・連發","jetRecover":"JET 機關槍・收勢","jetLow":"JET 蹲重拳","jetCharge":"JET 蓄力拳","jetSnap":"JET 短勁拳","jetRising":"JET 上挑拳","jetTriple":"JET 三連拳","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-zorororonoa":{"lightA":"刀鍔打擊","lightB":"二刀流・交叉斬","lightC":"二刀流・橫掃","crouchLight":"下段突刺","crouchHeavy":"貼地橫掃","heavy":"三刀流・三刀斬","heavyFwd":"牛針","heavyBack":"鷹波","airLight":"空中斬","airHeavy":"空中弧月斬","airSpecial":"三刀流・虎狩","specialN":"三十六煩惱鳳","specialF":"鬼斬","specialU":"二刀流・昇龍","specialD":"龍捲風","ultimate":"三刀流奧義・三千世界","ultimate2":"九刀流阿修羅・壹霧銀","throw":"蟹獲","throwBack":"背摔","dashLight":"衝刺輕擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-sanji":{"lightA":"直踢","lightB":"弧月踢","lightC":"胸肉踢擊","crouchLight":"下段踢","crouchHeavy":"滑踢","heavy":"首肉踢擊","heavyFwd":"肩肉踢擊","heavyBack":"首肉踢擊・迴踢","heavyUp":"胸肉踢擊","lightUp":"反禮儀踢擊套餐","airLight":"空中弧月斬","airHeavy":"空中肩肉踢擊","airSpecial":"粗碎","specialN":"惡魔風腳・一級絞肉","specialF":"惡魔風腳・熟燒踢擊","specialU":"惡魔風腳・最高級絞肉","specialB":"惡魔風腳・三重熟燒","specialD":"宴會桌旋風踢","ultimate":"熟燒踢擊","ultimate2":"燒鐵鍋光譜","throw":"羊肉踢擊","throwBack":"背摔","contact_201":"弧月踢・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-kurohige":{"lightA":"掌擊","lightB":"海賊直拳","lightC":"破壞反手擊","crouchLight":"下段拳","crouchHeavy":"震動打擊","heavy":"汀奇之槌","heavyFwd":"棍棒俯衝擊","heavyBack":"上勾拳","heavyUp":"空中暗水","airLight":"翻滾踢擊","airHeavy":"俯衝拳","airSpecial":"大肚壓擊","specialN":"暗水","specialF":"震震・地震拳","specialU":"黑暗昇龍拳","specialD":"黑洞","specialB":"黑暗・漆黑深淵","ultimate":"解放","ultimate2":"黑暗海震","throw":"黑洞擒拿","throwBack":"背摔","contact_201":"海賊直拳・追擊","dashLight":"衝刺輕擊"},"opfa-nami":{"lightA":"天候棒突刺","lightB":"上挑反手擊","lightC":"旋轉","lightUp":"上升冷氣泡","crouchLight":"蹲姿突刺","crouchHeavy":"掃腿","heavy":"棍棒打擊","heavyFwd":"俯衝打擊","heavyUp":"揮臂","heavyBack":"波浪翻擊","airLight":"空中反手擊","airHeavy":"空中弧斬","airSpecial":"空中龍捲風天候","specialN":"雷電天候","specialF":"幻象天候","specialU":"雷電充能揮臂","specialB":"幻象天候・誘餌","specialD":"冷氣泡","ultimate":"幻象天候・幻象妖精","ultimate2":"雷光槍天候","throw":"扒竊","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-chopper":{"lightA":"重量強化・直拳","lightB":"重量強化・勾拳","lightC":"重量強化・反手擊","crouchLight":"重量強化・下段擊","crouchHeavy":"重量強化・上挑橫掃","heavy":"重量強化・大直拳","heavyFwd":"功夫強化","heavyUp":"重量強化・昇龍拳","heavyBack":"角強化","airLight":"飛力強化・爪擊","airHeavy":"重量強化・空中槌","airSpecial":"腕力強化・刻蹄十字架","specialN":"腕力強化・刻蹄","specialF":"重量鑼","specialU":"角強化・刻蹄十字架角","specialB":"腳力強化・刻蹄櫻","specialD":"重量強化・連槌","ultimate":"刻蹄櫻","ultimate2":"怪物強化","throw":"腕力強化・摔投","throwBack":"背摔","contact_220":"重量強化・大直拳・追擊","contact_221":"重量強化・大直拳・追擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-kizaru":{"lightA":"膝擊","lightB":"閃光踢","lightC":"光之弧月","lightUp":"沖天踢","crouchLight":"蹲姿閃光","crouchHeavy":"天叢雲劍・橫掃","heavy":"閃光・連環踢","heavyFwd":"光速踢","heavyBack":"上挑光劍","heavyUp":"天叢雲劍・上升弧斬","airLight":"掌中光束","airHeavy":"天叢雲劍・空中斬","airSpecial":"光之俯衝","specialN":"指尖雷射","specialF":"天叢雲劍","specialB":"閃光・爆裂連擊","specialU":"天叢雲劍・上升","specialD":"八咫鏡","ultimate":"八尺瓊勾玉","ultimate2":"八咫鏡・光線","throw":"光芒連射","throwBack":"背摔","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-aokiji":{"lightA":"冰霜掌","lightB":"冰凍踢擊","lightC":"冰軍刀","lightUp":"冰標槍","crouchLight":"貼地斬","crouchHeavy":"冰錐","heavy":"上將踢擊","heavyFwd":"冰軍刀・上段斬","heavyBack":"冰軍刀・上挑突刺","heavyUp":"冰塊・霜拳","airLight":"空中掌擊","airHeavy":"冰柱墜落","airSpecial":"冰河時代・俯衝","specialN":"冰塊兩棘矛","specialF":"冰時刻","specialU":"冰軍刀・飛升","specialB":"冰球","specialD":"冰河時代","ultimate":"冰塊暴雉嘴","ultimate2":"冰時刻膠囊","throw":"冰時刻・膠囊","throwBack":"背摔","dashLight":"衝刺輕擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-smoker":{"lightA":"煙霧直拳","lightB":"煙霧勾拳","lightC":"十手打擊","crouchLight":"下段十手","crouchHeavy":"掃腿","heavy":"七尺十手","heavyFwd":"十手俯衝","heavyBack":"煙霧之軀","airLight":"空中直拳","airHeavy":"煙霧踢擊","airSpecial":"十手俯刺","specialN":"白拳","specialF":"白煙發射器","specialU":"上升白拳","specialD":"白蔓","specialB":"白蛇","ultimate":"白煙發射器・七尺十手","ultimate2":"白色疾風","throw":"海樓石十手","throwBack":"背摔","contact_201":"煙霧勾拳・追擊","dashLight":"衝刺輕擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-magellan":{"lightA":"獄卒拳","lightB":"鉛掌","lightC":"署長衝鋒","crouchLight":"下段爪擊","crouchHeavy":"毒液橫掃","heavy":"猛獸反擊","heavyFwd":"推進城鍘刀","heavyBack":"獄卒昇龍拳","heavyUp":"上升拳","airLight":"署長弧月斬","airHeavy":"毒液墜擊","airSpecial":"毒球","specialN":"毒龍","specialF":"毒河豚","specialU":"上升毒龍","specialD":"毒雲","specialB":"毒液噴泉","ultimate":"毒之巨兵・地獄之審判","ultimate2":"毒龍・巨大毒龍","throw":"劇毒擁抱","throwBack":"背摔","contact_215":"毒液橫掃・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-xdrake":{"lightA":"軍刀斬","lightB":"斧頭弧月斬","lightC":"雙重橫掃","lightUp":"上挑弧月斬","crouchLight":"下段突刺","crouchHeavy":"異特龍橫掃","heavy":"斧與劍","heavyFwd":"俯衝爪擊","heavyBack":"上挑爪擊","heavyUp":"軍刀上挑","airLight":"空中弧月斬","airHeavy":"異特龍尾擊","airSpecial":"落斧","specialN":"連續刺擊","specialF":"赤旗突進","specialB":"X字灼熱爪","specialU":"上升斬","specialD":"赤旗十字斬","ultimate":"異特龍咬擊","ultimate2":"異特龍衝鋒","throw":"異特龍利爪","throwBack":"背摔","contact_215":"異特龍橫掃・追擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-vivi":{"lightA":"孔雀斷木機","lightB":"上升圓環","lightC":"孔雀斷木機・旋轉環","lightUp":"圓環旋轉","crouchLight":"貼地絲線","crouchHeavy":"雙環橫掃","heavy":"孔雀弦・螺旋","heavyFwd":"孔雀一連斷木機","heavyBack":"孔雀斷木機・輪舞","heavyUp":"孔雀弧月斬","airLight":"空中反手擊","airHeavy":"圓環俯衝","airSpecial":"孔雀弦・線雨","specialN":"跑得快，衝啊！","specialF":"跑得快・滾動孔雀斷木機","specialB":"孔雀斷木機・飛環","specialU":"孔雀斷木機・旋風","specialD":"魅惑香水舞","ultimate":"孔雀斷木機亂舞","ultimate2":"超級快跑鴨部隊","throw":"孔雀斷木機・擁抱","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-roblucci":{"lightA":"閃光指槍","lightB":"指槍","lightC":"指槍・斑","lightUp":"天空指槍","crouchLight":"貼地嵐腳","crouchHeavy":"下段爪擊","heavy":"指槍・斑 1級","heavyBack":"指槍・斑 1級","heavyUp":"指槍「黃蓮」","heavyFwd":"嵐腳「凱鳥」","airLight":"空中嵐腳","airHeavy":"豹之躍","airSpecial":"剃・俯衝","airSpecialD":"剃・俯衝","specialN":"飛指槍","specialB":"嵐腳「豹尾」","specialF":"超指槍・斑","specialU":"天空剃","specialUF":"天空剃","specialD":"豹之爪","ultimate":"六王槍","ultimate2":"六王槍・最大輪","throw":"CP9擒拿","throwBack":"背摔","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-wapol":{"lightA":"爪掌反擊","lightB":"大肚撞擊","lightC":"皇家反擊","crouchLight":"下段爪擊","crouchHeavy":"毛球","heavy":"王者利爪","heavyFwd":"皇家俯衝","heavyBack":"頭部加農砲・煙火","airLight":"空中反手擊","airHeavy":"毛皮陀螺","airSpecial":"空中舌頭加農砲","specialN":"舌頭加農砲","specialF":"吞吞咬擊","specialU":"吞吞衝擊・龍捲風","specialD":"吞吞工廠","specialB":"皇家加農砲","ultimate":"吞吞衝擊・瓦波爾房屋","ultimate2":"吞吞衝擊・瓦波爾坦克","throw":"吞吞・一大口","throwBack":"背摔","contact_201":"大肚撞擊・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-shiki":{"lightA":"掌擊","lightB":"櫻十斬","lightC":"劍腿旋轉","crouchLight":"貼地斬","crouchHeavy":"枯木橫掃","heavy":"旋轉弧月斬","heavyUp":"上挑劍腿","heavyFwd":"飄浮掌","heavyBack":"上升弧月斬","airLight":"俯衝斬","airHeavy":"鬃毛橫掃","airSpecial":"櫻十・螺旋俯衝","specialN":"枯木","specialF":"斬波","specialU":"枯木・反轉弧月斬","specialB":"飄飄・碎片","specialD":"飄飄・浮岩","ultimate":"獅子威","ultimate2":"獅子威・地卷","throw":"飄飄・漂浮","throwBack":"背摔","contact_201":"櫻十斬・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-bartholomewkuma":{"lightA":"肉球","lightB":"側掌","lightC":"雙重推掌","crouchLight":"下段反手擊","crouchHeavy":"暴君衝擊波","heavy":"推掌","heavyFwd":"熊掌","heavyBack":"旋轉反手擊","heavyUp":"空中壓力砲","airLight":"空中連擊","airHeavy":"和平主義者雷射","airSpecial":"暴君墜擊","specialN":"推手壓力砲","specialF":"瞬間移動・壓力砲","specialU":"上升壓力砲","specialD":"擊地熊掌","specialB":"推掌氣泡","ultimate":"熊之衝擊","ultimate2":"和平主義者雷射","throw":"肉球・彈開","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-mihawk":{"lightA":"夜之突刺","lightB":"俯衝斬","lightC":"黑色大弧斬","lightUp":"上升弧斬","crouchLight":"下段突刺","crouchHeavy":"夜之橫掃","heavy":"下劈斬","heavyFwd":"夜之墜擊","heavyBack":"上挑突刺","heavyUp":"天空黑刀","airLight":"空中斬","airHeavy":"空中雙重弧月斬","airSpecial":"黑刀墜擊","specialN":"斬擊・飛行弧月","specialF":"夜之突進","specialB":"黑刀・荊棘","specialU":"天空斬","specialD":"小刀","ultimate":"夜・巨大斬擊","ultimate2":"黑刀一閃","throw":"夜之防禦","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-ivankov":{"lightA":"皇家耳光","lightB":"披風反擊","lightUp":"女王爪擊","lightC":"媚眼","crouchLight":"蹲姿媚眼","crouchHeavy":"扇形橫掃","heavy":"伊娃科夫踢擊","heavyFwd":"頭部俯衝","heavyBack":"垂直踢擊","heavyUp":"伊娃科夫上升踢","airLight":"踵擊","airHeavy":"空中扇擊","airSpecial":"伊娃翻滾","specialN":"死亡媚眼","specialF":"安布里奧鑽孔踢","specialU":"顏面成長荷爾蒙","specialD":"巨頭荷爾蒙","specialB":"人妖旋風","ultimate":"夢打擊處理拳","ultimate2":"銀河媚眼","throw":"零距離媚眼","throwBack":"背摔","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-boahancock":{"lightA":"鞭腿","lightB":"裙擺旋轉","lightUp":"蠍尾踵擊","lightC":"大迴旋踢","crouchLight":"下段踵擊","crouchHeavy":"裙擺橫掃","heavy":"直踢","heavyFwd":"女帝翻踢","heavyBack":"倒轉後踢","heavyUp":"天空踵擊","airLight":"空中膝擊","airHeavy":"空中螺旋","airSpecial":"女帝突進","specialN":"槍吻","specialF":"甜甜甘風","specialU":"戈爾貢翻踢","specialD":"俘虜之箭","specialB":"甜甜・星光","ultimate":"芳香腳","ultimate2":"巨大甜甜甘風","throw":"女帝踢擊","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-eustasskid":{"lightA":"直拳","lightB":"鐵勾拳","lightC":"廢鐵反手擊","lightUp":"上挑拳","crouchLight":"下段拳","crouchHeavy":"廢鐵浪潮","heavy":"磁力拳","heavyFwd":"鐵槌","heavyBack":"大衣旋轉","heavyUp":"鐵昇龍拳","airLight":"空中掌擊","airHeavy":"廢鐵旋轉","airSpecial":"廢鐵墜擊","specialN":"反射","specialF":"磁力吸引","specialB":"廢鐵刀刃","specialU":"廢鐵昇龍拳","specialD":"廢鐵柱","ultimate":"磁氣弦","ultimate2":"磁氣魔人牛","throw":"零距離斥力","throwBack":"背摔","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-shirohige":{"lightA":"震動拳","lightB":"薙刀突刺","lightC":"薙刀雙重斬","lightUp":"薙刀上挑","crouchLight":"刀柄橫掃","crouchHeavy":"貼地橫掃","heavy":"水平斬","heavyFwd":"劈天斬","heavyBack":"上挑斬","heavyUp":"上挑突刺","airLight":"空中拳","airHeavy":"空中旋轉","airSpecial":"薙刀墜擊","specialN":"震震・衝擊波","specialF":"震震・地震拳","specialB":"震震・抓取空氣","specialU":"薙刀旋轉","specialD":"震震・地面衝擊波","ultimate":"海震","ultimate2":"島搖","throw":"紐蓋特擒拿","throwBack":"背摔","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-akainu":{"lightA":"熔岩直拳","lightB":"反手拳","lightC":"岩漿拳","crouchLight":"下段踢擊","crouchHeavy":"擊地","heavy":"火山突進","heavyFwd":"熔岩鞭","heavyBack":"熔岩噴射","heavyUp":"岩漿噴泉","lightUp":"岩漿昇龍拳","airLight":"空中直拳","airHeavy":"天空熔流","airSpecial":"火山墜擊","specialN":"大噴火","specialF":"冥狗","specialU":"噴發火柱","specialD":"岩漿旋輪","specialB":"火山爆發","ultimate":"流星火山","ultimate2":"犬嚙紅蓮","throw":"岩漿擒拿","throwBack":"背摔","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-shanks":{"lightA":"格里芬突刺","lightB":"劍柄追擊","lightC":"霸氣踢擊","crouchLight":"貼地突刺","crouchHeavy":"貼地斬","heavy":"緋紅弧月斬","heavyUp":"弧月斬","heavyFwd":"跳躍斬","heavyBack":"上升斬","airLight":"空中突刺","airHeavy":"空中弧月斬","airSpecial":"俯衝突刺","specialN":"霸氣斬擊波","specialF":"格里芬・突進","specialU":"天空突刺","specialB":"霸氣纏繞","specialD":"霸王色霸氣","ultimate":"神避","ultimate2":"霸王色劍舞","throw":"紅髮墜擊","throwBack":"背摔","hakiWave":"纏繞霸氣・橫掃","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-doflamingo":{"lightA":"踢擊","lightB":"雙重踩擊","lightC":"迴身踵擊","lightUp":"上挑絲線","crouchLight":"蹲姿直拳","crouchHeavy":"滑踢","heavy":"切割線","heavyFwd":"火鶴突進","heavyBack":"上挑踢擊","heavyUp":"繃緊絲線","airLight":"空中踢擊","airHeavy":"羽毛反擊","airSpecial":"火鶴俯衝","specialN":"佛朗明哥踩踏","specialF":"超擊絞鞭","specialB":"絲線・交叉線","specialU":"降無賴線","specialD":"突起絲線","ultimate":"鳥籠","ultimate2":"覺醒","throw":"傀儡","throwBack":"背摔","stompTwo":"踩踏・連踢","stompThree":"踩踏・上踢","blackKnight":"影騎線・黑騎士","stringRecovery":"收線","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-donkrieg":{"lightA":"鐵甲拳","lightB":"拳背追擊","heavy":"戰盾猛擊","crouchLight":"下段盾擊","crouchHeavy":"橫掃槍","airLight":"空中鐵拳","airHeavy":"空中盾擊","specialN":"鐵網","airSpecial":"空中鐵網","specialB":"流星錘","maceWindup":"揮動流星錘","specialD":"地面盾擊","shieldSecond":"戰盾追打","airSpecialD":"墜落盾擊","specialF":"大戰槍・第一擊","lance2":"大戰槍・第二擊","lance3":"大戰槍・第三擊","lance4":"大戰槍・終擊","specialU":"火焰噴射","specialUF":"針刺機關槍","ultimate":"炸彈轟擊","ultimate2":"猛毒瓦斯彈 MH5","siegeBarrage":"爆裂突擊・終結","throw":"捕捉投擲","voyageThrow":"擒拿投擲","voyageThrowBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-sogeking":{"lightA":"面具刺拳","heavy":"兜杖擊","crouchLight":"低位快拳","crouchHeavy":"重掃擊","airLight":"空中輕擊","airHeavy":"空中杖擊","lightB":"面具刺拳・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","aimFire":"火炎星・瞄準","specialN":"火炎星","fireAimed":"火炎星・瞄準彈","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-enel-amaru":{"lightA":"雷神掌","heavy":"雷神重拳","airLight":"空中掌擊","airHeavy":"空中重掌","crouchLight":"雷神掌","crouchHeavy":"雷神重拳","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","specialN":"一億伏特・放電","dischargeRecover":"放電・收勢","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-luffy-eastblue":{"lightA":"正拳","heavy":"短勾拳","crouchLight":"蹲下突拳","crouchHeavy":"橡膠掃腿","airLight":"空中拳","airHeavy":"空中踢","lightB":"正拳・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","specialN":"橡膠火箭砲","bazookaStrong":"橡膠火箭砲・強","charge":"橡膠火箭砲・蓄力","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-zoro-eastblue":{"lightA":"刀柄打","heavy":"拔刀橫斬","crouchLight":"低位刀擊","crouchHeavy":"三刀下斬","airLight":"跳斬","airHeavy":"空中交叉斬","lightB":"刀柄打・追擊","dashLight":"衝刺輕擊","specialN":"鬼斬","oniCross":"鬼斬・交叉斬","charge":"鬼斬・蓄力","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-sanji-eastblue":{"lightA":"脛踢","heavy":"迴旋高踢","crouchLight":"蹲踢","crouchHeavy":"腳跟掃擊","airLight":"飛踢","airHeavy":"空中剪踢","lightB":"脛踢・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","specialN":"仔牛肉踢","vealStrong":"仔牛肉踢・強","kickWhiff":"仔牛肉踢・收腳","kickBounce":"仔牛肉踢・後躍","kickBounceStrong":"仔牛肉踢・後躍","charge":"仔牛肉踢・蓄力","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-nami-eastblue":{"lightA":"杖頭突擊","heavy":"橫杖揮擊","crouchLight":"低位棍擊","crouchHeavy":"掃棍","airLight":"躍起棍擊","airHeavy":"空中下劈","specialN":"旋杖連打","staffRecover":"旋杖連打・收杖","charge":"旋杖連打・蓄力","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},"opfa-usopp-eastblue":{"lightA":"佯攻刺拳","heavy":"木槌揮打","crouchLight":"低位突擊","crouchHeavy":"掃腳","airLight":"空中拍擊","airHeavy":"空中落槌","lightB":"佯攻刺拳・追擊","dashLight":"衝刺輕擊","dashHeavy":"衝刺重擊","specialN":"騙人布五噸鐵鎚","hammerImpact":"騙人布五噸鐵鎚・落鎚","throw":"擒拿投擲","throwBack":"反身投擲","voyageGrip":"擒拿・拋出"},
    "uta":{"lightA":"拍點掌","lightB":"切分拍","lightC":"落拍","lightUp":"高音掌","crouchLight":"低拍","crouchHeavy":"滑步踢","heavy":"強拍","heavyFwd":"延音步","heavyBack":"倒拍","heavyUp":"升八度","airLight":"空拍","airHeavy":"下行音","airSpecial":"空中跳音","specialN":"歌歌・懸停音符","specialF":"歌歌・穿越音階","specialB":"退場換拍","specialU":"高音滑奏","specialD":"低音踏點","ultimate":"副歌齊奏","ultimate2":"終曲・安可","throw":"轉身換拍","throwBack":"謝幕背投"},"carrot":{"lightA":"兔爪突","lightB":"雙爪拍","lightC":"迴身爪","lightUp":"上挑爪","crouchLight":"低位點爪","crouchHeavy":"伏地掃踢","heavy":"蓄電爪","heavyFwd":"飛身撲爪","heavyBack":"反身爪","heavyUp":"兔躍踢","airLight":"空中爪","airHeavy":"飛兔踢","airSpecial":"電擊・空中折返","specialN":"電擊雙爪","specialF":"電氣飛撲","specialB":"折返電爪","specialU":"電擊・躍襲","specialD":"地電掃踢","ultimate":"電光連爪","ultimate2":"雷兔疾走","throw":"兔爪擒拿","throwBack":"躍身反摔"},"rocks":{"lightA":"刀柄短突","lightB":"反刃","lightC":"橫斷","lightUp":"揚刃","crouchLight":"船舷低刺","crouchHeavy":"砍纜","heavy":"劈舵","heavyFwd":"破陣直切","heavyBack":"旋刃","heavyUp":"裂帆上斬","airLight":"空中刺","airHeavy":"落刃","airSpecial":"黑帆墜斬","specialN":"重劍・斷潮","specialF":"奪舵突進","specialB":"逆潮斬","specialU":"斬風上揚","specialD":"海床掠刃","ultimate":"霸氣・斷潮","ultimate2":"王座斬擊","throw":"船長擒摔","throwBack":"反舷背投"},"yamato":{"lightA":"短柄突","lightB":"回柄","lightC":"橫掄","lightUp":"挑棒","crouchLight":"蹲柄點地","crouchHeavy":"低掃金棒","heavy":"落棒","heavyFwd":"踏步斬擊","heavyBack":"返身橫棒","heavyUp":"沖天金棒","airLight":"空中短棒","airHeavy":"墜擊","airSpecial":"霜落","specialN":"鳴鏑","specialF":"踏雪衝","specialB":"鏡山","specialU":"冰牙上挑","specialD":"霜足低掃","ultimate":"雷鳴八卦","ultimate2":"冰牙・雷鳴追擊","throw":"金棒架摔","throwBack":"武士背投"},"lucci-cp0":{"lightA":"指槍","lightB":"連指槍","lightC":"豹爪突刺","lightUp":"豹牙上挑","crouchLight":"伏爪","crouchHeavy":"豹尾低掃","heavy":"嵐腳","heavyFwd":"嵐腳・迅斷","heavyBack":"豹尾返","heavyUp":"升空嵐腳","airLight":"月步刺","airHeavy":"空中嵐腳","airSpecial":"月步俯衝","specialN":"手槍","specialF":"剃・手銃","specialB":"紙繪","specialU":"豹躍嵐腳","specialD":"低空剃","ultimate":"六王槍","ultimate2":"覺醒・最大輪六王槍","throw":"豹爪擒摔","throwBack":"翻身裂地"},"luffy-newworld":{"lightA":"橡膠短拳","lightB":"連環伸拳","lightC":"武裝色直拳","lightUp":"上鉤拳","crouchLight":"掃腿","crouchHeavy":"橡膠鞭","heavy":"武裝色硬化","heavyFwd":"橡膠步槍","heavyBack":"反身掃鞭","heavyUp":"武裝上擊","airLight":"空中伸拳","airHeavy":"橡膠戰斧","airSpecial":"鷹爪踏擊","specialN":"橡膠鷹槍","specialF":"橡膠火拳銃","specialB":"後撤反打","specialU":"鷹式上衝","specialD":"鷹鞭","ultimate":"橡膠灰熊銃","ultimate2":"武裝色・鷹式機關槍","throw":"橡膠繩索","throwBack":"迴旋背摔"},"loki":{"lightA":"錘柄短擊","lightB":"返柄突","lightC":"撞肩推錘","lightUp":"舉柄截擊","crouchLight":"蹲姿柄擊","crouchHeavy":"掃踝橫錘","heavy":"破城錘","heavyFwd":"踏前崩擊","heavyBack":"回身橫掃","heavyUp":"破空挑錘","airLight":"空中撞柄","airHeavy":"落錘","airSpecial":"墜雷錘","specialN":"鳴雷震擊","specialF":"雷錘突進","specialB":"回步反錘","specialU":"雷角上挑","specialD":"雷錘・震地","ultimate":"雷錘・開山","ultimate2":"雷錘・王座崩落","throw":"鐵腕拋擲","throwBack":"背投摔"},"corazon":{"lightA":"掌根探步","lightB":"雙掌連拍","lightC":"拂羽踢","lightUp":"掌緣上挑","crouchLight":"伏身絆足","crouchHeavy":"旋身掃腿","heavy":"羽衣側踢","heavyFwd":"滑步前蹬","heavyBack":"後撤回踢","heavyUp":"挑膝","airLight":"空中短掌","airHeavy":"翻身落踢","specialN":"無聲掌","specialF":"無聲接近","specialB":"寂靜・無聲潛行","specialU":"羽衣飛膝","specialD":"無聲低掃","airSpecial":"靜落","ultimate":"寂靜突襲","ultimate2":"無聲護送","throw":"羽衣擒拿","throwBack":"護身背摔"},"sabo":{"lightA":"短管點擊","lightB":"管尾回敲","lightC":"龍爪追擊","lightUp":"指爪挑擊","crouchLight":"低位點杖","crouchHeavy":"掃管撂足","heavy":"鐵管貫擊","heavyFwd":"踏步穿擊","heavyBack":"反手封路","heavyUp":"龍鉤","airLight":"空中爪擊","airHeavy":"墜管","airSpecial":"炎爪落擊","specialN":"龍爪拳","specialF":"火拳","specialB":"回步截擊","specialU":"昇龍鉤爪","specialD":"龍之氣息","ultimate":"炎龍爪","ultimate2":"火炎龍王","throw":"龍爪扣腕","throwBack":"翻身卸力"},
    "luffy": {"lightA":"橡膠拳","lightB":"橡膠子彈","lightC":"橡膠手槍","crouchLight":"橡膠陀螺","crouchHeavy":"橡膠戰斧","heavy":"噴射橡膠手槍","heavyFwd":"噴射橡膠火箭砲","heavyBack":"橡膠鐮刀","heavyUp":"橡膠印章","airLight":"橡膠火山","airHeavy":"橡膠機關槍・墜擊","airSpecial":"橡膠火箭砲・墜擊","specialN":"橡膠來福槍","specialB":"橡膠機關槍","specialF":"噴射橡膠子彈","specialU":"橡膠暴風雨","specialD":"橡膠煙火","ultimate":"三檔・巨人槍","ultimate2":"三檔・巨人戰斧","throw":"橡膠抓取","throwBack":"背摔"},
    "zoro": {"lightA":"刀鍔打擊","lightB":"二刀流・交叉斬","lightC":"二刀流・橫掃","crouchLight":"下段突刺","crouchHeavy":"貼地橫掃","heavy":"三刀流・三刀斬","heavyFwd":"牛針","heavyBack":"鷹波","airLight":"空中斬","airHeavy":"空中弧月斬","airSpecial":"三刀流・虎狩","specialN":"三十六煩惱鳳","specialF":"鬼斬","specialU":"二刀流・昇龍","specialD":"龍捲風","ultimate":"三刀流奧義・三千世界","ultimate2":"九刀流阿修羅・壹霧銀","throw":"蟹獲","throwBack":"背摔"},
    "nami": {"lightA":"天候棒突刺","lightB":"上挑反手擊","lightC":"旋轉","lightUp":"上升冷氣泡","crouchLight":"蹲姿突刺","crouchHeavy":"掃腿","heavy":"棍棒打擊","heavyFwd":"俯衝打擊","heavyUp":"揮臂","heavyBack":"波浪翻擊","airLight":"空中反手擊","airHeavy":"空中弧斬","airSpecial":"空中龍捲風天候","specialN":"雷電天候","specialF":"幻象天候","specialU":"雷電充能揮臂","specialB":"幻象天候・誘餌","specialD":"冷氣泡","ultimate":"幻象天候・幻象妖精","ultimate2":"雷光槍天候","throw":"扒竊","throwBack":"背摔"},
    "usopp": {"lightA":"掌擊","lightB":"兜之突刺","lightC":"兜・棍棒打擊","crouchLight":"下段兜擊","crouchHeavy":"橡皮筋鞭擊","heavy":"騙人布重錘","heavyFwd":"騙人布鐵槌「5 噸」","heavyBack":"重錘旋轉","heavyUp":"上升旋轉","airLight":"兜之翻滾","airHeavy":"空中騙人布重錘","airSpecial":"綠星","specialN":"必殺・鉛星","specialF":"必殺・火藥星","specialD":"必殺・辣椒星","specialB":"必殺・撒菱地獄","specialU":"兜・騙人布翻滾","ultimate":"騙人布鐵槌「10 噸」","ultimate2":"狙擊王・火鳥星","throw":"衝擊貝","throwBack":"背摔"},
    "sanji": {"lightA":"直踢","lightB":"弧月踢","lightC":"胸肉踢擊","crouchLight":"下段踢","crouchHeavy":"滑踢","heavy":"首肉踢擊","heavyFwd":"肩肉踢擊","heavyBack":"首肉踢擊・迴踢","heavyUp":"胸肉踢擊","lightUp":"反禮儀踢擊套餐","airLight":"空中弧月斬","airHeavy":"空中肩肉踢擊","airSpecial":"粗碎","specialN":"惡魔風腳・一級絞肉","specialF":"惡魔風腳・熟燒踢擊","specialU":"惡魔風腳・最高級絞肉","specialB":"惡魔風腳・三重熟燒","specialD":"宴會桌旋風踢","ultimate":"熟燒踢擊","ultimate2":"燒鐵鍋光譜","throw":"羊肉踢擊","throwBack":"背摔"},
    "chopper": {"lightA":"重量強化・直拳","lightB":"重量強化・勾拳","lightC":"重量強化・反手擊","crouchLight":"重量強化・下段擊","crouchHeavy":"重量強化・上挑橫掃","heavy":"重量強化・大直拳","heavyFwd":"功夫強化","heavyUp":"重量強化・昇龍拳","heavyBack":"角強化","airLight":"飛力強化・爪擊","airHeavy":"重量強化・空中槌","airSpecial":"腕力強化・刻蹄十字架","specialN":"腕力強化・刻蹄","specialF":"重量鑼","specialU":"角強化・刻蹄十字架角","specialB":"腳力強化・刻蹄櫻","specialD":"重量強化・連槌","ultimate":"刻蹄櫻","ultimate2":"怪物強化","throw":"腕力強化・摔投","throwBack":"背摔"},
    "robin": {"lightA":"掌擊","lightB":"八輪花・橫掃","lightC":"四輪花・噴發","crouchLight":"二輪花・鉤爪","crouchHeavy":"四十輪花・絆腿","heavy":"六輪花・耳光","heavyUp":"三十輪花・鞭擊","heavyFwd":"二十輪花・藤蔓","heavyBack":"六輪花・耳光","lightUp":"八輪花・弧月","airLight":"空中掌擊","airHeavy":"手臂鎖鏈","airSpecial":"百花繚亂・翅膀","airSpecialU":"百花繚亂・翅膀飛升","airSpecialF":"百花繚亂・翅膀滑翔","airSpecialD":"百花繚亂・鐮刀","specialB":"百花繚亂・雙重","specialN":"六輪花","specialF":"百花繚亂・手臂樹","specialU":"百花繚亂・翅膀","specialD":"巨大花","ultimate":"千紫萬紅・巨大樹","ultimate2":"千紫萬紅・大樹","throw":"鉤爪","throwBack":"背摔"},
    "franky": {"lightA":"鋼鐵直拳","lightB":"改造勾拳","lightC":"佛朗基機關槍","lightUp":"上挑拳","crouchLight":"下段拳","crouchHeavy":"貼地加農砲","heavy":"鐵勾拳","heavyFwd":"佛朗基鐵槌","heavyBack":"上挑掌","heavyUp":"佛朗基火箭昇龍拳","airLight":"俯衝拳","airHeavy":"空中鐵槌","airSpecial":"佛朗基隕石","specialN":"強壯右手","specialF":"屁股砲","specialB":"鎖鏈拳","specialU":"兵器左手","specialD":"清新火焰","ultimate":"佛朗基火箭砲","ultimate2":"風來砲","throw":"佛朗基拳擊","throwBack":"背摔"},
    "brook": {"lightA":"突刺","lightB":"弧月斬","lightC":"連續突刺","crouchLight":"下段突刺","crouchHeavy":"橫掃","heavy":"雙重突刺","heavyFwd":"跳躍弧月斬","heavyBack":"迴旋","lightUp":"上升弧月斬","heavyUp":"上升迴旋","airLight":"空中突刺","airHeavy":"空中弧月斬","airSpecial":"手杖俯衝","specialN":"催眠曲・音符","specialF":"酒樽舞曲・前進","specialB":"黎明歌・突刺","specialU":"擦弦歌・吹雪斬","specialD":"黃泉之幸","ultimate":"鼻歌三丁・矢筈斬","ultimate2":"靈魂之王・新世界","throw":"燕尾舞曲・前進","throwBack":"背摔"},
    "vivi": {"lightA":"孔雀斷木機","lightB":"上升圓環","lightC":"孔雀斷木機・旋轉環","lightUp":"圓環旋轉","crouchLight":"貼地絲線","crouchHeavy":"雙環橫掃","heavy":"孔雀弦・螺旋","heavyFwd":"孔雀一連斷木機","heavyBack":"孔雀斷木機・輪舞","heavyUp":"孔雀弧月斬","airLight":"空中反手擊","airHeavy":"圓環俯衝","airSpecial":"孔雀弦・線雨","specialN":"跑得快，衝啊！","specialF":"跑得快・滾動孔雀斷木機","specialB":"孔雀斷木機・飛環","specialU":"孔雀斷木機・旋風","specialD":"魅惑香水舞","ultimate":"孔雀斷木機亂舞","ultimate2":"超級快跑鴨部隊","throw":"孔雀斷木機・擁抱","throwBack":"背摔"},
    "ace": {"lightA":"勾拳","lightB":"反手擊","lightC":"火焰爪","lightUp":"上勾拳","crouchLight":"火焰突刺","crouchHeavy":"擊地","heavy":"火拳","heavyFwd":"火槍","heavyBack":"火焰翻踢","heavyUp":"火焰昇龍拳","airLight":"空中橫掃","airHeavy":"光刃","airSpecial":"陽炎","specialN":"火拳","specialF":"火拳・突進","specialB":"炎火・火焰之環","specialU":"火柱","specialD":"炎上網","ultimate":"大炎戒炎帝","ultimate2":"十字火","throw":"火焰擒拿","throwBack":"背摔"},
    "marco": {"lightA":"旋轉踢","lightB":"火焰橫掃","lightC":"直踢","lightUp":"上挑踵擊","crouchLight":"貼地踢擊","crouchHeavy":"不死鳥滑踢","heavy":"利爪","heavyFwd":"俯衝利爪","heavyBack":"上升翼擊","heavyUp":"天空爪","airLight":"跳膝","airHeavy":"火焰弧月斬","airSpecial":"鳳凰印","specialN":"青炎","specialF":"不死鳥飛行","specialB":"不死鳥翻踢","specialU":"不死鳥飛升","specialD":"翼之衝鋒","ultimate":"不死鳥・再生火焰","ultimate2":"鳳凰印・巨大不死鳥俯衝","throw":"反轉利爪","throwBack":"背摔"},
    "whitebeard": {"lightA":"震動拳","lightB":"薙刀突刺","lightC":"薙刀雙重斬","lightUp":"薙刀上挑","crouchLight":"刀柄橫掃","crouchHeavy":"貼地橫掃","heavy":"水平斬","heavyFwd":"劈天斬","heavyBack":"上挑斬","heavyUp":"上挑突刺","airLight":"空中拳","airHeavy":"空中旋轉","airSpecial":"薙刀墜擊","specialN":"震震・衝擊波","specialF":"震震・地震拳","specialB":"震震・抓取空氣","specialU":"薙刀旋轉","specialD":"震震・地面衝擊波","ultimate":"海震","ultimate2":"島搖","throw":"紐蓋特擒拿","throwBack":"背摔"},
    "jinbei": {"lightA":"快掌","lightB":"正拳","lightUp":"海流昇龍拳","lightC":"擊水","crouchLight":"下段掌擊","crouchHeavy":"鯊魚爪","heavy":"蓄力拳","heavyFwd":"鯨鯊踵擊","heavyBack":"水之長槍","heavyUp":"上挑掌","airLight":"滑翔拳","airHeavy":"海流翻擊","airSpecial":"俯衝旋風","specialN":"擊水・驟雨","specialF":"鮫瓦正拳","specialU":"海流拳","specialD":"千枚瓦掌底","specialB":"魚人空手・破防","ultimate":"魚人空手奧義・武賴貫","ultimate2":"鯨鯊演舞","throw":"魚人柔術・水心","throwBack":"背摔"},
    "buggy": {"lightA":"直拳","lightB":"四分五裂拳","lightUp":"上挑踢","lightC":"刀刃爪擊","crouchLight":"下段踢","crouchHeavy":"斧頭橫掃","heavy":"飛手","heavyFwd":"巨斧","heavyBack":"彎刀旋斬","heavyUp":"旋轉斧","airLight":"空中反手擊","airHeavy":"空中彎刀斬","airSpecial":"小丑俯衝","specialN":"四分五裂砲","specialF":"四分五裂煎餅","specialU":"四分五裂緊急逃脫","specialD":"巴奇彈","specialB":"四分五裂・迴力鏢","ultimate":"四分五裂嘉年華","ultimate2":"巴奇船長！！逃犯衝鋒","throw":"四分五裂爪","throwBack":"背摔"},
    "kuro": {"lightA":"迅捷爪擊","lightB":"管家踢擊","lightC":"貓之弧月斬","lightUp":"扇形刀刃","crouchLight":"貼地爪擊","crouchHeavy":"黑貓橫掃","heavy":"貓爪・斬擊","heavyFwd":"反轉踵擊","heavyUp":"上挑獠牙","heavyBack":"後退刀刃","airLight":"展開利爪","airHeavy":"刀刃旋輪","airSpecial":"無聲步・俯衝","specialN":"貓爪","specialF":"無聲步","specialB":"無聲步・後撤","specialU":"上挑爪擊","specialD":"利爪弧月斬","ultimate":"無聲步・黑貓突襲","ultimate2":"杓死","throw":"船長刀刃","throwBack":"背摔"},
    "morgan": {"lightA":"斧頭反手斬","lightB":"斧頭突刺","lightC":"上挑斬","lightUp":"踢腿弧月","crouchLight":"貼地斧斬","crouchHeavy":"上校橫掃","heavy":"劈斬","heavyFwd":"上校鍘刀","heavyBack":"暴君反擊","heavyUp":"上挑斧","airLight":"上校膝擊","airHeavy":"俯衝斧","airSpecial":"上校墜擊","specialN":"斧之衝擊波","specialF":"上校衝鋒","specialB":"處刑","specialU":"暴君弧月斬","specialD":"斧之地震","ultimate":"上校之斧","ultimate2":"斧之旋風","throw":"鋼鐵下顎","throwBack":"背摔"},
    "arlong": {"lightA":"魚人爪擊","lightB":"顎拳","lightC":"斬峰反手斬","lightUp":"上挑爪擊","crouchLight":"斬峰貼地斬","crouchHeavy":"斬峰橫掃","heavy":"牙齦","heavyFwd":"斬峰俯衝","heavyBack":"斬峰旋斬","heavyUp":"斬峰上挑斬","airLight":"空中直拳","airHeavy":"斬峰空中斬","airSpecial":"鯊魚飛箭・俯衝","specialN":"擊水","specialF":"鯊魚飛箭","specialB":"牙","specialU":"鯊魚飛箭・上升","specialD":"斬峰・弧月斬","ultimate":"鯊魚牙","ultimate2":"斬峰・迴旋斬","throw":"魚人擒拿","throwBack":"背摔"},
    "foxy": {"lightA":"直拳","lightB":"右直拳","lightC":"尖刺拳套","lightUp":"拳套沖天","crouchLight":"蹲姿直拳","crouchHeavy":"倒立橫掃","heavy":"投擲拳套","heavyFwd":"狐狸拳套","heavyBack":"假裝沮喪","heavyUp":"狐狸勾拳","airLight":"跳躍直拳","airHeavy":"飛拳套","airSpecial":"遲緩光線俯衝","specialN":"遲緩光線","specialF":"遲緩光線劍","specialB":"炸藥","specialU":"狐狸昇龍拳","specialD":"陷阱重錘","ultimate":"遲緩光線・連射","ultimate2":"猩猩打拳機13號","throw":"娜美面具","throwBack":"背摔"},
    "crocodile": {"lightA":"沙掌","lightB":"踢擊","lightUp":"黃金弧月上挑斬","lightC":"黃金鉤","crouchLight":"下段勾拳","crouchHeavy":"地乾","heavy":"黃金鉤・弧月斬","heavyFwd":"飛鉤","heavyBack":"沙之軀","heavyUp":"弧月形沙丘","airLight":"空中掌擊","airHeavy":"沙刃","airSpecial":"俯衝弧月斬","specialN":"新月形沙丘","specialF":"毒鉤","specialU":"沙漠寶刀","specialD":"沙漠寶刀","specialB":"沙嵐","ultimate":"沙嵐・重","ultimate2":"沙漠金剛寶刀","throw":"侵蝕輪迴・木乃伊化","throwBack":"背摔"},
    "mr1": {"lightA":"上挑拳","lightB":"鋼鐵直拳","lightC":"鋸拳","lightUp":"上挑爪","crouchLight":"下段爪擊","crouchHeavy":"鋼鐵鐮刀","heavy":"腿刃","heavyFwd":"鋼鐵衝鋒","heavyBack":"背刃","heavyUp":"鋼鐵弧月斬","airLight":"空中直拳","airHeavy":"空中腿刃","airSpecial":"鋼鐵俯衝","specialN":"鋼鐵利爪","specialF":"螺旋拔斬","specialB":"鋼鐵旋輪","specialU":"微塵斬","specialD":"全身刀刃","ultimate":"原子斬","ultimate2":"滅裂雛菊斬","throw":"刀刃擒拿","throwBack":"背摔"},
    "mr2": {"lightA":"足尖踢","lightB":"拍擊踢","lightC":"鞭腿踢","lightUp":"畫圈踢","crouchLight":"擦地踢","crouchHeavy":"大橫掃踢","heavy":"大拋腿","heavyFwd":"大跳躍","heavyBack":"迴旋","heavyUp":"空中擊腿","airLight":"交叉跳","airHeavy":"大劈腿","airSpecial":"天鵝俯衝","airSpecialD":"天鵝俯衝","specialN":"一、二、三","specialF":"白鳥阿拉貝斯克","specialB":"模仿蒙太奇","specialU":"天鵝飛升","specialD":"人妖拳法・旋轉","ultimate":"人妖之道","ultimate2":"那個冬日天空的回憶","throw":"模仿記憶","throwBack":"背摔"},
    "hancock": {"lightA":"鞭腿","lightB":"裙擺旋轉","lightUp":"蠍尾踵擊","lightC":"大迴旋踢","crouchLight":"下段踵擊","crouchHeavy":"裙擺橫掃","heavy":"直踢","heavyFwd":"女帝翻踢","heavyBack":"倒轉後踢","heavyUp":"天空踵擊","airLight":"空中膝擊","airHeavy":"空中螺旋","airSpecial":"女帝突進","specialN":"槍吻","specialF":"甜甜甘風","specialU":"戈爾貢翻踢","specialD":"俘虜之箭","specialB":"甜甜・星光","ultimate":"芳香腳","ultimate2":"巨大甜甜甘風","throw":"女帝踢擊","throwBack":"背摔"},
    "mihawk": {"lightA":"夜之突刺","lightB":"俯衝斬","lightC":"黑色大弧斬","lightUp":"上升弧斬","crouchLight":"下段突刺","crouchHeavy":"夜之橫掃","heavy":"下劈斬","heavyFwd":"夜之墜擊","heavyBack":"上挑突刺","heavyUp":"天空黑刀","airLight":"空中斬","airHeavy":"空中雙重弧月斬","airSpecial":"黑刀墜擊","specialN":"斬擊・飛行弧月","specialF":"夜之突進","specialB":"黑刀・荊棘","specialU":"天空斬","specialD":"小刀","ultimate":"夜・巨大斬擊","ultimate2":"黑刀一閃","throw":"夜之防禦","throwBack":"背摔"},
    "doflamingo": {"lightA":"踢擊","lightB":"雙重踩擊","lightC":"迴身踵擊","lightUp":"上挑絲線","crouchLight":"蹲姿直拳","crouchHeavy":"滑踢","heavy":"切割線","heavyFwd":"火鶴突進","heavyBack":"上挑踢擊","heavyUp":"繃緊絲線","airLight":"空中踢擊","airHeavy":"羽毛反擊","airSpecial":"火鶴俯衝","specialN":"彈線","specialF":"超擊絞鞭","specialB":"絲線・交叉線","specialU":"降無賴線","specialD":"突起絲線","ultimate":"鳥籠","ultimate2":"覺醒","throw":"傀儡","throwBack":"背摔"},
    "kuma": {"lightA":"肉球","lightB":"側掌","lightC":"雙重推掌","crouchLight":"下段反手擊","crouchHeavy":"暴君衝擊波","heavy":"推掌","heavyFwd":"熊掌","heavyBack":"旋轉反手擊","heavyUp":"空中壓力砲","airLight":"空中連擊","airHeavy":"和平主義者雷射","airSpecial":"暴君墜擊","specialN":"推手壓力砲","specialF":"瞬間移動・壓力砲","specialU":"上升壓力砲","specialD":"擊地熊掌","specialB":"推掌氣泡","ultimate":"熊之衝擊","ultimate2":"和平主義者雷射","throw":"肉球・彈開","throwBack":"背摔"},
    "perona": {"lightA":"陽傘上挑","lightB":"陽傘反擊","lightC":"花飾突刺","lightUp":"上挑陽傘","crouchLight":"長靴踢","heavy":"陽傘旋轉","heavyFwd":"陽傘推擊","heavyBack":"陽傘盾","heavyUp":"陽傘飛升","crouchHeavy":"陽傘橫掃","airLight":"空中斬","airHeavy":"陽傘俯衝","specialN":"迷你幽靈","specialF":"特大幽靈","specialB":"消極幽靈","specialU":"神風幽靈","specialD":"靈魂出竅","airSpecial":"迷你幽靈俯衝","ultimate":"幽靈群","ultimate2":"夢魘幽靈","throw":"幽靈穿越","throwBack":"背摔"},
    "ivankov": {"lightA":"皇家耳光","lightB":"披風反擊","lightUp":"女王爪擊","lightC":"媚眼","crouchLight":"蹲姿媚眼","crouchHeavy":"扇形橫掃","heavy":"伊娃科夫踢擊","heavyFwd":"頭部俯衝","heavyBack":"垂直踢擊","heavyUp":"伊娃科夫上升踢","airLight":"踵擊","airHeavy":"空中扇擊","airSpecial":"伊娃翻滾","specialN":"死亡媚眼","specialF":"安布里奧鑽孔踢","specialU":"顏面成長荷爾蒙","specialD":"巨頭荷爾蒙","specialB":"人妖旋風","ultimate":"夢打擊處理拳","ultimate2":"銀河媚眼","throw":"零距離媚眼","throwBack":"背摔"},
    "magellan": {"lightA":"獄卒拳","lightB":"鉛掌","lightC":"署長衝鋒","crouchLight":"下段爪擊","crouchHeavy":"毒液橫掃","heavy":"猛獸反擊","heavyFwd":"推進城鍘刀","heavyBack":"獄卒昇龍拳","heavyUp":"上升拳","airLight":"署長弧月斬","airHeavy":"毒液墜擊","airSpecial":"毒球","specialN":"毒龍","specialF":"毒河豚","specialU":"上升毒龍","specialD":"毒雲","specialB":"毒液噴泉","ultimate":"毒之巨兵・地獄之審判","ultimate2":"毒龍・巨大毒龍","throw":"劇毒擁抱","throwBack":"背摔"},
    "hody": {"lightA":"爪擊","lightB":"側踢","lightUp":"三叉戟上挑","lightC":"旋轉反手擊","crouchLight":"下段突刺","crouchHeavy":"三叉戟橫掃","heavy":"三叉戟突刺","heavyFwd":"矢武鮫","heavyBack":"上挑突刺","heavyUp":"三叉戟螺旋","airLight":"俯衝拳","airHeavy":"三叉戟翻擊","airSpecial":"鯊魚飛箭・俯衝","specialN":"擊水","specialF":"鯊魚飛箭","specialU":"鯊魚三叉戟","specialD":"威嚇道場","specialB":"鯊魚突進","ultimate":"擊水・洪流","ultimate2":"能量類固醇・怪物形態","throw":"鯊魚咬擊","throwBack":"背摔"},
    "vanderdecken": {"lightA":"反手掌","lightB":"長靴踢","lightC":"披風旋轉","crouchLight":"下段踢","crouchHeavy":"斧頭橫掃","heavy":"戰斧","heavyFwd":"劊子手之斧","heavyBack":"交叉斧","airLight":"伸手","airHeavy":"空中雙斧","airSpecial":"雙斧俯衝","specialN":"靶靶之斧","specialB":"追蹤匕首","specialF":"雙斧突進","specialU":"雙斧旋風","specialD":"連環箭","ultimate":"靶靶・兵器洪流","ultimate2":"直到地獄的盡頭！","throw":"靶之手","throwBack":"背摔"},
    "caribou": {"lightA":"袖袍反擊","lightB":"袖袍鞭擊","lightC":"巨大袖袍","crouchLight":"下段爪擊","crouchHeavy":"沼澤滑踢","heavy":"袖袍長鞭","heavyFwd":"刺刀","heavyBack":"泥濘之軀","airLight":"空中袖擊","airHeavy":"披風旋轉","airSpecial":"刺刀俯衝","specialN":"手槍射擊","specialF":"沼澤・泥矛","specialU":"泥濘噴發","specialD":"沼澤・無底深淵","specialB":"機關槍・彈雨","ultimate":"卡里布海賊團・進攻！","ultimate2":"無底沼澤","throw":"泥手・連射","throwBack":"背摔"},
    "law": {"lightA":"下段踢","lightB":"迴旋踢","lightUp":"上挑踢擊","lightC":"刀鞘反擊","crouchLight":"蹲姿斬擊","crouchHeavy":"強力橫掃","heavy":"鬼哭・居合","heavyFwd":"鬼哭・俯衝斬","heavyBack":"鬼哭・大弧斬","heavyUp":"鬼哭・天空突刺","airLight":"空中踢擊","airHeavy":"鬼哭・反轉斬","airSpecial":"鬼哭・旋風","specialN":"高周波手術刀","specialF":"注射射擊","specialU":"指揮棒","specialD":"屠宰場・電擊休克","specialB":"手術空間・屠宰場","ultimate":"手術空間・切斷","ultimate2":"K・手術空間・穿刺波動","throw":"心脈切割","throwBack":"背摔"},
    "kid": {"lightA":"直拳","lightB":"鐵勾拳","lightC":"廢鐵反手擊","lightUp":"上挑拳","crouchLight":"下段拳","crouchHeavy":"廢鐵浪潮","heavy":"磁力拳","heavyFwd":"鐵槌","heavyBack":"大衣旋轉","heavyUp":"鐵昇龍拳","airLight":"空中掌擊","airHeavy":"廢鐵旋轉","airSpecial":"廢鐵墜擊","specialN":"反射","specialF":"磁力吸引","specialB":"廢鐵刀刃","specialU":"廢鐵昇龍拳","specialD":"廢鐵柱","ultimate":"磁氣弦","ultimate2":"磁氣魔人牛","throw":"零距離斥力","throwBack":"背摔"},
    "killer": {"lightA":"懲罰者斬擊","lightB":"懲罰者突刺","lightC":"懲罰者鋸刃","lightUp":"上挑踵擊","crouchLight":"貼地鐮刀","heavy":"大弧月斬","heavyFwd":"俯衝鐮刀","heavyBack":"殺戮迴旋","heavyUp":"上升鐮刀","crouchHeavy":"滑行橫掃","airLight":"跳踢","airHeavy":"空中懲罰者","airSpecial":"殺戮俯衝","airSpecialD":"垂直俯衝","specialN":"鎌鼬","specialF":"懲罰者・突進","specialB":"殺戮跳躍","specialU":"上升懲罰者","specialD":"懲罰者・貼地橫掃","ultimate":"懲罰者・大屠殺","ultimate2":"鎌音擊","throw":"鐮藏","throwBack":"背摔"},
    "drake": {"lightA":"軍刀斬","lightB":"斧頭弧月斬","lightC":"雙重橫掃","lightUp":"上挑弧月斬","crouchLight":"下段突刺","crouchHeavy":"異特龍橫掃","heavy":"斧與劍","heavyFwd":"俯衝爪擊","heavyBack":"上挑爪擊","heavyUp":"軍刀上挑","airLight":"空中弧月斬","airHeavy":"異特龍尾擊","airSpecial":"落斧","specialN":"連續刺擊","specialF":"赤旗突進","specialB":"X字灼熱爪","specialU":"上升斬","specialD":"赤旗十字斬","ultimate":"異特龍咬擊","ultimate2":"異特龍衝鋒","throw":"異特龍利爪","throwBack":"背摔"},
    "wapol": {"lightA":"爪掌反擊","lightB":"大肚撞擊","lightC":"皇家反擊","crouchLight":"下段爪擊","crouchHeavy":"毛球","heavy":"王者利爪","heavyFwd":"皇家俯衝","heavyBack":"頭部加農砲・煙火","airLight":"空中反手擊","airHeavy":"毛皮陀螺","airSpecial":"空中舌頭加農砲","specialN":"舌頭加農砲","specialF":"吞吞咬擊","specialU":"吞吞衝擊・龍捲風","specialD":"吞吞工廠","specialB":"皇家加農砲","ultimate":"吞吞衝擊・瓦波爾房屋","ultimate2":"吞吞衝擊・瓦波爾坦克","throw":"吞吞・一大口","throwBack":"背摔"},
    "enel": {"lightA":"雷指","lightB":"雷神棍反擊","lightUp":"天空火花","lightC":"棍棒翻擊","crouchLight":"下段突刺","crouchHeavy":"雷電橫掃","heavy":"大橫掃","heavyFwd":"雷神三叉戟","heavyBack":"雷鳥・雷球","heavyUp":"天空螺旋","airLight":"電擊掌","airHeavy":"空中斬","airSpecial":"雷光俯衝","specialN":"雷鳥","specialF":"雷獸・光束","specialB":"雷龍","specialU":"雷獸・1 000 000 伏特","specialD":"神之制裁","ultimate":"萬雷","ultimate2":"二億伏特雷神","throw":"放電","throwBack":"背摔"},
    "lucci": {"lightA":"閃光指槍","lightB":"指槍","lightC":"指槍・斑","lightUp":"天空指槍","crouchLight":"貼地嵐腳","crouchHeavy":"下段爪擊","heavy":"指槍・斑 1級","heavyBack":"指槍・斑 1級","heavyUp":"指槍「黃蓮」","heavyFwd":"嵐腳「凱鳥」","airLight":"空中嵐腳","airHeavy":"豹之躍","airSpecial":"剃・俯衝","airSpecialD":"剃・俯衝","specialN":"飛指槍","specialB":"嵐腳「豹尾」","specialF":"超指槍・斑","specialU":"天空剃","specialUF":"天空剃","specialD":"豹之爪","ultimate":"六王槍","ultimate2":"六王槍・最大輪","throw":"CP9擒拿","throwBack":"背摔"},
    "kaku": {"lightA":"上升斬","lightB":"交叉反手斬","lightC":"雙劍弧月斬","lightUp":"反轉弧月斬","crouchLight":"貼地突刺","crouchHeavy":"嵐腳橫掃","heavy":"斬擊踢","heavyBack":"紙繪","heavyUp":"嵐腳「白雷」","heavyFwd":"剃","airLight":"空中踢","airHeavy":"雙劍旋風","airSpecial":"月步・嵐腳「亂」","specialN":"嵐腳「線」","specialF":"鼻槍","specialU":"嵐腳「龍斷」","specialD":"鐵塊・麒麟時雨","specialB":"猛竹林","ultimate":"嵐腳「周斷」","ultimate2":"極・鼻槍「麒麟萬射櫓」","throw":"鎌麒麟","throwBack":"背摔"},
    "shiki": {"lightA":"掌擊","lightB":"櫻十斬","lightC":"劍腿旋轉","crouchLight":"貼地斬","crouchHeavy":"枯木橫掃","heavy":"旋轉弧月斬","heavyUp":"上挑劍腿","heavyFwd":"飄浮掌","heavyBack":"上升弧月斬","airLight":"俯衝斬","airHeavy":"鬃毛橫掃","airSpecial":"櫻十・螺旋俯衝","specialN":"枯木","specialF":"斬波","specialU":"枯木・反轉弧月斬","specialB":"飄飄・碎片","specialD":"飄飄・浮岩","ultimate":"獅子威","ultimate2":"獅子威・地卷","throw":"飄飄・漂浮","throwBack":"背摔"},
    "shanks": {"lightA":"格里芬突刺","lightB":"旋轉踢","lightC":"霸氣踢擊","crouchLight":"貼地突刺","crouchHeavy":"貼地斬","heavy":"緋紅弧月斬","heavyUp":"弧月斬","heavyFwd":"跳躍斬","heavyBack":"上升斬","airLight":"空中突刺","airHeavy":"空中弧月斬","airSpecial":"俯衝突刺","specialN":"霸氣斬擊波","specialF":"格里芬・突進","specialU":"天空突刺","specialB":"紅髮霸氣","specialD":"霸王色霸氣","ultimate":"神避","ultimate2":"霸王色劍舞","throw":"紅髮墜擊","throwBack":"背摔"},
    "blackbeard": {"lightA":"掌擊","lightB":"海賊直拳","lightC":"破壞反手擊","crouchLight":"下段拳","crouchHeavy":"震動打擊","heavy":"汀奇之槌","heavyFwd":"棍棒俯衝擊","heavyBack":"上勾拳","heavyUp":"空中暗水","airLight":"翻滾踢擊","airHeavy":"俯衝拳","airSpecial":"大肚壓擊","specialN":"暗水","specialF":"震震・地震拳","specialU":"黑暗昇龍拳","specialD":"黑洞","specialB":"黑暗・漆黑深淵","ultimate":"解放","ultimate2":"黑暗海震","throw":"黑洞擒拿","throwBack":"背摔"},
    "kaido": {"lightA":"肩撞","lightB":"四皇膝擊","lightC":"旋轉反手擊","lightUp":"上挑拳","crouchLight":"八齋戒貼地擊","crouchHeavy":"踐踏","heavy":"八齋戒","heavyFwd":"雷鳴八卦","heavyBack":"四皇衝鋒","heavyUp":"八齋戒上挑擊","airLight":"八齋戒空中擊","airHeavy":"八齋戒俯衝擊","airSpecial":"降三世引奈落","specialN":"人獸型雷鳴八卦","specialF":"雙重旋擊","specialB":"狼牙棒連打","specialU":"壞風","specialD":"粉碎棍擊","ultimate":"熱息","ultimate2":"龍捲風","throw":"龍之擒拿","throwBack":"背摔"},
    "katakuri": {"lightA":"上段踢","lightB":"麻糬拳","lightC":"飛踢","lightUp":"麻糬上挑拳","crouchLight":"匍匐麻糬臂","crouchHeavy":"麻糬尖柱","heavy":"麻糬連打","heavyFwd":"斬切餅","heavyBack":"麻糬之牆","heavyUp":"麻糬鞭","airLight":"俯衝拳","airHeavy":"空中踢擊","airSpecial":"年糕突刺","specialN":"角餅","specialF":"麻糬甜甜圈拳","specialB":"預見未來","specialU":"麻糬柱","specialD":"流動糯團","ultimate":"烤年糕","ultimate2":"怪力年糕","throw":"麻糬擁抱","throwBack":"背摔"},
    "coby": {"lightA":"右直拳","lightB":"掌擊","lightC":"旋轉反手擊","crouchLight":"下段勾拳","crouchHeavy":"旋轉橫掃","heavy":"海軍勾拳","heavyFwd":"俯衝踢","heavyBack":"嵐腳","airLight":"跳膝","airHeavy":"空中嵐腳","airSpecial":"剃・俯衝","specialN":"指槍","specialF":"剃","specialU":"跳躍昇龍拳","specialD":"拼命俯衝","specialB":"到此為止！！","ultimate":"六式・克比與貝魯梅伯","ultimate2":"見聞色・覺醒","throw":"連續拳","throwBack":"背摔"},
    "tashigi": {"lightA":"閃電突刺","lightB":"貼地斬","lightC":"時雨旋風","lightUp":"上挑斬","crouchLight":"下段橫掃","crouchHeavy":"掃腿","heavy":"袈裟斬","heavyFwd":"唐竹割","heavyBack":"燕返","heavyUp":"燕上挑斬","airLight":"俯衝突刺","airHeavy":"跳躍斬擊","airSpecial":"時雨・落花","specialN":"時雨・斬風","specialF":"時雨・突刺","specialB":"居合・時雨返","specialU":"時雨・上升突刺","specialD":"時雨・地突","ultimate":"時雨・風之牙","ultimate2":"時雨・浪之牙","throw":"刀背打","throwBack":"背摔"},
    "smoker": {"lightA":"煙霧直拳","lightB":"煙霧勾拳","lightC":"十手打擊","crouchLight":"下段十手","crouchHeavy":"掃腿","heavy":"七尺十手","heavyFwd":"十手俯衝","heavyBack":"煙霧之軀","airLight":"空中直拳","airHeavy":"煙霧踢擊","airSpecial":"十手俯刺","specialN":"白拳","specialF":"白煙發射器","specialU":"上升白拳","specialD":"白蔓","specialB":"白蛇","ultimate":"白煙發射器・七尺十手","ultimate2":"白色疾風","throw":"海樓石十手","throwBack":"背摔"},
    "garp": {"lightA":"中將直拳","lightB":"鐵勾拳","lightC":"鐵頭功","lightUp":"上挑拳","crouchLight":"下段直拳","crouchHeavy":"貼地拳","heavy":"鐵拳","heavyFwd":"砲彈拳","heavyBack":"愛之拳","heavyUp":"鐵昇龍拳","airLight":"俯衝踢","airHeavy":"空中鐵槌","airSpecial":"空中拳骨隕石","specialN":"拳骨隕石","specialF":"巨大砲彈","specialB":"武裝色霸氣","specialU":"上升拳","specialD":"連續槌擊","ultimate":"拳骨流星群","ultimate2":"銀河衝擊","throw":"爺爺的教訓","throwBack":"背摔"},
    "aokiji": {"lightA":"冰霜掌","lightB":"冰凍踢擊","lightC":"冰軍刀","lightUp":"冰標槍","crouchLight":"貼地斬","crouchHeavy":"冰錐","heavy":"上將踢擊","heavyFwd":"冰軍刀・上段斬","heavyBack":"冰軍刀・上挑突刺","heavyUp":"冰塊・霜拳","airLight":"空中掌擊","airHeavy":"冰柱墜落","airSpecial":"冰河時代・俯衝","specialN":"冰塊兩棘矛","specialF":"冰時刻","specialU":"冰軍刀・飛升","specialB":"冰球","specialD":"冰河時代","ultimate":"冰塊暴雉嘴","ultimate2":"冰時刻膠囊","throw":"冰時刻・膠囊","throwBack":"背摔"},
    "kizaru": {"lightA":"膝擊","lightB":"閃光踢","lightC":"光之弧月","lightUp":"沖天踢","crouchLight":"蹲姿閃光","crouchHeavy":"天叢雲劍・橫掃","heavy":"閃光・連環踢","heavyFwd":"光速踢","heavyBack":"上挑光劍","heavyUp":"天叢雲劍・上升弧斬","airLight":"掌中光束","airHeavy":"天叢雲劍・空中斬","airSpecial":"光之俯衝","specialN":"指尖雷射","specialF":"天叢雲劍","specialB":"閃光・爆裂連擊","specialU":"天叢雲劍・上升","specialD":"八咫鏡","ultimate":"八尺瓊勾玉","ultimate2":"八咫鏡・光線","throw":"光芒連射","throwBack":"背摔"},
    "akainu": {"lightA":"熔岩直拳","lightB":"反手拳","lightC":"岩漿拳","crouchLight":"下段踢擊","crouchHeavy":"擊地","heavy":"火山突進","heavyFwd":"熔岩鞭","heavyBack":"熔岩噴射","heavyUp":"岩漿噴泉","lightUp":"岩漿昇龍拳","airLight":"空中直拳","airHeavy":"天空熔流","airSpecial":"火山墜擊","specialN":"大噴火","specialF":"冥狗","specialU":"噴發火柱","specialD":"岩漿旋輪","specialB":"火山爆發","ultimate":"流星火山","ultimate2":"犬嚙紅蓮","throw":"岩漿擒拿","throwBack":"背摔"},
    "roger": {"lightA":"艾斯之斬","lightB":"下劈斬","lightC":"艾斯連刺","lightUp":"沖天斬","crouchLight":"貼地斬","crouchHeavy":"霸王橫掃","heavy":"王者之斬","heavyFwd":"艾斯突斬","heavyBack":"上升弧月斬","heavyUp":"霸王色弧斬","airLight":"空中突刺","airHeavy":"俯衝弧月斬","airSpecial":"俯衝射擊","specialN":"霸王飛行斬擊","specialF":"霸王突進","specialB":"船長手槍","specialU":"霸王色・上升斬","specialD":"霸王色霸氣・劈天","ultimate":"艾斯・霸王色纏繞","ultimate2":"神避・海賊王","throw":"王者擒拿","throwBack":"背摔"}
  };

  const installedEngineVersion = "opfa-install-v1:ddddb40af4de6c43.a20fd8f27a3161b9.4f07f5500db14596.a3452ebbb57bcc53.ecbbf0aa.86f71d4b";
  const sourceStats = {"opfa-luffy-v2":[1000,100,100,1.2,4.5,9],"opfa-zorororonoa":[1000,100,100,1.2,4.5,8.5],"opfa-sanji":[1000,100,100,1.2,5.5,8.5],"opfa-shirohige":[1100,100,100,1,6,8],"opfa-shanks":[1000,100,100,1.4,5.5,8.5],"opfa-kurohige":[1100,95,100,1,6,8],"opfa-coby":[900,100,100,1.4,5.5,9],"opfa-monkeydgarp":[1050,100,100,1.2,4.5,8.5],"opfa-sengoku":[1100,100,100,1.2,7,8.5],"opfa-usopp":[900,95,100,1,4,9],"opfa-nami":[850,90,100,1,4,8.5],"opfa-chopper":[850,100,100,1.2,4.5,8],"opfa-marco":[950,100,100,1.4,5.5,8.5],"opfa-ace":[900,100,100,1.2,4.5,8.5],"opfa-jozu":[1050,100,100,1,6,7.5],"opfa-kizaru":[900,100,95,1.4,8,9],"opfa-aokiji":[1000,95,100,1,6,9],"opfa-akainu":[1050,100,100,1,4,9],"opfa-nicorobin":[1000,100,100,1.2,4.5,9],"opfa-franky":[1050,100,100,1,4,8.5],"opfa-brook":[1000,100,100,1.4,8,8],"opfa-crocodile":[1000,100,100,1.2,4.5,8.5],"opfa-mr1-daz-bones":[1050,100,100,1.4,5.5,7.5],"opfa-mr2-bon-kure":[1000,100,100,1.4,5.5,9],"opfa-smoker":[1000,100,100,1.2,4.5,8.5],"opfa-tashigi":[1000,100,100,1.4,5.5,8.5],"opfa-magellan":[1050,100,100,1,6,8.5],"opfa-eustasskid":[1000,100,100,1,7,8.5],"opfa-xdrake":[1050,100,100,1.2,4.5,8.5],"opfa-trafalgarlaw":[1000,100,100,1.2,4.5,8.5],"opfa-mr3-galdino":[900,95,100,1,6,8.5],"opfa-missdoublefinger":[1000,100,100,1.2,7,7],"opfa-vivi":[950,100,100,1.2,6,9],"opfa-jabura":[1000,95,100,1.4,5.5,8.5],"opfa-kaku":[1000,100,100,1.2,4.5,8.5],"opfa-roblucci":[1000,100,100,1.4,8,8.5],"opfa-buggy":[900,100,100,1.2,4.5,8.5],"opfa-kuro":[850,100,100,1.4,5.5,8.5],"opfa-donkrieg":[950,100,100,1,4,8],"opfa-arlong":[1000,105,90,1.4,8,8.5],"opfa-wapol":[950,100,100,1,4,8],"opfa-shiki":[1000,100,100,1.2,5.5,8.5],"opfa-bartholomewkuma":[1100,100,100,1,6,7.5],"opfa-mihawk":[950,100,100,1.2,7,8.5],"opfa-kalifa":[950,100,100,1,4,8.5],"opfa-enel":[950,100,100,1.2,7,8.5],"opfa-wiper":[950,95,100,1.4,8,9],"opfa-jesusburgess":[1100,100,100,1,6,8],"opfa-jinbei":[1050,100,100,1,6,7.5],"opfa-ivankov":[1000,100,100,1.2,7,8.5],"opfa-perona":[850,100,100,1,4,8.5],"opfa-geckomoria":[1100,100,100,0.75,3,6],"opfa-boahancock":[1000,100,100,1.2,4.5,9],"opfa-doflamingo":[1000,100,100,1.2,7,9],"opfa-enel-amaru":[800,100,100,1.2,7,7],"opfa-luffy-eastblue":[1000,100,100,1.2,4.5,9],"opfa-nami-eastblue":[850,90,100,1,4,8.5],"opfa-sanji-eastblue":[1000,100,100,1.2,5.5,8.5],"opfa-sogeking":[1000,100,100,1,5.5,9],"opfa-usopp-eastblue":[900,95,100,1,4,9],"opfa-zoro-eastblue":[1000,100,100,1.2,4.5,8.5]};
  const sourceIds = Object.keys(sourceStats);
  function originalPartySelection({available, selected, owner, current, cursor, controlled, canResume, error, portrait}) {
    const slots = available.map(fighter => {
      const id = escape(fighter.id), name = escape(fighter.name);
      return `<button type="button" class="opfa-cell" aria-pressed="${fighter.id === selected.id}" aria-label="${name}" data-fighting-action="preview-character" data-fighting-character="${id}"><img src="${portrait(fighter.id,"face")}" alt=""><span>${name}</span></button>`;
    }).join("");
    const name = escape(selected.name);
    const confirm = controlled
      ? `<button type="button" class="opfa-confirm" data-fighting-action="pick-character" data-player-id="${escape(current.playerId)}" data-fighting-character="${escape(selected.id)}">確定使用${name}</button>`
      : `<span>等待${escape(owner.name)}選定角色</span>`;
    return `<section class="fighting-tournament opfa-casting" data-opfa-original="true"><header><h2>選擇鬥士</h2><p>${escape(owner.name)}・第 ${cursor + 1} 順位</p></header>
      <div class="opfa-cast-body"><div class="opfa-cast-roster"><h3>可選角色 <small>${available.length} 人</small></h3><div class="opfa-cells" role="group" aria-label="OPFA 角色">${slots}</div></div>
      <figure class="opfa-cast-preview"><img src="${portrait(selected.id,"art")}" alt=""><figcaption><small>${escape(selected.title || "")}</small><strong>${name}</strong>${fighterAttributes(selected.id, installedEngineVersion)}</figcaption></figure></div>
      ${error ? `<p role="alert">${escape(error)}</p>` : ""}<footer>${canResume ? '<button type="button" data-fighting-action="cancel">返回等待室</button>' : ""}<button type="button" data-fighting-action="move-guide">招式表</button>${confirm}</footer></section>`;
  }
  function tournamentPortrait(tournament, provider) {
    if (tournament.providerVersion === installedEngineVersion) {
      return (id, variant) => playableIds.has(id)
        ? "https://onepiece-card-online.onrender.com/board-fighting/opfa-select/" + id + "-" + (variant === "face" ? "face" : "art") + ".png" : "";
    }
    const candidate = provider?.selfHost?.pack;
    const savedPack = tournament.providerVersion === "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.2e4b2ec7" ? "one-piexel-848d-2545b83a4795923a" : "one-piexel-848d-694696f300817447";
    const sameRoster = provider?.available === true && provider.version === tournament.providerVersion
      && provider.fighters?.length === 61 && /^one-piexel-848d-[a-f0-9]{16}$/.test(candidate);
    return (id, variant) => {
      const opfa = playableIds.has(id);
      const pack = opfa ? (sameRoster ? candidate : savedPack) : "one-piexel-848d-7cc20484d6f219cc";
      return "https://onepiece-card-online.onrender.com/board-fighting/vendor/" + pack + "/sprites/" + encodeURIComponent(id) + "-" + variant + ".png";
    };
  }
  // Base attributes from the shipped characters-C7Id31YV engine roster, keyed by fighter ID.
  const fighterValues = {
    "opfa-kalifa":[950.0,20,1.0,4.0,1.0,8.5],"opfa-arlong":[1000.0,20,1.4,8.0,1.4,8.5],"opfa-jozu":[1050.0,30,1.0,6.0,1.0,7.5],"opfa-sengoku":[1100.0,20,1.2,7.0,1.2,8.5],"opfa-wiper":[950.0,10,1.4,8.0,1.4,9.0],"opfa-tashigi":[1000.0,10,1.4,5.5,1.4,8.5],"opfa-jesusburgess":[1100.0,20,1.0,6.0,1.0,8.0],"opfa-missdoublefinger":[1000.0,20,1.2,7.0,1.2,7.0],"opfa-mr1-daz-bones":[1050.0,20,1.4,5.5,1.4,7.5],"opfa-jabura":[1000.0,20,1.4,5.5,1.4,8.5],"opfa-kaku":[1000.0,15,1.2,4.5,1.2,8.5],"opfa-brook":[1000.0,10,1.4,8.0,1.4,8.0],"opfa-nicorobin":[1000.0,10,1.2,4.5,1.2,9.0],"opfa-franky":[1050.0,15,1.0,4.0,1.0,8.5],"opfa-buggy":[900.0,20,1.2,4.5,1.2,8.5],"opfa-monkeydgarp":[1050.0,20,1.2,4.5,1.2,8.5],"opfa-mr2-bon-kure":[1000.0,10,1.4,5.5,1.4,9.0],"opfa-perona":[850.0,10,1.0,4.0,1.0,8.5],"opfa-mr3-galdino":[900.0,10,1.0,6.0,1.0,8.5],"opfa-ace":[900.0,10,1.2,4.5,1.2,8.5],"opfa-kuro":[850.0,20,1.4,5.5,1.4,8.5],"opfa-geckomoria":[1100.0,30,0.75,3.0,0.75,6.0],"opfa-coby":[900,28,1.4,5.5,1.4,9.0],"opfa-usopp":[900,28,1.0,4.0,1.0,9.0],"opfa-marco":[950,30,1.4,5.5,1.4,8.5],"opfa-enel":[950,30,1.2,7.0,1.2,8.5],"opfa-trafalgarlaw":[1000,15,1.2,4.5,1.2,8.5],"opfa-crocodile":[1000,30,1.2,4.5,1.2,8.5],"opfa-jinbei":[1050,32,1.0,6.0,1.0,7.5],"opfa-luffy-v2":[1000,10,1.2,4.5,1.2,9.0],"opfa-zorororonoa":[1000,28,1.2,4.5,1.2,8.5],"opfa-sanji":[1000,20,1.2,5.5,1.2,8.5],"opfa-kurohige":[1100,30,1.0,6.0,1.0,8.0],"opfa-nami":[850,26,1.0,4.0,1.0,8.5],"opfa-chopper":[850,30,1.2,4.5,1.2,8.0],"opfa-kizaru":[900,30,1.4,8.0,1.4,9.0],"opfa-aokiji":[1000,30,1.0,6.0,1.0,9.0],"opfa-smoker":[1000,10,1.2,4.5,1.2,8.5],"opfa-magellan":[1050,34,1.0,6.0,1.0,8.5],"opfa-xdrake":[1050,30,1.2,4.5,1.2,8.5],"opfa-vivi":[950,28,1.2,6.0,1.2,9.0],"opfa-roblucci":[1000,28,1.4,8.0,1.4,8.5],"opfa-wapol":[950,20,1.0,4.0,1.0,8.0],"opfa-shiki":[1000,10,1.2,5.5,1.2,8.5],"opfa-bartholomewkuma":[1100,10,1.0,6.0,1.0,7.5],"opfa-mihawk":[950,30,1.2,7.0,1.2,8.5],"opfa-ivankov":[1000,15,1.2,7.0,1.2,8.5],"opfa-boahancock":[1000,10,1.2,4.5,1.2,9.0],"opfa-eustasskid":[1000,20,1.0,7.0,1.0,8.5],"opfa-shirohige":[1100,34,1.0,6.0,1.0,8.0],"opfa-akainu":[1050,30,1.0,4.0,1.0,9.0],"opfa-shanks":[1000,20,1.4,5.5,1.4,8.5],"opfa-doflamingo":[1000,30,1.2,7.0,1.2,9.0],"opfa-donkrieg":[950,30,1.0,4.0,1.0,8.0],"opfa-sogeking":[1000,10,1.0,5.5,1.0,9.0],"opfa-enel-amaru":[800,30,1.2,7.0,1.2,7.0],"opfa-luffy-eastblue":[1000,10,1.2,4.5,1.2,9.0],"opfa-zoro-eastblue":[1000,10,1.2,4.5,1.2,8.5],"opfa-sanji-eastblue":[1000,20,1.2,5.5,1.2,8.5],"opfa-nami-eastblue":[850,20,1.0,4.0,1.0,8.5],"opfa-usopp-eastblue":[900,10,1.0,4.0,1.0,9.0],
    "uta":[890,19,1.49,3.98,1.64,6.85],"carrot":[895,22,2.2,5.98,1.72,8.85],"rocks":[1140,37,1.43,4.16,1.04,6.82],"yamato":[1105,35,1.58,4.83,1.16,7.35],"lucci-cp0":[985,26,2.04,5.72,1.57,8.05],"luffy-newworld":[1040,33,1.67,4.87,1.2,7.85],"loki":[1210,42,1.04,3.3,0.86,6.1],"corazon":[925,21,1.94,5.12,1.78,7.25],"sabo":[1025,32,1.73,4.64,1.27,7.7],"luffy":[1000,30,1.7,4.4,1.3,7.2],"zoro":[1020,28,1.6,4.8,1.3,7.2],"nami":[940,26,1.7,5,1.4,7.3],"usopp":[960,28,1.5,4.6,1.3,7.2],"sanji":[960,28,1.9,4.8,1.4,7.3],"chopper":[960,30,1.7,5,1.4,7.4],"robin":[950,28,1.5,4.4,1.3,7.1],"franky":[1080,32,1.3,4.2,1.1,7],"brook":[960,26,1.8,5.2,1.4,7.3],"vivi":[960,28,1.6,4.6,1.3,7.2],"ace":[1000,30,1.7,4.6,1.3,7.2],"marco":[980,30,1.7,5,1.4,7.3],"whitebeard":[1150,34,1.15,3.9,1,6.9],"jinbei":[1100,32,1.3,4.2,1.1,6.9],"buggy":[960,28,1.5,4.6,1.3,7.2],"kuro":[880,26,2.1,6,1.6,7.4],"morgan":[1100,30,1.1,3.6,0.9,6.6],"arlong":[1050,30,1.6,4.4,1.1,7],"foxy":[950,28,1.5,4.2,1.2,7],"crocodile":[1050,30,1.4,3.8,1.1,6.9],"mr1":[1050,28,1.45,4.3,1.15,7],"mr2":[950,30,1.7,4.8,1.4,7.6],"hancock":[970,30,1.7,5,1.35,7.3],"mihawk":[1030,30,1.5,4.6,1.3,7.1],"doflamingo":[1040,30,1.6,4.6,1.3,7.4],"kuma":[1120,34,1.15,3.6,0.95,6.7],"perona":[900,27,1.3,4,1.1,6.4],"ivankov":[1040,30,1.5,4.4,1.2,7],"magellan":[1150,34,1.1,3.4,0.9,6.7],"hody":[1080,30,1.3,4.2,1.05,7],"vanderdecken":[1040,30,1.4,4,1.1,7],"caribou":[1000,28,1.5,4.4,1.2,7],"law":[980,30,1.7,4.8,1.4,7.2],"kid":[1040,30,1.5,4.6,1.2,7.1],"killer":[950,26,1.95,5.8,1.6,7.4],"drake":[1030,30,1.5,4.6,1.2,7.1],"wapol":[1060,30,1.3,4,1,6.8],"enel":[980,30,1.6,5,1.3,7.2],"lucci":[950,28,2,5.2,1.5,7.4],"kaku":[980,30,1.7,5.6,1.4,7.4],"shiki":[1080,30,1.4,4.4,1.2,7],"shanks":[1040,30,1.7,5,1.35,7.2],"blackbeard":[1100,32,1.3,3.9,1,6.9],"kaido":[1250,34,1,3.2,0.8,6.4],"katakuri":[1050,32,1.35,4.2,1.15,7],"coby":[980,28,1.7,5,1.3,7.3],"tashigi":[950,24,1.8,5.2,1.4,7.3],"smoker":[1020,30,1.5,4,1.2,7],"garp":[1100,32,1.15,3.6,0.95,6.8],"aokiji":[1040,30,1.4,4.6,1.2,7.1],"kizaru":[1000,30,1.5,5.2,1.3,7.2],"akainu":[1100,36,1.2,3.6,0.95,6.8],"roger":[1050,34,1.6,4.8,1.3,7.2]};
  const fighterRanges = Object.values(fighterValues)[0].map((_,i) => {
    const axis = Object.values(fighterValues).map(row=>row[i]);
    return [Math.min(...axis),Math.max(...axis)];
  });
  function radarMarkup(values, ranges, axisLabels) {
    const labels = axisLabels || ["體力","輕擊首段","步速","衝刺","退速","起跳"];
    const ratios = values.map((v,i) => (v-ranges[i][0])/(ranges[i][1]-ranges[i][0] || 1));
    const point = (i,r) => {
      const angle = Math.PI * (i/3 - .5);
      return [(110+44*r*Math.cos(angle)).toFixed(2),(69+44*r*Math.sin(angle)).toFixed(2)].join(",");
    };
    const polygon = radii => radii.map((r,i) => point(i,r)).join(" ");
    const rings = [.25,.5,.75,1].map(r => `<polygon points="${polygon(ratios.map(()=>r))}" fill="none" stroke="#52677c" stroke-width=".8"/>`).join("");
    const axes = ratios.map((_,i)=>`<path d="M110 69 L${point(i,1)}" stroke="#53687b" stroke-width=".8"/>`).join("");
    const dots = ratios.map((r,i) => {const [x,y]=point(i,r).split(",");return `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffe2a4"/>`;}).join("");
    const anchors = [[110,12,"middle"],[160,39,"start"],[160,94,"start"],[110,131,"middle"],[60,94,"end"],[60,39,"end"]];
    const captions = anchors.map(([x,y,align],i)=>`<text x="${x}" y="${y}" text-anchor="${align}" fill="#dce8ee" font-size="12">${labels[i]} <tspan fill="#ffda91" font-weight="800">${values[i]}</tspan></text>`).join("");
    const desc = labels.map((label,i)=>label+" "+values[i]).join("，");
    return `<div class="fighter-attributes" data-axis-set="${axisLabels ? "opfa" : "legacy"}" data-values="${values.join(",")}" data-ratios="${ratios.join(",")}"><svg viewBox="-8 0 236 140" role="img" aria-label="${desc}。各軸依本期角色同項最低至最高繪製。"><title>${desc}</title>${rings}${axes}<polygon class="radar-value" points="${polygon(ratios)}" fill="#45c2ba" fill-opacity=".52" stroke="#83e2cf" stroke-width="2"/>${dots}${captions}</svg></div>`;
  }
  const sourceRanges = Object.values(sourceStats)[0].map((_, index) => {
    const values = Object.values(sourceStats).map(stats => stats[index]);
    return [Math.min(...values), Math.max(...values)];
  });
  function fighterAttributes(id, version) {
    if (version === installedEngineVersion && sourceStats[id])
      return radarMarkup(sourceStats[id], sourceRanges, ["體力","攻擊","防禦","步速","衝刺","起跳"]);
    return fighterValues[id] ? radarMarkup(fighterValues[id],fighterRanges) : "";
  }
  const editionMoveRows={"opfa-kalifa":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","後＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"]],"opfa-arlong":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","後＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追擊","輕擊命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","輕擊追擊命中或被擋後＋重擊"],["重擊","輕擊追擊命中或被擋後＋前＋重擊"]],"opfa-jozu":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","後＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["蹲輕擊","蹲重擊命中或被擋後＋下＋輕擊"],["輕擊","蹲重擊命中或被擋後＋輕擊"],["輕擊追加","蹲重擊命中或被擋後＋重擊"],["空中重擊","空中輕擊命中或被擋後＋前＋重擊"]],"opfa-sengoku":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","後＋重擊"],["海軍聯手・出擊","前＋必殺"],["大佛正拳","大佛型態・輕擊"],["正拳追加","大佛型態・輕擊命中後再按輕擊"],["大佛掌打","大佛型態・重擊"],["空中佛拳","大佛型態・空中輕擊"],["空中佛掌","大佛型態・空中重擊"],["突進佛掌","大佛型態・招式"],["解除・大佛","大佛型態・後＋招式"],["解除・大佛","大佛型態・空中招式"],["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追擊","輕擊命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","輕擊追擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊追擊命中或被擋後＋重擊"],["海軍聯手・出擊・卡普支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-wiper":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["輕擊追加","後＋重擊"],["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追擊","輕擊命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","衝刺輕擊命中或被擋後＋重擊"],["重擊","衝刺輕擊命中或被擋後＋前＋重擊"],["重擊","衝刺重擊命中或被擋後＋前＋重擊"],["重擊","輕擊追擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊追擊命中或被擋後＋重擊"]],"opfa-tashigi":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["蹲姿中攻擊","斜後下＋重擊"],["輕擊追加","後＋重擊"],["蹲輕擊","輕擊命中或被擋後＋下＋輕擊"],["蹲姿中攻擊","輕擊命中或被擋後＋下＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["蹲姿中攻擊","輕擊追加命中或被擋後＋下＋重擊"],["蹲姿中攻擊","蹲輕擊命中或被擋後＋下＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["蹲姿中攻擊","衝刺輕擊命中或被擋後＋下＋重擊"],["輕擊追加","衝刺輕擊命中或被擋後＋重擊"],["蹲輕擊","衝刺輕擊命中或被擋後＋下＋輕擊"]],"opfa-jesusburgess":[["輕擊追加","後＋重擊"],["輕擊追加","炸藥拳（長按蓄力）命中或被擋後＋重擊"],["重擊","炸藥拳（長按蓄力）命中或被擋後＋前＋重擊"],["輕擊追擊","炸藥拳（長按蓄力）命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["炸藥拳（長按蓄力）","炸藥拳・蓄力開始後，在第 17 幀前放開輕擊"],["炸藥拳・蓄力釋放","炸藥拳・蓄力開始後，按住輕擊至少 17 幀後放開。第 56 幀自動使出"],["輕擊追加","輕擊追擊命中或被擋後＋重擊"],["重擊","輕擊追擊命中或被擋後＋前＋重擊"]],"opfa-missdoublefinger":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","後＋重擊"],["刃刺合擊","前＋必殺"],["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追擊","輕擊命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","輕擊追擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊追擊命中或被擋後＋重擊"],["刃刺合擊・達茲・波尼斯支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-mr1-daz-bones":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["輕擊追加","後＋重擊"],["刃刺合擊","前＋必殺"],["輕擊追加","輕擊命中或被擋後＋重擊"],["重擊","輕擊命中或被擋後＋前＋重擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","衝刺輕擊命中或被擋後＋重擊"],["重擊","衝刺輕擊命中或被擋後＋前＋重擊"],["重擊","衝刺重擊命中或被擋後＋前＋重擊"],["刃刺合擊・雙手指支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-jabura":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["輕擊追加","後＋重擊"],["六式聯擊","前＋必殺"],["狼爪","人狼型態・輕擊"],["狼牙踢","人狼型態・重擊"],["低位爪擊","人狼型態・下＋輕擊"],["空中狼爪","人狼型態・空中輕擊"],["空中狼踢","人狼型態・空中重擊"],["指槍","人狼型態・招式"],["解除・人狼","人狼型態・後＋招式"],["解除・人狼","人狼型態・空中招式"],["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","衝刺輕擊命中或被擋後＋前＋重擊"],["輕擊追加","衝刺輕擊命中或被擋後＋重擊"],["六式聯擊・卡古支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-kaku":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["輕擊追加","後＋重擊"],["六式聯擊","前＋必殺"],["麒麟雙刀","長頸鹿型態・輕擊"],["雙刀追加","長頸鹿型態・輕擊命中後再按輕擊"],["麒麟踢","長頸鹿型態・重擊"],["頸擊","長頸鹿型態・下＋輕擊"],["上挑踢","長頸鹿型態・下＋重擊"],["空中雙刀","長頸鹿型態・空中輕擊"],["空中踢擊","長頸鹿型態・空中重擊"],["鼻槍","長頸鹿型態・招式"],["解除・長頸鹿","長頸鹿型態・後＋招式"],["解除・長頸鹿","長頸鹿型態・空中招式"],["蹲輕擊","輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","輕擊命中或被擋後＋重擊"],["輕擊追加","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","衝刺輕擊命中或被擋後＋重擊"],["六式聯擊・賈布拉支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-brook":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲重擊","輕擊追加命中或被擋後＋下＋重擊"],["重擊","輕擊追加命中或被擋後＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","蹲重擊命中或被擋後＋重擊"]],"opfa-nicorobin":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["輕擊追加","衝刺輕擊命中或被擋後＋輕擊"]],"opfa-franky":[["重擊","輕擊命中或被擋後＋前＋重擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["重擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋前＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","蹲重擊命中或被擋後＋前＋重擊"]],"opfa-buggy":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","蹲重擊命中或被擋後＋重擊"],["空中重擊","空中輕擊命中或被擋後＋重擊"]],"opfa-monkeydgarp":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["海軍聯手・出擊","前＋必殺"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲重擊","輕擊追加命中或被擋後＋下＋重擊"],["重擊","輕擊追加命中或被擋後＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["重擊","蹲重擊命中或被擋後＋重擊"],["空中重擊","空中輕擊命中或被擋後＋重擊"],["愛之拳（長按蓄力）","愛之拳・蓄力開始後，在第 30 幀前放開招式"],["愛之拳・蓄力釋放","愛之拳・蓄力開始後，按住招式至少 30 幀後放開。第 46 幀自動使出"],["輕擊追加","衝刺輕擊命中或被擋後＋輕擊"],["重擊","衝刺輕擊命中或被擋後＋重擊"],["海軍聯手・出擊・戰國支援","地面前＋必殺，消耗 134／200 氣力。搭檔從側面突進，首擊命中後展開夾擊。"]],"opfa-mr2-bon-kure":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["立姿強攻擊","前＋重擊"],["立姿強攻擊","輕擊命中或被擋後＋前＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["立姿強攻擊","輕擊追加命中或被擋後＋前＋重擊"],["重擊","輕擊追加命中或被擋後＋重擊"],["立姿強攻擊","重擊命中或被擋後＋前＋重擊"],["立姿強攻擊","蹲輕擊命中或被擋後＋前＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["空中重擊","空中輕擊命中或被擋後＋重擊"],["立姿強攻擊","衝刺輕擊命中或被擋後＋前＋重擊"],["重擊","衝刺輕擊命中或被擋後＋重擊"],["蹲輕擊","衝刺輕擊命中或被擋後＋下＋輕擊"]],"opfa-perona":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"]],"opfa-mr3-galdino":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["蹲重擊","重擊命中或被擋後＋下＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["空中重擊","空中輕擊命中或被擋後＋重擊"]],"opfa-ace":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲重擊","輕擊追加命中或被擋後＋下＋重擊"],["重擊","輕擊追加命中或被擋後＋重擊"],["蹲重擊","重擊命中或被擋後＋下＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"]],"opfa-kuro":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["蹲重擊","輕擊命中或被擋後＋下＋重擊"],["重擊","輕擊命中或被擋後＋重擊"],["蹲重擊","重擊命中或被擋後＋下＋重擊"],["蹲重擊","蹲輕擊命中或被擋後＋下＋重擊"],["重擊","蹲輕擊命中或被擋後＋重擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"],["空中重擊","空中輕擊命中或被擋後＋重擊"]],"opfa-geckomoria":[["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["輕擊追加","輕擊命中或被擋後＋輕擊"],["蹲輕擊","蹲輕擊命中或被擋後＋下＋輕擊"]],"opfa-coby":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["肩撞追擊・前衝","突進肩撞命中後＋輕擊"],["肩撞追擊・挑空","突進肩撞命中後＋重擊"]],"opfa-usopp":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"]],"opfa-marco":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["不死鳥・昇空擒摔","地面斜前上＋招式。抓住空中對手後帶往高處，再俯衝摔下。"]],"opfa-enel":[["電光穿身","前、放開、前，衝刺中按重擊。穿過對手後自動收勢。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["黃金杖・橫擊","衝刺輕擊命中或被擋後＋重擊"]],"opfa-trafalgarlaw":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["鬼哭・挑空斬","近身點踢命中或被擋後＋斜前下＋重擊"],["鬼哭・低身斬","近身點踢命中或被擋後＋下＋重擊"],["鬼哭・拔刀","近身點踢命中或被擋後＋重擊"],["踏步迴踢","近身點踢命中或被擋後＋輕擊"],["鬼哭・挑空斬","踏步迴踢命中或被擋後＋斜前下＋重擊"],["鬼哭・低身斬","踏步迴踢命中或被擋後＋下＋重擊"],["鬼哭・拔刀","踏步迴踢命中或被擋後＋重擊"],["鬼哭・挑空斬","鬼哭・拔刀命中或被擋後＋斜前下＋重擊"],["鬼哭・低身斬","鬼哭・拔刀命中或被擋後＋下＋重擊"],["鬼哭・挑空斬","鬼哭・低身斬命中或被擋後＋斜前下＋重擊"]],"opfa-crocodile":[["沙漠囚籠","地面斜前上＋招式。扣住對手吸取體力，放手時將對手拋出。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"]],"opfa-jinbei":[["一本背摔","地面斜前上＋招式。抓住地面對手向身後拋出，撞到場邊會追加傷害。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"]],"opfa-luffy-v2":[["二檔・啟動","地面下＋必殺，消耗 67 氣力。二檔蓄滿時可啟動，持續約 20 秒，結束後重新蓄力。"],["JET 直拳","二檔中輕擊。命中後再按輕擊追加，或按重擊轉為 JET 重拳。"],["JET 機關槍","二檔中後＋招式。連發時按輕擊延長拳勢，按重擊擊飛對手。"],["JET 蹲重拳","二檔中下＋重擊。接在 JET 直拳或連拳後，可挑起空中的對手。"],["JET 蓄力拳","二檔中前＋重擊，按住重擊蓄力。短按擊退，中段挑空，長按打出三拳；蓄滿自動出拳。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["二檔・啟動","下＋必殺"],["噴射橡膠手槍","橡膠拳命中或被擋後＋重擊"],["噴射橡膠手槍","橡膠陀螺命中或被擋後＋重擊"],["橡膠陀螺","橡膠陀螺命中或被擋後＋下＋輕擊"],["橡膠手槍・近程・跳躍取消","命中後按上或斜上，可跳起追擊"],["橡膠手槍・近程","橡膠手槍・蓄勢開始後，在第 25 幀前放開招式"],["橡膠手槍・中程","橡膠手槍・蓄勢開始後，按住招式到第 25～40 幀放開"],["橡膠手槍・遠程","橡膠手槍・蓄勢開始後，按住招式至少 41 幀後放開。第 80 幀自動使出"],["橡膠手槍・中程・跳躍取消","命中後按上或斜上，可跳起追擊"],["橡膠陀螺","衝刺輕擊命中或被擋後＋下＋輕擊"],["橡膠拳","衝刺輕擊命中或被擋後＋輕擊"],["噴射橡膠手槍","衝刺輕擊命中或被擋後＋重擊"],["JET 連拳","JET 直拳命中後＋輕擊"],["JET 重拳","JET 直拳命中後＋重擊"],["JET 蓄力拳","JET 直拳命中或被擋後＋前＋重擊"],["JET 蹲重拳","JET 直拳命中或被擋後＋下＋重擊"],["JET 機關槍","JET 連拳命中後＋輕擊"],["JET 重拳","JET 連拳命中後＋重擊"],["JET 蓄力拳","JET 連拳命中或被擋後＋前＋重擊"],["JET 蹲重拳","JET 連拳命中或被擋後＋下＋重擊"],["JET 蓄力拳","JET 重拳命中或被擋後＋前＋重擊"],["JET 蓄力拳","JET 蹲重拳命中或被擋後＋前＋重擊"],["JET 短勁拳","JET 蓄力拳開始後，在第 25 幀前放開重擊"],["JET 上挑拳","JET 蓄力拳開始後，按住重擊到第 25～40 幀放開"],["JET 三連拳","JET 蓄力拳開始後，按住重擊至少 41 幀後放開。第 80 幀自動使出"],["JET 短勁拳・跳躍取消","將對手擊飛後按上或斜上，可跳起追擊"]],"opfa-zorororonoa":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["貼地橫掃","下段突刺命中或被擋後＋下＋重擊"],["三刀流・三刀斬","下段突刺命中或被擋後＋重擊"],["下段突刺","下段突刺命中或被擋後＋下＋輕擊"],["貼地橫掃","衝刺輕擊命中或被擋後＋下＋重擊"],["三刀流・三刀斬","衝刺輕擊命中或被擋後＋重擊"]],"opfa-sanji":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["滑踢","直踢命中或被擋後＋下＋重擊"],["首肉踢擊","直踢命中或被擋後＋重擊"],["弧月踢・追擊","直踢命中或被擋後＋輕擊"],["滑踢","下段踢命中或被擋後＋下＋重擊"],["首肉踢擊","下段踢命中或被擋後＋重擊"],["下段踢","下段踢命中或被擋後＋下＋輕擊"],["滑踢","弧月踢・追擊命中或被擋後＋下＋重擊"],["首肉踢擊","弧月踢・追擊命中或被擋後＋重擊"],["首肉踢擊","衝刺輕擊命中或被擋後＋重擊"]],"opfa-kurohige":[["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["海賊直拳・追擊","掌擊命中或被擋後＋輕擊"],["下段拳","下段拳命中或被擋後＋下＋輕擊"]],"opfa-nami":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["掃腿","蹲姿突刺命中或被擋後＋下＋重擊"],["蹲姿突刺","蹲姿突刺命中或被擋後＋下＋輕擊"]],"opfa-chopper":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["重量強化・大直拳・追擊","重量強化・大直拳命中或被擋後＋前＋重擊"],["重量強化・大直拳・追擊","重量強化・大直拳・追擊命中或被擋後＋前＋重擊"],["重量強化・大直拳・追擊","衝刺重擊命中或被擋後＋前＋重擊"]],"opfa-kizaru":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["天叢雲劍・橫掃","閃光・連環踢命中或被擋後＋下＋重擊"],["天叢雲劍・橫掃","衝刺輕擊命中或被擋後＋下＋重擊"],["閃光・連環踢","衝刺輕擊命中或被擋後＋重擊"],["天叢雲劍・橫掃","衝刺重擊命中或被擋後＋下＋重擊"]],"opfa-aokiji":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["貼地斬","貼地斬命中或被擋後＋下＋輕擊"]],"opfa-smoker":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["七尺十手","煙霧直拳命中或被擋後＋重擊"],["煙霧勾拳・追擊","煙霧直拳命中或被擋後＋輕擊"],["七尺十手","下段十手命中或被擋後＋重擊"],["下段十手","下段十手命中或被擋後＋下＋輕擊"],["七尺十手","煙霧勾拳・追擊命中或被擋後＋重擊"]],"opfa-magellan":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["毒液橫掃・追擊","下段爪擊命中或被擋後＋下＋重擊"],["下段爪擊","下段爪擊命中或被擋後＋下＋輕擊"]],"opfa-xdrake":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["異特龍橫掃・追擊","斜後下＋重擊"],["異特龍橫掃・追擊","下段突刺命中或被擋後＋下＋重擊"],["下段突刺","下段突刺命中或被擋後＋下＋輕擊"]],"opfa-vivi":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["貼地絲線","貼地絲線命中或被擋後＋下＋輕擊"]],"opfa-roblucci":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["下段爪擊","貼地嵐腳命中或被擋後＋下＋重擊"],["指槍・斑 1級","貼地嵐腳命中或被擋後＋重擊"],["貼地嵐腳","貼地嵐腳命中或被擋後＋下＋輕擊"],["指槍・斑 1級","下段爪擊命中或被擋後＋重擊"]],"opfa-wapol":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["王者利爪","爪掌反擊命中或被擋後＋重擊"],["大肚撞擊・追擊","爪掌反擊命中或被擋後＋輕擊"],["王者利爪","下段爪擊命中或被擋後＋重擊"],["下段爪擊","下段爪擊命中或被擋後＋下＋輕擊"],["王者利爪","大肚撞擊・追擊命中或被擋後＋重擊"],["王者利爪","衝刺輕擊命中或被擋後＋重擊"],["爪掌反擊","衝刺輕擊命中或被擋後＋輕擊"]],"opfa-shiki":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["櫻十斬・追擊","掌擊命中或被擋後＋輕擊"],["貼地斬","貼地斬命中或被擋後＋下＋輕擊"],["櫻十斬・追擊","衝刺輕擊命中或被擋後＋輕擊"]],"opfa-bartholomewkuma":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["暴君衝擊波","肉球命中或被擋後＋下＋重擊"],["推掌","肉球命中或被擋後＋重擊"],["暴君衝擊波","下段反手擊命中或被擋後＋下＋重擊"],["推掌","下段反手擊命中或被擋後＋重擊"],["下段反手擊","下段反手擊命中或被擋後＋下＋輕擊"]],"opfa-mihawk":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["下段突刺","下段突刺命中或被擋後＋下＋輕擊"]],"opfa-ivankov":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["扇形橫掃","皇家耳光命中或被擋後＋下＋重擊"],["扇形橫掃","蹲姿媚眼命中或被擋後＋下＋重擊"],["蹲姿媚眼","蹲姿媚眼命中或被擋後＋下＋輕擊"],["扇形橫掃","衝刺輕擊命中或被擋後＋下＋重擊"]],"opfa-boahancock":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"]],"opfa-eustasskid":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["廢鐵浪潮","直拳命中或被擋後＋下＋重擊"],["廢鐵浪潮","下段拳命中或被擋後＋下＋重擊"],["廢鐵浪潮","衝刺輕擊命中或被擋後＋下＋重擊"]],"opfa-shirohige":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["刀柄橫掃","刀柄橫掃命中或被擋後＋下＋輕擊"]],"opfa-akainu":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["火山突進","熔岩直拳命中或被擋後＋重擊"],["擊地","下段踢擊命中或被擋後＋下＋重擊"],["火山突進","下段踢擊命中或被擋後＋重擊"],["下段踢擊","下段踢擊命中或被擋後＋下＋輕擊"],["火山突進","衝刺輕擊命中或被擋後＋重擊"]],"opfa-shanks":[["霸氣纏繞","後＋招式。在第 16 幀完成纏繞，普通斬擊破壞力提高，維持最多 400 幀。"],["纏繞霸氣・橫掃","纏繞時下＋招式。橫掃時消耗纏繞，可在將對手擊飛後跳躍追擊。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["劍柄追擊","格里芬突刺命中或被擋後＋輕擊"],["緋紅弧月斬","格里芬突刺命中或被擋後＋重擊"],["貼地斬","格里芬突刺命中或被擋後＋下＋重擊"],["貼地突刺","格里芬突刺命中或被擋後＋下＋輕擊"],["貼地斬","劍柄追擊命中或被擋後＋下＋重擊"],["緋紅弧月斬","劍柄追擊命中或被擋後＋重擊"],["貼地斬","貼地突刺命中或被擋後＋下＋重擊"],["緋紅弧月斬","貼地突刺命中或被擋後＋重擊"],["貼地突刺","貼地突刺命中或被擋後＋下＋輕擊"],["纏繞霸氣・橫掃・跳躍取消","將對手擊飛後按上或斜上，可跳起追擊"]],"opfa-doflamingo":[["佛朗明哥踩踏","按招式突進，命中或被擋後接重擊，再接一次重擊踢飛對手。"],["影騎線・黑騎士","下＋必殺消耗 67 氣力。分身先突襲，接著可用輕、重擊呼叫分身夾擊。"],["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["影騎線・黑騎士","下＋必殺"],["滑踢","踢擊命中或被擋後＋下＋重擊"],["切割線","踢擊命中或被擋後＋重擊"],["滑踢","蹲姿直拳命中或被擋後＋下＋重擊"],["切割線","蹲姿直拳命中或被擋後＋重擊"],["蹲姿直拳","蹲姿直拳命中或被擋後＋下＋輕擊"],["滑踢","切割線命中或被擋後＋下＋重擊"],["踩踏・連踢","佛朗明哥踩踏命中或被擋後＋重擊"],["踩踏・上踢","踩踏・連踢命中或被擋後＋重擊"],["切割線","衝刺輕擊命中或被擋後＋重擊"]],"opfa-donkrieg":[["擒拿投擲","下＋投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","斜後下＋投技。抓住後反身拋向另一側。"],["猛毒瓦斯彈 MH5","下＋必殺"],["爆裂突擊・終結","前＋必殺"],["戰盾追打","地面盾擊命中後＋重擊"],["大戰槍・第二擊","大戰槍・第一擊命中後＋重擊"],["大戰槍・第三擊","大戰槍・第二擊命中後＋重擊"],["大戰槍・終擊","大戰槍・第三擊命中後＋重擊"]],"opfa-sogeking":[["火炎星","按招式後放開發射拋物線火彈。按住 40 幀後放開，火彈在前 30 幀修正高度。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["重掃擊","面具刺拳命中或被擋後＋下＋重擊"],["兜杖擊","面具刺拳命中或被擋後＋重擊"],["面具刺拳・追擊","面具刺拳命中或被擋後＋輕擊"],["重掃擊","低位快拳命中或被擋後＋下＋重擊"],["兜杖擊","低位快拳命中或被擋後＋重擊"],["低位快拳","低位快拳命中或被擋後＋下＋輕擊"],["空中杖擊","空中輕擊命中或被擋後＋重擊"],["重掃擊","面具刺拳・追擊命中或被擋後＋下＋重擊"],["兜杖擊","面具刺拳・追擊命中或被擋後＋重擊"],["面具刺拳・追擊","衝刺輕擊命中或被擋後＋輕擊"],["兜杖擊","衝刺輕擊命中或被擋後＋重擊"],["火炎星","火炎星・瞄準開始後，在第 40 幀前放開招式"],["火炎星・瞄準彈","火炎星・瞄準開始後，按住招式至少 40 幀後放開"]],"opfa-enel-amaru":[["一億伏特・放電","按招式讓電流從身邊爆發。最多命中八段，收勢時對手仍在受擊可按上追跳。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺滿 8 幀後按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺滿 8 幀後按重擊"],["雷神重拳","雷神掌命中或被擋後＋重擊"],["雷神重拳","衝刺輕擊命中或被擋後＋重擊"]],"opfa-luffy-eastblue":[["橡膠火箭砲","按住招式蓄力，放開後向前擊飛對手。蓄滿時衝得更遠，命中後可按上追跳。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["橡膠掃腿","正拳命中或被擋後＋下＋重擊"],["短勾拳","正拳命中或被擋後＋重擊"],["橡膠掃腿","蹲下突拳命中或被擋後＋下＋重擊"],["短勾拳","蹲下突拳命中或被擋後＋重擊"],["蹲下突拳","蹲下突拳命中或被擋後＋下＋輕擊"],["空中踢","空中拳命中或被擋後＋重擊"],["橡膠掃腿","正拳・追擊命中或被擋後＋下＋重擊"],["短勾拳","正拳・追擊命中或被擋後＋重擊"],["正拳","衝刺輕擊命中或被擋後＋輕擊"],["橡膠掃腿","衝刺輕擊命中或被擋後＋下＋重擊"],["短勾拳","衝刺輕擊命中或被擋後＋重擊"],["橡膠火箭砲・跳躍取消","命中後按上或斜上，可跳起追擊"],["橡膠火箭砲・強・跳躍取消","命中後按上或斜上，可跳起追擊"],["橡膠火箭砲","橡膠火箭砲・蓄力開始後，在第 40 幀前放開招式"],["橡膠火箭砲・強","橡膠火箭砲・蓄力開始後，按住招式至少 40 幀後放開。第 50 幀自動使出"]],"opfa-zoro-eastblue":[["鬼斬","按住招式架刀，放開後向前衝刺。接近敵人便交叉斬擊，將對手挑空後可按上追跳。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["低位刀擊","刀柄打命中或被擋後＋下＋輕擊"],["三刀下斬","刀柄打命中或被擋後＋下＋重擊"],["拔刀橫斬","刀柄打命中或被擋後＋重擊"],["刀柄打・追擊","刀柄打命中或被擋後＋輕擊"],["三刀下斬","低位刀擊命中或被擋後＋下＋重擊"],["拔刀橫斬","低位刀擊命中或被擋後＋重擊"],["低位刀擊","低位刀擊命中或被擋後＋下＋輕擊"],["三刀下斬","刀柄打・追擊命中或被擋後＋下＋重擊"],["拔刀橫斬","刀柄打・追擊命中或被擋後＋重擊"],["三刀下斬","衝刺輕擊命中或被擋後＋下＋重擊"],["拔刀橫斬","衝刺輕擊命中或被擋後＋重擊"],["鬼斬・交叉斬・跳躍取消","將對手擊飛後按上或斜上，可跳起追擊"]],"opfa-sanji-eastblue":[["仔牛肉踢","按招式飛踢，碰到對手或防禦便借力後躍。長按則先前衝，再躍起踢擊。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["腳跟掃擊","脛踢命中或被擋後＋下＋重擊"],["迴旋高踢","脛踢命中或被擋後＋重擊"],["腳跟掃擊","蹲踢命中或被擋後＋下＋重擊"],["迴旋高踢","蹲踢命中或被擋後＋重擊"],["蹲踢","蹲踢命中或被擋後＋下＋輕擊"],["腳跟掃擊","脛踢・追擊命中或被擋後＋下＋重擊"],["迴旋高踢","脛踢・追擊命中或被擋後＋重擊"],["仔牛肉踢","仔牛肉踢・蓄力開始後，在第 41 幀前放開招式"],["仔牛肉踢・強","仔牛肉踢・蓄力開始後，按住招式至少 41 幀後放開。第 101 幀自動使出"]],"opfa-nami-eastblue":[["旋杖連打","按住招式準備旋杖，放開後向前連打，最後一擊挑空。接在普通攻擊之後準備時間較短。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["掃棍","杖頭突擊命中或被擋後＋下＋重擊"],["橫杖揮擊","杖頭突擊命中或被擋後＋重擊"],["掃棍","橫杖揮擊命中或被擋後＋下＋重擊"],["掃棍","低位棍擊命中或被擋後＋下＋重擊"],["橫杖揮擊","低位棍擊命中或被擋後＋重擊"],["低位棍擊","低位棍擊命中或被擋後＋下＋輕擊"],["空中下劈","躍起棍擊命中或被擋後＋重擊"]],"opfa-usopp-eastblue":[["騙人布五噸鐵鎚","按招式跳起，待鐵鎚隨身體落下時敲擊前方。可以用起跳位置調整落點。"],["擒拿投擲","投技。須接近站立或蹲下的對手，抓住後八幀內對手按投技能解摔。"],["反身投擲","後＋投技。抓住後反身拋向另一側。"],["衝刺輕擊","連點兩次前方向，向前衝刺時按輕擊"],["衝刺重擊","連點兩次前方向，向前衝刺時按重擊"],["掃腳","佯攻刺拳命中或被擋後＋下＋重擊"],["木槌揮打","佯攻刺拳命中或被擋後＋重擊"],["佯攻刺拳・追擊","佯攻刺拳命中或被擋後＋輕擊"],["掃腳","低位突擊命中或被擋後＋下＋重擊"],["木槌揮打","低位突擊命中或被擋後＋重擊"],["低位突擊","低位突擊命中或被擋後＋下＋輕擊"],["空中落槌","空中拍擊命中或被擋後＋重擊"],["掃腳","佯攻刺拳・追擊命中或被擋後＋下＋重擊"],["木槌揮打","佯攻刺拳・追擊命中或被擋後＋重擊"],["佯攻刺拳・追擊","衝刺輕擊命中或被擋後＋輕擊"],["木槌揮打","衝刺輕擊命中或被擋後＋重擊"]]};
  const signatureGuides = {"opfa-arlong":["齒鯊魚・彈射",100,"吻部朝前鑽進，鋸齒水柱沿衝刺方向爆開。"],"opfa-jozu":["閃耀龐克",100,"結晶覆肩後帶護甲撞進，碰撞時稜面向外迸裂。"],"opfa-sengoku":["非常召集",200,"舉手發令，三枚艦砲沿不同拋物線落向前方。"],"opfa-wiper":["排擊貝",200,"掌中貝殼聚壓，近距離釋放衝擊，發招後自身後退。"],"opfa-tashigi":["斬時雨",200,"踏進後連斬三次，交錯的雨線沿刀鋒斷開。"],"opfa-jesusburgess":["原子肘擊",100,"壓低重心後肘擊，衝擊環從肘尖推出。"],"opfa-missdoublefinger":["尖刺刺蝟",100,"原地張開三圈不等長尖刺，封住近身空間。"],"opfa-mr1-daz-bones":["螺旋龍捲",100,"雙臂化作鋼刃，以螺旋鑽入對手的防線。"],"opfa-jabura":["十指槍",100,"十道指槍分兩排射出，末擊向前貫穿。"],"opfa-kaku":["嵐腳連擊",100,"連踢送出兩道高低不同的嵐腳斬波。"],"opfa-brook":["鼻歌三丁",100,"掠身拔劍，音符與細斬線在收劍時一併浮現。"],"opfa-nicorobin":["百花繚亂・大樹",100,"在對手腳邊長出交疊的手臂，巨掌由下往上托起。"],"opfa-franky":["風來砲",100,"雙臂合攏射出壓縮空氣砲，環狀氣浪向前擴散。"],"opfa-buggy":["特製巴其彈",100,"射出有引線和骷髏紋的巴其彈，帶著火星向前飛行。"],"opfa-monkeydgarp":["拳骨流星群",100,"接連拋出三顆鐵球，飛行弧線與落點逐發改變。"],"opfa-mr2-bon-kure":["爆擊・阿拉貝斯克",200,"旋身踢出三段阿拉貝斯克，粉色羽毛循足尖飛散。"],"opfa-perona":["特大幽靈",100,"放出有臉和雙臂的巨大幽靈，緩緩穿過前方。"],"opfa-mr3-galdino":["特大蠟燭服務套餐",100,"前方升起螺旋蠟柱，燭火和熔蠟沿柱壁流動。"],"opfa-ace":["十字火",100,"指尖交叉，射出沿十字四端燃燒的火柱。"],"opfa-kuro":["杓死（死亡之舞）",200,"無聲步交錯切入，四組貓爪痕依攻擊節奏留下。"],"opfa-geckomoria":["影角槍",100,"腳下影子伸長，尖端化為剪影蝙蝠形長槍。"],"opfa-sogeking":["阿特拉斯彗星",100,"兜射出甲蟲雙角形的彗星彈，分流尾焰沿彈道拖曳。"],"opfa-enel-amaru":["雷迎",200,"在前方降下帶分岔閃電的黑雷球，接觸後將對手挑空。"],"opfa-luffy-eastblue":["橡膠步槍",100,"拳臂先蓄扭，再沿著纏繞的旋線伸長打出。"],"opfa-zoro-eastblue":["三千世界",200,"三刀輪轉蓄勢，交錯切出三道弧刃。"],"opfa-sanji-eastblue":["宴會踢擊",100,"宴會連踢從低位逐步抬高，最後的腳跟將對手踢起。"],"opfa-nami-eastblue":["娜美之怒",100,"長棍連續橫掃、反撩，最後一下打出金色爆點。"],"opfa-usopp-eastblue":["騙人布黃金鐵鎚",100,"舉起金色巨鎚後重砸，鎚邊與地面的裂紋同時亮起。"]};
  const installedMoveRows = {"opfa-luffy-v2":[[":必殺技:",""],["突進拳","前前＋A"],["橡膠機關槍","A連按(可空中使用)"],["橡膠彈弓","前↘↓↙後＋[A按住]"],["空中橡膠機關槍","A"],["鞭擊","B"],["橡膠火箭","C"],["橡膠氣球","↓↙後＋[A按住]"],["踩踏GC","↓↙後＋B(可空中使用)"],["碎石錘","↓↘前＋B(空中)"],["橡膠槍","[C按住]"],["奔跑火箭砲","前前＋C"],["橡膠火箭砲","↓↘前＋C(CAN按住)(可空中使用)"],["火箭擒拿","前↘↓↙後＋C"],["火箭上升","後↓↙＋C"],["橡膠火箭","↓↙後＋C(空中)"],[":必殺技（二檔）:",""],["橡膠JET機關槍","A連按(可空中使用)"],["橡膠JET戰斧GC","↓↙後＋B(可空中使用)"],["橡膠JET槍","[C按住]"],["橡膠JET火箭砲","↓↘前＋C(CAN按住)(可空中使用)"],["橡膠JET火箭","↓↙後＋C(空中)"],[":必殺技（三檔）:",""],["橡膠巨人步槍","↓↘前＋A"],["橡膠巨人戰斧","↓↙後＋B(可空中使用)"],["三檔終結技","C"],[":超必殺技:",":等級 1:"],["橡膠步槍","↓↘前↓↘前＋A"],["橡膠暴風雨","↓↘前↓↘前＋C(可空中使用)"],["二檔［型態］","前後↙↓↘前＋A/B"],["三檔［型態］","前後↙↓↘前＋C"],[":等級 2:",""],["橡膠JET全力機關槍","↓↘前↓↘前＋A＋B"],[":等級 3:",""],["橡膠巨人JET砲彈","↓↘前↓↘前＋B＋C"],["橡膠巨人火箭砲","↓↘前↓↘前＋A＋B＋C"],[":索隆／娜美:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-zorororonoa":[[":必殺技:",""],["三十六煩惱鳳","↓↘前＋A"],["獅子歌歌","後(按住)前＋A"],["獅子歌歌・突進","前(按住)"],["上升突刺","前前＋B"],["七十二煩惱鳳","↓↘前＋B"],["二斬","後＋B"],["登樓／應登樓GC","↓(按住)↑＋B/↓＋B"],["羅生門","後(按住)前＋B"],["重量斬擊","前前＋C"],["百八煩惱鳳","↓↘前＋C"],["虎狩","[C按住]"],["龍捲風","前↘↓↙後＋C"],["夜叉烏","↓↘前＋C(空中)"],["大佛斬GC","↓↙後＋C(空中)"],["鬼斬","後(按住)前＋C"],[":超必殺技:",":等級 1:"],["飛龍火焰","↓↘前↓↘前＋A(空中)"],["濁酒","↓↙後↓↙後＋B"],["豹琴玉","↓↙後↓↙後＋C"],[":等級 2:",""],["三千世界","後[按住]前後前＋A＋B"],[":等級 3:",""],["阿修羅・壹霧銀","↓↙後↙↓↘前＋C"],[":魯夫／香吉士:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-sanji":[[":必殺技:",""],["三點切分踢GC","↓↘前＋A(可空中使用)"],["二級碎肉","前後前＋A(可空中使用)"],["宴會桌踢擊套餐","↓↙後＋A"],["串燒","↓↙後＋A/B(空中)"],["碎顱擊","↘＋B"],["羊肉SHOT","後(按住)前＋B"],["碎肉","↓(按住)↑＋B"],["小牛肉SHOT","前↘↓↙後＋B"],["Shishinaba Shoot（踢技）","[B按住]"],["Boquetier Shoot（踢技）","前↓↘＋B"],["惡魔風腳","C"],[":必殺技（惡魔風腳）:",""],["一級碎肉","前後前＋A(可空中使用)"],["油炸拼盤GC","↓↙後＋A"],["惡魔踩踏","↓↙後＋A/B(空中)"],["惡魔踩踏GC","↓(按住)↑＋B"],["火焰上踢","前↓↘＋B"],[":超必殺技:",":等級 1:"],["宴會踢擊","↓↙後↓↙後＋A/B"],["畫龍點睛SHOT","前後↙↓↘前＋B(按住OK)"],["可銜接惡魔風腳架勢",""],[":等級 2:",""],["鹿肉SHOT","↓↘前↓↘前＋A＋B"],["可選擇向左或向右攻擊",""],["可銜接惡魔風腳架勢",""],[":等級 3:",""],["隕石重擊","↓↘前↘↓↙後＋A＋B"],[":索隆／娜美:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-shirohige":[[":必殺技:",""],["震動踩踏GC","↓↙後＋A(可空中使用)"],["白色滑行","後[按住]前＋A"],["白色蓄勢","A"],["貫穿突刺","後[hold]前＋B Rapidly"],["薙刀龍捲","前↘↓↙後＋B,B"],["四皇重擊","前↓↘＋B,B"],["牆面波動","後↓↙＋C"],["兜割","後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["薙刀羅剎","↓↘前↓↘前＋A"],[":等級 2:",""],["島嶼搖晃","↓↙後↓↙後＋C"],[":等級 3:",""],["海震・海嘯","↓↘前↓↘前＋A＋C"],[":艾斯／傑克:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-shanks":[[":必殺技:",""],["紅髮突擊","後↙↓↘前＋A"],["取消（快速）","後"],["劍刃突刺","前＋A"],["中段突刺","↑＋A"],["赤紅滑步","B"],["復仇反擊","後↓↙＋A"],["混沌斬","前↓↘＋A"],["升空","↘＋B"],["Tatami Gaeshi（劍技）","↓↙後＋B"],["海賊擒拿","前↓↘＋B"],["突進雙重踢","前後前＋B"],["背後突刺","A/B"],["霸氣GC","C"],["霸氣強化","後↓↙＋C"],["霰彈槍","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["裂天斬","↓↘前↓↘前＋A(可空中使用)"],["霸王色霸氣","↓↙後↓↙後＋C"],[":等級 3:",""],["新世界霸氣","前後↙↓↘前＋A＋C"],[":白鬍子／密佛格:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-kurohige":[[":必殺技:",""],["黑色蓄勢","後[按住]前＋A"],["放電射擊","↓↘前＋A"],["陷阱雨","後↓↙＋A"],["投擲炸彈","A"],["四皇彈震GC","後↙↓↘前＋B(可空中使用)"],["沙之面孔","↓↙後＋B"],["暗水","[C按住]"],["地面重摔","A"],["踢擊踩踏","B"],["黑暗之柱","↓↙後＋C"],["黑暗陷阱","前↓↘＋C"],[":超必殺技:",":等級 1:"],["黑暗太陽","↓↙後↓↙後＋C"],["黑洞","↓↘前↓↘前＋C"],[":等級 3:",""],["激震","前後↙↓↘前＋A+C"],[":巴吉斯:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-coby":[[":必殺技:",""],["新兵上勾拳","前↓↘＋A,A"],["鐵頭功GC","↓↙後＋A(空中)"],["小身體衝撞","↓↙後＋A,[A/B]"],["正義之拳","↘＋B"],["小型雙重踩踏","↓↙後＋B,B(空中)"],["武士衝刺","↓↘前＋B,[A/B/C]"],["請不要再戰鬥了","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["海軍新兵突進","↓↙後↓↙後＋A"],["嵐腳","↓↘前↓↘前＋B(可空中使用)"],[":等級 2:",""],["呼叫貝魯梅柏","↓↙後↓↙後＋C"],[":卡普:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-monkeydgarp":[[":必殺技:",""],["愛之拳GC","↓↘前＋A (CAN按住)(可空中使用)"],["拳骨機關槍","前後前＋A"],["反擊教訓","後↓↙＋B"],["頭槌","B"],["上擊","↑＋B"],["地面重摔","↓＋B"],["角落投擲","後＋B"],["海軍阿根廷折背摔","前↓↘＋B"],["翻滾搖籃摔","↓＋B"],["海軍爆裂背摔","前↘↓↙後＋B"],["阿根廷折背摔","↑＋B"],["翻滾搖籃摔","↓＋B"],["角落投擲","後＋B"],["武裝色霸氣REV","↓↙後＋C"],["隕石賭局","前↓↘＋C"],[":超必殺技:",":等級 1:"],["正義之拳","↓↘前↓↘前＋A"],["拳骨流星群","前後↙↓↘前＋C"],[":等級 2:",""],["超級海軍爆裂折背摔","↓↙後↙↓↘前＋B"],[":等級 3:",""],["超重量鐵鎖球","↓↘前↘↓↙後＋C"],[":克比／戰國:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-sengoku":[[":必殺技:",""],["無畏祝福","前↓↘＋A(可空中使用)"],["爆擊呼喚","後↓↙＋A"],["消失突進","前↘↓↙後＋A"],["覺醒突刺","↘＋B"],["突進掌・衝擊波GC","↓↘前＋B,B"],["觸地印柱","前↓↘＋B"],["神聖之盾","↓↙後＋B"],["動物系型態","C"],[":超必殺技:",":等級 1:"],["掌擊","前後↙↓↘前＋B"],[":等級 2:",""],["非常召集","↓↙後↓↙後＋A"],[":動物系型態:",":等級 3:"],["合掌","↓↘前↓↘前＋A＋B"],[":卡普:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-usopp":[[":必殺技:",""],["鐵蒺藜地獄","↓↘前＋A"],["瓦斯貝","↓↙後＋A(可空中使用)"],["胡椒星","↓↓＋A"],["瓦斯貝","A"],["重錘","B"],["火藥星","C"],["騙人布鐵鎚","前↓↘＋B"],["衝擊貝・蓄力","↓(按住)＋B＋C"],["閃光貝","前後前＋B"],["風貝","↓(按住)↑＋B"],["火藥星","前↓↘＋C"],["辣椒星／(空中)仙人掌星","↓↙後＋C(可空中使用)"],["仙人掌星GC","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["騙人布黃金鐵鎚","↓↙後↓↙後＋B"],["衝擊貝・釋放","↓↘前↓↘前＋B"],["手裏劍流星群","前後↙↓↘前＋C"],[":等級 3:",""],["狙擊王・火鳥星","↓↙後↙↓↘前＋C"],[":喬巴／佛朗基:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-nami":[[":必殺技:",""],[":熱氣棒:",""],["旋風天候","↓↘前＋A"],["旋風爆發","前↘↓↙後＋A"],["+ 冷氣天候",""],["= 冰柱",""],[":冷氣棒:",""],["海市蜃樓天候GC","↓↙後＋B"],["娜美出現","B"],["冷氣天候","前↓↘＋B"],["+ 旋風天候",""],["= 暴風雪",""],[":雷電棒:",""],["揮臂","前↓↘＋C"],["+ 雷電蓄力","↓＋C"],["= 雷擊",""],["烏雲天候","↓↙後＋C"],["+ 揮臂",""],["= 雷電鎖鏈",""],["注意：熱氣棒必殺技無法同時使用",""],["注意：冷氣棒必殺技無法同時使用",""],[":超必殺技:",":等級 1:"],["娜美之怒","↓↘前↓↘前＋A"],["威霸突進","↓↙後↓↙後＋B"],[":等級 2:",""],["海市蜃樓","↓↙後↓↙後＋B＋C"],["雷電天候","前後↙↓↘前＋C"],[":等級 3:",""],["雷光槍天候","↓↘前↘↓↙後＋C"],[":魯夫／香吉士:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-chopper":[[":必殺技:",""],["毒壺","↓↙後＋A(可空中使用)"],["爆炸藥丸(GC空中)","↓↘前＋A(可空中使用)"],["頭部角擊","前↘↓↙後＋B"],["下墜蹄擊","↓↙後＋B(空中)"],["上挑重擊","↘＋C"],["重量擒拿","前↓↘＋C"],["地震GC","↓↙後＋C"],[":必殺技（藍波球型態）:",""],["毛皮強化","↓↙後＋A(CAN按住)(可空中使用)"],["櫻花柱","前↘↓↙後＋B"],["刻蹄・櫻","↘＋C"],["櫻花震擊GC","↓↙後＋C"],["刻蹄・十字架","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["藍波球","↓↙後↓↙後＋A"],["刻蹄・櫻花吹雪","前後↙↓↘前＋C"],[":等級 2:",""],["藥品（每回合可恢復一次）","↓↘前↓↘前＋A＋B"],[":等級 3:",""],["怪物喬巴","↓↘前↘↓↙後＋C"],[":騙人布／佛朗基:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-marco":[[":必殺技:",""],["空中向下擒拿","前↓↘＋A"],["羽翼迴旋","前↘↓↙後＋A"],["雙膝擊","↓↘前＋B,B"],["突進踢GC","前後前＋B"],["狂怒爪擊","↓↘前＋B(空中)"],[":必殺技（鳥型態）:",""],["羽翼射擊","↓↘前＋A"],["旋風羽翼","前↘↓↙後＋A"],["向下擒拿","A"],["狂怒爪擊","↓↘前＋B"],["火焰突進踢","前後前＋B"],[":超必殺技:",":等級 1:"],["轉生蒼炎","↓↘前↓↘前＋A"],["再生之炎","↓↙後↓↙後＋B"],[":等級 2:",""],["鳳凰剛腕","前後↙↓↘前＋A＋B"],[":艾斯／裘斯:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-ace":[[":必殺技:",""],["火焰上踢","↓＋B"],["鏡火炎","前↓↘＋A"],["垂直火焰突進","↓↙後＋A(空中)"],["火焰突進","前後前＋A(可空中使用)"],["火焰迴旋踢GC","↓↙後＋B(可空中使用)"],["火拳","[C按住]"],["螢火","後↓↙＋C(按住)"],["神火・不知火","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["十字火","前後↙↓↘前＋B"],["大炎柱","↓↙後↓↙後＋C"],["大火拳","↓↘前↓↘前＋C"],[":等級 3:",""],["炎帝","↓↘前↘↓↙後＋A+C"],[":馬可／白鬍子:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-jozu":[[":必殺技:",""],["地面拋摔","後(按住)前＋A"],["八角重錘GC","↓(按住)↑＋A"],["鑽石肘擊","後(按住)前＋B"],["鑽石上頂","↓(按住)↑＋B"],["鑽石之盾","↓↘前＋C"],["心臟切除GC","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["擴散衝擊","↓↙後↓↙後＋A"],["鑽石折背摔","↓↘前↓↘前＋C"],["閃耀龐克","後(按住)前後前＋B"],[":等級 2:",""],["鑽石狂擊","後(按住)前後前＋A＋C"],[":馬可:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-kizaru":[[":必殺技:",""],["閃光連斬","↓↙後＋A, A"],["光劍上斬","前↓↘＋A"],["雷射光踢","前↘↓↙後＋B"],["閃光踢終結","B"],["空中雷射光踢GC","↙後＋B(空中)"],["閃光踢終結","B"],["閃光連踢","前後前＋B"],["光球突進踢GC","↓↘前＋B"],["天照","↓↙後＋C"],["日光束","前↓↘＋C"],[":超必殺技:",":等級 1:"],["天叢雲劍","↓↘前↓↘前＋A(可空中使用)"],["八咫鏡","↓↙後↓↙後＋B(可空中使用)"],[":等級 3:",""],["八尺瓊勾玉","前後↙後↘前＋A＋C(可空中使用)"]],"opfa-aokiji":[[":必殺技:",""],["冰刀上斬","前↓↘＋A"],["冰塊・兩棘矛","↓↘前＋A(空中)"],["冰霜龍捲風","前↘↓↙後＋A"],["冰槍","↑＋A"],["冰塊GC","↓↘前＋B"],["冰上滑行GC","↓↙後＋B(空中)"],["冰峰","C"],["冰之碎片","↓＋C"],["冰柱","前↓↘＋C"],["冰凍時刻","後↙↓↘前＋C"],["冰球","↓↙後＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["暴風雪・兩棘矛","↓↙後↓↙後＋A(空中)"],["冰塊・暴雉嘴","↓↘前↓↘前＋C"],[":等級 3:",""],["冰河時代","後前↘前↓↙後＋A＋C(可空中使用)"],[":赤犬:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-akainu":[[":必殺技:",""],["岩漿重錘","↓↘前＋A"],["Nigazan（岩漿招式）","↓↙後＋A"],["岩漿上勾拳","A"],["岩漿前衝上勾拳","B"],["噴火","C"],["火山碎屑流","後↙↓↘前＋B"],["隕石衝撞GC","↓↙後＋B(可空中使用)"],["冥狗","前↓↘＋C, C, C"],["岩漿擒拿","前↘↓↙後＋C"],["岩漿裂隙GC","↓↙後＋C(repeat)"],[":超必殺技:",":等級 1:"],["流星火山","↓↙後↓↙後＋B"],["犬嚙紅蓮","↓↘前↓↘前＋C"],[":等級 2:",""],["火山爆發","前後↙↓↘前＋A＋C"],[":青雉:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-nicorobin":[[":必殺技:",""],["多輪花GC","↓↙後＋A, A, A"],["花之旋風","前↓↘＋A"],["蛇行藤蔓GC","↓↙後＋A (空中)"],["大飛燕草","↓↘前＋B"],["大樹","↓↙後＋B, B, B (可空中使用)"],["蜘蛛網","前↓↘＋B"],["擒拿","↓＋^c"],["翻身","後↙↓↘前＋C"],["花之孢子","後↓↙＋C"],[":超必殺技:",":等級 1:"],["百花繚亂・羽翼攻擊","前後↙↓↘前＋A"],["百花繚亂・大樹","↓↘前↓↘前＋B"],[":等級 2:",""],["關節固定連擊","↓↘前↘↓↙後＋C"],[":等級 3:",""],["千紫萬紅・巨大樹","↓↘前↓↘前＋A＋C"],[":克洛克達爾／布魯克:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-franky":[[":必殺技:",""],["補充可樂","↓↓＋A"],["清新火焰","前↓↘＋A"],["風來屁砲GC","↓↙後＋A(CAN按住)(可空中使用)"],["強力右拳GC","↓↘前＋B(可空中使用)"],["強力重擊","↓↙後＋B"],["左手豆彈","↓↘前＋C(CAN按住)"],["破壞砲","↓↙後＋C(可空中使用)"],["武器左手","後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["佛朗基半人馬","前後↙↓↘前＋A/B"],["重量雙節棍","↓↘前↘↓↙後＋B＋C"],["風來砲","↓↘前↓↘前+C(可空中使用)"],[":等級 2:",""],["風來砲","C[按住]"],[":等級 3:",""],["風來砲","C[按住]"],[":喬巴／騙人布:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-brook":[[":必殺技:",""],["波爾卡突刺","A, A, A, A(可空中使用)"],["蹬牆跳躍(CAN按住)",""],["燕子前躍","↓↙後＋A(可空中使用)"],["空中漫步","↓＋B(空中)"],["燕子旗幟","↓↘前＋B"],["茶之反擊","後↓↙＋B"],["骷髏旋轉GC","前↘↓↙後＋B"],["演奏","C"],["站立：緩速",""],["跳躍：睡眠",""],["奔跑：混亂",""],["地獄之歌（恐懼）","↓↙後＋C"],["月舞（降低威力）GC","前↓↘＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["鼻歌三丁","前後↙↓↘前＋A"],["骷髏龍捲風","↓↙後↓↙後＋B(可空中使用)"],["吉他回音","↓↘前↓↘前＋C(CAN按住)"],[":等級 2:",""],["催眠曲・輪舞","↓↙後↓↙後＋C"],[":妮可・羅賓:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-crocodile":[[":必殺技:",""],["沙漠囚籠GC","前後前＋A"],["沙漠突擊GC","↓↙後＋A/B(空中)"],["上勾拳","前↓↘＋B"],["鉤爪擒拿","後(按住)前＋B"],["自然系反擊","後↓↙＋B"],["寶刀","↓↘前＋C(可空中使用)"],["沙嵐","↓↙後＋C(CAN按住)(可空中使用)"],["自然系反擊","後↓↙＋C"],["沙漠向日葵","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["毒鉤","↓↙後↓↙後＋A"],["沙漠寶刀","↓↘前↓↘前＋C(可空中使用)"],[":等級 2:",""],["重量型沙嵐","↓↙後↓↙後＋C(可空中使用)"],[":等級 3:",""],["地面乾裂","↓↘前↘↓↙後＋A＋B"],[":Mr.1／妮可・羅賓:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-mr1-daz-bones":[[":必殺技:",""],["原子衝撞","↓(按住)↑＋A"],["斬人GC","↓↙後＋A(可空中使用)"],["原子突進","後(按住)前＋B"],["接著","A or 後B or B or C"],["電鋸","↓↙後＋B"],["螺旋防禦","↓↙後＋C"],["接著","A or B or C"],["螺旋拔斬","後(按住)前＋C"],[":超必殺技:",":等級 1:"],["發泡雛菊斬","前後BD↓↘前＋A"],["螺旋龍捲","↓↘前↓↘前＋C(可空中使用)"],[":等級 2:",""],["無限鋸刃","後(按住)前後前＋B＋C"],[":克洛克達爾／Miss.雙手指:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-mr2-bon-kure":[[":必殺技:",""],["請多指教拳","↓↙後＋A"],["孔雀迴旋鏢","↓↘前＋A"],["一！二！三！GC","前後前＋B(可空中使用)"],["白鳥阿拉貝斯克","前↓↘＋B"],["芭蕾拳法攻擊","↓↙後＋B(可空中使用)"],["爆擊","前後前＋C"],["客氣的迴旋踢","後↓↙＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["模仿果實","↓↙後↓↙後＋A/B/C"],["人妖連擊","↓↘前↓↘前＋B"],["那個冬日的天空回憶","↓↘前↓↘前＋C(可空中使用)"],[":等級 2:",""],["爆擊・阿拉貝斯克","↓↘前↘↓↙後＋B＋C"],[":伊娃柯夫:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-smoker":[[":必殺技:",""],["白色疾風","前後前＋A"],["白色疾風・上段","前↓↘＋A"],["煙霧重擊／白色獵人GC","↓↙後＋A(可空中使用)"],["十手連擊","↓↘前＋B, B, B, B"],["白色發射","↓↙後＋B"],["雲朵追擊","A"],["十手突進","B"],["白色藤蔓","C"],["白色上擊","↓＋C"],["白色藤蔓","前↓↘＋C"],["雲朵陷阱","↓↙後＋C(可空中使用)"],["雲朵連擊","A/B"],["雲朵震擊","C"],[":超必殺技:",":等級 1:"],["煙霧摩托車","↓↙後↓↙後＋B"],["白蛇","↓↘前↓↘前＋C(可空中使用)"],[":等級 2:",""],["白色扼頸","↓↙後↙↓↘前＋A＋B"],[":達絲琪:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-tashigi":[[":必殺技:",""],["刀鞘撞擊GC","↓↘前＋A"],["海樓石手銬","↓↙後＋A"],["薄霧・春","↓↘前＋B(可空中使用)"],["後續派生","(按住)↓/前/↑"],["一文字","前↘↓↙後＋B (B, B)"],["薄霧・朦朧GC","B[按住 and Release]"],["時雨反彈","↓↘前＋C"],["佯攻突進","後(按住)前＋C"],[":超必殺技:",":等級 1:"],["亂牙鳥","↓↙後↓↙後＋B"],["反擊逮捕","↓↘前↓↘前＋C"],["反制飛行道具","↓↙後↓↙後＋C"],[":等級 2:",""],["斬時雨","↓↙後↙↓↘前＋A"],[":煙霧:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-magellan":[[":必殺技:",""],["滑行飛濺","↘＋A"],["頭部踩踏","↓(按住)↑＋A"],["毒雲GC","↓↙後＋B(可空中使用)"],["毒針","後(按住)前＋B [B, B, B]"],["毒龍","前↘↓↙後＋C"],["取消毒龍","A"],["毒雲","B"],["毒之通道","C"],["毒之噴泉","前↘前＋C"],[":超必殺技:",":等級 1:"],["猛烈連射","↓↙後↓↙後＋A"],["三頭毒龍","↓↘前↓↘前＋C"],[":等級 2:",""],["毒雲","前後↙↓↘前＋B"],[":等級 3:",""],["毒之巨兵","↓↙後↙↓↘前＋A＋C"]],"opfa-eustasskid":[[":必殺技:",""],["吞吃廢物","前↘↓↙後＋A"],["瘋狂利刃GC","前後前＋A"],["鋼鐵上勾拳","前↓↘＋B"],["磁力列車","後(按住)前＋B"],["廢鐵牆（後方）","前↘↓↙後＋C"],["廢鐵牆（前方）","後↙↓↘前＋C"],["牆壁爆破","B"],["火箭飛拳GC","↓↘前＋C(可空中使用)(CAN按住)"],[":超必殺技:",":等級 1:"],["鋼鐵掌","↓↘前↓↘前＋B"],["廢鐵球","↓↙後↓↙後＋C(可空中使用)"],[":等級 3:",""],["磁力場","前後↙↓↘前＋B＋C"]],"opfa-xdrake":[[":必殺技:",""],["刺劍／斧頭連擊GC","後前後＋A, A, A"],["X刃GC","↓↘前＋A(空中)"],["巨錘重擊","↓↙後＋A"],["尾部翻身擊","↓↘前＋B"],["雙爪斬","↓↙後＋B, B"],["利爪擒拿","↓↙後＋B, B(空中)"],["動物系型態","[C按住]"],[":必殺技（暴龍型態）:",""],["恐龍壓擊GC","前↘↓↙後＋A"],["尖嘯","↓↙後＋A"],["尾部翻身擊","↓↘前＋B"],["狂怒尾刺","前後前＋B"],[":超必殺技:",":等級 1:"],["刺劍／戰錘超連擊","↓↘前↓↘前＋A"],["爪刃X斬","前後↙↓↘前＋B"],[":等級 2:",""],["［暴龍型態］",""],["史前斷頭台","↓↙後↓↙後＋A＋B"]],"opfa-trafalgarlaw":[[":必殺技:",""],["上升踢GC","↓↙後＋A(可空中使用)"],["無線電手術刀","↓↙後＋B"],["反轉斬","前後前＋B"],["注射SHOT","後↙↓↘前＋B[按住 to Lock On]"],["刀鞘迴旋","前↓↙＋B"],["ROOM・手術空間","C"],["屠宰場（ROOM）","前後前＋C"],["頭部炸彈（ROOM）","↓↙後＋C"],["岩柱","前↓↘＋C"],[":超必殺技:",":等級 1:"],["抗菌武裝","↓↙後↓↙後＋A"],["心臟摘除","↓↘前↓↘前＋C"],[":等級 2:",""],["大型ROOM","前後↙↓↘前＋B+C"]],"opfa-mr3-galdino":[[":必殺技:",""],["蠟燭火焰","↓↙後＋A"],["脫身踢","前↓↘＋A"],["蠟燭劍GC","↓↘前＋B(可空中使用)"],["蠟燭球","前↘↓↙後＋B"],["球體爆炸","B"],["蠟燭之牆","前↘↓↙後＋C"],["牆邊壓制","A"],["蠟燭尖刺","B"],["特別服務","C"],["蠟燭森林","↓↘前＋C"],["喝茶時間","↓↙後＋C(空中)"],["蠟燭束縛","前↓↘＋C"],[":超必殺技:",":等級 1:"],["蠟燭館","↓↙後↓↙後＋B"],["特大蠟燭服務套餐","↓↘前↓↘前＋C"],["蠟燭甜甜圈","↓↘前↓↘前＋C(空中)"],[":等級 3:",""],["蠟燭冠軍","↓↙後↙↓↘前＋C"],[":巴其:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-missdoublefinger":[[":必殺技:",""],["指刺・前方GC","↓↘前＋A(可空中使用)"],["指刺・後方","↓↙後＋A(可空中使用)"],["尖刺落擊","前後前＋A, A, A"],["尖刺前進步","↓↘前＋B"],["尖刺後撤步","↓↙後＋B"],["橫向尖刺鑽","↓↘前＋B(空中)"],["垂直尖刺鑽","↓↙後＋B(空中)"],["尖刺噴泉","↓↘前＋C"],["縫針尖刺","↓↙後＋C(空中)(CAN按住)"],["海膽尖刺","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["尖刺刺蝟","↓↘前↓↘前＋B(可空中使用)"],["尖刺群襲","↓↙後↓↙後＋C"],[":等級 2:",""],["荊棘興奮劑","前後↙↓↘前＋A＋C"],[":Mr.1 達茲・波涅士:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-vivi":[[":必殺技:",""],["飛斬GC","↓↘前＋A(可空中使用)"],["突進斬擊連段","前↘↓↙後＋A, A, A"],["雙斬後撤","後(按住)前＋B"],["線斬颱風","前↓↘＋B"],["空中後退線斬","↓↙後＋B, B, B"],["騎乘卡魯","前↓↘＋C"],["卡魯猛啄","前↘↓↙後＋C"],["卡魯頭槌","前後前＋C"],[":超必殺技:",":等級 1:"],["魅惑香水舞","↓↙後↓↙後＋A"],["公主颶風","↓↙後↓↙後＋B"],[":等級 2:",""],["奔流線斬","↓↘前↓↘前＋A＋B(可空中使用)"],[":等級 3:",""],["超級快跑鴨部隊","前後↙↓↘前＋A＋C"]],"opfa-jabura":[[":必殺技:",""],["指槍GC","↓↘前＋A, A/B"],["屑風","前↓↘＋A"],["鐵塊","↓↙後＋A"],["後續派生","(前前/後後), A/B"],["嵐腳GC","↓↘前＋B(空中)"],["魔天狼","後(按住)前＋B"],["犬犬果實","C"],[":必殺技（犬犬型態）:",""],["指槍GC","↓↘前＋A, A"],["屑風","前↓↘＋A"],["鐵塊拳法","↓↙後＋A"],["後續派生","(前前/↑↑)"],["嵐腳・孤狼GC","↓↘前＋B(可空中使用)"],["魔天狼","後(按住)前＋B"],[":超必殺技:",":等級 1:"],["十指槍","↓↘前↓↘前＋A(可空中使用)"],["［犬犬型態］",""],["狼牙四連擊","↓↙後↓↙後＋B(空中)"],[":等級 2:",""],["［犬犬型態］",""],["狼牙架勢","前後↙↓↘前＋A＋B(可空中使用)"],[":卡古:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-kaku":[[":必殺技:",""],["剃・突擊GC","↓↙後＋A(可空中使用)"],["嵐腳","↓↘前＋B(可空中使用)"],["嵐腳・白雷","後(按住)前＋B"],["嵐腳・狼彈GC","↓(按住)↑＋B"],["牛牛果實","[C按住]"],[":必殺技（長頸鹿型態）:",""],["鼻槍","↓↘前＋A"],["猛竹林","前後前＋A"],["鐮麒麟GC","↓↙後＋A(空中)"],["嵐腳・手裏劍","↓↘前＋B(可空中使用)"],["嵐腳・狼彈GC","↓(按住)↑＋B"],[":超必殺技:",":等級 1:"],["嵐腳連擊","↓↙後↓↙後＋B(可空中使用)"],["［長頸鹿型態］",""],["鼻槍・長頸鹿砲台","↓↘前↓↘前＋A"],["鐵塊・無死角","↓↙後↓↙後＋B"],[":等級 3:",""],["［長頸鹿型態］",""],["周斷","↓↘前↘↓↙後＋B"],[":賈布拉:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-roblucci":[[":必殺技:",""],["指槍","↓↘前＋A"],["指槍・黃蓮","前後前＋A"],["指槍・流拳","前↓↘＋A"],["鐵塊・空木","↓↙後＋[A按住]"],["嵐腳GC","↓↘前＋B"],["空中嵐腳","↓↘前＋B(空中)"],["消失","前↘↓↙後＋B, B"],["貓貓果實","C"],[":必殺技（豹型態）:",""],["指槍","↓↘前＋A"],["指槍・斑","前後前＋A"],["旋轉爪擊","前↓↘＋A"],["鐵塊・空木","↓↙後＋[A按住]"],["嵐腳・豹尾GC","↓↘前＋B"],["嵐腳・凱鳥","↓↘前＋B(空中)"],["咬碎","前↘↓↙後＋B, B"],[":超必殺技:",":等級 1:"],["指槍連擊","↓↘前↓↘前＋A"],["［豹型態］",""],["生命歸還","↓↙後↓↙後＋B"],[":等級 2:",""],["六王槍","前後↙↓↘前＋A"],[":等級 3:",""],["［豹型態］",""],["指槍・超級斑","↓↘前↘↓↙後＋A＋B"]],"opfa-buggy":[[":必殺技:",""],["四分五裂砲","↓↘前＋A, A, A(可空中使用)"],["人間雜耍","↓↙後＋A(空中)"],["四分五裂飛行","B＋C(空中)"],["人間雜耍","A, A, A"],["連環踢","B"],["巴其蓄力","C"],["四分五裂蓄力飛刀踢GC","↓↘前＋B(空中)"],["四分五裂仙貝","↓↙後＋B"],["四分五裂避難","前↓↘＋C"],["四分五裂車GC","前↘↓↙後＋[C按住]"],[":必殺技（飛行型態）:",""],["四分五裂砲","↓↘前＋A, A, A(可空中使用)"],["四分五裂仙貝","↓↙後＋B"],[":超必殺技:",":等級 1:"],["［Mr.3 加爾迪諾］",""],["四分五裂空中螺旋",""],["大馬戲團","↓↙後↓↙後＋A"],["特製巴其彈","前後↙↓↘前＋B(Tobu Mode OK)"],["四分五裂嘉年華","↓↙後↓↙後＋C(可空中使用)"],[":等級 3:",""],["特製巴其彈","↓↘前↓↘前＋A＋B"],[":Mr.3 加爾迪諾:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-kuro":[[":必殺技:",""],["貓舞","↓(按住)↑＋A"],["頭頂壓擊","↓↙後＋A(空中)"],["死亡之風","↓↘前＋A"],["向前躍空","↓↘前＋B"],["向後躍空","↓↙後＋B"],["狂暴爪擊","A"],["彩虹爪擊","B"],["死亡之爪","C"],["利爪旋風","前↓↘＋B"],["黑暗恐怖突進GC","前後前＋C"],["死亡之爪GC","↓↙後＋C"],["黑暗撤退","後↓↙＋C"],[":超必殺技:",":等級 1:"],["旋風貓","↓↙後↓↙後＋A(可空中使用)"],["狂暴切斬","↓↘前↓↘前＋B"],[":等級 2:",""],["血雨","↓↘前↓↘前＋C(可空中使用)"],[":等級 3:",""],["杓死（死亡之舞）","後(按住)前後前＋C"]],"opfa-donkrieg":[[":必殺技:",""],["鐵網GC","↓↘前＋A(空中)"],["流星錘","↓↙後＋A(CAN按住)"],["地面盾擊GC","↓↙後＋B, B"],["大戰槍","↓↘前＋B, B, B, B"],["火焰噴射","↓↙後＋[C按住]"],["針刺機關槍","後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["炸彈轟擊","↓↙後↓↙後＋A"],["猛毒瓦斯彈 MH5","↓↘前↓↘前＋C"],[":等級 3:",""],["Dangar（招式）","後(按住)前後前＋B＋C"]],"opfa-arlong":[[":必殺技:",""],["鯊魚撕咬","前↓↘＋A(可空中使用)"],["擊水","↓↙後＋A"],["齒鯊魚・橫向GC","前後前＋A(可空中使用)"],["齒嚼","↓↙後＋B, B, B"],["齒鯊魚・斜向GC","前後前＋B(可空中使用)"],["斬峰・地震","前↓↘＋C(可空中使用)"],["鋸齒旋風","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["齒鯊魚・彈射","後(按住)前後前＋B"],["斬峰・電鋸","↓↙後↓↙後＋C(可空中使用)"],[":等級 2:",""],["鯊魚・齒車","↓↘前↘↓↙後＋A＋B"],[":吉貝爾:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-wapol":[[":必殺技:",""],["Spin Society（旋轉招式）","前↓↘＋A"],["美食之路","↓↙後＋A"],["雪化妝","前↘↓↙後＋B"],["吐出玩具","↓↘前＋B"],["迫擊砲","↓↙後＋C(CAN按住)"],["雙重重砲GC","↓↘前＋C"],["皇家磁鼓王冠七連擊","前後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["纖細瓦波爾","↓↘前↓↘前＋B"],["人間兵器","↓↙後↓↙後＋C"],[":等級 3:",""],["全身兵器破壞擊","↓↘前↘↓↙後＋B＋C"]],"opfa-shiki":[[":必殺技:",""],["帝王壓擊","前↘↓↙後＋A"],["飄飄飛行","B＋C(空中)"],["斬波","↓↘前＋B, B, B"],["劍舞GC","↓↙後＋B(可空中使用)"],["獠牙踢","前後前＋B(空中)"],["投擲岩石","↓↘前＋C"],["岩石雨","前↓↘＋C"],["重力擴張／岩石防禦","↓↙後＋C"],[":超必殺技:",":等級 1:"],["獅子威","↓↘前↓↘前＋C"],["－元素：岩石、風、水、雪",""],["獅子奮迅","前後↙↓↘前＋C"],[":等級 2:",""],["千黃金之獅","↓↙後↓↙後＋C"],[":等級 3:",""],["山崩地裂","↓↘前↘↓↙後＋A＋C"]],"opfa-bartholomewkuma":[[":必殺技:",""],["向前／向後傳送","前後前＋A/B"],["踩踏","↓↓＋A"],["極限墜落GC","前↓↘＋A(可空中使用)"],["推手壓力砲","↓↙後＋A(可空中使用)"],["彈開","↓↙後＋B"],["敵人傳送GC","↓↘前＋B"],["雷射爆發","[C按住]"],["鎖定","前↓↘＋C"],[":超必殺技:",":等級 1:"],["肉球反擊","↓↘前↘↓↙後＋A"],["猛推壓力砲","前後↙↓↘前＋B"],[":等級 2:",""],["改造人爆破","↓↙後↓↙後＋C"],[":等級 3:",""],["熊之衝擊","↓↙後↓↙後＋A＋B"],[":伊娃柯夫:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-mihawk":[[":必殺技:",""],["黑刀・荒星","↓↙後＋A(空中)"],["突刺擒拿","前↓↘＋A"],["反擊斬","後(按住)前＋B"],["連續追斬GC","↓↙後＋B"],["上升劍擊","前↓↘＋B"],["黑刀蓄勢","↓↘前＋C(可空中使用)"],["黑刀・裂地斬","前↘↓↙後＋C"],["黑刀・奧義","↓↓＋C"],[":超必殺技:",":等級 1:"],["黑刀・強化攻擊","↓↙後↓↙後＋A"],["世界最強斬擊","↓↘前↓↘前＋C(可空中使用)"],[":等級 2:",""],["黑刀・一閃","前後↙↓↘前＋B/C"],[":傑克:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-kalifa":[[":必殺技:",""],["嵐腳","↓↘前＋A(可空中使用)"],["旋轉泡沫踢","↓↙後＋A"],["荊棘之路","前↓↘＋B"],["荊棘鞭陷阱","前↘↓↙後＋B"],["黃金泡沫","後(按住)前+C"],["潮汐波GC","↓↙後＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["嵐腳風暴","↓↙後↓↙後＋A(可空中使用)"],["泡沫光束","↓↘前↓↘前＋C"],[":等級 3:",""],["泡沫綿羊","↓↙後↙↓↘前＋A＋C"]],"opfa-enel":[[":必殺技:",""],["雷光滑行","↓↙後＋A, A, A"],["雷神之槌","前↓↘＋A(可空中使用)"],["雷鳥","↓↙後＋B"],["雷神之槌","A"],["放電","B"],["雷雨","C"],["解除騎乘","↓↓/後後/前前"],["飛躍突擊","前↓↘＋B"],["放電","前↓↘＋C"],["億伏特放電GC","↓↙後＋C"],["雷雨GC","↓↙後＋C(空中)"],["神之制裁","前後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["Boruto Jambure（踢技）","↓↘前↓↘前＋C"],["神之裁決","↓↙後↓↙後＋C"],[":等級 2:",""],["Boruto Amal（踢技）","↓↘前↘↓↙後＋B"],[":等級 3:",""],["雷迎","↓↘前↘↓↙後＋C"]],"opfa-wiper":[[":必殺技:",""],["爆裂拳GC","前後前＋A(CAN按住)"],["香狄亞灌摔","↓↘前＋A (A or C)"],["衝擊貝・釋放","前↘↓↙後＋A"],["香狄亞突進膝擊","↓↘前＋B"],["威霸俯衝踢GC","↓↙後＋B, B, B(空中)"],["火箭砲射擊","↓↘前＋C(可空中使用)"],["貝殼地雷","↓↙後＋C"],["衝擊貝・蓄力","↓＋B＋C (按住)"],[":超必殺技:",":等級 1:"],["香狄亞強襲","前後↙↓↘前＋A"],["前方燃燒火箭砲","↓↘前↓↘前＋C"],["斜向燃燒火箭砲","↓↙後↓↙後＋C"],[":等級 3:",""],["排擊貝","↓↘前↓↘前＋A＋B"]],"opfa-jesusburgess":[[":必殺技:",""],["炸藥拳","[A按住]"],["旋風金臂勾","A＋B＋C"],["牛頭衝撞","後(按住)前＋B"],["奧林帕斯超越","↓↙後＋B(可空中使用)"],["飛身雙踢","[C Hold & Release]"],["反擊投擲","後↓↙＋C"],["肩扛折背摔","前↓↘＋C"],["翻滾搖籃灌摔GC","↓↘前＋C(空中)"],["螺旋打樁摔GC","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["原子肘擊","↓↘前↓↘前＋B"],["超級反轉搖籃摔","↓↙後↙↓↘前＋C"],[":等級 3:",""],["超級反轉螺旋打樁摔",""],["重摔踩踏","↓↘前↘↓↙後＋A＋C"],[":黑鬍子:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-jinbei":[[":必殺技:",""],["魚人虎砲","前↓↘＋A"],["虎鮫突襲GC","↓↙後＋A"],["魚人上勾拳","↓↘前＋A(空中)"],["鮫肌掌底","↓↙後＋B"],["吉貝爾擒拿","前↓↘＋B"],["一本背摔GC","後↙↓↘前＋B(可空中使用)"],["擊水","↓↘前＋C(CAN按住)"],["向上擊水","↓↙後＋C"],["水心","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["魚人龍虎亂舞","↓↘前↘↓↙後＋A"],["唐草瓦正拳","↓↘前↓↘前＋A"],[":等級 2:",""],["槍波","↓↙後↓↙後＋C"],[":等級 3:",""],["鮫瓦正拳","前後↙↓↘前＋A＋C"],[":惡龍:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-ivankov":[[":必殺技:",""],["人妖欺敵","後↓↙＋A[counter]"],["無駄毛處理拳GC","前後前_A"],["旋轉美容","前↘↓↙後＋A"],["熱風浴GC","↓↙後＋B(空中)"],["針灸地獄","前↓↘＋B, B"],["地獄媚眼","↓↘前＋C(CAN按住)"],["顏面成長荷爾蒙","↓↙後＋C"],["成長・上升攻擊","↑＋C"],["地獄媚眼","前＋C"],["成長・地面攻擊","↓＋C"],[":超必殺技:",":等級 1:"],["雷射治療拳","↓↙後↓↙後＋A"],["人妖折背摔","前後↙↓↘前＋B"],["女性荷爾蒙","↓↘前↓↘前＋C"],[":等級 3:",""],["銀河媚眼","↓↙後↓↙後＋B＋C"],[":Mr.2 馮・克雷／大熊:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-perona":[[":必殺技:",""],["庫馬希重擊","前↓↘＋A"],["庫馬希騎乘突進","前↘↓↙後＋A"],["解除騎乘","↑ / ↖ / ↗"],["幽靈地雷GC","↓↙後＋B(可空中使用)"],["幽靈拍擊","↓↘前＋B(可空中使用)"],["拍擊（對手需附有幽靈）","↓↓＋B, B, B(可空中使用)"],["幽靈防護","前↓↘＋B"],["四重消極攻擊","後↙↓↘前＋C"],["幽靈陷阱","後↓↙＋C"],[":超必殺技:",":等級 1:"],["庫馬希狂擊","↓↙後前＋A"],["特大幽靈","↓↘前↓↘前＋B"],["靈魂出竅","↓↙後↓↙後＋C"],[":等級 3:",""],["靈魂爆發","↓↘前↘↓↙後＋B＋C"]],"opfa-geckomoria":[[":必殺技:",""],["交叉剪斬GC","↓↘前＋A"],["影子交換","↓↙後＋A"],["影之槍","前↓↘＋B(按住)"],["碎片蝙蝠","↓↘前＋B"],["蝙蝠防護","A"],["蝙蝠咬擊","B"],["影法師","C"],["黑盒子","後(按住)前＋B"],["影子鏈鋸","前↘↓↙後＋B"],["影法師","C"],[":必殺技（影分身）:",""],["大壓殺","↓↘前＋A"],["影子交換","↓↙後＋A"],["蝙蝠咬擊","↓↘前＋B"],["黑盒子","後(按住)前＋B"],["影子鏈鋸","前↘↓↙後＋B"],[":超必殺技:",":等級 1:"],["影子強化","↓↙後↓↙後＋A"],["影角槍","↓↙後↓↙後＋B"],["影法師",""],["影法師連擊","↓↘前後＋A"],[":等級 3:",""],["影子集合地","↓↘前↘↓↙後＋A＋B"]],"opfa-boahancock":[[":必殺技:",""],["亞馬遜連擊GC","↓↘前＋A"],["","A[↓＋A][↑＋A]"],["","A[↓＋A]"],["空中亞馬遜連擊GC","↓↙後＋A(空中)"],["","A[↓＋A](空中)"],["","A(空中)"],["九蛇翻身踢","前↓↘＋A"],["薩洛梅突襲","↓↙後＋B"],["騎乘蛇身","前↓↘＋B"],["亞馬遜踐踏","A"],["蛇身踢擊","B"],["蛇身踢擊 2","↓＋B"],["薩洛梅投擲","C"],["解除騎乘","↓↓/前前/後後"],["箭雨","↓↘前＋C"],["不可能的心臟","↓↓↙＋C"],["魅惑之箭","前↘↓↙後＋C"],[":超必殺技:",":等級 1:"],["俘虜之箭","↓↘前↓↘前＋B"],["迷戀甘風","前後↙↓↘前＋C"],[":等級 2:",""],["香水股骨踢","↓↘前↘↓↙後＋A"]],"opfa-doflamingo":[[":必殺技:",""],["線線突進","後↙↓↘前＋A"],["五色線GC","↓↙後＋A(可空中使用)"],["多重線踏","前後前＋B (CAN按住 or B, B, B)"],["鋸線","↓↙後＋B(空中)"],["Full Blight（線技）","後↓↙＋C(可空中使用)"],["蜘蛛之巢","↓↘前＋C"],[":超必殺技:",":等級 1:"],["超擊絞鞭","↓↘前↓↘前＋A"],[":等級 2:",""],["鳥籠","前後↙↓↘前＋C"],["影騎線","↓↙後↓↙後＋B"],[":等級 3:",""],["神聖凶彈","↓↘前↘↓↙後＋A＋C"]],"opfa-enel-amaru":[[":必殺技:",""],["雷光滑行","↓↙後＋A, A, A"],["雷神之槌","前↓↘＋A(可空中使用)"],["雷鳥","↓↙後＋B"],["雷神之槌","A"],["放電","B"],["雷雨","C"],["解除騎乘","↓↓/後後/前前"],["飛躍突擊","前↓↘＋B"],["放電","前↓↘＋C"],["億伏特放電GC","↓↙後＋C"],["雷雨GC","↓↙後＋C(空中)"],["神之制裁","前後↙↓↘前＋C"],[":超必殺技:",":等級 1:"],["Boruto Jambure（踢技）","↓↘前↓↘前＋C"],["神之裁決","↓↙後↓↙後＋C"],[":等級 2:",""],["Boruto Amal（踢技）","↓↘前↘↓↙後＋B"],[":等級 3:",""],["雷迎","↓↘前↘↓↙後＋C"]],"opfa-luffy-eastblue":[[":必殺技:",""],["突進拳","前前＋A"],["橡膠機關槍","A連按(可空中使用)"],["橡膠彈弓","前↘↓↙後＋[A按住]"],["空中橡膠機關槍","A"],["鞭擊","B"],["橡膠火箭","C"],["橡膠氣球","↓↙後＋[A按住]"],["踩踏GC","↓↙後＋B(可空中使用)"],["碎石錘","↓↘前＋B(空中)"],["橡膠槍","[C按住]"],["奔跑火箭砲","前前＋C"],["橡膠火箭砲","↓↘前＋C(CAN按住)(可空中使用)"],["火箭擒拿","前↘↓↙後＋C"],["火箭上升","後↓↙＋C"],["橡膠火箭","↓↙後＋C(空中)"],[":必殺技（二檔）:",""],["橡膠JET機關槍","A連按(可空中使用)"],["橡膠JET戰斧GC","↓↙後＋B(可空中使用)"],["橡膠JET槍","[C按住]"],["橡膠JET火箭砲","↓↘前＋C(CAN按住)(可空中使用)"],["橡膠JET火箭","↓↙後＋C(空中)"],[":必殺技（三檔）:",""],["橡膠巨人步槍","↓↘前＋A"],["橡膠巨人戰斧","↓↙後＋B(可空中使用)"],["三檔終結技","C"],[":超必殺技:",":等級 1:"],["橡膠步槍","↓↘前↓↘前＋A"],["橡膠暴風雨","↓↘前↓↘前＋C(可空中使用)"],["二檔［型態］","前後↙↓↘前＋A/B"],["三檔［型態］","前後↙↓↘前＋C"],[":等級 2:",""],["橡膠JET全力機關槍","↓↘前↓↘前＋A＋B"],[":等級 3:",""],["橡膠巨人JET砲彈","↓↘前↓↘前＋B＋C"],["橡膠巨人火箭砲","↓↘前↓↘前＋A＋B＋C"],[":索隆／娜美:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-nami-eastblue":[[":必殺技:",""],[":熱氣棒:",""],["旋風天候","↓↘前＋A"],["旋風爆發","前↘↓↙後＋A"],["+ 冷氣天候",""],["= 冰柱",""],[":冷氣棒:",""],["海市蜃樓天候GC","↓↙後＋B"],["娜美出現","B"],["冷氣天候","前↓↘＋B"],["+ 旋風天候",""],["= 暴風雪",""],[":雷電棒:",""],["揮臂","前↓↘＋C"],["+ 雷電蓄力","↓＋C"],["= 雷擊",""],["烏雲天候","↓↙後＋C"],["+ 揮臂",""],["= 雷電鎖鏈",""],["注意：熱氣棒必殺技無法同時使用",""],["注意：冷氣棒必殺技無法同時使用",""],[":超必殺技:",":等級 1:"],["娜美之怒","↓↘前↓↘前＋A"],["威霸突進","↓↙後↓↙後＋B"],[":等級 2:",""],["海市蜃樓","↓↙後↓↙後＋B＋C"],["雷電天候","前後↙↓↘前＋C"],[":等級 3:",""],["雷光槍天候","↓↘前↘↓↙後＋C"],[":魯夫／香吉士:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-sanji-eastblue":[[":必殺技:",""],["三點切分踢GC","↓↘前＋A(可空中使用)"],["二級碎肉","前後前＋A(可空中使用)"],["宴會桌踢擊套餐","↓↙後＋A"],["串燒","↓↙後＋A/B(空中)"],["碎顱擊","↘＋B"],["羊肉SHOT","後(按住)前＋B"],["碎肉","↓(按住)↑＋B"],["小牛肉SHOT","前↘↓↙後＋B"],["Shishinaba Shoot（踢技）","[B按住]"],["Boquetier Shoot（踢技）","前↓↘＋B"],["惡魔風腳","C"],[":必殺技（惡魔風腳）:",""],["一級碎肉","前後前＋A(可空中使用)"],["油炸拼盤GC","↓↙後＋A"],["惡魔踩踏","↓↙後＋A/B(空中)"],["惡魔踩踏GC","↓(按住)↑＋B"],["火焰上踢","前↓↘＋B"],[":超必殺技:",":等級 1:"],["宴會踢擊","↓↙後↓↙後＋A/B"],["畫龍點睛SHOT","前後↙↓↘前＋B(按住OK)"],["可銜接惡魔風腳架勢",""],[":等級 2:",""],["鹿肉SHOT","↓↘前↓↘前＋A＋B"],["可選擇向左或向右攻擊",""],["可銜接惡魔風腳架勢",""],[":等級 3:",""],["隕石重擊","↓↘前↘↓↙後＋A＋B"],[":索隆／娜美:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-sogeking":[[":必殺技:",""],["鐵蒺藜地獄","↓↘前＋A"],["瓦斯貝","↓↙後＋A(可空中使用)"],["胡椒星","↓↓＋A"],["瓦斯貝","A"],["重錘","B"],["火藥星","C"],["騙人布鐵鎚","前↓↘＋B"],["衝擊貝・蓄力","↓(按住)＋B＋C"],["閃光貝","前後前＋B"],["風貝","↓(按住)↑＋B"],["火藥星","前↓↘＋C"],["辣椒星／(空中)仙人掌星","↓↙後＋C(可空中使用)"],["仙人掌星GC","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["騙人布黃金鐵鎚","↓↙後↓↙後＋B"],["衝擊貝・釋放","↓↘前↓↘前＋B"],["手裏劍流星群","前後↙↓↘前＋C"],[":等級 3:",""],["狙擊王・火鳥星","↓↙後↙↓↘前＋C"],[":喬巴／佛朗基:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-usopp-eastblue":[[":必殺技:",""],["鐵蒺藜地獄","↓↘前＋A"],["瓦斯貝","↓↙後＋A(可空中使用)"],["胡椒星","↓↓＋A"],["瓦斯貝","A"],["重錘","B"],["火藥星","C"],["騙人布鐵鎚","前↓↘＋B"],["衝擊貝・蓄力","↓(按住)＋B＋C"],["閃光貝","前後前＋B"],["風貝","↓(按住)↑＋B"],["火藥星","前↓↘＋C"],["辣椒星／(空中)仙人掌星","↓↙後＋C(可空中使用)"],["仙人掌星GC","↓↘前＋C(可空中使用)"],[":超必殺技:",":等級 1:"],["騙人布黃金鐵鎚","↓↙後↓↙後＋B"],["衝擊貝・釋放","↓↘前↓↘前＋B"],["手裏劍流星群","前後↙↓↘前＋C"],[":等級 3:",""],["狙擊王・火鳥星","↓↙後↙↓↘前＋C"],[":喬巴／佛朗基:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]],"opfa-zoro-eastblue":[[":必殺技:",""],["三十六煩惱鳳","↓↘前＋A"],["獅子歌歌","後(按住)前＋A"],["獅子歌歌・突進","前(按住)"],["上升突刺","前前＋B"],["七十二煩惱鳳","↓↘前＋B"],["二斬","後＋B"],["登樓／應登樓GC","↓(按住)↑＋B/↓＋B"],["羅生門","後(按住)前＋B"],["重量斬擊","前前＋C"],["百八煩惱鳳","↓↘前＋C"],["虎狩","[C按住]"],["龍捲風","前↘↓↙後＋C"],["夜叉烏","↓↘前＋C(空中)"],["大佛斬GC","↓↙後＋C(空中)"],["鬼斬","後(按住)前＋C"],[":超必殺技:",":等級 1:"],["飛龍火焰","↓↘前↓↘前＋A(空中)"],["濁酒","↓↙後↓↙後＋B"],["豹琴玉","↓↙後↓↙後＋C"],[":等級 2:",""],["三千世界","後[按住]前後前＋A＋B"],[":等級 3:",""],["阿修羅・壹霧銀","↓↙後↙↓↘前＋C"],[":魯夫／香吉士:",":等級 2:"],["合體超必殺技","↓↘前↓↘前＋X"]]};
  function fighterGuide(fighter, version, opfaControls) {
    if (version === installedEngineVersion) {
      const rows = (installedMoveRows[fighter.id] || []).map(([name, input]) =>
        `<tr><td>${escape(name)}</td><td>${escape(input)}</td></tr>`).join("");
      return `<section class="fighting-tournament party-guide"><h2>${escape(fighter.name)}・原作招式表</h2><p>前、後依朝向對手判定。U／I／O 為 A／B／C，J／K／L 為 X／Y／Z。手機可切換鍵組，或從 P 拖向攻擊鍵後放開。</p><button class="board-action-btn" data-fighting-action="close-guide">返回選角</button><table><thead><tr><th>招式</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    }
    // Previously locked 114-character tournaments load their original move sets.
    const previous = /\.(?:bb442d9a|d18b5ab1|3060b478)$/.test(version || "");
    const signature = previous ? null : signatureGuides[fighter.id];
    const finisherRow = signature ? `<tr><td>${escape(signature[0])}</td><td>地面下＋必殺（${opfaControls ? "S＋P＋U" : "S＋G"}），${signature[1]/100} 格氣。${escape(signature[2])}</td></tr>` : "";
    const names = guideNames[fighter.id] || {};
    const rows = finisherRow + Object.entries(guideInputs).filter(([slot]) => names[slot]).map(([slot,input]) =>
      `<tr><td>${escape(names[slot])}</td><td>${escape(input)}</td></tr>`).join("")+(editionMoveRows[fighter.id]||[]).map(([name,input])=>`<tr><td>${escape(name)}</td><td>${escape(input)}</td></tr>`).join("");
    return `<section class="fighting-tournament party-guide"><h2>${escape(fighter.name)}・招式表</h2>${fighterAttributes(fighter.id)}<p>六角圖依本期角色各項最低至最高繪製。輕擊首段為站立輕攻擊第一段的基礎傷害；起跳為垂直初速。</p><p>前＝朝對手，後＝離開對手。${opfaControls ? "U 普攻、I 重擊、O 招式。P 加 U 放必殺、加 I 放超必、加 O 投技。手機可從 P 滑向攻擊鍵。" : "鍵盤預設 C 普攻、V 重擊、B 招式、F 投技、G 必殺、H 超必。"}</p><button class="board-action-btn" data-fighting-action="close-guide">返回選角</button><table><thead><tr><th>招式</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }

  function sixteenDraw(t, current, animate, partyPortrait) {
    const [opening, quarter, semi, bronze, final] = t.rounds;
    const rounds = [opening, quarter, semi, final];
    const latest = allMatches(t).filter(m => m.result).at(-1);
    const seats = [], paths = [];
    const xs = [5.5, 16.5, 27.5, 38.5];
    const center = { x:50, y:50 };
    function seat(point, pid, key, stage, caption, bout, wing) {
      const player = playerOf(t,pid), fighter = player && t.draft.fighters.find(f => f.id === draftEntry(t,pid)?.character);
      const outcome = !pid || !bout?.result ? "pending" : bout.result.winnerId === pid ? "win" : "loss";
      seats.push(`<div class="draw-seat" style="left:${point.x}%;top:${point.y}%" data-stage="${stage}" data-wing="${wing}" data-arena-bout="${escape(key)}" data-live="${!!current && current.id === bout?.id}"><div class="arena-slot" data-player="${escape(pid || "")}" data-outcome="${outcome}">${fighter ? `<img alt="" src="${partyPortrait(fighter.id,"face")}">` : ""}<div><small>${escape(caption)}</small><strong>${escape(player?.name || "待定")}</strong>${fighter ? `<span>${escape(fighter.name)}</span>` : ""}</div>${outcome !== "pending" ? `<b>${outcome === "win" ? "勝" : "敗"}</b>` : ""}</div></div>`);
    }
    for (let depth = 0; depth < 4; depth++) {
      const count = 16 >> depth, half = count / 2;
      for (let i = 0; i < count; i++) {
        const left = i < half, local = i % half;
        const point = {x:left ? xs[depth] : 100-xs[depth], y:8+84*(local+.5)/half};
        const bout = rounds[depth].matches[Math.floor(i/2)];
        const pid = depth ? rounds[depth-1].matches[i].result?.winnerId : i%2 ? bout.p2 : bout.p1;
        const dest = depth === 3 ? center : {x:left ? xs[depth+1] : 100-xs[depth+1], y:8+84*(Math.floor(local/2)+.5)/(half/2)};
        const dir = left ? 1 : -1, mid = (point.x+dest.x)/2, winner = pid && pid === bout.result?.winnerId;
        const nextId = depth === 3 ? "champion" : rounds[depth+1].matches[Math.floor(i/4)].id;
        paths.push(`<path d="M${point.x+dir*4.7} ${point.y} H${mid} V${dest.y} H${dest.x-dir*4.7}" class="${winner ? "won" : ""}" data-from="${escape(bout.id)}" data-to="${escape(nextId)}" data-player="${escape(pid || "")}" data-advance="${!!(winner && (animate || !current) && latest?.id===bout.id)}"/>`);
        seat(point,pid,bout.id,["seed","r8","r4","final"][depth],["十六強","八強","四強","決賽"][depth],bout,left?"left":"right");
      }
    }
    seat(center,final.matches[0].result?.winnerId,"champion","champion","冠軍",null,"center");
    const third = bronze.matches[0];
    const placement = semi.matches.map(m => m.result ? playerOf(t,m.result.winnerId===m.p1?m.p2:m.p1)?.name : "待定");
    return `<div class="draw-scroll" tabindex="0" aria-label="十六強晉級圖"><div class="arena-tree arena-sixteen-draw"><svg class="arena-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths.join("")}</svg>${seats.join("")}<div class="draw-bronze"><small>季軍戰</small><strong>${placement.map(escape).join(" ／ ")}</strong>${third.result ? `<span>季軍　${escape(playerOf(t,third.result.winnerId)?.name)}</span>`:""}</div></div></div>`;
  }
  function arenaSchedule(t, current, animate, partyPortrait) {
    const prelim = t.rounds.length === 4 ? t.rounds[0] : null;
    const [semis, bronze, crown] = t.rounds.slice(-3);
    const fighterOf = pid => t.draft.fighters.find(f => f.id === draftEntry(t,pid)?.character);
    const entrant = (pid, side) => {
      const fighter = fighterOf(pid);
      return `<div class="arena-contender" data-side="${side}" data-character="${escape(fighter?.id || "")}">${fighter ? `<img src="${partyPortrait(fighter.id,"art")}" alt="">` : ""}<div><small>${escape(playerOf(t,pid)?.name || "待定")}</small><strong>${escape(fighter?.name || "待定")}</strong></div></div>`;
    };
    const seedLabel = (semiIndex, side) => {
      const seed = semiIndex * 2 + side;
      if (!prelim) return "待定";
      return seed < prelim.matches.length ? `預賽 ${seed + 1} 勝者` : `${escape(playerOf(t,prelim.bye[seed-prelim.matches.length])?.name || "待定")}・輪空`;
    };
    // Bracket seats can be known individually before the authority binds both opponents.
    // Derive only the visible name/portrait; a projected seat never opens a match.
    function visibleSeat(bout,side) {
      const semiIndex = semis.matches.indexOf(bout);
      if (semiIndex >= 0 && prelim) {
        const seed = semiIndex * 2 + side;
        return seed < prelim.matches.length ? prelim.matches[seed].result?.winnerId : prelim.bye[seed-prelim.matches.length];
      }
      const source = semis.matches[side];
      if (!source?.result) return null;
      if (bout === crown.matches[0]) return source.result.winnerId;
      if (bout === bronze.matches[0]) return source.result.winnerId === source.p1 ? source.p2 : source.p1;
      return null;
    }
    function card(m,label,hints) {
      const stage = crown.matches.includes(m) ? "crown" : bronze.matches.includes(m) ? "bronze" : semis.matches.includes(m) ? "semi" : "qualifier";
      const status = m.result ? "done" : m.id === current?.id ? "live" : "waiting";
      const slots = [m.p1,m.p2].map((boundId,i) => {
        const pid = boundId || visibleSeat(m,i);
        const won = !!pid && m.result?.winnerId === pid, f = fighterOf(pid);
        return `<div class="arena-slot" data-player="${escape(pid || "")}" data-winner="${won}" data-outcome="${m.result ? (won ? "win" : "loss") : "pending"}">${f ? `<img src="${partyPortrait(f.id,"face")}" alt="">` : ""}<span>${pid ? escape(playerOf(t,pid)?.name || "選手") : hints[i]}</span>${f ? `<small class="arena-fighter-name">${escape(f.name)}</small>` : ""}${m.result ? (won ? "<b>勝</b>" : "<b>敗</b>") : ""}</div>`;
      }).join("");
      return `<article data-arena-bout="${escape(m.id)}" data-status="${status}" data-stage="${stage}"><header><strong>${label}</strong><small>${m.result?.method === "fair-draw" ? "快速結算・公平抽籤" : status === "live" ? "出戰中" : status === "done" ? "完賽" : "待賽"}</small></header>${slots}</article>`;
    }
    function column(key,title,items) {
      return `<section class="arena-column" data-arena-round="${key}"><h4>${title}</h4><div class="arena-nodes">${items}</div></section>`;
    }
    const preliminary = prelim ? column("qualifier","資格賽",prelim.matches.map((m,i)=>card(m,`預賽 ${i+1}`,[])).join("") + prelim.bye.map(pid=>`<div class="arena-bye">${escape(playerOf(t,pid)?.name || "")}・輪空晉級</div>`).join("")) : "";
    const semifinal = column("semi","四強",semis.matches.map((m,i)=>card(m,`準決賽 ${i+1}`,[seedLabel(i,0),seedLabel(i,1)])).join(""));
    const placements = column("placement","名次戰",card(crown.matches[0],"冠軍戰",["準決賽 1 勝者","準決賽 2 勝者"]) + card(bronze.matches[0],"季軍戰",["準決賽 1 敗者","準決賽 2 敗者"]));
    const matchCaption = current && prelim?.matches.some(bout => bout.id === current.id) ? `預賽 ${prelim.matches.findIndex(bout=>bout.id === current.id)+1}` : current?.label;
    const duel = current ? `<div class="arena-duel${animate ? " arena-enter" : ""}" data-arena-match="${escape(current.id)}" data-arena-attempt="${current.attempt}">${entrant(current.p1,1)}<div class="arena-versus"><small>${escape(matchCaption)}</small><b>VS</b></div>${entrant(current.p2,2)}</div>` : "";
    if (t.participants.length === 16) return {duel,tree:sixteenDraw(t,current,animate,partyPortrait)};
    const latest = allMatches(t).filter(bout => bout.result).pop();
    const links = paths => `<svg class="arena-links" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true">${paths.join("")}</svg>`;
    function edge(from,to,branch,y1,y2,bend,byeId) {
      const pid = byeId || (from?.result && (branch === "win" ? from.result.winnerId : (from.result.winnerId === from.p1 ? from.p2 : from.p1))) || "";
      const d = `M0 ${y1} H${bend} V${y2} H40`;
      const advance = !!pid && animate && !!from && latest?.id === from.id && branch === "win";
      const attrs = `data-from="${escape(from?.id || "bye")}" data-to="${escape(to.id)}" data-branch="${branch}" data-player="${escape(pid)}" data-advance="${advance}"`;
      return `<path d="${d}" class="${branch === "win" ? "win" : "placement"}" ${attrs} vector-effect="non-scaling-stroke"/>` +
        (advance ? `<circle class="arena-advance-marker" r="3"><animateMotion dur="1.1s" path="${d}" fill="freeze"/></circle>` : "");
    }
    const qualifyLinks = prelim && links(Array.from({length:4},(_,i) =>
      edge(prelim.matches[i],semis.matches[Math.floor(i/2)],"win",12.5+25*i,25+50*Math.floor(i/2),10+4*i,prelim.bye[i-prelim.matches.length])));
    const finalLinks = links(semis.matches.flatMap((m,i) => [
      edge(m,crown.matches[0],"win",25+50*i,22+6*i,12),
      edge(m,bronze.matches[0],"loss",25+50*i,72+6*i,28)
    ]));
    return {duel,tree:`<div class="arena-tree championship-draw" aria-label="淘汰賽晉級對戰圖">${preliminary}${prelim ? qualifyLinks : ""}${semifinal}${finalLinks}${placements}</div>`};

  }
  function markup(tournament, options = {}) {
    const html = markupImpl(tournament, options);
    if (tournament?.source?.kind !== "party") return html;
    return html.replace(/可花 200 貝里重抽/g, "可免費重抽")
      .replace(/持有 [0-9]+ 貝里/g, "派對練習・不使用航海錢包")
      .replace(/<p>第一名[^<]*<\/p>/g, "<p>派對只排名，不發放航程道具、不加減航海貝里。重抽最多三次，全部免費。</p>")
      .replace(/完整規則與獎勵/g, "完整規則")
      .replace(/取消挑戰並返回航程|取消賽事並返回航程/g, "取消並返回派對等待室")
      .replace(/正在返回航程/g, "正在返回派對等待室")
      .replace(/等待原回合玩家返回航程。/g, "等待房主返回派對等待室。");
  }
  function markupImpl(tournament, options = {}) {
    if (options.interactionLocked === true) return markup(tournament, { ...options, interactionLocked: false }).replace(/<button\b([^>]*)>/g, (tag, attributes) => /(?:^|\s)disabled(?:\s|=|$)/.test(attributes) ? tag : `<button${attributes} disabled>`);
    const t = normalize(tournament), match = currentMatch(t), canResume = options.canResume === true;
    const playerCoins = options.playerCoins || {};
    const partyPortrait = tournamentPortrait(t, options.provider);
    if (t.status === "drafting" && !playableFighters(t.draft.fighters).length) {
      const exit = canResume ? '<button class="board-action-btn" data-fighting-action="cancel">結束舊賽事</button>' : '<p>請等待房主結束舊賽事。</p>';
      return `<section class="fighting-tournament"><h2>這場舊賽事使用封存名冊</h2><p>結束這場賽事後，即可使用 OPFA 角色開新場。</p>${exit}</section>`;
    }
    if (t.briefingPending === true) {
      const step = options.presentationStep === "category" ? "category" : "intro", revealed = step === "category";
      if (revealed && t.competitionChoice) {
        requireValue(typeof options.competitionMarkup === "function", "fighting_choice_ui_unavailable");
        return options.competitionMarkup(t, options);
      }
      const seats = t.draft.order.map((pid, index) => {
        const player = playerOf(t, pid);
        return `<article class="fighting-player-card fighting-entrant" data-fighting-draft-player="${escape(pid)}"><span class="fighting-draft-order">抽角第 ${index + 1} 位</span><h3 class="fighting-captain-name">${escape(player.name)}${player.controller === "cpu" ? "・CPU" : ""}</h3></article>`;
      }).join("");
      const art = revealed ? "images/board/events/foxy_pk_fighting_v1.png" : "images/board/events/foxy_pk_card_v1.png";
      const title = revealed ? "本場賽事：格鬥" : "海盜競技賽";
      const current = revealed ? "接著依序抽角，對戰排名決定獎勵。" : "全員到齊，揭曉本場賽事。";
      const buttons = !revealed ? `<button class="board-action-btn" data-fighting-action="reveal-category">${t.competitionChoice ? "翻開兩張賽事卡" : "抽取賽事"}</button>`
        : canResume ? '<button class="board-action-btn" data-fighting-action="complete-briefing">開始抽角</button>' : '<p class="fighting-briefing-wait">等待召集人開始抽角。</p>';
      return `<section class="fighting-tournament fighting-presentation" data-fighting-presentation="${step}" data-fighting-event-id="${escape(t.eventId)}"><img class="fighting-presentation-frame sea-event-ui-panel-frame" src="images/board/sea_event_ui/sea_event_result_panel_frame.webp" alt="" aria-hidden="true"><header><h2>${title}</h2></header><div class="fighting-presentation-stage"><img class="fighting-presentation-art${revealed ? " fighting-category-reveal" : ""}" src="${art}" alt="${revealed ? "格鬥賽事" : "海盜競技賽"}"><div class="fighting-presentation-info"><p class="fighting-current">${current}</p><div class="fighting-presentation-roster">${seats}</div>${revealed ? '<p class="fighting-category-disabled fighting-presentation-unavailable">益智賽事尚未開放。</p>' : ""}</div></div>${options.error ? `<p role="alert">${escape(options.error)}</p>` : ""}<div class="fighting-actions">${buttons}${canResume ? '<button class="board-action-btn" data-fighting-action="cancel">取消挑戰並返回航程</button>' : ""}</div></section>`;
    }
    if (t.status === "drafting") {
      const current = draftCurrent(t), controlled = (options.controlledPlayerIds || []).includes(current.playerId), owner = playerOf(t, current.playerId);
      const playable = playableFighters(t.draft.fighters);
      const needsDraw = !playableIds.has(current.character);
      const seats = t.draft.order.map((pid, index) => {
        const entry = draftEntry(t, pid), player = playerOf(t, pid), character = playable.find((row) => row.id === entry.character);
        const portrait = playableIds.has(character?.id) ? partyPortrait(character.id,"art") : character?.portrait || "";
        return `<article class="fighting-player-card" data-fighting-draft-player="${escape(pid)}" data-locked="${entry.locked}"><span class="fighting-draft-order">第 ${index + 1} 位${index === t.draft.cursor ? "・輪到你抽角" : entry.locked ? "・已鎖定" : "・等待"}</span><h3 class="fighting-captain-name">${escape(player.name)}${player.controller === "cpu" ? "・CPU" : ""}</h3>${portrait ? `<img class="fighting-character-portrait" src="${escape(portrait)}" alt="${escape(character.name)}">` : ""}<strong class="fighting-character-name">${escape(character?.name || (entry.locked ? "已鎖定舊角色" : "尚未抽角"))}</strong><p>${escape(character?.title || "")}</p><p class="fighting-purse">${tournamentCpu(t, pid) ? "競技CPU・不使用航海錄錢包" : `持有 ${Math.max(0, Number(playerCoins[pid] || 0))} 貝里`}</p><p class="fighting-reroll-count">重抽 ${entry.rerolls}／${MAX_REROLLS} 次</p></article>`;
      }).join("");
      if (t.source.kind === "party" && options.freePartySelection === true) {
        const taken = new Set(t.draft.entries.filter((entry) => entry !== current).map((entry) => entry.character));
        const available = playable.filter((fighter) => !taken.has(fighter.id));
        if (t.providerVersion === installedEngineVersion) available.sort((a,b) => sourceIds.indexOf(a.id) - sourceIds.indexOf(b.id));
        const selected = available.find(fighter => fighter.id === options.previewCharacter) || available[0];
        if (options.showGuide && selected) return fighterGuide(selected, t.providerVersion, t.draft.fighters.every(fighter => fighter.id.startsWith("opfa-")));
        const header = `<header><p>${escape(owner.name)}・第 ${t.draft.cursor + 1} 順位</p><h2>OPFA 自由選角</h2></header>`;
        if (!selected) return `<section class="fighting-tournament">${header}<p>等待船長選角</p>${seats}</section>`;
        if (t.providerVersion === installedEngineVersion) {
          return originalPartySelection({available, selected, owner, current, cursor:t.draft.cursor,
            controlled, canResume, error:options.error, portrait:partyPortrait});
        }
        const choices = available.map(fighter =>
          `<button class="party-face" aria-pressed="${selected.id === fighter.id}" data-fighting-action="preview-character" data-fighting-character="${escape(fighter.id)}"><img src="${partyPortrait(fighter.id, "face")}" alt=""><span>${escape(fighter.name)}</span></button>`).join("");
        return `<section class="fighting-tournament party-select">${header}${options.error ? `<p role="alert">${escape(options.error)}</p>` : ""}<div class="party-draft-layout"><figure><img src="${partyPortrait(selected.id, "art")}" alt=""><figcaption><small>${escape(selected.title || "")}</small><strong>${escape(selected.name)}</strong>${fighterAttributes(selected.id,t.providerVersion)}</figcaption></figure><div class="party-roster"><h3>選擇出戰角色 <small>${available.length} 人可選</small></h3><div class="party-faces" role="group" aria-label="可選角色">${choices}</div></div></div><footer><button class="board-action-btn" data-fighting-action="move-guide">招式表</button>${controlled ? `<button class="board-action-btn party-lock" data-fighting-action="pick-character" data-player-id="${escape(current.playerId)}" data-fighting-character="${escape(selected.id)}">確定使用${escape(selected.name)}</button>` : `<span>等待 ${escape(owner.name)} 選定角色</span>`}${canResume ? '<button class="board-action-btn" data-fighting-action="cancel">返回等待室</button>' : ""}</footer></section>`;
      }
      const buttons = !controlled ? `<p>等待 ${escape(owner.name)} 抽選並確認角色。</p>` : needsDraw
        ? `<button class="board-action-btn" data-fighting-action="draw" data-player-id="${escape(current.playerId)}">免費抽取 OPFA 角色</button>`
        : `<button class="board-action-btn" data-fighting-action="reroll" data-player-id="${escape(current.playerId)}"${current.rerolls >= MAX_REROLLS || t.source.kind !== "party" && Number(playerCoins[current.playerId] || 0) < DRAFT_COST ? " disabled" : ""}>${t.source.kind === "party" ? "免費重抽" : `花 ${DRAFT_COST} 貝里重抽`}（剩 ${MAX_REROLLS - current.rerolls} 次）</button><button class="board-action-btn" data-fighting-action="lock" data-player-id="${escape(current.playerId)}">確認鎖定，全賽事使用此角色</button>`;
      return `<section class="fighting-tournament"><header class="fighting-foxy-hero"><img src="images/board/events/foxy_pk_card_v1.png" alt="海盜競技賽" class="fighting-foxy-host"><div><p>格鬥挑戰</p><h2>弗克西PK挑戰</h2></div></header><p class="fighting-current">輪到 ${escape(owner.name)}・${needsDraw ? "免費抽取 OPFA 角色" : "可重抽或確認鎖定"}</p><details class="fighting-rules"><summary>完整規則</summary><p>依隨機順序每人免費抽 1 名原作格鬥角色；可花 200 貝里重抽，最多 3 次。重抽不會重複自己曾抽過的角色，也不會搶走其他人目前持有的角色。確認後整場賽事固定使用該角色。CPU 自動抽選並確認，不花錢重抽。</p><p>${t.participants.length > 4 ? "先隨機排定資格賽與輪空席位，資格賽敗者並列第五，晉級四強後進入準決賽。" : seatSchema(t.schemaVersion) ? "本場固定四位選手，不足由競技CPU補齊。競技CPU只參與排名，不領取航海錄獎勵或扣款。" : ""}${t.schemaVersion === SCHEMA ? "四強進行兩場準決賽；敗者打季軍戰，勝者打冠軍戰，四強階段共四場，決定第一至第四名。平手時保留抽角並重賽，不以抽籤決定真人勝負。雙CPU場可選「快速結算CPU對戰（公平抽籤）」或「觀看對戰」；快速結算由權威端等機率抽出勝方，明示為抽籤結果，結算後不重抽。已開始觀看的場次須先返回並重新對戰，才可選快速結算。" : "每兩位玩家交手一次；勝 3 分、和 1 分、負 0 分。同分先比彼此交手積分，再相同則並列。"}</p><p>第一名獲進化素材寶箱 1 個；第二名 +300 貝里，其餘 -200 貝里，最低 0。重抽費不退還。${t.schemaVersion === SCHEMA ? "名次由季軍戰與冠軍戰決定，不並列。" : "並列第一各得 1 箱；其他並列名次均分所占名次的金錢。"}益智挑戰尚未開放，本次為格鬥。</p></details>${options.error ? `<p role="alert">${escape(options.error)}</p>` : ""}<div class="fighting-draft fighting-order">${seats}</div><div class="fighting-actions">${buttons}${canResume ? `<button class="board-action-btn" data-fighting-action="cancel">取消挑戰並返回航程</button>` : ""}</div></section>`;
    }
    const ranking = standings(t), names = (pid) => escape(playerOf(t, pid)?.name || (pid ? "玩家" : "待定選手"));
    const rows = ranking.map((row) => { const reward = t.rewards?.find((r) => r.playerId === row.playerId), character = t.draft?.fighters.find((fighter) => fighter.id === draftEntry(t, row.playerId)?.character); return `<tr><td>${row.rank == null ? "待定" : `${row.tied ? "並列" : ""}${row.rank}`}</td><td>${escape(row.name)}${character ? `<small>・${escape(character.name)}</small>` : ""}</td><td>${row.wins}／${row.draws}／${row.losses}</td><td>${t.schemaVersion === SCHEMA ? escape(row.phase) : row.points}</td>${t.source.kind !== "party" && t.rewards ? `<td>${reward?.eligible === false ? "競技CPU・不領獎懲" : reward?.items?.length ? "進化素材寶箱 ×1" : `${Number(reward?.coins || 0) > 0 ? "+" : ""}${Number(reward?.coins || 0)} 貝里`}</td>` : ""}</tr>`; }).join("");
    const scheduleHtml = t.rounds.map((round) => `<div class="fighting-round"><strong>${round.label ? escape(round.label) : `第 ${round.round} 輪`}</strong>${round.matches.map((m) => `<p>${names(m.p1)} <b>VS</b> ${names(m.p2)} <span>${m.result ? (m.result.winnerId === null ? "平手" : `${names(m.result.winnerId)} 勝${m.result.method === "fair-draw" ? "（快速結算・公平抽籤）" : ""}`) : !m.p1 || !m.p2 ? (t.participants.length > 4 ? "等待前一輪結果" : "等待準決賽結果") : m.id === match?.id ? m.drawCount ? "平手重賽，等待重新準備" : "目前對戰" : "等待"}</span></p>`).join("")}</div>`).join("");
    const controlledIds = options.controlledPlayerIds || [], required = match ? readyPlayers(t, match).filter((pid) => controlledIds.includes(pid)) : [];
    const ready = required.filter((pid) => !match.ready.includes(pid)).map((pid) => `<button class="board-action-btn" data-fighting-action="ready" data-player-id="${escape(pid)}">${names(pid)}・準備上場</button>`).join("");
    const reporters = match ? requiredReporters(t, match) : [], reporter = reporters.find((pid) => controlledIds.includes(pid));
    const waitingForRoom = match && t.transport === "online" && reporters.length === 2 && reporter && reporter !== reporters[0] && !match.roomCode;
    const reporterFinished = !!reporter && match.reports.some((report) => report.playerId === reporter);
    const playable = match && matchReady(t, match) && reporter && !waitingForRoom && !reporterFinished;
    const cpuOnly = !!match && [match.p1, match.p2].every((playerId) => playerOf(t, playerId)?.controller === "cpu");
    const quickAvailable = t.schemaVersion === SCHEMA && ["preparing", "playing"].includes(t.status) && canResume && cpuOnly && matchReady(t, match) && match.ready.length === 0 && match.openings.length === 0 && match.reports.length === 0 && !match.roomCode;
    const title = t.status === "ranking" ? "弗克西PK挑戰・排名" : t.status === "resuming" ? "正在返回航程" : "弗克西PK挑戰";
    const rewardRules = t.schemaVersion === SCHEMA ? "第一名獲進化素材寶箱 1 個（背包自願打開）；第二名 +300 貝里，第三與第四名各 -200 貝里，最低 0。競技CPU不領獎懲，原航海錄玩家按實際名次結算。" : t.draft ? "第一名獲進化素材寶箱 1 個（背包自願打開）；第二名 +300 貝里，其餘 -200 貝里，最低 0。並列第一各得 1 箱，其他並列平均所占名次金錢。" : "二人獎勵 1100／300；三人 1100／600／0；四人 1100／600／250／0 貝里。並列者均分對應名次獎勵。";
    if (t.schemaVersion === SCHEMA) {
      const {duel,tree} = arenaSchedule(t,match,options.animateEntrance !== false,partyPortrait);
      const champion = ranking.find(row=>row.rank === 1);
      const championFighter = champion && t.draft.fighters.find(f=>f.id === draftEntry(t,champion.playerId)?.character);
      const podium = championFighter && !match ? `<div class="arena-podium"><img alt="" src="${partyPortrait(championFighter.id,"art")}"><div><small>冠軍</small><h3>${escape(champion.name)}</h3><span>${escape(championFighter.name)}</span></div></div>` : "";
      return `<section class="fighting-tournament arena-tournament"><h2>${t.participants.length} 人淘汰賽</h2>${duel}${podium}${t.error || options.error ? `<p role="alert">${escape(options.error || t.error)}</p>` : ""}${reporterFinished || waitingForRoom ? `<p>${reporterFinished ? "等待對手確認結果" : "等待對手開啟房間"}</p>` : ""}<div class="fighting-actions">${ready}${quickAvailable ? `<button class="board-action-btn" data-fighting-action="quick-cpu" data-player-id="${escape(t.source.playerId)}">快速結算CPU對戰（公平抽籤）</button>` : ""}${playable ? `<button class="board-action-btn" data-fighting-action="play">${t.schemaVersion === SCHEMA && cpuOnly ? "觀看對戰" : "進入格鬥"}</button>` : ""}${match?.roomCode && !playable && !reporterFinished ? `<button class="board-action-btn" data-fighting-action="spectate">觀看本場</button>` : ""}${match && (t.error || options.error) && (canResume || playable) ? `<button class="board-action-btn" data-fighting-action="retry">重新對戰</button>` : ""}${canResume && t.status === "ranking" ? `<button class="board-action-btn" data-fighting-action="resume">${t.source.kind === "party" ? "返回派對等待室" : "繼續航程"}</button>` : ""}${canResume && ["preparing", "playing"].includes(t.status) ? `<button class="board-action-btn" data-fighting-action="cancel">${t.source.kind === "party" ? "返回派對等待室" : "取消挑戰並返回航程"}</button>` : ""}</div>${tree}${t.status === "ranking" || t.status === "resuming" ? `<table class="fighting-rewards"><thead><tr><th>名次</th><th>選手</th><th>勝／和／敗</th><th>賽程</th>${t.source.kind !== "party" && t.rewards ? "<th>獎勵</th>" : ""}</tr></thead><tbody>${rows}</tbody></table>` : ""}<details class="fighting-rules"><summary>賽制${t.source.kind === "party" ? "" : "與獎懲"}</summary><p>${t.participants.length > 4 ? "先進行資格賽與輪空。" : ""}四強共四場：兩場準決賽，勝者打冠軍戰，敗者打季軍戰。名次戰等待準決賽結果後開放。平手時保留抽角並重賽。</p>${t.source.kind === "party" ? "" : `<p>${rewardRules}</p>`}</details></section>`;
    }
    return `<section class="fighting-tournament"><header><p>${t.participants.length > 4 ? t.participants.length + " 人淘汰賽" : t.schemaVersion === SCHEMA ? "四人淘汰定位賽" : "全員對戰賽"}</p><h2>${title}</h2></header><details class="fighting-rules"><summary>完整規則與獎勵</summary><p>${t.participants.length > 4 ? "先隨機排定資格賽與輪空席位，資格賽敗者並列第五，晉級四強後進入準決賽。" : seatSchema(t.schemaVersion) ? "本場固定四位選手，不足由競技CPU補齊。競技CPU只參與排名，不領取航海錄獎勵或扣款。" : ""}${t.schemaVersion === SCHEMA ? "四強進行兩場準決賽；敗者打季軍戰，勝者打冠軍戰，四強階段共四場，決定第一至第四名。平手時保留抽角並重賽，不以抽籤決定真人勝負。雙CPU場可選「快速結算CPU對戰（公平抽籤）」或「觀看對戰」；快速結算由權威端等機率抽出勝方，明示為抽籤結果，結算後不重抽。已開始觀看的場次須先返回並重新對戰，才可選快速結算。" : "每兩位玩家交手一次；勝 3 分、平手 1 分。同分先比彼此對戰，再相同則並列。"}鎖定角色全賽事不變；格鬥不帶入航海等級、裝備與血量。</p><p>${rewardRules}</p></details>${t.error || options.error ? `<p role="alert">${escape(options.error || t.error)}</p>` : ""}${match ? `<h3>${match.label ? `${escape(match.label)}：` : ""}${names(match.p1)} VS ${names(match.p2)}</h3><p>${reporterFinished ? "已完成本場，等待對手確認勝負。" : waitingForRoom ? "等待對手開啟格鬥房間。" : matchReady(t, match) ? "選手已準備，可進入真正格鬥。" : "等待本場選手準備。"}</p>` : ""}<div class="fighting-actions">${ready}${quickAvailable ? `<button class="board-action-btn" data-fighting-action="quick-cpu" data-player-id="${escape(t.source.playerId)}">快速結算CPU對戰（公平抽籤）</button>` : ""}${playable ? `<button class="board-action-btn" data-fighting-action="play">${t.schemaVersion === SCHEMA && cpuOnly ? "觀看對戰" : "進入格鬥"}</button>` : ""}${match?.roomCode && !playable && !reporterFinished ? `<button class="board-action-btn" data-fighting-action="spectate">觀看本場</button>` : ""}${match && (t.error || options.error) && (canResume || playable) ? `<button class="board-action-btn" data-fighting-action="retry">重新對戰</button>` : ""}${canResume && t.status === "ranking" ? `<button class="board-action-btn" data-fighting-action="resume">${t.source.kind === "party" ? "返回派對等待室" : "繼續航程"}</button>` : ""}${canResume && ["preparing", "playing"].includes(t.status) ? `<button class="board-action-btn" data-fighting-action="cancel">取消賽事並返回航程</button>` : ""}</div><table class="fighting-rewards"><thead><tr><th>名次</th><th>船長</th><th>勝／和／敗</th>${t.schemaVersion === SCHEMA ? "<th>賽程</th>" : "<th>積分</th>"}${t.source.kind !== "party" && t.rewards ? "<th>獎勵</th>" : ""}</tr></thead><tbody>${rows}</tbody></table><div class="fighting-schedule">${scheduleHtml}</div>${!canResume && ["ranking", "resuming"].includes(t.status) ? "<p>等待原回合玩家返回航程。</p>" : ""}</section>`;
  }
  function createRunner(options) {
    let opening = null, busy = false, failedKey = "", closing = null;
    const current = () => options.getTournament();
    const key = (t, m) => `${t.eventId}:${m.id}:${m.attempt}`;
    const controlledIds = () => options.controlledPlayerIds();
    function localReporter(t, m) { return requiredReporters(t, m).find((pid) => controlledIds().includes(pid)); }
    function scoped(o, message) { return !!o && !!message && message.protocol === 1 && message.eventId === o.eventId && message.matchId === o.matchId && message.nonce === o.nonce; }
    function realClosed(o, message) { return scoped(o, message) && message.type === "closed" && !!message.data && typeof message.data === "object" && !Array.isArray(message.data); }
    function messagesIn(value) { return Array.isArray(value) ? value.slice(0, 128) : Array.isArray(value?.messages) ? value.messages.slice(0, 128) : []; }
    const closePolls = Math.max(1, Math.min(60, Math.floor(Number(options.closePolls) || 24)));
    const waitForClose = options.waitForClose || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    async function close() {
      const old = opening;
      if (!old) return { closed: true };
      old.closing = true;
      if (old.nativeClosed) { if (opening === old) opening = null; return { closed: true }; }
      if (closing) return closing;
      const binding = { eventId: old.eventId, matchId: old.matchId, nonce: old.nonce };
      const pending = (async () => {
        const bridge = options.getBridge();
        try { await bridge?.close(binding); } catch (_) { /* Poll the real terminal queue even if the close acknowledgement failed. */ }
        for (let index = 0; index < closePolls; index++) {
          try {
            const messages = messagesIn(await bridge?.poll(binding));
            if (old.nativeClosed || messages.some((message) => realClosed(old, message))) {
              old.nativeClosed = true;
              if (opening === old) opening = null;
              return { closed: true };
            }
          } catch (_) { /* Keep the binding and retry; an error is not a closed event. */ }
          if (index + 1 < closePolls) await waitForClose(40);
        }
        // The native adapter retains its binding until a real closed message
        // is polled. Preserve ours too; a later tick/click can resume draining.
        return { closed: false, error: "fighting_close_pending" };
      })();
      closing = pending;
      try { return await pending; } finally { if (closing === pending) closing = null; }
    }
    async function handle(message) {
      const o = opening;
      if (!scoped(o, message)) return;
      if (realClosed(o, message)) o.nativeClosed = true;
      if (o.closing) { if (o.nativeClosed) await close(); return; }
      const t = current(), m = t && currentMatch(t);
      if (!m || key(t, m) !== o.key) { if (o.nativeClosed) await close(); return; }
      const data = message.data || {};
      if (message.type === "ready") {
        if (data.providerVersion === t.providerVersion && m.roomCode && typeof options.getBridge()?.updateRoom === "function") {
          await options.getBridge().updateRoom({ eventId: o.eventId, matchId: o.matchId, nonce: o.nonce, roomCode: m.roomCode }); o.roomCode = m.roomCode;
        }
        return;
      }
      if (o.spectator) { if (o.nativeClosed) await close(); return; }
      const common = { playerId: o.playerId, matchId: o.matchId, attempt: o.attempt, nonce: o.nonce };
      if (message.type === "room-created" && !o.roomSent) {
        await options.send({ ...common, type: "room", matchRoomCode: data.roomCode }); o.roomSent = true;
      } else if (message.type === "match-result" && !o.terminal) {
        if (data.providerVersion !== t.providerVersion || ![0, 1, 2].includes(data.winnerSide)) return;
        await options.send({ ...common, type: "result", winnerSide: data.winnerSide, providerVersion: data.providerVersion, p1Character: data.p1Character, p2Character: data.p2Character, stage: data.stage });
        o.terminal = true; requireValue((await close()).closed, "fighting_close_pending");
      } else if (["closed", "error"].includes(message.type) && !o.terminal) {
        o.terminal = true;
        failedKey = o.key;
        try { await options.send({ ...common, type: "retry", reason: "對戰已中止，沒有計入勝負。請重新準備，或取消賽事返回航程。" }); }
        finally { await close(); }
      }
    }
    async function poll() {
      if (!opening) return;
      const t = current(), m = t && currentMatch(t), o = opening;
      if (o.closing || o.nativeClosed) { await close(); return; }
      if (!t || !m || key(t, m) !== o.key || ["drafting", "resuming"].includes(t.status)) { await close(); return; }
      if (m.roomCode && m.roomCode !== o.roomCode && typeof options.getBridge()?.updateRoom === "function") {
        await options.getBridge().updateRoom({ eventId: o.eventId, matchId: o.matchId, nonce: o.nonce, roomCode: m.roomCode }); o.roomCode = m.roomCode;
      }
      const value = await options.getBridge().poll({ eventId: o.eventId, matchId: o.matchId, nonce: o.nonce });
      const messages = messagesIn(value);
      // Godot consumes its native binding when poll returns closed. Remember
      // that genuine terminal event before handling a preceding result in the
      // same batch; a second poll cannot retrieve an already-consumed event.
      if (messages.some((message) => realClosed(o, message))) o.nativeClosed = true;
      for (const message of messages) await handle(message);
    }
    async function open(spectator = false) {
      if (busy) return;
      busy = true;
      try {
        const t = current(), m = t && currentMatch(t), bridge = options.getBridge();
        if (t?.briefingPending === true) { await close(); return; }
        requireValue(t && t.briefingPending !== true && m && matchReady(t, m) && capability(bridge).available, "fighting_provider_unavailable");
        const playerId = localReporter(t, m);
        // A completed local report can precede the peer's report. Reopening
        // here would create a new native nonce and erase the pending result
        // through the interrupted-opening retry path. Only an explicit retry
        // may reset the bout; late play clicks simply keep waiting.
        if (!spectator && playerId && m.reports.some((report) => report.playerId === playerId)) { await close(); return; }
        if (opening?.key === key(t, m) && !opening.closing) { await poll(); return; }
        requireValue((await close()).closed, "fighting_close_pending");
        requireValue(spectator || playerId, "fighting_not_reporter");
        if (spectator) requireValue(m.roomCode, "fighting_room_not_ready");
        const p1 = playerOf(t, m.p1), p2 = playerOf(t, m.p2);
        const role = spectator ? "spectator" : playerId === requiredReporters(t, m)[0] ? "host" : "guest";
        const mode = p1.controller === "cpu" && p2.controller === "cpu" ? "cpuVsCpu" : p1.controller === "cpu" || p2.controller === "cpu" ? "versusCpu" : t.transport === "online" ? "online" : "local";
        requireValue(mode !== "online" || role !== "guest" || m.roomCode, "fighting_room_not_ready");
        const prior = m.openings.find((entry) => entry.playerId === playerId);
        if (prior) {
          opening = { eventId: t.eventId, matchId: m.id, attempt: m.attempt, key: key(t, m), playerId, nonce: prior.nonce, spectator, roomCode: m.roomCode, terminal: false };
          await poll();
          const recovered = current();
          if (!opening || !recovered || currentMatch(recovered)?.id !== m.id) return;
        }
        const result = await bridge.open({ protocol: 1, eventId: t.eventId, matchId: m.id, role, mode, roomCode: m.roomCode || null, providerVersion: t.providerVersion, p1: { playerId: p1.id, name: p1.name, controller: p1.controller, ...(t.draft ? { character: draftEntry(t, p1.id).character } : {}) }, p2: { playerId: p2.id, name: p2.name, controller: p2.controller, ...(t.draft ? { character: draftEntry(t, p2.id).character } : {}) } });
        requireValue(result?.opened === true && id(result.nonce), "fighting_native_open_failed");
        if (prior && result.nonce !== prior.nonce) {
          opening = { eventId: t.eventId, matchId: m.id, attempt: m.attempt, key: key(t, m), playerId, nonce: result.nonce, spectator, roomCode: m.roomCode, terminal: true };
          await close();
          await options.send({ type: "retry", playerId, matchId: m.id, attempt: m.attempt, reason: "這場對戰已中斷，請重新準備後再次進入格鬥。" }); return;
        }
        opening = { eventId: t.eventId, matchId: m.id, attempt: m.attempt, key: key(t, m), playerId, nonce: result.nonce, spectator, roomCode: m.roomCode, terminal: false };
        if (!spectator) await options.send({ type: "opened", playerId, matchId: m.id, attempt: m.attempt, nonce: result.nonce, providerVersion: t.providerVersion });
        failedKey = "";
      } catch (error) {
        const t = current(), m = t && currentMatch(t); if (m) failedKey = key(t, m);
        options.onError?.(error);
      } finally { busy = false; }
    }
    async function tick() {
      if (busy) return;
      busy = true;
      try {
        if (opening) await poll();
      } catch (error) { options.onError?.(error); }
      finally { busy = false; }
      const t = current(), m = t && currentMatch(t);
      if (t?.schemaVersion !== SCHEMA && !opening && m && matchReady(t, m) && failedKey !== key(t, m) && [m.p1, m.p2].every((pid) => playerOf(t, pid)?.controller === "cpu") && localReporter(t, m)) await open();
    }
    return { open, close, tick, handle, state: () => opening ? { ...opening } : null };
  }
  return { schemaVersion: SCHEMA, challengeKinds: CHALLENGE_KINDS, create, normalize, apply, active, currentMatch, requiredReporters, readyPlayers, matchReady, standings, rewardPlan, eventIdFor, completeResume, permitsSnapshot, capability, markup, createRunner, draftCurrent, draftEntry, catalog, isCpu: cpu };
});
