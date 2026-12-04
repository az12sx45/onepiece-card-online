"""Voyage's armored captain, using a newly illustrated body and dedicated effects."""
import math
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

from fighter_proportions import FITS


def body_drawings():
    source=Path(__file__).resolve().parents[2]/'art/foxy-party/opfa-donkrieg/combat-poses.png'
    im=Image.open(source).convert('RGBA')
    if im.size!=(1261,1247):raise ValueError("Unexpected captain sheet")
    alpha=im.getchannel('A')
    solid=alpha.point(lambda a:255 if a>12 else 0)
    cells=[]
    for y,xs in [(100,[133,450,780,1103]),(490,[142,445,790,1101]),
                 (750,[148,452,795,1100]),(1100,[140,428,690,1060])]:
        for x in xs:
            seed=next(yy for yy in range(y-30,y+61) if alpha.getpixel((x,yy))>=100)
            mask=solid.copy()
            ImageDraw.floodfill(mask,(x,seed),127)
            mask=mask.point(lambda a:255 if a==127 else 0).filter(ImageFilter.MaxFilter(5))
            bounds=mask.getbbox()
            if not bounds or bounds[2]-bounds[0]<150:raise ValueError(('Incomplete drawing',x,y))
            art=im.crop(bounds)
            art.putalpha(Image.composite(alpha.crop(bounds),Image.new('L',art.size),mask.crop(bounds)))
            cells.append(art.crop(art.getbbox()))
    return cells


