"""Exact supplemental OPFA body atlas. Does not modify an existing pack or atlas.

API: render_source_timeline(folder, definition, fit, timelines, output_png,
                            *, max_width=1024) -> {anims,durations,timelines,png,source,spriteRefs}
Timelines contain original build_body_pack.animation tuples:
(group, image, offset_x, offset_y, ticks, flip_flags, clsn1_boxes).
All returned rectangles are local to the supplemental PNG. To append below an
existing sheet, add base.height to frame[1] and keep all other fields unchanged.
"""
from pathlib import Path
import hashlib
import sys
sys.dont_write_bytecode=True

COMPILER_ROOT = (Path(__file__).resolve().parent/'compiler')
if str(COMPILER_ROOT) not in sys.path:
    sys.path.insert(0, str(COMPILER_ROOT))
from build_body_pack import SpriteBank
from fighter_proportions import fit_sprite, fit_box, units
from PIL import Image


def file_proof(path):
    path=Path(path)
    return {'path':str(path),'bytes':path.stat().st_size,
            'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}


def render_source_timeline(folder, definition, fit, timelines, output_png, *, max_width=1024):
    folder, output_png = Path(folder), Path(output_png)
    if not timelines:
        raise ValueError('No source timelines to render')
    bank=SpriteBank(folder/definition['sprite'],folder/definition['pal1'])
    pictures={};anchors={};source_refs={}
    for name, frames in timelines.items():
        if not frames:
            raise ValueError((folder.name,name,'empty animation'))
        for g,n,dx,dy,ticks,flags,boxes in frames:
            if ticks <= 0:
                raise ValueError((folder.name,name,g,n,'unbounded/non-positive duration',ticks))
            key=(int(g),int(n),str(flags))
            if key in pictures:
                continue
            if g<0:
                ax=ay=0;image=Image.new('RGBA',(1,1))
            else:
                if (g,n) not in bank.by_id:
                    raise ValueError((folder.name,name,'missing original SFF sprite',(g,n)))
                ax,ay,image=bank.sprite((g,n))
            # Canonicalize transparent PCX palette RGB to zero. Some atlas
            # pipelines inspect RGB before alpha; preserve every visible pixel.
            canonical=Image.new('RGBA',image.size,(0,0,0,0))
            canonical.alpha_composite(image)
            image=canonical
            # Bake original AIR face flips into pixels and the source anchor.
            if 'H' in flags:
                ax=image.width-ax;image=image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if 'V' in flags:
                ay=image.height-ay;image=image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            crop=image.getbbox() or (0,0,1,1)
            trimmed=image.crop(crop)
            anchors[key]=(ax-crop[0],ay-crop[1],trimmed.height)
            pictures[key]=fit_sprite(trimmed,fit)
            source_refs[key]={'group':g,'image':n,'flags':flags,'crop':list(crop),
                              'sourceAxis':[ax,ay],'sourceCropSize':list(trimmed.size)}
    if max_width <= 0:
        raise ValueError('Invalid atlas width')
    width=max(max_width,max(p.width for p in pictures.values()))
    rects={};x=y=row_height=0
    for key,picture in pictures.items():
        if x+picture.width>width:
            x=0;y+=row_height+1;row_height=0
        rects[key]=[x,y,*picture.size]
        x+=picture.width+1;row_height=max(row_height,picture.height)
    atlas=Image.new('RGBA',(width,y+row_height))
    for key,picture in pictures.items():
        atlas.paste(picture,tuple(rects[key][:2]))
    output_png.parent.mkdir(parents=True,exist_ok=True)
    atlas.save(output_png)
    anims={};durations={};timing={}
    for name,frames in timelines.items():
        sequence=[];ticks=[];collisions=[]
        for g,n,dx,dy,duration,flags,boxes in frames:
            key=(int(g),int(n),str(flags));ax,ay,raw_height=anchors[key];rect=rects[key]
            # Exact existing retained_clips/build_body_pack anchor convention.
            pivot=[units(ax-dx,fit),rect[3]-units(raw_height-(ay-dy+fit.sole_offset),fit)]
            sequence.append([*rect,*pivot,0]);ticks.append(duration)
            collisions.append([fit_box([min(x1,x2),-max(y1,y2),abs(x2-x1)+1,abs(y2-y1)+1],fit)
                               for x1,y1,x2,y2 in boxes])
        anims[name]={'frames':sequence,'fps':60,'loop':False}
        durations[name]=ticks
        timing[name]={'durations':ticks,'strikeBoxes':collisions}
    return {'anims':anims,'durations':durations,'timelines':timing,
            'png':{**file_proof(output_png),'width':atlas.width,'height':atlas.height},
            'source':{'folder':str(folder),'sff':file_proof(folder/definition['sprite']),
                      'palette':file_proof(folder/definition['pal1']),
                      'fit':dict(fit._asdict()),'renderer':'exact SFF sprites + original AIR offsets/flags; no pose substitution'},
            'spriteRefs':[{**source_refs[key],'rect':rects[key]} for key in pictures]}
