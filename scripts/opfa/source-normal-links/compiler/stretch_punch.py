"""Compose three reach bands from the captain's own wind-up, arm and fist."""
from PIL import Image

from fighter_proportions import fit_box
from forms import ordinary_hit


def install(actor, folder, definition, fit, directory, fields, sections, animation):
    states = sections((folder / definition['cns']).read_text('latin1'), 'statedef')
    air = sections((folder / definition['anim']).read_text('latin1'), 'begin action')
    moves, anims = actor['moves'], actor['manifest']['anims']
    pose = anims[moves['specialN']['anim']]['frames']
    atlas = directory / 'opfa-luffy-v2.png'
    with Image.open(atlas) as source:
        sheet = source.convert('RGBA')
    x,y,w,h,pivot,sole,_ = pose[6]
    if (w,h,pivot,sole) != (48,45,21,45):
        raise ValueError('Remeasure captain arm on the selected atlas')
    body = sheet.crop((x,y,x+w,y+h))
    # Only the horizontal forearm and clenched fist travel. The boots
    # extend past the elbow in this drawing and must keep their position.
    wrist, knuckles, top, bottom = 34, 41, 6, 18
    arm = body.crop((wrist,top,knuckles,bottom))
    fist = body.crop((knuckles,top,w,bottom))
    base = body.copy()
    base.paste((0,0,0,0),(wrist,top,w,bottom))
    frames = {num:animation(air[num]) for num in (220,221,222,223,229)}
    impacts = {}
    for num in (221,222,223):
        for group, index, _, _, _, _, boxes in frames[num]:
            if boxes:
                limits = [fit_box([min(x1,x2),-max(y1,y2),abs(x2-x1)+1,abs(y2-y1)+1],fit)
                          for x1,y1,x2,y2 in boxes]
                impacts[(num,index)] = max(left+width for left,_,width,_ in limits)
    reaches = sorted(set(impacts.values()))
    rows = Image.new('RGBA',(sheet.width, sheet.height+(h+1)*len(reaches)))
    rows.paste(sheet,(0,0))
    pictures = {}
    for line,reach in enumerate(reaches):
        width = pivot + reach
        if width <= wrist+fist.width or width > rows.width:
            raise ValueError('Punch outside its atlas row')
        yy = sheet.height + line*(h+1)
        rows.paste(base,(0,yy))
        rows.paste(arm.resize((width-fist.width-wrist,bottom-top),Image.Resampling.NEAREST),(wrist,yy+top))
        rows.paste(fist,(width-fist.width,yy+top))
        pictures[reach] = [0,yy,width,h,pivot,sole,0]
    rows.save(atlas)
    bindings = {}
    gather = 'pistolWindup'
    anims[gather] = dict(frames=[pose[min(4,i//3)] for i in range(len(frames[220]))])
    moves[gather] = dict(name='橡膠手槍・蓄勢',kind='special',stance='stand',anim=gather,hits=[],
        durations=[f[4] for f in frames[220]],voyageHold=dict(button=64,minimum=9,strongAt=41,
        autoRelease=80,loopFrame=10,tap='specialN',middleAt=25,middle='pistolMiddle',strong='pistolLong'))
    for num,slot,title,protection in [(221,'specialN','近',9),(222,'pistolMiddle','中',12),(223,'pistolLong','遠',16)]:
        hit = ordinary_hit(frames[num],states[num],fields)
        hit['box'] = fit_box(hit['box'],fit)
        hit['frameBoxes'] = [fit_box(b,fit) for b in hit['frameBoxes']]
        drawings = []
        for group,index,*_ in frames[num]:
            reach = impacts.get((num,index))
            drawings.append(pictures[reach] if reach else pose[5 if group==201 or index==0 else 7])
        drawings.extend(pose[i] for i in (7,8,9,10))
        anims[slot+'Pistol'] = dict(frames=drawings)
        move = dict(name='橡膠手槍・'+title+'程',kind='special',stance='stand',anim=slot+'Pistol',
            durations=[f[4] for f in frames[num]+frames[229]],hits=[hit],sfx='swingHeavy',
            voyageThrowProtection=protection)
        if num!=223:
            move['voyageJumpConfirm']=[3,sum(f[4] for f in frames[num])]
        moves[slot]=move
        bindings[slot]=dict(state=num,action=num,recovery=229,windup=220)
    moves['specialN']['voyageWindup']=gather
    bindings['specialN']['heldRelease']=dict(minTicks=9,middleAt=25,strongAt=41,automaticAt=80)
    return bindings
