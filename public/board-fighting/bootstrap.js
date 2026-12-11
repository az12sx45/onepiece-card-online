import {createRosterArt,patchRosterArtModule,spritePath,spriteSha,useVerifiedImports,skipTitleDemo,supportsVerifiedHostedBoot} from './roster-art.mjs';
import {combatMoveKey,repeatedLightSteps,lightStepHint} from './combat-links.mjs';
import {installSignatureEffects,installSignatureProjectileEnds} from './signature-effects.js';
import {configurePaintedArt,preparePaintedArt} from './painted-attacks.js';
import { patchProviderEntry, sha256 } from './patcher.js';
import { createDisplayAdapter } from './adapter.js';
import { startEngineSession } from './engine-session.js';
import { openOriginalBattle, installedVersion } from './installed-entry.mjs';
import historicRoster from './historic-roster.json';
import contractTools from './provider-contract.js';

function radarMarkup(values, ranges) {
    const labels = ["體力","輕擊首段","步速","衝刺","退速","起跳"];
    const ratios = values.map((v,i) => (v-ranges[i][0])/(ranges[i][1]-ranges[i][0] || 1));
    const point = (i,r) => {
      const angle = Math.PI * (i/3 - .5);
      return [(110+44*r*Math.cos(angle)).toFixed(2),(69+44*r*Math.sin(angle)).toFixed(2)].join(",");
    };
    const polygon = radii => radii.map((r,i) => point(i,r)).join(" ");
    const rings = [.25,.5,.75,1].map(r => `<polygon points="${polygon(ratios.map(()=>r))}" fill="none" stroke="#52677c" stroke-width=".8"/>`).join("");
    const axes = ratios.map((_,i)=>`<path d="M110 69 L${point(i,1)}" stroke="#53687b" stroke-width=".8"/>`).join("");
    const dots = ratios.map((r,i) => {const [x,y]=point(i,r).split(",");return `<circle cx="${x}" cy="${y}" r="2.5" fill="#ffe2a4"/>`;}).join("");
    const anchors = [[110,12,"middle"],[160,39,"start"],[160,94,"start"],[110,131,"middle"],[60,94,"end"],[60,39,"end"]];
    const captions = anchors.map(([x,y,align],i)=>`<text x="${x}" y="${y}" text-anchor="${align}" fill="#dce8ee" font-size="12">${labels[i]} <tspan fill="#ffda91" font-weight="800">${values[i]}</tspan></text>`).join("");
    const desc = labels.map((label,i)=>label+" "+values[i]).join("，");
    return `<div class="fighter-attributes" data-values="${values.join(",")}" data-ratios="${ratios.join(",")}"><svg viewBox="-8 0 236 140" role="img" aria-label="${desc}。各軸依本期角色同項最低至最高繪製。"><title>${desc}</title>${rings}${axes}<polygon class="radar-value" points="${polygon(ratios)}" fill="#45c2ba" fill-opacity=".52" stroke="#83e2cf" stroke-width="2"/>${dots}${captions}</svg></div>`;
  }

// The released V6 UI used a different viewer hash with the exact same game,
// roster and translations. Keep only that audited saved-session identity; an
// unknown viewer or a changed simulation/data family must still fail closed.
const LEGACY_PROVIDER_COMPATIBILITY = Object.freeze({
  version:'one-piexel-zh-v1:fda4580ee88fae5c.74442613.2b07a7a1.4f91e9c7',
  entry:'https://www.one-piexel.gg/assets/index-BZY8ZNc4.js',
  sha256:'fda4580ee88fae5c3302fe1c93790b4a29ab22fc54b14955840c5c1203217c52',
  localeSha256:'74442613cc4353af1f2f16d9ceb3f908b62eebb1da0a2e83e9d1710be15ab624',
  displaySha256:'2b07a7a1cff4527512e20f9bdf10147d272fb7bb5922cbe7fceb4b5176cea8f9',
  displayCanonicalSha256:'960ae68ae9468a013db59429154211142e93accbe8bd39ed1014591f6119f842',
  fightersSha256:'06973b3a36bd5ef8f67ec0234eca438fe3422d6305e2783fe66f73fb7fadbd69',
  modules:Object.freeze({
    app:'https://www.one-piexel.gg/assets/app-cfXt22ev.js',
    scenes:'https://www.one-piexel.gg/assets/scenes-85HxHTV0.js',
    online:'https://www.one-piexel.gg/assets/online-Opln6Pq2.js',
    characters:'https://www.one-piexel.gg/assets/characters-C7Id31YV.js',
    stage:'https://www.one-piexel.gg/assets/stage-vfMnfHIf.js',
  }),
});
const SELFHOST_PROVIDER_ALIASES=Object.freeze([
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.cd2f47ad',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.c4bdfba6',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.a9f09749',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.3a61b5aa',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.6a95dc6b',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.0db81853',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.a80ddcfc',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.b7773e33',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.02487123',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.46c74bc0',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.00e41d25',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.24eb10ff',
  'one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.ca95da80',
]);
// Saved tournaments keep their original simulation and locked character IDs.
const retiredFighters = [
  {
    "id": "loki",
    "name": "洛基",
    "title": "艾爾帕布王子"
  },
  {
    "id": "corazon",
    "name": "柯拉松",
    "title": "寂靜的守護者"
  },
  {
    "id": "sabo",
    "name": "薩波",
    "title": "革命軍總參謀長"
  },
  {
    "id": "lucci-cp0",
    "name": "路基（CP0）",
    "title": "覺醒豹形態"
  },
  {
    "id": "luffy-newworld",
    "name": "魯夫（新世界）",
    "title": "武裝色草帽船長"
  },
  {
    "id": "uta",
    "name": "美音",
    "title": "世界歌姬"
  },
  {
    "id": "carrot",
    "name": "凱洛特",
    "title": "毛皮族的電擊兔"
  },
  {
    "id": "rocks",
    "name": "洛克斯",
    "title": "洛克斯海賊團船長"
  },
  {
    "id": "yamato",
    "name": "大和",
    "title": "守護和之國的武士"
  }
];
const historicTournaments = [
  {"build":"2e4b2ec7b8daff426e9641bb54ad4126b112cb116bd2ad3a691de8755bebeea4","count":61,"pack":"one-piexel-848d-2545b83a4795923a","manifest":"e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1","rosterHash":"7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84","opfaControls":true,"directSkills":true,"releaseGestures":true},
  {"build":"45a821d8d9b0656709e656eb3266bfe9d610043219974c155895c7a11484d67a","count":61,"pack":"one-piexel-848d-829f510252426c9f","manifest":"a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a","rosterHash":"7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84","opfaControls":true,"directSkills":true,"releaseGestures":true},
  {"build":"37ad0ec9918f29e7a24062fb46485eaaed14e0f31549097666b3bd7fd00af671","count":114,"pack":"one-piexel-848d-25f23d4e96471a19","manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918","opfaControls":true,"directSkills":true},
  {"build":"3b1a9b97061fd174f8aa053ebb2b449b77703e5c3f6412b3fffbed10be25cb4a","count":114,"pack":"one-piexel-848d-25f23d4e96471a19","manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918","opfaControls":true},
  {"build":"ff8693e0d6ad9ad35f0fc08e233c891bac8415fecdf8671ebdb148f183ced694","count":114,"pack":"one-piexel-848d-25f23d4e96471a19","manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918","opfaControls":true},
  {"build":"dd5c14043bb88699b2aafd3a89c2b2576d37cd987846a32a15e1e109eb26076a","count":114,"pack":"one-piexel-848d-25f23d4e96471a19","manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"b6103a7e9b9d727002e9af2f7a0eadd49471a1eba38b9fc2d24f5a4af6d77a80","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"771cba6c40956504efddf14b4cf17718f84cd33f975b855de778e274da2ec052","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"b0d1a3052131f1e231469036b3b7be20d3f1c82544f4841068d510b521c2dd2c","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"43bbcc814b4d20b39a29545acb01875030449d2aa3de66402eab87eca3ea72a9","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"9beb514418182721397576dc145291f618854f83db698857a0d3571a98bc067d","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"c17c9ee66848e19412084881a1edeb85e076f5c9928a9e7f83657cb890827ada","count":114,"pack":"one-piexel-848d-5c0f360f10a83772","manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"db5ae03b6de7a4c3e2f16efefa6e4a30d472f914c0eb36aa1894530a61366f5e","count":114,"pack":"one-piexel-848d-bb205d4e8450fd64","manifest":"09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"3060b47895d9a8c597eb4e491834bb6496c8a6c605a4cc4af9e560d9dad13d92","count":114,"pack":"one-piexel-848d-df04861983a083e8","manifest":"c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"d18b5ab1e0fb7f15b8ae7033308a4f8e32f6a7d7072206b40718c0ac60c1e174","count":114,"pack":"one-piexel-848d-da7173153e701232","manifest":"dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"bb442d9a0ab1aa4ea41dd030f938d8266fe06ea94db07d3215d9741f0f38a4a4","count":114,"pack":"one-piexel-848d-694696f300817447","manifest":"585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60","rosterHash":"7126480ab9b257ada8be997cf2796dcdb362c52f5b5a93e35dc7938a21285918"},
  {"build":"dc1920ac5deddf287d71df08e3710dd536713c3b52c45f4f8baee35f60b0e0ce","count":53,"pack":"one-piexel-848d-7cc20484d6f219cc","manifest":"2ca34bdf09286d59930ef831def645ea05d9a13c75c4307ad86567739fbac731","rosterHash":"06973b3a36bd5ef8f67ec0234eca438fe3422d6305e2783fe66f73fb7fadbd69"},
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
  const hashFields=['sha256','localeSha256','displaySha256','viewerBuild'];
  if (!manifest || hashFields.some(field=>typeof manifest[field]!=='string'||!/^[a-f0-9]{64}$/.test(manifest[field]))) throw new Error('格鬥版本資料不完整，請返回航程重試。');
  const current=`one-piexel-zh-v1:${manifest.sha256.slice(0,16)}.${manifest.localeSha256.slice(0,8)}.${manifest.displaySha256.slice(0,8)}.${manifest.viewerBuild.slice(0,8)}`;
  if (manifest.version!==current) throw new Error('格鬥版本資料不一致，請返回航程重試。');
  if (requested===undefined || requested===current) return current;
  // The fixed self-hosted 848 pack contains the exact former public engine.
  // Only this audited old UI identity may continue an already saved match.
  if (SELFHOST_PROVIDER_ALIASES.includes(requested) && manifest.selfHost?.schema===1
      && manifest.sha256===contractTools.SELFHOST_ENGINE.entry.sha256
      && manifest.localeSha256===LEGACY_PROVIDER_COMPATIBILITY.localeSha256
      && manifest.displaySha256===LEGACY_PROVIDER_COMPATIBILITY.displaySha256) {
    const [localeHash,displayHash,fightersHash]=await Promise.all([
      sha256(JSON.stringify(data.locale)),sha256(JSON.stringify(data.display)),sha256(JSON.stringify(manifest.fighters)),
    ]);
    if(localeHash===LEGACY_PROVIDER_COMPATIBILITY.localeSha256&&displayHash===LEGACY_PROVIDER_COMPATIBILITY.displayCanonicalSha256&&fightersHash===LEGACY_PROVIDER_COMPATIBILITY.fightersSha256)return requested;
    throw new Error('舊賽事的格鬥資料已變更，請返回航程。');
  }
  const legacy=LEGACY_PROVIDER_COMPATIBILITY;
  const sameSource=requested===legacy.version && manifest.protocol===1 && manifest.available===true
    && manifest.entry===legacy.entry && manifest.sha256===legacy.sha256
    && manifest.localeSha256===legacy.localeSha256 && manifest.displaySha256===legacy.displaySha256
    && manifest.modules && Object.keys(manifest.modules).length===Object.keys(legacy.modules).length
    && Object.entries(legacy.modules).every(([name,url])=>manifest.modules[name]===url)
    && Array.isArray(manifest.fighters) && manifest.fighters.length===53;
  if (!sameSource) throw new Error('這份舊賽事的格鬥版本不相容，請返回航程。');
  const [localeHash,displayHash,fightersHash]=await Promise.all([
    sha256(JSON.stringify(data.locale)),sha256(JSON.stringify(data.display)),sha256(JSON.stringify(manifest.fighters)),
  ]);
  if (localeHash!==legacy.localeSha256 || displayHash!==legacy.displayCanonicalSha256 || fightersHash!==legacy.fightersSha256) throw new Error('舊賽事的格鬥資料已變更，請返回航程。');
  return requested;
}

