// Contract/lifecycle unit tests only. These doubles do not validate the remote
// fighting simulation, real AI strength, asset rendering, or WebRTC connectivity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash, randomInt as secureRandomInt } from 'node:crypto';

const source = await readFile(new URL('../public/board-fighting/engine-session.js', import.meta.url), 'utf8');
const { startEngineSession } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

function fixture(overrides = {}) {
  const events = [];
  let cleared = 0;
  class SelectScene {
    constructor(app, mode, setup) { Object.assign(this, { app, mode, setup }); }
  }
  class VersusScene {
    constructor(app, setup) { Object.assign(this, { app, setup }); }
  }
  class FightScene {
    constructor(app, setup) {
      Object.assign(this, { app, setup, ready: true });
      this.cpu = [null, setup.mode === 'versusCpu' ? { next: () => 0 } : null];
    }
  }
  class ResultsScene {
    constructor(app, setup, winner) { Object.assign(this, { app, setup, winner }); }
  }
  class MainMenuScene {}
  class TitleScene {}
  class HostScene {
    constructor(app) { this.app = app; this.gone = false; }
    listen(room) { this.room = room; }
    leave() { this.gone = true; }
  }
  class JoinScene {
    constructor(app, code, auto, spectate) { Object.assign(this, { app, code, auto, spectate }); }
    onExit() { this.exited = true; }
  }
  class OnlineSession {
    constructor() {
      this.code = 'ABC234';
      this.side = 0;
      this.inbox = [];
      this.sent = [];
      this.link = { close: () => { this.linkClosed = true; } };
    }
    get isHost() { return this.side === 0; }
    take() { const messages = this.inbox; this.inbox = []; return messages; }
    send(message) { this.sent.push(message); }
    startSetup(message) { return { mode: 'versus', ...message }; }
    closeAll() { this.closed = true; }
    release() { this.released = true; }
  }
  class OnlineResultsScene {
    constructor(session, setup, winner) { Object.assign(this, { session, setup, winner }); }
  }
  class OnlineSelectScene {
    constructor(session) { this.session = session; this.cursors = [{ index: 0, locked: false }, { index: 1, locked: false }]; }
    get mine() { return this.cursors[this.session.side]; }
    get theirs() { return this.cursors[1 - this.session.side]; }
    announce() { this.session.send({ type: 'select', char: ['luffy', 'zoro', 'nami'][this.mine.index], ready: this.mine.locked }); }
    enter() { this.announce(); }
    tick(events) {
      this.received = this.session.take();
      for (const event of events) {
        if (event.action === 'back') this.mine.locked = false;
        if (event.action === 'right' && !this.mine.locked) this.mine.index = (this.mine.index + 1) % 3;
      }
      this.announce();
    }
  }
  class OnlineStageScene {
    constructor(session, p1, p2) { Object.assign(this, { session, p1, p2 }); }
    tick(events) { this.inputs = events; this.messages = this.session.take(); }
  }
  class SpectatorHostScene {}
  class VersusMenuScene {}
  const app = {
    scene: null,
    next: null,
    get current() { return this.next ?? this.scene; },
    go(scene) { this.scene?.onExit?.(); this.scene = scene; scene.enter?.(); },
    tick(events = []) { this.scene?.tick?.(events); }
  };
  const modules = {
    scenes: { SelectScene, VersusScene, FightScene, ResultsScene, MainMenuScene, TitleScene, p: () => 'marineford', lockPick(cursor) { cursor.locked = true; } },
    online: { HostScene, JoinScene, OnlineSession, OnlineResultsScene, OnlineSelectScene, OnlineStageScene, SpectatorHostScene, VersusMenuScene },
    characters: { t: [{ id: 'luffy' }, { id: 'zoro' }, { id: 'nami' }] },
    app: { g: [], n() { cleared++; } }
  };
  const request = {
    protocol: 1, eventId: 'event', matchId: 'match', nonce: 'nonce',
    role: 'host', mode: 'local', roomCode: null, providerVersion: 'test-version',
    p1: { playerId: 'player-1', name: '玩家一', controller: 'human' },
    p2: { playerId: 'player-2', name: '玩家二', controller: 'human' },
    ...overrides
  };
  const go = app.go;
  const tick = app.tick;
  const start = options => startEngineSession({ app, modules, request, post: (type, data) => events.push({ type, data }), ...options });
  return { app, modules, request, events, start, go, tick, cleared: () => cleared };
}

test('a completed paid draft bypasses free selection and keeps original versus setup', () => {
  const f = fixture({ p1: { controller: 'human', character: 'nami' }, p2: { controller: 'human', character: 'zoro' } });
  const handle = f.start();
  assert.ok(f.app.scene instanceof f.modules.scenes.VersusScene);
  assert.equal(f.app.scene.setup.mode, 'versus');
  assert.equal(f.app.scene.setup.p1, 'nami');
  assert.equal(f.app.scene.setup.p2, 'zoro');
  assert.deepEqual(f.events.map(event => event.type), ['ready']);
  handle.dispose();
});

