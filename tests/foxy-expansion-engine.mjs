import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const [engine,...fighters]=process.argv.slice(2);
const load=file=>import(pathToFileURL(path.join(engine,file)));
const {t:roster,r:lookup}=await load('characters-C7Id31YV.js');
const {r:start,l:advance}=await load('match-BXnBdzW3.js');
for(const id of fighters){
 const fighter=lookup(id);
 assert.equal(roster.filter(f=>f.id===id).length,1);
 for(const [slot,m] of Object.entries(fighter.moves)){
   assert.equal(m.durations.length,fighter.manifest.anims[m.anim].frames.length,slot);
   for(const hit of m.hits){assert(hit.frames[0]>=0&&hit.frames[1]<m.durations.length,slot);assert.equal(hit.box.length,4);}
   if(m.throwRelease)assert(m.throwRelease.frame<m.durations.length);
 }
 for(const foe of ['luffy','zoro',...fighters.filter(other=>other!==id)]){
   for(const pair of [[id,foe],[foe,id]]){
     const s=start(...pair,{roundsToWin:1});let damage=false;
     for(let i=0;i<10000&&s.winner<0;i++){
       const buttons=s.fighters.map((f,side)=>(f.facing===1?8:4)|(i%(side?21:19)===0?[16,32,64,512][Math.floor(i/(side?21:19))%4]:0));
       advance(s,buttons);
       damage ||= s.fighters.some(f=>f.health<lookup(f.char).health);
     }
     assert.equal(s.phase,'matchEnd');assert([0,1].includes(s.winner));assert(damage);
     console.log(JSON.stringify({pair,ticks:s.tick,winner:s.winner}));
   }
 }
}
