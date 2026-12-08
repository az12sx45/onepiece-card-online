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
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const fighting = require("../public/js/board_fighting_event"), { createBoardFightingService } = require("../server/board-fighting");
const legacyFighting = require("./fixtures/board-fighting-schema2");
const schema3Fighting = require("./fixtures/board-fighting-schema3");
const fighters = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/board-fighting/roster.json"), "utf8")).fighters;
const CHEST = "evolution_material_chest";
// Explicit deterministic reducer/transport fixtures, never a simulated winner
// passed off as a completed original-engine or physical-device fight.
let serial = 0;
function game(count = 4, cpus = []) {
  return { seed: "foxy-fixture", phase: "main", currentPlayerIndex: 0, round: 5, resolutionLock: true,
    players: Array.from({ length: count }, (_, i) => ({ id: "p" + (i + 1), userId: i + 1, clientId: "client-" + (i + 1), name: "船長" + (i + 1), coins: 1200,
      controller: cpus.includes(i) ? "cpu" : "human", crew: [{ currentHp: 44, moveSet: [{ currentPP: 8 }] }], inventory: { items: {}, equipped: {}, __legacySynced: true },
      location: { kind: "route", routeId: "route-a", tileIndex: 3 } })), boardData: { seaTiles: [{ id: "sea-a-3", routeId: "route-a", index: 3 }] } };
}
function context(g, randomInt = (max) => max - 1) { return { controlledPlayerIds: g.players.map((p) => p.id), canStart: true, canResume: true, isHost: true, providerAvailable: true, fighters, randomInt }; }
function command(g, type, fields = {}) { const t = g.activeFightingTournament, m = t && fighting.currentMatch(t); return { type, commandId: "foxy-command-" + (++serial), eventId: t?.eventId, expectedRevision: t?.revision, matchId: m?.id, attempt: m?.attempt, ...fields }; }
function advance(g, type, fields = {}, ctx = context(g)) { return fighting.apply(g, command(g, type, fields), ctx).game; }
function start(g, ctx = context(g), transport = "local") { return fighting.apply(g, { type: "start", commandId: "foxy-start-" + (++serial), eventId: fighting.eventIdFor(g, "sea-a-3"), tileId: "sea-a-3", providerVersion: "foxy-provider-v1", transport }, ctx).game; }
function startLegacy(g, ctx = context(g), transport = "local") { return legacyFighting.apply(g, { type: "start", commandId: "foxy-legacy-start-" + (++serial), eventId: legacyFighting.eventIdFor(g, "sea-a-3"), tileId: "sea-a-3", providerVersion: "foxy-provider-v1", transport }, ctx).game; }
function startSchema3(g, ctx = context(g)) { return schema3Fighting.apply(g, { type:"start", commandId:"foxy-schema3-"+(++serial), eventId:schema3Fighting.eventIdFor(g,"sea-a-3"),tileId:"sea-a-3",providerVersion:"foxy-provider-v1",transport:"local" },ctx).game; }
function finishDraft(g, ctx = context(g)) { while (g.activeFightingTournament.status === "drafting") { const entry = fighting.draftCurrent(g.activeFightingTournament); if (!entry.character) g = advance(g, "draw", { playerId: entry.playerId }, ctx); g = advance(g, "lock", { playerId: entry.playerId }, ctx); } return g; }
function finishMatch(g, side = 0) {
  const t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of fighting.readyPlayers(t, m)) g = advance(g, "ready", { playerId });
  for (const playerId of fighting.requiredReporters(t, m)) {
    g = advance(g, "opened", { playerId, nonce: `foxy-native-${playerId}-${m.attempt}`, providerVersion: t.providerVersion });
    g = advance(g, "result", { playerId, nonce: `foxy-native-${playerId}-${m.attempt}`, providerVersion: t.providerVersion, winnerSide: side,
      p1Character: fighting.draftEntry(t, m.p1).character, p2Character: fighting.draftEntry(t, m.p2).character, stage: "ryugu" });
  }
  return g;
}
function finishAll(g, choose = () => 0) { while (fighting.currentMatch(g.activeFightingTournament)) g = finishMatch(g, choose(fighting.currentMatch(g.activeFightingTournament))); return g; }

