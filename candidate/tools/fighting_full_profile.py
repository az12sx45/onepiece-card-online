"""Build/verify an isolated host72 profile; never signs or publishes updates."""
import hashlib
import json
from pathlib import Path
import re
from fighting_asset_inputs import validate_assets,verify_packed_assets

BUILD = 72
ORIGIN = "https://game-assets.rihdi.tw/ios/board-program/v1/host-72/"
MINIMUM_PRODUCTS = {"original-core.js", "native-game-runtime.js", "native_app_stage.gd",
                    "native-fighting-markup.js", "native-modal-bridge.js", "native_fighting_event_modal.gd", "native_choice_modal.gd", "po_fighting_bridge_adapter.gd", "native-media-index.json"}
MINIMUM_NEW_TARGETS = {"native-fighting-markup.js", "native_fighting_event_modal.gdc", "native_choice_modal.gdc", "po_fighting_bridge_adapter.gdc", "native-media-index.json"}
OWNED_GD_PRODUCTS={"native_app_stage.gd","native_fighting_event_modal.gd","native_choice_modal.gd","po_fighting_bridge_adapter.gd"}
HEX = re.compile(r"[0-9a-f]{64}\Z")
NAME = re.compile(r"[a-z0-9][a-z0-9_.-]{0,127}\Z")
PENDING_BASE = "0" * 64
BASE_DOMAIN = b"PO-BOARD-PROGRAM-BASE-V1\n"

def digest(data):
    return hashlib.sha256(data).hexdigest()

def file_fact(path):
    data = Path(path).read_bytes()
    return {"path": str(path), "bytes": len(data), "sha256": digest(data)}

def safe_name(value):
    return isinstance(value, str) and NAME.fullmatch(value) is not None and ".." not in value

def packed_name(source):
    return source[:-3] + ".gdc" if source.endswith(".gd") else source

