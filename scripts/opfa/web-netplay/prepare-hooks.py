"""Create the online Quick VS overlay without changing any fighter definitions."""
import argparse, hashlib, json
from pathlib import Path
from zipfile import ZipFile

def prepare(source, target):
    if hashlib.sha256(source.read_bytes()).hexdigest() != '4f07f5500db14596d4ad652ef0fbcb33a7cad1677490c8c825b2f3f2ef461fc2':
        raise ValueError('Unknown offline Quick VS overlay')
    with ZipFile(source) as archive, ZipFile(target, 'x') as result:
        for info in archive.infolist():
            data = archive.read(info)
            if info.filename == 'external/script/main.lua':
                # Quick VS has no synchronized lobby. The original game() calls
                # System.synchronize() after both players finish loading, before
                # advancing the match. Starting frame exchange earlier lets peers
                # accumulate different frame counts while their assets are read.
                begin = b"\t\tif not synchronize() then\n"
                end = b"\t\tmain.f_clearShuffleTables()\n\t\trefresh()\n"
                entry = data.index(b"function main.f_commandLine()")
                game = data.index(b"local winner = game()", entry)
                block = data[entry:game]
                if block.count(begin) != 1 or block.count(end) != 1:
                    raise ValueError('Unknown Quick VS synchronization entry')
                left = entry + block.index(begin)
                right = entry + block.index(end) + len(end)
                data = data[:left] + data[right:]
            result.writestr(info, data)
    return hashlib.sha256(target.read_bytes()).hexdigest()

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args=parser.parse_args()
    print(prepare(args.source,args.output))
