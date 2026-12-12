"""Extract mobile gestures and the original tutorial courses from the signed installed game."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "public/board-fighting"
kit = json.loads((root / "installed-content.json").read_bytes())
store = Path(sys.argv[1]) / "blobs/sha256"

def blob(digest):
    path = store / digest[:2] / digest
    with path.open("rb") as stream:
        assert hashlib.file_digest(stream, "sha256").hexdigest() == digest
    return path

def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

def parse_lessons(raw):
    courses = []
    for rawline in raw.decode("utf-8-sig").splitlines():
        line = rawline.split(";", 1)[0].strip()
        header = re.fullmatch(r"\[(?:trial|tutorial)def,\s*(.*?)\]", line, re.I)
        if header:
            courses.append({"title":header[1], "steps":[]})
        elif line:
            key, value = (part.strip() for part in line.split("=", 1))
            parts = key.lower().split(".")
            if parts[0] in ("trial","tutorial"):
                courses[-1][parts[1]] = value
            else:
                assert parts[0] in ("trialstep","tutorialstep")
                steps = courses[-1]["steps"]
                if int(parts[1]) == len(steps)+1:
                    steps.append({})
                steps[int(parts[1])-1][parts[2]] = value if parts[2] in ("glyphs","text") else [
                    {"true":True,"false":False}.get(token.lower(), token) if not token.lstrip("-").isdigit() else int(token)
                    for token in (t.strip() for t in value.split(","))
                ]
    return courses

catalog = json.loads(blob(kit["files"]["roster"][1]).read_bytes())
index = json.loads(blob(kit["files"]["index"][1]).read_bytes())
library, fighters = [], {}
with zipfile.ZipFile(blob(kit["archive"]["sha256"])) as archive:
    profiles = {r["def"].lower():r for r in json.loads(archive.read("data/opfa-easy-manifest.json"))["characters"]}
    for fighter in catalog["fighters"]:
        if fighter.get("variantOf"):
            continue
        definition = fighter["definition"]
        profile = profiles[definition.lower()]
        moves = [[e["easySlot"]["slot"],e["name"]] for e in profile["entries"] if e.get("easySlot")]
        assert moves
        courses, trials = [], []
        for ref in fighter["files"]:
            field = ref["field"].lower()
            if field not in ("tutorial","tutorials","trials","trial"):
                continue
            row = index["files"][ref["file"]]
            raw = archive.read(ref["file"]) if row.get("base") else blob(row["sha256"]).read_bytes()
            assert hashlib.sha256(raw).hexdigest() == row["sha256"]
            for lesson in parse_lessons(raw):
                if lesson not in library:
                    library.append(lesson)
                (trials if field.startswith("trial") else courses).append(library.index(lesson))
        fighters[fighter["id"]] = {"moves":moves,"lessons":courses,"trials":trials}
    text = archive.read("external/mods/tutorials.lua")
    assert hashlib.sha256(text).hexdigest() == "52545c37e8f5ec8420f9bfb8459a155690d879498dd9de2544e75efdac58b6f5"
    text = text.decode("utf-8-sig").replace("\r\n","\n")
    start = text.index("local helpercheck = false", text.index("function start.f_tutorialsChecker()"))
    end = text.index("--If the tutorial was completed successfully",start)
    body = text[start:end].rstrip().removesuffix("end").rstrip()
    trial = archive.read("external/mods/trials.lua").decode("utf-8-sig").replace("\r\n","\n")
    match_body = trial.split("function start.f_trialsChecker()",1)[1].split("--If the trial was completed",1)[0]
    assert ("local helpercheck = false"+match_body.split("local helpercheck = false",1)[1]).rstrip().removesuffix("end").rstrip().replace("trial","tutorial") == body
    banner = body.index("if start.tutorials.tutorialadvancement then")
    tail = body.index("\n\t\t\t\t\tend",body.index("start.tutorials.draw.fade =",banner))
    body = body[:banner]+"start.tutorials.completed = true"+body[tail:]
    assert body.count("gethitvar('id')") == 1
    body = body.replace("gethitvar('id')", "gethitvar('playerid')")
    (root/"dojo-check.lua").write_text("-- Adapted from two4teezee's OPFA tutorials.lua; state, hit and cancel checks preserved.\n"
        "local gethitvar, playerid, stateno, combocount = getHitVar, playerId, stateNo, comboCount\n"
        "local hitpausetime, movehit, movecountered = hitPauseTime, moveHit, moveCountered\n"
        "return function(start, ct, cts, ctms)\n\tlocal nctms\n"+body+"\nend\n",encoding="utf8",newline="\n")
(root/"dojo-catalog.json").write_text(dump({"fighters":fighters,"lessons":library})+"\n",encoding="utf8",newline="\n")
print(len(fighters), "fighters,",len(library),"distinct lessons")

