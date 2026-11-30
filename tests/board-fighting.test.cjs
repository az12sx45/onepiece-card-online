// The selected Board functions now share the authored party predicate. Load
// that exact declaration into each narrow VM fixture, retaining all assertions.
function runBoardFixture(code,context,options){
 const board=require('node:fs').readFileSync(require('node:path').join(__dirname,'../public/js/board_game.js'),'utf8');
 const helper=board.match(/^function isFoxyParty\(\) \{[^\r\n]+\}/m);
 if(!helper)throw Error('Missing authored party predicate');
 const nav=board.match(/^function handleFoxyPartyLobbyNavigation[\s\S]*?^}/m);
 if(!nav)throw Error('Missing authored party navigation');
 return require('node:vm').runInContext(helper[0]+'\n'+nav[0]+'\n'+code,context,options);
}
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fighting = require("../public/js/board_fighting_event");
const legacyFighting = require("./fixtures/board-fighting-schema2");
const { createBoardFightingService } = require("../server/board-fighting");

// All outcomes in this file are reducer/transport fixtures. They do not stand
// in for playing the original fighting engine or a physical mobile device.
function game(count = 4, cpus = []) {
  return { seed: "fixture", phase: "main", round: 7, currentPlayerIndex: 0, resolutionLock: true, fightingEventSequence: 0,
    players: Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, userId: i + 1, clientId: `client-${i + 1}`, name: ["魯夫", "索隆", "娜美", "香吉士"][i], coins: 200, hp: 81 + i, maxHp: 100, crew: [{ hp: 44, moves: ["original"] }], isCPU: cpus.includes(i), location: { kind: "route", routeId: "route-a", tileIndex: 3 } })),
    boardData: { seaTiles: [{ id: "sea-a-3", routeId: "route-a", index: 3 }], islandStates: { untouched: { hp: 88 } } },
  };
}
let serial = 0;
function command(g, type, fields = {}) {
  const t = g.activeFightingTournament, m = t && fighting.currentMatch(t);
  return { type, commandId: `fixture-command:${++serial}`, eventId: t?.eventId, expectedRevision: t?.revision, matchId: m?.id, attempt: m?.attempt, ...fields };
}
function context(g, ids = g.players.map((p) => p.id)) { return { controlledPlayerIds: ids, canStart: true, canResume: true, isHost: true, providerAvailable: true }; }
function start(g, transport = "local") {
  // These transport/ranking fixtures intentionally retain the original schema1
  // 2..4-player format. Generate it with the frozen release, then exercise the
  // current normalize/apply/runner against that real legacy shape.
  return legacyFighting.apply(g, { type: "start", commandId: `start:${++serial}`, eventId: legacyFighting.eventIdFor(g, "sea-a-3"), tileId: "sea-a-3", providerVersion: "fixture-provider-v1", transport }, context(g)).game;
}
function advance(g, type, fields, ctx = context(g)) { return fighting.apply(g, command(g, type, fields), ctx).game; }
function finishMatch(g, winnerSide = 0) {
  const t = g.activeFightingTournament, match = fighting.currentMatch(t);
  for (const playerId of fighting.readyPlayers(t, match)) g = advance(g, "ready", { playerId });
  for (const playerId of fighting.requiredReporters(t, match)) {
    g = advance(g, "opened", { playerId, nonce: `nonce-${playerId}-${match.attempt}`, providerVersion: t.providerVersion });
    g = advance(g, "result", { playerId, nonce: `nonce-${playerId}-${match.attempt}`, providerVersion: t.providerVersion, winnerSide, p1Character: "luffy", p2Character: "zoro", stage: "ryugu" });
  }
  return g;
}
function finishAll(g, result = () => 0) { while (fighting.currentMatch(g.activeFightingTournament)) g = finishMatch(g, result(fighting.currentMatch(g.activeFightingTournament))); return g; }

test("legacy round robin gives every pair exactly one bout and balanced side exposure for 2..4", () => {
  for (let n = 2; n <= 4; n++) {
    const g = start(game(n)), t = g.activeFightingTournament, matches = t.rounds.flatMap((r) => r.matches);
    assert.equal(matches.length, n * (n - 1) / 2);
    assert(t.rounds.length <= 3);
    assert.equal(new Set(matches.map((m) => [m.p1, m.p2].sort().join("/"))).size, matches.length);
    for (const player of g.players) {
      const a = matches.filter((m) => m.p1 === player.id).length, b = matches.filter((m) => m.p2 === player.id).length;
      assert.equal(a + b, n - 1); assert(Math.abs(a - b) <= 1);
    }
  }
});

test("legacy saves have no competition; malformed active snapshots cannot silently normalize", () => {
  assert.equal(fighting.normalize(undefined, game()), null);
  assert.equal(fighting.normalize(null, game()), null);
  assert.throws(() => fighting.normalize({ schemaVersion: 9 }), /invalid_save/);
  const g = start(game()), corrupt = structuredClone(g.activeFightingTournament);
  corrupt.rounds[0].matches[0].p1 = "other";
  assert.throws(() => fighting.normalize(corrupt, g), /changed_match/);
  const moved = structuredClone(g); moved.currentPlayerIndex = 1;
  assert.throws(() => fighting.normalize(g.activeFightingTournament, moved), /source_turn_changed/);
  const noRounds = structuredClone(g.activeFightingTournament); delete noRounds.rounds;
  assert.throws(() => fighting.normalize(noRounds, g), /invalid_schedule/);
});

test("fresh native bindings are required and a result cannot name an arbitrary winner", () => {
  let g = start(game(2), "online"), t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of [m.p1, m.p2]) g = advance(g, "ready", { playerId });
  assert.throws(() => advance(g, "result", { playerId: m.p1, nonce: "missing", winnerSide: 0, providerVersion: t.providerVersion }), /unbound_result/);
  g = advance(g, "opened", { playerId: m.p1, nonce: "native-a", providerVersion: t.providerVersion });
  assert.throws(() => advance(g, "result", { playerId: m.p1, nonce: "wrong", winnerSide: 0, providerVersion: t.providerVersion }), /unbound_result/);
  assert.throws(() => advance(g, "result", { playerId: m.p1, nonce: "native-a", winnerSide: 12, providerVersion: t.providerVersion }), /invalid_result/);
});

