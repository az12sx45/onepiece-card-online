// The authorized fixed selfhost848 entry/data fixtures are parsed, not booted.
// URL, exports, text, labels and metadata helpers run offline; no original site.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { build } = require('esbuild');
const providerTools = require('../public/board-fighting/provider-contract');
const { inspectProviderContract } = providerTools;
const builds = ['pinned-selfhost-848'];
const snapshots = new Map();
let patchProviderEntry;
let createDisplayAdapter;

async function loadOwnedModule(relative, bundle = false) {
  let body;
  if (bundle) {
    const result = await build({ entryPoints: [fileURLToPath(new URL(relative, import.meta.url))],
      bundle: true, platform: 'browser', format: 'esm', write: false, logLevel: 'silent' });
    body = result.outputFiles[0].text;
  } else body = await readFile(new URL(relative, import.meta.url), 'utf8');
  body += `\n//# sourceURL=${relative.split('/').at(-1)}-under-test`;
  return import(`data:text/javascript;base64,${Buffer.from(body).toString('base64')}`);
}

function functionAt(text, start) {
  const body = text.indexOf('){', start) + 1;
  assert.ok(start >= 0 && body > start);
  let depth = 0;
  for (let index = body; index < text.length; index++) {
    if (text[index] === '{') depth++;
    if (text[index] === '}' && --depth === 0) return text.slice(start, index + 1);
  }
  throw new Error('Function boundary not found');
}

function textAdapter(locale, operation, display = {}) {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ({ font: '', measureText(text) {
    const size = Number(this.font.match(/([\d.]+)px/)?.[1] ?? 8);
    return { width: [...String(text)].length * size };
  } }) }) };
  try { return operation(createDisplayAdapter({ locale, display, expectedKeys: Object.keys(locale).length })); }
  finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

