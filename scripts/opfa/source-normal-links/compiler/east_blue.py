"""Build the early crew from individual Voyage drawings and their own DEF/state set."""
import json
import re
from pathlib import Path
from PIL import Image

from contact_routes import command_cancels, routes_from_state
from fighter_proportions import FITS
from source_melee import blocks, source_contacts


# Each sheet's positions are measured after illustration. These indices are
# action roles within the sheet, not references into another fighter's atlas.
CREW = {
    'Sogeking': ('狙擊王','司法島・遠距狙擊',['面具刺拳','兜杖擊','低位快拳','重掃擊','空中輕擊','空中杖擊']),
    'Enel_Amaru': ('艾涅爾','兩億伏特・雷神型態',['雷神掌','雷神重拳','雷神掌','雷神重拳','空中掌擊','空中重掌']),
    'Luffy_EastBlue': ('魯夫','東海・橡膠果實',['正拳','短勾拳','蹲下突拳','橡膠掃腿','空中拳','空中踢']),
    'Zoro_EastBlue': ('索隆','東海・三刀流',['刀柄打','拔刀橫斬','低位刀擊','三刀下斬','跳斬','空中交叉斬']),
    'Sanji_EastBlue': ('香吉士','東海・巴拉蒂廚師',['脛踢','迴旋高踢','蹲踢','腳跟掃擊','飛踢','空中剪踢']),
    'Nami_EastBlue': ('娜美','東海・天候棒',['杖頭突擊','橫杖揮擊','低位棍擊','掃棍','躍起棍擊','空中下劈']),
    'Usopp_EastBlue': ('騙人布','東海・狙擊手',['佯攻刺拳','木槌揮打','低位突擊','掃腳','空中拍擊','空中落槌']),
}
NORMALS = [('lightA',200,4),('heavy',210,5),('crouchLight',205,8),('crouchHeavy',215,8),
           ('airLight',600,10),('airHeavy',610,9)]