test('new fights verify each simulated actor before announcing the selection or accepting a result', () => {
  for (const [opponent, correct] of [['zoro', true], ['nami', false]]) {
    const f = fixture({p1: {controller:'human', character:'luffy'}, p2: {controller:'cpu', character:'zoro'}});
    const session = f.start({verifyCombatProfiles:true});
    const scene = new f.modules.scenes.FightScene(f.app, f.app.scene.setup);
    f.app.go(scene);
    assert.equal(f.events.some(e => e.type === 'match-started'), false);
    scene.state = {fighters:[{char:'luffy'}, {char:opponent}]};
    if (correct) {
      f.app.tick();
      assert.equal(f.events.filter(e => e.type === 'match-started').length, 1);
      scene.setup.p2 = 'nami';
      assert.throws(() => f.app.go(new f.modules.scenes.ResultsScene(f.app, scene.setup, 0)));

    } else {
      assert.throws(() => f.app.tick(), e => e.code === 'COMBAT_PROFILE_MISMATCH');
      assert.equal(f.events.some(e => e.type === 'match-started'), false);
    }
    assert.equal(f.events.some(e => e.type === 'match-result'), false);
    session.dispose();
  }
});

test('the ID-scoped title correction restores the original descriptor on dispose, abort and failed startup', () => {
  for (const ending of ['dispose', 'abort', 'pre-aborted', 'failed-start']) {
    const f = fixture(), controller = new AbortController();
    const caribou = { id: 'caribou', name: 'Caribou', title: 'Coup de Vent', health: 101,
      moves: { swamp: { name: 'Soko Nashi Numa', durations: [2, 3] } }, manifest: { anims: { idle: { frames: [[1, 2, 3, 4]] } } } };
    const franky = { id: 'franky', name: 'Franky', title: 'Cyborg du Sunny', moves: { wind: { name: 'Coup de Vent', durations: [3, 8] } } };
    f.modules.characters.t.push(caribou, franky);
    const descriptor = Object.getOwnPropertyDescriptor(caribou, 'title'), moves = caribou.moves, manifest = caribou.manifest, wind = franky.moves.wind;
    if (ending === 'failed-start') {
      f.modules.scenes.SelectScene = class { constructor() { throw new Error('fixture-start-failed'); } };
      assert.throws(() => f.start(), /fixture-start-failed/);
    } else {
      if (ending === 'pre-aborted') controller.abort();
      const handle = f.start({ signal: controller.signal });
      if (ending !== 'pre-aborted') assert.equal(caribou.title, '濕髮');
      if (ending === 'dispose') { handle.dispose(); handle.dispose(); }
      else controller.abort();
    }
    assert.deepEqual(Object.getOwnPropertyDescriptor(caribou, 'title'), descriptor);
    assert.equal(caribou.id, 'caribou'); assert.equal(caribou.name, 'Caribou'); assert.equal(caribou.health, 101);
    assert.equal(caribou.moves, moves); assert.equal(caribou.manifest, manifest); assert.equal(franky.moves.wind, wind); assert.equal(wind.name, 'Coup de Vent');
    assert.equal(f.app.go, f.go); assert.equal(f.app.tick, f.tick);
  }
});

test('an unexpected or immutable original character title fails before installing scene hooks', () => {
  for (const frozen of [false, true]) {
    const f = fixture(), character = { id: 'caribou', name: 'Caribou', title: frozen ? 'Coup de Vent' : 'unexpected-provider-title' };
    if (frozen) Object.freeze(character);
    f.modules.characters.t.push(character);
    const snapshot = JSON.stringify(f.modules.characters.t);
    assert.throws(() => f.start(), { code: 'ENGINE_CHARACTER_LABEL_CHANGED' });
    assert.equal(JSON.stringify(f.modules.characters.t), snapshot); assert.equal(f.app.go, f.go); assert.equal(f.app.tick, f.tick);
    assert.equal(f.events.length, 0);
  }
});

test('a missing draft keeps original selection and any single character preference', () => {
  const f = fixture({ p1: { controller: 'human', character: 'nami' } });
  const handle = f.start();
  assert.ok(f.app.scene instanceof f.modules.scenes.SelectScene);
  assert.equal(f.app.scene.setup.p1, 'nami');
  handle.dispose();
});

test('locked local selection cannot reopen and mismatched fight setup fails closed', () => {
  const f = fixture({ p1: { controller: 'human', character: 'nami' }, p2: { controller: 'human', character: 'zoro' } });
  f.start();
  f.app.go(new f.modules.scenes.SelectScene(f.app, 'versus', { p1: 'luffy', p2: 'zoro' }));
  assert.ok(f.app.scene instanceof f.modules.scenes.VersusScene);
  assert.equal(f.app.scene.setup.p1, 'nami');
  assert.throws(() => f.app.go(new f.modules.scenes.FightScene(f.app, { ...f.app.scene.setup, p1: 'luffy' })), { code: 'LOCKED_CHARACTER_MISMATCH' });
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  assert.equal(f.events.at(-1).type, 'closed');
});