test("both online humans must independently agree before points or money change", () => {
  let g = start(game(2), "online"), t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of [m.p1, m.p2]) g = advance(g, "ready", { playerId });
  for (const playerId of [m.p1, m.p2]) g = advance(g, "opened", { playerId, nonce: `native-${playerId}`, providerVersion: t.providerVersion });
  g = advance(g, "result", { playerId: m.p1, nonce: `native-${m.p1}`, winnerSide: 0, providerVersion: t.providerVersion });
  assert.equal(g.activeFightingTournament.status, "playing");
  assert.equal(fighting.currentMatch(g.activeFightingTournament).result, null);
  assert.deepEqual(g.players.map((p) => p.coins), [200, 200]);
  g = advance(g, "result", { playerId: m.p2, nonce: `native-${m.p2}`, winnerSide: 0, providerVersion: t.providerVersion });
  assert.equal(g.activeFightingTournament.status, "ranking");
  assert.deepEqual(g.players.map((p) => p.coins), [1300, 500]);
});

test("disagreeing results create no winner/rewards and retry invalidates old openings", () => {
  let g = start(game(2), "online"), t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of [m.p1, m.p2]) g = advance(g, "ready", { playerId });
  for (const playerId of [m.p1, m.p2]) g = advance(g, "opened", { playerId, nonce: `native-${playerId}`, providerVersion: t.providerVersion });
  g = advance(g, "result", { playerId: m.p1, nonce: `native-${m.p1}`, winnerSide: 0, providerVersion: t.providerVersion });
  g = advance(g, "result", { playerId: m.p2, nonce: `native-${m.p2}`, winnerSide: 1, providerVersion: t.providerVersion });
  assert.match(g.activeFightingTournament.error, /不同/);
  assert.equal(g.activeFightingTournament.rewards, null);
  assert.deepEqual(g.players.map((p) => p.coins), [200, 200]);
  g = advance(g, "retry", { playerId: m.p1 });
  const retried = fighting.currentMatch(g.activeFightingTournament);
  assert.equal(retried.attempt, 2); assert.deepEqual(retried.openings, []);
  assert.throws(() => fighting.apply(g, { ...command(g, "result", { playerId: m.p1, nonce: `native-${m.p1}`, winnerSide: 0, providerVersion: t.providerVersion }), attempt: 1 }, context(g)), /wrong_match/);
});

test("command retry after later revisions does not score or reward twice", () => {
  let g = start(game(2)), t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of [m.p1, m.p2]) g = advance(g, "ready", { playerId });
  g = advance(g, "opened", { playerId: t.source.playerId, nonce: "native-one", providerVersion: t.providerVersion });
  const cmd = command(g, "result", { playerId: t.source.playerId, nonce: "native-one", winnerSide: 0, providerVersion: t.providerVersion });
  g = fighting.apply(g, cmd, context(g)).game;
  const before = structuredClone(g), retry = fighting.apply(g, cmd, context(g));
  assert.equal(retry.duplicate, true); assert.equal(retry.changed, false); assert.deepEqual(retry.game, before);
  assert.throws(() => fighting.apply(g, { ...cmd, winnerSide: 1 }, context(g)), /conflicting_retry/);
});

test("source resume driver can recover a bout it is watching without controlling either side", () => {
  let g = start(game(4), "online");
  g = finishMatch(g);
  const t = g.activeFightingTournament, match = fighting.currentMatch(t);
  assert(![match.p1, match.p2].includes(t.source.playerId));
  const ctx = { ...context(g, [t.source.playerId]), isHost: false, canResume: true };
  g = advance(g, "retry", { playerId: t.source.playerId }, ctx);
  assert.equal(fighting.currentMatch(g.activeFightingTournament).attempt, 2);
  assert.throws(() => advance(g, "retry", { playerId: t.source.playerId }, { ...ctx, canResume: false }), /not_participant/);
});

test("cyclic wins and draws preserve ties, split rank rewards and preserve ship/crew stats", () => {
  const initial = game(3), originalStats = initial.players.map((p) => [p.hp, p.maxHp, p.crew, p.location]);
  const g = finishAll(start(initial), () => 2), t = g.activeFightingTournament;
  assert.deepEqual(fighting.standings(t).map((p) => p.rank), [1, 1, 1]);
  assert.deepEqual(t.rewards.map((r) => r.coins), [566, 566, 566]);
  assert.deepEqual(g.players.map((p) => [p.hp, p.maxHp, p.crew, p.location]), originalStats);
  assert.deepEqual(g.boardData, initial.boardData);
});

test("every match boundary survives JSON save/restore without resubmitting outcomes", () => {
  let g = start(game(4, [2, 3]));
  for (let index = 0; index <= 6; index++) {
    const restored = structuredClone(g);
    assert.deepEqual(fighting.normalize(restored.activeFightingTournament, restored), g.activeFightingTournament);
    assert.deepEqual(fighting.standings(restored.activeFightingTournament), fighting.standings(g.activeFightingTournament));
    if (index < 6) g = finishMatch(restored, index % 3);
  }
  assert.equal(g.activeFightingTournament.status, "ranking");
  assert.equal(g.activeFightingTournament.rounds.flatMap((r) => r.matches).filter((m) => m.result).length, 6);
});

test("cancel never invents a score; only source owner/authorized host can request resume", () => {
  let g = start(game(3));
  assert.throws(() => advance(g, "cancel", {}, { ...context(g), canResume: false }), /not_resume_driver/);
  assert.throws(() => advance(g, "resume", {}), /unfinished/);
  g = advance(g, "cancel", {});
  assert.equal(g.activeFightingTournament.outcome, "cancelled");
  assert.equal(g.activeFightingTournament.rewards, null);
  assert.deepEqual(g.players.map((p) => p.coins), [200, 200, 200]);
});

