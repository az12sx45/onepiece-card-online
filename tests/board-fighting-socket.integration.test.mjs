// Real loopback HTTP/WebSocket transport, production fighting service/state sender,
// and extracted actual index identity middleware/JOIN/actor helpers. Verified-login
// profiles and engine outcomes are synthetic fixtures; no login, DB, player data,
// native host, original engine, complete runtime-package identity or App is run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { randomInt as secureRandomInt } from 'node:crypto';

const sourceRoot = process.env.BOARD_FIGHTING_SOCKET_SOURCE_ROOT
  ? path.resolve(process.env.BOARD_FIGHTING_SOCKET_SOURCE_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(process.env.BOARD_FIGHTING_SOCKET_DEPENDENCY_ROOT || sourceRoot, 'package.json'));
const sourceFile = relative => path.join(sourceRoot, relative);
const indexSource = fs.readFileSync(sourceFile('server/index.js'), 'utf8');
function actualIndexFunction(name) {
  const found = new RegExp('^function ' + name + '\\(', 'm').exec(indexSource);
  assert(found, 'Missing actual index helper ' + name);
  const next = /\r?\nfunction /g; next.lastIndex = found.index + 1;
  return indexSource.slice(found.index, next.exec(indexSource)?.index || indexSource.length);
}
function indexBlock(start, end) {
  const begin = indexSource.indexOf(start), finish = indexSource.indexOf(end, begin);
  assert(begin > 0 && finish > begin, 'Missing actual index block ' + start);
  return indexSource.slice(begin, finish);
}

const { Server } = require('socket.io');
// Reuse the installed server's shipped client bundle and its ws dependency on
// older Node versions, without installing or changing project packages.
if (typeof globalThis.WebSocket !== 'function') globalThis.WebSocket = require('ws');
const clientPath = path.resolve(path.dirname(require.resolve('socket.io')), '..', 'client-dist', 'socket.io.js');
const { io: connect } = require(clientPath);
const { createBoardFightingService } = require(sourceFile('server/board-fighting.js'));
const { createBoardStateSender } = require(sourceFile('server/board-state-wire.js'));
const fighting = require(sourceFile('public/js/board_fighting_event.js'));
const wire = require(sourceFile('public/js/board_state_wire.js'));
const PROVIDER = 'socket-fixture-provider-v1';
const ROOM = 'WIRE';
const FIGHTERS = require(sourceFile('public/board-fighting/roster.json')).fighters;
const CHEST = 'evolution_material_chest';

function waitFor(record, predicate, event = 'state', timeout = 4000) {
  if (predicate(record)) return Promise.resolve(record);
  return new Promise((resolve, reject) => {
    const check = () => {
      if (!predicate(record)) return;
      clearTimeout(timer);
      record.notices.off(event, check);
      resolve(record);
    };
    const timer = setTimeout(() => {
      record.notices.off(event, check);
      reject(new Error(`Timed out waiting for ${event}; version=${record.version}`));
    }, timeout);
    record.notices.on(event, check);
  });
}

function ack(socket, message) {
  return new Promise((resolve, reject) => {
    socket.timeout(4000).emit('BOARD_FIGHTING_ACTION', message, (error, value) => error ? reject(error) : resolve(value));
  });
}

