"""Translate source contact cancels between implemented Voyage moves."""
import re
from collections import defaultdict
from forms import ordinary_hit
from fighter_proportions import units


GROUND_BUTTONS = {
    frozenset(['a']):'lightA', frozenset(['b']):'heavy', frozenset(['c']):'heavyFwd',
    frozenset(['holddown','a']):'crouchLight', frozenset(['holddown','b']):'crouchHeavy',
    frozenset(['holddown','holdfwd','b']):'crouchHeavyFwd',
    frozenset(['holdfwd','b']):'heavyFwd',
}


def command_cancels(program):
    """Read the -1 CMD dispatch table in addition to a move's own controllers.

    A repeated triggerN is AND, distinct N are OR. Only compile a branch
    when every shared predicate and every member of that branch translates.
    In particular, a plain ctrl alternative does not authorize a cancel.
    """
    lines = '\n'.join(row.partition(';')[0] for row in program.splitlines())
    negative_state = re.split(r'(?im)^\s*\[statedef\s+-1\s*\]', lines, maxsplit=1)
    if len(negative_state) != 2:
        return {}
    body = re.split(r'(?im)^\s*\[statedef\b', negative_state[1], maxsplit=1)[0]
    result = defaultdict(list)
    for block in re.split(r'(?im)^\s*\[state\s+[^\]]*\]', body)[1:]:
        fields = defaultdict(list)
        for line in block.splitlines():
            key, eq, value = line.partition('=')
            if eq:
                fields[key.strip().lower()].append(value.strip().lower())
        if fields['type'] != ['changestate'] or len(fields['value']) != 1 or not fields['value'][0].isdigit():
            continue
        target = int(fields['value'][0])
        if not 200<=target<600:
            continue
        for key, group in tuple(fields.items()):
            if not re.fullmatch(r'trigger[1-9]\d*',key):
                continue
            owner = None
            contact = None
            minimum_tick = 0
            base_form = False
            buttons = set()
            # Operators other than simple AND require an explicit handler.
            expressions = [x.strip().strip('()').strip() for clause in fields.get('triggerall',[])+group
                           for x in clause.split('&&')]
            for expr in expressions:
                m = re.fullmatch(r'stateno\s*=\s*(\d+)',expr)
                if m and owner is None:
                    owner = int(m[1])
                    continue
                m = re.fullmatch(r'(movecontact|movehit)(?:\s*(?:=|>=)\s*1)?',expr)
                if m:
                    contact = 'movehit' if contact=='movehit' else m[1]
                    continue
                m = re.fullmatch(r'command\s*=\s*"(a|b|c|holddown|holdfwd)"',expr)
                if m:
                    buttons.add(m[1])
                    continue
                m = re.fullmatch(r'time\s*(>=|>)\s*(\d+)',expr)
                if m:
                    minimum_tick=max(minimum_tick,int(m[2])+(m[1]=='>'))
                    continue
                if re.fullmatch(r'var\(2\)\s*(?:=\s*0|!=\s*1)',expr):
                    base_form=True
                    continue
                break
            else:
                slot=GROUND_BUTTONS.get(frozenset(buttons))
                if slot and owner is not None and contact and owner!=target:
                    result[owner].append((target,dict(input=slot,firstTick=minimum_tick,
                        hitOnly=contact=='movehit',baseFormOnly=base_form)))
    return result


def routes_from_state(state):
    for body in re.split(r'(?im)^\s*\[state\b[^\]]*\]',state)[1:]:
        lines = [s.partition(';')[0].strip().lower() for s in body.splitlines()]
        props = {}
        for line in lines:
            key, sep, value = line.partition('=')
            if sep:props.setdefault(key.strip(),[]).append(value.strip())
        if props.get('type')!=['changestate']:continue
        target=props.get('value',[''])[0]
        if not target.isdigit():continue
        if set(k for k in props if k.startswith('trigger')) != {'trigger1','triggerall'}:continue
        predicates=props['triggerall']+props['trigger1']
        contact=None; first=0; cmds=[]; guarded_form=False
        for x in predicates:
            test=re.fullmatch(r'(movecontact|movehit)\s*(?:=|>=)\s*1',x)
            if test:contact=test[1];continue
            test=re.fullmatch(r'time\s*(>|>=)\s*(\d+)',x)
            if test:first=max(first,int(test[2])+int(test[1]=='>'));continue
            if re.fullmatch(r'var\(2\)\s*(?:=\s*0|!=\s*1)',x):
                guarded_form=True;continue
            test=re.fullmatch(r'command\s*=\s*"(a|b|c|holddown|holdfwd)"',x)
            if test:cmds.append(test[1]);continue
            break
        else:
            key=frozenset(cmds)
            # Keep the middle and strong source buttons distinguishable. The
            # latter uses forward+heavy on Voyage's two-strength layout.
            slot=GROUND_BUTTONS.get(key)
            if slot and contact:
                yield int(target),dict(input=slot,firstTick=first,hitOnly=contact=='movehit',baseFormOnly=guarded_form)


