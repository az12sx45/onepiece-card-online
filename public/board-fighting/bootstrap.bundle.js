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
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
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

  // public/board-fighting/roster-art.mjs
  function supportsVerifiedHostedBoot(manifest, resources) {
    var _a;
    const expected = verifiedBootPacks[(_a = manifest == null ? void 0 : manifest.selfHost) == null ? void 0 : _a.pack];
    if (!expected) return false;
    const entry = resources.files.get("assets/index-DjZZLM9Z.js"), sprite2 = resources.files.get(spritePath);
    if (manifest.selfHost.manifestSha256 !== expected || (entry == null ? void 0 : entry.sha256) !== "848da602217fcf3637b7ee72ee34b17626348e85a9f362a50145cb605b5609fa" || entry.bytes !== 133031 || (sprite2 == null ? void 0 : sprite2.sha256) !== spriteSha || sprite2.bytes !== 22198)
      throw Error("\u683C\u9B25\u958B\u5834\u4F86\u6E90\u7248\u672C\u4E0D\u7B26\u3002");
    return true;
  }
  function individualPngPaths(resources) {
    return Object.entries(verifiedIndividualPngs).filter(([name, pin]) => {
      const file = resources.files.get(name);
      return (file == null ? void 0 : file.sha256) === pin.sha256 && file.bytes === pin.bytes && file.contentType === "image/png";
    }).map(([name]) => name);
  }
  function createFrameTint(signal) {
    let surface, context, retryAfter = 0;
    function release2() {
      if (surface) {
        surface.width = 0;
        surface.height = 0;
      }
      surface = context = void 0;
    }
    signal.addEventListener("abort", release2, { once: true });
    return function drawTint(target, image, color, sx, sy, w, h, dx, dy, opaque) {
      var _a;
      function plainFrame() {
        if (opaque) target.drawImage(image, sx, sy, w, h, dx, dy, w, h);
      }
      if (signal.aborted || Date.now() < retryAfter) return plainFrame();
      if (!surface) {
        surface = document.createElement("canvas");
        surface.width = w;
        surface.height = h;
        context = surface.getContext("2d");
      }
      if (!context || ((_a = context.isContextLost) == null ? void 0 : _a.call(context))) {
        retryAfter = Date.now() + 2e3;
        release2();
        return plainFrame();
      }
      if (surface.width < w) surface.width = w;
      if (surface.height < h) surface.height = h;
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, surface.width, surface.height);
      context.drawImage(image, sx, sy, w, h, 0, 0, w, h);
      context.globalCompositeOperation = "source-in";
      context.fillStyle = color || "#000";
      context.fillRect(0, 0, w, h);
      target.drawImage(surface, 0, 0, w, h, dx, dy, w, h);
    };
  }
  function createRosterArt(signal) {
    const requests = /* @__PURE__ */ new WeakMap();
    const queue = [];
    let loading = 0;
    let covered = false;
    function clearPending() {
      for (const { states, key } of queue) states.delete(key);
      queue.length = 0;
    }
    function drain() {
      while (!signal.aborted && loading < 4 && queue.length) {
        const { record, key, src, load, states } = queue.shift();
        loading++;
        Promise.resolve().then(() => load(src)).then((image) => {
          if (!signal.aborted) record.images[key] = image;
          states.delete(key);
        }, () => states.set(key, Date.now() + 5e3)).finally(() => {
          loading--;
          drain();
        });
      }
    }
    signal.addEventListener("abort", clearPending, { once: true });
    return {
      shouldDefer: deferred,
      drawTint: createFrameTint(signal),
      // The HTML practice picker supplies its own visible cards. Its underlying
      // canvas scene can keep ticking without fetching the hidden roster.
      setCovered(value) {
        covered = value;
        if (covered) clearPending();
      },
      get(record, key, load) {
        var _a, _b;
        const current = record == null ? void 0 : record.images[key];
        if (current || !record || signal.aborted || covered || !deferred(record.manifest.id, key)) return current;
        const src = (_b = (_a = record.manifest.images) == null ? void 0 : _a[key]) == null ? void 0 : _b.src;
        if (!src) return;
        let states = requests.get(record);
        if (!states) {
          states = /* @__PURE__ */ new Map();
          requests.set(record, states);
        }
        if ((states.get(key) || 0) > Date.now()) return;
        states.set(key, Infinity);
        queue.push({ record, key, src, load, states });
        drain();
      }
    };
  }
  function patchRosterArtModule(source, resources, moduleUrl, directCommon = false) {
    function replaceOne(before, after) {
      const pos = source.indexOf(before);
      if (pos < 0 || source.indexOf(before, pos + before.length) >= 0) throw Error("\u683C\u9B25\u89D2\u8272\u5716\u7247\u8F09\u5165\u5668\u7248\u672C\u4E0D\u7B26\u3002");
      source = source.slice(0, pos) + after + source.slice(pos + before.length);
    }
    replaceOne(
      "e.drawImage(_e(u,s.tint),d,f,p,m,-h,-g,p,m)",
      "globalThis.__PO_ONE_PIEXEL__.rosterArt.drawTint(e,u.image,se[s.tint],d,f,p,m,-h,-g,v)"
    );
    replaceOne(
      "getContext(`2d`,{willReadFrequently:!0});r.drawImage(e,0,0)",
      "getContext(`2d`,{willReadFrequently:!0});if(!r||r.isContextLost?.()){n.width=n.height=0;return e}r.drawImage(e,0,0)"
    );
    if (directCommon) {
      const direct = individualPngPaths(resources);
      replaceOne(
        "function A(e){let n=O,",
        "function A(e){if(" + JSON.stringify(direct) + ".includes(e))return D(t(e));let n=O,"
      );
    }
    replaceOne(
      "Object.entries(e.images??{}).filter(([e])=>!j.has(e))",
      "Object.entries(e.images??{}).filter(([key])=>!j.has(key)&&!globalThis.__PO_ONE_PIEXEL__.rosterArt.shouldDefer(e.id,key))"
    );
    replaceOne("return T.get(e)?.images[t]", "return globalThis.__PO_ONE_PIEXEL__.rosterArt.get(T.get(e),t,A)");
    return source.replace(/from"([.][/][^"]+[.]js)"/g, (all, specifier) => {
      const { file, url } = resources.resolve(new URL(specifier, moduleUrl).href);
      if (!file.path.endsWith(".js")) throw Error("\u683C\u9B25\u89D2\u8272\u5716\u7247\u6A21\u7D44\u8DEF\u5F91\u4E0D\u7B26\u3002");
      return "from" + JSON.stringify(url);
    });
  }
  function useVerifiedImports(source, resources, moduleUrl) {
    source = source.replace(/^const __vite__mapDeps=.*?m\.f=(\[[^\]]*\]).*?=>i\.map\(i=>d\[i\]\);/, (helper, list) => {
      const paths = JSON.parse(list);
      if (!paths.every((path2) => resources.files.has(path2) && path2.endsWith(".js"))) return helper;
      return "const __vite__mapDeps=()=>[];";
    });
    return source.replace(/(["'`])(\.\/[A-Za-z0-9_.-]+\.js)\1/g, (_, quote, specifier) => {
      const target = resources.resolve(new URL(specifier, moduleUrl).href);
      if (!target.file.path.endsWith(".js")) throw Error("\u683C\u9B25\u6A21\u7D44\u8DEF\u5F91\u4E0D\u7B26\u3002");
      return quote + target.url + quote;
    });
  }
  function skipTitleDemo(source) {
    const jobs = "let m=d(),h=e=>e.catch(e=>console.warn(e)),g=[a(),...e.map(e=>h(i(e.manifest,{sheet:!1}).then(()=>m.includes(e.id)?o(e.id,{urgent:!0,cutins:!1}).catch(()=>{}):void 0))),h(s(f))]";
    const title = "y.go(n(y,new r(y)),!0),y.start(),s(u.mainMenu).catch(()=>{})";
    for (const anchor of [jobs, title]) {
      if (source.split(anchor).length !== 2) throw Error("\u683C\u9B25\u958B\u5834\u7248\u672C\u4E0D\u7B26\u3002");
    }
    return source.replace(jobs, "let g=[a(),...e.map(e=>i(e.manifest,{sheet:!1}))]").replace(title, "y.start()");
  }
  var menuKeys, commonMenuKeys, deferred, spritePath, spriteSha, verifiedBootPacks, verifiedIndividualPngs;
  var init_roster_art = __esm({
    "public/board-fighting/roster-art.mjs"() {
      menuKeys = /* @__PURE__ */ new Set(["face", "art", "portrait"]);
      commonMenuKeys = /* @__PURE__ */ new Set(["profileIcons", "wanted"]);
      deferred = (id, key) => id === "common" ? commonMenuKeys.has(key) : menuKeys.has(key);
      spritePath = "assets/sprites-DmqNRs57.js";
      spriteSha = "9773ee260c5e1dc4d4afbb9bb066ab133b51f8ed8180275a47494cf60173ff14";
      verifiedBootPacks = Object.freeze({
        "one-piexel-848d-7cc20484d6f219cc": "2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731",
        "one-piexel-848d-694696f300817447": "585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60",
        "one-piexel-848d-bb205d4e8450fd64": "09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a",
        "one-piexel-848d-5c0f360f10a83772": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7",
        "one-piexel-848d-25f23d4e96471a19": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221",
        "one-piexel-848d-829f510252426c9f": "a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a",
        "one-piexel-848d-2545b83a4795923a": "e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1"
      });
      verifiedIndividualPngs = Object.freeze({ "sprites/profile-icons.png": { "sha256": "53c979bd3f6015da5b238a27ea7c149450a437414bd49db7c357b19e47bafd54", "bytes": 259299 }, "sprites/usopp-art.png": { "sha256": "426e4e1a7bb483cfb7913c0b0e95605561a6b55134a724d6ddf641a53ca58617", "bytes": 150642 }, "sprites/kaku-art.png": { "sha256": "67d5000484ff2bb4db8ca89fc52e91ae928cf10b82b1f90941fd6bb588544a70", "bytes": 12138 }, "sprites/shiki-art.png": { "sha256": "fe42c5b0ce6d797deba9fb3c9050ecdac99019d7a623b9fed7a7a1021f821c22", "bytes": 17767 }, "sprites/mihawk-art.png": { "sha256": "ad1b2f922fe5cfcfc2efab98380011b15aff10e1e63d1ec734466a1a16e67a2d", "bytes": 10523 }, "sprites/brook-art.png": { "sha256": "11fd9d56102ccac81ec194e44fff03c1c4db3354be974cbe4c6b46c8887137bb", "bytes": 14023 }, "sprites/hody-art.png": { "sha256": "226fbd54910249d5c301c3b28d975894f330c4e0270005cdbd96a61fae46d87b", "bytes": 14294 }, "sprites/usopp-portrait.png": { "sha256": "12b1e25052169a427baaf56ab21f017f8bc0b983ecb192f76b74c3c7c1b18300", "bytes": 20560 }, "sprites/ivankov-art.png": { "sha256": "52e594fe32dba82b36faf36056346a2b96f482e8f8860d4d092d181a49fbc380", "bytes": 12330 }, "sprites/coby-art.png": { "sha256": "7d4ac560410045c15218af34ed210bf4c0d0444f0192ddfe34e75bbdbf3a20be", "bytes": 11415 }, "sprites/lucci-art.png": { "sha256": "7fe06de957f3c6f36b2a6e0eef67735521a33180f0589658d827db00be052b77", "bytes": 7203 }, "sprites/drake-art.png": { "sha256": "d7ccd328baa964fa49e38e29fe42514b4fe6c26d57b0e1ebf8a81e94fb3dccb8", "bytes": 13207 }, "sprites/sanji-art.png": { "sha256": "6ec05827e82d4fcb54539eaaba84fa78970503e798ec32fa2434078b70e7395f", "bytes": 8499 }, "sprites/law-art.png": { "sha256": "1b54c25376da9c130ab89165dabd9d3075ba740a523c5726d007be5748b4393f", "bytes": 13365 }, "sprites/vivi-art.png": { "sha256": "cf3cfae5129d881566cdf91a5def1e17ea1f3c7260cc88dd979f96f55b822edb", "bytes": 10292 }, "sprites/vanderdecken-art.png": { "sha256": "df6cb5aaf772df7128ede4f438dea2268a7194c20cacd309b6f1fcbf1fa92a96", "bytes": 16403 }, "sprites/doflamingo-art.png": { "sha256": "6f1149e0606ed5f3ebd4e347ad0fa4b9fac77932ee532909d0ff475d0fca492d", "bytes": 21369 }, "sprites/marco-art.png": { "sha256": "e9d94c00a86519c0c233b5ebaa1674632cd6b6bec4564919cac6d7245eec3408", "bytes": 8746 }, "sprites/zoro-art.png": { "sha256": "8ddee164ff2c68c972ffde48ace40eb308d48865b4208d569ca3081e93e47f96", "bytes": 9280 }, "sprites/caribou-art.png": { "sha256": "6196dfa7c075127fa63c0936752e76a772318d805a39adcbc44a9c955eb805a6", "bytes": 15217 }, "sprites/ace-art.png": { "sha256": "303390331c34c359dcb269071ef389d463c586b7f581c60892ee53c355c803f2", "bytes": 8548 }, "sprites/nami-art.png": { "sha256": "e425d439193983a784b6a1362c17d2459e15fb96b0a9f778e474da1d7638a73f", "bytes": 6887 }, "sprites/robin-art.png": { "sha256": "127912fb9c5ec292de281ea13ab5708fd83855ab020a26d493aaa16f2005e675", "bytes": 12995 }, "sprites/crocodile-art.png": { "sha256": "ca1ab6b0a9537473d010c015d0a14d66f8e327eea362b260d36f469edff9f0ff", "bytes": 8224 }, "sprites/wapol-art.png": { "sha256": "8324a211eb75777818b857a706102eb684bdd2ffe48b80ed59137f8e0efd3ccc", "bytes": 21534 }, "sprites/enel-art.png": { "sha256": "81dfc702a1c711d98f822acb0e6f6bf241d91c32b65cab27d46b61c4fbde517f", "bytes": 9656 }, "sprites/kid-art.png": { "sha256": "0c8abee217a7862750ace8b5b464e24b1063b41a0ffa0135a4062105240c7927", "bytes": 13230 }, "sprites/hancock-art.png": { "sha256": "b7ec19d53d7534083ced4d358f90771ed1f1396a4ac812947e18bbc449569070", "bytes": 7750 }, "sprites/buggy-art.png": { "sha256": "0cc9c38c203d058807c8409e0e2ace659f43a7fe4e93742e58834c17461e7acc", "bytes": 12067 }, "sprites/luffy-art.png": { "sha256": "89e0593b556ae87750141ae748fddd7485bef214895b6c993e561a0dba5bedff", "bytes": 8035 }, "sprites/shanks-art.png": { "sha256": "9077af6b1fcefad7e733542acbadaa221b54f4c0f8c744a22e17c30266d1bbf4", "bytes": 10188 }, "sprites/smoker-art.png": { "sha256": "ebe1a4fbbe26072daf4eecf3a9e1bd14418ffda15a20324867d3d9347f8bc794", "bytes": 12378 }, "sprites/blackbeard-art.png": { "sha256": "ef65d9e8b7ce780236b19fef6b459cc4e1d843ca4531973f4b815de03d43f2ed", "bytes": 10973 }, "sprites/franky-art.png": { "sha256": "6b1c7c1a213dd358089707a3d698ae02e585144a5a5c5950a3f78c7550b2cb12", "bytes": 19495 }, "sprites/kizaru-art.png": { "sha256": "4fc952b0954485b8e682aab4d9e46d85bfe6d91f879c545911a9f1c29c9518c3", "bytes": 11455 }, "sprites/chopper-art.png": { "sha256": "4af7f7dfd7678923643b347d2aa098e147dbedf05ae1809ee3e75e39ce22a679", "bytes": 6339 }, "sprites/akainu-art.png": { "sha256": "e762fdec37ed4e305854166285f29567d3f9584e6588ccb546f4127d262560d6", "bytes": 10550 }, "sprites/aokiji-art.png": { "sha256": "a84d4528902b67715c9c1100f5dbc8403fd68279b76f243b030469d4472c0802", "bytes": 8473 }, "sprites/jinbei-art.png": { "sha256": "9c74f58730bd9efe5dddd649a96d397847ab8e2d74eff3a209a24e39c729b2e3", "bytes": 13271 }, "sprites/whitebeard-art.png": { "sha256": "ef99f855f7ea280a7bcd85192f6682afbf63c684f5051484d7fedfaa1755f8c1", "bytes": 11838 }, "sprites/kuma-art.png": { "sha256": "8be62933c5c6880059d27770e389770f27461d7eeb6f73a1bd18f523e597e3b1", "bytes": 5084 }, "sprites/magellan-art.png": { "sha256": "edf5c37e84af2e31bb323f7fe0695003de76ce3c0c052f6a4c8f979ab271a2c7", "bytes": 6621 }, "sprites/wanted.png": { "sha256": "f49202b2e51f0150d6ae6dbb54ee41d37d09c0ebaf6105725104002bdac3f6c1", "bytes": 2334 }, "sprites/tashigi-art.png": { "sha256": "2ba9e15e97a4efe8cbf9b35942d6b4af222f4a8be90b9c1bcb9e46c10cca3c57", "bytes": 15309 }, "sprites/common.png": { "sha256": "47d3ee49f69bacf35e036d2a7f99cc3e7d160fba8e25e2adcda4d7ad82e6ee90", "bytes": 13040 }, "sprites/kaku-portrait.png": { "sha256": "973a8be800aeb20a61fc3e85fd759dfc65106d54d431a82ca181aa1b705cd5ce", "bytes": 4819 }, "sprites/brook-portrait.png": { "sha256": "700bddcd1d209034716ffdecfe663939225b8c47c3aa7e9badfa1965cee272e9", "bytes": 3447 }, "sprites/caribou-portrait.png": { "sha256": "7c241b57975061aab84e2089c23bf28a44f75717c9b63f61583053d2fa195699", "bytes": 3948 }, "sprites/drake-portrait.png": { "sha256": "2d5872700c42b24d022c853f701eb544134d0bd2c77d023ba9b6b107ae5b2851", "bytes": 3124 }, "sprites/hody-portrait.png": { "sha256": "5954306e97665b28e2cd1fef2f2c4411929a56923960dbbebf17e08482109a9e", "bytes": 3434 }, "sprites/perona-portrait.png": { "sha256": "4630554dc3e352bdb7967de567065d5fc76cc26a7886b54d055782545ce9e6c4", "bytes": 3937 }, "sprites/vanderdecken-portrait.png": { "sha256": "bd909ce5c50c9379a1a83f426c479481e544dca2eab5e5efe9cb877191214f82", "bytes": 2876 }, "sprites/vivi-portrait.png": { "sha256": "84bc8ff0b59f77925c0bd5eff0ee122b28afaf0ff95c355bea5f1637232a9bc2", "bytes": 3460 }, "sprites/wapol-portrait.png": { "sha256": "3dee3d4e66df8d98c4dc524381cd0767e97a1d8c0f0471ab892db7935f86a518", "bytes": 3480 }, "sprites/mr1-art.png": { "sha256": "d0d3660d30c789b79af0fdea0f118bcccfebf19bb00b082a3ba522c5868c681a", "bytes": 2925 }, "sprites/aokiji-portrait.png": { "sha256": "7046f035220b435fe41a70686b8a6c12e4c1ab4f4fa8c7efbbec86f8b97592e7", "bytes": 3125 }, "sprites/ace-portrait.png": { "sha256": "b2ddb9900e3011c80acaa2fe5cedd95749393c415eae1a027296d77ff78abd34", "bytes": 2722 }, "sprites/akainu-portrait.png": { "sha256": "22e71ed25dd76f5d1facc074148858a771573e3e3030d4f49adbef87c9f7ba68", "bytes": 2870 }, "sprites/chopper-portrait.png": { "sha256": "97b1ab3453747985155ee544633f1cd17665cdf81319b95be70c2b4bde5618f2", "bytes": 3031 }, "sprites/crocodile-portrait.png": { "sha256": "376f2682aaba0f7e6fe299a5978c41770fb20d4c734c76258b06fdb2b9c08819", "bytes": 3332 }, "sprites/kizaru-portrait.png": { "sha256": "334d302a4135947fa824839c6e05e2a4aadca7511b72cfe777c21161fe903afb", "bytes": 3852 }, "sprites/luffy-portrait.png": { "sha256": "cf5c8acea5bd6bdd9df8c962c69004f8641137459439df2c9b442993865c6abc", "bytes": 2938 }, "sprites/mihawk-portrait.png": { "sha256": "0bdaa5d56cab091ec4783f38490acf57efbe51fa956cffd5124693fd08d8aa66", "bytes": 5443 }, "sprites/shanks-portrait.png": { "sha256": "7924d621b1d54f826786496f7b70adcd2a7a1776eed9bdff0e0c0dab9b777538", "bytes": 3347 }, "sprites/zoro-portrait.png": { "sha256": "0af390fcaa5e968542ecc55185b3227319619e6fade227dac6c778189820ba24", "bytes": 5783 }, "sprites/garp-portrait.png": { "sha256": "1a2416eaa6f08dd71b5884b7fea113db2271e44870fb55e71a46a1e71911b754", "bytes": 13384 }, "sprites/jinbei-portrait.png": { "sha256": "dd1759b8090230ac7f4f764c4774ca373addfcee0edf954f88ff7a9f1aa4c0e4", "bytes": 3919 }, "sprites/marco-portrait.png": { "sha256": "144c3f38459e525b204ead157836f60303d8d26bfec05993b2ac9bb699c3287d", "bytes": 2840 }, "sprites/blackbeard-portrait.png": { "sha256": "e586703e62126e3937ea49246b79603fa3e3f38fe038a3b199778ff1063e5bb1", "bytes": 3327 }, "sprites/buggy-portrait.png": { "sha256": "10677f6c3a72625447f9e15816a6b80815c0c2bf16103a7e8c1d215160308cf9", "bytes": 3673 }, "sprites/coby-portrait.png": { "sha256": "3e49fca7e9a50e431f1b4989a079c7851d27a4eb70712644cf1327ddafa01152", "bytes": 3167 }, "sprites/hancock-portrait.png": { "sha256": "7c22cb5ea5942305deeaa59e602af368f32cd3b9fb2f9a6f761a4265defef844", "bytes": 2856 }, "sprites/kid-portrait.png": { "sha256": "4c1641b1225910ffcd142251643a01889172aad52e6296c41fc6606ca9449a72", "bytes": 3386 }, "sprites/kuma-portrait.png": { "sha256": "00c87dc6a7ed9a450b6b17d77b183e9aa13426011a099637c0d45b70e1510a76", "bytes": 3080 }, "sprites/law-portrait.png": { "sha256": "8b537b5638186e0411922ec6b367a54d10abb789eebb396cc0ca38adc01b56ca", "bytes": 3301 }, "sprites/robin-portrait.png": { "sha256": "4c056ec2beed2a4b2ec6e005fb7600af9f2e2bb727ee53793e113db1fa29f3cb", "bytes": 3192 }, "sprites/shiki-portrait.png": { "sha256": "f9c4670a3a0163e88d9921a4f97125e46113fdf92f98c6a672914f26b947de26", "bytes": 3763 }, "sprites/smoker-portrait.png": { "sha256": "c68a2dec907b11df3f718b5e57fce6989ff14af59d7b6b6fac46b3b191243e40", "bytes": 3367 }, "sprites/magellan-portrait.png": { "sha256": "56b59a112b47fb36250487ce6a31eaff8a37dd752f6fd32bb4a06e7a56eff8a1", "bytes": 3360 }, "sprites/doflamingo-portrait.png": { "sha256": "77fe5143f77aec67012f08133900aa073a3e4281e95cce91f8bcf208b4b18152", "bytes": 3639 }, "sprites/ivankov-portrait.png": { "sha256": "351febdd94bc97d3d5884749976f725f4d343c74cb18076ebb3a9508c160b2f2", "bytes": 3915 }, "sprites/nami-portrait.png": { "sha256": "15b85e6992b1850d06d5af69d46ccd6551918aa8bdf0441313b198f45486d503", "bytes": 4097 }, "sprites/sanji-portrait.png": { "sha256": "b6481463abb8247c11a3d84625383ebda0182b2b18a448f3ea7047b7e74d4e4c", "bytes": 2839 }, "sprites/enel-portrait.png": { "sha256": "f2bb7d788f467b9f67698c7f12d83ea87c369d545a23f56c17c10fbe8974806f", "bytes": 3134 }, "sprites/lucci-portrait.png": { "sha256": "643ade3a3b77daa4c39af1027e29a0c956f3e360a51d6390061ad0c703b77c79", "bytes": 1603 }, "sprites/whitebeard-portrait.png": { "sha256": "0d654c67f8ae8b73ff9aa303ac2597f51425422bc815dd0b8e68a370a5606969", "bytes": 2542 }, "sprites/franky-portrait.png": { "sha256": "e6912258498d2c5f74e463727b0ea68a465d7ad408cbed5cd7c771aa0d9e792a", "bytes": 3622 }, "sprites/kaido-portrait.png": { "sha256": "14543d0428f4737d1812603afd89f26ebc93e189be8498a14e78df1b25bb1fc3", "bytes": 3509 }, "sprites/katakuri-portrait.png": { "sha256": "d2c54020b1f85add80766641240fd34e6a6e90da0dda7861446ed6131fbf15f1", "bytes": 3654 }, "sprites/killer-portrait.png": { "sha256": "9ffdbab31b0137dcab8f2e878d40ecf6da66a4a8bacca2475d182ad982fe6988", "bytes": 3430 }, "sprites/kuro-portrait.png": { "sha256": "eb69da33277d2e4f9e540c594644cb59569e57ef139a05a974b0c70a0f9be9e5", "bytes": 3408 }, "sprites/morgan-portrait.png": { "sha256": "251a3ad677ac746af9926a86b81ad9f47e1239d58e1d962ad777fd4dd1594bf0", "bytes": 3613 }, "sprites/foxy-portrait.png": { "sha256": "e86192c8581b4f291feff2fbb01fc8d97e35cd848977b9c808b59dbd046c2e5b", "bytes": 3463 }, "sprites/tashigi-portrait.png": { "sha256": "7e7a4bc936269c464b58d264efd198d9b54046b8e1abbfdd87a7347239b8a9bf", "bytes": 2996 }, "sprites/roger-portrait.png": { "sha256": "f9fe4f040876c363043db8491b648af5983a5c108133825593384b0659fbb33d", "bytes": 3658 }, "sprites/mr1-portrait.png": { "sha256": "e901721eba57f98d6fd3b5446c360ec2688ec04f2f9c7139c19dd0d4864bb520", "bytes": 1780 }, "sprites/mr2-portrait.png": { "sha256": "d41bae9cd2bf52268325220fb0630cd445ac1f9a9ab2e70d07d7b3fa5fc1de9a", "bytes": 1856 }, "sprites/tashigi-face.png": { "sha256": "dc6d3b3f210627899beb7bc0d86ea2c43264c267ca1376702618e4f34bac7ee8", "bytes": 1436 }, "sprites/arlong-portrait.png": { "sha256": "d8c48f2470de04b45705ea4a2f2b48c5c6ffb65789ea9986dc2ef767757ff451", "bytes": 1862 }, "sprites/enel-face.png": { "sha256": "b90db7f7123e843583936879e2e9e9c7c2d85d7b8b6dc46f04f634704100b9ef", "bytes": 985 }, "sprites/mr2-face.png": { "sha256": "fac11deb7b845a58bdcbdc8e0eb60fae39fa7aca15e06b00ac080830e1727a2c", "bytes": 921 }, "sprites/marco-face.png": { "sha256": "05acbec1e77d4ae09a937eaa49f80e5f4a01e0992ed06e77a0e9329cf6b0b106", "bytes": 919 }, "sprites/arlong-face.png": { "sha256": "39fc5b704f30cbc43d2a5fe227d1059151102cf92cc6198a86fe7dc6dabf6d32", "bytes": 1404 }, "sprites/roger-face.png": { "sha256": "bf19b6d45c7ea20dd2262b4110cfc6132aa244dd77be6186ecc27192ef14887c", "bytes": 1048 }, "sprites/mr1-face.png": { "sha256": "a1d45a48ec10c936ff89227fb8e9add88bdf43adb9928a9c8e269a177cea538f", "bytes": 640 }, "sprites/jinbei-face.png": { "sha256": "24fd1e183fdcae8c5d4b12e9500106c42a140e170da90791ac87c46476cf647e", "bytes": 1211 }, "sprites/law-face.png": { "sha256": "b74932c065cac242287728630362b882203a0f6daee36c4ae4629c7638c588b4", "bytes": 940 }, "sprites/coby-face.png": { "sha256": "5c643caf9955a495282bd79c07947d462b7270914f914b7b265b0b4804dadf70", "bytes": 837 }, "sprites/kizaru-face.png": { "sha256": "aa90f61fa49a32270f24e7a67d18a714020b9a7532e104ca0f80c2d176939ea8", "bytes": 828 }, "sprites/mihawk-face.png": { "sha256": "e529c07cdd79b2f979f34f60cd9b3a9957ac6a787f7314da398ae89e851b14ce", "bytes": 3443 }, "sprites/ace-face.png": { "sha256": "f1d9c4b43a45fd7b280506fa820621f090e65a73efff190a56290c8f54c9834e", "bytes": 852 }, "sprites/akainu-face.png": { "sha256": "cdb25e55eefe14f4ebbadbe7d61cda6f47c935654f00eec26fef1be87fc341b4", "bytes": 990 }, "sprites/aokiji-face.png": { "sha256": "2045170fd0891b1eb3fd96dba4f8b8798f9fd52935f84abd0e751cf3d467bbef", "bytes": 873 }, "sprites/blackbeard-face.png": { "sha256": "018fd87347e328d7f66e622653e4d4733592887decde845cfe892ca0afc40e73", "bytes": 1038 }, "sprites/brook-face.png": { "sha256": "1561c94531506c634cf486a58e79f7104fb9f7103a25858fc0e73d7c5d2c16a4", "bytes": 756 }, "sprites/buggy-face.png": { "sha256": "12920eb296daa4d316fb8bf19f1c5bc085792416077d107086d2a82aec100f91", "bytes": 1026 }, "sprites/caribou-face.png": { "sha256": "58f5b6bfa09730a4d71bd196c8afeae5972d3207d823f7cc7d6568e94ed82660", "bytes": 1073 }, "sprites/crocodile-face.png": { "sha256": "5507e388c17aa853b7d2ad43cd75172e29179425b6347102bcc80d9d6dc0f508", "bytes": 913 }, "sprites/doflamingo-face.png": { "sha256": "4b53cbde55b9f9e24c4dd24f78413bad4c21d4e811ff90ffbd0d5da9741f8361", "bytes": 946 }, "sprites/drake-face.png": { "sha256": "60e43e1353b26d84dc00de3016ae83005e0ae126a1de0d9a8f5906b1de49f584", "bytes": 890 }, "sprites/foxy-face.png": { "sha256": "2c49b0f900e5b88d95bb0204666bb7107220378377c81a5f40b7dc481f5f3a59", "bytes": 957 }, "sprites/hancock-face.png": { "sha256": "1e0da0525a7ee06727baa3805d3073f62c07ff4e205aa7f724a0e6da21b9bc8c", "bytes": 833 }, "sprites/hody-face.png": { "sha256": "05e0f930ba156ed033173e841a21eab35b0d679c80d2e416890a26676cf54b76", "bytes": 864 }, "sprites/kaku-face.png": { "sha256": "4117047a6de95b868ebd832c6e804475e3729fed53f1245fa099ad224f161e0f", "bytes": 682 }, "sprites/katakuri-face.png": { "sha256": "5b1b3c4d14a26439af20887f1a7ba443a45c8c7577087486f1b49878d01a33de", "bytes": 952 }, "sprites/killer-face.png": { "sha256": "d5b01cac50118e39f67ae2fd7b943b1140ae5ccccaa5f8643f8b323cb755cde5", "bytes": 903 }, "sprites/kuro-face.png": { "sha256": "75f4060a67bf5181ea25e732ea3e1d83290e4374a0019fd62795d7ad7e0900b9", "bytes": 1005 }, "sprites/luffy-face.png": { "sha256": "30a5859ade24d08cbcdda8704f6d4f76aaea386c8085403a3d96645b161dca0a", "bytes": 1043 }, "sprites/morgan-face.png": { "sha256": "91ba6bf7f98dc97678cee65bbcd63320d1295eab89adfbc29ea4bef6794a2e13", "bytes": 997 }, "sprites/perona-face.png": { "sha256": "7118691e587b25ed4fb8e536bb6ec4827bd3e0cc6025736d15d0dd1bca1a0d97", "bytes": 883 }, "sprites/robin-face.png": { "sha256": "f1895a19a236c3a03c89de0f3f02175a807ddc62f95f5eecfd706f5ff0266cd1", "bytes": 783 }, "sprites/shanks-face.png": { "sha256": "15a4dc6ee36f4b4485ea28e3235875fe8143a39de6e6aabd233b4694add442f7", "bytes": 1039 }, "sprites/vanderdecken-face.png": { "sha256": "1a4f8d2b3f9220562564877572f69cb7cf13ee9881ee91f55ab9698288e04344", "bytes": 766 }, "sprites/vivi-face.png": { "sha256": "149258c0d83adced6fe627af1eb828053f98be51f870cce5146bf6a96ed61033", "bytes": 976 }, "sprites/wapol-face.png": { "sha256": "0b086d28ebe535dca8bc8cb5a8007a0fbc5608e6b46299ef85e383a7a18af986", "bytes": 923 }, "sprites/whitebeard-face.png": { "sha256": "eef96dab0c4fbba3239e35da59ad03e44b381de7c4160fda4410500bcff362f2", "bytes": 953 }, "sprites/zoro-face.png": { "sha256": "a4d3ae1ac4971751c7fb5b2f73dc0fbaefcefe077be25882b7d85bc2723e34a4", "bytes": 3494 }, "sprites/magellan-face.png": { "sha256": "e56f27eda9dfc18e26dc40178659fb02c03f8ddcacf268ae885b07aad5805bac", "bytes": 951 }, "sprites/ivankov-face.png": { "sha256": "44a3bb97d2b6d4d2eee303c944bb3fba18299da07b5af2439bd030a4bf8cf1ef", "bytes": 997 }, "sprites/garp-face.png": { "sha256": "4a46dbcc967f0e8472d2f91278f4fb049b6a2c12ab82ebdc3956d56e671dbbb1", "bytes": 2099 }, "sprites/kuma-face.png": { "sha256": "329bc98f56681c76ceacaa693cb3350ac13d420fc54b9e9017241aaf1b30befa", "bytes": 959 }, "sprites/sanji-face.png": { "sha256": "8db7c69c417017c526db88621575c4d2dc2671b5e1968f0824668fe15fb68470", "bytes": 817 }, "sprites/shiki-face.png": { "sha256": "4015920c38d95db668c515d9a5ed7f4e5d081a94f139f88cbfadc740305838b5", "bytes": 1053 }, "sprites/nami-face.png": { "sha256": "c9e0402517c3ad421f7f5653bba7ba3ae7e27830b80bc714c140be3c25bc0454", "bytes": 851 }, "sprites/chopper-face.png": { "sha256": "afc8d49b172be9f2bf943bcca1b049cfcf667c5befa350f8a2622e072de58f80", "bytes": 796 }, "sprites/kid-face.png": { "sha256": "787933308a418da32d7ade68509190ca1c3092d8a6ea68ea1e536d1ea261ed54", "bytes": 839 }, "sprites/smoker-face.png": { "sha256": "c2c766cdd5cbe7023a4a6e1d812b44c64ae8caaca9e394d59b1fab21039f2ca9", "bytes": 850 }, "sprites/usopp-face.png": { "sha256": "287111b68568a23b5a5b5cd4591199eaa17daf536e9b7cc49566ae7b9fa2806a", "bytes": 625 }, "sprites/lucci-face.png": { "sha256": "3183bafd960b18a92d50580db8a4dce49fa139e71d9dbabba0d45d69166ac692", "bytes": 463 }, "sprites/kaido-face.png": { "sha256": "6e10cb9056c4a40086b102331c5b1062e42ac3fa8001c858ee15727356c00e2a", "bytes": 922 }, "sprites/franky-face.png": { "sha256": "313498433e36dfac105e15ad6bb84007c88d6502880c241025480d3ef29d871b", "bytes": 701 } });
    }
  });

  // public/board-fighting/combat-links.mjs
  function combatMoveKey(fighter, actor, slot) {
    var _a, _b, _c, _d;
    if (!fighter) return void 0;
    const form = (actor == null ? void 0 : actor.voyageForm) && fighter.voyageForm;
    if (form) {
      if (slot.startsWith("team_") && ((_a = fighter.voyageCrew) == null ? void 0 : _a.baseOnly)) return void 0;
      const mapped = actor.voyageShortHop && ((_b = form.shortHopMoves) == null ? void 0 : _b[slot]) || form.moves[slot];
      return mapped || (/^(form_|team_)/.test(slot) ? slot : void 0);
    }
    const active = (actor == null ? void 0 : actor.voyageGearActive) && ((_c = fighter.voyageGear) == null ? void 0 : _c.slots[slot]) || slot;
    return (actor == null ? void 0 : actor.voyageShortHop) && ((_d = fighter.voyageShortHopMoves) == null ? void 0 : _d[active]) || active;
  }
  function nextLightStep(move, actor) {
    var _a, _b, _c;
    const free = (_a = move.voyageFreeInputs) == null ? void 0 : _a.lightA;
    if (free) return { key: free[1], condition: "free", firstTick: free[0] };
    const routes = ((_b = move.voyageCancels) == null ? void 0 : _b.filter((route2) => route2.input === "lightA")) || [];
    const route = routes.find((option) => (!option.baseFormOnly || !(actor == null ? void 0 : actor.voyageForm)) && (!option.requiresSecondGear || (actor == null ? void 0 : actor.voyageGearActive)));
    if (route) {
      return {
        key: route.to,
        condition: route.hitOnly ? "hit" : "contact",
        firstTick: route.firstTick,
        contactWindow: route.sourceContactMode === "contactEquals1"
      };
    }
    const follow = move.voyageFollow;
    if ((_c = follow == null ? void 0 : follow.inputs) == null ? void 0 : _c.lightA) return { key: follow.inputs.lightA, condition: "hit", firstTick: follow.firstTick };
    if (routes.length || !move.chain) return void 0;
    const key = move.chain.includes("lightA") ? "lightA" : move.chain.find((slot) => slot.startsWith("light"));
    return key && { key, condition: "chain" };
  }
  function repeatedLightSteps(fighter, actor) {
    const steps = [], seen = /* @__PURE__ */ new Set();
    let step = { key: "lightA" };
    while (step) {
      const key = combatMoveKey(fighter, actor, step.key);
      const move = fighter == null ? void 0 : fighter.moves[key];
      if (!move || seen.has(key)) break;
      steps.push({ ...step, key });
      seen.add(key);
      step = nextLightStep(move, actor);
    }
    return steps;
  }
  function lightStepHint(step, number, fighter) {
    var _a;
    if (number === 1) return "\u666E\u653B";
    const press = "\u666E\u653B\u7B2C " + number + " \u4E0B";
    const timing = step.firstTick ? "\u4E0A\u4E00\u62DB\u6EFF " + step.firstTick + " \u5E40" : "\u4E0A\u4E00\u62DB\u51FA\u624B\u5F8C";
    if (step.condition === "free") return press + "\u3002" + timing + "\u518D\u6309\uFF0C\u63EE\u7A7A\u4E5F\u53EF\u63A5\u3002";
    if (step.condition === "hit") return press + "\u3002\u9808\u547D\u4E2D\uFF0C" + timing + "\u518D\u6309\u3002";
    if (step.condition === "contact") {
      const queue = (_a = fighter == null ? void 0 : fighter.voyageSourceThird) == null ? void 0 : _a.easyNormalQueue;
      if (["opfa-brook", "opfa-usopp-eastblue", "opfa-sogeking"].includes(fighter == null ? void 0 : fighter.id) && (queue == null ? void 0 : queue.limit) === 2 && (queue == null ? void 0 : queue.ttl) === 90)
        return press + "\u3002\u53EF\u5148\u9023\u9EDE\u666E\u653B\uFF1B\u4E0A\u4E00\u4E0B\u547D\u4E2D\u6216\u88AB\u64CB\u5F8C\u63A5\u51FA\uFF0C\u63EE\u7A7A\u4E0D\u63A5\u3002";
      const window2 = step.contactWindow ? "\uFF0C\u6293\u63A5\u89F8\u7576\u4E0B\u518D\u6309\u3002" : "\u518D\u6309\u3002";
      return press + "\u3002\u547D\u4E2D\u6216\u88AB\u64CB\uFF0C" + timing + window2;
    }
    return press;
  }
  var init_combat_links = __esm({
    "public/board-fighting/combat-links.mjs"() {
    }
  });

  // public/board-fighting/painted-attacks.js
  function release(config) {
    var _a, _b;
    config.controller.abort();
    (_a = config.detach) == null ? void 0 : _a.call(config);
    if (configuration !== config) return;
    configuration = void 0;
    pending.clear();
    retryAt.clear();
    for (const bitmap of decoded.values()) (_b = bitmap.close) == null ? void 0 : _b.call(bitmap);
    decoded.clear();
  }
  function configurePaintedArt({ baseUrl, fetch: fetcher, signal } = {}) {
    const base = new URL(baseUrl);
    if (!/^https?:$/.test(base.protocol) || base.username || base.password || base.search || base.hash)
      throw new TypeError("Painted art requires an absolute HTTP(S) feature base");
    if (typeof fetcher !== "function") throw new TypeError("Painted art requires an explicit fetch");
    if (signal != null && (typeof signal.addEventListener !== "function" || typeof signal.removeEventListener !== "function"))
      throw new TypeError("Painted art signal must be an AbortSignal");
    if (!base.pathname.endsWith("/")) base.pathname += "/";
    if (configuration) release(configuration);
    const config = { base: base.href, fetcher, controller: new AbortController() };
    configuration = config;
    if (signal) {
      const abort = () => release(config);
      config.detach = () => signal.removeEventListener("abort", abort);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
    }
  }
  function requireCurrent(config, request) {
    if (configuration !== config || config.controller.signal.aborted || (request == null ? void 0 : request.signal.aborted))
      throw new DOMException("Painted art session ended", "AbortError");
  }
  function prepare(id) {
    if (!Object.hasOwn(sheets, id)) return Promise.resolve();
    if (decoded.has(id)) return Promise.resolve(decoded.get(id));
    if (pending.has(id)) return pending.get(id);
    const config = configuration;
    if (!config) return Promise.reject(new Error("Painted art is not configured"));
    if (Date.now() < (retryAt.get(id) || 0)) return Promise.reject(new Error(`Painted art ${id}: retry cooling down`));
    const request = new AbortController();
    const abortRequest = () => request.abort();
    config.controller.signal.addEventListener("abort", abortRequest, { once: true });
    let timer, abortDeadline, timeoutError;
    const deadline = new Promise((resolve, reject) => {
      abortDeadline = () => reject(timeoutError || new DOMException("Painted art session ended", "AbortError"));
      request.signal.addEventListener("abort", abortDeadline, { once: true });
      timer = setTimeout(() => {
        timeoutError = new Error(`Painted art ${id}: timed out after ${timeoutMs}ms`);
        request.abort();
      }, timeoutMs);
    });
    const work = Promise.resolve().then(async () => {
      var _a;
      requireCurrent(config, request);
      const response = await config.fetcher(
        new URL(`attack-art/${id}.webp`, config.base).href,
        { signal: request.signal, credentials: "same-origin" }
      );
      if (!response.ok) throw new Error(`Painted art ${id}: HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      requireCurrent(config, request);
      if (bytes.byteLength !== sheets[id].bytes) throw new Error(`Painted art ${id}: byte length mismatch`);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha2562 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      if (sha2562 !== sheets[id].sha256) throw new Error(`Painted art ${id}: SHA-256 mismatch`);
      requireCurrent(config, request);
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
      try {
        requireCurrent(config, request);
      } catch (error) {
        (_a = bitmap.close) == null ? void 0 : _a.call(bitmap);
        throw error;
      }
      decoded.set(id, bitmap);
      return bitmap;
    });
    const job = Promise.race([work, deadline]);
    pending.set(id, job);
    const finish = () => {
      clearTimeout(timer);
      request.signal.removeEventListener("abort", abortDeadline);
      config.controller.signal.removeEventListener("abort", abortRequest);
      if (pending.get(id) === job) pending.delete(id);
    };
    job.then(() => {
      finish();
      if (configuration === config) retryAt.delete(id);
    }, () => {
      finish();
      if (configuration === config && !config.controller.signal.aborted) retryAt.set(id, Date.now() + retryMs);
    });
    return job;
  }
  function requestPaintedArt(id) {
    if (configuration && Object.hasOwn(sheets, id) && !decoded.has(id) && !pending.has(id) && Date.now() >= (retryAt.get(id) || 0))
      prepare(id).catch(() => {
      });
  }
  async function preparePaintedArt(ids = []) {
    const ready = [], failed = [], unsupported = [];
    await Promise.all([...new Set(typeof ids === "string" ? [ids] : ids)].map(async (id) => {
      if (!Object.hasOwn(sheets, id)) {
        unsupported.push(id);
        return;
      }
      try {
        await prepare(id);
        ready.push(id);
      } catch (error) {
        failed.push({ id, error: String((error == null ? void 0 : error.message) || error) });
      }
    }));
    return { ready, failed, unsupported };
  }
  function rowFor(slot) {
    if (slot === "ultimate2") return 3;
    if (slot === "ultimate") return 2;
    return /light/i.test(slot) ? 0 : 1;
  }
  function sprite(c, image, row, column, x, y, w, h, angle, facing, opacity = 1) {
    const cell = image.width / 4;
    c.save();
    try {
      c.translate(x, y);
      c.scale(facing, 1);
      c.rotate(angle);
      c.globalAlpha *= opacity;
      c.drawImage(image, column * cell, row * cell, cell, cell, -w * 0.5, -h * 0.5, w, h);
    } finally {
      c.restore();
    }
  }
  function createPaintedAttacks(view, defs) {
    for (const fighter2 of view.state.fighters) requestPaintedArt(fighter2.char);
    function fighter(c, f) {
      var _a, _b, _c, _d, _e;
      const image = decoded.get(f.char), move = (_b = (_a = defs.get(f.char)) == null ? void 0 : _a.moves) == null ? void 0 : _b[f.move];
      if (!image) requestPaintedArt(f.char);
      if (!image || !((_c = move == null ? void 0 : move.durations) == null ? void 0 : _c.length)) return false;
      const row = rowFor(f.move), hits = move.hits || [], index = f.frame;
      const next = hits.find((hit) => hit.frames[1] >= index) || hits[hits.length - 1];
      const first = ((_d = next == null ? void 0 : next.frames) == null ? void 0 : _d[0]) ?? Math.floor(move.durations.length / 2);
      const last = ((_e = next == null ? void 0 : next.frames) == null ? void 0 : _e[1]) ?? first;
      const column = index < first - 1 ? 0 : index < first ? 1 : index <= last ? 2 : 3;
      const [left, bottom, right, top] = (next == null ? void 0 : next.box) || [0, 12, 54, 58];
      const span = Math.max(21, right - left), height = Math.max(23, top - bottom);
      const phase = [0.38, 0.67, 1, 0.83][column], worldX = f.x / 256, ground = 158 - f.y / 256;
      const reach = (right + left) * 0.5, centerY = (bottom + top) * 0.5;
      const field = f.char === "corazon" && f.move === "specialB";
      const x = field ? worldX : worldX + f.facing * reach * (0.6 + 0.4 * phase);
      const y = field ? ground - 37 : ground - centerY;
      const tail = index > last ? Math.max(0, 1 - (index - last - 1 + (f.frameT || 0) / Math.max(1, move.durations[index])) / Math.max(1, move.durations.length - last - 1)) : 1;
      if (tail > 0) sprite(
        c,
        image,
        row,
        column,
        x,
        y,
        (field ? 86 : span * 1.14) * phase,
        (field ? 86 : height * (row >= 2 ? 1.28 : 1.05)) * phase,
        trajectory[f.move] || 0,
        f.facing,
        Math.min(0.96, tail)
      );
      return true;
    }
    function projectiles(c) {
      for (const p of view.state.projectiles || []) {
        const image = decoded.get(p.char);
        if (!image || p.dead) continue;
        const row = rowFor(p.def), size = row >= 2 ? 56 : 30;
        sprite(
          c,
          image,
          row,
          1 + Math.floor(p.t / 4) % 2,
          p.x / 256,
          158 - p.y / 256,
          size,
          size * 0.63,
          Math.atan2(-p.vy, Math.abs(p.vx) || 1),
          p.facing
        );
      }
    }
    function impact(c, event, age) {
      const image = decoded.get(event.id);
      if (!image) return false;
      const row = rowFor(event.slot), progress = age / 13, size = (row >= 2 ? 49 : row ? 31 : 20) * (1 + progress * 0.65);
      sprite(c, image, row, progress < 0.25 ? 2 : 3, event.x, event.y, size, size * 0.82, 0, event.facing, 1 - progress);
      return true;
    }
    return { fighter, projectiles, impact };
  }
  var sheets, decoded, pending, retryAt, timeoutMs, retryMs, configuration, trajectory;
  var init_painted_attacks = __esm({
    "public/board-fighting/painted-attacks.js"() {
      sheets = Object.freeze({
        "loki": { bytes: 310540, sha256: "880c702e2ac21f4a43d13439add0e0b36a3da9219f22206378686719f6b31ddd" },
        "corazon": { bytes: 201366, sha256: "95dab601b72724304d7c9c42821f297e7da72972c082bede9881f6fa9b8ba689" },
        "sabo": { bytes: 277006, sha256: "2701e41e9932e597f451a772e3a522cf9b6790f2114bce42dabf5f34dbef04b3" },
        "uta": { bytes: 217650, sha256: "72905fbb3b66b5cad1bb43d3248c7c8655e5835c030f330b07a95fa6dadc35c2" },
        "carrot": { bytes: 243418, sha256: "e76469ee1978a41a02b780f5fb1029ce15b5a7a3856db157e1e973fe48b31c33" },
        "rocks": { bytes: 179702, sha256: "87147db88098079eefbde837ecf179ef74f88b89683e0c05784af4289f2ed1b1" },
        "yamato": { bytes: 309932, sha256: "20fccc513ecaaa2fcc6f593c2f3e57bb6faabf96385ae49ddd251b0472d6e31f" },
        "lucci-cp0": { bytes: 213756, sha256: "6f2da8f2f9ad8628e0f85bc50a55f1ec265dcb9d55e339b7fbca799dff0b1044" },
        "luffy-newworld": { bytes: 246790, sha256: "3dc3a808600a992644a08053861e1ce79a83e21f7d4e3c13922d5427c250e0ab" }
      });
      decoded = /* @__PURE__ */ new Map();
      pending = /* @__PURE__ */ new Map();
      retryAt = /* @__PURE__ */ new Map();
      timeoutMs = 12e3;
      retryMs = 3e3;
      trajectory = {
        lightA: 0,
        lightB: -0.18,
        lightC: 0.22,
        lightUp: -0.85,
        crouchLight: 0.04,
        airLight: 0.32,
        heavy: 0.14,
        heavyFwd: -0.08,
        heavyBack: -0.35,
        heavyUp: -0.92,
        airHeavy: 0.65,
        crouchHeavy: 0.08,
        specialF: 0,
        specialB: -0.26,
        specialU: -0.87,
        specialD: 0.03,
        airSpecial: 0.52,
        throw: -0.42,
        throwBack: -0.72
      };
    }
  });

  // public/board-fighting/signature-effects.js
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
      const painted = createPaintedAttacks(view, defs);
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
          if (typeof key !== "string") continue;
          impacts.push({ slot: key, id: fighter.char, x: ev.x / 256, y: 158 - ev.y / 256, facing: fighter.facing, tick: view.state.tick });
          if (impacts.length > 12) impacts.shift();
        }
        return oldHandle.call(this, events);
      };
      view.vfx.draw = function(c) {
        var _a2;
        oldDraw.call(this, c);
        for (const f of view.state.fighters) {
          if (!styles[f.char]) continue;
          if (f.move && /special/i.test(f.move)) drawFighter(c, f, defs.get(f.char));
          const drew = painted.fighter(c, f);
          if (!drew && ((_a2 = f.move) == null ? void 0 : _a2.startsWith("ultimate"))) drawFighter(c, f, defs.get(f.char));
        }
        painted.projectiles(c);
        for (let i = impacts.length - 1; i >= 0; i--) {
          const age = view.state.tick - impacts[i].tick;
          if (age < 0 || age >= 13) impacts.splice(i, 1);
          else if (!painted.impact(c, impacts[i], age)) paintImpact(c, impacts[i], age);
        }
      };
    }
    app.overlays.push({ tick: attach, draw() {
    } });
    attach(app.current);
  }
  function installSignatureProjectileEnds(app, resolveProjectile) {
    const prepared = /* @__PURE__ */ new WeakSet();
    function attach(scene) {
      const view = scene == null ? void 0 : scene.view;
      if (!view || typeof view.handle !== "function" || prepared.has(view)) return;
      prepared.add(view);
      const handle = view.handle;
      view.handle = function(events, ...args) {
        const retained = events.filter((event) => {
          var _a;
          return event.type !== "shotEnd" || !((_a = resolveProjectile(event)) == null ? void 0 : _a.signatureMotif);
        });
        return handle.call(this, retained, ...args);
      };
    }
    app.overlays.push({ tick: attach, draw() {
    } });
    attach(app.current);
  }
  var TAU, colors, styles;
  var init_signature_effects = __esm({
    "public/board-fighting/signature-effects.js"() {
      init_painted_attacks();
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
      var QA_EXPANSION = Object.freeze({ "one-piexel-848d-bb205d4e8450fd64": { "manifest": "09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a", "characters": "e177f1c71d0d34cacfacc6633d2adc55d5d4af24dcc7443311ad0b01d9b4b3f3" }, "one-piexel-848d-df04861983a083e8": { "manifest": "c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba", "characters": "4483a058cfd3b57550095cc39533b2a38033f36f103862ad77919c0c8dcb4656" }, "one-piexel-848d-694696f300817447": { "manifest": "585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60", "characters": "d8abe4541a2b0e3c10d24a0ad7c2caed935dcb1f336e135709d0c10f34cbaf12" }, "one-piexel-848d-da7173153e701232": { "manifest": "dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92", "characters": "d8abe4541a2b0e3c10d24a0ad7c2caed935dcb1f336e135709d0c10f34cbaf12" }, "one-piexel-848d-c401417ca10919ff": { "manifest": "3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa", "characters": "477fa682f6c94e8d38d828f88e46e56aa04395838ec33f06e039b24f76bcb4bd" }, "one-piexel-848d-d36b38638733da5a": { "manifest": "6da15cec18be514883433cc28e13a6f7e248852cc4ec2916c502f800f45a547b", "characters": "130c80189c8232371f3f9b555d4055a8eb3de2bc15d45ee5dc76db75a97cfeb7" }, "one-piexel-848d-6945f204695781f6": { "manifest": "6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d", "characters": "7edb9ef01c0bce01797d4f8e8f4fac926834f7fd744df0fae236aff9b160e2eb" }, "one-piexel-848d-05f818462466d60b": { "manifest": "14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4", "characters": "eb4bced410e33c46918207d6503d92a6f4300a2e561f14ab4e1d220fc605e264" }, "one-piexel-848d-5c0f360f10a83772": { "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "characters": "787af4be99076588a4ca8032ed71d086975fb87e7d38faeee07de65afda0e005" }, "one-piexel-848d-25f23d4e96471a19": { "manifest": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221", "characters": "a4b51e0609e81c3e50a6f0549d75cca418f5764890dc399c1f2c5262b26440ad" }, "one-piexel-848d-829f510252426c9f": { "manifest": "a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a", "characters": "42b0dadc0dedfdf0b803a04a3d91901934ac40084598767a4fb044f53995875f" }, "one-piexel-848d-2545b83a4795923a": { "manifest": "e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1", "characters": "e08cbbbfd7bd5e441a15cc04190507b1c3a2e5fd3845990d0ec224fd9a3d8417" } });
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
        const files2 = /* @__PURE__ */ new Map(), folded = /* @__PURE__ */ new Set();
        let previous = "";
        for (const file of pack.files) {
          if (!ownKeys(file, ["path", "bytes", "sha256", "contentType", "version"]) || typeof file.path !== "string" || !/^((assets\/[A-Za-z0-9_.-]+\.(js|png))|((sprites|stages)(\/[A-Za-z0-9_-]+)+\.png)|(audio(\/[A-Za-z0-9_-]+)+\.(ogg|m4a)))$/.test(file.path) || file.path.includes("..") || !Number.isSafeInteger(file.bytes) || file.bytes < 1 || file.bytes > 64 * 1024 * 1024 || !HASH.test(file.sha256) || typeof file.contentType !== "string" || /[\r\n]/.test(file.contentType) || file.contentType.length > 100) selfHostError();
          if (file.version !== void 0 && (typeof file.version !== "string" || !/^[A-Za-z0-9_-]{1,32}$/.test(file.version))) selfHostError();
          if (file.path <= previous) selfHostError();
          previous = file.path;
          if (folded.has(file.path.toLowerCase())) selfHostError();
          folded.add(file.path.toLowerCase());
          files2.set(file.path, Object.freeze({ ...file }));
        }
        const expansion = QA_EXPANSION[config.pack];
        if (expansion && config.manifestSha256 !== expansion.manifest) selfHostError();
        const expectedModules = Object.entries(SELFHOST_ENGINE.modules).map(([name, module2]) => expansion && name === "characters" ? { ...module2, sha256: expansion.characters } : module2);
        for (const expected of [SELFHOST_ENGINE.entry, ...expectedModules]) {
          const actual = files2.get(expected.path);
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
          const file = files2.get(path2);
          if (!file) selfHostError();
          if (search && search !== `?v=${file.version}`) selfHostError();
          return Object.freeze({ url: config.prefix + path2, file });
        }
        return Object.freeze({ ...config, resolve, files: files2 });
      }
      module.exports = { inspectProviderContract, validateSelfHostProvider, validateSelfHostPack, SELFHOST_ENGINE };
    }
  });

  // public/board-fighting/patcher.js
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
  function startEngineSession({ app, modules, request, post, signal, verifyCombatProfiles = false } = {}) {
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
    const emit2 = (type, data = {}) => {
      if (!disposed) post(type, { ...identity, providerVersion: request.providerVersion, mode: request.mode, ...data });
    };
    const reportError = (code, message) => {
      const key = `${code}:${message}`;
      if (!seenErrors.has(key)) {
        seenErrors.add(key);
        emit2("error", { code, message });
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
      emit2("closed", { reason: typeof reason === "string" ? reason : "disposed" });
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
      var _a, _b;
      if (startedScenes.has(scene) || resultReported) return;
      const details = setupData(setup);
      if (!details) return;
      if (verifyCombatProfiles) {
        const actors = (_b = ((_a = scene.rb) == null ? void 0 : _a.state) ?? scene.state) == null ? void 0 : _b.fighters;
        if (!(actors == null ? void 0 : actors.length)) return;
        if (actors.length !== 2 || actors[0].char !== setup.p1 || actors[1].char !== setup.p2) {
          throw contractError("COMBAT_PROFILE_MISMATCH", "\u5BE6\u969B\u51FA\u6230\u89D2\u8272\u8207\u9078\u89D2\u4E0D\u7B26\uFF0C\u8ACB\u8FD4\u56DE\u9078\u89D2\u3002");
        }
      }
      startedScenes.add(scene);
      lastFightSetup = { ...setup };
      emit2("match-started", { ...details, roomCode: currentRoomCode, role: request.role });
    }
    function reportResult(winner, setup, details = {}) {
      if (resultReported || winner !== 0 && winner !== 1 && winner !== 2) return;
      if (verifyCombatProfiles && (!lastFightSetup || lastFightSetup.p1 !== (setup == null ? void 0 : setup.p1) || lastFightSetup.p2 !== (setup == null ? void 0 : setup.p2))) {
        throw contractError("COMBAT_PROFILE_MISMATCH", "\u8CFD\u679C\u7684\u51FA\u6230\u89D2\u8272\u8207\u958B\u5834\u4E0D\u4E00\u81F4\u3002");
      }
      const charactersAndStage = setupData(setup);
      if (!charactersAndStage) return;
      resultReported = true;
      releaseInputs();
      emit2("match-result", {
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
        emit2("room-created", { roomCode: code });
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
      emit2("ready", { role: request.role, waitingForRoom: request.mode === "online" && request.role !== "host" && !request.roomCode });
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
    "public/board-fighting/engine-session.js"() {
      MODES = /* @__PURE__ */ new Set(["local", "versusCpu", "cpuVsCpu", "online"]);
      ROLES = /* @__PURE__ */ new Set(["host", "guest", "spectator"]);
      PRIVATE_ROOM = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
      REQUIRED_SCENES = ["SelectScene", "VersusScene", "FightScene", "ResultsScene"];
      presentationTitles = /* @__PURE__ */ new WeakMap();
    }
  });

  // public/board-fighting/ikemen-touch.mjs
  function bindIkemenTouch(panel, sendKey, signal) {
    const stick = panel.querySelector("[data-joystick]");
    const face = {
      light: ["KeyU", "U", "\u666E\u653B"],
      heavy: ["KeyI", "I", "\u91CD\u64CA"],
      special: ["KeyO", "O", "\u62DB\u5F0F"],
      ultimate: ["KeyP", "P", "\u6280\u80FD"]
    };
    const pointers = /* @__PURE__ */ new Map(), counts = /* @__PURE__ */ new Map(), buttons = /* @__PURE__ */ new Map();
    const pulses = /* @__PURE__ */ new Set();
    const view = panel.ownerDocument.defaultView;
    panel.classList.add("opfa-controls");
    panel.querySelector(".throw").hidden = true;
    for (const [klass, [key, letter, caption]] of Object.entries(face)) {
      const b = panel.querySelector("." + klass);
      b.dataset.caption = caption;
      b.dataset.opfaInput = { light: "a", heavy: "b", special: "c", ultimate: "skill" }[klass];
      b.textContent = letter;
      b.setAttribute("aria-label", letter + " " + caption);
      buttons.set(b, key);
    }
    const bank = panel.querySelector("[data-ikemen-bank]");
    const start = panel.querySelector("[data-ikemen-start]");
    if (bank && start) {
      bank.parentElement.hidden = false;
      buttons.set(start, "Enter");
      let alternate = false;
      bank.addEventListener("click", () => {
        if ([...pointers.values()].some((p) => p.selecting)) return;
        alternate = !alternate;
        bank.setAttribute("aria-pressed", String(alternate));
        bank.textContent = alternate ? "\u5207\u63DB ABC" : "\u5207\u63DB XYZ";
        start.hidden = !alternate;
        for (const [i, cls] of ["light", "heavy", "special"].entries()) {
          const button = panel.querySelector("." + cls);
          const [code, letter, caption] = alternate ? ["Key" + "JKL"[i], "JKL"[i], "XYZ"[i]] : face[cls];
          buttons.set(button, code);
          button.dataset.caption = caption;
          button.textContent = letter;
          button.setAttribute("aria-label", letter + " " + caption);
        }
      }, { signal });
    }
    const edgeQueues = /* @__PURE__ */ new Map();
    const emitted = /* @__PURE__ */ new Set();
    let frame = null;
    function emit2(key, down) {
      if (down) emitted.add(key);
      else emitted.delete(key);
      sendKey(key, down);
    }
    function drain() {
      frame = null;
      for (const [key, edges] of edgeQueues) {
        if (edges.length) emit2(key, edges.shift());
        else edgeQueues.delete(key);
      }
      if (edgeQueues.size) frame = view.requestAnimationFrame(drain);
    }
    function queue(key, down) {
      if (edgeQueues.has(key)) {
        edgeQueues.get(key).push(down);
      } else {
        edgeQueues.set(key, []);
        emit2(key, down);
      }
      if (frame === null) frame = view.requestAnimationFrame(drain);
    }
    function change(key, delta) {
      const before = counts.get(key) || 0, after = before + delta;
      if (after) counts.set(key, after);
      else counts.delete(key);
      if (!before || !after) queue(key, after > 0);
    }
    function keys(contact, next) {
      for (const key of contact.keys) if (!next.includes(key)) change(key, -1);
      for (const key of next) if (!contact.keys.includes(key)) change(key, 1);
      contact.keys = next;
    }
    function updateStickKeys(p, direction) {
      keys(p, direction);
      for (const contact of pointers.values()) if (contact.selecting) contact.direction = [...direction];
    }
    function move(e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      if (p.target === stick) {
        const r = stick.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
        const length = Math.hypot(x, y), factor = 36 / Math.max(1, length);
        stick.firstElementChild.style.transform = "translate(" + x * factor + "%," + y * factor + "%)";
        if (length < 0.24) {
          updateStickKeys(p, []);
          return;
        }
        const octant = (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;
        updateStickKeys(p, [["KeyD"], ["KeyD", "KeyS"], ["KeyS"], ["KeyS", "KeyA"], ["KeyA"], ["KeyA", "KeyW"], ["KeyW"], ["KeyW", "KeyD"]][octant]);
      } else if (p.selecting) preview(p, targetAt(e));
    }
    function targetAt(e) {
      var _a;
      const el = (_a = panel.ownerDocument.elementFromPoint(e.clientX, e.clientY)) == null ? void 0 : _a.closest("[data-opfa-input]");
      return buttons.has(el) ? el : null;
    }
    function preview(p, target) {
      var _a;
      if (p.hover === target) return;
      (_a = p.hover) == null ? void 0 : _a.classList.remove("gesture-target");
      p.hover = target;
      target == null ? void 0 : target.classList.add("gesture-target");
    }
    function cast(target, held, direction) {
      if (!target) return;
      const chord = /* @__PURE__ */ new Set([...direction, "KeyP"]);
      for (const button of [...held, target]) chord.add(buttons.get(button));
      const pulse = { keys: [] };
      pulses.add(pulse);
      keys(pulse, [...chord]);
      pulse.timer = view.setTimeout(() => {
        keys(pulse, []);
        pulses.delete(pulse);
      }, 100);
    }
    function end(id) {
      const p = pointers.get(id);
      if (!p) return;
      if (p.modifier) p.modifier.held.delete(id);
      if (p.selecting) preview(p, null);
      keys(p, []);
      pointers.delete(id);
      if (![...pointers.values()].some((other) => other.target === p.target)) p.target.classList.remove("pressed");
      if (p.target === stick) stick.firstElementChild.style.transform = "";
    }
    function releaseAll() {
      for (const id of [...pointers.keys()]) end(id);
      for (const pulse of pulses) {
        view.clearTimeout(pulse.timer);
        keys(pulse, []);
      }
      pulses.clear();
      if (frame !== null) view.cancelAnimationFrame(frame);
      frame = null;
      edgeQueues.clear();
      for (const key of emitted) emit2(key, false);
    }
    function lift(e) {
      const p = pointers.get(e.pointerId);
      if (p == null ? void 0 : p.selecting) cast(targetAt(e), p.held.values(), p.direction);
      end(e.pointerId);
    }
    for (const el of [stick, ...buttons.keys()]) {
      el.addEventListener("pointerdown", (e) => {
        var _a;
        if (e.button !== 0 || pointers.has(e.pointerId) || el === stick && [...pointers.values()].some((p2) => p2.target === stick)) return;
        e.preventDefault();
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
        }
        const p = { target: el, keys: [] };
        pointers.set(e.pointerId, p);
        el.classList.add("pressed");
        if (el === stick) move(e);
        else if (buttons.get(el) === "KeyP") {
          if ([...pointers.values()].some((other) => other !== p && other.selecting)) {
            end(e.pointerId);
            return;
          }
          p.selecting = true;
          p.direction = [...((_a = [...pointers.values()].find((contact) => contact.target === stick)) == null ? void 0 : _a.keys) || []];
          p.held = /* @__PURE__ */ new Map();
          preview(p, el);
        } else {
          const modifier = [...pointers.values()].find((other) => other.selecting);
          if (modifier && el !== start) {
            p.modifier = modifier;
            modifier.held.set(e.pointerId, el);
          } else keys(p, [buttons.get(el)]);
        }
      }, { signal });
      el.addEventListener("pointermove", move, { signal });
      el.addEventListener("pointerup", lift, { signal });
      for (const event of ["pointercancel", "lostpointercapture"])
        el.addEventListener(event, (e) => end(e.pointerId), { signal });
    }
    view.addEventListener("pointerup", lift, { signal });
    view.addEventListener("pointercancel", (e) => end(e.pointerId), { signal });
    view.addEventListener("blur", releaseAll, { signal });
    panel.ownerDocument.addEventListener("visibilitychange", () => {
      if (panel.ownerDocument.hidden) releaseAll();
    }, { signal });
    view.addEventListener("orientationchange", releaseAll, { signal });
    view.addEventListener("po-fighting-release-inputs", releaseAll, { signal });
    signal.addEventListener("abort", releaseAll, { once: true });
  }
  var init_ikemen_touch = __esm({
    "public/board-fighting/ikemen-touch.mjs"() {
    }
  });

  // public/board-fighting/ikemen-match.mjs
  function describeBout(catalog, request, { stageId, resultFile, cpuLevel = 8, seconds = 99 } = {}) {
    if (!Object.hasOwn(modeControllers, request.mode)) throw new Error("unsupported_local_mode");
    const players = [request.p1, request.p2];
    const pair = players.map((player) => player == null ? void 0 : player.controller).join("/");
    if (!modeControllers[request.mode].includes(pair)) throw new Error("mode_controller_mismatch");
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 999 || !Number.isInteger(cpuLevel) || cpuLevel < 1 || cpuLevel > 8 || !/^save\/voyage-[a-zA-Z0-9_-]+\/result\.txt$/.test(resultFile)) {
      throw new Error("invalid_local_match_options");
    }
    const picks = players.map((player) => {
      const rows = catalog.fighters.filter((fighter) => !fighter.variantOf && fighter.id === player.character);
      if (rows.length !== 1 || !rows[0].definition.startsWith("chars/") || !relativeDef.test(rows[0].definition)) {
        throw new Error("unknown_fighter_definition");
      }
      return rows[0];
    });
    const home = picks[0].stages[0] ?? picks[1].stages[0];
    let stage = catalog.stages[0];
    if (stageId) stage = catalog.stages.find((row) => row.id === stageId);
    else if (home) stage = catalog.stages.find((row) => row.definition === home);
    if (!stage || !stage.definition.startsWith("stages/") || !relativeDef.test(stage.definition)) {
      throw new Error("stage_selection_required");
    }
    const args = [];
    for (const [index, pick] of picks.entries()) {
      const side = "-p" + (index + 1);
      const level = players[index].controller === "cpu" ? cpuLevel : 0;
      const input = index === 1 && pair === "cpu/human" ? 1 : index + 1;
      args.push(side, pick.definition.slice("chars/".length), side + ".ai", String(level), side + ".input", String(input));
    }
    args.push("-s", stage.definition, "-rounds", "1", "-time", String(seconds), "-log", resultFile);
    if (request.mode === "online") args.push("-ip", request.role === "host" ? "" : "peer");
    return { args, mode: request.mode, p1Character: picks[0].id, p2Character: picks[1].id, stage: stage.id };
  }
  function readOneRoundResult(text, engineOutcome) {
    if (typeof text !== "string" || text.length > 262144) throw new Error("invalid_match_stats");
    const lines = text.trimEnd().split(/\r?\n/);
    if (!/^table: 0x[0-9a-f]+ \{$/i.test(lines[0]) || lines.at(-1) !== "}")
      throw new Error("incomplete_match_stats");
    const fields = /* @__PURE__ */ new Map();
    const modern = lines.some((line) => line.startsWith('  ["WinSide"] => '));
    const names = { WinSide: "winTeam", MatchTime: "matchTime", LastRound: "lastRound", Draws: "draws" };
    function put(name, value) {
      if (fields.has(name)) throw new Error("ambiguous_match_stats");
      const number = Number(value);
      if (!Number.isSafeInteger(number) || name !== "winTeam" && number < 0) {
        throw new Error("invalid_match_stats");
      }
      fields.set(name, number);
    }
    for (let i = 1; i < lines.length - 1; i++) {
      const classic = /^  \[(winTeam|p1wins|p2wins|lastRound|matchTime|draws)\] => (-?\d+)$/.exec(lines[i]);
      if (classic) {
        if (modern) throw new Error("mixed_match_stats");
        put(classic[1], classic[2]);
        continue;
      }
      if (!modern) continue;
      const scalar = /^  \["(WinSide|MatchTime|LastRound|Draws)"\] => (-?\d+)$/.exec(lines[i]);
      if (scalar) put(names[scalar[1]], scalar[2]);
      if (/^  \["Wins"\] => table: 0x[0-9a-f]+ \{$/i.test(lines[i])) {
        for (let side = 1; side <= 2; side++) {
          const item = /^ +\[([12])\] => (\d+)$/.exec(lines[++i] || "");
          if (!item || Number(item[1]) !== side) throw new Error("invalid_win_counts");
          put("p" + side + "wins", item[2]);
        }
        if (!/^ +\}$/.test(lines[++i] || "")) throw new Error("invalid_win_counts");
      }
    }
    if (fields.size !== 6 || fields.get("lastRound") < 1 || fields.get("matchTime") < 1)
      throw new Error("no_completed_round");
    const winner = fields.get("winTeam");
    const p1 = fields.get("p1wins"), p2 = fields.get("p2wins");
    if (engineOutcome !== void 0 && ![0, 1, 2].includes(engineOutcome)) {
      throw new Error("match_cancelled_or_interrupted");
    }
    if (winner === 0 && p1 === 1 && p2 === 0 && (engineOutcome === void 0 || engineOutcome === 1)) return 0;
    if (winner === 1 && p2 === 1 && p1 === 0 && (engineOutcome === void 0 || engineOutcome === 2)) return 1;
    if (modern && engineOutcome === 0 && winner === -1 && p1 === 1 && p2 === 1 && fields.get("draws") >= 1 && fields.get("lastRound") >= 2) return 2;
    throw new Error("no_decisive_result");
  }
  function matchResultMessage(binding2, bout, stats, engineOutcome) {
    if (!(binding2 == null ? void 0 : binding2.eventId) || !binding2.matchId || !binding2.nonce || !binding2.providerVersion)
      throw new Error("missing_match_binding");
    return {
      protocol: 1,
      eventId: binding2.eventId,
      matchId: binding2.matchId,
      nonce: binding2.nonce,
      type: "match-result",
      data: {
        winnerSide: readOneRoundResult(stats, engineOutcome),
        mode: bout.mode,
        p1Character: bout.p1Character,
        p2Character: bout.p2Character,
        stage: bout.stage,
        providerVersion: binding2.providerVersion
      }
    };
  }
  var relativeDef, modeControllers;
  var init_ikemen_match = __esm({
    "public/board-fighting/ikemen-match.mjs"() {
      relativeDef = /^(?:[A-Za-z0-9_ -]+\/)*[A-Za-z0-9_ -]+\.def$/i;
      modeControllers = {
        local: ["human/human"],
        online: ["human/human"],
        versusCpu: ["human/cpu", "cpu/human"],
        cpuVsCpu: ["cpu/cpu"]
      };
    }
  });

  // public/board-fighting/installed-content.json with { type: 'json' }
  var installed_content_default;
  var init_installed_content = __esm({
    "public/board-fighting/installed-content.json with { type: 'json' }"() {
      installed_content_default = {
        version: "opfa-install-v1:ddddb40af4de6c43.a20fd8f27a3161b9.4f07f5500db14596.a3452ebbb57bcc53.ecbbf0aa.86f71d4b",
        rosterSha256: "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84",
        archive: {
          name: "opfa-base.zip",
          bytes: 194876289,
          sha256: "a20fd8f27a3161b9d764a8906901921d512f757550e337df05005ee40e89d44f"
        },
        files: {
          core: [
            "ikemen.wasm",
            "ddddb40af4de6c431e160f59237750c88eaaec09615bdc068b8aede1c184e935"
          ],
          go: [
            "wasm_exec.js",
            "0c949f4996f9a89698e4b5c586de32249c3b69b7baadb64d220073cc04acba14"
          ],
          fs: [
            "fs-shim.js",
            "658190b2516b856e07c35ac5ad045db2350e978c78cf4d5c148bb8d418942021"
          ],
          roster: [
            "installation.json",
            "dcaa1822f533f96edf5d5edbb3e00c4deeef7908923fc7ee33942740f770a4c0"
          ],
          index: [
            "moves-index.json",
            "a3452ebbb57bcc53cbc6f99d651a8a4ab7db96466c800a1a5215d7b09fe869c0"
          ],
          hooks: [
            "match-hooks.zip",
            "4f07f5500db14596d4ad652ef0fbcb33a7cad1677490c8c825b2f3f2ef461fc2"
          ],
          online: [
            "ikemen-netplay.wasm",
            "ecbbf0aae13af5c8a6481d83ca9af4a5a14c8bf076fa4e1fadbcbff4bec61e03"
          ],
          onlineHooks: [
            "match-netplay.zip",
            "86f71d4b9cc6b568ae5310f266411c73104e941451744cef55e290c576ff5a38"
          ]
        },
        contentId: "5137bf9ab1809e6a73082eeb6007da548a2d9ca7f15bee9cc83aebb0560b9384"
      };
    }
  });

  // public/board-fighting/ikemen-web-match.mjs
  function fsCall(fs, method, ...args) {
    return new Promise((resolve, reject) => {
      fs[method](...args, (err, value) => err ? reject(err) : resolve(value));
    });
  }
  async function readOutput(fs, path2, limit) {
    const fd = await fsCall(fs, "open", path2, 0, 0);
    try {
      const { size } = await fsCall(fs, "fstat", fd);
      if (!Number.isInteger(size) || size <= 0 || size > limit) throw new Error("invalid_match_stats");
      const buffer = new Uint8Array(size);
      let offset = 0;
      while (offset < size) {
        const count = await fsCall(fs, "read", fd, buffer, offset, size - offset, offset);
        if (count === 0) throw new Error("incomplete_match_stats");
        offset += count;
      }
      return new TextDecoder().decode(buffer);
    } finally {
      await fsCall(fs, "close", fd);
    }
  }
  async function runInstalledWebMatch({
    catalog,
    request,
    stageId,
    engineBytes,
    signal,
    onStarted,
    seconds = 99,
    cpuLevel = 8,
    runtime = globalThis
  }) {
    var _a;
    if ((request == null ? void 0 : request.protocol) !== 1 || ![webEngine, installedVersion].includes(request.providerVersion) || request.role !== "host" && !(request.mode === "online" && request.role === "guest") || !request.eventId || !request.matchId || !request.nonce) throw new Error("unsupported_match_binding");
    signal.throwIfAborted();
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", engineBytes));
    const actual = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (actual !== (request.mode === "online" ? installed_content_default.files.online[1] : coreSha256)) throw new Error("engine_identity_mismatch");
    const directory = "save/voyage-" + crypto.randomUUID();
    const resultFile = directory + "/result.txt";
    const bout = describeBout(catalog, request, { stageId, resultFile, seconds, cpuLevel });
    const go = new runtime.Go();
    const module = await WebAssembly.instantiate(engineBytes, go.importObject);
    signal.throwIfAborted();
    const fs = runtime.fs;
    runtime.process.chdir("/ikemen");
    await fsCall(fs, "mkdir", directory, 448);
    go.argv = ["ikemen", ...bout.args];
    const localConfig = directory + "/local.ini";
    if (request.mode === "local") {
      const defaults = await readOutput(fs, "save/config.ini", 65536);
      const keymap = "\n[Keys_P2]\nup=UP\ndown=DOWN\nleft=LEFT\nright=RIGHT\na=1\nb=2\nc=3\nx=4\ny=5\nz=6\nw=7\nstart=8\n";
      const fd = await fsCall(fs, "open", localConfig, fs.constants.O_CREAT | fs.constants.O_WRONLY | fs.constants.O_EXCL, 384);
      try {
        const bytes = new TextEncoder().encode(defaults + keymap);
        if (await fsCall(fs, "write", fd, bytes, 0, bytes.length, 0) !== bytes.length) throw new Error("local_input_config_incomplete");
      } finally {
        await fsCall(fs, "close", fd);
      }
      go.argv.push("-config", localConfig);
    }
    const audioEvents = new AbortController();
    const resumeAudio = () => {
      var _a2;
      if (!signal.aborted) (_a2 = runtime.__ikemenResumeAudio) == null ? void 0 : _a2.call(runtime);
    };
    for (const event of ["pointerdown", "touchend", "keydown"]) {
      (_a = runtime.addEventListener) == null ? void 0 : _a.call(runtime, event, resumeAudio, { capture: true, passive: true, signal: audioEvents.signal });
    }
    let exitCode, started = false;
    go.exit = (code) => {
      var _a2;
      exitCode = code;
      audioEvents.abort();
      (_a2 = runtime.VoyageIkemenLink) == null ? void 0 : _a2.detach();
      for (const timer of go._scheduledTimeouts.values()) clearTimeout(timer);
      go._scheduledTimeouts.clear();
    };
    async function observeStart() {
      if (started || signal.aborted) return;
      try {
        await fsCall(fs, "stat", directory + "/started");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        return;
      }
      if (started || signal.aborted) return;
      started = true;
      onStarted == null ? void 0 : onStarted({
        protocol: 1,
        eventId: request.eventId,
        matchId: request.matchId,
        nonce: request.nonce,
        type: "match-started",
        data: {
          mode: bout.mode,
          p1Character: bout.p1Character,
          p2Character: bout.p2Character,
          stage: bout.stage,
          providerVersion: request.providerVersion
        }
      });
    }
    let observeError;
    const poll = setInterval(() => {
      if (!observeError && !started) observeStart().catch((error) => {
        observeError = error;
      });
    }, 100);
    try {
      await go.run(module.instance);
      signal.throwIfAborted();
      if (exitCode !== 0) throw new Error("engine_exited_without_result");
      if (observeError) throw observeError;
      await observeStart();
      if (!started) throw new Error("no_playable_round");
      const outcome = await readOutput(fs, directory + "/outcome", 3);
      if (!/^-?[0-2]$/.test(outcome)) throw new Error("invalid_match_outcome");
      const stats = await readOutput(fs, resultFile, 262144);
      signal.throwIfAborted();
      return matchResultMessage(request, bout, stats, Number(outcome));
    } finally {
      audioEvents.abort();
      clearInterval(poll);
      for (const file of [resultFile, localConfig, directory + "/started", directory + "/outcome"]) {
        try {
          await fsCall(fs, "unlink", file);
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
      await fsCall(fs, "rmdir", directory);
    }
  }
  var coreSha256, webEngine, installedVersion;
  var init_ikemen_web_match = __esm({
    "public/board-fighting/ikemen-web-match.mjs"() {
      init_ikemen_match();
      init_installed_content();
      coreSha256 = "ddddb40af4de6c431e160f59237750c88eaaec09615bdc068b8aede1c184e935";
      webEngine = "opfa-ikemen-web:" + coreSha256.slice(0, 32);
      installedVersion = installed_content_default.version;
    }
  });

  // node_modules/peerjs-js-binarypack/dist/binarypack.mjs
  function $e8379818650e2442$var$concatArrayBuffers(bufs) {
    let size = 0;
    for (const buf of bufs) size += buf.byteLength;
    const result = new Uint8Array(size);
    let offset = 0;
    for (const buf of bufs) {
      const view = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      result.set(view, offset);
      offset += buf.byteLength;
    }
    return result;
  }
  function $0cfd7828ad59115f$export$417857010dc9287f(data) {
    const unpacker = new $0cfd7828ad59115f$var$Unpacker(data);
    return unpacker.unpack();
  }
  function $0cfd7828ad59115f$export$2a703dbb0cb35339(data) {
    const packer = new $0cfd7828ad59115f$export$b9ec4b114aa40074();
    const res = packer.pack(data);
    if (res instanceof Promise) return res.then(() => packer.getBuffer());
    return packer.getBuffer();
  }
  var $e8379818650e2442$export$93654d4f2d6cd524, $0cfd7828ad59115f$var$Unpacker, $0cfd7828ad59115f$export$b9ec4b114aa40074;
  var init_binarypack = __esm({
    "node_modules/peerjs-js-binarypack/dist/binarypack.mjs"() {
      $e8379818650e2442$export$93654d4f2d6cd524 = class {
        constructor() {
          this.encoder = new TextEncoder();
          this._pieces = [];
          this._parts = [];
        }
        append_buffer(data) {
          this.flush();
          this._parts.push(data);
        }
        append(data) {
          this._pieces.push(data);
        }
        flush() {
          if (this._pieces.length > 0) {
            const buf = new Uint8Array(this._pieces);
            this._parts.push(buf);
            this._pieces = [];
          }
        }
        toArrayBuffer() {
          const buffer = [];
          for (const part of this._parts) buffer.push(part);
          return $e8379818650e2442$var$concatArrayBuffers(buffer).buffer;
        }
      };
      $0cfd7828ad59115f$var$Unpacker = class {
        constructor(data) {
          this.index = 0;
          this.dataBuffer = data;
          this.dataView = new Uint8Array(this.dataBuffer);
          this.length = this.dataBuffer.byteLength;
        }
        unpack() {
          const type = this.unpack_uint8();
          if (type < 128) return type;
          else if ((type ^ 224) < 32) return (type ^ 224) - 32;
          let size;
          if ((size = type ^ 160) <= 15) return this.unpack_raw(size);
          else if ((size = type ^ 176) <= 15) return this.unpack_string(size);
          else if ((size = type ^ 144) <= 15) return this.unpack_array(size);
          else if ((size = type ^ 128) <= 15) return this.unpack_map(size);
          switch (type) {
            case 192:
              return null;
            case 193:
              return void 0;
            case 194:
              return false;
            case 195:
              return true;
            case 202:
              return this.unpack_float();
            case 203:
              return this.unpack_double();
            case 204:
              return this.unpack_uint8();
            case 205:
              return this.unpack_uint16();
            case 206:
              return this.unpack_uint32();
            case 207:
              return this.unpack_uint64();
            case 208:
              return this.unpack_int8();
            case 209:
              return this.unpack_int16();
            case 210:
              return this.unpack_int32();
            case 211:
              return this.unpack_int64();
            case 212:
              return void 0;
            case 213:
              return void 0;
            case 214:
              return void 0;
            case 215:
              return void 0;
            case 216:
              size = this.unpack_uint16();
              return this.unpack_string(size);
            case 217:
              size = this.unpack_uint32();
              return this.unpack_string(size);
            case 218:
              size = this.unpack_uint16();
              return this.unpack_raw(size);
            case 219:
              size = this.unpack_uint32();
              return this.unpack_raw(size);
            case 220:
              size = this.unpack_uint16();
              return this.unpack_array(size);
            case 221:
              size = this.unpack_uint32();
              return this.unpack_array(size);
            case 222:
              size = this.unpack_uint16();
              return this.unpack_map(size);
            case 223:
              size = this.unpack_uint32();
              return this.unpack_map(size);
          }
        }
        unpack_uint8() {
          const byte = this.dataView[this.index] & 255;
          this.index++;
          return byte;
        }
        unpack_uint16() {
          const bytes = this.read(2);
          const uint16 = (bytes[0] & 255) * 256 + (bytes[1] & 255);
          this.index += 2;
          return uint16;
        }
        unpack_uint32() {
          const bytes = this.read(4);
          const uint32 = ((bytes[0] * 256 + bytes[1]) * 256 + bytes[2]) * 256 + bytes[3];
          this.index += 4;
          return uint32;
        }
        unpack_uint64() {
          const bytes = this.read(8);
          const uint64 = ((((((bytes[0] * 256 + bytes[1]) * 256 + bytes[2]) * 256 + bytes[3]) * 256 + bytes[4]) * 256 + bytes[5]) * 256 + bytes[6]) * 256 + bytes[7];
          this.index += 8;
          return uint64;
        }
        unpack_int8() {
          const uint8 = this.unpack_uint8();
          return uint8 < 128 ? uint8 : uint8 - 256;
        }
        unpack_int16() {
          const uint16 = this.unpack_uint16();
          return uint16 < 32768 ? uint16 : uint16 - 65536;
        }
        unpack_int32() {
          const uint32 = this.unpack_uint32();
          return uint32 < 2 ** 31 ? uint32 : uint32 - 2 ** 32;
        }
        unpack_int64() {
          const uint64 = this.unpack_uint64();
          return uint64 < 2 ** 63 ? uint64 : uint64 - 2 ** 64;
        }
        unpack_raw(size) {
          if (this.length < this.index + size) throw new Error(`BinaryPackFailure: index is out of range ${this.index} ${size} ${this.length}`);
          const buf = this.dataBuffer.slice(this.index, this.index + size);
          this.index += size;
          return buf;
        }
        unpack_string(size) {
          const bytes = this.read(size);
          let i = 0;
          let str = "";
          let c;
          let code;
          while (i < size) {
            c = bytes[i];
            if (c < 160) {
              code = c;
              i++;
            } else if ((c ^ 192) < 32) {
              code = (c & 31) << 6 | bytes[i + 1] & 63;
              i += 2;
            } else if ((c ^ 224) < 16) {
              code = (c & 15) << 12 | (bytes[i + 1] & 63) << 6 | bytes[i + 2] & 63;
              i += 3;
            } else {
              code = (c & 7) << 18 | (bytes[i + 1] & 63) << 12 | (bytes[i + 2] & 63) << 6 | bytes[i + 3] & 63;
              i += 4;
            }
            str += String.fromCodePoint(code);
          }
          this.index += size;
          return str;
        }
        unpack_array(size) {
          const objects = new Array(size);
          for (let i = 0; i < size; i++) objects[i] = this.unpack();
          return objects;
        }
        unpack_map(size) {
          const map = {};
          for (let i = 0; i < size; i++) {
            const key = this.unpack();
            map[key] = this.unpack();
          }
          return map;
        }
        unpack_float() {
          const uint32 = this.unpack_uint32();
          const sign = uint32 >> 31;
          const exp = (uint32 >> 23 & 255) - 127;
          const fraction = uint32 & 8388607 | 8388608;
          return (sign === 0 ? 1 : -1) * fraction * 2 ** (exp - 23);
        }
        unpack_double() {
          const h32 = this.unpack_uint32();
          const l32 = this.unpack_uint32();
          const sign = h32 >> 31;
          const exp = (h32 >> 20 & 2047) - 1023;
          const hfrac = h32 & 1048575 | 1048576;
          const frac = hfrac * 2 ** (exp - 20) + l32 * 2 ** (exp - 52);
          return (sign === 0 ? 1 : -1) * frac;
        }
        read(length) {
          const j = this.index;
          if (j + length <= this.length) return this.dataView.subarray(j, j + length);
          else throw new Error("BinaryPackFailure: read index out of range");
        }
      };
      $0cfd7828ad59115f$export$b9ec4b114aa40074 = class {
        getBuffer() {
          return this._bufferBuilder.toArrayBuffer();
        }
        pack(value) {
          if (typeof value === "string") this.pack_string(value);
          else if (typeof value === "number") {
            if (Math.floor(value) === value) this.pack_integer(value);
            else this.pack_double(value);
          } else if (typeof value === "boolean") {
            if (value === true) this._bufferBuilder.append(195);
            else if (value === false) this._bufferBuilder.append(194);
          } else if (value === void 0) this._bufferBuilder.append(192);
          else if (typeof value === "object") {
            if (value === null) this._bufferBuilder.append(192);
            else {
              const constructor = value.constructor;
              if (value instanceof Array) {
                const res = this.pack_array(value);
                if (res instanceof Promise) return res.then(() => this._bufferBuilder.flush());
              } else if (value instanceof ArrayBuffer) this.pack_bin(new Uint8Array(value));
              else if ("BYTES_PER_ELEMENT" in value) {
                const v = value;
                this.pack_bin(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
              } else if (value instanceof Date) this.pack_string(value.toString());
              else if (value instanceof Blob) return value.arrayBuffer().then((buffer) => {
                this.pack_bin(new Uint8Array(buffer));
                this._bufferBuilder.flush();
              });
              else if (constructor == Object || constructor.toString().startsWith("class")) {
                const res = this.pack_object(value);
                if (res instanceof Promise) return res.then(() => this._bufferBuilder.flush());
              } else throw new Error(`Type "${constructor.toString()}" not yet supported`);
            }
          } else throw new Error(`Type "${typeof value}" not yet supported`);
          this._bufferBuilder.flush();
        }
        pack_bin(blob) {
          const length = blob.length;
          if (length <= 15) this.pack_uint8(160 + length);
          else if (length <= 65535) {
            this._bufferBuilder.append(218);
            this.pack_uint16(length);
          } else if (length <= 4294967295) {
            this._bufferBuilder.append(219);
            this.pack_uint32(length);
          } else throw new Error("Invalid length");
          this._bufferBuilder.append_buffer(blob);
        }
        pack_string(str) {
          const encoded = this._textEncoder.encode(str);
          const length = encoded.length;
          if (length <= 15) this.pack_uint8(176 + length);
          else if (length <= 65535) {
            this._bufferBuilder.append(216);
            this.pack_uint16(length);
          } else if (length <= 4294967295) {
            this._bufferBuilder.append(217);
            this.pack_uint32(length);
          } else throw new Error("Invalid length");
          this._bufferBuilder.append_buffer(encoded);
        }
        pack_array(ary) {
          const length = ary.length;
          if (length <= 15) this.pack_uint8(144 + length);
          else if (length <= 65535) {
            this._bufferBuilder.append(220);
            this.pack_uint16(length);
          } else if (length <= 4294967295) {
            this._bufferBuilder.append(221);
            this.pack_uint32(length);
          } else throw new Error("Invalid length");
          const packNext = (index) => {
            if (index < length) {
              const res = this.pack(ary[index]);
              if (res instanceof Promise) return res.then(() => packNext(index + 1));
              return packNext(index + 1);
            }
          };
          return packNext(0);
        }
        pack_integer(num) {
          if (num >= -32 && num <= 127) this._bufferBuilder.append(num & 255);
          else if (num >= 0 && num <= 255) {
            this._bufferBuilder.append(204);
            this.pack_uint8(num);
          } else if (num >= -128 && num <= 127) {
            this._bufferBuilder.append(208);
            this.pack_int8(num);
          } else if (num >= 0 && num <= 65535) {
            this._bufferBuilder.append(205);
            this.pack_uint16(num);
          } else if (num >= -32768 && num <= 32767) {
            this._bufferBuilder.append(209);
            this.pack_int16(num);
          } else if (num >= 0 && num <= 4294967295) {
            this._bufferBuilder.append(206);
            this.pack_uint32(num);
          } else if (num >= -2147483648 && num <= 2147483647) {
            this._bufferBuilder.append(210);
            this.pack_int32(num);
          } else if (num >= -9223372036854776e3 && num <= 9223372036854776e3) {
            this._bufferBuilder.append(211);
            this.pack_int64(num);
          } else if (num >= 0 && num <= 18446744073709552e3) {
            this._bufferBuilder.append(207);
            this.pack_uint64(num);
          } else throw new Error("Invalid integer");
        }
        pack_double(num) {
          let sign = 0;
          if (num < 0) {
            sign = 1;
            num = -num;
          }
          const exp = Math.floor(Math.log(num) / Math.LN2);
          const frac0 = num / 2 ** exp - 1;
          const frac1 = Math.floor(frac0 * 2 ** 52);
          const b32 = 2 ** 32;
          const h32 = sign << 31 | exp + 1023 << 20 | frac1 / b32 & 1048575;
          const l32 = frac1 % b32;
          this._bufferBuilder.append(203);
          this.pack_int32(h32);
          this.pack_int32(l32);
        }
        pack_object(obj) {
          const keys = Object.keys(obj);
          const length = keys.length;
          if (length <= 15) this.pack_uint8(128 + length);
          else if (length <= 65535) {
            this._bufferBuilder.append(222);
            this.pack_uint16(length);
          } else if (length <= 4294967295) {
            this._bufferBuilder.append(223);
            this.pack_uint32(length);
          } else throw new Error("Invalid length");
          const packNext = (index) => {
            if (index < keys.length) {
              const prop = keys[index];
              if (obj.hasOwnProperty(prop)) {
                this.pack(prop);
                const res = this.pack(obj[prop]);
                if (res instanceof Promise) return res.then(() => packNext(index + 1));
              }
              return packNext(index + 1);
            }
          };
          return packNext(0);
        }
        pack_uint8(num) {
          this._bufferBuilder.append(num);
        }
        pack_uint16(num) {
          this._bufferBuilder.append(num >> 8);
          this._bufferBuilder.append(num & 255);
        }
        pack_uint32(num) {
          const n = num & 4294967295;
          this._bufferBuilder.append((n & 4278190080) >>> 24);
          this._bufferBuilder.append((n & 16711680) >>> 16);
          this._bufferBuilder.append((n & 65280) >>> 8);
          this._bufferBuilder.append(n & 255);
        }
        pack_uint64(num) {
          const high = num / 2 ** 32;
          const low = num % 2 ** 32;
          this._bufferBuilder.append((high & 4278190080) >>> 24);
          this._bufferBuilder.append((high & 16711680) >>> 16);
          this._bufferBuilder.append((high & 65280) >>> 8);
          this._bufferBuilder.append(high & 255);
          this._bufferBuilder.append((low & 4278190080) >>> 24);
          this._bufferBuilder.append((low & 16711680) >>> 16);
          this._bufferBuilder.append((low & 65280) >>> 8);
          this._bufferBuilder.append(low & 255);
        }
        pack_int8(num) {
          this._bufferBuilder.append(num & 255);
        }
        pack_int16(num) {
          this._bufferBuilder.append((num & 65280) >> 8);
          this._bufferBuilder.append(num & 255);
        }
        pack_int32(num) {
          this._bufferBuilder.append(num >>> 24 & 255);
          this._bufferBuilder.append((num & 16711680) >>> 16);
          this._bufferBuilder.append((num & 65280) >>> 8);
          this._bufferBuilder.append(num & 255);
        }
        pack_int64(num) {
          const high = Math.floor(num / 2 ** 32);
          const low = num % 2 ** 32;
          this._bufferBuilder.append((high & 4278190080) >>> 24);
          this._bufferBuilder.append((high & 16711680) >>> 16);
          this._bufferBuilder.append((high & 65280) >>> 8);
          this._bufferBuilder.append(high & 255);
          this._bufferBuilder.append((low & 4278190080) >>> 24);
          this._bufferBuilder.append((low & 16711680) >>> 16);
          this._bufferBuilder.append((low & 65280) >>> 8);
          this._bufferBuilder.append(low & 255);
        }
        constructor() {
          this._bufferBuilder = new (0, $e8379818650e2442$export$93654d4f2d6cd524)();
          this._textEncoder = new TextEncoder();
        }
      };
    }
  });

  // node_modules/webrtc-adapter/src/js/utils.js
  function extractVersion(uastring, expr, pos) {
    const match = uastring.match(expr);
    return match && match.length >= pos && parseFloat(match[pos], 10);
  }
  function wrapPeerConnectionEvent(window2, eventNameToWrap, wrapper) {
    if (!window2.RTCPeerConnection) {
      return;
    }
    const addEventListener = Object.getOwnPropertyDescriptor(
      EventTarget.prototype,
      "addEventListener"
    );
    if (!addEventListener.writable) {
      log("Unable to polyfill events");
      return;
    }
    const proto = window2.RTCPeerConnection.prototype;
    const nativeAddEventListener = proto.addEventListener;
    proto.addEventListener = function(nativeEventName, cb) {
      if (nativeEventName !== eventNameToWrap) {
        return nativeAddEventListener.apply(this, arguments);
      }
      const wrappedCallback = (e) => {
        const modifiedEvent = wrapper(e);
        if (modifiedEvent) {
          if (cb.handleEvent) {
            cb.handleEvent(modifiedEvent);
          } else {
            cb(modifiedEvent);
          }
        }
      };
      this._eventMap = this._eventMap || {};
      if (!this._eventMap[eventNameToWrap]) {
        this._eventMap[eventNameToWrap] = /* @__PURE__ */ new Map();
      }
      this._eventMap[eventNameToWrap].set(cb, wrappedCallback);
      return nativeAddEventListener.apply(this, [
        nativeEventName,
        wrappedCallback
      ]);
    };
    const nativeRemoveEventListener = proto.removeEventListener;
    proto.removeEventListener = function(nativeEventName, cb) {
      if (nativeEventName !== eventNameToWrap || !this._eventMap || !this._eventMap[eventNameToWrap]) {
        return nativeRemoveEventListener.apply(this, arguments);
      }
      if (!this._eventMap[eventNameToWrap].has(cb)) {
        return nativeRemoveEventListener.apply(this, arguments);
      }
      const unwrappedCb = this._eventMap[eventNameToWrap].get(cb);
      this._eventMap[eventNameToWrap].delete(cb);
      if (this._eventMap[eventNameToWrap].size === 0) {
        delete this._eventMap[eventNameToWrap];
      }
      if (Object.keys(this._eventMap).length === 0) {
        delete this._eventMap;
      }
      return nativeRemoveEventListener.apply(this, [
        nativeEventName,
        unwrappedCb
      ]);
    };
    Object.defineProperty(proto, "on" + eventNameToWrap, {
      get() {
        return this["_on" + eventNameToWrap];
      },
      set(cb) {
        if (this["_on" + eventNameToWrap]) {
          this.removeEventListener(
            eventNameToWrap,
            this["_on" + eventNameToWrap]
          );
          delete this["_on" + eventNameToWrap];
        }
        if (cb) {
          this.addEventListener(
            eventNameToWrap,
            this["_on" + eventNameToWrap] = cb
          );
        }
      },
      enumerable: true,
      configurable: true
    });
  }
  function disableLog(bool) {
    if (typeof bool !== "boolean") {
      return new Error("Argument type: " + typeof bool + ". Please use a boolean.");
    }
    logDisabled_ = bool;
    return bool ? "adapter.js logging disabled" : "adapter.js logging enabled";
  }
  function disableWarnings(bool) {
    if (typeof bool !== "boolean") {
      return new Error("Argument type: " + typeof bool + ". Please use a boolean.");
    }
    deprecationWarnings_ = !bool;
    return "adapter.js deprecation warnings " + (bool ? "disabled" : "enabled");
  }
  function log() {
    if (typeof window === "object") {
      if (logDisabled_) {
        return;
      }
      if (typeof console !== "undefined" && typeof console.log === "function") {
        console.log.apply(console, arguments);
      }
    }
  }
  function deprecated(oldMethod, newMethod) {
    if (!deprecationWarnings_) {
      return;
    }
    console.warn(oldMethod + " is deprecated, please use " + newMethod + " instead.");
  }
  function detectBrowser(window2) {
    const result = { browser: null, version: null };
    if (typeof window2 === "undefined" || !window2.navigator || !window2.navigator.userAgent) {
      result.browser = "Not a browser.";
      return result;
    }
    const { navigator: navigator2 } = window2;
    if (navigator2.userAgentData && navigator2.userAgentData.brands) {
      const chromium = navigator2.userAgentData.brands.find((brand) => {
        return brand.brand === "Chromium";
      });
      if (chromium) {
        const version = parseInt(chromium.version, 10);
        if (version >= 90) {
          return { browser: "chrome", version };
        }
      }
    }
    if (navigator2.mozGetUserMedia) {
      result.browser = "firefox";
      result.version = parseInt(extractVersion(
        navigator2.userAgent,
        /Firefox\/(\d+)\./,
        1
      ));
    } else if (navigator2.webkitGetUserMedia || window2.isSecureContext === false && window2.webkitRTCPeerConnection) {
      result.browser = "chrome";
      result.version = parseInt(extractVersion(
        navigator2.userAgent,
        /Chrom(e|ium)\/(\d+)\./,
        2
      )) || null;
    } else if (window2.RTCPeerConnection && navigator2.userAgent.match(/AppleWebKit\/(\d+)\./)) {
      result.browser = "safari";
      result.version = parseInt(extractVersion(
        navigator2.userAgent,
        /AppleWebKit\/(\d+)\./,
        1
      ));
      result.supportsUnifiedPlan = window2.RTCRtpTransceiver && "currentDirection" in window2.RTCRtpTransceiver.prototype;
      result._safariVersion = extractVersion(
        navigator2.userAgent,
        /Version\/(\d+(\.?\d+))/,
        1
      );
    } else {
      result.browser = "Not a supported browser.";
      return result;
    }
    return result;
  }
  function isObject(val) {
    return Object.prototype.toString.call(val) === "[object Object]";
  }
  function compactObject(data) {
    if (!isObject(data)) {
      return data;
    }
    return Object.keys(data).reduce(function(accumulator, key) {
      const isObj = isObject(data[key]);
      const value = isObj ? compactObject(data[key]) : data[key];
      const isEmptyObject = isObj && !Object.keys(value).length;
      if (value === void 0 || isEmptyObject) {
        return accumulator;
      }
      return Object.assign(accumulator, { [key]: value });
    }, {});
  }
  function walkStats(stats, base, resultSet) {
    if (!base || resultSet.has(base.id)) {
      return;
    }
    resultSet.set(base.id, base);
    Object.keys(base).forEach((name) => {
      if (name.endsWith("Id")) {
        walkStats(stats, stats.get(base[name]), resultSet);
      } else if (name.endsWith("Ids")) {
        base[name].forEach((id) => {
          walkStats(stats, stats.get(id), resultSet);
        });
      }
    });
  }
  function filterStats(result, track, outbound) {
    const streamStatsType = outbound ? "outbound-rtp" : "inbound-rtp";
    const filteredResult = /* @__PURE__ */ new Map();
    if (track === null) {
      return filteredResult;
    }
    const trackStats = [];
    result.forEach((value) => {
      if (value.type === "track" && value.trackIdentifier === track.id) {
        trackStats.push(value);
      }
    });
    trackStats.forEach((trackStat) => {
      result.forEach((stats) => {
        if (stats.type === streamStatsType && stats.trackId === trackStat.id) {
          walkStats(result, stats, filteredResult);
        }
      });
    });
    return filteredResult;
  }
  var logDisabled_, deprecationWarnings_;
  var init_utils = __esm({
    "node_modules/webrtc-adapter/src/js/utils.js"() {
      "use strict";
      logDisabled_ = true;
      deprecationWarnings_ = true;
    }
  });

  // node_modules/webrtc-adapter/src/js/chrome/getusermedia.js
  function shimGetUserMedia(window2, browserDetails) {
    if (browserDetails.version >= 64) {
      return;
    }
    const navigator2 = window2 && window2.navigator;
    if (!navigator2.mediaDevices) {
      return;
    }
    const constraintsToChrome_ = function(c) {
      if (typeof c !== "object" || c.mandatory || c.optional) {
        return c;
      }
      const cc = {};
      Object.keys(c).forEach((key) => {
        if (key === "require" || key === "advanced" || key === "mediaSource") {
          return;
        }
        const r = typeof c[key] === "object" ? c[key] : { ideal: c[key] };
        if (r.exact !== void 0 && typeof r.exact === "number") {
          r.min = r.max = r.exact;
        }
        const oldname_ = function(prefix, name) {
          if (prefix) {
            return prefix + name.charAt(0).toUpperCase() + name.slice(1);
          }
          return name === "deviceId" ? "sourceId" : name;
        };
        if (r.ideal !== void 0) {
          cc.optional = cc.optional || [];
          let oc = {};
          if (typeof r.ideal === "number") {
            oc[oldname_("min", key)] = r.ideal;
            cc.optional.push(oc);
            oc = {};
            oc[oldname_("max", key)] = r.ideal;
            cc.optional.push(oc);
          } else {
            oc[oldname_("", key)] = r.ideal;
            cc.optional.push(oc);
          }
        }
        if (r.exact !== void 0 && typeof r.exact !== "number") {
          cc.mandatory = cc.mandatory || {};
          cc.mandatory[oldname_("", key)] = r.exact;
        } else {
          ["min", "max"].forEach((mix) => {
            if (r[mix] !== void 0) {
              cc.mandatory = cc.mandatory || {};
              cc.mandatory[oldname_(mix, key)] = r[mix];
            }
          });
        }
      });
      if (c.advanced) {
        cc.optional = (cc.optional || []).concat(c.advanced);
      }
      return cc;
    };
    const shimConstraints_ = function(constraints, func) {
      if (browserDetails.version >= 61) {
        return func(constraints);
      }
      constraints = JSON.parse(JSON.stringify(constraints));
      if (constraints && typeof constraints.audio === "object") {
        const remap = function(obj, a, b) {
          if (a in obj && !(b in obj)) {
            obj[b] = obj[a];
            delete obj[a];
          }
        };
        constraints = JSON.parse(JSON.stringify(constraints));
        remap(constraints.audio, "autoGainControl", "googAutoGainControl");
        remap(constraints.audio, "noiseSuppression", "googNoiseSuppression");
        constraints.audio = constraintsToChrome_(constraints.audio);
      }
      if (constraints && typeof constraints.video === "object") {
        let face = constraints.video.facingMode;
        face = face && (typeof face === "object" ? face : { ideal: face });
        const getSupportedFacingModeLies = browserDetails.version < 66;
        if (face && (face.exact === "user" || face.exact === "environment" || face.ideal === "user" || face.ideal === "environment") && !(navigator2.mediaDevices.getSupportedConstraints && navigator2.mediaDevices.getSupportedConstraints().facingMode && !getSupportedFacingModeLies)) {
          delete constraints.video.facingMode;
          let matches;
          if (face.exact === "environment" || face.ideal === "environment") {
            matches = ["back", "rear"];
          } else if (face.exact === "user" || face.ideal === "user") {
            matches = ["front"];
          }
          if (matches) {
            return navigator2.mediaDevices.enumerateDevices().then((devices) => {
              devices = devices.filter((d) => d.kind === "videoinput");
              let dev = devices.find((d) => matches.some((match) => d.label.toLowerCase().includes(match)));
              if (!dev && devices.length && matches.includes("back")) {
                dev = devices[devices.length - 1];
              }
              if (dev) {
                constraints.video.deviceId = face.exact ? { exact: dev.deviceId } : { ideal: dev.deviceId };
              }
              constraints.video = constraintsToChrome_(constraints.video);
              logging("chrome: " + JSON.stringify(constraints));
              return func(constraints);
            });
          }
        }
        constraints.video = constraintsToChrome_(constraints.video);
      }
      logging("chrome: " + JSON.stringify(constraints));
      return func(constraints);
    };
    const shimError_ = function(e) {
      if (browserDetails.version >= 64) {
        return e;
      }
      return {
        name: {
          PermissionDeniedError: "NotAllowedError",
          PermissionDismissedError: "NotAllowedError",
          InvalidStateError: "NotAllowedError",
          DevicesNotFoundError: "NotFoundError",
          ConstraintNotSatisfiedError: "OverconstrainedError",
          TrackStartError: "NotReadableError",
          MediaDeviceFailedDueToShutdown: "NotAllowedError",
          MediaDeviceKillSwitchOn: "NotAllowedError",
          TabCaptureError: "AbortError",
          ScreenCaptureError: "AbortError",
          DeviceCaptureError: "AbortError"
        }[e.name] || e.name,
        message: e.message,
        constraint: e.constraint || e.constraintName,
        toString() {
          return this.name + (this.message && ": ") + this.message;
        }
      };
    };
    const getUserMedia_ = function(constraints, onSuccess, onError) {
      shimConstraints_(constraints, (c) => {
        navigator2.webkitGetUserMedia(c, onSuccess, (e) => {
          if (onError) {
            onError(shimError_(e));
          }
        });
      });
    };
    navigator2.getUserMedia = getUserMedia_.bind(navigator2);
    if (navigator2.mediaDevices.getUserMedia) {
      const origGetUserMedia = navigator2.mediaDevices.getUserMedia.bind(navigator2.mediaDevices);
      navigator2.mediaDevices.getUserMedia = function(cs) {
        return shimConstraints_(cs, (c) => origGetUserMedia(c).then((stream) => {
          if (c.audio && !stream.getAudioTracks().length || c.video && !stream.getVideoTracks().length) {
            stream.getTracks().forEach((track) => {
              track.stop();
            });
            throw new DOMException("", "NotFoundError");
          }
          return stream;
        }, (e) => Promise.reject(shimError_(e))));
      };
    }
  }
  var logging;
  var init_getusermedia = __esm({
    "node_modules/webrtc-adapter/src/js/chrome/getusermedia.js"() {
      "use strict";
      init_utils();
      logging = log;
    }
  });

  // node_modules/webrtc-adapter/src/js/chrome/chrome_shim.js
  var chrome_shim_exports = {};
  __export(chrome_shim_exports, {
    fixNegotiationNeeded: () => fixNegotiationNeeded,
    shimAddTrackRemoveTrack: () => shimAddTrackRemoveTrack,
    shimAddTrackRemoveTrackWithNative: () => shimAddTrackRemoveTrackWithNative,
    shimGetSendersWithDtmf: () => shimGetSendersWithDtmf,
    shimGetUserMedia: () => shimGetUserMedia,
    shimMediaStream: () => shimMediaStream,
    shimOnTrack: () => shimOnTrack,
    shimPeerConnection: () => shimPeerConnection,
    shimSenderReceiverGetStats: () => shimSenderReceiverGetStats
  });
  function shimMediaStream(window2) {
    window2.MediaStream = window2.MediaStream || window2.webkitMediaStream;
  }
  function shimOnTrack(window2, browserDetails) {
    if (browserDetails.version > 102) {
      return;
    }
    if (typeof window2 === "object" && window2.RTCPeerConnection && !("ontrack" in window2.RTCPeerConnection.prototype)) {
      Object.defineProperty(window2.RTCPeerConnection.prototype, "ontrack", {
        get() {
          return this._ontrack;
        },
        set(f) {
          if (this._ontrack) {
            this.removeEventListener("track", this._ontrack);
          }
          this.addEventListener("track", this._ontrack = f);
        },
        enumerable: true,
        configurable: true
      });
      const origSetRemoteDescription = window2.RTCPeerConnection.prototype.setRemoteDescription;
      window2.RTCPeerConnection.prototype.setRemoteDescription = function setRemoteDescription() {
        if (!this._ontrackpoly) {
          this._ontrackpoly = (e) => {
            e.stream.addEventListener("addtrack", (te) => {
              let receiver;
              if (window2.RTCPeerConnection.prototype.getReceivers) {
                receiver = this.getReceivers().find((r) => r.track && r.track.id === te.track.id);
              } else {
                receiver = { track: te.track };
              }
              const event = new Event("track");
              event.track = te.track;
              event.receiver = receiver;
              event.transceiver = { receiver };
              event.streams = [e.stream];
              this.dispatchEvent(event);
            });
            e.stream.getTracks().forEach((track) => {
              let receiver;
              if (window2.RTCPeerConnection.prototype.getReceivers) {
                receiver = this.getReceivers().find((r) => r.track && r.track.id === track.id);
              } else {
                receiver = { track };
              }
              const event = new Event("track");
              event.track = track;
              event.receiver = receiver;
              event.transceiver = { receiver };
              event.streams = [e.stream];
              this.dispatchEvent(event);
            });
          };
          this.addEventListener("addstream", this._ontrackpoly);
        }
        return origSetRemoteDescription.apply(this, arguments);
      };
    } else {
      wrapPeerConnectionEvent(window2, "track", (e) => {
        if (!e.transceiver) {
          Object.defineProperty(
            e,
            "transceiver",
            { value: { receiver: e.receiver } }
          );
        }
        return e;
      });
    }
  }
  function shimGetSendersWithDtmf(window2) {
    if (typeof window2 === "object" && window2.RTCPeerConnection && !("getSenders" in window2.RTCPeerConnection.prototype) && "createDTMFSender" in window2.RTCPeerConnection.prototype) {
      const shimSenderWithDtmf = function(pc, track) {
        return {
          track,
          get dtmf() {
            if (this._dtmf === void 0) {
              if (track.kind === "audio") {
                this._dtmf = pc.createDTMFSender(track);
              } else {
                this._dtmf = null;
              }
            }
            return this._dtmf;
          },
          _pc: pc
        };
      };
      if (!window2.RTCPeerConnection.prototype.getSenders) {
        window2.RTCPeerConnection.prototype.getSenders = function getSenders() {
          this._senders = this._senders || [];
          return this._senders.slice();
        };
        const origAddTrack = window2.RTCPeerConnection.prototype.addTrack;
        window2.RTCPeerConnection.prototype.addTrack = function addTrack(track, stream) {
          let sender = origAddTrack.apply(this, arguments);
          if (!sender) {
            sender = shimSenderWithDtmf(this, track);
            this._senders.push(sender);
          }
          return sender;
        };
        const origRemoveTrack = window2.RTCPeerConnection.prototype.removeTrack;
        window2.RTCPeerConnection.prototype.removeTrack = function removeTrack(sender) {
          origRemoveTrack.apply(this, arguments);
          const idx = this._senders.indexOf(sender);
          if (idx !== -1) {
            this._senders.splice(idx, 1);
          }
        };
      }
      const origAddStream = window2.RTCPeerConnection.prototype.addStream;
      window2.RTCPeerConnection.prototype.addStream = function addStream(stream) {
        this._senders = this._senders || [];
        origAddStream.apply(this, [stream]);
        stream.getTracks().forEach((track) => {
          this._senders.push(shimSenderWithDtmf(this, track));
        });
      };
      const origRemoveStream = window2.RTCPeerConnection.prototype.removeStream;
      window2.RTCPeerConnection.prototype.removeStream = function removeStream(stream) {
        this._senders = this._senders || [];
        origRemoveStream.apply(this, [stream]);
        stream.getTracks().forEach((track) => {
          const sender = this._senders.find((s) => s.track === track);
          if (sender) {
            this._senders.splice(this._senders.indexOf(sender), 1);
          }
        });
      };
    } else if (typeof window2 === "object" && window2.RTCPeerConnection && "getSenders" in window2.RTCPeerConnection.prototype && "createDTMFSender" in window2.RTCPeerConnection.prototype && window2.RTCRtpSender && !("dtmf" in window2.RTCRtpSender.prototype)) {
      const origGetSenders = window2.RTCPeerConnection.prototype.getSenders;
      window2.RTCPeerConnection.prototype.getSenders = function getSenders() {
        const senders = origGetSenders.apply(this, []);
        senders.forEach((sender) => sender._pc = this);
        return senders;
      };
      Object.defineProperty(window2.RTCRtpSender.prototype, "dtmf", {
        get() {
          if (this._dtmf === void 0) {
            if (this.track.kind === "audio") {
              this._dtmf = this._pc.createDTMFSender(this.track);
            } else {
              this._dtmf = null;
            }
          }
          return this._dtmf;
        }
      });
    }
  }
  function shimSenderReceiverGetStats(window2, browserDetails) {
    if (browserDetails.version >= 67) {
      return;
    }
    if (!(typeof window2 === "object" && window2.RTCPeerConnection && window2.RTCRtpSender && window2.RTCRtpReceiver)) {
      return;
    }
    if (!("getStats" in window2.RTCRtpSender.prototype)) {
      const origGetSenders = window2.RTCPeerConnection.prototype.getSenders;
      if (origGetSenders) {
        window2.RTCPeerConnection.prototype.getSenders = function getSenders() {
          const senders = origGetSenders.apply(this, []);
          senders.forEach((sender) => sender._pc = this);
          return senders;
        };
      }
      const origAddTrack = window2.RTCPeerConnection.prototype.addTrack;
      if (origAddTrack) {
        window2.RTCPeerConnection.prototype.addTrack = function addTrack() {
          const sender = origAddTrack.apply(this, arguments);
          sender._pc = this;
          return sender;
        };
      }
      window2.RTCRtpSender.prototype.getStats = function getStats() {
        const sender = this;
        return this._pc.getStats().then((result) => (
          /* Note: this will include stats of all senders that
           *   send a track with the same id as sender.track as
           *   it is not possible to identify the RTCRtpSender.
           */
          filterStats(result, sender.track, true)
        ));
      };
    }
    if (!("getStats" in window2.RTCRtpReceiver.prototype)) {
      const origGetReceivers = window2.RTCPeerConnection.prototype.getReceivers;
      if (origGetReceivers) {
        window2.RTCPeerConnection.prototype.getReceivers = function getReceivers() {
          const receivers = origGetReceivers.apply(this, []);
          receivers.forEach((receiver) => receiver._pc = this);
          return receivers;
        };
      }
      wrapPeerConnectionEvent(window2, "track", (e) => {
        e.receiver._pc = e.srcElement;
        return e;
      });
      window2.RTCRtpReceiver.prototype.getStats = function getStats() {
        const receiver = this;
        return this._pc.getStats().then((result) => filterStats(result, receiver.track, false));
      };
    }
    if (!("getStats" in window2.RTCRtpSender.prototype && "getStats" in window2.RTCRtpReceiver.prototype)) {
      return;
    }
    const origGetStats = window2.RTCPeerConnection.prototype.getStats;
    window2.RTCPeerConnection.prototype.getStats = function getStats() {
      if (arguments.length > 0 && arguments[0] instanceof window2.MediaStreamTrack) {
        const track = arguments[0];
        let sender;
        let receiver;
        let err;
        this.getSenders().forEach((s) => {
          if (s.track === track) {
            if (sender) {
              err = true;
            } else {
              sender = s;
            }
          }
        });
        this.getReceivers().forEach((r) => {
          if (r.track === track) {
            if (receiver) {
              err = true;
            } else {
              receiver = r;
            }
          }
          return r.track === track;
        });
        if (err || sender && receiver) {
          return Promise.reject(new DOMException(
            "There are more than one sender or receiver for the track.",
            "InvalidAccessError"
          ));
        } else if (sender) {
          return sender.getStats();
        } else if (receiver) {
          return receiver.getStats();
        }
        return Promise.reject(new DOMException(
          "There is no sender or receiver for the track.",
          "InvalidAccessError"
        ));
      }
      return origGetStats.apply(this, arguments);
    };
  }
  function shimAddTrackRemoveTrackWithNative(window2) {
    window2.RTCPeerConnection.prototype.getLocalStreams = function getLocalStreams() {
      this._shimmedLocalStreams = this._shimmedLocalStreams || {};
      return Object.keys(this._shimmedLocalStreams).map((streamId) => this._shimmedLocalStreams[streamId][0]);
    };
    const origAddTrack = window2.RTCPeerConnection.prototype.addTrack;
    window2.RTCPeerConnection.prototype.addTrack = function addTrack(track, stream) {
      if (!stream) {
        return origAddTrack.apply(this, arguments);
      }
      this._shimmedLocalStreams = this._shimmedLocalStreams || {};
      const sender = origAddTrack.apply(this, arguments);
      if (!this._shimmedLocalStreams[stream.id]) {
        this._shimmedLocalStreams[stream.id] = [stream, sender];
      } else if (this._shimmedLocalStreams[stream.id].indexOf(sender) === -1) {
        this._shimmedLocalStreams[stream.id].push(sender);
      }
      return sender;
    };
    const origAddStream = window2.RTCPeerConnection.prototype.addStream;
    window2.RTCPeerConnection.prototype.addStream = function addStream(stream) {
      this._shimmedLocalStreams = this._shimmedLocalStreams || {};
      stream.getTracks().forEach((track) => {
        const alreadyExists = this.getSenders().find((s) => s.track === track);
        if (alreadyExists) {
          throw new DOMException(
            "Track already exists.",
            "InvalidAccessError"
          );
        }
      });
      const existingSenders = this.getSenders();
      origAddStream.apply(this, arguments);
      const newSenders = this.getSenders().filter((newSender) => existingSenders.indexOf(newSender) === -1);
      this._shimmedLocalStreams[stream.id] = [stream].concat(newSenders);
    };
    const origRemoveStream = window2.RTCPeerConnection.prototype.removeStream;
    window2.RTCPeerConnection.prototype.removeStream = function removeStream(stream) {
      this._shimmedLocalStreams = this._shimmedLocalStreams || {};
      delete this._shimmedLocalStreams[stream.id];
      return origRemoveStream.apply(this, arguments);
    };
    const origRemoveTrack = window2.RTCPeerConnection.prototype.removeTrack;
    window2.RTCPeerConnection.prototype.removeTrack = function removeTrack(sender) {
      this._shimmedLocalStreams = this._shimmedLocalStreams || {};
      if (sender) {
        Object.keys(this._shimmedLocalStreams).forEach((streamId) => {
          const idx = this._shimmedLocalStreams[streamId].indexOf(sender);
          if (idx !== -1) {
            this._shimmedLocalStreams[streamId].splice(idx, 1);
          }
          if (this._shimmedLocalStreams[streamId].length === 1) {
            delete this._shimmedLocalStreams[streamId];
          }
        });
      }
      return origRemoveTrack.apply(this, arguments);
    };
  }
  function shimAddTrackRemoveTrack(window2, browserDetails) {
    if (!window2.RTCPeerConnection) {
      return;
    }
    if (window2.RTCPeerConnection.prototype.addTrack && browserDetails.version >= 65) {
      return shimAddTrackRemoveTrackWithNative(window2);
    }
    const origGetLocalStreams = window2.RTCPeerConnection.prototype.getLocalStreams;
    window2.RTCPeerConnection.prototype.getLocalStreams = function getLocalStreams() {
      const nativeStreams = origGetLocalStreams.apply(this);
      this._reverseStreams = this._reverseStreams || {};
      return nativeStreams.map((stream) => this._reverseStreams[stream.id]);
    };
    const origAddStream = window2.RTCPeerConnection.prototype.addStream;
    window2.RTCPeerConnection.prototype.addStream = function addStream(stream) {
      this._streams = this._streams || {};
      this._reverseStreams = this._reverseStreams || {};
      stream.getTracks().forEach((track) => {
        const alreadyExists = this.getSenders().find((s) => s.track === track);
        if (alreadyExists) {
          throw new DOMException(
            "Track already exists.",
            "InvalidAccessError"
          );
        }
      });
      if (!this._reverseStreams[stream.id]) {
        const newStream = new window2.MediaStream(stream.getTracks());
        this._streams[stream.id] = newStream;
        this._reverseStreams[newStream.id] = stream;
        stream = newStream;
      }
      origAddStream.apply(this, [stream]);
    };
    const origRemoveStream = window2.RTCPeerConnection.prototype.removeStream;
    window2.RTCPeerConnection.prototype.removeStream = function removeStream(stream) {
      this._streams = this._streams || {};
      this._reverseStreams = this._reverseStreams || {};
      origRemoveStream.apply(this, [this._streams[stream.id] || stream]);
      delete this._reverseStreams[this._streams[stream.id] ? this._streams[stream.id].id : stream.id];
      delete this._streams[stream.id];
    };
    window2.RTCPeerConnection.prototype.addTrack = function addTrack(track, stream) {
      if (this.signalingState === "closed") {
        throw new DOMException(
          "The RTCPeerConnection's signalingState is 'closed'.",
          "InvalidStateError"
        );
      }
      const streams = [].slice.call(arguments, 1);
      if (streams.length !== 1 || !streams[0].getTracks().find((t) => t === track)) {
        throw new DOMException(
          "The adapter.js addTrack polyfill only supports a single  stream which is associated with the specified track.",
          "NotSupportedError"
        );
      }
      const alreadyExists = this.getSenders().find((s) => s.track === track);
      if (alreadyExists) {
        throw new DOMException(
          "Track already exists.",
          "InvalidAccessError"
        );
      }
      this._streams = this._streams || {};
      this._reverseStreams = this._reverseStreams || {};
      const oldStream = this._streams[stream.id];
      if (oldStream) {
        oldStream.addTrack(track);
        Promise.resolve().then(() => {
          this.dispatchEvent(new Event("negotiationneeded"));
        });
      } else {
        const newStream = new window2.MediaStream([track]);
        this._streams[stream.id] = newStream;
        this._reverseStreams[newStream.id] = stream;
        this.addStream(newStream);
      }
      return this.getSenders().find((s) => s.track === track);
    };
    function replaceInternalStreamId(pc, description) {
      let sdp2 = description.sdp;
      Object.keys(pc._reverseStreams || []).forEach((internalId) => {
        const externalStream = pc._reverseStreams[internalId];
        const internalStream = pc._streams[externalStream.id];
        sdp2 = sdp2.replace(
          new RegExp(internalStream.id, "g"),
          externalStream.id
        );
      });
      return new RTCSessionDescription({
        type: description.type,
        sdp: sdp2
      });
    }
    function replaceExternalStreamId(pc, description) {
      let sdp2 = description.sdp;
      Object.keys(pc._reverseStreams || []).forEach((internalId) => {
        const externalStream = pc._reverseStreams[internalId];
        const internalStream = pc._streams[externalStream.id];
        sdp2 = sdp2.replace(
          new RegExp(externalStream.id, "g"),
          internalStream.id
        );
      });
      return new RTCSessionDescription({
        type: description.type,
        sdp: sdp2
      });
    }
    ["createOffer", "createAnswer"].forEach(function(method) {
      const nativeMethod = window2.RTCPeerConnection.prototype[method];
      const methodObj = { [method]() {
        const args = arguments;
        const isLegacyCall = arguments.length && typeof arguments[0] === "function";
        if (isLegacyCall) {
          return nativeMethod.apply(this, [
            (description) => {
              const desc = replaceInternalStreamId(this, description);
              args[0].apply(null, [desc]);
            },
            (err) => {
              if (args[1]) {
                args[1].apply(null, err);
              }
            },
            arguments[2]
          ]);
        }
        return nativeMethod.apply(this, arguments).then((description) => replaceInternalStreamId(this, description));
      } };
      window2.RTCPeerConnection.prototype[method] = methodObj[method];
    });
    const origSetLocalDescription = window2.RTCPeerConnection.prototype.setLocalDescription;
    window2.RTCPeerConnection.prototype.setLocalDescription = function setLocalDescription() {
      if (!arguments.length || !arguments[0].type) {
        return origSetLocalDescription.apply(this, arguments);
      }
      arguments[0] = replaceExternalStreamId(this, arguments[0]);
      return origSetLocalDescription.apply(this, arguments);
    };
    const origLocalDescription = Object.getOwnPropertyDescriptor(
      window2.RTCPeerConnection.prototype,
      "localDescription"
    );
    Object.defineProperty(
      window2.RTCPeerConnection.prototype,
      "localDescription",
      {
        get() {
          const description = origLocalDescription.get.apply(this);
          if (description.type === "") {
            return description;
          }
          return replaceInternalStreamId(this, description);
        }
      }
    );
    window2.RTCPeerConnection.prototype.removeTrack = function removeTrack(sender) {
      if (this.signalingState === "closed") {
        throw new DOMException(
          "The RTCPeerConnection's signalingState is 'closed'.",
          "InvalidStateError"
        );
      }
      if (!sender._pc) {
        throw new DOMException("Argument 1 of RTCPeerConnection.removeTrack does not implement interface RTCRtpSender.", "TypeError");
      }
      const isLocal = sender._pc === this;
      if (!isLocal) {
        throw new DOMException(
          "Sender was not created by this connection.",
          "InvalidAccessError"
        );
      }
      this._streams = this._streams || {};
      let stream;
      Object.keys(this._streams).forEach((streamid) => {
        const hasTrack = this._streams[streamid].getTracks().find((track) => sender.track === track);
        if (hasTrack) {
          stream = this._streams[streamid];
        }
      });
      if (stream) {
        if (stream.getTracks().length === 1) {
          this.removeStream(this._reverseStreams[stream.id]);
        } else {
          stream.removeTrack(sender.track);
        }
        this.dispatchEvent(new Event("negotiationneeded"));
      }
    };
  }
  function shimPeerConnection(window2, browserDetails) {
    if (!window2.RTCPeerConnection && window2.webkitRTCPeerConnection) {
      window2.RTCPeerConnection = window2.webkitRTCPeerConnection;
    }
    if (!window2.RTCPeerConnection) {
      return;
    }
    if (browserDetails.version < 53) {
      ["setLocalDescription", "setRemoteDescription", "addIceCandidate"].forEach(function(method) {
        const nativeMethod = window2.RTCPeerConnection.prototype[method];
        const methodObj = { [method]() {
          arguments[0] = new (method === "addIceCandidate" ? window2.RTCIceCandidate : window2.RTCSessionDescription)(arguments[0]);
          return nativeMethod.apply(this, arguments);
        } };
        window2.RTCPeerConnection.prototype[method] = methodObj[method];
      });
    }
  }
  function fixNegotiationNeeded(window2, browserDetails) {
    if (browserDetails.version > 102) {
      return;
    }
    wrapPeerConnectionEvent(window2, "negotiationneeded", (e) => {
      const pc = e.target;
      if (browserDetails.version < 72 || pc.getConfiguration && pc.getConfiguration().sdpSemantics === "plan-b") {
        if (pc.signalingState !== "stable") {
          return;
        }
      }
      return e;
    });
  }
  var init_chrome_shim = __esm({
    "node_modules/webrtc-adapter/src/js/chrome/chrome_shim.js"() {
      "use strict";
      init_utils();
      init_getusermedia();
    }
  });

  // node_modules/webrtc-adapter/src/js/firefox/getusermedia.js
  function shimGetUserMedia2(window2, browserDetails) {
    const navigator2 = window2 && window2.navigator;
    if (!navigator2.mediaDevices) {
      return;
    }
    const MediaStreamTrack = window2 && window2.MediaStreamTrack;
    navigator2.getUserMedia = function(constraints, onSuccess, onError) {
      deprecated(
        "navigator.getUserMedia",
        "navigator.mediaDevices.getUserMedia"
      );
      navigator2.mediaDevices.getUserMedia(constraints).then(onSuccess, onError);
    };
    if (!(browserDetails.version > 55 && "autoGainControl" in navigator2.mediaDevices.getSupportedConstraints())) {
      const remap = function(obj, a, b) {
        if (a in obj && !(b in obj)) {
          obj[b] = obj[a];
          delete obj[a];
        }
      };
      const nativeGetUserMedia = navigator2.mediaDevices.getUserMedia.bind(navigator2.mediaDevices);
      navigator2.mediaDevices.getUserMedia = function(c) {
        if (typeof c === "object" && typeof c.audio === "object") {
          c = JSON.parse(JSON.stringify(c));
          remap(c.audio, "autoGainControl", "mozAutoGainControl");
          remap(c.audio, "noiseSuppression", "mozNoiseSuppression");
        }
        return nativeGetUserMedia(c);
      };
      if (MediaStreamTrack && MediaStreamTrack.prototype.getSettings) {
        const nativeGetSettings = MediaStreamTrack.prototype.getSettings;
        MediaStreamTrack.prototype.getSettings = function() {
          const obj = nativeGetSettings.apply(this, arguments);
          remap(obj, "mozAutoGainControl", "autoGainControl");
          remap(obj, "mozNoiseSuppression", "noiseSuppression");
          return obj;
        };
      }
      if (MediaStreamTrack && MediaStreamTrack.prototype.applyConstraints) {
        const nativeApplyConstraints = MediaStreamTrack.prototype.applyConstraints;
        MediaStreamTrack.prototype.applyConstraints = function(c) {
          if (this.kind === "audio" && typeof c === "object") {
            c = JSON.parse(JSON.stringify(c));
            remap(c, "autoGainControl", "mozAutoGainControl");
            remap(c, "noiseSuppression", "mozNoiseSuppression");
          }
          return nativeApplyConstraints.apply(this, [c]);
        };
      }
    }
  }
  var init_getusermedia2 = __esm({
    "node_modules/webrtc-adapter/src/js/firefox/getusermedia.js"() {
      "use strict";
      init_utils();
    }
  });

  // node_modules/webrtc-adapter/src/js/firefox/getdisplaymedia.js
  function shimGetDisplayMedia(window2, preferredMediaSource) {
    if (!window2.navigator.mediaDevices) {
      return;
    }
    if (window2.navigator.mediaDevices && "getDisplayMedia" in window2.navigator.mediaDevices) {
      return;
    }
    window2.navigator.mediaDevices.getDisplayMedia = function getDisplayMedia(constraints) {
      if (!(constraints && constraints.video)) {
        const err = new DOMException("getDisplayMedia without video constraints is undefined");
        err.name = "NotFoundError";
        err.code = 8;
        return Promise.reject(err);
      }
      if (constraints.video === true) {
        constraints.video = { mediaSource: preferredMediaSource };
      } else {
        constraints.video.mediaSource = preferredMediaSource;
      }
      return window2.navigator.mediaDevices.getUserMedia(constraints);
    };
  }
  var init_getdisplaymedia = __esm({
    "node_modules/webrtc-adapter/src/js/firefox/getdisplaymedia.js"() {
      "use strict";
    }
  });

  // node_modules/webrtc-adapter/src/js/firefox/firefox_shim.js
  var firefox_shim_exports = {};
  __export(firefox_shim_exports, {
    shimAddTransceiver: () => shimAddTransceiver,
    shimCreateAnswer: () => shimCreateAnswer,
    shimCreateOffer: () => shimCreateOffer,
    shimGetDisplayMedia: () => shimGetDisplayMedia,
    shimGetParameters: () => shimGetParameters,
    shimGetStats: () => shimGetStats,
    shimGetUserMedia: () => shimGetUserMedia2,
    shimOnTrack: () => shimOnTrack2,
    shimPeerConnection: () => shimPeerConnection2,
    shimRTCDataChannel: () => shimRTCDataChannel,
    shimReceiverGetStats: () => shimReceiverGetStats,
    shimRemoveStream: () => shimRemoveStream,
    shimSenderGetStats: () => shimSenderGetStats
  });
  function shimOnTrack2(window2) {
    if (typeof window2 === "object" && window2.RTCTrackEvent && "receiver" in window2.RTCTrackEvent.prototype && !("transceiver" in window2.RTCTrackEvent.prototype)) {
      Object.defineProperty(window2.RTCTrackEvent.prototype, "transceiver", {
        get() {
          return { receiver: this.receiver };
        }
      });
    }
  }
  function shimPeerConnection2(window2, browserDetails) {
    if (typeof window2 !== "object" || !(window2.RTCPeerConnection || window2.mozRTCPeerConnection)) {
      return;
    }
    if (!window2.RTCPeerConnection && window2.mozRTCPeerConnection) {
      window2.RTCPeerConnection = window2.mozRTCPeerConnection;
    }
    if (browserDetails.version < 53) {
      ["setLocalDescription", "setRemoteDescription", "addIceCandidate"].forEach(function(method) {
        const nativeMethod = window2.RTCPeerConnection.prototype[method];
        const methodObj = { [method]() {
          arguments[0] = new (method === "addIceCandidate" ? window2.RTCIceCandidate : window2.RTCSessionDescription)(arguments[0]);
          return nativeMethod.apply(this, arguments);
        } };
        window2.RTCPeerConnection.prototype[method] = methodObj[method];
      });
    }
  }
  function shimGetStats(window2, browserDetails) {
    if (typeof window2 !== "object" || !(window2.RTCPeerConnection || window2.mozRTCPeerConnection)) {
      return;
    }
    if (browserDetails.version >= 151) {
      return;
    }
    const modernStatsTypes = {
      inboundrtp: "inbound-rtp",
      outboundrtp: "outbound-rtp",
      candidatepair: "candidate-pair",
      localcandidate: "local-candidate",
      remotecandidate: "remote-candidate"
    };
    const nativeGetStats = window2.RTCPeerConnection.prototype.getStats;
    window2.RTCPeerConnection.prototype.getStats = function getStats() {
      const [selector, onSucc, onErr] = arguments;
      if (this.signalingState === "closed") {
        return Promise.resolve(/* @__PURE__ */ new Map());
      }
      return nativeGetStats.apply(this, [selector || null]).then((stats) => {
        if (browserDetails.version < 53 && !onSucc) {
          try {
            stats.forEach((stat) => {
              stat.type = modernStatsTypes[stat.type] || stat.type;
            });
          } catch (e) {
            if (e.name !== "TypeError") {
              throw e;
            }
            stats.forEach((stat, i) => {
              stats.set(i, Object.assign({}, stat, {
                type: modernStatsTypes[stat.type] || stat.type
              }));
            });
          }
        }
        return stats;
      }).then(onSucc, onErr);
    };
  }
  function shimSenderGetStats(window2) {
    if (!(typeof window2 === "object" && window2.RTCPeerConnection && window2.RTCRtpSender)) {
      return;
    }
    if (window2.RTCRtpSender && "getStats" in window2.RTCRtpSender.prototype) {
      return;
    }
    const origGetSenders = window2.RTCPeerConnection.prototype.getSenders;
    if (origGetSenders) {
      window2.RTCPeerConnection.prototype.getSenders = function getSenders() {
        const senders = origGetSenders.apply(this, []);
        senders.forEach((sender) => sender._pc = this);
        return senders;
      };
    }
    const origAddTrack = window2.RTCPeerConnection.prototype.addTrack;
    if (origAddTrack) {
      window2.RTCPeerConnection.prototype.addTrack = function addTrack() {
        const sender = origAddTrack.apply(this, arguments);
        sender._pc = this;
        return sender;
      };
    }
    window2.RTCRtpSender.prototype.getStats = function getStats() {
      return this.track ? this._pc.getStats(this.track) : Promise.resolve(/* @__PURE__ */ new Map());
    };
  }
  function shimReceiverGetStats(window2) {
    if (!(typeof window2 === "object" && window2.RTCPeerConnection && window2.RTCRtpSender)) {
      return;
    }
    if (window2.RTCRtpSender && "getStats" in window2.RTCRtpReceiver.prototype) {
      return;
    }
    const origGetReceivers = window2.RTCPeerConnection.prototype.getReceivers;
    if (origGetReceivers) {
      window2.RTCPeerConnection.prototype.getReceivers = function getReceivers() {
        const receivers = origGetReceivers.apply(this, []);
        receivers.forEach((receiver) => receiver._pc = this);
        return receivers;
      };
    }
    wrapPeerConnectionEvent(window2, "track", (e) => {
      e.receiver._pc = e.srcElement;
      return e;
    });
    window2.RTCRtpReceiver.prototype.getStats = function getStats() {
      return this._pc.getStats(this.track);
    };
  }
  function shimRemoveStream(window2) {
    if (!window2.RTCPeerConnection || "removeStream" in window2.RTCPeerConnection.prototype) {
      return;
    }
    window2.RTCPeerConnection.prototype.removeStream = function removeStream(stream) {
      deprecated("removeStream", "removeTrack");
      this.getSenders().forEach((sender) => {
        if (sender.track && stream.getTracks().includes(sender.track)) {
          this.removeTrack(sender);
        }
      });
    };
  }
  function shimRTCDataChannel(window2) {
    if (window2.DataChannel && !window2.RTCDataChannel) {
      window2.RTCDataChannel = window2.DataChannel;
    }
  }
  function shimAddTransceiver(window2, browserDetails) {
    if (!(typeof window2 === "object" && window2.RTCPeerConnection)) {
      return;
    }
    if (browserDetails.version >= 110) {
      return;
    }
    const origAddTransceiver = window2.RTCPeerConnection.prototype.addTransceiver;
    if (origAddTransceiver) {
      window2.RTCPeerConnection.prototype.addTransceiver = function addTransceiver() {
        this.setParametersPromises = [];
        let sendEncodings = arguments[1] && arguments[1].sendEncodings;
        if (sendEncodings === void 0) {
          sendEncodings = [];
        }
        sendEncodings = [...sendEncodings];
        const shouldPerformCheck = sendEncodings.length > 0;
        if (shouldPerformCheck) {
          sendEncodings.forEach((encodingParam) => {
            if ("rid" in encodingParam) {
              const ridRegex = /^[a-z0-9]{0,16}$/i;
              if (!ridRegex.test(encodingParam.rid)) {
                throw new TypeError("Invalid RID value provided.");
              }
            }
            if ("scaleResolutionDownBy" in encodingParam) {
              if (!(parseFloat(encodingParam.scaleResolutionDownBy) >= 1)) {
                throw new RangeError("scale_resolution_down_by must be >= 1.0");
              }
            }
            if ("maxFramerate" in encodingParam) {
              if (!(parseFloat(encodingParam.maxFramerate) >= 0)) {
                throw new RangeError("max_framerate must be >= 0.0");
              }
            }
          });
        }
        const transceiver = origAddTransceiver.apply(this, arguments);
        if (shouldPerformCheck) {
          const { sender } = transceiver;
          const params = sender.getParameters();
          if (!("encodings" in params) || // Avoid being fooled by patched getParameters() below.
          params.encodings.length === 1 && Object.keys(params.encodings[0]).length === 0) {
            params.encodings = sendEncodings;
            sender.sendEncodings = sendEncodings;
            this.setParametersPromises.push(
              sender.setParameters(params).then(() => {
                delete sender.sendEncodings;
              }).catch(() => {
                delete sender.sendEncodings;
              })
            );
          }
        }
        return transceiver;
      };
    }
  }
  function shimGetParameters(window2, browserDetails) {
    if (!(typeof window2 === "object" && window2.RTCRtpSender)) {
      return;
    }
    if (browserDetails.version >= 110) {
      return;
    }
    const origGetParameters = window2.RTCRtpSender.prototype.getParameters;
    if (origGetParameters) {
      window2.RTCRtpSender.prototype.getParameters = function getParameters() {
        const params = origGetParameters.apply(this, arguments);
        if (!("encodings" in params)) {
          params.encodings = [].concat(this.sendEncodings || [{}]);
        }
        return params;
      };
    }
  }
  function shimCreateOffer(window2, browserDetails) {
    if (!(typeof window2 === "object" && window2.RTCPeerConnection)) {
      return;
    }
    if (browserDetails.version >= 110) {
      return;
    }
    const origCreateOffer = window2.RTCPeerConnection.prototype.createOffer;
    window2.RTCPeerConnection.prototype.createOffer = function createOffer() {
      if (this.setParametersPromises && this.setParametersPromises.length) {
        return Promise.all(this.setParametersPromises).then(() => {
          return origCreateOffer.apply(this, arguments);
        }).finally(() => {
          this.setParametersPromises = [];
        });
      }
      return origCreateOffer.apply(this, arguments);
    };
  }
  function shimCreateAnswer(window2, browserDetails) {
    if (!(typeof window2 === "object" && window2.RTCPeerConnection)) {
      return;
    }
    if (browserDetails.version >= 110) {
      return;
    }
    const origCreateAnswer = window2.RTCPeerConnection.prototype.createAnswer;
    window2.RTCPeerConnection.prototype.createAnswer = function createAnswer() {
      if (this.setParametersPromises && this.setParametersPromises.length) {
        return Promise.all(this.setParametersPromises).then(() => {
          return origCreateAnswer.apply(this, arguments);
        }).finally(() => {
          this.setParametersPromises = [];
        });
      }
      return origCreateAnswer.apply(this, arguments);
    };
  }
  var init_firefox_shim = __esm({
    "node_modules/webrtc-adapter/src/js/firefox/firefox_shim.js"() {
      "use strict";
      init_utils();
      init_getusermedia2();
      init_getdisplaymedia();
    }
  });

  // node_modules/webrtc-adapter/src/js/safari/safari_shim.js
  var safari_shim_exports = {};
  __export(safari_shim_exports, {
    shimAudioContext: () => shimAudioContext,
    shimCallbacksAPI: () => shimCallbacksAPI,
    shimConstraints: () => shimConstraints,
    shimCreateOfferLegacy: () => shimCreateOfferLegacy,
    shimGetUserMedia: () => shimGetUserMedia3,
    shimLocalStreamsAPI: () => shimLocalStreamsAPI,
    shimRTCIceServerUrls: () => shimRTCIceServerUrls,
    shimRemoteStreamsAPI: () => shimRemoteStreamsAPI,
    shimTrackEventTransceiver: () => shimTrackEventTransceiver
  });
  function shimLocalStreamsAPI(window2) {
    if (typeof window2 !== "object" || !window2.RTCPeerConnection) {
      return;
    }
    if (!("getLocalStreams" in window2.RTCPeerConnection.prototype)) {
      window2.RTCPeerConnection.prototype.getLocalStreams = function getLocalStreams() {
        if (!this._localStreams) {
          this._localStreams = [];
        }
        return this._localStreams;
      };
    }
    if (!("addStream" in window2.RTCPeerConnection.prototype)) {
      const _addTrack = window2.RTCPeerConnection.prototype.addTrack;
      window2.RTCPeerConnection.prototype.addStream = function addStream(stream) {
        if (!this._localStreams) {
          this._localStreams = [];
        }
        if (!this._localStreams.includes(stream)) {
          this._localStreams.push(stream);
        }
        stream.getAudioTracks().forEach((track) => _addTrack.call(
          this,
          track,
          stream
        ));
        stream.getVideoTracks().forEach((track) => _addTrack.call(
          this,
          track,
          stream
        ));
      };
      window2.RTCPeerConnection.prototype.addTrack = function addTrack(track, ...streams) {
        if (streams) {
          streams.forEach((stream) => {
            if (!this._localStreams) {
              this._localStreams = [stream];
            } else if (!this._localStreams.includes(stream)) {
              this._localStreams.push(stream);
            }
          });
        }
        return _addTrack.apply(this, arguments);
      };
    }
    if (!("removeStream" in window2.RTCPeerConnection.prototype)) {
      window2.RTCPeerConnection.prototype.removeStream = function removeStream(stream) {
        if (!this._localStreams) {
          this._localStreams = [];
        }
        const index = this._localStreams.indexOf(stream);
        if (index === -1) {
          return;
        }
        this._localStreams.splice(index, 1);
        const tracks = stream.getTracks();
        this.getSenders().forEach((sender) => {
          if (tracks.includes(sender.track)) {
            this.removeTrack(sender);
          }
        });
      };
    }
  }
  function shimRemoteStreamsAPI(window2) {
    if (typeof window2 !== "object" || !window2.RTCPeerConnection) {
      return;
    }
    if (!("getRemoteStreams" in window2.RTCPeerConnection.prototype)) {
      window2.RTCPeerConnection.prototype.getRemoteStreams = function getRemoteStreams() {
        return this._remoteStreams ? this._remoteStreams : [];
      };
    }
    if (!("onaddstream" in window2.RTCPeerConnection.prototype)) {
      Object.defineProperty(window2.RTCPeerConnection.prototype, "onaddstream", {
        get() {
          return this._onaddstream;
        },
        set(f) {
          if (this._onaddstream) {
            this.removeEventListener("addstream", this._onaddstream);
            this.removeEventListener("track", this._onaddstreampoly);
          }
          this.addEventListener("addstream", this._onaddstream = f);
          this.addEventListener("track", this._onaddstreampoly = (e) => {
            e.streams.forEach((stream) => {
              if (!this._remoteStreams) {
                this._remoteStreams = [];
              }
              if (this._remoteStreams.includes(stream)) {
                return;
              }
              this._remoteStreams.push(stream);
              const event = new Event("addstream");
              event.stream = stream;
              this.dispatchEvent(event);
            });
          });
        }
      });
      const origSetRemoteDescription = window2.RTCPeerConnection.prototype.setRemoteDescription;
      window2.RTCPeerConnection.prototype.setRemoteDescription = function setRemoteDescription() {
        const pc = this;
        if (!this._onaddstreampoly) {
          this.addEventListener("track", this._onaddstreampoly = function(e) {
            e.streams.forEach((stream) => {
              if (!pc._remoteStreams) {
                pc._remoteStreams = [];
              }
              if (pc._remoteStreams.indexOf(stream) >= 0) {
                return;
              }
              pc._remoteStreams.push(stream);
              const event = new Event("addstream");
              event.stream = stream;
              pc.dispatchEvent(event);
            });
          });
        }
        return origSetRemoteDescription.apply(pc, arguments);
      };
    }
  }
  function shimCallbacksAPI(window2) {
    if (typeof window2 !== "object" || !window2.RTCPeerConnection) {
      return;
    }
    const prototype = window2.RTCPeerConnection.prototype;
    const origCreateOffer = prototype.createOffer;
    const origCreateAnswer = prototype.createAnswer;
    const setLocalDescription = prototype.setLocalDescription;
    const setRemoteDescription = prototype.setRemoteDescription;
    const addIceCandidate = prototype.addIceCandidate;
    prototype.createOffer = function createOffer(successCallback, failureCallback) {
      const options = arguments.length >= 2 ? arguments[2] : arguments[0];
      const promise = origCreateOffer.apply(this, [options]);
      if (!failureCallback) {
        return promise;
      }
      promise.then(successCallback, failureCallback);
      return Promise.resolve();
    };
    prototype.createAnswer = function createAnswer(successCallback, failureCallback) {
      const options = arguments.length >= 2 ? arguments[2] : arguments[0];
      const promise = origCreateAnswer.apply(this, [options]);
      if (!failureCallback) {
        return promise;
      }
      promise.then(successCallback, failureCallback);
      return Promise.resolve();
    };
    let withCallback = function(description, successCallback, failureCallback) {
      const promise = setLocalDescription.apply(this, [description]);
      if (!failureCallback) {
        return promise;
      }
      promise.then(successCallback, failureCallback);
      return Promise.resolve();
    };
    prototype.setLocalDescription = withCallback;
    withCallback = function(description, successCallback, failureCallback) {
      const promise = setRemoteDescription.apply(this, [description]);
      if (!failureCallback) {
        return promise;
      }
      promise.then(successCallback, failureCallback);
      return Promise.resolve();
    };
    prototype.setRemoteDescription = withCallback;
    withCallback = function(candidate, successCallback, failureCallback) {
      const promise = addIceCandidate.apply(this, [candidate]);
      if (!failureCallback) {
        return promise;
      }
      promise.then(successCallback, failureCallback);
      return Promise.resolve();
    };
    prototype.addIceCandidate = withCallback;
  }
  function shimGetUserMedia3(window2) {
    const navigator2 = window2 && window2.navigator;
    if (navigator2.mediaDevices && navigator2.mediaDevices.getUserMedia) {
      const mediaDevices = navigator2.mediaDevices;
      const _getUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);
      navigator2.mediaDevices.getUserMedia = (constraints) => {
        return _getUserMedia(shimConstraints(constraints));
      };
    }
    if (!navigator2.getUserMedia && navigator2.mediaDevices && navigator2.mediaDevices.getUserMedia) {
      navigator2.getUserMedia = function getUserMedia(constraints, cb, errcb) {
        navigator2.mediaDevices.getUserMedia(constraints).then(cb, errcb);
      }.bind(navigator2);
    }
  }
  function shimConstraints(constraints) {
    if (constraints && constraints.video !== void 0) {
      return Object.assign(
        {},
        constraints,
        { video: compactObject(constraints.video) }
      );
    }
    return constraints;
  }
  function shimRTCIceServerUrls(window2) {
    if (!window2.RTCPeerConnection) {
      return;
    }
    const OrigPeerConnection = window2.RTCPeerConnection;
    window2.RTCPeerConnection = function RTCPeerConnection2(pcConfig, pcConstraints) {
      if (pcConfig && pcConfig.iceServers) {
        const newIceServers = [];
        for (let i = 0; i < pcConfig.iceServers.length; i++) {
          let server = pcConfig.iceServers[i];
          if (server.urls === void 0 && server.url) {
            deprecated("RTCIceServer.url", "RTCIceServer.urls");
            server = JSON.parse(JSON.stringify(server));
            server.urls = server.url;
            delete server.url;
            newIceServers.push(server);
          } else {
            newIceServers.push(pcConfig.iceServers[i]);
          }
        }
        pcConfig.iceServers = newIceServers;
      }
      return new OrigPeerConnection(pcConfig, pcConstraints);
    };
    window2.RTCPeerConnection.prototype = OrigPeerConnection.prototype;
    if ("generateCertificate" in OrigPeerConnection) {
      Object.defineProperty(window2.RTCPeerConnection, "generateCertificate", {
        get() {
          return OrigPeerConnection.generateCertificate;
        }
      });
    }
  }
  function shimTrackEventTransceiver(window2) {
    if (typeof window2 === "object" && window2.RTCTrackEvent && "receiver" in window2.RTCTrackEvent.prototype && !("transceiver" in window2.RTCTrackEvent.prototype)) {
      Object.defineProperty(window2.RTCTrackEvent.prototype, "transceiver", {
        get() {
          return { receiver: this.receiver };
        }
      });
    }
  }
  function shimCreateOfferLegacy(window2) {
    const origCreateOffer = window2.RTCPeerConnection.prototype.createOffer;
    window2.RTCPeerConnection.prototype.createOffer = function createOffer(offerOptions) {
      if (offerOptions) {
        if (typeof offerOptions.offerToReceiveAudio !== "undefined") {
          offerOptions.offerToReceiveAudio = !!offerOptions.offerToReceiveAudio;
        }
        const audioTransceiver = this.getTransceivers().find((transceiver) => transceiver.receiver.track.kind === "audio");
        if (offerOptions.offerToReceiveAudio === false && audioTransceiver) {
          if (audioTransceiver.direction === "sendrecv") {
            if (audioTransceiver.setDirection) {
              audioTransceiver.setDirection("sendonly");
            } else {
              audioTransceiver.direction = "sendonly";
            }
          } else if (audioTransceiver.direction === "recvonly") {
            if (audioTransceiver.setDirection) {
              audioTransceiver.setDirection("inactive");
            } else {
              audioTransceiver.direction = "inactive";
            }
          }
        } else if (offerOptions.offerToReceiveAudio === true && !audioTransceiver) {
          this.addTransceiver("audio", { direction: "recvonly" });
        }
        if (typeof offerOptions.offerToReceiveVideo !== "undefined") {
          offerOptions.offerToReceiveVideo = !!offerOptions.offerToReceiveVideo;
        }
        const videoTransceiver = this.getTransceivers().find((transceiver) => transceiver.receiver.track.kind === "video");
        if (offerOptions.offerToReceiveVideo === false && videoTransceiver) {
          if (videoTransceiver.direction === "sendrecv") {
            if (videoTransceiver.setDirection) {
              videoTransceiver.setDirection("sendonly");
            } else {
              videoTransceiver.direction = "sendonly";
            }
          } else if (videoTransceiver.direction === "recvonly") {
            if (videoTransceiver.setDirection) {
              videoTransceiver.setDirection("inactive");
            } else {
              videoTransceiver.direction = "inactive";
            }
          }
        } else if (offerOptions.offerToReceiveVideo === true && !videoTransceiver) {
          this.addTransceiver("video", { direction: "recvonly" });
        }
      }
      return origCreateOffer.apply(this, arguments);
    };
  }
  function shimAudioContext(window2) {
    if (typeof window2 !== "object" || window2.AudioContext) {
      return;
    }
    window2.AudioContext = window2.webkitAudioContext;
  }
  var init_safari_shim = __esm({
    "node_modules/webrtc-adapter/src/js/safari/safari_shim.js"() {
      "use strict";
      init_utils();
    }
  });

  // node_modules/sdp/sdp.js
  var require_sdp = __commonJS({
    "node_modules/sdp/sdp.js"(exports, module) {
      "use strict";
      var SDPUtils2 = {};
      SDPUtils2.generateIdentifier = function() {
        return Math.random().toString(36).substring(2, 12);
      };
      SDPUtils2.localCName = SDPUtils2.generateIdentifier();
      SDPUtils2.splitLines = function(blob) {
        return blob.trim().split("\n").map((line) => line.trim());
      };
      SDPUtils2.splitSections = function(blob) {
        const parts = blob.split("\nm=");
        return parts.map((part, index) => (index > 0 ? "m=" + part : part).trim() + "\r\n");
      };
      SDPUtils2.getDescription = function(blob) {
        const sections = SDPUtils2.splitSections(blob);
        return sections && sections[0];
      };
      SDPUtils2.getMediaSections = function(blob) {
        const sections = SDPUtils2.splitSections(blob);
        sections.shift();
        return sections;
      };
      SDPUtils2.matchPrefix = function(blob, prefix) {
        return SDPUtils2.splitLines(blob).filter((line) => line.indexOf(prefix) === 0);
      };
      SDPUtils2.parseCandidate = function(line) {
        let parts;
        if (line.indexOf("a=candidate:") === 0) {
          parts = line.substring(12).split(" ");
        } else {
          parts = line.substring(10).split(" ");
        }
        const candidate = {
          foundation: parts[0],
          component: { 1: "rtp", 2: "rtcp" }[parts[1]] || parts[1],
          protocol: parts[2].toLowerCase(),
          priority: parseInt(parts[3], 10),
          ip: parts[4],
          address: parts[4],
          // address is an alias for ip.
          port: parseInt(parts[5], 10),
          // skip parts[6] == 'typ'
          type: parts[7]
        };
        for (let i = 8; i < parts.length; i += 2) {
          switch (parts[i]) {
            case "raddr":
              candidate.relatedAddress = parts[i + 1];
              break;
            case "rport":
              candidate.relatedPort = parseInt(parts[i + 1], 10);
              break;
            case "tcptype":
              candidate.tcpType = parts[i + 1];
              break;
            case "ufrag":
              candidate.ufrag = parts[i + 1];
              candidate.usernameFragment = parts[i + 1];
              break;
            default:
              if (candidate[parts[i]] === void 0) {
                candidate[parts[i]] = parts[i + 1];
              }
              break;
          }
        }
        return candidate;
      };
      SDPUtils2.writeCandidate = function(candidate) {
        const sdp2 = [];
        sdp2.push(candidate.foundation);
        const component = candidate.component;
        if (component === "rtp") {
          sdp2.push(1);
        } else if (component === "rtcp") {
          sdp2.push(2);
        } else {
          sdp2.push(component);
        }
        sdp2.push(candidate.protocol.toUpperCase());
        sdp2.push(candidate.priority);
        sdp2.push(candidate.address || candidate.ip);
        sdp2.push(candidate.port);
        const type = candidate.type;
        sdp2.push("typ");
        sdp2.push(type);
        if (type !== "host" && candidate.relatedAddress && candidate.relatedPort !== void 0) {
          sdp2.push("raddr");
          sdp2.push(candidate.relatedAddress);
          sdp2.push("rport");
          sdp2.push(candidate.relatedPort);
        }
        if (candidate.tcpType && candidate.protocol.toLowerCase() === "tcp") {
          sdp2.push("tcptype");
          sdp2.push(candidate.tcpType);
        }
        if (candidate.usernameFragment || candidate.ufrag) {
          sdp2.push("ufrag");
          sdp2.push(candidate.usernameFragment || candidate.ufrag);
        }
        return "candidate:" + sdp2.join(" ");
      };
      SDPUtils2.parseIceOptions = function(line) {
        return line.substring(14).split(" ");
      };
      SDPUtils2.parseRtpMap = function(line) {
        let parts = line.substring(9).split(" ");
        const parsed = {
          payloadType: parseInt(parts.shift(), 10)
          // was: id
        };
        parts = parts[0].split("/");
        parsed.name = parts[0];
        parsed.clockRate = parseInt(parts[1], 10);
        parsed.channels = parts.length === 3 ? parseInt(parts[2], 10) : 1;
        parsed.numChannels = parsed.channels;
        return parsed;
      };
      SDPUtils2.writeRtpMap = function(codec) {
        let pt = codec.payloadType;
        if (codec.preferredPayloadType !== void 0) {
          pt = codec.preferredPayloadType;
        }
        const channels = codec.channels || codec.numChannels || 1;
        return "a=rtpmap:" + pt + " " + codec.name + "/" + codec.clockRate + (channels !== 1 ? "/" + channels : "") + "\r\n";
      };
      SDPUtils2.parseExtmap = function(line) {
        const parts = line.substring(9).split(" ");
        return {
          id: parseInt(parts[0], 10),
          direction: parts[0].indexOf("/") > 0 ? parts[0].split("/")[1] : "sendrecv",
          uri: parts[1],
          attributes: parts.slice(2).join(" ")
        };
      };
      SDPUtils2.writeExtmap = function(headerExtension) {
        return "a=extmap:" + (headerExtension.id || headerExtension.preferredId) + (headerExtension.direction && headerExtension.direction !== "sendrecv" ? "/" + headerExtension.direction : "") + " " + headerExtension.uri + (headerExtension.attributes ? " " + headerExtension.attributes : "") + "\r\n";
      };
      SDPUtils2.parseFmtp = function(line) {
        const parsed = {};
        const parts = line.substring(line.indexOf(" ") + 1).split(";");
        for (let j = 0; j < parts.length; j++) {
          const [key, ...rest] = parts[j].trim().split("=");
          parsed[key.trim()] = rest.length ? rest.join("=") : void 0;
        }
        return parsed;
      };
      SDPUtils2.writeFmtp = function(codec) {
        let line = "";
        let pt = codec.payloadType;
        if (codec.preferredPayloadType !== void 0) {
          pt = codec.preferredPayloadType;
        }
        if (codec.parameters && Object.keys(codec.parameters).length) {
          const params = [];
          Object.keys(codec.parameters).forEach((param) => {
            if (codec.parameters[param] !== void 0) {
              params.push(param + "=" + codec.parameters[param]);
            } else {
              params.push(param);
            }
          });
          line += "a=fmtp:" + pt + " " + params.join(";") + "\r\n";
        }
        return line;
      };
      SDPUtils2.parseRtcpFb = function(line) {
        const parts = line.substring(line.indexOf(" ") + 1).split(" ");
        return {
          type: parts.shift(),
          parameter: parts.join(" ")
        };
      };
      SDPUtils2.writeRtcpFb = function(codec) {
        let lines = "";
        let pt = codec.payloadType;
        if (codec.preferredPayloadType !== void 0) {
          pt = codec.preferredPayloadType;
        }
        if (codec.rtcpFeedback && codec.rtcpFeedback.length) {
          codec.rtcpFeedback.forEach((fb) => {
            lines += "a=rtcp-fb:" + pt + " " + fb.type + (fb.parameter && fb.parameter.length ? " " + fb.parameter : "") + "\r\n";
          });
        }
        return lines;
      };
      SDPUtils2.parseSsrcMedia = function(line) {
        const sp = line.indexOf(" ");
        const parts = {
          ssrc: parseInt(line.substring(7, sp), 10)
        };
        const colon = line.indexOf(":", sp);
        if (colon > -1) {
          parts.attribute = line.substring(sp + 1, colon);
          parts.value = line.substring(colon + 1);
        } else {
          parts.attribute = line.substring(sp + 1);
        }
        return parts;
      };
      SDPUtils2.parseSsrcGroup = function(line) {
        const parts = line.substring(13).split(" ");
        return {
          semantics: parts.shift(),
          ssrcs: parts.map((ssrc) => parseInt(ssrc, 10))
        };
      };
      SDPUtils2.getMid = function(mediaSection) {
        const mid = SDPUtils2.matchPrefix(mediaSection, "a=mid:")[0];
        if (mid) {
          return mid.substring(6);
        }
      };
      SDPUtils2.parseFingerprint = function(line) {
        const parts = line.substring(14).split(" ");
        return {
          algorithm: parts[0].toLowerCase(),
          // algorithm is case-sensitive in Edge.
          value: parts[1].toUpperCase()
          // the definition is upper-case in RFC 4572.
        };
      };
      SDPUtils2.getDtlsParameters = function(mediaSection, sessionpart) {
        const lines = SDPUtils2.matchPrefix(
          mediaSection + sessionpart,
          "a=fingerprint:"
        );
        return {
          role: "auto",
          fingerprints: lines.map(SDPUtils2.parseFingerprint)
        };
      };
      SDPUtils2.writeDtlsParameters = function(params, setupType) {
        let sdp2 = "a=setup:" + setupType + "\r\n";
        params.fingerprints.forEach((fp) => {
          sdp2 += "a=fingerprint:" + fp.algorithm + " " + fp.value + "\r\n";
        });
        return sdp2;
      };
      SDPUtils2.parseCryptoLine = function(line) {
        const parts = line.substring(9).split(" ");
        return {
          tag: parseInt(parts[0], 10),
          cryptoSuite: parts[1],
          keyParams: parts[2],
          sessionParams: parts.slice(3)
        };
      };
      SDPUtils2.writeCryptoLine = function(parameters) {
        return "a=crypto:" + parameters.tag + " " + parameters.cryptoSuite + " " + (typeof parameters.keyParams === "object" ? SDPUtils2.writeCryptoKeyParams(parameters.keyParams) : parameters.keyParams) + (parameters.sessionParams ? " " + parameters.sessionParams.join(" ") : "") + "\r\n";
      };
      SDPUtils2.parseCryptoKeyParams = function(keyParams) {
        if (keyParams.indexOf("inline:") !== 0) {
          return null;
        }
        const parts = keyParams.substring(7).split("|");
        return {
          keyMethod: "inline",
          keySalt: parts[0],
          lifeTime: parts[1],
          mkiValue: parts[2] ? parts[2].split(":")[0] : void 0,
          mkiLength: parts[2] ? parts[2].split(":")[1] : void 0
        };
      };
      SDPUtils2.writeCryptoKeyParams = function(keyParams) {
        return keyParams.keyMethod + ":" + keyParams.keySalt + (keyParams.lifeTime ? "|" + keyParams.lifeTime : "") + (keyParams.mkiValue && keyParams.mkiLength ? "|" + keyParams.mkiValue + ":" + keyParams.mkiLength : "");
      };
      SDPUtils2.getCryptoParameters = function(mediaSection, sessionpart) {
        const lines = SDPUtils2.matchPrefix(
          mediaSection + sessionpart,
          "a=crypto:"
        );
        return lines.map(SDPUtils2.parseCryptoLine);
      };
      SDPUtils2.getIceParameters = function(mediaSection, sessionpart) {
        const ufrag = SDPUtils2.matchPrefix(
          mediaSection + sessionpart,
          "a=ice-ufrag:"
        )[0];
        const pwd = SDPUtils2.matchPrefix(
          mediaSection + sessionpart,
          "a=ice-pwd:"
        )[0];
        if (!(ufrag && pwd)) {
          return null;
        }
        return {
          usernameFragment: ufrag.substring(12),
          password: pwd.substring(10)
        };
      };
      SDPUtils2.writeIceParameters = function(params) {
        let sdp2 = "a=ice-ufrag:" + params.usernameFragment + "\r\na=ice-pwd:" + params.password + "\r\n";
        if (params.iceLite) {
          sdp2 += "a=ice-lite\r\n";
        }
        return sdp2;
      };
      SDPUtils2.parseRtpParameters = function(mediaSection) {
        const description = {
          codecs: [],
          headerExtensions: [],
          fecMechanisms: [],
          rtcp: []
        };
        const lines = SDPUtils2.splitLines(mediaSection);
        const mline = lines[0].split(" ");
        description.profile = mline[2];
        for (let i = 3; i < mline.length; i++) {
          const pt = mline[i];
          const rtpmapline = SDPUtils2.matchPrefix(
            mediaSection,
            "a=rtpmap:" + pt + " "
          )[0];
          if (rtpmapline) {
            const codec = SDPUtils2.parseRtpMap(rtpmapline);
            const fmtps = SDPUtils2.matchPrefix(
              mediaSection,
              "a=fmtp:" + pt + " "
            );
            codec.parameters = fmtps.length ? SDPUtils2.parseFmtp(fmtps[0]) : {};
            codec.rtcpFeedback = SDPUtils2.matchPrefix(
              mediaSection,
              "a=rtcp-fb:" + pt + " "
            ).map(SDPUtils2.parseRtcpFb);
            description.codecs.push(codec);
            switch (codec.name.toUpperCase()) {
              case "RED":
              case "ULPFEC":
                description.fecMechanisms.push(codec.name.toUpperCase());
                break;
              default:
                break;
            }
          }
        }
        SDPUtils2.matchPrefix(mediaSection, "a=extmap:").forEach((line) => {
          description.headerExtensions.push(SDPUtils2.parseExtmap(line));
        });
        const wildcardRtcpFb = SDPUtils2.matchPrefix(mediaSection, "a=rtcp-fb:* ").map(SDPUtils2.parseRtcpFb);
        description.codecs.forEach((codec) => {
          wildcardRtcpFb.forEach((fb) => {
            const duplicate = codec.rtcpFeedback.find((existingFeedback) => {
              return existingFeedback.type === fb.type && existingFeedback.parameter === fb.parameter;
            });
            if (!duplicate) {
              codec.rtcpFeedback.push(fb);
            }
          });
        });
        return description;
      };
      SDPUtils2.writeRtpDescription = function(kind, caps) {
        let sdp2 = "";
        sdp2 += "m=" + kind + " ";
        sdp2 += caps.codecs.length > 0 ? "9" : "0";
        sdp2 += " " + (caps.profile || "UDP/TLS/RTP/SAVPF") + " ";
        sdp2 += caps.codecs.map((codec) => {
          if (codec.preferredPayloadType !== void 0) {
            return codec.preferredPayloadType;
          }
          return codec.payloadType;
        }).join(" ") + "\r\n";
        sdp2 += "c=IN IP4 0.0.0.0\r\n";
        sdp2 += "a=rtcp:9 IN IP4 0.0.0.0\r\n";
        caps.codecs.forEach((codec) => {
          sdp2 += SDPUtils2.writeRtpMap(codec);
          sdp2 += SDPUtils2.writeFmtp(codec);
          sdp2 += SDPUtils2.writeRtcpFb(codec);
        });
        let maxptime = 0;
        caps.codecs.forEach((codec) => {
          if (codec.maxptime > maxptime) {
            maxptime = codec.maxptime;
          }
        });
        if (maxptime > 0) {
          sdp2 += "a=maxptime:" + maxptime + "\r\n";
        }
        if (caps.headerExtensions) {
          caps.headerExtensions.forEach((extension) => {
            sdp2 += SDPUtils2.writeExtmap(extension);
          });
        }
        return sdp2;
      };
      SDPUtils2.parseRtpEncodingParameters = function(mediaSection) {
        const encodingParameters = [];
        const description = SDPUtils2.parseRtpParameters(mediaSection);
        const hasRed = description.fecMechanisms.indexOf("RED") !== -1;
        const hasUlpfec = description.fecMechanisms.indexOf("ULPFEC") !== -1;
        const ssrcs = SDPUtils2.matchPrefix(mediaSection, "a=ssrc:").map((line) => SDPUtils2.parseSsrcMedia(line)).filter((parts) => parts.attribute === "cname");
        const primarySsrc = ssrcs.length > 0 && ssrcs[0].ssrc;
        let secondarySsrc;
        const flows = SDPUtils2.matchPrefix(mediaSection, "a=ssrc-group:FID").map((line) => {
          const parts = line.substring(17).split(" ");
          return parts.map((part) => parseInt(part, 10));
        });
        if (flows.length > 0 && flows[0].length > 1 && flows[0][0] === primarySsrc) {
          secondarySsrc = flows[0][1];
        }
        description.codecs.forEach((codec) => {
          if (codec.name.toUpperCase() === "RTX" && codec.parameters.apt) {
            let encParam = {
              ssrc: primarySsrc,
              codecPayloadType: parseInt(codec.parameters.apt, 10)
            };
            if (primarySsrc && secondarySsrc) {
              encParam.rtx = { ssrc: secondarySsrc };
            }
            encodingParameters.push(encParam);
            if (hasRed) {
              encParam = JSON.parse(JSON.stringify(encParam));
              encParam.fec = {
                ssrc: primarySsrc,
                mechanism: hasUlpfec ? "red+ulpfec" : "red"
              };
              encodingParameters.push(encParam);
            }
          }
        });
        if (encodingParameters.length === 0 && primarySsrc) {
          encodingParameters.push({
            ssrc: primarySsrc
          });
        }
        let bandwidth = SDPUtils2.matchPrefix(mediaSection, "b=");
        if (bandwidth.length) {
          if (bandwidth[0].indexOf("b=TIAS:") === 0) {
            bandwidth = parseInt(bandwidth[0].substring(7), 10);
          } else if (bandwidth[0].indexOf("b=AS:") === 0) {
            bandwidth = parseInt(bandwidth[0].substring(5), 10) * 1e3 * 0.95 - 50 * 40 * 8;
          } else {
            bandwidth = void 0;
          }
          encodingParameters.forEach((params) => {
            params.maxBitrate = bandwidth;
          });
        }
        return encodingParameters;
      };
      SDPUtils2.parseRtcpParameters = function(mediaSection) {
        const rtcpParameters = {};
        const remoteSsrc = SDPUtils2.matchPrefix(mediaSection, "a=ssrc:").map((line) => SDPUtils2.parseSsrcMedia(line)).filter((obj) => obj.attribute === "cname")[0];
        if (remoteSsrc) {
          rtcpParameters.cname = remoteSsrc.value;
          rtcpParameters.ssrc = remoteSsrc.ssrc;
        }
        const rsize = SDPUtils2.matchPrefix(mediaSection, "a=rtcp-rsize");
        rtcpParameters.reducedSize = rsize.length > 0;
        rtcpParameters.compound = rsize.length === 0;
        const mux = SDPUtils2.matchPrefix(mediaSection, "a=rtcp-mux");
        rtcpParameters.mux = mux.length > 0;
        return rtcpParameters;
      };
      SDPUtils2.writeRtcpParameters = function(rtcpParameters) {
        let sdp2 = "";
        if (rtcpParameters.reducedSize) {
          sdp2 += "a=rtcp-rsize\r\n";
        }
        if (rtcpParameters.mux) {
          sdp2 += "a=rtcp-mux\r\n";
        }
        if (rtcpParameters.ssrc !== void 0 && rtcpParameters.cname) {
          sdp2 += "a=ssrc:" + rtcpParameters.ssrc + " cname:" + rtcpParameters.cname + "\r\n";
        }
        return sdp2;
      };
      SDPUtils2.parseMsid = function(mediaSection) {
        let parts;
        const spec = SDPUtils2.matchPrefix(mediaSection, "a=msid:");
        if (spec.length === 1) {
          parts = spec[0].substring(7).split(" ");
          return { stream: parts[0], track: parts[1] };
        }
        const planB = SDPUtils2.matchPrefix(mediaSection, "a=ssrc:").map((line) => SDPUtils2.parseSsrcMedia(line)).filter((msidParts) => msidParts.attribute === "msid");
        if (planB.length > 0) {
          parts = planB[0].value.split(" ");
          return { stream: parts[0], track: parts[1] };
        }
      };
      SDPUtils2.parseSctpDescription = function(mediaSection) {
        const mline = SDPUtils2.parseMLine(mediaSection);
        const maxSizeLine = SDPUtils2.matchPrefix(mediaSection, "a=max-message-size:");
        let maxMessageSize;
        if (maxSizeLine.length > 0) {
          maxMessageSize = parseInt(maxSizeLine[0].substring(19), 10);
        }
        if (isNaN(maxMessageSize)) {
          maxMessageSize = 65536;
        }
        const sctpPort = SDPUtils2.matchPrefix(mediaSection, "a=sctp-port:");
        if (sctpPort.length > 0) {
          return {
            port: parseInt(sctpPort[0].substring(12), 10),
            protocol: mline.fmt,
            maxMessageSize
          };
        }
        const sctpMapLines = SDPUtils2.matchPrefix(mediaSection, "a=sctpmap:");
        if (sctpMapLines.length > 0) {
          const parts = sctpMapLines[0].substring(10).split(" ");
          return {
            port: parseInt(parts[0], 10),
            protocol: parts[1],
            maxMessageSize
          };
        }
      };
      SDPUtils2.writeSctpDescription = function(media, sctp) {
        let output = [];
        if (media.protocol !== "DTLS/SCTP") {
          output = [
            "m=" + media.kind + " 9 " + media.protocol + " " + sctp.protocol + "\r\n",
            "c=IN IP4 0.0.0.0\r\n",
            "a=sctp-port:" + sctp.port + "\r\n"
          ];
        } else {
          output = [
            "m=" + media.kind + " 9 " + media.protocol + " " + sctp.port + "\r\n",
            "c=IN IP4 0.0.0.0\r\n",
            "a=sctpmap:" + sctp.port + " " + sctp.protocol + " 65535\r\n"
          ];
        }
        if (sctp.maxMessageSize !== void 0) {
          output.push("a=max-message-size:" + sctp.maxMessageSize + "\r\n");
        }
        return output.join("");
      };
      SDPUtils2.generateSessionId = function() {
        return Math.random().toString().substr(2, 22);
      };
      SDPUtils2.writeSessionBoilerplate = function(sessId, sessVer, sessUser) {
        let sessionId;
        const version = sessVer !== void 0 ? sessVer : 2;
        if (sessId) {
          sessionId = sessId;
        } else {
          sessionId = SDPUtils2.generateSessionId();
        }
        const user = sessUser || "thisisadapterortc";
        return "v=0\r\no=" + user + " " + sessionId + " " + version + " IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";
      };
      SDPUtils2.getDirection = function(mediaSection, sessionpart) {
        const lines = SDPUtils2.splitLines(mediaSection);
        for (let i = 0; i < lines.length; i++) {
          switch (lines[i]) {
            case "a=sendrecv":
            case "a=sendonly":
            case "a=recvonly":
            case "a=inactive":
              return lines[i].substring(2);
            default:
          }
        }
        if (sessionpart) {
          return SDPUtils2.getDirection(sessionpart);
        }
        return "sendrecv";
      };
      SDPUtils2.getKind = function(mediaSection) {
        const lines = SDPUtils2.splitLines(mediaSection);
        const mline = lines[0].split(" ");
        return mline[0].substring(2);
      };
      SDPUtils2.isRejected = function(mediaSection) {
        return mediaSection.split(" ", 2)[1] === "0";
      };
      SDPUtils2.parseMLine = function(mediaSection) {
        const lines = SDPUtils2.splitLines(mediaSection);
        const parts = lines[0].substring(2).split(" ");
        return {
          kind: parts[0],
          port: parseInt(parts[1], 10),
          protocol: parts[2],
          fmt: parts.slice(3).join(" ")
        };
      };
      SDPUtils2.parseOLine = function(mediaSection) {
        const line = SDPUtils2.matchPrefix(mediaSection, "o=")[0];
        const parts = line.substring(2).split(" ");
        return {
          username: parts[0],
          sessionId: parts[1],
          sessionVersion: parseInt(parts[2], 10),
          netType: parts[3],
          addressType: parts[4],
          address: parts[5]
        };
      };
      SDPUtils2.isValidSDP = function(blob) {
        if (typeof blob !== "string" || blob.length === 0) {
          return false;
        }
        const lines = SDPUtils2.splitLines(blob);
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].length < 2 || lines[i].charAt(1) !== "=") {
            return false;
          }
        }
        return true;
      };
      if (typeof module === "object") {
        module.exports = SDPUtils2;
      }
    }
  });

  // node_modules/webrtc-adapter/src/js/common_shim.js
  var common_shim_exports = {};
  __export(common_shim_exports, {
    removeExtmapAllowMixed: () => removeExtmapAllowMixed,
    shimAddIceCandidateNullOrEmpty: () => shimAddIceCandidateNullOrEmpty,
    shimConnectionState: () => shimConnectionState,
    shimMaxMessageSize: () => shimMaxMessageSize,
    shimParameterlessSetLocalDescription: () => shimParameterlessSetLocalDescription,
    shimRTCIceCandidate: () => shimRTCIceCandidate,
    shimRTCIceCandidateRelayProtocol: () => shimRTCIceCandidateRelayProtocol,
    shimSendThrowTypeError: () => shimSendThrowTypeError
  });
  function shimRTCIceCandidate(window2) {
    if (!window2.RTCIceCandidate || window2.RTCIceCandidate && "foundation" in window2.RTCIceCandidate.prototype) {
      return;
    }
    const NativeRTCIceCandidate = window2.RTCIceCandidate;
    window2.RTCIceCandidate = function RTCIceCandidate(args) {
      if (typeof args === "object" && args.candidate && args.candidate.indexOf("a=") === 0) {
        args = JSON.parse(JSON.stringify(args));
        args.candidate = args.candidate.substring(2);
      }
      if (args.candidate && args.candidate.length) {
        const nativeCandidate = new NativeRTCIceCandidate(args);
        const parsedCandidate = import_sdp.default.parseCandidate(args.candidate);
        for (const key in parsedCandidate) {
          if (!(key in nativeCandidate)) {
            Object.defineProperty(
              nativeCandidate,
              key,
              { value: parsedCandidate[key] }
            );
          }
        }
        nativeCandidate.toJSON = function toJSON() {
          return {
            candidate: nativeCandidate.candidate,
            sdpMid: nativeCandidate.sdpMid,
            sdpMLineIndex: nativeCandidate.sdpMLineIndex,
            usernameFragment: nativeCandidate.usernameFragment
          };
        };
        return nativeCandidate;
      }
      return new NativeRTCIceCandidate(args);
    };
    window2.RTCIceCandidate.prototype = NativeRTCIceCandidate.prototype;
    wrapPeerConnectionEvent(window2, "icecandidate", (e) => {
      if (e.candidate) {
        Object.defineProperty(e, "candidate", {
          value: new window2.RTCIceCandidate(e.candidate),
          writable: "false"
        });
      }
      return e;
    });
  }
  function shimRTCIceCandidateRelayProtocol(window2) {
    if (!window2.RTCIceCandidate || window2.RTCIceCandidate && "relayProtocol" in window2.RTCIceCandidate.prototype) {
      return;
    }
    wrapPeerConnectionEvent(window2, "icecandidate", (e) => {
      if (e.candidate) {
        const parsedCandidate = import_sdp.default.parseCandidate(e.candidate.candidate);
        if (parsedCandidate.type === "relay") {
          e.candidate.relayProtocol = {
            0: "tls",
            1: "tcp",
            2: "udp"
          }[parsedCandidate.priority >> 24];
        }
      }
      return e;
    });
  }
  function shimMaxMessageSize(window2, browserDetails) {
    if (!window2.RTCPeerConnection) {
      return;
    }
    if (browserDetails.browser === "chrome" && browserDetails.version > 102) {
      return;
    }
    if (browserDetails.browser === "firefox" && browserDetails.version >= 113) {
      return;
    }
    if (!("sctp" in window2.RTCPeerConnection.prototype)) {
      Object.defineProperty(window2.RTCPeerConnection.prototype, "sctp", {
        get() {
          return typeof this._sctp === "undefined" ? null : this._sctp;
        }
      });
    }
    const sctpInDescription = function(description) {
      if (!description || !description.sdp) {
        return false;
      }
      const sections = import_sdp.default.splitSections(description.sdp);
      sections.shift();
      return sections.some((mediaSection) => {
        const mLine = import_sdp.default.parseMLine(mediaSection);
        return mLine && mLine.kind === "application" && mLine.protocol.indexOf("SCTP") !== -1;
      });
    };
    const getRemoteFirefoxVersion = function(description) {
      const match = description.sdp.match(/mozilla...THIS_IS_SDPARTA-(\d+)/);
      if (match === null || match.length < 2) {
        return -1;
      }
      const version = parseInt(match[1], 10);
      return version !== version ? -1 : version;
    };
    const getCanSendMaxMessageSize = function(remoteIsFirefox) {
      let canSendMaxMessageSize = 65536;
      if (browserDetails.browser === "firefox") {
        if (browserDetails.version < 57) {
          if (remoteIsFirefox === -1) {
            canSendMaxMessageSize = 16384;
          } else {
            canSendMaxMessageSize = 2147483637;
          }
        } else if (browserDetails.version < 60) {
          canSendMaxMessageSize = browserDetails.version === 57 ? 65535 : 65536;
        } else {
          canSendMaxMessageSize = 2147483637;
        }
      }
      return canSendMaxMessageSize;
    };
    const getMaxMessageSize = function(description, remoteIsFirefox) {
      let maxMessageSize = 65536;
      if (browserDetails.browser === "firefox" && browserDetails.version === 57) {
        maxMessageSize = 65535;
      }
      const match = import_sdp.default.matchPrefix(
        description.sdp,
        "a=max-message-size:"
      );
      if (match.length > 0) {
        maxMessageSize = parseInt(match[0].substring(19), 10);
      } else if (browserDetails.browser === "firefox" && remoteIsFirefox !== -1) {
        maxMessageSize = 2147483637;
      }
      return maxMessageSize;
    };
    const origSetRemoteDescription = window2.RTCPeerConnection.prototype.setRemoteDescription;
    window2.RTCPeerConnection.prototype.setRemoteDescription = function setRemoteDescription() {
      this._sctp = null;
      if (browserDetails.browser === "chrome" && browserDetails.version >= 76) {
        const { sdpSemantics } = this.getConfiguration();
        if (sdpSemantics === "plan-b") {
          Object.defineProperty(this, "sctp", {
            get() {
              return typeof this._sctp === "undefined" ? null : this._sctp;
            },
            enumerable: true,
            configurable: true
          });
        }
      }
      if (sctpInDescription(arguments[0])) {
        const isFirefox = getRemoteFirefoxVersion(arguments[0]);
        const canSendMMS = getCanSendMaxMessageSize(isFirefox);
        const remoteMMS = getMaxMessageSize(arguments[0], isFirefox);
        let maxMessageSize;
        if (canSendMMS === 0 && remoteMMS === 0) {
          maxMessageSize = Number.POSITIVE_INFINITY;
        } else if (canSendMMS === 0 || remoteMMS === 0) {
          maxMessageSize = Math.max(canSendMMS, remoteMMS);
        } else {
          maxMessageSize = Math.min(canSendMMS, remoteMMS);
        }
        const sctp = {};
        Object.defineProperty(sctp, "maxMessageSize", {
          get() {
            return maxMessageSize;
          }
        });
        this._sctp = sctp;
      }
      return origSetRemoteDescription.apply(this, arguments);
    };
  }
  function shimSendThrowTypeError(window2, browserDetails) {
    if (!(window2.RTCPeerConnection && "createDataChannel" in window2.RTCPeerConnection.prototype)) {
      return;
    }
    if (browserDetails.browser === "chrome" && browserDetails.version >= 149) {
      return;
    }
    if (browserDetails.browser === "firefox" && browserDetails.version > 60) {
      return;
    }
    function wrapDcSend(dc, pc) {
      const origDataChannelSend = dc.send;
      dc.send = function send() {
        const data = arguments[0];
        const length = data.length || data.size || data.byteLength;
        if (dc.readyState === "open" && pc.sctp && length > pc.sctp.maxMessageSize) {
          throw new TypeError("Message too large (can send a maximum of " + pc.sctp.maxMessageSize + " bytes)");
        }
        return origDataChannelSend.apply(dc, arguments);
      };
    }
    const origCreateDataChannel = window2.RTCPeerConnection.prototype.createDataChannel;
    window2.RTCPeerConnection.prototype.createDataChannel = function createDataChannel() {
      const dataChannel = origCreateDataChannel.apply(this, arguments);
      wrapDcSend(dataChannel, this);
      return dataChannel;
    };
    wrapPeerConnectionEvent(window2, "datachannel", (e) => {
      wrapDcSend(e.channel, e.target);
      return e;
    });
  }
  function shimConnectionState(window2) {
    if (!window2.RTCPeerConnection || "connectionState" in window2.RTCPeerConnection.prototype) {
      return;
    }
    const proto = window2.RTCPeerConnection.prototype;
    Object.defineProperty(proto, "connectionState", {
      get() {
        return {
          completed: "connected",
          checking: "connecting"
        }[this.iceConnectionState] || this.iceConnectionState;
      },
      enumerable: true,
      configurable: true
    });
    Object.defineProperty(proto, "onconnectionstatechange", {
      get() {
        return this._onconnectionstatechange || null;
      },
      set(cb) {
        if (this._onconnectionstatechange) {
          this.removeEventListener(
            "connectionstatechange",
            this._onconnectionstatechange
          );
          delete this._onconnectionstatechange;
        }
        if (cb) {
          this.addEventListener(
            "connectionstatechange",
            this._onconnectionstatechange = cb
          );
        }
      },
      enumerable: true,
      configurable: true
    });
    ["setLocalDescription", "setRemoteDescription"].forEach((method) => {
      const origMethod = proto[method];
      proto[method] = function() {
        if (!this._connectionstatechangepoly) {
          this._connectionstatechangepoly = (e) => {
            const pc = e.target;
            if (pc._lastConnectionState !== pc.connectionState) {
              pc._lastConnectionState = pc.connectionState;
              const newEvent = new Event("connectionstatechange", e);
              pc.dispatchEvent(newEvent);
            }
            return e;
          };
          this.addEventListener(
            "iceconnectionstatechange",
            this._connectionstatechangepoly
          );
        }
        return origMethod.apply(this, arguments);
      };
    });
  }
  function removeExtmapAllowMixed(window2, browserDetails) {
    if (!window2.RTCPeerConnection) {
      return;
    }
    if (browserDetails.browser === "chrome" && browserDetails.version >= 71) {
      return;
    }
    if (browserDetails.browser === "safari" && browserDetails._safariVersion >= 13.1) {
      return;
    }
    const nativeSRD = window2.RTCPeerConnection.prototype.setRemoteDescription;
    window2.RTCPeerConnection.prototype.setRemoteDescription = function setRemoteDescription(desc) {
      if (desc && desc.sdp && desc.sdp.indexOf("\na=extmap-allow-mixed") !== -1) {
        const sdp2 = desc.sdp.split("\n").filter((line) => {
          return line.trim() !== "a=extmap-allow-mixed";
        }).join("\n");
        if (window2.RTCSessionDescription && desc instanceof window2.RTCSessionDescription) {
          arguments[0] = new window2.RTCSessionDescription({
            type: desc.type,
            sdp: sdp2
          });
        } else {
          desc.sdp = sdp2;
        }
      }
      return nativeSRD.apply(this, arguments);
    };
  }
  function shimAddIceCandidateNullOrEmpty(window2, browserDetails) {
    if (!(window2.RTCPeerConnection && window2.RTCPeerConnection.prototype)) {
      return;
    }
    const nativeAddIceCandidate = window2.RTCPeerConnection.prototype.addIceCandidate;
    if (!nativeAddIceCandidate || nativeAddIceCandidate.length === 0) {
      return;
    }
    window2.RTCPeerConnection.prototype.addIceCandidate = function addIceCandidate() {
      if (!arguments[0]) {
        if (arguments[1]) {
          arguments[1].apply(null);
        }
        return Promise.resolve();
      }
      if ((browserDetails.browser === "chrome" && browserDetails.version < 78 || browserDetails.browser === "firefox" && browserDetails.version < 68 || browserDetails.browser === "safari") && arguments[0] && arguments[0].candidate === "") {
        return Promise.resolve();
      }
      return nativeAddIceCandidate.apply(this, arguments);
    };
  }
  function shimParameterlessSetLocalDescription(window2, browserDetails) {
    if (!(window2.RTCPeerConnection && window2.RTCPeerConnection.prototype)) {
      return;
    }
    const nativeSetLocalDescription = window2.RTCPeerConnection.prototype.setLocalDescription;
    if (!nativeSetLocalDescription || nativeSetLocalDescription.length === 0) {
      return;
    }
    window2.RTCPeerConnection.prototype.setLocalDescription = function setLocalDescription() {
      let desc = arguments[0] || {};
      if (typeof desc !== "object" || desc.type && desc.sdp) {
        return nativeSetLocalDescription.apply(this, arguments);
      }
      desc = { type: desc.type, sdp: desc.sdp };
      if (!desc.type) {
        switch (this.signalingState) {
          case "stable":
          case "have-local-offer":
          case "have-remote-pranswer":
            desc.type = "offer";
            break;
          default:
            desc.type = "answer";
            break;
        }
      }
      if (desc.sdp || desc.type !== "offer" && desc.type !== "answer") {
        return nativeSetLocalDescription.apply(this, [desc]);
      }
      const func = desc.type === "offer" ? this.createOffer : this.createAnswer;
      return func.apply(this).then((d) => nativeSetLocalDescription.apply(this, [d]));
    };
  }
  var import_sdp;
  var init_common_shim = __esm({
    "node_modules/webrtc-adapter/src/js/common_shim.js"() {
      "use strict";
      import_sdp = __toESM(require_sdp());
      init_utils();
    }
  });

  // node_modules/webrtc-adapter/src/js/adapter_factory.js
  function adapterFactory({ window: window2 } = {}, options = {
    shimChrome: true,
    shimFirefox: true,
    shimSafari: true
  }) {
    const logging2 = log;
    const browserDetails = detectBrowser(window2);
    const adapter2 = {
      browserDetails,
      commonShim: common_shim_exports,
      extractVersion,
      disableLog,
      disableWarnings,
      // Expose sdp as a convenience. For production apps include directly.
      sdp
    };
    switch (browserDetails.browser) {
      case "chrome":
        if (!chrome_shim_exports || !shimPeerConnection || !options.shimChrome) {
          logging2("Chrome shim is not included in this adapter release.");
          return adapter2;
        }
        if (browserDetails.version === null) {
          logging2("Chrome shim can not determine version, not shimming.");
          return adapter2;
        }
        logging2("adapter.js shimming chrome.");
        adapter2.browserShim = chrome_shim_exports;
        shimAddIceCandidateNullOrEmpty(window2, browserDetails);
        shimParameterlessSetLocalDescription(window2, browserDetails);
        shimGetUserMedia(window2, browserDetails);
        shimMediaStream(window2, browserDetails);
        shimPeerConnection(window2, browserDetails);
        shimOnTrack(window2, browserDetails);
        shimAddTrackRemoveTrack(window2, browserDetails);
        shimGetSendersWithDtmf(window2, browserDetails);
        shimSenderReceiverGetStats(window2, browserDetails);
        fixNegotiationNeeded(window2, browserDetails);
        shimRTCIceCandidate(window2, browserDetails);
        shimRTCIceCandidateRelayProtocol(window2, browserDetails);
        shimConnectionState(window2, browserDetails);
        shimMaxMessageSize(window2, browserDetails);
        shimSendThrowTypeError(window2, browserDetails);
        removeExtmapAllowMixed(window2, browserDetails);
        break;
      case "firefox":
        if (!firefox_shim_exports || !shimPeerConnection2 || !options.shimFirefox) {
          logging2("Firefox shim is not included in this adapter release.");
          return adapter2;
        }
        logging2("adapter.js shimming firefox.");
        adapter2.browserShim = firefox_shim_exports;
        shimAddIceCandidateNullOrEmpty(window2, browserDetails);
        shimParameterlessSetLocalDescription(window2, browserDetails);
        shimGetUserMedia2(window2, browserDetails);
        shimPeerConnection2(window2, browserDetails);
        shimGetStats(window2, browserDetails);
        shimOnTrack2(window2, browserDetails);
        shimRemoveStream(window2, browserDetails);
        shimSenderGetStats(window2, browserDetails);
        shimReceiverGetStats(window2, browserDetails);
        shimRTCDataChannel(window2, browserDetails);
        shimAddTransceiver(window2, browserDetails);
        shimGetParameters(window2, browserDetails);
        shimCreateOffer(window2, browserDetails);
        shimCreateAnswer(window2, browserDetails);
        shimRTCIceCandidate(window2, browserDetails);
        shimConnectionState(window2, browserDetails);
        shimMaxMessageSize(window2, browserDetails);
        shimSendThrowTypeError(window2, browserDetails);
        break;
      case "safari":
        if (!safari_shim_exports || !options.shimSafari) {
          logging2("Safari shim is not included in this adapter release.");
          return adapter2;
        }
        logging2("adapter.js shimming safari.");
        adapter2.browserShim = safari_shim_exports;
        shimAddIceCandidateNullOrEmpty(window2, browserDetails);
        shimParameterlessSetLocalDescription(window2, browserDetails);
        shimRTCIceServerUrls(window2, browserDetails);
        shimCreateOfferLegacy(window2, browserDetails);
        shimCallbacksAPI(window2, browserDetails);
        shimLocalStreamsAPI(window2, browserDetails);
        shimRemoteStreamsAPI(window2, browserDetails);
        shimTrackEventTransceiver(window2, browserDetails);
        shimGetUserMedia3(window2, browserDetails);
        shimAudioContext(window2, browserDetails);
        shimRTCIceCandidate(window2, browserDetails);
        shimRTCIceCandidateRelayProtocol(window2, browserDetails);
        shimMaxMessageSize(window2, browserDetails);
        shimSendThrowTypeError(window2, browserDetails);
        removeExtmapAllowMixed(window2, browserDetails);
        break;
      default:
        logging2("Unsupported browser!");
        break;
    }
    return adapter2;
  }
  var sdp;
  var init_adapter_factory = __esm({
    "node_modules/webrtc-adapter/src/js/adapter_factory.js"() {
      init_utils();
      init_chrome_shim();
      init_firefox_shim();
      init_safari_shim();
      init_common_shim();
      sdp = __toESM(require_sdp());
    }
  });

  // node_modules/webrtc-adapter/src/js/adapter_core.js
  var adapter, adapter_core_default;
  var init_adapter_core = __esm({
    "node_modules/webrtc-adapter/src/js/adapter_core.js"() {
      "use strict";
      init_adapter_factory();
      adapter = adapterFactory({ window: typeof window === "undefined" ? void 0 : window });
      adapter_core_default = adapter;
    }
  });

  // node_modules/peerjs/dist/bundler.mjs
  function $parcel$export(e, n, v, s) {
    Object.defineProperty(e, n, { get: v, set: s, enumerable: true, configurable: true });
  }
  function $fcbcc7538a6776d5$export$52c89ebcdc4f53f2(bufs) {
    let size = 0;
    for (const buf of bufs) size += buf.byteLength;
    const result = new Uint8Array(size);
    let offset = 0;
    for (const buf of bufs) {
      result.set(buf, offset);
      offset += buf.byteLength;
    }
    return result;
  }
  function $c4dcfd1d1ea86647$var$Events() {
  }
  function $c4dcfd1d1ea86647$var$EE(fn, context, once2) {
    this.fn = fn;
    this.context = context;
    this.once = once2 || false;
  }
  function $c4dcfd1d1ea86647$var$addListener(emitter, event, fn, context, once2) {
    if (typeof fn !== "function") throw new TypeError("The listener must be a function");
    var listener = new $c4dcfd1d1ea86647$var$EE(fn, context || emitter, once2), evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event;
    if (!emitter._events[evt]) emitter._events[evt] = listener, emitter._eventsCount++;
    else if (!emitter._events[evt].fn) emitter._events[evt].push(listener);
    else emitter._events[evt] = [
      emitter._events[evt],
      listener
    ];
    return emitter;
  }
  function $c4dcfd1d1ea86647$var$clearEvent(emitter, evt) {
    if (--emitter._eventsCount === 0) emitter._events = new $c4dcfd1d1ea86647$var$Events();
    else delete emitter._events[evt];
  }
  function $c4dcfd1d1ea86647$var$EventEmitter() {
    this._events = new $c4dcfd1d1ea86647$var$Events();
    this._eventsCount = 0;
  }
  var $fcbcc7538a6776d5$export$f1c5f4c9cb95390b, $fb63e766cfafaab9$var$webRTCAdapter, $fb63e766cfafaab9$export$25be9502477c137d, $9a84a32bf0bf36bb$export$f35f128fd59ea256, $0e5fd1585784c252$export$4e61f672936bec77, $4f4134156c446392$var$DEFAULT_CONFIG, $4f4134156c446392$export$f8f26dd395d7e1bd, $4f4134156c446392$export$7debb50ef11d5e0b, $257947e92926277a$var$LOG_PREFIX, $257947e92926277a$var$Logger, $257947e92926277a$export$2e2bcd8739ae039, $c4dcfd1d1ea86647$exports, $c4dcfd1d1ea86647$var$has, $c4dcfd1d1ea86647$var$prefix, $78455e22dea96b8c$exports, $78455e22dea96b8c$export$3157d57b4135e3bc, $78455e22dea96b8c$export$9547aaa2e39030ff, $78455e22dea96b8c$export$7974935686149686, $78455e22dea96b8c$export$49ae800c114df41d, $78455e22dea96b8c$export$89f507cf986a947, $78455e22dea96b8c$export$3b5c4a4b6354f023, $78455e22dea96b8c$export$adb4a1754da6f10d, $520832d44ba058c8$export$83d89fbfd8236492, $8f5bfa60836d261d$export$4798917dbf149b79, $b82fb8fc0514bfc1$export$89e6bb5ad64bf4a, $23779d1881157a18$export$6a678e589c8a4542, $23779d1881157a18$export$98871882f492de82, $5045192fc6d387ba$export$23a2a68283c24d80, $5c1d08c7c57da9a3$export$4a84e95a2324ac29, $abf266641927cd89$export$2c4e825dc9120f87, $6366c4ca161bc297$export$d365f7ad9d7df9c9, $a229bedbcaa6ca23$export$ff7c9d4c11d94e8b, $9fcfddb3ae148f88$export$f0a5a64d5bb37108, $bbaee3f15f714663$export$6f88fe47d32c9c94, $817f931e3f9096cf$export$48880ac635f47186, $416260bce337df90$export$ecd1fc136c422448;
  var init_bundler = __esm({
    "node_modules/peerjs/dist/bundler.mjs"() {
      init_binarypack();
      init_adapter_core();
      $fcbcc7538a6776d5$export$f1c5f4c9cb95390b = class {
        constructor() {
          this.chunkedMTU = 16300;
          this._dataCount = 1;
          this.chunk = (blob) => {
            const chunks = [];
            const size = blob.byteLength;
            const total = Math.ceil(size / this.chunkedMTU);
            let index = 0;
            let start = 0;
            while (start < size) {
              const end = Math.min(size, start + this.chunkedMTU);
              const b = blob.slice(start, end);
              const chunk = {
                __peerData: this._dataCount,
                n: index,
                data: b,
                total
              };
              chunks.push(chunk);
              start = end;
              index++;
            }
            this._dataCount++;
            return chunks;
          };
        }
      };
      $fb63e766cfafaab9$var$webRTCAdapter = //@ts-ignore
      (0, adapter_core_default).default || (0, adapter_core_default);
      $fb63e766cfafaab9$export$25be9502477c137d = new class {
        isWebRTCSupported() {
          return typeof RTCPeerConnection !== "undefined";
        }
        isBrowserSupported() {
          const browser = this.getBrowser();
          const version = this.getVersion();
          const validBrowser = this.supportedBrowsers.includes(browser);
          if (!validBrowser) return false;
          if (browser === "chrome") return version >= this.minChromeVersion;
          if (browser === "firefox") return version >= this.minFirefoxVersion;
          if (browser === "safari") return !this.isIOS && version >= this.minSafariVersion;
          return false;
        }
        getBrowser() {
          return $fb63e766cfafaab9$var$webRTCAdapter.browserDetails.browser;
        }
        getVersion() {
          return $fb63e766cfafaab9$var$webRTCAdapter.browserDetails.version || 0;
        }
        isUnifiedPlanSupported() {
          const browser = this.getBrowser();
          const version = $fb63e766cfafaab9$var$webRTCAdapter.browserDetails.version || 0;
          if (browser === "chrome" && version < this.minChromeVersion) return false;
          if (browser === "firefox" && version >= this.minFirefoxVersion) return true;
          if (!window.RTCRtpTransceiver || !("currentDirection" in RTCRtpTransceiver.prototype)) return false;
          let tempPc;
          let supported = false;
          try {
            tempPc = new RTCPeerConnection();
            tempPc.addTransceiver("audio");
            supported = true;
          } catch (e) {
          } finally {
            if (tempPc) tempPc.close();
          }
          return supported;
        }
        toString() {
          return `Supports:
    browser:${this.getBrowser()}
    version:${this.getVersion()}
    isIOS:${this.isIOS}
    isWebRTCSupported:${this.isWebRTCSupported()}
    isBrowserSupported:${this.isBrowserSupported()}
    isUnifiedPlanSupported:${this.isUnifiedPlanSupported()}`;
        }
        constructor() {
          this.isIOS = typeof navigator !== "undefined" ? [
            "iPad",
            "iPhone",
            "iPod"
          ].includes(navigator.platform) : false;
          this.supportedBrowsers = [
            "firefox",
            "chrome",
            "safari"
          ];
          this.minFirefoxVersion = 59;
          this.minChromeVersion = 72;
          this.minSafariVersion = 605;
        }
      }();
      $9a84a32bf0bf36bb$export$f35f128fd59ea256 = (id) => {
        return !id || /^[A-Za-z0-9]+(?:[ _-][A-Za-z0-9]+)*$/.test(id);
      };
      $0e5fd1585784c252$export$4e61f672936bec77 = () => Math.random().toString(36).slice(2);
      $4f4134156c446392$var$DEFAULT_CONFIG = {
        iceServers: [
          {
            urls: "stun:stun.l.google.com:19302"
          },
          {
            urls: [
              "turn:eu-0.turn.peerjs.com:3478",
              "turn:us-0.turn.peerjs.com:3478"
            ],
            username: "peerjs",
            credential: "peerjsp"
          }
        ],
        sdpSemantics: "unified-plan"
      };
      $4f4134156c446392$export$f8f26dd395d7e1bd = class extends (0, $fcbcc7538a6776d5$export$f1c5f4c9cb95390b) {
        noop() {
        }
        blobToArrayBuffer(blob, cb) {
          const fr = new FileReader();
          fr.onload = function(evt) {
            if (evt.target) cb(evt.target.result);
          };
          fr.readAsArrayBuffer(blob);
          return fr;
        }
        binaryStringToArrayBuffer(binary) {
          const byteArray = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) byteArray[i] = binary.charCodeAt(i) & 255;
          return byteArray.buffer;
        }
        isSecure() {
          return location.protocol === "https:";
        }
        constructor(...args) {
          super(...args), this.CLOUD_HOST = "0.peerjs.com", this.CLOUD_PORT = 443, // Browsers that need chunking:
          this.chunkedBrowsers = {
            Chrome: 1,
            chrome: 1
          }, // Returns browser-agnostic default config
          this.defaultConfig = $4f4134156c446392$var$DEFAULT_CONFIG, this.browser = (0, $fb63e766cfafaab9$export$25be9502477c137d).getBrowser(), this.browserVersion = (0, $fb63e766cfafaab9$export$25be9502477c137d).getVersion(), this.pack = $0cfd7828ad59115f$export$2a703dbb0cb35339, this.unpack = $0cfd7828ad59115f$export$417857010dc9287f, /**
          * A hash of WebRTC features mapped to booleans that correspond to whether the feature is supported by the current browser.
          *
          * :::caution
          * Only the properties documented here are guaranteed to be present on `util.supports`
          * :::
          */
          this.supports = (function() {
            const supported = {
              browser: (0, $fb63e766cfafaab9$export$25be9502477c137d).isBrowserSupported(),
              webRTC: (0, $fb63e766cfafaab9$export$25be9502477c137d).isWebRTCSupported(),
              audioVideo: false,
              data: false,
              binaryBlob: false,
              reliable: false
            };
            if (!supported.webRTC) return supported;
            let pc;
            try {
              pc = new RTCPeerConnection($4f4134156c446392$var$DEFAULT_CONFIG);
              supported.audioVideo = true;
              let dc;
              try {
                dc = pc.createDataChannel("_PEERJSTEST", {
                  ordered: true
                });
                supported.data = true;
                supported.reliable = !!dc.ordered;
                try {
                  dc.binaryType = "blob";
                  supported.binaryBlob = !(0, $fb63e766cfafaab9$export$25be9502477c137d).isIOS;
                } catch (e) {
                }
              } catch (e) {
              } finally {
                if (dc) dc.close();
              }
            } catch (e) {
            } finally {
              if (pc) pc.close();
            }
            return supported;
          })(), // Ensure alphanumeric ids
          this.validateId = (0, $9a84a32bf0bf36bb$export$f35f128fd59ea256), this.randomToken = (0, $0e5fd1585784c252$export$4e61f672936bec77);
        }
      };
      $4f4134156c446392$export$7debb50ef11d5e0b = new $4f4134156c446392$export$f8f26dd395d7e1bd();
      $257947e92926277a$var$LOG_PREFIX = "PeerJS: ";
      $257947e92926277a$var$Logger = class {
        get logLevel() {
          return this._logLevel;
        }
        set logLevel(logLevel) {
          this._logLevel = logLevel;
        }
        log(...args) {
          if (this._logLevel >= 3) this._print(3, ...args);
        }
        warn(...args) {
          if (this._logLevel >= 2) this._print(2, ...args);
        }
        error(...args) {
          if (this._logLevel >= 1) this._print(1, ...args);
        }
        setLogFunction(fn) {
          this._print = fn;
        }
        _print(logLevel, ...rest) {
          const copy = [
            $257947e92926277a$var$LOG_PREFIX,
            ...rest
          ];
          for (const i in copy) if (copy[i] instanceof Error) copy[i] = "(" + copy[i].name + ") " + copy[i].message;
          if (logLevel >= 3) console.log(...copy);
          else if (logLevel >= 2) console.warn("WARNING", ...copy);
          else if (logLevel >= 1) console.error("ERROR", ...copy);
        }
        constructor() {
          this._logLevel = 0;
        }
      };
      $257947e92926277a$export$2e2bcd8739ae039 = new $257947e92926277a$var$Logger();
      $c4dcfd1d1ea86647$exports = {};
      $c4dcfd1d1ea86647$var$has = Object.prototype.hasOwnProperty;
      $c4dcfd1d1ea86647$var$prefix = "~";
      if (Object.create) {
        $c4dcfd1d1ea86647$var$Events.prototype = /* @__PURE__ */ Object.create(null);
        if (!new $c4dcfd1d1ea86647$var$Events().__proto__) $c4dcfd1d1ea86647$var$prefix = false;
      }
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.eventNames = function eventNames() {
        var names = [], events, name;
        if (this._eventsCount === 0) return names;
        for (name in events = this._events) if ($c4dcfd1d1ea86647$var$has.call(events, name)) names.push($c4dcfd1d1ea86647$var$prefix ? name.slice(1) : name);
        if (Object.getOwnPropertySymbols) return names.concat(Object.getOwnPropertySymbols(events));
        return names;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.listeners = function listeners(event) {
        var evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event, handlers = this._events[evt];
        if (!handlers) return [];
        if (handlers.fn) return [
          handlers.fn
        ];
        for (var i = 0, l = handlers.length, ee = new Array(l); i < l; i++) ee[i] = handlers[i].fn;
        return ee;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.listenerCount = function listenerCount(event) {
        var evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event, listeners2 = this._events[evt];
        if (!listeners2) return 0;
        if (listeners2.fn) return 1;
        return listeners2.length;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.emit = function emit(event, a1, a2, a3, a4, a5) {
        var evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event;
        if (!this._events[evt]) return false;
        var listeners2 = this._events[evt], len = arguments.length, args, i;
        if (listeners2.fn) {
          if (listeners2.once) this.removeListener(event, listeners2.fn, void 0, true);
          switch (len) {
            case 1:
              return listeners2.fn.call(listeners2.context), true;
            case 2:
              return listeners2.fn.call(listeners2.context, a1), true;
            case 3:
              return listeners2.fn.call(listeners2.context, a1, a2), true;
            case 4:
              return listeners2.fn.call(listeners2.context, a1, a2, a3), true;
            case 5:
              return listeners2.fn.call(listeners2.context, a1, a2, a3, a4), true;
            case 6:
              return listeners2.fn.call(listeners2.context, a1, a2, a3, a4, a5), true;
          }
          for (i = 1, args = new Array(len - 1); i < len; i++) args[i - 1] = arguments[i];
          listeners2.fn.apply(listeners2.context, args);
        } else {
          var length = listeners2.length, j;
          for (i = 0; i < length; i++) {
            if (listeners2[i].once) this.removeListener(event, listeners2[i].fn, void 0, true);
            switch (len) {
              case 1:
                listeners2[i].fn.call(listeners2[i].context);
                break;
              case 2:
                listeners2[i].fn.call(listeners2[i].context, a1);
                break;
              case 3:
                listeners2[i].fn.call(listeners2[i].context, a1, a2);
                break;
              case 4:
                listeners2[i].fn.call(listeners2[i].context, a1, a2, a3);
                break;
              default:
                if (!args) for (j = 1, args = new Array(len - 1); j < len; j++) args[j - 1] = arguments[j];
                listeners2[i].fn.apply(listeners2[i].context, args);
            }
          }
        }
        return true;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.on = function on(event, fn, context) {
        return $c4dcfd1d1ea86647$var$addListener(this, event, fn, context, false);
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.once = function once(event, fn, context) {
        return $c4dcfd1d1ea86647$var$addListener(this, event, fn, context, true);
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.removeListener = function removeListener(event, fn, context, once2) {
        var evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event;
        if (!this._events[evt]) return this;
        if (!fn) {
          $c4dcfd1d1ea86647$var$clearEvent(this, evt);
          return this;
        }
        var listeners2 = this._events[evt];
        if (listeners2.fn) {
          if (listeners2.fn === fn && (!once2 || listeners2.once) && (!context || listeners2.context === context)) $c4dcfd1d1ea86647$var$clearEvent(this, evt);
        } else {
          for (var i = 0, events = [], length = listeners2.length; i < length; i++) if (listeners2[i].fn !== fn || once2 && !listeners2[i].once || context && listeners2[i].context !== context) events.push(listeners2[i]);
          if (events.length) this._events[evt] = events.length === 1 ? events[0] : events;
          else $c4dcfd1d1ea86647$var$clearEvent(this, evt);
        }
        return this;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.removeAllListeners = function removeAllListeners(event) {
        var evt;
        if (event) {
          evt = $c4dcfd1d1ea86647$var$prefix ? $c4dcfd1d1ea86647$var$prefix + event : event;
          if (this._events[evt]) $c4dcfd1d1ea86647$var$clearEvent(this, evt);
        } else {
          this._events = new $c4dcfd1d1ea86647$var$Events();
          this._eventsCount = 0;
        }
        return this;
      };
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.off = $c4dcfd1d1ea86647$var$EventEmitter.prototype.removeListener;
      $c4dcfd1d1ea86647$var$EventEmitter.prototype.addListener = $c4dcfd1d1ea86647$var$EventEmitter.prototype.on;
      $c4dcfd1d1ea86647$var$EventEmitter.prefixed = $c4dcfd1d1ea86647$var$prefix;
      $c4dcfd1d1ea86647$var$EventEmitter.EventEmitter = $c4dcfd1d1ea86647$var$EventEmitter;
      $c4dcfd1d1ea86647$exports = $c4dcfd1d1ea86647$var$EventEmitter;
      $78455e22dea96b8c$exports = {};
      $parcel$export($78455e22dea96b8c$exports, "ConnectionType", () => $78455e22dea96b8c$export$3157d57b4135e3bc);
      $parcel$export($78455e22dea96b8c$exports, "PeerErrorType", () => $78455e22dea96b8c$export$9547aaa2e39030ff);
      $parcel$export($78455e22dea96b8c$exports, "BaseConnectionErrorType", () => $78455e22dea96b8c$export$7974935686149686);
      $parcel$export($78455e22dea96b8c$exports, "DataConnectionErrorType", () => $78455e22dea96b8c$export$49ae800c114df41d);
      $parcel$export($78455e22dea96b8c$exports, "SerializationType", () => $78455e22dea96b8c$export$89f507cf986a947);
      $parcel$export($78455e22dea96b8c$exports, "SocketEventType", () => $78455e22dea96b8c$export$3b5c4a4b6354f023);
      $parcel$export($78455e22dea96b8c$exports, "ServerMessageType", () => $78455e22dea96b8c$export$adb4a1754da6f10d);
      $78455e22dea96b8c$export$3157d57b4135e3bc = /* @__PURE__ */ (function(ConnectionType) {
        ConnectionType["Data"] = "data";
        ConnectionType["Media"] = "media";
        return ConnectionType;
      })({});
      $78455e22dea96b8c$export$9547aaa2e39030ff = /* @__PURE__ */ (function(PeerErrorType) {
        PeerErrorType["BrowserIncompatible"] = "browser-incompatible";
        PeerErrorType["Disconnected"] = "disconnected";
        PeerErrorType["InvalidID"] = "invalid-id";
        PeerErrorType["InvalidKey"] = "invalid-key";
        PeerErrorType["Network"] = "network";
        PeerErrorType["PeerUnavailable"] = "peer-unavailable";
        PeerErrorType["SslUnavailable"] = "ssl-unavailable";
        PeerErrorType["ServerError"] = "server-error";
        PeerErrorType["SocketError"] = "socket-error";
        PeerErrorType["SocketClosed"] = "socket-closed";
        PeerErrorType["UnavailableID"] = "unavailable-id";
        PeerErrorType["WebRTC"] = "webrtc";
        return PeerErrorType;
      })({});
      $78455e22dea96b8c$export$7974935686149686 = /* @__PURE__ */ (function(BaseConnectionErrorType) {
        BaseConnectionErrorType["NegotiationFailed"] = "negotiation-failed";
        BaseConnectionErrorType["ConnectionClosed"] = "connection-closed";
        return BaseConnectionErrorType;
      })({});
      $78455e22dea96b8c$export$49ae800c114df41d = /* @__PURE__ */ (function(DataConnectionErrorType) {
        DataConnectionErrorType["NotOpenYet"] = "not-open-yet";
        DataConnectionErrorType["MessageToBig"] = "message-too-big";
        return DataConnectionErrorType;
      })({});
      $78455e22dea96b8c$export$89f507cf986a947 = /* @__PURE__ */ (function(SerializationType) {
        SerializationType["Binary"] = "binary";
        SerializationType["BinaryUTF8"] = "binary-utf8";
        SerializationType["JSON"] = "json";
        SerializationType["None"] = "raw";
        return SerializationType;
      })({});
      $78455e22dea96b8c$export$3b5c4a4b6354f023 = /* @__PURE__ */ (function(SocketEventType) {
        SocketEventType["Message"] = "message";
        SocketEventType["Disconnected"] = "disconnected";
        SocketEventType["Error"] = "error";
        SocketEventType["Close"] = "close";
        return SocketEventType;
      })({});
      $78455e22dea96b8c$export$adb4a1754da6f10d = /* @__PURE__ */ (function(ServerMessageType) {
        ServerMessageType["Heartbeat"] = "HEARTBEAT";
        ServerMessageType["Candidate"] = "CANDIDATE";
        ServerMessageType["Offer"] = "OFFER";
        ServerMessageType["Answer"] = "ANSWER";
        ServerMessageType["Open"] = "OPEN";
        ServerMessageType["Error"] = "ERROR";
        ServerMessageType["IdTaken"] = "ID-TAKEN";
        ServerMessageType["InvalidKey"] = "INVALID-KEY";
        ServerMessageType["Leave"] = "LEAVE";
        ServerMessageType["Expire"] = "EXPIRE";
        return ServerMessageType;
      })({});
      $520832d44ba058c8$export$83d89fbfd8236492 = "1.5.5";
      $8f5bfa60836d261d$export$4798917dbf149b79 = class extends (0, $c4dcfd1d1ea86647$exports.EventEmitter) {
        constructor(secure, host, port, path2, key, pingInterval = 5e3) {
          super(), this.pingInterval = pingInterval, this._disconnected = true, this._messagesQueue = [];
          const wsProtocol = secure ? "wss://" : "ws://";
          this._baseUrl = wsProtocol + host + ":" + port + path2 + "peerjs?key=" + key;
        }
        start(id, token) {
          this._id = id;
          const wsUrl = `${this._baseUrl}&id=${id}&token=${token}`;
          if (!!this._socket || !this._disconnected) return;
          this._socket = new WebSocket(wsUrl + "&version=" + (0, $520832d44ba058c8$export$83d89fbfd8236492));
          this._disconnected = false;
          this._socket.onmessage = (event) => {
            let data;
            try {
              data = JSON.parse(event.data);
              (0, $257947e92926277a$export$2e2bcd8739ae039).log("Server message received:", data);
            } catch (e) {
              (0, $257947e92926277a$export$2e2bcd8739ae039).log("Invalid server message", event.data);
              return;
            }
            this.emit((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Message, data);
          };
          this._socket.onclose = (event) => {
            if (this._disconnected) return;
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Socket closed.", event);
            this._cleanup();
            this._disconnected = true;
            this.emit((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Disconnected);
          };
          this._socket.onopen = () => {
            if (this._disconnected) return;
            this._sendQueuedMessages();
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Socket open");
            this._scheduleHeartbeat();
          };
        }
        _scheduleHeartbeat() {
          this._wsPingTimer = setTimeout(() => {
            this._sendHeartbeat();
          }, this.pingInterval);
        }
        _sendHeartbeat() {
          if (!this._wsOpen()) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Cannot send heartbeat, because socket closed`);
            return;
          }
          const message = JSON.stringify({
            type: (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Heartbeat
          });
          this._socket.send(message);
          this._scheduleHeartbeat();
        }
        /** Is the websocket currently open? */
        _wsOpen() {
          return !!this._socket && this._socket.readyState === 1;
        }
        /** Send queued messages. */
        _sendQueuedMessages() {
          const copiedQueue = [
            ...this._messagesQueue
          ];
          this._messagesQueue = [];
          for (const message of copiedQueue) this.send(message);
        }
        /** Exposed send for DC & Peer. */
        send(data) {
          if (this._disconnected) return;
          if (!this._id) {
            this._messagesQueue.push(data);
            return;
          }
          if (!data.type) {
            this.emit((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Error, "Invalid message");
            return;
          }
          if (!this._wsOpen()) return;
          const message = JSON.stringify(data);
          this._socket.send(message);
        }
        close() {
          if (this._disconnected) return;
          this._cleanup();
          this._disconnected = true;
        }
        _cleanup() {
          if (this._socket) {
            this._socket.onopen = this._socket.onmessage = this._socket.onclose = null;
            this._socket.close();
            this._socket = void 0;
          }
          clearTimeout(this._wsPingTimer);
        }
      };
      $b82fb8fc0514bfc1$export$89e6bb5ad64bf4a = class {
        constructor(connection) {
          this.connection = connection;
        }
        /** Returns a PeerConnection object set up correctly (for data, media). */
        startConnection(options) {
          const peerConnection = this._startPeerConnection();
          this.connection.peerConnection = peerConnection;
          if (this.connection.type === (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Media && options._stream) this._addTracksToConnection(options._stream, peerConnection);
          if (options.originator) {
            const dataConnection = this.connection;
            const config = {
              ordered: !!options.reliable
            };
            const dataChannel = peerConnection.createDataChannel(dataConnection.label, config);
            dataConnection._initializeDataChannel(dataChannel);
            this._makeOffer();
          } else this.handleSDP("OFFER", options.sdp);
        }
        /** Start a PC. */
        _startPeerConnection() {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Creating RTCPeerConnection.");
          const peerConnection = new RTCPeerConnection(this.connection.provider.options.config);
          this._setupListeners(peerConnection);
          return peerConnection;
        }
        /** Set up various WebRTC listeners. */
        _setupListeners(peerConnection) {
          const peerId = this.connection.peer;
          const connectionId = this.connection.connectionId;
          const connectionType = this.connection.type;
          const provider = this.connection.provider;
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Listening for ICE candidates.");
          peerConnection.onicecandidate = (evt) => {
            if (!evt.candidate || !evt.candidate.candidate) return;
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Received ICE candidates for ${peerId}:`, evt.candidate);
            provider.socket.send({
              type: (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Candidate,
              payload: {
                candidate: evt.candidate,
                type: connectionType,
                connectionId
              },
              dst: peerId
            });
          };
          peerConnection.oniceconnectionstatechange = () => {
            switch (peerConnection.iceConnectionState) {
              case "failed":
                (0, $257947e92926277a$export$2e2bcd8739ae039).log("iceConnectionState is failed, closing connections to " + peerId);
                this.connection.emitError((0, $78455e22dea96b8c$export$7974935686149686).NegotiationFailed, "Negotiation of connection to " + peerId + " failed.");
                this.connection.close();
                break;
              case "closed":
                (0, $257947e92926277a$export$2e2bcd8739ae039).log("iceConnectionState is closed, closing connections to " + peerId);
                this.connection.emitError((0, $78455e22dea96b8c$export$7974935686149686).ConnectionClosed, "Connection to " + peerId + " closed.");
                this.connection.close();
                break;
              case "disconnected":
                (0, $257947e92926277a$export$2e2bcd8739ae039).log("iceConnectionState changed to disconnected on the connection with " + peerId);
                break;
              case "completed":
                peerConnection.onicecandidate = () => {
                };
                break;
            }
            this.connection.emit("iceStateChanged", peerConnection.iceConnectionState);
          };
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Listening for data channel");
          peerConnection.ondatachannel = (evt) => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Received data channel");
            const dataChannel = evt.channel;
            const connection = provider.getConnection(peerId, connectionId);
            connection._initializeDataChannel(dataChannel);
          };
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Listening for remote stream");
          peerConnection.ontrack = (evt) => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Received remote stream");
            const stream = evt.streams[0];
            const connection = provider.getConnection(peerId, connectionId);
            if (connection.type === (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Media) {
              const mediaConnection = connection;
              this._addStreamToMediaConnection(stream, mediaConnection);
            }
          };
        }
        cleanup() {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Cleaning up PeerConnection to " + this.connection.peer);
          const peerConnection = this.connection.peerConnection;
          if (!peerConnection) return;
          this.connection.peerConnection = null;
          peerConnection.onicecandidate = peerConnection.oniceconnectionstatechange = peerConnection.ondatachannel = peerConnection.ontrack = () => {
          };
          const peerConnectionNotClosed = peerConnection.signalingState !== "closed";
          let dataChannelNotClosed = false;
          const dataChannel = this.connection.dataChannel;
          if (dataChannel) dataChannelNotClosed = !!dataChannel.readyState && dataChannel.readyState !== "closed";
          if (peerConnectionNotClosed || dataChannelNotClosed) peerConnection.close();
        }
        async _makeOffer() {
          const peerConnection = this.connection.peerConnection;
          const provider = this.connection.provider;
          try {
            const offer = await peerConnection.createOffer(this.connection.options.constraints);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Created offer.");
            if (this.connection.options.sdpTransform && typeof this.connection.options.sdpTransform === "function") offer.sdp = this.connection.options.sdpTransform(offer.sdp) || offer.sdp;
            try {
              await peerConnection.setLocalDescription(offer);
              (0, $257947e92926277a$export$2e2bcd8739ae039).log("Set localDescription:", offer, `for:${this.connection.peer}`);
              let payload = {
                sdp: offer,
                type: this.connection.type,
                connectionId: this.connection.connectionId,
                metadata: this.connection.metadata
              };
              if (this.connection.type === (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Data) {
                const dataConnection = this.connection;
                payload = {
                  ...payload,
                  label: dataConnection.label,
                  reliable: dataConnection.reliable,
                  serialization: dataConnection.serialization
                };
              }
              provider.socket.send({
                type: (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Offer,
                payload,
                dst: this.connection.peer
              });
            } catch (err) {
              if (err != "OperationError: Failed to set local offer sdp: Called in wrong state: kHaveRemoteOffer") {
                provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err);
                (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to setLocalDescription, ", err);
              }
            }
          } catch (err_1) {
            provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err_1);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to createOffer, ", err_1);
          }
        }
        async _makeAnswer() {
          const peerConnection = this.connection.peerConnection;
          const provider = this.connection.provider;
          try {
            const answer = await peerConnection.createAnswer();
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Created answer.");
            if (this.connection.options.sdpTransform && typeof this.connection.options.sdpTransform === "function") answer.sdp = this.connection.options.sdpTransform(answer.sdp) || answer.sdp;
            try {
              await peerConnection.setLocalDescription(answer);
              (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Set localDescription:`, answer, `for:${this.connection.peer}`);
              provider.socket.send({
                type: (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Answer,
                payload: {
                  sdp: answer,
                  type: this.connection.type,
                  connectionId: this.connection.connectionId
                },
                dst: this.connection.peer
              });
            } catch (err) {
              provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err);
              (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to setLocalDescription, ", err);
            }
          } catch (err_1) {
            provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err_1);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to create answer, ", err_1);
          }
        }
        /** Handle an SDP. */
        async handleSDP(type, sdp2) {
          sdp2 = new RTCSessionDescription(sdp2);
          const peerConnection = this.connection.peerConnection;
          const provider = this.connection.provider;
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Setting remote description", sdp2);
          const self = this;
          try {
            await peerConnection.setRemoteDescription(sdp2);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Set remoteDescription:${type} for:${this.connection.peer}`);
            if (type === "OFFER") await self._makeAnswer();
          } catch (err) {
            provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to setRemoteDescription, ", err);
          }
        }
        /** Handle a candidate. */
        async handleCandidate(ice) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`handleCandidate:`, ice);
          try {
            await this.connection.peerConnection.addIceCandidate(ice);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Added ICE candidate for:${this.connection.peer}`);
          } catch (err) {
            this.connection.provider.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).WebRTC, err);
            (0, $257947e92926277a$export$2e2bcd8739ae039).log("Failed to handleCandidate, ", err);
          }
        }
        _addTracksToConnection(stream, peerConnection) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`add tracks from stream ${stream.id} to peer connection`);
          if (!peerConnection.addTrack) return (0, $257947e92926277a$export$2e2bcd8739ae039).error(`Your browser does't support RTCPeerConnection#addTrack. Ignored.`);
          stream.getTracks().forEach((track) => {
            peerConnection.addTrack(track, stream);
          });
        }
        _addStreamToMediaConnection(stream, mediaConnection) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`add stream ${stream.id} to media connection ${mediaConnection.connectionId}`);
          mediaConnection.addStream(stream);
        }
      };
      $23779d1881157a18$export$6a678e589c8a4542 = class extends (0, $c4dcfd1d1ea86647$exports.EventEmitter) {
        /**
        * Emits a typed error message.
        *
        * @internal
        */
        emitError(type, err) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).error("Error:", err);
          this.emit("error", new $23779d1881157a18$export$98871882f492de82(`${type}`, err));
        }
      };
      $23779d1881157a18$export$98871882f492de82 = class extends Error {
        /**
        * @internal
        */
        constructor(type, err) {
          if (typeof err === "string") super(err);
          else {
            super();
            Object.assign(this, err);
          }
          this.type = type;
        }
      };
      $5045192fc6d387ba$export$23a2a68283c24d80 = class extends (0, $23779d1881157a18$export$6a678e589c8a4542) {
        /**
        * Whether the media connection is active (e.g. your call has been answered).
        * You can check this if you want to set a maximum wait time for a one-sided call.
        */
        get open() {
          return this._open;
        }
        constructor(peer, provider, options) {
          super(), this.peer = peer, this.provider = provider, this.options = options, this._open = false;
          this.metadata = options.metadata;
        }
      };
      $5c1d08c7c57da9a3$export$4a84e95a2324ac29 = class _$5c1d08c7c57da9a3$export$4a84e95a2324ac29 extends (0, $5045192fc6d387ba$export$23a2a68283c24d80) {
        static #_ = this.ID_PREFIX = "mc_";
        /**
        * For media connections, this is always 'media'.
        */
        get type() {
          return (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Media;
        }
        get localStream() {
          return this._localStream;
        }
        get remoteStream() {
          return this._remoteStream;
        }
        constructor(peerId, provider, options) {
          super(peerId, provider, options);
          this._localStream = this.options._stream;
          this.connectionId = this.options.connectionId || _$5c1d08c7c57da9a3$export$4a84e95a2324ac29.ID_PREFIX + (0, $4f4134156c446392$export$7debb50ef11d5e0b).randomToken();
          this._negotiator = new (0, $b82fb8fc0514bfc1$export$89e6bb5ad64bf4a)(this);
          if (this._localStream) this._negotiator.startConnection({
            _stream: this._localStream,
            originator: true
          });
        }
        /** Called by the Negotiator when the DataChannel is ready. */
        _initializeDataChannel(dc) {
          this.dataChannel = dc;
          this.dataChannel.onopen = () => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} dc connection success`);
            this.emit("willCloseOnRemote");
          };
          this.dataChannel.onclose = () => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} dc closed for:`, this.peer);
            this.close();
          };
        }
        addStream(remoteStream) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log("Receiving stream", remoteStream);
          this._remoteStream = remoteStream;
          super.emit("stream", remoteStream);
        }
        /**
        * @internal
        */
        handleMessage(message) {
          const type = message.type;
          const payload = message.payload;
          switch (message.type) {
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Answer:
              this._negotiator.handleSDP(type, payload.sdp);
              this._open = true;
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Candidate:
              this._negotiator.handleCandidate(payload.candidate);
              break;
            default:
              (0, $257947e92926277a$export$2e2bcd8739ae039).warn(`Unrecognized message type:${type} from peer:${this.peer}`);
              break;
          }
        }
        /**
             * When receiving a {@apilink PeerEvents | `call`} event on a peer, you can call
             * `answer` on the media connection provided by the callback to accept the call
             * and optionally send your own media stream.
        
             *
             * @param stream A WebRTC media stream.
             * @param options
             * @returns
             */
        answer(stream, options = {}) {
          if (this._localStream) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).warn("Local stream already exists on this MediaConnection. Are you answering a call twice?");
            return;
          }
          this._localStream = stream;
          if (options && options.sdpTransform) this.options.sdpTransform = options.sdpTransform;
          this._negotiator.startConnection({
            ...this.options._payload,
            _stream: stream
          });
          const messages = this.provider._getMessages(this.connectionId);
          for (const message of messages) this.handleMessage(message);
          this._open = true;
        }
        /**
        * Exposed functionality for users.
        */
        /**
        * Closes the media connection.
        */
        close() {
          if (this._negotiator) {
            this._negotiator.cleanup();
            this._negotiator = null;
          }
          this._localStream = null;
          this._remoteStream = null;
          if (this.provider) {
            this.provider._removeConnection(this);
            this.provider = null;
          }
          if (this.options && this.options._stream) this.options._stream = null;
          if (!this.open) return;
          this._open = false;
          super.emit("close");
        }
      };
      $abf266641927cd89$export$2c4e825dc9120f87 = class {
        constructor(_options) {
          this._options = _options;
        }
        _buildRequest(method) {
          const protocol = this._options.secure ? "https" : "http";
          const { host, port, path: path2, key } = this._options;
          const url = new URL(`${protocol}://${host}:${port}${path2}${key}/${method}`);
          url.searchParams.set("ts", `${Date.now()}${Math.random()}`);
          url.searchParams.set("version", (0, $520832d44ba058c8$export$83d89fbfd8236492));
          return fetch(url.href, {
            referrerPolicy: this._options.referrerPolicy
          });
        }
        /** Get a unique ID from the server via XHR and initialize with it. */
        async retrieveId() {
          try {
            const response = await this._buildRequest("id");
            if (response.status !== 200) throw new Error(`Error. Status:${response.status}`);
            return response.text();
          } catch (error) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).error("Error retrieving ID", error);
            let pathError = "";
            if (this._options.path === "/" && this._options.host !== (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_HOST) pathError = " If you passed in a `path` to your self-hosted PeerServer, you'll also need to pass in that same path when creating a new Peer.";
            throw new Error("Could not get an ID from the server." + pathError);
          }
        }
        /** @deprecated */
        async listAllPeers() {
          try {
            const response = await this._buildRequest("peers");
            if (response.status !== 200) {
              if (response.status === 401) {
                let helpfulError = "";
                if (this._options.host === (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_HOST) helpfulError = "It looks like you're using the cloud server. You can email team@peerjs.com to enable peer listing for your API key.";
                else helpfulError = "You need to enable `allow_discovery` on your self-hosted PeerServer to use this feature.";
                throw new Error("It doesn't look like you have permission to list peers IDs. " + helpfulError);
              }
              throw new Error(`Error. Status:${response.status}`);
            }
            return response.json();
          } catch (error) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).error("Error retrieving list peers", error);
            throw new Error("Could not get list peers from the server." + error);
          }
        }
      };
      $6366c4ca161bc297$export$d365f7ad9d7df9c9 = class _$6366c4ca161bc297$export$d365f7ad9d7df9c9 extends (0, $5045192fc6d387ba$export$23a2a68283c24d80) {
        static #_ = this.ID_PREFIX = "dc_";
        static #_2 = this.MAX_BUFFERED_AMOUNT = 8388608;
        get type() {
          return (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Data;
        }
        constructor(peerId, provider, options) {
          super(peerId, provider, options);
          this.connectionId = this.options.connectionId || _$6366c4ca161bc297$export$d365f7ad9d7df9c9.ID_PREFIX + (0, $0e5fd1585784c252$export$4e61f672936bec77)();
          this.label = this.options.label || this.connectionId;
          this.reliable = !!this.options.reliable;
          this._negotiator = new (0, $b82fb8fc0514bfc1$export$89e6bb5ad64bf4a)(this);
          this._negotiator.startConnection(this.options._payload || {
            originator: true,
            reliable: this.reliable
          });
        }
        /** Called by the Negotiator when the DataChannel is ready. */
        _initializeDataChannel(dc) {
          this.dataChannel = dc;
          this.dataChannel.onopen = () => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} dc connection success`);
            this._open = true;
            this.emit("open");
          };
          this.dataChannel.onmessage = (e) => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} dc onmessage:`, e.data);
          };
          this.dataChannel.onclose = () => {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} dc closed for:`, this.peer);
            this.close();
          };
        }
        /**
        * Exposed functionality for users.
        */
        /** Allows user to close connection. */
        close(options) {
          if (options == null ? void 0 : options.flush) {
            this.send({
              __peerData: {
                type: "close"
              }
            });
            return;
          }
          if (this._negotiator) {
            this._negotiator.cleanup();
            this._negotiator = null;
          }
          if (this.provider) {
            this.provider._removeConnection(this);
            this.provider = null;
          }
          if (this.dataChannel) {
            this.dataChannel.onopen = null;
            this.dataChannel.onmessage = null;
            this.dataChannel.onclose = null;
            this.dataChannel = null;
          }
          if (!this.open) return;
          this._open = false;
          super.emit("close");
        }
        /** Allows user to send data. */
        send(data, chunked = false) {
          if (!this.open) {
            this.emitError((0, $78455e22dea96b8c$export$49ae800c114df41d).NotOpenYet, "Connection is not open. You should listen for the `open` event before sending messages.");
            return;
          }
          return this._send(data, chunked);
        }
        async handleMessage(message) {
          const payload = message.payload;
          switch (message.type) {
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Answer:
              await this._negotiator.handleSDP(message.type, payload.sdp);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Candidate:
              await this._negotiator.handleCandidate(payload.candidate);
              break;
            default:
              (0, $257947e92926277a$export$2e2bcd8739ae039).warn("Unrecognized message type:", message.type, "from peer:", this.peer);
              break;
          }
        }
      };
      $a229bedbcaa6ca23$export$ff7c9d4c11d94e8b = class extends (0, $6366c4ca161bc297$export$d365f7ad9d7df9c9) {
        get bufferSize() {
          return this._bufferSize;
        }
        _initializeDataChannel(dc) {
          super._initializeDataChannel(dc);
          this.dataChannel.binaryType = "arraybuffer";
          this.dataChannel.addEventListener("message", (e) => this._handleDataMessage(e));
        }
        _bufferedSend(msg) {
          if (this._buffering || !this._trySend(msg)) {
            this._buffer.push(msg);
            this._bufferSize = this._buffer.length;
          }
        }
        // Returns true if the send succeeds.
        _trySend(msg) {
          if (!this.open) return false;
          if (this.dataChannel.bufferedAmount > (0, $6366c4ca161bc297$export$d365f7ad9d7df9c9).MAX_BUFFERED_AMOUNT) {
            this._buffering = true;
            setTimeout(() => {
              this._buffering = false;
              this._tryBuffer();
            }, 50);
            return false;
          }
          try {
            this.dataChannel.send(msg);
          } catch (e) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).error(`DC#:${this.connectionId} Error when sending:`, e);
            this._buffering = true;
            this.close();
            return false;
          }
          return true;
        }
        // Try to send the first message in the buffer.
        _tryBuffer() {
          if (!this.open) return;
          if (this._buffer.length === 0) return;
          const msg = this._buffer[0];
          if (this._trySend(msg)) {
            this._buffer.shift();
            this._bufferSize = this._buffer.length;
            this._tryBuffer();
          }
        }
        close(options) {
          if (options == null ? void 0 : options.flush) {
            this.send({
              __peerData: {
                type: "close"
              }
            });
            return;
          }
          this._buffer = [];
          this._bufferSize = 0;
          super.close();
        }
        constructor(...args) {
          super(...args), this._buffer = [], this._bufferSize = 0, this._buffering = false;
        }
      };
      $9fcfddb3ae148f88$export$f0a5a64d5bb37108 = class extends (0, $a229bedbcaa6ca23$export$ff7c9d4c11d94e8b) {
        close(options) {
          super.close(options);
          this._chunkedData = {};
        }
        constructor(peerId, provider, options) {
          super(peerId, provider, options), this.chunker = new (0, $fcbcc7538a6776d5$export$f1c5f4c9cb95390b)(), this.serialization = (0, $78455e22dea96b8c$export$89f507cf986a947).Binary, this._chunkedData = {};
        }
        // Handles a DataChannel message.
        _handleDataMessage({ data }) {
          const deserializedData = (0, $0cfd7828ad59115f$export$417857010dc9287f)(data);
          const peerData = deserializedData["__peerData"];
          if (peerData) {
            if (peerData.type === "close") {
              this.close();
              return;
            }
            this._handleChunk(deserializedData);
            return;
          }
          this.emit("data", deserializedData);
        }
        _handleChunk(data) {
          const id = data.__peerData;
          const chunkInfo = this._chunkedData[id] || {
            data: [],
            count: 0,
            total: data.total
          };
          chunkInfo.data[data.n] = new Uint8Array(data.data);
          chunkInfo.count++;
          this._chunkedData[id] = chunkInfo;
          if (chunkInfo.total === chunkInfo.count) {
            delete this._chunkedData[id];
            const data2 = (0, $fcbcc7538a6776d5$export$52c89ebcdc4f53f2)(chunkInfo.data);
            this._handleDataMessage({
              data: data2
            });
          }
        }
        _send(data, chunked) {
          const blob = (0, $0cfd7828ad59115f$export$2a703dbb0cb35339)(data);
          if (blob instanceof Promise) return this._send_blob(blob);
          if (!chunked && blob.byteLength > this.chunker.chunkedMTU) {
            this._sendChunks(blob);
            return;
          }
          this._bufferedSend(blob);
        }
        async _send_blob(blobPromise) {
          const blob = await blobPromise;
          if (blob.byteLength > this.chunker.chunkedMTU) {
            this._sendChunks(blob);
            return;
          }
          this._bufferedSend(blob);
        }
        _sendChunks(blob) {
          const blobs = this.chunker.chunk(blob);
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`DC#${this.connectionId} Try to send ${blobs.length} chunks...`);
          for (const blob2 of blobs) this.send(blob2, true);
        }
      };
      $bbaee3f15f714663$export$6f88fe47d32c9c94 = class extends (0, $a229bedbcaa6ca23$export$ff7c9d4c11d94e8b) {
        _handleDataMessage({ data }) {
          super.emit("data", data);
        }
        _send(data, _chunked) {
          this._bufferedSend(data);
        }
        constructor(...args) {
          super(...args), this.serialization = (0, $78455e22dea96b8c$export$89f507cf986a947).None;
        }
      };
      $817f931e3f9096cf$export$48880ac635f47186 = class extends (0, $a229bedbcaa6ca23$export$ff7c9d4c11d94e8b) {
        // Handles a DataChannel message.
        _handleDataMessage({ data }) {
          const deserializedData = this.parse(this.decoder.decode(data));
          const peerData = deserializedData["__peerData"];
          if (peerData && peerData.type === "close") {
            this.close();
            return;
          }
          this.emit("data", deserializedData);
        }
        _send(data, _chunked) {
          const encodedData = this.encoder.encode(this.stringify(data));
          if (encodedData.byteLength >= (0, $4f4134156c446392$export$7debb50ef11d5e0b).chunkedMTU) {
            this.emitError((0, $78455e22dea96b8c$export$49ae800c114df41d).MessageToBig, "Message too big for JSON channel");
            return;
          }
          this._bufferedSend(encodedData);
        }
        constructor(...args) {
          super(...args), this.serialization = (0, $78455e22dea96b8c$export$89f507cf986a947).JSON, this.encoder = new TextEncoder(), this.decoder = new TextDecoder(), this.stringify = JSON.stringify, this.parse = JSON.parse;
        }
      };
      $416260bce337df90$export$ecd1fc136c422448 = class _$416260bce337df90$export$ecd1fc136c422448 extends (0, $23779d1881157a18$export$6a678e589c8a4542) {
        static #_ = this.DEFAULT_KEY = "peerjs";
        /**
        * The brokering ID of this peer
        *
        * If no ID was specified in {@apilink Peer | the constructor},
        * this will be `undefined` until the {@apilink PeerEvents | `open`} event is emitted.
        */
        get id() {
          return this._id;
        }
        get options() {
          return this._options;
        }
        get open() {
          return this._open;
        }
        /**
        * @internal
        */
        get socket() {
          return this._socket;
        }
        /**
        * A hash of all connections associated with this peer, keyed by the remote peer's ID.
        * @deprecated
        * Return type will change from Object to Map<string,[]>
        */
        get connections() {
          const plainConnections = /* @__PURE__ */ Object.create(null);
          for (const [k, v] of this._connections) plainConnections[k] = v;
          return plainConnections;
        }
        /**
        * true if this peer and all of its connections can no longer be used.
        */
        get destroyed() {
          return this._destroyed;
        }
        /**
        * false if there is an active connection to the PeerServer.
        */
        get disconnected() {
          return this._disconnected;
        }
        constructor(id, options) {
          super(), this._serializers = {
            raw: (0, $bbaee3f15f714663$export$6f88fe47d32c9c94),
            json: (0, $817f931e3f9096cf$export$48880ac635f47186),
            binary: (0, $9fcfddb3ae148f88$export$f0a5a64d5bb37108),
            "binary-utf8": (0, $9fcfddb3ae148f88$export$f0a5a64d5bb37108),
            default: (0, $9fcfddb3ae148f88$export$f0a5a64d5bb37108)
          }, this._id = null, this._lastServerId = null, // States.
          this._destroyed = false, this._disconnected = false, this._open = false, this._connections = /* @__PURE__ */ new Map(), this._lostMessages = /* @__PURE__ */ new Map();
          let userId;
          if (id && id.constructor == Object) options = id;
          else if (id) userId = id.toString();
          options = {
            debug: 0,
            host: (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_HOST,
            port: (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_PORT,
            path: "/",
            key: _$416260bce337df90$export$ecd1fc136c422448.DEFAULT_KEY,
            token: (0, $4f4134156c446392$export$7debb50ef11d5e0b).randomToken(),
            config: (0, $4f4134156c446392$export$7debb50ef11d5e0b).defaultConfig,
            referrerPolicy: "strict-origin-when-cross-origin",
            serializers: {},
            ...options
          };
          this._options = options;
          this._serializers = {
            ...this._serializers,
            ...this.options.serializers
          };
          if (this._options.host === "/") this._options.host = window.location.hostname;
          if (this._options.path) {
            if (this._options.path[0] !== "/") this._options.path = "/" + this._options.path;
            if (this._options.path[this._options.path.length - 1] !== "/") this._options.path += "/";
          }
          if (this._options.secure === void 0 && this._options.host !== (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_HOST) this._options.secure = (0, $4f4134156c446392$export$7debb50ef11d5e0b).isSecure();
          else if (this._options.host == (0, $4f4134156c446392$export$7debb50ef11d5e0b).CLOUD_HOST) this._options.secure = true;
          if (this._options.logFunction) (0, $257947e92926277a$export$2e2bcd8739ae039).setLogFunction(this._options.logFunction);
          (0, $257947e92926277a$export$2e2bcd8739ae039).logLevel = this._options.debug || 0;
          this._api = new (0, $abf266641927cd89$export$2c4e825dc9120f87)(options);
          this._socket = this._createServerConnection();
          if (!(0, $4f4134156c446392$export$7debb50ef11d5e0b).supports.audioVideo && !(0, $4f4134156c446392$export$7debb50ef11d5e0b).supports.data) {
            this._delayedAbort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).BrowserIncompatible, "The current browser does not support WebRTC");
            return;
          }
          if (!!userId && !(0, $4f4134156c446392$export$7debb50ef11d5e0b).validateId(userId)) {
            this._delayedAbort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).InvalidID, `ID "${userId}" is invalid`);
            return;
          }
          if (userId) this._initialize(userId);
          else this._api.retrieveId().then((id2) => this._initialize(id2)).catch((error) => this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).ServerError, error));
        }
        _createServerConnection() {
          const socket = new (0, $8f5bfa60836d261d$export$4798917dbf149b79)(this._options.secure, this._options.host, this._options.port, this._options.path, this._options.key, this._options.pingInterval);
          socket.on((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Message, (data) => {
            this._handleMessage(data);
          });
          socket.on((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Error, (error) => {
            this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).SocketError, error);
          });
          socket.on((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Disconnected, () => {
            if (this.disconnected) return;
            this.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).Network, "Lost connection to server.");
            this.disconnect();
          });
          socket.on((0, $78455e22dea96b8c$export$3b5c4a4b6354f023).Close, () => {
            if (this.disconnected) return;
            this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).SocketClosed, "Underlying socket is already closed.");
          });
          return socket;
        }
        /** Initialize a connection with the server. */
        _initialize(id) {
          this._id = id;
          this.socket.start(id, this._options.token);
        }
        /** Handles messages from the server. */
        _handleMessage(message) {
          const type = message.type;
          const payload = message.payload;
          const peerId = message.src;
          switch (type) {
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Open:
              this._lastServerId = this.id;
              this._open = true;
              this.emit("open", this.id);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Error:
              this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).ServerError, payload.msg);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).IdTaken:
              this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).UnavailableID, `ID "${this.id}" is taken`);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).InvalidKey:
              this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).InvalidKey, `API KEY "${this._options.key}" is invalid`);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Leave:
              (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Received leave message from ${peerId}`);
              this._cleanupPeer(peerId);
              this._connections.delete(peerId);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Expire:
              this.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).PeerUnavailable, `Could not connect to peer ${peerId}`);
              break;
            case (0, $78455e22dea96b8c$export$adb4a1754da6f10d).Offer: {
              const connectionId = payload.connectionId;
              let connection = this.getConnection(peerId, connectionId);
              if (connection) {
                connection.close();
                (0, $257947e92926277a$export$2e2bcd8739ae039).warn(`Offer received for existing Connection ID:${connectionId}`);
              }
              if (payload.type === (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Media) {
                const mediaConnection = new (0, $5c1d08c7c57da9a3$export$4a84e95a2324ac29)(peerId, this, {
                  connectionId,
                  _payload: payload,
                  metadata: payload.metadata
                });
                connection = mediaConnection;
                this._addConnection(peerId, connection);
                this.emit("call", mediaConnection);
              } else if (payload.type === (0, $78455e22dea96b8c$export$3157d57b4135e3bc).Data) {
                const dataConnection = new this._serializers[payload.serialization](peerId, this, {
                  connectionId,
                  _payload: payload,
                  metadata: payload.metadata,
                  label: payload.label,
                  serialization: payload.serialization,
                  reliable: payload.reliable
                });
                connection = dataConnection;
                this._addConnection(peerId, connection);
                this.emit("connection", dataConnection);
              } else {
                (0, $257947e92926277a$export$2e2bcd8739ae039).warn(`Received malformed connection type:${payload.type}`);
                return;
              }
              const messages = this._getMessages(connectionId);
              for (const message2 of messages) connection.handleMessage(message2);
              break;
            }
            default: {
              if (!payload) {
                (0, $257947e92926277a$export$2e2bcd8739ae039).warn(`You received a malformed message from ${peerId} of type ${type}`);
                return;
              }
              const connectionId = payload.connectionId;
              const connection = this.getConnection(peerId, connectionId);
              if (connection && connection.peerConnection)
                connection.handleMessage(message);
              else if (connectionId)
                this._storeMessage(connectionId, message);
              else (0, $257947e92926277a$export$2e2bcd8739ae039).warn("You received an unrecognized message:", message);
              break;
            }
          }
        }
        /** Stores messages without a set up connection, to be claimed later. */
        _storeMessage(connectionId, message) {
          if (!this._lostMessages.has(connectionId)) this._lostMessages.set(connectionId, []);
          this._lostMessages.get(connectionId).push(message);
        }
        /**
        * Retrieve messages from lost message store
        * @internal
        */
        //TODO Change it to private
        _getMessages(connectionId) {
          const messages = this._lostMessages.get(connectionId);
          if (messages) {
            this._lostMessages.delete(connectionId);
            return messages;
          }
          return [];
        }
        /**
        * Connects to the remote peer specified by id and returns a data connection.
        * @param peer The brokering ID of the remote peer (their {@apilink Peer.id}).
        * @param options for specifying details about Peer Connection
        */
        connect(peer, options = {}) {
          options = {
            serialization: "default",
            ...options
          };
          if (this.disconnected) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).warn("You cannot connect to a new Peer because you called .disconnect() on this Peer and ended your connection with the server. You can create a new Peer to reconnect, or call reconnect on this peer if you believe its ID to still be available.");
            this.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).Disconnected, "Cannot connect to new Peer after disconnecting from server.");
            return;
          }
          const dataConnection = new this._serializers[options.serialization](peer, this, options);
          this._addConnection(peer, dataConnection);
          return dataConnection;
        }
        /**
        * Calls the remote peer specified by id and returns a media connection.
        * @param peer The brokering ID of the remote peer (their peer.id).
        * @param stream The caller's media stream
        * @param options Metadata associated with the connection, passed in by whoever initiated the connection.
        */
        call(peer, stream, options = {}) {
          if (this.disconnected) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).warn("You cannot connect to a new Peer because you called .disconnect() on this Peer and ended your connection with the server. You can create a new Peer to reconnect.");
            this.emitError((0, $78455e22dea96b8c$export$9547aaa2e39030ff).Disconnected, "Cannot connect to new Peer after disconnecting from server.");
            return;
          }
          if (!stream) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).error("To call a peer, you must provide a stream from your browser's `getUserMedia`.");
            return;
          }
          const mediaConnection = new (0, $5c1d08c7c57da9a3$export$4a84e95a2324ac29)(peer, this, {
            ...options,
            _stream: stream
          });
          this._addConnection(peer, mediaConnection);
          return mediaConnection;
        }
        /** Add a data/media connection to this peer. */
        _addConnection(peerId, connection) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`add connection ${connection.type}:${connection.connectionId} to peerId:${peerId}`);
          if (!this._connections.has(peerId)) this._connections.set(peerId, []);
          this._connections.get(peerId).push(connection);
        }
        //TODO should be private
        _removeConnection(connection) {
          const connections = this._connections.get(connection.peer);
          if (connections) {
            const index = connections.indexOf(connection);
            if (index !== -1) connections.splice(index, 1);
          }
          this._lostMessages.delete(connection.connectionId);
        }
        /** Retrieve a data/media connection for this peer. */
        getConnection(peerId, connectionId) {
          const connections = this._connections.get(peerId);
          if (!connections) return null;
          for (const connection of connections) {
            if (connection.connectionId === connectionId) return connection;
          }
          return null;
        }
        _delayedAbort(type, message) {
          setTimeout(() => {
            this._abort(type, message);
          }, 0);
        }
        /**
        * Emits an error message and destroys the Peer.
        * The Peer is not destroyed if it's in a disconnected state, in which case
        * it retains its disconnected state and its existing connections.
        */
        _abort(type, message) {
          (0, $257947e92926277a$export$2e2bcd8739ae039).error("Aborting!");
          this.emitError(type, message);
          if (!this._lastServerId) this.destroy();
          else this.disconnect();
        }
        /**
        * Destroys the Peer: closes all active connections as well as the connection
        * to the server.
        *
        * :::caution
        * This cannot be undone; the respective peer object will no longer be able
        * to create or receive any connections, its ID will be forfeited on the server,
        * and all of its data and media connections will be closed.
        * :::
        */
        destroy() {
          if (this.destroyed) return;
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Destroy peer with ID:${this.id}`);
          this.disconnect();
          this._cleanup();
          this._destroyed = true;
          this.emit("close");
        }
        /** Disconnects every connection on this peer. */
        _cleanup() {
          for (const peerId of this._connections.keys()) {
            this._cleanupPeer(peerId);
            this._connections.delete(peerId);
          }
          this.socket.removeAllListeners();
        }
        /** Closes all connections to this peer. */
        _cleanupPeer(peerId) {
          const connections = this._connections.get(peerId);
          if (!connections) return;
          for (const connection of connections) connection.close();
        }
        /**
        * Disconnects the Peer's connection to the PeerServer. Does not close any
        *  active connections.
        * Warning: The peer can no longer create or accept connections after being
        *  disconnected. It also cannot reconnect to the server.
        */
        disconnect() {
          if (this.disconnected) return;
          const currentId = this.id;
          (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Disconnect peer with ID:${currentId}`);
          this._disconnected = true;
          this._open = false;
          this.socket.close();
          this._lastServerId = currentId;
          this._id = null;
          this.emit("disconnected", currentId);
        }
        /** Attempts to reconnect with the same ID.
        *
        * Only {@apilink Peer.disconnect | disconnected peers} can be reconnected.
        * Destroyed peers cannot be reconnected.
        * If the connection fails (as an example, if the peer's old ID is now taken),
        * the peer's existing connections will not close, but any associated errors events will fire.
        */
        reconnect() {
          if (this.disconnected && !this.destroyed) {
            (0, $257947e92926277a$export$2e2bcd8739ae039).log(`Attempting reconnection to server with ID ${this._lastServerId}`);
            this._disconnected = false;
            this._initialize(this._lastServerId);
          } else if (this.destroyed) throw new Error("This peer cannot reconnect to the server. It has already been destroyed.");
          else if (!this.disconnected && !this.open)
            (0, $257947e92926277a$export$2e2bcd8739ae039).error("In a hurry? We're still trying to make the initial connection!");
          else throw new Error(`Peer ${this.id} cannot reconnect because it is not disconnected from the server!`);
        }
        /**
        * Get a list of available peer IDs. If you're running your own server, you'll
        * want to set allow_discovery: true in the PeerServer options. If you're using
        * the cloud server, email team@peerjs.com to get the functionality enabled for
        * your key.
        */
        listAllPeers(cb = (_) => {
        }) {
          this._api.listAllPeers().then((peers) => cb(peers)).catch((error) => this._abort((0, $78455e22dea96b8c$export$9547aaa2e39030ff).ServerError, error));
        }
      };
    }
  });

  // public/board-fighting/installed-net.mjs
  async function createFightingPeer(featureBase, signal, createPeer) {
    if (createPeer) return createPeer();
    const response = await fetch(new URL("ice", featureBase), { signal, cache: "no-store", credentials: "omit", redirect: "error" });
    if (!response.ok) throw new Error("\u672A\u80FD\u53D6\u5F97\u5C0D\u6230\u4E2D\u7E7C\u8A2D\u5B9A\u3002");
    const { iceServers } = await response.json();
    if (!Array.isArray(iceServers) || !iceServers.length) throw new Error("\u5C0D\u6230\u4E2D\u7E7C\u672A\u5C31\u7DD2\u3002");
    signal.throwIfAborted();
    return new $416260bce337df90$export$ecd1fc136c422448({ host: "0.peerjs.com", port: 443, path: "/", secure: true, config: { iceServers } });
  }
  function binding(request) {
    return {
      protocol: 2,
      event: request.eventId,
      match: request.matchId,
      version: request.providerVersion,
      p1: request.p1.character,
      p2: request.p2.character
    };
  }
  function sameMatch(message, expected) {
    return message && Object.entries(expected).every(([key, value]) => message[key] === value);
  }
  async function watchTournament({ request, featureBase, signal, video, onPlaying, createPeer }) {
    if (request.role !== "spectator" || request.mode !== "online" || !/^[A-Za-z0-9_-]{1,64}$/.test(request.roomCode || ""))
      throw new Error("\u7F3A\u5C11\u89C0\u6230\u623F\u865F\u3002");
    signal.throwIfAborted();
    const peer = await createFightingPeer(featureBase, signal, createPeer);
    const expected = binding(request);
    return new Promise((resolve, reject) => {
      let media, started = false, finished = false;
      const deadline = setTimeout(() => finish(new Error("\u7B49\u5019\u89C0\u6230\u756B\u9762\u903E\u6642\u3002")), 12e4);
      function finish(error) {
        if (finished) return;
        finished = true;
        clearTimeout(deadline);
        signal.removeEventListener("abort", abort);
        video.srcObject = null;
        media == null ? void 0 : media.close();
        peer.destroy();
        if (error) reject(error);
        else resolve();
      }
      function abort() {
        finish(signal.reason);
      }
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) return abort();
      peer.on("error", () => finish(new Error("\u7121\u6CD5\u9023\u4E0A\u89C0\u6230\u5E2D\u3002")));
      peer.on("call", (call) => {
        if (media || call.peer !== request.roomCode || !sameMatch(call.metadata, expected)) {
          call.close();
          return;
        }
        media = call;
        call.on("stream", async (stream) => {
          try {
            if (!stream.getVideoTracks().length) throw new Error("\u89C0\u6230\u756B\u9762\u672A\u5C31\u7DD2\u3002");
            video.srcObject = stream;
            await video.play();
            if (finished) return;
            started = true;
            clearTimeout(deadline);
            onPlaying();
          } catch (e) {
            finish(e);
          }
        });
        call.on("error", () => finish(new Error("\u89C0\u6230\u756B\u9762\u5DF2\u4E2D\u65B7\u3002")));
        call.answer();
      });
      peer.on("open", () => {
        const control = peer.connect(request.roomCode, { reliable: true, metadata: { ...expected, seat: "spectator" } });
        control.on("data", (message) => {
          if (message === "finished") finish();
        });
        control.on("close", () => finish(started ? null : new Error("\u89C0\u6230\u9023\u7DDA\u5DF2\u95DC\u9589\u3002")));
        control.on("error", () => finish(new Error("\u89C0\u6230\u9023\u7DDA\u5DF2\u4E2D\u65B7\u3002")));
      });
    });
  }
  async function openTournamentLink({ request, featureBase, signal, onRoom, onDisconnect, createPeer }) {
    signal.throwIfAborted();
    const host = request.role === "host";
    if (!host && (request.role !== "guest" || !/^[A-Za-z0-9_-]{1,64}$/.test(request.roomCode || ""))) {
      throw new Error("\u7F3A\u5C11\u672C\u5834\u7684\u9023\u7DDA\u623F\u865F\u3002");
    }
    const expected = binding(request);
    const peer = await createFightingPeer(featureBase, signal, createPeer);
    return new Promise((resolve, reject) => {
      const watchers = /* @__PURE__ */ new Set();
      let feed;
      let connection, receiver, disconnected, queued = [], buffered = 0, opened = false, disposed = false;
      const timeout = setTimeout(() => fail("\u7B49\u5019\u53E6\u4E00\u4F4D\u73A9\u5BB6\u9023\u7DDA\u903E\u6642\u3002"), 12e4);
      function close() {
        if (disposed) return;
        disposed = true;
        clearTimeout(timeout);
        signal.removeEventListener("abort", abort);
        queued = [];
        buffered = 0;
        if (disconnected) disconnected();
        feed == null ? void 0 : feed.getTracks().forEach((t) => t.stop());
        peer.destroy();
      }
      function fail(message) {
        if (disposed) return;
        close();
        const error = new Error(message);
        if (opened) onDisconnect(error);
        else reject(error);
      }
      function abort() {
        if (!disposed) {
          close();
          reject(signal.reason);
        }
      }
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) {
        abort();
        return;
      }
      function attachConnection(c) {
        if (connection) {
          c.close();
          return;
        }
        connection = c;
        c.on("error", () => fail("\u5C0D\u6230\u8CC7\u6599\u9023\u7DDA\u4E2D\u65B7\u3002"));
        c.on("close", () => fail("\u5C0D\u624B\u5DF2\u96E2\u7DDA\uFF0C\u8ACB\u8FD4\u56DE\u8CFD\u7A0B\u5F8C\u91CD\u65B0\u6E96\u5099\u3002"));
        c.on("data", (raw) => {
          if (disposed) return;
          const packet = raw instanceof ArrayBuffer ? new Uint8Array(raw) : raw;
          if (!(packet instanceof Uint8Array) || !packet.length || packet.length > 65536) {
            fail("\u5C0D\u6230\u8CC7\u6599\u683C\u5F0F\u4E0D\u7B26\u3002");
            return;
          }
          if (receiver) receiver(packet);
          else if ((buffered += packet.length) <= 262144 && queued.length < 1024) queued.push(packet);
          else fail("\u7B49\u5019\u5C0D\u624B\u8F09\u5165\u903E\u6642\u3002");
        });
        c.on("open", () => {
          if (disposed) return;
          opened = true;
          clearTimeout(timeout);
          resolve({
            host,
            close,
            finishWatching() {
              for (const watcher of watchers) if (watcher.open) watcher.send("finished");
            },
            attach(read, end) {
              receiver = read;
              disconnected = end;
              if (disposed) {
                end();
                return;
              }
              const pending2 = queued;
              queued = [];
              buffered = 0;
              for (const packet of pending2) read(packet);
            },
            detach() {
              receiver = null;
              disconnected = null;
            },
            send(packet) {
              if (disposed || !c.open || c.bufferSize > 1024) return false;
              try {
                c.send(packet.buffer);
                return true;
              } catch {
                return false;
              }
            }
          });
        });
      }
      peer.on("error", () => fail("\u7121\u6CD5\u5EFA\u7ACB\u672C\u5834\u5C0D\u6230\u9023\u7DDA\u3002"));
      peer.on("close", () => fail("\u5C0D\u6230\u9023\u7DDA\u5DF2\u95DC\u9589\u3002"));
      peer.on("connection", (incoming) => {
        if (disposed || !host || !sameMatch(incoming.metadata, expected)) {
          incoming.close();
          return;
        }
        if (incoming.metadata.seat === "spectator") {
          if (watchers.size >= 6) {
            incoming.close();
            return;
          }
          watchers.add(incoming);
          let call;
          incoming.on("close", () => {
            watchers.delete(incoming);
            call == null ? void 0 : call.close();
            if (!watchers.size) {
              feed == null ? void 0 : feed.getTracks().forEach((t) => t.stop());
              feed = null;
            }
          });
          incoming.on("error", () => incoming.close());
          incoming.on("open", () => {
            try {
              const canvas = document.getElementById("ikemen-canvas");
              feed ??= canvas.captureStream(20);
              call = peer.call(incoming.peer, feed, { metadata: expected });
              call.on("error", () => incoming.close());
            } catch {
              incoming.close();
            }
          });
          return;
        }
        if (incoming.metadata.seat !== "guest") {
          incoming.close();
          return;
        }
        attachConnection(incoming);
      });
      peer.on("open", (id) => {
        if (disposed) return;
        if (host) onRoom(id);
        else attachConnection(peer.connect(request.roomCode, { reliable: true, serialization: "raw", metadata: { ...expected, seat: "guest" } }));
      });
    });
  }
  var init_installed_net = __esm({
    "public/board-fighting/installed-net.mjs"() {
      init_bundler();
    }
  });

  // public/board-fighting/opfa-select/roster.json
  var roster_default;
  var init_roster = __esm({
    "public/board-fighting/opfa-select/roster.json"() {
      roster_default = {
        "opfa-luffy-v2": {
          definition: "chars/Luffy_v2/Luffy_v2.def",
          face: "c0b3d057757fe46b4c65ea9c65d97bf6238b585a50bfafb94ea8eb8cd2fc2f30",
          art: "af553520497f057bb2bec2e7278186bd4cdcf220ecf371e0d69ad4ad685b7e64",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            9
          ]
        },
        "opfa-zorororonoa": {
          definition: "chars/ZoroRoronoa/ZoroRoronoa.def",
          face: "f851de77849357ddb8c0e32f6442577ec0769753169bf09d16da24494531c78d",
          art: "732b6f2822e9940ef77a1818cfc6453be123d61b253fc3fbf9ff09b724bab410",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-sanji": {
          definition: "chars/Sanji/Sanji.def",
          face: "720dbd15366cabf928924b845a9349d160d3f6563429602784e4b2809c0045ed",
          art: "770e46089d4a38e48049aa12bc07c60c12857744ec6972cec41f6fc613322027",
          stats: [
            1e3,
            100,
            100,
            1.2,
            5.5,
            8.5
          ]
        },
        "opfa-shirohige": {
          definition: "chars/Shirohige/Shirohige.def",
          face: "0a41aac8248b0dd1fc51fdffe82aa593670431105681a35fd78ba8c3d790b1cb",
          art: "db5f687d03e339ff14ff70d34730faca5a5cd6f18814a8bedcb7e2a226898119",
          stats: [
            1100,
            100,
            100,
            1,
            6,
            8
          ]
        },
        "opfa-shanks": {
          definition: "chars/Shanks/Shanks.def",
          face: "80532633af556f11dae5e7a86ae81c17cce265d9cbe3031ea0ebd3e3429aa3da",
          art: "5f2b6d463ce9f4ad25f46d29093f846b096ce471bf024771ffc4b89a26d64dd6",
          stats: [
            1e3,
            100,
            100,
            1.4,
            5.5,
            8.5
          ]
        },
        "opfa-kurohige": {
          definition: "chars/Kurohige/Kurohige.def",
          face: "73674ea97d4413df76a9961eed4b9a959252d295ebcc67d2327ad7e0cd575c81",
          art: "2ee4f352c1a090436577b316fb2dd1bb8d1d3aef84f41cc0d4bdb5a16f59423d",
          stats: [
            1100,
            95,
            100,
            1,
            6,
            8
          ]
        },
        "opfa-coby": {
          definition: "chars/Coby/Coby.def",
          face: "cb44e845ebe5aa4df1c23acf2514e37a109e463e27321ea491a6c799e7005925",
          art: "668eb06db526820698227e73088afedcbbc2513b7cd154246586703c1034b320",
          stats: [
            900,
            100,
            100,
            1.4,
            5.5,
            9
          ]
        },
        "opfa-monkeydgarp": {
          definition: "chars/MonkeyDGarp/MonkeyDGarp.def",
          face: "797a710317c559c3346cab3816171f9d243be7addc2f7b191486e4aeeeee02a9",
          art: "17d12430f6c2ba72ce2b07f7cb7d55417fa67d78986a62a165ed3c7a9af6e961",
          stats: [
            1050,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-sengoku": {
          definition: "chars/Sengoku/Sengoku.def",
          face: "0d10b04e9c840174f9cf471d9fbc3cb57d91821ad32345ad39ccfc7e9971d430",
          art: "818efa188dda1e0d44bc28a6d971d5adab05d870f59ec019e36f97a05a531088",
          stats: [
            1100,
            100,
            100,
            1.2,
            7,
            8.5
          ]
        },
        "opfa-usopp": {
          definition: "chars/Usopp/Usopp.def",
          face: "bf3fd113c31121c6d3a69fbda1e2e026761b2c9f6ca475513b3c8a8b708f17e3",
          art: "f104e783e267a5ba42456771b936a43975124df8e743cb1657045c64de9f5a46",
          stats: [
            900,
            95,
            100,
            1,
            4,
            9
          ]
        },
        "opfa-nami": {
          definition: "chars/Nami/Nami.def",
          face: "63c8e6f57b1161c587d5a58bf07959b02eecdaa2472e57449bb7fe91cf22bf57",
          art: "8a5d0dfc385aa6a631f41914b1c723def4440c8c00cb021807c4c72ff9a9473d",
          stats: [
            850,
            90,
            100,
            1,
            4,
            8.5
          ]
        },
        "opfa-chopper": {
          definition: "chars/Chopper/Chopper.def",
          face: "de96847e1943f425393e1948b8c01e3865ea3ebc381406e5d054518d350bfaa8",
          art: "61ac31e8a04ef6bd82cccad4da2d399dd76d2a422d22e052a39c347aafb53c8d",
          stats: [
            850,
            100,
            100,
            1.2,
            4.5,
            8
          ]
        },
        "opfa-marco": {
          definition: "chars/Marco/Marco.def",
          face: "3f786f62ec51e83e886600ff23464212fc889dc6879e772f159fd46741090ad5",
          art: "b14e6bcfc4860bab1bfae02d8729ed74ad5b30a516a977a0ec3ac2ba15a7e5c9",
          stats: [
            950,
            100,
            100,
            1.4,
            5.5,
            8.5
          ]
        },
        "opfa-ace": {
          definition: "chars/Ace/Ace.def",
          face: "6c7c44d264ddf6e97f5530ae384ea714a0359df461a1f583a9c43d01106f1065",
          art: "5dac12d8ef404d00faa5d412f1e2aeb6e67cc6694f39a62bc7ef22e12afdfb5d",
          stats: [
            900,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-jozu": {
          definition: "chars/Jozu/Jozu.def",
          face: "2a4a8dc1c4475f13908df672d3dd073aeacf860a4160ad5d43c25a076daa554e",
          art: "de7b90a5de4803da9f592ca214c25ff831c36e775f900264712e656c4ed5fe67",
          stats: [
            1050,
            100,
            100,
            1,
            6,
            7.5
          ]
        },
        "opfa-kizaru": {
          definition: "chars/Kizaru/Kizaru.def",
          face: "821959d6ff323c7108c6790a0354fac6a93168127974cfe71a8b6936f304d3fc",
          art: "47f0708b3bf7d00b3306754525651256f4141a11eda0865cd6c008457d3723f9",
          stats: [
            900,
            100,
            95,
            1.4,
            8,
            9
          ]
        },
        "opfa-aokiji": {
          definition: "chars/Aokiji/Aokiji.def",
          face: "dda298679d2b55671517e9c5b9511cdabae7eaeffd38d70ee9e397219a25f770",
          art: "b717f25c81c0ed4ddb5ddaa8be34672d01d5b91b3016dbae456b7f0112548b60",
          stats: [
            1e3,
            95,
            100,
            1,
            6,
            9
          ]
        },
        "opfa-akainu": {
          definition: "chars/Akainu/Akainu.def",
          face: "58581980cac319315e3f8c747e2af30ff140ae2c5183ff6eb21180e28030c841",
          art: "8a07e80271f7e036d3d25913e86fc9b02f809207debe54c0fcd260154f97bdc2",
          stats: [
            1050,
            100,
            100,
            1,
            4,
            9
          ]
        },
        "opfa-nicorobin": {
          definition: "chars/NicoRobin/NicoRobin.def",
          face: "fb9bef6399238b406d68efa985ae8b98897838ee9fe8477800a008cfb32d5b67",
          art: "7a8255466aab8adc97771f5c5e3656f075bbe0947676c8ce216cd031e0001027",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            9
          ]
        },
        "opfa-franky": {
          definition: "chars/Franky/Franky.def",
          face: "e88b51922c7fb51cce189656c3b500072f9bbde65c120559479baa72d828b76c",
          art: "406be6a9034d3d861fda3c54ca15607b993e32eefcc874c41d8f49507c9222ae",
          stats: [
            1050,
            100,
            100,
            1,
            4,
            8.5
          ]
        },
        "opfa-brook": {
          definition: "chars/Brook/Brook.def",
          face: "3199ab4770e1b61a1d018ce04d2c1375f6f6f68905d6a79ea33a783eda137645",
          art: "256599000e0cc44f9a81ca3156f651f5adfc832e48fed19055c897f8ddc3bfb2",
          stats: [
            1e3,
            100,
            100,
            1.4,
            8,
            8
          ]
        },
        "opfa-crocodile": {
          definition: "chars/Crocodile/Crocodile.def",
          face: "ee494db9103c7fe5614349411e05a8ad230c839fc543cf78813b38c04ac90568",
          art: "29d2b824d8b545e3c7754d2faaeaf8e11092cb77d7bce2a50319572591d0d410",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-mr1-daz-bones": {
          definition: "chars/Mr1_Daz_Bones/Mr1_Daz_Bones.def",
          face: "11eb97457fb51ee4677d789dd68d3670b9a7d114c5bc69d3696a3b4bd20f27ab",
          art: "a8dc4a49efdfe8ceb42f2f81e55d8cd706f9abf241c48f5d19c2d3be53dbc9f4",
          stats: [
            1050,
            100,
            100,
            1.4,
            5.5,
            7.5
          ]
        },
        "opfa-mr2-bon-kure": {
          definition: "chars/Mr2_Bon_Kure/Mr2_Bon_Kure.def",
          face: "5aeda944e599ad7bc54858c1aeab361de5d289e96ed0419e1b02a875d12995ba",
          art: "7dcd6d4c998dfdca91a709ccabd2dccf1f5efd79a07161028edf79a9b1981b2a",
          stats: [
            1e3,
            100,
            100,
            1.4,
            5.5,
            9
          ]
        },
        "opfa-smoker": {
          definition: "chars/Smoker/Smoker.def",
          face: "614ededb706823e72e06d4d4517ef7d288f6b6538e8b1e23389b032a371b5b87",
          art: "98708a806970c94197325305eb6c6a14fbaa33e44bdf2f02d7429a0407d25c8a",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-tashigi": {
          definition: "chars/Tashigi/Tashigi.def",
          face: "2d6a047a2400e32ea976c7572a5f57766afac89be00a91cce42a448ca28c9cb9",
          art: "386a96ba0bd34d3f64cc28f37f6eda866dec6d1bc8e6c95bfb79f536b80abd4a",
          stats: [
            1e3,
            100,
            100,
            1.4,
            5.5,
            8.5
          ]
        },
        "opfa-magellan": {
          definition: "chars/Magellan/Magellan.def",
          face: "bc01f2a42a41d553cbd70d54991f3018ad5e35becf3f17cdc640d92c5a391a33",
          art: "1153c208a76e4dcb625bcdc30ff0b7a58fe561afcb25d4dc241d44779c05f166",
          stats: [
            1050,
            100,
            100,
            1,
            6,
            8.5
          ]
        },
        "opfa-eustasskid": {
          definition: "chars/EustassKid/EustassKid.def",
          face: "d12f9e20e53edb60a4cd89e121d25ff259a22264a0ea7cb25b27d9c31af27eef",
          art: "a07fdced167ce6b51c6efb24eb3efa8a822d82cca609c03091e0bdd5da026c1f",
          stats: [
            1e3,
            100,
            100,
            1,
            7,
            8.5
          ]
        },
        "opfa-xdrake": {
          definition: "chars/XDrake/XDrake.def",
          face: "1a0c0c744bdf50777e1e70cb11a9614c9da37a0ed518289b3980ca1b2f5943b7",
          art: "4fde4bb36b2245f0507959103c8e1378a673a01d59e95e4f56cff9824030f7c7",
          stats: [
            1050,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-trafalgarlaw": {
          definition: "chars/TrafalgarLaw/TrafalgarLaw.def",
          face: "eead56d150a3b1e22f65fe87f7990bf1172079b28480a6020c0419830b36ea61",
          art: "5eacf8186656fac7073879646c205140dd03cd4b7d22f2436ad509a332204816",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-mr3-galdino": {
          definition: "chars/Mr3_Galdino/Mr3_Galdino.def",
          face: "6818590d61ea3ce0a56d3204aba9c0bad303368996df408f83dfaa393b967f7d",
          art: "2b495e6bc7b01e44220df389f5a15203f392d9ccbc48054e08daf5cd9e79ac91",
          stats: [
            900,
            95,
            100,
            1,
            6,
            8.5
          ]
        },
        "opfa-missdoublefinger": {
          definition: "chars/MissDoublefinger/MissDoublefinger.def",
          face: "40f357e1d63fb7370ed4f2e0325e9601b5d48a320c0654f927b537bd14b6d5f2",
          art: "1722d0cb7effc226d28e0a44a5b5249f1016aa7c3cab836bd54de27ad98d2373",
          stats: [
            1e3,
            100,
            100,
            1.2,
            7,
            7
          ]
        },
        "opfa-vivi": {
          definition: "chars/Vivi/Vivi.def",
          face: "8a6ba1c8900d69a07b0cb86310d02d10ef7408b5d76b6636e0bb7ba50263e358",
          art: "4024aab3a11e74945c37fa28a61be00a1a1b2cde88ec332d4fff896e16566eaf",
          stats: [
            950,
            100,
            100,
            1.2,
            6,
            9
          ]
        },
        "opfa-jabura": {
          definition: "chars/Jabura/Jabura.def",
          face: "9748374555ebdf33fa39ede22ce5dedf11207d25911dce3cfb76ebbb22d8fc8c",
          art: "eae822ca60b8a683db2f5260a93cd7c24afabe01b5ee2a7eb23f235ca300fbc0",
          stats: [
            1e3,
            95,
            100,
            1.4,
            5.5,
            8.5
          ]
        },
        "opfa-kaku": {
          definition: "chars/Kaku/Kaku.def",
          face: "095afb4ce81f91c79c0a2be099e0c46661946dfc90423c47611f4f8eeb0157e7",
          art: "c8bbe197b43759c127a3b892d4e9f313552f354d766694b1e8dc3737936845bb",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-roblucci": {
          definition: "chars/RobLucci/RobLucci.def",
          face: "9d7fa62efd2edf214fa06870d0badcbc82e71c8d722073676ce7220b9baf7643",
          art: "d9b148d5788039796c6a5d3252252b5fd65dcda9356b8db3d760d13c20eb6910",
          stats: [
            1e3,
            100,
            100,
            1.4,
            8,
            8.5
          ]
        },
        "opfa-buggy": {
          definition: "chars/Buggy/Buggy.def",
          face: "a36dda9c7550674598e8ed958a82d61e93078b536571c8aed645ece87cc3eae7",
          art: "7b23011d00afe6198de9419c80feeca01ecff5acb3411e005ab063371fe2c8a5",
          stats: [
            900,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        },
        "opfa-kuro": {
          definition: "chars/Kuro/Kuro.def",
          face: "0debf093dd593847e5906294e0facd66b694349abe7a04b090f21046e373ff6b",
          art: "09751ad03f9e47e565c40ab7361dac015478ce3ff8a3a5a049c5c05ab230b58e",
          stats: [
            850,
            100,
            100,
            1.4,
            5.5,
            8.5
          ]
        },
        "opfa-donkrieg": {
          definition: "chars/DonKrieg/DonKrieg.def",
          face: "7977a5562400d640a6c5b2b2305ef45cb79bb50eeaac1304e9a5c599f88dc889",
          art: "817067cee928b496fa9612a2251c3ab125e0fbfc4db85888cdb0884e2c848ee7",
          stats: [
            950,
            100,
            100,
            1,
            4,
            8
          ]
        },
        "opfa-arlong": {
          definition: "chars/Arlong/Arlong.def",
          face: "20e35caee3bc42ed2eecae4b4bbd07213139aca2cb783b6d81782546e59937bb",
          art: "add19493e000eea5b83d4fda0f0e6a63dabf7342c1ab4c47d2412fa7ca0b7592",
          stats: [
            1e3,
            105,
            90,
            1.4,
            8,
            8.5
          ]
        },
        "opfa-wapol": {
          definition: "chars/Wapol/Wapol.def",
          face: "1bfffdf6899ec325db9cd9942e2b3e4e9fd6fa99cad3f514030c135fe10f343e",
          art: "1d5bd4ab75f43a3b1a1796057721b5fb18a6020846c15e55971f086f5c7ae2a1",
          stats: [
            950,
            100,
            100,
            1,
            4,
            8
          ]
        },
        "opfa-shiki": {
          definition: "chars/Shiki/Shiki.def",
          face: "29b899e777eb600af63f55de2bd06effe610e40ca96c9d815bb54bdf4b0a8719",
          art: "ab6121287fb8fc59b4c7d87520afb63bd465834794471b2b267fd31e842ebbfb",
          stats: [
            1e3,
            100,
            100,
            1.2,
            5.5,
            8.5
          ]
        },
        "opfa-bartholomewkuma": {
          definition: "chars/BartholomewKuma/BartholomewKuma.def",
          face: "baea128b2dfee3293266aac6e0bbc0c0942cdec52af2f77ce408531c937dab41",
          art: "6bbee2fc3e16677614a4ccdb4ec04c781db6c4fd73221232abdad252fe81caeb",
          stats: [
            1100,
            100,
            100,
            1,
            6,
            7.5
          ]
        },
        "opfa-mihawk": {
          definition: "chars/Mihawk/Mihawk.def",
          face: "cf0f4179dee6f7e0e256cf2ea6cb42f15774b0e61eeb30090279ca2e7eff9952",
          art: "a0b260a169adb18a2d9d65b2060d79b7810b5efef21b3d6a02103b6b078445fa",
          stats: [
            950,
            100,
            100,
            1.2,
            7,
            8.5
          ]
        },
        "opfa-kalifa": {
          definition: "chars/Kalifa/Kalifa.def",
          face: "edf72a6cc0d52cb4859d1d26c712ecf6cbc4fc9f4890670b088fb57653835826",
          art: "cd65ff4120af3ebbad77d928f0794c678b5707df3f62e4dadcf37518f8919e0f",
          stats: [
            950,
            100,
            100,
            1,
            4,
            8.5
          ]
        },
        "opfa-enel": {
          definition: "chars/Enel/Enel.def",
          face: "63ba8aa449fd0d7675f4a2a1327421c887940b0148ea1c9e24655a9ee1839b20",
          art: "a0244620841ca268d839e80b09f3812dbf4a54bd78369b75d19108ef85c202b5",
          stats: [
            950,
            100,
            100,
            1.2,
            7,
            8.5
          ]
        },
        "opfa-wiper": {
          definition: "chars/Wiper/Wiper.def",
          face: "465fd1d6a587a6398b4a1937953d9971cdb76c8e1b871b00c2f2966b31fd1d47",
          art: "f065d548b02455c91c4bb6f3fadeede4ba8b5272128fec7f4f072e753d306645",
          stats: [
            950,
            95,
            100,
            1.4,
            8,
            9
          ]
        },
        "opfa-jesusburgess": {
          definition: "chars/JesusBurgess/JesusBurgess.def",
          face: "e97b5cb556219b85285cab1eb0bd1fd316daeb488854783d82ece00002f33c50",
          art: "dacad461956519a5cc3272e2b45b17b758969b50fe793e2ae2596dd659fea813",
          stats: [
            1100,
            100,
            100,
            1,
            6,
            8
          ]
        },
        "opfa-jinbei": {
          definition: "chars/Jinbei/Jinbei.def",
          face: "b0a98d8c35491a34bd4eb43d090ca8e79972eae000c97eed38638e9dfadfb654",
          art: "e7d027ad8fac49766078c5fe6e76a3d4b1a6a734b139af055366ce836213aed6",
          stats: [
            1050,
            100,
            100,
            1,
            6,
            7.5
          ]
        },
        "opfa-ivankov": {
          definition: "chars/Ivankov/Ivankov.def",
          face: "eca1cdb7c076a69eb7031e9a210977714c828aae3cf959b8b38ea6f577024f1a",
          art: "7d9bb1a286b91368e943e7f625a57a0dd20080eed5ee34cba12e7f82163c3819",
          stats: [
            1e3,
            100,
            100,
            1.2,
            7,
            8.5
          ]
        },
        "opfa-perona": {
          definition: "chars/Perona/Perona.def",
          face: "793ac43b0ff8531a6ceee51e11ca2aed376714d662ed029a6d4de20463f77467",
          art: "a497e38b9dd4e21b57e365edc3672fce1d12c25a7be04425e8b5f88d2f993d28",
          stats: [
            850,
            100,
            100,
            1,
            4,
            8.5
          ]
        },
        "opfa-geckomoria": {
          definition: "chars/GeckoMoria/GeckoMoria.def",
          face: "992a93e8aca33a5948f0dd1424a3b02d364f4b49a946ebb9323b54552bd9b99d",
          art: "eb5489b4708aabbf5f0098c9bbbfae6dc47602696b2a261a12c87f1c4d9de15a",
          stats: [
            1100,
            100,
            100,
            0.75,
            3,
            6
          ]
        },
        "opfa-boahancock": {
          definition: "chars/BoaHancock/BoaHancock.def",
          face: "82540f2ecccee72740104f1a8d57c04e76547037868f9f17ae3b50145f9fd63a",
          art: "f46bfcaa836ff8a368e5ce33ea2b608878d1ae344e21372aac471d5d51abd58b",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            9
          ]
        },
        "opfa-doflamingo": {
          definition: "chars/Doflamingo/Doflamingo.def",
          face: "636be0d6cf214d065f8c7a278ddcb7d8e151eabf8152a99cf6501fd489fb7fdd",
          art: "2d9615c1d0796723e7aa3249e5050186086646cb563b2c3670a169dc683e0f17",
          stats: [
            1e3,
            100,
            100,
            1.2,
            7,
            9
          ]
        },
        "opfa-enel-amaru": {
          definition: "chars/Enel_Amaru/Enel_Amaru.def",
          face: "cc6e47cbc5e6a88f0bd75aa40ea31af6735c26e392f046de61305ee7e6252887",
          art: "faaf2e0986939ed6c91b6f19785db9527ea5ac88f45d6593c7253cd45031804b",
          stats: [
            800,
            100,
            100,
            1.2,
            7,
            7
          ]
        },
        "opfa-luffy-eastblue": {
          definition: "chars/Luffy_EastBlue/Luffy_EastBlue.def",
          face: "c0b3d057757fe46b4c65ea9c65d97bf6238b585a50bfafb94ea8eb8cd2fc2f30",
          art: "af553520497f057bb2bec2e7278186bd4cdcf220ecf371e0d69ad4ad685b7e64",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            9
          ]
        },
        "opfa-nami-eastblue": {
          definition: "chars/Nami_EastBlue/Nami_EastBlue.def",
          face: "63c8e6f57b1161c587d5a58bf07959b02eecdaa2472e57449bb7fe91cf22bf57",
          art: "8a5d0dfc385aa6a631f41914b1c723def4440c8c00cb021807c4c72ff9a9473d",
          stats: [
            850,
            90,
            100,
            1,
            4,
            8.5
          ]
        },
        "opfa-sanji-eastblue": {
          definition: "chars/Sanji_EastBlue/Sanji_EastBlue.def",
          face: "720dbd15366cabf928924b845a9349d160d3f6563429602784e4b2809c0045ed",
          art: "770e46089d4a38e48049aa12bc07c60c12857744ec6972cec41f6fc613322027",
          stats: [
            1e3,
            100,
            100,
            1.2,
            5.5,
            8.5
          ]
        },
        "opfa-sogeking": {
          definition: "chars/Sogeking/Sogeking.def",
          face: "0f8380418210f9182132f2d781a0f6ca735360705b03514bc55f4aef68cf2d7c",
          art: "4536c93158a366037fb8953ce43abf69834e193057f73d4d4349c2e7c29df4e5",
          stats: [
            1e3,
            100,
            100,
            1,
            5.5,
            9
          ]
        },
        "opfa-usopp-eastblue": {
          definition: "chars/Usopp_EastBlue/Usopp_EastBlue.def",
          face: "bf3fd113c31121c6d3a69fbda1e2e026761b2c9f6ca475513b3c8a8b708f17e3",
          art: "f104e783e267a5ba42456771b936a43975124df8e743cb1657045c64de9f5a46",
          stats: [
            900,
            95,
            100,
            1,
            4,
            9
          ]
        },
        "opfa-zoro-eastblue": {
          definition: "chars/Zoro_EastBlue/Zoro_EastBlue.def",
          face: "f851de77849357ddb8c0e32f6442577ec0769753169bf09d16da24494531c78d",
          art: "732b6f2822e9940ef77a1818cfc6453be123d61b253fc3fbf9ff09b724bab410",
          stats: [
            1e3,
            100,
            100,
            1.2,
            4.5,
            8.5
          ]
        }
      };
    }
  });

  // public/board-fighting/installed-picker.mjs
  function sourceSelection(catalog, fighters) {
    const labels = new Map(fighters.map((f) => [f.id, f]));
    const profiles = catalog.fighters.filter((f) => !f.variantOf);
    if (labels.size !== 61 || fighters.length !== 61 || profiles.length !== 61 || new Set(profiles.map((f) => f.id)).size !== 61)
      throw new Error("OPFA \u9078\u89D2\u540D\u55AE\u4E0D\u5B8C\u6574\u3002");
    return profiles.map((f) => {
      var _a;
      if (!labels.has(f.id) || ((_a = roster_default[f.id]) == null ? void 0 : _a.definition) !== f.definition)
        throw new Error("OPFA \u9078\u89D2\u8207\u51FA\u6230\u89D2\u8272\u5B9A\u7FA9\u4E0D\u4E00\u81F4\u3002");
      return labels.get(f.id);
    });
  }
  function originalMoveLines(text) {
    return text.split(/\r?\n/).map((line) => line.replace(/<[^>]*>/g, "").replace(/_(AIR_OK|AIR|HD|GC|DF|DB|UF|UB|D|U|F|B|\+)/g, (_, token) => inputs[token]).replace(/\^([ABCXYZ])/g, "$1").replaceAll("_", " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  }
  function pager(element, index, total) {
    element.querySelector("output").textContent = `${index + 1} / ${total}`;
    element.querySelector('[data-delta="-1"]').disabled = index === 0;
    element.querySelector('[data-delta="1"]').disabled = index === total - 1;
  }
  function selectPracticePair({ fighters, stages, featureBase, signal, readMoveList }) {
    signal.throwIfAborted();
    const panel = document.getElementById("practice-picker");
    const grid = panel.querySelector(".practice-roster");
    const pages = panel.querySelector(".practice-pages");
    const confirm = panel.querySelector(".picker-confirm");
    const book = panel.querySelector(".picker-book");
    const stageField = document.createElement("select");
    stageField.className = "practice-stage";
    stageField.setAttribute("aria-label", "\u7DF4\u7FD2\u5834\u5730");
    stageField.add(new Option("\u5834\u5730\u30FB\u89D2\u8272\u4E3B\u5834", ""));
    for (const stage of stages) stageField.add(new Option(stageNames[stage.id] || stage.id, stage.id));
    confirm.before(stageField);
    const guide = document.getElementById("practice-guide");
    const guidePages = guide.querySelector(".guide-pages");
    const guideText = guide.querySelector(".guide-scroll");
    const selected = [0, Math.min(1, fighters.length - 1)];
    let side = 0, guidePage = 0, lines = [], generation = 0;
    const events = new AbortController();
    const opts = { signal: events.signal };
    const image = (id, suffix) => new URL("./opfa-select/" + id + "-" + suffix + ".png", featureBase).href;
    return new Promise((resolve, reject) => {
      function finish(pair) {
        generation++;
        events.abort();
        signal.removeEventListener("abort", abort);
        panel.hidden = true;
        guide.hidden = true;
        stageField.remove();
        if (pair) resolve(pair);
        else reject(signal.reason || new Error("\u5DF2\u96E2\u958B\u9078\u89D2"));
      }
      function abort() {
        finish(null);
      }
      signal.addEventListener("abort", abort, { once: true });
      function draw() {
        const index = selected[side], current = fighters[index], other = fighters[selected[1 - side]];
        const page = Math.floor(index / 8);
        panel.dataset.step = String(side);
        panel.querySelector("h2").textContent = side ? "\u9078\u64C7\u966A\u7DF4\u89D2\u8272" : "\u9078\u64C7\u51FA\u6230\u89D2\u8272";
        panel.querySelector(".picker-name").textContent = current.name;
        panel.querySelector(".picker-title").textContent = current.title;
        panel.querySelector(".picker-hero img").src = image(current.id, "art");
        panel.querySelector(".picker-rival img").src = image(other.id, "art");
        panel.querySelector(".picker-rival strong").textContent = other.name;
        panel.querySelector(".picker-rival small").textContent = side ? "\u51FA\u6230\u30FB\u5DF2\u9078\u5B9A" : "\u966A\u7DF4\u30FB\u5F85\u9078";
        confirm.textContent = side ? "\u958B\u59CB\u7DF4\u7FD2" : "\u9078\u5B9A\u51FA\u6230\u89D2\u8272";
        grid.replaceChildren();
        for (let i = page * 8; i < Math.min(page * 8 + 8, fighters.length); i++) {
          const f = fighters[i], button = document.createElement("button");
          button.type = "button";
          button.dataset.fighterId = f.id;
          button.dataset.index = String(i);
          button.setAttribute("aria-pressed", String(i === index));
          const icon = document.createElement("img");
          icon.alt = "";
          icon.src = image(f.id, "face");
          const title = document.createElement("span");
          title.textContent = f.name;
          button.append(icon, title);
          grid.append(button);
        }
        pager(pages, page, Math.ceil(fighters.length / 8));
      }
      function drawGuide() {
        guideText.replaceChildren();
        for (const row of lines.slice(guidePage * 4, guidePage * 4 + 4)) {
          const entry = document.createElement("div");
          entry.textContent = row;
          guideText.append(entry);
        }
        pager(guidePages, guidePage, Math.max(1, Math.ceil(lines.length / 4)));
      }
      async function openGuide() {
        const id = ++generation, fighter = fighters[selected[side]];
        guide.querySelector("h2").textContent = fighter.name + "\u30FB\u539F\u4F5C\u62DB\u5F0F\u8868";
        guide.querySelector("#guide-input-keys").textContent = "\u524D\u3001\u5F8C\u4F9D\u9762\u5411\u5C0D\u624B\u5224\u5B9A\u3002U\uFF0FI\uFF0FO \u5C0D\u61C9 A\uFF0FB\uFF0FC\uFF0C\u624B\u6A5F\u53EF\u5207\u63DB XYZ\u3002";
        guide.hidden = false;
        guidePage = 0;
        lines = ["\u6B63\u5728\u8B80\u53D6\u89D2\u8272\u62DB\u5F0F\u8868\u2026"];
        drawGuide();
        try {
          const result = await readMoveList(fighter.id);
          if (id !== generation) return;
          lines = originalMoveLines(result);
          if (!lines.length) lines = ["\u539F\u89D2\u8272\u672A\u9644\u6587\u5B57\u62DB\u5F0F\u8868\u3002"];
        } catch {
          if (id !== generation) return;
          lines = ["\u672A\u80FD\u8B80\u53D6\u62DB\u5F0F\u8868\uFF0C\u8ACB\u8FD4\u56DE\u5F8C\u518D\u8A66\u3002"];
        }
        drawGuide();
      }
      guide.querySelector("header button").addEventListener("click", () => {
        generation++;
        guide.hidden = true;
        book.focus();
      }, opts);
      guidePages.addEventListener("click", (e) => {
        const b = e.target.closest("[data-delta]");
        if (!b) return;
        guidePage += Number(b.dataset.delta);
        drawGuide();
      }, opts);
      book.addEventListener("click", openGuide, opts);
      grid.addEventListener("click", (e) => {
        const b = e.target.closest("[data-index]");
        if (b) {
          selected[side] = Number(b.dataset.index);
          draw();
        }
      }, opts);
      pages.addEventListener("click", (e) => {
        const b = e.target.closest("[data-delta]");
        if (b) {
          selected[side] = (Math.floor(selected[side] / 8) + Number(b.dataset.delta)) * 8;
          draw();
        }
      }, opts);
      confirm.addEventListener("click", () => {
        if (!side) {
          side = 1;
          draw();
        } else finish([...selected.map((i) => fighters[i].id), stageField.value]);
      }, opts);
      panel.addEventListener("keydown", (e) => {
        if (!guide.hidden) return;
        const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
        if (delta) {
          e.preventDefault();
          selected[side] = Math.min(fighters.length - 1, Math.max(0, selected[side] + delta));
          draw();
          grid.querySelector('[aria-pressed="true"]').focus();
        }
      }, opts);
      panel.dataset.portraitPair = "";
      panel.hidden = false;
      draw();
      confirm.focus();
    });
  }
  var stageNames, inputs;
  var init_installed_picker = __esm({
    "public/board-fighting/installed-picker.mjs"() {
      init_roster();
      stageNames = {
        "alubarna": "\u963F\u723E\u5DF4\u90A3",
        "amazon-lily": "\u4E9E\u99AC\u905C\u767E\u5408",
        "arabasta-tijeritas": "\u963F\u62C9\u5DF4\u65AF\u5766",
        "arlongpark": "\u60E1\u9F8D\u6A02\u5712",
        "banaroisland": "\u5DF4\u7D0D\u7F85\u5CF6",
        "baratie": "\u6D77\u4E0A\u9910\u5EF3\u5DF4\u62C9\u8482",
        "corridacolosseum": "\u9B25\u725B\u9B25\u6280\u5834",
        "deathmatch-colosseum-chainsaw": "\u6B7B\u4EA1\u9B25\u6280\u5834\u30FB\u96FB\u92F8",
        "deathmatch-colosseum-fightfish": "\u6B7B\u4EA1\u9B25\u6280\u5834\u30FB\u9B25\u9B5A",
        "deathmatch-colosseum-spikesceiling": "\u6B7B\u4EA1\u9B25\u6280\u5834\u30FB\u5929\u82B1\u5C16\u523A",
        "deathmatch-colosseum-spikesjail": "\u6B7B\u4EA1\u9B25\u6280\u5834\u30FB\u5C16\u523A\u7262\u7C60",
        "deathmatch-colosseum-spikeswall": "\u6B7B\u4EA1\u9B25\u6280\u5834\u30FB\u5C16\u523A\u7246",
        "desolationbridge": "\u8352\u6DBC\u4E4B\u6A4B",
        "dressrosa": "\u591A\u96F7\u65AF\u7F85\u85A9",
        "drumisland": "\u78C1\u9F13\u5CF6",
        "enieslobby-buster-call": "\u53F8\u6CD5\u5CF6\u30FB\u5C60\u9B54\u4EE4",
        "franky-house": "\u4F5B\u6717\u57FA\u4E4B\u5BB6",
        "going-merry-grand-line": "\u524D\u9032\u6885\u5229\u865F",
        "iceburgmansion": "\u827E\u65AF\u5DF4\u53E4\u5B85\u90B8",
        "impel-down-4th-level": "\u63A8\u9032\u57CE\u30FB\u7B2C\u56DB\u5C64",
        "impeldown-entrance": "\u63A8\u9032\u57CE\u30FB\u5165\u53E3",
        "jabura-room": "\u8CC8\u5E03\u62C9\u7684\u623F\u9593",
        "jayaisland": "\u52A0\u96C5\u5CF6",
        "kalifabathroom": "\u5361\u8389\u6CD5\u7684\u6D74\u5BA4",
        "kfm": "\u529F\u592B\u4EBA\u9053\u5834",
        "littlegarden": "\u5C0F\u82B1\u5712",
        "loguetown": "\u7F85\u683C\u93AE",
        "marine-gallows": "\u6D77\u8ECD\u8655\u5211\u53F0",
        "marine-ship": "\u6D77\u8ECD\u8ECD\u8266",
        "marineford-icefield": "\u99AC\u6797\u798F\u7279\u30FB\u51B0\u539F",
        "marineford-orisplace": "\u99AC\u6797\u798F\u7279\u30FB\u5EE3\u5834",
        "maxim-arc": "\u65B9\u821F\u7BB4\u8A00",
        "maxim-arc-02": "\u65B9\u821F\u7BB4\u8A00\u30FB\u7B2C\u4E8C\u5834\u666F",
        "merveilletown": "\u6885\u723E\u7DAD\u5C24\u93AE",
        "mobydick": "\u83AB\u6BD4\u8FEA\u514B\u865F",
        "nefertari-tomb": "\u5948\u83F2\u7279\u738B\u5BB6\u4E4B\u5893",
        "okamabar": "\u4EBA\u5996\u9152\u5427",
        "orangetown": "\u6A58\u5B50\u93AE",
        "perona-room": "\u57F9\u7F85\u5A1C\u7684\u623F\u9593",
        "rainbase": "\u96E8\u5730",
        "sabaody-city": "\u590F\u6CE2\u5E1D\u8857\u5340",
        "shelltown": "\u8B1D\u723E\u8332\u93AE",
        "skypiea": "\u7A7A\u5CF6",
        "stage0-720": "\u6A19\u6E96\u5834\u5730 0\u30FB720",
        "stage0": "\u6A19\u6E96\u5834\u5730 0",
        "stage1": "\u6A19\u6E96\u5834\u5730 1",
        "syrup-village": "\u897F\u7F85\u5E03\u6751",
        "thousband-sunny": "\u5343\u967D\u865F",
        "thriller-bark-bridge": "\u6050\u6016\u4E09\u6845\u5E06\u8239\u30FB\u6A4B",
        "thriller-bark-bridge-oars": "\u6050\u6016\u4E09\u6845\u5E06\u8239\u30FB\u6B50\u65AF\u4E4B\u6A4B",
        "thriller-bark-cementery": "\u6050\u6016\u4E09\u6845\u5E06\u8239\u30FB\u5893\u5730",
        "thriller-bark-ruins": "\u6050\u6016\u4E09\u6845\u5E06\u8239\u30FB\u5EE2\u589F",
        "trainingforonepiece2": "\u4FEE\u7DF4\u5834 2",
        "trainingforonepiece4": "\u4FEE\u7DF4\u5834 4",
        "umiressha": "\u6D77\u4E0A\u5217\u8ECA",
        "water-7": "\u6C34\u4E4B\u4E03\u5CF6",
        "whikey-peaks": "\u5A01\u58EB\u5FCC\u5C71\u5CF0"
      };
      inputs = { D: "\u2193", U: "\u2191", F: "\u524D", B: "\u5F8C", DF: "\u2198", DB: "\u2199", UF: "\u2197", UB: "\u2196", AIR: "\u7A7A\u4E2D", AIR_OK: "\u53EF\u7A7A\u4E2D\u4F7F\u7528", HD: "\u6309\u4F4F", GC: "", "+": "\uFF0B" };
    }
  });

  // public/board-fighting/installed-content.json
  var installed_content_default2;
  var init_installed_content2 = __esm({
    "public/board-fighting/installed-content.json"() {
      installed_content_default2 = {
        version: "opfa-install-v1:ddddb40af4de6c43.a20fd8f27a3161b9.4f07f5500db14596.a3452ebbb57bcc53.ecbbf0aa.86f71d4b",
        rosterSha256: "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84",
        archive: {
          name: "opfa-base.zip",
          bytes: 194876289,
          sha256: "a20fd8f27a3161b9d764a8906901921d512f757550e337df05005ee40e89d44f"
        },
        files: {
          core: [
            "ikemen.wasm",
            "ddddb40af4de6c431e160f59237750c88eaaec09615bdc068b8aede1c184e935"
          ],
          go: [
            "wasm_exec.js",
            "0c949f4996f9a89698e4b5c586de32249c3b69b7baadb64d220073cc04acba14"
          ],
          fs: [
            "fs-shim.js",
            "658190b2516b856e07c35ac5ad045db2350e978c78cf4d5c148bb8d418942021"
          ],
          roster: [
            "installation.json",
            "dcaa1822f533f96edf5d5edbb3e00c4deeef7908923fc7ee33942740f770a4c0"
          ],
          index: [
            "moves-index.json",
            "a3452ebbb57bcc53cbc6f99d651a8a4ab7db96466c800a1a5215d7b09fe869c0"
          ],
          hooks: [
            "match-hooks.zip",
            "4f07f5500db14596d4ad652ef0fbcb33a7cad1677490c8c825b2f3f2ef461fc2"
          ],
          online: [
            "ikemen-netplay.wasm",
            "ecbbf0aae13af5c8a6481d83ca9af4a5a14c8bf076fa4e1fadbcbff4bec61e03"
          ],
          onlineHooks: [
            "match-netplay.zip",
            "86f71d4b9cc6b568ae5310f266411c73104e941451744cef55e290c576ff5a38"
          ]
        },
        contentId: "5137bf9ab1809e6a73082eeb6007da548a2d9ca7f15bee9cc83aebb0560b9384"
      };
    }
  });

  // public/board-fighting/installed-moves.json
  var installed_moves_default;
  var init_installed_moves = __esm({
    "public/board-fighting/installed-moves.json"() {
      installed_moves_default = { "opfa-luffy-v2": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7A81\u9032\u62F3", "\u524D\u524D\uFF0BA"], ["\u6A61\u81A0\u6A5F\u95DC\u69CD", "A\u9023\u6309(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0\u5F48\u5F13", "\u524D\u2198\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u7A7A\u4E2D\u6A61\u81A0\u6A5F\u95DC\u69CD", "A"], ["\u97AD\u64CA", "B"], ["\u6A61\u81A0\u706B\u7BAD", "C"], ["\u6A61\u81A0\u6C23\u7403", "\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u8E29\u8E0FGC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u788E\u77F3\u9318", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u6A61\u81A0\u69CD", "[C\u6309\u4F4F]"], ["\u5954\u8DD1\u706B\u7BAD\u7832", "\u524D\u524D\uFF0BC"], ["\u6A61\u81A0\u706B\u7BAD\u7832", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u706B\u7BAD\u64D2\u62FF", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u706B\u7BAD\u4E0A\u5347", "\u5F8C\u2193\u2199\uFF0BC"], ["\u6A61\u81A0\u706B\u7BAD", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], [":\u5FC5\u6BBA\u6280\uFF08\u4E8C\u6A94\uFF09:", ""], ["\u6A61\u81A0JET\u6A5F\u95DC\u69CD", "A\u9023\u6309(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u6230\u65A7GC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u69CD", "[C\u6309\u4F4F]"], ["\u6A61\u81A0JET\u706B\u7BAD\u7832", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u706B\u7BAD", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], [":\u5FC5\u6BBA\u6280\uFF08\u4E09\u6A94\uFF09:", ""], ["\u6A61\u81A0\u5DE8\u4EBA\u6B65\u69CD", "\u2193\u2198\u524D\uFF0BA"], ["\u6A61\u81A0\u5DE8\u4EBA\u6230\u65A7", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E09\u6A94\u7D42\u7D50\u6280", "C"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6A61\u81A0\u6B65\u69CD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u6A61\u81A0\u66B4\u98A8\u96E8", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E8C\u6A94\uFF3B\u578B\u614B\uFF3D", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA/B"], ["\u4E09\u6A94\uFF3B\u578B\u614B\uFF3D", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u6A61\u81A0JET\u5168\u529B\u6A5F\u95DC\u69CD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u6A61\u81A0\u5DE8\u4EBAJET\u7832\u5F48", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB\uFF0BC"], ["\u6A61\u81A0\u5DE8\u4EBA\u706B\u7BAD\u7832", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB\uFF0BC"], [":\u7D22\u9686\uFF0F\u5A1C\u7F8E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-zorororonoa": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E09\u5341\u516D\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BA"], ["\u7345\u5B50\u6B4C\u6B4C", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BA"], ["\u7345\u5B50\u6B4C\u6B4C\u30FB\u7A81\u9032", "\u524D(\u6309\u4F4F)"], ["\u4E0A\u5347\u7A81\u523A", "\u524D\u524D\uFF0BB"], ["\u4E03\u5341\u4E8C\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BB"], ["\u4E8C\u65AC", "\u5F8C\uFF0BB"], ["\u767B\u6A13\uFF0F\u61C9\u767B\u6A13GC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB/\u2193\uFF0BB"], ["\u7F85\u751F\u9580", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u91CD\u91CF\u65AC\u64CA", "\u524D\u524D\uFF0BC"], ["\u767E\u516B\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BC"], ["\u864E\u72E9", "[C\u6309\u4F4F]"], ["\u9F8D\u6372\u98A8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u591C\u53C9\u70CF", "\u2193\u2198\u524D\uFF0BC(\u7A7A\u4E2D)"], ["\u5927\u4F5B\u65ACGC", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], ["\u9B3C\u65AC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u98DB\u9F8D\u706B\u7130", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u6FC1\u9152", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u8C79\u7434\u7389", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u4E09\u5343\u4E16\u754C", "\u5F8C[\u6309\u4F4F]\u524D\u5F8C\u524D\uFF0BA\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u963F\u4FEE\u7F85\u30FB\u58F9\u9727\u9280", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u9B6F\u592B\uFF0F\u9999\u5409\u58EB:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-sanji": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E09\u9EDE\u5207\u5206\u8E22GC", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E8C\u7D1A\u788E\u8089", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5BB4\u6703\u684C\u8E22\u64CA\u5957\u9910", "\u2193\u2199\u5F8C\uFF0BA"], ["\u4E32\u71D2", "\u2193\u2199\u5F8C\uFF0BA/B(\u7A7A\u4E2D)"], ["\u788E\u9871\u64CA", "\u2198\uFF0BB"], ["\u7F8A\u8089SHOT", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u788E\u8089", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u5C0F\u725B\u8089SHOT", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["Shishinaba Shoot\uFF08\u8E22\u6280\uFF09", "[B\u6309\u4F4F]"], ["Boquetier Shoot\uFF08\u8E22\u6280\uFF09", "\u524D\u2193\u2198\uFF0BB"], ["\u60E1\u9B54\u98A8\u8173", "C"], [":\u5FC5\u6BBA\u6280\uFF08\u60E1\u9B54\u98A8\u8173\uFF09:", ""], ["\u4E00\u7D1A\u788E\u8089", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6CB9\u70B8\u62FC\u76E4GC", "\u2193\u2199\u5F8C\uFF0BA"], ["\u60E1\u9B54\u8E29\u8E0F", "\u2193\u2199\u5F8C\uFF0BA/B(\u7A7A\u4E2D)"], ["\u60E1\u9B54\u8E29\u8E0FGC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u706B\u7130\u4E0A\u8E22", "\u524D\u2193\u2198\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5BB4\u6703\u8E22\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA/B"], ["\u756B\u9F8D\u9EDE\u775BSHOT", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB(\u6309\u4F4FOK)"], ["\u53EF\u929C\u63A5\u60E1\u9B54\u98A8\u8173\u67B6\u52E2", ""], [":\u7B49\u7D1A 2:", ""], ["\u9E7F\u8089SHOT", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], ["\u53EF\u9078\u64C7\u5411\u5DE6\u6216\u5411\u53F3\u653B\u64CA", ""], ["\u53EF\u929C\u63A5\u60E1\u9B54\u98A8\u8173\u67B6\u52E2", ""], [":\u7B49\u7D1A 3:", ""], ["\u9695\u77F3\u91CD\u64CA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"], [":\u7D22\u9686\uFF0F\u5A1C\u7F8E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-shirohige": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9707\u52D5\u8E29\u8E0FGC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u767D\u8272\u6ED1\u884C", "\u5F8C[\u6309\u4F4F]\u524D\uFF0BA"], ["\u767D\u8272\u84C4\u52E2", "A"], ["\u8CAB\u7A7F\u7A81\u523A", "\u5F8C[hold]\u524D\uFF0BB Rapidly"], ["\u8599\u5200\u9F8D\u6372", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB,B"], ["\u56DB\u7687\u91CD\u64CA", "\u524D\u2193\u2198\uFF0BB,B"], ["\u7246\u9762\u6CE2\u52D5", "\u5F8C\u2193\u2199\uFF0BC"], ["\u515C\u5272", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u8599\u5200\u7F85\u524E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], [":\u7B49\u7D1A 2:", ""], ["\u5CF6\u5DBC\u6416\u6643", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u6D77\u9707\u30FB\u6D77\u562F", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":\u827E\u65AF\uFF0F\u5091\u514B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-shanks": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7D05\u9AEE\u7A81\u64CA", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], ["\u53D6\u6D88\uFF08\u5FEB\u901F\uFF09", "\u5F8C"], ["\u528D\u5203\u7A81\u523A", "\u524D\uFF0BA"], ["\u4E2D\u6BB5\u7A81\u523A", "\u2191\uFF0BA"], ["\u8D64\u7D05\u6ED1\u6B65", "B"], ["\u5FA9\u4EC7\u53CD\u64CA", "\u5F8C\u2193\u2199\uFF0BA"], ["\u6DF7\u6C8C\u65AC", "\u524D\u2193\u2198\uFF0BA"], ["\u5347\u7A7A", "\u2198\uFF0BB"], ["Tatami Gaeshi\uFF08\u528D\u6280\uFF09", "\u2193\u2199\u5F8C\uFF0BB"], ["\u6D77\u8CCA\u64D2\u62FF", "\u524D\u2193\u2198\uFF0BB"], ["\u7A81\u9032\u96D9\u91CD\u8E22", "\u524D\u5F8C\u524D\uFF0BB"], ["\u80CC\u5F8C\u7A81\u523A", "A/B"], ["\u9738\u6C23GC", "C"], ["\u9738\u6C23\u5F37\u5316", "\u5F8C\u2193\u2199\uFF0BC"], ["\u9730\u5F48\u69CD", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u88C2\u5929\u65AC", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u9738\u738B\u8272\u9738\u6C23", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u65B0\u4E16\u754C\u9738\u6C23", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":\u767D\u9B0D\u5B50\uFF0F\u5BC6\u4F5B\u683C:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-kurohige": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9ED1\u8272\u84C4\u52E2", "\u5F8C[\u6309\u4F4F]\u524D\uFF0BA"], ["\u653E\u96FB\u5C04\u64CA", "\u2193\u2198\u524D\uFF0BA"], ["\u9677\u9631\u96E8", "\u5F8C\u2193\u2199\uFF0BA"], ["\u6295\u64F2\u70B8\u5F48", "A"], ["\u56DB\u7687\u5F48\u9707GC", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6C99\u4E4B\u9762\u5B54", "\u2193\u2199\u5F8C\uFF0BB"], ["\u6697\u6C34", "[C\u6309\u4F4F]"], ["\u5730\u9762\u91CD\u6454", "A"], ["\u8E22\u64CA\u8E29\u8E0F", "B"], ["\u9ED1\u6697\u4E4B\u67F1", "\u2193\u2199\u5F8C\uFF0BC"], ["\u9ED1\u6697\u9677\u9631", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9ED1\u6697\u592A\u967D", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], ["\u9ED1\u6D1E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u6FC0\u9707", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA+C"], [":\u5DF4\u5409\u65AF:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-coby": [[":\u5FC5\u6BBA\u6280:", ""], ["\u65B0\u5175\u4E0A\u52FE\u62F3", "\u524D\u2193\u2198\uFF0BA,A"], ["\u9435\u982D\u529FGC", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u5C0F\u8EAB\u9AD4\u885D\u649E", "\u2193\u2199\u5F8C\uFF0BA,[A/B]"], ["\u6B63\u7FA9\u4E4B\u62F3", "\u2198\uFF0BB"], ["\u5C0F\u578B\u96D9\u91CD\u8E29\u8E0F", "\u2193\u2199\u5F8C\uFF0BB,B(\u7A7A\u4E2D)"], ["\u6B66\u58EB\u885D\u523A", "\u2193\u2198\u524D\uFF0BB,[A/B/C]"], ["\u8ACB\u4E0D\u8981\u518D\u6230\u9B25\u4E86", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6D77\u8ECD\u65B0\u5175\u7A81\u9032", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u5D50\u8173", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u547C\u53EB\u8C9D\u9B6F\u6885\u67CF", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u5361\u666E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-monkeydgarp": [[":\u5FC5\u6BBA\u6280:", ""], ["\u611B\u4E4B\u62F3GC", "\u2193\u2198\u524D\uFF0BA (CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u62F3\u9AA8\u6A5F\u95DC\u69CD", "\u524D\u5F8C\u524D\uFF0BA"], ["\u53CD\u64CA\u6559\u8A13", "\u5F8C\u2193\u2199\uFF0BB"], ["\u982D\u69CC", "B"], ["\u4E0A\u64CA", "\u2191\uFF0BB"], ["\u5730\u9762\u91CD\u6454", "\u2193\uFF0BB"], ["\u89D2\u843D\u6295\u64F2", "\u5F8C\uFF0BB"], ["\u6D77\u8ECD\u963F\u6839\u5EF7\u6298\u80CC\u6454", "\u524D\u2193\u2198\uFF0BB"], ["\u7FFB\u6EFE\u6416\u7C43\u6454", "\u2193\uFF0BB"], ["\u6D77\u8ECD\u7206\u88C2\u80CC\u6454", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u963F\u6839\u5EF7\u6298\u80CC\u6454", "\u2191\uFF0BB"], ["\u7FFB\u6EFE\u6416\u7C43\u6454", "\u2193\uFF0BB"], ["\u89D2\u843D\u6295\u64F2", "\u5F8C\uFF0BB"], ["\u6B66\u88DD\u8272\u9738\u6C23REV", "\u2193\u2199\u5F8C\uFF0BC"], ["\u9695\u77F3\u8CED\u5C40", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6B63\u7FA9\u4E4B\u62F3", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u62F3\u9AA8\u6D41\u661F\u7FA4", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u8D85\u7D1A\u6D77\u8ECD\u7206\u88C2\u6298\u80CC\u6454", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u8D85\u91CD\u91CF\u9435\u9396\u7403", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u514B\u6BD4\uFF0F\u6230\u570B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-sengoku": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7121\u754F\u795D\u798F", "\u524D\u2193\u2198\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7206\u64CA\u547C\u559A", "\u5F8C\u2193\u2199\uFF0BA"], ["\u6D88\u5931\u7A81\u9032", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u89BA\u9192\u7A81\u523A", "\u2198\uFF0BB"], ["\u7A81\u9032\u638C\u30FB\u885D\u64CA\u6CE2GC", "\u2193\u2198\u524D\uFF0BB,B"], ["\u89F8\u5730\u5370\u67F1", "\u524D\u2193\u2198\uFF0BB"], ["\u795E\u8056\u4E4B\u76FE", "\u2193\u2199\u5F8C\uFF0BB"], ["\u52D5\u7269\u7CFB\u578B\u614B", "C"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u638C\u64CA", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u975E\u5E38\u53EC\u96C6", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], [":\u52D5\u7269\u7CFB\u578B\u614B:", ":\u7B49\u7D1A 3:"], ["\u5408\u638C", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u5361\u666E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-usopp": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9435\u84BA\u85DC\u5730\u7344", "\u2193\u2198\u524D\uFF0BA"], ["\u74E6\u65AF\u8C9D", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u80E1\u6912\u661F", "\u2193\u2193\uFF0BA"], ["\u74E6\u65AF\u8C9D", "A"], ["\u91CD\u9318", "B"], ["\u706B\u85E5\u661F", "C"], ["\u9A19\u4EBA\u5E03\u9435\u939A", "\u524D\u2193\u2198\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u84C4\u529B", "\u2193(\u6309\u4F4F)\uFF0BB\uFF0BC"], ["\u9583\u5149\u8C9D", "\u524D\u5F8C\u524D\uFF0BB"], ["\u98A8\u8C9D", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u706B\u85E5\u661F", "\u524D\u2193\u2198\uFF0BC"], ["\u8FA3\u6912\u661F\uFF0F(\u7A7A\u4E2D)\u4ED9\u4EBA\u638C\u661F", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4ED9\u4EBA\u638C\u661FGC", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9A19\u4EBA\u5E03\u9EC3\u91D1\u9435\u939A", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u91CB\u653E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u624B\u88CF\u528D\u6D41\u661F\u7FA4", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u72D9\u64CA\u738B\u30FB\u706B\u9CE5\u661F", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u55AC\u5DF4\uFF0F\u4F5B\u6717\u57FA:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-nami": [[":\u5FC5\u6BBA\u6280:", ""], [":\u71B1\u6C23\u68D2:", ""], ["\u65CB\u98A8\u5929\u5019", "\u2193\u2198\u524D\uFF0BA"], ["\u65CB\u98A8\u7206\u767C", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["+ \u51B7\u6C23\u5929\u5019", ""], ["= \u51B0\u67F1", ""], [":\u51B7\u6C23\u68D2:", ""], ["\u6D77\u5E02\u8703\u6A13\u5929\u5019GC", "\u2193\u2199\u5F8C\uFF0BB"], ["\u5A1C\u7F8E\u51FA\u73FE", "B"], ["\u51B7\u6C23\u5929\u5019", "\u524D\u2193\u2198\uFF0BB"], ["+ \u65CB\u98A8\u5929\u5019", ""], ["= \u66B4\u98A8\u96EA", ""], [":\u96F7\u96FB\u68D2:", ""], ["\u63EE\u81C2", "\u524D\u2193\u2198\uFF0BC"], ["+ \u96F7\u96FB\u84C4\u529B", "\u2193\uFF0BC"], ["= \u96F7\u64CA", ""], ["\u70CF\u96F2\u5929\u5019", "\u2193\u2199\u5F8C\uFF0BC"], ["+ \u63EE\u81C2", ""], ["= \u96F7\u96FB\u9396\u93C8", ""], ["\u6CE8\u610F\uFF1A\u71B1\u6C23\u68D2\u5FC5\u6BBA\u6280\u7121\u6CD5\u540C\u6642\u4F7F\u7528", ""], ["\u6CE8\u610F\uFF1A\u51B7\u6C23\u68D2\u5FC5\u6BBA\u6280\u7121\u6CD5\u540C\u6642\u4F7F\u7528", ""], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5A1C\u7F8E\u4E4B\u6012", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u5A01\u9738\u7A81\u9032", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u6D77\u5E02\u8703\u6A13", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB\uFF0BC"], ["\u96F7\u96FB\u5929\u5019", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u96F7\u5149\u69CD\u5929\u5019", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u9B6F\u592B\uFF0F\u9999\u5409\u58EB:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-chopper": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6BD2\u58FA", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7206\u70B8\u85E5\u4E38(GC\u7A7A\u4E2D)", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u982D\u90E8\u89D2\u64CA", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u4E0B\u589C\u8E44\u64CA", "\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["\u4E0A\u6311\u91CD\u64CA", "\u2198\uFF0BC"], ["\u91CD\u91CF\u64D2\u62FF", "\u524D\u2193\u2198\uFF0BC"], ["\u5730\u9707GC", "\u2193\u2199\u5F8C\uFF0BC"], [":\u5FC5\u6BBA\u6280\uFF08\u85CD\u6CE2\u7403\u578B\u614B\uFF09:", ""], ["\u6BDB\u76AE\u5F37\u5316", "\u2193\u2199\u5F8C\uFF0BA(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6AFB\u82B1\u67F1", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u523B\u8E44\u30FB\u6AFB", "\u2198\uFF0BC"], ["\u6AFB\u82B1\u9707\u64CAGC", "\u2193\u2199\u5F8C\uFF0BC"], ["\u523B\u8E44\u30FB\u5341\u5B57\u67B6", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u85CD\u6CE2\u7403", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u523B\u8E44\u30FB\u6AFB\u82B1\u5439\u96EA", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u85E5\u54C1\uFF08\u6BCF\u56DE\u5408\u53EF\u6062\u5FA9\u4E00\u6B21\uFF09", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u602A\u7269\u55AC\u5DF4", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u9A19\u4EBA\u5E03\uFF0F\u4F5B\u6717\u57FA:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-marco": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7A7A\u4E2D\u5411\u4E0B\u64D2\u62FF", "\u524D\u2193\u2198\uFF0BA"], ["\u7FBD\u7FFC\u8FF4\u65CB", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u96D9\u819D\u64CA", "\u2193\u2198\u524D\uFF0BB,B"], ["\u7A81\u9032\u8E22GC", "\u524D\u5F8C\u524D\uFF0BB"], ["\u72C2\u6012\u722A\u64CA", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], [":\u5FC5\u6BBA\u6280\uFF08\u9CE5\u578B\u614B\uFF09:", ""], ["\u7FBD\u7FFC\u5C04\u64CA", "\u2193\u2198\u524D\uFF0BA"], ["\u65CB\u98A8\u7FBD\u7FFC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u5411\u4E0B\u64D2\u62FF", "A"], ["\u72C2\u6012\u722A\u64CA", "\u2193\u2198\u524D\uFF0BB"], ["\u706B\u7130\u7A81\u9032\u8E22", "\u524D\u5F8C\u524D\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u8F49\u751F\u84BC\u708E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u518D\u751F\u4E4B\u708E", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u9CF3\u51F0\u525B\u8155", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u827E\u65AF\uFF0F\u88D8\u65AF:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-ace": [[":\u5FC5\u6BBA\u6280:", ""], ["\u706B\u7130\u4E0A\u8E22", "\u2193\uFF0BB"], ["\u93E1\u706B\u708E", "\u524D\u2193\u2198\uFF0BA"], ["\u5782\u76F4\u706B\u7130\u7A81\u9032", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u706B\u7130\u7A81\u9032", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u706B\u7130\u8FF4\u65CB\u8E22GC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u706B\u62F3", "[C\u6309\u4F4F]"], ["\u87A2\u706B", "\u5F8C\u2193\u2199\uFF0BC(\u6309\u4F4F)"], ["\u795E\u706B\u30FB\u4E0D\u77E5\u706B", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5341\u5B57\u706B", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], ["\u5927\u708E\u67F1", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], ["\u5927\u706B\u62F3", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u708E\u5E1D", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA+C"], [":\u99AC\u53EF\uFF0F\u767D\u9B0D\u5B50:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-jozu": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5730\u9762\u62CB\u6454", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BA"], ["\u516B\u89D2\u91CD\u9318GC", "\u2193(\u6309\u4F4F)\u2191\uFF0BA"], ["\u947D\u77F3\u8098\u64CA", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u947D\u77F3\u4E0A\u9802", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u947D\u77F3\u4E4B\u76FE", "\u2193\u2198\u524D\uFF0BC"], ["\u5FC3\u81DF\u5207\u9664GC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u64F4\u6563\u885D\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u947D\u77F3\u6298\u80CC\u6454", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u9583\u8000\u9F90\u514B", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u947D\u77F3\u72C2\u64CA", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BA\uFF0BC"], [":\u99AC\u53EF:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-kizaru": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9583\u5149\u9023\u65AC", "\u2193\u2199\u5F8C\uFF0BA, A"], ["\u5149\u528D\u4E0A\u65AC", "\u524D\u2193\u2198\uFF0BA"], ["\u96F7\u5C04\u5149\u8E22", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u9583\u5149\u8E22\u7D42\u7D50", "B"], ["\u7A7A\u4E2D\u96F7\u5C04\u5149\u8E22GC", "\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["\u9583\u5149\u8E22\u7D42\u7D50", "B"], ["\u9583\u5149\u9023\u8E22", "\u524D\u5F8C\u524D\uFF0BB"], ["\u5149\u7403\u7A81\u9032\u8E22GC", "\u2193\u2198\u524D\uFF0BB"], ["\u5929\u7167", "\u2193\u2199\u5F8C\uFF0BC"], ["\u65E5\u5149\u675F", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5929\u53E2\u96F2\u528D", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u516B\u54AB\u93E1", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u516B\u5C3A\u74CA\u52FE\u7389", "\u524D\u5F8C\u2199\u5F8C\u2198\u524D\uFF0BA\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"]], "opfa-aokiji": [[":\u5FC5\u6BBA\u6280:", ""], ["\u51B0\u5200\u4E0A\u65AC", "\u524D\u2193\u2198\uFF0BA"], ["\u51B0\u584A\u30FB\u5169\u68D8\u77DB", "\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u51B0\u971C\u9F8D\u6372\u98A8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u51B0\u69CD", "\u2191\uFF0BA"], ["\u51B0\u584AGC", "\u2193\u2198\u524D\uFF0BB"], ["\u51B0\u4E0A\u6ED1\u884CGC", "\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["\u51B0\u5CF0", "C"], ["\u51B0\u4E4B\u788E\u7247", "\u2193\uFF0BC"], ["\u51B0\u67F1", "\u524D\u2193\u2198\uFF0BC"], ["\u51B0\u51CD\u6642\u523B", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], ["\u51B0\u7403", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u66B4\u98A8\u96EA\u30FB\u5169\u68D8\u77DB", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u51B0\u584A\u30FB\u66B4\u96C9\u5634", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u51B0\u6CB3\u6642\u4EE3", "\u5F8C\u524D\u2198\u524D\u2193\u2199\u5F8C\uFF0BA\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D64\u72AC:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-akainu": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5CA9\u6F3F\u91CD\u9318", "\u2193\u2198\u524D\uFF0BA"], ["Nigazan\uFF08\u5CA9\u6F3F\u62DB\u5F0F\uFF09", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5CA9\u6F3F\u4E0A\u52FE\u62F3", "A"], ["\u5CA9\u6F3F\u524D\u885D\u4E0A\u52FE\u62F3", "B"], ["\u5674\u706B", "C"], ["\u706B\u5C71\u788E\u5C51\u6D41", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], ["\u9695\u77F3\u885D\u649EGC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u51A5\u72D7", "\u524D\u2193\u2198\uFF0BC, C, C"], ["\u5CA9\u6F3F\u64D2\u62FF", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u5CA9\u6F3F\u88C2\u9699GC", "\u2193\u2199\u5F8C\uFF0BC(repeat)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6D41\u661F\u706B\u5C71", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u72AC\u5699\u7D05\u84EE", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u706B\u5C71\u7206\u767C", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":\u9752\u96C9:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-nicorobin": [[":\u5FC5\u6BBA\u6280:", ""], ["\u591A\u8F2A\u82B1GC", "\u2193\u2199\u5F8C\uFF0BA, A, A"], ["\u82B1\u4E4B\u65CB\u98A8", "\u524D\u2193\u2198\uFF0BA"], ["\u86C7\u884C\u85E4\u8513GC", "\u2193\u2199\u5F8C\uFF0BA (\u7A7A\u4E2D)"], ["\u5927\u98DB\u71D5\u8349", "\u2193\u2198\u524D\uFF0BB"], ["\u5927\u6A39", "\u2193\u2199\u5F8C\uFF0BB, B, B (\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u8718\u86DB\u7DB2", "\u524D\u2193\u2198\uFF0BB"], ["\u64D2\u62FF", "\u2193\uFF0B^c"], ["\u7FFB\u8EAB", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], ["\u82B1\u4E4B\u5B62\u5B50", "\u5F8C\u2193\u2199\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u767E\u82B1\u7E5A\u4E82\u30FB\u7FBD\u7FFC\u653B\u64CA", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], ["\u767E\u82B1\u7E5A\u4E82\u30FB\u5927\u6A39", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u95DC\u7BC0\u56FA\u5B9A\u9023\u64CA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u5343\u7D2B\u842C\u7D05\u30FB\u5DE8\u5927\u6A39", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":\u514B\u6D1B\u514B\u9054\u723E\uFF0F\u5E03\u9B6F\u514B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-franky": [[":\u5FC5\u6BBA\u6280:", ""], ["\u88DC\u5145\u53EF\u6A02", "\u2193\u2193\uFF0BA"], ["\u6E05\u65B0\u706B\u7130", "\u524D\u2193\u2198\uFF0BA"], ["\u98A8\u4F86\u5C41\u7832GC", "\u2193\u2199\u5F8C\uFF0BA(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5F37\u529B\u53F3\u62F3GC", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5F37\u529B\u91CD\u64CA", "\u2193\u2199\u5F8C\uFF0BB"], ["\u5DE6\u624B\u8C46\u5F48", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)"], ["\u7834\u58DE\u7832", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6B66\u5668\u5DE6\u624B", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u4F5B\u6717\u57FA\u534A\u4EBA\u99AC", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA/B"], ["\u91CD\u91CF\u96D9\u7BC0\u68CD", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB\uFF0BC"], ["\u98A8\u4F86\u7832", "\u2193\u2198\u524D\u2193\u2198\u524D+C(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u98A8\u4F86\u7832", "C[\u6309\u4F4F]"], [":\u7B49\u7D1A 3:", ""], ["\u98A8\u4F86\u7832", "C[\u6309\u4F4F]"], [":\u55AC\u5DF4\uFF0F\u9A19\u4EBA\u5E03:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-brook": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6CE2\u723E\u5361\u7A81\u523A", "A, A, A, A(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u8E6C\u7246\u8DF3\u8E8D(CAN\u6309\u4F4F)", ""], ["\u71D5\u5B50\u524D\u8E8D", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7A7A\u4E2D\u6F2B\u6B65", "\u2193\uFF0BB(\u7A7A\u4E2D)"], ["\u71D5\u5B50\u65D7\u5E5F", "\u2193\u2198\u524D\uFF0BB"], ["\u8336\u4E4B\u53CD\u64CA", "\u5F8C\u2193\u2199\uFF0BB"], ["\u9AB7\u9ACF\u65CB\u8F49GC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u6F14\u594F", "C"], ["\u7AD9\u7ACB\uFF1A\u7DE9\u901F", ""], ["\u8DF3\u8E8D\uFF1A\u7761\u7720", ""], ["\u5954\u8DD1\uFF1A\u6DF7\u4E82", ""], ["\u5730\u7344\u4E4B\u6B4C\uFF08\u6050\u61FC\uFF09", "\u2193\u2199\u5F8C\uFF0BC"], ["\u6708\u821E\uFF08\u964D\u4F4E\u5A01\u529B\uFF09GC", "\u524D\u2193\u2198\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9F3B\u6B4C\u4E09\u4E01", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], ["\u9AB7\u9ACF\u9F8D\u6372\u98A8", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5409\u4ED6\u56DE\u97F3", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)"], [":\u7B49\u7D1A 2:", ""], ["\u50AC\u7720\u66F2\u30FB\u8F2A\u821E", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u59AE\u53EF\u30FB\u7F85\u8CD3:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-crocodile": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6C99\u6F20\u56DA\u7C60GC", "\u524D\u5F8C\u524D\uFF0BA"], ["\u6C99\u6F20\u7A81\u64CAGC", "\u2193\u2199\u5F8C\uFF0BA/B(\u7A7A\u4E2D)"], ["\u4E0A\u52FE\u62F3", "\u524D\u2193\u2198\uFF0BB"], ["\u9264\u722A\u64D2\u62FF", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u81EA\u7136\u7CFB\u53CD\u64CA", "\u5F8C\u2193\u2199\uFF0BB"], ["\u5BF6\u5200", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6C99\u5D50", "\u2193\u2199\u5F8C\uFF0BC(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u81EA\u7136\u7CFB\u53CD\u64CA", "\u5F8C\u2193\u2199\uFF0BC"], ["\u6C99\u6F20\u5411\u65E5\u8475", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6BD2\u9264", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u6C99\u6F20\u5BF6\u5200", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u91CD\u91CF\u578B\u6C99\u5D50", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u5730\u9762\u4E7E\u88C2", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"], [":Mr.1\uFF0F\u59AE\u53EF\u30FB\u7F85\u8CD3:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-mr1-daz-bones": [[":\u5FC5\u6BBA\u6280:", ""], ["\u539F\u5B50\u885D\u649E", "\u2193(\u6309\u4F4F)\u2191\uFF0BA"], ["\u65AC\u4EBAGC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u539F\u5B50\u7A81\u9032", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u63A5\u8457", "A or \u5F8CB or B or C"], ["\u96FB\u92F8", "\u2193\u2199\u5F8C\uFF0BB"], ["\u87BA\u65CB\u9632\u79A6", "\u2193\u2199\u5F8C\uFF0BC"], ["\u63A5\u8457", "A or B or C"], ["\u87BA\u65CB\u62D4\u65AC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u767C\u6CE1\u96DB\u83CA\u65AC", "\u524D\u5F8CBD\u2193\u2198\u524D\uFF0BA"], ["\u87BA\u65CB\u9F8D\u6372", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u7121\u9650\u92F8\u5203", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BB\uFF0BC"], [":\u514B\u6D1B\u514B\u9054\u723E\uFF0FMiss.\u96D9\u624B\u6307:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-mr2-bon-kure": [[":\u5FC5\u6BBA\u6280:", ""], ["\u8ACB\u591A\u6307\u6559\u62F3", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5B54\u96C0\u8FF4\u65CB\u93E2", "\u2193\u2198\u524D\uFF0BA"], ["\u4E00\uFF01\u4E8C\uFF01\u4E09\uFF01GC", "\u524D\u5F8C\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u767D\u9CE5\u963F\u62C9\u8C9D\u65AF\u514B", "\u524D\u2193\u2198\uFF0BB"], ["\u82AD\u857E\u62F3\u6CD5\u653B\u64CA", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7206\u64CA", "\u524D\u5F8C\u524D\uFF0BC"], ["\u5BA2\u6C23\u7684\u8FF4\u65CB\u8E22", "\u5F8C\u2193\u2199\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6A21\u4EFF\u679C\u5BE6", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA/B/C"], ["\u4EBA\u5996\u9023\u64CA", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u90A3\u500B\u51AC\u65E5\u7684\u5929\u7A7A\u56DE\u61B6", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u7206\u64CA\u30FB\u963F\u62C9\u8C9D\u65AF\u514B", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB\uFF0BC"], [":\u4F0A\u5A03\u67EF\u592B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-smoker": [[":\u5FC5\u6BBA\u6280:", ""], ["\u767D\u8272\u75BE\u98A8", "\u524D\u5F8C\u524D\uFF0BA"], ["\u767D\u8272\u75BE\u98A8\u30FB\u4E0A\u6BB5", "\u524D\u2193\u2198\uFF0BA"], ["\u7159\u9727\u91CD\u64CA\uFF0F\u767D\u8272\u7375\u4EBAGC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5341\u624B\u9023\u64CA", "\u2193\u2198\u524D\uFF0BB, B, B, B"], ["\u767D\u8272\u767C\u5C04", "\u2193\u2199\u5F8C\uFF0BB"], ["\u96F2\u6735\u8FFD\u64CA", "A"], ["\u5341\u624B\u7A81\u9032", "B"], ["\u767D\u8272\u85E4\u8513", "C"], ["\u767D\u8272\u4E0A\u64CA", "\u2193\uFF0BC"], ["\u767D\u8272\u85E4\u8513", "\u524D\u2193\u2198\uFF0BC"], ["\u96F2\u6735\u9677\u9631", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u96F2\u6735\u9023\u64CA", "A/B"], ["\u96F2\u6735\u9707\u64CA", "C"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u7159\u9727\u6469\u6258\u8ECA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u767D\u86C7", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u767D\u8272\u627C\u9838", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u9054\u7D72\u742A:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-tashigi": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5200\u9798\u649E\u64CAGC", "\u2193\u2198\u524D\uFF0BA"], ["\u6D77\u6A13\u77F3\u624B\u92AC", "\u2193\u2199\u5F8C\uFF0BA"], ["\u8584\u9727\u30FB\u6625", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5F8C\u7E8C\u6D3E\u751F", "(\u6309\u4F4F)\u2193/\u524D/\u2191"], ["\u4E00\u6587\u5B57", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB (B, B)"], ["\u8584\u9727\u30FB\u6726\u6727GC", "B[\u6309\u4F4F and Release]"], ["\u6642\u96E8\u53CD\u5F48", "\u2193\u2198\u524D\uFF0BC"], ["\u4F6F\u653B\u7A81\u9032", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u4E82\u7259\u9CE5", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u53CD\u64CA\u902E\u6355", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u53CD\u5236\u98DB\u884C\u9053\u5177", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u65AC\u6642\u96E8", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], [":\u7159\u9727:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-magellan": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6ED1\u884C\u98DB\u6FFA", "\u2198\uFF0BA"], ["\u982D\u90E8\u8E29\u8E0F", "\u2193(\u6309\u4F4F)\u2191\uFF0BA"], ["\u6BD2\u96F2GC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6BD2\u91DD", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB [B, B, B]"], ["\u6BD2\u9F8D", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u53D6\u6D88\u6BD2\u9F8D", "A"], ["\u6BD2\u96F2", "B"], ["\u6BD2\u4E4B\u901A\u9053", "C"], ["\u6BD2\u4E4B\u5674\u6CC9", "\u524D\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u731B\u70C8\u9023\u5C04", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u4E09\u982D\u6BD2\u9F8D", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u6BD2\u96F2", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u6BD2\u4E4B\u5DE8\u5175", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"]], "opfa-eustasskid": [[":\u5FC5\u6BBA\u6280:", ""], ["\u541E\u5403\u5EE2\u7269", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u760B\u72C2\u5229\u5203GC", "\u524D\u5F8C\u524D\uFF0BA"], ["\u92FC\u9435\u4E0A\u52FE\u62F3", "\u524D\u2193\u2198\uFF0BB"], ["\u78C1\u529B\u5217\u8ECA", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u5EE2\u9435\u7246\uFF08\u5F8C\u65B9\uFF09", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u5EE2\u9435\u7246\uFF08\u524D\u65B9\uFF09", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], ["\u7246\u58C1\u7206\u7834", "B"], ["\u706B\u7BAD\u98DB\u62F3GC", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)(CAN\u6309\u4F4F)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u92FC\u9435\u638C", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u5EE2\u9435\u7403", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u78C1\u529B\u5834", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB\uFF0BC"]], "opfa-xdrake": [[":\u5FC5\u6BBA\u6280:", ""], ["\u523A\u528D\uFF0F\u65A7\u982D\u9023\u64CAGC", "\u5F8C\u524D\u5F8C\uFF0BA, A, A"], ["X\u5203GC", "\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u5DE8\u9318\u91CD\u64CA", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5C3E\u90E8\u7FFB\u8EAB\u64CA", "\u2193\u2198\u524D\uFF0BB"], ["\u96D9\u722A\u65AC", "\u2193\u2199\u5F8C\uFF0BB, B"], ["\u5229\u722A\u64D2\u62FF", "\u2193\u2199\u5F8C\uFF0BB, B(\u7A7A\u4E2D)"], ["\u52D5\u7269\u7CFB\u578B\u614B", "[C\u6309\u4F4F]"], [":\u5FC5\u6BBA\u6280\uFF08\u66B4\u9F8D\u578B\u614B\uFF09:", ""], ["\u6050\u9F8D\u58D3\u64CAGC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u5C16\u562F", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5C3E\u90E8\u7FFB\u8EAB\u64CA", "\u2193\u2198\u524D\uFF0BB"], ["\u72C2\u6012\u5C3E\u523A", "\u524D\u5F8C\u524D\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u523A\u528D\uFF0F\u6230\u9318\u8D85\u9023\u64CA", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u722A\u5203X\u65AC", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\uFF3B\u66B4\u9F8D\u578B\u614B\uFF3D", ""], ["\u53F2\u524D\u65B7\u982D\u53F0", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA\uFF0BB"]], "opfa-trafalgarlaw": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E0A\u5347\u8E22GC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7121\u7DDA\u96FB\u624B\u8853\u5200", "\u2193\u2199\u5F8C\uFF0BB"], ["\u53CD\u8F49\u65AC", "\u524D\u5F8C\u524D\uFF0BB"], ["\u6CE8\u5C04SHOT", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BB[\u6309\u4F4F to Lock On]"], ["\u5200\u9798\u8FF4\u65CB", "\u524D\u2193\u2199\uFF0BB"], ["ROOM\u30FB\u624B\u8853\u7A7A\u9593", "C"], ["\u5C60\u5BB0\u5834\uFF08ROOM\uFF09", "\u524D\u5F8C\u524D\uFF0BC"], ["\u982D\u90E8\u70B8\u5F48\uFF08ROOM\uFF09", "\u2193\u2199\u5F8C\uFF0BC"], ["\u5CA9\u67F1", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6297\u83CC\u6B66\u88DD", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u5FC3\u81DF\u6458\u9664", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u5927\u578BROOM", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB+C"]], "opfa-mr3-galdino": [[":\u5FC5\u6BBA\u6280:", ""], ["\u881F\u71ED\u706B\u7130", "\u2193\u2199\u5F8C\uFF0BA"], ["\u812B\u8EAB\u8E22", "\u524D\u2193\u2198\uFF0BA"], ["\u881F\u71ED\u528DGC", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u881F\u71ED\u7403", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u7403\u9AD4\u7206\u70B8", "B"], ["\u881F\u71ED\u4E4B\u7246", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u7246\u908A\u58D3\u5236", "A"], ["\u881F\u71ED\u5C16\u523A", "B"], ["\u7279\u5225\u670D\u52D9", "C"], ["\u881F\u71ED\u68EE\u6797", "\u2193\u2198\u524D\uFF0BC"], ["\u559D\u8336\u6642\u9593", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], ["\u881F\u71ED\u675F\u7E1B", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u881F\u71ED\u9928", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u7279\u5927\u881F\u71ED\u670D\u52D9\u5957\u9910", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u881F\u71ED\u751C\u751C\u5708", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u7A7A\u4E2D)"], [":\u7B49\u7D1A 3:", ""], ["\u881F\u71ED\u51A0\u8ECD", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u5DF4\u5176:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-missdoublefinger": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6307\u523A\u30FB\u524D\u65B9GC", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6307\u523A\u30FB\u5F8C\u65B9", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5C16\u523A\u843D\u64CA", "\u524D\u5F8C\u524D\uFF0BA, A, A"], ["\u5C16\u523A\u524D\u9032\u6B65", "\u2193\u2198\u524D\uFF0BB"], ["\u5C16\u523A\u5F8C\u64A4\u6B65", "\u2193\u2199\u5F8C\uFF0BB"], ["\u6A6B\u5411\u5C16\u523A\u947D", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u5782\u76F4\u5C16\u523A\u947D", "\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["\u5C16\u523A\u5674\u6CC9", "\u2193\u2198\u524D\uFF0BC"], ["\u7E2B\u91DD\u5C16\u523A", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)(CAN\u6309\u4F4F)"], ["\u6D77\u81BD\u5C16\u523A", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5C16\u523A\u523A\u875F", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5C16\u523A\u7FA4\u8972", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u834A\u68D8\u8208\u596E\u5291", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":Mr.1 \u9054\u8332\u30FB\u6CE2\u6D85\u58EB:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-vivi": [[":\u5FC5\u6BBA\u6280:", ""], ["\u98DB\u65ACGC", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7A81\u9032\u65AC\u64CA\u9023\u6BB5", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA, A, A"], ["\u96D9\u65AC\u5F8C\u64A4", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u7DDA\u65AC\u98B1\u98A8", "\u524D\u2193\u2198\uFF0BB"], ["\u7A7A\u4E2D\u5F8C\u9000\u7DDA\u65AC", "\u2193\u2199\u5F8C\uFF0BB, B, B"], ["\u9A0E\u4E58\u5361\u9B6F", "\u524D\u2193\u2198\uFF0BC"], ["\u5361\u9B6F\u731B\u5544", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u5361\u9B6F\u982D\u69CC", "\u524D\u5F8C\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9B45\u60D1\u9999\u6C34\u821E", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u516C\u4E3B\u98B6\u98A8", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u5954\u6D41\u7DDA\u65AC", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u8D85\u7D1A\u5FEB\u8DD1\u9D28\u90E8\u968A", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"]], "opfa-jabura": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6307\u69CDGC", "\u2193\u2198\u524D\uFF0BA, A/B"], ["\u5C51\u98A8", "\u524D\u2193\u2198\uFF0BA"], ["\u9435\u584A", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5F8C\u7E8C\u6D3E\u751F", "(\u524D\u524D/\u5F8C\u5F8C), A/B"], ["\u5D50\u8173GC", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u9B54\u5929\u72FC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u72AC\u72AC\u679C\u5BE6", "C"], [":\u5FC5\u6BBA\u6280\uFF08\u72AC\u72AC\u578B\u614B\uFF09:", ""], ["\u6307\u69CDGC", "\u2193\u2198\u524D\uFF0BA, A"], ["\u5C51\u98A8", "\u524D\u2193\u2198\uFF0BA"], ["\u9435\u584A\u62F3\u6CD5", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5F8C\u7E8C\u6D3E\u751F", "(\u524D\u524D/\u2191\u2191)"], ["\u5D50\u8173\u30FB\u5B64\u72FCGC", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u9B54\u5929\u72FC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5341\u6307\u69CD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\uFF3B\u72AC\u72AC\u578B\u614B\uFF3D", ""], ["\u72FC\u7259\u56DB\u9023\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], [":\u7B49\u7D1A 2:", ""], ["\uFF3B\u72AC\u72AC\u578B\u614B\uFF3D", ""], ["\u72FC\u7259\u67B6\u52E2", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u5361\u53E4:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-kaku": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5243\u30FB\u7A81\u64CAGC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5D50\u8173", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5D50\u8173\u30FB\u767D\u96F7", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u5D50\u8173\u30FB\u72FC\u5F48GC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u725B\u725B\u679C\u5BE6", "[C\u6309\u4F4F]"], [":\u5FC5\u6BBA\u6280\uFF08\u9577\u9838\u9E7F\u578B\u614B\uFF09:", ""], ["\u9F3B\u69CD", "\u2193\u2198\u524D\uFF0BA"], ["\u731B\u7AF9\u6797", "\u524D\u5F8C\u524D\uFF0BA"], ["\u942E\u9E92\u9E9FGC", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u5D50\u8173\u30FB\u624B\u88CF\u528D", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5D50\u8173\u30FB\u72FC\u5F48GC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5D50\u8173\u9023\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\uFF3B\u9577\u9838\u9E7F\u578B\u614B\uFF3D", ""], ["\u9F3B\u69CD\u30FB\u9577\u9838\u9E7F\u7832\u53F0", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u9435\u584A\u30FB\u7121\u6B7B\u89D2", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\uFF3B\u9577\u9838\u9E7F\u578B\u614B\uFF3D", ""], ["\u5468\u65B7", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], [":\u8CC8\u5E03\u62C9:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-roblucci": [[":\u5FC5\u6BBA\u6280:", ""], ["\u6307\u69CD", "\u2193\u2198\u524D\uFF0BA"], ["\u6307\u69CD\u30FB\u9EC3\u84EE", "\u524D\u5F8C\u524D\uFF0BA"], ["\u6307\u69CD\u30FB\u6D41\u62F3", "\u524D\u2193\u2198\uFF0BA"], ["\u9435\u584A\u30FB\u7A7A\u6728", "\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u5D50\u8173GC", "\u2193\u2198\u524D\uFF0BB"], ["\u7A7A\u4E2D\u5D50\u8173", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u6D88\u5931", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB, B"], ["\u8C93\u8C93\u679C\u5BE6", "C"], [":\u5FC5\u6BBA\u6280\uFF08\u8C79\u578B\u614B\uFF09:", ""], ["\u6307\u69CD", "\u2193\u2198\u524D\uFF0BA"], ["\u6307\u69CD\u30FB\u6591", "\u524D\u5F8C\u524D\uFF0BA"], ["\u65CB\u8F49\u722A\u64CA", "\u524D\u2193\u2198\uFF0BA"], ["\u9435\u584A\u30FB\u7A7A\u6728", "\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u5D50\u8173\u30FB\u8C79\u5C3EGC", "\u2193\u2198\u524D\uFF0BB"], ["\u5D50\u8173\u30FB\u51F1\u9CE5", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u54AC\u788E", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB, B"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6307\u69CD\u9023\u64CA", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\uFF3B\u8C79\u578B\u614B\uFF3D", ""], ["\u751F\u547D\u6B78\u9084", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u516D\u738B\u69CD", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], [":\u7B49\u7D1A 3:", ""], ["\uFF3B\u8C79\u578B\u614B\uFF3D", ""], ["\u6307\u69CD\u30FB\u8D85\u7D1A\u6591", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"]], "opfa-buggy": [[":\u5FC5\u6BBA\u6280:", ""], ["\u56DB\u5206\u4E94\u88C2\u7832", "\u2193\u2198\u524D\uFF0BA, A, A(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4EBA\u9593\u96DC\u800D", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u56DB\u5206\u4E94\u88C2\u98DB\u884C", "B\uFF0BC(\u7A7A\u4E2D)"], ["\u4EBA\u9593\u96DC\u800D", "A, A, A"], ["\u9023\u74B0\u8E22", "B"], ["\u5DF4\u5176\u84C4\u529B", "C"], ["\u56DB\u5206\u4E94\u88C2\u84C4\u529B\u98DB\u5200\u8E22GC", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u56DB\u5206\u4E94\u88C2\u4ED9\u8C9D", "\u2193\u2199\u5F8C\uFF0BB"], ["\u56DB\u5206\u4E94\u88C2\u907F\u96E3", "\u524D\u2193\u2198\uFF0BC"], ["\u56DB\u5206\u4E94\u88C2\u8ECAGC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0B[C\u6309\u4F4F]"], [":\u5FC5\u6BBA\u6280\uFF08\u98DB\u884C\u578B\u614B\uFF09:", ""], ["\u56DB\u5206\u4E94\u88C2\u7832", "\u2193\u2198\u524D\uFF0BA, A, A(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u56DB\u5206\u4E94\u88C2\u4ED9\u8C9D", "\u2193\u2199\u5F8C\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\uFF3BMr.3 \u52A0\u723E\u8FEA\u8AFE\uFF3D", ""], ["\u56DB\u5206\u4E94\u88C2\u7A7A\u4E2D\u87BA\u65CB", ""], ["\u5927\u99AC\u6232\u5718", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u7279\u88FD\u5DF4\u5176\u5F48", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB(Tobu Mode OK)"], ["\u56DB\u5206\u4E94\u88C2\u5609\u5E74\u83EF", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u7279\u88FD\u5DF4\u5176\u5F48", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":Mr.3 \u52A0\u723E\u8FEA\u8AFE:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-kuro": [[":\u5FC5\u6BBA\u6280:", ""], ["\u8C93\u821E", "\u2193(\u6309\u4F4F)\u2191\uFF0BA"], ["\u982D\u9802\u58D3\u64CA", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u6B7B\u4EA1\u4E4B\u98A8", "\u2193\u2198\u524D\uFF0BA"], ["\u5411\u524D\u8E8D\u7A7A", "\u2193\u2198\u524D\uFF0BB"], ["\u5411\u5F8C\u8E8D\u7A7A", "\u2193\u2199\u5F8C\uFF0BB"], ["\u72C2\u66B4\u722A\u64CA", "A"], ["\u5F69\u8679\u722A\u64CA", "B"], ["\u6B7B\u4EA1\u4E4B\u722A", "C"], ["\u5229\u722A\u65CB\u98A8", "\u524D\u2193\u2198\uFF0BB"], ["\u9ED1\u6697\u6050\u6016\u7A81\u9032GC", "\u524D\u5F8C\u524D\uFF0BC"], ["\u6B7B\u4EA1\u4E4B\u722AGC", "\u2193\u2199\u5F8C\uFF0BC"], ["\u9ED1\u6697\u64A4\u9000", "\u5F8C\u2193\u2199\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u65CB\u98A8\u8C93", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u72C2\u66B4\u5207\u65AC", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u8840\u96E8", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 3:", ""], ["\u6753\u6B7B\uFF08\u6B7B\u4EA1\u4E4B\u821E\uFF09", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BC"]], "opfa-donkrieg": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9435\u7DB2GC", "\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u6D41\u661F\u9318", "\u2193\u2199\u5F8C\uFF0BA(CAN\u6309\u4F4F)"], ["\u5730\u9762\u76FE\u64CAGC", "\u2193\u2199\u5F8C\uFF0BB, B"], ["\u5927\u6230\u69CD", "\u2193\u2198\u524D\uFF0BB, B, B, B"], ["\u706B\u7130\u5674\u5C04", "\u2193\u2199\u5F8C\uFF0B[C\u6309\u4F4F]"], ["\u91DD\u523A\u6A5F\u95DC\u69CD", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u70B8\u5F48\u8F5F\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u731B\u6BD2\u74E6\u65AF\u5F48 MH5", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["Dangar\uFF08\u62DB\u5F0F\uFF09", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BB\uFF0BC"]], "opfa-arlong": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9BCA\u9B5A\u6495\u54AC", "\u524D\u2193\u2198\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u64CA\u6C34", "\u2193\u2199\u5F8C\uFF0BA"], ["\u9F52\u9BCA\u9B5A\u30FB\u6A6B\u5411GC", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u9F52\u56BC", "\u2193\u2199\u5F8C\uFF0BB, B, B"], ["\u9F52\u9BCA\u9B5A\u30FB\u659C\u5411GC", "\u524D\u5F8C\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u65AC\u5CF0\u30FB\u5730\u9707", "\u524D\u2193\u2198\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u92F8\u9F52\u65CB\u98A8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9F52\u9BCA\u9B5A\u30FB\u5F48\u5C04", "\u5F8C(\u6309\u4F4F)\u524D\u5F8C\u524D\uFF0BB"], ["\u65AC\u5CF0\u30FB\u96FB\u92F8", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u9BCA\u9B5A\u30FB\u9F52\u8ECA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"], [":\u5409\u8C9D\u723E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-wapol": [[":\u5FC5\u6BBA\u6280:", ""], ["Spin Society\uFF08\u65CB\u8F49\u62DB\u5F0F\uFF09", "\u524D\u2193\u2198\uFF0BA"], ["\u7F8E\u98DF\u4E4B\u8DEF", "\u2193\u2199\u5F8C\uFF0BA"], ["\u96EA\u5316\u599D", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u5410\u51FA\u73A9\u5177", "\u2193\u2198\u524D\uFF0BB"], ["\u8FEB\u64CA\u7832", "\u2193\u2199\u5F8C\uFF0BC(CAN\u6309\u4F4F)"], ["\u96D9\u91CD\u91CD\u7832GC", "\u2193\u2198\u524D\uFF0BC"], ["\u7687\u5BB6\u78C1\u9F13\u738B\u51A0\u4E03\u9023\u64CA", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u7E96\u7D30\u74E6\u6CE2\u723E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u4EBA\u9593\u5175\u5668", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u5168\u8EAB\u5175\u5668\u7834\u58DE\u64CA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB\uFF0BC"]], "opfa-shiki": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5E1D\u738B\u58D3\u64CA", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u98C4\u98C4\u98DB\u884C", "B\uFF0BC(\u7A7A\u4E2D)"], ["\u65AC\u6CE2", "\u2193\u2198\u524D\uFF0BB, B, B"], ["\u528D\u821EGC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u7360\u7259\u8E22", "\u524D\u5F8C\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u6295\u64F2\u5CA9\u77F3", "\u2193\u2198\u524D\uFF0BC"], ["\u5CA9\u77F3\u96E8", "\u524D\u2193\u2198\uFF0BC"], ["\u91CD\u529B\u64F4\u5F35\uFF0F\u5CA9\u77F3\u9632\u79A6", "\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u7345\u5B50\u5A01", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\uFF0D\u5143\u7D20\uFF1A\u5CA9\u77F3\u3001\u98A8\u3001\u6C34\u3001\u96EA", ""], ["\u7345\u5B50\u596E\u8FC5", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u5343\u9EC3\u91D1\u4E4B\u7345", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u5C71\u5D29\u5730\u88C2", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BC"]], "opfa-bartholomewkuma": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5411\u524D\uFF0F\u5411\u5F8C\u50B3\u9001", "\u524D\u5F8C\u524D\uFF0BA/B"], ["\u8E29\u8E0F", "\u2193\u2193\uFF0BA"], ["\u6975\u9650\u589C\u843DGC", "\u524D\u2193\u2198\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u63A8\u624B\u58D3\u529B\u7832", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5F48\u958B", "\u2193\u2199\u5F8C\uFF0BB"], ["\u6575\u4EBA\u50B3\u9001GC", "\u2193\u2198\u524D\uFF0BB"], ["\u96F7\u5C04\u7206\u767C", "[C\u6309\u4F4F]"], ["\u9396\u5B9A", "\u524D\u2193\u2198\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u8089\u7403\u53CD\u64CA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u731B\u63A8\u58D3\u529B\u7832", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u6539\u9020\u4EBA\u7206\u7834", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u718A\u4E4B\u885D\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA\uFF0BB"], [":\u4F0A\u5A03\u67EF\u592B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-mihawk": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9ED1\u5200\u30FB\u8352\u661F", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["\u7A81\u523A\u64D2\u62FF", "\u524D\u2193\u2198\uFF0BA"], ["\u53CD\u64CA\u65AC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u9023\u7E8C\u8FFD\u65ACGC", "\u2193\u2199\u5F8C\uFF0BB"], ["\u4E0A\u5347\u528D\u64CA", "\u524D\u2193\u2198\uFF0BB"], ["\u9ED1\u5200\u84C4\u52E2", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u9ED1\u5200\u30FB\u88C2\u5730\u65AC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u9ED1\u5200\u30FB\u5967\u7FA9", "\u2193\u2193\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9ED1\u5200\u30FB\u5F37\u5316\u653B\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u4E16\u754C\u6700\u5F37\u65AC\u64CA", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u7B49\u7D1A 2:", ""], ["\u9ED1\u5200\u30FB\u4E00\u9583", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB/C"], [":\u5091\u514B:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-kalifa": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5D50\u8173", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u65CB\u8F49\u6CE1\u6CAB\u8E22", "\u2193\u2199\u5F8C\uFF0BA"], ["\u834A\u68D8\u4E4B\u8DEF", "\u524D\u2193\u2198\uFF0BB"], ["\u834A\u68D8\u97AD\u9677\u9631", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u9EC3\u91D1\u6CE1\u6CAB", "\u5F8C(\u6309\u4F4F)\u524D+C"], ["\u6F6E\u6C50\u6CE2GC", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5D50\u8173\u98A8\u66B4", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6CE1\u6CAB\u5149\u675F", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u6CE1\u6CAB\u7DBF\u7F8A", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"]], "opfa-enel": [[":\u5FC5\u6BBA\u6280:", ""], ["\u96F7\u5149\u6ED1\u884C", "\u2193\u2199\u5F8C\uFF0BA, A, A"], ["\u96F7\u795E\u4E4B\u69CC", "\u524D\u2193\u2198\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u96F7\u9CE5", "\u2193\u2199\u5F8C\uFF0BB"], ["\u96F7\u795E\u4E4B\u69CC", "A"], ["\u653E\u96FB", "B"], ["\u96F7\u96E8", "C"], ["\u89E3\u9664\u9A0E\u4E58", "\u2193\u2193/\u5F8C\u5F8C/\u524D\u524D"], ["\u98DB\u8E8D\u7A81\u64CA", "\u524D\u2193\u2198\uFF0BB"], ["\u653E\u96FB", "\u524D\u2193\u2198\uFF0BC"], ["\u5104\u4F0F\u7279\u653E\u96FBGC", "\u2193\u2199\u5F8C\uFF0BC"], ["\u96F7\u96E8GC", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], ["\u795E\u4E4B\u5236\u88C1", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["Boruto Jambure\uFF08\u8E22\u6280\uFF09", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u795E\u4E4B\u88C1\u6C7A", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["Boruto Amal\uFF08\u8E22\u6280\uFF09", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u96F7\u8FCE", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"]], "opfa-wiper": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7206\u88C2\u62F3GC", "\u524D\u5F8C\u524D\uFF0BA(CAN\u6309\u4F4F)"], ["\u9999\u72C4\u4E9E\u704C\u6454", "\u2193\u2198\u524D\uFF0BA (A or C)"], ["\u885D\u64CA\u8C9D\u30FB\u91CB\u653E", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u9999\u72C4\u4E9E\u7A81\u9032\u819D\u64CA", "\u2193\u2198\u524D\uFF0BB"], ["\u5A01\u9738\u4FEF\u885D\u8E22GC", "\u2193\u2199\u5F8C\uFF0BB, B, B(\u7A7A\u4E2D)"], ["\u706B\u7BAD\u7832\u5C04\u64CA", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u8C9D\u6BBC\u5730\u96F7", "\u2193\u2199\u5F8C\uFF0BC"], ["\u885D\u64CA\u8C9D\u30FB\u84C4\u529B", "\u2193\uFF0BB\uFF0BC (\u6309\u4F4F)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9999\u72C4\u4E9E\u5F37\u8972", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], ["\u524D\u65B9\u71C3\u71D2\u706B\u7BAD\u7832", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u659C\u5411\u71C3\u71D2\u706B\u7BAD\u7832", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u6392\u64CA\u8C9D", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"]], "opfa-jesusburgess": [[":\u5FC5\u6BBA\u6280:", ""], ["\u70B8\u85E5\u62F3", "[A\u6309\u4F4F]"], ["\u65CB\u98A8\u91D1\u81C2\u52FE", "A\uFF0BB\uFF0BC"], ["\u725B\u982D\u885D\u649E", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u5967\u6797\u5E15\u65AF\u8D85\u8D8A", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u98DB\u8EAB\u96D9\u8E22", "[C Hold & Release]"], ["\u53CD\u64CA\u6295\u64F2", "\u5F8C\u2193\u2199\uFF0BC"], ["\u80A9\u625B\u6298\u80CC\u6454", "\u524D\u2193\u2198\uFF0BC"], ["\u7FFB\u6EFE\u6416\u7C43\u704C\u6454GC", "\u2193\u2198\u524D\uFF0BC(\u7A7A\u4E2D)"], ["\u87BA\u65CB\u6253\u6A01\u6454GC", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u539F\u5B50\u8098\u64CA", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u8D85\u7D1A\u53CD\u8F49\u6416\u7C43\u6454", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u8D85\u7D1A\u53CD\u8F49\u87BA\u65CB\u6253\u6A01\u6454", ""], ["\u91CD\u6454\u8E29\u8E0F", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BC"], [":\u9ED1\u9B0D\u5B50:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-jinbei": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9B5A\u4EBA\u864E\u7832", "\u524D\u2193\u2198\uFF0BA"], ["\u864E\u9BAB\u7A81\u8972GC", "\u2193\u2199\u5F8C\uFF0BA"], ["\u9B5A\u4EBA\u4E0A\u52FE\u62F3", "\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u9BAB\u808C\u638C\u5E95", "\u2193\u2199\u5F8C\uFF0BB"], ["\u5409\u8C9D\u723E\u64D2\u62FF", "\u524D\u2193\u2198\uFF0BB"], ["\u4E00\u672C\u80CC\u6454GC", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u64CA\u6C34", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)"], ["\u5411\u4E0A\u64CA\u6C34", "\u2193\u2199\u5F8C\uFF0BC"], ["\u6C34\u5FC3", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9B5A\u4EBA\u9F8D\u864E\u4E82\u821E", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u5510\u8349\u74E6\u6B63\u62F3", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], [":\u7B49\u7D1A 2:", ""], ["\u69CD\u6CE2", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u9BAB\u74E6\u6B63\u62F3", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA\uFF0BC"], [":\u60E1\u9F8D:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-ivankov": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4EBA\u5996\u6B3A\u6575", "\u5F8C\u2193\u2199\uFF0BA[counter]"], ["\u7121\u99C4\u6BDB\u8655\u7406\u62F3GC", "\u524D\u5F8C\u524D_A"], ["\u65CB\u8F49\u7F8E\u5BB9", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u71B1\u98A8\u6D74GC", "\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["\u91DD\u7078\u5730\u7344", "\u524D\u2193\u2198\uFF0BB, B"], ["\u5730\u7344\u5A9A\u773C", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)"], ["\u984F\u9762\u6210\u9577\u8377\u723E\u8499", "\u2193\u2199\u5F8C\uFF0BC"], ["\u6210\u9577\u30FB\u4E0A\u5347\u653B\u64CA", "\u2191\uFF0BC"], ["\u5730\u7344\u5A9A\u773C", "\u524D\uFF0BC"], ["\u6210\u9577\u30FB\u5730\u9762\u653B\u64CA", "\u2193\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u96F7\u5C04\u6CBB\u7642\u62F3", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u4EBA\u5996\u6298\u80CC\u6454", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB"], ["\u5973\u6027\u8377\u723E\u8499", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u9280\u6CB3\u5A9A\u773C", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB\uFF0BC"], [":Mr.2 \u99AE\u30FB\u514B\u96F7\uFF0F\u5927\u718A:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-perona": [[":\u5FC5\u6BBA\u6280:", ""], ["\u5EAB\u99AC\u5E0C\u91CD\u64CA", "\u524D\u2193\u2198\uFF0BA"], ["\u5EAB\u99AC\u5E0C\u9A0E\u4E58\u7A81\u9032", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["\u89E3\u9664\u9A0E\u4E58", "\u2191 / \u2196 / \u2197"], ["\u5E7D\u9748\u5730\u96F7GC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5E7D\u9748\u62CD\u64CA", "\u2193\u2198\u524D\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u62CD\u64CA\uFF08\u5C0D\u624B\u9700\u9644\u6709\u5E7D\u9748\uFF09", "\u2193\u2193\uFF0BB, B, B(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5E7D\u9748\u9632\u8B77", "\u524D\u2193\u2198\uFF0BB"], ["\u56DB\u91CD\u6D88\u6975\u653B\u64CA", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], ["\u5E7D\u9748\u9677\u9631", "\u5F8C\u2193\u2199\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5EAB\u99AC\u5E0C\u72C2\u64CA", "\u2193\u2199\u5F8C\u524D\uFF0BA"], ["\u7279\u5927\u5E7D\u9748", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u9748\u9B42\u51FA\u7AC5", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u9748\u9B42\u7206\u767C", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB\uFF0BC"]], "opfa-geckomoria": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4EA4\u53C9\u526A\u65ACGC", "\u2193\u2198\u524D\uFF0BA"], ["\u5F71\u5B50\u4EA4\u63DB", "\u2193\u2199\u5F8C\uFF0BA"], ["\u5F71\u4E4B\u69CD", "\u524D\u2193\u2198\uFF0BB(\u6309\u4F4F)"], ["\u788E\u7247\u8759\u8760", "\u2193\u2198\u524D\uFF0BB"], ["\u8759\u8760\u9632\u8B77", "A"], ["\u8759\u8760\u54AC\u64CA", "B"], ["\u5F71\u6CD5\u5E2B", "C"], ["\u9ED1\u76D2\u5B50", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u5F71\u5B50\u93C8\u92F8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["\u5F71\u6CD5\u5E2B", "C"], [":\u5FC5\u6BBA\u6280\uFF08\u5F71\u5206\u8EAB\uFF09:", ""], ["\u5927\u58D3\u6BBA", "\u2193\u2198\u524D\uFF0BA"], ["\u5F71\u5B50\u4EA4\u63DB", "\u2193\u2199\u5F8C\uFF0BA"], ["\u8759\u8760\u54AC\u64CA", "\u2193\u2198\u524D\uFF0BB"], ["\u9ED1\u76D2\u5B50", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u5F71\u5B50\u93C8\u92F8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5F71\u5B50\u5F37\u5316", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA"], ["\u5F71\u89D2\u69CD", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u5F71\u6CD5\u5E2B", ""], ["\u5F71\u6CD5\u5E2B\u9023\u64CA", "\u2193\u2198\u524D\u5F8C\uFF0BA"], [":\u7B49\u7D1A 3:", ""], ["\u5F71\u5B50\u96C6\u5408\u5730", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"]], "opfa-boahancock": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E9E\u99AC\u905C\u9023\u64CAGC", "\u2193\u2198\u524D\uFF0BA"], ["", "A[\u2193\uFF0BA][\u2191\uFF0BA]"], ["", "A[\u2193\uFF0BA]"], ["\u7A7A\u4E2D\u4E9E\u99AC\u905C\u9023\u64CAGC", "\u2193\u2199\u5F8C\uFF0BA(\u7A7A\u4E2D)"], ["", "A[\u2193\uFF0BA](\u7A7A\u4E2D)"], ["", "A(\u7A7A\u4E2D)"], ["\u4E5D\u86C7\u7FFB\u8EAB\u8E22", "\u524D\u2193\u2198\uFF0BA"], ["\u85A9\u6D1B\u6885\u7A81\u8972", "\u2193\u2199\u5F8C\uFF0BB"], ["\u9A0E\u4E58\u86C7\u8EAB", "\u524D\u2193\u2198\uFF0BB"], ["\u4E9E\u99AC\u905C\u8E10\u8E0F", "A"], ["\u86C7\u8EAB\u8E22\u64CA", "B"], ["\u86C7\u8EAB\u8E22\u64CA 2", "\u2193\uFF0BB"], ["\u85A9\u6D1B\u6885\u6295\u64F2", "C"], ["\u89E3\u9664\u9A0E\u4E58", "\u2193\u2193/\u524D\u524D/\u5F8C\u5F8C"], ["\u7BAD\u96E8", "\u2193\u2198\u524D\uFF0BC"], ["\u4E0D\u53EF\u80FD\u7684\u5FC3\u81DF", "\u2193\u2193\u2199\uFF0BC"], ["\u9B45\u60D1\u4E4B\u7BAD", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u4FD8\u865C\u4E4B\u7BAD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u8FF7\u6200\u7518\u98A8", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u9999\u6C34\u80A1\u9AA8\u8E22", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"]], "opfa-doflamingo": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7DDA\u7DDA\u7A81\u9032", "\u5F8C\u2199\u2193\u2198\u524D\uFF0BA"], ["\u4E94\u8272\u7DDAGC", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u591A\u91CD\u7DDA\u8E0F", "\u524D\u5F8C\u524D\uFF0BB (CAN\u6309\u4F4F or B, B, B)"], ["\u92F8\u7DDA", "\u2193\u2199\u5F8C\uFF0BB(\u7A7A\u4E2D)"], ["Full Blight\uFF08\u7DDA\u6280\uFF09", "\u5F8C\u2193\u2199\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u8718\u86DB\u4E4B\u5DE2", "\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u8D85\u64CA\u7D5E\u97AD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], [":\u7B49\u7D1A 2:", ""], ["\u9CE5\u7C60", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], ["\u5F71\u9A0E\u7DDA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u795E\u8056\u51F6\u5F48", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BC"]], "opfa-enel-amaru": [[":\u5FC5\u6BBA\u6280:", ""], ["\u96F7\u5149\u6ED1\u884C", "\u2193\u2199\u5F8C\uFF0BA, A, A"], ["\u96F7\u795E\u4E4B\u69CC", "\u524D\u2193\u2198\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u96F7\u9CE5", "\u2193\u2199\u5F8C\uFF0BB"], ["\u96F7\u795E\u4E4B\u69CC", "A"], ["\u653E\u96FB", "B"], ["\u96F7\u96E8", "C"], ["\u89E3\u9664\u9A0E\u4E58", "\u2193\u2193/\u5F8C\u5F8C/\u524D\u524D"], ["\u98DB\u8E8D\u7A81\u64CA", "\u524D\u2193\u2198\uFF0BB"], ["\u653E\u96FB", "\u524D\u2193\u2198\uFF0BC"], ["\u5104\u4F0F\u7279\u653E\u96FBGC", "\u2193\u2199\u5F8C\uFF0BC"], ["\u96F7\u96E8GC", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], ["\u795E\u4E4B\u5236\u88C1", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["Boruto Jambure\uFF08\u8E22\u6280\uFF09", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC"], ["\u795E\u4E4B\u88C1\u6C7A", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["Boruto Amal\uFF08\u8E22\u6280\uFF09", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u96F7\u8FCE", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"]], "opfa-luffy-eastblue": [[":\u5FC5\u6BBA\u6280:", ""], ["\u7A81\u9032\u62F3", "\u524D\u524D\uFF0BA"], ["\u6A61\u81A0\u6A5F\u95DC\u69CD", "A\u9023\u6309(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0\u5F48\u5F13", "\u524D\u2198\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u7A7A\u4E2D\u6A61\u81A0\u6A5F\u95DC\u69CD", "A"], ["\u97AD\u64CA", "B"], ["\u6A61\u81A0\u706B\u7BAD", "C"], ["\u6A61\u81A0\u6C23\u7403", "\u2193\u2199\u5F8C\uFF0B[A\u6309\u4F4F]"], ["\u8E29\u8E0FGC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u788E\u77F3\u9318", "\u2193\u2198\u524D\uFF0BB(\u7A7A\u4E2D)"], ["\u6A61\u81A0\u69CD", "[C\u6309\u4F4F]"], ["\u5954\u8DD1\u706B\u7BAD\u7832", "\u524D\u524D\uFF0BC"], ["\u6A61\u81A0\u706B\u7BAD\u7832", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u706B\u7BAD\u64D2\u62FF", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u706B\u7BAD\u4E0A\u5347", "\u5F8C\u2193\u2199\uFF0BC"], ["\u6A61\u81A0\u706B\u7BAD", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], [":\u5FC5\u6BBA\u6280\uFF08\u4E8C\u6A94\uFF09:", ""], ["\u6A61\u81A0JET\u6A5F\u95DC\u69CD", "A\u9023\u6309(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u6230\u65A7GC", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u69CD", "[C\u6309\u4F4F]"], ["\u6A61\u81A0JET\u706B\u7BAD\u7832", "\u2193\u2198\u524D\uFF0BC(CAN\u6309\u4F4F)(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6A61\u81A0JET\u706B\u7BAD", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], [":\u5FC5\u6BBA\u6280\uFF08\u4E09\u6A94\uFF09:", ""], ["\u6A61\u81A0\u5DE8\u4EBA\u6B65\u69CD", "\u2193\u2198\u524D\uFF0BA"], ["\u6A61\u81A0\u5DE8\u4EBA\u6230\u65A7", "\u2193\u2199\u5F8C\uFF0BB(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E09\u6A94\u7D42\u7D50\u6280", "C"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u6A61\u81A0\u6B65\u69CD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u6A61\u81A0\u66B4\u98A8\u96E8", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E8C\u6A94\uFF3B\u578B\u614B\uFF3D", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BA/B"], ["\u4E09\u6A94\uFF3B\u578B\u614B\uFF3D", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u6A61\u81A0JET\u5168\u529B\u6A5F\u95DC\u69CD", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u6A61\u81A0\u5DE8\u4EBAJET\u7832\u5F48", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB\uFF0BC"], ["\u6A61\u81A0\u5DE8\u4EBA\u706B\u7BAD\u7832", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB\uFF0BC"], [":\u7D22\u9686\uFF0F\u5A1C\u7F8E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-nami-eastblue": [[":\u5FC5\u6BBA\u6280:", ""], [":\u71B1\u6C23\u68D2:", ""], ["\u65CB\u98A8\u5929\u5019", "\u2193\u2198\u524D\uFF0BA"], ["\u65CB\u98A8\u7206\u767C", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BA"], ["+ \u51B7\u6C23\u5929\u5019", ""], ["= \u51B0\u67F1", ""], [":\u51B7\u6C23\u68D2:", ""], ["\u6D77\u5E02\u8703\u6A13\u5929\u5019GC", "\u2193\u2199\u5F8C\uFF0BB"], ["\u5A1C\u7F8E\u51FA\u73FE", "B"], ["\u51B7\u6C23\u5929\u5019", "\u524D\u2193\u2198\uFF0BB"], ["+ \u65CB\u98A8\u5929\u5019", ""], ["= \u66B4\u98A8\u96EA", ""], [":\u96F7\u96FB\u68D2:", ""], ["\u63EE\u81C2", "\u524D\u2193\u2198\uFF0BC"], ["+ \u96F7\u96FB\u84C4\u529B", "\u2193\uFF0BC"], ["= \u96F7\u64CA", ""], ["\u70CF\u96F2\u5929\u5019", "\u2193\u2199\u5F8C\uFF0BC"], ["+ \u63EE\u81C2", ""], ["= \u96F7\u96FB\u9396\u93C8", ""], ["\u6CE8\u610F\uFF1A\u71B1\u6C23\u68D2\u5FC5\u6BBA\u6280\u7121\u6CD5\u540C\u6642\u4F7F\u7528", ""], ["\u6CE8\u610F\uFF1A\u51B7\u6C23\u68D2\u5FC5\u6BBA\u6280\u7121\u6CD5\u540C\u6642\u4F7F\u7528", ""], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5A1C\u7F8E\u4E4B\u6012", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA"], ["\u5A01\u9738\u7A81\u9032", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], [":\u7B49\u7D1A 2:", ""], ["\u6D77\u5E02\u8703\u6A13", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB\uFF0BC"], ["\u96F7\u96FB\u5929\u5019", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u96F7\u5149\u69CD\u5929\u5019", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], [":\u9B6F\u592B\uFF0F\u9999\u5409\u58EB:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-sanji-eastblue": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E09\u9EDE\u5207\u5206\u8E22GC", "\u2193\u2198\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4E8C\u7D1A\u788E\u8089", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u5BB4\u6703\u684C\u8E22\u64CA\u5957\u9910", "\u2193\u2199\u5F8C\uFF0BA"], ["\u4E32\u71D2", "\u2193\u2199\u5F8C\uFF0BA/B(\u7A7A\u4E2D)"], ["\u788E\u9871\u64CA", "\u2198\uFF0BB"], ["\u7F8A\u8089SHOT", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u788E\u8089", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u5C0F\u725B\u8089SHOT", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BB"], ["Shishinaba Shoot\uFF08\u8E22\u6280\uFF09", "[B\u6309\u4F4F]"], ["Boquetier Shoot\uFF08\u8E22\u6280\uFF09", "\u524D\u2193\u2198\uFF0BB"], ["\u60E1\u9B54\u98A8\u8173", "C"], [":\u5FC5\u6BBA\u6280\uFF08\u60E1\u9B54\u98A8\u8173\uFF09:", ""], ["\u4E00\u7D1A\u788E\u8089", "\u524D\u5F8C\u524D\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u6CB9\u70B8\u62FC\u76E4GC", "\u2193\u2199\u5F8C\uFF0BA"], ["\u60E1\u9B54\u8E29\u8E0F", "\u2193\u2199\u5F8C\uFF0BA/B(\u7A7A\u4E2D)"], ["\u60E1\u9B54\u8E29\u8E0FGC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u706B\u7130\u4E0A\u8E22", "\u524D\u2193\u2198\uFF0BB"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u5BB4\u6703\u8E22\u64CA", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BA/B"], ["\u756B\u9F8D\u9EDE\u775BSHOT", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BB(\u6309\u4F4FOK)"], ["\u53EF\u929C\u63A5\u60E1\u9B54\u98A8\u8173\u67B6\u52E2", ""], [":\u7B49\u7D1A 2:", ""], ["\u9E7F\u8089SHOT", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA\uFF0BB"], ["\u53EF\u9078\u64C7\u5411\u5DE6\u6216\u5411\u53F3\u653B\u64CA", ""], ["\u53EF\u929C\u63A5\u60E1\u9B54\u98A8\u8173\u67B6\u52E2", ""], [":\u7B49\u7D1A 3:", ""], ["\u9695\u77F3\u91CD\u64CA", "\u2193\u2198\u524D\u2198\u2193\u2199\u5F8C\uFF0BA\uFF0BB"], [":\u7D22\u9686\uFF0F\u5A1C\u7F8E:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-sogeking": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9435\u84BA\u85DC\u5730\u7344", "\u2193\u2198\u524D\uFF0BA"], ["\u74E6\u65AF\u8C9D", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u80E1\u6912\u661F", "\u2193\u2193\uFF0BA"], ["\u74E6\u65AF\u8C9D", "A"], ["\u91CD\u9318", "B"], ["\u706B\u85E5\u661F", "C"], ["\u9A19\u4EBA\u5E03\u9435\u939A", "\u524D\u2193\u2198\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u84C4\u529B", "\u2193(\u6309\u4F4F)\uFF0BB\uFF0BC"], ["\u9583\u5149\u8C9D", "\u524D\u5F8C\u524D\uFF0BB"], ["\u98A8\u8C9D", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u706B\u85E5\u661F", "\u524D\u2193\u2198\uFF0BC"], ["\u8FA3\u6912\u661F\uFF0F(\u7A7A\u4E2D)\u4ED9\u4EBA\u638C\u661F", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4ED9\u4EBA\u638C\u661FGC", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9A19\u4EBA\u5E03\u9EC3\u91D1\u9435\u939A", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u91CB\u653E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u624B\u88CF\u528D\u6D41\u661F\u7FA4", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u72D9\u64CA\u738B\u30FB\u706B\u9CE5\u661F", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u55AC\u5DF4\uFF0F\u4F5B\u6717\u57FA:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-usopp-eastblue": [[":\u5FC5\u6BBA\u6280:", ""], ["\u9435\u84BA\u85DC\u5730\u7344", "\u2193\u2198\u524D\uFF0BA"], ["\u74E6\u65AF\u8C9D", "\u2193\u2199\u5F8C\uFF0BA(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u80E1\u6912\u661F", "\u2193\u2193\uFF0BA"], ["\u74E6\u65AF\u8C9D", "A"], ["\u91CD\u9318", "B"], ["\u706B\u85E5\u661F", "C"], ["\u9A19\u4EBA\u5E03\u9435\u939A", "\u524D\u2193\u2198\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u84C4\u529B", "\u2193(\u6309\u4F4F)\uFF0BB\uFF0BC"], ["\u9583\u5149\u8C9D", "\u524D\u5F8C\u524D\uFF0BB"], ["\u98A8\u8C9D", "\u2193(\u6309\u4F4F)\u2191\uFF0BB"], ["\u706B\u85E5\u661F", "\u524D\u2193\u2198\uFF0BC"], ["\u8FA3\u6912\u661F\uFF0F(\u7A7A\u4E2D)\u4ED9\u4EBA\u638C\u661F", "\u2193\u2199\u5F8C\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], ["\u4ED9\u4EBA\u638C\u661FGC", "\u2193\u2198\u524D\uFF0BC(\u53EF\u7A7A\u4E2D\u4F7F\u7528)"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u9A19\u4EBA\u5E03\u9EC3\u91D1\u9435\u939A", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u885D\u64CA\u8C9D\u30FB\u91CB\u653E", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BB"], ["\u624B\u88CF\u528D\u6D41\u661F\u7FA4", "\u524D\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u7B49\u7D1A 3:", ""], ["\u72D9\u64CA\u738B\u30FB\u706B\u9CE5\u661F", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u55AC\u5DF4\uFF0F\u4F5B\u6717\u57FA:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]], "opfa-zoro-eastblue": [[":\u5FC5\u6BBA\u6280:", ""], ["\u4E09\u5341\u516D\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BA"], ["\u7345\u5B50\u6B4C\u6B4C", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BA"], ["\u7345\u5B50\u6B4C\u6B4C\u30FB\u7A81\u9032", "\u524D(\u6309\u4F4F)"], ["\u4E0A\u5347\u7A81\u523A", "\u524D\u524D\uFF0BB"], ["\u4E03\u5341\u4E8C\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BB"], ["\u4E8C\u65AC", "\u5F8C\uFF0BB"], ["\u767B\u6A13\uFF0F\u61C9\u767B\u6A13GC", "\u2193(\u6309\u4F4F)\u2191\uFF0BB/\u2193\uFF0BB"], ["\u7F85\u751F\u9580", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BB"], ["\u91CD\u91CF\u65AC\u64CA", "\u524D\u524D\uFF0BC"], ["\u767E\u516B\u7169\u60F1\u9CF3", "\u2193\u2198\u524D\uFF0BC"], ["\u864E\u72E9", "[C\u6309\u4F4F]"], ["\u9F8D\u6372\u98A8", "\u524D\u2198\u2193\u2199\u5F8C\uFF0BC"], ["\u591C\u53C9\u70CF", "\u2193\u2198\u524D\uFF0BC(\u7A7A\u4E2D)"], ["\u5927\u4F5B\u65ACGC", "\u2193\u2199\u5F8C\uFF0BC(\u7A7A\u4E2D)"], ["\u9B3C\u65AC", "\u5F8C(\u6309\u4F4F)\u524D\uFF0BC"], [":\u8D85\u5FC5\u6BBA\u6280:", ":\u7B49\u7D1A 1:"], ["\u98DB\u9F8D\u706B\u7130", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BA(\u7A7A\u4E2D)"], ["\u6FC1\u9152", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BB"], ["\u8C79\u7434\u7389", "\u2193\u2199\u5F8C\u2193\u2199\u5F8C\uFF0BC"], [":\u7B49\u7D1A 2:", ""], ["\u4E09\u5343\u4E16\u754C", "\u5F8C[\u6309\u4F4F]\u524D\u5F8C\u524D\uFF0BA\uFF0BB"], [":\u7B49\u7D1A 3:", ""], ["\u963F\u4FEE\u7F85\u30FB\u58F9\u9727\u9280", "\u2193\u2199\u5F8C\u2199\u2193\u2198\u524D\uFF0BC"], [":\u9B6F\u592B\uFF0F\u9999\u5409\u58EB:", ":\u7B49\u7D1A 2:"], ["\u5408\u9AD4\u8D85\u5FC5\u6BBA\u6280", "\u2193\u2198\u524D\u2193\u2198\u524D\uFF0BX"]] };
    }
  });

  // public/board-fighting/installed-entry.mjs
  async function checkedBytes(url, pin, signal, expectedSize) {
    const response = await fetch(url, { signal, credentials: "omit", redirect: "error" });
    if (!response.ok) throw new Error("\u5B89\u88DD\u7684\u683C\u9B25\u6A94\u6848\u7121\u6CD5\u8B80\u53D6\u3002");
    const declared = response.headers.get("content-length");
    if (expectedSize !== void 0 && declared !== null && !response.headers.has("content-encoding") && Number(declared) !== expectedSize)
      throw new Error("\u683C\u9B25\u6A94\u6848\u9577\u5EA6\u8207\u6E05\u55AE\u4E0D\u7B26\u3002");
    const bytes = await response.arrayBuffer();
    if (expectedSize !== void 0 && bytes.byteLength !== expectedSize) throw new Error("\u683C\u9B25\u6A94\u6848\u672A\u5B8C\u6574\u4E0B\u8F09\u3002");
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("") !== pin) {
      throw new Error("\u683C\u9B25\u6A94\u6848\u8207\u672C\u5834\u6307\u5B9A\u7684\u7248\u672C\u4E0D\u7B26\u3002");
    }
    return bytes;
  }
  async function loadScript(base, [name, hex], signal) {
    const script = document.createElement("script");
    script.src = new URL(name, base);
    script.integrity = "sha256-" + btoa(String.fromCharCode(...hex.match(/../g).map((s) => parseInt(s, 16))));
    script.crossOrigin = "anonymous";
    await new Promise((resolve, reject) => {
      signal.throwIfAborted();
      const stop = () => {
        script.remove();
        reject(signal.reason);
      };
      const finish = (callback) => {
        signal.removeEventListener("abort", stop);
        callback();
      };
      script.onload = () => finish(resolve);
      script.onerror = () => finish(() => reject(new Error("\u5DF2\u5B89\u88DD\u7684\u683C\u9B25\u57F7\u884C\u6A94\u9A57\u8B49\u5931\u6557\u3002")));
      signal.addEventListener("abort", stop, { once: true });
      document.head.append(script);
    });
  }
  async function writeMember(fs, member, data, signal) {
    let directory = "/ikemen";
    const parts = member.split("/");
    for (const part of parts.slice(0, -1)) {
      directory += "/" + part;
      try {
        await fsCall(fs, "mkdir", directory, 493);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
    const fd = await fsCall(fs, "open", "/ikemen/" + member, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC, 420);
    try {
      for (let offset = 0; offset < data.length; ) {
        signal.throwIfAborted();
        const count = await fsCall(fs, "write", fd, data, offset, data.length - offset, offset);
        if (!(count > 0 && count <= data.length - offset)) throw new Error("\u683C\u9B25\u8CC7\u6599\u88DD\u8F09\u4E2D\u65B7\u3002");
        offset += count;
      }
    } finally {
      await fsCall(fs, "close", fd);
    }
  }
  async function prepareInstalledEntry({ request, featureBase, signal, post, press, fighters, onLoading, onPlaying, onDisconnect, onWaiting, onWatchEnd }) {
    if (request.providerVersion === installedVersion && request.mode === "online" && request.role === "spectator") {
      return async function observe() {
        const video = document.createElement("video");
        video.id = "ikemen-canvas";
        video.autoplay = true;
        video.playsInline = true;
        video.muted = true;
        document.getElementById("screen").replaceWith(video);
        onLoading();
        onWaiting();
        await watchTournament({ request, featureBase, signal, video, onPlaying });
        onWatchEnd();
      };
    }
    if (request.providerVersion !== installedVersion || request.role !== "host" && !(request.mode === "online" && request.role === "guest") || !["versusCpu", "cpuVsCpu", "online", "local"].includes(request.mode)) {
      throw new Error("\u76EE\u524D\u7684\u539F\u6A94\u683C\u9B25\u5305\u672A\u5305\u542B\u672C\u5834\u7D44\u5408\u3002");
    }
    const base = new URL("./installed/" + installed_content_default2.contentId + "/", featureBase);
    const read = ([path2, sha]) => checkedBytes(new URL(path2, base), sha, signal);
    function readMoveList(id) {
      return (installed_moves_default[id] || []).map(([name, input]) => [name, input].filter(Boolean).join(" ")).join("\n");
    }
    return async function start() {
      onLoading();
      const [catalog, source] = await Promise.all([files.roster, files.index].map(async (descriptor) => JSON.parse(new TextDecoder().decode(await read(descriptor)))));
      const playable = sourceSelection(catalog, fighters);
      let practiceStage;
      if (request.eventId.startsWith("practice:") && !request.p1.character && !request.p2.character) {
        const [p1, p2, stage2] = await selectPracticePair({ fighters: playable, stages: catalog.stages, featureBase, signal, readMoveList });
        practiceStage = stage2 || void 0;
        request = { ...request, p1: { ...request.p1, character: p1 }, p2: { ...request.p2, character: p2 } };
      }
      onLoading();
      const bout = describeBout(catalog, request, { stageId: practiceStage, resultFile: "save/voyage-check/result.txt" });
      const stageId = bout.stage;
      const paths = /* @__PURE__ */ new Set();
      for (const id of [bout.p1Character, bout.p2Character]) {
        const fighter = catalog.fighters.find((row) => !row.variantOf && row.id === id);
        for (const member of source.profiles[fighter.definition]) paths.add(member);
      }
      const stage = catalog.stages.find((row) => row.id === stageId);
      for (const member of source.stages[stage.definition]) paths.add(member);
      const archiveUrl = new URL(archive.name, base);
      const head = await fetch(archiveUrl, { method: "HEAD", signal, credentials: "omit", redirect: "error" });
      if (!head.ok || head.headers.get("ETag") !== '"' + archive.sha256 + '"' || Number(head.headers.get("Content-Length")) !== archive.bytes || head.headers.get("Accept-Ranges") !== "bytes") throw new Error("\u683C\u9B25\u8CC7\u6599\u5305\u7248\u672C\u6216\u5206\u6BB5\u8B80\u53D6\u4E0D\u76F8\u7B26\u3002");
      const [engineBytes, hooks] = await Promise.all([read(request.mode === "online" ? files.online : files.core), read(request.mode === "online" ? files.onlineHooks : files.hooks)]);
      await loadScript(base, files.go, signal);
      await loadScript(base, files.fs, signal);
      signal.throwIfAborted();
      const mounted = await window.mountZipIndex(archiveUrl.href, "/ikemen");
      if (!mounted.lazy || mounted.total !== archive.bytes) throw new Error("\u683C\u9B25\u8CC7\u6599\u88DD\u8F09\u5931\u6557\u3002");
      const members = [];
      for (const member of paths) {
        const row = source.files[member];
        if (!row || member.includes("\\") || member.split("/").some((part) => !part || part === "." || part === ".."))
          throw new Error("\u683C\u9B25\u6A94\u6848\u6E05\u55AE\u7121\u6548\u3002");
        if (!row.base) members.push({ member, row });
      }
      const common = [
        "font/zh-TW/MicrosoftJhengHei-local.ttf",
        "data/fightfx.sff",
        "data/fight.sff",
        "data/fight.snd",
        "data/common.snd"
      ];
      members.sort((a, b) => b.row.bytes - a.row.bytes);
      members.unshift(...common.map((member) => ({ member })));
      let next = 0, loaded = 0, failure;
      async function loadMember() {
        while (!failure && next < members.length) {
          const { member, row } = members[next++];
          try {
            signal.throwIfAborted();
            if (row) {
              const data = await checkedBytes(new URL("files/" + row.sha256, base), row.sha256, signal, row.bytes);
              signal.throwIfAborted();
              await writeMember(window.fs, member, new Uint8Array(data), signal);
            } else {
              const fd = await fsCall(window.fs, "open", "/ikemen/" + member, window.fs.constants.O_RDONLY, 0);
              await fsCall(window.fs, "close", fd);
            }
            onLoading(++loaded, members.length);
          } catch (error) {
            failure ??= error;
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(3, members.length) }, loadMember));
      if (failure) throw failure;
      await window.mountZipBuffer(new Uint8Array(hooks), "/ikemen");
      signal.throwIfAborted();
      const canvas = document.getElementById("screen");
      canvas.id = "ikemen-canvas";
      const controls = document.getElementById("touch");
      const panel = controls.querySelector('[data-control-side="p1"]');
      const visible = request.mode !== "cpuVsCpu" && (navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches);
      controls.hidden = !visible;
      document.body.classList.toggle("touch-mode", visible);
      const inputs2 = new AbortController();
      const stop = () => inputs2.abort();
      signal.addEventListener("abort", stop, { once: true });
      if (request.mode === "local" && visible) {
        document.body.classList.add("local-touch");
        let second = controls.querySelector('[data-control-side="p2"]');
        if (!second) {
          second = panel.cloneNode(true);
          second.dataset.controlSide = "p2";
          controls.append(second);
        }
        const p2Keys = {
          KeyW: "ArrowUp",
          KeyA: "ArrowLeft",
          KeyS: "ArrowDown",
          KeyD: "ArrowRight",
          KeyU: "Digit1",
          KeyI: "Digit2",
          KeyO: "Digit3",
          KeyJ: "Digit4",
          KeyK: "Digit5",
          KeyL: "Digit6",
          KeyP: "Digit7",
          Enter: "Digit8"
        };
        bindIkemenTouch(second, (key, down) => press(p2Keys[key], down), inputs2.signal);
      }
      bindIkemenTouch(panel, press, inputs2.signal);
      let link;
      let finished = false;
      try {
        if (request.mode === "online") {
          onWaiting();
          link = await openTournamentLink({
            request,
            featureBase,
            signal,
            onRoom: (roomCode) => post("room-created", { roomCode }),
            onDisconnect: (error) => {
              if (!finished && !signal.aborted) onDisconnect(error);
            }
          });
          window.VoyageIkemenLink = link;
        }
        const result = await runInstalledWebMatch({ catalog, request, stageId, engineBytes, signal, onStarted: (event) => {
          onPlaying();
          document.body.dataset.fightingPhase = "fight";
          post(event.type, event.data);
        } });
        signal.throwIfAborted();
        finished = true;
        link == null ? void 0 : link.finishWatching();
        post(result.type, result.data);
      } finally {
        if (link) {
          delete window.VoyageIkemenLink;
          if (!finished) link.close();
        }
        stop();
        signal.removeEventListener("abort", stop);
        controls.hidden = true;
      }
    };
  }
  async function openOriginalBattle({ request, featureBase, signal, post, press, begin, status, statusText, fail, build, takeControls }) {
    var _a, _b;
    const response = await fetch(new URL("installed-provider.json", featureBase), { credentials: "omit", redirect: "error", signal });
    if (!response.ok) throw new Error("\u7121\u6CD5\u78BA\u8A8D\u672C\u5834\u7684\u683C\u9B25\u7248\u672C\u3002");
    const provider = await response.json();
    if (!provider.available || provider.version !== installedVersion || provider.viewerBuild !== build || ((_a = provider.installedContent) == null ? void 0 : _a.indexSha256) !== files.index[1] || ((_b = provider.fighters) == null ? void 0 : _b.length) !== 61)
      throw new Error("\u672C\u5834\u6307\u5B9A\u7684 OPFA \u5F15\u64CE\u5C1A\u672A\u5C31\u7DD2\u3002");
    const start = await prepareInstalledEntry({
      request,
      featureBase,
      signal,
      post,
      press,
      fighters: provider.fighters,
      onLoading(done, total) {
        statusText.textContent = total ? `\u6B63\u5728\u8F09\u5165\u89D2\u8272\u8207\u5834\u5730\uFF08${done}\uFF0F${total}\uFF09` : "\u6B63\u5728\u8F09\u5165\u5169\u4F4D\u89D2\u8272\u3001\u5834\u5730\u8207\u539F\u4F5C\u683C\u9B25\u5F15\u64CE\u2026";
        status.hidden = false;
      },
      onWatchEnd() {
        statusText.textContent = "\u89C0\u6230\u5DF2\u7D50\u675F\uFF0C\u53EF\u4EE5\u8FD4\u56DE\u8CFD\u7A0B\u3002";
        status.hidden = false;
      },
      onDisconnect: fail,
      onWaiting() {
        statusText.textContent = "\u7B49\u5019\u53E6\u4E00\u4F4D\u73A9\u5BB6\u9032\u5165\u9019\u5834\u5C0D\u6230\u2026";
      },
      onPlaying() {
        status.hidden = true;
      }
    });
    takeControls();
    statusText.textContent = request.eventId.startsWith("practice:") ? "\u9078\u64C7\u51FA\u6230\u89D2\u8272\u8207\u966A\u7DF4\u89D2\u8272\u3002" : "\u5C0D\u6230\u5DF2\u6E96\u5099\u597D\u3002";
    begin.addEventListener("click", async () => {
      begin.hidden = true;
      status.hidden = true;
      try {
        await start();
      } catch (error) {
        if (!signal.aborted) fail(error);
      }
    }, { once: true, signal });
    post("ready");
    begin.hidden = false;
    if (request.mode === "cpuVsCpu") begin.click();
  }
  var files, archive;
  var init_installed_entry = __esm({
    "public/board-fighting/installed-entry.mjs"() {
      init_ikemen_touch();
      init_ikemen_match();
      init_ikemen_web_match();
      init_installed_net();
      init_installed_picker();
      init_installed_content2();
      init_installed_moves();
      ({ files, archive } = installed_content_default2);
    }
  });

  // public/board-fighting/historic-roster.json
  var historic_roster_default;
  var init_historic_roster = __esm({
    "public/board-fighting/historic-roster.json"() {
      historic_roster_default = { schema: 1, source: { url: "/board-fighting/vendor/one-piexel-848d-25f23d4e96471a19/assets/characters-C7Id31YV.js", sha256: "a4b51e0609e81c3e50a6f0549d75cca418f5764890dc399c1f2c5262b26440ad" }, fighters: [{ id: "ace", name: "\u827E\u65AF", originalName: "Ace", title: "\u706B\u62F3" }, { id: "akainu", name: "\u8D64\u72AC", originalName: "Akainu", title: "\u6D77\u8ECD\u4E0A\u5C07" }, { id: "aokiji", name: "\u9752\u96C9", originalName: "Aokiji", title: "\u51B0\u4E4B\u4E0A\u5C07" }, { id: "arlong", name: "\u60E1\u9F8D", originalName: "Arlong", title: "\u60E1\u9F8D\u6A02\u5712\u4E4B\u4E3B" }, { id: "blackbeard", name: "\u9ED1\u9B0D\u5B50", originalName: "Barbe Noire", title: "\u9ED1\u6697\u679C\u5BE6" }, { id: "brook", name: "\u5E03\u9B6F\u514B", originalName: "Brook", title: "\u9748\u9B42\u4E4B\u738B" }, { id: "buggy", name: "\u5DF4\u5947", originalName: "Buggy", title: "\u5C0F\u4E11" }, { id: "caribou", name: "\u5361\u91CC\u5E03", originalName: "Caribou", title: "\u6FD5\u9AEE" }, { id: "chopper", name: "\u55AC\u5DF4", originalName: "Chopper", title: "\u8239\u91AB" }, { id: "coby", name: "\u514B\u6BD4", originalName: "Coby", title: "\u6D77\u8ECD\u65B0\u79C0" }, { id: "crocodile", name: "\u514B\u6D1B\u514B\u9054\u723E", originalName: "Crocodile", title: "\u524D\u738B\u4E0B\u4E03\u6B66\u6D77" }, { id: "doflamingo", name: "\u591A\u4F5B\u6717\u660E\u54E5", originalName: "Doflamingo", title: "\u5929\u591C\u53C9" }, { id: "drake", name: "X\u30FB\u591A\u96F7\u53E4", originalName: "X Drake", title: "\u8D64\u65D7" }, { id: "enel", name: "\u827E\u5C3C\u8DEF", originalName: "Enel", title: "\u7A7A\u5CF6\u4E4B\u795E" }, { id: "foxy", name: "\u9280\u72D0\u5F17\u514B\u897F", originalName: "Foxy", title: "\u9280\u72D0" }, { id: "franky", name: "\u4F5B\u6717\u57FA", originalName: "Franky", title: "\u6851\u5C3C\u865F\u6539\u9020\u4EBA" }, { id: "garp", name: "\u5361\u666E", originalName: "Garp", title: "\u6D77\u8ECD\u82F1\u96C4" }, { id: "hancock", name: "\u6F22\u8003\u514B", originalName: "Hancock", title: "\u6D77\u8CCA\u5973\u5E1D" }, { id: "hody", name: "\u970D\u8FEA\u30FB\u74CA\u65AF", originalName: "Hody Jones", title: "\u55D1\u85E5\u9B5A\u4EBA" }, { id: "ivankov", name: "\u4F0A\u5A03\u79D1\u592B", originalName: "Ivankov", title: "\u5361\u99AC\u5E15\u5361\u5973\u738B" }, { id: "jinbei", name: "\u5409\u8C9D\u723E", originalName: "Jinbei", title: "\u6D77\u4FE0" }, { id: "kaido", name: "\u51F1\u591A", originalName: "Kaido", title: "\u767E\u7378\u56DB\u7687" }, { id: "kaku", name: "\u5361\u53E4", originalName: "Kaku", title: "CP9\u9577\u9838\u9E7F" }, { id: "katakuri", name: "\u5361\u5854\u5EAB\u6817", originalName: "Katakuri", title: "\u5927\u5ABD\u4E4B\u5B50" }, { id: "kid", name: "\u57FA\u5FB7", originalName: "Kid", title: "\u78C1\u529B\u8239\u9577" }, { id: "killer", name: "\u57FA\u62C9", originalName: "Killer", title: "\u6BBA\u622E\u6B66\u4EBA" }, { id: "kizaru", name: "\u9EC3\u733F", originalName: "Kizaru", title: "\u5149\u4E4B\u4E0A\u5C07" }, { id: "kuma", name: "\u718A", originalName: "Kuma", title: "\u66B4\u541B" }, { id: "kuro", name: "\u514B\u6D1B", originalName: "Kuro", title: "\u767E\u8A08\u514B\u6D1B" }, { id: "law", name: "\u7F85", originalName: "Law", title: "\u6B7B\u4EA1\u5916\u79D1\u91AB\u751F" }, { id: "lucci", name: "\u8DEF\u57FA", originalName: "Rob Lucci", title: "CP9\u6697\u6BBA\u8005" }, { id: "luffy", name: "\u9B6F\u592B", originalName: "Luffy", title: "\u8349\u5E3D" }, { id: "magellan", name: "\u9EA5\u54F2\u502B", originalName: "Magellan", title: "\u63A8\u9032\u57CE\u7F72\u9577" }, { id: "marco", name: "\u99AC\u53EF", originalName: "Marco", title: "\u4E0D\u6B7B\u9CE5" }, { id: "mihawk", name: "\u9DF9\u773C", originalName: "Mihawk", title: "\u4E16\u754C\u6700\u5F37\u528D\u58EB" }, { id: "morgan", name: "\u8499\u5361", originalName: "Morgan", title: "\u65A7\u624B\u4E0A\u6821" }, { id: "mr1", name: "Mr.1", originalName: "Mr. 1", title: "\u9054\u8332\xB7\u6CE2\u6D85\u58EB" }, { id: "mr2", name: "Mr.2", originalName: "Mr. 2", title: "\u99AE\u514B\u96F7" }, { id: "nami", name: "\u5A1C\u7F8E", originalName: "Nami", title: "\u5C0F\u8CCA\u8C93" }, { id: "perona", name: "\u4F69\u7F85\u5A1C", originalName: "Perona", title: "\u5E7D\u9748\u516C\u4E3B" }, { id: "robin", name: "\u7F85\u8CD3", originalName: "Robin", title: "\u60E1\u9B54\u4E4B\u5B50" }, { id: "roger", name: "\u54E5\u723E\xB7D\xB7\u7F85\u5091", originalName: "Gol D. Roger", title: "\u6D77\u8CCA\u738B" }, { id: "sanji", name: "\u9999\u5409\u58EB", originalName: "Sanji", title: "\u9ED1\u8173" }, { id: "shanks", name: "\u9999\u514B\u65AF", originalName: "Shanks", title: "\u7D05\u9AEE" }, { id: "shiki", name: "\u53F2\u57FA", originalName: "Shiki", title: "\u91D1\u7345\u5B50" }, { id: "smoker", name: "\u65AF\u6469\u683C", originalName: "Smoker", title: "\u767D\u7375\u4EBA" }, { id: "tashigi", name: "\u9054\u7D72\u742A", originalName: "Tashigi", title: "\u6D77\u8ECD\u5973\u528D\u58EB" }, { id: "usopp", name: "\u9A19\u4EBA\u5E03", originalName: "Usopp", title: "\u72D9\u64CA\u4E4B\u738B" }, { id: "vanderdecken", name: "\u73ED\u5854\xB7\u6234\u80AF", originalName: "Vander Decken", title: "\u98DB\u7FD4\u7684\u8377\u862D\u4EBA" }, { id: "vivi", name: "\u8587\u8587", originalName: "Vivi", title: "\u963F\u62C9\u5DF4\u65AF\u5766\u516C\u4E3B" }, { id: "wapol", name: "\u74E6\u6CE2\u723E", originalName: "Wapol", title: "\u78C1\u9F13\u738B\u570B\u7684\u5931\u4F4D\u570B\u738B" }, { id: "whitebeard", name: "\u767D\u9B0D\u5B50", originalName: "Barbe Blanche", title: "\u4E16\u754C\u6700\u5F37\u7684\u7537\u4EBA" }, { id: "zoro", name: "\u7D22\u9686", originalName: "Zoro", title: "\u6D77\u8CCA\u7375\u4EBA" }, { id: "opfa-kalifa", name: "\u5361\u8389\u6CD5", title: "CP9\u30FB\u6CE1\u6CE1\u679C\u5BE6" }, { id: "opfa-arlong", name: "\u60E1\u9F8D", title: "\u9B5A\u4EBA\u7A7A\u624B\u9053" }, { id: "opfa-jozu", name: "\u55AC\u8332", title: "\u947D\u77F3\u4E4B\u8EC0" }, { id: "opfa-sengoku", name: "\u6230\u570B", title: "\u6D77\u8ECD\u5143\u5E25" }, { id: "opfa-wiper", name: "\u74E6\u5937\u5E15", title: "\u9999\u72C4\u4E9E\u6230\u58EB" }, { id: "opfa-tashigi", name: "\u9054\u7D72\u742A", title: "\u6D77\u8ECD\u528D\u58EB" }, { id: "opfa-jesusburgess", name: "\u4F2F\u5409\u65AF", title: "\u683C\u9B25\u51A0\u8ECD" }, { id: "opfa-missdoublefinger", name: "\u96D9\u624B\u6307", title: "\u834A\u68D8\u679C\u5BE6" }, { id: "opfa-mr1-daz-bones", name: "\u9054\u8332\u30FB\u6CE2\u5C3C\u65AF", title: "\u65AC\u4EBA" }, { id: "opfa-jabura", name: "\u8CC8\u5E03\u62C9", title: "\u72FC\u4E4B\u516D\u5F0F" }, { id: "opfa-kaku", name: "\u5361\u53E4", title: "\u56DB\u5200\u6D41" }, { id: "opfa-brook", name: "\u5E03\u9B6F\u514B", title: "\u9F3B\u5504\u528D\u58EB" }, { id: "opfa-nicorobin", name: "\u7F85\u8CD3", title: "\u8003\u53E4\u5B78\u5BB6" }, { id: "opfa-franky", name: "\u4F5B\u6717\u57FA", title: "\u6539\u9020\u4EBA" }, { id: "opfa-buggy", name: "\u5DF4\u5176", title: "\u6771\u6D77\u30FB\u56DB\u5206\u4E94\u88C2\u679C\u5BE6" }, { id: "opfa-monkeydgarp", name: "\u5361\u666E", title: "\u6D77\u8ECD\u82F1\u96C4" }, { id: "opfa-mr2-bon-kure", name: "\u99AE\u30FB\u514B\u96F7", title: "\u65B0\u4EBA\u5996\u62F3\u6CD5" }, { id: "opfa-perona", name: "\u57F9\u7F85\u5A1C", title: "\u5E7D\u9748\u516C\u4E3B" }, { id: "opfa-mr3-galdino", name: "\u8CC8\u723E\u8FEA\u8AFE", title: "\u881F\u71ED\u679C\u5BE6" }, { id: "opfa-ace", name: "\u827E\u65AF", title: "\u6234\u5E3D\u7248\u672C" }, { id: "opfa-kuro", name: "\u514B\u6D1B", title: "\u767E\u8A08\u514B\u6D1B" }, { id: "opfa-geckomoria", name: "\u6469\u5229\u4E9E", title: "\u5F71\u5B50\u679C\u5BE6" }, { id: "opfa-coby", name: "\u514B\u6BD4", title: "\u6D77\u8ECD\u30FB\u9023\u64CA\u8A13\u7DF4" }, { id: "opfa-usopp", name: "\u9A19\u4EBA\u5E03", title: "\u72D9\u64CA\u624B\u30FB\u8E8D\u64CA" }, { id: "opfa-marco", name: "\u99AC\u53EF", title: "\u4E0D\u6B7B\u9CE5\u30FB\u7A7A\u4E2D\u64D2\u6454" }, { id: "opfa-enel", name: "\u827E\u6D85\u723E", title: "\u96F7\u795E\u30FB\u96FB\u5149\u7A7F\u8EAB" }, { id: "opfa-trafalgarlaw", name: "\u6258\u62C9\u6CD5\u723E\u52A0\u30FB\u7F85", title: "\u6B7B\u4EA1\u5916\u79D1\u91AB\u751F\u30FB\u9B3C\u54ED\u9023\u65AC" }, { id: "opfa-crocodile", name: "\u514B\u6D1B\u514B\u9054\u723E", title: "\u6C99\u9C77\u30FB\u6C99\u6F20\u56DA\u7C60" }, { id: "opfa-jinbei", name: "\u5409\u8C9D\u723E", title: "\u9B5A\u4EBA\u67D4\u8853\u30FB\u4E00\u672C\u80CC\u6454" }, { id: "opfa-luffy-v2", name: "\u9B6F\u592B", title: "\u8349\u5E3D\u6D77\u8CCA\u5718\u30FB\u8239\u9577" }, { id: "opfa-zorororonoa", name: "\u7D22\u9686", title: "\u4E09\u5200\u6D41\u528D\u58EB" }, { id: "opfa-sanji", name: "\u9999\u5409\u58EB", title: "\u9ED1\u8173\u30FB\u6D77\u4E0A\u5EDA\u5E2B" }, { id: "opfa-kurohige", name: "\u9ED1\u9B0D\u5B50", title: "\u9ED1\u6697\u679C\u5BE6\u30FB\u63D0\u5947" }, { id: "opfa-nami", name: "\u5A1C\u7F8E", title: "\u8349\u5E3D\u6D77\u8CCA\u5718\u30FB\u822A\u6D77\u58EB" }, { id: "opfa-chopper", name: "\u55AC\u5DF4", title: "\u85CD\u9F3B\u5B50\u7684\u8239\u91AB" }, { id: "opfa-kizaru", name: "\u9EC3\u733F", title: "\u6D77\u8ECD\u4E0A\u5C07\u30FB\u5149\u901F\u8E22" }, { id: "opfa-aokiji", name: "\u9752\u96C9", title: "\u6D77\u8ECD\u4E0A\u5C07\u30FB\u51B0\u7D50" }, { id: "opfa-smoker", name: "\u65AF\u6469\u683C", title: "\u767D\u7375\u4EBA\u30FB\u5341\u624B" }, { id: "opfa-magellan", name: "\u9EA5\u54F2\u502B", title: "\u63A8\u9032\u57CE\u30FB\u6BD2\u4EBA" }, { id: "opfa-xdrake", name: "X\u30FB\u591A\u96F7\u53E4", title: "\u8D64\u65D7\u30FB\u96D9\u6301\u5175\u5203" }, { id: "opfa-vivi", name: "\u8587\u8587", title: "\u963F\u62C9\u5DF4\u65AF\u5766\u30FB\u5B54\u96C0\u92F8" }, { id: "opfa-roblucci", name: "\u7F85\u5E03\u30FB\u8DEF\u57FA", title: "CP9\u30FB\u516D\u5F0F" }, { id: "opfa-wapol", name: "\u74E6\u6CE2\u723E", title: "\u78C1\u9F13\u738B\u570B\u30FB\u541E\u541E\u679C\u5BE6" }, { id: "opfa-shiki", name: "\u7345\u9B3C", title: "\u91D1\u7345\u5B50\u30FB\u96D9\u5200" }, { id: "opfa-bartholomewkuma", name: "\u5927\u718A", title: "\u66B4\u541B\u30FB\u8089\u7403\u679C\u5BE6" }, { id: "opfa-mihawk", name: "\u5BC6\u4F5B\u683C", title: "\u9DF9\u773C\u30FB\u9ED1\u5200" }, { id: "opfa-ivankov", name: "\u4F0A\u5A03\u67EF\u592B", title: "\u5361\u99AC\u5E15\u5361\u30FB\u65B0\u4EBA\u5996\u62F3\u6CD5" }, { id: "opfa-boahancock", name: "\u6F22\u8003\u514B", title: "\u4E5D\u86C7\u6D77\u8CCA\u5718\u30FB\u8239\u9577" }, { id: "opfa-eustasskid", name: "\u5C24\u65AF\u5854\u65AF\u30FB\u57FA\u5FB7", title: "\u57FA\u5FB7\u6D77\u8CCA\u5718\u30FB\u8FD1\u8EAB\u9023\u65AC" }, { id: "opfa-shirohige", name: "\u767D\u9B0D\u5B50", title: "\u611B\u5FB7\u83EF\u30FB\u7D10\u84CB\u7279" }, { id: "opfa-akainu", name: "\u8D64\u72AC", title: "\u6D77\u8ECD\u4E0A\u5C07\u30FB\u7194\u5CA9\u62F3" }, { id: "opfa-shanks", name: "\u5091\u514B", title: "\u7D05\u9AEE\u30FB\u9738\u6C23\u7E8F\u7E5E" }, { id: "opfa-doflamingo", name: "\u591A\u4F5B\u6717\u660E\u54E5", title: "\u5929\u591C\u53C9\u30FB\u7DDA\u5206\u8EAB" }, { id: "opfa-donkrieg", name: "\u514B\u5229\u514B", title: "\u6771\u6D77\u9996\u9818\u30FB\u6B66\u88DD\u8981\u585E" }, { id: "opfa-sogeking", name: "\u72D9\u64CA\u738B", title: "\u53F8\u6CD5\u5CF6\u30FB\u9060\u8DDD\u72D9\u64CA" }, { id: "opfa-enel-amaru", name: "\u827E\u6D85\u723E", title: "\u5169\u5104\u4F0F\u7279\u30FB\u96F7\u795E\u578B\u614B" }, { id: "opfa-luffy-eastblue", name: "\u9B6F\u592B", title: "\u6771\u6D77\u30FB\u6A61\u81A0\u679C\u5BE6" }, { id: "opfa-zoro-eastblue", name: "\u7D22\u9686", title: "\u6771\u6D77\u30FB\u4E09\u5200\u6D41" }, { id: "opfa-sanji-eastblue", name: "\u9999\u5409\u58EB", title: "\u6771\u6D77\u30FB\u5DF4\u62C9\u8482\u5EDA\u5E2B" }, { id: "opfa-nami-eastblue", name: "\u5A1C\u7F8E", title: "\u6771\u6D77\u30FB\u5929\u5019\u68D2" }, { id: "opfa-usopp-eastblue", name: "\u9A19\u4EBA\u5E03", title: "\u6771\u6D77\u30FB\u72D9\u64CA\u624B" }] };
    }
  });

  // public/board-fighting/bootstrap.js
  var require_bootstrap = __commonJS({
    "public/board-fighting/bootstrap.js"() {
      init_roster_art();
      init_combat_links();
      init_signature_effects();
      init_painted_attacks();
      init_patcher();
      init_adapter();
      init_engine_session();
      init_installed_entry();
      init_historic_roster();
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
      var retiredFighters = [
        {
          "id": "loki",
          "name": "\u6D1B\u57FA",
          "title": "\u827E\u723E\u5E15\u5E03\u738B\u5B50"
        },
        {
          "id": "corazon",
          "name": "\u67EF\u62C9\u677E",
          "title": "\u5BC2\u975C\u7684\u5B88\u8B77\u8005"
        },
        {
          "id": "sabo",
          "name": "\u85A9\u6CE2",
          "title": "\u9769\u547D\u8ECD\u7E3D\u53C3\u8B00\u9577"
        },
        {
          "id": "lucci-cp0",
          "name": "\u8DEF\u57FA\uFF08CP0\uFF09",
          "title": "\u89BA\u9192\u8C79\u5F62\u614B"
        },
        {
          "id": "luffy-newworld",
          "name": "\u9B6F\u592B\uFF08\u65B0\u4E16\u754C\uFF09",
          "title": "\u6B66\u88DD\u8272\u8349\u5E3D\u8239\u9577"
        },
        {
          "id": "uta",
          "name": "\u7F8E\u97F3",
          "title": "\u4E16\u754C\u6B4C\u59EC"
        },
        {
          "id": "carrot",
          "name": "\u51F1\u6D1B\u7279",
          "title": "\u6BDB\u76AE\u65CF\u7684\u96FB\u64CA\u5154"
        },
        {
          "id": "rocks",
          "name": "\u6D1B\u514B\u65AF",
          "title": "\u6D1B\u514B\u65AF\u6D77\u8CCA\u5718\u8239\u9577"
        },
        {
          "id": "yamato",
          "name": "\u5927\u548C",
          "title": "\u5B88\u8B77\u548C\u4E4B\u570B\u7684\u6B66\u58EB"
        }
      ];
      var historicTournaments = [
        { "build": "2e4b2ec7b8daff426e9641bb54ad4126b112cb116bd2ad3a691de8755bebeea4", "count": 61, "pack": "one-piexel-848d-2545b83a4795923a", "manifest": "e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1", "rosterHash": "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84", "opfaControls": true, "directSkills": true, "releaseGestures": true },
        { "build": "45a821d8d9b0656709e656eb3266bfe9d610043219974c155895c7a11484d67a", "count": 61, "pack": "one-piexel-848d-829f510252426c9f", "manifest": "a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a", "rosterHash": "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84", "opfaControls": true, "directSkills": true, "releaseGestures": true },
        { "build": "37ad0ec9918f29e7a24062fb46485eaaed14e0f31549097666b3bd7fd00af671", "count": 114, "pack": "one-piexel-848d-25f23d4e96471a19", "manifest": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918", "opfaControls": true, "directSkills": true },
        { "build": "3b1a9b97061fd174f8aa053ebb2b449b77703e5c3f6412b3fffbed10be25cb4a", "count": 114, "pack": "one-piexel-848d-25f23d4e96471a19", "manifest": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918", "opfaControls": true },
        { "build": "ff8693e0d6ad9ad35f0fc08e233c891bac8415fecdf8671ebdb148f183ced694", "count": 114, "pack": "one-piexel-848d-25f23d4e96471a19", "manifest": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918", "opfaControls": true },
        { "build": "dd5c14043bb88699b2aafd3a89c2b2576d37cd987846a32a15e1e109eb26076a", "count": 114, "pack": "one-piexel-848d-25f23d4e96471a19", "manifest": "0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "b6103a7e9b9d727002e9af2f7a0eadd49471a1eba38b9fc2d24f5a4af6d77a80", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "771cba6c40956504efddf14b4cf17718f84cd33f975b855de778e274da2ec052", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "b0d1a3052131f1e231469036b3b7be20d3f1c82544f4841068d510b521c2dd2c", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "43bbcc814b4d20b39a29545acb01875030449d2aa3de66402eab87eca3ea72a9", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "9beb514418182721397576dc145291f618854f83db698857a0d3571a98bc067d", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "c17c9ee66848e19412084881a1edeb85e076f5c9928a9e7f83657cb890827ada", "count": 114, "pack": "one-piexel-848d-5c0f360f10a83772", "manifest": "e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "db5ae03b6de7a4c3e2f16efefa6e4a30d472f914c0eb36aa1894530a61366f5e", "count": 114, "pack": "one-piexel-848d-bb205d4e8450fd64", "manifest": "09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "3060b47895d9a8c597eb4e491834bb6496c8a6c605a4cc4af9e560d9dad13d92", "count": 114, "pack": "one-piexel-848d-df04861983a083e8", "manifest": "c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "d18b5ab1e0fb7f15b8ae7033308a4f8e32f6a7d7072206b40718c0ac60c1e174", "count": 114, "pack": "one-piexel-848d-da7173153e701232", "manifest": "dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "bb442d9a0ab1aa4ea41dd030f938d8266fe06ea94db07d3215d9741f0f38a4a4", "count": 114, "pack": "one-piexel-848d-694696f300817447", "manifest": "585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60", "rosterHash": "7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918" },
        { "build": "dc1920ac5deddf287d71df08e3710dd536713c3b52c45f4f8baee35f60b0e0ce", "count": 53, "pack": "one-piexel-848d-7cc20484d6f219cc", "manifest": "2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731", "rosterHash": "06973b3a36bd5ef8f67ec0234eca438fe3422d6305e2783fe66f73fb7fadbd69" },
        {
          "build": "cb7875156ea26484b332fbe5be803788542635494420f4af593e921c8ebe5622",
          "count": 56,
          "pack": "one-piexel-848d-c401417ca10919ff",
          "manifest": "3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa",
          "rosterHash": "836a5e8dcd585fb1c014163b0279cd26288114d9e7c0d9d0e59d4d1fabdebf47"
        },
        {
          "build": "e5ff21a3949f2954a04f60654303999b4685138e096c891ce3944fd6d5c9e59d",
          "count": 58,
          "pack": "one-piexel-848d-d36b38638733da5a",
          "manifest": "6da15cec18be514883433cc28e13a6f7e248852cc4ec2916c502f800f45a547b",
          "rosterHash": "6a2d2ce85f419218eb401b67d729ceb6313b39b0f94fceb78b8400e1e10e2ea6"
        },
        {
          "build": "93f4c138b7687df9aa1836e45760609309318c12b5bdd8301576fd4a1a4ad15e",
          "count": 62,
          "pack": "one-piexel-848d-6945f204695781f6",
          "manifest": "6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d",
          "rosterHash": "1140fbdf91fdab2effb512d24cc721120ec2064362808ebb63a358b65c55f83f"
        },
        {
          "build": "a7fddda329b2888a0a39fa091683e3e2eac171bdc0eaa9a15d04f6f56e41b377",
          "count": 62,
          "pack": "one-piexel-848d-05f818462466d60b",
          "manifest": "14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4",
          "rosterHash": "1140fbdf91fdab2effb512d24cc721120ec2064362808ebb63a358b65c55f83f"
        },
        {
          "build": "df65e08e978f20532af26a2bbd8020ec4a27e201ca64c193fbec9580364cd13f",
          "count": 62,
          "pack": "one-piexel-848d-05f818462466d60b",
          "manifest": "14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4",
          "rosterHash": "1140fbdf91fdab2effb512d24cc721120ec2064362808ebb63a358b65c55f83f"
        }
      ];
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
        const files2 = [...resources.files.values()].filter((file) => file.path.endsWith(".js"));
        const code = /* @__PURE__ */ new Map();
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(4, files2.length) }, async () => {
          while (next < files2.length) {
            const file = files2[next++], url = resources.prefix + file.path;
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
      var hudKeyEvents = /* @__PURE__ */ new WeakSet();
      function press(code, down) {
        const event = new KeyboardEvent(down ? "keydown" : "keyup", { ...keyData(code), bubbles: true, cancelable: true });
        hudKeyEvents.add(event);
        window.dispatchEvent(event);
      }
      function createTouchControls(root) {
        var _a3, _b, _c;
        const pointers = /* @__PURE__ */ new Map();
        const sticks = [];
        const removers = [];
        let disposed = false;
        const on2 = (target, type, callback, options) => {
          target.addEventListener(type, callback, options);
          removers.push(() => target.removeEventListener(type, callback, options));
        };
        let readFighter = () => null, bindings = null;
        const defaultCodes = [
          { KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right", KeyC: "light", KeyV: "heavy", KeyB: "special", KeyF: "throwKey", KeyG: "ultimate", KeyH: "ultimate2" },
          { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", KeyJ: "light", KeyK: "heavy", KeyL: "special", KeyU: "throwKey", KeyI: "ultimate", KeyO: "ultimate2" }
        ];
        let opfaLayout = false, directSkills = false, releaseGestures = false;
        const easyKeys = [
          { KeyU: "a", KeyI: "b", KeyO: "c", KeyP: "skill" },
          { Numpad1: "a", Numpad2: "b", Numpad3: "c", Numpad0: "skill" }
        ];
        const emitted = /* @__PURE__ */ new Map();
        function sendKey(code, down) {
          var _a4, _b2;
          if (down) {
            const side = Object.hasOwn(defaultCodes[1], code) ? 1 : 0;
            const mapped = ((_b2 = (_a4 = bindings == null ? void 0 : bindings[side]) == null ? void 0 : _a4[defaultCodes[side][code]]) == null ? void 0 : _b2[0]) || code;
            const alreadyDown = [...emitted.values()].includes(mapped);
            emitted.set(code, mapped);
            if (!alreadyDown) press(mapped, true);
          } else {
            const mapped = emitted.get(code);
            emitted.delete(code);
            if (mapped && ![...emitted.values()].includes(mapped)) press(mapped, false);
          }
        }
        const hint = document.getElementById("touch-move-hint");
        let hintTimer;
        function showHint(message) {
          if (!hint) return;
          clearTimeout(hintTimer);
          hint.textContent = message;
          hint.hidden = false;
          hintTimer = setTimeout(() => {
            hint.hidden = true;
          }, 1800);
        }
        function finisher2(stick) {
          var _a4, _b2, _c2, _d, _e, _f;
          const codes = (_a4 = pointers.get(stick.pointerId)) == null ? void 0 : _a4.codes;
          const side = stick.element.closest("[data-control-side]").dataset.controlSide === "p2" ? 1 : 0;
          const ctx = readFighter(side);
          const directional = !!(codes == null ? void 0 : codes.size);
          if (!((_b2 = ctx == null ? void 0 : ctx.definition) == null ? void 0 : _b2.id.startsWith("opfa-"))) return { super: directional, label: directional ? "\u8D85\u5FC5" : "\u5FC5\u6BBA" };
          const { definition, actor, state } = ctx;
          const axis = stick.element.dataset;
          const h = (Number(!!(codes == null ? void 0 : codes.has(axis.right))) - Number(!!(codes == null ? void 0 : codes.has(axis.left)))) * actor.facing;
          const v = Number(!!(codes == null ? void 0 : codes.has(axis.up))) - Number(!!(codes == null ? void 0 : codes.has(axis.down)));
          const dir = 5 + h + 3 * v;
          const variant = actor.y === 0 && ((_c2 = definition.voyageUltimateInputs) == null ? void 0 : _c2[dir]);
          const base = definition.moves;
          const forms = actor.voyageForm && definition.voyageForm;
          const moveFor = (slot2) => base[combatMoveKey(definition, actor, slot2)];
          const useSuper = !variant && directional && !!moveFor("ultimate2");
          const slot = variant || (useSuper ? "ultimate2" : "ultimate");
          const move = moveFor(slot);
          if (!move) {
            if (slot === "team_call" && forms && ((_d = definition.voyageCrew) == null ? void 0 : _d.baseOnly))
              return { label: "\u642D\u6A94", hint: "\u8ACB\u5148\u56DE\u5230\u57FA\u672C\u578B\u614B\uFF0C\u518D\u547C\u53EB\u642D\u6A94\u3002" };
            const directions = Object.entries(definition.voyageUltimateInputs || {}).filter(([, key]) => moveFor(key)).map(([direction]) => direction);
            return { label: directions.length ? "\u65B9\u5411\u6280" : "\u672A\u6536\u9304", hint: directions.length ? "\u65B9\u5411\u6280\uFF1A" + directions.map((n) => ({ "2": "\u4E0B", "4": "\u5F8C", "6": "\u524D" }[n] || n) + "\uFF0B\u5FC5\u6BBA").join("\u3001") : "\u9019\u500B\u89D2\u8272\u7248\u672C\u76EE\u524D\u6C92\u6709\u6536\u9304\u6B64\u5FC5\u6BBA\u6280\u3002" };
          }
          const label = slot === "stanceSwitch" && !actor.voyageGearActive ? forms ? "\u9000\u5F62" : "\u8B8A\u8EAB" : variant ? slot === "team_call" ? "\u642D\u6A94" : slot === "ultimate2" ? "\u8D85\u5FC5" : "\u5FC5\u6BBA" : useSuper ? "\u8D85\u5FC5" : "\u5FC5\u6BBA";
          let reason = "";
          if (move.cost && !(state.training && state.fullMeter !== false) && actor.meter < move.cost)
            reason = move.name + "\u9700\u8981 " + move.cost + " \u6C23\u529B\uFF0C\u76EE\u524D " + actor.meter + "\u3002";
          else if (slot === "gearSecond" && (actor.voyageGearActive || actor.voyageGearCharge !== ((_e = definition.voyageGear) == null ? void 0 : _e.capacity)))
            reason = actor.voyageGearActive ? "\u4E8C\u6A94\u5DF2\u555F\u52D5\u3002" : "\u4E8C\u6A94\u5C1A\u5728\u6062\u5FA9\u4E2D\u3002";
          else if (slot === "team_call" && (actor.voyageReserveHP <= 0 || ((_f = definition.voyageCrew) == null ? void 0 : _f.baseOnly) && actor.voyageForm))
            reason = actor.voyageReserveHP <= 0 ? "\u642D\u6A94\u9AD4\u529B\u4E0D\u8DB3\u3002" : "\u8ACB\u5148\u56DE\u5230\u57FA\u672C\u578B\u614B\uFF0C\u518D\u547C\u53EB\u642D\u6A94\u3002";
          return { super: useSuper, label, hint: reason };
        }
        function hasThrow(ctx) {
          var _a4;
          if (!((_a4 = ctx == null ? void 0 : ctx.definition) == null ? void 0 : _a4.id.startsWith("opfa-"))) return true;
          const { definition, actor } = ctx;
          const slots = ["throw", "throwBack"];
          if (!actor.voyageForm) slots.push(...Object.values(definition.voyageGrabInputs || {}));
          return slots.some((slot) => definition.moves[combatMoveKey(definition, actor, slot)]);
        }
        function refreshLabels() {
          if (opfaLayout) {
            if (directSkills) {
              for (const [side, stick] of sticks.entries()) {
                const ctx = readFighter(side);
                if (!(ctx == null ? void 0 : ctx.definition)) continue;
                const panel = stick.element.closest("[data-control-side]");
                for (const [input, available] of [
                  ["super", !!ctx.definition.moves[combatMoveKey(ctx.definition, ctx.actor, "ultimate2")]],
                  ["grab", hasThrow(ctx)]
                ]) {
                  const button = panel.querySelector('[data-opfa-input="' + input + '"]');
                  const disabled = String(!available);
                  if (button.getAttribute("aria-disabled") !== disabled) button.setAttribute("aria-disabled", disabled);
                }
              }
            }
            return;
          }
          for (const [index, stick] of sticks.entries()) {
            const command = finisher2(stick);
            if (stick.finisher.textContent !== command.label) stick.finisher.textContent = command.label;
            const grab = stick.grab;
            const label = hasThrow(readFighter(index)) ? "\u6295\u6280" : "\u7121\u6295\u6280";
            if (grab && grab.textContent !== label) grab.textContent = label;
          }
        }
        const isHeldByOther = (code, pointerId) => [...pointers.entries()].some(([id, pointer]) => id !== pointerId && pointer.codes.has(code));
        function setCodes(pointerId, codes) {
          const pointer = pointers.get(pointerId);
          if (!pointer) return;
          const previous = pointer.codes;
          pointer.codes = new Set(codes);
          const stick = sticks.find((entry) => entry.element === pointer.element);
          if (stick) {
            if (pointer.codes.size) {
              for (const [token, pulse] of pointers) {
                if (pulse.directionStick === stick && (pointer.codes.size !== pulse.directionSize || ![...pointer.codes].every((code) => pulse.codes.has(code)))) {
                  pulse.directionStick = null;
                  setCodes(token, pulse.actionCodes);
                }
              }
            }
            refreshLabels();
          }
          for (const code of previous) if (!pointer.codes.has(code) && !isHeldByOther(code, pointerId)) sendKey(code, false);
          for (const code of pointer.codes) if (!previous.has(code) && !isHeldByOther(code, pointerId)) sendKey(code, true);
        }
        function releasePointer(pointerId) {
          var _a4, _b2;
          const pointer = pointers.get(pointerId);
          if (!pointer) return;
          clearTimeout(pointer.pulseTimer);
          if (pointer.pulseFrame != null) cancelAnimationFrame(pointer.pulseFrame);
          setCodes(pointerId, []);
          pointers.delete(pointerId);
          if (pointer.gestureTarget && ![...pointers.values()].some((other) => other.gestureTarget === pointer.gestureTarget))
            pointer.gestureTarget.classList.remove("gesture-target");
          if (pointer.releaseGesture) pointer.element.closest("[data-control-side]").classList.remove("selecting-finisher");
          const stick = sticks.find((entry) => entry.element === pointer.element);
          if (stick && stick.pointerId === pointerId) {
            stick.pointerId = null;
            stick.octant = null;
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
          second.querySelector("[data-super-code]").dataset.superCode = "KeyO";
          root.append(second);
        }
        root.querySelectorAll("[data-joystick]").forEach((element) => {
          const stick = { element, thumb: element.querySelector(".joystick-thumb"), finisher: element.closest("[data-control-side]").querySelector("[data-super-code]"), pointerId: null };
          stick.grab = element.closest("[data-control-side]").querySelector(".throw");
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
            if (distance <= radius * (stick.octant == null ? 0.16 : 0.11)) {
              stick.octant = null;
              setCodes(event.pointerId, []);
              return;
            }
            const sector = Math.atan2(y, x) / (Math.PI / 4);
            const separation = Math.abs((sector - (stick.octant ?? 0) + 12) % 8 - 4);
            if (stick.octant == null || separation > 0.5 + 6 / 45)
              stick.octant = (Math.round(sector) + 8) % 8;
            const octant = stick.octant;
            const directions = [["right"], ["right", "down"], ["down"], ["down", "left"], ["left"], ["left", "up"], ["up"], ["up", "right"]];
            setCodes(event.pointerId, directions[octant].map((direction) => element.dataset[direction]));
          }
          on2(element, "pointerdown", (event) => {
            if (stick.pointerId !== null || !capture(element, event)) return;
            for (const owner of pointers.values())
              if (owner.releaseGesture && sticks[owner.side] === stick) delete owner.recentStickLift;
            stick.pointerId = event.pointerId;
            move(event);
          });
          on2(element, "pointermove", move);
          on2(element, "pointerup", (event) => {
            var _a4;
            const codes = (_a4 = pointers.get(event.pointerId)) == null ? void 0 : _a4.codes;
            if (stick.pointerId === event.pointerId && (codes == null ? void 0 : codes.size)) {
              for (const owner of pointers.values()) {
                if (owner.releaseGesture && sticks[owner.side] === stick)
                  owner.recentStickLift = { codes: [...codes], at: performance.now() };
              }
            }
            releasePointer(event.pointerId);
          });
          for (const type of ["pointercancel", "lostpointercapture"]) on2(element, type, (event) => releasePointer(event.pointerId));
        });
        const normalActions = { a: "light", b: "heavy", c: "special", finish: "ultimate", super: "ultimate2", grab: "throwKey" };
        const skillActions = { a: "ultimate", b: "ultimate2", c: "throwKey" };
        function easyCode(side, action) {
          return Object.keys(defaultCodes[side]).find((code) => defaultCodes[side][code] === action);
        }
        function easyAction(side, token, action) {
          const ctx = readFighter(side);
          if (action === "ultimate2" && (ctx == null ? void 0 : ctx.definition)) {
            const move = ctx.definition.moves[combatMoveKey(ctx.definition, ctx.actor, "ultimate2")];
            if (!move) {
              showHint("\u76EE\u524D\u578B\u614B\u6C92\u6709\u8D85\u5FC5\u6BBA\uFF0C\u53EF\u5728\u62DB\u5F0F\u8868\u67E5\u770B\u5176\u4ED6\u5FC5\u6BBA\u6280\u3002");
              return;
            }
            if (move.cost && !(ctx.state.training && ctx.state.fullMeter !== false) && ctx.actor.meter < move.cost) {
              showHint(move.name + "\u9700\u8981 " + move.cost + " \u6C23\u529B\uFF0C\u76EE\u524D " + ctx.actor.meter + "\u3002");
              return;
            }
          }
          if (action === "throwKey" && !hasThrow(ctx)) {
            showHint("\u76EE\u524D\u578B\u614B\u6C92\u6709\u6536\u9304\u6295\u6280\u3002");
            return;
          }
          if (directSkills && hint && !hint.hidden) {
            clearTimeout(hintTimer);
            hint.hidden = true;
            hint.textContent = "";
          }
          setCodes(token, [easyCode(side, action)]);
        }
        function beginEasy(token, button, input = button.dataset.opfaInput) {
          const owner = pointers.get(token);
          const side = button.closest("[data-control-side]").dataset.controlSide === "p2" ? 1 : 0;
          owner.side = side;
          owner.input = input;
          if (owner.input === "skill") return;
          const held = [...pointers.values()].filter((other) => other.side === side && other.input === "skill");
          held.forEach((other) => {
            other.used = true;
          });
          easyAction(side, token, held.length && skillActions[input] || normalActions[input]);
        }
        function pulseAction(owner, action) {
          const token = /* @__PURE__ */ Symbol("released-action");
          const pulse = { element: owner.element, codes: /* @__PURE__ */ new Set() };
          pointers.set(token, pulse);
          easyAction(owner.side, token, action);
          if (!owner.releaseGesture || !pulse.codes.size) {
            pulse.pulseTimer = setTimeout(() => releasePointer(token), 48);
            return;
          }
          const stick = sticks[owner.side];
          const held = pointers.get(stick == null ? void 0 : stick.pointerId);
          const lift = owner.recentStickLift;
          const direction = held ? held.codes : lift && performance.now() - lift.at <= 16 ? new Set(lift.codes) : null;
          if (direction == null ? void 0 : direction.size) {
            pulse.directionStick = stick;
            pulse.directionSize = direction.size;
            pulse.actionCodes = [...pulse.codes];
            setCodes(token, [...pulse.actionCodes, ...direction]);
          }
          const earliestRelease = performance.now() + 48;
          pulse.pulseFrame = requestAnimationFrame(() => {
            pulse.pulseFrame = requestAnimationFrame(() => {
              const remaining = earliestRelease - performance.now();
              if (remaining > 0) pulse.pulseTimer = setTimeout(() => releasePointer(token), remaining);
              else releasePointer(token);
            });
          });
        }
        function targetAtRelease(owner, event) {
          var _a4;
          const panel = owner.element.closest("[data-control-side]");
          const button = (_a4 = document.elementFromPoint(event.clientX, event.clientY)) == null ? void 0 : _a4.closest("[data-opfa-input]");
          return button && button.closest("[data-control-side]") === panel && !button.hidden ? button : null;
        }
        function previewTarget(owner, target) {
          if (target === owner.gestureTarget) return;
          const previous = owner.gestureTarget;
          owner.gestureTarget = target;
          if (previous && ![...pointers.values()].some((other) => other.gestureTarget === previous))
            previous.classList.remove("gesture-target");
          target == null ? void 0 : target.classList.add("gesture-target");
        }
        function finishEasy(token, event) {
          const owner = pointers.get(token);
          if ((owner == null ? void 0 : owner.releaseGesture) && event) {
            const target = targetAtRelease(owner, event);
            const input = target == null ? void 0 : target.dataset.opfaInput;
            const action = input === "a" ? "ultimate" : input === "b" ? "ultimate2" : normalActions[input];
            if (action) pulseAction(owner, action);
          }
          if ((owner == null ? void 0 : owner.input) === "skill" && !owner.used) {
            const held = [...pointers.values()].some((other) => other !== owner && other.side === owner.side && other.input === "skill");
            if (!held) {
              pulseAction(owner, "special");
            }
          }
          releasePointer(token);
        }
        function enableEasyKeys(direct) {
          opfaLayout = true;
          directSkills = direct;
          if (direct) {
            Object.assign(easyKeys[0], { KeyJ: "finish", KeyK: "super", KeyL: "grab" });
            Object.assign(easyKeys[1], { Numpad4: "finish", Numpad5: "super", Numpad6: "grab" });
          }
          for (const [side, stick] of sticks.entries()) {
            const panel = stick.element.closest("[data-control-side]");
            panel.classList.add("opfa-controls");
            panel.classList.toggle("direct-skills", direct);
            stick.grab.hidden = !direct;
            panel.querySelector(".direct-super").hidden = !direct;
            const actions = [["light", "a", "\u666E\u653B"], ["heavy", "b", "\u91CD\u64CA"], ["special", "c", "\u62DB\u5F0F"]];
            if (direct) actions.push(["ultimate", "finish", "\u5FC5\u6BBA"], ["direct-super", "super", "\u8D85\u5FC5"], ["throw", "grab", "\u6295\u6280"]);
            else actions.push(["ultimate", "skill", "\u6280\u80FD"]);
            for (const [css, input, label] of actions) {
              const button = panel.querySelector("." + css);
              button.dataset.opfaInput = input;
              const code = Object.keys(easyKeys[side]).find((key2) => easyKeys[side][key2] === input);
              const key = code.replace(/^(?:Key|Numpad)/, "");
              button.textContent = key;
              button.dataset.caption = label;
              button.setAttribute("aria-label", key + " " + label);
            }
          }
        }
        function keyboard(event) {
          var _a4, _b2;
          if (!opfaLayout || hudKeyEvents.has(event) || releasingInputs || !playable) return;
          const token = "keyboard:" + event.code;
          if (event.type === "keyup" && pointers.has(token)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            finishEasy(token);
            return;
          }
          if (event.type !== "keydown" || document.body.dataset.fightingPhase !== "fight" || ((_a4 = document.getElementById("practice-guide")) == null ? void 0 : _a4.hidden) === false || event.ctrlKey || event.metaKey || event.altKey || ((_b2 = event.target) == null ? void 0 : _b2.isContentEditable)) return;
          const side = easyKeys.findIndex((map) => Object.hasOwn(map, event.code));
          if (side < 0) {
            const legacy = defaultCodes[0][event.code] || defaultCodes[1][event.code];
            if (["light", "heavy", "special", "throwKey", "ultimate", "ultimate2"].includes(legacy)) {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
            return;
          }
          if (!sticks[side]) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (event.repeat || pointers.has(token)) return;
          const panel = sticks[side].element.closest("[data-control-side]");
          const input = easyKeys[side][event.code];
          const button = panel.querySelector('[data-opfa-input="' + (directSkills && input === "skill" ? "finish" : input) + '"]');
          pointers.set(token, { element: button, codes: /* @__PURE__ */ new Set() });
          button.classList.add("pressed");
          beginEasy(token, button, input);
        }
        on2(window, "keydown", keyboard, true);
        on2(window, "keyup", keyboard, true);
        root.querySelectorAll("[data-code]").forEach((button) => {
          on2(button, "pointerdown", (event) => {
            if (!capture(button, event)) return;
            if (releaseGestures && button.dataset.opfaInput === "finish") {
              const owner = pointers.get(event.pointerId);
              const panel = button.closest("[data-control-side]");
              owner.side = panel.dataset.controlSide === "p2" ? 1 : 0;
              if ([...pointers.values()].some((other) => other.releaseGesture && other.side === owner.side)) {
                releasePointer(event.pointerId);
                return;
              }
              owner.releaseGesture = true;
              panel.classList.add("selecting-finisher");
              previewTarget(owner, button);
              return;
            }
            if (opfaLayout && button.dataset.opfaInput) {
              beginEasy(event.pointerId, button);
              return;
            }
            const stick = button.dataset.superCode && sticks.find((entry) => entry.finisher === button);
            const command = stick ? finisher2(stick) : null;
            if (command) {
              stick.finisher.textContent = command.label;
              if (command.hint) showHint(command.hint);
              if (command.super === void 0) return;
            } else if (button.classList.contains("throw")) {
              const side = button.closest("[data-control-side]").dataset.controlSide === "p2" ? 1 : 0;
              const ctx = readFighter(side);
              if (!hasThrow(ctx)) {
                showHint(ctx.actor.voyageForm ? "\u76EE\u524D\u578B\u614B\u6C92\u6709\u6295\u6280\u3002" : "\u9019\u500B\u89D2\u8272\u7248\u672C\u76EE\u524D\u6C92\u6709\u6536\u9304\u6295\u6280\u3002");
                return;
              }
            }
            setCodes(event.pointerId, [(command == null ? void 0 : command.super) ? button.dataset.superCode : button.dataset.code]);
          });
          on2(button, "pointermove", (event) => {
            var _a4;
            const owner = pointers.get(event.pointerId);
            if (owner == null ? void 0 : owner.releaseGesture) {
              previewTarget(owner, targetAtRelease(owner, event));
              return;
            }
            if ((owner == null ? void 0 : owner.input) !== "skill" || owner.used) return;
            const target = (_a4 = document.elementFromPoint(event.clientX, event.clientY)) == null ? void 0 : _a4.closest("[data-opfa-input]");
            if (!target || target.closest("[data-control-side]") !== button.closest("[data-control-side]")) return;
            const action = skillActions[target.dataset.opfaInput];
            if (action) {
              owner.used = true;
              easyAction(owner.side, event.pointerId, action);
            }
          });
          on2(button, "pointerup", (event) => finishEasy(event.pointerId, event));
          for (const type of ["pointercancel", "lostpointercapture"]) on2(button, type, (event) => releasePointer(event.pointerId));
        });
        on2(window, "pointerup", (event) => finishEasy(event.pointerId, event));
        on2(window, "pointercancel", (event) => releasePointer(event.pointerId));
        on2(document, "visibilitychange", () => {
          if (document.hidden) releaseInputs();
        });
        let labelTimer;
        function setPhase(phase) {
          clearInterval(labelTimer);
          releaseAll();
          document.body.dataset.fightingPhase = phase;
          if (hint) hint.hidden = true;
          refreshLabels();
          if (phase === "fight" && !root.hidden)
            labelTimer = setInterval(() => {
              if (!document.hidden) refreshLabels();
            }, 125);
        }
        const touch = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
        const playable = ((_b = host == null ? void 0 : host.request) == null ? void 0 : _b.role) !== "spectator" && ((_c = host == null ? void 0 : host.request) == null ? void 0 : _c.mode) !== "cpuVsCpu";
        document.body.classList.toggle("touch-mode", touch);
        root.hidden = !touch || !playable;
        setPhase("menu");
        return { releaseAll, setPhase, configure(getFighter, keys, easy = false, direct = false, gestures = false) {
          if (easy && !opfaLayout) enableEasyKeys(direct);
          releaseGestures = direct && gestures;
          readFighter = getFighter;
          bindings = keys;
          refreshLabels();
        }, dispose() {
          if (disposed) return;
          releaseAll();
          disposed = true;
          clearInterval(labelTimer);
          clearTimeout(hintTimer);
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
        var _a3, _b, _c, _d, _e, _f;
        if (!host || host.protocol !== 1 || typeof host.postMessage !== "function") throw new Error("\u8ACB\u5F9E\u822A\u6D77\u9304\u7684\u683C\u9B25\u4E8B\u4EF6\u9032\u5165\u3002");
        request = host.request;
        if (!request || request.protocol !== 1 || !request.eventId || !request.matchId || !request.nonce) throw new Error("\u5C0D\u6230\u5834\u6B21\u8CC7\u8A0A\u4E0D\u5B8C\u6574\uFF0C\u8ACB\u8FD4\u56DE\u822A\u7A0B\u91CD\u8A66\u3002");
        document.getElementById("identity").textContent = `${((_a3 = request.p1) == null ? void 0 : _a3.name) ?? "\u73A9\u5BB6\u4E00"}\u3000\u5C0D\u3000${((_b = request.p2) == null ? void 0 : _b.name) ?? "\u73A9\u5BB6\u4E8C"}`;
        if (request.providerVersion === installedVersion) {
          await openOriginalBattle({
            request,
            featureBase,
            signal: abortController.signal,
            post,
            press,
            begin,
            status,
            statusText,
            fail,
            build: "c06fe7adeb7324aa17edf638a627bf76dcb150456eee22364dbceb1a2ccaeff0",
            takeControls() {
              touchControls.dispose();
              touchControls = null;
            }
          });
          return;
        }
        const responses = await Promise.allSettled([
          fetch(new URL("./previous-provider.json", featureBase), { credentials: "omit", redirect: "error", signal: abortController.signal }).then(async (response) => {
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
        if (currentManifest.viewerBuild !== "c06fe7adeb7324aa17edf638a627bf76dcb150456eee22364dbceb1a2ccaeff0" || ((_c = currentManifest.selfHost) == null ? void 0 : _c.pack) !== "one-piexel-848d-2545b83a4795923a" || currentManifest.selfHost.manifestSha256 !== "e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1" || await sha256(JSON.stringify(currentManifest.fighters)) !== "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84")
          throw new Error("\u683C\u9B25\u540D\u518A\u5DF2\u66F4\u65B0\uFF0C\u8ACB\u8FD4\u56DE\u6D3E\u5C0D\u518D\u9032\u5165\u3002");
        let manifest = currentManifest;
        const prefixVersion = "one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.";
        let historic = historicTournaments.find((row) => request.providerVersion === prefixVersion + row.build.slice(0, 8));
        if (!historic && SELFHOST_PROVIDER_ALIASES.includes(request.providerVersion)) historic = historicTournaments.find((row) => row.pack === "one-piexel-848d-7cc20484d6f219cc");
        const opfaControls = !historic || historic.opfaControls === true;
        const directControls = !historic || historic.directSkills === true;
        if (historic) {
          if (!opfaControls && request.eventId.startsWith("practice:")) throw new Error("\u7DF4\u7FD2\u540D\u518A\u5DF2\u66F4\u65B0\uFF0C\u8ACB\u8FD4\u56DE\u6D3E\u5C0D\u91CD\u65B0\u9078\u89D2\u3002");
          const legacy = historic_roster_default.fighters.map(({ id, name, title }) => ({ id, name, title }));
          const fighters = historic.count === 61 ? currentManifest.fighters : historic.count === legacy.length ? legacy : legacy.slice(0, 53).concat(retiredFighters.slice(0, historic.count - 53));
          if (await sha256(JSON.stringify(fighters)) !== historic.rosterHash) throw new Error("\u820A\u8CFD\u4E8B\u540D\u518A\u9A57\u8B49\u5931\u6557\u3002");
          const prefix = new URL("./vendor/" + historic.pack + "/", featureBase);
          const engine = import_provider_contract2.default.SELFHOST_ENGINE;
          manifest = {
            ...currentManifest,
            fighters,
            version: prefixVersion + historic.build.slice(0, 8),
            viewerBuild: historic.build,
            entry: new URL(engine.entry.path, prefix).href,
            modules: Object.fromEntries(Object.entries(engine.modules).map(([role, row]) => [role, new URL(row.path, prefix).href])),
            selfHost: { schema: 1, pack: historic.pack, manifest: prefix.pathname + "manifest.json", manifestSha256: historic.manifest }
          };
        }
        const ownSource = import_provider_contract2.default.validateSelfHostProvider(manifest, featureBase);
        const nativeFetch = window.fetch.bind(window);
        configurePaintedArt({ baseUrl: featureBase, fetch: nativeFetch, signal: abortController.signal });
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
          "lightFwd": "\u524D \uFF0B \u666E\u653B",
          "lightBack": "\u5F8C \uFF0B \u666E\u653B",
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
          "specialDB": "\u659C\u5F8C\u4E0B \uFF0B \u62DB\u5F0F",
          "specialB": "\u5F8C \uFF0B \u62DB\u5F0F",
          "throw": directControls ? "\u8FD1\u8EAB\u30FB\u6295\u6280\u9375 L" : "\u8FD1\u8EAB\u30FB\u6295\u6280",
          "throwBack": "\u8FD1\u8EAB\u30FB\u5F8C \uFF0B \u6295\u6280",
          "ultimate": directControls ? "\u5FC5\u6BBA\u9375 J\uFF1B\u6C23\u529B\u4F9D\u89D2\u8272\u62DB\u5F0F" : "\u5FC5\u6BBA\u30FB1 \u683C\u6C23",
          "ultimate2": directControls ? "\u8D85\u5FC5\u9375 K\uFF1B\u6C23\u529B\u4F9D\u89D2\u8272\u62DB\u5F0F" : !opfaControls ? "\u8D85\u5FC5\u30FB2 \u683C\u6C23\uFF1B\u624B\u6A5F\u63A8\u4F4F\u65B9\u5411\uFF0B\u5FC5\u6BBA\u3002\u89D2\u8272\u5C08\u5C6C\u65B9\u5411\u512A\u5148\u3002" : "\u8D85\u5FC5\u30FBP\uFF0BI\uFF0C\u6C23\u529B\u4F9D\u62DB\u5F0F\u3002"
        };
        const quickGrid = document.createElement("table");
        quickGrid.className = "command-grid";
        quickGrid.hidden = true;
        guideRows.closest("table").before(quickGrid);
        let gridAvailable = false;
        const localized = (name) => display[name] || name;
        function showGroundInputs(fighter, actor, stateName) {
          var _a4, _b2;
          quickGrid.replaceChildren();
          gridAvailable = !!fighter.moves.lightFwd;
          if (!gridAvailable) return;
          const sigMove = fighter.moves[combatMoveKey(fighter, actor, ((_a4 = fighter.voyageUltimateInputs) == null ? void 0 : _a4[2]) || "ultimate")];
          if (stateName || fighter.voyageSignature) {
            const caption = [];
            if (stateName) caption.push("\u76EE\u524D\u578B\u614B\u3000" + stateName);
            if (fighter.voyageSignature && sigMove) caption.push("\u4E0B\uFF0B\u5FC5\u6BBA\u3000" + sigMove.name + "\u3000" + sigMove.cost / 100 + " \u683C\u6C23");
            quickGrid.createCaption().textContent = caption.join("\u3000\uFF0F\u3000");
          }
          const head = quickGrid.createTHead().insertRow();
          for (const label of ["\u65B9\u5411", "\u666E\u653B", "\u91CD\u64CA", "\u62DB\u5F0F"]) {
            const th = document.createElement("th");
            th.scope = "col";
            th.textContent = label;
            head.append(th);
          }
          const body = quickGrid.createTBody();
          const form = (actor == null ? void 0 : actor.voyageForm) && fighter.voyageForm;
          for (const [direction, code, light, heavy, special] of [
            ["\u539F\u5730", 5, "lightA", "heavy", "specialN"],
            ["\u524D", 6, "lightFwd", "heavyFwd", "specialF"],
            ["\u5F8C", 4, "lightBack", "heavyBack", "specialB"],
            ["\u4E0B", 2, "crouchLight", "crouchHeavy", "specialD"]
          ]) {
            const row = body.insertRow();
            const th = document.createElement("th");
            th.scope = "row";
            th.textContent = direction;
            row.append(th);
            for (let slot of [light, !form && ((_b2 = fighter.voyageStrengths) == null ? void 0 : _b2["ground" + code]) || heavy, special]) {
              const move = fighter.moves[combatMoveKey(fighter, actor, slot)];
              row.insertCell().textContent = move ? localized(move.name) : "\u2014";
            }
          }
        }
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
          const rows = [...guideRows.rows], firstMovePage = gridAvailable ? 2 : 1, count = firstMovePage + Math.ceil(rows.length / 4);
          page = Math.max(0, Math.min(page, count - 1));
          guideDialog.dataset.page = String(page);
          quickGrid.hidden = !gridAvailable || page !== 0;
          for (const node of guideDialog.querySelectorAll(".guide-radar,.guide-scroll > p")) node.hidden = page !== firstMovePage - 1;
          guideRows.closest("table").hidden = page < firstMovePage;
          rows.forEach((row, i) => row.hidden = Math.floor(i / 4) + firstMovePage !== page);
          const nav = guideDialog.querySelector(".guide-pages");
          nav.querySelector("output").textContent = page < firstMovePage ? gridAvailable && page === 0 ? "\u5730\u9762\u65B9\u5411\u62DB" : "\u80FD\u529B\u5716" : page - firstMovePage + 1 + " / " + (count - firstMovePage);
          nav.querySelector('[data-delta="-1"]').disabled = page === 0;
          nav.querySelector('[data-delta="1"]').disabled = page === count - 1;
        }
        guideDialog.querySelector(".guide-pages").addEventListener("click", (e) => {
          const button = e.target.closest("[data-delta]");
          if (button) showGuidePage(Number(guideDialog.dataset.page) + Number(button.dataset.delta));
        });
        function openGuide(fighter, opener, scene) {
          var _a4, _b2, _c2, _d2, _e2, _f2;
          if (!fighter || !guideDialog.hidden) return;
          guideOpener = opener;
          const actor = (_b2 = (_a4 = scene == null ? void 0 : scene.state) == null ? void 0 : _a4.fighters) == null ? void 0 : _b2[0];
          const stateName = (actor == null ? void 0 : actor.voyageForm) ? (_c2 = fighter.voyageForm) == null ? void 0 : _c2.name : (actor == null ? void 0 : actor.voyageGearActive) ? "\u4E8C\u6A94" : "";
          const name = ((_d2 = manifest.fighters.find((row) => row.id === fighter.id)) == null ? void 0 : _d2.name) || fighter.name;
          guideDialog.querySelector("h2").textContent = [name, stateName, "\u62DB\u5F0F\u8868"].filter(Boolean).join("\u30FB");
          const selectedRadar = guideDialog.querySelector(".guide-radar");
          const ranges = openGuide.ranges;
          selectedRadar.innerHTML = ranges ? radarMarkup([fighter.health, fighter.moves.lightA.hits[0].damage, fighter.walk, fighter.dash, fighter.back, fighter.jump[1]], ranges) : "";
          showGroundInputs(fighter, actor, stateName);
          guideRows.replaceChildren();
          const activeForm = (actor == null ? void 0 : actor.voyageForm) && fighter.voyageForm;
          const currentKey = (slot) => combatMoveKey(fighter, actor, slot);
          function addMoveRow(move, input) {
            const row = guideRows.insertRow();
            row.insertCell().textContent = display[move.name] || move.name;
            row.insertCell().textContent = input;
          }
          for (const [slot, input] of Object.entries(moveInputs)) {
            if (slot === "lightA") {
              repeatedLightSteps(fighter, actor).forEach((step, i) => addMoveRow(fighter.moves[step.key], lightStepHint(step, i + 1, fighter)));
              continue;
            }
            if (slot === "lightB" || slot === "lightC") continue;
            const move = fighter.moves[currentKey(slot)];
            if (!move) continue;
            const hint = fighter.voyageSignature && slot === "ultimate" ? (directControls ? "\u5730\u9762\u4E0B\uFF0B\u5FC5\u6BBA\u9375 J\uFF0C\u9700 " : !opfaControls ? "\u5730\u9762\u4E0B\uFF0B\u5FC5\u6BBA\uFF08\u9375\u76E4 S\uFF0BG\uFF09\uFF0C\u9700 " : "\u5730\u9762\u4E0B\uFF0BP\uFF0BU\uFF08\u9375\u76E4 S\uFF0BP\uFF0BU\uFF09\uFF0C\u9700 ") + move.cost + " \u6C23\u529B\u3002" + fighter.voyageSignature.description : input;
            addMoveRow(move, hint);
          }
          if (fighter.id.startsWith("opfa-")) {
            const label = (slot) => moveInputs[slot] || { crouchHeavyFwd: "\u659C\u524D\u4E0B\uFF0B\u91CD\u64CA" }[slot] || slot;
            const dir = { "1": "\u659C\u5F8C\u4E0B", "2": "\u4E0B", "3": "\u659C\u524D\u4E0B", "4": "\u5F8C", "6": "\u524D" };
            const extra = (fighter.voyageGuide || []).filter(([title]) => {
              var _a5;
              if (!activeForm) return true;
              const key = Object.keys(fighter.moves).find((k) => fighter.moves[k].name === title);
              return !key || ((_a5 = fighter.moves[currentKey(key)]) == null ? void 0 : _a5.name) === title;
            });
            for (const [key, slot] of Object.entries(fighter.voyageUltimateInputs || {})) {
              const move = fighter.moves[currentKey(slot)];
              if (!move) continue;
              const meter = move.cost ? "\uFF0C\u9700 " + move.cost + " \u6C23\u529B" : "";
              const ally = slot === "team_call" && practiceRoster.find((row) => {
                var _a5;
                return row.id === ((_a5 = fighter.voyageCrew) == null ? void 0 : _a5.ally);
              });
              const title = ally ? move.name + "\u30FB\u642D\u6A94 " + ally.name : move.name;
              const condition = ally ? "\uFF1B\u642D\u6A94\u53EF\u51FA\u5834\uFF0C\u9996\u64CA\u547D\u4E2D\u5F8C\u63A5\u7E8C\u3002" : "";
              extra.push([title, "\u5730\u9762" + dir[key] + "\uFF0B\u5FC5\u6BBA" + meter + condition]);
            }
            if (!activeForm && fighter.voyageGrabInputs) {
              for (const [direction, slot] of Object.entries(fighter.voyageGrabInputs)) {
                const move = fighter.moves[currentKey(slot)];
                if (move && (direction === "forward" || direction === "back"))
                  extra.push([move.name, direction === "back" ? "\u8FD1\u8EAB\u30FB\u659C\u5F8C\u4E0B\uFF0B\u6295\u6280" : "\u8FD1\u8EAB\u30FB\u4E0B\uFF0B\u6295\u6280"]);
              }
            }
            for (const [cmd, slot] of Object.entries(!activeForm && fighter.voyageStrengths || {}))
              extra.push([fighter.moves[slot].name, (cmd.startsWith("air") ? "\u7A7A\u4E2D" : "\u5730\u9762") + dir[cmd.slice(-1)] + "\uFF0B\u91CD\u64CA"]);
            for (const [button, route] of Object.entries(!activeForm && fighter.voyageRunningAttacks || {}))
              extra.push([fighter.moves[route.slot].name, "\u9023\u63A8\u5169\u6B21\u524D\u65B9\u5411\uFF0C\u885D\u523A" + (route.after ? "\u6EFF " + route.after + " \u5E40\u5F8C" : "\u4E2D") + "\u6309" + (button === "light" ? "\u666E\u653B" : "\u91CD\u64CA")]);
            if (!activeForm && !(actor == null ? void 0 : actor.voyageGearActive)) {
              for (const [slot, key] of Object.entries(((_e2 = fighter.voyageForm) == null ? void 0 : _e2.moves) || {}))
                if (moveInputs[slot] && key !== slot) extra.push([fighter.moves[key].name, fighter.voyageForm.name + "\u578B\u614B\u30FB" + label(slot)]);
            }
            const activeMoves = activeForm ? [...new Set(Object.values({ ...activeForm.moves, ...actor.voyageShortHop && activeForm.shortHopMoves }))].map((key) => fighter.moves[key]) : Object.entries(fighter.moves).filter(([key]) => !key.startsWith("form_") && (!(actor == null ? void 0 : actor.voyageGearActive) || currentKey(key) === key)).map(([, m]) => m);
            for (const move of activeMoves) {
              const hold = move.voyageHold;
              if (hold && hold.tap !== hold.strong) {
                const btn = { 16: "\u666E\u653B", 32: "\u91CD\u64CA", 64: "\u62DB\u5F0F" }[hold.button];
                const first = hold.middleAt ?? hold.strongAt;
                extra.push([fighter.moves[hold.tap].name, move.name + "\u6642\u6309\u4F4F" + btn + "\uFF0C\u5728\u7B2C " + first + " \u5E40\u524D\u653E\u958B"]);
                if (hold.middleAt) extra.push([fighter.moves[hold.middle].name, "\u6309\u4F4F" + btn + "\uFF0C\u5728\u7B2C " + hold.middleAt + "\uFF5E" + (hold.strongAt - 1) + " \u5E40\u653E\u958B"]);
                extra.push([fighter.moves[hold.strong].name, "\u6309\u4F4F" + btn + "\u81F3\u5C11 " + hold.strongAt + " \u5E40\u518D\u653E\u958B"]);
              }
              for (const [slot, key] of Object.entries(((_f2 = move.voyageFollow) == null ? void 0 : _f2.inputs) || {}))
                extra.push([fighter.moves[key].name, move.name + "\u547D\u4E2D\u5F8C\uFF0B" + label(slot)]);
              for (const route of move.voyageCancels || [])
                if ((!route.baseFormOnly || !activeForm) && (!route.requiresSecondGear || (actor == null ? void 0 : actor.voyageGearActive)) && fighter.moves[currentKey(route.to)])
                  extra.push([fighter.moves[currentKey(route.to)].name, move.name + (route.hitOnly ? "\u547D\u4E2D" : "\u547D\u4E2D\u6216\u88AB\u64CB") + "\u5F8C" + (route.firstTick ? "\uFF08\u52D5\u4F5C\u6EFF " + route.firstTick + " \u5E40\uFF09" : "") + "\u518D\u6309" + label(route.input)]);
              for (const [slot, route] of Object.entries(move.voyageFreeInputs || {}))
                if (fighter.moves[currentKey(route[1])])
                  extra.push([fighter.moves[currentKey(route[1])].name, move.name + "\u51FA\u62DB" + (route[0] ? "\u6EFF " + route[0] + " \u5E40" : "\u5F8C") + "\u518D\u6309" + label(slot)]);
              if (move.voyageJumpConfirm) extra.push([move.name + "\u30FB\u8DF3\u8E8D\u53D6\u6D88", (move.voyageJumpTargetAir ? "\u64CA\u98DB\u5C0D\u624B" : "\u547D\u4E2D") + "\u5F8C\u6309\u4E0A\u6216\u659C\u4E0A"]);
            }
            if (!fighter.moves[currentKey("airSpecial")]) {
              const fallback = fighter.moves[currentKey("airHeavy")] || fighter.moves[currentKey("airLight")];
              if (fallback) extra.push([fallback.name, "\u7A7A\u4E2D\u6309\u62DB\u5F0F\uFF0C\u6C92\u6709\u5C0D\u61C9\u7684\u7A7A\u4E2D\u7279\u6280\u6642\u4F7F\u51FA"]);
            }
            const seen = new Set([...guideRows.rows].map((row) => JSON.stringify([...row.cells].map((cell) => cell.textContent))));
            for (const [name2, input] of extra) {
              const key = JSON.stringify([name2, input]);
              if (seen.has(key)) continue;
              seen.add(key);
              const row = guideRows.insertRow();
              row.insertCell().textContent = name2;
              row.insertCell().textContent = input;
            }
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
        let rosterArt;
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
          let coveredScene = null, originalDraw;
          function coverSelector(next) {
            if (coveredScene === next) return;
            if (coveredScene) coveredScene.draw = originalDraw;
            coveredScene = next;
            if (next && typeof next.draw === "function") {
              originalDraw = next.draw;
              next.draw = function(...args) {
                if (panel.hidden) return originalDraw.apply(this, args);
              };
            }
          }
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
            [...grid.children].forEach((button, i) => {
              button.hidden = Math.floor(i / 8) !== page;
              if (button.hidden) return;
              const image = button.querySelector("img");
              if (!image.hasAttribute("src")) image.src = image.dataset.src;
            });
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
            const other = roster[scene.cursors[1 - step].index];
            const portraitPair = fighter.id.startsWith("opfa-") || other.id.startsWith("opfa-");
            panel.toggleAttribute("data-portrait-pair", portraitPair);
            const previewUrl = (id) => new URL(id + (id.startsWith("opfa-") ? "-portrait.png" : "-art.png"), base).href;
            art.src = previewUrl(fighter.id);
            rival.querySelector("img").src = previewUrl(other.id);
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
            button.dataset.fighterId = fighter.id;
            portrait.dataset.src = new URL(fighter.id + "-face.png", base).href;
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
                coverSelector(scene);
                rosterArt == null ? void 0 : rosterArt.setCovered(true);
                panel.dataset.step = String(step);
                const other = roster[scene.cursors[1 - step].index];
                rival.querySelector("strong").textContent = ((_a4 = entries.get(other.id)) == null ? void 0 : _a4.name) || other.name;
                rival.querySelector("small").textContent = step ? "\u51FA\u6230\u30FB\u5DF2\u9078\u5B9A" : "\u966A\u7DF4\u30FB\u5F85\u9078";
                heading.textContent = step === 1 ? "\u9078\u64C7\u966A\u7DF4\u89D2\u8272" : "\u9078\u64C7\u51FA\u6230\u89D2\u8272";
                preview(scene.cursors[step].index);
              }
            } else if (scene) {
              if (app.scene === scene) return;
              panel.hidden = true;
              scene = null;
              coverSelector(null);
              rosterArt == null ? void 0 : rosterArt.setCovered(false);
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
            coverSelector(null);
          }, { once: true });
        }
        let modulePromise;
        const onApp = async (app) => {
          var _a4, _b2, _c2, _d2, _e2, _f2;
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
            const lockedLegacy = historic && !request.eventId.startsWith("practice:") && [request.p1, request.p2].some((player) => (player == null ? void 0 : player.character) && !player.character.startsWith("opfa-"));
            if (opfaControls && !lockedLegacy) {
              const current = practiceRoster.filter((fighter) => fighter.id.startsWith("opfa-"));
              if (current.length !== 61) throw new Error("OPFA \u89D2\u8272\u540D\u55AE\u4E0D\u5B8C\u6574\u3002");
              practiceRoster.splice(0, practiceRoster.length, ...current);
            }
            if (manifest.selfHost.pack === "one-piexel-848d-05f818462466d60b") {
              void preparePaintedArt([(_c2 = request.p1) == null ? void 0 : _c2.character, (_d2 = request.p2) == null ? void 0 : _d2.character].filter(Boolean));
              installSignatureEffects(app, practiceRoster);
            }
            if (["one-piexel-848d-bb205d4e8450fd64", "one-piexel-848d-5c0f360f10a83772", "one-piexel-848d-25f23d4e96471a19", "one-piexel-848d-829f510252426c9f", "one-piexel-848d-2545b83a4795923a"].includes(manifest.selfHost.pack)) installSignatureProjectileEnds(app, modules.characters.i);
            const rosterById = new Map(practiceRoster.map((fighter) => [fighter.id, fighter]));
            touchControls.configure((side) => {
              var _a5, _b3, _c3;
              const scene = app.current ?? app.scene;
              const state = ((_a5 = scene == null ? void 0 : scene.rb) == null ? void 0 : _a5.state) ?? (scene == null ? void 0 : scene.state);
              const localSide = request.mode === "online" ? ((_b3 = scene == null ? void 0 : scene.session) == null ? void 0 : _b3.side) ?? (request.role === "guest" ? 1 : 0) : side;
              const actor = (_c3 = state == null ? void 0 : state.fighters) == null ? void 0 : _c3[localSide];
              return actor && { actor, state, definition: rosterById.get(actor.char) };
            }, (_e2 = modules.app) == null ? void 0 : _e2.g, opfaControls, directControls, !historic || historic.releaseGestures === true);
            const startRequest = { ...request, roomCode: pendingRoomCode ?? request.roomCode };
            session = await startEngineSession({ app, modules, request: startRequest, verifyCombatProfiles: !historic, post: (type, data) => {
              if (startRequest.eventId.startsWith("practice:") && type === "match-started") guideButton.hidden = false;
              if (type === "match-result" || type === "error" || type === "closed") {
                closeGuide();
                guideButton.hidden = true;
              }
              post(type, data);
            }, signal: abortController.signal });
            if (startRequest.eventId.startsWith("practice:") && startRequest.mode === "versusCpu") {
              let displayPracticeMove = function(now) {
                var _a5, _b3;
                const state = (_a5 = app.current) == null ? void 0 : _a5.state, actor = (_b3 = state == null ? void 0 : state.fighters) == null ? void 0 : _b3[0];
                if (actor && state.phase === "fight" && actor.move) {
                  if (actor.move !== previousMove || actor.t < lastTick) {
                    const fighter = rosterById.get(actor.char);
                    const move = fighter == null ? void 0 : fighter.moves[combatMoveKey(fighter, actor, actor.move) || actor.move];
                    if (move) {
                      readout.textContent = localized(move.name);
                      until = now + 850;
                    }
                  }
                  lastTick = actor.t;
                }
                previousMove = actor == null ? void 0 : actor.move;
                readout.hidden = !(now < until && (state == null ? void 0 : state.phase) === "fight" && guideDialog.hidden);
                if (!abortController.signal.aborted) requestAnimationFrame(displayPracticeMove);
              };
              installPracticeSelection(app, practiceRoster);
              const readout = document.getElementById("practice-move");
              let previousMove = null, lastTick = -1, until = 0;
              requestAnimationFrame(displayPracticeMove);
            }
            if (pendingRoomCode) (_f2 = session.updateRoom) == null ? void 0 : _f2.call(session, pendingRoomCode);
          } catch (error) {
            fail(error);
          }
        };
        globalThis.__PO_ONE_PIEXEL__ = { ...displayAdapter, captureApp: (app) => {
          queueMicrotask(() => onApp(app));
        }, bootFailed: fail };
        const hostedBoot = supportsVerifiedHostedBoot(manifest, resources);
        let patched = patchProviderEntry(source, manifest, resources);
        if (hostedBoot && (request.mode !== "online" || request.role === "host" || request.roomCode))
          patched = skipTitleDemo(patched);
        const imports = {};
        const spriteUrl = new URL(spritePath, resources.prefix).href;
        if (((_d = resources.files.get(spritePath)) == null ? void 0 : _d.sha256) === spriteSha) {
          rosterArt = createRosterArt(abortController.signal);
          globalThis.__PO_ONE_PIEXEL__.rosterArt = rosterArt;
        }
        for (const [url, verified] of verifiedCode) {
          const isSprite = url === spriteUrl && !!rosterArt;
          if (!hostedBoot && !isSprite && url !== manifest.entry) continue;
          let module2 = url === manifest.entry ? patched : verified;
          if (isSprite) module2 = patchRosterArtModule(module2, resources, url, hostedBoot);
          if (hostedBoot) module2 = useVerifiedImports(module2, resources, url);
          imports[url] = URL.createObjectURL(new Blob([module2], { type: "application/javascript" }));
        }
        const blobUrl = imports[manifest.entry];
        const map = document.createElement("script");
        map.type = "importmap";
        map.textContent = JSON.stringify({ imports });
        document.head.append(map);
        const observer = new MutationObserver(() => {
          var _a4;
          return (_a4 = document.getElementById("touch-gate")) == null ? void 0 : _a4.remove();
        });
        observer.observe(document.body, { childList: true });
        abortController.signal.addEventListener("abort", () => {
          observer.disconnect();
          for (const url of Object.values(imports)) URL.revokeObjectURL(url);
        }, { once: true });
        post("ready", { providerVersion: manifest.version, locale: "zh-TW" });
        begin.hidden = false;
        if (opfaControls) document.getElementById("guide-input-keys").textContent = "\u524D\u3001\u5F8C\u4F9D\u89D2\u8272\u9762\u5411\u3002U \u666E\u653B\u3001I \u91CD\u64CA\u3001O \u62DB\u5F0F\u3002\u8F15\u9EDE P \u653E\u62DB\u5F0F\uFF0C\u6309\u4F4F P \u52A0 U \u653E\u5FC5\u6BBA\u3001\u52A0 I \u653E\u8D85\u5FC5\u3001\u52A0 O \u6295\u6280\u3002\u624B\u6A5F\u53EF\u6309\u4F4F P \u6ED1\u5411\u653B\u64CA\u9375\u3002\u62DB\u5F0F\u4F9D\u578B\u614B\u8207\u6C23\u529B\u958B\u653E\u3002";
        statusText.textContent = request.role === "spectator" ? "\u6E96\u5099\u89C0\u770B\u9019\u5834\u683C\u9B25\u8CFD\u3002" : ((_e = request.p1) == null ? void 0 : _e.character) && ((_f = request.p2) == null ? void 0 : _f.character) ? "\u672C\u5834\u4F7F\u7528\u5DF2\u62BD\u4E2D\u4E26\u9396\u5B9A\u7684\u89D2\u8272\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002" : "\u9078\u64C7\u8239\u54E1\u5F8C\u958B\u59CB\u5C0D\u6230\u3002\u5DE6\u5074\u6416\u687F\u79FB\u52D5\uFF0C\u53F3\u5074\u6309\u9215\u51FA\u62DB\u3002";
        if (directControls) document.getElementById("guide-input-keys").textContent = "\u56DB\u500B\u62DB\u5F0F\u9375\uFF1AO \u62DB\u5F0F\u3001J \u5FC5\u6BBA\u3001K \u8D85\u5FC5\u3001L \u6295\u6280\u3002\u5DE6\u624B\u65B9\u5411\u53EF\u914D\u5408\u51FA\u62DB\u3002U \u666E\u653B\u3001I \u91CD\u64CA\uFF1B\u9375\u76E4\u539F\u6709 P \u7D44\u5408\u4E5F\u53EF\u7528\u3002\u6697\u8272\u8868\u793A\u76EE\u524D\u578B\u614B\u7F3A\u5C11\u8A72\u62DB\u3002";
        if (!historic || historic.releaseGestures) document.getElementById("guide-input-keys").textContent += " \u624B\u6A5F\u6309\u4F4F J\uFF0C\u62D6\u5230 U \u653E\u958B\u51FA\u5FC5\u6BBA\uFF0C\u62D6\u5230 I \u6216 K \u653E\u958B\u51FA\u8D85\u5FC5\u3002\u539F\u5730\u653E\u958B\u4E5F\u53EF\u51FA\u5FC5\u6BBA\uFF0C\u6ED1\u51FA\u6309\u9215\u653E\u958B\u53EF\u53D6\u6D88\u3002";
        if (directControls && request.role !== "spectator") statusText.textContent += " \u5DE6\u624B\u79FB\u52D5\uFF0C\u53F3\u5074\u53EF\u76F4\u63A5\u9EDE\u62DB\u5F0F\u3001\u5FC5\u6BBA\u3001\u8D85\u5FC5\u6216\u6295\u6280\u3002";
        else if (opfaControls && request.role !== "spectator") statusText.textContent += " U \u666E\u653B\u3001I \u91CD\u64CA\u3001O \u62DB\u5F0F\u3002\u6309\u4F4F P \u52A0 U \u5FC5\u6BBA\u3001I \u8D85\u5FC5\u3001O \u6295\u6280\u3002";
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
