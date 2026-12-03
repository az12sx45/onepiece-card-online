const turn=Math.PI*2;
function path(c,cmds,fill,stroke,width=1){
  const p=new Path2D(cmds);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
}
function oval(c,x,y,rx,ry,fill,stroke,width=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,turn);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function at(c,x,y,angle,scale,fn){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);fn();c.restore();
}
function slash(c,len,rise,color){
  path(c,'M0 0 Q'+(len*.43)+' '+(rise*.12)+' '+len+' '+rise+' Q'+(len*.49)+' '+(rise*.69)+' 0 0Z',color,'#fffbec',.7);
}
function crystal(c,x,y,r){
  at(c,x,y,-.3,r,()=>{
    path(c,'M0 -11L6 -4 4 5 -2 8 -6 2 -5 -6Z','#3899be','#e2ffff');
    path(c,'M0 -11L1 1 6 -4 M1 1L-2 8 M1 1L-5 -6',null,'#c8ffff');
    path(c,'M0 -11L-5 -6 1 1Z','#f2ffff');
  });
}
function flame(c,x,y,s,angle=0){
  at(c,x,y,angle,s,()=>{
    path(c,'M-14 4Q-3 -1 -6 -10Q-1 -5 0 -19Q5 -15 7 -4Q12 -5 12 -12Q21 5 9 9Q1 15 -14 4Z','#ef4b1e','#ff992e');
    path(c,'M-4 6Q4 2 3 -6Q7 -2 8 -8Q12 5 6 7Z','#ffe783');
  });
}
function flash(c,x,y,r,col){
  at(c,x,y,.17,r,()=>path(c,'M-1 -9L2 -2 8 -3 3 1 5 7 0 3 -5 8 -3 1 -9 -1 -2 -2Z',col,'#fff7cc',.55));
}
function wave(c,x,y,r,color){
  oval(c,x,y,Math.max(1,r*.34),Math.max(1,r),null,color,2);
  oval(c,x+2,y,Math.max(.8,r*.23),Math.max(1,r*.89),null,'#e6ffff',.8);
}
function bolt(c,x,y,dx,dy,phase){
  let p='M'+x+' '+y;
  for(let i=1;i<=6;i++){const t=i/6;p+=' L'+(x+t*dx+Math.sin(i*4+phase)*4)+' '+(y+t*dy+Math.cos(i*6+phase)*4);}
  path(c,p,null,'#7067f7',4);path(c,p,null,'#d8ffff',1.4);
}
const shapes={
  shark(c,t){at(c,12+26*t,-1,-.08,1,()=>{
    path(c,'M-40 9Q-15 -8 4 -9L-5 -21 17 -10 43 -3 59 1 42 5 28 6 38 13 11 7Q-10 17 -40 9Z','#3678a1','#b3f3ff',1.2);
    for(let i=0;i<6;i++)path(c,'M'+(12+i*5)+' 4l3 5 2 -5Z','#f9ffff');
    path(c,'M-33 17Q-3 4 18 14M-29 -13Q-4 -17 7 -14',null,'#7ee7ed',2);
  });},
  diamond(c,t){for(let i=0;i<9;i++){let a=i*.69+t*.4;crystal(c,8+Math.cos(a)*(12+18*t),Math.sin(a)*(9+16*t),.55+(i%3)*.21);}flash(c,18,-6,1.1,'#d2ffff');},
  fleet(c,t){at(c,0,0,.42,1,()=>{path(c,'M-16 -5L-32 -9 -24 -3 -38 1 -17 3Z','#ff9c42');path(c,'M-13 -6Q4 -9 13 0Q5 8 -13 6Z','#6a665d','#ffcc80');path(c,'M-8 -6L-8 6 M-4 -6L-4 6',null,'#f4d392',1.5);});},
  dial(c,t){const x=6+20*t;oval(c,0,0,9,8,'#e6d2a2','#7b5a46');path(c,'M-6 3Q-8 -9 2 -6Q9 -1 2 3Q-2 6 -3 0Q-2 -3 1 -1',null,'#8d705c',1.2);for(let i=0;i<3;i++)wave(c,x+i*12,0,7+i*4+t*10,'#78c7d5');},
  rainblade(c,t){for(let i=0;i<8;i++){const x=(i*13+t*15)%65;path(c,'M'+x+' -25l-5 11',null,'#8cbfdb',.9);}at(c,0,10,-.28,1,()=>slash(c,68,-29,'#b4e9f3'));at(c,8,-15,.3,1,()=>slash(c,51,21,'#6d9ace'));},
  elbow(c,t){for(let i=0;i<4;i++){const r=6+i*3+6*t;at(c,5+i*7,-i,0,1,()=>path(c,'M0 '+(-r)+'L'+r+' -2 '+(r-1)+' 5 0 '+r,null,i%2?'#fff5ab':'#e78b35',2.4));}flash(c,28+t*12,0,1.1,'#fac266');},
  urchin(c,t){for(let i=0;i<21;i++){const a=i*turn/21+.15;at(c,0,1,a,1,()=>{const len=18+(i%4)*4+8*t;path(c,'M2 -3L'+len+' 0 2 3Z',i%2?'#903852':'#d45771','#ffd4cc',.8);});}},
  auger(c,t){for(let i=0;i<4;i++){const x=i*12,p=(i+t)*3,r=17-i*2;path(c,'M'+x+' '+(-r)+'Q'+(x+21)+' '+(Math.sin(p)*9)+' '+(x+7)+' '+r+'Q'+(x+12)+' 0 '+x+' '+(-r),'#566579','#e0edf0',1.1);}slash(c,61,-2,'#c7d8e4');},
  fang(c,t){for(let row=0;row<2;row++)for(let i=0;i<5;i++){const x=4+i*3+row*10,y=-14+row*19+i*1.8;at(c,x,y,(i-2)*.075,.8,()=>slash(c,29+13*t+(i%2)*7,-5,'#ffb48d'));}},
  airblade(c,t){at(c,0,0,-.25,1,()=>{path(c,'M-11 -21Q20 -8 14 7Q6 20 -13 25Q4 9 -1 -1Q-3 -13 -11 -21Z','#8bd3b0','#ebfff1',1.5);path(c,'M-15 -14Q7 -2 -7 16',null,'#bdf2d4',2);});},
  fencer(c,t){path(c,'M-16 3L73 -4 6 5Z','#d3f9ff','#fff6bf',.7);for(let i=0;i<3;i++){const x=13+i*16,y=-4-Math.sin(t*3+i)*7;oval(c,x,y,3.5,1.9,'#9adde4');path(c,'M'+(x+3)+' '+y+'v-10l4 2',null,'#b3f7ee',1.5);}},
  bloom(c,t){for(let i=0;i<5;i++){at(c,(i-2)*5,24,-.6+i*.29,.75+t*.18,()=>{
    path(c,'M-5 0Q-2 -10 -5 -19L-10 -27Q-10 -31 -7 -28L-4 -24 -6 -37Q-4 -40 -2 -34L0 -27 0 -40Q2 -43 3 -37L4 -28 6 -37Q9 -39 8 -33L7 -23 10 -29Q13 -30 12 -26L7 -13 6 0Z','#edb2ad','#92646e',.9);
  });}for(let i=0;i<5;i++)oval(c,Math.sin(i*8+t*5)*22,-18+i*3,2.8,1.2,'#ffcbd7');},
  aircannon(c,t){for(let i=0;i<4;i++)wave(c,-17+i*8,0,9+i*2+3*t,'#9ad8df');path(c,'M-32 -5Q-15 -8 5 -2M-31 6Q-9 8 15 3',null,'#e7fffc',1.1);},
  bomb(c,t){oval(c,0,1,12,12,'#322f4e','#a6a0cb',1.4);path(c,'M0 -10Q4 -20 10 -14L13 -17',null,'#c99875',1.5);flash(c,14,-17,.55+.22*t,'#ffc65b');oval(c,0,-1,5,4,'#f0e2c6');oval(c,-2,-1,1,1,'#3c3343');oval(c,2,-1,1,1,'#3c3343');path(c,'M-2 3L2 3 M-5 7L5 4M-5 4L5 7',null,'#ede0c3',1.2);},
  cannonballs(c,t){path(c,'M-26 -10Q-16 -6 -6 -5 M-22 4L-10 4',null,'#d5d6ce',1.3);oval(c,0,0,8,8,'#30394a','#9fadc1',1.4);oval(c,-2,-3,3,1.6,'#c7d4e3');},
  ballet(c,t){for(let i=0;i<5;i++){at(c,7+i*6,-4-i*3,-.15-i*.23+t*.25,.72,()=>{path(c,'M0 0Q4 -12 20 -16Q18 -3 0 0Z','#f4c5d9','#fff1ed');path(c,'M0 0L16 -13',null,'#c17d9e');});}at(c,4,13,-.31,1,()=>slash(c,44,-24,'#f0b3cd'));},
  ghost(c,t){at(c,0,Math.sin(t*turn)*2,0,1,()=>{path(c,'M-25 10Q-15 11 -16 -1Q-17 -17 -1 -18Q11 -19 15 -7Q18 -8 21 -14Q27 -15 24 -6Q23 1 18 4Q17 17 6 17Q-1 20 -9 13Q-17 18 -25 10Z','#ffeaf2','#d28fb4',1.4);oval(c,4,-6,2.2,4,'#453c55');oval(c,12,-5,1.6,3.2,'#453c55');oval(c,7,4,3,4.5,'#77506e');});},
  wax(c,t){path(c,'M-17 23Q-21 18 -11 15L-9 -16Q-7 -24 2 -23Q11 -22 11 -14L13 13Q25 22 13 23Z','#f3ddbc','#b58b87',1.4);for(let i=0;i<3;i++)path(c,'M-8 '+(-11+i*9)+'q7 5 18 -2',null,'#cfa89a',2);path(c,'M-9 -15q3 -7 6 -1t6 -1q3 1 7 -3',null,'#fff4d9',3);flame(c,1,-28,.42+.06*t);},
  crossfire(c,t){for(let i=0;i<4;i++)at(c,0,0,i*Math.PI/2,1,()=>{flame(c,0,-11,.72+t*.13);});flash(c,0,0,1,'#fff7b0');},
  catclaw(c,t){for(let i=0;i<4;i++){at(c,4+i*5,-17+i*6,.2+t*.2,1,()=>slash(c,57,-13-i,'#91c3ce'));}at(c,18,-11,.7,1,()=>slash(c,35,9,'#e4f0ec'));},
  shadow(c,t){path(c,'M-8 12Q8 0 32 -3L25 -13 40 -8 57 -22 50 -9 83 -22 57 -2 63 1 45 2 32 9 31 4Q12 7 -8 12Z','#36243f','#ac81bf',1.4);path(c,'M3 14Q35 4 61 -9',null,'#7d568d',1.3);},
  comet(c,t){path(c,'M-35 -6L-13 -2 -21 -11 0 -4 9 -7 18 -12 13 -3 4 0 16 4 21 11 8 7 -4 4 -20 10 -14 4 -35 6Z','#d48441','#ffdf8e',1.3);path(c,'M-15 0L6 0',null,'#fff4c8',2.2);},
  thunder(c,t){oval(c,0,0,19,19,'#302846','#9e9aef',1.7);oval(c,-3,-1,13.5,13.5,'#463965');for(let i=0;i<3;i++){const a=i*turn/3+t*2;bolt(c,Math.cos(a)*5,Math.sin(a)*5,Math.cos(a)*19,Math.sin(a)*19,a+t*4);} },
  rifle(c,t){const length=39+42*t;path(c,'M-2 -3L'+length+' -4v8L-2 4Z','#d39b77','#773e43',1.1);for(let i=3;i<length-6;i+=9)path(c,'M'+i+' -3q8 3 4 7',null,'#9d634e',1.2);at(c,length,0,-.12,1,()=>{path(c,'M-8 -5L-4 -9 8 -9 13 -4 11 5 4 8 -7 6Z','#e9af8a','#6d4040',1.5);path(c,'M0 -8l2 5m3 -5 2 5',null,'#9a654e');});},
  swords(c,t){for(let i=0;i<3;i++)at(c,18+i*8,-i*4,(i-1)*.45-t*.28,1,()=>{slash(c,49,-18+i*10,['#b5ecd5','#d8cff8','#fff0c1'][i]);});},
  banquet(c,t){for(let i=0;i<5;i++)at(c,7+i*7,11-i*6,-.1-i*.14,1,()=>{path(c,'M-12 0L5 -4 12 -4 17 -1 16 3 2 4 -11 3Z',i%2?'#53404c':'#43373f','#e6cd9c',.8);path(c,'M-24 2l12 -1',null,'#dfad6a');});},
  staff(c,t){at(c,22,-1,-.6+t*1.5,1,()=>{path(c,'M-30 -2H34v4H-30Z','#ac7842','#f1cf8f',1);path(c,'M-27 -2v4m57 -4v4',null,'#f9ecb1',2);flash(c,34,0,.65,'#f9ca5d');});},
  hammer(c,t){at(c,19,-4,-.95+1.9*t,1,()=>{path(c,'M-25 -2H13v4H-25Z','#995b38','#edc08b');path(c,'M7 -13L11 -17H27l4 4v25l-4 4H11l-4 -4Z','#d69b35','#fff0ae',1.5);path(c,'M12 -14v26m14 -26v26',null,'#ffe6a0',2);});}
};
export function drawSignature(c,motif,x,y,facing,progress,layer){
  const shape=shapes[motif];if(!shape)return;
  const t=Math.min(1,Math.max(0,progress));
  c.save();c.translate(x,y);c.scale(facing,1);c.lineJoin='round';c.lineCap='round';
  if(layer==='cast'){const swell=Math.sin(Math.PI*t);
    c.globalAlpha*=Math.min(1,.3+2*swell);
    c.scale(.55+.45*swell,.55+.45*swell);
  }else if(layer==='impact'){c.globalAlpha*=1-t;c.scale(.45+.55*t,.45+.55*t);}
  shape(c,t);c.restore();
}

