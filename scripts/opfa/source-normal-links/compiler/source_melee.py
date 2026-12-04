"""Compile contact attacks for editions drawn with their existing Voyage actor.

The command table chooses the reachable state. CNS supplies displacement and
hit properties. AIR supplies duration and strike rectangles. Sprite selection
always stays within the current edition, including when an AIR bank is absent.
"""
import re
from collections import defaultdict

from contact_routes import command_cancels, routes_from_state
from fighter_proportions import fit_box, units
from forms import active_element, hit_window
from surge_and_sword import body_sequence


# Only editions with a corresponding ordinary-form Voyage illustration.
# East Blue, Amaru and Sogeking have different costumes or body shapes.
PROFILES = {
    'Luffy_v2': ('luffy', '魯夫', '草帽海賊團・船長'),
    'ZoroRoronoa': ('zoro', '索隆', '三刀流劍士'),
    'Sanji': ('sanji', '香吉士', '黑腳・海上廚師'),
    'Kurohige': ('blackbeard', '黑鬍子', '黑暗果實・提奇'),
    'Nami': ('nami', '娜美', '草帽海賊團・航海士'),
    'Chopper': ('chopper', '喬巴', '藍鼻子的船醫'),
    'Kizaru': ('kizaru', '黃猿', '海軍上將・光速踢'),
    'Aokiji': ('aokiji', '青雉', '海軍上將・冰結'),
    'Smoker': ('smoker', '斯摩格', '白獵人・十手'),
    'Magellan': ('magellan', '麥哲倫', '推進城・毒人'),
    'Xdrake': ('drake', 'X・多雷古', '赤旗・雙持兵刃'),
    'Vivi': ('vivi', '薇薇', '阿拉巴斯坦・孔雀鋸'),
    'RobLucci': ('lucci', '羅布・路基', 'CP9・六式'),
    'Wapol': ('wapol', '瓦波爾', '磁鼓王國・吞吞果實'),
    'Shiki': ('shiki', '獅鬼', '金獅子・雙刀'),
    'BartholomewKuma': ('kuma', '大熊', '暴君・肉球果實'),
    'Mihawk': ('mihawk', '密佛格', '鷹眼・黑刀'),
    'Ivankov': ('ivankov', '伊娃柯夫', '卡馬帕卡・新人妖拳法'),
    'BoaHancock': ('hancock', '漢考克', '九蛇海賊團・船長'),
    'EustassKid': ('kid', '尤斯塔斯・基德', '基德海賊團・近身連斬'),
    'Shirohige': ('whitebeard', '白鬍子', '愛德華・紐蓋特'),
    'Akainu': ('akainu', '赤犬', '海軍上將・熔岩拳'),
}
DIRECT = {
    'lightA': ('a', 'S', False), 'heavy': ('b', 'S', False),
    'crouchLight': ('a', 'C', True), 'crouchHeavy': ('b', 'C', True),
    'airLight': ('a', 'A', False), 'airHeavy': ('b', 'A', False),
}


def blocks(text):
    for block in re.split(r'(?im)^\s*\[state\b[^\]]*\]', text)[1:]:
        result = defaultdict(list)
        for line in block.splitlines():
            key, equal, val = line.partition(';')[0].partition('=')
            if equal:
                result[key.strip().lower()].append(val.strip().lower())
        yield result


def unreachable_helpers(folder, definition, candidates):
    """Prove an absent helper from this DEF's entire loaded state set."""
    ids = set()
    sources = {name for key,name in definition.items()
               if key in ('cmd','cns','stcommon') or re.fullmatch(r'st\d*',key)}
    if not definition.get('stcommon'):
        return set()
    for name in sorted(sources):
        path = folder / name
        if not path.is_file():
            return set()
        for ctrl in blocks(path.read_text('latin1')):
            if ctrl.get('type') != ['helper']:
                continue
            value = ctrl.get('id',['0'])
            if len(value) != 1 or not value[0].isdigit():
                return set()
            ids.add(int(value[0]))
    return candidates - ids


def neutral_inputs(command, absent_helpers=frozenset(), buttons=None):
    """Resolve only unconditional player-control routes, keeping CMD priority."""
    start = re.split(r'(?im)^\s*\[statedef\s+-1\s*\]', command, maxsplit=1)
    if len(start) != 2:
        return {}
    dispatch = re.split(r'(?im)^\s*\[statedef\b', start[1], maxsplit=1)[0]
    result = {}
    for ctrl in blocks(dispatch):
        if ctrl['type'] != ['changestate'] or len(ctrl['value']) != 1 or not ctrl['value'][0].isdigit():
            continue
        target = int(ctrl['value'][0])
        if not 200 <= target < 700:
            continue
        for group in [k for k in ctrl if re.fullmatch(r'trigger[1-9]\d*', k)]:
            clauses = [re.sub(r'\s+', '', part).strip('()') for expr in ctrl['triggerall'] + ctrl[group]
                       for part in expr.split('&&')]
            clauses = [c for c in clauses if c not in absent_helpers]
            if 'ctrl' not in clauses or any(c not in {
                'ctrl','statetype!=a','statetype=s','statetype=c','statetype=a',
                'command="a"','command="b"','command="c"','command="holddown"',
                'command!="a"','command!="b"','command!="c"'
            } for c in clauses):
                continue
            for slot,(button,stance,down) in (buttons or DIRECT).items():
                is_air = 'statetype=a' in clauses
                if ('statetype=s' in clauses and stance!='S') or ('statetype=c' in clauses and stance!='C'):
                    continue
                if (stance == 'A') != is_air or down != ('command="holddown"' in clauses):
                    continue
                if 'command="' + button + '"' not in clauses or 'command!="' + button + '"' in clauses:
                    continue
                if any('command="' + other + '"' in clauses for other in ('a','b','c') if other != button):
                    continue
                result.setdefault(slot, target)
    return result


