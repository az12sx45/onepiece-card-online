"""Build the selectable roster from OPFA DEF ownership, SFF portraits and CNS values."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re


def read_json(file):
    return json.loads(file.read_bytes())


def export(dataset, output):
    catalog = read_json(dataset / "catalog.json")
    banks = read_json(dataset / "banks.json")
    characters = [row for row in catalog["fighters"] if not row["variantOf"]]
    if len(characters) != 61 or len({row["id"] for row in characters}) != 61:
        raise ValueError("Unexpected primary DEF roster")
    output.mkdir(parents=True, exist_ok=True)
    roster = {}
    for character in characters:
        ident = character["id"]
        if not re.fullmatch(r"opfa-[a-z0-9-]+", ident):
            raise ValueError(ident)
        files = {row["field"]: row for row in character["files"]}
        sff = banks[files["sprite"]["file"]]
        index = read_json(dataset / "banks" / (sff + ".json"))
        if index["sourceSha256"] != sff:
            raise ValueError("Incorrect sprite bank for " + ident)
        art = {}
        with (dataset / "banks" / (sff + ".bin")).open("rb") as stream:
            for role, group in [("face", [9000, 0]), ("art", [9000, 2])]:
                entry, = [row for row in index["entries"] if row["id"] == group]
                stream.seek(entry["offset"])
                body = stream.read(entry["bytes"])
                if not body.startswith(bytes.fromhex("89504e470d0a1a0a")) or sha256(body).hexdigest() != entry["sha256"]:
                    raise ValueError(f"Invalid original portrait for {ident}/{role}")
                (output / f"{ident}-{role}.png").write_bytes(body)
                art[role] = entry["sha256"]
        sheet = (dataset / "sheets" / (files["cns"]["sheet"] + ".json")).read_bytes()
        if sha256(sheet).hexdigest() != files["cns"]["sheet"]:
            raise ValueError("Invalid CNS for " + ident)
        sections = {s["section"].lower(): {k.lower(): v for _, k, v in s["fields"]}
                    for s in json.loads(sheet) if s["section"].lower() in ("data", "velocity")}
        data, velocity = sections["data"], sections["velocity"]
        stats = [data["life"], data["attack"], data["defence"], velocity["walk.fwd"],
                 velocity["run.fwd"].split(",")[0], velocity["jump.neu"].split(",")[-1]]
        roster[ident] = {"definition": character["definition"], "face": art["face"], "art": art["art"],
                         "stats": [abs(float(v)) for v in stats]}
    (output / "roster.json").write_bytes((json.dumps(roster, ensure_ascii=False, indent=2) + chr(10)).encode())
    return roster


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(len(export(args.dataset, args.output)), "original selectable profiles")
