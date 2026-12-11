"""Index an existing installation for on-demand reads. Writes metadata only."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile


def file_hash(stream):
    digest = hashlib.sha256()
    while data := stream.read(1024 * 1024):
        digest.update(data)
    return digest.hexdigest()


def build(root, catalog_file, base_zip):
    root = root.resolve(strict=True)
    catalog = json.loads(catalog_file.read_text(encoding="utf-8"))
    profiles = {}
    stages = {}
    files = {}
    with ZipFile(base_zip) as archive:
        zipped = {item.filename: item for item in archive.infolist() if not item.is_dir()}
        def add(name):
            if not name or name in files:
                return
            rel = PurePosixPath(name)
            if (rel.is_absolute() or ".." in rel.parts or "\\" in name or ":" in name
                    or rel.as_posix() != name or rel.parts[0] not in {"chars", "stages", "sound", "data"}):
                raise ValueError(f"Invalid installation member {name!r}")
            actual = (root / rel).resolve(strict=True)
            if not actual.is_relative_to(root) or not actual.is_file():
                raise ValueError(f"Invalid installation file {name!r}")
            with actual.open("rb") as stream:
                sha = file_hash(stream)
            size = actual.stat().st_size
            row = {"bytes": size, "sha256": sha}
            member = zipped.get(name)
            if member and member.file_size == size:
                with archive.open(member) as stream:
                    if file_hash(stream) == sha:
                        row["base"] = True
            files[name] = row
        for family, index in [(catalog["fighters"], profiles), (catalog["stages"], stages)]:
            for row in family:
                definition = row["definition"]
                if definition in index:
                    raise ValueError(f"Duplicate DEF {definition!r}")
                names = sorted({definition, *(v["file"] for v in row["files"] if v.get("file"))})
                for name in names:
                    add(name)
                index[definition] = names
    return {"schema": 1, "profiles": profiles, "stages": stages, "files": dict(sorted(files.items()))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("root", "catalog", "base_zip", "output"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    result = build(args.root, args.catalog, args.base_zip)
    encoded = (json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    with args.output.open("xb") as target:
        target.write(encoded)
    print(len(result["profiles"]), len(result["stages"]), len(result["files"]), hashlib.sha256(encoded).hexdigest())