test('CPU on the Board left maps original human-left winner and characters to request p2', () => {
  const f = fixture({ mode: 'versusCpu', p1: { controller: 'cpu', character: 'zoro' }, p2: { controller: 'human', character: 'nami' } });
  const handle = f.start();
  const setup = f.app.scene.setup;
  assert.equal(setup.p1, 'nami');
  assert.equal(setup.p2, 'zoro');
  f.app.go(new f.modules.scenes.FightScene(f.app, setup));
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 0));
  const result = f.events.find(event => event.type === 'match-result').data;
  assert.equal(result.winnerSide, 1);
  assert.equal(result.p1Character, 'zoro');
  assert.equal(result.p2Character, 'nami');
  assert.equal(result.mode, 'versusCpu');
  assert.equal(result.providerVersion, 'test-version');
  assert.equal(result.nonce, 'nonce');
  handle.dispose();
});

test('draw reports no winner, and a single request emits at most one result', () => {
  const f = fixture();
  const handle = f.start();
  const setup = f.app.scene.setup;
  f.app.go(new f.modules.scenes.FightScene(f.app, setup));
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 2));
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 0));
  const results = f.events.filter(event => event.type === 'match-result');
  assert.equal(results.length, 1);
  assert.equal(results[0].data.winnerSide, 2);
  assert.equal(results[0].data.draw, true);
  handle.dispose();
});

test('a winner-shaped unrelated scene and cancellation never invent a result', () => {
  const f = fixture();
  const handle = f.start();
  f.app.go({ winner: 0, setup: f.app.scene.setup });
  handle.dispose('cancelled');
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  assert.equal(f.events.at(-1).data.reason, 'cancelled');
});

test('CPU-only fight obtains two distinct controllers from original FightScene constructors', () => {
  const f = fixture({ mode: 'cpuVsCpu', p1: { controller: 'cpu' }, p2: { controller: 'cpu' } });
  const handle = f.start();
  assert.ok(f.app.scene instanceof f.modules.scenes.VersusScene);
  const fight = new f.modules.scenes.FightScene(f.app, f.app.scene.setup);
  const rightController = fight.cpu[1];
  f.app.go(fight);
  assert.equal(fight.cpu[1], rightController);
  assert.notEqual(fight.cpu[0], rightController);
  assert.equal(typeof fight.cpu[0].next, 'function');
  assert.equal(f.events.filter(event => event.type === 'match-started').length, 1);
  handle.dispose();
});

test('an unsupported CPU API reports a clear error without publishing a winner', () => {
  const f = fixture({ mode: 'cpuVsCpu' });
  const handle = f.start();
  const fight = new f.modules.scenes.FightScene(f.app, f.app.scene.setup);
  fight.cpu = [null, null];
  assert.throws(() => f.app.go(fight), { code: 'CPU_MODE_UNAVAILABLE' });
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  assert.equal(f.events.find(event => event.type === 'error').data.code, 'CPU_MODE_UNAVAILABLE');
  handle.dispose();
});

test('private host publishes only the actual room returned to original listen', () => {
  const f = fixture({ mode: 'online' });
  const handle = f.start();
  const host = f.app.scene;
  assert.ok(host instanceof f.modules.online.HostScene);
  assert.equal(f.events.filter(event => event.type === 'room-created').length, 0);
  let closed = 0;
  const room = { code: 'ABC234', close() { closed++; } };
  host.listen(room);
  host.listen(room);
  assert.equal(f.events.filter(event => event.type === 'room-created').length, 1);
  assert.equal(f.events.find(event => event.type === 'room-created').data.roomCode, 'ABC234');
  handle.dispose();
  assert.equal(closed, 1);
  assert.equal(host.gone, true);
});

test('guest waits for the matching native room update and enters only once', () => {
  const f = fixture({ mode: 'online', role: 'guest' });
  const handle = f.start();
  assert.equal(f.app.scene, null);
  const update = { protocol: 1, eventId: 'event', matchId: 'match', nonce: 'nonce', roomCode: 'ABC234' };
  assert.equal(handle.updateRoom({ ...update, nonce: 'wrong' }), false);
  assert.equal(f.app.scene, null);
  assert.equal(handle.updateRoom(update), true);
  const join = f.app.scene;
  assert.ok(join instanceof f.modules.online.JoinScene);
  assert.equal(join.auto, true);
  assert.equal(join.spectate, false);
  assert.equal(handle.updateRoom(update), true);
  assert.equal(f.app.scene, join);
  assert.equal(handle.updateRoom({ ...update, roomCode: 'DEF567' }), false);
  handle.dispose();
  assert.equal(join.exited, true);
});

test('spectator uses original observer entry and cannot receive a player seat', () => {
  const f = fixture({ mode: 'online', role: 'spectator', roomCode: 'ABC234' });
  const handle = f.start();
  assert.equal(f.app.scene.spectate, true);
  const session = new f.modules.online.OnlineSession();
  assert.throws(() => f.app.go(new f.modules.online.OnlineSelectScene(session)), { code: 'SPECTATOR_ROLE_CHANGED' });
  assert.equal(session.closed, true);
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  handle.dispose();
});

