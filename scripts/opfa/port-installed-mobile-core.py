"""Port the new Board UMD into a verified installed iOS/Android Board content package."""
import argparse
import hashlib
from pathlib import Path
import subprocess

ROOT=Path(__file__).resolve().parents[2]
BASE='c467cf9188640a7f3859b4d07596524e0ba5ef53'
SOURCE={'ca1b357588b097d77447dd051f86ea78cfb9720dffb833bfed8814bda8fc08ed',
        'c8d7ed4f20cdd54582fd849cd2fec3a71d1b40b31ad28036585f3aa7c130f1b2'}

def port(source, target):
    body=source.read_bytes()
    if hashlib.sha256(body).hexdigest() not in SOURCE or source.resolve()==target.resolve():
        raise ValueError('Unexpected Board core or destination')
    name='public/js/board_fighting_event.js'
    before=subprocess.check_output(['git','show',BASE+':'+name],cwd=ROOT)
    if body.count(before)!=1:
        raise ValueError('Expected exactly one original Board reducer')
    result=body.replace(before,(ROOT/name).read_bytes())
    target.write_bytes(result)
    print(len(result),hashlib.sha256(result).hexdigest())

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('target',type=Path)
    args=p.parse_args()
    port(args.source,args.target)
