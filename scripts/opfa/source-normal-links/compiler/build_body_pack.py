"""Build native One Piexel fighter data from the credited OPFA body sheets.

Only reviewed body actions are packed. State controllers and effects not yet
implemented have no binding. The generated registry is for integration builds.
"""
import argparse
import hashlib
import io
import json
import re
import struct
from pathlib import Path
from PIL import Image, ImageDraw
from attached_strike import build_attached_strike
from ground_specials import build_special
from forms import install as install_forms
from voyage_editions import build as build_voyage_editions
from contact_routes import install as install_contact_routes
from armored_captain import build as build_armored_captain
import crew_attacks
import three_strengths
import running_attacks
from held_strikes import install as install_held_strike, extend_engine, extend_presentation
from fighter_proportions import CARD_PIXELS_PER_UNIT, FITS, fit_card, fit_move_geometry, fit_sprite, units

# Sources: CREDITS Team One Piece.txt, Original Sprite Sheet Creations.
AUTHORS = {
    "Kalifa": ("卡莉法", "CP9・泡泡果實", "Viktor & Oonquil"),
    "Arlong": ("惡龍", "魚人空手道", "Oonquil"),
    "Jozu": ("喬茲", "鑽石之軀", "Oonquil"),
    "Sengoku": ("戰國", "海軍元帥", "Oonquil"),
    "Wiper": ("瓦夷帕", "香狄亞戰士", "Oonquil"),
    "Tashigi": ("達絲琪", "海軍劍士", "Oonquil"),
    "JesusBurgess": ("伯吉斯", "格鬥冠軍", "Oonquil"),
    "MissDoublefinger": ("雙手指", "荊棘果實", "Oonquil"),
    "Mr1_Daz_Bones": ("達茲・波尼斯", "斬人", "Oonquil"),
    "Jabura": ("賈布拉", "狼之六式", "Viktor & Oonquil"),
    "Kaku": ("卡古", "四刀流", "Uchila96 & Oonquil"),
}
# Additional editions expressly listed under Original Sprite Sheet Creations.
# Entries describe the supplied body, independently of music, portraits and FX.
EXTRA = {
    "Brook": ("布魯克", "鼻唄劍士", "Intoxicados & Oonquil"),
    "NicoRobin": ("羅賓", "考古學家", "Diogiinhooo, Mikel8888 & Oonquil"),
    "Franky": ("佛朗基", "改造人", "Oonquil"),
    "Buggy": ("巴其", "東海・四分五裂果實", "Oonquil"),
    "MonkeyDGarp": ("卡普", "海軍英雄", "Soul Fire & Oonquil"),
    "Mr2_Bon_Kure": ("馮・克雷", "新人妖拳法", "Viktor & Oonquil"),
    "Perona": ("培羅娜", "幽靈公主", "Viktor & Oonquil"),
    "Mr3_Galdino": ("賈爾迪諾", "蠟燭果實", "Viktor & Oonquil"),
    "Ace": ("艾斯", "戴帽版本", "Oonquil"),
    "Kuro": ("克洛", "百計克洛", "Vbc"),
    "GeckoMoria": ("摩利亞", "影子果實", "Lucci85, d4rk_jin & Revolver"),
}
LOCOMOTION = dict(idle=0, walk=20, dash=100, backdash=105, crouch=11, jump=41,
                  guard=130, guardLow=131, hit=5000, hitHeavy=5010, launched=5030,
                  down=5110, getup=5120, dizzy=5300, win=181, intro=190)
NORMALS = dict(lightA=(200,"輕擊"), lightB=(210,"輕擊追加"), heavy=(220,"重擊"),
               crouchLight=(205,"蹲輕擊"), crouchHeavy=(225,"蹲重擊"),
               airLight=(600,"空中輕擊"), airHeavy=(620,"空中重擊"))
REGISTRY_SHA = "1dccdf808d1eb01e342b454a2bac9f7569816bfc1c42eefe6109b1eeffaa545c"

