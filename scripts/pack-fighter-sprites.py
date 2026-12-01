"""Export native sprite atlas and portrait derivatives from a transparent four-by-four animation sheet."""
from pathlib import Path
import sys
import cv2
import numpy as np
from PIL import Image
who = sys.argv[1]
root = Path(__file__).resolve().parents[1] / "public/board-fighting/fighters" / who
master = Image.open(root / "animation-master.png").convert("RGBA")
out = root / "sprites"
out.mkdir(exist_ok=True)
alpha=np.array(master.getchannel("A"))
_,labels,stats,cents=cv2.connectedComponentsWithStats((alpha>70).astype("uint8"))
bodies=sorted(range(1,len(stats)),key=lambda i:stats[i,4],reverse=True)[:16]
assert len(bodies)==16 and min(stats[i,4] for i in bodies)>3000
ordered=[]
for i in range(4):
    ordered.extend(sorted(sorted(bodies,key=lambda j:cents[j,1])[i*4:i*4+4],key=lambda j:cents[j,0]))
atlas=Image.new("RGBA",(480,432))
# The numbered dimensions match the standing hurtbox in each fighter definition.
standing_height = {"uta":70, "carrot":67, "rocks":83, "yamato":82}
scale = min(114/max(stats[j,2]+4 for j in bodies),94/max(stats[j,3]+4 for j in bodies))
if who in standing_height:
    scale = min(scale, standing_height[who]/stats[ordered[0],3])
for i,k in enumerate(ordered):
    x,y,w,h,_=stats[k]
    box=(max(0,x-2),max(0,y-2),min(master.width,x+w+2),min(master.height,y+h+2))
    cell=master.crop(box)
    # Each pose keeps the same world-to-texture scale, including crouches and airborne poses.
    cell=cell.resize((max(1,round(cell.width*scale)),max(1,round(cell.height*scale))),Image.Resampling.LANCZOS)
    atlas.alpha_composite(cell,(i%4*120+(120-cell.width)//2,i//4*108+101-cell.height))
if who == "uta":
    # A clean isolated note beside her left hand on the third row.
    w, h = master.size
    note = master.crop((round(.192*w), round(.513*h), round(.233*w), round(.564*h)))
    note.thumbnail((30,30), Image.Resampling.LANCZOS)
    extended=Image.new("RGBA",(480,464))
    extended.alpha_composite(atlas)
    extended.alpha_composite(note,((32-note.width)//2,432+(32-note.height)//2))
    atlas=extended
atlas.save(out/(who+".png"),optimize=True)
x,y,w,h,_=stats[ordered[0]]
art=Image.open(root/(who+"-art.png")).convert("RGBA") if (root/(who+"-art.png")).exists() else master.crop((x,y,x+w,y+h))
# Face centre and crop are authored for each drawing.
face={"uta":(.25,.01,.87,.35),"carrot":(.38,.14,.87,.48),"yamato":(.34,.01,.81,.34),"rocks":(.33,0,.83,.36),"lucci-cp0":(.5,.04,.97,.4),"luffy-newworld":(.30,0,.76,.33),"sabo":(.38,.0,.78,.26),"corazon":(.49,.0,.83,.22),"loki":(.57,.08,.9,.34)}[who]
for name,sz,area in [("art",(240,146),(0,0,1,1)),("portrait",(62,86),(.1,0,1,.75)),
                      ("face",(32,24),face),("cutin",(192,72),(0,0,1,.52)),("cutin2",(224,84),(0,0,1,.52))]:
    im=art.crop(tuple(round(v*(art.width if i%2==0 else art.height)) for i,v in enumerate(area)))
    im.thumbnail(sz,Image.Resampling.LANCZOS)
    canvas=Image.new("RGBA",sz)
    canvas.alpha_composite(im,((sz[0]-im.width)//2,sz[1]-im.height))
    canvas.save(out/(who+"-"+name+".png"),optimize=True)