before(async () => {
  ({ patchProviderEntry } = await loadOwnedModule('../public/board-fighting/patcher.js', true));
  ({ createDisplayAdapter } = await loadOwnedModule('../public/board-fighting/adapter.js'));
  const rawManifest = await readFile(new URL('../config/board-fighting-vendor-manifest.json',import.meta.url));
  const index=JSON.parse(rawManifest),prefix='https://onepiece-card-online.onrender.com/board-fighting/vendor/'+index.pack+'/',engine=providerTools.SELFHOST_ENGINE;
  const entry=prefix+engine.entry.path,manifest={protocol:1,available:true,entry,bytes:engine.entry.bytes,sha256:engine.entry.sha256,modules:Object.fromEntries(Object.entries(engine.modules).map(([k,v])=>[k,prefix+v.path])),selfHost:{schema:1,pack:index.pack,manifest:prefix+'manifest.json',manifestSha256:createHash('sha256').update(rawManifest).digest('hex')}};
  const source=await readFile(new URL('./fixtures/selfhost-entry-848.js',import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(source).digest('hex'),engine.entry.sha256);
  const resources=providerTools.validateSelfHostPack(index,manifest,'https://onepiece-card-online.onrender.com/board-fighting/');
  snapshots.set(builds[0],{entry,source,manifest,resources,names:inspectProviderContract(source),patched:patchProviderEntry(source,manifest,resources)});
});

function availableSnapshot(name) { return snapshots.get(name); }

for (const buildName of builds) {
  test(`${buildName}: patched JavaScript preserves original exports and absolute dependencies`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { entry, source, patched } = snapshot;
    // Parse stdin only. No original game code, browser bootstrap, or assets run.
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '--check'], { input: patched, encoding: 'utf8', timeout: 10000 }));
    const exportsIn = [...source.matchAll(/export\{([^{}]+)\}/g)].map(match => match[1]);
    assert.ok(exportsIn.length > 0);
    assert.deepEqual([...patched.matchAll(/export\{([^{}]+)\}/g)].map(match => match[1]), exportsIn);
    const dependencies = [...new Set([...source.matchAll(/["'`](\.\/[^"'`\n]+\.js)["'`]/g)].map(match => match[1]))];
    assert.ok(dependencies.length >= 10);
    for (const specifier of dependencies) assert.ok(patched.includes(new URL(specifier, entry).href));
    assert.doesNotMatch(patched, /["'`]\.\/[^"'`\n]+\.js["'`]/);
    assert.equal((patched.match(/\.captureApp\(/g) ?? []).length, 1);
  });

  test(`${buildName}: actual Vite resolver handles blob root/relative paths without import.meta.resolve`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { entry, source, patched } = snapshot;
    assert.ok(source.includes('import.meta.resolve'), 'source exercises the actual regression');
    assert.equal(patched.includes('import.meta.resolve'), false);
    assert.equal(patched.includes('import.meta.url'), false);
    const at = patched.indexOf('(specifier=>{let url=');
    assert.ok(at >= 0);
    const helper = functionAt(patched, patched.lastIndexOf('function ', at));
    const resolve = Function('URL', `return (${helper});`)(URL);
    assert.equal(resolve('/assets/app-lbiGHvqq.js'), new URL('./app-lbiGHvqq.js',entry).href);
    assert.equal(resolve('./app-lbiGHvqq.js'), new URL('./app-lbiGHvqq.js',entry).href);
    assert.throws(()=>resolve('/assets/unknown.js'),/Unknown fighting module/);
    assert.equal(resolve(entry), entry);
  });

  test(`${buildName}: capture preserves constructor inputs and the exact application instance`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { names, patched } = snapshot;
    const capture = names.capture;
    const start = patched.indexOf(capture.text);
    assert.ok(start >= 0);
    const injectionEnd = patched.indexOf(';', start + capture.text.length);
    const statements = patched.slice(start, injectionEnd + 1);
    const input = { arbitraryPartialContext: true, nested: { preserved: false } };
    let constructorInput;
    let captured;
    class FixtureApp { constructor(context) { constructorInput = context; } }
    const bridge = { __PO_ONE_PIEXEL__: { captureApp: value => { captured = value; } } };
    const created = Function(capture.constructor, capture.canvas, 'globalThis', `${statements}return ${capture.instance};`)(FixtureApp, input, bridge);
    assert.equal(constructorInput, input);
    assert.equal(captured, created);
    assert.ok(created instanceof FixtureApp);
  });

  test(`${buildName}: translation preserves partial arguments, unknown placeholders, zero and player names`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { source, patched, names } = snapshot;
    const formatterCode = functionAt(source, source.indexOf(`function ${names.translate}(e,t){`));
    const symbols = formatterCode.match(/let n=([\w$]+)\[e\],r=n\?\.\[([\w$]+)\]/);
    assert.ok(symbols);
    const original = Function(symbols[1], symbols[2], `return (${formatterCode});`)({ fallback: { en: 'VALUE {known} {unknown}' } }, 'en');
    const wrapperCode = functionAt(patched, patched.lastIndexOf(`\nfunction ${names.translate}(e,t){`) + 1);
    textAdapter({ partial: '玩家 {pseudo}，分數 {score}，{unknown}' }, adapter => {
      const wrapped = Function('globalThis', '__poOriginalTranslate', `return (${wrapperCode});`)({ __PO_ONE_PIEXEL__: adapter }, original);
      assert.equal(wrapped('partial'), '玩家 {pseudo}，分數 {score}，{unknown}');
      const partial = Object.freeze({ pseudo: 'LUFFY_玩家原名', score: 0 });
      assert.equal(wrapped('partial', partial), '玩家 LUFFY_玩家原名，分數 0，{unknown}');
      assert.equal(wrapped('fallback', { known: 0 }), 'VALUE 0 {unknown}');
      assert.equal(wrapped('not-present'), 'not-present');
      assert.deepEqual(partial, { pseudo: 'LUFFY_玩家原名', score: 0 });
    });
  });

  test(`${buildName}: renderer keeps the original behavior for optional empty inputs`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { source, names } = snapshot;
    const rendererCode = functionAt(source, source.indexOf(`function ${names.render}(e,t,n,r,i={}){`));
    const rasterSymbol = rendererCode.match(/\{canvas:[\w$]+,width:[\w$]+\}=([\w$]+)\(t,i\)/)?.[1];
    assert.ok(rasterSymbol);
    let rasterCalls = 0;
    let drawCalls = 0;
    const original = Function(rasterSymbol, `return (${rendererCode});`)(() => { rasterCalls++; return { canvas: {}, width: 8 }; });
    const context = { drawImage() { drawCalls++; } };
    textAdapter({}, adapter => {
      for (const raw of [undefined, null, '', 0, false]) adapter.render(original, context, raw, 10, 20);
      assert.equal(rasterCalls, 0);
      assert.equal(drawCalls, 0);
      adapter.render(original, context, '0', 10, 20);
      assert.equal(drawCalls, 1, 'string zero remains visible');
    });
  });

  test(`${buildName}: patched wrap hook uses measured Chinese lines and original Latin word wrapping`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { source, patched, names } = snapshot;
    const originalCode = functionAt(source, source.indexOf(`function ${names.wrap}(e,t,n){`));
    const original = Function(names.width, `return (${originalCode});`)(text => [...text].length * 8);
    const wrapperCode = functionAt(patched, patched.lastIndexOf(`\nfunction ${names.wrap}(e,t,n){`) + 1);
    textAdapter({}, adapter => {
      const wrapped = Function('globalThis', '__poOriginalWrap', `return (${wrapperCode});`)({ __PO_ONE_PIEXEL__: adapter }, original);
      assert.deepEqual(original('魯夫索隆娜美', 16, 1), ['魯夫索隆娜美']);
      assert.deepEqual(wrapped('魯夫索隆娜美', 16, 1), ['魯夫', '索隆', '娜美']);
      assert.deepEqual(wrapped('AB CD', 16, 1), ['AB', 'CD']);
    });
  });

  test(`${buildName}: changed semantic shapes and ambiguous bootstrap fail closed`, t => {
    const snapshot = availableSnapshot(buildName, t); if (!snapshot) return;
    const { source, entry, names, manifest, resources } = snapshot;
    assert.throws(() => patchProviderEntry(source.replace('??n?.en??n?.fr??e', '??n?.de??n?.fr??e'), manifest, resources), /翻譯接點/);
    assert.throws(() => patchProviderEntry(source + '\nlet ambiguous=new OriginalApp(context);', manifest, resources), /啟動接點/);
    assert.throws(() => patchProviderEntry(source.replace(names.bootError.text, 'missingBootErrorHook(()=>{'), manifest, resources), /開機錯誤接點/);
    const wrapCode = functionAt(source, source.indexOf(`function ${names.wrap}(e,t,n){`));
    assert.throws(() => patchProviderEntry(source.replace(wrapCode, wrapCode.replace('e.split(` `)', 'e.split(`,`)')), manifest, resources), /換行接點/);
  });
}