def direct_strike(state, air, fields, animation, fit):
    chunks=re.split(r'(?im)^\s*\[state\b[^\]]*\]',state)
    header=fields(chunks[0])
    if header.get('type','').upper() not in ('S','C') or not header.get('anim','').isdigit():return
    number=int(header['anim'])
    if number not in air:return
    frames=animation(air[number])
    if not frames or any(f[0]>=1000 for f in frames):return
    durations=[max(1,f[4]) for f in frames]
    offsets={}
    for chunk in chunks[1:]:
        ctl=fields(chunk)
        kind=ctl.get('type','').lower()
        if kind in ('hitdef','changestate','playsnd','explod','statetypeset'):continue
        if kind != 'posadd' or 'y' in ctl or not re.fullmatch(r'-?\d+(?:\.\d+)?',ctl.get('x','')):return
        for k,expr in ctl.items():
            if k in ('type','x'):continue
            if not re.fullmatch(r'trigger\d+',k):return
            m=re.fullmatch(r'(time|animelem|animtime)\s*=\s*(\d+)',expr.lower())
            if not m:return
            when=int(m[2])
            if m[1]=='animelem':
                if not 1<=when<=len(frames):return
                when=sum(durations[:when-1])
            elif m[1]=='animtime':
                if when!=0:return
                when=sum(durations)-1
            offsets[when]=offsets.get(when,0)+units(float(ctl['x']),fit)
    try:
        hit=ordinary_hit(frames,state,fields)
    except (KeyError,ValueError):
        return
    return frames,number,dict(kind='normal',stance='stand' if header['type'].upper()=='S' else 'crouch',
                              hits=[hit],durations=durations,sfx='swing',
                              voyageSteps=[[t,v] for t,v in sorted(offsets.items())])


def install(moves,slots,bindings,states,air,fields,animation,fit,command_program):
    global_routes=command_cancels(command_program)
    playable = {b['state']:slot for slot,b in bindings.items()
                if 'state' in b and slot in moves and moves[slot]['kind']=='normal'
                and not b.get('form') and not b.get('implementation')}
    # Follow already reachable states outward. A visual without an incoming
    # control route never becomes a selectable or CPU-usable technique.
    pending=list(playable)
    for state in pending:
        slot=playable[state]
        routes=[]
        for target, route in [*global_routes.get(state,()),*routes_from_state(states.get(state,''))]:
            # CMD controllers precede the current state's controllers. A
            # later branch still matters on block or outside an earlier form
            # or timing restriction. Skip only a wholly shadowed branch.
            if any(r['input']==route['input'] and r['firstTick']<=route['firstTick']
                   and (not r['hitOnly'] or route['hitOnly'])
                   and (not r['baseFormOnly'] or route['baseFormOnly']) for r in routes):
                continue
            if target not in playable and 200<=target<600:
                strike=direct_strike(states.get(target,''),air,fields,animation,fit)
                if strike:
                    frames,anim,move=strike
                    key='contact_'+str(target)
                    label={'lightA':'輕擊','heavy':'重擊','heavyFwd':'前重擊','crouchLight':'下段輕擊',
                           'crouchHeavy':'下段重擊','crouchHeavyFwd':'斜前下重擊'}[route['input']]
                    moves[key]=dict(move,name=label+'追擊',anim=key)
                    slots[key]=frames
                    bindings[key]=dict(state=target,action=anim)
                    playable[target]=key
                    pending.append(target)
            if target not in playable:continue
            routes.append(dict(**route,to=playable[target]))
        if routes:
            moves[slot]['voyageCancels']=routes
            bindings[slot]['contactCancels']=routes

def connect_registered(actor,record,source,fields,sections):
    """Link CMD and local contact branches after every edition move is installed."""
    from pathlib import Path
    definition=Path(source)/record['source']
    files=fields(definition.read_text('latin1'))
    directory=definition.parent
    states=sections((directory/files['cns']).read_text('latin1'),'statedef')
    global_routes=command_cancels((directory/files['cmd']).read_text('latin1'))
    by_state=defaultdict(list)
    for slot,binding in record['bindings'].items():
        move=actor['moves'].get(slot)
        if not move or move['kind']!='normal' or move['stance']=='air':
            continue
        if isinstance(binding,dict):
            if binding.get('form') or binding.get('implementation') or 'state' not in binding:
                continue
            number=binding['state']
        elif isinstance(binding,list) and binding:
            number=binding[0]
        else:
            continue
        if number in states:
            by_state[number].append(slot)
    for source_state,openers in by_state.items():
        for opener in openers:
            move=actor['moves'][opener]
            added=[]
            for target,route in [*global_routes.get(source_state,()),*routes_from_state(states[source_state])]:
                if target not in by_state:
                    continue
                current=move.get('voyageCancels',[])
                if any(old['input']==route['input'] and old['firstTick']<=route['firstTick'] and
                       (not old['hitOnly'] or route['hitOnly']) and
                       (not old['baseFormOnly'] or route['baseFormOnly']) for old in [*current,*added]):
                    continue
                # Prefer the ordinary move over a dash alias for the same
                # state. An explicit repeat should restart its own entry pose.
                preferred=opener if target==source_state else by_state[target][0]
                added.append(dict(**route,to=preferred))
            if added:
                move.setdefault('voyageCancels',[]).extend(added)
                binding=record['bindings'][opener]
                if isinstance(binding,dict):
                    binding['contactCancels']=list(move['voyageCancels'])
