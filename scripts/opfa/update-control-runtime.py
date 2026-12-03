"""Extend a signed host72 runtime to the exact next fighting pack."""
import argparse
import hashlib
import json
from pathlib import Path

BASE_RUNTIME = '5ad996a5289a7143a640f071dce82c4283ed30cd8da8e1f8d8402054f718f09a'
BASE_PACK = 'one-piexel-848d-694696f300817447'
BASE_MANIFEST = '585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60'


BASELINES = {
    'dd9de3b2a710db9b4dd76526eff87cd41074aab4c7553857593cafcb08516d5d': (
        'one-piexel-848d-df04861983a083e8',
        'c67920599d1f8b77e932fbf60253abac2552d0c503ccf937c1984fafe026e1ba'),
    BASE_RUNTIME: (BASE_PACK, BASE_MANIFEST),
    'c122a5b6a158ca19a62f5758dada2df8121766eef36bad6b0ca3b4b88e2b09ca': (
        'one-piexel-848d-da7173153e701232',
        'dda1d1657b065fbea49c24e42ef8190ed8f689020ac83075bc6a7d8ce7e08e92'),
}


def predicate(pack, manifest_hash):
    return ('provider.selfHost.pack===' + json.dumps(pack) +
            '&&provider.selfHost.manifestSha256===' + json.dumps(manifest_hash)).encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('original', 'config', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    body = args.original.read_bytes()
    previous = BASELINES.get(hashlib.sha256(body).hexdigest())
    if previous is None:
        raise ValueError('Unknown signed host72 source runtime')
    before = predicate(*previous)
    if body.count(before) != 1:
        raise ValueError('Ambiguous source pack predicate')
    config = json.loads(args.config.read_bytes())
    extra = predicate(config['pack'], config['manifestSha256'])
    args.output.write_bytes(body.replace(before, b'((' + before + b')||(' + extra + b'))'))

