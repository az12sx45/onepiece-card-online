"""The grounded neutral-special route for each additional body edition.

Each part is (AIR/state number, ordinary hit definition, first active AIR
elements). Follow-ups requiring a command or a hit-confirm are separate routes.
"""
import re


ROUTES = {
    "Brook": ("波爾卡連突", [(1000,0,[3,5,7,9,11])]),
    "NicoRobin": ("百花掌", [(1000,0,[5])]),
    "Franky": ("強力右拳", [(1300,0,[4])]),
    "Buggy": ("四分五裂車", [(1600,None,[]),(1610,0,[1]),(1620,0,[1])]),
    "MonkeyDGarp": ("愛之拳", [(1010,0,[4])]),
    "Mr2_Bon_Kure": ("爆擊連踢", [(1600,0,[4,6,8,10,12,14,16]),(1601,0,[3])]),
    "Perona": ("熊西衝擊", [(1000,None,[]),(1001,None,[]),(1002,0,[2])]),
    "Mr3_Galdino": ("燭火攻擊", [(1100,0,[5,7,9,11,13])]),
    "Ace": ("火焰迴旋踢", [(1500,0,[7])]),
    "Kuro": ("貓爪旋風", [(1200,None,[]),(1201,0,[2,4])]),
    "GeckoMoria": ("大剪斬", [(1000,1,[4])]),
}


def build_special(name, air, states, parse_fields, animation):
    label, parts = ROUTES[name]
    poses, hits, starts = [], [], []
    for action, hit_index, elements in parts:
        frames = animation(air[action])
        starts.append(len(poses))
        source = states[action]
        controllers = [parse_fields(block) for block in re.split(r'(?mi)^\s*\[state[^\]]*\]',source)]
        definitions = [row for row in controllers if row.get('type','').lower() == 'hitdef']
        if hit_index is not None:
            hit = definitions[hit_index]
            damage = int(hit['damage'].split(',')[0].strip())
            for elem in elements:
                ix = elem-1
                if ix < 0 or ix >= len(frames) or not frames[ix][6]:
                    raise ValueError(f'{name}/{action}/{elem}: expected actor collision boxes')
                boxes = []
                while ix < len(frames) and frames[ix][6]:
                    rects = frames[ix][6]
                    x1=min(min(r[0],r[2]) for r in rects)
                    x2=max(max(r[0],r[2]) for r in rects)
                    y1=min(min(r[1],r[3]) for r in rects)
                    y2=max(max(r[1],r[3]) for r in rects)
                    boxes.append([x1,-y2,x2-x1+1,y2-y1+1])
                    ix+=1
                first = len(poses)+elem-1
                def number(field, fallback):
                    value=hit.get(field,'').split(',')[0].strip()
                    return abs(float(value)) if re.fullmatch(r'[-+.\d]+',value) else fallback
                hits.append(dict(frames=[first,first+len(boxes)-1],box=boxes[0],frameBoxes=boxes,
                                 damage=damage,guard='low' if hit.get('ground.type','').lower()=='low' else 'mid',
                                 hitstun=number('ground.hittime',14),blockstun=number('guard.hittime',9),
                                 push=number('ground.velocity',4),hitstop=number('pausetime',5),spark='heavy'))
        poses.extend(frames)
    move = dict(name=label,anim='specialN',kind='special',stance='stand',
                durations=[max(1,f[4]) for f in poses],hits=hits,
                sfx='swingHeavy',reachNotHurt=True)
    if name=='Buggy':
        move['motion']=[[starts[1],2.8,0],[starts[2],0,0]]
    elif name=='Perona':
        move['motion']=[[starts[1],1.6,3.6],[starts[2],0,0]]
    return poses,move,dict(state=parts[0][0],actions=[p[0] for p in parts],implementation='voyage-grounded-neutral')