def at_tick(expr, durations):
    test = re.fullmatch(r'(time|animelem|animtime)\s*=\s*(\d+)', expr)
    if not test:
        return None
    key, count = test[1], int(test[2])
    if key == 'time':
        return count
    if key == 'animelem' and 1 <= count <= len(durations):
        return sum(durations[:count-1])
    if key == 'animtime' and count == 0:
        return sum(durations)-1
    return None


def source_contacts(ctrl, frames, fit):
    """Each fresh activation re-arms the HitDef unless contact latches it."""
    durations = [f[4] for f in frames]
    latched = ground_only = False
    earliest, latest = 0, sum(durations) - 1
    for raw in ctrl.get('triggerall', []):
        clause = re.sub(r'\s+', '', raw)
        if clause in ('!movecontact','movecontact=0'):
            latched = True
        elif clause == 'p2statetype!=a':
            ground_only = True
        elif match := re.fullmatch(r'time=\[(\d+),(\d+)\]', clause):
            earliest, latest = max(earliest,int(match[1])), min(latest,int(match[2]))
        else:
            raise ValueError('Unknown HitDef prerequisite')
    starts = []
    for key, values in ctrl.items():
        if not re.fullmatch(r'trigger[1-9]\d*', key):
            continue
        if len(values) != 1:
            raise ValueError('Compound hit trigger')
        element = active_element(values[0], frames)
        if not 0 <= element < len(frames):
            raise ValueError('Hit trigger outside animation')
        if earliest <= sum(durations[:element]) <= latest:
            starts.append(element)
    starts = sorted(set(starts))
    if not starts:
        raise ValueError('Unreachable hit trigger')
    definition = {name:vals[0] for name,vals in ctrl.items() if vals}
    hits = []
    for first, stop in zip(starts, starts[1:] + [len(frames)]):
        if not any(f[6] for f in frames[first:stop]):
            continue
        hit = hit_window(frames, definition, first, stop)
        hit['box'] = fit_box(hit['box'],fit)
        hit['frameBoxes'] = [fit_box(b,fit) for b in hit['frameBoxes']]
        if ground_only:
            hit['voyageGroundTarget'] = True
        hits.append(hit)
    if latched and len(hits)>1:
        first, last = hits[0]['frames'][0], hits[-1]['frames'][1]
        boxes = {hit['frames'][0]+i:box for hit in hits for i,box in enumerate(hit['frameBoxes'])}
        shared = dict(hits[0],frames=[first,last],frameBoxes=[boxes.get(i,[0,0,0,0]) for i in range(first,last+1)])
        gaps = [i for i in range(first,last+1) if i not in boxes]
        if gaps:
            shared['voyageInactiveFrames'] = gaps
        return [shared]
    return hits


def previous_state_pair(controllers, frames, fit):
    # Exactly one branch can arm. A helper or a third alternative requires
    # its own implementation. Never play the two HitDefs as consecutive blows.
    branches = []
    for controller in controllers:
        conditions = list(controller['triggerall'])
        matches = [(condition, re.fullmatch(r'prevstateno\s*(!=|=)\s*\[(\d+),\s*(\d+)\]', condition))
                   for condition in conditions]
        gates = [(condition, match) for condition, match in matches if match]
        if len(gates) != 1:
            return
        expression, gate = gates[0]
        conditions.remove(expression)
        clean = controller.copy()
        clean['triggerall'] = conditions
        for clause in clean.get('trigger1', []):
            window=re.fullmatch(r'time\s*=\s*\[(\d+),\s*(\d+)\]',clause)
            if window:
                first=int(window[1])
                boundaries={sum(f[4] for f in frames[:i]) for i in range(len(frames))}
                if first not in boundaries:
                    return
        hits = source_contacts(clean, frames, fit)
        branches.append((gate[1],int(gate[2]),int(gate[3]),hits))
    if len(branches)!=2 or {b[0] for b in branches}!={'=','!='} or branches[0][1:3]!=branches[1][1:3]:
        return
    return [dict(hit,voyagePreviousState=dict(inside=op=='=',min=lo,max=hi))
            for op,lo,hi,hits in branches for hit in hits]


