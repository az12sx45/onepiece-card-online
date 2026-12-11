"""Add the installed OPFA identity to the deployed host72 Board runtime."""
import argparse
import hashlib
import json
from pathlib import Path

BASE_SHA256 = 'ae3780a42379aed2f974f32c857eb1042612418775fbbd16b08ce21232ba45d5'
KIT = Path(__file__).resolve().parents[2] / 'public/board-fighting/installed-content.json'

def port(source, destination):
    base = source.read_bytes()
    if hashlib.sha256(base).hexdigest() != BASE_SHA256:
        raise ValueError('Expected the verified Android 27 / iOS 30 native-game-runtime.js')
    kit = json.loads(KIT.read_text(encoding='utf8'))
    anchor = b"    const playable=opfaPackIds.filter(id=>id.startsWith('opfa-'));"
    if base.count(anchor) != 1:
        raise ValueError('61-fighter cohort guard missing')
    condition = [
        "    if (provider.installedContent) {",
        "      return provider.version === " + json.dumps(kit['version']),
        "        && provider.installedContent.indexSha256 === " + json.dumps(kit['files']['index'][1]),
        "        && provider.installedContent.rosterSha256 === " + json.dumps(kit['rosterSha256']),
        "        && ids.every((id,i)=>id===playable[i]);",
        "    }",
    ]
    newline = b'\r\n' if b'\r\n' in base else b'\n'
    result = base.replace(anchor, anchor + newline + newline.join(s.encode() for s in condition))
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.resolve() == source.resolve():
        raise ValueError('Use a separate output file')
    destination.write_bytes(result)
    print(hashlib.sha256(result).hexdigest(), len(result))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    port(args.source, args.destination)
