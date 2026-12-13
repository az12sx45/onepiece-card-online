// The command deck lists this fighter's installed easy-input slots. The native
// game still decides whether the command is legal in the current state.
export function bindCommandDeck(panel,moves,cast,signal) {
  const trigger=panel.querySelector('.throw');
  const deck=panel.querySelector('.opfa-command-list');
  const grid=deck.querySelector('.command-choices');
  const counter=deck.querySelector('output');
  const prev=deck.querySelector('[data-page="-1"]');
  const next=deck.querySelector('[data-page="1"]');
  const doc=panel.ownerDocument, view=doc.defaultView;
  const perPage=6;
  let page=0, origin=null, hovered=null, pressed=null;
  let lastPointer=0;
  trigger.hidden=false;
  trigger.classList.add('move-menu-key');
  trigger.textContent='招式盤';
  trigger.setAttribute('aria-label','開啟本角色招式盤');
  trigger.setAttribute('aria-expanded','false');
  const listen=(node,type,fn,extra={})=>node.addEventListener(type,fn,{...extra,signal});
  function highlight(button){
    hovered?.classList.remove('move-aim');
    hovered=button;
    hovered?.classList.add('move-aim');
  }
  function draw(){
    grid.replaceChildren();
    for(const [slot,name] of moves.slice(page*perPage,(page+1)*perPage)){
      const button=doc.createElement('button');
      button.type='button';button.dataset.slot=String(slot);button.textContent=name;
      grid.append(button);
    }
    const pages=Math.ceil(moves.length/perPage);
    counter.textContent=(page+1)+' / '+pages;
    prev.disabled=page===0;next.disabled=page+1===pages;
  }
  function open(){
    if(!deck.hidden)return;
    draw();deck.hidden=false;trigger.setAttribute('aria-expanded','true');
  }
  function close(){
    origin=null;pressed=null;highlight(null);deck.hidden=true;
    trigger.setAttribute('aria-expanded','false');
  }
  function choose(button){
    if(!button || !grid.contains(button))return;
    const row=moves.find(([slot])=>slot===Number(button.dataset.slot));
    close();if(row)cast(row);
  }
  function under(e){
    const target=doc.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]');
    return target && grid.contains(target)?target:null;
  }
  listen(trigger,'pointerdown',e=>{
    if(e.button!==0 || origin)return;
    lastPointer=Date.now();
    e.preventDefault();
    if(!deck.hidden){close();return;}
    open();origin={id:e.pointerId,x:e.clientX,y:e.clientY};
    try{trigger.setPointerCapture(e.pointerId);}catch{}
  });
  listen(view,'pointermove',e=>{
    if(origin?.id===e.pointerId)highlight(under(e));
  });
  listen(view,'pointerup',e=>{
    if(origin?.id!==e.pointerId)return;
    const moved=Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>8;
    origin=null;highlight(null);lastPointer=Date.now();
    if(!moved)return;
    const destination=under(e);
    if(destination)choose(destination);else close();
  });
  // Keyboard/assistive activation generates a click without a pointer gesture.
  listen(trigger,'click',e=>{if(e.detail===0 && Date.now()-lastPointer>500){if(deck.hidden)open();else close();}});
  function activate(button){
    if(!button || button.disabled || deck.hidden)return;
    if(button.hasAttribute('data-slot'))choose(button);
    else if(button.hasAttribute('data-page')){page+=Number(button.dataset.page);draw();}
    else close();
  }
  // WebKit can deliver a compatibility click to the button newly displayed
  // beneath the thumb. A menu choice needs its own press and release.
  listen(deck,'pointerdown',e=>{
    if(e.button!==0)return;
    lastPointer=Date.now();pressed={id:e.pointerId,button:e.target.closest('button')};
  });
  listen(deck,'pointerup',e=>{
    if(pressed?.id!==e.pointerId)return;
    const button=pressed.button;pressed=null;lastPointer=Date.now();
    if(button && doc.elementFromPoint(e.clientX,e.clientY)?.closest('button')===button)activate(button);
  });
  listen(deck,'click',e=>{
    if(e.detail===0 && Date.now()-lastPointer>500)activate(e.target.closest('button'));
  });
  listen(doc,'pointerdown',e=>{
    if(deck.hidden || deck.contains(e.target) || trigger.contains(e.target))return;
    if(!panel.contains(e.target) && e.target.closest?.('.player-controls'))return;
    if(!e.target.closest?.('[data-joystick]'))close();
  },{capture:true});
  listen(view,'keydown',e=>{
    if(!deck.hidden && e.code==='Escape'){close();e.preventDefault();e.stopImmediatePropagation();}
  },{capture:true});
  listen(view,'pointercancel',e=>{if(origin?.id===e.pointerId || pressed?.id===e.pointerId)close();});
  listen(trigger,'lostpointercapture',e=>{if(origin?.id===e.pointerId)close();});
  listen(view,'blur',close);listen(view,'orientationchange',close);
  listen(view,'po-fighting-release-inputs',close);
  listen(doc,'visibilitychange',()=>{if(doc.hidden)close();});
  signal.addEventListener('abort',close,{once:true});
}
