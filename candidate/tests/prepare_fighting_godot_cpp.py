"""Prepare pinned generated C++ headers for syntax-checking the actual bridge.

No engine binary, game asset, account, library build, installation or signing.
"""
import argparse
import hashlib
import importlib.util
import json
import sys
import tarfile
from pathlib import Path
from urllib.request import urlopen

COMMIT = "d7b6162249ed52796a8301d216c24ee71d68c2bf"
ARCHIVE_SHA256 = "8b1f43c741e39b0ef5b845823c755e54eece442453e4278ce49ffe948838bbb9"
URL = "https://codeload.github.com/godotengine/godot-cpp/tar.gz/" + COMMIT

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--archive", type=Path)
    args = parser.parse_args()
    out = args.out.resolve()
    if out.exists():
        raise ValueError("Use a new isolated SDK output directory")
    if args.archive:
        archive = args.archive.read_bytes()
    else:
        with urlopen(URL, timeout=60) as response:
            archive = response.read(16 * 1024 * 1024 + 1)
    if len(archive) > 16 * 1024 * 1024 or hashlib.sha256(archive).hexdigest() != ARCHIVE_SHA256:
        raise ValueError("Pinned Godot C++ source archive mismatch")
    out.mkdir(parents=True)
    packed = out / "source.tar.gz"
    packed.write_bytes(archive)
    with tarfile.open(packed) as source:
        members = source.getmembers()
        for member in members:
            target = (out / member.name).resolve()
            if not target.is_relative_to(out) or not (member.isdir() or member.isfile()):
                raise ValueError("Archive contains unsupported path or link")
        source.extractall(out, members=members, filter="data")
    sdk = out / ("godot-cpp-" + COMMIT)
    sys.path.insert(0, str(sdk))
    spec = importlib.util.spec_from_file_location("po_fighting_pinned_generator", sdk / "binding_generator.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.generate_bindings(str(sdk / "gdextension/extension_api-4-7.json"), str(sdk / "gdextension/gdextension_interface.json"), False, output_dir=str(sdk))
    required = [sdk / "gen/include/gdextension_interface.h", sdk / "gen/include/godot_cpp/classes/ref_counted.hpp", sdk / "gen/include/godot_cpp/core/version.hpp"]
    for file in required:
        if not file.is_file():
            raise ValueError("Required generated header missing: " + str(file))
    (out / "root.txt").write_text(str(sdk) + "\n")
    report = {"status":"PINNED_GODOT_CPP_HEADERS_GENERATED", "commit":COMMIT, "archiveSha256":ARCHIVE_SHA256, "archiveBytes":len(archive), "root":str(sdk), "headers":[{"path":str(p),"bytes":p.stat().st_size,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()} for p in required], "libraryCompiled":False, "engineExecuted":False}
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report))

if __name__ == "__main__":
    main()
