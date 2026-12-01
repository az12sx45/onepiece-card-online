// Author reach, damage and timings individually. The two active poses and input bindings
// correspond to the shared atlas layout, including crouching and jumping attacks.
const actions=[
 ['lightA',[8,9,8],21,57],['lightB',[8,13,9,8],24,61],['lightC',[10,11,8],16,69],
 ['lightUp',[6,10,13,8],43,96],['crouchLight',[6,12,6],0,24],['crouchHeavy',[6,8,12,6],0,33],
 ['heavy',[8,10,11,0],8,77],['heavyFwd',[2,10,11,0],12,82],['heavyBack',[7,8,12,0],9,56],
 ['heavyUp',[6,10,11,5],34,108],['airLight',[5,9,5],7,49],['airHeavy',[5,10,11,6],-8,54]
];
export function normalTechniques(rows){
 if(rows.length!==actions.length)throw Error('Missing normal attack');
 return rows.map(([name,damage,reach,start,active,recovery],i)=>{
   const [id,poses,bottom,top]=actions[i],contact=poses.length-2,opts={};
   if(id==='lightA'||id==='lightB'){opts.cancelable=true;opts.chain=id==='lightA'?['lightB','crouchLight','heavy']:['lightC','specialN'];}
   const hitOptions=id==='heavyUp'?{launch:[2.2,5.3]}:id==='crouchHeavy'?{launch:[2.4,2.5]}:{};
   return [id,name,poses,poses.length===3?[start,active,recovery]:[Math.ceil(start/2),Math.floor(start/2),active,recovery],
     [[contact,damage,[id==='heavyBack'?-10:3,bottom,reach,top],hitOptions]],opts];
 });
}