test("resume snapshot is accepted only after the real next actor/round transition", () => {
  let g = finishAll(start(game(2))); g = advance(g, "resume", {});
  const completed = fighting.completeResume(g).game;
  assert.equal(fighting.permitsSnapshot(g, completed, "fighting-resume"), false);
  completed.currentPlayerIndex = 1;
  assert.equal(fighting.permitsSnapshot(g, completed, "fighting-resume"), true);
  const tampered = structuredClone(completed); tampered.fightingEventReceipts[0].rewards[0].coins = 90000;
  assert.equal(fighting.permitsSnapshot(g, tampered, "fighting-resume"), false);
  const extraMoney = structuredClone(completed); extraMoney.players[0].coins += 90000;
  assert.equal(fighting.permitsSnapshot(g, extraMoney, "fighting-resume"), false);
  assert.throws(() => fighting.completeResume(completed), /not_resuming/);
});

test("ordinary whole-state pushes cannot remove the tournament or write arbitrary results", () => {
  const g = start(game()), removed = structuredClone(g), edited = structuredClone(g);
  removed.activeFightingTournament = null;
  assert.equal(fighting.permitsSnapshot(g, removed, "render"), false);
  edited.activeFightingTournament.revision++;
  assert.equal(fighting.permitsSnapshot(g, edited, "render"), false);
  const damaged = structuredClone(g); damaged.players[1].hp--;
  assert.equal(fighting.permitsSnapshot(g, damaged, "battle-round"), false);
  assert.equal(fighting.permitsSnapshot(g, structuredClone(g), "render"), true);
});

function serviceFixture() {
  const g = game(2), room = { roomCode: "TEST", hostUserId: 1, players: g.players, sockets: new Map([["s1", { userId: 1, clientId: "client-1" }], ["s2", { userId: 2, clientId: "client-2" }]]), gamePayload: { gameState: g, battleState: null }, gameVersion: 4 };
  const packets = [], sockets = [1, 2].map((i) => ({ id: `s${i}`, data: { boardRoomCode: "TEST" }, on() {} }));
  const canDrivePlayer = (p, r, meta) => fighting.isCpu(p) ? meta.userId === r.hostUserId : p.userId === meta.userId && p.clientId === meta.clientId;
  const service = createBoardFightingService({ rooms: new Map([["TEST", room]]), io: { to: () => ({ emit: (type, value) => packets.push({ type, value }) }) }, stateSender: { send: (s, p) => packets.push(p), broadcast: (io, s, p) => packets.push(p) }, canDrivePlayer, isRoomHost: (r, meta) => meta.userId === r.hostUserId, sanitizeRoomCode: String });
  return { room, sockets, service, packets };
}

test("server availability requires all real human clients on one provider version", () => {
  const { room, sockets, service } = serviceFixture();
  const send = (i, version) => service.handle(sockets[i], { type: "capability", protocol: 1, available: true, providerVersion: version });
  send(0, "v1"); assert.equal(service.capabilities(room).available, false);
  send(1, "v2"); assert.equal(service.capabilities(room).available, false);
  send(1, "v1"); assert.equal(service.capabilities(room).available, true);
  room.sockets.delete("s2"); assert.equal(service.capabilities(room).available, false);
});

test("server rejects stale socket, non-actor creation, wrong tile and stale game versions", () => {
  const { room, sockets, service } = serviceFixture();
  for (const socket of sockets) service.handle(socket, { type: "capability", protocol: 1, available: true, providerVersion: "v1", competitionVersion: 2, tournamentVersion: 4 });
  const cmd = { type: "start", commandId: "start-server", eventId: fighting.eventIdFor(room.gamePayload.gameState, "sea-a-3"), tileId: "sea-a-3", providerVersion: "v1", transport: "online", baseVersion: 4 };
  assert.equal(service.handle(sockets[1], cmd).error, "fighting_not_source_actor");
  assert.equal(service.handle({ id: "stale", data: { boardRoomCode: "TEST" } }, cmd).error, "stale_socket");
  assert.equal(service.handle(sockets[0], { ...cmd, tileId: "missing" }).error, "fighting_not_on_event_tile");
  const location = room.gamePayload.gameState.players[0].location;
  location.kind = "island";
  assert.equal(service.handle(sockets[0], cmd).error, "fighting_not_on_event_tile");
  location.kind = "route";
  assert.equal(service.handle(sockets[0], { ...cmd, baseVersion: 3 }).error, "stale_version");
  assert.equal(room.gamePayload.gameState.activeFightingTournament, undefined);
  assert.equal(service.handle(sockets[0], cmd).ok, true); assert.equal(room.gameVersion, 5);
  assert.equal(service.handle(sockets[0], cmd).duplicate, true); assert.equal(room.gameVersion, 5);
});

test("server socket identity prevents reporting as the other human side", () => {
  const { room, sockets, service } = serviceFixture();
  for (const socket of sockets) service.handle(socket, { type: "capability", protocol: 1, available: true, providerVersion: "v1", competitionVersion: 2, tournamentVersion: 4 });
  service.handle(sockets[0], { type: "start", commandId: "s", eventId: fighting.eventIdFor(room.gamePayload.gameState, "sea-a-3"), tileId: "sea-a-3", providerVersion: "v1", transport: "online", baseVersion: 4 });
  const g = room.gamePayload.gameState;
  const malicious = command(g, "ready", { playerId: "p2", baseVersion: room.gameVersion });
  assert.equal(service.handle(sockets[0], malicious).error, "fighting_not_participant");
  assert.equal(room.gamePayload.gameState.activeFightingTournament.revision, 0);
});