def canonical_identity_base(identity):
    canonical=json.dumps(identity,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode('utf-8')
    return digest(BASE_DOMAIN+canonical),canonical

def derive_packed_base(entries,limits,platform='ios',host_build=BUILD):
    files=[]
    for target in sorted(limits):
        data=entries.get('res://'+target)
        if not data or len(data)>limits[target]:raise ValueError('Cannot derive base from missing/oversized actual target: '+target)
        files.append({'path':target,'bytes':len(data),'sha256':digest(data)})
    identity={'schemaVersion':1,'platform':platform,'hostBuild':host_build,'files':files}
    return canonical_identity_base(identity)[0],identity

def finalize_profile(entries,project,prepared):
    base,identity=derive_packed_base(entries,prepared['profile']['resourceLimits'])
    prepared['base']=base;prepared['profile']['base']=base;prepared['baseDerivationPending']=False;prepared['packedBaseIdentity']=identity
    body=(json.dumps(prepared['profile'],ensure_ascii=False,indent=2)+'\n').encode('utf-8')
    (Path(project)/'ios-board-program-v1.json').write_bytes(body)
    entries['res://ios-board-program-v1.json']=body
    return base

def validate_plan(plan, project, baseline, *, retained_root=None):
    allowed = {"schemaVersion", "platform", "candidateBuild", "hostBuild", "ownerSealSha256",
               "providerVersion", "newTargets", "products", "expectedResourceCount", "baselineAuthoritySha256", "retainedPacked", "bundledAssets"}
    if not isinstance(plan, dict) or set(plan) != allowed:
        raise ValueError("Fighting product plan fields differ from the owned schema")
    if (type(plan["schemaVersion"]) is not int or plan["schemaVersion"] != 1 or type(plan["candidateBuild"]) is not int or plan["candidateBuild"] != BUILD
            or type(plan["hostBuild"]) is not int or plan["hostBuild"] != BUILD or plan["platform"] != "ios"):
        raise ValueError("Expected the isolated iOS host72 candidate")
    if not isinstance(plan["ownerSealSha256"], str) or not HEX.fullmatch(plan["ownerSealSha256"]):
        raise ValueError("Final owner seal fingerprint is required")
    if not isinstance(plan['baselineAuthoritySha256'],str) or not HEX.fullmatch(plan['baselineAuthoritySha256']):
        raise ValueError('Fresh signed effective baseline authority is required')
    validate_assets(plan,project)
    if not isinstance(plan["providerVersion"], str) or not re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", plan["providerVersion"]):
        raise ValueError("Pinned provider version is required")
    if baseline.get("hostBuild") != 71 or baseline.get("platform") != "ios" or len(baseline.get("resourceLimits", {})) != 25:
        raise ValueError("Expected the retained exact host71 profile")
    additions = plan["newTargets"]
    if not isinstance(additions, dict) or not MINIMUM_NEW_TARGETS.issubset(additions):
        raise ValueError("Fighting markup and compiled adapter targets are required")
    limits = dict(baseline["resourceLimits"])
    for target, size in additions.items():
        if not safe_name(target) or (Path(target).suffix not in {".js", ".gdc", ".gdshader"} and target!="native-media-index.json") or target in limits:
            raise ValueError("Invalid or already existing new program target")
        if type(size) is not int or not 1 <= size <= 16 * 1024 * 1024:
            raise ValueError("New target limit is outside the original transport bounds")
        if target=="native-media-index.json" and size>2*1024*1024:raise ValueError('Media index target exceeds its exact parser bound')
        limits[target] = size
    if len(limits) > 64 or type(plan["expectedResourceCount"]) is not int or plan["expectedResourceCount"] != len(limits):
        raise ValueError("Effective resource count does not match the exact allowlist")
    products = plan["products"]
    if not isinstance(products, list) or not products:
        raise ValueError("Final owned program products are required")
    seen = set()
    for row in products:
        fields = {"projectPath", "packedPath", "bytes", "sha256"}
        if not isinstance(row, dict) or not fields.issubset(row) or set(row) - fields - {"packedBytes", "packedSha256", "remapBytes", "remapSha256"}:
            raise ValueError("Unexpected product descriptor fields")
        source, target = row["projectPath"], row["packedPath"]
        if source in OWNED_GD_PRODUCTS and not {'packedBytes','packedSha256','remapBytes','remapSha256'}.issubset(row):
            raise ValueError('Owned iOS GD products require source, compiled GDC and builtin remap fingerprints together')
        if not safe_name(source) or (Path(source).suffix not in {".js", ".gd", ".gdshader"} and source!="native-media-index.json") or target != packed_name(source) or target not in limits or source in seen:
            raise ValueError("Product path is outside the root program surface or duplicated")
        seen.add(source)
        if type(row["bytes"]) is not int or not 1 <= row["bytes"] <= limits[target] or not isinstance(row["sha256"], str) or not HEX.fullmatch(row["sha256"]):
            raise ValueError("Invalid product size or fingerprint")
        actual = file_fact(project / source)
        if actual["bytes"] != row["bytes"] or actual["sha256"] != row["sha256"]:
            raise ValueError("Final program product does not match owner seal: " + source)
        if ("packedBytes" in row) != ("packedSha256" in row):
            raise ValueError("Expected packed size/hash must be provided together")
        if "packedBytes" in row and (type(row["packedBytes"]) is not int or not 1 <= row["packedBytes"] <= limits[target] or not isinstance(row["packedSha256"], str) or not HEX.fullmatch(row["packedSha256"])):
            raise ValueError("Invalid expected compiled product fingerprint")
        if ("remapBytes" in row)!=("remapSha256" in row):raise ValueError('Expected remap size/hash must be provided together')
        if "remapBytes" in row and (not source.endswith('.gd') or type(row['remapBytes']) is not int or not 1<=row['remapBytes']<=1024 or not isinstance(row['remapSha256'],str) or not HEX.fullmatch(row['remapSha256'])):
            raise ValueError('Invalid expected owned GD remap fingerprint')
    if not MINIMUM_PRODUCTS.issubset(seen) or any((target[:-4] + ".gd" if target.endswith(".gdc") else target) not in seen for target in additions):
        raise ValueError("Final fighting products or newly allowlisted sources are missing")
    retained=plan['retainedPacked']
    required={target for target in baseline['resourceLimits'] if target.endswith('.gdc') and target not in {packed_name(source) for source in seen}}
    if not isinstance(retained,dict) or set(retained)!=required:
        raise ValueError('Every unchanged current host71 GDC must retain its exact signed bytes')
    for target,row in retained.items():
        if not isinstance(row,dict) or set(row)!={'payloadPath','bytes','sha256'} or row['payloadPath']!='program-baseline-71/'+target:
            raise ValueError('Retained binary payload path is outside the owned baseline folder')
        # The exported project lives in a separate build directory. Retained
        # signed payloads remain in the verified candidate source, read only.
        path=(Path(retained_root) if retained_root is not None else project.parent)/row['payloadPath'];data=path.read_bytes()
        if type(row['bytes']) is not int or not 1<=row['bytes']<=limits[target] or not isinstance(row['sha256'],str) or not HEX.fullmatch(row['sha256']) or len(data)!=row['bytes'] or digest(data)!=row['sha256'] or not data.startswith(b'GDSC'):
            raise ValueError('Current signed retained GDC bytes differ: '+target)
    return limits

def prepare_project(project, plan, *, retained_root=None):
    project = Path(project)
    config_file = project / "ios-board-program-v1.json"
    baseline_bytes = config_file.read_bytes()
    baseline = json.loads(baseline_bytes)
    limits = validate_plan(plan, project, baseline,retained_root=retained_root)
    sources = []
    for target in sorted(limits):
        source = target[:-4] + ".gd" if target.endswith(".gdc") else target
        fact = file_fact(project / source)
        row={"source": source, "target": target, "bytes": fact["bytes"], "sha256": fact["sha256"], "limit": limits[target]}
        if target in plan['retainedPacked']:
            row['retainedCurrentPacked']=dict(plan['retainedPacked'][target])
        sources.append(row)
    # Temporary build-copy marker only. The deliverable base is derived after
    # actual compilation from actual packed program bytes, never a receipt hash.
    base = PENDING_BASE
    profile = dict(baseline)
    profile.update(hostBuild=BUILD, base=base, bundledVersion="Board Fighting host72 candidate", qaVersion="Board QA v072.1",
                   manifestUrl=ORIGIN + "release.json", blobBaseUrl=ORIGIN + "blobs/", resourceLimits=dict(sorted(limits.items())),
                   storeRoot="user://po-ios-board-program/host-72")
    preset_file = project / "export_presets.cfg"
    preset = preset_file.read_text(encoding="utf-8")
    if 'application/bundle_identifier="tw.rihdi.po.native.ios"' not in preset:
        raise ValueError("The existing App bundle identity must be retained")
    updated, count = re.subn(r'(?m)^application/version="71"$', 'application/version="72"', preset)
    if count != 1:
        raise ValueError("Expected exactly one source v071 candidate build number")
    project_identity = file_fact(project / "project.godot")
    config_file.write_text(json.dumps(profile, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    preset_file.write_text(updated, encoding="utf-8")
    return {"schemaVersion": 1, "candidateBuild": BUILD, "hostBuild": BUILD, "base": base, "profile": profile,
            "sources": sources, "baselineProfileSha256": digest(baseline_bytes), "projectIdentity": project_identity,
            "baseDerivationPending": True, "sourceProfileTargets": sorted(baseline['resourceLimits']),
            "oldHost71ProgramStoreTouched": False, "gameSaveNamespaceChanged": False, "newTargets": sorted(plan["newTargets"]),
            "formalSequenceAllocated": False, "publicPointerChanged": False}

def verify_pack(entries, project, plan, prepared):
    project = Path(project)
    profile_bytes = (project / "ios-board-program-v1.json").read_bytes()
    if entries.get("res://ios-board-program-v1.json") != profile_bytes:
        raise ValueError("Packed host72 profile differs from the exact prepared profile")
    actual_base,_=derive_packed_base(entries,prepared['profile']['resourceLimits'])
    if prepared.get('baseDerivationPending') or prepared['base']==PENDING_BASE or prepared['base']!=actual_base or prepared['profile']['base']!=actual_base:
        raise ValueError('Final base has not been derived from the actual compiled effective target bytes')
    identity = file_fact(project / "project.godot")
    if any(identity[key] != prepared["projectIdentity"][key] for key in ("bytes", "sha256")):
        raise ValueError("Godot project/save identity changed while building")
    expected = {row["packedPath"]: row for row in plan["products"]}
    records = {}
    for target, limit in prepared["profile"]["resourceLimits"].items():
        source = target[:-4] + ".gd" if target.endswith(".gdc") else target
        content = entries.get("res://" + target)
        if not content or len(content) > limit:
            raise ValueError("Missing or oversized host72 program resource: " + target)
        remap = None
        if target.endswith(".gdc"):
            remap_name = "res://" + source + ".remap"
            remap = entries.get(remap_name, b"")
            if re.fullmatch(rb'\[remap\]\s+path="res://' + re.escape(target.encode()) + rb'"\s*', remap) is None or not content.startswith(b"GDSC"):
                raise ValueError("Compiled iOS program or immutable remap is invalid: " + target)
        elif content != (project / source).read_bytes():
            raise ValueError("Packed program bytes differ from final source: " + target)
        row = expected.get(target, {})
        if "packedSha256" in row and (len(content) != row["packedBytes"] or digest(content) != row["packedSha256"]):
            raise ValueError("Compiled product differs from the owner-provided fingerprint: " + target)
        if "remapSha256" in row and (remap is None or len(remap)!=row['remapBytes'] or digest(remap)!=row['remapSha256']):
            raise ValueError('Exported GD remap differs from the owner-provided fingerprint: '+target)
        records[target] = {"bytes": len(content), "sha256": digest(content), "sourceSha256": digest((project / source).read_bytes())}
        if target in plan['retainedPacked']:
            retained=plan['retainedPacked'][target]
            if len(content)!=retained['bytes'] or digest(content)!=retained['sha256']:
                raise ValueError('Unchanged current GDC regressed to an older embedded version: '+target)
            records[target]['retainedCurrentSignedGdc']=True
            records[target]['rawSourceIsHistorical']=True
        if remap is not None:
            records[target]["remapSha256"] = digest(remap)
    return {"hostBuild": BUILD, "candidateBuild": BUILD, "base": prepared["base"], "resourceCount": len(records),
            "resources": records, "profileSha256": digest(profile_bytes), "newTargets": prepared["newTargets"],
            "bundledArtwork": verify_packed_assets(entries,plan),
            "gameSaveNamespaceChanged": False, "oldHost71ProgramStoreTouched": False, "signedUpdatePublished": False}
