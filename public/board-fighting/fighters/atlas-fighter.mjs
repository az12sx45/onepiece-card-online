// Pose indices refer to each fighter's own 4x4 master, with a consistent baseline.
export function makeAtlasFighter(def) {
  const {id,name,title,stats,color,techniques}=def;
  const atlas=Array.from({length:16},(_,i)=>[120*(i%4),108*Math.floor(i/4),120,108,60,101,0]);
  const anims={},moves={};
  const anim=(key,seq,fps=10,loop=false)=>{anims[key]={frames:seq.map(p=>atlas[p]),fps,loop};};
  for(const [key,seq,fps,loop] of [
    ['intro',[14,10,8,0],8,false],['idle',[0,8,0],5,true],['walk',[1,0,2,1],10,true],['dash',[2,5,2,1],14,true],
    ['backdash',[7,5,0],12,false],['crouch',[6],8,true],['jump',[4,5,6],9,false],['guard',[3],8,true],
    ['guardLow',[6],8,true],['hit',[7,8],10,false],['hitHeavy',[7,5],10,false],['launched',[7,5,6],9,false],
    ['down',[6],8,true],['getup',[6,4,8,0],9,false],['dizzy',[7,8],5,true],['win',[10,14,10,0],7,true]
  ])anim(key,seq,fps,loop);
  for(const row of techniques){
    const [slot,label,poses,timing,hits,extras={}]=row;
    if(poses.length!==timing.length)throw Error(id+': '+slot+' pose/timing mismatch');
    anim(slot,poses);
    const stance=slot.startsWith('air')?'air':slot.startsWith('crouch')?'crouch':'stand';
    const kind=slot.startsWith('ultimate')?'ultimate':slot.toLowerCase().includes('special')?'special':'normal';
    moves[slot]={name:label,anim:slot,kind,stance,durations:timing,hits:hits.map(([frame,damage,box,opts={}])=>({
      frames:[frame,frame],damage,box,guard:stance==='crouch'?'low':stance==='air'?'high':'mid',hitstun:damage>90?25:16,
      blockstun:9,push:damage>90?15:6,hitstop:damage>90?10:6,spark:'heavy',...opts})),...extras};
  }
  for(const [i,slot] of ['throw','throwBack'].entries()){
    anim(slot,[8,13,10,11,0]);
    moves[slot]={name:def.throws[i],anim:slot,kind:'throw',stance:'stand',durations:[3,4,5,5,10],
      hits:[{frames:[0,1],box:[2,15,32,60],damage:0,guard:'unblockable',hitstun:0,blockstun:0,push:0}],
      throwRelease:{frame:3,damage:def.throwDamage,launch:[3,4.6]},...(i?{throwSwap:{lift:1,over:2,slam:3}}:{}),sfx:'grab'};
  }
  const images=Object.fromEntries([['portrait',62,86],['face',32,24],['art',240,146],['cutin',192,72],['cutin2',224,84]].map(([key,w,h])=>[key,{src:'sprites/'+id+'-'+key+'.png',w,h}]));
  return {id,name,title,...stats,color,intro:{durations:[10,9,8,12]},manifest:{id,front:19,image:'sprites/'+id+'.png',images,anims},moves};
}
