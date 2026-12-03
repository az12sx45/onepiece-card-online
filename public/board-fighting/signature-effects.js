import {createPaintedAttacks} from './painted-attacks.js';
// Draw in the engine's world layer so zoom, facing, shake and HUD remain in sync.
const TAU = Math.PI * 2;
const colors = {
  loki:'#e6a045', corazon:'#99cbeb', sabo:'#ff862e', 'lucci-cp0':'#ff6657',
  'luffy-newworld':'#e94f42', uta:'#f29dd8', carrot:'#b4f8ff', rocks:'#bf82f4', yamato:'#89e4ff'
};
function path(c, points, stroke, width=1, fill=null) {
  c.beginPath(); c.moveTo(...points[0]);
  for (const pt of points.slice(1)) c.lineTo(...pt);
  if (fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
function arc(c,x,y,rx,ry,start,end,color,width=1,rotation=0) {
  c.beginPath(); c.ellipse(x,y,rx,ry,rotation,start,end); c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
function shard(c,x,y,h,w,lean,base,light) {
  path(c,[[x-w,y],[x+lean,y-h],[x+w,y],[x,y+2]],null,1,base);
  path(c,[[x-w,y],[x+lean,y-h],[x,y-2]],null,1,light);
}
function note(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath();c.ellipse(x,y,r,r*.67,-.5,0,TAU);c.fill();
  path(c,[[x+r*.8,y],[x+r*.8,y-r*3],[x+r*2.3,y-r*2.6]],color,1.5);
}
function bolt(c,x,y,dx,dy,seed) {
  const pts=[[x,y]];
  for(let i=1;i<7;i++){const t=i/7;pts.push([x+dx*t+Math.cos(seed+i*4)*3,y+dy*t+Math.sin(seed+i*2)*7]);}
  pts.push([x+dx,y+dy]);path(c,pts,'#3885d4',3.3);path(c,pts,'#d7ffff',1.1);
}
const styles={
  loki(c,p,k){
    const r=17+52*p;arc(c,12,0,r,r*.18,0,TAU,'#ffc960',1.7);
    for(let i=0;i<4;i++){const t=Math.max(0,p-i*.13);if(!t)continue;
      shard(c,i*19+16,0,(12+22*(i===3))*Math.sin(Math.min(1,t*1.6)*Math.PI*.8)*k,5,-4,'#75452d','#ffcd69');}
    path(c,[[-7,1],[13,-2],[25,1],[33,-3],[52,0],[r+12,-2]],'#ffe399',1.7);
  },
  corazon(c,p){
    const r=8+44*p;c.setLineDash([8,3,1,4]);c.lineDashOffset=-p*20;
    for(let i=0;i<3;i++)arc(c,9,-31,r*(1-i*.18),r*(1-i*.18),.4+i,TAU+i,'#b5dbf5',1);
    c.setLineDash([]);path(c,[[4-r,-31],[4-r*.48,-31],[7-r*.3,-36+5*p],[9,-31],[r+9,-31]],'#fbfaff',1.6);
  },
  sabo(c,p,k,slot){
    for(let i=0;i<6;i++){const t=(p+i/6)%1,x=8+(slot==='specialF'?111:49)*t,y=-29-20*Math.sin(t*Math.PI)+6*Math.sin(t*TAU+p*5);
      const h=(7+9*Math.sin(t*Math.PI))*k;
      c.beginPath();c.moveTo(x-8,y+3);c.bezierCurveTo(x-4,y-2,x-6,y-h,x+3,y-h-5);
      c.quadraticCurveTo(x+1,y-5,x+7,y-8);c.quadraticCurveTo(x+10,y+4,x-8,y+3);
      c.fillStyle=i%2?'#ff7429':'#ffb342';c.fill();path(c,[[x-3,y+1],[x+2,y-h*.6],[x+3,y]],null,1,'#fff1ad');}
  },
  'lucci-cp0'(c,p,k){
    for(let i=0;i<3;i++){const x=10+i*7+18*p,y=-12-i*4;
      c.beginPath();c.moveTo(x-9,y+6);c.quadraticCurveTo(x+22,y-7,x+38*k,y-45);
      c.quadraticCurveTo(x+21,y-13,x-9,y+6);c.fillStyle=i===1?'#ffe4cb':'#f88e76';c.fill();}
  },
  'luffy-newworld'(c,p,k,slot){
    const x=14+Math.sin(p*Math.PI)*(slot==='specialN'?116:54)*k,y=-34;
    for(let i=0;i<3;i++)arc(c,9+(x-9)*i/3,y,3+i,8+i,0,TAU,'#ffd39b',1.3,-.15);
    path(c,[[8,y-2],[x-8,y-4],[x-5,y-8],[x+3,y-9],[x+9,y-4],[x+9,y+2],[x+4,y+6],[x-5,y+6],[x-9,y+3],[8,y+2]],'#ff6f4f',1.5,'#3a2432');
    for(let i=0;i<3;i++)path(c,[[x+i*3-4,y-6],[x+i*3-2,y-2]],'#ffcab4',.9);
  },
  uta(c,p){
    for(let i=0;i<3;i++){const pts=[];for(let j=0;j<=12;j++)pts.push([j*4+4,-30+i*3+Math.sin(j/3+p*TAU)*5]);path(c,pts,'#e7b7ed',.8);}
    note(c,12+p*38,-35+Math.sin(p*TAU)*6,3,'#ffe8a9');note(c,24+p*22,-40,2,'#e7acfa');
  },
  carrot(c,p,k){
    bolt(c,-17,-13,35,-22,p*6);bolt(c,12,-32,35*k,-12,p*9+3);
    if(p>.4)bolt(c,28,-34,16,16,p*7);
  },
  rocks(c,p,k){
    const x=p*19;path(c,[[x-9,-3],[x+19,-29],[x+12,-27],[x+44,-58],[x+37,-55],[x+64*k,-70],[x+32,-42],[x+37,-44],[x+10,-18]],'#c68aea',1.2,'#302138');
    path(c,[[x+12,-25],[x+27,-44],[x+23,-49],[x+32,-60]],'#ffe2ff',1);
  },
  yamato(c,p,k){
    for(let i=0;i<5;i++){const t=Math.max(0,Math.min(1,p*2-i*.22));if(t)shard(c,10+i*12,0,t*(15+(i%3)*9)*k,4+t,i*2,'#438eb8','#cefaff');}
    arc(c,16,-20,20+18*p,10+13*p,-1.6,.6,'#dcffff',2,-.5);
  }
};
function finisher(c,id,p,second){
  const sweep=Math.min(1,p*1.8), end=second?80:61;
  switch(id){
    case 'loki': {
      // The head falls before the line of fractured stones reaches the opponent.
      c.save();c.translate(16,-43);c.rotate(-1.3+sweep*1.8);
      path(c,[[0,0],[32,0]],'#8a603c',4);
      path(c,[[27,-11],[39,-14],[47,-8],[46,9],[34,12],[27,7]],'#ffda91',1.7,'#583934');
      path(c,[[32,-6],[40,0],[33,7],[37,0],[32,-6]],'#ffda91',1.4);c.restore();break;}
    case 'corazon':
      for(let i=0;i<6;i++){
        const angle=i*TAU/6+p*.25,r=25+sweep*15;
        arc(c,12+Math.cos(angle)*sweep*8,-32+Math.sin(angle)*sweep*8,r,r,angle+.1,angle+.8,'#e7f5ff',2);
      }break;
    case 'sabo': {
      const x=12+sweep*end,y=-43+Math.cos(p*TAU)*10;
      path(c,[[2,-22],[x-26,y-2],[x-24,y-11],[x-8,y-7],[x-13,y-20],[x+1,y-11],[x+10,y-13],[x+19,y-5],[x+7,y-5],[x+12,y+1],[x-1,y+5],[x-15,y+1]],'#ffb147',1.4,'#ef6125');
      path(c,[[x,y-8],[x+7,y-7],[x+2,y-5]],null,1,'#fff8bf');break;}
    case 'lucci-cp0':
      for(let i=0;i<4;i++){const q=(p*1.2+i*.21)%1;arc(c,16+end*q,-34,3+q*7,5+q*20,-1.6,1.6,'#ffc6a5',2.5-q);}
      break;
    case 'luffy-newworld':
      for(let i=0;i<4;i++){const q=(p+i*.23)%1,x=16+end*q;
        path(c,[[x-16,-26-i*4],[x-4,-30-i*4],[x,-39-i*4],[x+7,-37-i*4],[x+11,-31-i*4],[x+6,-26-i*4]],'#ff8757',1.2,'#432339');}break;
    case 'uta':
      for(let i=0;i<7;i++){const a=i*TAU/7+p*3;note(c,20+Math.cos(a)*(15+25*p),-35+Math.sin(a)*(10+19*p),2.7,i%2?'#ffd77f':'#ece1ff');}break;
    case 'carrot':
      arc(c,12,-52,14+8*p,14+8*p,-1.65,1.9,'#f1fcff',3);
      bolt(c,12,-55,18+end*sweep,25,p*13);break;
    case 'rocks':
      path(c,[[-12,-6],[16,-32],[9,-27],[29,-47],[26,-55],[end,-76],[39,-47],[43,-49],[14,-23]],'#d598ff',1.4,'#241b2f');
      path(c,[[5,-65],[25,-40],[21,-45],[43,-22],[end,-7]],'#eed1ff',1.8);break;
    case 'yamato':
      for(let i=0;i<6;i++){const a=i*TAU/6,x=32,y=-37,len=10+21*sweep;
        c.save();c.translate(x,y);c.rotate(a+p*.35);path(c,[[0,0],[len,0]],'#d8ffff',1.5);
        path(c,[[len*.76,-5],[len*.55,0],[len*.76,5]],'#84d9fa',1);c.restore();}
      break;
  }
}
function drawFighter(c,f,def) {
  const slot=f.move;
  if(!slot||!(slot.startsWith('special')||slot==='airSpecial'||slot.startsWith('ultimate')))return;
  const move=def?.moves?.[slot];if(!move?.durations)return;
  const durations=move.durations;
  const elapsed=durations.slice(0,f.frame).reduce((a,b)=>a+b,0)+(f.frameT||0);
  const total=durations.reduce((a,b)=>a+b,0);
  const p=Math.min(1,Math.max(0,(elapsed+1)/Math.max(1,total)));
  const superMove=slot.startsWith('ultimate'), k=superMove?1.24:1;
  c.save();
  try{
    c.translate(f.x/256,158-f.y/256);c.scale(f.facing,1);
    c.globalAlpha*=Math.min(.90,.4+p*2,(1-p)*3+.12);
    // Directional cuts and aerials retain a distinct line of action.
    if(slot==='specialU')c.rotate(-.36);
    else if(slot==='specialD')c.scale(1,.72);
    if(superMove){c.scale(1.12,1.08);arc(c,1,-2,13+25*p,3+5*p,0,TAU,colors[f.char],1);}
    styles[f.char](c,p,k,slot);
    if(superMove)finisher(c,f.char,p,slot==='ultimate2');
  }finally{c.restore();}
}
function paintImpact(c,impact,age) {
  const {id,x,y,facing}=impact, t=age/13, r=3+19*t;
  c.save();try{
    c.translate(x,y);c.scale(facing,1);c.globalAlpha*=1-t;
    if(id==='uta'){note(c,r*.5,-r,3,'#fff2a7');note(c,-r*.7,-r*.6,2.5,'#efacf9');}
    else if(id==='corazon'){arc(c,0,0,r,r,0,TAU,'#d5edf9',1.5);path(c,[[-r,0],[r,0]],'#fff',1);}
    else if(id==='carrot'){for(let i=0;i<3;i++){c.rotate(TAU/3);bolt(c,0,0,r+7,0,age*.4+i);}}
    else if(id==='yamato'||id==='loki'){for(let i=0;i<5;i++){c.rotate(TAU/5);shard(c,0,-r*.5,6,2,2,colors[id],'#fff4ce');}}
    else if(id==='sabo'){for(let i=0;i<6;i++){c.rotate(TAU/6);shard(c,0,-r*.7,7,3,4,'#ff7f35','#ffe9a6');}}
    else if(id==='luffy-newworld'){for(let i=0;i<2;i++)arc(c,0,0,r+i*3,r*.65+i,0,TAU,colors[id],2);}
    else{for(let i=-1;i<=1;i++)path(c,[[-r+i*4,r*.6],[2+i*4,-2],[r+i*4,-r*.8]],colors[id],2);}
  }finally{c.restore();}
}
export function installSignatureEffects(app,roster){
  const defs=new Map(roster.map(f=>[f.id,f])), seen=new WeakSet();
  function attach(scene){
    const view=scene?.view;
    if(!view?.vfx?.draw||!view.state?.fighters||seen.has(view))return;
    seen.add(view);const painted=createPaintedAttacks(view,defs);const impacts=[], oldDraw=view.vfx.draw,oldHandle=view.handle;
    // Only the sound of combat inside Rosinante's field is suppressed.
    // System controls, music, and sounds outside this scene retain their own volume.
    const play=view.play;
    if(typeof play==='function')view.play=function(...args){
      const hush=view.state.fighters.some(f=>f.char==='corazon'&&f.move==='specialB'
        && f.frame>=1&&f.frame<=3&&Math.abs(view.state.fighters[1-f.side].x-f.x)<84*256);
      if(!hush)return play.apply(this,args);
    };
    view.handle=function(events){
      for(const ev of events){
        if(ev.type!=='hit'||!(ev.damage>0))continue;
        const fighter=view.state.fighters[ev.attacker];
        if(!fighter||!styles[fighter.char])continue;
        const key=ev.move??fighter.move;
        if(typeof key!=='string')continue;
        impacts.push({slot:key,id:fighter.char,x:ev.x/256,y:158-ev.y/256,facing:fighter.facing,tick:view.state.tick});
        if(impacts.length>12)impacts.shift();
      }
      return oldHandle.call(this,events);
    };
    view.vfx.draw=function(c){
      oldDraw.call(this,c);
      for(const f of view.state.fighters){
        if(!styles[f.char])continue;
        // Directional specials retain the character's silence field, bolts, notes or weapon path.
        if(f.move && /special/i.test(f.move))drawFighter(c,f,defs.get(f.char));
        const drew=painted.fighter(c,f);
        if(!drew && f.move?.startsWith('ultimate'))drawFighter(c,f,defs.get(f.char));
      }
      painted.projectiles(c);
      for(let i=impacts.length-1;i>=0;i--){const age=view.state.tick-impacts[i].tick;
        if(age<0||age>=13)impacts.splice(i,1);else if(!painted.impact(c,impacts[i],age))paintImpact(c,impacts[i],age);}
    };
  }
  app.overlays.push({tick:attach,draw(){}});
  attach(app.current);
}

// Signature projectiles render their own flight and hit art. The stock expiry
// animation reuses the shooter's full-body motion strip for these projectiles.
export function installSignatureProjectileEnds(app, resolveProjectile) {
  const prepared = new WeakSet();
  function attach(scene) {
    const view = scene?.view;
    if (!view || typeof view.handle !== 'function' || prepared.has(view)) return;
    prepared.add(view);
    const handle = view.handle;
    view.handle = function(events, ...args) {
      const retained = events.filter(event => event.type !== 'shotEnd' || !resolveProjectile(event)?.signatureMotif);
      return handle.call(this, retained, ...args);
    };
  }
  app.overlays.push({tick:attach, draw(){}});
  attach(app.current);
}
