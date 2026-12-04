from pathlib import Path
import argparse,hashlib,json,re,struct
from PIL import Image,ImageChops
parser=argparse.ArgumentParser(description='Read-only proof of original menu atlas crops versus manifest-pinned original individual PNGs; requires Pillow.')
parser.add_argument('pack',type=Path,help='Original immutable pack directory containing files/ and manifest.json')
parser.add_argument('output',type=Path,help='Proof JSON path (the only written file)')
args=parser.parse_args()
ROOT=args.pack.resolve()
OUT=args.output.resolve()
REPO=Path(__file__).resolve().parents[2]
COMMIT='34df55f88e475ae2fdb771b81bb93774095b6d49'
sha=lambda data:hashlib.sha256(data).hexdigest()
def chunks(raw):
    pos=8;result={}
    while pos+12<=len(raw):
        n=struct.unpack('>I',raw[pos:pos+4])[0];kind=raw[pos+4:pos+8].decode('ascii');data=raw[pos+8:pos+8+n];pos+=n+12
        if kind in ['iCCP','gAMA','sRGB','cHRM','cICP','mDCV','cLLI']:
            row={'bytes':n,'sha256':sha(data)}
            if kind=='gAMA':row['gamma']=struct.unpack('>I',data)[0]/100000
            if kind=='sRGB':row['intent']=data[0]
            if kind=='cHRM':row['values']=[x/100000 for x in struct.unpack('>8I',data)]
            if kind=='iCCP':row['profileName']=data.split(b'\0',1)[0].decode('latin1')
            result[kind]=row
        if kind=='IEND':break
    return result

loader=ROOT/'files/assets/sprites-DmqNRs57.js';source=loader.read_bytes()
assert sha(source)=='9773ee260c5e1dc4d4afbb9bb066ab133b51f8ed8180275a47494cf60173ff14'
match=re.search(r'O=\{url:`([^`]+)`,rects:(\{.*?\})\},k=null;',source.decode('utf8'));assert match
atlaspath=match[1];rects=json.loads(match[2]);manifest=json.loads((ROOT/'manifest.json').read_bytes());rows={r['path']:r for r in manifest['files']}
atlasbytes=(ROOT/'files'/atlaspath).read_bytes();assert sha(atlasbytes)==rows[atlaspath]['sha256'];assert len(atlasbytes)==rows[atlaspath]['bytes']
atlasmeta=chunks(atlasbytes)
with Image.open(ROOT/'files'/atlaspath) as image:atlas=image.convert('RGBA')
pins={}
for label,name in [('old53','board-fighting-vendor-manifest.json'),('r44','board-fighting-vendor-manifest-opfa-r44.json'),('u24','board-fighting-vendor-manifest-opfa-u24.json'),('r4','board-fighting-vendor-manifest-opfa.json')]:
    raw=(REPO/'config'/name).read_bytes();data=json.loads(raw)
    pins[label]={'pack':data['pack'],'config':'config/'+name,'configFileSha256':sha(raw),'rows':{r['path']:r for r in data['files']}}