test("socket entry refuses client-declared provider readiness when backend preflight fails", async () => {
  const handlers = {}, fixture = serviceFixture(), socket = { ...fixture.sockets[0], on: (name, callback) => { handlers[name] = callback; } };
  const service = createBoardFightingService({ rooms: new Map([["TEST", fixture.room]]), io: { to: () => ({ emit() {} }) }, stateSender: {}, canDrivePlayer: () => true, isRoomHost: () => true, sanitizeRoomCode: String, resolveProvider: async () => ({ available: false }) });
  for (const peer of fixture.sockets) service.handle(peer, { type: "capability", protocol: 1, available: true, providerVersion: "forged", competitionVersion: 2, tournamentVersion: 4 });
  service.attach(socket);
  let response;
  await handlers.BOARD_FIGHTING_ACTION({ type: "start", providerVersion: "forged" }, (value) => { response = value; });
  assert.equal(response.error, "fighting_provider_unavailable");
  assert.equal(fixture.room.gamePayload.gameState.activeFightingTournament, undefined);
});

test("runner ignores foreign/stale nonce messages and closes only its scoped opening", async () => {
  let g = start(game(2)), m = fighting.currentMatch(g.activeFightingTournament);
  for (const playerId of [m.p1, m.p2]) g = advance(g, "ready", { playerId });
  const nativeCalls = [], nativeQueue = [], bridge = { protocol: 1, providerVersion: "fixture-provider-v1", available: () => true, open: async (r) => { nativeCalls.push(["open", r]); return { opened: true, nonce: "native-runner" }; }, poll: async (r) => { nativeCalls.push(["poll", r]); return nativeQueue.splice(0); }, close: async (r) => { nativeCalls.push(["close", r]); nativeQueue.push({ ...r, protocol: 1, type: "closed", data: { reason: "fixture-native-close" } }); return { closed: true }; } };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge, send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (e) => { throw e; } });
  await runner.open();
  const binding = runner.state(); assert.equal(binding.nonce, "native-runner");
  const base = { protocol: 1, eventId: binding.eventId, matchId: binding.matchId, nonce: binding.nonce, type: "match-result", data: { providerVersion: "fixture-provider-v1", winnerSide: 0 } };
  await runner.handle({ ...base, nonce: "other" }); assert.equal(g.activeFightingTournament.status, "playing");
  await runner.handle(base); assert.equal(g.activeFightingTournament.status, "ranking");
  assert.equal(runner.state(), null); assert.equal(nativeCalls.at(-1)[1].nonce, "native-runner");

  let online = start(game(2), "online"), onlineMatch = fighting.currentMatch(online.activeFightingTournament);
  for (const playerId of [onlineMatch.p1, onlineMatch.p2]) online = advance(online, "ready", { playerId });
  const [hostId, guestId] = fighting.requiredReporters(online.activeFightingTournament, onlineMatch), guestCalls = [], guestErrors = [];
  const guestBridge = { ...bridge, open: async (request) => { guestCalls.push(request); return { opened: true, nonce: "native-guest" }; } };
  const guest = fighting.createRunner({ getTournament: () => online.activeFightingTournament, controlledPlayerIds: () => [guestId], getBridge: () => guestBridge,
    send: async (fields) => { online = advance(online, fields.type, fields); }, onError: (error) => guestErrors.push(error.code) });
  assert(!fighting.markup(online.activeFightingTournament, { controlledPlayerIds: [guestId] }).includes('data-fighting-action="play"'));
  await guest.open();
  assert.deepEqual(guestErrors, ["fighting_room_not_ready"]);
  assert.equal(guestCalls.length, 0, "a guest may not create/join the native viewer before a real room exists");
  online = advance(online, "opened", { playerId: hostId, nonce: "native-host", providerVersion: "fixture-provider-v1" });
  online = advance(online, "room", { playerId: hostId, nonce: "native-host", matchRoomCode: "actual-room" });
  assert(fighting.markup(online.activeFightingTournament, { controlledPlayerIds: [guestId] }).includes('data-fighting-action="play"'));
  await guest.open();
  assert.equal(guestCalls.length, 1); assert.equal(guestCalls[0].role, "guest"); assert.equal(guestCalls[0].roomCode, "actual-room");
  await guest.close();
});

test("native open uses a strict protocol whitelist while Board commands retain attempt", async () => {
  const keys = ["protocol", "eventId", "matchId", "role", "mode", "roomCode", "p1", "p2", "providerVersion"], playerKeys = ["playerId", "name", "controller"];
  const record = (value, allowed) => value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).every((key) => allowed.includes(key));
  const allowed = (request) => record(request, keys) && request.protocol === 1 && [request.p1, request.p2].every((player) => record(player, playerKeys) && typeof player.playerId === "string" && typeof player.name === "string" && ["human", "cpu"].includes(player.controller));
  const opened = [], commands = [], queue = [], errors = [];
  const bridge = { protocol: 1, providerVersion: "fixture-provider-v1", available: () => true,
    open: async (request) => { if (!allowed(request)) return { opened: false, error: "invalid_request" }; opened.push(request); return { opened: true, nonce: "strict-native-opening-nonce" }; },
    poll: async () => queue.splice(0), close: async (binding) => { queue.push({ protocol: 1, ...binding, type: "closed", data: { reason: "native-closed" } }); return { closed: true }; } };
  let g = start(game(2));
  g = advance(g, "retry", { playerId: g.activeFightingTournament.source.playerId });
  for (const playerId of fighting.readyPlayers(g.activeFightingTournament, fighting.currentMatch(g.activeFightingTournament))) g = advance(g, "ready", { playerId });
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge,
    send: async (fields) => { commands.push(fields); g = advance(g, fields.type, fields); }, onError: (error) => errors.push(error.code) });
  await runner.open();
  assert.equal(opened.length, 1); assert.deepEqual(errors, []);
  assert.deepEqual(Object.keys(opened[0]).sort(), [...keys].sort());
  assert.equal(Object.hasOwn(opened[0], "attempt"), false);
  assert.equal(runner.state().attempt, 2); assert.equal(commands[0].attempt, 2);
  assert.equal((await bridge.open({ ...opened[0], attempt: 2 })).error, "invalid_request");
  assert.equal((await bridge.open({ ...opened[0], unexpected: true })).error, "invalid_request");
  assert.equal((await bridge.open({ ...opened[0], p1: { ...opened[0].p1, unexpected: true } })).error, "invalid_request");
  await runner.close();
});

