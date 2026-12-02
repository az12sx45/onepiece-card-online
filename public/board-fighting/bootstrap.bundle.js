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

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/signature-effects.js
  function path(c, points, stroke, width = 1, fill = null) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const pt of points.slice(1)) c.lineTo(...pt);
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function arc(c, x, y, rx, ry, start, end, color, width = 1, rotation = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rotation, start, end);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function shard(c, x, y, h, w, lean, base, light) {
    path(c, [[x - w, y], [x + lean, y - h], [x + w, y], [x, y + 2]], null, 1, base);
    path(c, [[x - w, y], [x + lean, y - h], [x, y - 2]], null, 1, light);
  }
  function note(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.67, -0.5, 0, TAU);
    c.fill();
    path(c, [[x + r * 0.8, y], [x + r * 0.8, y - r * 3], [x + r * 2.3, y - r * 2.6]], color, 1.5);
  }
  function bolt(c, x, y, dx, dy, seed) {
    const pts = [[x, y]];
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      pts.push([x + dx * t + Math.cos(seed + i * 4) * 3, y + dy * t + Math.sin(seed + i * 2) * 7]);
    }
    pts.push([x + dx, y + dy]);
    path(c, pts, "#3885d4", 3.3);
    path(c, pts, "#d7ffff", 1.1);
  }
  function finisher(c, id, p, second) {
    const sweep = Math.min(1, p * 1.8), end = second ? 80 : 61;
    switch (id) {
      case "loki": {
        c.save();
        c.translate(16, -43);
        c.rotate(-1.3 + sweep * 1.8);
        path(c, [[0, 0], [32, 0]], "#8a603c", 4);
        path(c, [[27, -11], [39, -14], [47, -8], [46, 9], [34, 12], [27, 7]], "#ffda91", 1.7, "#583934");
        path(c, [[32, -6], [40, 0], [33, 7], [37, 0], [32, -6]], "#ffda91", 1.4);
        c.restore();
        break;
      }
      case "corazon":
        for (let i = 0; i < 6; i++) {
          const angle = i * TAU / 6 + p * 0.25, r = 25 + sweep * 15;
          arc(c, 12 + Math.cos(angle) * sweep * 8, -32 + Math.sin(angle) * sweep * 8, r, r, angle + 0.1, angle + 0.8, "#e7f5ff", 2);
        }
        break;
      case "sabo": {
        const x = 12 + sweep * end, y = -43 + Math.cos(p * TAU) * 10;
        path(c, [[2, -22], [x - 26, y - 2], [x - 24, y - 11], [x - 8, y - 7], [x - 13, y - 20], [x + 1, y - 11], [x + 10, y - 13], [x + 19, y - 5], [x + 7, y - 5], [x + 12, y + 1], [x - 1, y + 5], [x - 15, y + 1]], "#ffb147", 1.4, "#ef6125");
        path(c, [[x, y - 8], [x + 7, y - 7], [x + 2, y - 5]], null, 1, "#fff8bf");
        break;
      }
      case "lucci-cp0":
        for (let i = 0; i < 4; i++) {
          const q = (p * 1.2 + i * 0.21) % 1;
          arc(c, 16 + end * q, -34, 3 + q * 7, 5 + q * 20, -1.6, 1.6, "#ffc6a5", 2.5 - q);
        }
        break;
      case "luffy-newworld":
        for (let i = 0; i < 4; i++) {
          const q = (p + i * 0.23) % 1, x = 16 + end * q;
          path(c, [[x - 16, -26 - i * 4], [x - 4, -30 - i * 4], [x, -39 - i * 4], [x + 7, -37 - i * 4], [x + 11, -31 - i * 4], [x + 6, -26 - i * 4]], "#ff8757", 1.2, "#432339");
        }
        break;
      case "uta":
        for (let i = 0; i < 7; i++) {
          const a = i * TAU / 7 + p * 3;
          note(c, 20 + Math.cos(a) * (15 + 25 * p), -35 + Math.sin(a) * (10 + 19 * p), 2.7, i % 2 ? "#ffd77f" : "#ece1ff");
        }
        break;
      case "carrot":
        arc(c, 12, -52, 14 + 8 * p, 14 + 8 * p, -1.65, 1.9, "#f1fcff", 3);
        bolt(c, 12, -55, 18 + end * sweep, 25, p * 13);
        break;
      case "rocks":
        path(c, [[-12, -6], [16, -32], [9, -27], [29, -47], [26, -55], [end, -76], [39, -47], [43, -49], [14, -23]], "#d598ff", 1.4, "#241b2f");
        path(c, [[5, -65], [25, -40], [21, -45], [43, -22], [end, -7]], "#eed1ff", 1.8);
        break;
      case "yamato":
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6, x = 32, y = -37, len = 10 + 21 * sweep;
          c.save();
          c.translate(x, y);
          c.rotate(a + p * 0.35);
          path(c, [[0, 0], [len, 0]], "#d8ffff", 1.5);
          path(c, [[len * 0.76, -5], [len * 0.55, 0], [len * 0.76, 5]], "#84d9fa", 1);
          c.restore();
        }
        break;
    }
  }
  function drawFighter(c, f, def) {
    var _a;
    const slot = f.move;
    if (!slot || !(slot.startsWith("special") || slot === "airSpecial" || slot.startsWith("ultimate"))) return;
    const move = (_a = def == null ? void 0 : def.moves) == null ? void 0 : _a[slot];
    if (!(move == null ? void 0 : move.durations)) return;
    const durations = move.durations;
    const elapsed = durations.slice(0, f.frame).reduce((a, b) => a + b, 0) + (f.frameT || 0);
    const total = durations.reduce((a, b) => a + b, 0);
    const p = Math.min(1, Math.max(0, (elapsed + 1) / Math.max(1, total)));
    const superMove = slot.startsWith("ultimate"), k = superMove ? 1.24 : 1;
    c.save();
    try {
      c.translate(f.x / 256, 158 - f.y / 256);
      c.scale(f.facing, 1);
      c.globalAlpha *= Math.min(0.9, 0.4 + p * 2, (1 - p) * 3 + 0.12);
      if (slot === "specialU") c.rotate(-0.36);
      else if (slot === "specialD") c.scale(1, 0.72);
      if (superMove) {
        c.scale(1.12, 1.08);
        arc(c, 1, -2, 13 + 25 * p, 3 + 5 * p, 0, TAU, colors[f.char], 1);
      }
      styles[f.char](c, p, k, slot);
      if (superMove) finisher(c, f.char, p, slot === "ultimate2");
    } finally {
      c.restore();
    }
  }
  function paintImpact(c, impact, age) {
    const { id, x, y, facing } = impact, t = age / 13, r = 3 + 19 * t;
    c.save();
    try {
      c.translate(x, y);
      c.scale(facing, 1);
      c.globalAlpha *= 1 - t;
      if (id === "uta") {
        note(c, r * 0.5, -r, 3, "#fff2a7");
        note(c, -r * 0.7, -r * 0.6, 2.5, "#efacf9");
      } else if (id === "corazon") {
        arc(c, 0, 0, r, r, 0, TAU, "#d5edf9", 1.5);
        path(c, [[-r, 0], [r, 0]], "#fff", 1);
      } else if (id === "carrot") {
        for (let i = 0; i < 3; i++) {
          c.rotate(TAU / 3);
          bolt(c, 0, 0, r + 7, 0, age * 0.4 + i);
        }
      } else if (id === "yamato" || id === "loki") {
        for (let i = 0; i < 5; i++) {
          c.rotate(TAU / 5);
          shard(c, 0, -r * 0.5, 6, 2, 2, colors[id], "#fff4ce");
        }
      } else if (id === "sabo") {
        for (let i = 0; i < 6; i++) {
          c.rotate(TAU / 6);
          shard(c, 0, -r * 0.7, 7, 3, 4, "#ff7f35", "#ffe9a6");
        }
      } else if (id === "luffy-newworld") {
        for (let i = 0; i < 2; i++) arc(c, 0, 0, r + i * 3, r * 0.65 + i, 0, TAU, colors[id], 2);
      } else {
        for (let i = -1; i <= 1; i++) path(c, [[-r + i * 4, r * 0.6], [2 + i * 4, -2], [r + i * 4, -r * 0.8]], colors[id], 2);
      }
    } finally {
      c.restore();
    }
  }
  function installSignatureEffects(app, roster) {
    const defs = new Map(roster.map((f) => [f.id, f])), seen = /* @__PURE__ */ new WeakSet();
    function attach(scene) {
      var _a, _b;
      const view = scene == null ? void 0 : scene.view;
      if (!((_a = view == null ? void 0 : view.vfx) == null ? void 0 : _a.draw) || !((_b = view.state) == null ? void 0 : _b.fighters) || seen.has(view)) return;
      seen.add(view);
      const impacts = [], oldDraw = view.vfx.draw, oldHandle = view.handle;
      const play = view.play;
      if (typeof play === "function") view.play = function(...args) {
        const hush = view.state.fighters.some((f) => f.char === "corazon" && f.move === "specialB" && f.frame >= 1 && f.frame <= 3 && Math.abs(view.state.fighters[1 - f.side].x - f.x) < 84 * 256);
        if (!hush) return play.apply(this, args);
      };
      view.handle = function(events) {
        for (const ev of events) {
          if (ev.type !== "hit" || !(ev.damage > 0)) continue;
          const fighter = view.state.fighters[ev.attacker];
          if (!fighter || !styles[fighter.char]) continue;
          const key = ev.move ?? fighter.move;
          if (typeof key !== "string" || !/special|ultimate/i.test(key)) continue;
          impacts.push({ id: fighter.char, x: ev.x / 256, y: 158 - ev.y / 256, facing: fighter.facing, tick: view.state.tick });
          if (impacts.length > 12) impacts.shift();
        }
        return oldHandle.call(this, events);
      };
      view.vfx.draw = function(c) {
        oldDraw.call(this, c);
        for (const f of view.state.fighters) if (styles[f.char]) drawFighter(c, f, defs.get(f.char));
        for (let i = impacts.length - 1; i >= 0; i--) {
          const age = view.state.tick - impacts[i].tick;
          if (age < 0 || age >= 13) impacts.splice(i, 1);
          else paintImpact(c, impacts[i], age);
        }
      };
    }
    app.overlays.push({ tick: attach, draw() {
    } });
    attach(app.current);
  }
  var TAU, colors, styles;
  var init_signature_effects = __esm({
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/signature-effects.js"() {
      TAU = Math.PI * 2;
      colors = {
        loki: "#e6a045",
        corazon: "#99cbeb",
        sabo: "#ff862e",
        "lucci-cp0": "#ff6657",
        "luffy-newworld": "#e94f42",
        uta: "#f29dd8",
        carrot: "#b4f8ff",
        rocks: "#bf82f4",
        yamato: "#89e4ff"
      };
      styles = {
        loki(c, p, k) {
          const r = 17 + 52 * p;
          arc(c, 12, 0, r, r * 0.18, 0, TAU, "#ffc960", 1.7);
          for (let i = 0; i < 4; i++) {
            const t = Math.max(0, p - i * 0.13);
            if (!t) continue;
            shard(c, i * 19 + 16, 0, (12 + 22 * (i === 3)) * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.8) * k, 5, -4, "#75452d", "#ffcd69");
          }
          path(c, [[-7, 1], [13, -2], [25, 1], [33, -3], [52, 0], [r + 12, -2]], "#ffe399", 1.7);
        },
        corazon(c, p) {
          const r = 8 + 44 * p;
          c.setLineDash([8, 3, 1, 4]);
          c.lineDashOffset = -p * 20;
          for (let i = 0; i < 3; i++) arc(c, 9, -31, r * (1 - i * 0.18), r * (1 - i * 0.18), 0.4 + i, TAU + i, "#b5dbf5", 1);
          c.setLineDash([]);
          path(c, [[4 - r, -31], [4 - r * 0.48, -31], [7 - r * 0.3, -36 + 5 * p], [9, -31], [r + 9, -31]], "#fbfaff", 1.6);
        },
        sabo(c, p, k, slot) {
          for (let i = 0; i < 6; i++) {
            const t = (p + i / 6) % 1, x = 8 + (slot === "specialF" ? 111 : 49) * t, y = -29 - 20 * Math.sin(t * Math.PI) + 6 * Math.sin(t * TAU + p * 5);
            const h = (7 + 9 * Math.sin(t * Math.PI)) * k;
            c.beginPath();
            c.moveTo(x - 8, y + 3);
            c.bezierCurveTo(x - 4, y - 2, x - 6, y - h, x + 3, y - h - 5);
            c.quadraticCurveTo(x + 1, y - 5, x + 7, y - 8);
            c.quadraticCurveTo(x + 10, y + 4, x - 8, y + 3);
            c.fillStyle = i % 2 ? "#ff7429" : "#ffb342";
            c.fill();
            path(c, [[x - 3, y + 1], [x + 2, y - h * 0.6], [x + 3, y]], null, 1, "#fff1ad");
          }
        },
        "lucci-cp0"(c, p, k) {
          for (let i = 0; i < 3; i++) {
            const x = 10 + i * 7 + 18 * p, y = -12 - i * 4;
            c.beginPath();
            c.moveTo(x - 9, y + 6);
            c.quadraticCurveTo(x + 22, y - 7, x + 38 * k, y - 45);
            c.quadraticCurveTo(x + 21, y - 13, x - 9, y + 6);
            c.fillStyle = i === 1 ? "#ffe4cb" : "#f88e76";
            c.fill();
          }
        },
        "luffy-newworld"(c, p, k, slot) {
          const x = 14 + Math.sin(p * Math.PI) * (slot === "specialN" ? 116 : 54) * k, y = -34;
          for (let i = 0; i < 3; i++) arc(c, 9 + (x - 9) * i / 3, y, 3 + i, 8 + i, 0, TAU, "#ffd39b", 1.3, -0.15);
          path(c, [[8, y - 2], [x - 8, y - 4], [x - 5, y - 8], [x + 3, y - 9], [x + 9, y - 4], [x + 9, y + 2], [x + 4, y + 6], [x - 5, y + 6], [x - 9, y + 3], [8, y + 2]], "#ff6f4f", 1.5, "#3a2432");
          for (let i = 0; i < 3; i++) path(c, [[x + i * 3 - 4, y - 6], [x + i * 3 - 2, y - 2]], "#ffcab4", 0.9);
        },
        uta(c, p) {
          for (let i = 0; i < 3; i++) {
            const pts = [];
            for (let j = 0; j <= 12; j++) pts.push([j * 4 + 4, -30 + i * 3 + Math.sin(j / 3 + p * TAU) * 5]);
            path(c, pts, "#e7b7ed", 0.8);
          }
          note(c, 12 + p * 38, -35 + Math.sin(p * TAU) * 6, 3, "#ffe8a9");
          note(c, 24 + p * 22, -40, 2, "#e7acfa");
        },
        carrot(c, p, k) {
          bolt(c, -17, -13, 35, -22, p * 6);
          bolt(c, 12, -32, 35 * k, -12, p * 9 + 3);
          if (p > 0.4) bolt(c, 28, -34, 16, 16, p * 7);
        },
        rocks(c, p, k) {
          const x = p * 19;
          path(c, [[x - 9, -3], [x + 19, -29], [x + 12, -27], [x + 44, -58], [x + 37, -55], [x + 64 * k, -70], [x + 32, -42], [x + 37, -44], [x + 10, -18]], "#c68aea", 1.2, "#302138");
          path(c, [[x + 12, -25], [x + 27, -44], [x + 23, -49], [x + 32, -60]], "#ffe2ff", 1);
        },
        yamato(c, p, k) {
          for (let i = 0; i < 5; i++) {
            const t = Math.max(0, Math.min(1, p * 2 - i * 0.22));
            if (t) shard(c, 10 + i * 12, 0, t * (15 + i % 3 * 9) * k, 4 + t, i * 2, "#438eb8", "#cefaff");
          }
          arc(c, 16, -20, 20 + 18 * p, 10 + 13 * p, -1.6, 0.6, "#dcffff", 2, -0.5);
        }
      };
    }
  });

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/provider-contract.js
  var require_provider_contract = __commonJS({
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/provider-contract.js"(exports, module) {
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
      var SELFHOST_ENGINE = Object.freeze({
        entry: { path: "assets/index-DjZZLM9Z.js", bytes: 133031, sha256: "848da602217fcf3637b7ee72ee34b17626348e85a9f362a50145cb605b5609fa" },
        modules: {
          app: { path: "assets/app-lbiGHvqq.js", sha256: "697a90aceb35fcdefe7e2c41e62dc12efd240afca1ca148ce4028e776ceff47c" },
          scenes: { path: "assets/scenes-BzodGL_y.js", sha256: "f550fb4d37df8ddc9058b1c82fd58e3ae0727ac3edd6107c78b1734220026d5d" },
          online: { path: "assets/online-BrwAUqPZ.js", sha256: "277124632cc05fdd9a2cc23bc2dc6461569f5d88cc15e92c0dcaeebb49d710c5" },
          characters: { path: "assets/characters-C7Id31YV.js", sha256: "1dccdf808d1eb01e342b454a2bac9f7569816bfc1c42eefe6109b1eeffaa545c" },
          stage: { path: "assets/stage--hTMkePZ.js", sha256: "14750ef68454854815f66ec850fdb6dc887874e3230984e21e956f67551d5abc" }
        }
      });
      Object.freeze(SELFHOST_ENGINE.entry);
      for (const module2 of Object.values(SELFHOST_ENGINE.modules)) Object.freeze(module2);
      Object.freeze(SELFHOST_ENGINE.modules);
      var QA_EXPANSION = Object.freeze({ "one-piexel-848d-c401417ca10919ff": { "manifest": "3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa", "characters": "477fa682f6c94e8d38d828f88e46e56aa04395838ec33f06e039b24f76bcb4bd" }, "one-piexel-848d-d36b38638733da5a": { "manifest": "6da15cec18be514883433cc28e13a6f7e248852cc4ec2916c502f800f45a547b", "characters": "130c80189c8232371f3f9b555d4055a8eb3de2bc15d45ee5dc76db75a97cfeb7" }, "one-piexel-848d-6945f204695781f6": { "manifest": "6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d", "characters": "7edb9ef01c0bce01797d4f8e8f4fac926834f7fd744df0fae236aff9b160e2eb" }, "one-piexel-848d-05f818462466d60b": { "manifest": "14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4", "characters": "eb4bced410e33c46918207d6503d92a6f4300a2e561f14ab4e1d220fc605e264" } });
      var HASH = /^[a-f0-9]{64}$/;
      var ownKeys = (value, keys) => value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).every((key) => keys.includes(key));
      function selfHostError() {
        throw new Error("\u683C\u9B25\u81EA\u67B6\u8CC7\u6E90\u6E05\u55AE\u4E0D\u4E00\u81F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u3002");
      }
      function validateSelfHostProvider(metadata, featureBase) {
        const base = new URL(featureBase);
        if (base.protocol !== "https:") selfHostError();
        const self = metadata == null ? void 0 : metadata.selfHost;
        if (!ownKeys(self, ["schema", "pack", "manifest", "manifestSha256"]) || self.schema !== 1 || typeof self.pack !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(self.pack) || !HASH.test(self.manifestSha256)) selfHostError();
        const prefix = `${base.origin}/board-fighting/vendor/${self.pack}/`;
        function local(raw, expected, absolute = false) {
          if (typeof raw !== "string" || /[\\%?#\x00-\x20]/.test(raw)) selfHostError();
          if (absolute && !raw.startsWith(base.origin + "/")) selfHostError();
          let url;
          try {
            url = new URL(raw, base);
          } catch {
            selfHostError();
          }
          if (url.origin !== base.origin || url.username || url.password || url.href !== prefix + expected) selfHostError();
          return url.href;
        }
        const manifestUrl = local(self.manifest, "manifest.json");
        if (metadata.protocol !== 1 || metadata.available !== true || metadata.sha256 !== SELFHOST_ENGINE.entry.sha256 || metadata.bytes !== SELFHOST_ENGINE.entry.bytes) selfHostError();
        const entry = local(metadata.entry, SELFHOST_ENGINE.entry.path, true);
        if (!metadata.modules || Object.keys(metadata.modules).length !== 5) selfHostError();
        for (const [name, expected] of Object.entries(SELFHOST_ENGINE.modules)) local(metadata.modules[name], expected.path, true);
        return Object.freeze({ prefix, pack: self.pack, manifestUrl, manifestSha256: self.manifestSha256, entry, origin: base.origin });
      }
      function validateSelfHostPack(pack, metadata, featureBase) {
        const config = validateSelfHostProvider(metadata, featureBase);
        if (!ownKeys(pack, ["schema", "pack", "files"]) || pack.schema !== 1 || pack.pack !== config.pack || !Array.isArray(pack.files) || pack.files.length < 6 || pack.files.length > 4096) selfHostError();
        const files = /* @__PURE__ */ new Map(), folded = /* @__PURE__ */ new Set();
        let previous = "";
        for (const file of pack.files) {
          if (!ownKeys(file, ["path", "bytes", "sha256", "contentType", "version"]) || typeof file.path !== "string" || !/^((assets\/[A-Za-z0-9_.-]+\.(js|png))|((sprites|stages)(\/[A-Za-z0-9_-]+)+\.png)|(audio(\/[A-Za-z0-9_-]+)+\.(ogg|m4a)))$/.test(file.path) || file.path.includes("..") || !Number.isSafeInteger(file.bytes) || file.bytes < 1 || file.bytes > 64 * 1024 * 1024 || !HASH.test(file.sha256) || typeof file.contentType !== "string" || /[\r\n]/.test(file.contentType) || file.contentType.length > 100) selfHostError();
          if (file.version !== void 0 && (typeof file.version !== "string" || !/^[A-Za-z0-9_-]{1,32}$/.test(file.version))) selfHostError();
          if (file.path <= previous) selfHostError();
          previous = file.path;
          if (folded.has(file.path.toLowerCase())) selfHostError();
          folded.add(file.path.toLowerCase());
          files.set(file.path, Object.freeze({ ...file }));
        }
        const expansion = QA_EXPANSION[config.pack];
        if (expansion && config.manifestSha256 !== expansion.manifest) selfHostError();
        const expectedModules = Object.entries(SELFHOST_ENGINE.modules).map(([name, module2]) => expansion && name === "characters" ? { ...module2, sha256: expansion.characters } : module2);
        for (const expected of [SELFHOST_ENGINE.entry, ...expectedModules]) {
          const actual = files.get(expected.path);
          if (!actual || actual.sha256 !== expected.sha256 || expected.bytes !== void 0 && actual.bytes !== expected.bytes) selfHostError();
        }
        function resolve(input) {
          const raw = typeof input === "string" ? input : (input == null ? void 0 : input.url) ?? (input == null ? void 0 : input.href);
          if (typeof raw !== "string" || /[\\\x00-\x20]/.test(raw) || /%/.test(raw) || /(^|\/)\.\.(\/|[?#]|$)/.test(raw)) selfHostError();
          let path2, search = "";
          const url = new URL(raw, config.entry);
          if (url.username || url.password || url.hash) selfHostError();
          if (url.href.startsWith(config.prefix)) {
            path2 = url.pathname.slice(new URL(config.prefix).pathname.length);
            search = url.search;
            if (search) selfHostError();
          } else {
            if (![config.origin, "https://po-fighting.invalid", "https://www.one-piexel.gg"].includes(url.origin)) selfHostError();
            if (/^(sprites|stages|audio|assets)\//.test(raw)) {
              const query = raw.indexOf("?");
              path2 = query < 0 ? raw : raw.slice(0, query);
              search = query < 0 ? "" : raw.slice(query);
            } else {
              path2 = url.pathname.slice(1);
              search = url.search;
            }
          }
          const file = files.get(path2);
          if (!file) selfHostError();
          if (search && search !== `?v=${file.version}`) selfHostError();
          return Object.freeze({ url: config.prefix + path2, file });
        }
        return Object.freeze({ ...config, resolve, files });
      }
      module.exports = { inspectProviderContract, validateSelfHostProvider, validateSelfHostPack, SELFHOST_ENGINE };
    }
  });

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/patcher.js
  function patchProviderEntry(source, manifest, resources) {
    if (!resources || resources.entry !== manifest.entry || typeof resources.resolve !== "function") throw new Error("\u683C\u9B25\u81EA\u67B6\u6A21\u7D44\u6E05\u55AE\u5C1A\u672A\u6838\u5C0D\u3002");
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
    result = result.replace(/(["'`])(\.\/[^"'`\n]+\.js)\1/g, (_, quote, specifier) => {
      const resolved = resources.resolve(new URL(specifier, manifest.entry).href);
      if (!resolved.file.path.endsWith(".js")) throw new Error("\u683C\u9B25\u6A21\u7D44\u8DEF\u5F91\u4E0D\u6B63\u78BA\u3002");
      return quote + resolved.url + quote;
    });
    result = result.replace(/import\.meta\.url/g, JSON.stringify(manifest.entry));
    const modules = [...resources.files.values()].filter((file) => file.path.endsWith(".js")).map((file) => resources.prefix + file.path);
    result = result.replace(/import\.meta\.resolve/g, `(specifier=>{let url=new URL(specifier,${JSON.stringify(manifest.entry)}).href;if(!${JSON.stringify(modules)}.includes(url)&&typeof specifier==='string'&&specifier.startsWith('/assets/'))url=${JSON.stringify(resources.prefix)}+specifier.slice(1);if(!${JSON.stringify(modules)}.includes(url))throw Error('Unknown fighting module');return url})`);
    return result;
  }
  async function sha256(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  var import_provider_contract;
  var init_patcher = __esm({
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/patcher.js"() {
      import_provider_contract = __toESM(require_provider_contract());
    }
  });

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/adapter.js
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
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/adapter.js"() {
      CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
      FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
    }
  });

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/engine-session.js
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
        const practice = request.mode === "versusCpu" && !charactersLocked && request.eventId.startsWith("practice:");
        const mode = practice ? "training" : request.mode === "local" ? "versus" : "versusCpu";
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
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/engine-session.js"() {
      MODES = /* @__PURE__ */ new Set(["local", "versusCpu", "cpuVsCpu", "online"]);
      ROLES = /* @__PURE__ */ new Set(["host", "guest", "spectator"]);
      PRIVATE_ROOM = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
      REQUIRED_SCENES = ["SelectScene", "VersusScene", "FightScene", "ResultsScene"];
      presentationTitles = /* @__PURE__ */ new WeakMap();
    }
  });

  // D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/bootstrap.js
  var require_bootstrap = __commonJS({
    "D:/Codex_QA/board-foxy-signature-effects-20261202/candidate/public/board-fighting/bootstrap.js"() {
      init_signature_effects();
      init_patcher();
      init_adapter();
      init_engine_session();
      var import_provider_contract2 = __toESM(require_provider_contract());
      function radarMarkup(values, ranges) {
        const labels = ["\u9AD4\u529B", "\u8F15\u64CA\u9996\u6BB5", "\u6B65\u901F", "\u885D\u523A", "\u9000\u901F", "\u8D77\u8DF3"];
        const ratios = values.map((v, i) => (v - ranges[i][0]) / (ranges[i][1] - ranges[i][0] || 1));
        const point = (i, r) => {
          const angle = Math.PI * (i / 3 - 0.5);
          return [(110 + 44 * r * Math.cos(angle)).toFixed(2), (69 + 44 * r * Math.sin(angle)).toFixed(2)].join(",");
        };
        const polygon = (radii) => radii.map((r, i) => point(i, r)).join(" ");
        const rings = [0.25, 0.5, 0.75, 1].map((r) => `<polygon points="${polygon(ratios.map(() => r))}" fill="none" stroke="#52677c" stroke-width=".8"/>`).join("");
        const axes = ratios.map((_, i) => `<path d="M110 69 L${point(i, 1)}" stroke="#53687b" stroke-width=".8"/>`).join("");
        const dots = ratios.map((r, i) => {
          const [x, y] = point(i, r).split(",");
          return `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffe2a4"/>`;
        }).join("");
        const anchors = [[110, 12, "middle"], [160, 39, "start"], [160, 94, "start"], [110, 131, "middle"], [60, 94, "end"], [60, 39, "end"]];
        const captions = anchors.map(([x, y, align], i) => `<text x="${x}" y="${y}" text-anchor="${align}" fill="#dce8ee" font-size="12">${labels[i]} <tspan fill="#ffda91" font-weight="800">${values[i]}</tspan></text>`).join("");
        const desc = labels.map((label, i) => label + " " + values[i]).join("\uFF0C");
        return `<div class="fighter-attributes" data-values="${values.join(",")}" data-ratios="${ratios.join(",")}"><svg viewBox="-8 0 236 140" role="img" aria-label="${desc}\u3002\u5404\u8EF8\u4F9D\u672C\u671F\u89D2\u8272\u540C\u9805\u6700\u4F4E\u81F3\u6700\u9AD8\u7E6A\u88FD\u3002"><title>${desc}</title>${rings}${axes}<polygon class="radar-value" points="${polygon(ratios)}" fill="#45c2ba" fill-opacity=".52" stroke="#83e2cf" stroke-width="2"/>${dots}${captions}</svg></div>`;
      }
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
      var SELFHOST_PROVIDER_ALIASES = Object.freeze([
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.cd2f47ad",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.c4bdfba6",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.a9f09749",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.3a61b5aa",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.6a95dc6b",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.0db81853",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.a80ddcfc",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.b7773e33",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.02487123",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.46c74bc0",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.00e41d25",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.24eb10ff",
        "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.ca95da80"
      ]);
      async function resolveProviderIdentity(requested, manifest, data) {
        var _a3;
        const hashFields = ["sha256", "localeSha256", "displaySha256", "viewerBuild"];
        if (!manifest || hashFields.some((field) => typeof manifest[field] !== "string" || !/^[a-f0-9]{64}$/.test(manifest[field]))) throw new Error("\u683C\u9B25\u7248\u672C\u8CC7\u6599\u4E0D\u5B8C\u6574\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        const current = `one-piexel-zh-v1:${manifest.sha256.slice(0, 16)}.${manifest.localeSha256.slice(0, 8)}.${manifest.displaySha256.slice(0, 8)}.${manifest.viewerBuild.slice(0, 8)}`;
        if (manifest.version !== current) throw new Error("\u683C\u9B25\u7248\u672C\u8CC7\u6599\u4E0D\u4E00\u81F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        if (requested === void 0 || requested === current) return current;
        if (SELFHOST_PROVIDER_ALIASES.includes(requested) && ((_a3 = manifest.selfHost) == null ? void 0 : _a3.schema) === 1 && manifest.sha256 === import_provider_contract2.default.SELFHOST_ENGINE.entry.sha256 && manifest.localeSha256 === LEGACY_PROVIDER_COMPATIBILITY.localeSha256 && manifest.displaySha256 === LEGACY_PROVIDER_COMPATIBILITY.displaySha256) {
          const [localeHash2, displayHash2, fightersHash2] = await Promise.all([
            sha256(JSON.stringify(data.locale)),
            sha256(JSON.stringify(data.display)),
            sha256(JSON.stringify(manifest.fighters))
          ]);
          if (localeHash2 === LEGACY_PROVIDER_COMPATIBILITY.localeSha256 && displayHash2 === LEGACY_PROVIDER_COMPATIBILITY.displayCanonicalSha256 && fightersHash2 === LEGACY_PROVIDER_COMPATIBILITY.fightersSha256) return requested;
          throw new Error("\u820A\u8CFD\u4E8B\u7684\u683C\u9B25\u8CC7\u6599\u5DF2\u8B8A\u66F4\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u3002");
        }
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
      async function verifySelfHostCode(resources, rawFetch, signal) {
        const files = [...resources.files.values()].filter((file) => file.path.endsWith(".js"));
        const code = /* @__PURE__ */ new Map();
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(4, files.length) }, async () => {
          while (next < files.length) {
            const file = files[next++], url = resources.prefix + file.path;
            const response = await rawFetch(url, { credentials: "omit", redirect: "error", cache: "force-cache", signal });
            if (!response.ok) throw new Error("\u683C\u9B25\u6A21\u7D44\u7121\u6CD5\u8F09\u5165\u3002");
            const text = await response.text();
            if (new TextEncoder().encode(text).length !== file.bytes || await sha256(text) !== file.sha256) throw new Error("\u683C\u9B25\u6A21\u7D44\u9A57\u8B49\u5931\u6557\u3002");
            code.set(url, text);
          }
        }));
        return code;
      }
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
      function installSelfHostResourceMapping(resources, signal, rawFetch) {
        var _a3, _b, _c, _d, _e, _f, _g;
        let disposed = Boolean(signal == null ? void 0 : signal.aborted);
        const sourceOrigins = [resources.origin, "https://po-fighting.invalid", "https://www.one-piexel.gg"];
        const fail2 = () => {
          throw new TypeError("\u533F\u540D\u683C\u9B25\u7121\u6CD5\u4F7F\u7528\u9019\u9805\u7DB2\u8DEF\u8CC7\u6E90\u3002");
        };
        const parse = (raw) => {
          const text = typeof raw === "string" ? raw : (raw == null ? void 0 : raw.url) ?? (raw == null ? void 0 : raw.href);
          if (typeof text !== "string" || /[\\\x00-\x20]/.test(text)) return fail2();
          const url = new URL(text, resources.entry);
          if (url.username || url.password || url.hash) return fail2();
          return url;
        };
        const broker = (url, websocket = false) => {
          if (url.origin !== (websocket ? "wss://0.peerjs.com" : "https://0.peerjs.com")) return false;
          if (websocket ? url.pathname !== "/peerjs" : !/^\/peerjs\/(?:id|peers)$/.test(url.pathname)) return false;
          const allowed = websocket ? ["key", "id", "token", "version"] : ["ts", "version"];
          const entries = [...url.searchParams];
          return new Set(entries.map(([key]) => key)).size === entries.length && entries.every(([key, value]) => allowed.includes(key) && /^[A-Za-z0-9_.:-]{1,256}$/.test(value));
        };
        const integrity = (file) => "sha256-" + btoa(String.fromCharCode(...file.sha256.match(/../g).map((x) => parseInt(x, 16))));
        const anonymous = (status2, code, extra = {}) => new Response(JSON.stringify({ ok: false, authenticated: false, user: null, code, ...extra }), { status: status2, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
        window.fetch = (input, options = {}) => {
          if (disposed) return Promise.reject(new TypeError("\u683C\u9B25\u9801\u9762\u5DF2\u95DC\u9589\u3002"));
          let url, method;
          try {
            url = parse(input);
            method = String(options.method ?? (input == null ? void 0 : input.method) ?? "GET").toUpperCase();
          } catch (error) {
            return Promise.reject(error);
          }
          if (!["GET", "HEAD"].includes(method)) return Promise.resolve(anonymous(403, "ANONYMOUS_FIGHTING_ONLY"));
          const clean = { ...options, method, headers: void 0, body: void 0, credentials: "omit", redirect: "error", mode: "cors", referrerPolicy: "no-referrer", signal: options.signal ?? (input == null ? void 0 : input.signal) ?? signal };
          if (broker(url)) return rawFetch(url.href, clean);
          if (sourceOrigins.includes(url.origin) && url.pathname.startsWith("/api/")) {
            if (url.search) return Promise.resolve(anonymous(403, "ANONYMOUS_FIGHTING_ONLY"));
            if (url.pathname === "/api/ice") return rawFetch(resources.origin + "/board-fighting/ice", clean);
            if (url.pathname === "/api/country") return Promise.resolve(new Response(JSON.stringify({ country: "FR", countryCode: "FR" }), { status: 200, headers: { "Content-Type": "application/json" } }));
            return Promise.resolve(anonymous(401, "ANONYMOUS_FIGHTING_ONLY"));
          }
          try {
            const target = resources.resolve(input);
            return rawFetch(target.url, { ...clean, integrity: integrity(target.file) });
          } catch (error) {
            return Promise.reject(error);
          }
        };
        function mappedProperty(Prototype, name, extension) {
          if (!Prototype) return;
          const descriptor = Object.getOwnPropertyDescriptor(Prototype, name);
          if (!(descriptor == null ? void 0 : descriptor.set) || !descriptor.configurable) return;
          Object.defineProperty(Prototype, name, { ...descriptor, set(value) {
            if (!value) {
              this.removeAttribute(name);
              return;
            }
            try {
              if (disposed) return fail2();
              const target = resources.resolve(String(value));
              if (!extension.test(target.file.path)) return fail2();
              if ("crossOrigin" in this) this.crossOrigin = "anonymous";
              descriptor.set.call(this, target.url);
            } catch {
              queueMicrotask(() => this.dispatchEvent(new Event("error")));
            }
          } });
        }
        mappedProperty((_a3 = globalThis.HTMLImageElement) == null ? void 0 : _a3.prototype, "src", /\.png$/);
        mappedProperty((_b = globalThis.HTMLMediaElement) == null ? void 0 : _b.prototype, "src", /\.(ogg|m4a)$/);
        mappedProperty((_c = globalThis.HTMLSourceElement) == null ? void 0 : _c.prototype, "src", /\.(ogg|m4a)$/);
        mappedProperty((_d = globalThis.HTMLLinkElement) == null ? void 0 : _d.prototype, "href", /\.js$/);
        mappedProperty((_e = globalThis.HTMLScriptElement) == null ? void 0 : _e.prototype, "src", /\.js$/);
        const setAttribute = Element.prototype.setAttribute;
        Element.prototype.setAttribute = function(name, value) {
          const key = String(name).toLowerCase();
          if (key === "src" && (this instanceof HTMLImageElement || this instanceof HTMLMediaElement || this instanceof HTMLScriptElement) || key === "href" && this instanceof HTMLLinkElement) {
            this[key] = value;
            return;
          }
          if (key === "srcset" && (this instanceof HTMLImageElement || this.tagName === "SOURCE")) {
            if (value) queueMicrotask(() => this.dispatchEvent(new Event("error")));
            return;
          }
          return setAttribute.call(this, name, value);
        };
        for (const Prototype of [(_f = globalThis.HTMLImageElement) == null ? void 0 : _f.prototype, (_g = globalThis.HTMLSourceElement) == null ? void 0 : _g.prototype]) if (Prototype) {
          const srcset = Object.getOwnPropertyDescriptor(Prototype, "srcset");
          if ((srcset == null ? void 0 : srcset.set) && srcset.configurable) Object.defineProperty(Prototype, "srcset", { ...srcset, set(value) {
            if (value) queueMicrotask(() => this.dispatchEvent(new Event("error")));
            else srcset.set.call(this, "");
          } });
        }
        if (typeof window.Audio === "function") {
          const OriginalAudio = window.Audio;
          const OwnedAudio = function(src) {
            const audio = new OriginalAudio();
            if (src !== void 0) audio.src = src;
            return audio;
          };
          OwnedAudio.prototype = OriginalAudio.prototype;
          Object.setPrototypeOf(OwnedAudio, OriginalAudio);
          window.Audio = OwnedAudio;
        }
        if (typeof XMLHttpRequest === "function") {
          const open = XMLHttpRequest.prototype.open;
          XMLHttpRequest.prototype.open = function(method, url, ...args) {
            const target = parse(url);
            if (disposed || String(method).toUpperCase() !== "GET" || !broker(target)) return fail2();
            return open.call(this, method, target.href, ...args);
          };
        }
        if (typeof WebSocket === "function") {
          const OriginalWebSocket = WebSocket;
          window.WebSocket = class extends OriginalWebSocket {
            constructor(url, ...args) {
              const target = parse(url);
              if (disposed || !broker(target, true)) fail2();
              super(target.href, ...args);
            }
          };
        }
        for (const name of ["Worker", "SharedWorker"]) if (typeof window[name] === "function") {
          const Original = window[name];
          window[name] = class extends Original {
            constructor(url, ...args) {
              const target = resources.resolve(String(url));
              if (disposed || !target.file.path.endsWith(".js")) fail2();
              super(target.url, ...args);
            }
          };
        }
        if (typeof navigator.sendBeacon === "function") navigator.sendBeacon = () => false;
        const dispose = () => {
          disposed = true;
        };
        signal == null ? void 0 : signal.addEventListener("abort", dispose, { once: true });
        return { dispose };
      }
      function installGameplayInteractionGuard(root, signal) {
        const guard = (event) => {
          var _a3, _b;
          const element = ((_a3 = event.target) == null ? void 0 : _a3.nodeType) === 1 ? event.target : (_b = event.target) == null ? void 0 : _b.parentElement;
          if (!element || !root.contains(element)) return;
          if (element.closest("input,textarea,select") || element.isContentEditable) return;
          event.preventDefault();
        };
        for (const type of ["contextmenu", "selectstart", "dragstart"]) {
          root.addEventListener(type, guard, { capture: true, passive: false, signal });
        }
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
          const stick = sticks.find((entry) => entry.element === pointer.element);
          if (stick) stick.finisher.textContent = codes.length ? "\u8D85\u5FC5" : "\u5FC5\u6BBA";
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
          const attacks = ["KeyJ", "KeyK", "KeyL", "KeyU", "KeyI"];
          second.querySelectorAll("[data-code]").forEach((button, index) => button.dataset.code = attacks[index]);
          second.querySelector("[data-super-code]").dataset.superCode = "KeyO";
          root.append(second);
        }
        root.querySelectorAll("[data-joystick]").forEach((element) => {
          const stick = { element, thumb: element.querySelector(".joystick-thumb"), finisher: element.closest("[data-control-side]").querySelector("[data-super-code]"), pointerId: null };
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
            var _a4;
            if (!capture(button, event)) return;
            const stick = button.dataset.superCode && sticks.find((entry) => entry.finisher === button);
            const directional = stick && ((_a4 = pointers.get(stick.pointerId)) == null ? void 0 : _a4.codes.size) > 0;
            setCodes(event.pointerId, [directional ? button.dataset.superCode : button.dataset.code]);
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
      installGameplayInteractionGuard(document.body, abortController.signal);
      fitViewport();
      if (typeof ResizeObserver === "function") {
        const viewportObserver = new ResizeObserver(fitViewport);
        viewportObserver.observe(document.body);
        abortController.signal.addEventListener("abort", () => viewportObserver.disconnect(), { once: true });
      }
      async function initialize() {
        var _a3, _b, _c, _d, _e;
        if (!host || host.protocol !== 1 || typeof host.postMessage !== "function") throw new Error("\u8ACB\u5F9E\u822A\u6D77\u9304\u7684\u683C\u9B25\u4E8B\u4EF6\u9032\u5165\u3002");
        request = host.request;
        if (!request || request.protocol !== 1 || !request.eventId || !request.matchId || !request.nonce) throw new Error("\u5C0D\u6230\u5834\u6B21\u8CC7\u8A0A\u4E0D\u5B8C\u6574\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        document.getElementById("identity").textContent = `${((_a3 = request.p1) == null ? void 0 : _a3.name) ?? "\u73A9\u5BB6\u4E00"}\u3000\u5C0D\u3000${((_b = request.p2) == null ? void 0 : _b.name) ?? "\u73A9\u5BB6\u4E8C"}`;
        const responses = await Promise.allSettled([
          fetch(providerEndpoint, { credentials: "omit", redirect: "error", signal: abortController.signal }).then(async (response) => {
            const value = await response.json();
            if (!response.ok || !value.available) throw new Error(value.message ?? "\u683C\u9B25\u7248\u672C\u66AB\u6642\u7121\u6CD5\u8F09\u5165");
            return value;
          }),
          fetch(new URL("./zh-TW.json", featureBase), { credentials: "omit", redirect: "error", signal: abortController.signal }).then((response) => {
            if (!response.ok) throw new Error("\u7E41\u4E2D\u8CC7\u6599\u7121\u6CD5\u8F09\u5165");
            return response.json();
          }),
          fetch(new URL("./display.json", featureBase), { credentials: "omit", redirect: "error", signal: abortController.signal }).then((response) => {
            if (!response.ok) throw new Error("\u89D2\u8272\u8207\u62DB\u5F0F\u8CC7\u6599\u7121\u6CD5\u8F09\u5165");
            return response.json();
          })
        ]);
        const values = responses.map((result) => {
          if (result.status !== "fulfilled") throw result.reason;
          return result.value;
        });
        const [currentManifest, locale, display] = values;
        let manifest = currentManifest;
        if (SELFHOST_PROVIDER_ALIASES.includes(request.providerVersion) && ((_c = currentManifest.selfHost) == null ? void 0 : _c.pack) !== "one-piexel-848d-7cc20484d6f219cc") {
          const pack = "one-piexel-848d-7cc20484d6f219cc";
          const prefix = new URL("./vendor/" + pack + "/", featureBase);
          const engine = import_provider_contract2.default.SELFHOST_ENGINE;
          const fighters = currentManifest.fighters.slice(0, 53);
          if (await sha256(JSON.stringify(fighters)) !== LEGACY_PROVIDER_COMPATIBILITY.fightersSha256) throw new Error("\u820A\u8CFD\u4E8B\u540D\u518A\u9A57\u8B49\u5931\u6557\u3002");
          manifest = {
            ...currentManifest,
            fighters,
            entry: new URL(engine.entry.path, prefix).href,
            modules: Object.fromEntries(Object.entries(engine.modules).map(([role, row]) => [role, new URL(row.path, prefix).href])),
            selfHost: { schema: 1, pack, manifest: prefix.pathname + "manifest.json", manifestSha256: "2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731" }
          };
        }
        if (manifest.viewerBuild !== "a7fddda329b2888a0a39fa091683e3e2eac171bdc0eaa9a15d04f6f56e41b377") throw new Error("\u683C\u9B25\u63A5\u5165\u525B\u66F4\u65B0\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u65B0\u9032\u5165\u3002");
        const prior62 = "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.93f4c138";
        if (request.providerVersion === prior62) {
          const pack = "one-piexel-848d-6945f204695781f6", prefix = new URL("./vendor/" + pack + "/", featureBase);
          const engine = import_provider_contract2.default.SELFHOST_ENGINE;
          manifest = {
            ...currentManifest,
            version: prior62,
            viewerBuild: "93f4c138b7687df9aa1836e45760609309318c12b5bdd8301576fd4a1a4ad15e",
            entry: new URL(engine.entry.path, prefix).href,
            modules: Object.fromEntries(Object.entries(engine.modules).map(([role, row]) => [role, new URL(row.path, prefix).href])),
            selfHost: { schema: 1, pack, manifest: prefix.pathname + "manifest.json", manifestSha256: "6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d" }
          };
        }
        const prior56 = "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.cb787515";
        if (request.providerVersion === prior56) {
          const pack = "one-piexel-848d-c401417ca10919ff", prefix = new URL("./vendor/" + pack + "/", featureBase);
          const engine = import_provider_contract2.default.SELFHOST_ENGINE;
          const fighters = currentManifest.fighters.slice(0, 56);
          if (await sha256(JSON.stringify(fighters)) !== "836a5e8dcd585fb1c014163b0279cd26288114d9e7c0d9d0e59d4d1fabdebf47") throw new Error("\u820A\u8CFD\u4E8B\u540D\u518A\u9A57\u8B49\u5931\u6557\u3002");
          manifest = {
            ...currentManifest,
            fighters,
            version: prior56,
            viewerBuild: "cb7875156ea26484b332fbe5be803788542635494420f4af593e921c8ebe5622",
            entry: new URL(engine.entry.path, prefix).href,
            modules: Object.fromEntries(Object.entries(engine.modules).map(([role, row]) => [role, new URL(row.path, prefix).href])),
            selfHost: { schema: 1, pack, manifest: prefix.pathname + "manifest.json", manifestSha256: "3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa" }
          };
        }
        const prior58 = "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.e5ff21a3";
        if (request.providerVersion === prior58) {
          const pack = "one-piexel-848d-d36b38638733da5a", prefix = new URL("./vendor/" + pack + "/", featureBase);
          const engine = import_provider_contract2.default.SELFHOST_ENGINE;
          const fighters = currentManifest.fighters.slice(0, 58);
          if (await sha256(JSON.stringify(fighters)) !== "6a2d2ce85f419218eb401b67d729ceb6313b39b0f94fceb78b8400e1e10e2ea6") throw new Error("\u820A\u8CFD\u4E8B\u540D\u518A\u9A57\u8B49\u5931\u6557\u3002");
          manifest = {
            ...currentManifest,
            fighters,
            version: prior58,
            viewerBuild: "e5ff21a3949f2954a04f60654303999b4685138e096c891ce3944fd6d5c9e59d",
            entry: new URL(engine.entry.path, prefix).href,
            modules: Object.fromEntries(Object.entries(engine.modules).map(([role, row]) => [role, new URL(row.path, prefix).href])),
            selfHost: { schema: 1, pack, manifest: prefix.pathname + "manifest.json", manifestSha256: "6da15cec18be514883433cc28e13a6f7e248852cc4ec2916c502f800f45a547b" }
          };
        }
        const ownSource = import_provider_contract2.default.validateSelfHostProvider(manifest, featureBase);
        const nativeFetch = window.fetch.bind(window);
        const indexResponse = await nativeFetch(ownSource.manifestUrl, { credentials: "omit", redirect: "error", signal: abortController.signal });
        if (!indexResponse.ok) throw new Error("\u683C\u9B25\u81EA\u67B6\u8CC7\u6E90\u6E05\u55AE\u7121\u6CD5\u8F09\u5165\u3002");
        const indexText = await indexResponse.text();
        if (indexText.length > 2 * 1024 * 1024 || await sha256(indexText) !== ownSource.manifestSha256) throw new Error("\u683C\u9B25\u81EA\u67B6\u6E05\u55AE\u9A57\u8B49\u5931\u6557\u3002");
        const resources = import_provider_contract2.default.validateSelfHostPack(JSON.parse(indexText), manifest, featureBase);
        const providerIdentity = await resolveProviderIdentity(request.providerVersion, manifest, { locale, display });
        request = Object.freeze({ ...request, providerVersion: providerIdentity });
        const verifiedCode = await verifySelfHostCode(resources, nativeFetch, abortController.signal);
        const source = verifiedCode.get(resources.entry);
        if (typeof source !== "string") throw new Error("\u683C\u9B25\u5165\u53E3\u5C1A\u672A\u9A57\u8B49\u3002");
        displayAdapter = createDisplayAdapter({ locale, display, expectedKeys: manifest.localeKeys, onMissing: (key) => console.warn("Missing fighting label", key) });
        installSelfHostResourceMapping(resources, abortController.signal, nativeFetch);
        const guideButton = document.getElementById("practice-guide-button");
        const guideDialog = document.getElementById("practice-guide");
        const guideRows = guideDialog.querySelector("tbody");
        const moveInputs = {
          "lightA": "\u666E\u653B",
          "lightB": "\u666E\u653B \xD72",
          "lightC": "\u666E\u653B \xD73",
          "lightUp": "\u2191 \uFF0B \u666E\u653B",
          "heavy": "\u91CD\u64CA",
          "heavyFwd": "\u524D \uFF0B \u91CD\u64CA",
          "heavyBack": "\u5F8C \uFF0B \u91CD\u64CA",
          "heavyUp": "\u2191 \uFF0B \u91CD\u64CA",
          "crouchLight": "\u2193 \uFF0B \u666E\u653B",
          "crouchHeavy": "\u2193 \uFF0B \u91CD\u64CA",
          "airLight": "\u7A7A\u4E2D\u30FB\u666E\u653B",
          "airHeavy": "\u7A7A\u4E2D\u30FB\u91CD\u64CA",
          "airSpecial": "\u7A7A\u4E2D\u30FB\u62DB\u5F0F",
          "airSpecialU": "\u7A7A\u4E2D\u30FB\u2191 \uFF0B \u62DB\u5F0F",
          "airSpecialF": "\u7A7A\u4E2D\u30FB\u524D \uFF0B \u62DB\u5F0F",
          "airSpecialD": "\u7A7A\u4E2D\u30FB\u2193 \uFF0B \u62DB\u5F0F",
          "specialN": "\u62DB\u5F0F",
          "specialF": "\u524D \uFF0B \u62DB\u5F0F",
          "specialU": "\u2191 \uFF0B \u62DB\u5F0F",
          "specialUF": "\u659C\u4E0A\u524D \uFF0B \u62DB\u5F0F",
          "specialD": "\u2193 \uFF0B \u62DB\u5F0F",
          "specialB": "\u5F8C \uFF0B \u62DB\u5F0F",
          "throw": "\u8FD1\u8EAB\u30FB\u6295\u6280",
          "throwBack": "\u8FD1\u8EAB\u30FB\u5F8C \uFF0B \u6295\u6280",
          "ultimate": "\u5FC5\u6BBA\u30FB1 \u683C\u6C23",
          "ultimate2": "\u8D85\u5FC5\u30FB2 \u683C\u6C23"
        };
        let guideScene, previousPause, guideOpener;
        function closeGuide() {
          if (guideDialog.hidden) return;
          if (guideScene) guideScene.paused = previousPause;
          guideScene = null;
          guideDialog.hidden = true;
          releaseInputs();
          guideOpener == null ? void 0 : guideOpener.focus();
        }
        function showGuidePage(page) {
          const rows = [...guideRows.rows], count = 1 + Math.ceil(rows.length / 4);
          page = Math.max(0, Math.min(page, count - 1));
          guideDialog.dataset.page = String(page);
          for (const node of guideDialog.querySelectorAll(".guide-radar,.guide-scroll > p")) node.hidden = page !== 0;
          guideRows.closest("table").hidden = page === 0;
          rows.forEach((row, i) => row.hidden = Math.floor(i / 4) + 1 !== page);
          const nav = guideDialog.querySelector(".guide-pages");
          nav.querySelector("output").textContent = page === 0 ? "\u80FD\u529B\u5716" : page + " / " + (count - 1);
          nav.querySelector('[data-delta="-1"]').disabled = page === 0;
          nav.querySelector('[data-delta="1"]').disabled = page === count - 1;
        }
        guideDialog.querySelector(".guide-pages").addEventListener("click", (e) => {
          const button = e.target.closest("[data-delta]");
          if (button) showGuidePage(Number(guideDialog.dataset.page) + Number(button.dataset.delta));
        });
        function openGuide(fighter, opener, scene) {
          var _a4;
          if (!fighter || !guideDialog.hidden) return;
          guideOpener = opener;
          guideDialog.querySelector("h2").textContent = (((_a4 = manifest.fighters.find((row) => row.id === fighter.id)) == null ? void 0 : _a4.name) || fighter.name) + "\u30FB\u62DB\u5F0F\u8868";
          const selectedRadar = guideDialog.querySelector(".guide-radar");
          const ranges = openGuide.ranges;
          selectedRadar.innerHTML = ranges ? radarMarkup([fighter.health, fighter.moves.lightA.hits[0].damage, fighter.walk, fighter.dash, fighter.back, fighter.jump[1]], ranges) : "";
          guideRows.replaceChildren();
          for (const [slot, input] of Object.entries(moveInputs)) {
            const move = fighter.moves[slot];
            if (!move) continue;
            const row = guideRows.insertRow();
            row.insertCell().textContent = display[move.name] || move.name;
            row.insertCell().textContent = input;
          }
          releaseInputs();
          if (scene) {
            previousPause = scene.paused;
            scene.paused = true;
          }
          guideScene = scene;
          guideDialog.hidden = false;
          guideDialog.querySelector("button").focus();
          showGuidePage(0);
        }
        guideButton.addEventListener("click", () => {
          var _a4;
          const scene = (capturedApp == null ? void 0 : capturedApp.current) ?? (capturedApp == null ? void 0 : capturedApp.scene);
          if (((_a4 = scene == null ? void 0 : scene.setup) == null ? void 0 : _a4.mode) === "training" && scene.ready && typeof scene.drawMoveList === "function") {
            openGuide(practiceRoster.find((row) => row.id === scene.setup.p1), guideButton, scene);
          }
        });
        guideDialog.querySelector("button").addEventListener("click", closeGuide);
        function guideKey(event) {
          if (guideDialog.hidden) return;
          event.stopImmediatePropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            if (event.type === "keyup") closeGuide();
          } else if (event.key === "Tab") event.preventDefault();
        }
        for (const type of ["keydown", "keyup"]) window.addEventListener(type, guideKey, true);
        abortController.signal.addEventListener("abort", () => {
          for (const type of ["keydown", "keyup"]) window.removeEventListener(type, guideKey, true);
          closeGuide();
        }, { once: true });
        let practiceRoster = [];
        let capturedApp;
        function installPracticeSelection(app, roster) {
          const panel = document.getElementById("practice-picker");
          const grid = panel.querySelector(".practice-roster");
          const art = panel.querySelector(".picker-hero img");
          const name = panel.querySelector(".picker-name");
          const title = panel.querySelector(".picker-title");
          const readStats = (fighter) => [fighter.health, fighter.moves.lightA.hits[0].damage, fighter.walk, fighter.dash, fighter.back, fighter.jump[1]];
          const allStats = roster.map(readStats);
          const ranges = allStats[0].map((_, i) => {
            const axis = allStats.map((row) => row[i]);
            return [Math.min(...axis), Math.max(...axis)];
          });
          openGuide.ranges = ranges;
          const heading = panel.querySelector("h2");
          const confirm = panel.querySelector(".picker-confirm");
          const rival = panel.querySelector(".picker-rival");
          const entries = new Map(manifest.fighters.map((f) => [f.id, f]));
          const base = new URL("./sprites/", new URL(manifest.selfHost.manifest, featureBase));
          let scene, step, index, frame;
          const activeScene = () => app.current ?? app.scene;
          const book = panel.querySelector(".picker-book");
          book.addEventListener("click", () => openGuide(roster[index], book, null));
          const pages = panel.querySelector(".practice-pages");
          function showRosterPage(page) {
            const count = Math.ceil(roster.length / 8);
            page = Math.max(0, Math.min(page, count - 1));
            pages.dataset.page = String(page);
            pages.querySelector("output").textContent = page + 1 + " / " + count;
            pages.querySelector('[data-delta="-1"]').disabled = page === 0;
            pages.querySelector('[data-delta="1"]').disabled = page === count - 1;
            [...grid.children].forEach((button, i) => button.hidden = Math.floor(i / 8) !== page);
          }
          pages.addEventListener("click", (e) => {
            const button = e.target.closest("[data-delta]");
            if (button) showRosterPage(Number(pages.dataset.page) + Number(button.dataset.delta));
          });
          function preview(next) {
            index = next;
            showRosterPage(Math.floor(next / 8));
            const fighter = roster[index], label = entries.get(fighter.id);
            for (const [i, button] of Array.from(grid.children).entries()) button.setAttribute("aria-pressed", String(i === index));
            art.src = new URL(fighter.id + "-art.png", base).href;
            name.textContent = (label == null ? void 0 : label.name) || fighter.name;
            title.textContent = (label == null ? void 0 : label.title) || "";
            panel.querySelector(".picker-stats").innerHTML = radarMarkup(allStats[next], ranges);
            confirm.textContent = step === 1 ? "\u9078\u5B9A\u966A\u7DF4\u30FB\u958B\u59CB" : "\u9078\u5B9A\u51FA\u6230\u89D2\u8272";
          }
          roster.forEach((fighter, i) => {
            var _a4;
            const button = document.createElement("button"), portrait = document.createElement("img"), caption = document.createElement("span");
            button.type = "button";
            portrait.alt = "";
            portrait.loading = "lazy";
            portrait.src = new URL(fighter.id + "-face.png", base).href;
            caption.textContent = ((_a4 = entries.get(fighter.id)) == null ? void 0 : _a4.name) || fighter.name;
            button.append(portrait, caption);
            grid.append(button);
            button.addEventListener("click", () => preview(i));
          });
          confirm.addEventListener("click", () => {
            if (!scene || scene !== activeScene() || scene.picking !== step) return;
            releaseInputs();
            scene.cursors[step].index = index;
            scene.tick([{ action: "confirm", side: 0 }]);
            refresh();
          });
          function refresh() {
            var _a4;
            const next = activeScene();
            if ((next == null ? void 0 : next.mode) === "training" && Array.isArray(next.cursors) && typeof next.finish === "function") {
              if (scene !== next || step !== next.picking) {
                scene = next;
                step = scene.picking;
                panel.hidden = false;
                panel.dataset.step = String(step);
                const other = roster[scene.cursors[1 - step].index];
                rival.querySelector("img").src = new URL(other.id + "-art.png", base).href;
                rival.querySelector("strong").textContent = ((_a4 = entries.get(other.id)) == null ? void 0 : _a4.name) || other.name;
                rival.querySelector("small").textContent = step ? "\u51FA\u6230\u30FB\u5DF2\u9078\u5B9A" : "\u966A\u7DF4\u30FB\u5F85\u9078";
                heading.textContent = step === 1 ? "\u9078\u64C7\u966A\u7DF4\u89D2\u8272" : "\u9078\u64C7\u51FA\u6230\u89D2\u8272";
                preview(scene.cursors[step].index);
              }
            } else if (scene) {
              panel.hidden = true;
              scene = null;
            }
          }
          function pickerKey(event) {
            if (panel.hidden || !guideDialog.hidden) return;
            event.stopImmediatePropagation();
            if (event.type !== "keydown") return;
            const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
            const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
            if (delta) {
              event.preventDefault();
              preview(Math.max(0, Math.min(roster.length - 1, index + delta)));
              grid.children[index].focus();
            } else if (event.key === "Enter" && !event.repeat && ![confirm, book].includes(document.activeElement) && !pages.contains(document.activeElement)) {
              event.preventDefault();
              confirm.click();
            }
          }
          for (const type of ["keydown", "keyup"]) window.addEventListener(type, pickerKey, true);
          abortController.signal.addEventListener("abort", () => {
            for (const type of ["keydown", "keyup"]) window.removeEventListener(type, pickerKey, true);
          }, { once: true });
          function update() {
            refresh();
            frame = requestAnimationFrame(update);
          }
          update();
          abortController.signal.addEventListener("abort", () => {
            cancelAnimationFrame(frame);
            panel.hidden = true;
          }, { once: true });
        }
        let modulePromise;
        const onApp = async (app) => {
          var _a4, _b2, _c2;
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
            practiceRoster = ((_a4 = modules.characters) == null ? void 0 : _a4.t) || ((_b2 = modules.characters) == null ? void 0 : _b2.ROSTER) || [];
            if (manifest.selfHost.pack === "one-piexel-848d-05f818462466d60b") installSignatureEffects(app, practiceRoster);
            const startRequest = { ...request, roomCode: pendingRoomCode ?? request.roomCode };
            session = await startEngineSession({ app, modules, request: startRequest, post: (type, data) => {
              if (startRequest.eventId.startsWith("practice:") && type === "match-started") guideButton.hidden = false;
              if (type === "match-result" || type === "error" || type === "closed") {
                closeGuide();
                guideButton.hidden = true;
              }
              post(type, data);
            }, signal: abortController.signal });
            if (startRequest.eventId.startsWith("practice:") && startRequest.mode === "versusCpu") installPracticeSelection(app, practiceRoster);
            if (pendingRoomCode) (_c2 = session.updateRoom) == null ? void 0 : _c2.call(session, pendingRoomCode);
          } catch (error) {
            fail(error);
          }
        };
        globalThis.__PO_ONE_PIEXEL__ = { ...displayAdapter, captureApp: (app) => {
          queueMicrotask(() => onApp(app));
        }, bootFailed: fail };
        const patched = patchProviderEntry(source, manifest, resources);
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
        statusText.textContent = request.role === "spectator" ? "\u6E96\u5099\u89C0\u770B\u9019\u5834\u683C\u9B25\u8CFD\u3002" : ((_d = request.p1) == null ? void 0 : _d.character) && ((_e = request.p2) == null ? void 0 : _e.character) ? "\u672C\u5834\u4F7F\u7528\u5DF2\u62BD\u4E2D\u4E26\u9396\u5B9A\u7684\u89D2\u8272\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002" : "\u9078\u64C7\u8239\u54E1\u5F8C\u958B\u59CB\u5C0D\u6230\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002";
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
