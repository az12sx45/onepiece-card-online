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
      emit("match-started", { ...details, roomCode: currentRoomCode, role: request.role });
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
    "public/board-fighting/engine-session.js"() {
      MODES = /* @__PURE__ */ new Set(["local", "versusCpu", "cpuVsCpu", "online"]);
      ROLES = /* @__PURE__ */ new Set(["host", "guest", "spectator"]);
      PRIVATE_ROOM = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
      REQUIRED_SCENES = ["SelectScene", "VersusScene", "FightScene", "ResultsScene"];
      presentationTitles = /* @__PURE__ */ new WeakMap();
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
        const on = (target, type, callback, options) => {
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
          on(element, "pointerdown", (event) => {
            if (stick.pointerId !== null || !capture(element, event)) return;
            for (const owner of pointers.values())
              if (owner.releaseGesture && sticks[owner.side] === stick) delete owner.recentStickLift;
            stick.pointerId = event.pointerId;
            move(event);
          });
          on(element, "pointermove", move);
          on(element, "pointerup", (event) => {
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
          for (const type of ["pointercancel", "lostpointercapture"]) on(element, type, (event) => releasePointer(event.pointerId));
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
        on(window, "keydown", keyboard, true);
        on(window, "keyup", keyboard, true);
        root.querySelectorAll("[data-code]").forEach((button) => {
          on(button, "pointerdown", (event) => {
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
          on(button, "pointermove", (event) => {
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
          on(button, "pointerup", (event) => finishEasy(event.pointerId, event));
          for (const type of ["pointercancel", "lostpointercapture"]) on(button, type, (event) => releasePointer(event.pointerId));
        });
        on(window, "pointerup", (event) => finishEasy(event.pointerId, event));
        on(window, "pointercancel", (event) => releasePointer(event.pointerId));
        on(document, "visibilitychange", () => {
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
        if (currentManifest.viewerBuild !== "2e4b2ec7b8daff426e9641bb54ad4126b112cb116bd2ad3a691de8755bebeea4" || ((_c = currentManifest.selfHost) == null ? void 0 : _c.pack) !== "one-piexel-848d-2545b83a4795923a" || currentManifest.selfHost.manifestSha256 !== "e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1" || await sha256(JSON.stringify(currentManifest.fighters)) !== "7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84")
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
