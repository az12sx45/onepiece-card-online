'use strict';
// Match audited function shapes, independent of the provider's minifier names.
// Ambiguous or changed code is rejected rather than patched speculatively.
function inspectProviderContract(source) {
  const one = (pattern, label) => {
    const matches = [...source.matchAll(pattern)];
    if (matches.length !== 1) throw new Error(`不支援的格鬥版本：${label}接點已變更`);
    return matches[0];
  };
  const translate = one(/function ([\w$]+)\(e,t\)\{let n=[\w$]+\[e\],r=n\?\.\[[\w$]+\]\?\?n\?\.en\?\?n\?\.fr\?\?e;return t&&\(r=r\.replace\(/g, '翻譯');
  const render = one(/function ([\w$]+)\(e,t,n,r,i=\{\}\)\{if\(!t\)return;let a=i\.scale\?\?1,\{canvas:[\w$]+,width:[\w$]+\}=[\w$]+\(t,i\)/g, '繪字');
  const width = one(/function ([\w$]+)\(e,t=1,n=!1\)\{return [\w$]+\(\[\.\.\.e\],n\)\.width\*t\}/g, '字寬');
  const wrap = one(/function ([\w$]+)\(e,t,n\)\{let r=\[\],i=``;for\(let a of e\.split\(` `\)\)/g, '換行');
  const locale = one(/function ([\w$]+)\(e\)\{[\w$]+=e,[\w$]+\(e\),typeof document<`u`&&\(document\.documentElement\.lang=e,document\.title=[\w$]+\(`page\.title`\)/g, '原始語系');
  const localeBoot = one(/async function [\w$]+\(\)\{await ([\w$]+)\(\),([\w$]+)\(\);let\[\{ROSTER:e\}/g, '開機語系');
  const capture = one(/let ([\w$]+)=new ([\w$]+)\(([\w$]+)\);/g, '啟動');
  const errors = [...source.matchAll(/([\w$]+)\(\)\.catch\(([\w$]+)=>\{/g)].filter(match => match.index > capture.index);
  if (errors.length !== 1) throw new Error('不支援的格鬥版本：開機錯誤接點已變更');
  return {
    translate: translate[1], render: render[1], width: width[1], wrap: wrap[1],
    locale: locale[1], localeBoot: { text:`await ${localeBoot[1]}(),${localeBoot[2]}()`, next:localeBoot[2] },
    capture: { text:capture[0], instance:capture[1], constructor:capture[2], canvas:capture[3] },
    bootError: { text:errors[0][0], call:errors[0][1], parameter:errors[0][2] },
  };
}
const SELFHOST_ENGINE = Object.freeze({
  entry:{path:'assets/index-DjZZLM9Z.js',bytes:133031,sha256:'848da602217fcf3637b7ee72ee34b17626348e85a9f362a50145cb605b5609fa'},
  modules:{
    app:{path:'assets/app-lbiGHvqq.js',sha256:'697a90aceb35fcdefe7e2c41e62dc12efd240afca1ca148ce4028e776ceff47c'},
    scenes:{path:'assets/scenes-BzodGL_y.js',sha256:'f550fb4d37df8ddc9058b1c82fd58e3ae0727ac3edd6107c78b1734220026d5d'},
    online:{path:'assets/online-BrwAUqPZ.js',sha256:'277124632cc05fdd9a2cc23bc2dc6461569f5d88cc15e92c0dcaeebb49d710c5'},
    characters:{path:'assets/characters-C7Id31YV.js',sha256:'1dccdf808d1eb01e342b454a2bac9f7569816bfc1c42eefe6109b1eeffaa545c'},
    stage:{path:'assets/stage--hTMkePZ.js',sha256:'14750ef68454854815f66ec850fdb6dc887874e3230984e21e956f67551d5abc'},
  },
});
Object.freeze(SELFHOST_ENGINE.entry);
for(const module of Object.values(SELFHOST_ENGINE.modules))Object.freeze(module);
Object.freeze(SELFHOST_ENGINE.modules);
const QA_EXPANSION = Object.freeze({"one-piexel-848d-bb205d4e8450fd64":{"manifest":"09cad6fecbcbf5270a8a919737179d5a32a759e85f64b64940a18170ab41ff0a","characters":"e177f1c71d0d34cacfacc6633d2adc55d5d4af24dcc7443311ad0b01d9b4b3f3"},"one-piexel-848d-df04861983a083e8":{"manifest":"c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba","characters":"4483a058cfd3b57550095cc39533b2a38033f36f103862ad77919c0c8dcb4656"},"one-piexel-848d-694696f300817447":{"manifest":"585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60","characters":"d8abe4541a2b0e3c10d24a0ad7c2caed935dcb1f336e135709d0c10f34cbaf12"},"one-piexel-848d-da7173153e701232":{"manifest":"dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92","characters":"d8abe4541a2b0e3c10d24a0ad7c2caed935dcb1f336e135709d0c10f34cbaf12"},"one-piexel-848d-c401417ca10919ff":{"manifest":"3f2258814796ffcdbf8d07220592c0b5d1b765d0618e57bbdbb1fbe12ed9edfa","characters":"477fa682f6c94e8d38d828f88e46e56aa04395838ec33f06e039b24f76bcb4bd"},"one-piexel-848d-d36b38638733da5a":{"manifest":"6da15cec18be514883433cc28e13a6f7e248852cc4ec2916c502f800f45a547b","characters":"130c80189c8232371f3f9b555d4055a8eb3de2bc15d45ee5dc76db75a97cfeb7"},"one-piexel-848d-6945f204695781f6":{"manifest":"6fc5da2191f5b1c028968bcde516ec376f49385246fec9e0d3023b9cfbcc923d","characters":"7edb9ef01c0bce01797d4f8e8f4fac926834f7fd744df0fae236aff9b160e2eb"},"one-piexel-848d-05f818462466d60b":{"manifest":"14cf6c0729f7920b44c6f2a95de4138651557f5174989391f16b8ecd5fd77ec4","characters":"eb4bced410e33c46918207d6503d92a6f4300a2e561f14ab4e1d220fc605e264"},"one-piexel-848d-5c0f360f10a83772":{"manifest":"e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7","characters":"787af4be99076588a4ca8032ed71d086975fb87e7d38faeee07de65afda0e005"},"one-piexel-848d-25f23d4e96471a19":{"manifest":"0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221","characters":"a4b51e0609e81c3e50a6f0549d75cca418f5764890dc399c1f2c5262b26440ad"},"one-piexel-848d-829f510252426c9f":{"manifest":"a38fd239bde56c9c223fcba4a6c7a917d4b039ffe7d7eb1c493883537c566f8a","characters":"42b0dadc0dedfdf0b803a04a3d91901934ac40084598767a4fb044f53995875f"},"one-piexel-848d-2545b83a4795923a":{"manifest":"e29abbf73269332e52734bb956d79ebbb2f9ba415fc5a5bf212946721d49c2f1","characters":"e08cbbbfd7bd5e441a15cc04190507b1c3a2e5fd3845990d0ec224fd9a3d8417"}});
const HASH=/^[a-f0-9]{64}$/;
const ownKeys=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>keys.includes(key));
function selfHostError(){throw new Error('格鬥自架資源清單不一致，請返回航程。');}
function validateSelfHostProvider(metadata,featureBase) {
  const base=new URL(featureBase);
  if(base.protocol!=='https:')selfHostError();
  const self=metadata?.selfHost;
  if(!ownKeys(self,['schema','pack','manifest','manifestSha256'])||self.schema!==1||typeof self.pack!=='string'||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(self.pack)||!HASH.test(self.manifestSha256))selfHostError();
  const prefix=`${base.origin}/board-fighting/vendor/${self.pack}/`;
  function local(raw,expected,absolute=false){
    if(typeof raw!=='string'||/[\\%?#\x00-\x20]/.test(raw))selfHostError();
    if(absolute&&!raw.startsWith(base.origin+'/'))selfHostError();
    let url;try{url=new URL(raw,base);}catch{selfHostError();}
    if(url.origin!==base.origin||url.username||url.password||url.href!==prefix+expected)selfHostError();
    return url.href;
  }
  const manifestUrl=local(self.manifest,'manifest.json');
  if(metadata.protocol!==1||metadata.available!==true||metadata.sha256!==SELFHOST_ENGINE.entry.sha256||metadata.bytes!==SELFHOST_ENGINE.entry.bytes)selfHostError();
  const entry=local(metadata.entry,SELFHOST_ENGINE.entry.path,true);
  if(!metadata.modules||Object.keys(metadata.modules).length!==5)selfHostError();
  for(const [name,expected] of Object.entries(SELFHOST_ENGINE.modules))local(metadata.modules[name],expected.path,true);
  return Object.freeze({prefix,pack:self.pack,manifestUrl,manifestSha256:self.manifestSha256,entry,origin:base.origin});
}
function validateSelfHostPack(pack,metadata,featureBase) {
  const config=validateSelfHostProvider(metadata,featureBase);
  if(!ownKeys(pack,['schema','pack','files'])||pack.schema!==1||pack.pack!==config.pack||!Array.isArray(pack.files)||pack.files.length<6||pack.files.length>4096)selfHostError();
  const files=new Map(),folded=new Set();
  let previous='';
  for(const file of pack.files){
    if(!ownKeys(file,['path','bytes','sha256','contentType','version'])||typeof file.path!=='string'||!/^((assets\/[A-Za-z0-9_.-]+\.(js|png))|((sprites|stages)(\/[A-Za-z0-9_-]+)+\.png)|(audio(\/[A-Za-z0-9_-]+)+\.(ogg|m4a)))$/.test(file.path)||file.path.includes('..')||!Number.isSafeInteger(file.bytes)||file.bytes<1||file.bytes>64*1024*1024||!HASH.test(file.sha256)||typeof file.contentType!=='string'||/[\r\n]/.test(file.contentType)||file.contentType.length>100)selfHostError();
    if(file.version!==undefined&&(typeof file.version!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(file.version)))selfHostError();
    if(file.path<=previous)selfHostError();
    previous=file.path;
    if(folded.has(file.path.toLowerCase()))selfHostError();
    folded.add(file.path.toLowerCase());files.set(file.path,Object.freeze({...file}));
  }
  const expansion=QA_EXPANSION[config.pack];
  if(expansion&&config.manifestSha256!==expansion.manifest)selfHostError();
  const expectedModules=Object.entries(SELFHOST_ENGINE.modules).map(([name,module])=>
    expansion&&name==='characters'?{...module,sha256:expansion.characters}:module);
  for(const expected of [SELFHOST_ENGINE.entry,...expectedModules]){
    const actual=files.get(expected.path);
    if(!actual||actual.sha256!==expected.sha256||(expected.bytes!==undefined&&actual.bytes!==expected.bytes))selfHostError();
  }
  function resolve(input){
    const raw=typeof input==='string'?input:input?.url??input?.href;
    if(typeof raw!=='string'||/[\\\x00-\x20]/.test(raw)||/%/.test(raw)||/(^|\/)\.\.(\/|[?#]|$)/.test(raw))selfHostError();
    let path,search='';
    const url=new URL(raw,config.entry);
    if(url.username||url.password||url.hash)selfHostError();
    if(url.href.startsWith(config.prefix)){path=url.pathname.slice(new URL(config.prefix).pathname.length);search=url.search;if(search)selfHostError();}
    else {
      if(![config.origin,'https://po-fighting.invalid','https://www.one-piexel.gg'].includes(url.origin))selfHostError();
      if(/^(sprites|stages|audio|assets)\//.test(raw)){const query=raw.indexOf('?');path=query<0?raw:raw.slice(0,query);search=query<0?'':raw.slice(query);}
      else {path=url.pathname.slice(1);search=url.search;}
    }
    const file=files.get(path);
    if(!file)selfHostError();
    if(search&&search!==`?v=${file.version}`)selfHostError();
    return Object.freeze({url:config.prefix+path,file});
  }
  return Object.freeze({...config,resolve,files});
}
module.exports = { inspectProviderContract, validateSelfHostProvider, validateSelfHostPack, SELFHOST_ENGINE };
