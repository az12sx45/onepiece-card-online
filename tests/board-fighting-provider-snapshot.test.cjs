'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const filename = path.join(root, 'server/board-fighting-provider.js');
const source = fs.readFileSync(filename, 'utf8');
const localRequire = createRequire(filename);
const flush = () => new Promise(resolve => setImmediate(resolve));
const pendingValue = { protocol: 1, available: false, code: 'PROVIDER_PENDING', retryAfterMs: 500 };
const plain = value => JSON.parse(JSON.stringify(value));
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function harness(fetchImpl, { realClock = false, realExpress = false } = {}) {
  let now = 100000;
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const context = {
    module: { exports: {} }, __dirname: path.dirname(filename), Buffer, URL,
    AbortSignal, Date: realClock ? Date : Clock, fetch: fetchImpl,
    require(name) {
      if (name === 'express' && !realExpress) return { static() { return function staticFixture() {}; } };
      return localRequire(name);
    }
  };
  // Only the isolated VM gets this state probe. The production source is loaded
  // verbatim, including the real resolver; no API or test hook is exported there.
  vm.runInNewContext(source + '\nmodule.exports.qaState = { seed(value, at) { cache = { value, at }; }, cacheAt() { return cache && cache.at; } };', context, { filename });
  return { api: context.module.exports, setTime(value) { now = value; } };
}
function appFixture() {
  const routes = new Map(), middleware = [];
  return { routes, middleware, use(...args) { middleware.push(args); }, get(route, handler) { routes.set(route, handler); } };
}
function responseFixture() {
  return { headers: {}, statusCode: 200,
    set(name, value) { this.headers[name] = value; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(value) { this.statusCode = value; return this; },
    json(value) { this.body = value; return this; }
  };
}
function installActualAccountRoute(app, getProviderSnapshot, accountDatabaseEnabled) {
  const index = fs.readFileSync(path.join(root, 'server/index.js'), 'utf8');
  const start = index.indexOf('app.get("/api/board-runtime",');
  const end = index.indexOf('\n});', start);
  assert.ok(start >= 0 && end > start, 'the actual account capability route is present');
  vm.runInNewContext(index.slice(start, end + 4), {
    app, getProviderSnapshot, BOARD_DB_PERSISTENCE_ENABLED: accountDatabaseEnabled
  }, { filename: 'actual-board-runtime-route.js' });
}

test('cold snapshots return synchronously and reuse the actual resolver single flight', async () => {
  const gate = deferred(), urls = [];
  const { api } = harness((url, options) => { urls.push(String(url)); assert.equal(options.redirect, 'error'); return gate.promise; });
  assert.deepEqual(plain(api.getProviderSnapshot()), pendingValue);
  assert.equal(typeof api.getProviderSnapshot().then, 'undefined');
  for (let i = 0; i < 30; i++) assert.deepEqual(plain(api.getProviderSnapshot()), pendingValue);
  const direct = api.resolveProvider();
  assert.deepEqual(urls, ['https://www.one-piexel.gg/']);
  gate.reject(new Error('controlled upstream rejection'));
  await assert.rejects(direct, /controlled upstream rejection/);
  await flush();
  assert.deepEqual(plain(api.getProviderSnapshot()), { protocol: 1, available: false, code: 'PROVIDER_UNAVAILABLE', retryAfterMs: 5000 });
  assert.equal(urls.length, 1);
});

test('fresh snapshots preserve the full metadata and original cache timestamp', async () => {
  const gate = deferred(); let calls = 0;
  const { api, setTime } = harness(() => { calls++; return gate.promise; });
  const metadata = { protocol: 1, available: true, version: 'fixture-version', fighters: [{ id: 'luffy' }], modules: { app: 'exact' }, checkedAt: 'unchanged' };
  api.qaState.seed(metadata, 100000);
  for (const time of [100000, 130000, 159999]) {
    setTime(time); assert.equal(api.getProviderSnapshot(), metadata); assert.equal(api.qaState.cacheAt(), 100000);
  }
  assert.equal(await api.resolveProvider(), metadata); assert.equal(calls, 0);
  setTime(160000);
  assert.deepEqual(plain(api.getProviderSnapshot()), pendingValue);
  assert.equal(calls, 1);
  gate.reject(Error('stale refresh failed')); await flush();
  const unavailable = plain(api.getProviderSnapshot());
  assert.equal(unavailable.available, false); assert.equal(unavailable.code, 'PROVIDER_UNAVAILABLE');
  assert.equal(unavailable.version, undefined); assert.equal(api.qaState.cacheAt(), 100000);
});

test('background rejection is caught and cooldown retries once at the exact five-second boundary', async () => {
  const gates = []; let calls = 0;
  const { api, setTime } = harness(() => { calls++; const gate = deferred(); gates.push(gate); return gate.promise; });
  api.getProviderSnapshot(); gates[0].reject(Error('first failure')); await flush();
  for (const [time, retry] of [[100000, 5000], [101234, 3766], [104999, 1]]) {
    setTime(time); assert.deepEqual(plain(api.getProviderSnapshot()), { protocol: 1, available: false, code: 'PROVIDER_UNAVAILABLE', retryAfterMs: retry });
  }
  assert.equal(calls, 1);
  setTime(105000); assert.deepEqual(plain(api.getProviderSnapshot()), pendingValue);
  for (let i = 0; i < 10; i++) api.getProviderSnapshot();
  assert.equal(calls, 2);
  gates[1].reject(Error('second failure')); await flush();
  assert.equal(api.getProviderSnapshot().retryAfterMs, 5000);
});

test('a slow direct resolver and snapshot share pending work; direct rejection is preserved', async () => {
  const gate = deferred(); let calls = 0;
  const { api, setTime } = harness(() => { calls++; return gate.promise; });
  const direct = api.resolveProvider();
  setTime(145000);
  assert.deepEqual(plain(api.getProviderSnapshot()), pendingValue); assert.equal(calls, 1);
  gate.reject(Error('original resolver error'));
  await assert.rejects(direct, /original resolver error/); await flush();
  assert.equal(api.getProviderSnapshot().code, 'PROVIDER_UNAVAILABLE');
});

test('direct resolver callers keep their existing retry and rejection behavior during snapshot cooldown', async () => {
  let calls = 0;
  const { api } = harness(async () => { calls++; throw Error('direct failure'); });
  api.getProviderSnapshot(); await flush();
  assert.equal(api.getProviderSnapshot().code, 'PROVIDER_UNAVAILABLE');
  await assert.rejects(api.resolveProvider(), /direct failure/); assert.equal(calls, 2);
});

test('register prewarms once without waiting; actual account route preserves both account flags', async () => {
  const gate = deferred(); let calls = 0;
  const { api } = harness(() => { calls++; return gate.promise; });
  const app = appFixture();
  assert.equal(api.registerProviderRoutes(app), undefined); assert.equal(calls, 1);
  assert.equal(app.routes.has('/api/board-fighting/provider'), true);
  for (const enabled of [false, true]) {
    installActualAccountRoute(app, api.getProviderSnapshot, enabled);
    const response = responseFixture();
    assert.equal(app.routes.get('/api/board-runtime')({}, response), undefined);
    assert.deepEqual(plain(response.body), { ok: true, accountDatabaseEnabled: enabled, fightingProvider: pendingValue });
    assert.equal(response.headers['Cache-Control'], 'no-store');
  }
  assert.equal(calls, 1); gate.reject(Error('prewarm failure')); await flush();
});

test('existing direct provider API retains its awaited 503/error and anonymous no-store policy', async () => {
  const gate = deferred(); let calls = 0;
  const { api } = harness(() => { calls++; return gate.promise; });
  const app = appFixture(); api.registerProviderRoutes(app);
  const response = responseFixture();
  const direct = app.routes.get('/api/board-fighting/provider')({}, response);
  assert.equal(response.body, undefined); assert.equal(calls, 1);
  gate.reject(Error('upstream fixture failure')); await direct;
  assert.equal(response.statusCode, 503);
  assert.deepEqual(plain(response.body), { protocol: 1, available: false, code: 'PROVIDER_UNAVAILABLE', message: 'upstream fixture failure' });
  assert.equal(response.headers['Access-Control-Allow-Origin'], '*'); assert.equal(response.headers['Cache-Control'], 'no-store');
});

test('HTTP rejection and contract drift remain unavailable, rather than manufacturing usable metadata', async () => {
  for (const reply of [
    { ok: false },
    { ok: true, text: async () => '<script src="/assets/index-fixture.js"></script>' }
  ]) {
    let calls = 0;
    const { api } = harness(async url => {
      calls++; const pathname = new URL(url).pathname;
      if (pathname !== '/' && pathname !== '/assets/index-fixture.js') throw Error('Unexpected URL');
      return pathname === '/' ? reply : { ok: true, text: async () => 'changed upstream interface' };
    });
    api.getProviderSnapshot(); await flush();
    assert.equal(api.getProviderSnapshot().code, 'PROVIDER_UNAVAILABLE');
    assert.equal(api.getProviderSnapshot().available, false);
    assert.equal(calls, reply.ok ? 2 : 1);
  }
});

test('real resolver/cache and HTTP routes accept the exact owned cohort using strictly bounded public-source reads', {
  skip: process.env.BOARD_PROVIDER_LIVE_FIXTURE !== '1' && 'opt in: BOARD_PROVIDER_LIVE_FIXTURE=1 (three public text reads; no engine is executed)',
  timeout: 60000
}, async () => {
  const origin = 'https://www.one-piexel.gg';
  const entry = origin + '/assets/index-BZY8ZNc4.js';
  const characters = origin + '/assets/characters-C7Id31YV.js';
  const expected = new Set([origin + '/', entry, characters]), calls = [];
  const upstream = globalThis.fetch;
  const { api } = harness(async (url, options) => {
    const href = String(url);
    assert.equal(expected.has(href), true, 'unexpected upstream URL is rejected by this fixture');
    assert.equal(options.redirect, 'error');
    const response = await upstream(url, options);
    assert.equal(response.status, 200);
    const text = await response.text();
    calls.push({ url: href, bytes: Buffer.byteLength(text), sha256: createHash('sha256').update(text).digest('hex') });
    return { ok: true, text: async () => text };
  }, { realClock: true, realExpress: true });
  const express = localRequire('express'), app = express();
  api.registerProviderRoutes(app);
  installActualAccountRoute(app, api.getProviderSnapshot, true);
  const server = await new Promise(resolve => { const active = app.listen(0, '127.0.0.1', () => resolve(active)); });
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const metadata = await api.resolveProvider();
    assert.equal(metadata.available, true); assert.equal(metadata.protocol, 1);
    assert.equal(metadata.localeKeys, 953); assert.equal(metadata.fighters.length, 53);
    assert.equal(metadata.entry, entry); assert.equal(metadata.modules.characters, characters);
    assert.equal(metadata.sha256, 'fda4580ee88fae5c3302fe1c93790b4a29ab22fc54b14955840c5c1203217c52');
    assert.equal(calls.find(call => call.url === characters).sha256, JSON.parse(fs.readFileSync(path.join(root, 'public/board-fighting/roster.json'), 'utf8')).source.sha256);
    assert.equal(api.getProviderSnapshot(), metadata);
    const account = await fetch(base + '/api/board-runtime');
    assert.deepEqual(await account.json(), { ok: true, accountDatabaseEnabled: true, fightingProvider: plain(metadata) });
    const provider = await fetch(base + '/api/board-fighting/provider');
    assert.equal(provider.status, 200); assert.deepEqual(await provider.json(), plain(metadata));
    assert.equal(provider.headers.get('access-control-allow-origin'), '*');
    assert.equal(provider.headers.get('cache-control'), 'no-store');
    assert.deepEqual(calls.map(call => call.url), [...expected]);
    console.log('PROVIDER_LIVE_FIXTURE ' + JSON.stringify({ protocol: metadata.protocol, version: metadata.version, viewerBuild: metadata.viewerBuild, localeKeys: metadata.localeKeys, fighters: metadata.fighters.length, calls }));
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
