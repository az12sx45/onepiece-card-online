"""Update the desktop or mobile Board's pre-match move guide from one set of designs."""
import argparse
import hashlib
import json
from pathlib import Path


def with_finishers(source, designs):
    marker = '  function fighterGuide(fighter) {'
    if source.count(marker) != 1 or source.count('return fighterGuide(selected);') != 1:
        raise ValueError('Unrecognized character guide')
    entries = {d['id']: [d['name'], d['cost'], d['description']] for d in designs}
    table = json.dumps(entries, ensure_ascii=False, separators=(',', ':'))
    head = '  const signatureGuides = ' + table + ';\n'
    head += '''  function fighterGuide(fighter, version) {
    // Previously locked 114-character tournaments load their original move sets.
    const previous = /\\.(?:bb442d9a|d18b5ab1|3060b478)$/.test(version || "");
    const signature = previous ? null : signatureGuides[fighter.id];
    const finisherRow = signature ? `<tr><td>${escape(signature[0])}</td><td>地面下＋必殺（鍵盤 S＋G），${signature[1]/100} 格氣。${escape(signature[2])}</td></tr>` : "";'''
    source = source.replace(marker, head).replace('return fighterGuide(selected);', 'return fighterGuide(selected, t.providerVersion);')
    anchor = 'const rows = Object.entries(guideInputs).filter'
    if source.count(anchor) != 1:
        raise ValueError('Unrecognized guide table')
    return source.replace(anchor, 'const rows = finisherRow + Object.entries(guideInputs).filter')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    designs = json.loads(Path(__file__).with_name('signature-finisher-designs.json').read_bytes())
    raw = args.source.read_bytes()
    text = with_finishers(raw.decode('utf-8').replace('\r\n', '\n'), designs)
    body = (text.replace('\n', '\r\n') if b'\r\n' in raw else text).encode('utf-8')
    args.destination.write_bytes(body)
    print(len(body), hashlib.sha256(body).hexdigest())
