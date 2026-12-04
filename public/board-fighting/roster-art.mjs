// The existing sprite module owns manifests, sheets and cut-ins. Only menu
// illustrations are deferred. Never substitute an image for another fighter.
const menuKeys = new Set(['face','art','portrait']);
const commonMenuKeys = new Set(['profileIcons','wanted']);
const deferred = (id,key) => id === 'common' ? commonMenuKeys.has(key) : menuKeys.has(key);
export const spritePath = 'assets/sprites-DmqNRs57.js';
export const spriteSha = '9773ee260c5e1dc4d4afbb9bb066ab133b51f8ed8180275a47494cf60173ff14';

export function createRosterArt(signal) {
  const requests = new WeakMap();
  const queue = [];
  let loading = 0;
  let covered = false;

  function clearPending() {
    for (const {states,key} of queue) states.delete(key);
    queue.length = 0;
  }

  function drain() {
    while (!signal.aborted && loading < 4 && queue.length) {
      const {record,key,src,load,states} = queue.shift();
      loading++;
      Promise.resolve().then(() => load(src)).then(image => {
        if (!signal.aborted) record.images[key] = image;
        states.delete(key);
      }, () => states.set(key,Date.now()+5000)).finally(() => {
        loading--;
        drain();
      });
    }
  }

  signal.addEventListener('abort',clearPending,{once:true});
  return {
    shouldDefer: deferred,
    // The HTML practice picker supplies its own visible cards. Its underlying
    // canvas scene can keep ticking without fetching the hidden roster.
    setCovered(value) {
      covered = value;
      if (covered) clearPending();
    },
    get(record,key,load) {
      const current = record?.images[key];
      if (current || !record || signal.aborted || covered || !deferred(record.manifest.id,key)) return current;
      const src = record.manifest.images?.[key]?.src;
      if (!src) return;
      let states = requests.get(record);
      if (!states) {
        states = new Map();
        requests.set(record,states);
      }
      if ((states.get(key) || 0) > Date.now()) return;
      states.set(key,Infinity);
      queue.push({record,key,src,load,states});
      drain();
    }
  };
}

// The caller has verified this module against the immutable pack manifest.
// Keep the original loader for every image request and its atlas subrects.
export function patchRosterArtModule(source, resources, moduleUrl, directCommon = false) {
  function replaceOne(before,after) {
    const pos=source.indexOf(before);
    if (pos<0 || source.indexOf(before,pos+before.length)>=0) throw Error('格鬥角色圖片載入器版本不符。');
    source=source.slice(0,pos)+after+source.slice(pos+before.length);
  }
  if (directCommon) {
    // The current pack also contains the original individual PNGs. These
    // three are pixel-identical when drawn and share no atlas dependencies.
    replaceOne('function A(e){let n=O,',
      'function A(e){if(e==="sprites/common.png"||e==="sprites/profile-icons.png"||e==="sprites/wanted.png")return D(t(e));let n=O,');
  }
  replaceOne('Object.entries(e.images??{}).filter(([e])=>!j.has(e))',
    'Object.entries(e.images??{}).filter(([key])=>!j.has(key)&&!globalThis.__PO_ONE_PIEXEL__.rosterArt.shouldDefer(e.id,key))');
  replaceOne('return T.get(e)?.images[t]', 'return globalThis.__PO_ONE_PIEXEL__.rosterArt.get(T.get(e),t,A)');
  return source.replace(/from"([.][/][^"]+[.]js)"/g, (all, specifier) => {
    const {file,url} = resources.resolve(new URL(specifier,moduleUrl).href);
    if (!file.path.endsWith('.js')) throw Error('格鬥角色圖片模組路徑不符。');
    return 'from'+JSON.stringify(url);
  });
}

export function useVerifiedImports(source, resources, moduleUrl) {
  // The entire JS graph has already passed byte length and SHA verification.
  // A modulepreload link still fetches the physical URL despite the import map.
  // Suppress that list only when every dependency is a verified JS module.
  source = source.replace(/^const __vite__mapDeps=.*?m\.f=(\[[^\]]*\]).*?=>i\.map\(i=>d\[i\]\);/, (helper, list) => {
    const paths = JSON.parse(list);
    if (!paths.every(path => resources.files.has(path) && path.endsWith('.js'))) return helper;
    return 'const __vite__mapDeps=()=>[];';
  });
  return source.replace(/(["'`])(\.\/[A-Za-z0-9_.-]+\.js)\1/g, (_,quote,specifier) => {
    const target = resources.resolve(new URL(specifier,moduleUrl).href);
    if (!target.file.path.endsWith('.js')) throw Error('格鬥模組路徑不符。');
    return quote+target.url+quote;
  });
}

export function skipTitleDemo(source) {
  // The enclosing game owns the first scene. The standalone title otherwise
  // starts a second stage and downloads an unrelated pair of fighters.
  const jobs = 'let m=d(),h=e=>e.catch(e=>console.warn(e)),g=[a(),...e.map(e=>h(i(e.manifest,{sheet:!1}).then(()=>m.includes(e.id)?o(e.id,{urgent:!0,cutins:!1}).catch(()=>{}):void 0))),h(s(f))]';
  const title = 'y.go(n(y,new r(y)),!0),y.start(),s(u.mainMenu).catch(()=>{})';
  for (const anchor of [jobs,title]) {
    if (source.split(anchor).length !== 2) throw Error('格鬥開場版本不符。');
  }
  return source.replace(jobs,'let g=[a(),...e.map(e=>i(e.manifest,{sheet:!1}))]')
    .replace(title,'y.start()');
}
