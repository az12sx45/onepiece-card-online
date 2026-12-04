"""Compile ordinary and held releases into one Voyage button with per-actor timings."""
import hashlib
import re
from pathlib import Path


def install(name, moves, slots, bindings, air, animation):
    if name == 'MonkeyDGarp':
        slot, title = 'specialN', '愛之拳'
        gather, loop, button = animation(air[1000]), 2, 64
        minimum, strong_at, auto = 14,30,46
        strong_action, contact, damage = 1015,7,90
    elif name == 'JesusBurgess':
        slot, title = 'lightA', '炸藥拳'
        # State 200 checks at five, then 1000 checks its own elapsed ticks.
        gather = animation(air[200]) + animation(air[1000])
        loop, button = len(gather)-1,16
        minimum, strong_at, auto = 5,17,56
        strong_action, contact, damage = 1001,3,90
    else:
        return
    moves[slot]['voyageWindup']='voyageGather'
    moves[slot]['name']=title+'（長按蓄力）'
    slots['voyageGather']=gather
    moves['voyageGather']=dict(name=title+'・蓄力',anim='voyageGather',kind='normal',stance='stand',
        hits=[],durations=[max(1,f[4]) for f in gather],
        voyageHold=dict(button=button,minimum=minimum,strongAt=strong_at,autoRelease=auto,
                        tap=slot,strong='voyageStrong',loopFrame=loop))
    strong=animation(air[strong_action])
    slots['voyageStrong']=strong
    boxes=[]
    for frame in strong[contact:]:
        if not frame[6]:break
        rects=frame[6]
        left=min(min(b[0],b[2]) for b in rects)
        right=max(max(b[0],b[2]) for b in rects)
        bottom=max(max(b[1],b[3]) for b in rects)
        top=min(min(b[1],b[3]) for b in rects)
        boxes.append([left,-bottom,right-left+1,bottom-top+1])
    if not boxes:
        raise ValueError(f'{name} held attack lost its source hitbox')
    moves['voyageStrong']=dict(name=title+'・蓄力釋放',anim='voyageStrong',kind=moves[slot]['kind'],
        stance='stand',durations=[max(1,f[4]) for f in strong],sfx='swingHeavy',hits=[dict(
            frames=[contact,contact+len(boxes)-1],box=boxes[0],frameBoxes=boxes,damage=damage,
            guard='mid',hitstun=22,blockstun=14,push=8,hitstop=8,spark='heavy')])
    bindings[slot]['heldRelease']=dict(minTicks=minimum,strongAt=strong_at,automaticAt=auto,action=strong_action)