test("Foxy saves authority-random draft order and tournament seats with all 61 OPFA fighter profiles", () => {
  const expected = fighters.filter(row => row.id.startsWith("opfa-"));
  assert.equal(expected.length, 61); assert.equal(new Set(expected.map(row => row.id)).size, 61);
  const a = start(game(), context(game(), () => 0)), b = start(game());
  assert.deepEqual(a.activeFightingTournament.draft.fighters.map(row => row.id), expected.map(row => row.id));
  assert.equal(a.activeFightingTournament.schemaVersion, 4); assert.equal(a.activeFightingTournament.challengeKind, "fighting");
  assert.deepEqual(fighting.challengeKinds.filter((row) => row.enabled).map((row) => row.id), ["fighting"]);
  assert.equal(a.activeFightingTournament.status, "drafting"); assert.equal(fighting.matchReady(a.activeFightingTournament, fighting.currentMatch(a.activeFightingTournament)), false);
  assert.notDeepEqual(a.activeFightingTournament.participants.map((p) => p.id), b.activeFightingTournament.participants.map((p) => p.id));
  const saved = JSON.parse(JSON.stringify(a)); assert.deepEqual(fighting.normalize(saved.activeFightingTournament, saved), a.activeFightingTournament);
  assert.equal(fighting.normalize(undefined, game()), null);
  const corrupt = structuredClone(a.activeFightingTournament); corrupt.draft.order[1] = corrupt.draft.order[0];
  assert.throws(() => fighting.normalize(corrupt, a), /invalid_draft_order/);
});

test("free draw, three distinct paid rerolls and lock preserve history, money and selected fighter across reload", () => {
  let g = start(game()), t = g.activeFightingTournament, entry = fighting.draftCurrent(t); const pid = entry.playerId;
  g = advance(g, "draw", { playerId: pid }); assert.equal(g.players.find((p) => p.id === pid).coins, 1200);
  for (let i = 0; i < 3; i++) {
    const cmd = command(g, "reroll", { playerId: pid }); g = fighting.apply(g, cmd, context(g)).game;
    const retried = fighting.apply(g, cmd, context(g)); assert.equal(retried.duplicate, true); assert.deepEqual(retried.game, g);
    const restored = JSON.parse(JSON.stringify(g)); assert.deepEqual(fighting.normalize(restored.activeFightingTournament, restored), g.activeFightingTournament); g = restored;
  }
  entry = fighting.draftEntry(g.activeFightingTournament, pid);
  assert.equal(new Set(entry.history).size, 4); assert.equal(entry.rerolls, 3); assert.equal(g.players.find((p) => p.id === pid).coins, 600);
  assert.throws(() => advance(g, "reroll", { playerId: pid }), /cannot_reroll/);
  const selected = entry.character; g = advance(g, "lock", { playerId: pid });
  assert.equal(fighting.draftEntry(g.activeFightingTournament, pid).character, selected);
  assert.throws(() => advance(g, "reroll", { playerId: pid }), /not_draft_player/);
  g = finishDraft(g); assert.equal(fighting.draftEntry(g.activeFightingTournament, pid).character, selected);
  const held = g.activeFightingTournament.draft.entries.map((p) => p.character); assert.equal(new Set(held).size, 4);
});

test("draft refuses insufficient money, non-owner, future seat and any client-selected fighter without mutation", () => {
  let g = start(game()); const entry = fighting.draftCurrent(g.activeFightingTournament), pid = entry.playerId;
  assert.throws(() => advance(g, "draw", { playerId: pid, character: fighters[0].id }), /client_selection_forbidden/);
  assert.throws(() => advance(g, "draw", { playerId: pid }, { ...context(g), controlledPlayerIds: ["someone-else"] }), /not_draft_player/);
  assert.throws(() => advance(g, "draw", { playerId: "p4" }), /not_draft_player/);
  g = advance(g, "draw", { playerId: pid }); g.players.find((p) => p.id === pid).coins = 199;
  const original = structuredClone(g); assert.throws(() => advance(g, "reroll", { playerId: pid }), /cannot_reroll/); assert.deepEqual(g, original);
  const snapshot = structuredClone(g); snapshot.activeFightingTournament.draft.entries[0].character = fighters[3].id;
  assert.equal(fighting.permitsSnapshot(g, snapshot, "render"), false);
  assert.throws(() => advance(g, "ready", { playerId: pid }), /wrong_match/);
});