test('online results retain host/guest P1/P2 mapping and close the real session', () => {
  const f = fixture({ mode: 'online', role: 'guest', roomCode: 'ABC234' });
  const handle = f.start();
  const session = new f.modules.online.OnlineSession();
  session.side = 1;
  const setup = { p1: 'luffy', p2: 'zoro', stage: 'marineford', mode: 'versus' };
  f.app.go({ session, setup, rb: { state: {} } });
  f.app.go(new f.modules.online.OnlineResultsScene(session, setup, 0));
  assert.equal(f.events.find(event => event.type === 'match-result').data.winnerSide, 0);
  handle.dispose();
  assert.equal(session.closed, true);
  assert.equal(session.released, true);
  assert.equal(session.linkClosed, true);
});

for (const role of ['host', 'guest']) {
  test(`online ${role} announces its drafted character through original ready and ignores selector input`, () => {
    const f = fixture({ mode: 'online', role, roomCode: 'ABC234',
      p1: { controller: 'human', character: 'nami' }, p2: { controller: 'human', character: 'luffy' } });
    const handle = f.start();
    const session = new f.modules.online.OnlineSession();
    session.side = role === 'host' ? 0 : 1;
    const originalTake = session.take;
    const select = new f.modules.online.OnlineSelectScene(session);
    f.app.go(select);
    assert.deepEqual(session.sent[0], { type: 'select', char: role === 'host' ? 'nami' : 'luffy', ready: true });
    assert.equal(select.theirs.locked, false, 'peer readiness is never fabricated');
    session.inbox.push({ type: 'select', char: role === 'host' ? 'luffy' : 'nami', ready: true });
    f.app.tick([{ action: 'back' }, { action: 'right' }, { action: 'confirm' }]);
    assert.equal(select.mine.index, role === 'host' ? 2 : 0);
    assert.equal(select.mine.locked, true);
    assert.equal(select.received.length, 1, 'original tick consumes the actual peer messages');
    const stage = new f.modules.online.OnlineStageScene(session, 'nami', 'luffy');
    f.app.go(stage);
    f.app.tick([{ action: 'back' }, { action: 'left' }, { action: 'confirm' }]);
    assert.deepEqual(stage.inputs, [{ action: 'left' }, { action: 'confirm' }]);
    const setup = session.startSetup({ type: 'start', p1: 'nami', p2: 'luffy', stage: 'marineford', seed: 7 });
    assert.equal(setup.seed, 7);
    handle.dispose();
    assert.equal(session.take, originalTake);
    assert.equal(session.closed, true);
  });
}

for (const message of [
  { type: 'select', char: 'zoro', ready: true },
  { type: 'start', p1: 'nami', p2: 'zoro', stage: 'marineford', seed: 7 }
]) {
  test(`a locked online draft rejects a conflicting peer ${message.type} before original gameplay`, () => {
    const f = fixture({ mode: 'online', p1: { character: 'nami' }, p2: { character: 'luffy' } });
    f.start();
    const session = new f.modules.online.OnlineSession();
    f.app.go(new f.modules.online.OnlineSelectScene(session));
    session.inbox.push(message);
    assert.throws(() => f.app.tick(), { code: 'LOCKED_CHARACTER_MISMATCH' });
    assert.equal(session.closed, true);
    assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  });
}

test('online locked setup rejects changed local announcements and wrong player seats', () => {
  const f = fixture({ mode: 'online', p1: { character: 'nami' }, p2: { character: 'luffy' } });
  const handle = f.start();
  const session = new f.modules.online.OnlineSession();
  f.app.go(new f.modules.online.OnlineSelectScene(session));
  assert.throws(() => session.send({ type: 'select', char: 'zoro', ready: true }), { code: 'LOCKED_CHARACTER_MISMATCH' });
  assert.throws(() => session.startSetup({ p1: 'nami', p2: 'zoro' }), { code: 'LOCKED_CHARACTER_MISMATCH' });
  handle.dispose();
  const guest = fixture({ mode: 'online', role: 'guest', p1: { character: 'nami' }, p2: { character: 'luffy' } });
  guest.start();
  const wrongSeat = new guest.modules.online.OnlineSession();
  assert.throws(() => guest.app.go(new guest.modules.online.OnlineSelectScene(wrongSeat)), { code: 'ENGINE_PLAYER_SIDE_CHANGED' });
  assert.equal(wrongSeat.closed, true);
});

test('a completed CPU-only draft uses original random stage and two original controllers', () => {
  const f = fixture({ mode: 'cpuVsCpu', p1: { controller: 'cpu', character: 'nami' }, p2: { controller: 'cpu', character: 'zoro' } });
  const handle = f.start();
  const setup = f.app.scene.setup;
  assert.deepEqual(setup, { mode: 'versusCpu', p1: 'nami', p2: 'zoro', stage: 'marineford', cpuLevel: 2 });
  f.app.go(new f.modules.scenes.FightScene(f.app, setup));
  assert.equal(typeof f.app.scene.cpu[0].next, 'function');
  assert.equal(typeof f.app.scene.cpu[1].next, 'function');
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 0));
  assert.equal(f.events.find(event => event.type === 'match-result').data.winnerSide, 0);
  assert.equal(f.events.find(event => event.type === 'match-result').data.p1Character, 'nami');
  handle.dispose();
});

