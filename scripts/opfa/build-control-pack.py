"""Build the OPFA input fix from the signed Update 21 pack, verifying every body."""
import argparse
import hashlib
import json
from pathlib import Path

BASE = '585553131a62a8dc3654531479fca0c1e7fe68b1a8b46e436e134791e90b3e60'
MATCH = 'assets/match-BXnBdzW3.js'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n').encode()


def patch_match(raw):
    # Qe selects an input slot. Leave legal slots, costs, hit confirms, buffers
    # and tech/throw arbitration intact. Fall back only when the slot is absent.
    before = b'function Qe(e,r){let i=r.history;'
    after = b'''function Qe(match, fighter) {
  const selected = voyageSelectInput(match, fighter);
  if (!fighter.char.startsWith("opfa-")) return selected;
  const moves = voyageProfile(fighter).moves;
  if (selected && moves[selected]) return selected;
  const history = fighter.history;
  if (c(history,n.ultimate) || c(history,n.ultimate2) || c(history,n.grab)) return selected;
  if (fighter.y > 0 || fighter.mode === "air") {
    if (c(history,n.special)) {
      const skill = Re(fighter);
      if (moves[skill]) return skill;
      if (moves.airSpecial) return "airSpecial";
      return moves.airHeavy ? "airHeavy" : (moves.airLight ? "airLight" : null);
    }
    return c(history,n.heavy) && moves.airLight ? "airLight" : selected;
  }
  if (c(history,n.special) && moves.specialN) return "specialN";
  if (c(history,n.heavy) && moves.heavy) return "heavy";
  if (c(history,n.light) && moves.lightA) return "lightA";
  return selected;
}
function voyageSelectInput(e,r){let i=r.history;'''
    if raw.count(before) != 1:
        raise ValueError('Unexpected input resolver')
    raw = raw.replace(before, after)
    # An edition can define a directional aerial without an airSpecial base.
    air = b'e=>e===`airSpecial`&&n.airActions<1||e===`airLight`||F[e]===2'
    explicit = b'n.char.startsWith("opfa-")&&["airSpecialD","airSpecialF","airSpecialU"].includes(e)'
    if raw.count(air) != 1:
        raise ValueError('Unexpected airborne action gate')
    return raw.replace(air, air.replace(b'e===`airSpecial`', b'(e===`airSpecial`||'+explicit+b')'))


def build(base, output):
    manifest_raw = (base / 'manifest.json').read_bytes()
    if digest(manifest_raw) != BASE:
        raise ValueError('Source must be the R44 public pack')
    manifest = json.loads(manifest_raw)
    config = json.loads((base / 'pack-config.json').read_bytes())
    output.mkdir(parents=True)
    for row in manifest['files']:
        body = (base / 'files' / row['path']).read_bytes()
        if row['bytes'] != len(body) or digest(body) != row['sha256']:
            raise ValueError(row['path'])
        if row['path'] == MATCH:
            body = patch_match(body)
            row.update(bytes=len(body), sha256=digest(body))
        dst = output / 'files' / row['path']
        dst.parent.mkdir(exist_ok=True, parents=True)
        dst.write_bytes(body)
    asset_set = digest(encode(manifest['files']))
    pack = 'one-piexel-848d-' + asset_set[:16]
    manifest.update(pack=pack)
    config.update(pack=pack, assetSetSha256=asset_set, manifestSha256=digest(encode(manifest)),
                  storagePrefix='board-fighting/vendor/' + pack + '/')
    roster = json.loads((base / 'roster.json').read_bytes())
    roster['source']['url'] = '/' + config['storagePrefix'] + config['modules']['characters']
    for name, obj in [('manifest', manifest), ('pack-config', config), ('roster', roster)]:
        (output / (name + '.json')).write_bytes(encode(obj))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    build(args.source, args.output)
