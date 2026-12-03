import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [source, destination]=process.argv.slice(2);
const encode=value=>Buffer.from(JSON.stringify(value)+'\n');
const hash=body=>createHash('sha256').update(body).digest('hex');
const manifestBody=fs.readFileSync(path.join(source,'manifest.json'));
assert.equal(hash(manifestBody),'c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba');
const index=JSON.parse(manifestBody),config=JSON.parse(fs.readFileSync(path.join(source,'pack-config.json')));
const roster=JSON.parse(fs.readFileSync(path.join(source,'roster.json')));
const readLocal=name=>fs.readFileSync(fileURLToPath(new URL(name,import.meta.url)),'utf8');
const designs=JSON.parse(readLocal('./signature-finisher-designs.json'));
const library=readLocal('./signature-finishers.mjs').replace('export function installSignatureFinishers','function installSignatureFinishers');
const graphics=readLocal('./signature-finisher-effects.mjs').replace('export function drawSignature','function drawSignature');
function replace(text,from,to) {
  assert.equal(text.split(from).length,2,'missing or ambiguous anchor '+from);
  return text.replace(from,()=>to);
}
function patchUi(text){
  const fighters='for(let e of u)this.drawFighter(n,r.fighters[e],this.fx[e],c?.by===e,this.chromas[e]);';
  const shots='for(let i of r.projectiles){let r=e(i);if(!r)continue;';
  text=replace(text,fighters,fighters+`
    for (const actor of r.fighters) {
      const move=t(actor.char).moves[actor.move];
      if(!move?.signatureMotif || actor.mode!=='move')continue;
      const elapsed=move.durations.slice(0,actor.frame).reduce((a,b)=>a+b,0)+actor.frameT;
      signaturePaint(n,move.signatureMotif,this.sx(actor),this.sy(actor)-t(actor.char).height*.52,
        actor.facing,elapsed/move.durations.reduce((a,b)=>a+b,0),'cast');
    }
    for(const effect of this.signatureImpacts||[]){
      const age=this.t-effect.tick;
      if(age>=0 && age<15)signaturePaint(n,effect.motif,effect.x,effect.y,effect.facing,age/15,'impact');
    }`);
  text=replace(text,shots,shots+`
    if(r.signatureMotif){signaturePaint(n,r.signatureMotif,i.x/256,158-i.y/256,i.facing,(i.t%24)/24,'flight');continue;}`);
  const hit='this.lastAttacker=a.attacker,a.damage>0';
  text=replace(text,hit,`if(a.signatureMotif && a.damage>0){
    this.signatureImpacts=(this.signatureImpacts||[]).filter(f=>this.t-f.tick<15);
    this.signatureImpacts.push({motif:a.signatureMotif,x:e,y:t,facing:r.facing,tick:this.t});
  }`+hit);
  return text+'\nconst signaturePaint=(()=>{'+graphics+'\nreturn drawSignature;})();\n';
}
function patchMatch(text){
  const hit='spark:i.spark??(c?`heavy`:`light`),damage:';
  assert.equal(text.split(hit).length,3);
  return text.split(hit).join('...(i.signatureMotif?{signatureMotif:i.signatureMotif}:{}),'+hit);
}
fs.mkdirSync(destination,{recursive:false});
for(const row of index.files){
  let bytes=fs.readFileSync(path.join(source,'files',row.path));
  assert.equal(bytes.length,row.bytes);assert.equal(hash(bytes),row.sha256,row.path);
  if(row.path===config.modules.characters)
    bytes=Buffer.from(replace(bytes.toString(),'for(let e of Q)e.neck','(()=>{'+library+'\ninstallSignatureFinishers(Q,'+JSON.stringify(designs)+');})();\nfor(let e of Q)e.neck'));
  if(row.path==='assets/ui-VfS3yyQ_.js')bytes=Buffer.from(patchUi(bytes.toString()));
  if(row.path==='assets/match-BXnBdzW3.js')bytes=Buffer.from(patchMatch(bytes.toString()));
  row.bytes=bytes.length;row.sha256=hash(bytes);
  const out=path.join(destination,'files',row.path);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,bytes);
}
config.assetSetSha256=hash(encode(index.files));config.pack='one-piexel-848d-'+config.assetSetSha256.slice(0,16);
index.pack=config.pack;config.manifestSha256=hash(encode(index));config.storagePrefix='board-fighting/vendor/'+config.pack+'/';
roster.source.url='/'+config.storagePrefix+config.modules.characters;
roster.source.sha256=index.files.find(row=>row.path===config.modules.characters).sha256;
for(const [name,obj] of [['manifest',index],['roster',roster],['pack-config',config]])
  fs.writeFileSync(path.join(destination,name+'.json'),encode(obj));
console.log(config.pack,config.manifestSha256);
