// These supplemental attacks belong to Voyage. Each uses poses from the current
// fighter's own atlas. Defined signature moves and form changes take priority.
const specials = {
  'opfa-kalifa': ['荊棘穿刺:thrust'],
  'opfa-arlong': ['鋸鼻突襲:rush','退身反咬:recoil','鯊尾掃浪:sweep'],
  'opfa-jozu': ['鑽石肘擊・破陣:armor','鑽石架肩:brace','碎岩上頂:rise'],
  'opfa-sengoku': ['震掌推進:armor',null,'裂地掌:quake'],
  'opfa-wiper': ['衝鋒膝撞:rush','後撤砲托:recoil','排擊上挑:rise'],
  'opfa-tashigi': ['小夜時雨・踏刺:thrust','引刀回斬:recoil','低段拔刀:sweep'],
  'opfa-jesusburgess': ['金臂撞鐘:armor','架臂反打:brace','摔角上勾:rise'],
  'opfa-missdoublefinger': ['雙刺穿心:double','退刺封位:recoil','荊棘上刺:rise'],
  'opfa-mr1-daz-bones': ['刃腕穿突:thrust','鋼刃架擊:brace','足刃橫掃:sweep'],
  'opfa-jabura': ['狼爪雙襲:double',null,'低身獵爪:sweep'],
  'opfa-kaku': ['嵐腳交剪:double',null,'逆踢升空:rise'],
  'opfa-brook': ['鼻歌踏刺:thrust','退步點劍:recoil','拐杖絆足:sweep'],
  'opfa-nicorobin': ['交叉掌擊:double','花臂封路:brace','花臂挑空:rise'],
  'opfa-franky': ['鐵肩開路:armor','鐵拳截擊:brace','地板重拳:quake'],
  'opfa-buggy': ['匕首雙突:double','退刃回刺:recoil','飛刀掃腿:sweep'],
  'opfa-monkeydgarp': ['鐵拳破陣:armor','鐵臂迎擊:brace','拳骨震地:quake'],
  'opfa-mr2-bon-kure': ['旋踢二連:double','後躍足尖:recoil','天鵝踢升:rise'],
  'opfa-perona': ['傘尖突擊:thrust','退傘迎擊:recoil','傘柄挑空:rise'],
  'opfa-mr3-galdino': ['燭拳推陣:armor','蠟盾回擊:brace','燭台重壓:quake'],
  'opfa-ace': ['火步連踢:double','退步炎肘:recoil','燃踵上挑:rise'],
  'opfa-kuro': ['杓死疾突:rush','貓爪退斬:recoil','低身十刃:sweep'],
  'opfa-geckomoria': ['影剪穿刺:thrust','影爪引退:recoil','雙剪斷足:sweep'],
  'opfa-sogeking': ['火炎星・直射:shot','撤步火炎星:backshot','貼地火炎星:lowshot'],
  'opfa-enel-amaru': ['雷神推掌:armor','雷掌截擊:brace','雷神震地:quake'],
  'opfa-luffy-eastblue': ['橡膠踏進連拳:double','橡膠回身拳:recoil','橡膠低掃:sweep'],
  'opfa-zoro-eastblue': ['三刀突陣:thrust','退步返斬:recoil','三刀逆撩:rise'],
  'opfa-sanji-eastblue': ['飛步雙踢:double','退步返踵:recoil','逆旋升踢:rise'],
  'opfa-nami-eastblue': ['長杖連點:double','撤步點杖:recoil','旋杖掃足:sweep'],
  'opfa-usopp-eastblue': ['木槌開路:rush','撤步回槌:recoil','落槌震地:quake'],
  zoro: [null,'反步返斬:recoil'],
  'opfa-zorororonoa': [null,'反步返斬:recoil'],
  'opfa-donkrieg': ['戰槍貫突:thrust','大盾截擊:brace','戰槍震地:quake']
};

// Frame indices 0–5 correspond to anticipation, approach, first strike,
// transition, second strike, recovery in the composed animation.
const forms = {
  step:    {time:[2,2,3,2,2,5], motion:[[0,1.6,0],[2,0,0]], hits:[[2,18,1.05,'mid']]},
  lowJab:  {time:[2,2,3,2,2,4], hits:[[2,17,1.0,'low']]},
  check:   {time:[2,3,3,2,2,6], motion:[[0,-1.8,0],[2,0,0]], hits:[[2,22,1.18,'mid']]},
  drive:   {time:[3,3,4,3,3,8], motion:[[1,2.8,0],[3,0,0]], hits:[[2,47,1.10,'mid']]},
  hook:    {time:[3,3,4,2,4,8], motion:[[0,-1.5,0],[2,1.2,0],[4,0,0]], hits:[[2,43,1.18,'mid']]},
  low:     {time:[3,3,4,2,2,8], hits:[[2,38,1.2,'low']]},
  rush:    {time:[3,4,5,2,2,10], motion:[[1,5.4,0],[3,0,0]], hits:[[2,57,1.1,'mid']]},
  armor:   {time:[5,4,5,3,4,12], armor:[1,2], motion:[[1,3.7,0],[3,0,0]], hits:[[2,65,1.06,'mid']]},
  thrust:  {time:[3,4,4,2,2,10], motion:[[1,3.2,0],[3,0,0]], hits:[[2,53,1.60,'mid']]},
  double:  {time:[3,3,3,4,4,10], motion:[[1,2.6,0],[2,0,0],[3,1.8,0],[4,0,0]], hits:[[2,23,1.16,'mid'],[4,37,1.32,'mid']]},
  brace:   {time:[4,5,5,2,3,10], armor:[0,1], hits:[[2,52,1.17,'mid']]},
  recoil:  {time:[3,3,5,2,3,9], motion:[[0,-3.0,0],[2,0,0]], hits:[[2,46,1.58,'mid']]},
  sweep:   {time:[3,4,5,2,3,10], hits:[[2,49,1.37,'low']], launch:[1.9,2.4]},
  quake:   {time:[5,5,5,3,4,13], hits:[[2,64,1.52,'low']], launch:[1.2,3.3]},
  rise:    {time:[2,3,5,3,3,9], hits:[[2,51,1,'high']], launch:[1.3,5.2]},
  shot:    {time:[3,3,3,2,3,10], hits:[]},
  backshot:{time:[3,4,3,2,3,11], motion:[[0,-2.4,0],[2,0,0]], hits:[]},
  lowshot: {time:[4,3,3,2,3,10], hits:[]}
};