test("CPU draws and locks only at its authority turn, leaves future choices undrawn and never spends reroll money", () => {
  let g = start(game(4, [0, 2])); let t = g.activeFightingTournament;
  assert.equal(fighting.draftEntry(t, "p1").locked, true); assert.equal(fighting.draftCurrent(t).playerId, "p2");
  assert.deepEqual(fighting.draftEntry(t, "p3").history, []);
  g = advance(g, "draw", { playerId: "p2" }); g = advance(g, "lock", { playerId: "p2" }); t = g.activeFightingTournament;
  assert.equal(fighting.draftEntry(t, "p3").locked, true); assert.equal(fighting.draftCurrent(t).playerId, "p4");
  assert.deepEqual(g.players.map((p) => p.coins), [1200, 1200, 1200, 1200]);
  assert.equal(fighting.draftEntry(t, "p1").rerolls, 0); assert.equal(fighting.draftEntry(t, "p3").rerolls, 0);
  const allCpu = start(game(4, [0, 1, 2, 3])); assert.equal(allCpu.activeFightingTournament.status, "preparing");
  assert(allCpu.activeFightingTournament.draft.entries.every((row) => row.locked && row.history.length === 1));
});

test("Foxy rank rewards issue one stackable chest, +300 second and -200 others clamped to zero, once", () => {
  let initial = game(); initial.players[0].inventory.items[CHEST] = 2; initial.players[3].coins = 50;
  const stats = initial.players.map((p) => [p.crew, p.location]);
  let g = finishDraft(start(initial));
  g = finishAll(g, (m) => m.p1 < m.p2 ? 0 : 1);
  // p1 beats p2 and p3 beats p4 in the semifinals; p1 wins the final,
  // while p2 wins bronze. Rewards follow that bracket, not old round-robin IDs.
  assert.deepEqual(fighting.standings(g.activeFightingTournament).map((p) => p.playerId), ["p1", "p3", "p2", "p4"]);
  assert.deepEqual(g.players.map((p) => p.coins), [1200, 1000, 1500, 0]);
  assert.equal(g.players[0].inventory.items[CHEST], 3); assert.equal(g.players[2].inventory.items[CHEST], undefined);
  assert.deepEqual(g.players.map((p) => [p.crew, p.location]), stats);
  const final = structuredClone(g), lastReceipt = g.activeFightingTournament.receipts.at(-1), retry = JSON.parse(lastReceipt.fingerprint);
  assert.equal(fighting.apply(g, retry, context(g)).duplicate, true); assert.deepEqual(g, final);
  assert.equal(g.activeFightingTournament.rewards[0].coins, 0, "first place gets no separate 1000 or 1100 coins");
});

test("legacy schema3 shared first each gets one chest; non-first ties average their occupied money slots", () => {
  let tied = finishAll(finishDraft(startSchema3(game(4))), () => 2);
  assert(tied.activeFightingTournament.rewards.every((reward) => reward.rank === 1 && reward.coins === 0 && reward.items[0].quantity === 1));
  assert.deepEqual(tied.players.map((p) => p.inventory.items[CHEST]), [1, 1, 1, 1]);
  let g = finishDraft(startSchema3(game(3)));
  g = finishAll(g, (m) => m.p1 === "p1" ? 0 : m.p2 === "p1" ? 1 : 2);
  assert.deepEqual(fighting.standings(g.activeFightingTournament).map((r) => r.rank), [1, 2, 2, 2]);
  assert.deepEqual(g.players.map((p) => p.coins), [1200, 1166, 1166]);
  const addedCpu = g.activeFightingTournament.rewards.find((reward) => reward.eligible === false);
  assert.equal(addedCpu.coins, 0); assert.deepEqual(addedCpu.items, []);
});