def extend_engine(source, output):
    raw=source.read_bytes()
    if hashlib.sha256(raw).hexdigest()!='22fde25d5c6815a6be0976f0a1935bbad56be5372756d62b86dd52e8b6502176':
        raise ValueError('Unexpected base match module')
    hook=Path(__file__).with_name('hold-route.js').read_bytes()
    replacements=[
        (b'function Fe(e,n,r,i){',hook+b'\nfunction Fe(e,n,r,i,skipWindup=false){'),
        (b'let o=a.moves[r];if(o){if(o.cost)',b'const slot=(!skipWindup&&a.moves[r]?.voyageWindup)||r;let o=a.moves[slot];if(o){if(o.cost)'),
        (b'D(n,`move`),n.move=r,n.anim=o.anim',b'D(n,`move`),n.move=slot,n.anim=o.anim'),
        (b'function yn(e,n,r,i){let a=w(n);',b'function yn(e,n,r,i){let a=w(n);if(advanceVoyageHold(e,n,a,i,Fe))return;')
    ]
    for before,after in replacements:
        if raw.count(before)!=1:raise ValueError('Unexpected match tick source')
        raw=raw.replace(before,after)
    forms=Path(__file__).with_name('form-route.js').read_bytes()
    raw=re.sub(rb'\bt\(([a-z])\.char\)',rb'voyageProfile(\1)',raw)
    def replace(before, after):
        nonlocal raw
        if raw.count(before)!=1:raise ValueError('Unexpected technique entry: '+str(before))
        raw=raw.replace(before,after)
    replace(b'if(c(i,n.ultimate))return N(e,r,`ultimate`)',
            b'if(r.mode===`dash`&&a.voyageDashHeavy&&c(i,n.heavy))return a.voyageDashHeavy;if(r.mode===`move`&&d(i)===3&&c(i,n.heavy)&&w(r)?.voyageCancels?.some(v=>v.input===`crouchHeavyFwd`))return `crouchHeavyFwd`;if(c(i,n.ultimate))return N(e,r,`ultimate`)')
    replace(b'if(c(i,n.ultimate))return N(e,r,`ultimate`)',
            b'if(!r.voyageForm&&r.mode!==`move`&&a.voyageStrengths&&c(i,n.heavy)&&!c(i,n.ultimate)&&!c(i,n.ultimate2)&&!c(i,n.special)&&!Ke(r)&&r.mode!==`prejump`){const key=(r.y>0||r.mode===`air`?`air`:`ground`)+d(i);const direct=a.voyageStrengths[key];if(direct)return direct}if(c(i,n.ultimate))return N(e,r,`ultimate`)')
    replace(b'var F={airLight:1,airHeavy:2},Je=e=>',b'var F={airLight:1,airHeavy:2,airStrengthBack:2,airStrengthForward:2},Je=e=>e==="airStrengthBack"||e==="airStrengthForward"||')
    replace(b'case`air`:if(L(e,n,i,e=>e===`airSpecial`&&n.airActions<1||e===`airLight`||e===`airHeavy`))',
            b'case`air`:if(L(e,n,i,e=>e===`airSpecial`&&n.airActions<1||e===`airLight`||F[e]===2))')
    replace(b'if(r.mode===`move`&&d(i)===3&&c(i,n.heavy)',b'if(r.mode==="move"&&d(i)===6&&c(i,n.heavy)&&!Ke(r)&&!c(i,n.special)&&!c(i,n.ultimate)&&!c(i,n.ultimate2)&&w(r)?.voyageCancels?.some(v=>v.input==="heavyFwd"))return "heavyFwd";if(r.mode===`move`&&d(i)===3&&c(i,n.heavy)')
    replace(b'O(n,o),k(e,n,o,i)', b'O(n,o),o.voyageVelocity?.[0]?.[0]===0&&(n.vx=C(o.voyageVelocity[0][1])*n.facing),k(e,n,o,i)')
    replace(b'function T(e,t,n=0){',forms+b'\nfunction T(e,t,n=0){t=voyageAnimation(e,t);')
    replace(b'function je(e,n,r){let i=t(n);return{side:e,',b'function je(e,n,r){let i=t(n);return{...(i.voyageCrew?{voyageReserve:i.voyageCrew.ally,voyageReserveHP:t(i.voyageCrew.ally).health,voyageReserveActive:false}:{}),side:e,')
    replace(b'function D(e,t,n=0){e.mode=t,',b'function D(e,t,n=0){if(t!=="move"&&e.voyageReserveActive)e.voyageReserveActive=false;e.mode=t,')
    replace(b'function I(e,n,r){let i=',b'function I(e,n,r){if(r==="team_call"&&!voyageCanCall(e,n))return false;let i=')
    replace(b'let o=a.moves[slot];if(o){if(o.cost)',b'let o=a.moves[slot];if(o){if(r==="team_call"&&!voyageCanCall(e,n))return;if(o.voyageDuo&&r!=="team_call"&&!n.voyageReserveActive)return;if(o.cost)')
    replace(b'D(n,`move`),n.move=slot',b'if(n.voyageReserve)n.voyageReserveActive=!!o.voyageDuo;D(n,`move`),n.move=slot')
    # Characters which explicitly override both cost and directional bindings
    # use that authored price for the normal ultimate and its alternate.
    replace(b'if(r.mode===`dash`&&a.voyageDashHeavy', b'if(r.mode==="dash"&&!r.voyageForm&&a.voyageRunningAttacks&&!Ke(r)&&!c(i,n.special)&&!c(i,n.ultimate)&&!c(i,n.ultimate2)){const route=c(i,n.heavy)?a.voyageRunningAttacks.heavy:c(i,n.light)?a.voyageRunningAttacks.light:null;if(route&&r.t>=route.after)return route.slot}if(r.mode===`dash`&&a.voyageDashHeavy')
    replace(b'function N(e,t,n){return t.astral?', b'function N(e,t,n){const a=voyageProfile(t);if(a.voyageUltimateInputs&&a.moves[n]?.cost)return !t.astral&&(Q(e)||t.meter>=a.moves[n].cost);return t.astral?')
    replace(b'if(c(i,n.ultimate))return N(e,r,`ultimate`)',b'if(c(i,n.ultimate)&&a.voyageUltimateInputs&&r.y===0){const variant=a.voyageUltimateInputs[d(i)];if(variant)return I(e,r,variant)?variant:null}if(c(i,n.ultimate))return N(e,r,`ultimate`)')
    replace(b'function it(e,n,r){',b'function it(e,n,r){if(n.voyageCancels?.some(route=>route.input===r))return null;')
    replace(b'function O(e,t){for',b'function O(e,t){if(t.voyageSteps&&e.t===0)for(const [tick,dx] of t.voyageSteps){if(tick===0)e.x+=C(dx)*e.facing}for')
    replace(b'n.vy-=me(n,i)',b'n.vy-=a?.voyageGravity?(n.t>=a.voyageGravity.start?C(a.voyageGravity.acceleration):0):a?.voyageDescent?C(a.voyageDescent.gravity):me(n,i)')
    replace(b'function qe(e,n,r){if(r.astral',b'function qe(e,n,r){if(w(n)?.voyageAirCatch)return e.phase==="fight"&&!r.astral&&r.y>0&&r.invuln<=0&&["air","move","juggle"].includes(r.mode);if(r.astral')
    replace(b'function qe(e,n,r){if(w(n)?.voyageAirCatch)',
            b'function qe(e,n,r){if(w(n)?.voyageGroundCatch)return e.phase==="fight"&&!r.astral&&r.y===0&&r.invuln<=0&&["idle","walk","dash","crouch","move","land"].includes(r.mode);if(w(n)?.voyageAirCatch)')
    replace(b'a.hits.forEach((e,t)=>{if(r.frame<e.frames[0]',
            b'a.hits.forEach((e,t)=>{const prev=e.voyagePreviousState;if(prev&&(((r.voyageFromState??0)>=prev.min&&(r.voyageFromState??0)<=prev.max)!==prev.inside))return;if(e.voyageInactiveFrames?.includes(r.frame))return;if(e.voyageGroundTarget&&(i.y>0||w(i)?.stance==="air"))return;if(r.frame<e.frames[0]')
    replace(b'function qe(e,n,r){if(w(n)?.voyageGroundCatch)', b'function qe(e,n,r){if(r.mode==="move"&&r.t<(w(r)?.voyageThrowProtection||0))return false;if(w(n)?.voyageGroundCatch)')
    replace(b'let a=voyageProfile(n);n.facing=-i.facing,n.x=i.x+i.facing*C(voyageProfile(i).width+a.width+4)',
            b'if(w(i)?.voyageCarry){n.facing=-i.facing;n.x=Math.max(x,Math.min(e.stageWidth-x,i.x+C(i.t<=20?5:10)*i.facing));n.y=i.y+(i.t<=20?C(30):0);return}let a=voyageProfile(n);n.facing=-i.facing,n.x=i.x+i.facing*C(voyageProfile(i).width+a.width+4)')
    replace(b'if(advanceVoyageHold(e,n,a,i,Fe))return;',b'if(voyageTechniqueTick(e,n,a,i,Fe)||advanceVoyageHold(e,n,a,i,Fe))return;')
    replace(b'if(w(i)?.voyageCarry){n.facing',b'if(w(i)?.voyageClinch){voyageBoundPosition(e,n,i,w(i).voyageClinch);return}if(w(i)?.voyageCarry){n.facing')
    replace(b'function Cn(e,n,r,i){let o=',b'function Cn(e,n,r,i){if(n.voyageWallThrow)voyageWallImpact(e,n,i);let o=')
    replace(b'D(n,`move`),n.move=slot',b'if(o.voyageSourceState!=null)n.voyageFromState=n.mode==="move"?(w(n)?.voyageSourceState||0):n.mode==="dash"?100:0;if(n.voyageLanded)delete n.voyageLanded;D(n,`move`),n.move=o.voyageStateId||slot')
    replace(b'n.vy=C(o.jump[1]),n.y=1', b'n.vy=C(n.voyageForm&&d(n.history)<7?(n.voyageShortHop=true,6):(delete n.voyageShortHop,o.jump[1])),n.y=1')
    replace(b'delete e.astral,Object.assign(e,je(',b'delete e.astral,delete e.voyageForm,delete e.voyageShortHop,delete e.voyageLanded,delete e.voyageWallThrow,delete e.voyageFromState,Object.assign(e,je(')
    replace(b'...(i.voyageCrew?{voyageReserve:', b'...(i.voyageGear?{voyageGearCharge:i.voyageGear.capacity,voyageGearClock:0,voyageGearActive:false}:{}),...(i.voyageCrew?{voyageReserve:')
    replace(b'function I(e,n,r){if(r==="team_call"',b'function I(e,n,r){if(r==="gearSecond"&&(n.voyageGearActive||n.voyageGearCharge!==t(n.char).voyageGear?.capacity||n.y>0))return false;if(r==="team_call"')
    replace(b'const slot=(!skipWindup',b'if(r==="gearSecond"&&!I(e,n,r))return;if(n.voyageGearActive&&a.voyageGear.slots[r])r=a.voyageGear.slots[r];const slot=(!skipWindup')
    replace(b'if(e.freeze)return e.freeze.t--,e.freeze.t<=0&&(e.freeze=null),o;',b'if(e.freeze){const owner=e.fighters[e.freeze.by];if(owner.mode==="move"&&w(owner)?.voyageMovesDuringFreeze)Cn(e,owner,e.fighters[1-owner.side],o);if(--e.freeze.t<=0)e.freeze=null;return o}')
    # Only the unblocked damage path qualifies. Armour and projectile catches
    # take separate paths; neither can turn a whiff into a hit confirm.
    replace(b'o.push({type:`hit`,x:a.x,y:a.y,attacker:t.side,spark:i.spark??(c?`heavy`:`light`),damage:y,',
            b'!s&&(w(t)?.voyageFollow||w(t)?.voyageCancels||w(t)?.voyageDuo||w(t)?.voyageJumpConfirm)&&(t.voyageLanded=true),o.push({type:`hit`,x:a.x,y:a.y,attacker:t.side,...i.crewMember?{crewMember:i.crewMember}:{},spark:i.spark??(c?`heavy`:`light`),damage:y,')
    replace(b't.astral&&ln(n.fighters[1-t.owner])&&un(n,t,C(r.speed)),t.x+=t.vx',b'if(r.voyageAimY&&t.t<r.voyageAimY){const foe=n.fighters[1-t.owner],dy=foe.y+(foe.mode==="down"?0:C(50))-t.y,dx=Math.abs(foe.x-t.x);t.vy=Math.trunc(C(10)*dy/Math.max(1,dx+Math.abs(dy)))}t.astral&&ln(n.fighters[1-t.owner])&&un(n,t,C(r.speed)),t.x+=t.vx')
    replace(b't.t++,r.gravity&&',b't.t++,r.voyageGroundImpact&&t.y<=0&&(t.dead=true),r.gravity&&')
    replace(b'if(o.voyageSourceState!=null)',b'if(o.voyagePulse){n.voyagePulses=0;n.voyagePulseBlocked=false}if(o.voyageSourceState!=null)')
    replace(b'n,o,q(c,l),f,!1);if(h===`parry`)',b'n,voyagePulseImpact(o,t,n,r.voyagePulse),q(c,l),f,!1);if(h===`parry`)')
    replace(b'if(h===`parry`){t.connected=!p;return}',b'if(h===`parry`){t.connected=!p;return}if(r.voyagePulse){if(h==="hit")t.voyagePulses++;if(h==="block")t.voyagePulseBlocked=true}')
    replace(b'delete e.voyageFromState,Object.assign',b'delete e.voyageFromState,delete e.voyagePulses,delete e.voyagePulseBlocked,Object.assign')
    helpers=Path(__file__).with_name('captain-helpers.js').read_bytes()
    replace(b'function qt(n,r){let i=new Map',helpers+b'\nfunction qt(n,r){voyagePuppetTick(n,r);voyageBroadsideTick(n,r);let i=new Map')
    replace(b'function Cn(e,n,r,i){if(n.voyageWallThrow)',b'function Cn(e,n,r,i){voyageMaintainHelpers(n);if(n.voyageWallThrow)')
    replace(b'const slot=(!skipWindup',b'if(a.moves[r]?.voyageHakiAt&&n.voyageHakiTicks>0)return;if(a.moves[r]?.voyagePuppetCast&&n.voyageStringTicks>0)return;if(n.voyageHakiTicks>0&&a.moves[r]?.voyageWhileHaki)r=a.moves[r].voyageWhileHaki;const slot=(!skipWindup')
    replace(b'if(Ke(r))return[1,4,7].includes(d(i))',b'if(Ke(r)&&a.voyageGrabInputs&&d(i)<=3&&!r.voyageForm){return d(i)===1?a.voyageGrabInputs.back:a.voyageGrabInputs.forward}if(Ke(r))return[1,4,7].includes(d(i))')
    replace(b'if(w(n)?.voyageGroundCatch)return',b'const catchMove=w(n);if(catchMove?.voyageGrabBaseOnly&&n.voyageForm)return false;if(catchMove?.voyageGrabRejectState!=null&&r.mode==="move"&&w(r)?.voyageSourceState===catchMove.voyageGrabRejectState)return false;if(w(n)?.voyageGrabGap!=null&&Math.abs(n.x-r.x)-C(voyageProfile(n).width+voyageProfile(r).width)>=C(w(n).voyageGrabGap))return false;if(w(n)?.voyageGroundCatch)return')
    replace(b't.mode===`thrown`&&t.t<3&&Ke(t)',b't.mode===`thrown`&&t.t<(w(e.fighters[t.thrownBy])?.voyageClinch?.techTicks||3)&&Ke(t)')
    replace(b'const prev=e.voyagePreviousState;',b'if(e.voyageNeedsHaki!==undefined&&e.voyageNeedsHaki!==(r.voyageHakiTicks>0))return;const prev=e.voyagePreviousState;')
    replace(b'O(n,o),o.voyageVelocity',b'O(n,o),o.voyageEdgeFirstSpeed&&(n.facing===1?e.stageWidth-x-n.x:n.x-x)>C(o.voyageEdgeFirstSpeed[0])&&(n.vx=C(o.voyageEdgeFirstSpeed[1])*n.facing),o.voyageVelocity')
    replace(b'delete e.voyagePulseBlocked,Object.assign',b'delete e.voyagePulseBlocked,delete e.voyageHakiTicks,delete e.voyageStringTicks,delete e.voyageClones,delete e.voyageBroadside,Object.assign')
    output.write_bytes(raw)


