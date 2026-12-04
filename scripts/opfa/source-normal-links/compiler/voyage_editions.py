"""Integrate matched, same-character Voyage performances into playable editions."""
import hashlib
import json
import re
import subprocess
from pathlib import Path

from PIL import Image

from fighter_proportions import FITS
import captain_editions
import surge_and_sword
import source_melee
import stretch_punch


EDITIONS = {
    'Coby': ('coby', '克比', '海軍・連擊訓練'),
    'Usopp': ('usopp', '騙人布', '狙擊手・躍擊'),
    'Marco': ('marco', '馬可', '不死鳥・空中擒摔'),
    'Enel': ('enel', '艾涅爾', '雷神・電光穿身'),
    'TrafalgarLaw': ('law', '托拉法爾加・羅', '死亡外科醫生・鬼哭連斬'),
    'Crocodile': ('crocodile', '克洛克達爾', '沙鱷・沙漠囚籠'),
    'Jinbei': ('jinbei', '吉貝爾', '魚人柔術・一本背摔'),
    **source_melee.PROFILES,
    **captain_editions.CAPTAINS,
}


def scaled_atlas(actor, root, extension, bank, directory, ident, fit):
    # Pack just the original rectangles actually referenced, with their pivots.
    # Images already fitted in the extension bank must not be scaled twice.
    image = Image.open(root / actor['manifest']['image']).convert('RGBA')
    standing = actor['manifest']['anims']['idle']['frames'][0][3]
    if actor['id'] == 'whitebeard':
        # The first 22 rows are the naginata above his crown. His boots
        # touch row 112. Preserve his body height independently of the blade.
        if standing != 112:
            raise ValueError('Whitebeard idle art changed; remeasure crown and sole')
        standing -= 22
    scale = fit.stage_height / standing
    n = lambda x: round(x * scale)
    cells = {}
    cursor_x = cursor_y = row = 0
    for animation_name,sequence in actor['manifest']['anims'].items():
        for frame in sequence['frames']:
            x, y, w, h, ox, oy, box = frame
            key = x, y, w, h
            if key not in cells:
                if x < 0 or y < 0 or x+w > image.width or y+h > image.height:
                    raise ValueError((ident, 'out-of-bounds source frame', key))
                cut = image.crop((x, y, x+w, y+h)).resize(
                    (max(1,n(w)),max(1,n(h))), Image.Resampling.NEAREST)
                if cursor_x + cut.width > 1024:
                    cursor_x, cursor_y, row = 0, cursor_y + row + 1, 0
                cells[key] = cursor_x, cursor_y, cut
                cursor_x += cut.width + 1
                row = max(row, cut.height)
            left, top, cut = cells[key]
            visible_height = cut.height
            if animation_name == 'idle' and n(oy) < cut.height:
                # Some Voyage rectangles include transparent padding beneath
                # the foot. Trim only when the visible sole is at the pivot.
                bounds = cut.getchannel('A').getbbox()
                if bounds and bounds[3] == n(oy):
                    visible_height = bounds[3]
            frame[:] = [left, top, cut.width, visible_height, n(ox), n(oy),
                        [n(v) for v in box] if isinstance(box,list) else box]
    offset = cursor_y + row + 1
    target = Image.new('RGBA',(max(1024,bank.width),offset+bank.height+1))
    actor['voyageEmptyFrame']=[0,target.height-1,1,1,0,1,0]
    for left,top,cut in cells.values():
        target.paste(cut,(left,top))
    target.paste(bank,(0,offset))
    target.save(directory/(ident+'.png'))
    # Move-relative coordinates in the original move set share the base atlas scale.
    for move in actor['moves'].values():
        for hit in move.get('hits',[]):
            if isinstance(hit.get('box'),list):
                hit['box'] = [n(v) for v in hit['box']]
            if hit.get('frameBoxes'):
                hit['frameBoxes']=[[n(v) for v in box] if box else box for box in hit['frameBoxes']]
    for key, seq in extension['anims'].items():
        for frame in seq['frames']:
            frame[1] += offset
        actor['manifest']['anims'][key]=seq