test('current public OnlineSelect/OnlineStage methods retain real ready, stage and start protocol under the draft lock', async () => {
  // Execute only these two original scene classes in a UI/transport harness.
  // This is not a simulation, a real peer connection, or a gameplay result.
  const config = JSON.parse(await readFile(new URL('../config/board-fighting-pack.json', import.meta.url)));
  const index = JSON.parse(await readFile(new URL('../config/board-fighting-vendor-manifest.json', import.meta.url)));
  const file = index.files.find(row => row.path === config.modules.online);
  const response = await fetch(`https://onepiece-card-online.onrender.com/board-fighting/vendor/${index.pack}/${file.path}`);
  assert.equal(response.status, 200);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.length, file.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256);
  const remote = bytes.toString('utf8');
  const selectStart = remote.indexOf('vc=class extends ut{');
  const stageStart = remote.indexOf('yc=class{', selectStart);
  const versusStart = remote.indexOf('bc=class extends ft{', stageStart);
  assert.ok(selectStart >= 0 && stageStart > selectStart && versusStart > stageStart);
  assert.match(remote.slice(-9000), /vc as OnlineSelectScene/);
  assert.match(remote.slice(-9000), /yc as OnlineStageScene/);
  const f = fixture({ mode: 'online', p1: { character: 'nami' }, p2: { character: 'luffy' } });
  class OriginalBaseContract {
    constructor(app) { this.app = app; this.t = 0; this.cursors = [{ index: 0, locked: false }, { index: 1, locked: false }]; }
    enter() {}
  }
  class OriginalVersusTransitionContract {
    constructor(session, setup, seed) { Object.assign(this, { session, setup, seed }); }
  }
  class QuitBoxContract { open = false; }
  const roster = f.modules.characters.t;
  const bindings = {
    ut: OriginalBaseContract, ec: QuitBoxContract, t: roster,
    bt: index => roster[index].id, pt: id => roster.findIndex(character => character.id === id),
    wt: f.modules.scenes.lockPick, Mt: cursor => { cursor.locked = false; },
    w() {}, ce() {}, Dt: () => 'marineford', Ot: () => -1, At: 'hidden',
    l: () => false, N: [{ id: 'marineford' }, { id: 'baratie' }],
    Js: (p1, p2, stage) => ({ mode: 'versus', p1, p2, stage, cpuLevel: 0 }),
    bc: OriginalVersusTransitionContract
  };
  const selectClass = remote.slice(selectStart, stageStart).replace(/,$/, ';');
  const stageClass = remote.slice(stageStart, versusStart).replace(/,$/, ';');
  const native = new Function(...Object.keys(bindings), `var ${selectClass} var ${stageClass} return { Select: vc, Stage: yc };`)(...Object.values(bindings));
  f.modules.online.OnlineSelectScene = native.Select;
  f.modules.online.OnlineStageScene = native.Stage;
  const handle = f.start();
  const session = new f.modules.online.OnlineSession();
  Object.assign(session, { app: f.app, nextKind: () => null, watchLobby() {}, pickTick: () => false,
    nextSeed: () => 987, putBack(messages) { this.inbox.unshift(...messages); } });
  f.app.go(new native.Select(session));
  assert.deepEqual(session.sent, [{ type: 'select', char: 'nami', ready: true }]);
  session.inbox.push({ type: 'select', char: 'luffy', ready: true });
  f.app.tick([{ action: 'back' }, { action: 'right' }]);
  assert.ok(f.app.scene instanceof native.Stage);
  assert.deepEqual(session.sent.at(-1), { type: 'stage', stage: 'marineford' });
  f.app.tick([{ action: 'back' }, { action: 'right' }, { action: 'confirm' }]);
  assert.ok(f.app.scene instanceof OriginalVersusTransitionContract);
  assert.deepEqual(session.sent.at(-1), { type: 'start', p1: 'nami', p2: 'luffy', stage: 'baratie', seed: 987 });
  assert.equal(f.app.scene.setup.p1, 'nami');
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  handle.dispose();
  const guest = fixture({ mode: 'online', role: 'guest', p1: { character: 'nami' }, p2: { character: 'luffy' } });
  guest.modules.online.OnlineSelectScene = native.Select;
  guest.modules.online.OnlineStageScene = native.Stage;
  const guestHandle = guest.start();
  const guestSession = new guest.modules.online.OnlineSession();
  Object.assign(guestSession, { app: guest.app, side: 1, nextKind: () => null, watchLobby() {}, pickTick: () => false,
    putBack(messages) { this.inbox.unshift(...messages); } });
  guest.app.go(new native.Select(guestSession));
  assert.deepEqual(guestSession.sent, [{ type: 'select', char: 'luffy', ready: true }]);
  guestSession.inbox.push({ type: 'select', char: 'nami', ready: true }, { type: 'stage', stage: 'marineford' });
  guest.app.tick([{ action: 'back' }, { action: 'left' }]);
  assert.ok(guest.app.scene instanceof native.Stage);
  guestSession.inbox.push({ type: 'start', p1: 'nami', p2: 'luffy', stage: 'baratie', seed: 987 });
  guest.app.tick([{ action: 'back' }]);
  assert.ok(guest.app.scene instanceof OriginalVersusTransitionContract);
  assert.equal(guest.app.scene.setup.p2, 'luffy');
  assert.equal(guest.app.scene.seed, 987);
  guestHandle.dispose();
});