test("native ready resends the current room after an early dropped update, including spectators", async () => {
  let g = start(game(3), "online"), m = fighting.currentMatch(g.activeFightingTournament);
  for (const playerId of fighting.readyPlayers(g.activeFightingTournament, m)) g = advance(g, "ready", { playerId });
  const hostId = fighting.requiredReporters(g.activeFightingTournament, m)[0];
  function transport(nonce) {
    const queue = [], updates = [], applied = [];
    let listenerReady = false;
    const bridge = { protocol: 1, providerVersion: "fixture-provider-v1", available: () => true,
      open: async () => ({ opened: true, nonce }), poll: async () => queue.splice(0),
      updateRoom: async (request) => { updates.push({ ...request }); if (listenerReady) applied.push({ ...request }); return { updated: true }; },
      close: async (request) => { queue.push({ protocol: 1, ...request, type: "closed", data: {} }); return { closed: true }; } };
    const ready = (binding, providerVersion = "fixture-provider-v1") => ({ protocol: 1, eventId: binding.eventId, matchId: binding.matchId, nonce: binding.nonce, type: "ready", data: { providerVersion, locale: "zh-TW" } });
    return { bridge, queue, updates, applied, ready, installListener: () => { listenerReady = true; } };
  }
  const hostNative = transport("native-room-host"), errors = [];
  const host = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => [hostId], getBridge: () => hostNative.bridge,
    send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (error) => errors.push(error.code) });
  await host.open(); const hostBinding = host.state();
  g = advance(g, "room", { playerId: hostId, nonce: hostBinding.nonce, matchRoomCode: "real-current-room" });
  await host.tick();
  assert.equal(hostNative.updates.length, 1); assert.equal(hostNative.applied.length, 0, "early update before listener installation can be lost");
  hostNative.installListener();
  hostNative.queue.push(hostNative.ready({ ...hostBinding, nonce: "foreign-binding" }), hostNative.ready(hostBinding, "wrong-version"), hostNative.ready(hostBinding));
  await host.tick();
  assert.equal(hostNative.updates.length, 2, "only the exact-binding ready on the correct provider resends");
  assert.equal(hostNative.applied[0].roomCode, "real-current-room"); assert.equal(hostNative.applied[0].nonce, hostBinding.nonce);

  const spectatorId = g.players.find((p) => ![m.p1, m.p2].includes(p.id)).id, spectatorNative = transport("native-room-spectator");
  const spectator = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => [spectatorId], getBridge: () => spectatorNative.bridge,
    send: async () => { throw new Error("spectators must not send competition commands"); }, onError: (error) => errors.push(error.code) });
  await spectator.open(true); const spectatorBinding = spectator.state();
  spectatorNative.installListener(); spectatorNative.queue.push(spectatorNative.ready(spectatorBinding));
  await spectator.tick();
  assert.equal(spectatorNative.applied.length, 1, "ready room resend must run before the spectator result-reporting guard");
  assert.equal(spectatorNative.applied[0].roomCode, "real-current-room"); assert.equal(spectatorNative.applied[0].nonce, spectatorBinding.nonce);
  assert.deepEqual(errors, []);
  await host.close(); await spectator.close();
});

test("shared native JSON adapter shape drains actual closed before two consecutive bouts and ignores late old events", async (t) => {
  const bridgeTools = require("../public/js/po-fighting-bridge");
  const previousProvider = globalThis.BOARD_FIGHTING_PROVIDER;
  globalThis.BOARD_FIGHTING_PROVIDER = { version: "fixture-provider-v1" };
  t.after(() => { if (previousProvider === undefined) delete globalThis.BOARD_FIGHTING_PROVIDER; else globalThis.BOARD_FIGHTING_PROVIDER = previousProvider; });
  let binding = null, opens = 0, deliverClose = false, hold = true, releaseWait;
  const queue = [], observedPolls = [], nativeErrors = [];
  const exact = (a, b) => a && b && ["eventId", "matchId", "nonce"].every((field) => a[field] === b[field]);
  const event = (type, bound, data = {}) => ({ protocol: 1, eventId: bound.eventId, matchId: bound.matchId, nonce: bound.nonce, type, data });
  // Explicit transport fixture of the actual GDScript JSON contract: close
  // acknowledges but retains binding; only poll delivering real closed clears
  // it. The actual shared JS wrapper is exercised, never upstream fight code.
  const adapter = { call(method, raw) {
    if (method === "available") return true;
    if (method === "active_binding_json") return JSON.stringify(binding || {});
    const request = JSON.parse(raw);
    if (method === "open_json") {
      if (binding) { nativeErrors.push("opening_not_drained"); return JSON.stringify({ opened: false, error: "opening_not_drained" }); }
      binding = { protocol: 1, eventId: request.eventId, matchId: request.matchId, nonce: `native-fixture-opening-${++opens}` };
      return JSON.stringify({ opened: true, nonce: binding.nonce });
    }
    if (method === "close_json") {
      if (!exact(binding, request)) return JSON.stringify({ closed: false, error: "opening_mismatch" });
      if (deliverClose) queue.push(event("closed", binding, { reason: "native-dismissed" }));
      return JSON.stringify({ closed: true });
    }
    if (method === "poll_json") {
      observedPolls.push(request);
      if (!exact(binding, request)) return "[]";
      const messages = queue.splice(0).filter((message) => exact(binding, message) && message.protocol === 1);
      const closed = messages.findIndex((message) => message.type === "closed");
      if (closed >= 0) { binding = null; return JSON.stringify(messages.slice(0, closed + 1)); }
      return JSON.stringify(messages);
    }
    return JSON.stringify({ updated: true });
  } };
  const bridge = bridgeTools.create(adapter), errors = [];
  let g = start(game(3));
  const prepare = () => { for (const playerId of fighting.readyPlayers(g.activeFightingTournament, fighting.currentMatch(g.activeFightingTournament))) g = advance(g, "ready", { playerId }); };
  prepare();
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge,
    send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (error) => errors.push(error.code), closePolls: 2,
    waitForClose: () => hold ? new Promise((resolve) => { releaseWait = resolve; }) : Promise.resolve() });
  await runner.open(); const first = runner.state();
  queue.push(event("match-result", first, { winnerSide: 0, providerVersion: "fixture-provider-v1", mode: "local", p1Character: "luffy", p2Character: "zoro", stage: "ryugu" }));
  const firstTick = runner.tick();
  await new Promise(setImmediate);
  assert.equal(typeof releaseWait, "function");
  await runner.open(); assert.equal(opens, 1, "no opening is allowed while a close drain is in flight");
  hold = false; releaseWait(); await firstTick;
  assert.equal(runner.state().closing, true); assert(exact(binding, first));
  assert.equal(g.activeFightingTournament.rounds.flatMap((r) => r.matches).filter((m) => m.result).length, 1);
  prepare();
  queue.push(event("closed", { ...first, nonce: "foreign-late-closed" }));
  await runner.open(); assert.equal(opens, 1, "timeout retains the old binding rather than bypassing native close");
  assert.equal(runner.state().nonce, first.nonce);
  assert(errors.includes("fighting_close_pending"));
  deliverClose = true;
  await runner.open();
  const second = runner.state(); assert.equal(opens, 2); assert.notEqual(second.nonce, first.nonce);
  assert(observedPolls.some((request) => exact(request, first)), "old binding was polled until its actual closed delivery");
  assert.deepEqual(nativeErrors, [], "new native open never reaches opening_not_drained");
  queue.push(event("closed", first), event("match-result", first, { winnerSide: 1, providerVersion: "fixture-provider-v1" }));
  await runner.tick(); assert.equal(runner.state().nonce, second.nonce);
  assert.equal(fighting.currentMatch(g.activeFightingTournament).result, null);
  queue.push(event("match-result", second, { winnerSide: 1, providerVersion: "fixture-provider-v1", mode: "local", p1Character: "nami", p2Character: "zoro", stage: "ryugu" }), event("closed", second, { reason: "native-already-dismissed" }));
  await runner.tick();
  assert.equal(runner.state(), null); assert.equal(binding, null);
  assert.equal(g.activeFightingTournament.rounds.flatMap((r) => r.matches).filter((m) => m.result).length, 2);
});

