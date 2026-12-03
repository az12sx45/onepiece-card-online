import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const [before,after] = process.argv.slice(2);
async function load(root, file) { return import(pathToFileURL(path.resolve(root,'files/assets',file))); }
const {t:roster} = await load(after,'characters-C7Id31YV.js');
const old = await load(before,'match-BXnBdzW3.js');
const fixed = await load(after,'match-BXnBdzW3.js');
function input(engine, id, side, bits, airborne=false) {
  const ids=side?['luffy',id]:[id,'luffy'];
  const match=engine.r(...ids); while(match.phase==='intro') engine.l(match,[0,0]);
  const actor=match.fighters[side];
  match.fighters[1-side].x=actor.x+actor.facing*40*256;
  if(airborne) {actor.mode='air'; actor.y=80*256; actor.vy=0;}
  const events=[];
  for(let t=0;t<30;t++) {
    const keys=[0,0];if(t===1)keys[side]=bits;
    events.push(...engine.l(match,keys).filter(e=>e.type==='move'&&e.side===side).map(e=>e.slot));
  }
  return events;
}
let compared=0,repaired=0,original=0;
const examples=[];
for (const fighter of roster) {
  for(const side of [0,1]) {
    const forward=side?4:8,back=side?8:4;
    for(const air of [false,true]) {
      for(const direction of [0,forward,back,2,forward|2,back|2]) {
        for(const attack of [16,32,64]) {
          const bits=attack|direction;
          const a=input(old,fighter.id,side,bits,air),b=input(fixed,fighter.id,side,bits,air);
          compared++;
          if (!fighter.id.startsWith('opfa-') || a.length) {
            assert.deepEqual(b,a,JSON.stringify({id:fighter.id,side,bits,air,a,b}));
            if(!fighter.id.startsWith('opfa-'))original++;
          } else {
            assert(b.length,JSON.stringify({id:fighter.id,side,bits,air,a,b}));
            repaired++;
            if(examples.length<12)examples.push([fighter.id,side,bits,air,b[0]]);
          }
        }
      }
    }
  }
}
assert(repaired>0);
console.log(JSON.stringify({compared,repaired,original,examples}));