const status = document.getElementById('status');
const statusText = document.getElementById('status-text');
const begin = document.getElementById('begin');
const returnButton = document.getElementById('return');
const host = window.POFightingHost;
let request;
let session;
let displayAdapter;
let started = false;
let closed = false;
let closedPosted = false;
let readyPosted = false;
let matchComplete = false;
let releasingInputs = false;
const abortController = new AbortController();
let touchControls;
let pendingRoomCode = null;
// Bundled as a classic script so the provider importmap is installed before
// the first ES module, including on WebKit versions with one importmap only.
const featureBase = new URL('.', document.currentScript.src);
const providerEndpoint = new URL('/api/board-fighting/provider', featureBase).href;

async function verifySelfHostCode(resources, rawFetch, signal) {
  const files=[...resources.files.values()].filter(file=>file.path.endsWith('.js'));
  const code=new Map();
  let next=0;
  await Promise.all(Array.from({length:Math.min(4,files.length)},async()=>{
    while(next<files.length){
      const file=files[next++],url=resources.prefix+file.path;
      const response=await rawFetch(url,{credentials:'omit',redirect:'error',cache:'force-cache',signal});
      if(!response.ok)throw new Error('格鬥模組無法載入。');
      const text=await response.text();
      if(new TextEncoder().encode(text).length!==file.bytes||await sha256(text)!==file.sha256)throw new Error('格鬥模組驗證失敗。');
      code.set(url,text);
    }
  }));
  return code;
}

function post(type, data = {}) {
  if (!host || !request) return;
  if (closed && type !== 'closed') return;
  // Bootstrap and engine initialization share one native opening.
  if (type === 'ready' && readyPosted) return;
  if (type === 'ready') readyPosted = true;
  if (type === 'closed' && closedPosted) return;
  if (type === 'closed') closedPosted = true;
  if (type === 'match-started') touchControls?.setPhase('fight');
  if (type === 'match-result') { matchComplete = true; returnButton.textContent = '返回賽程'; touchControls?.setPhase('result'); }
  const fields={ready:['providerVersion','locale'],'room-created':['roomCode'],'match-started':['mode','p1Character','p2Character','stage','providerVersion'],'match-result':['winnerSide','mode','p1Character','p2Character','stage','providerVersion'],closed:['reason'],error:['code','message']};
  if(!fields[type])return;
  const allowed={};
  for(const key of fields[type])if(Object.hasOwn(data,key))allowed[key]=data[key];
  if(type==='ready'){allowed.providerVersion=request.providerVersion;allowed.locale='zh-TW';}
  host.postMessage({ protocol:1, eventId:request.eventId, matchId:request.matchId, nonce:request.nonce, type, data:allowed });
}
// Prevent browser selection/callout only on this game's non-editable surface.
// Do not swallow pointer events: joystick and simultaneous actions own them.
// All runtime resources are fixed pack files; anonymous game APIs stay isolated.
function installSelfHostResourceMapping(resources, signal, rawFetch) {
  let disposed=Boolean(signal?.aborted);
  const sourceOrigins=[resources.origin,'https://po-fighting.invalid','https://www.one-piexel.gg'];
  const fail=()=>{throw new TypeError('匿名格鬥無法使用這項網路資源。');};
  const parse=raw=>{
    const text=typeof raw==='string'?raw:raw?.url??raw?.href;
    if(typeof text!=='string'||/[\\\x00-\x20]/.test(text))return fail();
    const url=new URL(text,resources.entry);
    if(url.username||url.password||url.hash)return fail();
    return url;
  };
  const broker=(url,websocket=false)=>{
    if(url.origin!==(websocket?'wss://0.peerjs.com':'https://0.peerjs.com'))return false;
    if(websocket?url.pathname!=='/peerjs':!/^\/peerjs\/(?:id|peers)$/.test(url.pathname))return false;
    const allowed=websocket?['key','id','token','version']:['ts','version'];
    const entries=[...url.searchParams];
    return new Set(entries.map(([key])=>key)).size===entries.length&&entries.every(([key,value])=>allowed.includes(key)&&/^[A-Za-z0-9_.:-]{1,256}$/.test(value));
  };
  const integrity=file=>'sha256-'+btoa(String.fromCharCode(...file.sha256.match(/../g).map(x=>parseInt(x,16))));
  const anonymous=(status,code,extra={})=>new Response(JSON.stringify({ok:false,authenticated:false,user:null,code,...extra}),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  window.fetch=(input,options={})=>{
    if(disposed)return Promise.reject(new TypeError('格鬥頁面已關閉。'));
    let url,method;
    try{url=parse(input);method=String(options.method??input?.method??'GET').toUpperCase();}catch(error){return Promise.reject(error);}
    if(!['GET','HEAD'].includes(method))return Promise.resolve(anonymous(403,'ANONYMOUS_FIGHTING_ONLY'));
    const clean={...options,method,headers:undefined,body:undefined,credentials:'omit',redirect:'error',mode:'cors',referrerPolicy:'no-referrer',signal:options.signal??input?.signal??signal};
    if(broker(url))return rawFetch(url.href,clean);
    if(sourceOrigins.includes(url.origin)&&url.pathname.startsWith('/api/')){
      if(url.search)return Promise.resolve(anonymous(403,'ANONYMOUS_FIGHTING_ONLY'));
      if(url.pathname==='/api/ice')return rawFetch(resources.origin+'/board-fighting/ice',clean);
      if(url.pathname==='/api/country')return Promise.resolve(new Response(JSON.stringify({country:'FR',countryCode:'FR'}),{status:200,headers:{'Content-Type':'application/json'}}));
      return Promise.resolve(anonymous(401,'ANONYMOUS_FIGHTING_ONLY'));
    }
    try{const target=resources.resolve(input);return rawFetch(target.url,{...clean,integrity:integrity(target.file)});}catch(error){return Promise.reject(error);}
  };
  function mappedProperty(Prototype,name,extension){
    if(!Prototype)return;
    const descriptor=Object.getOwnPropertyDescriptor(Prototype,name);
    if(!descriptor?.set||!descriptor.configurable)return;
    Object.defineProperty(Prototype,name,{...descriptor,set(value){
      if(!value){this.removeAttribute(name);return;}
      try{
        if(disposed)return fail();
        const target=resources.resolve(String(value));
        if(!extension.test(target.file.path))return fail();
        if('crossOrigin' in this)this.crossOrigin='anonymous';
        descriptor.set.call(this,target.url);
      }catch{queueMicrotask(()=>this.dispatchEvent(new Event('error')));}
    }});
  }
  mappedProperty(globalThis.HTMLImageElement?.prototype,'src',/\.png$/);
  mappedProperty(globalThis.HTMLMediaElement?.prototype,'src',/\.(ogg|m4a)$/);
  mappedProperty(globalThis.HTMLSourceElement?.prototype,'src',/\.(ogg|m4a)$/);
  mappedProperty(globalThis.HTMLLinkElement?.prototype,'href',/\.js$/);
  mappedProperty(globalThis.HTMLScriptElement?.prototype,'src',/\.js$/);
  const setAttribute=Element.prototype.setAttribute;
  Element.prototype.setAttribute=function(name,value){
    const key=String(name).toLowerCase();
    if((key==='src'&&(this instanceof HTMLImageElement||this instanceof HTMLMediaElement||this instanceof HTMLScriptElement))||(key==='href'&&this instanceof HTMLLinkElement)){this[key]=value;return;}
    if(key==='srcset'&&(this instanceof HTMLImageElement||this.tagName==='SOURCE')){if(value)queueMicrotask(()=>this.dispatchEvent(new Event('error')));return;}
    return setAttribute.call(this,name,value);
  };
  for(const Prototype of [globalThis.HTMLImageElement?.prototype,globalThis.HTMLSourceElement?.prototype])if(Prototype){
    const srcset=Object.getOwnPropertyDescriptor(Prototype,'srcset');
    if(srcset?.set&&srcset.configurable)Object.defineProperty(Prototype,'srcset',{...srcset,set(value){if(value)queueMicrotask(()=>this.dispatchEvent(new Event('error')));else srcset.set.call(this,'');}});
  }
  if(typeof window.Audio==='function'){
    const OriginalAudio=window.Audio;
    const OwnedAudio=function(src){const audio=new OriginalAudio();if(src!==undefined)audio.src=src;return audio;};
    OwnedAudio.prototype=OriginalAudio.prototype;
    Object.setPrototypeOf(OwnedAudio,OriginalAudio);
    window.Audio=OwnedAudio;
  }
  if(typeof XMLHttpRequest==='function'){
    const open=XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open=function(method,url,...args){const target=parse(url);if(disposed||String(method).toUpperCase()!=='GET'||!broker(target))return fail();return open.call(this,method,target.href,...args);};
  }
  if(typeof WebSocket==='function'){
    const OriginalWebSocket=WebSocket;
    window.WebSocket=class extends OriginalWebSocket{constructor(url,...args){const target=parse(url);if(disposed||!broker(target,true))fail();super(target.href,...args);}};
  }
  for(const name of ['Worker','SharedWorker'])if(typeof window[name]==='function'){
    const Original=window[name];
    window[name]=class extends Original{constructor(url,...args){const target=resources.resolve(String(url));if(disposed||!target.file.path.endsWith('.js'))fail();super(target.url,...args);}};
  }
  if(typeof navigator.sendBeacon==='function')navigator.sendBeacon=()=>false;
  const dispose=()=>{disposed=true;};
  signal?.addEventListener('abort',dispose,{once:true});
  return {dispose};
}


function installGameplayInteractionGuard(root, signal) {
  const guard = event => {
    const element = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!element || !root.contains(element)) return;
    if (element.closest('input,textarea,select') || element.isContentEditable) return;
    event.preventDefault();
  };
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    root.addEventListener(type, guard, { capture:true, passive:false, signal });
  }
}

