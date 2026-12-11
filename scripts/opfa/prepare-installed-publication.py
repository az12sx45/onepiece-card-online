"""Build a verified, create-only input manifest for the tabletop release publisher."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath

KIT = Path(__file__).resolve().parents[2] / 'public/board-fighting/installed-content.json'

def build(installation, runtime):
    kit = json.loads(KIT.read_bytes())
    rows = {}
    def add(file, sha, size=None):
        file = file.resolve(strict=True)
        count = file.stat().st_size
        if size is not None and count != size:
            raise ValueError(f'Unexpected size for {file.name}')
        if sha in rows:
            if count != rows[sha]['bytes']:
                raise ValueError('Inconsistent size for a shared body')
            return
        with file.open('rb') as stream:
            if hashlib.file_digest(stream, 'sha256').hexdigest() != sha:
                raise ValueError(f'Unexpected content for {file.name}')
        rows[sha] = {'sha256': sha, 'bytes': count, 'source': str(file),
                     'key': 'board-fighting/ikemen/sha256/' + sha}
    archive = kit['archive']
    add(runtime / archive['name'], archive['sha256'], archive['bytes'])
    for name, sha in kit['files'].values():
        add(runtime / name, sha)
    identity = '\n'.join(sorted(n + ':' + h for n, h in
        [(archive['name'], archive['sha256']), *kit['files'].values()]))
    if hashlib.sha256(identity.encode()).hexdigest() != kit['contentId']:
        raise ValueError('Installed namespace differs from its member list')
    root = installation.resolve(strict=True)
    index = json.loads((runtime / kit['files']['index'][0]).read_bytes())
    for name, row in index['files'].items():
        if row.get('base') and not name.lower().endswith('.dat'):
            continue
        member = PurePosixPath(name)
        file = (root / member).resolve(strict=True)
        if not file.is_relative_to(root) or member.parts[0] not in {'chars','stages','sound','data'}:
            raise ValueError(f'Unexpected source path {name}')
        add(file, row['sha256'], row['bytes'])
    return {'schema': 1, 'version': kit['version'], 'contentId': kit['contentId'],
            'totalBytes': sum(r['bytes'] for r in rows.values()),
            'objects': [rows[sha] for sha in sorted(rows)]}

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('installation','runtime','output'):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    plan = build(args.installation, args.runtime)
    with args.output.open('x', encoding='utf-8', newline='\n') as dest:
        json.dump(plan, dest, ensure_ascii=False, indent=2)
        dest.write('\n')
    print(len(plan['objects']), plan['totalBytes'], plan['contentId'])
