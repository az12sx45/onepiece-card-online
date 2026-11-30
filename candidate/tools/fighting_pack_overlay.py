"""Retain signed current host71 GDC bytes in the actual newly built App pack."""
import hashlib
import json
from pathlib import Path
from verify_ipa import read_pck
from fighting_full_profile import finalize_profile

def apply_retained_pack(godot, pack, candidate, project, plan, prepared, out, run):
    retained=plan['retainedPacked']
    before=read_pck(pack.read_bytes())
    expected=dict(before)
    for target,row in retained.items():
        path=(candidate/row['payloadPath']).resolve();content=path.read_bytes()
        if len(content)!=row['bytes'] or hashlib.sha256(content).hexdigest()!=row['sha256'] or not content.startswith(b'GDSC'):
            raise ValueError('Retained signed GDC payload mismatch: '+target)
        if 'res://'+target not in expected:
            raise ValueError('Retained target missing from the actual exported pack: '+target)
        expected['res://'+target]=content
    base=finalize_profile(expected,project,prepared)
    stage=out/'fighting-pack-stage';stage.mkdir()
    blobs=stage/'blobs';blobs.mkdir();rows=[]
    for resource,content in expected.items():
        digest=hashlib.sha256(content).hexdigest();file=blobs/digest
        if not file.exists():file.write_bytes(content)
        rows.append({'resource':resource,'file':str(file),'sha256':digest})
    manifest=stage/'manifest.json';manifest.write_text(json.dumps(rows,ensure_ascii=False)+'\n',encoding='utf-8')
    helper=stage/'helper';helper.mkdir();(helper/'project.godot').write_text('config_version=5\n[application]\nconfig/name="Fighting pack build helper"\n',encoding='utf-8')
    replacement=stage/'retained-current.pck'
    run([godot,'--headless','--path',helper,'--script',candidate/'tools/pack_fighting_resources.gd','--',manifest,replacement],out,out/'logs/fighting-pack-rewrite.log')
    after=read_pck(replacement.read_bytes())
    if set(after)!=set(expected) or any(after[name]!=content for name,content in expected.items()):
        raise ValueError('Actual rewritten PCK changed an undeclared resource')
    remaps={name:{'bytes':len(content),'sha256':hashlib.sha256(content).hexdigest()} for name,content in before.items() if name.endswith('.gd.remap')}
    if any(after[name]!=before[name] for name in remaps):raise ValueError('PCK rewrite changed an immutable GD remap')
    replacement.replace(pack)
    (out/'fighting-prepared.json').write_text(json.dumps(prepared,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return {'enginePckPackerExecuted':True,'resourceCount':len(after),'retainedCurrentGdcCount':len(retained),
            'baselineAuthoritySha256':plan['baselineAuthoritySha256'],'retainedTargets':retained,
            'allOtherPackedResourcesByteIdentical':True,'immutableGdRemaps':remaps,'allImmutableGdRemapsByteIdentical':True,
            'base':base,'baseDerivation':prepared['packedBaseIdentity'],'deliberatelyReplacedEntryPaths':sorted(['res://'+target for target in retained]+['res://ios-board-program-v1.json']),
            'gameplayExecuted':False,'packSha256':hashlib.sha256(pack.read_bytes()).hexdigest()}