test("actual Board resumption retains the original actor and receipt until a timed-out native close really drains", async () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../public/js/board_game.js"), "utf8"), vm = require("node:vm");
  const extract = (name) => { const start = source.indexOf(`  function ${name}(`), headers = /\r?\n  (?:async )?function /g;
    assert(start >= 0); headers.lastIndex = start + 35; const next = headers.exec(source); assert(next); return source.slice(start, next.index); };
  let g = start(game(2));
  for (const playerId of fighting.readyPlayers(g.activeFightingTournament, fighting.currentMatch(g.activeFightingTournament))) g = advance(g, "ready", { playerId });
  const queue = [], bridge = { protocol: 1, providerVersion: "fixture-provider-v1", available: () => true,
    open: async () => ({ opened: true, nonce: "native-resume-close-pending" }), poll: async () => queue.splice(0), close: async () => ({ closed: true }) };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge,
    send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (error) => { throw error; }, closePolls: 2, waitForClose: async () => {} });
  await runner.open(); const binding = runner.state();
  g = advance(g, "result", { playerId: binding.playerId, nonce: binding.nonce, providerVersion: "fixture-provider-v1", winnerSide: 0 });
  g = advance(g, "resume", {});
  let handoffs = 0, pushes = 0;
  const context = { state: { gameState: g }, fightingRunner: runner, fightingCanResume: () => true, fightingResumeScheduled: null,
    fightingModule: () => fighting, closeModal() {}, fightingUiKey: "", fightingUiError: "", addLog() {},
    fightingIsActive: () => fighting.active(g.activeFightingTournament), currentPlayer: () => g.players[g.currentPlayerIndex],
    warnBoardLanTurnLocked: () => false, itemRevealIsPending: () => false, tickPlayerMapBuffTurns() {}, processEnemyRegen() {},
    maybeRefreshSeaEncounterTiles() {}, processTemporaryEnemyIslandServices() {}, applyTurnStartPassives() {},
    runAfterTurnHandoffBanner(player, done) { handoffs++; done(); }, renderAll() {}, scheduleBoardLanStatePush() {},
    scheduleActiveSparUiForLocalPlayer() {}, schedulePendingPostgameBossVoyageForCurrentPlayer() {},
    scheduleAutoResumeBattleForCurrentPlayer() {}, scheduleTurnStartIslandServiceChoiceForCurrentPlayer() {},
    pushBoardLanStateUnchecked() { pushes++; } };
  vm.createContext(context); runBoardFixture(extract("endTurn"), context); runBoardFixture(extract("finishFightingResume"), context);
  await runner.tick();
  assert.equal(runner.state().closing, true);
  context.finishFightingResume(); context.finishFightingResume();
  assert.equal(g.currentPlayerIndex, 0); assert.equal(g.round, 7); assert.equal(g.resolutionLock, true);
  assert.equal(g.activeFightingTournament.status, "resuming"); assert.equal(g.fightingEventReceipts, undefined); assert.equal(handoffs, 0);
  queue.push({ protocol: 1, eventId: binding.eventId, matchId: binding.matchId, nonce: binding.nonce, type: "closed", data: { reason: "native-finally-dismissed" } });
  await runner.tick(); assert.equal(runner.state(), null);
  context.finishFightingResume(); context.finishFightingResume();
  assert.equal(g.currentPlayerIndex, 1); assert.equal(g.round, 7); assert.equal(g.activeFightingTournament, null); assert.equal(g.resolutionLock, false);
  assert.equal(g.fightingEventReceipts.length, 1); assert.equal(g.fightingEventReceipts[0].turnAdvanced, true);
  assert.equal(handoffs, 1); assert.equal(pushes, 1);
});