def hit_from_clip(clip, num, damage, push, stun, launch=None, stop=10):
    track = clip['timelines']['air'+str(num)]
    active = [(i,boxes) for i,boxes in enumerate(track['strikeBoxes']) if boxes]
    if not active or active[-1][0]-active[0][0]+1 != len(active):
        raise ValueError(('noncontinuous strike',num))
    rects = []
    for _, boxes in active:
        left=min(b[0] for b in boxes)
        bottom=min(b[1] for b in boxes)
        right=max(b[0]+b[2] for b in boxes)
        top=max(b[1]+b[3] for b in boxes)
        rects.append([left,bottom,right-left,top-bottom])
    hit=dict(frames=[active[0][0],active[-1][0]],frameBoxes=rects,box=rects[0],damage=damage,
             guard='mid',push=push,hitstun=stun,blockstun=10,hitstop=stop,spark='heavy')
    if launch:
        hit['launch']=launch
    return hit


def second_cutin(actor, ident, directory):
    """Compose a widescreen action cut-in from the edition's own impact pose."""
    with Image.open(directory/(ident+'.png')) as sheet:
        moves = actor['moves']
        slot = next(k for k in ('ultimate2','ultimate','specialF','heavy') if k in moves)
        poses = actor['manifest']['anims'][moves[slot]['anim']]['frames']
        x,y,w,h,*_ = max(poses,key=lambda frame: frame[2]*frame[3])
        pose = sheet.crop((x,y,x+w,y+h)).convert('RGBA')
        pose = pose.crop(pose.getchannel('A').getbbox())
        scale = min(352/pose.width,142/pose.height)
        pose = pose.resize((max(1,round(pose.width*scale)),max(1,round(pose.height*scale))),Image.Resampling.NEAREST)
        card = Image.new('RGBA',(384,144))
        card.alpha_composite(pose,((384-pose.width)//2,144-pose.height))
        filename = ident+'-cutin2.png'
        card.save(directory/filename)
        actor['manifest']['images']['cutin2'] = dict(src='sprites/'+filename,w=384,h=144)


def install_technique(actor,clip,edition):
    moves = actor['moves']
    def move(slot, name, number, hits, **options):
        key='air'+str(number)
        moves[slot]=dict(name=name,anim=key,kind='special',stance='stand',sfx='swingHeavy',
                         durations=list(clip['timelines'][key]['durations']),hits=hits,**options)
    if edition=='Coby':
        move('specialUF','突進肩撞',2300,[hit_from_clip(clip,2300,40,5,15)],
             motion=[[3,8,0]],voyageFollow=dict(firstTick=11,inputs={'lightA':'shoulderDrive','heavy':'shoulderLift'}))
        move('shoulderDrive','肩撞追擊・前衝',2302,[hit_from_clip(clip,2302,40,4,20,[4,4.5])],
             motion=[[2,10,0]])
        move('shoulderLift','肩撞追擊・挑空',2301,[hit_from_clip(clip,2301,40,.5,20,[.5,7.5])],
             motion=[[0,3,0],[2,0,0]])
        return {'specialUF':[2300,2301,2302]}
    if edition=='Marco':
        return phoenix_catch(actor,clip)
    if edition!='Usopp':
        raise ValueError(f'Unmapped edition {edition}')
    move('specialUF','躍起鐵鎚',1200,[],motion=[[0,3,6]],voyageDescent=dict(
        minTick=20,maxHeight=30,gravity=.4,land='hammerImpact'))
    # Hold the last airborne drawing until the descending arc reaches the
    # source threshold. The impact has a separate pose and collision window.
    moves['specialUF']['durations'][-1]=180
    move('hammerImpact','落鎚',1201,[hit_from_clip(clip,1201,80,1,20,[1,6],stop=8)])
    return {'specialUF':[1200,1201]}


def phoenix_catch(actor, clip):
    # Source 1100 rises on t11. The airborne throw is qualified only during
    # the intersection of time [17,24] with animation elements 6 and 7.
    # Pose the opener from Marco's owned Voyage ascent; 1110/1111 have
    # verified same-owner AIR banks for the carried descent and ground impact.
    anims = actor['manifest']['anims']
    moves = actor['moves']
    ascent = anims[moves['specialU']['anim']]['frames']
    frames = [ascent[min(len(ascent)-1, (t*len(ascent))//34)] for t in range(34)]
    anims['phoenixCatch'] = dict(frames=frames)
    moves['specialUF'] = dict(name='不死鳥・昇空擒摔', anim='phoenixCatch',
        kind='throw', stance='stand', durations=[1]*34, motion=[[11,4,7.5],[24,1,3]],
        voyageGravity=dict(start=25,acceleration=.3), voyageAirCatch='phoenixCarry',
        invuln=[6,13], sfx='fire', hits=[dict(frames=[17,21],box=[0,24,42,44],
        damage=0,guard='unblockable',hitstun=0,blockstun=0,push=0)])
    hold_times = list(clip['timelines']['air1110']['durations'])
    hold_times[-1] = 180
    moves['phoenixCarry'] = dict(name='不死鳥・空中抱摔',anim='air1110',kind='throw',
        stance='air',durations=hold_times,hits=[],motion=[[0,4,7]],
        voyageCarry=dict(turnTick=15,impact='phoenixSlam'),voyageGravity=dict(start=1,acceleration=.45))
    moves['phoenixSlam'] = dict(name='不死鳥・落地摔擊',anim='air1111',kind='throw',stance='stand',
        durations=list(clip['timelines']['air1111']['durations']), hits=[],
        throwRelease=dict(frame=0,damage=45,launch=[2,3.5]), fx=[[0,'fx_burst',20,10]],sfx='grab',
        voyageRecoil=dict(at=7,move='phoenixRebound'))
    moves['phoenixRebound'] = dict(name='不死鳥・翻身撤離',anim='backdash',kind='special',
        stance='air',durations=[4]*len(anims['backdash']['frames']),hits=[],motion=[[0,-2.5,6]])
    return {'specialUF':[1100,1103,1110,1111,1112,1160]}


def build(root,clips,source,out,fields):
    from build_body_pack import sections, animation
    registry=root/'assets/characters-C7Id31YV.js'
    js = """import {pathToFileURL} from 'node:url';
const lib=await import(pathToFileURL(process.argv[1]));
console.log(JSON.stringify(process.argv.slice(2).map(id=>lib.r(id))));"""
    data=subprocess.check_output(['node','--input-type=module','-e',js,str(registry),
                                  *(v[0] for v in EDITIONS.values())])
    guide=(Path(__file__).resolve().parents[2]/'public/js/board_fighting_event.js').read_text('utf8')
    for (edition,(base,name,title)),actor in zip(EDITIONS.items(),json.loads(data),strict=True):
        ident='opfa-'+edition.lower().replace('_','-')
        if actor['id']!=base:raise ValueError(base)
        directory=out/ident/'sprites'
        directory.mkdir(parents=True, exist_ok=True)
        atlas_src=root/actor['manifest']['image']
        clip_file=clips/ident/'clips.json'
        if not clip_file.is_file() and (edition in ('Crocodile','Jinbei') or edition in source_melee.PROFILES or edition in captain_editions.CAPTAINS):
            # Restage the performance from this fighter's Voyage art when
            # there is no independently matched frame bank for the edition.
            clip=dict(id=ident,atlasSource=actor['manifest']['image'],anims={},timelines={},
                      atlasSourceSha256=hashlib.sha256(atlas_src.read_bytes()).hexdigest())
            bank=Image.new('RGBA',(1,1))
        else:
            clip=json.loads(clip_file.read_bytes())
            bank=Image.open(clips/ident/clip['image']).convert('RGBA')
        if (clip['id']!=ident or actor['manifest']['image']!=clip['atlasSource']
                or hashlib.sha256(atlas_src.read_bytes()).hexdigest()!=clip['atlasSourceSha256']):
            raise ValueError((ident,'mismatched art owner'))
        guide_match=re.search(r'"'+base+r'"\s*:\s*(\{"lightA":.*?\})',guide)
        names=json.loads(guide_match[1])
        for slot,move in actor['moves'].items():
            move['name']=names[slot]
        fit=FITS[edition]
        scaled_atlas(actor,root,clip,bank,directory,ident,fit)
        folder=source/'chars'/edition
        definition=fields((folder/(edition+'.def')).read_text('latin1'))
        if edition in captain_editions.CAPTAINS:
            bindings=captain_editions.install(edition,actor,clip,folder,definition,fit,fields,sections,animation)
        elif edition in source_melee.PROFILES:
            bindings=source_melee.install(actor,clip,folder,definition,fit,fields,sections,animation)
            if edition=='Luffy_v2':
                bindings.update(stretch_punch.install(actor,folder,definition,fit,directory,fields,sections,animation))
        elif edition in ('Enel','TrafalgarLaw','Crocodile','Jinbei'):
            raw=sections((folder/definition['anim']).read_text('latin1'),'begin action')
            used={'Enel':(210,320,322),'TrafalgarLaw':(200,201,210,212,213),
                  'Crocodile':(1500,1510),'Jinbei':(1500,1510)}[edition]
            actions={number:animation(raw[number]) for number in used}
            bindings=surge_and_sword.install(actor,clip,actions,fit,edition)
        else:
            bindings=install_technique(actor,clip,edition)
        # The same actor supplies both the original pose and the added
        # performance. Match timing and boxes come from this DEF's AIR/CNS.
        import three_strengths
        cmd=(folder/definition['cmd']).read_text('latin1')
        states=sections((folder/definition['cns']).read_text('latin1'),'statedef')
        action_rows=sections((folder/definition['anim']).read_text('latin1'),'begin action')
        helpers={int(n) for n in re.findall(r'(?i)numhelper\((\d+)\)\s*=\s*0',cmd)}
        absent=source_melee.unreachable_helpers(folder,definition,helpers) if helpers else set()
        def stage_pose(number,frames,pose):
            base_pose=actor['moves'][pose]['anim']
            return surge_and_sword.body_sequence(actor,clip,{number:frames},number,base_pose,fit)[0]
        extra=three_strengths.install(edition,cmd,states,action_rows,fit,fields,animation,
            actor['moves'],actor['manifest']['anims'],bindings,stage_pose=stage_pose,
            absent_helpers={f'numhelper({n})=0' for n in absent})
        if extra:actor['voyageStrengths']=extra
        import running_attacks
        def dash_pose(slot,number,frames,button):
            return stage_pose(number,frames,'heavy' if button=='b' else 'lightA')
        running=running_attacks.install(cmd,states,action_rows,fit,fields,animation,actor['moves'],
            bindings,dash_pose,prior_heavy=bool(actor.get('voyageDashHeavy')))
        if running:actor['voyageRunningAttacks']=running
        if edition=='Luffy_v2':
            import gear_second
            gear_second.install(actor,bindings,folder,clip,action_rows,fit,sections,animation)
        del actor['voyageEmptyFrame']
        for role,card in actor['manifest']['images'].items():
            old=root/card['src']
            filename=ident+'-'+role+'.png'
            (directory/filename).write_bytes(old.read_bytes())
            with Image.open(old) as picture:
                card.update(src='sprites/'+filename,w=picture.width,h=picture.height)
        if 'cutin2' not in actor['manifest']['images']:
            second_cutin(actor,ident,directory)
        actor['manifest'].update(id=ident,image='sprites/'+ident+'.png',front=fit.half_width)
        constants=fields(re.split(r'(?im)^\s*\[statedef',(folder/definition['cns']).read_text('latin1'),maxsplit=1)[0])
        val=lambda key: [float(x) for x in constants[key].split(',')]
        actor.update(id=ident,name=name,title=title,height=fit.standing_hurt_height,width=fit.half_width,
                     crouchHeight=fit.crouching_hurt_height,neck=fit.neck,health=int(val('life')[0]),
                     walk=val('walk.fwd')[0],back=abs(val('walk.back')[0]),dash=val('run.fwd')[0],
                     backdash=[abs(v) for v in val('run.back')],jump=[val('jump.fwd')[0],abs(val('jump.neu')[1])],
                     gravity=val('yaccel')[0])
        yield actor,dict(id=ident,source='chars/'+edition+'/'+edition+'.def',bodyArtist='Voyage existing edition assets',
                         retainedVoyageInputs=list(names),bindings=bindings,fullMoveSet=False)
