// The bundle contains only our painted sheets. Decode the two fighters in this scene.
import sheet0 from './attack-art/loki.webp';
import sheet1 from './attack-art/corazon.webp';
import sheet2 from './attack-art/sabo.webp';
import sheet3 from './attack-art/uta.webp';
import sheet4 from './attack-art/carrot.webp';
import sheet5 from './attack-art/rocks.webp';
import sheet6 from './attack-art/yamato.webp';
import sheet7 from './attack-art/lucci-cp0.webp';
import sheet8 from './attack-art/luffy-newworld.webp';
const sheets = {"loki":sheet0, "corazon":sheet1, "sabo":sheet2, "uta":sheet3, "carrot":sheet4, "rocks":sheet5, "yamato":sheet6, "lucci-cp0":sheet7, "luffy-newworld":sheet8};
const decoded = new Map();
function prepare(id) {
  if (!Object.hasOwn(sheets,id) || decoded.has(id)) return;
  decoded.set(id,null);
  const raw=atob(sheets[id]), bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  createImageBitmap(new Blob([bytes],{type:'image/webp'}))
    .then(bitmap=>decoded.set(id,bitmap)).catch(()=>decoded.delete(id));
}

const trajectory = {
  lightA:0, lightB:-0.18, lightC:0.22, lightUp:-0.85, crouchLight:0.04,
  airLight:0.32, heavy:0.14, heavyFwd:-0.08, heavyBack:-0.35, heavyUp:-0.92,
  airHeavy:0.65, crouchHeavy:0.08, specialF:0, specialB:-0.26,
  specialU:-0.87, specialD:0.03, airSpecial:0.52, throw:-0.42, throwBack:-0.72
};
function rowFor(slot) {
  if(slot==='ultimate2')return 3;
  if(slot==='ultimate')return 2;
  return /light/i.test(slot)?0:1;
}
function sprite(c,image,row,column,x,y,w,h,angle,facing,opacity=1) {
  const cell=image.width/4;
  c.save();
  try {
    c.translate(x,y); c.scale(facing,1); c.rotate(angle); c.globalAlpha*=opacity;
    c.drawImage(image,column*cell,row*cell,cell,cell,-w*.5,-h*.5,w,h);
  } finally { c.restore(); }
}
export function createPaintedAttacks(view,defs) {
  for(const fighter of view.state.fighters)prepare(fighter.char);
  function fighter(c,f) {
    const image=decoded.get(f.char), move=defs.get(f.char)?.moves?.[f.move];
    if(!image||!move?.durations?.length)return false;
    const row=rowFor(f.move),hits=move.hits||[],index=f.frame;
    // Align each anticipation, active drawing and dissipating trace to live attack frames.
    const next=hits.find(hit=>hit.frames[1]>=index) || hits[hits.length-1];
    const first=next?.frames?.[0]??Math.floor(move.durations.length/2);
    const last=next?.frames?.[1]??first;
    const column=index<first-1?0:index<first?1:index<=last?2:3;
    const [left,bottom,right,top]=next?.box||[0,12,54,58];
    const span=Math.max(21,right-left),height=Math.max(23,top-bottom);
    const phase=[.38,.67,1,.83][column],worldX=f.x/256,ground=158-f.y/256;
    const reach=(right+left)*.5, centerY=(bottom+top)*.5;
    // A retreating support move stays centred on its user.
    const field=f.char==='corazon'&&f.move==='specialB';
    const x=field?worldX:worldX+f.facing*reach*(.60+.4*phase);
    const y=field?ground-37:ground-centerY;
    const tail=index>last?Math.max(0,1-(index-last-1+(f.frameT||0)/Math.max(1,move.durations[index]))/Math.max(1,move.durations.length-last-1)):1;
    if(tail>0)sprite(c,image,row,column,x,y,(field?86:span*1.14)*phase,
      (field?86:height*(row>=2?1.28:1.05))*phase,trajectory[f.move]||0,f.facing,Math.min(.96,tail));
    return true;
  }
  function projectiles(c) {
    for(const p of view.state.projectiles||[]) {
      const image=decoded.get(p.char);
      if(!image||p.dead)continue;
      const row=rowFor(p.def),size=row>=2?56:30;
      sprite(c,image,row,1+(Math.floor(p.t/4)%2),p.x/256,158-p.y/256,size,size*.63,
        Math.atan2(-p.vy,Math.abs(p.vx)||1),p.facing);
    }
  }
  function impact(c,event,age) {
    const image=decoded.get(event.id);
    if(!image)return false;
    const row=rowFor(event.slot),progress=age/13,size=(row>=2?49:row?31:20)*(1+progress*.65);
    sprite(c,image,row,progress<.25?2:3,event.x,event.y,size,size*.82,0,event.facing,1-progress);
    return true;
  }
  return {fighter,projectiles,impact};
}