async function harness(t, count = 2, { cpuIndices = [], campaign = false } = {}) {
  assert.equal(typeof WebSocket, 'function', 'A native or installed ws WebSocket is required');
  const game = {
    seed: 'public-wire-fixture', phase: 'main', round: 7, currentPlayerIndex: 0,
    resolutionLock: true, fightingEventSequence: 0,
    players: Array.from({ length: count }, (_, i) => ({
      id: `p${i + 1}`, userId: i + 1, clientId: `fixture-client-${i + 1}`,
      name: `公開測試玩家 ${i + 1}`, ...(cpuIndices.includes(i) ? { isCPU: true, controller: 'cpu' } : {}), coins: 200, hp: 81 + i, maxHp: 100,
      crew: [{ hp: 44, moves: ['unchanged-fixture-move'] }],
      location: { kind: 'route', routeId: 'fixture-sea', tileIndex: 3 }
    })),
    boardData: {
      seaTiles: [{ id: 'fixture-tile', routeId: 'fixture-sea', index: 3 }],
      // Stable public map metadata makes compressed peer deltas observable.
      publicFixtureNotes: '公開測試海圖，與真實存檔及遊戲勝負無關。'.repeat(350)
    }
  };
  const room = {
    roomCode: ROOM, hostUserId: 1, status: 'playing', maxPlayers: 4, players: structuredClone(game.players),
    ...(campaign ? { campaignId: 'fixture-campaign', campaignStartedHumanUserIds: game.players.filter(p => !fighting.isCpu(p)).map(p => p.userId) } : {}),
    sockets: new Map(), gamePayload: { gameState: game, battleState: null }, gameVersion: 10
  };
  const http = createServer();
  const io = new Server(http, { serveClient: false, transports: ['websocket'] });
  const stateSender = createBoardStateSender();
  const errors = [];
  const context = vm.createContext({ BOARD_DB_PERSISTENCE_ENABLED: true,
    boardRooms: new Map([[ROOM, room]]), io, boardStateSender: stateSender,
    console: { error: (...args) => errors.push(args.map(String).join(' ')) }, Date, setTimeout, clearTimeout,
    serializeBoardLobby: r => ({ roomCode: r.roomCode, status: r.status, players: structuredClone(r.players) }),
    emitBoardRoomList() {} });
  const names = ['sanitizeBoardRoomCode', 'authenticatedBoardProfile', 'normalizeBoardProfile', 'boardPlayerKey',
    'upsertBoardPlayer', 'rebindBoardWorldClientAfterJoin', 'boardPlayerIsCpu', 'boardSocketIsRoomHost',
    'boardActorMatchesSocket', 'boardSocketCanDriveActor', 'clearBoardCampaignDisconnectTimer', 'emitBoardLobby'];
  vm.runInContext(names.map(actualIndexFunction).join('\n'), context);
  const installIndex = vm.runInContext('(function(socket){' +
    indexBlock('  socket.use((packet, next) => {', '  socket.on("CHESS_ROOM_LIST"') +
    indexBlock('  socket.on("BOARD_JOIN_GAME",', '  socket.on("BOARD_GAME_STATE",') + '\n})', context);
  const controls = context.boardSocketCanDriveActor;
  let backendAvailable = true;
  let authorityRandomCalls = 0;
  assert.equal(FIGHTERS.length, 53);
  const service = createBoardFightingService({
    rooms: new Map([[ROOM, room]]), io, stateSender,
    canDrivePlayer: controls,
    isRoomHost: context.boardSocketIsRoomHost,
    sanitizeRoomCode: value => String(value).trim().toUpperCase(),
    resolveProvider: async () => ({ available: backendAvailable, version: PROVIDER, fighters: FIGHTERS }),
    randomInt: max => { authorityRandomCalls++; return secureRandomInt(max); }
  });
  context.boardFighting = service;
  const allClients = [];
  const serverSockets = new Map();
  const liveClients = new Map();
  const snapshot = () => ({ roomCode: ROOM, payload: room.gamePayload, version: room.gameVersion, sourceClientId: 'fixture-initial-state', reason: 'fixture-join' });
  // Only this test server supplies verified-login state, without token/database access.
  // Production middleware still pins payload identities, and actual JOIN owns room state.
  io.on('connection', socket => {
    const index = Number(socket.handshake.auth.fixturePlayer);
    if (!Number.isInteger(index) || index < 0 || index >= count || cpuIndices.includes(index)) return socket.disconnect(true);
    const player = game.players[index];
    if (socket.handshake.auth.fixtureUnauthenticated !== true) socket.data.socialProfile = { userId: player.userId, name: player.name, avatar: 1 };
    serverSockets.set(socket.id, socket);
    socket.on('disconnect', () => { room.sockets.delete(socket.id); serverSockets.delete(socket.id); });
    service.attach(socket);
    installIndex(socket);
  });
  t.after(async () => {
    for (const record of allClients) record.socket.disconnect();
    await new Promise(resolve => io.close(resolve));
    if (http.listening) await new Promise(resolve => http.close(resolve));
  });
  await new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(0, '127.0.0.1', resolve);
  });
  const url = `http://127.0.0.1:${http.address().port}`;

  async function addClient(index, { clientId = `fixture-client-${index + 1}`, join = true, knownVersion = 0, hasPendingState = false, authenticated = true } = {}) {
    const socket = connect(url, {
      auth: { fixturePlayer: index, fixtureUnauthenticated: !authenticated }, transports: ['websocket'],
      autoConnect: false, forceNew: true, reconnection: false
    });
    const record = { index, socket, clientId, notices: new EventEmitter(), packets: [], states: [], errors: [], version: -1, text: '', payload: null, capabilities: null };
    socket.on('BOARD_SOCKET_FENCED', value => { record.fenced = value; record.notices.emit('fenced'); });
    socket.on('BOARD_GAME_STATE', packet => {
      record.packets.push(packet);
      try {
        if (packet.encoding) {
          assert.equal(packet.encoding, wire.codec);
          assert.equal(packet.baseVersion, record.version);
          record.text = wire.decode(record.text, packet.patch);
          record.payload = JSON.parse(record.text);
        } else {
          record.payload = packet.payload;
          record.text = JSON.stringify(packet.payload);
        }
        record.version = packet.version;
        record.states.push(structuredClone(record.payload));
      } catch (error) { record.errors.push(error); }
      record.notices.emit('state');
    });
    socket.on('BOARD_FIGHTING_CAPABILITIES', value => {
      record.capabilities = value;
      record.notices.emit('capabilities');
    });
    allClients.push(record);
    liveClients.set(index, record);
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      socket.connect();
    });
    if (join) {
      record.joinResponse = await new Promise((resolve, reject) => socket.timeout(4000).emit('BOARD_JOIN_GAME',
        { roomCode: ROOM, profile: { userId: index + 1, clientId }, stateEncoding: wire.codec, knownVersion, hasPendingState },
        (error, value) => error ? reject(error) : resolve(value)));
      if (record.joinResponse.ok && !record.joinResponse.stateCurrent) await waitFor(record, value => value.version === room.gameVersion);
    }
    assert.equal(socket.io.engine.transport.name, 'websocket');
    if (record.packets.length) assert.equal(record.packets[0].encoding, undefined);
    return record;
  }
  for (let index = 0; index < count; index++) if (!cpuIndices.includes(index)) await addClient(index);
  let sequence = 0;
  function command(index, type, fields = {}) {
    const client = liveClients.get(index);
    const state = client.payload.gameState;
    const tournament = state.activeFightingTournament;
    const match = tournament && fighting.currentMatch(tournament);
    return {
      type, roomCode: ROOM, commandId: `wire-command-${++sequence}`,
      baseVersion: client.version, expectedRevision: tournament?.revision,
      eventId: tournament?.eventId, matchId: match?.id, attempt: match?.attempt,
      ...fields
    };
  }
  async function transmit(index, message) {
    const response = await ack(liveClients.get(index).socket, message);
    if (response.ok && Number.isFinite(response.version)) {
      await Promise.all([...liveClients.values()].filter(client => client.socket.connected && room.sockets.has(client.socket.id))
        .map(client => waitFor(client, value => value.version >= response.version)));
    }
    for (const client of liveClients.values()) assert.deepEqual(client.errors, []);
    assert.deepEqual(errors, []);
    return response;
  }
  const send = async (index, type, fields) => {
    const message = command(index, type, fields);
    return { response: await transmit(index, message), message };
  };
  async function advertise(index, providerVersion = PROVIDER) {
    return transmit(index, { type: 'capability', protocol: 1, available: true, providerVersion, competitionVersion: 2, tournamentVersion: 3 });
  }
  async function advertiseAll() { for (const index of liveClients.keys()) await advertise(index); }
  async function finishDraft() {
    while (liveClients.get(0).payload.gameState.activeFightingTournament.status === 'drafting') {
      const tournament = liveClients.get(0).payload.gameState.activeFightingTournament;
      const entry = fighting.draftCurrent(tournament);
      assert.equal(tournament.participants.find(p => p.id === entry.playerId).controller, 'human');
      const index = playerIndex(entry.playerId);
      if (!entry.character) assert.equal((await send(index, 'draw', { playerId: entry.playerId })).response.ok, true);
      assert.equal((await send(index, 'lock', { playerId: entry.playerId })).response.ok, true);
    }
    const tournament = liveClients.get(0).payload.gameState.activeFightingTournament;
    assert.ok(tournament.draft.entries.every(entry => entry.locked && FIGHTERS.some(fighter => fighter.id === entry.character)));
    assert.equal(new Set(tournament.draft.entries.map(entry => entry.character)).size, 4);
    assert.ok(authorityRandomCalls >= 4, 'the service calls the injected secure RNG for authority draft choices');
  }
  async function start({ draft = true } = {}) {
    const result = await send(0, 'start', {
      eventId: fighting.eventIdFor(liveClients.get(0).payload.gameState, 'fixture-tile'),
      tileId: 'fixture-tile', providerVersion: PROVIDER, transport: 'online'
    });
    if (result.response.ok) {
      assert.equal(liveClients.get(0).payload.gameState.activeFightingTournament.schemaVersion, 3);
      assert.equal(liveClients.get(0).payload.gameState.activeFightingTournament.status, 'drafting');
      if (draft) await finishDraft();
    }
    return result;
  }
  const playerIndex = id => {
    const index = room.gamePayload.gameState.players.findIndex(player => String(player.id) === id);
    assert(index >= 0, 'A tournament-only participant must never acquire a world/socket index: ' + id);
    return cpuIndices.includes(index) ? 0 : index;
  };
  const reporters = match => fighting.requiredReporters(liveClients.get(0).payload.gameState.activeFightingTournament, match);
  function current() { return fighting.currentMatch(liveClients.get(0).payload.gameState.activeFightingTournament); }
  async function openCurrent() {
    const match = current();
    for (const playerId of fighting.readyPlayers(liveClients.get(0).payload.gameState.activeFightingTournament, match)) {
      const { response } = await send(playerIndex(playerId), 'ready', { playerId });
      assert.equal(response.ok, true);
    }
    for (const playerId of reporters(match)) {
      const { response } = await send(playerIndex(playerId), 'opened', { playerId, nonce: `wire-nonce-${playerId}-${match.attempt}`, providerVersion: PROVIDER });
      assert.equal(response.ok, true);
    }
    return current();
  }
  function reportFields(match, playerId, winnerSide = 0) {
    const tournament = liveClients.get(0).payload.gameState.activeFightingTournament;
    return { playerId, nonce: `wire-nonce-${playerId}-${match.attempt}`, providerVersion: PROVIDER, winnerSide,
      p1Character: fighting.draftEntry(tournament, match.p1).character,
      p2Character: fighting.draftEntry(tournament, match.p2).character, stage: 'marineford' };
  }
  async function completeCurrent(winnerSide = 0) {
    const match = await openCurrent();
    for (const playerId of reporters(match)) assert.equal((await send(playerIndex(playerId), 'result', reportFields(match, playerId, winnerSide))).response.ok, true);
    return match;
  }
  async function advanceToTwoHumanMatch() {
    while (current() && reporters(current()).length !== 2) await completeCurrent();
    assert.equal(reporters(current()).length, 2, 'fixture must reach a real human/human agreement');
  }
  async function finishRemaining(preferredWinner = null) {
    while (current()) await completeCurrent(preferredWinner && current().p2 === preferredWinner ? 1 : 0);
  }
  return { room, service, context, serverSockets, liveClients, allClients, addClient, reporters, completeCurrent, advanceToTwoHumanMatch, finishRemaining, advertise, advertiseAll, start, finishDraft, command, transmit, send, current, openCurrent, playerIndex, reportFields, backend: value => { backendAvailable = value; } };
}

