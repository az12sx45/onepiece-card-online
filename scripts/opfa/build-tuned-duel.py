"""Build the Voyage duel tuning from the last released combat pack."""
import hashlib
import json
import sys
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageFilter

def digest(data):
    return hashlib.sha256(data).hexdigest()

def encode(obj):
    return (json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n').encode()

def insert_before(data, anchor, snippet):
    if data.count(anchor) != 1:
        raise ValueError(f'Expected one source anchor: {anchor!r}')
    return data.replace(anchor, snippet+anchor)

def armor_contrast(data):
    # Preserve alpha, effects and atlas geometry. Restrict the small-radius
    # detail pass to the existing sixteen costume poses in the first two rows.
    im = Image.open(BytesIO(data)).convert('RGBA')
    for index in range(16):
        x, y = (index % 8)*120, (index // 8)*110
        cell = im.crop((x,y,x+120,y+110))
        sharpened = cell.convert('RGB').filter(ImageFilter.UnsharpMask(radius=.85, percent=105, threshold=5))
        # Keep antialiased silhouette pixels and transparent RGB unchanged.
        solid = cell.getchannel('A').point(lambda a: 255 if a >= 240 else 0)
        cell.paste(sharpened, (0,0), solid)
        cell.putalpha(im.getchannel('A').crop((x,y,x+120,y+110)))
        im.paste(cell,(x,y))
    out=BytesIO()
    im.save(out,'PNG')
    return out.getvalue()

def build(src,dst):
    raw=(src/'manifest.json').read_bytes()
    if digest(raw) != 'e23a1c6b4eed422d3f5983f9e7b5aa3b9d312644cca0811ef69d874baa8202d7':
        raise ValueError('Expected the released r4 source manifest')
    manifest=json.loads(raw)
    config=json.loads((src/'pack-config.json').read_bytes())
    roster=json.loads((src/'roster.json').read_bytes())
    dst.mkdir(parents=True,exist_ok=False)
    tune=Path(__file__).with_name('tune-duel.mjs').read_text('utf-8').replace('export function tuneDuel','function tuneDuel').encode()
    for row in manifest['files']:
        path=row['path']
        data=(src/'files'/path).read_bytes()
        if digest(data)!=row['sha256'] or len(data)!=row['bytes']:
            raise ValueError(path)
        if path==config['modules']['characters']:
            data=insert_before(data,b'for(let e of Q)e.neck',tune+b'\ntuneDuel(Q);\n')
            roster['source']['sha256']=digest(data)
        elif path=='assets/titleDemo-CYRhJsQ3.js':
            # Same public button edge as the player's heavy follow-up. Use the
            # actual landed marker and only the three eligible lance stages.
            data=insert_before(data,b'  const routes = moves[actor.move]?.voyageCancels;', b"""  const follow = moves[actor.move]?.voyageFollow;
  const lance = actor.char === 'opfa-donkrieg' && follow?.inputs.specialF;
  const crossKick = actor.char === 'opfa-kaku' && actor.move === 'specialF';
  if ((lance || crossKick) && follow && actor.voyageLanded &&
      actor.t >= follow.firstTick) {
    const last = actor.history[actor.history.length - 1] >>> 4;
    return (last & keys.heavy) ? 0 : keys.heavy;
  }
""")
        elif path=='sprites/opfa-donkrieg.png':
            data=armor_contrast(data)
        row.update(bytes=len(data),sha256=digest(data))
        target=dst/'files'/path
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    config['assetSetSha256']=digest(encode(manifest['files']))
    pack='one-piexel-848d-'+config['assetSetSha256'][:16]
    config['pack']=manifest['pack']=pack
    config['storagePrefix']='board-fighting/vendor/'+pack+'/'
    config['manifestSha256']=digest(encode(manifest))
    roster['source']['url']='/'+config['storagePrefix']+config['modules']['characters']
    for name,value in [('manifest',manifest),('pack-config',config),('roster',roster),('package',{'type':'module'})]:
        (dst/(name+'.json')).write_bytes(encode(value))
    print(pack,config['manifestSha256'])
if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
