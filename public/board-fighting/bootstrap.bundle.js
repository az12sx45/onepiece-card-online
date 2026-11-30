(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // public/board-fighting/provider-contract.js
  var require_provider_contract = __commonJS({
    "public/board-fighting/provider-contract.js"(exports, module) {
      "use strict";
      function inspectProviderContract(source) {
        const one = (pattern, label) => {
          const matches = [...source.matchAll(pattern)];
          if (matches.length !== 1) throw new Error(`\u4E0D\u652F\u63F4\u7684\u683C\u9B25\u7248\u672C\uFF1A${label}\u63A5\u9EDE\u5DF2\u8B8A\u66F4`);
          return matches[0];
        };
        const translate = one(/function ([\w$]+)\(e,t\)\{let n=[\w$]+\[e\],r=n\?\.\[[\w$]+\]\?\?n\?\.en\?\?n\?\.fr\?\?e;return t&&\(r=r\.replace\(/g, "\u7FFB\u8B6F");
        const render = one(/function ([\w$]+)\(e,t,n,r,i=\{\}\)\{if\(!t\)return;let a=i\.scale\?\?1,\{canvas:[\w$]+,width:[\w$]+\}=[\w$]+\(t,i\)/g, "\u7E6A\u5B57");
        const width = one(/function ([\w$]+)\(e,t=1,n=!1\)\{return [\w$]+\(\[\.\.\.e\],n\)\.width\*t\}/g, "\u5B57\u5BEC");
        const wrap = one(/function ([\w$]+)\(e,t,n\)\{let r=\[\],i=``;for\(let a of e\.split\(` `\)\)/g, "\u63DB\u884C");
        const locale = one(/function ([\w$]+)\(e\)\{[\w$]+=e,[\w$]+\(e\),typeof document<`u`&&\(document\.documentElement\.lang=e,document\.title=[\w$]+\(`page\.title`\)/g, "\u539F\u59CB\u8A9E\u7CFB");
        const localeBoot = one(/async function [\w$]+\(\)\{await ([\w$]+)\(\),([\w$]+)\(\);let\[\{ROSTER:e\}/g, "\u958B\u6A5F\u8A9E\u7CFB");
        const capture = one(/let ([\w$]+)=new ([\w$]+)\(([\w$]+)\);/g, "\u555F\u52D5");
        const errors = [...source.matchAll(/([\w$]+)\(\)\.catch\(([\w$]+)=>\{/g)].filter((match) => match.index > capture.index);
        if (errors.length !== 1) throw new Error("\u4E0D\u652F\u63F4\u7684\u683C\u9B25\u7248\u672C\uFF1A\u958B\u6A5F\u932F\u8AA4\u63A5\u9EDE\u5DF2\u8B8A\u66F4");
        return {
          translate: translate[1],
          render: render[1],
          width: width[1],
          wrap: wrap[1],
          locale: locale[1],
          localeBoot: { text: `await ${localeBoot[1]}(),${localeBoot[2]}()`, next: localeBoot[2] },
          capture: { text: capture[0], instance: capture[1], constructor: capture[2], canvas: capture[3] },
          bootError: { text: errors[0][0], call: errors[0][1], parameter: errors[0][2] }
        };
      }
      module.exports = { inspectProviderContract };
    }
  });

  // public/board-fighting/patcher.js
  function patchProviderEntry(source, manifest) {
    const names = import_provider_contract.default.inspectProviderContract(source);
    let result = source;
    result = result.replace(names.localeBoot.text, `${names.locale}(\`fr\`),${names.localeBoot.next}()`);
    for (const [role, alias] of [["translate", "Translate"], ["render", "Render"], ["width", "Width"], ["wrap", "Wrap"]]) {
      result = result.replace(`function ${names[role]}(`, `function __poOriginal${alias}(`);
    }
    const capture = names.capture, error = names.bootError;
    result = result.replace(capture.text, capture.text + `globalThis.__PO_ONE_PIEXEL__.captureApp(${capture.instance});`);
    result = result.replace(error.text, `${error.call}().catch(${error.parameter}=>{globalThis.__PO_ONE_PIEXEL__.bootFailed(${error.parameter});`);
    result += `
function ${names.translate}(e,t){return globalThis.__PO_ONE_PIEXEL__.translate(e,t,__poOriginalTranslate)}
`;
    result += `function ${names.render}(e,t,n,r,i={}){return globalThis.__PO_ONE_PIEXEL__.render(__poOriginalRender,e,t,n,r,i)}
`;
    result += `function ${names.width}(e,t=1,n=!1){return globalThis.__PO_ONE_PIEXEL__.width(__poOriginalWidth,e,t,n)}
`;
    result += `function ${names.wrap}(e,t,n){return globalThis.__PO_ONE_PIEXEL__.wrap(__poOriginalWrap,e,t,n)}
`;
    result = result.replace(/(["'`])(\.\/[^"'`\n]+\.js)\1/g, (_, quote, specifier) => quote + new URL(specifier, manifest.entry).href + quote);
    result = result.replace(/import\.meta\.url/g, JSON.stringify(manifest.entry));
    result = result.replace(/import\.meta\.resolve/g, `(specifier=>new URL(specifier,${JSON.stringify(manifest.entry)}).href)`);
    return result;
  }
  async function sha256(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  var import_provider_contract;
  var init_patcher = __esm({
    "public/board-fighting/patcher.js"() {
      import_provider_contract = __toESM(require_provider_contract());
    }
  });

  // public/board-fighting/adapter.js
  function createDisplayAdapter({ locale, display = {}, expectedKeys, onMissing = () => {
  } }) {
    if (Object.keys(locale).length !== expectedKeys) throw new Error("\u7E41\u9AD4\u4E2D\u6587\u8CC7\u6599\u4E0D\u5B8C\u6574");
    const cache = /* @__PURE__ */ new Map();
    const measuring = document.createElement("canvas").getContext("2d");
    const aliases = /* @__PURE__ */ new Map();
    for (const [english, chinese] of Object.entries(display)) {
      aliases.set(english, chinese);
      aliases.set(english.toUpperCase(), chinese);
    }
    const localize = (raw) => {
      const text = String(raw);
      if (aliases.has(text)) return aliases.get(text);
      const arrows = text.match(/^← (.+) →$/);
      if (arrows && aliases.has(arrows[1])) return `\u2190 ${aliases.get(arrows[1])} \u2192`;
      const versus = text.match(/^(.+) VS (.+)$/);
      if (versus && aliases.has(versus[1]) && aliases.has(versus[2])) return `${aliases.get(versus[1])} \u5C0D ${aliases.get(versus[2])}`;
      const player = text.match(/^J([12])( · VOUS)?$/);
      if (player) return `\u73A9\u5BB6${player[1]}${player[2] ? "\u30FB\u4F60" : ""}`;
      return text;
    };
    function measure(text, scale = 1) {
      measuring.font = `700 ${8 * scale}px ${FONT}`;
      return Math.ceil(measuring.measureText(text).width);
    }
    function texture(text, style) {
      const scale = Math.max(0.5, Number(style.scale ?? 1));
      const key = JSON.stringify([text, scale, style.color, style.outline, style.shadow, style.gradient]);
      if (cache.has(key)) {
        const value2 = cache.get(key);
        cache.delete(key);
        cache.set(key, value2);
        return value2;
      }
      const pad = Math.ceil(3 * scale);
      const width = measure(text, scale);
      const canvas = document.createElement("canvas");
      canvas.width = width + pad * 2 + 1;
      canvas.height = Math.ceil(12 * scale + pad * 2);
      const ctx = canvas.getContext("2d");
      ctx.font = `700 ${8 * scale}px ${FONT}`;
      ctx.textBaseline = "top";
      ctx.lineJoin = "round";
      if (style.shadow) {
        ctx.fillStyle = style.shadow;
        ctx.fillText(text, pad + scale, pad + scale);
      }
      if (style.outline) {
        ctx.strokeStyle = style.outline;
        ctx.lineWidth = 2 * scale;
        ctx.strokeText(text, pad, pad);
      }
      if (style.gradient && typeof style.gradient === "string") {
        const gradient = ctx.createLinearGradient(0, pad, 0, pad + 8 * scale);
        gradient.addColorStop(0, style.color ?? "#fff");
        gradient.addColorStop(1, style.gradient);
        ctx.fillStyle = gradient;
      } else ctx.fillStyle = style.color ?? "#fff";
      ctx.fillText(text, pad, pad);
      const value = { canvas, width, pad };
      cache.set(key, value);
      if (cache.size > 600) cache.delete(cache.keys().next().value);
      return value;
    }
    return {
      translate(key, args, original) {
        let text = locale[key];
        if (typeof text !== "string") {
          onMissing(key);
          text = original(key, args);
        }
        if (args) text = text.replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(args, name) ? String(args[name]) : token);
        return text;
      },
      render(original, ctx, raw, x, y, style = {}) {
        if (!raw) return;
        const text = localize(raw);
        if (!CJK.test(text)) return original(ctx, text, x, y, style);
        const value = texture(text, style);
        const left = style.align === "center" ? x - value.width / 2 : style.align === "right" ? x - value.width : x;
        ctx.drawImage(value.canvas, Math.round(left - value.pad), Math.round(y - value.pad));
      },
      width(original, raw, scale = 1, tight = false) {
        const text = localize(raw);
        return CJK.test(text) ? measure(text, scale) : original(text, scale, tight);
      },
      wrap(original, raw, maxWidth, scale = 1) {
        const text = localize(raw);
        if (!CJK.test(text)) return original(text, maxWidth, scale);
        const lines = [];
        for (const paragraph of text.split("\n")) {
          let line = "";
          for (const character of paragraph) {
            if (line && measure(line + character, scale) > maxWidth) {
              lines.push(line.trimEnd());
              line = character.trimStart();
            } else line += character;
          }
          lines.push(line.trimEnd());
        }
        return lines;
      },
      localize,
      clear() {
        cache.clear();
      }
    };
  }
  var CJK, FONT;
  var init_adapter = __esm({
    "public/board-fighting/adapter.js"() {
      CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
      FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
    }
  });

  // public/board-fighting/engine-session.js
  function applyCharacterPresentationTitles(roster) {
    const character = roster.find((entry) => entry.id === "caribou");
    if (!character) return () => {
    };
    let state = presentationTitles.get(character);
    if (state && character.title !== "\u6FD5\u9AEE") throw contractError("ENGINE_CHARACTER_LABEL_CHANGED", "\u539F\u59CB\u89D2\u8272\u7A31\u865F\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
    if (!state) {
      if (character.title === "\u6FD5\u9AEE") return () => {
      };
      const descriptor = Object.getOwnPropertyDescriptor(character, "title");
      if (character.title !== "Coup de Vent" || !descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.writable) {
        throw contractError("ENGINE_CHARACTER_LABEL_CHANGED", "\u539F\u59CB\u89D2\u8272\u7A31\u865F\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
      }
      state = { descriptor, users: 0 };
      character.title = "\u6FD5\u9AEE";
      presentationTitles.set(character, state);
    }
    state.users++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (--state.users === 0) {
        Object.defineProperty(character, "title", state.descriptor);
        presentationTitles.delete(character);
      }
    };
  }
  function contractError(code, message) {
    const error = new Error(message);
    error.code = code;
    return error;
  }
  function isInstance(value, Class) {
    return typeof Class === "function" && value instanceof Class;
  }
  function normalizeRoomCode(value) {
    if (typeof value !== "string") return null;
    const code = value.trim().toUpperCase().replace(/[\s-]/g, "");
    return PRIVATE_ROOM.test(code) && !/^TR\d{4}$/.test(code) ? code : null;
  }
  function originalCharacter(roster, player, fallbackIndex) {
    const preferred = player == null ? void 0 : player.character;
    if (preferred !== void 0) {
      if (typeof preferred !== "string" || !roster.some((character) => character.id === preferred)) {
        throw contractError("UNKNOWN_CHARACTER", "\u9078\u64C7\u7684\u89D2\u8272\u4E0D\u5728\u539F\u59CB\u5F15\u64CE\u540D\u55AE\u4E2D\u3002");
      }
      return preferred;
    }
    return roster[fallbackIndex % roster.length].id;
  }
  function startEngineSession({ app, modules, request, post, signal } = {}) {
    if (!app || typeof app.go !== "function" || typeof app.tick !== "function") {
      throw contractError("ENGINE_APP_UNAVAILABLE", "\u539F\u59CB\u904A\u6232\u5F15\u64CE\u5C1A\u672A\u5B8C\u6210\u555F\u52D5\u3002");
    }
    if (!request || !MODES.has(request.mode) || !ROLES.has(request.role)) {
      throw contractError("INVALID_REQUEST", "\u5C0D\u6230\u6A21\u5F0F\u6216\u53C3\u8207\u8EAB\u5206\u7121\u6548\u3002");
    }
    if (typeof post !== "function") {
      throw contractError("INVALID_CALLBACK", "\u7F3A\u5C11\u5C0D\u6230\u4E8B\u4EF6\u63A5\u6536\u5668\u3002");
    }
    const { scenes, online, characters, app: inputModule } = modules ?? {};
    if (!scenes || REQUIRED_SCENES.some((name) => typeof scenes[name] !== "function")) {
      throw contractError("ENGINE_API_CHANGED", "\u539F\u59CB\u5F15\u64CE\u7684\u5834\u666F\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
    }
    const roster = (characters == null ? void 0 : characters.t) ?? (characters == null ? void 0 : characters.ROSTER);
    if (!Array.isArray(roster) || !roster.length || !roster.every((char) => typeof (char == null ? void 0 : char.id) === "string")) {
      throw contractError("ENGINE_ROSTER_UNAVAILABLE", "\u7121\u6CD5\u53D6\u5F97\u539F\u59CB\u89D2\u8272\u540D\u55AE\u3002");
    }
    if (!request.p1 || !request.p2 || typeof request.providerVersion !== "string" || !request.providerVersion) {
      throw contractError("INVALID_REQUEST", "\u7F3A\u5C11\u73A9\u5BB6\u8CC7\u6599\u6216\u5F15\u64CE\u7248\u672C\u3002");
    }
    if (request.mode !== "online" && request.role !== "host") {
      throw contractError("INVALID_ROLE", "\u672C\u6A5F\u5C0D\u6230\u9808\u7531\u5EFA\u7ACB\u8005\u555F\u52D5\u3002");
    }
    if (request.mode === "online" && ["HostScene", "JoinScene", "OnlineResultsScene", "OnlineSession"].some((name) => typeof (online == null ? void 0 : online[name]) !== "function")) {
      throw contractError("ENGINE_ONLINE_API_CHANGED", "\u539F\u59CB\u5F15\u64CE\u7684\u9023\u7DDA\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
    }
    const requestedCharacters = [
      originalCharacter(roster, request.p1, 0),
      originalCharacter(roster, request.p2, 1)
    ];
    const charactersLocked = [request.p1, request.p2].every((player) => typeof player.character === "string" && player.character.length > 0);
    const reverseSides = request.mode === "versusCpu" && request.p1.controller === "cpu" && request.p2.controller === "human";
    const engineToRequest = reverseSides ? ["p2", "p1"] : ["p1", "p2"];
    const engineCharacters = reverseSides ? [...requestedCharacters].reverse() : requestedCharacters;
    const originalGo = app.go;
    const originalTick = app.tick;
    const ownedScenes = /* @__PURE__ */ new Set();
    const sessions = /* @__PURE__ */ new Set();
    const protectedSessions = /* @__PURE__ */ new WeakSet();
    const rooms = /* @__PURE__ */ new Set();
    const startedScenes = /* @__PURE__ */ new WeakSet();
    const configuredScenes = /* @__PURE__ */ new WeakSet();
    const seenErrors = /* @__PURE__ */ new Set();
    const networkRestorers = [];
    let disposed = false;
    let resultReported = false;
    let currentRoomCode = null;
    let announcedRoomCode = null;
    let networkJoinStarted = false;
    let lastFightSetup = null;
    const identity = {
      eventId: request.eventId,
      matchId: request.matchId,
      nonce: request.nonce
    };
    const emit = (type, data = {}) => {
      if (!disposed) post(type, { ...identity, providerVersion: request.providerVersion, mode: request.mode, ...data });
    };
    const reportError = (code, message) => {
      const key = `${code}:${message}`;
      if (!seenErrors.has(key)) {
        seenErrors.add(key);
        emit("error", { code, message });
      }
    };
    function releaseInputs() {
      var _a;
      const keyCodes = /* @__PURE__ */ new Set();
      for (const bindings of (inputModule == null ? void 0 : inputModule.g) ?? []) {
        for (const values of Object.values(bindings ?? {})) {
          if (Array.isArray(values)) values.forEach((code) => keyCodes.add(code));
        }
      }
      if (typeof window !== "undefined") {
        if (typeof KeyboardEvent === "function") {
          for (const code of keyCodes) window.dispatchEvent(new KeyboardEvent("keyup", { code, bubbles: true }));
        }
        if (typeof Event === "function") window.dispatchEvent(new Event("blur"));
      }
      (_a = inputModule == null ? void 0 : inputModule.n) == null ? void 0 : _a.call(inputModule);
    }
    function dispose(reason = "disposed") {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i;
      if (disposed) return;
      emit("closed", { reason: typeof reason === "string" ? reason : "disposed" });
      disposed = true;
      restorePresentationTitles();
      signal == null ? void 0 : signal.removeEventListener("abort", onAbort);
      releaseInputs();
      for (const scene of ownedScenes) {
        (_b = (_a = scene.abort) == null ? void 0 : _a.abort) == null ? void 0 : _b.call(_a);
        if (isInstance(scene, online == null ? void 0 : online.HostScene) || isInstance(scene, online == null ? void 0 : online.SpectatorHostScene)) (_c = scene.leave) == null ? void 0 : _c.call(scene);
        (_d = scene.onExit) == null ? void 0 : _d.call(scene);
      }
      for (const session of sessions) {
        (_e = session.closeAll) == null ? void 0 : _e.call(session);
        (_f = session.release) == null ? void 0 : _f.call(session);
        (_h = (_g = session.link) == null ? void 0 : _g.close) == null ? void 0 : _h.call(_g);
      }
      for (const room of rooms) (_i = room.close) == null ? void 0 : _i.call(room);
      for (const restore of networkRestorers) restore();
      if (app.go === hookedGo) app.go = originalGo;
      if (app.tick === hookedTick) app.tick = originalTick;
      if (ownedScenes.has(app.scene)) app.scene = null;
      if (ownedScenes.has(app.next)) app.next = null;
    }
    function onAbort() {
      dispose("aborted");
    }
    function setupData(setup) {
      if (!setup || !roster.some((char) => char.id === setup.p1) || !roster.some((char) => char.id === setup.p2)) return null;
      const byRequest = {
        [engineToRequest[0]]: setup.p1,
        [engineToRequest[1]]: setup.p2
      };
      return {
        p1Character: byRequest.p1,
        p2Character: byRequest.p2,
        stage: setup.stage
      };
    }
    function assertLockedSetup(setup) {
      if (charactersLocked && request.role !== "spectator" && (!setup || setup.p1 !== engineCharacters[0] || setup.p2 !== engineCharacters[1])) {
        throw contractError("LOCKED_CHARACTER_MISMATCH", "\u5C0D\u6230\u89D2\u8272\u8207\u5DF2\u9396\u5B9A\u7684\u62BD\u7C64\u7D50\u679C\u4E0D\u7B26\u3002");
      }
    }
    function protectOnlineSession(session) {
      if (!charactersLocked || request.role === "spectator" || protectedSessions.has(session)) return;
      if (session.side !== (request.role === "host" ? 0 : 1)) {
        throw contractError("ENGINE_PLAYER_SIDE_CHANGED", "\u539F\u59CB\u9023\u7DDA\u5EA7\u4F4D\u8207\u672C\u6B21\u73A9\u5BB6\u8EAB\u5206\u4E0D\u7B26\u3002");
      }
      const take = session.take;
      const send = session.send;
      const startSetup = session.startSetup;
      if (typeof take !== "function" || typeof send !== "function" || typeof startSetup !== "function") {
        throw contractError("ENGINE_ONLINE_API_CHANGED", "\u539F\u59CB\u9023\u7DDA\u9078\u89D2\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
      }
      const check = (message, side) => {
        if ((message == null ? void 0 : message.type) === "select" && message.char !== engineCharacters[side]) {
          throw contractError("LOCKED_CHARACTER_MISMATCH", "\u9023\u7DDA\u89D2\u8272\u8207\u5DF2\u9396\u5B9A\u7684\u62BD\u7C64\u7D50\u679C\u4E0D\u7B26\u3002");
        }
        if ((message == null ? void 0 : message.type) === "start") assertLockedSetup(message);
      };
      session.take = function(...args) {
        const messages = take.apply(this, args);
        for (const message of messages) check(message, 1 - this.side);
        return messages;
      };
      session.send = function(message, ...args) {
        check(message, this.side);
        return send.call(this, message, ...args);
      };
      session.startSetup = function(message, ...args) {
        assertLockedSetup(message);
        return startSetup.call(this, message, ...args);
      };
      protectedSessions.add(session);
      networkRestorers.push(() => {
        session.take = take;
        session.send = send;
        session.startSetup = startSetup;
      });
    }
    function started(scene, setup) {
      if (startedScenes.has(scene) || resultReported) return;
      const details = setupData(setup);
      if (!details) return;
      startedScenes.add(scene);
      lastFightSetup = setup;
      emit("match-started", { ...details, roomCode: currentRoomCode, role: request.role });
    }
    function reportResult(winner, setup, details = {}) {
      if (resultReported || winner !== 0 && winner !== 1 && winner !== 2) return;
      const charactersAndStage = setupData(setup);
      if (!charactersAndStage) return;
      resultReported = true;
      releaseInputs();
      emit("match-result", {
        winnerSide: winner === 2 ? 2 : reverseSides ? 1 - winner : winner,
        draw: winner === 2,
        ...charactersAndStage,
        roomCode: currentRoomCode,
        role: request.role,
        ...details
      });
    }
    function rememberRoom(room) {
      if (!room) return;
      rooms.add(room);
      const code = normalizeRoomCode(room.code);
      if (!code) {
        reportError("INVALID_ENGINE_ROOM", "\u539F\u59CB\u5F15\u64CE\u50B3\u56DE\u7684\u79C1\u4EBA\u623F\u9593\u4EE3\u78BC\u7121\u6548\u3002");
        return;
      }
      currentRoomCode = code;
      if (request.role === "host" && announcedRoomCode !== code) {
        announcedRoomCode = code;
        emit("room-created", { roomCode: code });
      }
    }
    function configureScene(scene) {
      var _a, _b, _c;
      if (!scene || configuredScenes.has(scene)) return;
      configuredScenes.add(scene);
      ownedScenes.add(scene);
      if (charactersLocked && request.role !== "spectator" && scene.setup) assertLockedSetup(scene.setup);
      if (isInstance(scene, online == null ? void 0 : online.HostScene)) {
        const listen = scene.listen;
        if (typeof listen !== "function") throw contractError("ENGINE_ONLINE_API_CHANGED", "\u539F\u59CB\u623F\u9593\u5EFA\u7ACB\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
        scene.listen = function(room) {
          var _a2;
          if (disposed) {
            (_a2 = room == null ? void 0 : room.close) == null ? void 0 : _a2.call(room);
            return;
          }
          rememberRoom(room);
          return listen.call(this, room);
        };
      }
      if (request.mode === "cpuVsCpu" && isInstance(scene, scenes.FightScene)) {
        if (!((_a = scene.cpu) == null ? void 0 : _a[1]) || typeof scene.cpu[1].next !== "function") {
          throw contractError("CPU_MODE_UNAVAILABLE", "\u539F\u59CB\u5F15\u64CE\u76EE\u524D\u7121\u6CD5\u5EFA\u7ACB\u96FB\u8166\u63A7\u5236\u5668\u3002");
        }
        const donor = new scenes.FightScene(app, { ...scene.setup, mode: "versusCpu" });
        if (!((_b = donor.cpu) == null ? void 0 : _b[1]) || typeof donor.cpu[1].next !== "function" || donor.cpu[1] === scene.cpu[1]) {
          throw contractError("CPU_MODE_UNAVAILABLE", "\u7121\u6CD5\u53D6\u5F97\u5169\u500B\u7368\u7ACB\u7684\u539F\u59CB\u96FB\u8166\u63A7\u5236\u5668\u3002");
        }
        scene.cpu[0] = donor.cpu[1];
      }
      const session = scene.session;
      if (session && typeof session.take === "function" && session.link) {
        sessions.add(session);
        protectOnlineSession(session);
        if (session.room) rememberRoom(session.room);
        currentRoomCode = normalizeRoomCode(session.code) ?? currentRoomCode;
        if (request.role === "spectator" && isInstance(session, online == null ? void 0 : online.OnlineSession)) {
          throw contractError("SPECTATOR_ROLE_CHANGED", "\u6B64\u5C0D\u6230\u8EAB\u5206\u50C5\u53EF\u89C0\u6230\u3002");
        }
        if (isInstance(scene, online == null ? void 0 : online.OnlineSelectScene)) {
          const preferred = (_c = request[session.side === 0 ? "p1" : "p2"]) == null ? void 0 : _c.character;
          const index = preferred ? roster.findIndex((char) => char.id === preferred) : -1;
          if (index >= 0 && scene.mine) scene.mine.index = index;
          if (charactersLocked && request.role !== "spectator") {
            if (!Array.isArray(scene.cursors) || scene.cursors.length !== 2 || typeof scenes.lockPick !== "function" || typeof scene.announce !== "function" || typeof scene.tick !== "function") {
              throw contractError("ENGINE_ONLINE_API_CHANGED", "\u539F\u59CB\u89D2\u8272\u9396\u5B9A\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
            }
            for (let side = 0; side < 2; side++) scene.cursors[side].index = roster.findIndex((char) => char.id === engineCharacters[side]);
            const lockMine = () => {
              scene.mine.index = roster.findIndex((char) => char.id === engineCharacters[session.side]);
              if (!scene.mine.locked) scenes.lockPick(scene.mine);
            };
            const announce = scene.announce;
            const tick = scene.tick;
            scene.announce = function(...args) {
              lockMine();
              return announce.apply(this, args);
            };
            scene.tick = function() {
              lockMine();
              return tick.call(this, []);
            };
            lockMine();
          }
        }
        if (charactersLocked && request.role !== "spectator" && isInstance(scene, online == null ? void 0 : online.OnlineStageScene)) {
          assertLockedSetup(scene);
          const tick = scene.tick;
          if (typeof tick !== "function") throw contractError("ENGINE_ONLINE_API_CHANGED", "\u539F\u59CB\u5834\u5730\u540C\u6B65\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
          scene.tick = function(events = []) {
            return tick.call(this, events.filter((event) => event.action !== "back"));
          };
        }
      }
    }
    function observeScene(scene) {
      var _a;
      if (!scene || disposed) return;
      const localFight = request.mode !== "online" && isInstance(scene, scenes.FightScene);
      const networkPlayerFight = request.mode === "online" && request.role !== "spectator" && isInstance(scene.session, online == null ? void 0 : online.OnlineSession) && ((_a = scene.rb) == null ? void 0 : _a.state) && scene.setup;
      const observerFight = request.mode === "online" && request.role === "spectator" && scene.session && !isInstance(scene.session, online == null ? void 0 : online.OnlineSession) && scene.session.link && scene.feed && scene.state && scene.setup;
      if (localFight && scene.ready !== false) started(scene, scene.setup);
      if (networkPlayerFight || observerFight) started(scene, scene.setup);
      if (isInstance(scene, scenes.ResultsScene) && request.mode !== "online") {
        reportResult(scene.winner, scene.setup ?? lastFightSetup);
      }
      if (isInstance(scene, online == null ? void 0 : online.OnlineResultsScene) && request.mode === "online" && request.role !== "spectator") {
        reportResult(scene.winner, scene.setup ?? lastFightSetup);
      }
      if (observerFight && scene.state.phase === "matchEnd") {
        reportResult(scene.state.winner, scene.setup, { observed: true });
      }
      if (typeof scene.error === "string" && scene.error) reportError("ENGINE_CONNECTION_ERROR", scene.error);
      if (isInstance(scene, online == null ? void 0 : online.NetNoticeScene) && typeof scene.message === "string") {
        reportError("ENGINE_CONNECTION_CLOSED", scene.message);
      }
      if (!resultReported && ownedScenes.has(scene) && (isInstance(scene, scenes.MainMenuScene) || isInstance(scene, scenes.TitleScene) || isInstance(scene, online == null ? void 0 : online.VersusMenuScene))) {
        dispose("left-match");
      }
    }
    function hookedGo(scene, immediate) {
      if (disposed) return;
      try {
        if (charactersLocked && request.mode !== "online" && isInstance(scene, scenes.SelectScene)) {
          scene = new scenes.VersusScene(app, lockedLocalSetup());
        }
        configureScene(scene);
        observeScene(scene);
        if (disposed) return;
        return originalGo.call(this, scene, immediate);
      } catch (error) {
        reportError(error.code ?? "ENGINE_SCENE_ERROR", error.message ?? "\u539F\u59CB\u5F15\u64CE\u5207\u63DB\u5834\u666F\u5931\u6557\u3002");
        dispose("engine-error");
        throw error;
      }
    }
    function hookedTick(...args) {
      if (disposed) return;
      try {
        const value = originalTick.apply(this, args);
        observeScene(this.current ?? this.scene);
        return value;
      } catch (error) {
        reportError(error.code ?? "ENGINE_RUNTIME_ERROR", error.message ?? "\u539F\u59CB\u5F15\u64CE\u57F7\u884C\u5931\u6557\u3002");
        dispose("engine-error");
        throw error;
      }
    }
    function updateRoom(update) {
      if (disposed || request.mode !== "online" || request.role === "host" || resultReported) return false;
      if (typeof update === "object" && update !== null) {
        if (update.protocol !== request.protocol || update.eventId !== request.eventId || update.matchId !== request.matchId || update.nonce !== request.nonce) return false;
      }
      const code = normalizeRoomCode(typeof update === "string" ? update : update == null ? void 0 : update.roomCode);
      if (!code) {
        reportError("INVALID_ROOM_CODE", "\u79C1\u4EBA\u623F\u9593\u4EE3\u78BC\u7121\u6548\u3002");
        return false;
      }
      if (networkJoinStarted) return code === currentRoomCode;
      currentRoomCode = code;
      networkJoinStarted = true;
      app.go(new online.JoinScene(app, code, true, request.role === "spectator"), true);
      return true;
    }
    const restorePresentationTitles = applyCharacterPresentationTitles(roster);
    app.go = hookedGo;
    app.tick = hookedTick;
    const handle = { updateRoom, releaseInputs, dispose };
    if (signal == null ? void 0 : signal.aborted) {
      dispose("aborted");
      return handle;
    }
    signal == null ? void 0 : signal.addEventListener("abort", onAbort, { once: true });
    function lockedLocalSetup() {
      if (charactersLocked && typeof scenes.p !== "function") {
        throw contractError("ENGINE_API_CHANGED", "\u539F\u59CB\u96A8\u6A5F\u5834\u5730\u4ECB\u9762\u5DF2\u8B8A\u66F4\u3002");
      }
      return {
        mode: request.mode === "local" ? "versus" : "versusCpu",
        p1: engineCharacters[0],
        p2: engineCharacters[1],
        stage: typeof scenes.p === "function" ? scenes.p() : "marineford",
        cpuLevel: 2
      };
    }
    try {
      emit("ready", { role: request.role, waitingForRoom: request.mode === "online" && request.role !== "host" && !request.roomCode });
      if (request.mode === "online") {
        if (request.role === "host") app.go(new online.HostScene(app), true);
        else if (request.roomCode) updateRoom({ ...request, roomCode: request.roomCode });
      } else {
        const mode = request.mode === "local" ? "versus" : "versusCpu";
        const setup = lockedLocalSetup();
        app.go(charactersLocked || request.mode === "cpuVsCpu" ? new scenes.VersusScene(app, setup) : new scenes.SelectScene(app, mode, setup), true);
      }
    } catch (error) {
      reportError(error.code ?? "ENGINE_START_ERROR", error.message ?? "\u7121\u6CD5\u958B\u59CB\u539F\u59CB\u5F15\u64CE\u5C0D\u6230\u3002");
      dispose("engine-error");
      throw error;
    }
    return handle;
  }
  var MODES, ROLES, PRIVATE_ROOM, REQUIRED_SCENES, presentationTitles;
  var init_engine_session = __esm({
    "public/board-fighting/engine-session.js"() {
      MODES = /* @__PURE__ */ new Set(["local", "versusCpu", "cpuVsCpu", "online"]);
      ROLES = /* @__PURE__ */ new Set(["host", "guest", "spectator"]);
      PRIVATE_ROOM = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
      REQUIRED_SCENES = ["SelectScene", "VersusScene", "FightScene", "ResultsScene"];
      presentationTitles = /* @__PURE__ */ new WeakMap();
    }
  });

  // public/board-fighting/bootstrap.js
  var require_bootstrap = __commonJS({
    "public/board-fighting/bootstrap.js"() {
      init_patcher();
      init_adapter();
      init_engine_session();
      var LEGACY_PROVIDER_COMPATIBILITY = Object.freeze({
        version: "one-piexel-zh-v1:fda4580ee88fae5c.74442613.2b07a7a1.4f91e9c7",
        entry: "https://www.one-piexel.gg/assets/index-BZY8ZNc4.js",
        sha256: "fda4580ee88fae5c3302fe1c93790b4a29ab22fc54b14955840c5c1203217c52",
        localeSha256: "74442613cc4353af1f2f16d9ceb3f908b62eebb1da0a2e83e9d1710be15ab624",
        displaySha256: "2b07a7a1cff4527512e20f9bdf10147d272fb7bb5922cbe7fceb4b5176cea8f9",
        displayCanonicalSha256: "960ae68ae9468a013db59429154211142e93accbe8bd39ed1014591f6119f842",
        fightersSha256: "06973b3a36bd5ef8f67ec0234eca438fe3422d6305e2783fe66f73fb7fadbd69",
        modules: Object.freeze({
          app: "https://www.one-piexel.gg/assets/app-cfXt22ev.js",
          scenes: "https://www.one-piexel.gg/assets/scenes-85HxHTV0.js",
          online: "https://www.one-piexel.gg/assets/online-Opln6Pq2.js",
          characters: "https://www.one-piexel.gg/assets/characters-C7Id31YV.js",
          stage: "https://www.one-piexel.gg/assets/stage-vfMnfHIf.js"
        })
      });
      async function resolveProviderIdentity(requested, manifest, data) {
        const hashFields = ["sha256", "localeSha256", "displaySha256", "viewerBuild"];
        if (!manifest || hashFields.some((field) => typeof manifest[field] !== "string" || !/^[a-f0-9]{64}$/.test(manifest[field]))) throw new Error("\u683C\u9B25\u7248\u672C\u8CC7\u6599\u4E0D\u5B8C\u6574\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        const current = `one-piexel-zh-v1:${manifest.sha256.slice(0, 16)}.${manifest.localeSha256.slice(0, 8)}.${manifest.displaySha256.slice(0, 8)}.${manifest.viewerBuild.slice(0, 8)}`;
        if (manifest.version !== current) throw new Error("\u683C\u9B25\u7248\u672C\u8CC7\u6599\u4E0D\u4E00\u81F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        if (requested === void 0 || requested === current) return current;
        const legacy = LEGACY_PROVIDER_COMPATIBILITY;
        const sameSource = requested === legacy.version && manifest.protocol === 1 && manifest.available === true && manifest.entry === legacy.entry && manifest.sha256 === legacy.sha256 && manifest.localeSha256 === legacy.localeSha256 && manifest.displaySha256 === legacy.displaySha256 && manifest.modules && Object.keys(manifest.modules).length === Object.keys(legacy.modules).length && Object.entries(legacy.modules).every(([name, url]) => manifest.modules[name] === url) && Array.isArray(manifest.fighters) && manifest.fighters.length === 53;
        if (!sameSource) throw new Error("\u9019\u4EFD\u820A\u8CFD\u4E8B\u7684\u683C\u9B25\u7248\u672C\u4E0D\u76F8\u5BB9\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u3002");
        const [localeHash, displayHash, fightersHash] = await Promise.all([
          sha256(JSON.stringify(data.locale)),
          sha256(JSON.stringify(data.display)),
          sha256(JSON.stringify(manifest.fighters))
        ]);
        if (localeHash !== legacy.localeSha256 || displayHash !== legacy.displayCanonicalSha256 || fightersHash !== legacy.fightersSha256) throw new Error("\u820A\u8CFD\u4E8B\u7684\u683C\u9B25\u8CC7\u6599\u5DF2\u8B8A\u66F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u3002");
        return requested;
      }
      var status = document.getElementById("status");
      var statusText = document.getElementById("status-text");
      var begin = document.getElementById("begin");
      var returnButton = document.getElementById("return");
      var host = window.POFightingHost;
      var request;
      var session;
      var displayAdapter;
      var started = false;
      var closed = false;
      var closedPosted = false;
      var readyPosted = false;
      var matchComplete = false;
      var releasingInputs = false;
      var abortController = new AbortController();
      var touchControls;
      var pendingRoomCode = null;
      var featureBase = new URL(".", document.currentScript.src);
      var providerEndpoint = new URL("/api/board-fighting/provider", featureBase).href;
      function post(type, data = {}) {
        if (!host || !request) return;
        if (closed && type !== "closed") return;
        if (type === "ready" && readyPosted) return;
        if (type === "ready") readyPosted = true;
        if (type === "closed" && closedPosted) return;
        if (type === "closed") closedPosted = true;
        if (type === "match-started") touchControls == null ? void 0 : touchControls.setPhase("fight");
        if (type === "match-result") {
          matchComplete = true;
          returnButton.textContent = "\u8FD4\u56DE\u8CFD\u7A0B";
          touchControls == null ? void 0 : touchControls.setPhase("result");
        }
        const fields = { ready: ["providerVersion", "locale"], "room-created": ["roomCode"], "match-started": ["mode", "p1Character", "p2Character", "stage", "providerVersion"], "match-result": ["winnerSide", "mode", "p1Character", "p2Character", "stage", "providerVersion"], closed: ["reason"], error: ["code", "message"] };
        if (!fields[type]) return;
        const allowed = {};
        for (const key of fields[type]) if (Object.hasOwn(data, key)) allowed[key] = data[key];
        if (type === "ready") {
          allowed.providerVersion = request.providerVersion;
          allowed.locale = "zh-TW";
        }
        host.postMessage({ protocol: 1, eventId: request.eventId, matchId: request.matchId, nonce: request.nonce, type, data: allowed });
      }
      function keyData(code) {
        return code.startsWith("Key") ? { key: code.slice(3).toLowerCase(), code } : { key: code, code };
      }
      function press(code, down) {
        window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { ...keyData(code), bubbles: true, cancelable: true }));
      }
      function createTouchControls(root) {
        var _a3, _b, _c;
        const pointers = /* @__PURE__ */ new Map();
        const sticks = [];
        const removers = [];
        let disposed = false;
        const on = (target, type, callback, options) => {
          target.addEventListener(type, callback, options);
          removers.push(() => target.removeEventListener(type, callback, options));
        };
        const isHeldByOther = (code, pointerId) => [...pointers.entries()].some(([id, pointer]) => id !== pointerId && pointer.codes.has(code));
        function setCodes(pointerId, codes) {
          const pointer = pointers.get(pointerId);
          if (!pointer) return;
          const previous = pointer.codes;
          pointer.codes = new Set(codes);
          for (const code of previous) if (!pointer.codes.has(code) && !isHeldByOther(code, pointerId)) press(code, false);
          for (const code of pointer.codes) if (!previous.has(code) && !isHeldByOther(code, pointerId)) press(code, true);
        }
        function releasePointer(pointerId) {
          var _a4, _b2;
          const pointer = pointers.get(pointerId);
          if (!pointer) return;
          setCodes(pointerId, []);
          pointers.delete(pointerId);
          const stick = sticks.find((entry) => entry.element === pointer.element);
          if (stick && stick.pointerId === pointerId) {
            stick.pointerId = null;
            stick.thumb.style.transform = "translate(0px, 0px)";
            stick.element.classList.remove("pressed");
          } else if (![...pointers.values()].some((entry) => entry.element === pointer.element)) pointer.element.classList.remove("pressed");
          try {
            if ((_b2 = (_a4 = pointer.element).hasPointerCapture) == null ? void 0 : _b2.call(_a4, pointerId)) pointer.element.releasePointerCapture(pointerId);
          } catch (_) {
          }
        }
        function releaseAll() {
          for (const pointerId of [...pointers.keys()]) releasePointer(pointerId);
        }
        function capture(element, event) {
          const phase = document.body.dataset.fightingPhase;
          if (disposed || root.hidden || phase === "error" || pointers.has(event.pointerId) || event.pointerType === "mouse" && event.button !== 0) return false;
          if (phase === "fight" && element.id === "touch-confirm" || phase === "result" && element.closest("[data-control-side]")) return false;
          event.preventDefault();
          pointers.set(event.pointerId, { element, codes: /* @__PURE__ */ new Set() });
          try {
            element.setPointerCapture(event.pointerId);
          } catch (_) {
          }
          element.classList.add("pressed");
          return true;
        }
        if (((_a3 = host == null ? void 0 : host.request) == null ? void 0 : _a3.mode) === "local") {
          document.body.classList.add("local-touch");
          const second = root.querySelector("[data-control-side]").cloneNode(true);
          second.dataset.controlSide = "p2";
          const stick = second.querySelector("[data-joystick]");
          Object.assign(stick.dataset, { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" });
          stick.setAttribute("aria-label", "\u73A9\u5BB6\u4E8C\u65B9\u5411\u6416\u687F");
          const attacks = ["KeyJ", "KeyK", "KeyL", "KeyU", "KeyI", "KeyO"];
          second.querySelectorAll("[data-code]").forEach((button, index) => button.dataset.code = attacks[index]);
          root.append(second);
        }
        root.querySelectorAll("[data-joystick]").forEach((element) => {
          const stick = { element, thumb: element.querySelector(".joystick-thumb"), pointerId: null };
          sticks.push(stick);
          function move(event) {
            if (stick.pointerId !== event.pointerId) return;
            event.preventDefault();
            const rect = element.getBoundingClientRect();
            const radius = Math.min(rect.width, rect.height) / 2;
            if (!(radius > 0)) {
              releasePointer(event.pointerId);
              return;
            }
            const x = event.clientX - rect.left - rect.width / 2;
            const y = event.clientY - rect.top - rect.height / 2;
            const distance = Math.hypot(x, y);
            const factor = distance > 0 ? Math.min(1, radius * 0.55 / distance) : 0;
            stick.thumb.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
            if (distance <= radius * 0.16) {
              setCodes(event.pointerId, []);
              return;
            }
            const octant = (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;
            const directions = [["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"], ["up"], ["up", "right"]];
            setCodes(event.pointerId, directions[octant].map((direction) => element.dataset[direction]));
          }
          on(element, "pointerdown", (event) => {
            if (stick.pointerId !== null || !capture(element, event)) return;
            stick.pointerId = event.pointerId;
            move(event);
          });
          on(element, "pointermove", move);
          for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(element, type, (event) => releasePointer(event.pointerId));
        });
        root.querySelectorAll("[data-code]").forEach((button) => {
          on(button, "pointerdown", (event) => {
            if (capture(button, event)) setCodes(event.pointerId, [button.dataset.code]);
          });
          for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) on(button, type, (event) => releasePointer(event.pointerId));
        });
        for (const type of ["pointerup", "pointercancel"]) on(window, type, (event) => releasePointer(event.pointerId));
        on(document, "visibilitychange", () => {
          if (document.hidden) releaseInputs();
        });
        function setPhase(phase) {
          releaseAll();
          document.body.dataset.fightingPhase = phase;
        }
        const touch = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
        const playable = ((_b = host == null ? void 0 : host.request) == null ? void 0 : _b.role) !== "spectator" && ((_c = host == null ? void 0 : host.request) == null ? void 0 : _c.mode) !== "cpuVsCpu";
        document.body.classList.toggle("touch-mode", touch);
        root.hidden = !touch || !playable;
        setPhase("menu");
        return { releaseAll, setPhase, dispose() {
          if (disposed) return;
          releaseAll();
          disposed = true;
          removers.forEach((remove) => remove());
        } };
      }
      function fitViewport() {
        const viewport = window.visualViewport;
        const values = { "--viewport-width": `${(viewport == null ? void 0 : viewport.width) || innerWidth}px`, "--viewport-height": `${(viewport == null ? void 0 : viewport.height) || innerHeight}px`, "--viewport-left": `${(viewport == null ? void 0 : viewport.offsetLeft) || 0}px`, "--viewport-top": `${(viewport == null ? void 0 : viewport.offsetTop) || 0}px` };
        for (const [name, value] of Object.entries(values)) if (document.documentElement.style.getPropertyValue(name) !== value) document.documentElement.style.setProperty(name, value);
      }
      function releaseInputs() {
        var _a3;
        if (releasingInputs) return;
        releasingInputs = true;
        try {
          touchControls == null ? void 0 : touchControls.releaseAll();
          (_a3 = session == null ? void 0 : session.releaseInputs) == null ? void 0 : _a3.call(session);
        } finally {
          releasingInputs = false;
        }
      }
      function close(reason = "user") {
        var _a3;
        if (closed) return;
        closed = true;
        releaseInputs();
        (_a3 = session == null ? void 0 : session.dispose) == null ? void 0 : _a3.call(session, reason);
        touchControls == null ? void 0 : touchControls.dispose();
        abortController.abort();
        displayAdapter == null ? void 0 : displayAdapter.clear();
        post("closed", { reason });
      }
      function fail(error) {
        releaseInputs();
        if (touchControls) touchControls.setPhase("error");
        status.hidden = false;
        begin.hidden = true;
        const message = String((error == null ? void 0 : error.message) ?? error);
        console.error("Fighting viewer failed:", message);
        statusText.textContent = /[\u3400-\u9fff]/.test(message) ? message : "\u683C\u9B25\u66AB\u6642\u7121\u6CD5\u8F09\u5165\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u5F8C\u91CD\u8A66\u3002";
        post("error", { code: "ENGINE_START_FAILED", message: statusText.textContent.slice(0, 1024) });
      }
      returnButton.addEventListener("click", () => {
        if (started && !closed && !matchComplete && !window.confirm("\u96E2\u958B\u9019\u5834\u5C0D\u6230\u4E26\u8FD4\u56DE\u822A\u7A0B\uFF1F")) return;
        close("user");
      });
      window.addEventListener("pagehide", () => close("pagehide"));
      window.addEventListener("blur", releaseInputs);
      window.addEventListener("orientationchange", releaseInputs);
      window.addEventListener("resize", () => {
        releaseInputs();
        fitViewport();
      });
      var _a;
      (_a = window.visualViewport) == null ? void 0 : _a.addEventListener("resize", () => {
        releaseInputs();
        fitViewport();
      });
      var _a2;
      (_a2 = window.visualViewport) == null ? void 0 : _a2.addEventListener("scroll", fitViewport);
      window.addEventListener("po-fighting-release-inputs", releaseInputs);
      window.addEventListener("po-fighting-room-update", (event) => {
        var _a3;
        const detail = event.detail;
        if ((detail == null ? void 0 : detail.protocol) !== 1 || detail.eventId !== (request == null ? void 0 : request.eventId) || detail.matchId !== (request == null ? void 0 : request.matchId) || detail.nonce !== (request == null ? void 0 : request.nonce)) return;
        releaseInputs();
        pendingRoomCode = detail.roomCode;
        (_a3 = session == null ? void 0 : session.updateRoom) == null ? void 0 : _a3.call(session, detail.roomCode);
      });
      touchControls = createTouchControls(document.getElementById("touch"));
      fitViewport();
      if (typeof ResizeObserver === "function") {
        const viewportObserver = new ResizeObserver(fitViewport);
        viewportObserver.observe(document.body);
        abortController.signal.addEventListener("abort", () => viewportObserver.disconnect(), { once: true });
      }
      async function initialize() {
        var _a3, _b, _c, _d;
        if (!host || host.protocol !== 1 || typeof host.postMessage !== "function") throw new Error("\u8ACB\u5F9E\u822A\u6D77\u9304\u7684\u683C\u9B25\u4E8B\u4EF6\u9032\u5165\u3002");
        request = host.request;
        if (!request || request.protocol !== 1 || !request.eventId || !request.matchId || !request.nonce) throw new Error("\u5C0D\u6230\u5834\u6B21\u8CC7\u8A0A\u4E0D\u5B8C\u6574\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        document.getElementById("identity").textContent = `${((_a3 = request.p1) == null ? void 0 : _a3.name) ?? "\u73A9\u5BB6\u4E00"}\u3000\u5C0D\u3000${((_b = request.p2) == null ? void 0 : _b.name) ?? "\u73A9\u5BB6\u4E8C"}`;
        const responses = await Promise.allSettled([
          fetch(providerEndpoint, { credentials: "omit", signal: abortController.signal }).then(async (response) => {
            const value = await response.json();
            if (!response.ok || !value.available) throw new Error(value.message ?? "\u683C\u9B25\u7248\u672C\u66AB\u6642\u7121\u6CD5\u8F09\u5165");
            return value;
          }),
          fetch(new URL("./zh-TW.json", featureBase), { credentials: "omit", signal: abortController.signal }).then((response) => {
            if (!response.ok) throw new Error("\u7E41\u4E2D\u8CC7\u6599\u7121\u6CD5\u8F09\u5165");
            return response.json();
          }),
          fetch(new URL("./display.json", featureBase), { credentials: "omit", signal: abortController.signal }).then((response) => {
            if (!response.ok) throw new Error("\u89D2\u8272\u8207\u62DB\u5F0F\u8CC7\u6599\u7121\u6CD5\u8F09\u5165");
            return response.json();
          })
        ]);
        const values = responses.map((result) => {
          if (result.status !== "fulfilled") throw result.reason;
          return result.value;
        });
        const [manifest, locale, display] = values;
        if (manifest.viewerBuild !== "00e41d25e5e907cbc3c41b798442b886300624be4fd880baeeeacb3253c172c1") throw new Error("\u683C\u9B25\u63A5\u5165\u525B\u66F4\u65B0\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u65B0\u9032\u5165\u3002");
        const providerIdentity = await resolveProviderIdentity(request.providerVersion, manifest, { locale, display });
        request = Object.freeze({ ...request, providerVersion: providerIdentity });
        const entryResponse = await fetch(manifest.entry, { credentials: "omit", signal: abortController.signal });
        if (!entryResponse.ok) throw new Error("\u539F\u4F5C\u683C\u9B25\u7A0B\u5F0F\u66AB\u6642\u7121\u6CD5\u8F09\u5165");
        const source = await entryResponse.text();
        if (await sha256(source) !== manifest.sha256) throw new Error("\u539F\u4F5C\u683C\u9B25\u7248\u672C\u5DF2\u8B8A\u66F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        displayAdapter = createDisplayAdapter({ locale, display, expectedKeys: manifest.localeKeys, onMissing: (key) => console.warn("Missing fighting label", key) });
        const nativeFetch = window.fetch.bind(window);
        const ownOrigin = location.origin;
        window.fetch = (input, options = {}) => {
          let value = input;
          if (typeof input === "string" && /^\/(?:api|characters|stages|audio|assets|sprites)\//.test(input)) value = new URL(input, "https://www.one-piexel.gg").href;
          const target = typeof value === "string" ? new URL(value, location.href) : new URL(value.url);
          return nativeFetch(value, target.origin !== ownOrigin ? { ...options, credentials: "omit" } : options);
        };
        const imageSource = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
        const providerImage = (raw) => {
          const text = String(raw);
          if (/^\/?(?:sprites|stages|characters|assets)\//.test(text)) return new URL("/" + text.replace(/^\//, ""), "https://www.one-piexel.gg").href;
          return text;
        };
        Object.defineProperty(HTMLImageElement.prototype, "src", {
          configurable: true,
          enumerable: imageSource.enumerable,
          get() {
            return imageSource.get.call(this);
          },
          set(value) {
            const target = providerImage(value);
            if (target.startsWith("https://www.one-piexel.gg/")) this.crossOrigin = "anonymous";
            imageSource.set.call(this, target);
          }
        });
        const linkHref = Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype, "href");
        Object.defineProperty(HTMLLinkElement.prototype, "href", {
          configurable: true,
          enumerable: linkHref.enumerable,
          get() {
            return linkHref.get.call(this);
          },
          set(value) {
            const target = providerImage(value);
            if (target.startsWith("https://www.one-piexel.gg/")) this.crossOrigin = "anonymous";
            linkHref.set.call(this, target);
          }
        });
        let capturedApp;
        let modulePromise;
        const onApp = async (app) => {
          var _a4;
          if (capturedApp) return;
          capturedApp = app;
          document.documentElement.lang = "zh-Hant";
          try {
            const names = Object.keys(manifest.modules);
            const loaded = await Promise.allSettled(names.map((name) => import(manifest.modules[name])));
            const modules = {};
            loaded.forEach((result, index) => {
              if (result.status !== "fulfilled") throw result.reason;
              modules[names[index]] = result.value;
            });
            const startRequest = { ...request, roomCode: pendingRoomCode ?? request.roomCode };
            session = await startEngineSession({ app, modules, request: startRequest, post, signal: abortController.signal });
            if (pendingRoomCode) (_a4 = session.updateRoom) == null ? void 0 : _a4.call(session, pendingRoomCode);
          } catch (error) {
            fail(error);
          }
        };
        globalThis.__PO_ONE_PIEXEL__ = { ...displayAdapter, captureApp: (app) => {
          queueMicrotask(() => onApp(app));
        }, bootFailed: fail };
        const patched = patchProviderEntry(source, manifest);
        const blobUrl = URL.createObjectURL(new Blob([patched], { type: "application/javascript" }));
        const map = document.createElement("script");
        map.type = "importmap";
        map.textContent = JSON.stringify({ imports: { [manifest.entry]: blobUrl } });
        document.head.append(map);
        const observer = new MutationObserver(() => {
          var _a4;
          return (_a4 = document.getElementById("touch-gate")) == null ? void 0 : _a4.remove();
        });
        observer.observe(document.body, { childList: true });
        abortController.signal.addEventListener("abort", () => {
          observer.disconnect();
          URL.revokeObjectURL(blobUrl);
        }, { once: true });
        post("ready", { providerVersion: manifest.version, locale: "zh-TW" });
        begin.hidden = false;
        statusText.textContent = request.role === "spectator" ? "\u6E96\u5099\u89C0\u770B\u9019\u5834\u683C\u9B25\u8CFD\u3002" : ((_c = request.p1) == null ? void 0 : _c.character) && ((_d = request.p2) == null ? void 0 : _d.character) ? "\u672C\u5834\u4F7F\u7528\u5DF2\u62BD\u4E2D\u4E26\u9396\u5B9A\u7684\u89D2\u8272\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002" : "\u9078\u64C7\u8239\u54E1\u5F8C\u958B\u59CB\u5C0D\u6230\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002";
        begin.addEventListener("click", async () => {
          if (started) return;
          started = true;
          begin.hidden = true;
          status.hidden = true;
          const timer = setTimeout(() => {
            if (!capturedApp && !closed) fail(new Error("\u683C\u9B25\u8F09\u5165\u903E\u6642\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002"));
          }, 45e3);
          abortController.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
          try {
            await import(blobUrl);
          } catch (error) {
            fail(error);
          }
        }, { once: true });
        if (request.mode === "cpuVsCpu") begin.click();
      }
      initialize().catch(fail);
    }
  });
  require_bootstrap();
})();