test('actual Board LAN envelopes keep the engine room separate through authority, guest open and ready resend', async t => {
  const h = await harness(t, 2), engineRoom = '3FSSXB';
  assert.notEqual(ROOM, engineRoom);
  await h.advertiseAll(); assert.equal((await h.start()).response.ok, true);
  await h.advanceToTwoHumanMatch();
  const source = fs.readFileSync(sourceFile('public/js/board_game.js'), 'utf8');
  function actualFunction(name) {
    const start = source.indexOf(`  function ${name}(`), nextFunction = /\r?\n  (?:async )?function /g;
    assert(start >= 0); nextFunction.lastIndex = start + 35;
    const end = nextFunction.exec(source); assert(end); return source.slice(start, end.index);
  }
  const envelopes = [], contexts = new Map();
  for (const [index, record] of h.liveClients) {
    const environment = { state: { gameState: record.payload.gameState }, profile: { clientId: `fixture-client-${index + 1}`, userId: index + 1 },
      boardLan: { enabled: true, connected: true, awaitingInitialState: false, roomCode: ROOM, version: record.version,
        socket: { emit(name, packet, callback) { assert.equal(name, 'BOARD_FIGHTING_ACTION'); envelopes.push({ index, packet: structuredClone(packet) }); void h.transmit(index, packet).then(callback); } } },
      fightingModule: () => fighting, fightingCommandSequence: 0, fightingCommandTail: Promise.resolve(), fightingUiError: '',
      window: { setTimeout, clearTimeout }, clearBoardLanQueuedState() {}, scheduleFightingUi() {},
      applyBoardLanPayload(packet) { assert.equal(packet.roomCode, ROOM); environment.state.gameState = packet.payload.gameState; environment.boardLan.version = packet.version; } };
    vm.createContext(environment); vm.runInContext(actualFunction('applyFightingAuthority') + '\n' + actualFunction('fightingCommand'), environment);
    contexts.set(index, environment);
  }
  async function boardSend(index, command) {
    const context = contexts.get(index), record = h.liveClients.get(index);
    context.state.gameState = record.payload.gameState; context.boardLan.version = record.version;
    return context.fightingCommand(command);
  }
  let tournament = h.liveClients.get(0).payload.gameState.activeFightingTournament, match = fighting.currentMatch(tournament);
  const [hostId, guestId] = fighting.requiredReporters(tournament, match), hostIndex = h.playerIndex(hostId), guestIndex = h.playerIndex(guestId);
  for (const playerId of fighting.readyPlayers(tournament, match)) await boardSend(h.playerIndex(playerId), { type: 'ready', playerId, matchId: match.id, attempt: match.attempt });
  const probes = new Map();
  function runner(index) {
    const probe = { queue: [], requests: [], updates: [], closeCalls: 0 }; probes.set(index, probe);
    const bridge = { protocol: 1, providerVersion: PROVIDER, available: () => true,
      open: async request => { assert.equal(Object.hasOwn(request, 'matchRoomCode'), false, 'native API still receives roomCode'); probe.requests.push(structuredClone(request)); return { opened: true, nonce: `real-wire-room-fixture-${index}` }; },
      poll: async () => probe.queue.splice(0),
      updateRoom: async binding => { probe.updates.push(structuredClone(binding)); return { updated: true }; },
      close: async binding => { probe.closeCalls++; probe.queue.push({ protocol: 1, ...binding, type: 'closed', data: { reason: 'fixture-closed' } }); return { closed: true }; } };
    return fighting.createRunner({ getTournament: () => h.liveClients.get(index).payload.gameState.activeFightingTournament,
      controlledPlayerIds: () => [`p${index + 1}`], getBridge: () => bridge, send: command => boardSend(index, command), onError: error => { throw error; } });
  }
  const host = runner(hostIndex), guest = runner(guestIndex);
  await assert.rejects(guest.open(), /fighting_room_not_ready/); assert.equal(probes.get(guestIndex).requests.length, 0);
  await host.open(); const hostBinding = host.state(), hostProbe = probes.get(hostIndex), guestProbe = probes.get(guestIndex);
  assert.equal(hostProbe.requests[0].role, 'host'); assert.equal(hostProbe.requests[0].roomCode, null);
  hostProbe.queue.push({ protocol: 1, eventId: hostBinding.eventId, matchId: hostBinding.matchId, nonce: hostBinding.nonce, type: 'room-created', data: { roomCode: engineRoom } });
  await host.tick();
  match = h.current(); assert.equal(match.roomCode, engineRoom);
  const roomEnvelope = envelopes.find(row => row.packet.type === 'room'); assert(roomEnvelope);
  assert.equal(roomEnvelope.packet.roomCode, ROOM); assert.equal(roomEnvelope.packet.matchRoomCode, engineRoom);
  const roomReceipt = h.room.gamePayload.gameState.activeFightingTournament.receipts.find(row => row.commandId === roomEnvelope.packet.commandId);
  assert.equal(JSON.parse(roomReceipt.fingerprint).matchRoomCode, engineRoom);
  assert.equal(JSON.parse(roomReceipt.fingerprint).roomCode, ROOM);
  const version = h.room.gameVersion;
  assert.equal((await h.transmit(hostIndex, roomEnvelope.packet)).duplicate, true); assert.equal(h.room.gameVersion, version);
  // Compatibility happens before the production Board routing envelope is
  // attached. The authority never guesses an engine room from routing data.
  await boardSend(hostIndex, { type: 'room', playerId: hostId, matchId: match.id, attempt: match.attempt, nonce: hostBinding.nonce, roomCode: engineRoom });
  const legacyEnvelope = envelopes.filter(row => row.packet.type === 'room').at(-1);
  assert.equal(legacyEnvelope.packet.roomCode, ROOM); assert.equal(legacyEnvelope.packet.matchRoomCode, engineRoom);
  const beforeInvalid = structuredClone(h.room.gamePayload.gameState);
  const ambiguous = h.command(hostIndex, 'room', { playerId: hostId, nonce: hostBinding.nonce });
  assert.equal((await h.transmit(hostIndex, ambiguous)).error, 'fighting_invalid_room');
  await assert.rejects(boardSend(hostIndex, { type: 'room', playerId: hostId, matchId: match.id, attempt: match.attempt, nonce: hostBinding.nonce, matchRoomCode: 'ABCDEF' }), /fighting_room_changed/);
  assert.deepEqual(h.room.gamePayload.gameState, beforeInvalid);
  hostProbe.queue.push({ protocol: 1, eventId: hostBinding.eventId, matchId: hostBinding.matchId, nonce: hostBinding.nonce, type: 'ready', data: { providerVersion: PROVIDER, locale: 'zh-TW' } });
  await host.tick(); assert(hostProbe.updates.length >= 2, 'ready resends a possibly early room update');
  assert(hostProbe.updates.every(update => update.roomCode === engineRoom));
  await guest.open(); const guestBinding = guest.state();
  assert.equal(guestProbe.requests.length, 1); assert.equal(guestProbe.requests[0].role, 'guest'); assert.equal(guestProbe.requests[0].roomCode, engineRoom);
  assert.equal(guestProbe.requests[0].p1.character, fighting.draftEntry(tournament, match.p1).character);
  assert.equal(guestProbe.requests[0].p2.character, fighting.draftEntry(tournament, match.p2).character);
  guestProbe.queue.push({ protocol: 1, eventId: guestBinding.eventId, matchId: guestBinding.matchId, nonce: guestBinding.nonce, type: 'ready', data: { providerVersion: PROVIDER, locale: 'zh-TW' } });
  await guest.tick(); assert(guestProbe.updates.length >= 1); assert(guestProbe.updates.every(update => update.roomCode === engineRoom));
  assert.equal(h.current().attempt, 1); assert.equal(h.current().reports.length, 0);
  await host.close(); await guest.close(); assert.equal(host.state(), null); assert.equal(guest.state(), null);
  assert.equal(h.current().roomCode, engineRoom); assert.equal(h.current().attempt, 1);
});

