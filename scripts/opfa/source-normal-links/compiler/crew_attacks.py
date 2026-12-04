"""Adapt the supplied paired performances to the two-sided Voyage match.

Each player's reserve uses its own registered fighter atlas. Stage transitions
and damage remain part of the deterministic simulation, including on rollback.
"""
import re
import hashlib
from pathlib import Path
from fighter_proportions import FITS, units


PAIR = {'Kaku': 'Jabura', 'Jabura': 'Kaku'}
PHASES = ((3800, 'team_call'), (3810, 'team_rush'), (3811, 'team_flurry'),
          (3812, 'team_retreat'), (3813, 'team_finish'))
MARINE_PAIR = {'Sengoku': 'MonkeyDGarp', 'MonkeyDGarp': 'Sengoku'}
MARINE_PHASES = ((3800, 'team_call'), (3810, 'team_rush'), (3811, 'team_broadside'))
SPIKE_PAIR = {'Mr1_Daz_Bones':'MissDoublefinger', 'MissDoublefinger':'Mr1_Daz_Bones'}
SPIKE_PHASES = ((3800,'team_call'), (3801,'team_dash'), (3802,'team_open'),
                (3810,'team_cross'), (3811,'team_spin'), (3812,'team_finish'))


def body_action(person, state):
    if person == 'MonkeyDGarp' and state in (3800, 3810):
        return {3800:1000, 3810:1010}[state]
    return 3102 if person=='Mr1_Daz_Bones' and state==3812 else state


def add_poses(name, slots, air, animation):
    phases=PHASES if name in PAIR else SPIKE_PHASES if name in SPIKE_PAIR else MARINE_PHASES if name in MARINE_PAIR else ()
    for action, slot in phases:
        slots[slot] = animation(air[body_action(name,action)])


def parse_performance(folder, person, action, sections, fields, animation):
    air_file = folder / (person + '.air')
    tbl = sections(air_file.read_text('latin1'), 'begin action')
    drawing = tbl[body_action(person,action)]
    frames = animation(drawing)
    source = (folder / (person + '_Supers.cns')).read_text('latin1')
    state = sections(source, 'statedef')[action]
    ticks = [max(1, frame[4]) for frame in frames]
    marks = [i for i, duration in enumerate(ticks) for _ in range(duration)]
    spin = person=='Mr1_Daz_Bones' and action==3811
    if spin:
        before_loop, _ = re.split(r'(?im)^\s*loopstart\s*$', drawing)
        loop_frame = len(animation(before_loop))
        loop = marks[sum(ticks[:loop_frame]):]
        if not loop: raise ValueError('Missing steel-blade loop')
        while len(marks)<50: marks.extend(loop)
        marks=marks[:50]
    strikes = []
    for block in re.split(r'(?im)^\s*\[state\b[^\]]*\]', state)[1:]:
        hit = fields(block)
        if hit.get('type', '').lower() != 'hitdef':
            continue
        indices = [int(value)-1 for value in re.findall(
            r'(?mi)^\s*trigger\d+\s*=\s*animelem\s*=\s*(\d+)\s*(?:;[^\n]*)?$', block)]
        timed = spin and re.sub(r'\s+','',hit.get('trigger1','')).lower()=='time%4=0'
        if timed:
            if re.sub(r'\s+','',hit['triggerall'])!='time>9':raise ValueError(hit)
            activations = [k for k in range(10,50) if k%4==0]
        elif indices:
            activations = [sum(ticks[:index]) for index in indices]
        else:raise ValueError((person, action, 'missing attack activation'))
        # The opener and finisher allow one contact each. Flurry strikes have
        # distinct animation-element triggers and can hit independently.
        once = '!movecontact' in hit.get('triggerall', '').replace(' ', '').lower()
        groups = [activations] if once else [[k] for k in activations]
        for group in groups:
            active = {}
            for tick in group:
                for offset, picture in enumerate(marks[tick:]):
                    boxes = frames[picture][6]
                    if not boxes:
                        # A timed HitDef remains armed until its next Clsn1.
                        if timed and offset < 4 and not active:continue
                        break
                    if timed and offset>=4:break
                    xs = [v for box in boxes for v in (box[0],box[2])]
                    ys = [v for box in boxes for v in (box[1],box[3])]
                    active[tick+offset] = (min(xs),-max(ys),max(xs)-min(xs)+1,max(ys)-min(ys)+1)
            if not active:
                if timed and not any(frames[index][6] for index in marks[group[0]:group[0]+4]):
                    # The last pulse can arm as the spin changes state, with
                    # both remaining elements carrying no attacking box.
                    continue
                raise ValueError((person, action, 'empty strike', group))
            damage = int(hit['damage'].split(',')[0])
            vx, *vy = [float(v) for v in hit['ground.velocity'].split(',') if v.strip()]
            data = dict(damage=damage,guard='mid',push=abs(vx),
                        hitstun=int(hit['ground.hittime']),blockstun=10,
                        hitstop=int(hit['pausetime'].split(',')[0]),spark='heavy')
            if vy and vy[0] < 0:
                data['launch'] = [abs(vx), -vy[0]]
            strikes.append((data, active))
    return marks, strikes


