// Feed the original engine the same physical key transitions as a keyboard.
// Chord recognition, facing, charge times, move conditions and cancels stay in the game.
import { shortcut,commandKeys } from './dojo-controls.mjs';
export function bindIkemenTouch(panel, sendKey, signal, options={}) {
  const stick = panel.querySelector('[data-joystick]');
  const face = {light:['KeyU','U','普攻'], heavy:['KeyI','I','重擊'],
    special:['KeyO','O','招式'], ultimate:['KeyP','P','技能']};
  const pointers = new Map(), counts = new Map(), buttons = new Map();
  const pulses = new Set();
  const view = panel.ownerDocument.defaultView;
  panel.classList.add('opfa-controls');
  const extra=panel.querySelector('.throw');
  extra.hidden=!options.moves;
  if(options.moves){
    extra.classList.add('opfa-extra-key');
    extra.dataset.opfaInput='x';
    extra.dataset.caption='原作 X';
    extra.textContent='';
    extra.setAttribute('aria-label','原作 X，或從技能拖至此鍵施放方向技');
    buttons.set(extra,'KeyJ');
  }
  for (const [klass,[key,letter,caption]] of Object.entries(face)) {
    const b=panel.querySelector('.'+klass);
    b.dataset.caption=caption;
    b.dataset.opfaInput=({light:'a',heavy:'b',special:'c',ultimate:'skill'})[klass];
    b.textContent=options.moves ? '' : letter;
    b.setAttribute('aria-label',letter+' '+caption);
    buttons.set(b,key);
  }
  const bank=panel.querySelector('[data-ikemen-bank]');
  const start=panel.querySelector('[data-ikemen-start]');
  if (bank && start) {
    bank.parentElement.hidden=false;
    buttons.set(start,'Enter');
    if(options.moves){bank.textContent='原作鍵';bank.setAttribute('aria-label','切換原作 X、Y、Z 按鍵');}
    let alternate=false;
    bank.addEventListener('click',()=>{
      if ([...pointers.values()].some(p=>p.selecting)) return;
      alternate=!alternate;
      bank.setAttribute('aria-pressed',String(alternate));
      bank.textContent=options.moves?(alternate?'返回主鍵':'原作鍵'):(alternate?'切換 ABC':'切換 XYZ');
      start.hidden=!alternate;
      for (const [i,cls] of ['light','heavy','special'].entries()) {
        const button=panel.querySelector('.'+cls);
        const [code,letter,caption]=alternate
          ? ['Key'+'JKL'[i], 'JKL'[i], 'XYZ'[i]]
          : face[cls];
        buttons.set(button,code);
        button.dataset.caption=caption;
        button.textContent=options.moves ? '' : letter;
        button.setAttribute('aria-label',letter+' '+caption);
      }
    },{signal});
  }
  // Ikemen polls keyboard state once per rendered frame. A quick tap can otherwise
  // place both edges in the same poll and look identical to no input at all.
  const edgeQueues = new Map();
  const emitted = new Set();
  // While a named move is being sent, the selected native chord owns these
  // inputs. Keep recording physical touches so a held stick resumes afterwards.
  const commandInputs=new Set(['KeyA','KeyD','KeyW','KeyS','KeyU','KeyI','KeyO','KeyJ','KeyK','KeyL','KeyP']);
  let gesturePulse=null;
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
    if ((!before || !after) && !(gesturePulse && commandInputs.has(key)))queue(key, after > 0);
  }
  function endGesturePulse(restore){
    if(!gesturePulse)return;
    view.cancelAnimationFrame(gesturePulse.frame);
    for(const key of commandInputs)if(emitted.has(key))emit(key,false);
    gesturePulse=null;
    if(restore)for(const key of commandInputs)if(counts.has(key))queue(key,true);
  }
  function sendCommand(slot){
    endGesturePulse(false);
    for(const key of commandInputs){
      edgeQueues.delete(key);
      if(emitted.has(key))emit(key,false);
    }
    const p={frame:0};
    gesturePulse=p;
    // The original decoder snapshots the direction when P first becomes
    // active. Let it poll the stick before the chord, even with a slow GPU.
    function afterPolls(callback,minimumMs){
      const since=view.performance.now();
      let polls=0;
      function tick(now){
        if(++polls>=2 && now-since>=minimumMs)callback();
        else p.frame=view.requestAnimationFrame(tick);
      }
      p.frame=view.requestAnimationFrame(tick);
    }
    afterPolls(()=>{
      const keys=commandKeys(slot,options.facing()),modifier=keys.indexOf('KeyP');
      for(const key of keys.slice(0,modifier))emit(key,true);
      afterPolls(()=>{
        for(const key of keys.slice(modifier))emit(key,true);
        afterPolls(()=>{
          for(const key of keys.slice(modifier))emit(key,false);
          afterPolls(()=>endGesturePulse(true),0);
        },160);
      },50);
    },0);
  }
  function keys(contact, next) {
    for (const key of contact.keys) if (!next.includes(key)) change(key,-1);
    for (const key of next) if (!contact.keys.includes(key)) change(key,1);
    contact.keys=next;
  }
  function updateStickKeys(p,direction) {
    keys(p,direction);
    for (const contact of pointers.values()) if (contact.selecting) {
      contact.direction = [...direction]; preview(contact,contact.hover);
    }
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
    if(el && buttons.has(el))return el;
    if(!options.moves)return null;
    let closest=null, best=12;
    for(const button of buttons.keys()){
      if(!button.dataset.opfaInput || button.hidden)continue;
      const r=button.getBoundingClientRect();
      const dist=Math.hypot(Math.max(r.left-e.clientX,0,e.clientX-r.right),Math.max(r.top-e.clientY,0,e.clientY-r.bottom));
      if(dist<best){best=dist;closest=button;}
    }
    return closest;
  }
  function choice(target,held,direction) {
    if(!options.moves || !target || buttons.get(target)==='KeyP')return null;
    return shortcut(options.moves,target===extra?'extra':buttons.get(target),Array.from(held,b=>buttons.get(b)),direction,options.facing());
  }
  function preview(p, target) {
    if(options.moves){
      for(const button of buttons.keys()){
        if(!button.dataset.opfaInput)continue;
        const mapped=choice(button,p.held.values(),p.direction);
        if(mapped)button.dataset.preview=mapped.name;else delete button.dataset.preview;
      }
      const name=choice(target,p.held.values(),p.direction)?.name;
      options.hint(target===p.target?'拖至攻擊鍵，放開出招':target?(name?'放開・'+name:'放開送出原作指令'):'移回按鍵出招，放開此處取消');
    }
    p.hover?.classList.remove('gesture-target');
    p.hover=target;
    target?.classList.add('gesture-target');
  }
  function cast(target, held, direction) {
    if (!target || options.moves && buttons.get(target)==='KeyP') return;
    const chosen=choice(target,held,direction);
    if (chosen) {sendCommand(chosen.slot);return;}
    if (target===extra && !options.moves) return;
    const chord=new Set([...direction,'KeyP']);
    for (const button of [...held,target]) if(button!==extra) chord.add(buttons.get(button));
    const pulse={keys:[]};
    pulses.add(pulse);
    // Both keyboard edges must be visible in the same input poll.
    keys(pulse,[...chord]);
    pulse.timer=view.setTimeout(()=>{
      keys(pulse,[]);
      pulses.delete(pulse);
    },140);
  }
  function end(id) {
    const p=pointers.get(id);
    if (!p) return;
    if (p.modifier) p.modifier.held.delete(id);
    if (p.selecting) {
      p.hover?.classList.remove('gesture-target'); panel.classList.remove('aiming');
      for(const button of buttons.keys())delete button.dataset.preview;
      options.hint?.('');
    }
    keys(p,[]);pointers.delete(id);
    if (![...pointers.values()].some(other=>other.target===p.target)) p.target.classList.remove('pressed');
    if (p.target===stick) stick.firstElementChild.style.transform='';
  }
  function releaseAll() {
    endGesturePulse(false);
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
    if (p?.selecting) cast(targetAt(e),[...p.held.values()],p.direction);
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
        panel.classList.add('aiming');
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