for (const count of [1, 2, 3, 4]) {
  test(`${count} isolated WebSocket clients agree on provider, all round-robin reports and serialized rewards`, async t => {
    const h = await harness(t, count);
    for (let index = 0; index < count - 1; index++) await h.advertise(index);
    const mismatch = await h.advertise(count - 1, 'other-fixture-provider');
    assert.equal(mismatch.capabilities.available, count === 1, 'multiple connected humans must agree on the provider');
    const ready = await h.advertise(count - 1);
    assert.equal(ready.capabilities.available, true);
    await waitFor(h.liveClients.get(0), client => client.capabilities?.available === true, 'capabilities');
    assert.equal((await h.start()).response.ok, true);
    let finished = 0;
    while (h.current()) {
      const match = await h.openCurrent();
      const winnerSide = finished % 3; // Fixture outcome, never an engine claim.
      const required = h.reporters(match);
      for (let reporter = 0; reporter < required.length; reporter++) {
        const playerId = required[reporter];
        const result = await h.send(h.playerIndex(playerId), 'result', h.reportFields(match, playerId, winnerSide));
        assert.equal(result.response.ok, true);
        if (reporter < required.length - 1) {
          const intermediate = h.liveClients.get(0).payload.gameState;
          assert.equal(fighting.currentMatch(intermediate.activeFightingTournament).result, null);
          assert.deepEqual(intermediate.players.map(player => player.coins), Array(count).fill(200));
        }
      }
      finished++;
    }
    assert.equal(finished, 6);
    assert.equal(h.room.gamePayload.gameState.players.length, count);
    const authority = h.room.gamePayload;
    assert.equal(authority.gameState.activeFightingTournament.status, 'ranking');
    assert.equal(authority.gameState.activeFightingTournament.rewards.length, 4);
    for (const client of h.liveClients.values()) {
      assert.deepEqual(client.payload, authority);
      assert.equal(client.version, h.room.gameVersion);
      assert.ok(client.packets.some(packet => packet.reason === 'fighting-command' && packet.sourceClientId === 'board-fighting-authority'));
    }
    if (count > 1) assert.ok(h.allClients.some(client => client.packets.some(packet => packet.encoding === wire.codec)), 'real peer broadcasts used and decoded compressed deltas');
    for (const reward of authority.gameState.activeFightingTournament.rewards) {
      const player = authority.gameState.players.find(player => player.id === reward.playerId);
      if (!player) { assert.equal(reward.eligible, false); assert.equal(reward.coins, 0); assert.deepEqual(reward.items, []); }
      else { assert.equal(reward.eligible, true); assert.equal(player.coins, Math.max(0, 200 + reward.coins)); }
    }
  });
}

