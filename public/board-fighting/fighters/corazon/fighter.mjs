// Rosinante's normals cancel early; his quiet step trades damage for repositioning.
const frames=Array.from({length:16},(_,i)=>[(i%4)*120,Math.floor(i/4)*108,120,108,60,101,0]);
const anims={};
function sequence(id, poses, fps=11, loop=false){anims[id]={frames:poses.map(n=>frames[n]),fps,loop};}
for (const [id,poses,rate,loop] of [
 ['idle',[0,8,0],5,true],['intro',[14,1,8,0],8,false],['walk',[0,1,2,1],10,true],
 ['dash',[1,2,15,2],15,true],['backdash',[7,5,0],12,false],['jump',[4,5,6],10,false],
 ['crouch',[6],9,true],['guard',[3],9,true],['guardLow',[6],9,true],['hit',[7],12,false],
 ['hitHeavy',[7,5],10,false],['launched',[7,5,6],9,false],['down',[6],8,true],
 ['getup',[6,4,8,0],9,false],['dizzy',[7,8],5,true],['win',[8,14,0,14],7,true]
])sequence(id,poses,rate,loop);
const moves={};
const normals=[
 ['lightA','掌根探步',9,3,3,6,26,[6,30,39,57],['lightB','crouchLight']],
 ['lightB','雙掌連拍',9,3,4,5,31,[6,26,46,61],['lightC','heavyFwd']],
 ['lightC','拂羽踢',11,5,3,10,44,[3,27,61,65],[]],['lightUp','掌緣上挑',13,4,3,7,37,[3,46,35,82],[]],
 ['crouchLight','伏身絆足',12,4,3,6,26,[6,0,38,25],['crouchHeavy']],
 ['crouchHeavy','旋身掃腿',12,6,4,11,56,[6,0,64,29],[]],
 ['heavy','羽衣側踢',11,8,4,12,66,[5,22,66,64],[]],
 ['heavyFwd','滑步前蹬',11,7,4,12,69,[8,24,72,67],[]],
 ['heavyBack','後撤回踢',12,7,4,11,62,[-8,6,59,40],[]],
 ['heavyUp','挑膝',10,6,4,10,59,[0,37,38,85],[]],
 ['airLight','空中短掌',9,4,4,6,30,[3,11,42,46],[]],
 ['airHeavy','翻身落踢',11,7,5,11,64,[2,-8,60,52],[]]
];
for(const [slot,name,pose,start,active,recovery,damage,box,chain] of normals){
 const stance=slot.startsWith('air')?'air':slot.startsWith('crouch')?'crouch':'stand';
 sequence(slot,[stance==='air'?5:stance==='crouch'?6:8,pose,stance==='crouch'?6:8]);
 moves[slot]={name,anim:slot,kind:'normal',stance,durations:[start,active,recovery],hits:[{frames:[1,1],box,damage,guard:stance==='crouch'?'low':'mid',hitstun:slot.startsWith('light')?14:19,blockstun:8,push:6,hitstop:6,spark:'heavy'}],sfx:'swing',...(chain.length?{chain,cancelable:true}:{})};
}
function skill(slot,name,poses,times,hitAt,box,damage,options={}){
 sequence(slot,poses);
 moves[slot]={name,anim:slot,kind:slot.startsWith('ultimate')?'ultimate':'special',stance:slot==='airSpecial'?'air':'stand',durations:times,
 hits:[{frames:[hitAt,hitAt],box,damage,guard:'mid',hitstun:22,blockstun:11,push:12,hitstop:8,spark:'heavy'}],...options};
}
skill('specialN','無聲掌',[14,8,9,0],[4,3,4,9],2,[3,20,56,66],74);
skill('specialF','靜音滑步',[14,2,15,9,0],[5,4,4,3,10],2,[3,13,61,62],70,{motion:[[1,5.5,0],[3,0,0]]});
skill('specialB','消音換位',[8,14,7,11,8],[3,4,4,4,11],3,[0,20,61,58],67,{motion:[[0,-4,0],[2,0,0]],invuln:[1,1]});
skill('specialU','羽衣飛膝',[4,5,10,6],[4,5,5,12],2,[0,30,47,97],77);moves.specialU.hits[0].launch=[2,5];
skill('specialD','無聲低掃',[14,6,12,4],[4,5,5,11],2,[4,0,63,31],73);moves.specialD.hits[0].guard='low';
skill('airSpecial','靜落',[5,14,15,6],[4,4,6,12],2,[2,-14,62,44],76);
skill('ultimate','寂靜突襲',[14,2,15,13,11,0],[6,5,4,3,5,14],4,[1,6,77,74],205,{cost:100,superFreeze:31,motion:[[1,5.8,0],[3,0,0]]});
skill('ultimate2','無聲護送',[14,2,9,2,11,15,0],[5,4,4,4,4,6,15],5,[1,2,88,76],230,{cost:200,superFreeze:43,motion:[[1,6,0],[3,1.5,0],[5,0,0]]});
moves.ultimate2.hits.unshift({frames:[2,2],box:[3,17,56,63],damage:64,guard:'mid',hitstun:43,blockstun:13,push:2,hitstop:5,spark:'heavy'});
for(const [slot,name] of [['throw','羽衣擒拿'],['throwBack','護身背摔']]){
 sequence(slot,[8,13,10,12,0]);moves[slot]={name,anim:slot,kind:'throw',stance:'stand',durations:[3,4,5,4,9],hits:[{frames:[0,1],box:[2,13,30,58],damage:0,guard:'unblockable',hitstun:0,blockstun:0,push:0}],throwRelease:{frame:3,damage:95,launch:[3.1,4.6]},...(slot==='throwBack'?{throwSwap:{lift:1,over:2,slam:3}}:{}),sfx:'grab'};
}
const images=Object.fromEntries([['portrait',62,86],['face',32,24],['art',240,146],['cutin',192,72],['cutin2',224,84]].map(([id,w,h])=>[id,{src:'sprites/corazon-'+id+'.png',w,h}]));
export const corazon={id:'corazon',name:'柯拉松',title:'寂靜的守護者',health:955,walk:1.86,back:1.46,dash:4.95,backdash:[4.1,2],jump:[2.6,7.1],gravity:.35,width:14,height:77,crouchHeight:49,neck:60,color:'#ad395e',intro:{durations:[10,8,7,12]},manifest:{id:'corazon',image:'sprites/corazon.png',front:19,images,anims},moves};
