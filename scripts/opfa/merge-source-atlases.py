"""Append original-source additions, preserving every pixel of the base atlas."""
import json
import hashlib
import sys
from pathlib import Path
from PIL import Image

base, rows_file, destination = map(Path, sys.argv[1:])
rows = json.loads(rows_file.read_text('utf8'))
grouped = {}
for row in rows:
    grouped.setdefault(row['id'], []).append(row)
report = []
for ident, additions in grouped.items():
    relative = 'sprites/' + ident + '.png'
    original = Image.open(base / 'files' / relative).convert('RGBA')
    pictures = [Image.open(row['png']['path']).convert('RGBA') for row in additions]
    sheet = Image.new('RGBA', (max([original.width] + [p.width for p in pictures]),
                              original.height + sum(p.height for p in pictures)))
    sheet.paste(original, (0, 0))
    offset = original.height
    offsets = []
    for row, picture in zip(additions, pictures, strict=True):
        assert hashlib.sha256(Path(row['png']['path']).read_bytes()).hexdigest() == row['png']['sha256']
        sheet.paste(picture, (0, offset))
        offsets.append({'row': row['row'], 'y': offset})
        offset += picture.height
    assert sheet.crop((0, 0, original.width, original.height)).tobytes() == original.tobytes()
    path = destination / 'files' / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)
    report.append({'id': ident, 'path': relative, 'offsets': offsets,
                   'originalPixelsPreserved': True, 'dimensions': list(sheet.size)})
(destination / 'atlas-merges.json').write_text(json.dumps(report) + '\n', 'utf8')