test('real wire rejects backend/version mismatch, another player control and stale state/revision', async t => {
  const h = await harness(t, 2);
  await h.advertiseAll();
  h.backend(false);
  assert.equal((await h.start()).response.error, 'fighting_provider_unavailable');
  h.backend(true);
  const validStart = h.command(0, 'start', { eventId: fighting.eventIdFor(h.liveClients.get(0).payload.gameState, 'fixture-tile'), tileId: 'fixture-tile', providerVersion: PROVIDER, transport: 'online' });
  assert.equal((await h.transmit(1, validStart)).error, 'fighting_not_source_actor');
  await h.advertise(1, 'other-fixture-provider');
  assert.equal((await h.transmit(0, validStart)).error, 'fighting_update_required');
  await h.advertise(1);
  assert.equal((await h.transmit(0, validStart)).ok, true);
  await h.finishDraft();
  await h.advanceToTwoHumanMatch();
  const before = structuredClone(h.room.gamePayload);
  const version = h.room.gameVersion;
  const current = h.current();
  const readyIndex = h.playerIndex(current.p1);
  const ready = h.command(h.playerIndex(current.p1), 'ready', { playerId: current.p1 });
  assert.equal((await h.transmit(h.playerIndex(current.p2), ready)).error, 'fighting_not_participant');
  assert.equal((await h.transmit(readyIndex, { ...ready, baseVersion: version - 1 })).error, 'stale_version');
  assert.equal((await h.transmit(readyIndex, { ...ready, expectedRevision: -1 })).error, 'fighting_stale_revision');
  assert.equal((await h.transmit(readyIndex, { ...ready, roomCode: 'OTHER' })).error, 'stale_socket');
  assert.equal(h.room.gameVersion, version);
  assert.deepEqual(h.room.gamePayload, before);
});