test("actual recovery return button waits for a real native close and concurrent clicks cannot advance twice", async () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../public/js/board_game.js"), "utf8"), vm = require("node:vm");
  const extract = (name) => { const start = source.indexOf(`  function ${name}(`), headers = /\r?\n  (?:async )?function /g;
    assert(start >= 0); headers.lastIndex = start + 35; const next = headers.exec(source); assert(next); return source.slice(start, next.index); };
  let g = start(game(2));
  for (const playerId of fighting.readyPlayers(g.activeFightingTournament, fighting.currentMatch(g.activeFightingTournament))) g = advance(g, "ready", { playerId });
  const queue = []; let nativeCloses = 0;
  const bridge = { protocol: 1, providerVersion: "fixture-provider-v1", available: () => true,
    open: async () => ({ opened: true, nonce: "native-recovery-old-opening" }), poll: async () => queue.splice(0), close: async () => { nativeCloses++; return { closed: true }; } };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge,
    send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (error) => { throw error; }, closePolls: 2, waitForClose: async () => {} });
  await runner.open(); const binding = runner.state();
  // Model the real load path after normalization rejected a damaged tournament:
  // the game has a recovery notice, while the existing native runner still owns
  // the old opening until its next close/poll completes.
  g = game(2); g.fightingRecoveryNotice = true; g.resolutionLock = true;
  let listener, handoffs = 0; const errors = [];
  const context = { state: { gameState: g }, fightingRunner: runner, fightingCanResume: () => true, fightingModule: () => fighting,
    refs: { modal: { classList: { contains: () => false } } }, openModal() {}, closeModal() {},
    document: { getElementById: (id) => id === "fightingRecoveryReturnBtn" ? { addEventListener: (name, callback) => { assert.equal(name, "click"); listener = callback; } } : null },
    fightingError: (error) => errors.push(String(error)), fightingIsActive: () => !!g.activeFightingTournament || !!g.fightingRecoveryNotice,
    currentPlayer: () => g.players[g.currentPlayerIndex], warnBoardLanTurnLocked: () => false, itemRevealIsPending: () => false,
    tickPlayerMapBuffTurns() {}, processEnemyRegen() {}, maybeRefreshSeaEncounterTiles() {}, processTemporaryEnemyIslandServices() {}, applyTurnStartPassives() {},
    runAfterTurnHandoffBanner(player, done) { handoffs++; done(); }, renderAll() {}, scheduleBoardLanStatePush() {},
    scheduleActiveSparUiForLocalPlayer() {}, schedulePendingPostgameBossVoyageForCurrentPlayer() {}, scheduleAutoResumeBattleForCurrentPlayer() {}, scheduleTurnStartIslandServiceChoiceForCurrentPlayer() {} };
  vm.createContext(context); runBoardFixture(extract("endTurn"), context); runBoardFixture(extract("renderFightingUi"), context);
  context.renderFightingUi(); assert.equal(typeof listener, "function");
  await Promise.all([listener(), listener()]);
  assert.equal(nativeCloses, 1); assert.equal(g.fightingRecoveryNotice, true); assert.equal(g.resolutionLock, true);
  assert.equal(g.currentPlayerIndex, 0); assert.equal(handoffs, 0); assert.equal(runner.state().closing, true);
  queue.push({ protocol: 1, eventId: binding.eventId, matchId: binding.matchId, nonce: binding.nonce, type: "closed", data: { reason: "native-recovery-dismissed" } });
  await Promise.all([listener(), listener()]);
  assert.equal(runner.state(), null); assert.equal(g.fightingRecoveryNotice, false); assert.equal(g.resolutionLock, false);
  assert.equal(g.currentPlayerIndex, 1); assert.equal(handoffs, 1); assert.equal(g.fightingEventReceipts, undefined);
  assert.deepEqual(g.players.map((p) => p.coins), [200, 200]); assert.deepEqual(errors, []);
  await listener(); assert.equal(handoffs, 1);
});

test("actual Board wrapper waits for delayed native Promise true or false before exposing synchronous UMD capability", async () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../public/js/board_game.js"), "utf8"), vm = require("node:vm");
  function extract(name) {
    let start = source.indexOf(`  function ${name}(`); if (start < 0) start = source.indexOf(`  async function ${name}(`);
    assert(start >= 0); const nextHeader = /\r?\n  (?:async )?function /g; nextHeader.lastIndex = start + 35;
    const next = nextHeader.exec(source); assert(next); return source.slice(start, next.index);
  }
  for (const actual of [true, false]) {
    let completeNative, calls = 0;
    const raw = { protocol: 1, available: () => { calls++; return new Promise((resolve) => { completeNative = resolve; }); }, open: async () => ({}), poll: async () => [], close: async () => ({}), updateRoom: async () => ({}) };
    const context = { window: { POFightingBridge: raw }, fightingNativeReady: false, fightingRawBridge: null, fightingNormalizedBridge: null, fightingProviderProbeAt: 0, fightingNativeProbeAt: 0,
      fetch: async () => ({ ok: true, json: async () => ({ protocol: 1, available: true, version: "actual-provider" }) }) };
    vm.createContext(context); runBoardFixture(extract("fightingBridge"), context); runBoardFixture(extract("refreshFightingCapability"), context);
    const normalized = context.fightingBridge(), probe = context.refreshFightingCapability();
    await new Promise(setImmediate);
    assert.equal(calls, 1); assert.equal(typeof completeNative, "function");
    assert.equal(fighting.capability(normalized).available, false, "an unresolved raw native Promise must not become a truthy capability");
    assert.equal(typeof normalized.available(), "boolean");
    completeNative(actual); await probe;
    assert.equal(context.fightingNativeReady, actual); assert.equal(fighting.capability(context.fightingBridge()).available, actual);
    assert.equal(fighting.capability(context.fightingBridge()).providerVersion, "actual-provider");
  }
});

