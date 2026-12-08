"""Build the mobile JS targets from the last signed channel and a portrait pack."""
import argparse
import base64
import hashlib
import json
import re
from pathlib import Path


def digest(body):
    return hashlib.sha256(body).hexdigest()


def replace_once(body, before, after):
    if body.count(before) != 1:
        raise ValueError('Mobile source does not match: ' + before[:70])
    return body.replace(before, after)


def build(release, lane, previous_rules, rules, previous_pack, pack, destination):
    channel = json.loads((release / lane / 'decoded-manifest.json').read_bytes())
    rows = {row['path']: row for row in channel['files']}

    def get(name):
        row = rows[name]
        body = (release / 'cas' / row['sha256']).read_bytes()
        if len(body) != row['bytes'] or digest(body) != row['sha256']:
            raise ValueError(name)
        return body.decode('utf8')

    core = get('original-core.js')
    markup = get('native-fighting-markup.js')
    core = replace_once(core, previous_rules.read_text('utf8').strip(), rules.read_text('utf8').strip())
    core = replace_once(core, 'freePartySelection: isFoxyParty(), previewCharacter:',
                        'provider: window.BOARD_FIGHTING_PROVIDER, freePartySelection: isFoxyParty(), previewCharacter:')
    manifest = json.loads((pack / 'manifest.json').read_bytes())
    assets = {row['path']:row for row in manifest['files']}
    previous_manifest = json.loads((previous_pack / 'manifest.json').read_bytes())
    previous_assets = {row['path']:row for row in previous_manifest['files']}
    signature = manifest['pack']
    if not re.fullmatch('one-piexel-848d-[0-9a-f]{16}', signature):
        raise ValueError('Invalid pack identifier')
    embedded = re.search(r'(?:const expansionPortraits=|exports.partyExpansionPortraits = )Object\.freeze\((\{[^\r\n]+\})\);',
                         markup if lane == 'ios' else core)
    if not embedded:
        raise ValueError('Missing embedded portraits')
    old = json.loads(embedded[1])
    roster = json.loads((pack / 'roster.json').read_bytes())['fighters']
    changed = {}
    for fighter in roster:
        for role in ('face', 'art'):
            key = fighter['id'] + '-' + role
            path = 'sprites/' + key + '.png'
            if key not in old:
                raise ValueError('Unknown native portrait: ' + key)
            if previous_assets[path]['sha256'] == assets[path]['sha256']:
                continue
            data = (pack / 'files' / path).read_bytes()
            if digest(data) != assets[path]['sha256']:
                raise ValueError(path)
            if digest(base64.b64decode(old[key], validate=True)) != digest(data):
                changed[key] = base64.b64encode(data).decode('ascii')
    if len(roster) != 61:
        raise ValueError('Expected 61 profiles')
    # Keep historical image bytes at their existing keys. The new pack can share
    # these for unchanged profiles. Use the complete URL as the texture cache key.
    core += '\nexports.currentSelectionPortraits = Object.freeze(' + json.dumps(changed, separators=(',', ':')) + ');\n'
    pattern = r'one-piexel-848d-694696f300817447|one-piexel-848d-7cc20484d6f219cc'
    markup = replace_once(markup, pattern, signature + '|' + pattern)
    before = ' const bytes=key&&('
    prefix = 'https://onepiece-card-online.onrender.com/board-fighting/vendor/' + signature + '/'
    markup = replace_once(markup, before,
        " const updated=key&&source.startsWith('" + prefix + "')&&require('./original-core').currentSelectionPortraits[key];\n" +
        ' const bytes=updated||key&&(')
    markup = replace_once(markup, 'portraitTextures.has(key))return portraitTextures.get(key)',
                          'portraitTextures.has(source))return portraitTextures.get(source)')
    markup = replace_once(markup, 'portraitTextures.set(key,texture)', 'portraitTextures.set(source,texture)')
    # The pre-match poster must retain the image picked by the tournament.
    old_duel_art = next(line.strip() for line in markup.splitlines()
                        if line.strip().startswith("art:character?'https://") and "encodeURIComponent(character)" in line)
    markup = replace_once(markup, old_duel_art,
                          "art:descendants(node).find(child=>child.tag==='img')?.attrs?.src || ''")
    runtime = get('native-game-runtime.js')
    old_pack = previous_manifest['pack']
    old_manifest_hash = digest((previous_pack / 'manifest.json').read_bytes())
    manifest_hash = digest((pack / 'manifest.json').read_bytes())
    old_pair = (f"provider.selfHost.pack==='{old_pack}' &&\n"
                f"      provider.selfHost.manifestSha256==='{old_manifest_hash}'")
    new_pair = (f"provider.selfHost.pack==='{signature}' &&\n"
                f"      provider.selfHost.manifestSha256==='{manifest_hash}'")
    runtime = replace_once(runtime, old_pair, '((' + old_pair + ') || (' + new_pair + '))')
    bodies = {'original-core.js':core.encode(), 'native-fighting-markup.js':markup.encode(),
              'native-game-runtime.js':runtime.encode()}
    if len(bodies['original-core.js']) > 16*1024**2 or (lane == 'android' and len(bodies['native-fighting-markup.js']) > 1024**2):
        raise ValueError('Game-only update would exceed the existing host limit')
    destination.mkdir(parents=True, exist_ok=False)
    result = []
    for name, body in bodies.items():
        (destination / name).write_bytes(body)
        result.append(dict(path=name, bytes=len(body), sha256=digest(body)))
    return dict(platform=lane, previous=channel['sequence'], portraits=len(changed), files=result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('release',type=Path)
    parser.add_argument('lane',choices=('ios','android'))
    for name in ('previous_rules','rules','previous_pack','pack','destination'):
        parser.add_argument(name,type=Path)
    args = parser.parse_args()
    print(json.dumps(build(**vars(args))))