// Reuse the original engine's already requested stage Image for decorative
// gutters. Never enlarge the combat canvas or copy its fighters / HUD.
function keyData(code) {
  return code.startsWith('Key') ? { key:code.slice(3).toLowerCase(), code } : { key:code, code };
}
const hudKeyEvents = new WeakSet();
function press(code, down) {
  const event = new KeyboardEvent(down ? 'keydown' : 'keyup', { ...keyData(code), bubbles:true, cancelable:true });
  hudKeyEvents.add(event);
  window.dispatchEvent(event);
}
// Touch pointers share the original keyboard input. Each pointer owns its keys,
// so a joystick diagonal and several attack fingers can coexist without one
// finger releasing another finger's held action.
function createTouchControls(root) {
  const pointers = new Map();
  const sticks = [];
  const removers = [];
  let disposed = false;
  const on = (target, type, callback, options) => {
    target.addEventListener(type, callback, options);
    removers.push(() => target.removeEventListener(type, callback, options));
  };
  // Logical buttons belong to the HUD. The engine may have different key bindings.
  let readFighter = () => null, bindings = null;
  const defaultCodes = [
    {KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',KeyC:'light',KeyV:'heavy',KeyB:'special',KeyF:'throwKey',KeyG:'ultimate',KeyH:'ultimate2'},
    {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyJ:'light',KeyK:'heavy',KeyL:'special',KeyU:'throwKey',KeyI:'ultimate',KeyO:'ultimate2'}
  ];
  let opfaLayout = false, directSkills = false, releaseGestures = false;
  const easyKeys = [
    {KeyU:'a',KeyI:'b',KeyO:'c',KeyP:'skill'},
    {Numpad1:'a',Numpad2:'b',Numpad3:'c',Numpad0:'skill'}
  ];
  const emitted = new Map();
  function sendKey(code, down) {
    if (down) {
      const side = Object.hasOwn(defaultCodes[1],code) ? 1 : 0;
      const mapped = bindings?.[side]?.[defaultCodes[side][code]]?.[0] || code;
      const alreadyDown = [...emitted.values()].includes(mapped);
      emitted.set(code,mapped);
      if (!alreadyDown) press(mapped,true);
    } else {
      const mapped = emitted.get(code);
      emitted.delete(code);
      if (mapped && ![...emitted.values()].includes(mapped)) press(mapped,false);
    }
  }
  const hint = document.getElementById('touch-move-hint');
  let hintTimer;
  function showHint(message) {
    if (!hint) return;
    clearTimeout(hintTimer);
    hint.textContent = message;
    hint.hidden = false;
    hintTimer = setTimeout(() => {hint.hidden = true;},1800);
  }
  function finisher(stick) {
    const codes = pointers.get(stick.pointerId)?.codes;
    const side = stick.element.closest('[data-control-side]').dataset.controlSide === 'p2' ? 1 : 0;
    const ctx = readFighter(side);
    const directional = !!codes?.size;
    if (!ctx?.definition?.id.startsWith('opfa-')) return {super:directional,label:directional?'超必':'必殺'};
    const {definition, actor, state} = ctx;
    const axis = stick.element.dataset;
    const h = (Number(!!codes?.has(axis.right)) - Number(!!codes?.has(axis.left))) * actor.facing;
    const v = Number(!!codes?.has(axis.up)) - Number(!!codes?.has(axis.down));
    const dir = 5 + h + 3*v;
    const variant = actor.y === 0 && definition.voyageUltimateInputs?.[dir];
    const base = definition.moves;
    const forms = actor.voyageForm && definition.voyageForm;
    const moveFor = slot => base[combatMoveKey(definition,actor,slot)];
    const useSuper = !variant && directional && !!moveFor('ultimate2');
    const slot = variant || (useSuper?'ultimate2':'ultimate');
    const move = moveFor(slot);
    if (!move) {
      if (slot === 'team_call' && forms && definition.voyageCrew?.baseOnly)
        return {label:'搭檔',hint:'請先回到基本型態，再呼叫搭檔。'};
      const directions = Object.entries(definition.voyageUltimateInputs || {})
        .filter(([,key]) => moveFor(key)).map(([direction]) => direction);
      return {label:directions.length?'方向技':'未收錄',hint:directions.length
        ? '方向技：'+directions.map(n=>({'2':'下','4':'後','6':'前'}[n] || n)+'＋必殺').join('、')
        : '這個角色版本目前沒有收錄此必殺技。'};
    }
    const label = slot==='stanceSwitch' && !actor.voyageGearActive ? (forms?'退形':'變身') : variant ? (slot==='team_call'?'搭檔':slot==='ultimate2'?'超必':'必殺') : (useSuper?'超必':'必殺');
    let reason = '';
    if (move.cost && !(state.training && state.fullMeter!==false) && actor.meter<move.cost)
      reason = move.name+'需要 '+move.cost+' 氣力，目前 '+actor.meter+'。';
    else if (slot==='gearSecond' && (actor.voyageGearActive || actor.voyageGearCharge!==definition.voyageGear?.capacity))
      reason = actor.voyageGearActive?'二檔已啟動。':'二檔尚在恢復中。';
    else if (slot==='team_call' && (actor.voyageReserveHP<=0 || (definition.voyageCrew?.baseOnly && actor.voyageForm)))
      reason = actor.voyageReserveHP<=0?'搭檔體力不足。':'請先回到基本型態，再呼叫搭檔。';
    return {super:useSuper,label,hint:reason};
  }
  function hasThrow(ctx) {
    if (!ctx?.definition?.id.startsWith('opfa-')) return true;
    const {definition,actor} = ctx;
    const slots = ['throw','throwBack'];
    if (!actor.voyageForm) slots.push(...Object.values(definition.voyageGrabInputs || {}));
    return slots.some(slot => definition.moves[combatMoveKey(definition,actor,slot)]);
  }
  function refreshLabels() {
    if (opfaLayout) {
      if (directSkills) {
        for (const [side,stick] of sticks.entries()) {
          const ctx = readFighter(side);
          if (!ctx?.definition) continue;
          const panel = stick.element.closest('[data-control-side]');
          for (const [input,available] of [
            ['super', !!ctx.definition.moves[combatMoveKey(ctx.definition,ctx.actor,'ultimate2')]],
            ['grab', hasThrow(ctx)]
          ]) {
            const button = panel.querySelector('[data-opfa-input="'+input+'"]');
            const disabled = String(!available);
            if (button.getAttribute('aria-disabled') !== disabled) button.setAttribute('aria-disabled',disabled);
          }
        }
      }
      return;
    }
    for (const [index,stick] of sticks.entries()) {
      const command = finisher(stick);
      if (stick.finisher.textContent !== command.label) stick.finisher.textContent = command.label;
      const grab = stick.grab;
      const label = hasThrow(readFighter(index)) ? '投技' : '無投技';
      if (grab && grab.textContent !== label) grab.textContent = label;
    }
  }
  const isHeldByOther = (code, pointerId) => [...pointers.entries()].some(([id, pointer]) => id !== pointerId && pointer.codes.has(code));
  function setCodes(pointerId, codes) {
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    const previous = pointer.codes;
    pointer.codes = new Set(codes);
    const stick = sticks.find(entry => entry.element === pointer.element);
    if (stick) {
      if (pointer.codes.size) {
        for (const [token,pulse] of pointers) {
          if (pulse.directionStick === stick &&
              (pointer.codes.size !== pulse.directionSize || ![...pointer.codes].every(code=>pulse.codes.has(code)))) {
            pulse.directionStick = null;
            setCodes(token,pulse.actionCodes);
          }
        }
      }
      refreshLabels();
    }
    for (const code of previous) if (!pointer.codes.has(code) && !isHeldByOther(code, pointerId)) sendKey(code, false);
    for (const code of pointer.codes) if (!previous.has(code) && !isHeldByOther(code, pointerId)) sendKey(code, true);
  }
  function releasePointer(pointerId) {
    const pointer = pointers.get(pointerId);
    if (!pointer) return;
    clearTimeout(pointer.pulseTimer);
    if (pointer.pulseFrame != null) cancelAnimationFrame(pointer.pulseFrame);
    setCodes(pointerId, []);
    pointers.delete(pointerId);
    if (pointer.gestureTarget && ![...pointers.values()].some(other => other.gestureTarget === pointer.gestureTarget))
      pointer.gestureTarget.classList.remove('gesture-target');
    if (pointer.releaseGesture) pointer.element.closest('[data-control-side]').classList.remove('selecting-finisher');
    const stick = sticks.find(entry => entry.element === pointer.element);
    if (stick && stick.pointerId === pointerId) {
      stick.pointerId = null;
      stick.octant = null;
      stick.thumb.style.transform = 'translate(0px, 0px)';
      stick.element.classList.remove('pressed');
    } else if (![...pointers.values()].some(entry => entry.element === pointer.element)) pointer.element.classList.remove('pressed');
    try { if (pointer.element.hasPointerCapture?.(pointerId)) pointer.element.releasePointerCapture(pointerId); } catch (_) { /* Already cancelled by the browser. */ }
  }
  function releaseAll() { for (const pointerId of [...pointers.keys()]) releasePointer(pointerId); }
  function capture(element, event) {
    const phase = document.body.dataset.fightingPhase;
    if (disposed || root.hidden || phase === 'error' || pointers.has(event.pointerId) || (event.pointerType === 'mouse' && event.button !== 0)) return false;
    if ((phase === 'fight' && element.id === 'touch-confirm') || (phase === 'result' && element.closest('[data-control-side]'))) return false;
    event.preventDefault();
    pointers.set(event.pointerId, { element, codes:new Set() });
    try { element.setPointerCapture(event.pointerId); } catch (_) { /* Window pointer-up remains a release fallback. */ }
    element.classList.add('pressed');
    return true;
  }
  if (host?.request?.mode === 'local') {
    document.body.classList.add('local-touch');
    const second = root.querySelector('[data-control-side]').cloneNode(true);
    second.dataset.controlSide = 'p2';
    const stick = second.querySelector('[data-joystick]');
    Object.assign(stick.dataset, { up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight' });
    stick.setAttribute('aria-label', '玩家二方向搖桿');
    const attacks = ['KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO'];
    second.querySelectorAll('[data-code]').forEach((button,index) => button.dataset.code = attacks[index]);
    second.querySelector('[data-super-code]').dataset.superCode = 'KeyO';
    root.append(second);
  }
  root.querySelectorAll('[data-joystick]').forEach(element => {
    const stick = { element, thumb:element.querySelector('.joystick-thumb'), finisher:element.closest('[data-control-side]').querySelector('[data-super-code]'), pointerId:null };
    stick.grab = element.closest('[data-control-side]').querySelector('.throw');
    sticks.push(stick);
    function move(event) {
      if (stick.pointerId !== event.pointerId) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const radius = Math.min(rect.width,rect.height) / 2;
      if (!(radius > 0)) { releasePointer(event.pointerId); return; }
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const distance = Math.hypot(x,y);
      const factor = distance > 0 ? Math.min(1, radius * .55 / distance) : 0;
      stick.thumb.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
      // A held direction has a smaller release zone than the initial engagement.
      // This keeps a resting thumb from flickering between a move and neutral.
      if (distance <= radius * (stick.octant == null ? .16 : .11)) {
        stick.octant = null;
        setCodes(event.pointerId,[]);
        return;
      }
      const sector = Math.atan2(y,x) / (Math.PI / 4);
      const separation = Math.abs(((sector - (stick.octant ?? 0) + 12) % 8) - 4);
      // Allow six degrees of travel across a boundary before changing a held
      // direction. Deliberate rolls and direct reversals still take effect now.
      if (stick.octant == null || separation > .5 + 6/45)
        stick.octant = (Math.round(sector) + 8) % 8;
      const octant = stick.octant;
      const directions = [['right'],['right','down'],['down'],['down','left'],['left'],['left','up'],['up'],['up','right']];
      setCodes(event.pointerId,directions[octant].map(direction => element.dataset[direction]));
    }
    on(element,'pointerdown',event => {
      if (stick.pointerId !== null || !capture(element,event)) return;
      for (const owner of pointers.values())
        if (owner.releaseGesture && sticks[owner.side] === stick) delete owner.recentStickLift;
      stick.pointerId = event.pointerId;
      move(event);
    });
    on(element,'pointermove',move);
    on(element,'pointerup',event=>{
      const codes = pointers.get(event.pointerId)?.codes;
      if (stick.pointerId === event.pointerId && codes?.size) {
        for (const owner of pointers.values()) {
          if (owner.releaseGesture && sticks[owner.side] === stick)
            owner.recentStickLift = {codes:[...codes],at:performance.now()};
        }
      }
      releasePointer(event.pointerId);
    });
    for (const type of ['pointercancel','lostpointercapture']) on(element,type,event => releasePointer(event.pointerId));
  });
  // Both input devices feed the same mapped engine keys. A standalone skill
  // fires on release, so pressing a chord never leaks a preceding special.
  const normalActions = {a:'light', b:'heavy', c:'special', finish:'ultimate', super:'ultimate2', grab:'throwKey'};
  const skillActions = {a:'ultimate', b:'ultimate2', c:'throwKey'};
  function easyCode(side, action) {
    return Object.keys(defaultCodes[side]).find(code => defaultCodes[side][code] === action);
  }
  function easyAction(side, token, action) {
    const ctx = readFighter(side);
    if (action === 'ultimate2' && ctx?.definition) {
      const move = ctx.definition.moves[combatMoveKey(ctx.definition,ctx.actor,'ultimate2')];
      if (!move) {
        showHint('目前型態沒有超必殺，可在招式表查看其他必殺技。');
        return;
      }
      if (move.cost && !(ctx.state.training && ctx.state.fullMeter !== false) && ctx.actor.meter < move.cost) {
        showHint(move.name+'需要 '+move.cost+' 氣力，目前 '+ctx.actor.meter+'。');
        return;
      }
    }
    if (action === 'throwKey' && !hasThrow(ctx)) {
      showHint('目前型態沒有收錄投技。'); return;
    }
    if (directSkills && hint && !hint.hidden) {
      clearTimeout(hintTimer);
      hint.hidden=true;
      hint.textContent='';
    }
    setCodes(token,[easyCode(side,action)]);
  }
  function beginEasy(token,button,input = button.dataset.opfaInput) {
    const owner=pointers.get(token);
    const side=button.closest('[data-control-side]').dataset.controlSide==='p2' ? 1 : 0;
    owner.side=side;owner.input=input;
    if (owner.input==='skill') return;
    const held=[...pointers.values()].filter(other => other.side===side && other.input==='skill');
    held.forEach(other => { other.used=true; });
    easyAction(side,token,(held.length && skillActions[input]) || normalActions[input]);
  }
  function pulseAction(owner, action) {
    const token = Symbol('released-action');
    const pulse = {element:owner.element,codes:new Set()};
    pointers.set(token,pulse);
    easyAction(owner.side,token,action);
    if (!owner.releaseGesture || !pulse.codes.size) {
      pulse.pulseTimer = setTimeout(()=>releasePointer(token),48);
      return;
    }
    // Keep the direction and attack together until the battle has had a frame
    // to sample them, even if the player immediately lifts the joystick thumb.
    const stick = sticks[owner.side];
    const held = pointers.get(stick?.pointerId);
    // A single two-thumb lift can arrive as two separate WebKit pointerups.
    const lift = owner.recentStickLift;
    const direction = held ? held.codes : lift && performance.now()-lift.at <= 16 ? new Set(lift.codes) : null;
    if (direction?.size) {
      pulse.directionStick = stick;
      pulse.directionSize = direction.size;
      pulse.actionCodes = [...pulse.codes];
      setCodes(token,[...pulse.actionCodes,...direction]);
    }
    const earliestRelease = performance.now()+48;
    pulse.pulseFrame = requestAnimationFrame(()=>{
      pulse.pulseFrame = requestAnimationFrame(()=>{
        const remaining = earliestRelease-performance.now();
        if (remaining > 0) pulse.pulseTimer = setTimeout(()=>releasePointer(token),remaining);
        else releasePointer(token);
      });
    });
  }
  function targetAtRelease(owner, event) {
    const panel = owner.element.closest('[data-control-side]');
    const button = document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-opfa-input]');
    return button && button.closest('[data-control-side]') === panel && !button.hidden ? button : null;
  }
  function previewTarget(owner, target) {
    if (target === owner.gestureTarget) return;
    const previous = owner.gestureTarget;
    owner.gestureTarget = target;
    if (previous && ![...pointers.values()].some(other => other.gestureTarget === previous))
      previous.classList.remove('gesture-target');
    target?.classList.add('gesture-target');
  }
  function finishEasy(token, event) {
    const owner=pointers.get(token);
    if (owner?.releaseGesture && event) {
      const target = targetAtRelease(owner,event);
      const input = target?.dataset.opfaInput;
      const action = input === 'a' ? 'ultimate' : input === 'b' ? 'ultimate2' : normalActions[input];
      if (action) pulseAction(owner,action);
    }
    if (owner?.input==='skill' && !owner.used) {
      const held=[...pointers.values()].some(other=>other!==owner && other.side===owner.side && other.input==='skill');
      if (!held) {
        pulseAction(owner,'special');
      }
    }
    releasePointer(token);
  }
  function enableEasyKeys(direct) {
    opfaLayout=true;
    directSkills=direct;
    if (direct) {
      Object.assign(easyKeys[0], {KeyJ:'finish',KeyK:'super',KeyL:'grab'});
      Object.assign(easyKeys[1], {Numpad4:'finish',Numpad5:'super',Numpad6:'grab'});
    }
    for(const [side,stick] of sticks.entries()) {
      const panel=stick.element.closest('[data-control-side]');
      panel.classList.add('opfa-controls');
      panel.classList.toggle('direct-skills',direct);
      stick.grab.hidden=!direct;
      panel.querySelector('.direct-super').hidden=!direct;
      const actions = [['light','a','普攻'],['heavy','b','重擊'],['special','c','招式']];
      if (direct) actions.push(['ultimate','finish','必殺'],['direct-super','super','超必'],['throw','grab','投技']);
      else actions.push(['ultimate','skill','技能']);
      for (const [css,input,label] of actions) {
        const button=panel.querySelector('.'+css);
        button.dataset.opfaInput=input;
        const code=Object.keys(easyKeys[side]).find(key=>easyKeys[side][key]===input);
        const key=code.replace(/^(?:Key|Numpad)/,'');
        button.textContent=key;
        button.dataset.caption=label;
        button.setAttribute('aria-label',key+' '+label);
      }
    }
  }
  function keyboard(event) {
    if (!opfaLayout || hudKeyEvents.has(event) || releasingInputs || !playable) return;
    const token='keyboard:'+event.code;
    if (event.type==='keyup' && pointers.has(token)) {
      event.preventDefault();event.stopImmediatePropagation();finishEasy(token);return;
    }
    if (event.type!=='keydown' || document.body.dataset.fightingPhase!=='fight'
        || document.getElementById('practice-guide')?.hidden===false
        || event.ctrlKey || event.metaKey || event.altKey || event.target?.isContentEditable) return;
    const side=easyKeys.findIndex(map=>Object.hasOwn(map,event.code));
    if (side < 0) {
      const legacy = defaultCodes[0][event.code] || defaultCodes[1][event.code];
      if (['light','heavy','special','throwKey','ultimate','ultimate2'].includes(legacy)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (!sticks[side]) return;
    event.preventDefault();event.stopImmediatePropagation();
    if (event.repeat || pointers.has(token)) return;
    const panel=sticks[side].element.closest('[data-control-side]');
    const input=easyKeys[side][event.code];
    const button=panel.querySelector('[data-opfa-input="'+(directSkills && input==='skill'?'finish':input)+'"]');
    pointers.set(token,{element:button,codes:new Set()});
    button.classList.add('pressed');
    beginEasy(token,button,input);
  }
  on(window,'keydown',keyboard,true);
  on(window,'keyup',keyboard,true);
  root.querySelectorAll('[data-code]').forEach(button => {
    on(button,'pointerdown',event => {
      if (!capture(button,event)) return;
      if (releaseGestures && button.dataset.opfaInput === 'finish') {
        const owner = pointers.get(event.pointerId);
        const panel = button.closest('[data-control-side]');
        owner.side = panel.dataset.controlSide === 'p2' ? 1 : 0;
        if ([...pointers.values()].some(other => other.releaseGesture && other.side === owner.side)) {
          releasePointer(event.pointerId);
          return;
        }
        owner.releaseGesture = true;
        panel.classList.add('selecting-finisher');
        previewTarget(owner,button);
        return;
      }
      if (opfaLayout && button.dataset.opfaInput) { beginEasy(event.pointerId,button);return; }
      const stick = button.dataset.superCode && sticks.find(entry => entry.finisher === button);
      const command = stick ? finisher(stick) : null;
      if (command) {
        stick.finisher.textContent = command.label;
        if (command.hint) showHint(command.hint);
        if (command.super === undefined) return;
      } else if (button.classList.contains('throw')) {
        const side = button.closest('[data-control-side]').dataset.controlSide === 'p2' ? 1 : 0;
        const ctx = readFighter(side);
        if (!hasThrow(ctx)) {
          showHint(ctx.actor.voyageForm ? '目前型態沒有投技。' : '這個角色版本目前沒有收錄投技。');
          return;
        }
      }
      // Latch the action until this finger lifts, even when the stick returns to neutral.
      setCodes(event.pointerId,[command?.super ? button.dataset.superCode : button.dataset.code]);
    });
    on(button,'pointermove',event=>{
      const owner=pointers.get(event.pointerId);
      if (owner?.releaseGesture) {
        previewTarget(owner,targetAtRelease(owner,event));
        return;
      }
      if(owner?.input!=='skill' || owner.used) return;
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-opfa-input]');
      if(!target || target.closest('[data-control-side]')!==button.closest('[data-control-side]')) return;
      const action=skillActions[target.dataset.opfaInput];
      if(action){owner.used=true;easyAction(owner.side,event.pointerId,action);}
    });
    on(button,'pointerup',event=>finishEasy(event.pointerId,event));
    for (const type of ['pointercancel','lostpointercapture']) on(button,type,event => releasePointer(event.pointerId));
  });
  // Captured pointer events normally arrive at their owner; the window fallback
  // also handles older WebViews that revoke capture while changing app focus.
  on(window,'pointerup',event=>finishEasy(event.pointerId,event));
  on(window,'pointercancel',event=>releasePointer(event.pointerId));
  on(document,'visibilitychange',() => { if (document.hidden) releaseInputs(); });
  let labelTimer;
  function setPhase(phase) {
    clearInterval(labelTimer);
    releaseAll();
    document.body.dataset.fightingPhase = phase;
    if (hint) hint.hidden = true;
    refreshLabels();
    // The actor can change form or cross sides while the stick is stationary.
    if (phase === 'fight' && !root.hidden)
      labelTimer = setInterval(() => { if (!document.hidden) refreshLabels(); }, 125);
  }
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
  const playable = host?.request?.role !== 'spectator' && host?.request?.mode !== 'cpuVsCpu';
  document.body.classList.toggle('touch-mode',touch);
  root.hidden = !touch || !playable;
  setPhase('menu');
  return { releaseAll, setPhase, configure(getFighter, keys, easy = false, direct = false, gestures = false) {
    if (easy && !opfaLayout) enableEasyKeys(direct);
    releaseGestures = direct && gestures;
    readFighter = getFighter;
    bindings = keys;
    refreshLabels();
  }, dispose() { if (disposed) return; releaseAll(); disposed=true; clearInterval(labelTimer); clearTimeout(hintTimer); removers.forEach(remove=>remove()); } };
}
function fitViewport() {
  const viewport = window.visualViewport;
  const values = { '--viewport-width':`${viewport?.width || innerWidth}px`, '--viewport-height':`${viewport?.height || innerHeight}px`, '--viewport-left':`${viewport?.offsetLeft || 0}px`, '--viewport-top':`${viewport?.offsetTop || 0}px` };
  for (const [name,value] of Object.entries(values)) if (document.documentElement.style.getPropertyValue(name) !== value) document.documentElement.style.setProperty(name,value);
}
function releaseInputs() {
  if (releasingInputs) return;
  releasingInputs = true;
  try {
    touchControls?.releaseAll();
    session?.releaseInputs?.();
  } finally { releasingInputs = false; }
}
function close(reason = 'user') {
  if (closed) return;
  closed = true;
  releaseInputs();
  session?.dispose?.(reason);
  touchControls?.dispose();
  abortController.abort();
  displayAdapter?.clear();
  post('closed', { reason });
}
function fail(error) {
  releaseInputs();
  if (touchControls) touchControls.setPhase('error');
  status.hidden = false;
  begin.hidden = true;
  const message=String(error?.message??error);
  console.error('Fighting viewer failed:',message);
  statusText.textContent = /[\u3400-\u9fff]/.test(message)?message:'格鬥暫時無法載入，請返回航程後重試。';
  post('error', { code:'ENGINE_START_FAILED', message:statusText.textContent.slice(0,1024) });
}
returnButton.addEventListener('click', () => {
  if (started && !closed && !matchComplete && !window.confirm('離開這場對戰並返回航程？')) return;
  close('user');
});
window.addEventListener('pagehide', () => close('pagehide'));
window.addEventListener('blur', releaseInputs);
window.addEventListener('orientationchange', releaseInputs);
window.addEventListener('resize', () => { releaseInputs(); fitViewport(); });
window.visualViewport?.addEventListener('resize', () => { releaseInputs(); fitViewport(); });
window.visualViewport?.addEventListener('scroll', fitViewport);
window.addEventListener('po-fighting-release-inputs', releaseInputs);
window.addEventListener('po-fighting-room-update', event => {
  const detail = event.detail;
  if (detail?.protocol !== 1 || detail.eventId !== request?.eventId || detail.matchId !== request?.matchId || detail.nonce !== request?.nonce) return;
  releaseInputs();
  pendingRoomCode = detail.roomCode;
  session?.updateRoom?.(detail.roomCode);
});
touchControls=createTouchControls(document.getElementById('touch'));
installGameplayInteractionGuard(document.body, abortController.signal);
fitViewport();
if (typeof ResizeObserver === 'function') {
  const viewportObserver = new ResizeObserver(fitViewport);
  viewportObserver.observe(document.body);
  abortController.signal.addEventListener('abort',()=>viewportObserver.disconnect(),{once:true});
}

async function initialize() {
  if (!host || host.protocol !== 1 || typeof host.postMessage !== 'function') throw new Error('請從航海錄的格鬥事件進入。');
  request = host.request;
  if (!request || request.protocol !== 1 || !request.eventId || !request.matchId || !request.nonce) throw new Error('對戰場次資訊不完整，請返回航程重試。');
  document.getElementById('identity').textContent = `${request.p1?.name ?? '玩家一'}　對　${request.p2?.name ?? '玩家二'}`;
  if (request.providerVersion === installedVersion) {
    await openOriginalBattle({ request, featureBase, signal: abortController.signal, post, press, begin,
      status, statusText, fail, build: __PO_FIGHTING_BUILD__,
      takeControls() { touchControls.dispose(); touchControls = null; }
    });
    return;
  }
  const responses = await Promise.allSettled([
    fetch(new URL('./previous-provider.json', featureBase), {credentials:'omit',redirect:'error',signal:abortController.signal}).then(async response => {const value=await response.json();if(!response.ok||!value.available)throw new Error(value.message??'格鬥版本暫時無法載入');return value;}),
    fetch(new URL('./zh-TW.json',featureBase), {credentials:'omit',redirect:'error',signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('繁中資料無法載入');return response.json();}),
    fetch(new URL('./display.json',featureBase), {credentials:'omit',redirect:'error',signal:abortController.signal}).then(response=>{if(!response.ok)throw new Error('角色與招式資料無法載入');return response.json();}),
  ]);
  const values=responses.map(result=>{if(result.status!=='fulfilled')throw result.reason;return result.value;});
  const [currentManifest, locale, display] = values;
  if (currentManifest.viewerBuild !== __PO_FIGHTING_BUILD__ ||
      currentManifest.selfHost?.pack !== 'one-piexel-848d-2545b83a4795923a' ||
      currentManifest.selfHost.manifestSha256 !== 'e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1' ||
      await sha256(JSON.stringify(currentManifest.fighters)) !== '7bbb84a0b48d35909e20644040511ed5893230de9f92e459a132101324345e84')
    throw new Error('格鬥名冊已更新，請返回派對再進入。');
  let manifest = currentManifest;
  const prefixVersion='one-piexel-zh-v1:848da602217fcf36.74442613.2b07a7a1.';
  let historic=historicTournaments.find(row=>request.providerVersion===prefixVersion+row.build.slice(0,8));
  if (!historic && SELFHOST_PROVIDER_ALIASES.includes(request.providerVersion)) historic=historicTournaments.find(row=>row.pack==='one-piexel-848d-7cc20484d6f219cc');
  const opfaControls = !historic || historic.opfaControls === true;
  const directControls = !historic || historic.directSkills === true;
  if(historic){
    if(!opfaControls && request.eventId.startsWith('practice:'))throw new Error('練習名冊已更新，請返回派對重新選角。');
    const legacy = historicRoster.fighters.map(({id,name,title}) => ({id,name,title}));
    const fighters = historic.count === 61 ? currentManifest.fighters : historic.count === legacy.length ? legacy : legacy.slice(0,53).concat(retiredFighters.slice(0,historic.count-53));
    if(await sha256(JSON.stringify(fighters))!==historic.rosterHash)throw new Error('舊賽事名冊驗證失敗。');
    const prefix=new URL('./vendor/'+historic.pack+'/',featureBase);
    const engine=contractTools.SELFHOST_ENGINE;
    manifest={...currentManifest,fighters,version:prefixVersion+historic.build.slice(0,8),viewerBuild:historic.build,
      entry:new URL(engine.entry.path,prefix).href,
      modules:Object.fromEntries(Object.entries(engine.modules).map(([role,row])=>[role,new URL(row.path,prefix).href])),
      selfHost:{schema:1,pack:historic.pack,manifest:prefix.pathname+'manifest.json',manifestSha256:historic.manifest}};
  }
  const ownSource=contractTools.validateSelfHostProvider(manifest,featureBase);
  const nativeFetch=window.fetch.bind(window);
  configurePaintedArt({baseUrl:featureBase,fetch:nativeFetch,signal:abortController.signal});
  const indexResponse=await nativeFetch(ownSource.manifestUrl,{credentials:'omit',redirect:'error',signal:abortController.signal});
  if(!indexResponse.ok)throw new Error('格鬥自架資源清單無法載入。');
  const indexText=await indexResponse.text();
  if(indexText.length>2*1024*1024||await sha256(indexText)!==ownSource.manifestSha256)throw new Error('格鬥自架清單驗證失敗。');
  const resources=contractTools.validateSelfHostPack(JSON.parse(indexText),manifest,featureBase);
  const providerIdentity=await resolveProviderIdentity(request.providerVersion,manifest,{locale,display});
  // Native ready/results and the saved tournament must retain one identity.
  // The current manifest still pins the code/source actually loaded below.
  request = Object.freeze({...request,providerVersion:providerIdentity});
  const verifiedCode=await verifySelfHostCode(resources,nativeFetch,abortController.signal);
  const source=verifiedCode.get(resources.entry);
  if(typeof source!=='string')throw new Error('格鬥入口尚未驗證。');
  displayAdapter=createDisplayAdapter({locale,display,expectedKeys:manifest.localeKeys,onMissing:key=>console.warn('Missing fighting label',key)});
  // Static game files stay in this fixed own-origin pack. Broker traffic is
  // the existing public PeerJS service; account/ranked/ads are anonymous-only.
  installSelfHostResourceMapping(resources,abortController.signal,nativeFetch);
  const guideButton = document.getElementById('practice-guide-button');
  const guideDialog = document.getElementById('practice-guide');
  const guideRows = guideDialog.querySelector('tbody');
  const moveInputs = {
  "lightA": "普攻",
  "lightFwd": "前 ＋ 普攻",
  "lightBack": "後 ＋ 普攻",
  "lightB": "普攻 ×2",
  "lightC": "普攻 ×3",
  "lightUp": "↑ ＋ 普攻",
  "heavy": "重擊",
  "heavyFwd": "前 ＋ 重擊",
  "heavyBack": "後 ＋ 重擊",
  "heavyUp": "↑ ＋ 重擊",
  "crouchLight": "↓ ＋ 普攻",
  "crouchHeavy": "↓ ＋ 重擊",
  "airLight": "空中・普攻",
  "airHeavy": "空中・重擊",
  "airSpecial": "空中・招式",
  "airSpecialU": "空中・↑ ＋ 招式",
  "airSpecialF": "空中・前 ＋ 招式",
  "airSpecialD": "空中・↓ ＋ 招式",
  "specialN": "招式",
  "specialF": "前 ＋ 招式",
  "specialU": "↑ ＋ 招式",
  "specialUF": "斜上前 ＋ 招式",
  "specialD": "↓ ＋ 招式",
  "specialDB": "斜後下 ＋ 招式",
  "specialB": "後 ＋ 招式",
  "throw": directControls ? "近身・投技鍵 L" : "近身・投技",
  "throwBack": "近身・後 ＋ 投技",
  "ultimate": directControls ? "必殺鍵 J；氣力依角色招式" : "必殺・1 格氣",
  "ultimate2": directControls ? "超必鍵 K；氣力依角色招式" : !opfaControls ? "超必・2 格氣；手機推住方向＋必殺。角色專屬方向優先。" : "超必・P＋I，氣力依招式。",
};
  const quickGrid = document.createElement('table');
  quickGrid.className = 'command-grid';
  quickGrid.hidden = true;
  guideRows.closest('table').before(quickGrid);
  let gridAvailable = false;
  const localized = name => display[name] || name;
  function showGroundInputs(fighter, actor, stateName) {
    quickGrid.replaceChildren();
    gridAvailable = !!fighter.moves.lightFwd;
    if (!gridAvailable) return;
    const sigMove=fighter.moves[combatMoveKey(fighter,actor,fighter.voyageUltimateInputs?.[2] || 'ultimate')];
    if (stateName || fighter.voyageSignature) {
      const caption=[];
      if(stateName)caption.push('目前型態　'+stateName);
      if(fighter.voyageSignature && sigMove)caption.push('下＋必殺　'+sigMove.name+'　'+(sigMove.cost/100)+' 格氣');
      quickGrid.createCaption().textContent=caption.join('　／　');
    }
    const head = quickGrid.createTHead().insertRow();
    for (const label of ['方向','普攻','重擊','招式']) {
      const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.append(th);
    }
    const body = quickGrid.createTBody();
    const form = actor?.voyageForm && fighter.voyageForm;
    for (const [direction,code,light,heavy,special] of [
      ['原地',5,'lightA','heavy','specialN'],['前',6,'lightFwd','heavyFwd','specialF'],
      ['後',4,'lightBack','heavyBack','specialB'],['下',2,'crouchLight','crouchHeavy','specialD']]) {
      const row = body.insertRow();
      const th = document.createElement('th'); th.scope='row'; th.textContent=direction; row.append(th);
      for (let slot of [light,(!form && fighter.voyageStrengths?.['ground'+code]) || heavy,special]) {
        const move = fighter.moves[combatMoveKey(fighter,actor,slot)];
        row.insertCell().textContent = move ? localized(move.name) : '—';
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
    guideOpener?.focus();
  }
  function showGuidePage(page) {
    const rows = [...guideRows.rows], firstMovePage = gridAvailable ? 2 : 1, count = firstMovePage + Math.ceil(rows.length / 4);
    page = Math.max(0, Math.min(page, count - 1));
    guideDialog.dataset.page = String(page);
    quickGrid.hidden = !gridAvailable || page !== 0;
    for (const node of guideDialog.querySelectorAll('.guide-radar,.guide-scroll > p')) node.hidden = page !== firstMovePage - 1;
    guideRows.closest('table').hidden = page < firstMovePage;
    rows.forEach((row, i) => row.hidden = Math.floor(i / 4) + firstMovePage !== page);
    const nav = guideDialog.querySelector('.guide-pages');
    nav.querySelector('output').textContent = page < firstMovePage ? (gridAvailable && page === 0 ? '地面方向招' : '能力圖') : (page-firstMovePage+1)+' / '+(count-firstMovePage);
    nav.querySelector('[data-delta="-1"]').disabled = page === 0;
    nav.querySelector('[data-delta="1"]').disabled = page === count - 1;
  }
  guideDialog.querySelector('.guide-pages').addEventListener('click', e => {
    const button = e.target.closest('[data-delta]');
    if (button) showGuidePage(Number(guideDialog.dataset.page) + Number(button.dataset.delta));
  });
  function openGuide(fighter, opener, scene) {
    if (!fighter || !guideDialog.hidden) return;
    guideOpener = opener;
    const actor = scene?.state?.fighters?.[0];
    const stateName = actor?.voyageForm ? fighter.voyageForm?.name : actor?.voyageGearActive ? '二檔' : '';
    const name = manifest.fighters.find(row => row.id === fighter.id)?.name || fighter.name;
    guideDialog.querySelector('h2').textContent = [name, stateName, '招式表'].filter(Boolean).join('・');
    const selectedRadar = guideDialog.querySelector('.guide-radar');
    const ranges = openGuide.ranges;
    selectedRadar.innerHTML = ranges ? radarMarkup([fighter.health,fighter.moves.lightA.hits[0].damage,fighter.walk,fighter.dash,fighter.back,fighter.jump[1]], ranges) : '';
    showGroundInputs(fighter,actor,stateName);
    guideRows.replaceChildren();
    const activeForm = actor?.voyageForm && fighter.voyageForm;
    const currentKey = slot => combatMoveKey(fighter,actor,slot);
    function addMoveRow(move,input) {
      const row = guideRows.insertRow();
      row.insertCell().textContent = display[move.name] || move.name;
      row.insertCell().textContent = input;
    }
    for (const [slot, input] of Object.entries(moveInputs)) {
      if (slot === 'lightA') {
        repeatedLightSteps(fighter,actor).forEach((step,i) =>
          addMoveRow(fighter.moves[step.key],lightStepHint(step,i+1,fighter)));
        continue;
      }
      if (slot === 'lightB' || slot === 'lightC') continue;
      const move = fighter.moves[currentKey(slot)];
      if (!move) continue;
      const hint = fighter.voyageSignature && slot==='ultimate'
        ? (directControls ? '地面下＋必殺鍵 J，需 ' : !opfaControls ? '地面下＋必殺（鍵盤 S＋G），需 ' : '地面下＋P＋U（鍵盤 S＋P＋U），需 ')+move.cost+' 氣力。'+fighter.voyageSignature.description : input;
      addMoveRow(move,hint);
    }
    if (fighter.id.startsWith('opfa-')) {
      const label = (slot) => moveInputs[slot] || ({crouchHeavyFwd:'斜前下＋重擊'}[slot]) || slot;
      const dir = {'1':'斜後下','2':'下','3':'斜前下','4':'後','6':'前'};
      const extra = (fighter.voyageGuide || []).filter(([title])=>{
        if (!activeForm) return true;
        const key=Object.keys(fighter.moves).find(k=>fighter.moves[k].name===title);
        return !key || fighter.moves[currentKey(key)]?.name===title;
      });
      for (const [key,slot] of Object.entries(fighter.voyageUltimateInputs || {})) {
        const move = fighter.moves[currentKey(slot)];
        if (!move) continue;
        const meter = move.cost ? '，需 '+move.cost+' 氣力' : '';
        const ally = slot==='team_call' && practiceRoster.find(row=>row.id===fighter.voyageCrew?.ally);
        const title = ally ? move.name+'・搭檔 '+ally.name : move.name;
        const condition = ally ? '；搭檔可出場，首擊命中後接續。' : '';
        extra.push([title,'地面'+dir[key]+'＋必殺'+meter+condition]);
      }
      if (!activeForm && fighter.voyageGrabInputs) {
        for (const [direction,slot] of Object.entries(fighter.voyageGrabInputs)) {
          const move=fighter.moves[currentKey(slot)];
          if (move && (direction==='forward' || direction==='back'))
            extra.push([move.name,direction==='back'?'近身・斜後下＋投技':'近身・下＋投技']);
        }
      }
      for (const [cmd,slot] of Object.entries(!activeForm && fighter.voyageStrengths || {}))
        extra.push([fighter.moves[slot].name,(cmd.startsWith('air')?'空中':'地面')+dir[cmd.slice(-1)]+'＋重擊']);
      for (const [button,route] of Object.entries(!activeForm && fighter.voyageRunningAttacks || {}))
        extra.push([fighter.moves[route.slot].name,'連推兩次前方向，衝刺'+(route.after?'滿 '+route.after+' 幀後':'中')+'按'+(button==='light'?'普攻':'重擊')]);
      if(!activeForm && !actor?.voyageGearActive) {
        for (const [slot,key] of Object.entries(fighter.voyageForm?.moves || {}))
          if (moveInputs[slot] && key!==slot) extra.push([fighter.moves[key].name,fighter.voyageForm.name+'型態・'+label(slot)]);
      }
      const activeMoves=activeForm
        ? [...new Set(Object.values({...activeForm.moves,...(actor.voyageShortHop && activeForm.shortHopMoves)}))].map(key=>fighter.moves[key])
        : Object.entries(fighter.moves).filter(([key])=>!key.startsWith('form_') &&
          (!actor?.voyageGearActive || currentKey(key)===key)).map(([,m])=>m);
      for (const move of activeMoves) {
        const hold = move.voyageHold;
        if (hold && hold.tap !== hold.strong) {
          const btn = {16:'普攻',32:'重擊',64:'招式'}[hold.button];
          const first = hold.middleAt ?? hold.strongAt;
          extra.push([fighter.moves[hold.tap].name,move.name+'時按住'+btn+'，在第 '+first+' 幀前放開']);
          if (hold.middleAt) extra.push([fighter.moves[hold.middle].name,'按住'+btn+'，在第 '+hold.middleAt+'～'+(hold.strongAt-1)+' 幀放開']);
          extra.push([fighter.moves[hold.strong].name,'按住'+btn+'至少 '+hold.strongAt+' 幀再放開']);
        }
        for (const [slot,key] of Object.entries(move.voyageFollow?.inputs || {}))
          extra.push([fighter.moves[key].name,move.name+'命中後＋'+label(slot)]);
        for (const route of move.voyageCancels || [])
          if ((!route.baseFormOnly || !activeForm) && (!route.requiresSecondGear || actor?.voyageGearActive) && fighter.moves[currentKey(route.to)])
            extra.push([fighter.moves[currentKey(route.to)].name,move.name+(route.hitOnly?'命中':'命中或被擋')+'後'+(route.firstTick?'（動作滿 '+route.firstTick+' 幀）':'')+'再按'+label(route.input)]);
        for (const [slot,route] of Object.entries(move.voyageFreeInputs || {}))
          if (fighter.moves[currentKey(route[1])])
            extra.push([fighter.moves[currentKey(route[1])].name,move.name+'出招'+(route[0]?'滿 '+route[0]+' 幀':'後')+'再按'+label(slot)]);
        if (move.voyageJumpConfirm) extra.push([move.name+'・跳躍取消',(move.voyageJumpTargetAir?'擊飛對手':'命中')+'後按上或斜上']);
      }
      if (!fighter.moves[currentKey('airSpecial')]) {
        const fallback=fighter.moves[currentKey('airHeavy')] || fighter.moves[currentKey('airLight')];
        if (fallback) extra.push([fallback.name,'空中按招式，沒有對應的空中特技時使出']);
      }
      const seen = new Set([...guideRows.rows].map(row=>JSON.stringify([...row.cells].map(cell=>cell.textContent))));
      for (const [name,input] of extra) {
        const key = JSON.stringify([name,input]);
        if (seen.has(key)) continue;
        seen.add(key);
        const row = guideRows.insertRow();
        row.insertCell().textContent = name;
        row.insertCell().textContent = input;
      }
    }
    releaseInputs();
    if (scene) { previousPause = scene.paused; scene.paused = true; }
    guideScene = scene;
    guideDialog.hidden = false;
    guideDialog.querySelector('button').focus();
    showGuidePage(0);
  }
  guideButton.addEventListener('click', () => {
    const scene = capturedApp?.current ?? capturedApp?.scene;
    if (scene?.setup?.mode === 'training' && scene.ready && typeof scene.drawMoveList === 'function') {
      openGuide(practiceRoster.find(row => row.id === scene.setup.p1),guideButton,scene);
    }
  });
  guideDialog.querySelector('button').addEventListener('click', closeGuide);
  function guideKey(event) {
    if (guideDialog.hidden) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.type === 'keyup') closeGuide();
    } else if (event.key === 'Tab') event.preventDefault();
  }
  for (const type of ['keydown','keyup']) window.addEventListener(type,guideKey,true);
  abortController.signal.addEventListener('abort', () => {
    for (const type of ['keydown','keyup']) window.removeEventListener(type,guideKey,true);
    closeGuide();
  },{once:true});
  let practiceRoster = [];
  let rosterArt;
  let capturedApp;
  function installPracticeSelection(app, roster) {
    const panel = document.getElementById('practice-picker');
    const grid = panel.querySelector('.practice-roster');
    const art = panel.querySelector('.picker-hero img');
    const name = panel.querySelector('.picker-name');
    const title = panel.querySelector('.picker-title');
    const readStats = fighter => [fighter.health,fighter.moves.lightA.hits[0].damage,fighter.walk,fighter.dash,fighter.back,fighter.jump[1]];
    const allStats = roster.map(readStats);
    const ranges = allStats[0].map((_,i)=>{const axis=allStats.map(row=>row[i]);return [Math.min(...axis),Math.max(...axis)];});
    openGuide.ranges = ranges;
    const heading = panel.querySelector('h2');
    const confirm = panel.querySelector('.picker-confirm');
    const rival = panel.querySelector('.picker-rival');
    const entries = new Map(manifest.fighters.map(f => [f.id,f]));
    const base = new URL('./sprites/', new URL(manifest.selfHost.manifest,featureBase));
    let scene, step, index, frame;
    let coveredScene = null, originalDraw;
    function coverSelector(next) {
      if (coveredScene === next) return;
      if (coveredScene) coveredScene.draw = originalDraw;
      coveredScene = next;
      if (next && typeof next.draw === 'function') {
        originalDraw = next.draw;
        // This canvas sits entirely under the opaque HTML selector. Drawing
        // it starts fetching an extra stage and pictures for hidden fighters.
        next.draw = function(...args) {
          if (panel.hidden) return originalDraw.apply(this,args);
        };
      }
    }
    const activeScene = () => app.current ?? app.scene;
    const book = panel.querySelector('.picker-book');
    book.addEventListener('click', () => openGuide(roster[index],book,null));
    const pages = panel.querySelector('.practice-pages');
    function showRosterPage(page) {
      const count = Math.ceil(roster.length / 8);
      page = Math.max(0, Math.min(page, count - 1));
      pages.dataset.page = String(page);
      pages.querySelector('output').textContent = (page+1) + ' / ' + count;
      pages.querySelector('[data-delta="-1"]').disabled = page === 0;
      pages.querySelector('[data-delta="1"]').disabled = page === count-1;
      [...grid.children].forEach((button,i) => {
        button.hidden = Math.floor(i/8) !== page;
        if (button.hidden) return;
        const image = button.querySelector('img');
        if (!image.hasAttribute('src')) image.src = image.dataset.src;
      });
    }
    pages.addEventListener('click', e => {
      const button = e.target.closest('[data-delta]');
      if (button) showRosterPage(Number(pages.dataset.page) + Number(button.dataset.delta));
    });
    function preview(next) {
      index = next;
      showRosterPage(Math.floor(next / 8));
      const fighter = roster[index], label = entries.get(fighter.id);
      for (const [i,button] of Array.from(grid.children).entries()) button.setAttribute('aria-pressed',String(i === index));
      const other = roster[scene.cursors[1-step].index];
      const portraitPair = fighter.id.startsWith('opfa-') || other.id.startsWith('opfa-');
      panel.toggleAttribute('data-portrait-pair', portraitPair);
      // Each side uses its own full-size illustration, including mixed-roster matches.
      const previewUrl = id => new URL(id + (id.startsWith('opfa-') ? '-portrait.png' : '-art.png'),base).href;
      art.src = previewUrl(fighter.id);
      rival.querySelector('img').src = previewUrl(other.id);
      name.textContent = label?.name || fighter.name;
      title.textContent = label?.title || '';
      panel.querySelector('.picker-stats').innerHTML = radarMarkup(allStats[next],ranges);
      confirm.textContent = step === 1 ? '選定陪練・開始' : '選定出戰角色';
    }
    roster.forEach((fighter,i) => {
      const button = document.createElement('button'), portrait = document.createElement('img'), caption = document.createElement('span');
      button.type = 'button';
      portrait.alt = ''; portrait.loading = 'lazy';
      button.dataset.fighterId = fighter.id;
      portrait.dataset.src = new URL(fighter.id + '-face.png',base).href;
      caption.textContent = entries.get(fighter.id)?.name || fighter.name;
      button.append(portrait,caption); grid.append(button);
      button.addEventListener('click',()=>preview(i));
    });
    confirm.addEventListener('click',() => {
      if (!scene || scene !== activeScene() || scene.picking !== step) return;
      releaseInputs();
      scene.cursors[step].index = index;
      scene.tick([{action:'confirm',side:0}]);
      refresh();
    });
    function refresh() {
      const next = activeScene();
      if (next?.mode === 'training' && Array.isArray(next.cursors) && typeof next.finish === 'function') {
        if (scene !== next || step !== next.picking) {
          scene = next; step = scene.picking; panel.hidden = false;
          coverSelector(scene);
          rosterArt?.setCovered(true);
          panel.dataset.step = String(step);
          const other = roster[scene.cursors[1-step].index];
          rival.querySelector('strong').textContent = entries.get(other.id)?.name || other.name;
          rival.querySelector('small').textContent = step ? '出戰・已選定' : '陪練・待選';

          heading.textContent = step === 1 ? '選擇陪練角色' : '選擇出戰角色';
          preview(scene.cursors[step].index);
        }
      } else if (scene) {
        // current points to the incoming scene during the outgoing fade.
        // Keep the HTML selector on top until the underlying selector exits.
        if (app.scene === scene) return;
        panel.hidden = true; scene = null;
        coverSelector(null);
        rosterArt?.setCovered(false);
      }
    }
    function pickerKey(event) {
      if (panel.hidden || !guideDialog.hidden) return;
      event.stopImmediatePropagation();
      if (event.type !== 'keydown') return;
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key];
      if (delta) {
        event.preventDefault(); preview(Math.max(0,Math.min(roster.length - 1,index + delta)));
        grid.children[index].focus();
      } else if (event.key === 'Enter' && !event.repeat && ![confirm,book].includes(document.activeElement) && !pages.contains(document.activeElement)) {
        event.preventDefault(); confirm.click();
      }
    }
    for (const type of ['keydown','keyup']) window.addEventListener(type,pickerKey,true);
    abortController.signal.addEventListener('abort',()=>{for(const type of ['keydown','keyup']) window.removeEventListener(type,pickerKey,true);},{once:true});
    function update() { refresh(); frame = requestAnimationFrame(update); }
    update();
    abortController.signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);panel.hidden=true;coverSelector(null);},{once:true});
  }
  let modulePromise;
  const onApp = async app => {
    if(capturedApp)return;
    capturedApp=app;
    document.documentElement.lang='zh-Hant';
    try {
      const names=Object.keys(manifest.modules);
      const loaded=await Promise.allSettled(names.map(name=>import(manifest.modules[name])));
      const modules={};loaded.forEach((result,index)=>{if(result.status!=='fulfilled')throw result.reason;modules[names[index]]=result.value;});
      practiceRoster = modules.characters?.t || modules.characters?.ROSTER || [];
      const lockedLegacy = historic && !request.eventId.startsWith('practice:') &&
        [request.p1, request.p2].some(player => player?.character && !player.character.startsWith('opfa-'));
      if (opfaControls && !lockedLegacy) {
        // The select scenes, random CPU choices and session defaults share this array.
        // A resumed battle has its own viewer instance and original roster ordering.
        const current = practiceRoster.filter(fighter => fighter.id.startsWith('opfa-'));
        if (current.length !== 61) throw new Error('OPFA 角色名單不完整。');
        practiceRoster.splice(0, practiceRoster.length, ...current);
      }
      if(manifest.selfHost.pack==='one-piexel-848d-05f818462466d60b') {
        void preparePaintedArt([request.p1?.character,request.p2?.character].filter(Boolean));
        installSignatureEffects(app,practiceRoster);
      }
      if (['one-piexel-848d-bb205d4e8450fd64','one-piexel-848d-5c0f360f10a83772','one-piexel-848d-25f23d4e96471a19','one-piexel-848d-829f510252426c9f','one-piexel-848d-2545b83a4795923a'].includes(manifest.selfHost.pack)) installSignatureProjectileEnds(app,modules.characters.i);
      const rosterById = new Map(practiceRoster.map(fighter=>[fighter.id,fighter]));
      touchControls.configure(side=>{
        const scene=app.current ?? app.scene;
        const state=scene?.rb?.state ?? scene?.state;
        const localSide=request.mode==='online' ? (scene?.session?.side ?? (request.role==='guest'?1:0)) : side;
        const actor=state?.fighters?.[localSide];
        return actor && {actor,state,definition:rosterById.get(actor.char)};
      },modules.app?.g,opfaControls,directControls,!historic || historic.releaseGestures === true);
      const startRequest={...request,roomCode:pendingRoomCode??request.roomCode};
      session=await startEngineSession({app,modules,request:startRequest,verifyCombatProfiles:!historic,post:(type,data)=>{
        if (startRequest.eventId.startsWith('practice:') && type === 'match-started') guideButton.hidden = false;
        if (type === 'match-result' || type === 'error' || type === 'closed') { closeGuide(); guideButton.hidden = true; }
        post(type,data);
      },signal:abortController.signal});
      if (startRequest.eventId.startsWith('practice:') && startRequest.mode === 'versusCpu') {
        installPracticeSelection(app,practiceRoster);
        const readout=document.getElementById('practice-move');
        let previousMove=null, lastTick=-1, until=0;
        function displayPracticeMove(now) {
          const state=app.current?.state, actor=state?.fighters?.[0];
          if (actor && state.phase==='fight' && actor.move) {
            if(actor.move!==previousMove || actor.t<lastTick){
              const fighter=rosterById.get(actor.char);
              const move=fighter?.moves[combatMoveKey(fighter,actor,actor.move) || actor.move];
              if(move){readout.textContent=localized(move.name); until=now+850;}
            }
            lastTick=actor.t;
          }
          previousMove=actor?.move;
          readout.hidden=!(now<until && state?.phase==='fight' && guideDialog.hidden);
          if(!abortController.signal.aborted) requestAnimationFrame(displayPracticeMove);
        }
        requestAnimationFrame(displayPracticeMove);
      }
      if(pendingRoomCode)session.updateRoom?.(pendingRoomCode);
    } catch(error){fail(error);}
  };
  globalThis.__PO_ONE_PIEXEL__={...displayAdapter,captureApp:app=>{queueMicrotask(()=>onApp(app));},bootFailed:fail};
  const hostedBoot = supportsVerifiedHostedBoot(manifest,resources);
  let patched = patchProviderEntry(source,manifest,resources);
  if (hostedBoot && (request.mode !== 'online' || request.role === 'host' || request.roomCode))
    patched = skipTitleDemo(patched);
  const imports = {};
  const spriteUrl = new URL(spritePath,resources.prefix).href;
  if (resources.files.get(spritePath)?.sha256 === spriteSha) {
    rosterArt = createRosterArt(abortController.signal);
    globalThis.__PO_ONE_PIEXEL__.rosterArt = rosterArt;
  }
  for (const [url,verified] of verifiedCode) {
    const isSprite = url === spriteUrl && !!rosterArt;
    if (!hostedBoot && !isSprite && url !== manifest.entry) continue;
    let module = url === manifest.entry ? patched : verified;
    if (isSprite) module = patchRosterArtModule(module,resources,url,hostedBoot);
    if (hostedBoot) module = useVerifiedImports(module,resources,url);
    imports[url] = URL.createObjectURL(new Blob([module],{type:'application/javascript'}));
  }
  const blobUrl = imports[manifest.entry];
  const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports});document.head.append(map);
  // This owned control layer replaces the original no-touch gate, not its
  // physics/input system. Remove only that gate after original initialization.
  const observer=new MutationObserver(()=>document.getElementById('touch-gate')?.remove());
  observer.observe(document.body,{childList:true});
  abortController.signal.addEventListener('abort',()=>{observer.disconnect();for(const url of Object.values(imports))URL.revokeObjectURL(url);},{once:true});
  post('ready',{providerVersion:manifest.version,locale:'zh-TW'});
  begin.hidden=false;
  if (opfaControls) document.getElementById('guide-input-keys').textContent =
    '前、後依角色面向。U 普攻、I 重擊、O 招式。輕點 P 放招式，按住 P 加 U 放必殺、加 I 放超必、加 O 投技。手機可按住 P 滑向攻擊鍵。招式依型態與氣力開放。';
  statusText.textContent=request.role==='spectator'?'準備觀看這場格鬥賽。':request.p1?.character&&request.p2?.character?'本場使用已抽中並鎖定的角色。左側搖桿移動，右側按鈕出招。':'選擇船員後開始對戰。左側搖桿移動，右側按鈕出招。';
  if (directControls) document.getElementById('guide-input-keys').textContent =
    '四個招式鍵：O 招式、J 必殺、K 超必、L 投技。左手方向可配合出招。U 普攻、I 重擊；鍵盤原有 P 組合也可用。暗色表示目前型態缺少該招。';
  if (!historic || historic.releaseGestures) document.getElementById('guide-input-keys').textContent +=
    ' 手機按住 J，拖到 U 放開出必殺，拖到 I 或 K 放開出超必。原地放開也可出必殺，滑出按鈕放開可取消。';
  if (directControls && request.role!=='spectator') statusText.textContent+=' 左手移動，右側可直接點招式、必殺、超必或投技。';
  else if (opfaControls && request.role!=='spectator') statusText.textContent+=' U 普攻、I 重擊、O 招式。按住 P 加 U 必殺、I 超必、O 投技。';
  begin.addEventListener('click',async()=>{
    if(started)return;started=true;begin.hidden=true;status.hidden=true;
    const timer=setTimeout(()=>{if(!capturedApp&&!closed)fail(new Error('格鬥載入逾時，請返回航程重試。'));},45000);
    abortController.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    try{await import(blobUrl);}catch(error){fail(error);}
  },{once:true});
  if(request.mode==='cpuVsCpu')begin.click();
}
initialize().catch(fail);
