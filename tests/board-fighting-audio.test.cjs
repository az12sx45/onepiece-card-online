"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Execute the actual Board bridge and actual BgmManager. Only the native
// transport and audio hardware sink/clock are fixtures. No gameplay result or
// real-device/listening acceptance is claimed by these mixer/lifecycle checks.
const root = path.resolve(__dirname, "..");
const boardSource = fs.readFileSync(path.join(root, "public/js/board_game.js"), "utf8");
const managerSource = fs.readFileSync(path.join(root, "public/js/bgm_manager.js"), "utf8");
const bridgeStart = boardSource.indexOf("  function fightingBridge() {");
const bridgeEnd = boardSource.indexOf("  function fightingIsActive()", bridgeStart);
assert.ok(bridgeStart > 0 && bridgeEnd > bridgeStart, "actual Board bridge/capability function range exists");
const declarations = ["fightingRawBridge", "fightingNormalizedBridge", "fightingNativeReady", "fightingAudioLeases", "fightingNativeProbeAt", "fightingProviderProbeAt"].map(name => {
  const source = boardSource.match(new RegExp("  let " + name + " = [^;]+;"));
  assert.ok(source, "actual private state exists: " + name); return source[0];
}).join("\n");

function harness({ manager = true, enabled = true } = {}) {
  let now = 1_000_000, serial = 0;
  const jobs = new Map(), sinks = [], writes = [];
  const storage = new Map([["board_bgm_enabled", enabled ? "1" : "0"], ["board_bgm_volume", "0.5"]]);
  const enqueue = (callback, delay) => { const id = ++serial; jobs.set(id, { at: now + Math.max(0, Number(delay) || 0), callback }); return id; };
  class AudioSink {
    constructor() { this.volume = 1; this.paused = true; this.readyState = 4; this.duration = 120; this.currentTime = 0; this.src = ""; this.listeners = new Map(); sinks.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {}
    removeAttribute(name) { if (name === "src") this.src = ""; }
    addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
    removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  }
  const window = {
    Audio: AudioSink,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem(key, value) { storage.set(key, value); writes.push([key, value]); } },
    performance: { now: () => now },
    setTimeout: enqueue, clearTimeout: id => jobs.delete(id),
    requestAnimationFrame: callback => enqueue(() => callback(now), 16),
    addEventListener() {},
    chooseBgm: context => ({ id: context.preferredBgmIds[0], filename: context.preferredBgmIds[0] + ".ogg", shouldLoop: true, gainDb: 0 }),
    BOARD_FIGHTING_PROVIDER: { protocol: 1, available: true, version: "owned-provider-build-A" },
  };
  const context = vm.createContext({ window, Date: class extends Date { static now() { return now; } },
    fetch: async () => ({ ok: true, json: async () => window.BOARD_FIGHTING_PROVIDER }) });
  if (manager) vm.runInContext(managerSource, context, { filename: "actual-bgm_manager.js" });
  vm.runInContext(declarations + "\n" + boardSource.slice(bridgeStart, bridgeEnd) +
    "\nglobalThis.probe={get:fightingBridge,refresh:refreshFightingCapability,leaseCount:()=>fightingAudioLeases.size};", context,
    { filename: "actual-Board-fightingBridge-and-refreshFightingCapability.js" });
  const flush = async () => { for (let count = 0; count < 12; count++) await Promise.resolve(); };
  async function advance(ms) {
    const target = now + ms; let iterations = 0;
    for (;;) {
      const next = [...jobs].filter(([, value]) => value.at <= target).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      assert.ok(++iterations < 100_000, "bounded audio clock");
      jobs.delete(next[0]); now = next[1].at; next[1].callback(); await flush();
    }
    now = target; await flush();
  }
  async function play(id, fadeMs = 0) {
    window.BgmManager.unlock();
    window.BgmManager.chooseAndPlay({ phase: "map", musicScope: "audio-test:" + id, preferredBgmIds: [id] }, { transition: "immediate", fadeMs, minHoldMs: 0 });
    await flush(); return sinks.at(-1);
  }
  const native = { protocol: 1, queue: [], opens: [], closes: [], updates: [], nonce: "native-opening-0123456789abcdef",
    available: () => Promise.resolve(true),
    async open(request) { this.opens.push(request); return { opened: true, nonce: this.nonce }; },
    async poll() { return this.queue.splice(0); },
    async close(binding) { this.closes.push(binding); return { closed: true }; },
    async updateRoom(binding) { this.updates.push(binding); return { updated: true }; } };
  window.POFightingBridge = native;
  return { window, manager: window.BgmManager, sinks, writes, storage, native, play, advance, flush,
    bridge: () => context.probe.get(), refresh: () => context.probe.refresh(), leaseCount: () => context.probe.leaseCount() };
}
const request = { protocol: 1, eventId: "audio-event-one", matchId: "audio-match-one", role: "host", mode: "local",
  p1: { playerId: "one", name: "One", controller: "human", character: "luffy" }, p2: { playerId: "two", name: "Two", controller: "human", character: "zoro" }, providerVersion: "owned-provider-build-A" };
