"""Owned host72 artwork seeds use the existing pinned media resolver/cache."""
import hashlib
import json
from pathlib import Path
import re

REQUIRED_ASSETS={
    'images/board/events/foxy_pk_card_v1.png',
    'images/board/events/foxy_pk_fighting_v1.png',
    'images/board/items/evolution_material_chest.png',
}

def parse_program_index(raw):
    if not 0<len(raw)<=2*1024*1024:raise ValueError('Media index exceeds its bound')
    def unique(pairs):
        value={}
        for key,item in pairs:
            if key in value:raise ValueError('Duplicate JSON index field')
            value[key]=item
        return value
    index=json.loads(raw,object_pairs_hook=unique)
    if not isinstance(index,dict) or set(index)!={'schemaVersion','game','files'} or type(index['schemaVersion']) is not int or index['schemaVersion']!=1 or index['game']!='board' or not isinstance(index['files'],list) or len(index['files'])>4096:
        raise ValueError('Media index schema differs')
    canonical=json.dumps(index,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
    if raw not in (canonical,canonical+b'\n'):raise ValueError('Media index is not exact canonical JSON')
    seen={}
    for row in index['files']:
        if not isinstance(row,dict) or set(row)!={'path','kind','bytes','sha256'}:raise ValueError('Unexpected image descriptor fields')
        path=row['path']
        if not isinstance(path,str) or len(path)>240 or not re.fullmatch(r'images/[a-z0-9_./-]+\.(png|webp|jpg|jpeg)',path) or any(not part or part.startswith('.') for part in path.split('/')) or path in seen:
            raise ValueError('Unsafe or repeated image path')
        if row['kind']!='image' or type(row['bytes']) is not int or not 1<=row['bytes']<=64*1024*1024 or not isinstance(row['sha256'],str) or not re.fullmatch('[0-9a-f]{64}',row['sha256']):raise ValueError('Invalid bounded image descriptor')
        seen[path]=row
    return seen

def validate_assets(plan,project):
    rows=plan['bundledAssets']
    if not isinstance(rows,list) or len(rows)!=len(REQUIRED_ASSETS):
        raise ValueError('The three exact competition, category and chest image descriptors are required')
    catalog=json.loads((Path(project)/'ios-media.json').read_bytes())
    signed_index=parse_program_index((Path(project)/'native-media-index.json').read_bytes())
    seen=set()
    for row in rows:
        if not isinstance(row,dict) or set(row)!={'path','bytes','sha256'}:
            raise ValueError('Unexpected bundled image descriptor fields')
        path=row['path']
        if not isinstance(path,str) or path not in REQUIRED_ASSETS or path in seen or type(row['bytes']) is not int or not 1<=row['bytes']<=64*1024*1024 or not isinstance(row['sha256'],str) or not re.fullmatch('[0-9a-f]{64}',row['sha256']):
            raise ValueError('Bundled image path, size or fingerprint is invalid')
        seen.add(path)
        body=(Path(project)/path).read_bytes()
        if not body.startswith(b'\x89PNG\r\n\x1a\n') or len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256']:
            raise ValueError('Bundled PNG differs from final owner authority: '+path)
        if catalog.get(path)!={'kind':'image','size':row['bytes'],'sha256':row['sha256'],'bundled':True}:
            raise ValueError('Pinned iOS image catalog does not point at this exact seed: '+path)
        if signed_index.get(path)!={'path':path,'kind':'image','bytes':row['bytes'],'sha256':row['sha256']}:
            raise ValueError('Signed program image index differs from final owner artwork: '+path)
    return rows

def keep_asset_seeds(project,plan):
    # Exporter must retain original PNG bytes for the resolver's SHA gate.
    for row in validate_assets(plan,project):
        Path(str(Path(project)/row['path'])+'.import').write_bytes(b'[remap]\n\nimporter="keep"\n')
    preset=Path(project)/'export_presets.cfg'
    body=preset.read_text(encoding='utf-8')
    def include(match):
        patterns=match[1].split(',')
        for path in sorted(REQUIRED_ASSETS):
            if path not in patterns:patterns.append(path)
        return 'include_filter="'+','.join(patterns)+'"'
    body,count=re.subn(r'(?m)^include_filter="([^"]*)"$',include,body)
    if count!=1:raise ValueError('Expected one export include filter in the isolated build copy')
    preset.write_bytes(body.encode('utf-8'))

def verify_packed_assets(entries,plan):
    catalog=json.loads(entries['res://ios-media.json'])
    records=[]
    for row in plan['bundledAssets']:
        body=entries.get('res://'+row['path'],b'')
        if len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256'] or not body.startswith(b'\x89PNG\r\n\x1a\n'):
            raise ValueError('Actual PCK PNG seed differs: '+row['path'])
        if catalog.get(row['path'])!={'kind':'image','size':row['bytes'],'sha256':row['sha256'],'bundled':True}:
            raise ValueError('Actual packed image catalog differs: '+row['path'])
        records.append(dict(row,packedPath='res://'+row['path']))
    return records