test('abort restores application methods, releases inputs, and prevents late host activity', () => {
  const f = fixture({ mode: 'online' });
  const controller = new AbortController();
  const handle = f.start({ signal: controller.signal });
  const host = f.app.scene;
  controller.abort();
  assert.equal(f.app.go, f.go);
  assert.equal(f.app.tick, f.tick);
  assert.equal(f.app.scene, null);
  assert.equal(host.gone, true);
  assert.ok(f.cleared() > 0);
  let lateClosed = false;
  host.listen({ code: 'ABC234', close() { lateClosed = true; } });
  assert.equal(lateClosed, true);
  assert.equal(f.events.filter(event => event.type === 'room-created').length, 0);
  handle.dispose();
  assert.equal(f.events.filter(event => event.type === 'closed').length, 1);
});

test('unknown fighter IDs and tournament codes cannot enter a private match', () => {
  const invalid = fixture({ p1: { controller: 'human', character: 'not-a-fighter' } });
  assert.throws(() => invalid.start(), { code: 'UNKNOWN_CHARACTER' });
  assert.equal(invalid.app.go, invalid.go);
  for (const character of ['', null, 1, {}]) {
    const invalidDraft = fixture({ p1: { character }, p2: { character: 'luffy' } });
    assert.throws(() => invalidDraft.start(), { code: 'UNKNOWN_CHARACTER' });
    assert.equal(invalidDraft.app.go, invalidDraft.go);
  }
  const f = fixture({ mode: 'online', role: 'guest', roomCode: 'TR2222' });
  const handle = f.start();
  assert.equal(f.app.scene, null);
  assert.equal(f.events.find(event => event.type === 'error').data.code, 'INVALID_ROOM_CODE');
  handle.dispose();
});

test('cancelling original selection closes the request before entering unrelated menus', () => {
  const f = fixture();
  f.start();
  f.app.go(new f.modules.scenes.MainMenuScene());
  assert.equal(f.events.at(-1).type, 'closed');
  assert.equal(f.events.at(-1).data.reason, 'left-match');
  assert.equal(f.events.filter(event => event.type === 'match-result').length, 0);
  assert.equal(f.app.scene, null);
  assert.equal(f.app.go, f.go);
});

test('guest awaiting a room does not mistake an existing boot title for cancellation', () => {
  const f = fixture({ mode: 'online', role: 'guest' });
  const title = new f.modules.scenes.TitleScene();
  f.app.scene = title;
  const handle = f.start();
  f.app.tick();
  assert.equal(f.app.scene, title);
  assert.equal(f.events.filter(event => event.type === 'closed').length, 0);
  handle.dispose();
});

test('the locked numeric engine result is accepted after the actual schema2 Board draw/lock contract', () => {
  const require = createRequire(import.meta.url);
  const fighting = require('./fixtures/board-fighting-schema2.js');
  const fighters = require('./fixtures/board-fighting-provider-848.json').fighters;
  assert.equal(fighters.length, 53);
  let game = {
    seed: 'adapter-board-contract', phase: 'main', round: 1, currentPlayerIndex: 0,
    resolutionLock: true, fightingEventSequence: 0,
    players: ['p1', 'p2'].map(id => ({ id, name: id, coins: 200, hp: 100, maxHp: 100,
      location: { kind: 'route', routeId: 'fixture', tileIndex: 0 } })),
    boardData: { seaTiles: [{ id: 'contract-tile', routeId: 'fixture', index: 0 }] }
  };
  const context = { controlledPlayerIds: ['p1', 'p2'], canStart: true, canResume: true, isHost: true, providerAvailable: true,
    fighters, randomInt: secureRandomInt };
  let sequence = 0;
  const send = (type, fields = {}) => {
    const tournament = game.activeFightingTournament;
    const match = tournament && fighting.currentMatch(tournament);
    game = fighting.apply(game, { type, commandId: `cross-contract-${++sequence}`,
      eventId: tournament?.eventId, expectedRevision: tournament?.revision,
      matchId: match?.id, attempt: match?.attempt, ...fields }, context).game;
  };
  send('start', { eventId: fighting.eventIdFor(game, 'contract-tile'), tileId: 'contract-tile', providerVersion: 'test-version', transport: 'local' });
  assert.equal(game.activeFightingTournament.schemaVersion, 2);
  while (game.activeFightingTournament.status === 'drafting') {
    const entry = fighting.draftCurrent(game.activeFightingTournament);
    send('draw', { playerId: entry.playerId });
    send('lock', { playerId: entry.playerId });
  }
  const tournament = game.activeFightingTournament;
  const match = fighting.currentMatch(tournament);
  const p1Character = fighting.draftEntry(tournament, match.p1).character;
  const p2Character = fighting.draftEntry(tournament, match.p2).character;
  const f = fixture({ p1: { playerId: match.p1, controller: 'human', character: p1Character },
    p2: { playerId: match.p2, controller: 'human', character: p2Character } });
  f.modules.characters.t = fighters;
  const handle = f.start();
  assert.ok(f.app.scene instanceof f.modules.scenes.VersusScene);
  const setup = f.app.scene.setup;
  f.app.go(new f.modules.scenes.FightScene(f.app, setup));
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 1));
  const data = f.events.find(event => event.type === 'match-result').data;
  assert.equal(data.winnerSide, 1);
  assert.equal(data.p1Character, p1Character);
  assert.equal(data.p2Character, p2Character);
  for (const playerId of fighting.readyPlayers(game.activeFightingTournament, fighting.currentMatch(game.activeFightingTournament))) send('ready', { playerId });
  send('opened', { playerId: 'p1', nonce: 'contract-native', providerVersion: data.providerVersion });
  send('result', { playerId: 'p1', nonce: 'contract-native', winnerSide: data.winnerSide,
    providerVersion: data.providerVersion, p1Character: data.p1Character, p2Character: data.p2Character, stage: data.stage });
  assert.equal(game.activeFightingTournament.status, 'ranking');
  assert.equal(game.activeFightingTournament.rounds[0].matches[0].result.winnerId, match.p2);
  assert.equal(game.players.find(player => player.id === match.p2).inventory.items.evolution_material_chest, 1);
  assert.equal(game.players.find(player => player.id === match.p2).coins, 200);
  assert.equal(game.players.find(player => player.id === match.p1).coins, 500);
  handle.dispose();
});

