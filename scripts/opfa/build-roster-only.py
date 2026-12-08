"""Build the playable roster from the installed game's primary DEF profiles."""
import argparse
import hashlib
import json
from pathlib import Path

def encode(value):
    return (json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n').encode()

def sha(value):
    return hashlib.sha256(value).hexdigest()

def build(source, installation, dest):
    manifest_bytes = (source / 'manifest.json').read_bytes()
    if sha(manifest_bytes) != '0596df5bf8b227d360890dc2fbed50858db9d6484f3d57c13d2f0837cf102221':
        raise ValueError('Unexpected source pack')
    manifest = json.loads(manifest_bytes)
    config = json.loads((source / 'pack-config.json').read_bytes())
    roster = json.loads((source / 'roster.json').read_bytes())
    profiles = [row['id'] for row in json.loads(installation.read_bytes())['fighters'] if not row.get('variantOf')]
    roster['fighters'] = [row for row in roster['fighters'] if row['id'] in profiles]
    ids = [row['id'] for row in roster['fighters']]
    if len(ids) != 61 or len(profiles) != 61 or set(ids) != set(profiles) or len(set(ids)) != 61:
        raise ValueError('Installed profiles do not match combat definitions')
    dest.mkdir(parents=True, exist_ok=False)
    for row in manifest['files']:
        path = row['path']
        body = (source / 'files' / path).read_bytes()
        if len(body) != row['bytes'] or sha(body) != row['sha256']:
            raise ValueError(path)
        if path == config['modules']['characters']:
            anchor = b'export{un as i,dn as n,Y as r,Q as t};'
            if body.count(anchor) != 1:
                raise ValueError('Unexpected character module')
            # Initialize all referenced helpers first. Restrict both selectable
            # exports before any importing scene can cache an array or an index.
            select = b'\nconst playableProfiles = new Set(' + encode(ids).strip() + b');\n'
            select += b'Q = Q.filter(fighter => playableProfiles.has(fighter.id));\n'
            select += b'X = Q.map(fighter => fighter.id);\n'
            body = body.replace(anchor, select + anchor)
            row.update(bytes=len(body), sha256=sha(body))
            roster['source']['sha256'] = row['sha256']
        output = dest / 'files' / path
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(body)
    config['assetSetSha256'] = sha(encode(manifest['files']))
    manifest['pack'] = config['pack'] = 'one-piexel-848d-' + config['assetSetSha256'][:16]
    config['storagePrefix'] = 'board-fighting/vendor/' + config['pack'] + '/'
    config['manifestSha256'] = sha(encode(manifest))
    roster['source']['url'] = '/' + config['storagePrefix'] + config['modules']['characters']
    for name, value in [('manifest', manifest), ('pack-config', config), ('roster', roster), ('package', {'type':'module'})]:
        (dest / (name + '.json')).write_bytes(encode(value))
    print(config['pack'], config['manifestSha256'], len(ids))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ['source', 'installation', 'dest']:
        parser.add_argument(arg, type=Path)
    opts = parser.parse_args()
    build(opts.source, opts.installation, opts.dest)