test('real wire charges a paid draft once, requires locked numeric results, and ignores exact ACK retries', async t => {
  const h = await harness(t, 4);
  await h.advertiseAll();
  assert.equal((await h.start({ draft: false })).response.ok, true);
  const draftPlayer = fighting.draftCurrent(h.room.gamePayload.gameState.activeFightingTournament).playerId;
  const draftIndex = h.playerIndex(draftPlayer);
  assert.equal((await h.send(draftIndex, 'draw', { playerId: draftPlayer })).response.ok, true);
  const paid = await h.send(draftIndex, 'reroll', { playerId: draftPlayer });
  assert.equal(paid.response.ok, true);
  const paidVersion = h.room.gameVersion;
  const paidState = structuredClone(h.room.gamePayload);
  const paidPacketCounts = [...h.liveClients.values()].map(client => client.packets.length);
  assert.equal(paidState.gameState.players[draftIndex].coins, 0);
  assert.equal((await h.transmit(draftIndex, paid.message)).duplicate, true);
  assert.equal(h.room.gameVersion, paidVersion);
  assert.deepEqual(h.room.gamePayload, paidState);
  assert.deepEqual([...h.liveClients.values()].map(client => client.packets.length), paidPacketCounts);
  assert.equal((await h.send(draftIndex, 'reroll', { playerId: draftPlayer })).response.error, 'fighting_cannot_reroll');
  await h.finishDraft();
  const draftBalances = h.room.gamePayload.gameState.players.map(player => player.coins);
  await h.advanceToTwoHumanMatch();
  const match = await h.openCurrent();
  const firstIndex = h.playerIndex(match.p1);
  const secondIndex = h.playerIndex(match.p2);
  const fields = h.reportFields(match, match.p1);
  assert.equal((await h.send(firstIndex, 'result', { ...fields, nonce: 'wrong-native-nonce' })).response.error, 'fighting_unbound_result');
  assert.equal((await h.send(firstIndex, 'result', { ...fields, winnerSide: 'p1' })).response.error, 'fighting_invalid_result');
  assert.equal((await h.send(firstIndex, 'result', { ...fields, providerVersion: 'other-version' })).response.error, 'fighting_invalid_result');
  const wrongCharacter = FIGHTERS.find(fighter => fighter.id !== fields.p1Character).id;
  assert.equal((await h.send(firstIndex, 'result', { ...fields, p1Character: wrongCharacter })).response.error, 'fighting_wrong_character');
  const first = await h.send(firstIndex, 'result', fields);
  assert.equal(first.response.ok, true);
  assert.equal(h.current().reports.length, 1);
  assert.deepEqual(h.liveClients.get(0).payload.gameState.players.map(player => player.coins), draftBalances);
  const second = await h.send(secondIndex, 'result', h.reportFields(match, match.p2));
  assert.equal(second.response.ok, true);
  if (h.current()) assert.deepEqual(h.liveClients.get(0).payload.gameState.players.map(player => player.coins), draftBalances, 'no awards before all six matches finish');
  await h.finishRemaining(match.p1);
  const finalTournament = h.room.gamePayload.gameState.activeFightingTournament;
  const balances = h.liveClients.get(0).payload.gameState.players.map(player => player.coins);
  assert.equal(finalTournament.status, 'ranking');
  assert.equal(finalTournament.rewards.length, 4);
  assert.equal(h.room.gamePayload.gameState.players[firstIndex].inventory.items[CHEST], 1, 'the fixture human champion actually receives one chest');
  assert.equal(h.room.gamePayload.gameState.players[secondIndex].inventory?.items?.[CHEST], undefined);
  assert.equal(h.room.gamePayload.gameState.players.reduce((n, player) => n + (player.inventory?.items?.[CHEST] || 0), 0), 1);
  h.room.gamePayload.gameState.players.forEach((player, index) => {
    const reward = finalTournament.rewards.find(reward => reward.playerId === player.id);
    assert.equal(player.coins, Math.max(0, draftBalances[index] + reward.coins));
    assert.equal(player.inventory?.items?.[CHEST] || 0, reward.items.reduce((n, item) => n + item.quantity, 0));
  });
  const rewarded = structuredClone(h.room.gamePayload.gameState.players);
  const version = h.room.gameVersion;
  const counts = [...h.liveClients.values()].map(client => client.packets.length);
  const retry = await h.transmit(firstIndex, first.message);
  assert.equal(retry.ok, true);
  assert.equal(retry.duplicate, true);
  assert.equal(h.room.gameVersion, version);
  assert.deepEqual([...h.liveClients.values()].map(client => client.packets.length), counts);
  assert.deepEqual(h.liveClients.get(0).payload.gameState.players.map(player => player.coins), balances);
  assert.deepEqual(h.room.gamePayload.gameState.players, rewarded, 'retry does not duplicate the reward chest');
  assert.equal((await h.transmit(firstIndex, { ...first.message, winnerSide: 1 })).error, 'fighting_conflicting_retry');
});