test("cancelling a paid draft returns no prize and does not refund deliberate rerolls", () => {
  let g = start(game(2)); const pid = fighting.draftCurrent(g.activeFightingTournament).playerId;
  g = advance(g, "draw", { playerId: pid }); g = advance(g, "reroll", { playerId: pid }); g = advance(g, "cancel");
  assert.equal(g.activeFightingTournament.status, "resuming"); assert.equal(g.players.find((p) => p.id === pid).coins, 1000);
  assert(g.players.every((p) => !p.inventory.items[CHEST]));
  const saved = structuredClone(g); assert.deepEqual(fighting.normalize(saved.activeFightingTournament, saved), g.activeFightingTournament);
});

test("locked native characters are sent for the whole tournament and wrong-character reports cannot score", async () => {
  let g = finishDraft(start(game(2))), t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of fighting.readyPlayers(t, m)) g = advance(g, "ready", { playerId });
  let request; const queue = [];
  const bridge = { protocol: 1, providerVersion: "foxy-provider-v1", available: () => true, open: async (value) => { request = value; return { opened: true, nonce: "foxy-locked-native-binding" }; }, poll: async () => queue.splice(0), close: async (bound) => { queue.push({ protocol: 1, ...bound, type: "closed", data: { reason: "fixture-closed" } }); return { closed: true }; } };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge, send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (e) => { throw e; } });
  await runner.open(); const binding = runner.state();
  assert.equal(request.p1.character, fighting.draftEntry(t, m.p1).character); assert.equal(request.p2.character, fighting.draftEntry(t, m.p2).character);
  assert.equal(Object.hasOwn(request, "attempt"), false);
  assert.throws(() => advance(g, "result", { playerId: binding.playerId, nonce: binding.nonce, providerVersion: t.providerVersion, winnerSide: 0, p1Character: "forged-fighter", p2Character: request.p2.character }), /wrong_character/);
  assert.equal(fighting.currentMatch(g.activeFightingTournament).result, null); assert(g.players.every((p) => !p.inventory.items[CHEST])); await runner.close();
});

test("restoring an earlier draft closes the old live opening instead of importing its stale result", async () => {
  let g = start(game(2)); const savedDraft = structuredClone(g);
  g = finishDraft(g); const t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of fighting.readyPlayers(t, m)) g = advance(g, "ready", { playerId });
  const queue = []; let closes = 0;
  const bridge = { protocol: 1, providerVersion: "foxy-provider-v1", available: () => true,
    open: async () => ({ opened: true, nonce: "foxy-before-reload-binding" }), poll: async () => queue.splice(0),
    close: async (binding) => { closes++; queue.push({ protocol: 1, ...binding, type: "match-result", data: { winnerSide: 0, providerVersion: "foxy-provider-v1" } }, { protocol: 1, ...binding, type: "closed", data: { reason: "reloaded-draft" } }); return { closed: true }; } };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => g.players.map((p) => p.id), getBridge: () => bridge,
    send: async (fields) => { g = advance(g, fields.type, fields); }, onError: (error) => { throw error; } });
  await runner.open(); g = savedDraft; await runner.tick();
  assert.equal(closes, 1); assert.equal(runner.state(), null); assert.equal(g.activeFightingTournament.status, "drafting");
  assert(g.activeFightingTournament.rounds.flatMap((r) => r.matches).every((match) => !match.result));
  assert.deepEqual(g.players.map((p) => p.coins), [1200, 1200]);
});