// The real owned bootstrap transport and its real initial-ready statement run
// here with the real engine-session module. Scenes remain explicit contract
// doubles; this is not a browser/native/remote-fighting acceptance result.
const bootstrapSource = await readFile(new URL('../public/board-fighting/bootstrap.js', import.meta.url), 'utf8');
function strictBootstrapTransport(request) {
  const events = [];
  let ready = false, started = false, closed = false;
  const fields = {
    ready: ['providerVersion', 'locale'], 'room-created': ['roomCode'],
    'match-started': ['mode', 'p1Character', 'p2Character', 'stage', 'providerVersion'],
    'match-result': ['winnerSide', 'mode', 'p1Character', 'p2Character', 'stage', 'providerVersion'],
    error: ['code', 'message'], closed: ['reason'],
  };
  const host = { postMessage(message) {
    assert.deepEqual(Object.keys(message).sort(), ['data', 'eventId', 'matchId', 'nonce', 'protocol', 'type']);
    for (const key of ['protocol', 'eventId', 'matchId', 'nonce']) assert.equal(message[key], request[key]);
    assert.equal(closed, false, 'native rejects every message after closed');
    assert.ok(fields[message.type], 'native rejects unknown message types');
    assert.deepEqual(Object.keys(message.data).sort(), [...fields[message.type]].sort());
    if (message.type === 'ready') {
      assert.equal(ready, false, 'duplicate-ready'); ready = true;
      assert.equal(message.data.providerVersion, request.providerVersion);
      assert.equal(message.data.locale, 'zh-TW');
    } else if (message.type === 'match-started') {
      assert.equal(ready, true); assert.equal(started, false); started = true;
      assert.equal(message.data.providerVersion, request.providerVersion);
    } else if (message.type === 'match-result') {
      assert.equal(ready, true); assert.equal(started, true);
      assert.ok(Number.isInteger(message.data.winnerSide) && [0, 1, 2].includes(message.data.winnerSide));
      assert.equal(message.data.providerVersion, request.providerVersion);
    } else if (message.type === 'room-created') {
      assert.equal(ready, true); assert.equal(typeof message.data.roomCode, 'string');
    } else if (message.type === 'error') {
      assert.equal(typeof message.data.code, 'string'); assert.equal(typeof message.data.message, 'string');
    } else if (message.type === 'closed') closed = true;
    events.push(structuredClone(message));
  } };
  const declarations = bootstrapSource.match(/^let (?:closed|closedPosted|readyPosted|matchComplete) = false;/gm)?.join('\n');
  const start = bootstrapSource.indexOf('function post(type, data = {}) {');
  const end = bootstrapSource.indexOf('function keyData(', start);
  assert.ok(declarations && start >= 0 && end > start);
  const initialReady = bootstrapSource.match(/post\('ready',\{providerVersion:manifest\.version,locale:'zh-TW'\}\);/)?.[0];
  assert.ok(initialReady, 'exercise the real initialize ready call, not a rewritten equivalent');
  const returnButton = { textContent: '' };
  const phases = [];
  const touchControls = { setPhase: phase => phases.push(phase) };
  const transport = Function('host', 'request', 'returnButton', 'touchControls', `${declarations}\n${bootstrapSource.slice(start, end)}
    return {post, initializeReady() { const manifest = {version:request.providerVersion}; ${initialReady} }};`)(host, request, returnButton, touchControls);
  return { ...transport, events, returnButton, phases };
}

