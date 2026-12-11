// Feed the original engine the same physical key transitions as a keyboard.
// Chord recognition, facing, charge times, move conditions and cancels stay in the game.
export function bindIkemenTouch(panel, sendKey, signal) {
  const stick = panel.querySelector('[data-joystick]');
  const face = {light:['KeyU','U','普攻'], heavy:['KeyI','I','重擊'],
    special:['KeyO','O','招式'], ultimate:['KeyP','P','技能']};
  const pointers = new Map(), counts = new Map(), buttons = new Map();
  const pulses = new Set();
  const view = panel.ownerDocument.defaultView;
  panel.classList.add('opfa-controls');
  panel.querySelector('.throw').hidden = true;
  for (const [klass,[key,letter,caption]] of Object.entries(face)) {
    const b=panel.querySelector('.'+klass);
    b.dataset.caption=caption;
    b.dataset.opfaInput=({light:'a',heavy:'b',special:'c',ultimate:'skill'})[klass];
    b.textContent=letter;
    b.setAttribute('aria-label',letter+' '+caption);
    buttons.set(b,key);
  }
  const bank=panel.querySelector('[data-ikemen-bank]');
  const start=panel.querySelector('[data-ikemen-start]');
  if (bank && start) {
    bank.parentElement.hidden=false;
    buttons.set(start,'Enter');
    let alternate=false;
    bank.addEventListener('click',()=>{
      if ([...pointers.values()].some(p=>p.selecting)) return;
      alternate=!alternate;
      bank.setAttribute('aria-pressed',String(alternate));
      bank.textContent=alternate?'切換 ABC':'切換 XYZ';
      start.hidden=!alternate;
      for (const [i,cls] of ['light','heavy','special'].entries()) {
        const button=panel.querySelector('.'+cls);
        const [code,letter,caption]=alternate
          ? ['Key'+'JKL'[i], 'JKL'[i], 'XYZ'[i]]
          : face[cls];
        buttons.set(button,code);
        button.dataset.caption=caption;
        button.textContent=letter;
        button.setAttribute('aria-label',letter+' '+caption);
      }
    },{signal});
  }
  // Ikemen polls keyboard state once per rendered frame. A quick tap can otherwise
  // place both edges in the same poll and look identical to no input at all.
  const edgeQueues = new Map();
  const emitted = new Set();
  let frame = null;
  function emit(key, down) {
    if (down) emitted.add(key);
    else emitted.delete(key);
    sendKey(key, down);
  }
  function drain() {
    frame = null;
    for (const [key, edges] of edgeQueues) {
      if (edges.length) emit(key, edges.shift());
      else edgeQueues.delete(key);
    }
    if (edgeQueues.size) frame = view.requestAnimationFrame(drain);
  }
  function queue(key, down) {
    if (edgeQueues.has(key)) {
      edgeQueues.get(key).push(down);
    } else {
      edgeQueues.set(key, []);
      emit(key, down);
    }
    if (frame === null) frame = view.requestAnimationFrame(drain);
  }
  function change(key, delta) {
    const before=counts.get(key)||0, after=before+delta;
    if (after) counts.set(key,after);
    else counts.delete(key);
    if (!before || !after) queue(key, after > 0);
  }
  function keys(contact, next) {
    for (const key of contact.keys) if (!next.includes(key)) change(key,-1);
    for (const key of next) if (!contact.keys.includes(key)) change(key,1);
    contact.keys=next;
  }
  function updateStickKeys(p,direction) {
    keys(p,direction);
    for (const contact of pointers.values()) if (contact.selecting) contact.direction = [...direction];
  }
  function move(e) {
    const p=pointers.get(e.pointerId);
    if (!p) return;
    if (p.target===stick) {
      const r=stick.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width*2-1, y=(e.clientY-r.top)/r.height*2-1;
      const length=Math.hypot(x,y), factor=36/Math.max(1,length);
      stick.firstElementChild.style.transform='translate('+x*factor+'%,'+y*factor+'%)';
      if (length < .24) {updateStickKeys(p,[]);return;}
      const octant=(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8;
      updateStickKeys(p,[['KeyD'],['KeyD','KeyS'],['KeyS'],['KeyS','KeyA'],['KeyA'],['KeyA','KeyW'],['KeyW'],['KeyW','KeyD']][octant]);
    } else if (p.selecting) preview(p, targetAt(e));
  }
  function targetAt(e) {
    const el=panel.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest('[data-opfa-input]');
    return buttons.has(el) ? el : null;
  }
  function preview(p, target) {
    if (p.hover===target) return;
    p.hover?.classList.remove('gesture-target');
    p.hover=target;
    target?.classList.add('gesture-target');
  }
  function cast(target, held, direction) {
    if (!target) return;
    const chord=new Set([...direction,'KeyP']);
    for (const button of [...held,target]) chord.add(buttons.get(button));
    const pulse={keys:[]};
    pulses.add(pulse);
    // Both keyboard edges must be visible in the same input poll.
    keys(pulse,[...chord]);
    pulse.timer=view.setTimeout(()=>{
      keys(pulse,[]);
      pulses.delete(pulse);
    },100);
  }
  function end(id) {
    const p=pointers.get(id);
    if (!p) return;
    if (p.modifier) p.modifier.held.delete(id);
    if (p.selecting) preview(p,null);
    keys(p,[]);pointers.delete(id);
    if (![...pointers.values()].some(other=>other.target===p.target)) p.target.classList.remove('pressed');
    if (p.target===stick) stick.firstElementChild.style.transform='';
  }
  function releaseAll() {
    for (const id of [...pointers.keys()]) end(id);
    for (const pulse of pulses) {
      view.clearTimeout(pulse.timer);
      keys(pulse,[]);
    }
    pulses.clear();
    if (frame !== null) view.cancelAnimationFrame(frame);
    frame = null;
    edgeQueues.clear();
    for (const key of emitted) emit(key, false);
  }
  function lift(e) {
    const p=pointers.get(e.pointerId);
    if (p?.selecting) cast(targetAt(e),p.held.values(),p.direction);
    end(e.pointerId);
  }
  for (const el of [stick,...buttons.keys()]) {
    el.addEventListener('pointerdown',e=>{
      if (e.button!==0 || pointers.has(e.pointerId) || el===stick && [...pointers.values()].some(p=>p.target===stick)) return;
      e.preventDefault();
      try {el.setPointerCapture(e.pointerId);} catch { /* Window handlers finish the gesture. */ }
      const p={target:el,keys:[]};pointers.set(e.pointerId,p);el.classList.add('pressed');
      if(el===stick) move(e);
      else if (buttons.get(el)==='KeyP') {
        if ([...pointers.values()].some(other=>other!==p && other.selecting)) {end(e.pointerId);return;}
        p.selecting=true;
        p.direction = [...([...pointers.values()].find(contact=>contact.target===stick)?.keys || [])];
        p.held=new Map();
        preview(p,el);
      } else {
        const modifier=[...pointers.values()].find(other=>other.selecting);
        if (modifier && el!==start) {p.modifier=modifier;modifier.held.set(e.pointerId,el);}
        else keys(p,[buttons.get(el)]);
      }
    },{signal});
    el.addEventListener('pointermove',move,{signal});
    el.addEventListener('pointerup',lift,{signal});
    for(const event of ['pointercancel','lostpointercapture'])
      el.addEventListener(event,e=>end(e.pointerId),{signal});
  }
  view.addEventListener('pointerup',lift,{signal});
  view.addEventListener('pointercancel',e=>end(e.pointerId),{signal});
  view.addEventListener('blur',releaseAll,{signal});
  panel.ownerDocument.addEventListener('visibilitychange',()=>{if(panel.ownerDocument.hidden)releaseAll();},{signal});
  view.addEventListener('orientationchange',releaseAll,{signal});
  view.addEventListener('po-fighting-release-inputs',releaseAll,{signal});
  signal.addEventListener('abort',releaseAll,{once:true});
}