test('real reconnect restores a full baseline and pending agreement without duplicate scoring', async t => {
  const h = await harness(t, 2);
  await h.advertiseAll();
  await h.start();
  await h.advanceToTwoHumanMatch();
  const match = await h.openCurrent();
  const firstIndex = h.playerIndex(match.p1);
  const secondIndex = h.playerIndex(match.p2);
  await h.send(firstIndex, 'result', h.reportFields(match, match.p1));
  const previousId = h.liveClients.get(secondIndex).socket.id;
  const survivor = h.liveClients.get(firstIndex);
  h.liveClients.get(secondIndex).socket.disconnect();
  await waitFor(survivor, client => client.capabilities?.available === false, 'capabilities');
  const replacement = await h.addClient(secondIndex);
  assert.notEqual(replacement.socket.id, previousId);
  assert.equal(replacement.packets[0].encoding, undefined);
  assert.equal(fighting.currentMatch(replacement.payload.gameState.activeFightingTournament).reports.length, 1);
  assert.deepEqual(replacement.payload.gameState.players.map(player => player.coins), [200, 200]);
  assert.equal((await h.advertise(secondIndex)).capabilities.available, true);
  const result = await h.send(secondIndex, 'result', h.reportFields(match, match.p2));
  assert.equal(result.response.ok, true);
  if (h.current()) assert.equal(replacement.payload.gameState.activeFightingTournament.rewards, null);
  await h.finishRemaining();
  assert.equal(replacement.payload.gameState.activeFightingTournament.status, 'ranking');
  assert.deepEqual(replacement.payload, survivor.payload);
  assert.equal((await h.transmit(secondIndex, result.message)).duplicate, true);
});

test('disagreeing live reports remain unscored; retry rejects the previous match attempt', async t => {
  const h = await harness(t, 2);
  await h.advertiseAll();
  await h.start();
  await h.advanceToTwoHumanMatch();
  const match = await h.openCurrent();
  const firstIndex = h.playerIndex(match.p1);
  const secondIndex = h.playerIndex(match.p2);
  await h.send(firstIndex, 'result', h.reportFields(match, match.p1, 0));
  await h.send(secondIndex, 'result', h.reportFields(match, match.p2, 1));
  const disagreement = h.liveClients.get(0).payload.gameState;
  assert.match(disagreement.activeFightingTournament.error, /不同/);
  assert.equal(disagreement.activeFightingTournament.rewards, null);
  assert.deepEqual(disagreement.players.map(player => player.coins), [200, 200]);
  assert.equal((await h.send(firstIndex, 'retry', { playerId: match.p1 })).response.ok, true);
  assert.equal(h.current().attempt, match.attempt + 1);
  assert.deepEqual(h.current().reports, []);
  const stale = h.command(firstIndex, 'result', { ...h.reportFields(match, match.p1), attempt: match.attempt });
  assert.equal((await h.transmit(firstIndex, stale)).error, 'fighting_wrong_match');
  assert.equal((await h.send(0, 'cancel')).response.ok, true);
  const cancelled = h.liveClients.get(0).payload.gameState;
  assert.equal(cancelled.activeFightingTournament.outcome, 'cancelled');
  assert.equal(cancelled.activeFightingTournament.rewards, null);
  assert.deepEqual(cancelled.players.map(player => player.coins), [200, 200]);
});

test('actual authenticated JOIN over a real socket repairs only the new human client binding and fences the old source', async t => {
  const h = await harness(t, 2);
  await h.advertiseAll();
  const old = h.liveClients.get(0), peer = h.liveClients.get(1), oldId = old.socket.id;
  const before = structuredClone(h.room.gamePayload), beforeVersion = h.room.gameVersion;
  assert.equal(h.room.fightingCapabilities.has(oldId), true);
  const next = await h.addClient(0, { clientId: 'fixture-new-device', knownVersion: beforeVersion, hasPendingState: true });
  assert.equal(next.joinResponse.ok, true);
  assert.equal(next.joinResponse.stateCurrent, false);
  assert.equal(next.joinResponse.version, beforeVersion + 1);
  assert.equal(h.room.gameSourceClientId, 'board-identity-authority');
  await waitFor(old, record => !!record.fenced, 'fenced');
  await waitFor(peer, record => record.version === beforeVersion + 1);
  const expected = structuredClone(before); expected.gameState.players[0].clientId = 'fixture-new-device';
  assert.deepEqual(h.room.gamePayload, expected);
  assert.deepEqual(next.payload, peer.payload);
  assert.equal(peer.packets.at(-1).encoding, undefined, 'a changed identity requires a full peer baseline');
  assert.equal(h.room.sockets.has(oldId), false);
  assert.equal(h.serverSockets.get(oldId).data.boardRoomCode, '');
  assert.equal(h.room.fightingCapabilities.has(oldId), false);
  assert.equal(h.room.fightingCapabilities.has(next.socket.id), false);
  assert.equal(h.service.capabilities(h.room).tournamentVersion, 0);
  const staleCapability = await ack(old.socket, { type: 'capability', roomCode: ROOM, protocol: 1, available: true,
    providerVersion: PROVIDER, competitionVersion: 2, tournamentVersion: 3 });
  assert.equal(staleCapability.error, 'stale_socket');
  const staleStart = await ack(old.socket, { type: 'start', roomCode: ROOM, providerVersion: PROVIDER });
  assert.equal(staleStart.error, 'stale_socket');
  assert.deepEqual(h.room.gamePayload, expected);
  assert.equal((await h.advertise(0)).capabilities.tournamentVersion, 3, 'new real-world socket must supply its own capability ACK');
  assert.equal(h.context.boardActorMatchesSocket(h.room.gamePayload.gameState.players[0], { userId: 1, clientId: 'fixture-client-1' }), false);
  assert.equal(h.context.boardActorMatchesSocket(h.room.gamePayload.gameState.players[0], { userId: 1, clientId: 'fixture-new-device' }), true);
});

