"""Bind supplied menu PNGs to the same fighter IDs used by the combat registry.

Input layout: <portraits>/<playable-id>/{face,portrait}.png. This updates a
copy of a released pack and leaves its historical URLs and data untouched.
"""
import argparse
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

from PIL import Image


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n').encode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def build(source, portraits, destination):
    manifest_bytes = (source / 'manifest.json').read_bytes()
    manifest = json.loads(manifest_bytes)
    config = json.loads((source / 'pack-config.json').read_bytes())
    roster = json.loads((source / 'roster.json').read_bytes())
    if sha(manifest_bytes) != config['manifestSha256'] or config['pack'] != manifest['pack']:
        raise ValueError('Input manifest and pack configuration disagree')
    rows = {row['path']: row for row in manifest['files']}
    ids = [row['id'] for row in roster['fighters']]
    if len(set(ids)) != 61 or len(ids) != 61 or not all(re.fullmatch(r'opfa-[a-z0-9-]+', i) for i in ids):
        raise ValueError('Expected the 61-profile roster')
    # Identify the old face by content, rather than comparing translated names.
    old_faces = {r['sha256'] for p, r in rows.items()
                 if p.startswith('sprites/') and not p.startswith('sprites/opfa-') and p.endswith('-face.png')}
    replaced = [i for i in ids if rows[f'sprites/{i}-face.png']['sha256'] in old_faces]
    if not replaced or {p.name for p in portraits.iterdir() if p.is_dir()} != set(replaced):
        raise ValueError('Provide one portrait pair for every profile using an old face')
    edits = {}
    sizes = {}
    for ident in replaced:
        sizes[ident] = {}
        for role in ('face', 'portrait', 'art'):
            source_role = 'portrait' if role == 'art' else role
            png = portraits / ident / (source_role + '.png')
            with Image.open(png) as im:
                if im.format != 'PNG' or not (0 < im.width <= 4096 and 0 < im.height <= 4096):
                    raise ValueError(f'Invalid PNG: {png}')
                im.load()
                if not im.convert('RGBA').getbbox():
                    raise ValueError(f'Empty portrait: {png}')
                sizes[ident][role] = im.size
            edits[f'sprites/{ident}-{role}.png'] = png.read_bytes()
    module_path = config['modules']['characters']
    module = (source / 'files' / module_path).read_bytes()
    anchor = b'export{un as i,dn as n,Y as r,Q as t};'
    if module.count(anchor) != 1 or sha(module) != roster['source']['sha256']:
        raise ValueError('Unknown combat registry')
    # The original HUD reads the manifest dimensions, while the practice picker
    # and Board menus address the individual PNGs directly.
    metadata = (b'const selectionPortraitSizes=' + encoded(sizes).strip() +
        b';\nfor(const fighter of Q){const sizes=selectionPortraitSizes[fighter.id];if(!sizes)continue;'
        b'for(const [role,[w,h]] of Object.entries(sizes)){const image=fighter.manifest.images[role];'
        b'if(image.src!=="sprites/"+fighter.id+"-"+role+".png")throw Error("Portrait owner mismatch");'
        b'Object.assign(image,{w,h});}}\n')
    edits[module_path] = module.replace(anchor, metadata + anchor)
    if destination.exists():
        raise FileExistsError(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temporary:
        root = Path(temporary) / 'pack'
        for path, row in rows.items():
            if not re.fullmatch(r'[A-Za-z0-9_./-]+', path) or path.startswith('/') or '..' in path.split('/'):
                raise ValueError(f'Invalid resource path: {path}')
            original = source / 'files' / path
            data = original.read_bytes()
            if sha(data) != row['sha256'] or len(data) != row['bytes']:
                raise ValueError(f'Corrupt input: {path}')
            target = root / 'files' / path
            target.parent.mkdir(parents=True, exist_ok=True)
            body = edits.get(path, data)
            target.write_bytes(body)
            row.update(bytes=len(body), sha256=sha(body))
        config['assetSetSha256'] = sha(encoded(manifest['files']))
        manifest['pack'] = config['pack'] = 'one-piexel-848d-' + config['assetSetSha256'][:16]
        config['storagePrefix'] = 'board-fighting/vendor/' + config['pack'] + '/'
        config['manifestSha256'] = sha(encoded(manifest))
        roster['source'].update(url='/' + config['storagePrefix'] + module_path,
                                sha256=rows[module_path]['sha256'])
        for name, obj in [('manifest', manifest), ('pack-config', config), ('roster', roster)]:
            (root / (name + '.json')).write_bytes(encoded(obj))
        if (source / 'package.json').is_file():
            shutil.copyfile(source / 'package.json', root / 'package.json')
        root.rename(destination)
    return {'pack': config['pack'], 'profiles': replaced, 'manifestSha256': config['manifestSha256']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('source', 'portraits', 'destination'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    print(json.dumps(build(args.source, args.portraits, args.destination)))