def compile_move(text, air, fit, fields, animation, *, allow_previous=False):
    header = fields(re.split(r'(?im)^\s*\[state\b', text, maxsplit=1)[0])
    stance = header.get('type','').upper()
    if stance not in ('S','C','A') or not header.get('anim','').isdigit():
        return
    number = int(header['anim'])
    if number not in air:
        return
    frames = animation(air[number])
    if not frames or any(row[4] <= 0 for row in frames):
        return
    durations = [row[4] for row in frames]
    steps, velocities = defaultdict(int), {}
    drag = None
    hits = []
    controllers = list(blocks(text))
    definitions = [c for c in controllers if c['type']==['hitdef']]
    use_pair = allow_previous and len(definitions)==2
    if use_pair:
        try:
            hits = previous_state_pair(definitions, frames, fit)
        except (ValueError, KeyError):
            return
        if not hits:
            return
    for ctrl in controllers:
        kind = ctrl['type'][0] if ctrl['type'] else ''
        if kind == 'hitdef':
            if use_pair:continue
            if hits:
                return
            try:
                hits = source_contacts(ctrl, frames, fit)
            except (ValueError,KeyError):
                return
        elif kind in ('changestate','explod','modifyexplod','removeexplod','playsnd','statetypeset'):
            continue
        elif kind in ('posadd','velset','velmul'):
            if ctrl.get('y') not in (None,['0']) or not re.fullmatch(r'-?\d+(?:\.\d+)?', ctrl.get('x',[''])[0]):
                return
            groups = [k for k in ctrl if k.startswith('trigger')]
            if any(not re.fullmatch(r'trigger[1-9]\d*', k) or len(ctrl[k])!=1 for k in groups) or not groups:
                return
            value = float(ctrl['x'][0])
            if kind == 'velmul':
                if drag is not None or len(groups)!=1:
                    return
                when=ctrl[groups[0]][0]
                first = re.fullmatch(r'time\s*(>|>=)\s*(\d+)', when)
                if first is None and when != '1':
                    return
                drag = (int(first[2]) + int(first[1] == '>') if first else 0, value)
            else:
                whens={at_tick(ctrl[k][0],durations) for k in groups}
                if None in whens:return
                for tick in whens:
                    if kind == 'posadd':
                        steps[tick] += units(value,fit)
                    else:
                        velocities[tick] = value
        else:
            return
    if not hits:
        return
    move = dict(kind='normal',stance={'S':'stand','C':'crouch','A':'air'}[stance],sfx='swing',
                hits=hits,durations=durations)
    if steps:
        move['voyageSteps'] = sorted(steps.items())
    if velocities:
        move['voyageVelocity'] = sorted(velocities.items())
    if drag:
        move.update(voyageDrag=drag[1],voyageDragFrom=drag[0])
    return number, frames, move


def install(actor,clip,folder,definition,fit,fields,sections,animation):
    states = sections((folder / definition['cns']).read_text('latin1'),'statedef')
    air = sections((folder / definition['anim']).read_text('latin1'),'begin action')
    cmd = (folder / definition['cmd']).read_text('latin1')
    from_cmd = command_cancels(cmd)
    bindings = {}
    playable = {}
    moves = actor['moves']
    base_poses = {slot: move['anim'] for slot,move in moves.items()}
    def add(slot, number, pose_slot):
        attack = compile_move(states.get(number,''),air,fit,fields,animation,allow_previous=True)
        if not attack or pose_slot not in base_poses:
            return False
        anim, frames, move = attack
        key,_ = body_sequence(actor,clip,{anim:frames},anim,base_poses[pose_slot],fit)
        title = moves.get(slot,{}).get('name') or (moves[pose_slot]['name'] + '・追擊')
        moves[slot] = dict(move,name=title,anim=key,voyageSourceState=number)
        playable[number] = slot
        bindings[slot] = dict(state=number,action=anim)
        return True

    helper_ids = {int(m) for m in re.findall(r'(?i)numhelper\((\d+)\)\s*=\s*0', cmd)}
    proven = unreachable_helpers(folder, definition, helper_ids) if helper_ids else set()
    for slot,number in neutral_inputs(cmd, {f'numhelper({n})=0' for n in proven}).items():
        if slot in moves:
            add(slot,number,slot)
    pending = list(playable)
    for number in pending:
        slot = playable[number]
        routes = []
        for target, route in [*from_cmd.get(number,()), *routes_from_state(states.get(number,''))]:
            if target == number or not 200 <= target < 700:
                continue
            if any(r['input']==route['input'] and r['firstTick']<=route['firstTick']
                   and (not r['hitOnly'] or route['hitOnly'])
                   and (not r['baseFormOnly'] or route['baseFormOnly']) for r in routes):
                continue
            if target not in playable:
                pose = {'heavyFwd':'heavy','crouchHeavyFwd':'crouchHeavy','lightA':'lightB'}.get(route['input'],route['input'])
                if not add('contact_'+str(target),target,pose):
                    continue
                pending.append(target)
            routes.append(dict(**route,to=playable[target]))
        if routes:
            moves[slot]['voyageCancels'] = routes
            bindings[slot]['contactCancels'] = routes
    if not bindings:
        raise ValueError((folder.name,'No verified source commands for this edition'))
    return bindings
