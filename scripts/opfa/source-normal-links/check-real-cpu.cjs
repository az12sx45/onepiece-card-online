// Run the unchanged pack CPU.next and match.start/step modules in V8. The two
// presentation-only imports of titleDemo are inert stubs (locale and backdrops);
// CPU, match, characters, types and runtime bytes are manifest-hash checked.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [pack,baseline,output]=process.argv.slice(2);
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function loadPack(folder){
  const config=readJson(path.join(folder,'pack-config.json'));
  const rawManifest=fs.readFileSync(path.join(folder,'manifest.json'));
  assert.equal(hash(rawManifest),config.manifestSha256);
  const manifest=JSON.parse(rawManifest),index=new Map(manifest.files.map(f=>[f.path,f]));
  // The hardest CPU uses a time-budgeted look-ahead. Independent clocks with
  // identical monotonic 0.01ms reads make old/new input comparisons repeatable.
  // Full new-profile games below use the normal level3 CPU, not this look-ahead.
  let clock=0;
  const root=path.join(folder,'files'),context=vm.createContext({console,performance:{now:()=>clock+=.01}});
  const modules=new Map(),loaded=[];
  function moduleFor(filename){
    filename=path.resolve(filename);if(modules.has(filename))return modules.get(filename);
    const rel=path.relative(root,filename).replaceAll('\\','/');
    let source;
    if(rel==='assets/index-DjZZLM9Z.js')source='export const h = value => value;';
    else if(rel==='assets/menuBackdrops-D9ceFqgE.js')source='export const t = {};';
    else{
      const bytes=fs.readFileSync(filename),record=index.get(rel);assert(record,rel);
      assert.equal(bytes.length,record.bytes);assert.equal(hash(bytes),record.sha256,rel);
      source=bytes.toString('utf8');loaded.push({path:rel,sha256:record.sha256});
    }
    const mod=new vm.SourceTextModule(source,{context,identifier:filename});
    modules.set(filename,mod);return mod;
  }
  const entry=new vm.SourceTextModule(`import{u as cpu}from'./titleDemo-CYRhJsQ3.js';import{r as start,l as step}from'./match-BXnBdzW3.js';import{t as roster}from'./characters-C7Id31YV.js';export{cpu,start,step,roster};`,
    {context,identifier:path.join(root,'assets','cpu-audit-entry.js')});
  await entry.link((specifier,ref)=>moduleFor(path.resolve(path.dirname(ref.identifier),specifier)));
  await entry.evaluate();return{...entry.namespace,config,loaded,resetClock:()=>{clock=0;}};
}
function checkFinite(match,label){
  for(const key of ['tick','phaseT','clock','stageWidth'])assert(Number.isFinite(match[key]),label+'/'+key);
  for(const fighter of match.fighters){
    for(const [key,value]of Object.entries(fighter))if(typeof value==='number')assert(Number.isFinite(value),label+'/'+fighter.side+'/'+key);
    assert(fighter.health>=0,label+'/negative health');
    assert(fighter.frame>=0&&fighter.frameT>=0,label+'/negative frame');
  }
  for(const projectile of match.projectiles)for(const[key,value]of Object.entries(projectile))
    if(typeof value==='number')assert(Number.isFinite(value),label+'/projectile/'+key);
}
async function main(){
  const current=await loadPack(pack),old=await loadPack(baseline);
  assert.equal(current.config.pack,'one-piexel-848d-5c0f360f10a83772');
  assert.equal(old.config.pack,'one-piexel-848d-bb205d4e8450fd64');
  const opfa=current.roster.filter(f=>f.id.startsWith('opfa-')),original=current.roster.filter(f=>!f.id.startsWith('opfa-'));
  assert.equal(opfa.length,61);assert.equal(original.length,53);
  const result={status:'RUNNING',method:'V8 evaluates exact manifest-verified CPU/match/characters/types/runtime modules; presentation-only locale/backdrops imports stubbed, no combat code modifications.',
    pack:current.config.pack,manifest:current.config.manifestSha256,baseline:old.config.pack,
    loadedModules:{current:current.loaded,baseline:old.loaded},matches:[],legacyCpuComparisons:0,
    limits:['This is deterministic CPU simulation in the actual pinned JS combat engine, not browser rendering or physical iOS acceptance.',
            'Legacy difficulty5 comparisons use identical independent monotonic performance.now clocks; no CPU decisions or combat module source are edited.',
            'One complete CPU game per new profile does not prove every move or form is fully ported or exercised.'],issues:[]};
  const activeSourceSlots=new Set();
  for(const [index,fighter]of opfa.entries()){
    const side=index%2,opponent=original[(index*7+31)%original.length].id;
    const match=current.start(side?opponent:fighter.id,side?fighter.id:opponent,{roundsToWin:1});
    const controllers=[current.cpu(3,2701+index*2),current.cpu(3,2702+index*2)];
    const moves=new Map(),eventCounts={},longest=[0,0],streak=[{key:'',count:0},{key:'',count:0}];
    const replayHash=crypto.createHash('sha256');let played=0;
    for(;played<24000&&match.phase!=='matchEnd';played++){
      const input=controllers.map((cpu,s)=>cpu.next(match,s));
      for(const bits of input)assert(Number.isSafeInteger(bits)&&bits>=0,'invalid cpu input '+fighter.id);
      const events=current.step(match,input);checkFinite(match,fighter.id+' tick'+played);
      replayHash.update(JSON.stringify([input,events]));
      for(const event of events){eventCounts[event.type]=(eventCounts[event.type]||0)+1;
        if(event.type==='move'&&event.side===side){moves.set(event.slot,(moves.get(event.slot)||0)+1);
          if(fighter.moves[event.slot]?.voyageSourceState!=null)activeSourceSlots.add(fighter.id+'/'+event.slot);}}
      for(const actor of match.fighters){
        const key=actor.mode==='move'?actor.move:null,s=streak[actor.side];
        if(key&&key===s.key&&actor.t>=s.lastT){s.count++;}else{s.key=key;s.count=key?1:0;}
        s.lastT=actor.t;longest[actor.side]=Math.max(longest[actor.side],s.count);
      }
    }
    assert.equal(match.phase,'matchEnd','CPU game timed out '+fighter.id);
    assert(moves.size>0,'CPU never entered a move '+fighter.id);
    if(longest.some(n=>n>1800))result.issues.push({id:fighter.id,type:'LONG_UNINTERRUPTED_MOVE',ticks:longest});
    const row={id:fighter.id,side,opponent,ticks:played,phase:match.phase,winner:match.winner,
      timeOver:match.timeOver,health:match.fighters.map(f=>f.health),cpuMoveEntries:Object.fromEntries(moves),
      eventCounts,longestUninterruptedMoveTicks:longest,replaySha256:replayHash.digest('hex')};
    result.matches.push(row);console.log(JSON.stringify({progress:result.matches.length,id:fighter.id,ticks:played,winner:match.winner}));
    fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  }
  for(const[index,fighter]of original.entries()){
    current.resetClock();old.resetClock();
    const match=current.start(fighter.id,original[(index+5)%53].id,{roundsToWin:1});
    const controllers=[current.cpu(index%6,101+index),old.cpu(index%6,101+index)];
    for(let tick=0;tick<600;tick++){
      const keys=controllers.map(cpu=>cpu.next(match,0));
      assert.equal(keys[0],keys[1],'original53 CPU changed '+fighter.id+' tick'+tick);
      result.legacyCpuComparisons++;current.step(match,[keys[0],tick%50===0?16:0]);
      checkFinite(match,'legacy '+fighter.id);
    }
  }
  assert.equal(result.legacyCpuComparisons,53*600);
  result.actualSourceSlotsUsed=[...activeSourceSlots].sort();
  result.status=result.issues.length?'FAIL_LONG_MOVE_REVIEW_REQUIRED':'PASS_61_COMPLETE_CPU_MATCHES_AND_53_LEGACY_INPUTS';
  fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({status:result.status,matches:result.matches.length,legacyCpuComparisons:result.legacyCpuComparisons,sourceSlotsUsed:activeSourceSlots.size,issues:result.issues}));
  assert.equal(result.issues.length,0);
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});
