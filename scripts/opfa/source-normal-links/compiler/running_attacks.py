"""Map each edition's running buttons to the corresponding authored attack."""
import re
from source_melee import blocks, compile_move


def commands(program):
    marker = re.split(r'(?im)^\s*\[statedef\s+-1\s*\]', program, maxsplit=1)
    if len(marker) != 2:
        return {}
    result = {}
    for ctrl in blocks(re.split(r'(?im)^\s*\[statedef\b', marker[1], maxsplit=1)[0]):
        if ctrl['type'] != ['changestate'] or not re.fullmatch(r'\d+',ctrl['value'][0]):
            continue
        for group in [key for key in ctrl if re.fullmatch(r'trigger[1-9]\d*',key)]:
            tests = {re.sub(r'\s+', '', clause).strip('()')
                     for row in ctrl['triggerall'] + ctrl[group] for clause in row.split('&&')}
            if 'stateno=100' not in tests:
                continue
            for button in ('a','b'):
                allowed = {'stateno=100','command="'+button+'"','statetype=s','statetype!=a',
                           'var(2)!=1','var(2)=0','!ishelper'}
                clock = 0
                for test in tests - allowed:
                    m = re.fullmatch(r'time(>=|>)(\d+)',test)
                    if not m:
                        break
                    clock=max(clock,int(m[2])+int(m[1]=='>'))
                else:
                    if 'command="'+button+'"' in tests:
                        result.setdefault(button,(int(ctrl['value'][0]),clock))
    return result


def install(cmd, states, air, fit, fields, animation, moves, bindings, attach_frames, *, prior_heavy=False):
    routes={}
    for button,(state,earliest) in commands(cmd).items():
        if button=='b' and prior_heavy:
            continue
        strike=compile_move(states.get(state,''),air,fit,fields,animation)
        if not strike:
            continue
        action,frames,move=strike
        slot='dashLight' if button=='a' else 'dashHeavy'
        if slot in moves:
            continue
        anim=attach_frames(slot,action,frames,button)
        if not anim:
            continue
        moves[slot]=dict(move,anim=anim,name='衝刺輕擊' if button=='a' else '衝刺重擊',
                         voyageSourceState=state)
        bindings[slot]=dict(state=state,action=action)
        routes['light' if button=='a' else 'heavy']=dict(slot=slot,after=earliest)
    return routes