test("a completed local online report waits for its peer and late play clicks cannot reset the bout", async () => {
  // Preserve the original two-human active-save report agreement case; new
  // tournaments are always four seats, so generate this old shape explicitly.
  let g = finishDraft(startLegacy(game(2), context(game(2)), "online"));
  let t = g.activeFightingTournament, m = fighting.currentMatch(t);
  for (const playerId of fighting.readyPlayers(t, m)) g = advance(g, "ready", { playerId });
  t = g.activeFightingTournament; m = fighting.currentMatch(t);
  const [reporter, peer] = fighting.requiredReporters(t, m), queue = [], sent = [];
  let opens = 0;
  const bridge = { protocol: 1, providerVersion: t.providerVersion, available: () => true,
    open: async () => ({ opened: true, nonce: `foxy-peer-wait-${++opens}` }),
    poll: async () => queue.splice(0),
    close: async (binding) => { queue.push({ protocol: 1, ...binding, type: "closed", data: { reason: "fixture-actual-close" } }); return { closed: true }; } };
  const runner = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => [reporter], getBridge: () => bridge,
    send: async (fields) => { sent.push(fields); g = advance(g, fields.type, fields); }, onError: (error) => { throw error; } });
  await runner.open(); const binding = runner.state();
  g = advance(g, "room", { playerId: reporter, nonce: binding.nonce, matchRoomCode: "ABCDEF" });
  queue.push({ protocol: 1, eventId: binding.eventId, matchId: binding.matchId, nonce: binding.nonce, type: "match-result",
    data: { winnerSide: 0, providerVersion: t.providerVersion, p1Character: fighting.draftEntry(t, m.p1).character, p2Character: fighting.draftEntry(t, m.p2).character, stage: "ryugu" } });
  await runner.tick();
  assert.equal(runner.state(), null); assert.equal(opens, 1);
  t = g.activeFightingTournament; m = fighting.currentMatch(t);
  assert.equal(t.status, "playing"); assert.equal(m.reports.length, 1); assert.equal(m.result, null);
  const reportedUi = fighting.markup(t, { controlledPlayerIds: [reporter] });
  assert.match(reportedUi, /已完成本場，等待對手確認勝負/);
  assert.doesNotMatch(reportedUi, /data-fighting-action="(?:play|spectate)"/);
  assert.match(fighting.markup(t, { controlledPlayerIds: [peer] }), /data-fighting-action="play"/);
  assert.match(fighting.markup(t, { controlledPlayerIds: [] }), /data-fighting-action="spectate"/);
  const pending = structuredClone(g);
  await runner.open(); await runner.open();
  assert.equal(opens, 1); assert.equal(sent.filter((row) => row.type === "retry").length, 0);
  assert.deepEqual(g, pending, "late play preserves the original nonce, attempt, pending result and all money");
  const watcher = fighting.createRunner({ getTournament: () => g.activeFightingTournament, controlledPlayerIds: () => [], getBridge: () => bridge,
    send: async () => assert.fail("a spectator cannot publish an opening or result"), onError: (error) => { throw error; } });
  await watcher.open(true); assert.equal(opens, 2); assert.equal(watcher.state().spectator, true); await watcher.close();
  assert.deepEqual(g, pending, "explicit spectators remain independent of either player's report");
  g = advance(g, "opened", { playerId: peer, nonce: "foxy-peer-confirm", providerVersion: t.providerVersion });
  g = advance(g, "result", { playerId: peer, nonce: "foxy-peer-confirm", providerVersion: t.providerVersion, winnerSide: 0,
    p1Character: fighting.draftEntry(t, m.p1).character, p2Character: fighting.draftEntry(t, m.p2).character, stage: "ryugu" });
  assert.equal(g.activeFightingTournament.status, "ranking");
  assert.equal(g.activeFightingTournament.rounds[0].matches[0].attempt, m.attempt);
  assert.equal(g.activeFightingTournament.rewards.filter((row) => row.items?.length).length, 1);
});

