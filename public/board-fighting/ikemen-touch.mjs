// Feed the original engine the same physical key transitions as a keyboard.
// Chord recognition, facing, charge times, move conditions and cancels stay in the game.
import { shortcut,commandKeys } from './dojo-controls.mjs';
// Distinct silhouettes and motion trails, rendered locally at control size.
const glyphs={
  a:`<g stroke="#271323" stroke-width="2" stroke-linejoin="round">
    <path fill="#ac4934" d="M55 64 39 49 18 44 9 31 17 14 42 8 57 21 48 37 66 48"/>
    <path fill="#f09057" d="m24 37 13 1 8-14 12-2-8 15 16 16-9 9-18-16-12-1Z"/>
    <path fill="#ffbf79" d="M6 21 11 11 37 6 43 14 36 24 40 29 34 42 14 45 7 38 9 32 5 28 9 23Z"/>
    <path fill="#e68151" d="m34 42 5-14-3-5 8-10-4-5-8 5-5 9-5-2-4 7 3 7 10-1Z"/>
    <path fill="#ffca82" d="m23 31-2-7 7-10 12-3 9 5-4 8-9-1-5 8Z"/>
    <path fill="#ffe6a9" d="m44 20 6-6 9 6-8 12-5 2-6-6Z"/>
    <path d="m9 23 10-2M9 32l10-2m-7 8 10-2m1-21 3-5m5 34 10-3" fill="none"/>
    </g><path fill="#ffecd0" d="m9 20 5-8 11-2-8 7Zm2 4 8-2-6 6Zm0 9 8-1-6 4Zm16-14 5-5 10-1-6 4Zm18 22 14 11-16-9Z"/>`,
  b:`<path fill="#ff7036" d="m1 50 8-21 4 4L24 3l3 14L42 1l-1 10L63 6 51 25l11-5-16 25 4 2L21 63l6-13Z"/>
    <path fill="#ffca40" d="M0 58 16 36l-1-8 8 4 5-17 4 10 27-17-15 21 13-3-15 12 4 2-12 3-10 13 3-13Z"/>
    <path fill="#fff2b6" d="M2 57 29 32l-5-8 10 5 16-12-9 15 17-4-23 11-6 10 1-11Z"/>
    <path stroke="#8c171f" stroke-width="3" d="m9 52 21-17-3 7Z"/>`,
  c:`<path fill="#258adc" d="M1 38Q33 34 55 1L48 21 63 9Q42 53 6 60l18-16Z"/>
    <path fill="#64fcff" d="M1 43Q37 36 53 8L43 27l19-14Q40 44 3 54l23-13Z"/>
    <path fill="white" d="M0 51Q38 36 59 14 43 39 0 51M9 30Q25 23 38 7L27 25Z"/>
    <path fill="#b4fdff" d="m21 55 20-12-8 9 21-12-27 20Z"/>`,
  z:`<path fill="#b387ff" d="M3 25 14 9l13-4 14 3 9 9 4-8 7 26-24-8 7-4Q31 4 3 25M61 39 49 56 35 60 21 56 14 48l-4 8-7-26 24 8-7 4q15 17 41-3"/>
    <path fill="#fff8ff" d="M8 20Q33-8 50 22l3-6 5 15-14-5 4-2Q33 4 8 20M56 44Q31 72 14 42l-3 6-5-15 14 5-4 2Q31 60 56 44"/>
    <path fill="#e8c8ff" d="M32 18 42 32 32 46 22 32Z"/>`,
  y:`<path fill="#40cbc3" d="M32 3 56 12Q60 43 32 61 5 43 8 12Z"/>
    <path fill="#1c5362" d="M32 10 50 17Q50 40 32 53 14 40 14 17Z"/>
    <path fill="#d2fff5" d="m17 36 15-19 15 19-15-8Zm4 8 11-12 11 12-11-5Z"/>`,
  skill:`<path fill="#059484" d="M4 28 33 3l-1 9L61 2 49 30l11-3L24 62l6-21L5 52 17 26Z"/>
    <path fill="#62ffe3" d="M8 46 21 22l-9 3L40 3l-7 15L60 2 37 31l17-5-32 35 7-23Z"/>
    <path fill="white" d="M9 45 33 14l-5 12 26-17-27 31 7-14Zm17 11 14-24 5 1Z"/>
    <path fill="#d6fff4" d="m11 9 2 6 5 2-7 1-1 6-2-6-5-1 6-2Zm37 31 3 6 7 1-7 2-3 8-1-8-6-2 6-1Z"/>`
};
const directions=[['KeyD'],['KeyD','KeyS'],['KeyS'],['KeyS','KeyA'],['KeyA'],['KeyA','KeyW'],['KeyW'],['KeyW','KeyD']];
function paint(button){
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 64">'+glyphs[button.dataset.opfaInput]+'</svg>';
}
export function bindIkemenTouch(panel, sendKey, signal, options={}) {
  const stick = panel.querySelector('[data-joystick]');
  const face = {light:['KeyU','U','普攻'], heavy:['KeyI','I','重擊'],
    special:['KeyO','O','招式'], ultimate:['KeyP','P','技能']};
  const pointers = new Map(), counts = new Map(), buttons = new Map();
  const pulses = new Set();
  const view = panel.ownerDocument.defaultView;
  panel.classList.add('opfa-controls');
  const extra=panel.querySelector('.throw');
  const recovery=panel.querySelector('.direct-super');
  extra.hidden=!options.moves;
  if(options.moves){
    extra.classList.add('opfa-extra-key');
    // The fourth drag destination sends P alone. Its direct tap is OPFA Z.
    extra.dataset.opfaInput='z';
    extra.dataset.caption='投技';
    paint(extra);
    extra.setAttribute('aria-label','投技，或從技能拖至此鍵施放方向技');
    buttons.set(extra,'KeyL');
    recovery.hidden=false;
    recovery.dataset.opfaInput='y';
    recovery.dataset.caption='受身';
    recovery.setAttribute('aria-label','受身，依時機可取消');
    paint(recovery);
    buttons.set(recovery,'KeyK');
  }
  for (const [klass,[key,letter,caption]] of Object.entries(face)) {
    const b=panel.querySelector('.'+klass);
    b.dataset.caption=caption;
    b.dataset.opfaInput=({light:'a',heavy:'b',special:'c',ultimate:'skill'})[klass];
    if (options.moves) paint(b); else b.textContent=letter;
    b.setAttribute('aria-label',letter+' '+caption);
    buttons.set(b,key);
  }
  const bank=panel.querySelector('[data-ikemen-bank]');
  const start=panel.querySelector('[data-ikemen-start]');
  if (bank && start) {
    bank.parentElement.hidden=false;
    buttons.set(start,'Enter');
    if(options.moves){
      bank.removeAttribute('aria-pressed');
      bank.textContent='搭檔';
      bank.setAttribute('aria-label','搭檔，需有可用隊友');
      buttons.set(bank,'KeyJ');
      start.hidden=false;
      start.textContent='開始';
      start.setAttribute('aria-label','開始鍵');
    } else {
      let alternate=false;
      bank.addEventListener('click',()=>{
        if ([...pointers.values()].some(p=>p.target!==stick)) return;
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
    gesturePulse=null;
    for(const key of commandInputs){
      const held=restore && counts.has(key);
      if(emitted.has(key) && !held)emit(key,false);
      else if(!emitted.has(key) && held)queue(key,true);
    }
  }
  function sendCommand(slot){
    const requested=commandKeys(slot,options.facing());
    const directionsOnly=requested.slice(0,requested.indexOf('KeyP'));
    // A steady stick has already been sampled. Don't release and re-press it
    // (a false dash), or wait for another direction poll on a neutral chord.
    const settled=!gesturePulse && !edgeQueues.size;
    const aligned=!gesturePulse && [...commandInputs].every(key=>
      !edgeQueues.get(key)?.length && emitted.has(key)===directionsOnly.includes(key));
    const idle=settled && !emitted.size;
    if(!aligned){
      endGesturePulse(false);
      for(const key of commandInputs){
        edgeQueues.delete(key);
        if(emitted.has(key))emit(key,false);
      }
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
    function fire(){
      const chord=requested.slice(requested.indexOf('KeyP'));
      for(const key of chord)emit(key,true);
      afterPolls(()=>{
        for(const key of chord)emit(key,false);
        afterPolls(()=>endGesturePulse(true),0);
      },160);
    }
    function orient(){
      for(const key of directionKeysForSlot())emit(key,true);
      afterPolls(fire,50);
    }
    function directionKeysForSlot(){
      const keys=commandKeys(slot,options.facing());
      return keys.slice(0,keys.indexOf('KeyP'));
    }
    if(aligned && settled)fire();
    else if(aligned)afterPolls(fire,50);
    else if(idle)orient();
    else afterPolls(orient,0);
  }
  function keys(contact, next) {
    for (const key of contact.keys) if (!next.includes(key)) change(key,-1);
    for (const key of next) if (!contact.keys.includes(key)) change(key,1);
    contact.keys=next;
  }
  function updateStickKeys(p,direction) {
    if(p.keys.length===direction.length && direction.every((key,i)=>key===p.keys[i]))return;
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
      const length=Math.hypot(x,y), factor=63/Math.max(1,length);
      stick.firstElementChild.style.transform='translate('+x*factor+'%,'+y*factor+'%)';
      // Separate engage/release thresholds and a 4° boundary margin prevent
      // a thumb wobble at the edge of a sector from alternating two inputs.
      if (length < (p.keys.length ? .14 : .21)) {
        p.sector=undefined;
        stick.classList.remove('steering');
        updateStickKeys(p,[]);return;
      }
      const angle=Math.atan2(y,x)/(Math.PI/4);
      if(p.sector!==undefined && Math.abs((angle-p.sector+12)%8-4)<.59)return;
      p.sector=(Math.round(angle)+8)%8;
      stick.classList.add('steering');
      stick.style?.setProperty('--heading',p.sector*45+'deg');
      updateStickKeys(p,directions[p.sector]);
    } else if (p.selecting) preview(p, targetAt(e));
  }
  function targetAt(e, allowance=11) {
    const el=panel.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest('[data-opfa-input]');
    if(el && buttons.has(el))return el===recovery ? null : el;
    if(!options.moves)return null;
    let closest=null, best=allowance;
    for(const button of buttons.keys()){
      if(!button.dataset.opfaInput || button.hidden || (button===recovery && e.type!=='pointerdown'))continue;
      const r=button.getBoundingClientRect();
      if(!r.width || !r.height)continue;
      const dist=Math.hypot(r.left+r.width/2-e.clientX,r.top+r.height/2-e.clientY)-Math.min(r.width,r.height)/2;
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
      const name=choice(target,p.held.values(),p.direction)?.name;
      const hint=target===p.target?'拖至攻擊鍵，放開出招':target?(name?'放開・'+name:'放開送出原作指令'):'放開取消';
      if(p.hint!==hint)options.hint(hint);
      p.hint=hint;
    }
    if(p.hover===target)return;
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
    if (p.modifier) {
      p.modifier.held.delete(id);
      if(pointers.has(p.modifier.id))preview(p.modifier,p.modifier.hover);
    }
    if (p.selecting) {
      p.hover?.classList.remove('gesture-target'); panel.classList.remove('aiming');
      options.hint?.('');
    }
    if(p.target===stick){
      stick.classList.remove('steering');
      updateStickKeys(p,[]);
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
  function begin(el,e) {
      if (e.button!==0 || pointers.has(e.pointerId) || el===stick && [...pointers.values()].some(p=>p.target===stick)) return;
      e.preventDefault();
      try {el.setPointerCapture(e.pointerId);} catch { /* Window handlers finish the gesture. */ }
      const p={id:e.pointerId,target:el,keys:[]};pointers.set(e.pointerId,p);el.classList.add('pressed');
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
        if (modifier && el!==start && el!==bank && el!==recovery) {p.modifier=modifier;modifier.held.set(e.pointerId,el);preview(modifier,modifier.hover);}
        else keys(p,[buttons.get(el)]);
      }
  }
  const pad=panel.querySelector('.attacks');
  if(options.moves && pad)pad.addEventListener('pointerdown',e=>{
    if(e.target!==pad)return;
    const near=targetAt(e,6);
    if(near)begin(near,e);
  },{signal});
  for (const el of [stick,...buttons.keys()]) {
    el.addEventListener('pointerdown',e=>begin(el,e),{signal});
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