test('bootstrap initial READY plus real CPU engine READY reaches start/result/closed exactly once', () => {
  const f = fixture({ mode: 'cpuVsCpu', p1: { controller: 'cpu', character: 'luffy' }, p2: { controller: 'cpu', character: 'zoro' } });
  const native = strictBootstrapTransport(f.request);
  native.initializeReady();
  const handle = f.start({ post: native.post });
  const setup = f.app.scene.setup;
  f.app.go(new f.modules.scenes.FightScene(f.app, setup));
  f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 1));
  handle.dispose('test-complete');
  assert.deepEqual(native.events.map(event => event.type), ['ready', 'match-started', 'match-result', 'closed']);
  assert.equal(native.events[2].data.winnerSide, 1);
  assert.equal(native.returnButton.textContent, '返回賽程');
  assert.deepEqual(native.phases, ['fight', 'result']);
});

test('local human session and engine-first ordering each deliver a single READY', () => {
  for (const engineFirst of [false, true]) {
    const f = fixture({ p1: { controller: 'human', character: 'luffy' }, p2: { controller: 'human', character: 'zoro' } });
    const native = strictBootstrapTransport(f.request);
    if (!engineFirst) native.initializeReady();
    const handle = f.start({ post: native.post });
    if (engineFirst) native.initializeReady();
    const setup = f.app.scene.setup;
    f.app.go(new f.modules.scenes.FightScene(f.app, setup));
    f.app.go(new f.modules.scenes.ResultsScene(f.app, setup, 2));
    handle.dispose('local-complete');
    assert.deepEqual(native.events.map(event => event.type), ['ready', 'match-started', 'match-result', 'closed']);
    assert.equal(native.events[2].data.winnerSide, 2);
  }
});

test('online host keeps room creation and guest/spectator keep the actual room update path', () => {
  for (const role of ['host', 'guest', 'spectator']) {
    const f = fixture({ mode: 'online', role });
    const native = strictBootstrapTransport(f.request);
    native.initializeReady();
    const handle = f.start({ post: native.post });
    if (role === 'host') {
      f.app.scene.listen({ code: 'ABC234', close() {} });
      assert.equal(native.events[1].type, 'room-created');
      assert.equal(native.events[1].data.roomCode, 'ABC234');
    } else {
      handle.updateRoom({ ...f.request, roomCode: 'ABC234' });
      assert.ok(f.app.scene instanceof f.modules.online.JoinScene);
      assert.equal(f.app.scene.code, 'ABC234');
      assert.equal(f.app.scene.spectate, role === 'spectator');
    }
    handle.dispose('online-complete');
    assert.equal(native.events.filter(event => event.type === 'ready').length, 1);
    assert.equal(native.events.at(-1).type, 'closed');
  }
});

test('a fresh opening document independently posts READY for the same event/match with a new nonce', () => {
  const requests = ['opening-a', 'opening-b'].map(nonce => fixture({ nonce }));
  const all = [];
  for (const f of requests) {
    const native = strictBootstrapTransport(f.request);
    native.initializeReady();
    const handle = f.start({ post: native.post });
    native.post('ready', { providerVersion: 'ignored', locale: 'ignored' });
    handle.dispose('reopen');
    assert.deepEqual(native.events.map(event => event.type), ['ready', 'closed']);
    all.push(native.events[0]);
  }
  assert.deepEqual(all.map(event => event.nonce), ['opening-a', 'opening-b']);
});

test('READY dedupe does not suppress error/result or weaken the existing outgoing field whitelist', () => {
  const f = fixture(), native = strictBootstrapTransport(f.request);
  native.initializeReady();
  native.post('ready', { unexpected: 'ignored' });
  native.post('error', { code: 'TEST', message: 'explicit fixture error', unexpected: 'removed' });
  native.post('match-started', { mode: 'local', p1Character: 'luffy', p2Character: 'zoro', stage: 'marineford', providerVersion: f.request.providerVersion, nonce: 'removed' });
  native.post('match-result', { winnerSide: 0, mode: 'local', p1Character: 'luffy', p2Character: 'zoro', stage: 'marineford', providerVersion: f.request.providerVersion, extra: 'removed' });
  native.post('closed', { reason: 'complete' });
  native.post('closed', { reason: 'duplicate' });
  assert.deepEqual(native.events.map(event => event.type), ['ready', 'error', 'match-started', 'match-result', 'closed']);
  assert.equal(native.events[1].data.message, 'explicit fixture error');
  assert.equal(native.events[3].data.winnerSide, 0);
});

test('party practice opens the original training selector while a tournament keeps its rules', () => {
  const practice = fixture({eventId:'practice:room', mode:'versusCpu'});
  const handle = practice.start();
  assert.equal(practice.app.scene.mode, 'training');
  handle.dispose();
  const tournament = fixture({eventId:'tournament:room', mode:'versusCpu'});
  const active = tournament.start();
  assert.equal(tournament.app.scene.mode, 'versusCpu');
  active.dispose();
});