test("socket authority owns fighter RNG and repeated paid commands charge only once", async () => {
  const g = game(2), room = { roomCode: "FOXY", hostUserId: 1, players: g.players, gameVersion: 1, gamePayload: { gameState: g, battleState: null }, sockets: new Map() }, handlers = new Map();
  const sockets = [1, 2].map((i) => { const callbacks = {}; const socket = { id: "s" + i, data: { boardRoomCode: "FOXY" }, on: (name, fn) => { callbacks[name] = fn; } }; handlers.set(socket.id, callbacks); room.sockets.set(socket.id, { userId: i, clientId: "client-" + i }); return socket; });
  let randomCalls = 0;
  const service = createBoardFightingService({ rooms: new Map([["FOXY", room]]), io: { to: () => ({ emit() {} }) }, stateSender: { send() {}, broadcast() {} },
    canDrivePlayer: (p, r, meta) => p.userId === meta.userId && p.clientId === meta.clientId, isRoomHost: (r, meta) => meta.userId === 1, sanitizeRoomCode: String,
    resolveProvider: async () => ({ available: true, version: "foxy-provider-v1", selfHost: require("../config/board-fighting-pack-opfa.json"), fighters }), randomInt: (max) => { randomCalls++; return max - 1; } });
  for (const socket of sockets) { service.attach(socket); service.handle(socket, { type: "capability", protocol: 1, available: true, providerVersion: "foxy-provider-v1", competitionVersion: 2, tournamentVersion: 4 }); }
  const send = async (socket, fields) => { let value; await handlers.get(socket.id).BOARD_FIGHTING_ACTION({ roomCode: "FOXY", baseVersion: room.gameVersion, ...fields }, (reply) => { value = reply; }); return value; };
  const startCommand = { type: "start", commandId: "foxy-server-start", eventId: fighting.eventIdFor(g, "sea-a-3"), tileId: "sea-a-3", providerVersion: "foxy-provider-v1", transport: "online" };
  assert.equal((await send(sockets[0], { ...startCommand, character: "luffy" })).error, "fighting_client_selection_forbidden");
  assert.equal((await send(sockets[0], startCommand)).ok, true); assert(randomCalls > 0);
  let state = room.gamePayload.gameState; const pid = fighting.draftCurrent(state.activeFightingTournament).playerId;
  assert.equal((await send(sockets[1], command(state, "draw", { playerId: pid }))).error, "fighting_not_draft_player");
  assert.equal((await send(sockets[0], command(state, "draw", { playerId: pid }))).ok, true);
  state = room.gamePayload.gameState; const paid = command(state, "reroll", { playerId: pid, baseVersion: room.gameVersion });
  assert.equal((await send(sockets[0], paid)).ok, true); const version = room.gameVersion, balance = room.gamePayload.gameState.players[0].coins;
  assert.equal((await send(sockets[0], paid)).duplicate, true); assert.equal(room.gameVersion, version); assert.equal(room.gamePayload.gameState.players[0].coins, balance); assert.equal(balance, 1000);
});

test("actual draft button prevents rapid duplicate fee clicks and reuses its command id until a new draw state", async () => {
  const source = fs.readFileSync(path.join(__dirname, "../public/js/board_game.js"), "utf8"), name = "renderFightingUi", startAt = source.indexOf(`  function ${name}(`), headers = /\r?\n  (?:async )?function /g;
  headers.lastIndex = startAt + 35; const next = headers.exec(source); assert(next);
  let g = start(game(2)), pid = fighting.draftCurrent(g.activeFightingTournament).playerId; g = advance(g, "draw", { playerId: pid });
  let listener, button; const sent = [];
  const env = { window: {}, state: { gameState: g }, fightingModule: () => fighting, fightingCanResume: () => true, fightingLocalControlledIds: () => g.players.map((p) => p.id), fightingUiKey: "", fightingUiError: "", fightingResumeScheduled: null,
    refs: { modal: { classList: { contains: () => false }, querySelectorAll: () => [button] } }, openModal() {}, fightingCommand: (value) => { sent.push(value); return Promise.resolve(); }, fightingError: (error) => { throw error; } };
  vm.createContext(env); runBoardFixture(source.slice(startAt, next.index), env);
  const renderButton = () => { button = { disabled: false, dataset: { fightingAction: "reroll", playerId: pid }, addEventListener: (name, callback) => { assert.equal(name, "click"); listener = callback; } }; env.renderFightingUi(); };
  renderButton(); listener(); listener(); assert.equal(sent.length, 1); assert.equal(button.disabled, true);
  const firstId = sent[0].commandId; renderButton(); listener(); assert.equal(sent.length, 2); assert.equal(sent[1].commandId, firstId, "a retry after redraw uses the same charge receipt identity");
  g = fighting.apply(g, command(g, "reroll", sent[0]), context(g)).game; env.state.gameState = g;
  renderButton(); listener(); assert.notEqual(sent[2].commandId, firstId, "only the next actual draw state can issue another paid reroll");
  await Promise.resolve();
});

