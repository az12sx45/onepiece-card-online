"""Extend the Update 21 native provider whitelist to the exact input-fix pack."""
import argparse
import hashlib
import json
from pathlib import Path

BASE_RUNTIME = '5ad996a5289a7143a640f071dce82c4283ed30cd8da8e1f8d8402054f718f09a'
BASE_PACK = 'one-piexel-848d-694696f300817447'
BASE_MANIFEST = '585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60'


def predicate(pack, manifest_hash):
    return ('provider.selfHost.pack===' + json.dumps(pack) +
            '&&provider.selfHost.manifestSha256===' + json.dumps(manifest_hash)).encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('original', 'config', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    body = args.original.read_bytes()
    before = predicate(BASE_PACK, BASE_MANIFEST)
    if hashlib.sha256(body).hexdigest() != BASE_RUNTIME or body.count(before) != 1:
        raise ValueError('Expected the signed host72 Update 21 runtime')
    config = json.loads(args.config.read_bytes())
    extra = predicate(config['pack'], config['manifestSha256'])
    args.output.write_bytes(body.replace(before, b'((' + before + b')||(' + extra + b'))'))