def effect(kind,phase):
    img=Image.new('RGBA',(76,52))
    d=ImageDraw.Draw(img)
    if kind=='net':
        r=18+phase*2
        d.ellipse((37-r,5,37+r,47),outline='#d2e8e9',width=2)
        for x in range(-2,3):
            span=int(18*math.sqrt(1-(x/3)**2))
            d.line((37+x*6-span//2,26-span,37+x*6+span//2,26+span),fill='#a0b6bc')
            d.line((37+x*6+span//2,26-span,37+x*6-span//2,26+span),fill='#d7e3e0')
    elif kind=='needles':
        for j in range(6):
            y=12+j*5
            xx=29+((j*9+phase*5)%16)
            d.line((xx-17,y+1,xx+10,y),fill='#717c96',width=2)
            d.polygon([(xx+4,y-2),(xx+19,y-1),(xx+4,y+1)],fill='#e2eced')
    elif kind=='toxin':
        for j in range(7):
            x=38+int(14*math.cos(j+phase/3))
            y=26+int(8*math.sin(j+phase/3))
            r=9+(j+phase)%6
            d.ellipse((x-r,y-r,x+r,y+r),fill=(89+6*j,168-8*j,51+9*j,172),
                      outline=(155,202,88,175),width=1)
    elif kind=='flame':
        d.polygon([(2,28),(20,19),(16,13),(32,17),(42,5),(45,16),(65,14),
                   (56,24),(73,26+phase),(50,32),(58,37),(39,35),(28,46),(25,36),(9,34)],fill='#ea551e')
        d.polygon([(6,28),(23,22),(37,19),(34,24),(54,22+phase),(43,28),(48,31),(27,32)],fill='#ffcf52')
    else:
        if kind=='mace':
            for x in range(4,43,6):d.ellipse((x,24+(x%4),x+8,29+(x%4)),outline='#b7c5d1',width=2)
        x=50 if kind=='mace' else 40
        d.ellipse((x-12,15,x+12,39),fill='#46516b',outline='#c1c9d4',width=2)
        if kind=='mace':
            for j in range(7):
                angle=j*math.tau/7+phase*.12
                pts=[(x+round(math.cos(angle+delta)*r),27+round(math.sin(angle+delta)*r))
                     for delta,r in [(-.25,11),(0,19),(.25,11)]]
                d.polygon(pts,fill='#a5b5cb')
        else:
            d.line((x+6,16,x+12,9,x+17,12),fill='#f8cb6d',width=2)
    return img


def build(source,out,fields):
    ident='opfa-donkrieg'
    fit=FITS['DonKrieg']
    folder=source/'chars/DonKrieg'
    definition=fields((folder/'DonKrieg.def').read_text('latin1'))
    values=fields(re.split(r'(?im)^\s*\[statedef',(folder/definition['cns']).read_text('latin1'),maxsplit=1)[0])
    def movement(key):return [float(v) for v in values[key].split(',')]
    dest=out/ident/'sprites'
    dest.mkdir(parents=True,exist_ok=True)
    body=body_drawings()
    pictures=[];frames=[];anims={};moves={};bindings={}
    def register(img,anchor):
        index=len(pictures)
        x=(index%8)*120;y=(index//8)*110
        if img.width>120 or img.height>110:raise ValueError(('atlas cell',img.size))
        pictures.append((x,y,img))
        frames.append([x,y,img.width,img.height,*anchor,0])
    centers=[.48,.48,.49,.62,.43,.40,.60,.48,.44,.32,.34,.35,.36,.34,.35,.53]
    scale=fit.stage_height/body[0].height
    for img,center in zip(body,centers,strict=True):
        image=img.resize((round(img.width*scale),round(img.height*scale)),Image.Resampling.LANCZOS)
        register(image,(round(center*image.width),image.height))
    def animate(slot,indices,fps=12,loop=False):
        anims[slot]=dict(frames=[frames[i] for i in indices],fps=fps,loop=loop)
    for key,indices in {'idle':[0,1,0,1],'walk':[2,3,2,0],'dash':[2,3],'backdash':[7,2],
                        'jump':[4,7,11,4],'crouch':[4],'guard':[5],'guardLow':[4],
                        'hit':[6],'hitHeavy':[6],'launched':[6,7],'down':[6,4],'getup':[4,5,0],
                        'dizzy':[6,0],'win':[12,15],'lose':[6,4],'intro':[12,1,0]}.items():
        animate(key,indices,6,key in ('idle','walk','dash','guard','guardLow','crouch','dizzy'))
    for fx in ('net','needles','toxin','flame','mace','shell'):
        first=len(frames)
        for i in range(4):register(effect(fx,i),(38,26))
        animate(fx,range(first,first+4),14,True)
    def hit(i,damage,box,**extra):
        return dict(frames=[i,i],box=box,damage=damage,guard='mid',hitstun=17,blockstun=9,
                    push=6,hitstop=6,spark='heavy',**extra)
    def add(slot,label,state,seq,durations,hits,kind='normal',stance='stand',**extra):
        if len(seq)!=len(durations):raise ValueError(slot)
        animate(slot,seq)
        moves[slot]=dict(name=label,anim=slot,kind=kind,stance=stance,durations=durations,
                         hits=hits,sfx='swingHeavy',**extra)
        bindings[slot]=dict(state=state,art='voyage-original',implementation='voyage')
    def projectile(anim,damage,speed,life,size,**additional):
        w,h=size
        return dict(anim=anim,atFrame=1,offset=[22,38],speed=speed,life=life,
                    box=[-w//2,-h//2,w,h],fps=14,hits=1,hit=dict(damage=damage,
                    guard='mid',hitstun=17,blockstun=9,push=5,hitstop=5,spark='heavy',**additional))
    add('lightA','鐵甲拳',200,[8,9,0],[3,4,7],[hit(1,30,[6,28,39,24])],chain=['lightB'],cancelable=True)
    add('lightB','拳背追擊',201,[2,9,1],[4,4,8],[hit(1,30,[5,32,46,20])],cancelable=True)
    add('heavy','戰盾猛擊',210,[5,11,5],[7,5,12],[hit(1,55,[2,17,48,41])],cancelable=True)
    add('crouchLight','下段盾擊',205,[4,10,4],[4,4,6],[dict(hit(1,28,[0,0,47,22]),guard='low')],stance='crouch')
    add('crouchHeavy','橫掃槍',215,[4,14,4],[7,5,12],[dict(hit(1,45,[4,8,69,20]),guard='low')],stance='crouch')
    add('airLight','空中鐵拳',600,[7,9,7],[3,5,6],[hit(1,30,[0,20,42,24])],stance='air')
    add('airHeavy','空中盾擊',610,[7,11,7],[3,6,9],[hit(1,48,[5,12,49,39])],stance='air')
    add('specialN','鐵網',1100,[8,9,5],[7,5,12],[],kind='special',
        projectile=projectile('net',0,4.6,47,[37,39],stone=36))
    add('airSpecial','空中鐵網',1100,[7,9,7],[5,5,9],[],kind='special',stance='air',
        projectile=projectile('net',0,4.2,48,[37,39],stone=36))
    add('specialB','流星錘',1000,[8,9,12,0],[8,5,6,14],[],kind='special',
        projectile=projectile('mace',50,5.8,22,[38,24]))
    moves['specialB']['voyageWindup']='maceWindup'
    add('maceWindup','揮動流星錘',1000,[8,12,8],[5,5,5],[],kind='special',
        fx=[[0,'mace',0,42],[1,'mace',-12,61]],
        voyageHold=dict(button=64,minimum=21,strongAt=50,autoRelease=50,
                        tap='specialB',strong='specialB',loopFrame=1))
    add('specialD','地面盾擊',1200,[4,10,5],[5,5,12],[hit(1,50,[4,2,53,28])],kind='special',
        voyageFollow=dict(firstTick=6,inputs={'heavy':'shieldSecond'}))
    add('shieldSecond','戰盾追打',1201,[5,11,5],[5,5,10],[hit(1,50,[4,16,55,44])],kind='special')
    add('airSpecialD','墜落盾擊',1220,[7,11,4],[4,6,12],[hit(1,80,[2,0,55,40])],kind='special',stance='air')
    for i,(slot,seq) in enumerate([('specialF',[12,14,12]),('lance2',[12,13,12]),
                                   ('lance3',[15,14,12]),('lance4',[15,13,14,12])]):
        hits=[hit(1,30,[4,18,76,29])]
        if i==3:hits.append(hit(2,30,[5,10,76,35],launch=[2,4]))
        opts={} if i==3 else dict(voyageFollow=dict(firstTick=4,inputs={'heavy':'lance'+str(i+2)}))
        add(slot,['大戰槍・第一擊','大戰槍・第二擊','大戰槍・第三擊','大戰槍・終擊'][i],1300+i,
            seq,([4,4,4,12] if i==3 else [4,5,12]),hits,kind='special',**opts)
    add('specialU','火焰噴射',1500,[8,9,9,5],[7,5,5,10],[],kind='special',
        projectile=dict(projectile('flame',5,2.9,22,[65,27]),again=[2]))
    add('specialUF','針刺機關槍',1600,[5,11,5],[8,4,13],[],kind='special',
        projectile=projectile('needles',90,8.5,32,[58,21]))
    add('ultimate','炸彈轟擊',3100,[8,9,8,9,0],[6,5,4,4,12],[],kind='ultimate',cost=67,
        superFreeze=30,projectile=dict(projectile('shell',60,4.9,72,[26,29]),again=[3]))
    add('ultimate2','猛毒瓦斯彈 MH5',3000,[5,9,5,4],[8,8,10,16],[],kind='ultimate',cost=67,
        superFreeze=36,projectile=projectile('toxin',50,2.2,110,[45,36],poison=180))
    add('siegeBarrage','爆裂突擊・終結',3300,[5,8,12,14,15,14,12,1],[24,24,32,69,12,6,10,20],
        [dict(hit(3,10,[2,14,67,38]),rehit=6),hit(4,50,[3,4,69,67]),
         hit(5,200,[0,6,80,58],launch=[3.5,6])],kind='ultimate',cost=200,superFreeze=25,
        armor=[0,2],fx=[[3,'needles',37,34],[4,'shell',45,34],[5,'flame',47,30]])
    add('throw','捕捉投擲',800,[8,9,5,11,1],[3,5,5,6,8],
        [dict(hit(0,0,[2,12,26,42]),guard='unblockable')],kind='throw',
        throwRelease=dict(frame=3,damage=85,launch=[3.2,4.8]))
    sheet=Image.new('RGBA',(960,((len(frames)+7)//8)*110))
    for x,y,img in pictures:sheet.paste(img,(x,y))
    sheet.save(dest/(ident+'.png'))
    cards={}
    for role,src in [('art',0),('face',1),('portrait',5),('cutin',9),('cutin2',15)]:
        img=body[src]
        if role=='face':img=img.crop((img.width//4,0,img.width*4//5,img.height//3))
        if role=='portrait':img=img.crop((0,0,img.width,round(img.height*.68)))
        if role.startswith('cutin'):img=img.crop((0,0,img.width,round(img.height*.61)))
        img.thumbnail((384,384),Image.Resampling.LANCZOS)
        filename=ident+'-'+role+'.png';img.save(dest/filename)
        cards[role]=dict(src='sprites/'+filename,w=img.width,h=img.height)
    return dict(id=ident,name='克利克',title='東海首領・武裝要塞',width=fit.half_width,
                height=fit.standing_hurt_height,crouchHeight=fit.crouching_hurt_height,neck=fit.neck,
                health=int(values['life']),walk=movement('walk.fwd')[0],back=abs(movement('walk.back')[0]),
                dash=movement('run.fwd')[0],backdash=[abs(v) for v in movement('run.back')],
                jump=[movement('jump.fwd')[0],abs(movement('jump.neu')[1])],gravity=movement('yaccel')[0],
                color='#d4a440',moves=moves,manifest=dict(id=ident,image='sprites/'+ident+'.png',
                anims=anims,images=cards,front=fit.half_width),
                voyageUltimateInputs={'2':'ultimate2','6':'siegeBarrage'}),dict(id=ident,
                source='chars/DonKrieg/DonKrieg.def',bodyArtist='Voyage original illustrated atlas',
                bindings=bindings,fullMoveSet=False)
