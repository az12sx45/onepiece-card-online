"""Preserve own QA diagnostics with explicit bounds; never upload App binaries."""
import argparse
import json
from pathlib import Path
import shutil
def main():
    p=argparse.ArgumentParser();p.add_argument('--build',type=Path,required=True);p.add_argument('--runtime',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    chosen=[]
    for root in [a.build,a.runtime]:
        if not root.exists():continue
        for path in root.iterdir():
            if path.is_file() and path.suffix in {'.json','.txt'}:chosen.append((path,root.name+'/'+path.name))
        for folder in ['logs','screenshots']:
            directory=root/folder
            if directory.exists():
                for path in directory.iterdir():
                    if path.is_file() and path.suffix in {'.log','.png'}:chosen.append((path,root.name+'/'+folder+'/'+path.name))
    total=sum(p.stat().st_size for p,_ in chosen)
    if len(chosen)>80 or total>25*1024*1024:raise ValueError('Evidence exceeds80files/25MiB bound; no large payload upload')
    for source,name in chosen:
        target=a.out/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,target)
    (a.out/'COLLECTION.json').write_text(json.dumps({'files':len(chosen),'bytes':total,'appOrIpaUploaded':False,'scope':'Only this isolated build/runtime own reports, logs and screenshots.'},indent=2)+'\n')
if __name__=='__main__':main()
