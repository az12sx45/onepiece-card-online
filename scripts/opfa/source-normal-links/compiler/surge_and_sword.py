"""Voyage input and pose adaptations for Enel and Law's source moves."""
from fighter_proportions import fit_box, units


def body_sequence(actor, clip, air, number, pose, fit):
    """Keep source timing and strike geometry, drawing only this fighter's art."""
    key = 'air'+str(number)
    if key in clip['timelines']:
        return key, clip['timelines'][key]
    frames = air[number]
    drawings = actor['manifest']['anims'][pose]['frames']
    sequence, boxes = [], []
    for index,(group, _, _, _, _, _, strikes) in enumerate(frames):
        drawing = drawings[round(index*(len(drawings)-1)/max(1,len(frames)-1))]
        sequence.append(drawing if group >= 0 else actor['voyageEmptyFrame'])
        boxes.append([fit_box([min(x1,x2),-max(y1,y2),abs(x2-x1)+1,abs(y2-y1)+1],fit)
                      for x1,y1,x2,y2 in strikes])
    actor['manifest']['anims'][key] = dict(frames=sequence)
    return key, dict(durations=[f[4] for f in frames],strikeBoxes=boxes)


def strike(track, first, last, damage, push, stun, pause, launch=None, guard='mid'):
    boxes=[]
    for active in track['strikeBoxes'][first:last+1]:
        if not active:
            # Zero area cannot intersect. Other valid boxes in the same hit
            # retain their shared hit mask across a gap in the animation.
            boxes.append([0,0,0,0])
            continue
        x=min(b[0] for b in active)
        y=min(b[1] for b in active)
        boxes.append([x,y,max(b[0]+b[2] for b in active)-x,max(b[1]+b[3] for b in active)-y])
    if not any(b[2] and b[3] for b in boxes):
        raise ValueError(('missing strike geometry',first,last))
    hit=dict(frames=[first,last],frameBoxes=boxes,box=boxes[0],guard=guard,
             damage=damage,push=push,hitstun=stun,blockstun=10,hitstop=pause,spark='heavy')
    if launch:
        hit['launch']=launch
    return hit


def follow(button, target, tick):
    return dict(input=button,to=target,firstTick=tick,hitOnly=False,baseFormOnly=False)


