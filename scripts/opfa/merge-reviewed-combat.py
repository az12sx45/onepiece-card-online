"""Carry reviewed Foxy move fixes over the subsequent 61-fighter roster update."""
import argparse
import hashlib
import json
import shutil
import tempfile
from pathlib import Path


def digest(body):
    return hashlib.sha256(body).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n').encode()


def read_manifest(folder, expected_pack):
    raw = (folder / 'manifest.json').read_bytes()
    manifest = json.loads(raw)
    config = json.loads((folder / 'pack-config.json').read_bytes())
    if manifest['pack'] != expected_pack or config['manifestSha256'] != digest(raw):
        raise ValueError('Unexpected source pack: ' + str(folder))
    return {r['path']:r for r in manifest['files']}, config


def merge_registry(base, live, reviewed):
    baseline, current, additions = (x.splitlines() for x in (base, live, reviewed))
    tail = b'for(let e of Q)e.neck??=$(e),ln(e);export{un as i,dn as n,Y as r,Q as t};'
    n = len(baseline) - 1
    if not (baseline[-1] == additions[-1] == tail and
            baseline[:n] == current[:n] == additions[:n] and
            current[n].startswith(b'// Voyage-specific tuning') and
            b'Q = Q.filter(fighter => playableProfiles.has(fighter.id));' in current[n:]):
        raise ValueError('Character registry has changed independently')
    # Apply the individually tested fighter additions before the current tuning,
    # stat normalization, and the final playable ID list.
    return b'\n'.join(baseline[:n] + additions[n:-1] + current[n:]) + b'\n'


def build(base, live, reviewed, destination):
    base_rows, _ = read_manifest(base, 'one-piexel-848d-5c0f360f10a83772')
    live_rows, config = read_manifest(live, 'one-piexel-848d-829f510252426c9f')
    corrections, _ = read_manifest(reviewed, 'one-piexel-848d-9f9bd59036067fd2')
    roster = json.loads((live / 'roster.json').read_bytes())
    registry = config['modules']['characters']
    def body(folder, row):
        data = (folder / 'files' / row['path']).read_bytes()
        if len(data) != row['bytes'] or digest(data) != row['sha256']:
            raise ValueError(row['path'])
        return data
    if destination.exists() or base_rows.keys() - corrections.keys() or base_rows.keys() - live_rows.keys():
        raise ValueError('Output must be new and both lineages must retain their dependencies')
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as temporary:
        folder = Path(temporary) / 'pack'
        rows = []
        for name in sorted(live_rows.keys() | corrections.keys()):
            original, published, update = base_rows.get(name), live_rows.get(name), corrections.get(name)
            if name == registry:
                data = merge_registry(body(base,original),body(live,published),body(reviewed,update))
                row = {**published,'bytes':len(data),'sha256':digest(data)}
            elif update and update != original:
                if published and published != original and published != update:
                    raise ValueError('Conflicting changed resource: ' + name)
                row, data = update, body(reviewed,update)
            else:
                row, data = published, body(live,published)
            target = folder / 'files' / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            rows.append(row)
        config['assetSetSha256'] = digest(encode(rows))
        config['pack'] = 'one-piexel-848d-' + config['assetSetSha256'][:16]
        manifest = dict(schema=1,pack=config['pack'],files=rows)
        config['manifestSha256'] = digest(encode(manifest))
        config['storagePrefix'] = 'board-fighting/vendor/' + config['pack'] + '/'
        roster['source'].update(url='/'+config['storagePrefix']+registry,
                                sha256=next(r['sha256'] for r in rows if r['path']==registry))
        for name, obj in [('manifest',manifest),('pack-config',config),('roster',roster)]:
            (folder / (name+'.json')).write_bytes(encode(obj))
        shutil.copyfile(live/'package.json', folder/'package.json')
        folder.rename(destination)
    return config['pack']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('base','live','reviewed','destination'):
        parser.add_argument(arg,type=Path)
    print(build(**vars(parser.parse_args())))