const bindingFor = (input, nonce) => ({ eventId: input.eventId, matchId: input.matchId, nonce });
const message = (binding, type = "closed", overrides = {}) => ({ protocol: 1, ...binding, type, data: {}, ...overrides });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, `expected ${actual} near ${expected}`);

test("actual Board opening mutes current and outgoing real-manager voices; close ACK/empty poll keep the focus until exact closed", async () => {
  const h = harness(), old = await h.play("sailing-A"), current = await h.play("sailing-B", 10_000);
  await h.advance(1000);
  assert.ok(old.volume > 0 && current.volume > 0 && !old.paused && !current.paused, "actual manager has overlapping crossfade voices");
  const bridge = h.bridge(), result = await bridge.open(request), binding = bindingFor(request, result.nonce);
  assert.equal(h.native.opens[0], request, "native request passed unchanged");
  near(old.volume, 0); near(current.volume, 0);
  assert.equal(h.manager.status().audioFocusCount, 1); assert.equal(h.leaseCount(), 1);
  await bridge.close(binding); await bridge.poll(binding); await h.advance(200);
  near(old.volume, 0); near(current.volume, 0); assert.equal(h.manager.status().audioFocusCount, 1);
  const closed = message(binding); h.native.queue.push(closed);
  const received = await bridge.poll(binding); assert.equal(received[0], closed, "real terminal message is returned intact");
  assert.equal(h.manager.status().audioFocusCount, 0); assert.equal(h.leaseCount(), 0);
  await h.advance(400); near(current.volume, 0.5); assert.ok(old.volume > 0, "outgoing gain restores while its original fade continues");
  assert.equal(h.manager.status().enabled, true); assert.equal(h.manager.status().volume, 0.5); assert.deepEqual(h.writes, []);
});

test("late results, wrong protocol/event/match/nonce and poll errors cannot release another opening's audio", async () => {
  const h = harness(), sink = await h.play("sailing"); const bridge = h.bridge(), opened = await bridge.open(request), binding = bindingFor(request, opened.nonce);
  for (const ignored of [message(binding, "match-result"), message(binding, "error"), message(binding, "closed", { protocol: 2 }),
    message(binding, "closed", { eventId: "other-event" }), message(binding, "closed", { matchId: "other-match" }), message(binding, "closed", { nonce: "other-nonce-0123456789" })]) {
    h.native.queue.push(ignored); assert.equal((await bridge.poll(binding))[0], ignored); assert.equal(h.leaseCount(), 1); near(sink.volume, 0);
  }
  h.native.queue.push(message(binding));
  await bridge.poll({ ...binding, nonce: "other-nonce-0123456789" });
  assert.equal(h.leaseCount(), 1); near(sink.volume, 0);
  const originalPoll = h.native.poll; h.native.poll = async () => { throw new Error("native-poll-timeout"); };
  await assert.rejects(bridge.poll(binding), /native-poll-timeout/); assert.equal(h.leaseCount(), 1); near(sink.volume, 0); h.native.poll = originalPoll;
  h.native.queue.push(message(binding)); await bridge.poll(binding); await h.advance(400); near(sink.volume, 0.5);
});

test("cached bridge and duplicate ACK/closed are idempotent; a stale closed cannot unmute a newer nonce", async () => {
  const h = harness(), sink = await h.play("sailing"), bridge = h.bridge();
  for (let count = 0; count < 10; count++) assert.equal(h.bridge(), bridge);
  const first = await bridge.open(request), old = bindingFor(request, first.nonce);
  await bridge.open(request); assert.equal(h.manager.status().audioFocusCount, 1); assert.equal(h.leaseCount(), 1);
  h.native.nonce = "native-new-opening-0123456789abcdef";
  const second = await bridge.open(request), current = bindingFor(request, second.nonce);
  assert.equal(h.manager.status().audioFocusCount, 2);
  h.native.queue.push(message(old)); await bridge.poll(current); assert.equal(h.manager.status().audioFocusCount, 2); near(sink.volume, 0);
  h.native.queue.push(message(old)); await bridge.poll(old); assert.equal(h.manager.status().audioFocusCount, 1); near(sink.volume, 0);
  h.native.queue.push(message(old)); await bridge.poll(old); assert.equal(h.manager.status().audioFocusCount, 1);
  h.native.queue.push(message(current), message(current)); await bridge.poll(current); assert.equal(h.manager.status().audioFocusCount, 0);
  await h.advance(400); near(sink.volume, 0.5); assert.equal(h.leaseCount(), 0); assert.deepEqual(h.writes, []);
});

