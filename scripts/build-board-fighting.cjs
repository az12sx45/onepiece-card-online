'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), folder=path.join(root,'public','board-fighting');
// Explicit self-host consumer re-audit: patcher/contract hashes below belong to
// this candidate. Engine session, roster and translations retain formal pins.
// Formal EDA43/V6 authority. The legacy4f91 transport alias is safe only while
// every non-UI owned input stays byte-identical. UI/controls may change; game,
// roster, text or patch semantics require an explicit compatibility re-audit.
const legacyCompatibilityPins={
  'engine-session.js':'f264b123135200fb0ab0df7c576f394d0d6e3828c6096438130090a613b83f6a',
  'adapter.js':'40937f44128ee642465ed23806b832325478dc24f2dfa7eb35e6f883d666f740',
  'patcher.js':'968afabb7cef2f44c75f0e172a7ac1baaa2c10501f5bd032e4e32a48233f107a',
  'provider-contract.js':'e40f75e8af959d43da39eb9b28c862c6cc3aca25dfeb55314e051e9a6a665e1c',
  'roster.json':'be8e8a345eddcc979c257c2b7d1268c3ca8fa809e7ad623158a3c055fbd6056e',
  'historic-roster.json':'bc11e3581b59b40874fbe3e180965d5a66592ecf619d956335e5ea0664fcbd10',
  'zh-TW.json':'ba887565a4ca2de06d4a1434a1286c9388777062ca85cc76d556c0b2ab7c94f6',
  'display.json':'2b07a7a1cff4527512e20f9bdf10147d272fb7bb5922cbe7fceb4b5176cea8f9',
};
for(const [name,expected] of Object.entries(legacyCompatibilityPins)){
  const actual=crypto.createHash('sha256').update(fs.readFileSync(path.join(folder,name))).digest('hex');
  if(actual!==expected)throw new Error('Legacy provider compatibility audit input changed: '+name);
}
const inputs=['index.html','combat-links.mjs','roster-art.mjs','historic-roster.json','signature-effects.js','painted-attacks.js',...fs.readdirSync(path.join(folder,'attack-art')).sort().map(name=>'attack-art/'+name),'bootstrap.js','adapter.js','patcher.js','provider-contract.js','engine-session.js','zh-TW.json','display.json','roster.json'];
const digest=crypto.createHash('sha256');
for(const name of inputs)digest.update(name+'\0').update(fs.readFileSync(path.join(folder,name)));
const build=digest.digest('hex');
require('esbuild').buildSync({entryPoints:[path.join(folder,'bootstrap.js')],outfile:path.join(folder,'bootstrap.bundle.js'),bundle:true,loader:{'.webp':'base64'},format:'iife',platform:'browser',target:['chrome90','safari16.4'],define:{__PO_FIGHTING_BUILD__:JSON.stringify(build)},minify:false,sourcemap:false,legalComments:'none'});
const bundle=fs.readFileSync(path.join(folder,'bootstrap.bundle.js'));
fs.writeFileSync(path.join(folder,'viewer-build.json'),JSON.stringify({schema:1,build,inputs,bundleSha256:crypto.createHash('sha256').update(bundle).digest('hex')},null,2)+'\n');
console.log(JSON.stringify({status:'BUILT_OWNED_VIEWER',build,originalGameAssetsBundled:false}));
