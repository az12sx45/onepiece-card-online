// Ikemen submits original stage layers and sprites to an offscreen WebGL surface,
// followed by a full-screen presentation pass. Adjust the draw projection only;
// the fight camera, collision coordinates and synchronized state stay in Ikemen.
export function installStagePanorama(canvas,signal,hudOffsets=[0,0]) {
  const original=canvas.getContext;
  // The engine loads fight.def once per bout. If a player rotates mid-bout,
  // keep both HUD anchors inside the visible frame until the next layout load.
  if(hudOffsets.some(Boolean)){
    const minAspect=4/3*(1+Math.max(...hudOffsets)/640);
    canvas.style.maxHeight=(100/minAspect)+'vw';
    canvas.style.marginBlock='auto';
  }
  let release=()=>{};
  canvas.getContext=function(kind,...args){
    const gl=original.call(this,kind,...args);
    if(!gl || kind!=='webgl2')return gl;
    canvas.getContext=original;
    const targets=new WeakSet(), scratch=new Float32Array(16), originals=new Map();
    let worldWidth=0,worldHeight=0,ratio=1,offscreen=false;
    let gameAspect=4/3;
    const lastViewport=[0,0,0,0];
    function resize(){
      const rect=canvas.getBoundingClientRect();
      if(!rect.height || !worldHeight)return;
      ratio=Math.min(1,gameAspect/(rect.width/rect.height));
      canvas.style.objectFit=ratio<1?'fill':'contain';
    }
    function hook(name,wrap) {
      const method=gl[name];originals.set(name,method);gl[name]=wrap(method.bind(gl));
    }
    hook('getUniformLocation',get=>(program,name)=>{
      const location=get(program,name);
      if(name==='projection' && location)targets.add(location);
      return location;
    });
    hook('viewport',set=>(x,y,w,h)=>{
      lastViewport[0]=x;lastViewport[1]=y;lastViewport[2]=w;lastViewport[3]=h;
      if(offscreen && x===0 && y===0 && w>0 && h>0 && (w!==worldWidth||h!==worldHeight)){
        worldWidth=w;worldHeight=h;resize();
      }
      set(x,y,w,h);
    });
    hook('bindFramebuffer',bind=>(target,frame)=>{
      bind(target,frame);
      if(target!==gl.FRAMEBUFFER && target!==gl.DRAW_FRAMEBUFFER)return;
      offscreen=!!frame;
      if(!offscreen) {
        const [x,y,w,h]=lastViewport;
        if(w>0 && h>0 && Math.abs(w+2*x-gl.drawingBufferWidth)<=1 && Math.abs(h+2*y-gl.drawingBufferHeight)<=1 && gameAspect!==w/h){
          gameAspect=w/h;resize();
        }
        if(ratio<1)originals.get('viewport').call(gl,0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      }
    });
    hook('uniformMatrix4fv',set=>(location,transpose,values)=>{
      if(!offscreen || ratio>=1 || !targets.has(location) || values.length!==16)return set(location,transpose,values);
      scratch.set(values);
      for(let i=0;i<16;i+=4)scratch[i]*=ratio;
      return set(location,transpose,scratch);
    });
    hook('scissor',set=>(x,y,w,h)=>{
      if(!offscreen || ratio>=1 || w<=0)return set(x,y,w,h);
      const center=worldWidth/2;
      // The scene's full-width clip exposes the additional scenery. Narrow
      // clips such as health and power fills stay aligned with their sprites.
      if(x<=0 && x+w>=worldWidth)return set(0,y,worldWidth,h);
      const left=Math.round(center+(x-center)*ratio);
      const right=Math.round(center+(x+w-center)*ratio);
      return set(left,y,Math.max(0,right-left),h);
    });
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    release=()=>{observer.disconnect();for(const [name,method] of originals)gl[name]=method;canvas.style.removeProperty('object-fit');};
    return gl;
  };
  signal.addEventListener('abort',()=>{
    canvas.getContext=original;release();
    if(hudOffsets.some(Boolean)){
      canvas.style.removeProperty('max-height');
      canvas.style.removeProperty('margin-block');
    }
  },{once:true});
}