function addStance(fighter, form) {
  const base = fighter.moves, anims = fighter.manifest.anims;
  const slots = form?.moves;
  const read = key => form ? base[slots[key]] : base[key];
  const posture = key => (form?.animations?.[key] || key);
  const spec = specials[fighter.id];
  function add(slot, label, shape, kind) {
    if (read(slot)) return;
    const template = forms[shape];
    const low = ['sweep','low','lowJab','lowshot','rise','quake'].includes(shape);
    const retreat = ['recoil','check','backshot','hook'].includes(shape);
    const light = ['step','check','lowJab'].includes(shape);
    const source = (low ? read('crouchHeavy') || read('crouchLight') : light ? read('lightB') : read('heavy')) || read('lightA');
    const alt = (kind==='special' && read('specialN')) || read('heavy') || source;
    const sourceFrames = anims[source.anim].frames, altFrames = anims[alt.anim].frames;
    const pose = (key,backup) => anims[posture(key)]?.frames[0] || backup;
    const contact = (move,frames) => frames[Math.min(frames.length-1,move.hits[0]?.frames[0] ?? Math.floor(frames.length/2))];
    const first = contact(source,sourceFrames), second = contact(alt,altFrames);
    const start = pose(low?'crouch':retreat?'backdash':shape==='brace'?'guard':'dash',sourceFrames[0]);
    const recovery = pose(low?'crouch':'idle',sourceFrames.at(-1));
    const id = form ? 'form_direction_'+slot : slot;
    const single = kind==='special' && !['double','sweep','rise','quake'].includes(shape);
    const active = single ? second : first;
    anims[id]={frames:[start,sourceFrames[0],active,altFrames[0],shape==='double'?second:active,recovery],loop:false};
    const move = {name:label,kind,stance:low?'crouch':'stand',anim:id,durations:template.time,
      sfx:(kind==='special'?alt.sfx:source.sfx) || 'swing',hits:[]};
    const nativeHit=source.hits[0] || alt.hits[0];
    const sourceBox=nativeHit?.box;
    const reach=Math.max(fighter.width+14,Math.min(76,sourceBox ? sourceBox[0]+sourceBox[2] : fighter.width+30));
    for(const [frame, damage, scale, guard] of template.hits) {
      const lowHit=guard==='low', upper=guard==='high';
      const hit={frames:[frame,frame],damage,guard:upper?'mid':guard,
        box:[2,lowHit?0:Math.round(fighter.height*.15),Math.round(reach*scale),Math.round(fighter.height*(upper?1.22:lowHit?.31:.64))],
        hitstun:light?12:18,blockstun:light?7:11,push:shape==='double'&&frame===2?2:light?5:13,hitstop:light?4:6,
        spark:nativeHit?.spark || (light?'light':'heavy')};
      if(template.launch){hit.knockdown=true;hit.launch=template.launch;}
      move.hits.push(hit);
    }
    if(template.motion) move.motion=template.motion;
    if(template.armor) move.armor=template.armor;
    if(light) move.cancelable=true;
    if(shape.endsWith('shot')){
      const projectile=read('specialN').projectile;
      if(!projectile) throw Error(fighter.id+': missing shot');
      move.projectile={...projectile,atFrame:2,offset:[17,shape==='lowshot'?9:32],speed:shape==='shot'?7:5,
        speedY:0,gravity:0,life:55,hit:{...projectile.hit,damage:shape==='shot'?40:33,guard:shape==='lowshot'?'low':'mid'}};
    }
    base[id]=move;
    if(form) slots[slot]=id;
  }
  add('lightFwd','踏進快擊','step','normal');
  add('lightBack','撤步截擊','check','normal');
  add('heavyFwd','踏步重擊','drive','normal');
  add('heavyBack','退步重擊','hook','normal');
  add('crouchLight','低身點擊','lowJab','normal');
  add('crouchHeavy','低位重擊','low','normal');
  for(const [i,slot] of ['specialF','specialB','specialD'].entries()){
    if(read(slot)) continue;
    let item=spec?.[i];
    // A transformed fighter keeps its own silhouettes and active move set.
    if(!item && form) item=['突進掌擊:rush','架勢回擊:brace','低身上挑:rise'][i];
    if(!item) throw Error(fighter.id+': missing design for '+slot);
    const [label,shape]=item.split(':');add(slot,label,shape,'special');
  }
}
export function installDirectionalTechniques(roster) {
  for(const fighter of roster) {
    addStance(fighter,null);
    if(fighter.voyageForm) addStance(fighter,fighter.voyageForm);
  }
}
