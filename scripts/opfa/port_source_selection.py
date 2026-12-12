"""Port OPFA selection art and Board's updated rules into the installed host72 program files."""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "public/board-fighting/opfa-select"
BASE = "e07cb5083d7b6d2a938b7146c168cb620177a730"


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("Unexpected shipped source near " + str(old)[:80])
    return text.replace(old, new)


def build(prior, release, output):
    envelope = json.loads(release.read_bytes())
    manifest = json.loads(base64.b64decode(envelope["manifest"], validate=True))
    lane = manifest["platform"]
    if manifest["hostBuild"] != 72 or (lane, manifest["sequence"]) not in (("ios", 31), ("android", 28)):
        raise ValueError("Expected the host72 OPFA baseline")
    files = {row["path"]: row for row in manifest["files"]}

    def read(name):
        body = (prior / name).read_bytes()
        if files[name]["bytes"] != len(body) or files[name]["sha256"] != sha256(body).hexdigest():
            raise ValueError("Baseline body differs: " + name)
        return body

    name = "public/js/board_fighting_event.js"
    core = replace_once(read("original-core.js"), subprocess.check_output(["git", "show", BASE + ":" + name], cwd=ROOT), (ROOT / name).read_bytes())
    metadata = json.loads((ART / "roster.json").read_bytes())
    textures = {}
    for ident, fighter in metadata.items():
        for role in ("face", "art"):
            key = ident + "-" + role
            body = (ART / (key + ".png")).read_bytes()
            if sha256(body).hexdigest() != fighter[role]:
                raise ValueError(key)
            textures[key] = base64.b64encode(body).decode("ascii")
    if len(textures) != 122:
        raise ValueError("Expected 61 original portrait pairs")
    core += b"\nexports.opfaOriginalPortraits=Object.freeze(" + json.dumps(textures, separators=(",", ":")).encode() + b");\n"
    background = base64.b64encode((ART / "select.webp").read_bytes())
    core += b"exports.opfaSelectionBackdrop='" + background + b"';\n"
    markup = read("native-fighting-markup.js").decode("utf8")
    markup = replace_once(markup, "function partyTexture(source) {", """function partyTexture(source) {
 const original=/^https:\\/\\/onepiece-card-online\\.onrender\\.com\\/board-fighting\\/opfa-select\\/(opfa-[a-z0-9-]+-(?:face|art))\\.png$/.exec(source||'');
 if(original) return decodePartyImage(source,require('./original-core').opfaOriginalPortraits[original[1]]);
""")
    markup = replace_once(markup, " if(!bytes)return null;\n if(portraitTextures.has(source))",
                          " return decodePartyImage(source,bytes);\n}\nfunction decodePartyImage(source,bytes,webp=false){\n if(!bytes)return null;\n if(portraitTextures.has(source))")
    markup = replace_once(markup, "if(image.load_png_from_buffer(Marshalls.base64_to_raw(bytes))!==0)return null;",
                          "const raw=Marshalls.base64_to_raw(bytes);\n if((webp?image.load_webp_from_buffer(raw):image.load_png_from_buffer(raw))!==0)return null;")
    markup = replace_once(markup, "return radarAxisNames.map(", "const names=node.attrs['data-axis-set']==='opfa'?['體力','攻擊','防禦','步速','衝刺','起跳']:radarAxisNames;\n return names.map(")
    markup = replace_once(markup, r"(\/sprites\/opfa-", r"(\/(?:sprites|opfa-select)\/opfa-")
    markup = replace_once(markup, "nodes.find(node=>classHas(node,'party-select'))",
                          "nodes.find(node=>classHas(node,'opfa-casting')||classHas(node,'party-select'))")
    # Lay out the original fighter wall first, with a separate right-hand fighter dossier.
    markup = replace_once(markup, "split.add_child(chooser);", """split.add_child(chooser);
  if(model.selection.original)split.move_child(chooser,0);""")
    markup = replace_once(markup, "const perPage=12,last=", "const perPage=model.selection.original?8:12,last=")
    markup = replace_once(markup, "wall.set('columns',6);", "wall.set('columns',model.selection.original?4:6);")
    markup = replace_once(markup, "model.selection.radar?1.23:.85", "model.selection.original?1.03:(model.selection.radar?1.23:.85)")
    markup = replace_once(markup, "const modeCard=model.fullscreen", "const sourceTile=tile&&model.selection?.original;\n   const modeCard=model.fullscreen")
    markup = replace_once(markup, "box.set('bg_color',modeCard?", "box.set('bg_color',sourceTile?new Color(.14,.095,.105,.9):modeCard?")
    markup = replace_once(markup, "||modeCard?gold:new Color(.29,.42,.63,1)", "||modeCard?gold:sourceTile?new Color(.62,.51,.35,1):new Color(.29,.42,.63,1)")
    markup = replace_once(markup, "selection={art:descendants", "selection={original:partySelect.attrs['data-opfa-original']==='true',art:descendants")
    markup = replace_once(markup, " if(windowArt){root.set(", """ if(model.selection?.original){
  const original=decodePartyImage('opfa-select/backdrop',require('./original-core').opfaSelectionBackdrop,true);
  const background=new TextureRect();background.set('texture',original);background.set('expand_mode',1);
  background.set('stretch_mode',5);background.set('mouse_filter',2);root.add_child(background);background.set_anchors_and_offsets_preset(15);
 }else if(windowArt){root.set(""")
    if len(core) > 16 * 1024**2 or len(markup.encode()) > (1024**2 if lane == "android" else 16 * 1024**2):
        raise ValueError("Existing program slot size exceeded")
    output.mkdir(parents=True, exist_ok=True)
    for name, body in [("original-core.js", core), ("native-fighting-markup.js", markup.encode())]:
        (output / name).write_bytes(body)
        print(lane, name, len(body), sha256(body).hexdigest())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ("prior", "release", "output"):
        parser.add_argument(field, type=Path)
    build(**vars(parser.parse_args()))
