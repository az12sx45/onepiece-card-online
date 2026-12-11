"""Import the move book shipped alongside each of the 61 playable OPFA definitions."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIRECTIONS = {'D':'↓','U':'↑','F':'前','B':'後','DF':'↘','DB':'↙','UF':'↗','UB':'↖',
              'AIR':'空中','AIR_OK':'可空中使用','HD':'按住','RAP':'連按','+':'＋'}

def text(value):
    value = re.sub(r'<[^>]*>', '', value)
    value = re.sub(r'_(AIR_OK|[A-Z]+|\+)', lambda m:DIRECTIONS.get(m[1], m[1]), value)
    return re.sub(r'\^([ABCXYZ])', r'\1', value).replace('_!', '').strip()

def collect(root, catalog):
    result = {}
    for fighter in catalog['fighters']:
        if fighter['variantOf']:
            continue
        reference = next((f['file'] for f in fighter['files']
                          if f['field'].lower()=='movelist' and f['file']), None)
        file = reference or str(Path(fighter['definition']).parent / 'movelist.dat')
        path = (root / file).resolve(strict=True)
        if not path.is_relative_to(root) or path.suffix.lower() != '.dat':
            raise ValueError(file)
        rows = []
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            fields = [text(part) for part in re.split(r'\t+| {3,}', line.strip())]
            if any(fields):
                rows.append([fields[0], ' '.join(s for s in fields[1:] if s)])
        if not rows or fighter['id'] in result:
            raise ValueError(fighter['id'])
        result[fighter['id']] = rows
    if len(result) != 61:
        raise ValueError('Unexpected OPFA roster')
    return result

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root',type=Path)
    parser.add_argument('catalog',type=Path)
    args=parser.parse_args()
    moves=collect(args.root.resolve(),json.loads(args.catalog.read_bytes()))
    data=json.dumps(moves,ensure_ascii=False,separators=(',',':'))
    (ROOT/'public/board-fighting/installed-moves.json').write_text(data+'\n',encoding='utf-8',newline='\n')
    # The Board UI also runs in the packaged mobile JS interpreter, where no dynamic
    # imports exist. Embed exactly the same generated book in its shared reducer.
    file=ROOT/'public/js/board_fighting_event.js'
    source=file.read_bytes()
    marker=b'  function fighterGuide(fighter, version, opfaControls) {'
    begin=b'  const installedMoveRows = '
    if source.count(marker)!=1 or source.count(begin)>1:
        raise ValueError('Unexpected Board move book')
    previous=re.sub(rb'^  const installedMoveRows = [^\r\n]*;\r?\n',b'',source,flags=re.M)
    file.write_bytes(previous.replace(marker,begin+data.encode()+b';\n'+marker))