def install(actor,clip,air,fit,edition):
    moves=actor['moves']

    def move(slot, title, number, pose, *, kind='normal', stance='stand', **options):
        key, track=body_sequence(actor,clip,air,number,pose,fit)
        moves[slot]=dict(name=title,anim=key,kind=kind,stance=stance,
                         durations=track['durations'],hits=[],sfx='swing',**options)
        return moves[slot], track

    if edition in ('Crocodile','Jinbei'):
        sand=edition=='Crocodile'
        title='沙漠囚籠' if sand else '一本背摔'
        opener,track=move('specialUF',title,1500,'throw',kind='throw',
                          voyageGroundCatch='clinch',voyageVelocity=[[16,6]] if sand else [[7,10]])
        active=[i for i,b in enumerate(track['strikeBoxes']) if b and i >= (4 if sand else 3)]
        if not active:
            raise ValueError((edition,'missing grounded throw collision'))
        opener['hits']=[strike(track,active[0],active[-1],0,0,0,0,guard='unblockable')]
        if sand:
            opener['voyageSteps']=[[30,units(7,fit)],[36,units(7,fit)]]
        hold,track=move('clinch',title+'・'+('吸乾' if sand else '過肩拋'),1510,'throwBack',kind='throw')
        hold['voyageClinch']=dict(
            grips=[[0,30,15],[7,25,20],[78,5,40]] if sand else [[0,25,0],[5,30,40],[13,-30,50]],
            initial=10 if sand else 40,nonlethal=sand,releaseTick=89 if sand else 22,
            launch=[4.5,-4.3] if sand else [-8,3],releaseDamage=10 if sand else 0)
        if sand:
            hold['voyageClinch']['drain']={'ticks':78,'healEvery':3,'heal':2,'damage':1}
            hold['voyageSteps']=[[0,units(15,fit)],[78,units(10,fit)]]
            hold['fx']=[[0,'fx_dust',25,20],[8,'fx_barchan',25,15],[17,'fx_dust',25,30]]
        else:
            hold['voyageClinch']['wallDamage']=70
            hold['voyageClinch']['edgeSteps']=[0,5,13,15]
            hold['fx']=[[2,'fx_ring',-15,38],[4,'fx_splashUp',-35,4]]
        actor['voyageGuide']=[[title,'地面斜前上＋招式。'+(
            '扣住對手吸取體力，放手時將對手拋出。' if sand else '抓住地面對手向身後拋出，撞到場邊會追加傷害。')]]
        return {'specialUF':[1500,1510,1520] if sand else [1500,1510,1580,1581]}

    if edition=='Enel':
        staff,track=move('heavy','黃金杖・橫擊',210,'heavy',
                         voyageSteps=[[5,units(8,fit)],[24,units(7,fit)]])
        active=[i for i,b in enumerate(track['strikeBoxes']) if b and i>=4]
        staff['hits']=[strike(track,active[0],active[-1],30,6,20,8)]
        rush,track=move('thunderRush','電光穿身',320,'specialF',kind='special',
                        voyageSteps=[[21,units(60,fit)]],voyageVelocity=[[4,7.5]],
                        voyageNext=dict(tick=26,slot='thunderBrake',carryMomentum=True),
                        fx=[[1,'fx_handSpark',0,55],[3,'fx_zap',30,32],[5,'fx_flash',60,45]])
        rush['hits']=[strike(track,6,6,15,.5,20,6,[.5,5]),
                      strike(track,7,9,15,.5,20,6,[.5,5])]
        move('thunderBrake','電光穿身・收勢',322,'guard',voyageDrag=.85)
        actor['voyageDashHeavy']='thunderRush'
        actor['voyageGuide']=[['電光穿身','前、放開、前，衝刺中按重擊。穿過對手後自動收勢。']]
        return {'heavy':[210],'thunderRush':[320,322]}

    # These are contact branches of state 200. Directions are relative to
    # the fighter and are sampled on the button press, including down-forward.
    specs=[
        ('lightA','近身點踢',200,'lightA',15,3,13,10,None),
        ('kickDrive','踏步迴踢',201,'lightB',20,5,13,10,None),
        ('swordDraw','鬼哭・拔刀',210,'heavy',30,4,20,10,None),
        ('swordLift','鬼哭・挑空斬',212,'thrustUp',30,1.5,18,12,[1.5,8]),
        ('swordLow','鬼哭・低身斬',213,'crouchHeavy',35,1.5,20,10,[1.5,4.5])]
    for slot,title,number,pose,damage,push,stun,pause,launch in specs:
        m,track=move(slot,title,number,pose)
        active=[i for i,b in enumerate(track['strikeBoxes']) if b]
        m['hits']=[strike(track,active[0],active[-1],damage,push,stun,pause,launch)]
    moves['lightA']['voyageSteps']=[[3,units(5,fit)]]
    moves['kickDrive'].update(voyageVelocity=[[0,3]],voyageDrag=.9)
    moves['swordDraw']['voyageSteps']=[[0,units(10,fit)]]
    moves['swordLift']['voyageVelocity']=[[7,4]]
    for slot,first in [('lightA',8),('kickDrive',9)]:
        options=[follow('crouchHeavyFwd','swordLift',first),follow('crouchHeavy','swordLow',first),
                 follow('heavy','swordDraw',first)]
        if slot=='lightA':options.append(follow('lightA','kickDrive',first))
        moves[slot]['voyageCancels']=options
    moves['swordLow']['voyageCancels']=[follow('crouchHeavyFwd','swordLift',11)]
    return {spec[0]:[spec[2]] for spec in specs}