test('actual campaign JOIN retains the navigation takeover guard and never transfers an old capability', async t => {
  const h = await harness(t, 2, { campaign: true });
  await h.advertiseAll();
  const old = h.liveClients.get(0), oldId = old.socket.id;
  const before = structuredClone(h.room.gamePayload), version = h.room.gameVersion;
  const denied = await h.addClient(0, { clientId: 'fixture-other-device' });
  assert.equal(denied.joinResponse.error, 'campaign_already_connected');
  assert.deepEqual(h.room.gamePayload, before); assert.equal(h.room.gameVersion, version);
  assert.equal(h.room.sockets.has(oldId), true);
  h.room.sockets.get(oldId).campaignNavigationPending = true;
  const next = await h.addClient(0, { clientId: 'fixture-client-1' });
  assert.equal(next.joinResponse.ok, true);
  assert.equal(h.room.gameVersion, version, 'same-client navigation needs no world mutation');
  assert.deepEqual(h.room.gamePayload, before);
  assert.equal(h.room.sockets.has(oldId), false);
  assert.equal(h.serverSockets.get(oldId).data.boardRoomCode, '');
  assert.equal(h.room.fightingCapabilities.has(oldId), false);
  assert.equal(h.room.fightingCapabilities.has(next.socket.id), false);
  assert.equal((await ack(old.socket, { type: 'capability', roomCode: ROOM, protocol: 1, available: true, providerVersion: PROVIDER })).error, 'stale_socket');
  assert.equal((await h.advertise(0)).capabilities.tournamentVersion, 3);
});

test('actual middleware pins a forged payload UID and rejects an unauthenticated real-socket JOIN', async t => {
  const h = await harness(t, 2);
  const denied = await h.addClient(0, { join: false, authenticated: false });
  const before = structuredClone(h.room.gamePayload), version = h.room.gameVersion;
  const join = (record, profile) => new Promise((resolve, reject) => record.socket.timeout(4000).emit('BOARD_JOIN_GAME',
    { roomCode: ROOM, profile, stateEncoding: wire.codec }, (error, result) => error ? reject(error) : resolve(result)));
  assert.equal((await join(denied, { userId: 1, clientId: 'fixture-unauthenticated' })).error, 'auth_required');
  assert.deepEqual(h.room.gamePayload, before); assert.equal(h.room.gameVersion, version);
  const verified = await h.addClient(0, { join: false });
  assert.equal((await join(verified, { userId: 2, clientId: 'fixture-verified-new-device' })).ok, true);
  assert.equal(h.room.sockets.get(verified.socket.id).userId, 1);
  assert.equal(h.room.gamePayload.gameState.players[0].userId, 1);
  assert.equal(h.room.gamePayload.gameState.players[0].clientId, 'fixture-verified-new-device');
  assert.deepEqual(h.room.gamePayload.gameState.players[1], before.gameState.players[1]);
});

test('one human plus a real world CPU gets four participants without granting virtual CPU sockets or wallets', async t => {
  const h = await harness(t, 2, { cpuIndices: [1] });
  assert.equal(h.liveClients.size, 1);
  assert.equal((await h.advertise(0)).capabilities.tournamentVersion, 3);
  assert.equal((await h.start()).response.ok, true);
  const tournament = h.room.gamePayload.gameState.activeFightingTournament;
  assert.equal(tournament.participants.length, 4);
  assert.equal(tournament.participants.filter(p => p.origin === 'world').length, 2);
  assert.equal(h.room.gamePayload.gameState.players.length, 2);
  let cpuCpu = 0, finished = 0;
  while (h.current()) {
    const current = h.current(), t = h.room.gamePayload.gameState.activeFightingTournament;
    if (fighting.readyPlayers(t, current).length === 0) {
      cpuCpu++; assert.deepEqual(fighting.requiredReporters(t, current), [t.source.playerId]);
      assert.equal(t.source.playerId, 'p1');
    }
    await h.completeCurrent(finished++ % 3);
  }
  assert.equal(finished, 6); assert(cpuCpu > 0);
  const final = h.room.gamePayload.gameState.activeFightingTournament;
  assert.equal(final.status, 'ranking'); assert.equal(final.rewards.length, 4);
  assert.equal(h.room.gamePayload.gameState.players.length, 2); assert.equal(h.room.sockets.size, 1);
  assert.equal(final.rewards.find(r => r.playerId === 'p2').eligible, true, 'a real world CPU keeps its real-world reward policy');
  for (const reward of final.rewards) {
    const player = h.room.gamePayload.gameState.players.find(p => p.id === reward.playerId);
    if (player) assert.equal(player.coins, Math.max(0, 200 + reward.coins));
    else { assert.equal(reward.eligible, false); assert.equal(reward.coins, 0); assert.deepEqual(reward.items, []); }
  }
});