def fields(text):
    pairs = re.findall(r'(?m)^\s*([\w.]+)\s*=\s*([^;\r\n]+)', text)
    return {k.lower():v.strip() for k,v in pairs}

def nums(text):
    return [float(v.strip()) for v in text.split(",")]


def body_card(role, prepared, images):
    # Use only the credited body sheet, including for card illustrations.
    # Opening a source portrait/FX group here would introduce unrelated art.
    choices = {
        "face": ("idle",), "portrait": ("guard","idle"), "art": ("idle",),
        "cutin": ("heavy","lightA"), "cutin2": ("airHeavy","airLight"),
    }
    sequence = next(prepared[k] for k in choices[role] if prepared.get(k))
    pose = sequence[0] if role in ("art","face","portrait") else max(
        sequence,key=lambda frame: images[frame[0]][2].width)
    image = images[pose[0]][2]
    if role == "art":
        # All full-body cards use the same transform, including unusually
        # tall editions. No per-card fit-to-box stretching.
        scale = CARD_PIXELS_PER_UNIT
        resized = image.resize(tuple(max(1,round(n*scale)) for n in image.size),Image.Resampling.NEAREST)
        canvas = Image.new("RGBA",(384,384))
        left,top = (384-resized.width)//2,369-resized.height
        if left < 0 or top < 0:
            raise ValueError("Standing card exceeds the presentation area")
        canvas.alpha_composite(resized,(left,top))
        return canvas
    height = image.height
    if role in ("face","portrait"):
        fraction = 0.39 if role == "face" else 0.68
        image = image.crop((0,0,image.width,max(1,round(height*fraction))))
    target = (384,144) if role.startswith("cutin") else (384,384)
    ratio = min(target[0]/image.width,target[1]/image.height)
    resized = image.resize(tuple(max(1,round(n*ratio)) for n in image.size),Image.Resampling.NEAREST)
    canvas = Image.new("RGBA",target)
    canvas.alpha_composite(resized,((canvas.width-resized.width)//2,canvas.height-resized.height))
    return canvas

def sections(text, kind):
    chunks = re.split(r'(?mi)^\s*\[' + kind + r'\s+(-?\d+)\s*\][^\r\n]*', text)
    result = {}
    for key, data in zip(chunks[1::2], chunks[2::2]):
        result.setdefault(int(key), data)
    return result

def animation(text):
    frames = []
    defaults, boxes = [], None
    active = None
    for line in text.splitlines():
        line = line.split(';')[0].strip()
        head = re.fullmatch(r'clsn1(default)?\s*:\s*\d+', line, re.I)
        if head:
            active = []
            if head[1]:
                defaults = active
            else:
                boxes = active
        elif re.match(r'clsn1\s*\[', line, re.I):
            active.append([int(v) for v in line.split('=')[1].split(',')])
        elif re.match(r'^-?\d+\s*,', line):
            cols = [s.strip() for s in line.split(',')]
            g,n,x,y,t = map(int, cols[:5])
            frames.append((g,n,x,y,t,cols[5].upper() if len(cols)>5 else '', boxes if boxes is not None else defaults))
            boxes = None
    return frames

class SpriteBank:
    def __init__(self, path, act):
        colors = act.read_bytes()
        if len(colors) != 768:
            raise ValueError(f"Unexpected ACT palette: {act}")
        self.player_palette = b''.join(colors[s:s+3] for s in range(765,-1,-3))
        self.data = path.read_bytes()
        if self.data[:12] != b'ElecbyteSpr\0' or self.data[15] != 1:
            raise ValueError(f"Unsupported SFF: {path}")
        count, pos = struct.unpack_from('<II', self.data, 20)
        self.by_id = {}
        records = []
        palette = None
        for idx in range(count):
            nxt, length, x,y,g,n,link,shared = struct.unpack_from('<IIhhHHHB', self.data, pos)
            if length:
                start = pos+32
                end = start+length
                if end > len(self.data):
                    raise ValueError("Truncated sprite")
                new_palette = length >= 897 and self.data[end-769] == 12
                if new_palette and (not shared or palette is None):
                    palette = self.data[end-768:end]
                record = (start, end-769 if new_palette else end, palette)
            else:
                if link >= idx:
                    raise ValueError("Invalid linked sprite")
                record = records[link]
            records.append(record)
            self.by_id.setdefault((g,n), (x,y,record))
            pos = nxt

    def sprite(self, key):
        x,y,(start,end,palette) = self.by_id[key]
        if palette is None:
            raise ValueError(f"Missing palette for {key}")
        with Image.open(io.BytesIO(self.data[start:end]+b'\x0c'+palette)) as img:
            img.load()
            # This bank is used only for player body sprites in the approved actions.
            img.putpalette(self.player_palette)
            img.info['transparency'] = 0
            return x,y,img.convert('RGBA')

def build_actor(root, name, output):
    label, title, artist = (EXTRA if name in EXTRA else AUTHORS)[name]
    fit = FITS[name]
    folder = root/'chars'/name
    definition = fields((folder/(name+'.def')).read_text(encoding='latin1'))
    air = sections((folder/definition['anim']).read_text(encoding='latin1'), 'begin action')
    bank = SpriteBank(folder/definition['sprite'], folder/definition['pal1'])
    cns = (folder/definition['cns']).read_text(encoding='latin1')
    constants = fields(cns[:re.search(r'(?mi)^\s*\[statedef',cns).start()])
    states = sections(cns, 'statedef')
    ident = 'opfa-'+name.lower().replace('_','-')
    directory = output/ident/'sprites'
    directory.mkdir(parents=True, exist_ok=True)
    images, slots, moves = {}, {}, {}
    common = sections((folder / definition["stcommon"]).read_text(encoding="latin1"), "statedef")
    for slot, action in LOCOMOTION.items():
        if name in EXTRA and slot in ("dash","backdash"):
            entry = re.split(r'(?mi)^\s*\[state\b', states.get(action,common.get(action,"")))[0]
            anim = fields(entry).get("anim","")
            if anim.isdigit():
                action = int(anim)
        if name == "Franky" and slot == "intro":
            # State 190 immediately enters 191 at time 0. The unused tail
            # of animation 190 names two sprites absent from Franky's SFF.
            action = 191
        if action in air:
            slots[slot] = animation(air[action])
    bindings = {}
    normal_inputs = dict(NORMALS)
    if name in EXTRA:
        normal_inputs.update(lightB=(201,"輕擊追加"), heavy=(210,"重擊"),
                             crouchHeavy=(215,"蹲重擊"), airHeavy=(610,"空中重擊"))
        if name == "Franky":
            normal_inputs.update(heavy=(220,"重擊"),crouchHeavy=(225,"蹲重擊"),airHeavy=(620,"空中重擊"))
        if name == "Perona":
            normal_inputs.update(heavy=(204,"傘擊"))
    for slot,(number,move_name) in normal_inputs.items():
        if name == 'JesusBurgess' and slot == 'lightA':
            # State 200 branches at tick five. A tap goes to the punch in 201.
            # The held input is a separate state and must be implemented separately.
            number = 201
        state = states.get(number,'')
        header = fields(re.split(r'(?mi)^\s*\[state\b',state)[0])
        if (header.get('type','').upper() not in ('S','A','C') or
                not header.get('anim','').isdigit() or int(header['anim']) not in air):
            continue
        hitdefs = [fields(b) for b in re.split(r'(?mi)^\s*\[state[^\]]*\]',state) if fields(b).get('type','').lower()=='hitdef']
        if not hitdefs:
            continue
        frames = animation(air[int(header['anim'])])
        hits = []
        for h in hitdefs:
            damage = re.match(r'^\s*(\d+)(?:\s*,|$)', h.get('damage',''))
            if not damage:
                continue
            trigger = re.search(r'(?i)\banimelem\s*=\s*(\d+)', h.get('trigger1',''))
            first = int(trigger[1])-1 if trigger else 0
            active = [(i,f[6]) for i,f in enumerate(frames) if i>=first and f[6]]
            if not active:
                continue
            first = active[0][0]
            rects = []
            for i, boxes in active:
                if i != first+len(rects):
                    break
                x1=min(min(b[0],b[2]) for b in boxes); y1=min(min(b[1],b[3]) for b in boxes)
                x2=max(max(b[0],b[2]) for b in boxes); y2=max(max(b[1],b[3]) for b in boxes)
                rects.append([x1,-y2,x2-x1+1,y2-y1+1])
            def scalar(field, default):
                try:
                    return abs(nums(h[field])[0])
                except (KeyError,ValueError):
                    return default
            hits.append(dict(frames=[first, first+len(rects)-1],box=rects[0],frameBoxes=rects,
                             damage=int(damage[1]), guard='low' if h.get('ground.type','').lower()=='low' else 'mid',
                             hitstun=scalar('ground.hittime',14),blockstun=scalar('guard.hittime',9),
                             push=scalar('ground.velocity',4),hitstop=scalar('pausetime',5),spark='light'))
        if hits:
            slots[slot]=frames
            moves[slot]=dict(name=move_name, anim=slot, kind='normal',
                             stance={'S':'stand','A':'air','C':'crouch'}[header['type'].upper()],
                             durations=[max(1,f[4]) for f in frames], hits=hits, sfx='swing')
            bindings[slot]=dict(state=number, action=int(header['anim']))
    if name in ('Kalifa','Jozu','Tashigi'):
        frames=animation(air[220])
        hit=dict(guard='mid',hitstun=20,blockstun=12,push=8,hitstop=8,spark='heavy')
        if name=='Kalifa':
            heavy=dict(name='荊棘鞭掃擊',reachNotHurt=True,
                       hits=[dict(hit,frames=[3,3],box=[12,9,62,18],damage=52)])
        elif name=='Jozu':
            split=len(frames)
            frames+=animation(air[225])
            heavy=dict(name='鑽石突肩',armor=[1,split+2],motion=[[split,3.8,0],[split+4,0,0]],
                       hits=[dict(hit,frames=[split+2,split+4],box=[8,8,40,36],damage=58)])
        else:
            split=len(frames)
            frames+=animation(air[226])
            heavy=dict(name='架刀反擊',counter=dict(frames=[1,2],to=split),invuln=[split,split+2],
                       hits=[dict(hit,frames=[split+2,split+3],box=[10,12,48,30],damage=66)])
        slots['heavy']=frames
        moves['heavy']=dict(heavy,anim='heavy',kind='normal',stance='stand',
                            durations=[max(1,f[4]) for f in frames],sfx='swingHeavy')
        bindings['heavy']=dict(state=220,action=220,implementation='voyage')
    if 'lightB' in moves and 'lightA' in moves:
        moves['lightA']['chain'] = ['lightB']
    # Character-specific opening specials. These are Voyage designs; source
    # action IDs select only the credited character's body performance.
    techniques = {
        'Kalifa': (1100,'荊棘之路',[(5,6,[-4,10,73,21],40)],{'reachNotHurt':True}),
        'Arlong': (1500,'鋸齒旋風',[(1,2,[-34,5,78,48],64)],{'motion':[[1,3.2,0],[2,1,0]]}),
        'Jozu': (1300,'鑽石肘擊',[(2,3,[4,12,44,30],72)],{'armor':[1,3],'motion':[[1,4,0],[4,0,0]]}),
        'Sengoku': (1300,'消失突進',[(8,9,[1,10,48,45],60)],{'invuln':[2,5],'motion':[[2,8,0],[7,0,0]]}),
        'Wiper': (1300,'香狄亞突進膝擊',[(3,5,[0,13,39,29],80)],{'motion':[[1,4.8,2.8],[5,1.2,0]]}),
        'Tashigi': (1100,'刀鞘撞擊',[(5,5,[5,16,47,21],80)],{'motion':[[3,3.5,0],[6,0,0]]}),
        'JesusBurgess': (1100,'旋風金臂勾',[(4,7,[-10,12,57,30],15),(17,18,[2,12,57,32],35)],{'motion':[[3,3.6,0],[18,0,0]]}),
        'MissDoublefinger': (1120,'指刺・前方',[(5,6,[6,16,81,12],50)],{'reachNotHurt':True}),
        'Mr1_Daz_Bones': (1100,'原子衝撞',[(4,6,[2,8,54,40],70)],{'armor':[1,2],'motion':[[3,6,0],[7,0,0]]}),
        'Jabura': (1500,'魔天狼',[(5,6,[3,14,38,24],30),(7,8,[6,25,46,28],42)],{'motion':[[4,3,4],[8,1,0]]}),
        'Kaku': (1400,'嵐腳・白雷',[(4,5,[3,0,29,86],68)],{'fx':[],'reachNotHurt':True})
    }
    if name in techniques:
        action,special_name,strikes,options=techniques[name]
        frames=animation(air[action])
        slots['specialN']=frames
        hits=[dict(frames=[first,last],box=box,damage=damage,guard='mid',hitstun=22,
                   blockstun=14,push=9,hitstop=8,spark='heavy') for first,last,box,damage in strikes]
        assert all(0<=h['frames'][0]<=h['frames'][1]<len(frames) for h in hits), name
        moves['specialN']=dict(name=special_name,anim='specialN',kind='special',stance='stand',
                               durations=[max(1,f[4]) for f in frames],hits=hits,sfx='swingHeavy',**options)
        bindings['specialN']=dict(state=action,action=action,implementation='voyage')
    if name in EXTRA:
        special_states = sections((folder / definition['st1']).read_text(encoding='latin1'),'statedef')
        slots['specialN'], moves['specialN'], bindings['specialN'] = build_special(
            name,air,special_states,fields,animation)
    if name == 'Kalifa':
        # The beam travels and can hit at range. The sheep is a close-range
        # circular attack with a multi-hit foam coat and a final launcher.
        for slot,actions in [('ultimate',(3000,3001,3002)),('ultimate2',(3300,3301))]:
            poses=[frame for action in actions for frame in animation(air[action])]
            fire=len(animation(air[actions[0]]))
            durations=[min(18,max(1,f[4])) for f in poses]
            if slot=='ultimate':
                attack=dict(name='泡沫光束',cost=100,hits=[],projectile=dict(
                    anim='foamWave',atFrame=fire,again=[fire+1,fire+2],
                    offset=[22,29],speed=6.3,life=64,box=[-21,-10,42,20],fps=18,
                    hits=1,hit=dict(damage=49,guard='mid',hitstun=18,blockstun=13,
                                    push=5,hitstop=6,spark='light')))
            else:
                last=len(poses)-2
                attack=dict(name='泡沫綿羊',cost=200,armor=[fire,fire+2],
                            fx=[[i,'foamWave',x,y] for i,x,y in [(fire,-16,19),(fire+1,21,28),(last,0,38)]],
                            hits=[dict(frames=[fire,fire+3],box=[-34,2,75,48],damage=25,rehit=4,
                                       guard='mid',hitstun=24,blockstun=12,push=1,hitstop=4,spark='light'),
                                  dict(frames=[last,last],box=[-44,0,95,58],damage=99,
                                       guard='mid',hitstun=30,blockstun=17,push=14,hitstop=11,
                                       spark='heavy',launch=[2.6,5],knockdown=True)])
            slots[slot]=poses
            moves[slot]=dict(attack,anim=slot,kind='ultimate',stance='stand',
                             durations=durations,superFreeze=42,sfx='swingHeavy')
            bindings[slot]=dict(state=actions[0],actions=list(actions),implementation='voyage')
    install_held_strike(name,moves,slots,bindings,air,animation)
    form=install_forms(name,folder,moves,slots,bindings,air,fit,fields,sections,animation)
    command_program=(folder/definition['cmd']).read_text(encoding='latin1')
    strengths=three_strengths.install(name,command_program,states,air,fit,fields,animation,moves,slots,bindings)
    def dash_pose(slot,number,frames,button):
        if any(f[0] >= 1000 for f in frames):
            return None
        slots[slot]=frames
        return slot
    running=running_attacks.install(command_program,states,air,fit._replace(stage_height=fit.source_height),
        fields,animation,moves,bindings,dash_pose)
    install_contact_routes(moves,slots,bindings,states,air,fields,animation,fit,command_program)
    for move in moves.values():
        if move['kind']=='normal':
            move['cancelable'] = True
    # All coordinates are local to this sheet. Flips are baked prior to trimming,
    # so the original axis remains correct even for asymmetric poses.
    prepared = {}
    # Bind credited body frames only. Other performances use this edition's
    # own Voyage art and the same source timing in grapples.poses().
    for action in (800,810):
        if action not in air:
            continue
        clip = animation(air[action])
        if clip and clip[-1][4] == 0 and not clip[-1][6]:
            clip = clip[:-1]
        if clip and all(0 <= f[0] < 1000 and (f[0],f[1]) in bank.by_id for f in clip):
            slots['grabBody'+str(action)] = clip
    crew_attacks.add_poses(name, slots, air, animation)
    for slot, frames in slots.items():
        poses = []
        for g,n,dx,dy,t,flags,_ in frames:
            key=(g,n,flags)
            if key not in images:
                if g<0:
                    x=y=0
                    img=Image.new('RGBA',(1,1))
                else:
                    x,y,img=bank.sprite((g,n))
                if 'H' in flags:
                    x=img.width-x; img=img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                if 'V' in flags:
                    y=img.height-y; img=img.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
                bounds=img.getbbox() or (0,0,1,1)
                images[key]=(x-bounds[0],y-bounds[1],img.crop(bounds))
            poses.append((key,dx,dy,t))
        if poses:
            prepared[slot]=poses
    if name == 'Kalifa':
        # New hand-designed bubble animation. The moving highlights and expanding
        # rings are generated for this actor only, independently of the source FX.
        bubbles = []
        for i in range(8):
            key = ('foam', i, '')
            cell = Image.new('RGBA',(60,48))
            pen = ImageDraw.Draw(cell)
            for cx,cy,r in [(28,24,13),(12,29,7),(39,14,6),(46,26,4)]:
                radius=r+(i%4)//2
                cx += (i*(r%3))%6-2
                cy -= i%3
                pen.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),
                            fill=(90,192,223,58),outline=(186,252,255,213),width=2)
                pen.arc((cx-radius+3,cy-radius+3,cx+radius-2,cy+radius-2),
                        202,286,fill=(255,255,255,235),width=2)
            images[key]=(30,24,cell)
            bubbles.append((key,0,0,5))
        prepared['foamWave']=bubbles
        for slot,action,label_text,speed,size,life,damage in [
                ('specialD',1700,'潮汐波',2.7,[42,16],85,45),
                ('airSpecialD',1720,'空中潮汐波',3.8,[34,18],66,45),
                ('specialB',1600,'黃金泡沫',1.4,[30,26],118,55)]:
            frames=animation(air[action])
            poses=[]
            for g,n,dx,dy,t,flags,_ in frames:
                key=(g,n,flags)
                if key not in images:
                    if flags or g<0:
                        raise ValueError(f"Unexpected foam cast sprite {key}")
                    x,y,img=bank.sprite((g,n))
                    bounds=img.getbbox() or (0,0,1,1)
                    images[key]=(x-bounds[0],y-bounds[1],img.crop(bounds))
                poses.append((key,dx,dy,t))
            prepared[slot]=poses
            durations=[max(1,p[3]) for p in poses]
            fire=next((j for j in range(len(poses)) if sum(durations[:j+1])>=22),len(poses)-1)
            moves[slot]=dict(name=label_text,anim=slot,kind='special',
                             stance='air' if slot.startswith('air') else 'stand',
                             durations=durations,hits=[],sfx='swing',projectile=dict(
                                 anim='foamWave',atFrame=fire,offset=[18,16],speed=speed,life=life,
                                 box=[-size[0]//2,-size[1]//2,*size],fps=12,hits=1,
                                 hit=dict(damage=damage,guard='mid',hitstun=20,blockstun=12,push=9,hitstop=6,spark='light')))
            bindings[slot]=dict(state=action,action=action,effect='foamWave')
    if name in ("NicoRobin","GeckoMoria"):
        build_attached_strike(name,animation(air[210]),animation(air[215]),bank,
                              prepared,images,moves,bindings)
    # Frame-local offsets are converted at the same scale as the body art.
    # The sole correction is common across poses, preserving jumps and lunges.
    raw_heights = {key: img.height for key, (_, _, img) in images.items()}
    for key, (ax, ay, img) in images.items():
        if isinstance(key[0], int):
            images[key] = ax, ay, fit_sprite(img, fit)
    fit_move_geometry(moves, fit)
    positions={}
    x=y=row=0
    for key,(_,_,img) in images.items():
        if x+img.width>1024:
            x=0; y+=row+1; row=0
        positions[key]=(x,y)
        x+=img.width+1;row=max(row,img.height)
    sheet=Image.new('RGBA',(1024,y+row))
    for key,(_,_,img) in images.items():
        sheet.paste(img,positions[key])
    sheet.save(directory/(ident+'.png'))
    anims={}
    for slot,poses in prepared.items():
        frames=[]
        for key,dx,dy,t in poses:
            ax,ay,img=images[key]
            origin_x, origin_y = ax-dx, ay-dy
            if isinstance(key[0], int):
                origin_x = units(origin_x, fit)
                below_floor = raw_heights[key] - (origin_y + fit.sole_offset)
                origin_y = img.height - units(below_floor, fit)
                # Kuro's breathing cycle lifts the crop by one pixel while
                # his support foot remains planted. Correct only this stance.
                if name == "Kuro" and slot == "idle":
                    if abs(origin_y - img.height) > 1:
                        raise ValueError("Unexpected support-foot displacement")
                    origin_y = img.height
            frame=[*positions[key],img.width,img.height,origin_x,origin_y,0]
            frames.extend([frame]*(max(1,t) if slot not in moves and not slot.startswith(('team_','grabBody')) else 1))
        anims[slot]=dict(frames=frames, fps=60, loop=slot in ('idle','walk','dash','guard','guardLow','crouch','dizzy'))
    if form:
        for ordinary,alternate in form['animations'].items():
            if ordinary in anims:anims[alternate]['loop']=anims[ordinary]['loop']
    sheet_path=Path(__file__).resolve().parents[2]/'art'/'foxy-party'/ident/'presentation-sheet-v2.png'
    cards={}
    if name in EXTRA:
        for variant in ("face","portrait","art","cutin","cutin2"):
            picture = body_card(variant,prepared,images)
            filename = ident+'-'+variant+'.png'
            picture.save(directory/filename)
            cards[variant] = dict(src='sprites/'+filename,w=picture.width,h=picture.height)
    else:
        with Image.open(sheet_path) as original:
            presentation = original.copy()
        for index,variant in enumerate(('face','portrait','art','cutin','cutin2')):
            width,height=presentation.size
            col=index%3;row=index//3
            picture=presentation.crop((col*width//3+4,row*height//2+4,(col+1)*width//3-4,(row+1)*height//2-4))
            if variant.startswith('cutin'):
                top=picture.height//5
                picture=picture.crop((0,top,picture.width,top+picture.width*3//8))
            picture.thumbnail((384,384), Image.Resampling.LANCZOS)
            if variant == 'art':
                picture = fit_card(picture.convert('RGBA'), fit)
            filename=ident+'-'+variant+'.png'
            picture.save(directory/filename)
            cards[variant]=dict(src='sprites/'+filename,w=picture.width,h=picture.height)
    def val(k):
        return nums(constants[k])[0]
    fighter=dict(id=ident,name=label,title=title,health=val('life'),walk=val('walk.fwd'),back=abs(val('walk.back')),
                 dash=val('run.fwd'),backdash=[abs(v) for v in nums(constants['run.back'])],jump=[val('jump.fwd'),abs(nums(constants['jump.neu'])[1])],
                 gravity=val('yaccel'),width=fit.half_width,height=fit.standing_hurt_height,
                 crouchHeight=fit.crouching_hurt_height,neck=fit.neck,
                 color='#76aac9', moves=moves, manifest=dict(id=ident,image='sprites/'+ident+'.png',anims=anims,images=cards,front=fit.half_width))
    if running:fighter['voyageRunningAttacks']=running
    if strengths:fighter['voyageStrengths']=strengths
    if form:fighter['voyageForm']=form
    return fighter,dict(id=ident, source=f"chars/{name}/{name}.def", bodyArtist=artist, bindings=bindings,
                        poses=len(images), slots=list(anims), fullMoveSet=False)

def main():
    parser=argparse.ArgumentParser()
    for key in ('source','registry','output'):
        parser.add_argument('--'+key,required=True,type=Path)
    parser.add_argument('--voyage-files',type=Path,required=True)
    parser.add_argument('--retained-clips',type=Path,required=True)
    args=parser.parse_args()
    registry=args.registry.read_bytes()
    if hashlib.sha256(registry).hexdigest()!=REGISTRY_SHA:
        raise ValueError('Unexpected base registry')
    actors=[]; coverage=[]
    for name in (*AUTHORS, *EXTRA):
        actor, record=build_actor(args.source,name,args.output)
        actors.append(actor);coverage.append(record)
    for actor,record in build_voyage_editions(args.voyage_files,args.retained_clips,args.source,args.output,fields):
        actors.append(actor);coverage.append(record)
    actor,record=build_armored_captain(args.source,args.output,fields)
    actors.append(actor);coverage.append(record)
    from east_blue import build as build_east_blue
    for actor,record in build_east_blue(args.source,args.output,fields,sections,animation):
        actors.append(actor);coverage.append(record)
    from contact_routes import connect_registered
    import grapples
    for actor,record in zip(actors,coverage,strict=True):
        connect_registered(actor,record,args.source,fields,sections)
        grapples.install(actor,record,args.source,fields,sections,animation)
    crew_attacks.install(actors,coverage,args.source,sections,fields,animation)
    def encode(value):
        return json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()
    anchor=b'for(let e of Q)e.neck??=$(e),ln(e);'
    if registry.count(anchor)!=1:
        raise ValueError("Unexpected registration point")
    (args.output/args.registry.name).write_bytes(registry.replace(anchor,b'Q.push(...'+encode(actors)+b');'+anchor))
    (args.output/'additions.json').write_bytes(encode([{k:f[k] for k in ('id','name','title')} for f in actors]))
    (args.output/'coverage.json').write_bytes(encode(coverage))
    match = args.registry.with_name('match-BXnBdzW3.js')
    extend_engine(match,args.output/match.name)
    ui = args.registry.with_name('ui-VfS3yyQ_.js')
    extend_presentation(ui,args.output/ui.name)
    cpu = args.registry.with_name('titleDemo-CYRhJsQ3.js')
    crew_attacks.extend_cpu(cpu,args.output/cpu.name)

if __name__=='__main__':
    main()

