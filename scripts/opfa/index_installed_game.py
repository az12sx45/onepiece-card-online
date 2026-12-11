"""Index an existing OPFA installation without copying its content or player data."""
import argparse
import json
import re
from collections import defaultdict
from pathlib import Path


def lines(path):
    data = path.read_bytes()
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")
    section = ""
    for line in text.splitlines():
        line = line.split(";", 1)[0].strip()
        if line.startswith("[") and line.endswith("]"):
            section = line[1:-1].strip().lower()
        elif line:
            yield section, line


def assignments(path):
    for section, line in lines(path):
        if "=" in line:
            key, value = line.split("=", 1)
            yield section, key.strip().lower(), value.strip().strip('"')


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def build(root, profiles):
    root = root.resolve(strict=True)
    # Actual on-disk spelling is required by case-sensitive mobile filesystems.
    files = {}
    for directory in ("chars", "stages", "data", "sound"):
        for file in sorted((root / directory).rglob("*")):
            if file.is_file():
                name = file.relative_to(root).as_posix()
                if name.casefold() in files:
                    raise ValueError("Ambiguous filename: " + name)
                files[name.casefold()] = name

    def resolve(bases, value):
        for base in bases:
            relative = base / value.replace("\\", "/")
            name = relative.resolve().relative_to(root).as_posix()
            if name.casefold() in files:
                return files[name.casefold()]
        return None

    associations = defaultdict(list)
    extras = []
    for section, line in lines(root / "data/select.def"):
        tokens = [field.strip() for field in line.split(",")]
        if section == "characters" and len(tokens) > 1 and tokens[1].lower().startswith("stages/"):
            char = tokens[0]
            if "/" not in char:
                char += "/" + char
            if not char.lower().endswith(".def"):
                char += ".def"
            stage = resolve([root], tokens[1])
            if not stage:
                raise ValueError("Character stage missing: " + tokens[1])
            if stage not in associations[char.casefold()]:
                associations[char.casefold()].append(stage)
        if section == "extrastages" and tokens[0].lower().endswith(".def"):
            stage = resolve([root], tokens[0])
            if not stage:
                raise ValueError("Extra stage missing: " + tokens[0])
            if stage not in extras:
                extras.append(stage)

    fighters, stages, warnings = [], [], []
    for profile in profiles:
        file = files[profile["sourceDefinition"].casefold()]
        local = root / file
        deps = []
        for section, key, value in assignments(local):
            if section != "files" or not value:
                continue
            target = resolve([local.parent, root / "data", root], value)
            if not target:
                warnings.append({"file": file, "field": key, "reference": value})
            deps.append({"field": key, "file": target, "reference": value})
        primary = profile.get("aliasOf") or file
        fighters.append({"id": "opfa-" + slug(Path(primary).parent.name),
                        "definition": file, "variantOf": profile.get("aliasOf"),
                        "name": profile["chineseName"],
                        "stages": associations[file.removeprefix("chars/").casefold()],
                        "files": deps})
    for file in files.values():
        if not file.startswith("stages/") or not file.lower().endswith(".def"):
            continue
        stage = root / file
        deps = []
        for section, key, value in assignments(stage):
            if not value or (section, key) not in (("bgdef", "spr"), ("music", "bgmusic")):
                continue
            target = resolve([stage.parent, root], value)
            if not target:
                warnings.append({"file": file, "field": key, "reference": value})
            deps.append({"field": key, "file": target})
        stages.append({"id": slug(stage.stem), "definition": file, "files": deps})
    return {"schema": 1, "fighters": fighters, "stages": stages, "extraStages": extras,
            "unresolvedReferences": warnings}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("installation", type=Path)
    parser.add_argument("profile_index", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    profiles = json.loads(args.profile_index.read_text(encoding="utf-8-sig"))["characters"]
    result = build(args.installation, profiles)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(result['fighters'])} definitions, {len(result['stages'])} stages, "
          f"{len(result['unresolvedReferences'])} unresolved file references.")