def install(actors, records, source, sections, fields, animation):
    lookup = {a['id']: a for a in actors}
    evidence = {r['id']: r for r in records}
    for name, other in {**PAIR,**SPIKE_PAIR,**MARINE_PAIR}.items():
        spike = name in SPIKE_PAIR
        marine = name in MARINE_PAIR
        phases = MARINE_PHASES if marine else SPIKE_PHASES if spike else PHASES
        def actor_id(owner):
            return 'opfa-'+owner.lower().replace('_','-')
        actor = lookup[actor_id(name)]
        ally = lookup[actor_id(other)]
        binding = evidence[actor['id']]['bindings']
        source_states = {200,201,205,207,210,300} | ({1000,1010} if name == 'Jabura' else set())
        if spike:
            source_states=({200,201,210,205,215,220,225} if name=='MissDoublefinger'
                           else {200,205,210,213,215,216,300,310})
        if marine:
            # Other marine command routes include time, helper or hitcount
            # conditions; do not collapse them into contact-only cancels.
            source_states=({200,201,205,210,215,217,300,310,1110,1120,1200}
                           if name=='Sengoku' else {200,201,205,210,215,300,310,1600})
        valid_cancels = [slot for slot,row in binding.items() if row.get('state') in source_states and slot in actor['moves']]
        actor['voyageCrew'] = dict(ally=ally['id'],baseOnly=name=='Kaku',cancels=valid_cancels)
        actor.setdefault('voyageUltimateInputs',{})['6']='team_call'
        for action,slot in phases:
            own, hits = parse_performance(source/'chars'/name,name,action,sections,fields,animation)
            reserve, partner_hits = parse_performance(source/'chars'/other,other,action,sections,fields,animation)
            length = {3800:80,3810:35,3812:28}.get(action,max(len(own),len(reserve)))
            if spike:
                length={3800:70,3801:115,3811:50}.get(action,max(len(own),len(reserve)))
            if marine:
                length={3800:81,3810:25,3811:148}[action]
            # Extend the two holds independently; both actors share the same
            # match clock. Keep authored cell geometry and anchors per owner.
            timeline = [(own[min(k,len(own)-1)],reserve[min(k,len(reserve)-1)]) for k in range(length)]
            poses = actor['manifest']['anims'][slot]['frames']
            sequence = []
            durations = []
            starts = []
            pair_indices = []
            previous = None
            for tick, pair in enumerate(timeline):
                state = (pair, tuple(boxes.get(tick) for _,boxes in (*hits,*partner_hits)))
                if state == previous:
                    durations[-1] += 1
                else:
                    sequence.append(poses[pair[0]])
                    pair_indices.append(pair[1])
                    starts.append(tick)
                    durations.append(1)
                previous = state
            if marine:
                label={3800:'海軍聯手・出擊',3810:'鐵拳推進',3811:'升空夾擊・艦砲齊射'}[action]
                offset={3800:-22,3810:-12,3811:12}[action]
                facing=1
            elif spike:
                label={3800:'刃刺合擊',3801:'雙人逼近',3802:'刀刺起手',3810:'交叉穿刺',
                       3811:'旋刃突刺',3812:'鋼刃終擊'}[action]
                offset={3800:-22,3801:-14,3802:10,3810:38,3811:54,3812:32}[action]
                facing=-1 if action in (3810,3811) else 1
            else:
                label={3800:'六式聯擊',3810:'雙人突進',3811:'交錯亂打',3812:'雙人撤步',3813:'六式夾擊'}[action]
                offset={3800:-24,3810:-18,3811:48,3812:70,3813:54}[action]
                facing = -1 if action in (3811,3812,3813) else 1
            metadata = dict(ally=ally['id'],anim=slot,frames=pair_indices,offset=offset,facing=facing,endTick=length)
            # Keep a separate unmodified set of reserve frames. A partner may
            # start either side's move and never borrows the lead's palette.
            actor['manifest']['anims'][slot+'_ally'] = dict(frames=poses,fps=60,loop=False)
            metadata['anim'] = slot+'_ally'
            actor['manifest']['anims'][slot] = dict(frames=sequence,fps=60,loop=False)
            move = dict(name=label,anim=slot,kind='special',stance='stand',sfx='swingHeavy',
                        durations=durations,hits=[],voyageDuo=metadata,reachNotHurt=True)
            for owner, portions in ((name,hits),(other,partner_hits)):
                for hit, active in portions:
                    cells=[]
                    for when in starts:
                        box=active.get(when)
                        if not box:
                            cells.append(None)
                            continue
                        x,y,width,height=[units(v,FITS[owner]) for v in box]
                        if owner==other:
                            x=offset+(x if facing>0 else -x-width)
                        cells.append([x,y,width,height])
                    nonempty=[i for i,box in enumerate(cells) if box]
                    if not nonempty:
                        raise ValueError((name,action,owner,'dropped hit'))
                    lo,hi=nonempty[0],nonempty[-1]
                    move['hits'].append(dict(hit,frames=[lo,hi],frameBoxes=cells[lo:hi+1],box=cells[lo],
                                              crewMember=actor_id(owner)))
            if len(move['hits'])>31:
                raise ValueError((slot,'32-bit hit mask'))
            if marine:
                if action==3800:
                    move.update(cost=134,superFreeze=70,voyageMovesDuringFreeze=True)
                    metadata['next']='team_rush'
                elif action==3810:
                    move['motion']=[[0,8 if name=='MonkeyDGarp' else 10,0]]
                    metadata.update(onHit='team_broadside',after=18 if name=='MonkeyDGarp' else 24)
                else:
                    move.update(voyageSteps=[[0,units(20,FITS[name])]],
                                voyageVelocity=[[19,1],[30 if name=='MonkeyDGarp' else 40,-5]])
                    marine_air=sections((source/'chars/Sengoku/Sengoku.air').read_text('latin1'),'begin action')
                    duration=0
                    pulses=[]
                    for frame in animation(marine_air[3850]):
                        if frame[6]:
                            (x1,y1,x2,y2),=frame[6]
                            pulses.append(dict(start=duration,end=duration+frame[4],box=[
                                units(v,FITS['Sengoku']) for v in (x1,-y2,x2-x1+1,y2-y1+1)]))
                        duration+=frame[4]
                    if [p['start'] for p in pulses]!=[4,12,20]:raise ValueError('Unexpected broadside sequence')
                    move['voyageBroadside']=dict(at=51,life=92,owner=actor_id('Sengoku'),pulses=pulses)
            elif spike:
                if action==3800:
                    move.update(cost=134,superFreeze=15)
                    metadata['next']='team_dash'
                elif action==3801:
                    move.update(motion=[[0,5,0]],voyageApproach=dict(first=6,edge=50,end=115,slot='team_open'))
                elif action==3802:
                    metadata.update(onHit='team_cross',after=10)
                elif action==3810:
                    move['motion']=[[0,.75,0]]
                    metadata['next']='team_spin'
                elif action==3811:
                    metadata['next']='team_finish'
            elif action==3800:
                move.update(cost=134,superFreeze=15)
                metadata['next']='team_rush'
            elif action==3810:
                move.update(motion=[[0,6,0]])
                metadata['onHit']='team_flurry'
            elif action==3811:
                metadata['next']='team_retreat'
            elif action==3812:
                metadata['next']='team_finish'
            actor['moves'][slot]=move
            binding[slot]=dict(state=action,action=body_action(name,action),ally=ally['id'],kind='voyage-pair')


