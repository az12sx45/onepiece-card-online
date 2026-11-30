"""Run real packed root/image scripts with isolated Godot and no login/autoload."""
import hashlib
import json
from pathlib import Path
import shutil
from verify_ipa import read_pck

API_PREFIX='res://.godot/.api_dumping/'

def materialize_api_metadata(entries,helper):
    selected={name:body for name,body in entries.items() if name.startswith(API_PREFIX)}
    required={API_PREFIX+'header.capi',API_PREFIX+'utility_functions.capi'}
    if not required.issubset(selected) or not all(selected[name] for name in required):
        raise ValueError('Actual PCK lacks the required prelaunch API metadata')
    if len(selected)>4096 or sum(len(body) for body in selected.values())>16*1024*1024:
        raise ValueError('Actual PCK API metadata exceeds the small-probe bound')
    records={}
    for name,body in sorted(selected.items()):
        relative=Path(name.removeprefix('res://'))
        if relative.is_absolute() or any(part in ('..','.') for part in relative.parts) or '\\' in name or ':' in name.removeprefix('res://') or relative.suffix not in {'.capi','.chash'} or len(body)>2*1024*1024:
            raise ValueError('Unexpected API metadata resource path or size')
        target=helper/relative
        if not target.resolve().is_relative_to(helper.resolve()):raise ValueError('API metadata target escaped the isolated helper')
        target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(body)
        digest=hashlib.sha256(body).hexdigest()
        if hashlib.sha256(target.read_bytes()).hexdigest()!=digest:raise ValueError('API metadata copy fingerprint differs')
        records[name]={'bytes':len(body),'sha256':digest}
    return {'source':'actual-pck-bodies','preparedBeforeEngineLaunch':True,'files':records,'fileCount':len(records),'bytes':sum(r['bytes'] for r in records.values())}

def probe(godot,pack,project,candidate,plan,out,run,*,checkpoint='full'):
    if checkpoint not in {'full','root-only'}:raise ValueError('Unknown internal runtime checkpoint')
    pack_body=pack.read_bytes();entries=read_pck(pack_body);records={}
    for name in ['ios_product_root','native_product_root','ios_assets','ios_board_update','ios_board_transport','ios_host','native_asset_cache']:
        path='res://'+name+'.gdc';body=entries[path]
        records[path]={'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()}
    inputs={'packSha256':hashlib.sha256(pack_body).hexdigest(),'compiledScripts':records,'bundledAssets':plan['bundledAssets'],'checkpoint':checkpoint}
    helper=out/'packed-runtime-probe';helper.mkdir()
    (helper/'project.godot').write_bytes(b'config_version=5\n[application]\nconfig/name="PO Fighting Isolated Package Probe"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
    # The SDK opens physical API files during extension initialization, before
    # the GDScript can mount this pack. Copy only these exact small PCK bodies.
    api=materialize_api_metadata(entries,helper)
    inputs['apiMetadata']=api
    (out/'packed-runtime-probe-api.json').write_bytes((json.dumps({'packSha256':inputs['packSha256'],**api},indent=2)+'\n').encode())
    # Reuse the already SHA-pinned Mac extension. No extra download/mirror.
    addon=project/'addons/godotjs-ext.daylily-zeleen'
    if (addon/'godotjs-ext.gdextension').is_file():
        # Absolute extension metadata reuses the already pinned SDK in place;
        # its own relative library paths stay relative to that metadata file.
        (helper/'.godot/extension_list.cfg').write_bytes(((addon/'godotjs-ext.gdextension').resolve().as_posix()+'\n').encode())
    script=helper/'probe.gd';shutil.copyfile(candidate/'tools/probe_fighting_pack.gd',script)
    manifest=helper/'inputs.json';manifest.write_bytes((json.dumps(inputs,indent=2)+'\n').encode())
    report=out/'packed-runtime-probe.json'
    run([godot,'--headless','--path',helper,'--script',script,'--',pack,manifest,report],out,out/'logs/packed-runtime-probe.log')
    result=json.loads(report.read_bytes())
    result['apiMetadata']=api
    report.write_bytes((json.dumps(result,indent=2)+'\n').encode())
    if not result.get('passed') or not result.get('compiledRootExecuted') or result.get('checkpoint')!=checkpoint:
        raise ValueError('Actual compiled root/checkpoint probe did not pass')
    if checkpoint=='full' and (not result.get('mediaIndexPrepared') or not result.get('assetPipelineTextureCallbacks')):
        raise ValueError('Actual compiled media-index/resolver/decoder/texture checkpoint did not pass')
    return result
