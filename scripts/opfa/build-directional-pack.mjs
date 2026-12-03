import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const [source, destination]=process.argv.slice(2);
const encode=value=>Buffer.from(JSON.stringify(value)+'\n');
const hash=body=>createHash('sha256').update(body).digest('hex');
const manifestBody=fs.readFileSync(path.join(source,'manifest.json'));
assert.equal(hash(manifestBody),'dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92');
const index=JSON.parse(manifestBody),config=JSON.parse(fs.readFileSync(path.join(source,'pack-config.json')));
const roster=JSON.parse(fs.readFileSync(path.join(source,'roster.json')));
const library=fs.readFileSync(fileURLToPath(new URL('./directional-techniques.mjs',import.meta.url)),'utf8').replace('export function installDirectionalTechniques','function installDirectionalTechniques');
function replace(text,from,to) {
  assert.equal(text.split(from).length,2,'missing or ambiguous anchor '+from);
  return text.replace(from,()=>to);
}
function patchMatch(text) {
  const anchor='  const selected = voyageSelectInput(match, fighter);';
  const dispatch=`  // During an attack the original hit/cancel routes own the input. For a
  // standing player a held cardinal direction and one button select a move.
  const history = fighter.history;
  const dir = d(history);
  if (fighter.y===0 && !['move','air','prejump','dash'].includes(fighter.mode)
      && !c(history,n.ultimate) && !c(history,n.ultimate2) && !Ke(fighter)) {
    const actions = voyageProfile(fighter).moves;
    let slot;
    if (c(history,n.special)) slot = ({6:'specialF',4:'specialB',2:'specialD'})[dir];
    else if (!c(history,n.heavy) && c(history,n.light)) slot = ({6:'lightFwd',4:'lightBack'})[dir];
    if (slot && actions[slot]) return slot;
  }
`;
  text=replace(text,'  const history = fighter.history;','');
  text=replace(text,anchor,dispatch+anchor+
    '\n  if (selected && fighter.mode==="move" && w(fighter)?.voyageCancels?.some(route=>route.input===selected)) return selected;');
  return replace(text,'s=P(et(n,i.button),o);',"s=P(i.button==='L'&&d(n.history)===6?'lightFwd':i.button==='L'&&d(n.history)===4?'lightBack':et(n,i.button),o);");
}
fs.mkdirSync(destination,{recursive:false});
for(const row of index.files){
  let bytes=fs.readFileSync(path.join(source,'files',row.path));
  assert.equal(bytes.length,row.bytes);assert.equal(hash(bytes),row.sha256,row.path);
  if(row.path===config.modules.characters)
    bytes=Buffer.from(replace(bytes.toString(),'for(let e of Q)e.neck',library+'\ninstallDirectionalTechniques(Q);\nfor(let e of Q)e.neck'));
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
