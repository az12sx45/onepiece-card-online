import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [packPath]=process.argv.slice(2);
const asset=file=>import(pathToFileURL(path.resolve(packPath,'files/assets',file)));
const {t:roster}=await asset('characters-C7Id31YV.js');
const engine=await asset('match-BXnBdzW3.js');
const [light,heavy,special]=[16,32,64];
function combat(f, side, bits, facing, transformed=false) {
  const ids=side?['luffy',f.id]:[f.id,'luffy'];
  const state=engine.r(...ids);
  while(state.phase==='intro')engine.l(state,[0,0]);
  const actor=state.fighters[side],target=state.fighters[1-side];
  actor.facing=facing;target.facing=-facing;
  actor.x=150*256;target.x=actor.x+facing*(actor.char===target.char?32:Math.max(f.width+13,30))*256;
  if(transformed)actor.voyageForm=true;
  const input=[0,0],moves=[],hits=[]; const startX=actor.x;
  const projectileStates=[];
  for(let i=0;i<92;i++){
    input[side]=i<=5?bits&15:0;
    if(i===5)input[side]|=bits;
    for(const e of engine.l(state,input)){
      if(e.type==='move' && e.side===side)moves.push(e.slot);
      if(e.type==='hit' && e.attacker===side)hits.push(e.damage);
    }
    if(state.projectiles.length && !projectileStates.length)projectileStates.push(state.projectiles[0].vx,state.projectiles[0].y);
  }
  return {moves,hits,projectileStates,dx:(actor.x-startX)*facing/256};
}
const errors=[], examples={}, buttons=[light,heavy,special];let cases=0,forms=0;
for(const f of roster){
  for(const form of f.voyageForm?[false,true]:[false]){
    for(const side of [0,1]){
      const sign=side?-1:1,forward=side?4:8,back=side?8:4;
      const grid=[];
      for(const key of buttons){
        const slots=[];
        for(const dir of [0,forward,back,2]){
          cases++;if(form) forms++;
          const r=combat(f,side,key|dir,sign,form); slots.push(r.moves[0]); grid.push(r.moves[0]);
          if(!r.moves.length) errors.push([f.id,form,side,key,dir,'silent']);
          if(side===0 && !form && key===special && ['opfa-jozu','opfa-sogeking','luffy'].includes(f.id)){
            (examples[f.id]??=[]).push({dir,...r});
          }
        }
        if(new Set(slots).size!==4)errors.push([f.id,form,side,key,'duplicate',slots]);
      }
      if(new Set(grid).size!==12)errors.push([f.id,form,side,'shared-across-buttons',grid]);
    }
  }
}
console.log(JSON.stringify({fighters:roster.length,cases,forms,examples,errors:errors.slice(0,50),errorCount:errors.length},null,2));
assert.equal(errors.length,0);