test("actual Board functions stop CPU/movement/reflip and keep delayed resumption durable", async () => {
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../public/js/board_game.js"), "utf8");
  const vm = require("node:vm");
  function extract(name) {
    let start = source.indexOf(`  function ${name}(`);
    if (start < 0) start = source.indexOf(`  async function ${name}(`);
    assert(start >= 0);
    const headers = /\r?\n  (?:async )?function /g; headers.lastIndex = start + 35;
    const next = headers.exec(source); assert(next);
    return source.slice(start, next.index);
  }
  let gate = true, cpuDrives = 0, uiCalls = 0;
  const sandbox = { fightingIsActive: () => gate, scheduleFightingUi: () => uiCalls++, state: { gameState: { phase: "main" }, battleState: null }, boardLan: { applying: false }, devObserver: { running: false }, cpuAuto: { busy: false }, draftWheelAnimationBusy: false, turnHandoffVisualLock: false, cpuAutomationTargetPlayer: () => ({ id: "cpu" }), canLocalDriveCpuPlayer: () => { cpuDrives++; return true; } };
  vm.createContext(sandbox);
  for (const name of ["rollDice", "continueMove", "resolveSeaTile", "openSeaEventChoice", "triggerSeaEvent", "shouldRunCpuAutoStep"]) {
    runBoardFixture(extract(name), sandbox);
    if (name === "shouldRunCpuAutoStep") assert.equal(sandbox[name](), false);
    else await sandbox[name]();
  }
  assert.equal(cpuDrives, 0); assert(uiCalls >= 3);
  gate = false; assert.equal(sandbox.shouldRunCpuAutoStep(), true); assert.equal(cpuDrives, 1);

  const capability = { state: { gameState: { fightingRecoveryNotice: true } }, fightingStartPending: false,
    fightingNativeReady: true, fightingRawBridge: { protocol: 1, available: async () => false },
    fightingBridge() {}, fightingProviderProbeAt: 0, fightingNativeProbeAt: 0,
    window: {}, fetch: async () => ({ ok: true, json: async () => ({ protocol: 1, available: true, version: "verified-provider" }) }),
    boardLan: { enabled: true, roomCode: "TEST" }, clearBoardLanQueuedState() {},
    applyBoardLanPayload(packet) { capability.thisPacket = packet; }, thisPacket: null };
  vm.createContext(capability);
  runBoardFixture(extract("fightingIsActive"), capability);
  assert.equal(capability.fightingIsActive(), true);
  runBoardFixture(extract("refreshFightingCapability"), capability);
  await capability.refreshFightingCapability();
  assert.equal(capability.fightingNativeReady, false, "a Promise resolving false must not make the card available");
  assert.equal(capability.window.BOARD_FIGHTING_PROVIDER.version, "verified-provider");
  runBoardFixture(extract("applyFightingAuthority"), capability);
  capability.applyFightingAuthority({ payload: { gameState: {} }, version: 8 });
  assert.equal(capability.thisPacket.version, 8, "dedicated command ack applies immediately before a following command");

  const intervals = [], announcements = [];
  const flow = { fightingModule: () => ({ createRunner: () => ({ tick: async () => {}, close: async () => {} }), capability: () => ({ available: true, providerVersion: "provider" }) }),
    fightingRunner: null, fightingTickBusy: false, fightingCapabilityKey: "", fightingRemoteCapabilities: {},
    refreshFightingCapability: async () => {}, fightingBridge() {}, finishFightingResume() {}, renderFightingUi() {},
    fightingLocalControlledIds: () => [], fightingCommand() {}, fightingError: (error) => { throw error; },
    state: { gameState: {} }, document: {},
    window: { setInterval: (fn) => intervals.push(fn), addEventListener() {} },
    boardLan: { enabled: true, connected: true, roomCode: "TEST", socket: { id: "socket-before", emit: (name, packet, ack) => { announcements.push({ name, packet }); ack({ capabilities: { available: true } }); } } } };
  vm.createContext(flow); runBoardFixture(extract("setupFightingEventFlow").split(/\r?\n  const remotePlayback/)[0], flow);
  flow.setupFightingEventFlow();
  await new Promise(setImmediate);
  assert.equal(announcements.length, 1);
  await intervals[0](); assert.equal(announcements.length, 1, "unchanged live socket does not flood announcements");
  flow.boardLan.connected = false; await intervals[0]();
  flow.boardLan.socket.id = "socket-reconnected"; flow.boardLan.connected = true;
  await intervals[0](); assert.equal(announcements.length, 2, "new socket must reannounce unchanged provider capability");

  let g = finishAll(start(game(2))); g = advance(g, "resume", {});
  const deferred = [], pushed = [];
  const resume = { state: { gameState: g }, fightingRunner: null, fightingCanResume: () => true, fightingResumeScheduled: null, fightingModule: () => fighting, closeModal() {}, fightingUiKey: "", fightingUiError: "", addLog() {}, endTurn: (options) => deferred.push(options), pushBoardLanStateUnchecked: (...args) => pushed.push(args) };
  vm.createContext(resume); runBoardFixture(extract("finishFightingResume"), resume);
  resume.finishFightingResume(); resume.finishFightingResume();
  assert.equal(deferred.length, 1);
  assert.equal(resume.state.gameState.activeFightingTournament.status, "resuming");
  assert.equal(resume.state.gameState.currentPlayerIndex, 0);
  assert.equal(resume.state.gameState.fightingEventReceipts, undefined);
  resume.state.gameState.currentPlayerIndex = 1;
  deferred[0].beforeAnnouncement();
  assert.equal(resume.state.gameState.activeFightingTournament, null);
  assert.equal(resume.state.gameState.fightingEventReceipts[0].turnAdvanced, true);
  assert.equal(pushed.length, 1);
  resume.finishFightingResume(); assert.equal(deferred.length, 1);
});
