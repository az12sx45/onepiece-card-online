"""Lightweight source check, safe before tools/downloads or any simulator."""
import argparse
from pathlib import Path
from build_simulator import verify_sources
def main():
    p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);a=p.parse_args();pins=verify_sources(a.root.resolve());print('Verified unchanged V8 sources and sealed isolated QA inputs: '+str(len(pins['files'])))
if __name__=='__main__':main()