def extend_presentation(source, output):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != '133d066879498fe7b3e5f5ed170b53347995a9100fc054434b623f2ca752225b':
        raise ValueError('Unexpected fight presentation module')
    broadside=Path(__file__).with_name('broadside-fx.js').read_bytes()
    edits = [
        (b'e.fighters.forEach((e,t)=>v(e.char,this.chromas[t]))',
         b'e.fighters.forEach((e,t)=>{v(e.char,this.chromas[t]);if(e.voyageReserve)v(e.voyageReserve,0)})'),
        (b'for(let e of u)this.drawFighter(n,r.fighters[e],this.fx[e],c?.by===e,this.chromas[e]);',
         b'for(const actor of r.fighters){if(actor.voyageBroadside)drawVoyageBroadside(n,this.sx(actor.voyageBroadside),this.sy(actor.voyageBroadside),actor.voyageBroadside);for(const clone of actor.voyageClones||[]){n.save();n.globalAlpha*=0.78;_(n,actor.char,clone.anim,clone.frame,this.sx(clone),this.sy(clone),clone.facing,{chroma:this.chromas[actor.side]});n.restore()}const duo=actor.voyageReserveActive&&t(actor.char).moves[actor.move]?.voyageDuo;if(duo&&actor.voyageReserve===duo.ally)_(n,duo.ally,duo.anim,duo.frames[actor.frame],this.sx(actor)+duo.offset*actor.facing,this.sy(actor),duo.facing*actor.facing,{chroma:0})}for(let e of u)this.drawFighter(n,r.fighters[e],this.fx[e],c?.by===e,this.chromas[e]);')]
    for old, new in edits:
        if raw.count(old) != 1:raise ValueError('Unexpected reserve draw site')
        raw = raw.replace(old,new)
    output.write_bytes(raw+b"\n"+broadside)
