// All distances use native arena pixels. Timing and active windows use simulation ticks and pose indices.
const sheet = Array.from({length:16}, (_,i) => [(i%4)*120,Math.floor(i/4)*108,120,108,60,101,0]);
const anims = {};
function animate(slot, sequence, fps=10, loop=false) {
  anims[slot] = { frames:sequence.map(i=>sheet[i]), fps, loop };
}
for (const [slot,sequence,rate,loop] of [
  ['intro',[10,14,8,0],8,false],['idle',[0,8,0,0],5,true],['walk',[0,1,2,1],9,true],
  ['dash',[1,2,5,2],13,true],['backdash',[7,4,6],13,false],['jump',[4,5,6],9,false],
  ['crouch',[3],8,true],['guard',[3],8,true],['guardLow',[3],8,true],['hit',[7,8],12,false],
  ['hitHeavy',[7,6,7],10,false],['launched',[7,6],8,false],['down',[6],8,true],
  ['getup',[6,3,0],8,false],['dizzy',[7,0,7],6,true],['win',[0,10,14,10],7,true]
]) animate(slot,sequence,rate,loop);
const moves={};
function strike(slot,name,poses,time,active,box,damage,options={}) {
  const {guard='mid',kind='normal',stance='stand',chain,launch,push=8,stun=16,sound='swing',...motion}=options;
  animate(slot,poses);
  moves[slot]={name,anim:slot,kind,stance,durations:time,hits:[{
    frames:[active,active],box,damage,guard,hitstun:stun,blockstun:Math.round(stun*.58),push,
    hitstop:kind==='ultimate'?16:damage>=75?10:6,spark:damage>=75?'big':'heavy',...(launch?{launch}:{})
  }],sfx:sound,...(chain?{chain,cancelable:true}:{}),...motion};
}
strike('lightA','錘柄短擊',[8,9,8],[4,3,6],1,[5,29,46,59],32,{chain:['lightB','heavy']});
strike('lightB','返柄突',[0,8,9,0],[3,2,3,7],2,[7,25,53,57],37,{chain:['lightC','specialN']});
strike('lightC','撞肩推錘',[8,1,9,0],[4,3,4,10],2,[6,22,61,62],46,{push:14});
strike('lightUp','舉柄截擊',[8,10,0],[5,4,9],1,[3,55,43,98],45,{launch:[1.3,3]});
strike('crouchLight','蹲姿柄擊',[3,12,3],[5,3,8],1,[4,3,46,26],31,{stance:'crouch',guard:'low',chain:['crouchHeavy']});
strike('crouchHeavy','掃踝橫錘',[3,8,12,3],[6,4,5,13],2,[6,0,70,29],72,{stance:'crouch',guard:'low',launch:[2,2.8]});
strike('heavy','破城錘',[8,10,11,3,0],[6,6,5,4,12],2,[0,0,67,79],84,{sound:'swingHeavy',push:16});
strike('heavyFwd','踏前崩擊',[1,10,11,0],[6,5,5,14],2,[5,3,81,84],89,{motion:[[0,2.5,0],[2,0,0]],guard:'high'});
strike('heavyBack','回身橫掃',[7,8,12,0],[5,5,5,12],2,[-16,12,70,55],77,{push:19});
strike('heavyUp','破空挑錘',[3,10,14,8],[5,6,4,14],2,[-8,40,48,111],80,{launch:[1.6,5.7]});
strike('airLight','空中撞柄',[5,9,5],[4,3,7],1,[2,15,51,54],36,{stance:'air'});
strike('airHeavy','落錘',[5,10,11,6],[5,5,5,12],2,[1,-10,64,68],76,{stance:'air',guard:'high'});
strike('airSpecial','墜雷錘',[5,14,11,6],[6,7,5,16],2,[0,-18,74,62],91,{kind:'special',stance:'air',launch:[2.2,3.7]});
strike('specialN','鳴雷震擊',[0,14,11,3,8],[8,6,5,5,11],2,[-6,0,84,72],94,{kind:'special',stun:25,sound:'swingHeavy'});
strike('specialF','雷錘突進',[8,14,15,9,0],[6,5,6,4,13],2,[7,12,85,68],97,{kind:'special',motion:[[1,4.1,0],[3,0,0]],push:23});
strike('specialB','回步反錘',[7,3,10,11,0],[4,5,6,5,13],3,[3,4,74,78],86,{kind:'special',motion:[[0,-3,0],[1,0,0]],guard:'high'});
strike('specialU','雷角上挑',[3,14,10,5,6],[5,5,5,6,12],2,[-5,20,55,117],89,{kind:'special',launch:[2.2,6.2]});
strike('specialD','裂岸地鳴',[8,10,11,12,3],[7,7,6,4,13],2,[-8,0,91,34],93,{kind:'special',guard:'low',push:20});
strike('ultimate','雷錘・開山',[8,10,14,11,12,3,0],[5,6,6,6,5,5,15],3,[-10,0,101,100],234,{kind:'ultimate',cost:100,superFreeze:35,launch:[4,5],stun:34,sound:'swingHeavy'});
strike('ultimate2','雷錘・王座崩落',[3,10,14,15,10,11,3,0],[4,5,6,4,5,7,5,19],5,[-15,0,116,111],310,{kind:'ultimate',cost:200,superFreeze:49,launch:[4.6,6.3],stun:37,motion:[[2,3,0],[4,0,0]],sound:'swingHeavy'});
for (const [slot,name] of [['throw','鐵腕拋擲'],['throwBack','背投摔']]) {
  animate(slot,[8,13,10,11,0]);
  moves[slot]={name,anim:slot,kind:'throw',stance:'stand',durations:[4,4,5,5,11],
    hits:[{frames:[0,1],box:[2,16,35,62],damage:0,guard:'unblockable',hitstun:0,blockstun:0,push:0}],
    throwRelease:{frame:3,damage:110,launch:[3.2,4.8]},...(slot==='throwBack'?{throwSwap:{lift:1,over:2,slam:3}}:{}),sfx:'grab'};
}
const images=Object.fromEntries([['portrait',62,86],['face',32,24],['art',240,146],['cutin',192,72],['cutin2',224,84]].map(([key,w,h])=>[key,{src:'sprites/loki-'+key+'.png',w,h}]));
export const loki={id:'loki',name:'洛基',title:'艾爾帕布王子',health:1120,walk:1.2,back:1,dash:3.8,backdash:[2.9,2.1],jump:[1.9,6.7],gravity:.36,width:18,height:87,crouchHeight:59,neck:67,color:'#ac4c83',intro:{durations:[12,14,8,12]},manifest:{id:'loki',front:20,image:'sprites/loki.png',images,anims},moves};
