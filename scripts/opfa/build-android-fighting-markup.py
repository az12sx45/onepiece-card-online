"""Keep the original selection textures intact within Android host 72's per-file limits."""
import argparse
import hashlib
import json
import re
from pathlib import Path


def split_portraits(core, markup):
    table = re.search(rb'^const expansionPortraits=Object\.freeze\((\{[^\r\n]+\})\);\r?\n', markup, re.M)
    if not table or b'exports.partyExpansionPortraits =' in core:
        raise ValueError('Expected an unsplit selection image table')
    images = json.loads(table[1])
    if not images or not all(key.endswith(('-art', '-face')) for key in images):
        raise ValueError('Unexpected selection texture keys')
    lookup = b"const data=require('./original-core').partyPortraitBytes;"
    access = b"expansionPortraits[key]||data?.[key]"
    if markup.count(lookup) != 1 or markup.count(access) != 1:
        raise ValueError('Expected the shipped portrait loader')
    markup = markup[:table.start()] + markup[table.end():]
    markup = markup.replace(lookup, b"const data=require('./original-core');")
    markup = markup.replace(access, b"data.partyExpansionPortraits[key]||data.partyPortraitBytes?.[key]")
    core += b'\nexports.partyExpansionPortraits = Object.freeze(' + table[1] + b');\n'
    if len(core) > 16 * 1024**2 or len(markup) > 1024**2:
        raise ValueError('Android host 72 file limit exceeded')
    return core, markup, len(images)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('core', type=Path)
    parser.add_argument('markup', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    core, markup, count = split_portraits(args.core.read_bytes(), args.markup.read_bytes())
    args.output.mkdir(parents=True, exist_ok=True)
    for name, body in [('original-core.js', core), ('native-fighting-markup.js', markup)]:
        (args.output / name).write_bytes(body)
        print(name, len(body), hashlib.sha256(body).hexdigest())
    print('Preserved original portrait images:', count)