def extend_cpu(source, output):
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != '917282b8ca80f0e788523f86ce2e67f2ec588306a90ee906a72e08a5f070a4ad':
        raise ValueError('Unexpected CPU module')
    anchor = b'return n===5?new me(t):new be(K[n],t)'
    if raw.count(anchor)!=1:raise ValueError('Expected one CPU constructor')
    # Keep the underlying difficulty policy, observations and RNG advancing
    # normally. This decision uses the public meter, stance and opponent range.
    wrapper = b'''const cpu=n===5?new me(t):new be(K[n],t), decide=cpu.next;
cpu.next=function(match,side){
  const base=decide.call(this,match,side),actor=match.fighters[side];
  const bits=(n>=2 ? voyageConfirmInput(match,side,i) : undefined) ?? base;
  if(actor.voyageGearCharge===200&&!actor.voyageGearActive&&actor.meter>=67&&
     match.phase==="fight"&&!match.freeze&&!actor.hitstop&&actor.y===0&&
     ["idle","walk","land"].includes(actor.mode)&&match.tick%47===side){
    return i.down|i.ultimate;
  }
  if(!actor.voyageReserve || actor.voyageReserveActive || actor.meter<134 || actor.voyageReserveHP<=0 ||
     match.phase!=="fight" || match.freeze || actor.hitstop || actor.y>0 || match.tick%15!==side*5)return bits;
  const crew=tCrew(actor),rival=match.fighters[1-side];
  if(crew.baseOnly&&actor.voyageForm)return bits;
  const available=["idle","walk","crouch","land"].includes(actor.mode) || actor.connected&&crew.cancels.includes(actor.move);
  if(!available || rival.y>45*256 || Math.abs(rival.x-actor.x)>100*256)return bits;
  return i.ultimate|(actor.facing===1?i.right:i.left);
};return cpu'''
    helper = (Path(__file__).with_name('cpu-confirm.js').read_bytes() +
              b'\nfunction tCrew(actor){return t(actor.char).voyageCrew}function J(e,t=1){')
    marker=b'function J(e,t=1){'
    if raw.count(marker)!=1:raise ValueError('Expected CPU difficulty selector')
    output.write_bytes(raw.replace(marker,helper).replace(anchor,wrapper))

