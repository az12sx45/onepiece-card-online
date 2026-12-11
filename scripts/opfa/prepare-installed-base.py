"""Prepare the browser base archive from the verified Quick VS base and original notices."""
import argparse
import hashlib
import shutil
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

OLD_BASE = '30e007caf6c875a9e774766a91da92870014656e4f33478d39ebd8a146808660'
NOTICES = ('CREDITS Team One Piece.txt', 'License.txt', 'ScreenpackLicense.txt')

def prepare(previous, installation, target):
    with previous.open('rb') as source:
        if hashlib.file_digest(source, 'sha256').hexdigest() != OLD_BASE:
            raise ValueError('Unexpected Quick VS input archive')
    with ZipFile(previous) as archive, ZipFile(target, 'x') as result:
        for info in archive.infolist():
            # Recreate only the enabled input preset. Local player preferences,
            # IP address history and saved games have no place in a public archive.
            if info.filename.startswith('save/'):
                continue
            with archive.open(info) as src, result.open(info, 'w') as dst:
                shutil.copyfileobj(src, dst, 256 * 1024)
        def write(name, data):
            entry = ZipInfo(name, date_time=(2020,1,1,0,0,0))
            entry.compress_type = ZIP_DEFLATED
            result.writestr(entry, data)
        write('save/opfa-easy.json', b'{"enabled":true}\n')
        for name in NOTICES:
            write('credits/'+name, (installation/name).read_bytes())
    with target.open('rb') as packed:
        print(target.stat().st_size, hashlib.file_digest(packed, 'sha256').hexdigest())

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('previous','installation','target'):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    prepare(args.previous, args.installation, args.target)