test("releasing fighting keeps another real-manager focus and respects the user's latest enabled/volume preferences", async () => {
  const h = harness(), sink = await h.play("sailing");
  const other = h.manager.acquireAudioFocus("existing-story-focus", { volumeRatio: 0.2, fadeOutMs: 0, fadeInMs: 0 }); near(sink.volume, 0.1);
  const bridge = h.bridge(), opened = await bridge.open(request), binding = bindingFor(request, opened.nonce); near(sink.volume, 0);
  h.manager.setVolume(0.3); await h.advance(200); near(sink.volume, 0);
  h.native.queue.push(message(binding)); await bridge.poll(binding); await h.advance(400);
  assert.equal(h.manager.status().audioFocusCount, 1); near(sink.volume, 0.06);
  assert.equal(h.manager.status().enabled, true); assert.equal(h.manager.status().volume, 0.3);
  assert.deepEqual(h.writes, [["board_bgm_volume", "0.3"]], "only the explicit user setting writes storage");
  other.release(); near(sink.volume, 0.3);
  const next = await bridge.open(request); h.manager.setEnabled(false); await h.advance(600);
  h.native.queue.push(message(bindingFor(request, next.nonce))); await bridge.poll(bindingFor(request, next.nonce)); await h.advance(400);
  assert.equal(h.manager.status().enabled, false); assert.equal(h.manager.status().audioFocusCount, 0); assert.equal(sink.paused, true);
  assert.equal(h.storage.get("board_bgm_enabled"), "0"); assert.equal(h.writes.filter(([key]) => key === "board_bgm_enabled").length, 1);
});

test("failed opens, invalid ACK nonce, optional/malformed audio API and throwing release do not block the native flow", async () => {
  const h = harness(), sink = await h.play("sailing"), bridge = h.bridge();
  h.native.open = async () => ({ opened: false, error: "unavailable" }); assert.equal((await bridge.open(request)).opened, false); near(sink.volume, 0.5); assert.equal(h.leaseCount(), 0);
  for (const nonce of ["short", "invalid/slash-0123456789", " ".repeat(20), "x".repeat(129)]) {
    h.native.open = async () => ({ opened: true, nonce }); await bridge.open(request); assert.equal(h.leaseCount(), 0); near(sink.volume, 0.5);
  }
  h.native.open = async () => { throw new Error("native-open-failed"); }; await assert.rejects(bridge.open(request), /native-open-failed/); assert.equal(h.leaseCount(), 0);
  const noManager = harness({ manager: false }), optional = noManager.bridge(), ack = await optional.open(request), binding = bindingFor(request, ack.nonce);
  await optional.close(binding); noManager.native.queue.push(message(binding)); assert.equal((await optional.poll(binding))[0].type, "closed"); assert.equal(noManager.leaseCount(), 0);
  noManager.window.BgmManager = { acquireAudioFocus() { throw new Error("optional-audio-failed"); } };
  assert.equal((await optional.open(request)).opened, true); assert.equal(noManager.leaseCount(), 0);
  noManager.window.BgmManager = { acquireAudioFocus: () => ({ release() { throw new Error("optional-release-failed"); } }) };
  const throwing = await optional.open(request), terminal = message(bindingFor(request, throwing.nonce)); noManager.native.queue.push(terminal);
  assert.equal((await optional.poll(bindingFor(request, throwing.nonce)))[0], terminal); assert.equal(noManager.leaseCount(), 0);
});

test("audio handoff retains the actual asynchronous availability normalization and live provider getter", async () => {
  const h = harness(), bridge = h.bridge(); assert.equal(bridge.available(), false);
  await h.refresh(); assert.equal(bridge.available(), true); assert.equal(bridge.providerVersion, "owned-provider-build-A");
  h.window.BOARD_FIGHTING_PROVIDER = { protocol: 1, available: true, version: "owned-provider-build-B" };
  assert.equal(h.bridge(), bridge); assert.equal(bridge.providerVersion, "owned-provider-build-B");
  h.window.BOARD_FIGHTING_PROVIDER.available = false; assert.equal(bridge.available(), false); assert.equal(bridge.providerVersion, "");
  const room = { eventId: request.eventId, matchId: request.matchId, nonce: h.native.nonce, roomCode: "engine-room" };
  assert.equal((await bridge.updateRoom(room)).updated, true); assert.equal(h.native.updates[0], room);
});