def art_bank(ident, directory, fit):
    root = Path(__file__).resolve().parents[2]/'art/foxy-party'/ident
    info = json.loads((root/'poses.json').read_bytes())
    with Image.open(root/'stage-poses.png') as src:
        drawings = [src.convert('RGBA').crop(rect) for rect in info['rects']]
    if len(drawings)!=16 or any(im.getchannel('A').getbbox() is None for im in drawings):
        raise ValueError((ident,'Incomplete pose sheet'))
    scale = fit.stage_height / info['standingBodyHeight']
    frames, tiles = [], []
    x = y = line = 0
    for i,pose in enumerate(drawings):
        if i<2:
            pose=pose.crop((0,0,pose.width,info['anchors'][i][1]))
        width,height = (max(1,round(d*scale)) for d in pose.size)
        tile=pose.resize((width,height),Image.Resampling.LANCZOS)
        if x+width>512:
            x,y,line=0,y+line+2,0
        origin = info['anchors'][i]
        frames.append([x,y,width,height,round(origin[0]*scale),round(origin[1]*scale),0])
        tiles.append((tile,(x,y)))
        x+=width+2
        line=max(line,height)
    sheet=Image.new('RGBA',(512,y+line))
    for image,pos in tiles:
        sheet.paste(image,pos)
    sheet.save(directory/(ident+'.png'))
    cards={}
    for role,i in [('face',0),('portrait',1),('art',0),('cutin',7),('cutin2',15)]:
        pic=drawings[i].copy()
        if role in ('face','portrait'):
            pic=pic.crop(info['cards'][role])
        elif role.startswith('cutin'):
            pic=pic.crop((0,0,pic.width,max(1,round(pic.height*.70))))
        if role=='art':
            # The optical floor and scale are shared by all five navigators,
            # independent of a staff, sword or hat in the selection picture.
            canvas=Image.new('RGBA',(384,384))
            ratio=3.15*fit.stage_height/info['standingBodyHeight']
            pic=pic.resize(tuple(max(1,round(v*ratio)) for v in pic.size),Image.Resampling.LANCZOS)
            canvas.alpha_composite(pic,((384-pic.width)//2,369-pic.height))
            pic=canvas
        else:
            pic.thumbnail((384,144) if role.startswith('cutin') else (384,384),Image.Resampling.LANCZOS)
        filename=ident+'-'+role+'.png'
        pic.save(directory/filename)
        cards[role]=dict(src='sprites/'+filename,w=pic.width,h=pic.height)
    return frames,cards


def state_hits(text,frames,fit,prepare=None):
    hits=[]
    for ctrl in blocks(text):
        if ctrl['type']!=['hitdef']:
            continue
        if prepare:
            prepare(ctrl)
            if ctrl['type']!=['hitdef']:continue
        predicates=[]
        previous=None
        for condition in ctrl['triggerall']:
            gate=re.fullmatch(r'prevstateno\s*(!=|=)\s*\[(\d+),\s*(\d+)\]',condition)
            if gate:
                previous=dict(inside=gate[1]=='=',min=int(gate[2]),max=int(gate[3]))
            else:
                predicates.append(condition)
        ctrl['triggerall']=predicates
        # Some sword pokes have different guard recovery when exiting a dash.
        conditional = {}
        for key in ('guard.hittime','guard.slidetime'):
            val=ctrl.get(key,[''])[0]
            m=re.fullmatch(r'ifelse\(prevstateno\s*=\s*100,\s*(\d+),\s*(\d+)\)',val)
            if m:conditional[key]=m.groups()
        variants=[(ctrl,previous)]
        if conditional:
            if previous:raise ValueError('Overlapping previous-state predicates')
            variants=[]
            for i in (0,1):
                variant=ctrl.copy()
                for key,values in conditional.items():variant[key]=[values[i]]
                variants.append((variant,dict(inside=i==0,min=100,max=100)))
        for variant,gate in variants:
            for hit in source_contacts(variant,frames,fit):
                if gate:hit['voyagePreviousState']=gate
                hits.append(hit)
    return hits


def build(root,out,fields,sections,animation):
    for edition,(name,title,labels) in CREW.items():
        ident='opfa-'+edition.lower().replace('_','-')
        folder=root/'chars'/edition
        spec=fields((folder/(edition+'.def')).read_text('latin1'))
        cns=(folder/spec['cns']).read_text('latin1')
        constants=fields(re.split(r'(?im)^\s*\[statedef',cns,maxsplit=1)[0])
        states=sections(cns,'statedef')
        air=sections((folder/spec['anim']).read_text('latin1'),'begin action')
        special=sections((folder/spec['st1']).read_text('latin1'),'statedef')
        fit=FITS[edition]
        dest=out/ident/'sprites'
        dest.mkdir(parents=True,exist_ok=True)
        art,cards=art_bank(ident,dest,fit)
        poses,moves,bindings={},{},{}
        def sequence(slot,seq,fps=11,loop=False):
            poses[slot]=dict(frames=[art[i] for i in seq],fps=fps,loop=loop)
        for slot,seq in dict(idle=[0,1],walk=[0,2,1,2],dash=[2,3],backdash=[11,2],
                             jump=[12,10,10,1],crouch=[12],guard=[11],guardLow=[12,11],
                             hit=[13],hitHeavy=[13,14],launched=[13,14],down=[14],getup=[14,12,0],
                             dizzy=[13,1],win=[15],lose=[14],intro=[2,15,0]).items():
            sequence(slot,seq,8,slot in ('idle','walk','dash','dizzy'))
        def perform(slot,label,n,pose,*,ground=False,wind=6,source=states,visual_action=None,prepare_hit=None,**opts):
            text=source[n]
            head=fields(re.split(r'(?im)^\s*\[state\b',text,maxsplit=1)[0])
            action=visual_action if visual_action is not None else int(head['anim'])
            frames=animation(air[action])
            hits=state_hits(text,frames,fit,prepare_hit)
            stance='stand' if ground else {'S':'stand','A':'air','C':'crouch'}[head['type'].upper()]
            rest={'stand':0,'air':10,'crouch':12}[stance]
            active={i for h in hits for i in range(h['frames'][0],h['frames'][1]+1)
                    if i not in h.get('voyageInactiveFrames',[])}
            first=min(active,default=len(frames))
            indices=[pose if i in active else wind if i<first else rest for i in range(len(frames))]
            if not hits:
                indices=[wind if i<len(frames)//2 else pose for i in range(len(frames))]
            sequence(slot,indices)
            moves[slot]=dict(name=label,kind='normal' if source is states else 'special',stance=stance,
                anim=slot,durations=[max(1,f[4]) for f in frames],hits=hits,sfx='swingHeavy',
                voyageSourceState=n,**opts)
            bindings[slot]=dict(state=n,action=action)
            return moves[slot]
        for (slot,n,pose),label in zip(NORMALS,labels,strict=True):
            if edition=='Enel_Amaru' and n in (205,215):continue
            perform(slot,label,n,pose,wind=12 if 'crouch' in slot else 1)
        if edition=='Enel_Amaru':
            # This DEF accepts both standing and down-held buttons through
            # statetype != A. There is no distinct crouching attack state.
            for held,ordinary in (('crouchLight','lightA'),('crouchHeavy','heavy')):
                moves[held]=dict(moves[ordinary])
                bindings[held]=dict(bindings[ordinary])
        if 201 in states:
            perform('lightB',labels[0]+'・追擊',201,5,wind=4)
        import running_attacks
        def dash_pose(slot,number,frames,button):
            wind,active,finish=3,(5 if button=='b' else 4),2
            contact=[i for i,frame in enumerate(frames) if frame[6]]
            first=min(contact)
            sequence(slot,[active if i in contact else wind if i<first else finish for i in range(len(frames))])
            return slot
        cmd=(folder/spec['cmd']).read_text('latin1')
        running=running_attacks.install(cmd,states,air,fit,fields,animation,moves,bindings,dash_pose)
        by_state={}
        for slot,b in bindings.items():by_state.setdefault(b['state'],slot)
        cancels=command_cancels((folder/spec['cmd']).read_text('latin1'))
        for n,slot in by_state.items():
            for target,route in [*cancels.get(n,()),*routes_from_state(states[n])]:
                if target not in by_state:continue
                row=dict(**route,to=by_state[target])
                routes=moves[slot].setdefault('voyageCancels',[])
                if not any(r['input']==row['input'] and r['firstTick']<=row['firstTick']
                           and (not r['hitOnly'] or row['hitOnly'])
                           and (not r['baseFormOnly'] or row['baseFormOnly']) for r in routes):
                    routes.append(row)
        from east_blue_specials import install
        if edition in ('Sogeking','Enel_Amaru'):
            from masked_forms import install as install_form
            guide=install_form(edition,perform,special,moves,poses,art,bindings,air,animation,fit,dest,ident)
        else:
            guide=install(edition,perform,special,moves,poses,art,bindings)
        val=lambda key:[float(v) for v in constants[key].split(',')]
        actor=dict(id=ident,name=name,title=title,width=fit.half_width,height=fit.standing_hurt_height,
            crouchHeight=fit.crouching_hurt_height,neck=fit.neck,health=int(val('life')[0]),
            walk=val('walk.fwd')[0],back=abs(val('walk.back')[0]),dash=val('run.fwd')[0],
            backdash=[abs(v) for v in val('run.back')],jump=[val('jump.fwd')[0],abs(val('jump.neu')[1])],
            gravity=val('yaccel')[0],moves=moves,color='#79a8c4',voyageGuide=guide,
            manifest=dict(id=ident,image='sprites/'+ident+'.png',anims=poses,images=cards,front=fit.half_width))
        if running:actor['voyageRunningAttacks']=running
        yield actor,dict(id=ident,source='chars/'+edition+'/'+edition+'.def',bodyArtist='Voyage original illustrations',
            poses=len(art),bindings=bindings,fullMoveSet=False)
