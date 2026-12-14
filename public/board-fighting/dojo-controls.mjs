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
// The original HUD is 1280 units wide inside a 4:3 game frame. Use only the
// extra horizontal space and reserve room for the device's notch on either side.
export function hudSideOffsets(width,height,leftInset=0,rightInset=0) {
  if (!(width>0 && height>0))return [0,0];
  const coreWidth=Math.min(width,height*4/3);
  const margin=(width-coreWidth)/2;
  return [leftInset,rightInset].map(inset=>Math.round(Math.max(0,margin-inset-14)*.75*1280/coreWidth));
}
export function spreadFightHud(definition,[left,right]) {
  if(!left && !right)return definition;
  return definition.replace(/^\[(Lifebar|Powerbar|Face|WinIcon|WinCount)\][^\n]*\n[^[]*/gmi,(section,title)=>{
    let moved=section.replace(/^(p([12])\.pos\s*=\s*)(-?\d+)(\s*,)/gmi,
      (_,prefix,side,x,comma)=>prefix+(Number(x)+(side==='1'?-left:right))+comma);
    // The compass is attached to P1's power plate in the source fight.def.
    if(title.toLowerCase()!=='powerbar')return moved;
    // Both meter frames are baked into one sprite, and their shadows into
    // one animation. Give each side its own clipped view of those two layers.
    if(moved.includes('p1.bg1.spr = 201,0') && moved.includes('p2.bg2.anim = 2045')){
      const l='-2048,-2048,'+(640-left)+',2048';
      const r=(640+right)+',-2048,3328,2048';
      moved=moved.trimEnd()+'\np1.bg1.window = '+l+'\np2.bg2.window = '+r+
        '\np2.bg1.spr = 201,0\np2.bg1.scale = 1.4,1.4\np2.bg1.layerno = 2\np2.bg1.offset = -115,0\np2.bg1.window = '+r+
        '\np1.bg2.anim = 2045\np1.bg2.layerno = 0\np1.bg2.offset = 115,0\np1.bg2.window = '+l+'\n\n';
    }
    if(/^p1\.bg0\.offset\s*=/mi.test(moved)){
      return moved.replace(/^(p1\.bg0\.offset\s*=\s*)(-?\d+),/mi,(_,prefix,x)=>prefix+(Number(x)+left)+',');
    }
    return moved.replace(/^(p1\.bg0\.anim\s*=\s*250)\s*$/mi,'$1\np1.bg0.offset = '+left+',0\n');
  });
}
export function commandKeys(slot,facing) {
  const mask=Math.floor(slot/10);
  return [...directionKeys(slot%10,facing),'KeyP',...attackKeys.filter((_,i)=>mask & (1<<i))];
}
// OPFA draws HI score, its digits and the guard/burst fills from each fighter's
// CNS, in a separate 320-unit space. Move only their screen-bound visual anchors.
export function spreadCharacterHud(bytes,[left,right]) {
  if(!left && !right)return bytes;
  const source=new TextDecoder('windows-1252').decode(bytes);
  const blocks=/^\[state [^\]\r\n]+\][^\n]*\n[\s\S]*?(?=^\[|(?![\s\S]))/gmi;
  const position=/^pos\s*=\s*ifelse\(teamside\s*=\s*1,\s*(\d+)\s*,\s*(\d+)\s*\)\s*,\s*(\d+)/mi;
  const edits=[];
  for(const block of source.matchAll(blocks)){
    const [body]=block;
    if(!/^type\s*=\s*explod\b/mi.test(body) || !/^postype\s*=\s*left\b/mi.test(body) ||
      !/^id\s*=\s*(8300|8400|8450|8470|8475|8485|8490|8491|8613|8630)\s*(?:;|$)/mi.test(body))continue;
    const pos=position.exec(body);
    if(!pos || Number(pos[3])>32)continue;
    const start=block.index+pos.index;
    const value='pos = ifelse(teamside = 1,'+(Number(pos[1])-Math.round(left/4))+','+
      (Number(pos[2])+Math.round(right/4))+'),'+pos[3];
    edits.push({start,end:start+pos[0].length,bytes:new TextEncoder().encode(value)});
  }
  if(!edits.length)return bytes;
  // All edited expressions are ASCII. Copy all other bytes verbatim, including
  // the original non-UTF-8 comments and controller text.
  const length=edits.reduce((n,e)=>n+e.bytes.length-(e.end-e.start),bytes.length);
  const out=new Uint8Array(length);
  let from=0,to=0;
  for(const edit of edits){
    out.set(bytes.subarray(from,edit.start),to);to+=edit.start-from;
    out.set(edit.bytes,to);to+=edit.bytes.length;from=edit.end;
  }
  out.set(bytes.subarray(from),to);
  return out;
}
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
  // Dragging to X releases the native P command without an A/B/C modifier.
  // This keeps all four original skill families available on the same gesture.
  if(target==='extra')target='KeyP';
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

