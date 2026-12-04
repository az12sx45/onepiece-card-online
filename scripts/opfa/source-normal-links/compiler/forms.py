"""Compile the supplied original body performances for Voyage's form switch."""
import re
from fighter_proportions import units


FORM_EDITIONS = {
    'Kaku': ('長頸鹿', 'Kaku_KirinMode.cns', {
        'lightA': (2200,'麒麟雙刀'), 'lightB': (2201,'雙刀追加'), 'heavy': (2210,'麒麟踢'),
        'crouchLight': (2205,'頸擊'), 'crouchHeavy': (2215,'上挑踢'), 'airLight': (2400,'空中雙刀'),
        'airHeavy': (2410,'空中踢擊'), 'specialN': (2500,'鼻槍')}),
    'Jabura': ('人狼', 'Jabura_InuInuMode.cns', {
        'lightA': (2200,'狼爪'), 'heavy': (2210,'狼牙踢'), 'crouchLight': (2205,'低位爪擊'),
        'airLight': (2400,'空中狼爪'), 'airHeavy': (2410,'空中狼踢'), 'specialN': (2300,'指槍')}),
    'Sengoku': ('大佛', 'Sengoku_BuddaMode.cns', {
        'lightA': (2200,'大佛正拳'), 'lightB': (2201,'正拳追加'), 'heavy': (2210,'大佛掌打'),
        'airLight': (2400,'空中佛拳'), 'airHeavy': (2410,'空中佛掌'), 'specialN': (2300,'突進佛掌')})
}


def active_element(trigger, frames):
    elem = re.fullmatch(r'animelem\s*=\s*(\d+)', trigger, re.I)
    if elem:
        return int(elem[1])-1
    window = re.fullmatch(r'time\s*=\s*\[(\d+)\s*,\s*(\d+)\]', trigger, re.I)
    if window:
        ticks = 0
        for i, frame in enumerate(frames):
            ticks += max(1, frame[4])
            if ticks > int(window[1]):return i
    raise ValueError('Unmapped attack timing '+trigger)


def ordinary_hit(frames, state, fields, short_hop=False):
    controllers = [fields(c) for c in re.split(r'(?im)^\s*\[state\b[^\]]*\]', state)]
    definition, = [c for c in controllers if c.get('type','').lower() == 'hitdef']
    first = active_element(definition['trigger1'], frames)
    return hit_window(frames, definition, first, len(frames), short_hop)


def hit_window(frames, definition, first, stop, short_hop=False):
    while first < stop and not frames[first][6]:
        first += 1
    boxes = []
    for frame in frames[first:stop]:
        if not frame[6]:break
        xx = [x for b in frame[6] for x in (b[0],b[2])]
        yy = [y for b in frame[6] for y in (b[1],b[3])]
        boxes.append([min(xx),-max(yy),max(xx)-min(xx)+1,max(yy)-min(yy)+1])
    if not boxes:raise ValueError('Source attack has no active contact')
    # var(4) distinguishes a short hop from a held jump in common1.cns.
    def select_hop(value):
        pattern = r'ifelse\(\(var\(4\)\s*=\s*1\),\s*(-?[\d.]+),\s*(-?[\d.]+)\)'
        return re.sub(pattern, lambda m: m[1] if short_hop else m[2], value, flags=re.I)
    velocity = [float(n) for n in select_hop(definition['ground.velocity']).strip().rstrip(',').split(',')]
    def scalar(key, default):return int(select_hop(definition.get(key,str(default))).split(',')[0].strip())
    guardflag = definition.get('guardflag','MA').upper()
    hit=dict(frames=[first,first+len(boxes)-1], box=boxes[0], frameBoxes=boxes,
             damage=scalar('damage',0), hitstun=scalar('ground.hittime',14), blockstun=scalar('guard.hittime',9),
             guard='low' if 'H' not in guardflag and 'L' in guardflag else 'mid',
             push=abs(velocity[0]),hitstop=scalar('pausetime',5),spark='heavy')
    if len(velocity)>1 and velocity[1]<0:hit['launch']=[abs(velocity[0]),-velocity[1]]
    return hit


def body_bounds(air, action):
    # The first neutral element describes the body independent of the crest,
    # coat or weapons extending above its head.
    first = re.split(r'(?m)^\s*-?\d+\s*,', air[action], maxsplit=1)[0]
    rects = [list(map(int,m)) for m in re.findall(r'(?im)^\s*clsn2\[\d+\]\s*=\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+)',first)]
    if not rects:raise ValueError('Missing form body bounds '+str(action))
    return max(max(abs(b[0]),abs(b[2])) for b in rects), max(-min(b[1],b[3]) for b in rects)


def install(name, folder, moves, slots, bindings, air, fit, fields, sections, animation):
    if name not in FORM_EDITIONS:return None
    title, file, attacks = FORM_EDITIONS[name]
    states=sections((folder/file).read_text('latin1'),'statedef')
    stance={'S':'stand','C':'crouch','A':'air'}
    routes={}
    hop_moves={}
    for slot,(action,label) in attacks.items():
        state=states[action]
        header=fields(re.split(r'(?im)^\s*\[state\b',state,maxsplit=1)[0])
        which=int(header['anim']); frames=animation(air[which]); key='form_'+slot
        hit=ordinary_hit(frames,state,fields)
        moves[key]=dict(name=label, anim=key, kind='special' if slot=='specialN' else 'normal',
                        stance=stance[header['type'].upper()],durations=[max(1,f[4]) for f in frames],
                        hits=[hit],sfx='swingHeavy',reachNotHurt=True)
        slots[key]=frames;routes[slot]=key
        bindings[key]=dict(state=action,action=which,form=title)
        if header['type'].upper() == 'A':
            hop = key+'_short'
            moves[hop] = dict(moves[key], hits=[ordinary_hit(frames,state,fields,short_hop=True)],voyageStateId=hop)
            hop_moves[slot] = hop
    if 'lightB' in routes:moves[routes['lightA']]['chain']=['lightB']
    for base,action,active,tick,pose in [('specialB',220,True,8,'stand'),('specialB',225,False,0,'stand'),
                                        ('airSpecial',620,True,9,'air'),('airSpecial',625,False,0,'air')]:
        key='form_'+str(action);frames=animation(air[action]);slots[key]=frames
        move=dict(name=('變身・' if active else '解除・')+title, anim=key,kind='special',stance=pose,
                  durations=[max(1,f[4]) for f in frames],hits=[],sfx='swing',voyageChange=dict(tick=tick,active=active),
                  voyageStateId=key)
        moves[key]=move
        if active:moves[base]=move
        else:routes[base]=key
        bindings[key]=dict(state=action,action=action,changesFormAt=tick)
    animations={}
    for slot,num in dict(idle=2000,walk=2020,crouch=2011,jump=2041,dash=2101,backdash=2105,
                         guard=2130,guardLow=2131,hit=6000,hitHeavy=6010,launched=6030,down=6110,
                         getup=6120,dizzy=6300).items():
        key='form_'+slot
        slots[key]=animation(air[num]);animations[slot]=key
    width,height=body_bounds(air,2000);_,low=body_bounds(air,2011)
    body=dict(width=units(width,fit),height=units(height,fit),crouchHeight=units(low,fit),
              neck=units(round(height*.8),fit))
    return dict(name=title,body=body,moves=routes,shortHopMoves=hop_moves,animations=animations)
