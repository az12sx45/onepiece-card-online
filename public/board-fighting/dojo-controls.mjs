import catalog from './dojo-catalog.json' with {type:'json'};

export const dojoModes = {spar:'實戰對練',training:'自由練習',tutorials:'基本教學',trials:'連段挑戰'};
export const directionName = {1:'後下',2:'下',3:'前下',4:'後',5:'',6:'前'};
// Source HUD units are 1280×720. Move the meter plates, fill and level counters
// together. The compass animation shares P1's group but stays beside the clock.
export function mobilePowerbarLayout(definition) {
  const section=/^\[Powerbar\]\n[\s\S]*?(?=^\[)/m;
  const original=definition.match(section)?.[0];
  if(!original || !original.includes('p1.pos = 15,-100\n') ||
      !original.includes('p2.pos = 130,-100\n') || !original.includes('p1.bg0.anim = 250\n') ||
      /^p1\.bg0\.offset/m.test(original))throw new Error('unknown_powerbar_layout');
  const relocated=original.replace('p1.pos = 15,-100','p1.pos = 15,-575')
    .replace('p2.pos = 130,-100','p2.pos = 130,-575')
    .replace('p1.bg0.anim = 250','p1.bg0.anim = 250\np1.bg0.offset = 0,475');
  return definition.replace(section,()=>relocated);
}
export function lessonsFor(id,mode) {
  const ids = catalog.fighters[id]?.[mode==='trials'?'trials':'lessons'] || [];
  return ids.map(index=>catalog.lessons[index]);
}
export function movesFor(id) { return catalog.fighters[id]?.moves || []; }
export function directionKeys(direction, facing) {
  const keys=[];
  if(direction<=3)keys.push('KeyS');
  if([1,4].includes(direction))keys.push(facing<0?'KeyD':'KeyA');
  if([3,6].includes(direction))keys.push(facing<0?'KeyA':'KeyD');
  return keys;
}
export function relativeDirection(keys,facing) {
  const x=Number(keys.includes('KeyD'))-Number(keys.includes('KeyA'));
  const y=Number(keys.includes('KeyW'))-Number(keys.includes('KeyS'));
  return 5+x*(facing<0?-1:1)+3*y;
}
const attackKeys=['KeyU','KeyI','KeyO'];
const neutralCache=new WeakMap();
function neutralShortcuts(moves) {
  if(neutralCache.has(moves))return neutralCache.get(moves);
  const chosen=new Map(),used=new Set();
  const pick=(mask,row)=>{chosen.set(mask,row);used.add(row[0]);};
  for(const mask of [0,1,2,4]){
    for(const d of [5,6,4,2,3,1]){
      const row=moves.find(([slot])=>slot===mask*10+d);
      if(row){pick(mask,row);break;}
    }
  }
  for(const mask of [1,2,4]){
    if(chosen.has(mask))continue;
    const row=moves.find(([slot])=>!used.has(slot));
    if(row)pick(mask,row);
  }
  neutralCache.set(moves,chosen);
  return chosen;
}
export function shortcut(moves, target, held, direction, facing) {
  const codes=[...new Set([...held,target])];
  if(codes.some(code=>!attackKeys.includes(code) && code!=='KeyP'))return null;
  const mask=attackKeys.reduce((sum,key,i)=>sum+(codes.includes(key)?1<<i:0),0);
  const exact=mask*10+relativeDirection(direction,facing);
  // A held stick always means the original physical command, including an unmapped one.
  // With a neutral stick the three drag destinations offer the nearest valid native chord.
  let row=!direction.length && !held.length ? neutralShortcuts(moves).get(mask) : moves.find(([slot])=>slot===exact);
  if(!row && !direction.length){
    for(const d of [6,4,2,3,1]){
      row=moves.find(([slot])=>slot===mask*10+d);
      if(row)break;
    }
  }
  if(!row)return null;
  return {name:row[1],keys:direction.length?direction:directionKeys(row[0]%10,facing),
    attacks:attackKeys.filter((_,i)=>Math.floor(row[0]/10)&(1<<i)),slot:row[0]};
}
export function gestureLabel(slot) {
  const mask=Math.floor(slot/10);
  const buttons=['輕','重','技'].filter((_,i)=>mask & (1<<i));
  return [directionName[slot%10],buttons.length?'技能＋'+buttons.join('＋'):'技能'].filter(Boolean).join(' · ');
}
export function lessonGlyph(text=''){
  const directions={DF:'前下',DB:'後下',UF:'前上',UB:'後上',F:'前',B:'後',D:'下',U:'上'};
  const motions={QCF:'下→前下→前',QCB:'下→後下→後',HCF:'後→後下→下→前下→前',HCB:'前→前下→下→後下→後'};
  const attacks={A:'普攻',B:'重擊',C:'招式',X:'原作 X',Y:'原作 Y',Z:'原作 Z'};
  return text.replace(/_AIRR?/gi,'空中 ').replace(/_HD/g,'（按住）')
    .replace(/_(QCF|QCB|HCF|HCB)/g,(_,s)=>motions[s]+' ')
    .replace(/\^([ABCXYZ])\1?/gi,(_,s)=>attacks[s.toUpperCase()]+' ')
    .replace(/[~_]\*?(DF|DB|UF|UB|Ff?|Bb?|Dd?|Uu?)/g,(_,s)=>directions[s.replace(/[a-z]/g,'')]+' ')
    .replace(/_\+_?/g,'＋').replace(/_-_?/g,' → ').replace(/_\._?/g,'／')
    .replace(/[_~]/g,' ').replace(/\s+/g,' ').trim();
}

