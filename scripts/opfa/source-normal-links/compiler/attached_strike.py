"""Compose a timed close-range assist with its caster while keeping body hurt geometry separate."""
from PIL import Image, ImageDraw


def timeline(frames):
    return [frame for frame in frames for _ in range(max(1,frame[4]))]


def layer(bank, frame, offset=(0,0)):
    group, image, dx, dy, _, flags, _ = frame
    ax, ay, body = bank.sprite((group,image))
    if "H" in flags:
        body = body.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        ax = body.width - ax
    if "V" in flags:
        body = body.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        ay = body.height - ay
    return dx+offset[0]-ax, dy+offset[1]-ay, body


def shadow_claws(tick, length):
    # Original Voyage effect. Stagger three hooks as they rise out of a
    # floor shadow and fold back. Coordinates are relative to its spawn.
    from math import sin, pi
    phase = min(1, tick / max(1,length-1))
    lift = sin(phase*pi)**1.4
    alpha = round(255*sin(phase*pi)**0.6)
    img = Image.new("RGBA",(69,59))
    draw = ImageDraw.Draw(img)
    draw.ellipse((4,44,59,50), fill=(30,14,48,alpha*2//3))
    for i in range(3):
        x = 11 + i*12
        y = round(45-(28+i*6)*lift)
        draw.polygon([(x-4,47),(x+1,34),(x+7,y+2),(x+18,y),
                      (x+10,y+5),(x+5,37),(x+5,46)],fill=(38,17,53,alpha))
        draw.line([(x+2,36),(x+7,y+2),(x+14,y+1)],fill=(175,111,209,alpha),width=1)
    return -18,-45,img


def build_attached_strike(name, body, assist, bank, prepared, images, moves, bindings):
    robin = name == "NicoRobin"
    start, ox, oy, scale = (9,20,0,1) if robin else (1,30,10,0.5)
    body_ticks, assist_ticks = timeline(body), timeline(assist)
    duration = max(len(body_ticks),start+len(assist_ticks))
    poses, boxes = [], []
    for tick in range(duration):
        body_frame = body_ticks[min(tick,len(body_ticks)-1)]
        layers = [layer(bank,body_frame)]
        box = None
        if start <= tick < start + len(assist_ticks):
            at = tick-start
            frame = assist_ticks[at]
            if robin:
                layers.append(layer(bank,frame,(ox,oy)))
            else:
                x,y,image = shadow_claws(at,len(assist_ticks))
                layers.append((ox+x,oy+y,image))
            if frame[6]:
                left = ox+min(min(b[0],b[2]) for b in frame[6])*scale
                right = ox+max(max(b[0],b[2]) for b in frame[6])*scale
                top = oy+min(min(b[1],b[3]) for b in frame[6])*scale
                bottom = oy+max(max(b[1],b[3]) for b in frame[6])*scale
                box = [round(left),round(-bottom),round(right-left+1),round(bottom-top+1)]
        left, top = min(x for x,_,_ in layers), min(y for _,y,_ in layers)
        right = max(x+i.width for x,_,i in layers)
        bottom = max(y+i.height for _,y,i in layers)
        composite = Image.new("RGBA",(right-left,bottom-top))
        for x,y,image in layers:
            composite.alpha_composite(image,(x-left,y-top))
        bounds = composite.getbbox()
        if not bounds:
            raise ValueError(f"{name} invisible heavy at tick {tick}")
        key = (-2,tick,"heavy")
        images[key] = -left-bounds[0],-top-bounds[1],composite.crop(bounds)
        poses.append((key,0,0,1))
        boxes.append(box)
    active = [n for n,b in enumerate(boxes) if b]
    if not active or len(active) != active[-1]-active[0]+1:
        raise ValueError(f"{name} changed assist collision timeline")
    hit = dict(frames=[active[0],active[-1]],box=boxes[active[0]],
               frameBoxes=boxes[active[0]:active[-1]+1],damage=20 if robin else 25,
               guard="mid",hitstun=14,blockstun=9,push=4,hitstop=5,spark="light")
    prepared["heavy"] = poses
    moves["heavy"] = dict(name="一輪花・掌擊" if robin else "影爪",
                          anim="heavy",kind="normal",stance="stand",durations=[1]*duration,
                          hits=[hit],reachNotHurt=True,cancelable=True,sfx="swingHeavy")
    bindings["heavy"] = dict(state=210,action=210,helper=215,helperStart=start,
                             implementation="voyage-grounded-neutral")