test('Chinese wrapping measures per character, respects scale/newlines, and retains Latin fallback', () => {
  textAdapter({}, adapter => {
    const untouched = [];
    const latin = (text, width, scale) => { untouched.push({ text, width, scale }); return ['original-latin-result']; };
    assert.deepEqual(adapter.wrap(latin, '魯夫索隆娜美', 16, 1), ['魯夫', '索隆', '娜美']);
    assert.deepEqual(adapter.wrap(latin, '魯夫索隆', 16, 2), ['魯', '夫', '索', '隆']);
    assert.deepEqual(adapter.wrap(latin, '魯夫\n索隆', 16, 1), ['魯夫', '索隆']);
    assert.deepEqual(adapter.wrap(latin, 'PLAYER_NAME stays intact', 100, 1), ['original-latin-result']);
    assert.deepEqual(untouched, [{ text: 'PLAYER_NAME stays intact', width: 100, scale: 1 }]);
  });
});

test('all 53 audited fighter labels align while the scoped Caribou title leaves Franky and non-label data intact', async () => {
  const roster = JSON.parse(await readFile(new URL('../public/board-fighting/historic-roster.json', import.meta.url), 'utf8'));
  const display = JSON.parse(await readFile(new URL('../public/board-fighting/display.json', import.meta.url), 'utf8'));
  const pack = JSON.parse(await readFile(new URL('../config/board-fighting-vendor-manifest-opfa-mixed114.json', import.meta.url),'utf8'));
  const charModule = pack.files.find(row=>row.path==='assets/characters-C7Id31YV.js');
  assert.equal(roster.source.sha256,charModule.sha256);
  const originalHash='1dccdf808d1eb01e342b454a2bac9f7569816bfc1c42eefe6109b1eeffaa545c';
  const remote=await readFile(new URL('./fixtures/selfhost-characters-848.js',import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(remote).digest('hex'), originalHash, 'unknown provider data requires a fresh audit');
  // Only the current character data module runs in a memory-only metadata VM.
  // No original source, image, simulation, or compiled mirror is written.
  const metadata = remote.replace(/^import\{n as e\}from[^;]+;/, '').replace(/export\{[^}]+\};?$/, ';globalThis.roster=Q;');
  const context = vm.createContext({ e: object => Object.defineProperties({}, Object.fromEntries(Object.entries(object).map(([key, get]) => [key, { get, enumerable: true }]))) });
  vm.runInContext(metadata, context, { timeout: 10000 });
  const original = context.roster;
  assert.equal(original.length, 53); assert.equal(roster.fighters.filter(row=>!row.id.startsWith('opfa-')).length,53); assert.equal(new Set(roster.fighters.map(row => row.id)).size,roster.fighters.length);
  for (const character of original) {
    const local = roster.fighters.find(row => row.id === character.id); assert(local);
    assert.equal(local.originalName, character.name); assert.equal(display[character.name], local.name);
    assert.equal(local.title, character.id === 'caribou' ? '濕髮' : display[character.title]);
  }
  for (const [id, name] of Object.entries({ caribou: '卡里布', shanks: '香克斯', enel: '艾尼路', hody: '霍迪・瓊斯', mihawk: '鷹眼', jinbei: '吉貝爾' })) {
    assert.equal(roster.fighters.find(row => row.id === id).name, name);
  }
  assert.equal(display["Équipage Caribou — à l'assaut !"], '卡里布海賊團・進攻！');
  const cardContext = vm.createContext({ window: {} });
  vm.runInContext(await readFile(new URL('../public/js/board_cards.js', import.meta.url), 'utf8'), cardContext);
  assert.equal(cardContext.window.BoardCards.byId.jinbe.name, '吉貝爾');
  assert.equal(cardContext.window.BoardCards.byId.custom_mp3l85c1.name, '鷹眼');
  assert(cardContext.window.BoardCards.byId.franky.moveSet.some(move => move.name === display['Coup de Vent']));
  assert.equal(display['Coup de Vent'], '風來砲');
  const { applyCharacterPresentationTitles } = await loadOwnedModule('../public/board-fighting/engine-session.js');
  const before = original.map(character => ({ character, descriptors: Object.getOwnPropertyDescriptors(character) }));
  const nonTitleHash = () => createHash('sha256').update(JSON.stringify(original.map(character => Object.fromEntries(Object.entries(character).filter(([key]) => key !== 'title'))))).digest('hex');
  const hashBefore = nonTitleHash(), caribou = original.find(character => character.id === 'caribou'), franky = original.find(character => character.id === 'franky');
  const windKey = Object.keys(franky.moves).find(key => franky.moves[key].name === 'Coup de Vent'), wind = franky.moves[windKey]; assert(wind);
  const restoreFirst = applyCharacterPresentationTitles(original), restoreSecond = applyCharacterPresentationTitles(original);
  assert.equal(caribou.title, '濕髮'); assert.equal(nonTitleHash(), hashBefore);
  for (const [index, row] of before.entries()) {
    assert.equal(original[index], row.character, 'fighter order and original object identity remain unchanged');
    const descriptors = Object.getOwnPropertyDescriptors(row.character);
    assert.deepEqual(Object.keys(descriptors), Object.keys(row.descriptors));
    for (const [key, descriptor] of Object.entries(row.descriptors)) if (row.character !== caribou || key !== 'title') assert.deepEqual(descriptors[key], descriptor);
  }
  assert.equal(franky.moves[windKey], wind); assert.equal(wind.name, 'Coup de Vent');
  textAdapter({}, adapter => { assert.equal(adapter.localize(caribou.title), '濕髮'); assert.equal(adapter.localize(wind.name), '風來砲'); }, display);
  restoreFirst(); restoreFirst(); assert.equal(caribou.title, '濕髮', 'another live presentation still owns the correction');
  restoreSecond(); restoreSecond(); assert.equal(caribou.title, 'Coup de Vent'); assert.equal(nonTitleHash(), hashBefore);
  for (const row of before) assert.deepEqual(Object.getOwnPropertyDescriptors(row.character), row.descriptors);
  const alreadyLocalized = { id: 'caribou', title: '濕髮' };
  applyCharacterPresentationTitles([alreadyLocalized])(); assert.equal(alreadyLocalized.title, '濕髮');
});
