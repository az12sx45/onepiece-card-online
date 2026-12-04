"""Pin an audited contact-pack candidate; historical Update24 stays immutable."""
import hashlib
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
candidate = Path(sys.argv[1])
raw_config = (candidate / 'pack-config.json').read_bytes()
raw_manifest = (candidate / 'manifest.json').read_bytes()
config, manifest = json.loads(raw_config), json.loads(raw_manifest)
digest = lambda b: hashlib.sha256(b).hexdigest()
assert digest(raw_manifest) == config['manifestSha256']
assert config['pack'] == manifest['pack']
assert (candidate / 'source-contact-patches.json').is_file()
character_sha = next(r['sha256'] for r in manifest['files'] if r['path'] == config['modules']['characters'])
for old, new in [('pack-config.json', 'config/board-fighting-pack-opfa.json'),
                 ('manifest.json', 'config/board-fighting-vendor-manifest-opfa.json'),
                 ('roster.json', 'public/board-fighting/roster.json')]:
    (root / new).write_bytes((candidate / old).read_bytes())
pin = dict(pack=config['pack'], manifest=config['manifestSha256'], config=digest(raw_config),
           assetSet=config['assetSetSha256'], files=len(manifest['files']),
           bytes=sum(row['bytes'] for row in manifest['files']), fighters=114)
path = root / 'server/board-fighting-self-host.js'
text, count = re.subn(r'const OPFA_PACK = Object.freeze\([^\n]+\);',
    'const OPFA_PACK = Object.freeze(' + json.dumps(pin, separators=(',', ':')) + ');', path.read_text('utf8'))
assert count == 1
path.write_text(text, 'utf8')
path = root / 'public/board-fighting/bootstrap.js'
text = path.read_text('utf8')
text, count = re.subn(r"currentManifest.selfHost\?\.pack !== '[^']+'",
    "currentManifest.selfHost?.pack !== '" + config['pack'] + "'", text)
assert count == 1
text, count = re.subn(r"currentManifest.selfHost.manifestSha256 !== '[^']+'",
    "currentManifest.selfHost.manifestSha256 !== '" + config['manifestSha256'] + "'", text)
assert count == 1
text, count = re.subn(r"if \(\['one-piexel-848d-bb205d4e8450fd64','[^']+'\]\.includes\(manifest.selfHost.pack\)\)",
    "if (['one-piexel-848d-bb205d4e8450fd64','" + config['pack'] + "'].includes(manifest.selfHost.pack))", text)
assert count == 1
path.write_text(text, 'utf8')
path = root / 'public/board-fighting/provider-contract.js'
text = path.read_text('utf8')
match = re.search(r'const QA_EXPANSION = Object.freeze\((\{[^\n]+\})\);', text)
cohorts = json.loads(match[1])
# These two were local, unpublished iterations, never historical sessions.
for unpublished in ['one-piexel-848d-e1fbde551f64b3d6', 'one-piexel-848d-b7141e887558ff11']:
    cohorts.pop(unpublished, None)
cohorts[config['pack']] = dict(manifest=config['manifestSha256'], characters=character_sha)
text = text[:match.start(1)] + json.dumps(cohorts, separators=(',', ':')) + text[match.end(1):]
path.write_text(text, 'utf8')
contract_sha = digest(path.read_bytes())
roster_sha = digest((root / 'public/board-fighting/roster.json').read_bytes())
path = root / 'scripts/build-board-fighting.cjs'
text = path.read_text('utf8')
for name, sha in [('provider-contract.js', contract_sha), ('roster.json', roster_sha)]:
    text, count = re.subn("'"+name+r"':'[a-f0-9]{64}'", "'"+name+"':'"+sha+"'", text)
    assert count == 1
path.write_text(text, 'utf8')
path = root / 'server/board-fighting-provider.js'
text, count = re.subn(r"options.opfa\?'[a-f0-9]{64}':'adff5d", "options.opfa?'"+roster_sha+"':'adff5d", path.read_text('utf8'))
assert count == 1
path.write_text(text, 'utf8')
print(json.dumps(pin))