test("real formal item definition and Board chest function consume once, reveal safely, then restore the backpack", () => {
  const data = { window: {} }; vm.createContext(data); runBoardFixture(fs.readFileSync(path.join(__dirname, "../public/js/board_items.js"), "utf8"), data);
  const items = data.window.GAME_ITEMS, chest = items[CHEST];
  assert(chest && chest.stackable && chest.important && chest.consumeOnUse); assert.equal(chest.image, "images/board/items/evolution_material_chest.png");
  assert.deepEqual(Array.from(chest.effect.pool), ["pierced_flag", "new_world_newspaper_3d2y", "prime_vivre_card"]);
  assert(chest.effect.pool.every((id) => ["crew_evolution_material", "new_world_evolution_material", "prime_era_evolution_material"].includes(items[id].effect.kind)));
  const source = fs.readFileSync(path.join(__dirname, "../public/js/board_game.js"), "utf8");
  const extract = (name) => { const start = source.indexOf(`  function ${name}(`), headers = /\r?\n  (?:async )?function /g; assert(start >= 0); headers.lastIndex = start + 35; const next = headers.exec(source); assert(next); return source.slice(start, next.index); };
  const g = game(2), player = g.players[0]; g.resolutionLock = false; player.inventory.items[CHEST] = 2;
  let pending = false, idle, reveals = 0, backpack = 0, pushes = 0; const missions = [];
  const env = { state: { gameState: g, battleState: null }, gameItemDef: (id) => items[typeof id === "string" ? id : id.id], fightingIsActive: () => false,
    itemRevealIsPending: () => pending, warnBoardLanTurnLocked: () => false, inventoryItemCount: (p, id) => p.inventory.items[id] || 0,
    fightingRandomInt: () => 0, ensurePlayerInventoryState: (p) => p.inventory, rememberPostgameBossClueForVoyage() {}, formalItemGrantCapacity: () => Infinity,
    normalizeGameItemCategory: (category) => category, recordMissionEvent: (p, value) => missions.push(value), isCpuPlayer: fighting.isCpu,
    adjustLegacyItemCount() {}, queueImportantItemReveal() { pending = true; reveals++; }, addLog() {}, emitItemUseBoardEvent() {}, renderAll() {},
    pushBoardLanState() { pushes++; }, waitForItemRevealIdle: (fn) => { idle = fn; }, currentPlayer: () => player,
    openBackpackModal: (options) => { assert.equal(options.pocketId, "key"); backpack++; } };
  vm.createContext(env);
  for (const name of ["addInventoryItem", "removeInventoryItem", "removeFormalItemFromPlayer", "grantFormalItemToPlayer", "openEvolutionMaterialChest", "keyBackpackAction"]) runBoardFixture(extract(name), env);
  assert.equal(env.keyBackpackAction(chest), "open_evolution_material_chest:" + CHEST);
  assert.equal(env.openEvolutionMaterialChest(player), true); assert.equal(player.inventory.items[CHEST], 1); assert.equal(player.inventory.items.pierced_flag, 1);
  assert.equal(reveals, 1); assert.equal(backpack, 0); assert.equal(env.openEvolutionMaterialChest(player), false); assert.equal(player.inventory.items[CHEST], 1);
  pending = false; idle(); assert.equal(backpack, 1); assert.equal(pushes, 1);
  assert.equal(missions.filter((m) => m.type === "obtain_item").length, 1); assert.equal(missions.filter((m) => m.type === "use_item_category").length, 1);
  player.controller = "cpu"; idle = null; assert.equal(env.openEvolutionMaterialChest(player), true);
  assert.equal(player.inventory.items[CHEST], undefined); assert.equal(player.inventory.items.pierced_flag, 2); assert.equal(reveals, 1); assert.equal(idle, null);
  const saved = JSON.parse(JSON.stringify(g)); assert.equal(saved.players[0].inventory.items.pierced_flag, 2); assert.equal(saved.players[0].coins, 1200);
});