checks=[];allowlist={};entries={};exceptions=[]
for path,rect in rects.items():
    raw=(ROOT/'files'/path).read_bytes();assert path in rows;assert sha(raw)==rows[path]['sha256'];assert len(raw)==rows[path]['bytes']
    with Image.open(ROOT/'files'/path) as image:individual=image.convert('RGBA')
    x,y,w,h=rect;crop=atlas.crop((x,y,x+w,y+h));same_size=individual.size==crop.size
    row={'path':path,'rect':rect,'sha256':sha(raw),'bytes':len(raw),'individualDimensions':list(individual.size),'cropDimensions':list(crop.size),'dimensionsEqual':same_size,'individualColorMetadata':chunks(raw),'atlasColorMetadata':atlasmeta}
    row['colorMetadataEqual']=row['individualColorMetadata']==atlasmeta
    if same_size:
        alpha=individual.getchannel('A');row['alphaEqual']=ImageChops.difference(alpha,crop.getchannel('A')).getbbox() is None
        difference=ImageChops.difference(individual.convert('RGB'),crop.convert('RGB'))
        max_channel=ImageChops.lighter(ImageChops.lighter(*difference.split()[:2]),difference.split()[2])
        changed=max_channel.point(lambda v:255 if v else 0);visible=alpha.point(lambda v:255 if v else 0)
        row['visibleRgbDifferentPixels']=ImageChops.multiply(changed,visible).histogram()[255]
        row['hiddenAlphaZeroRgbDifferentPixels']=ImageChops.multiply(changed,ImageChops.invert(visible)).histogram()[255]
        row['visibleRgbEqual']=row['visibleRgbDifferentPixels']==0
    else:row.update(alphaEqual=False,visibleRgbEqual=False)
    pinrows={label:{'image':pin['rows'].get(path),'atlas':pin['rows'].get(atlaspath)} for label,pin in pins.items()}
    row['historicalRows']={label:{'image':{'sha256':r['image']['sha256'],'bytes':r['image']['bytes']} if r['image'] else None,'atlas':{'sha256':r['atlas']['sha256'],'bytes':r['atlas']['bytes']} if r['atlas'] else None} for label,r in pinrows.items()}
    row['fourPinsShaAndBytesIdentical']=all(r['image'] and r['atlas'] and r['image']['sha256']==row['sha256'] and r['image']['bytes']==row['bytes'] and r['atlas']['sha256']==sha(atlasbytes) and r['atlas']['bytes']==len(atlasbytes) for r in pinrows.values())
    row['eligible']=all(row[k] for k in ['dimensionsEqual','alphaEqual','visibleRgbEqual','colorMetadataEqual','fourPinsShaAndBytesIdentical'])
    if row['eligible']:
        allowlist[path]=row['sha256'];entries[path]={'sha256':row['sha256'],'bytes':row['bytes'],'width':individual.width,'height':individual.height}
    else:exceptions.append({'path':path,'reasons':[k for k in ['dimensionsEqual','alphaEqual','visibleRgbEqual','colorMetadataEqual','fourPinsShaAndBytesIdentical'] if not row[k]]})
    checks.append(row)
result={'schemaVersion':1,'status':'COMPLETE_PIXEL_AND_COLOR_METADATA_PROOF','sourcePack':manifest['pack'],'sourceManifestSha256':sha((ROOT/'manifest.json').read_bytes()),'loaderSha256':sha(source),'atlas':{'path':atlaspath,'sha256':sha(atlasbytes),'bytes':len(atlasbytes),'dimensions':list(atlas.size),'colorMetadata':atlasmeta},'exactPinCommit':COMMIT,'historicalPins':{k:{n:v for n,v in p.items() if n!='rows'} for k,p in pins.items()},'summary':{'mappedPaths':len(rects),'eligiblePaths':len(allowlist),'exceptions':len(exceptions),'pixelOrDimensionMismatch':sum(not all(r[k] for k in ['dimensionsEqual','alphaEqual','visibleRgbEqual']) for r in checks),'colorMetadataDifferences':sum(not r['colorMetadataEqual'] for r in checks),'historicalPinDifferences':sum(not r['fourPinsShaAndBytesIdentical'] for r in checks),'pathsWithHiddenAlphaZeroRgbDifferences':sum(bool(r.get('hiddenAlphaZeroRgbDifferentPixels')) for r in checks)},'allowlist':allowlist,'allowlistEntries':entries,'notEqual':exceptions,'checks':checks,'limits':['All original PNG/atlas bytes verified against r4 manifest; each allowed path and atlas SHA/bytes also match all four exact config pins.','Eligibility requires dimensions, full alpha channel, visible RGB and color metadata equality. Hidden RGB at alpha0 is reported separately and cannot affect visible compositing.','No PNG written/copied. Metadata differences are excluded from allowlist, requiring separate browser color validation.']}
OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf8')
print(json.dumps({'status':result['status'],**result['summary'],'notEqual':exceptions},ensure_ascii=False))
