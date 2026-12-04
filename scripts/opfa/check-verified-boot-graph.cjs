const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [pack,output]=process.argv.slice(2);assert(pack&&output,'Usage: node --experimental-vm-modules check-verified-boot-graph.cjs PACK_DIRECTORY OUTPUT_JSON');
const tree=path.resolve(__dirname,'../..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const source=name=>fs.readFileSync(path.join(tree,name));
(async()=>{
 const rosterRaw=source('public/board-fighting/roster-art.mjs');
 const roster=await import('data:text/javascript;base64,'+rosterRaw.toString('base64'));
 const contractContext={module:{exports:{}}};vm.runInNewContext(source('public/board-fighting/provider-contract.js').toString(),contractContext);
 const context=vm.createContext({URL,contractTools:contractContext.module.exports});
 const patcher=source('public/board-fighting/patcher.js').toString().replace(/^import contractTools[^;]+;/m,'').replace(/export /g,'');
 vm.runInContext(patcher+';globalThis.patchProviderEntry=patchProviderEntry;',context);
 const manifest=JSON.parse(fs.readFileSync(path.join(pack,'manifest.json'))),config=JSON.parse(fs.readFileSync(path.join(pack,'pack-config.json')));
 const prefix='https://onepiece-card-online.onrender.com/board-fighting/vendor/'+config.pack+'/',entry=prefix+config.entryPath;
 const files=new Map(manifest.files.map(r=>[r.path,r]));
 const resources={prefix,entry,files,resolve(url){assert(url.startsWith(prefix));const key=url.slice(prefix.length),file=files.get(key);assert(file,key);return{file,url}}};
 assert(roster.supportsVerifiedHostedBoot({selfHost:{pack:config.pack,manifestSha256:sha(fs.readFileSync(path.join(pack,'manifest.json')))}},resources));
 const metadata={entry};
 const modules=new Map(),graph=[],sources=[];
 for(const record of manifest.files.filter(r=>r.path.endsWith('.js'))){
  const raw=fs.readFileSync(path.join(pack,'files',record.path));assert.equal(raw.length,record.bytes);assert.equal(sha(raw),record.sha256);
  const url=prefix+record.path;let text=raw.toString('utf8'),preloadBefore=(text.match(/const __vite__mapDeps=/g)||[]).length;
  if(url===entry)text=roster.skipTitleDemo(context.patchProviderEntry(text,metadata,resources));
  if(record.path===roster.spritePath){assert.equal(sha(raw),roster.spriteSha);text=roster.patchRosterArtModule(text,resources,url,true);}
  text=roster.useVerifiedImports(text,resources,url);
  assert(!/(["'`])\.\/[A-Za-z0-9_.-]+\.js\1/.test(text),'relativeJS left '+record.path);
  assert(!text.includes('import.meta.'),'blob-relative import meta remains '+record.path);
  const module=new vm.SourceTextModule(text,{context,identifier:url});modules.set(url,module);
  sources.push({path:record.path,sourceSha256:record.sha256,patchedSha256:sha(text),staticImports:module.dependencySpecifiers,
    preloadHelperBefore:preloadBefore,preloadHelperSuppressed:text.includes('const __vite__mapDeps=()=>[];')});
 }
 for(const[url,module]of modules){if(module.status==='unlinked')await module.link(specifier=>{assert(modules.has(specifier),'Unpinned import '+specifier);return modules.get(specifier)});graph.push({url,status:module.status});}
 assert(graph.every(r=>r.status==='linked'));
 const report={status:'PASS_ALL_VERIFIED_JS_GRAPH_STATIC_LINK',pack:config.pack,moduleCount:modules.size,
  staticImportEdges:sources.reduce((n,r)=>n+r.staticImports.length,0),sourcePinsVerified:true,noRelativeJsLeft:true,noBlobRelativeImportMetaLeft:true,
  everyStaticImportPinnedAndLinked:true,rosterAdapterSha256:sha(rosterRaw),sources,
  limits:['Static syntax/link test of exact original and formal patched sources, without running UI/network or source combat logic. Parent is doing native public acceptance.']};
 fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,moduleCount:report.moduleCount,staticImportEdges:report.staticImportEdges}));
})().catch(e=>{console.error(e.stack);process.exitCode=1});
