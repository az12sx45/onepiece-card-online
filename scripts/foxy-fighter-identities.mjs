// Combat tuning uses simulation ticks, world pixels and the existing fighter definitions.
export function tuneFoxyFighters(roster) {
  const table = {
    // health, opening jab, walk, dash, retreat, horizontal/vertical jump
    loki:[1210,42,1.04,3.30,.86,1.65,6.1],
    corazon:[925,21,1.94,5.12,1.78,2.7,7.25],
    sabo:[1025,32,1.73,4.64,1.27,2.65,7.7],
    'lucci-cp0':[985,26,2.04,5.72,1.57,3.12,8.05],
    'luffy-newworld':[1040,33,1.67,4.87,1.2,2.8,7.85],
    uta:[890,19,1.49,3.98,1.64,2.15,6.85],
    carrot:[895,22,2.2,5.98,1.72,3.65,8.85],
    rocks:[1140,37,1.43,4.16,1.04,2.08,6.82],
    yamato:[1105,35,1.58,4.83,1.16,2.48,7.35]
  };
  const fighters=Object.fromEntries(roster.map(f=>[f.id,f]));
  for(const [id,[hp,jab,walk,dash,back,jx,jy]] of Object.entries(table)){
    const f=fighters[id];Object.assign(f,{health:hp,walk,dash,back,jump:[jx,jy]});f.moves.lightA.hits[0].damage=jab;
  }
  // Loki commits to each swing. Armor covers the windup; the follow-through can be punished.
  const hammer=fighters.loki.moves;
  Object.assign(hammer.specialN,{durations:[10,9,5,5,18],armor:[1,2]});
  Object.assign(hammer.specialN.hits[0],{damage:119,knockdown:true,push:18,shake:5});
  Object.assign(hammer.specialD,{name:'雷錘・震地',durations:[9,9,6,5,16]});
  Object.assign(hammer.specialD.hits[0],{box:[-48,0,147,22],guard:'low',around:true,knockdown:true});
  // Rosinante conceals a crossing step. It has no hit and leaves recovery behind the opponent.
  const hush=fighters.corazon.moves;
  Object.assign(hush.specialB,{name:'寂靜・無聲潛行',hits:[],durations:[3,4,5,4,12],
    passThrough:[1,3],invuln:[1,2],motion:[[0,1.4,0],[1,8.4,0],[3,1.2,0],[4,0,0]],cooldown:28});
  Object.assign(hush.specialF,{name:'無聲接近',passThrough:[1,2]});
  // Dragon Claw breaks a guard at close range. Fire Fist travels along a long attack line.
  const flame=fighters.sabo.moves;
  Object.assign(flame.specialN.hits[1],{guardBreak:true,box:[4,22,39,38],push:12});
  Object.assign(flame.specialF,{motion:[[0,0,0]],durations:[7,5,12,16],reachNotHurt:true});
  Object.assign(flame.specialF.hits[0],{frames:[2,2],box:[16,26,32,28],sweep:{to:[114,26,32,28],ticks:8},damage:94,sfx:'fire'});
  // Lucci's Soru crosses the target; Rokuogan delivers its shock at point-blank range.
  const leopard=fighters['lucci-cp0'].moves;
  Object.assign(leopard.specialF,{name:'剃・手銃',passThrough:[1,2],motion:[[0,0,0],[1,10.5,0],[2,5,0],[3,0,0]],durations:[4,4,3,4,14]});
  Object.assign(leopard.specialF.hits[0],{frames:[2,3],box:[-34,22,79,39],around:true,damage:76});
  Object.assign(leopard.specialB,{name:'紙繪',counter:{frames:[1,2],to:3},invuln:undefined});
  Object.assign(leopard.ultimate.hits[0],{box:[0,17,42,51],damage:238,wallBounce:true,launch:[8.6,3.5],hitstop:12});
  // Luffy's long fist reaches without moving his body; Red Hawk trades reach for forward travel.
  const rubber=fighters['luffy-newworld'].moves;
  Object.assign(rubber.specialN,{reachNotHurt:true,durations:[5,4,9,15]});
  Object.assign(rubber.specialN.hits[0],{box:[20,25,30,24],sweep:{to:[126,25,30,24],ticks:6},damage:74});
  Object.assign(rubber.specialF,{name:'橡膠火拳銃',motion:[[0,0,0],[1,6.8,0],[2,2.3,0],[3,0,0]]});
  Object.assign(rubber.specialF.hits[0],{wallBounce:true,launch:[6.4,3.4],hitstop:8});
  // The singer can place a slow note or send a faster note on a separate timing.
  const song=fighters.uta.moves;
  Object.assign(song.specialN,{name:'歌歌・懸停音符',cooldown:26});
  Object.assign(song.specialN.projectile,{speed:.95,speedY:0,life:102,offset:[23,31],box:[-13,-12,26,25]});
  Object.assign(song.specialN.projectile.hit,{damage:49,hitstun:29,push:3});
  Object.assign(song.specialF,{name:'歌歌・穿越音階',cooldown:21});
  Object.assign(song.specialF.projectile,{speed:6.3,life:42,offset:[25,44]});
  Object.assign(song.ultimate2.projectile,{speed:2.2,life:85,hits:3});
  Object.assign(song.ultimate2.projectile.hit,{damage:51,hitstun:18,push:3});
  // Carrot gets one airborne direction change before landing.
  const electro=fighters.carrot.moves;
  Object.assign(electro.airSpecial,{name:'電擊・空中折返',oncePerJump:true,airDrift:[1,3,2.1],noGravity:true,
    motion:[[0,0,0],[1,6.1,1.25],[3,1,-2.5]],landLag:8});
  Object.assign(electro.specialU,{name:'電擊・躍襲',motion:[[0,0,0],[1,2.7,6.2],[3,.8,0]]});
  Object.assign(electro.specialN.hits.at(-1),{damage:46,hitstun:30,push:2,hitstop:6});
  // Rocks wins on blade spacing. A mistimed heavy stays extended for a full recovery.
  const blade=fighters.rocks.moves;
  Object.assign(blade.specialN,{name:'重劍・斷潮',durations:[8,8,6,9,17],reachNotHurt:true});
  Object.assign(blade.specialN.hits[0],{box:[12,17,59,65],damage:38});
  Object.assign(blade.specialN.hits[1],{box:[68,19,48,62],damage:95,guardBreak:true,push:14});
  Object.assign(blade.ultimate.hits[0],{box:[31,6,102,85],guardBreak:true,wallBounce:true,shake:6});
  // Mirror Mountain absorbs a blow; Thunder Bagua trades that protection for an explosive rush.
  const frost=fighters.yamato.moves;
  Object.assign(frost.specialB,{name:'鏡山',invuln:undefined,armor:[0,2],counter:{frames:[1,2],to:3},durations:[3,9,4,5,16]});
  Object.assign(frost.specialB.hits[0],{damage:69,slow:36,push:9});
  Object.assign(frost.ultimate,{name:'雷鳴八卦',motion:[[0,0,0],[2,11.8,0],[3,5.2,0],[4,0,0]]});
  Object.assign(frost.ultimate.hits[0],{box:[5,10,66,59],launch:[7.6,3.6],wallBounce:true,damage:219});
}
