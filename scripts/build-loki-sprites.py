"""Pack the commissioned transparent master frames into the fighter engine's native scale."""
from pathlib import Path
from PIL import Image
import json
root = Path(__file__).resolve().parents[1] / "public/board-fighting/fighters/loki"
master = Image.open(root / "animation-master.png").convert("RGBA")
portrait = Image.open(root / "loki-art.png").convert("RGBA")
out = root / "sprites"
out.mkdir(exist_ok=True)
atlas = Image.new("RGBA", (4*120, 4*108))
coords = []
for row in range(4):
    for col in range(4):
        w, h = master.size
        cell = master.crop((round(col*w/4), round(row*h/4), round((col+1)*w/4), round((row+1)*h/4)))
        bounds = cell.getchannel("A").point(lambda a: 255 if a > 96 else 0).getbbox()
        assert bounds
        sprite = cell.crop(bounds)
        sprite.thumbnail((114, 94),Image.Resampling.LANCZOS)
        x, y = col*120, row*108
        atlas.alpha_composite(sprite,(x+(120-sprite.width)//2,y+101-sprite.height))
        coords.append([x,y,120,108,60,101,0])
atlas.save(out / "loki.png", optimize=True)
def artwork(name, size, region):
    im = portrait.crop(region)
    im.thumbnail(size,Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA",size)
    canvas.alpha_composite(im,((size[0]-im.width)//2,size[1]-im.height))
    canvas.save(out / ("loki-"+name+".png"),optimize=True)
w,h = portrait.size
for name, size, region in [
    ("art",(240,146),(0,0,w,h)), ("portrait",(62,86),(int(w*.32),0,w,int(h*.72))),
    ("face",(32,24),(int(w*.57),int(h*.08),int(w*.9),int(h*.34))),
    ("cutin",(192,72),(int(w*.24),int(h*.05),w,int(h*.46))),
    ("cutin2",(224,84),(0,int(h*.16),w,int(h*.58)))]:
    artwork(name,size,region)
(root/"frames.json").write_text(json.dumps(coords,separators=(",",":"))+"\n",encoding="utf8")
