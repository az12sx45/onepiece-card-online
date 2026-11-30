"""Retain the actual host71 compiled scripts outside declared host/program work."""
import hashlib
import json

HOST_CHANGES={'res://ios_assets.gdc','res://ios_board_update.gdc','res://ios_board_transport.gdc','res://ios_host.gdc'}
BASELINE_NAME='host71-immutable-scripts.json'

def verify(entries,candidate,prepared):
    path=candidate/BASELINE_NAME;raw=path.read_bytes();baseline=json.loads(raw)
    if baseline.get('sourceHostBuild')!=71 or baseline.get('sourceCommit')!='96cd5cc6a31c3d86dcafd74314dc77ae175ec9a3' or baseline.get('sourceIpaSha256')!='59cc1cf18e2093a33bb933540a1abf708057147c20f663888535f21f49bee785':
        raise ValueError('Retained compiled-script authority differs from the real host71 build')
    programs={'res://'+target for target in prepared['profile']['resourceLimits']}
    checked={};host_changes={};programs_excepted=[]
    for name,row in baseline['records'].items():
        body=entries.get(name)
        if body is None:raise ValueError('Original compiled script/remap disappeared: '+name)
        fact={'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()}
        if name.endswith('.gdc') and name in HOST_CHANGES:
            host_changes[name]={'original':row,'candidate':fact};continue
        if name.endswith('.gdc') and name in programs:
            programs_excepted.append(name);continue
        if fact!=row:raise ValueError('An undeclared old compiled script or remap changed: '+name)
        checked[name]=fact
    return {'baselineSha256':hashlib.sha256(raw).hexdigest(),'sourceHostBuild':71,'checkedRecords':checked,'checkedScriptCount':sum(n.endswith('.gdc') for n in checked),'checkedRemapCount':sum(n.endswith('.gd.remap') for n in checked),'explicitHostChanges':host_changes,'effectiveProgramExceptionsCheckedSeparately':programs_excepted,'allOtherOldScriptsAndAllOldRemapsByteIdentical':True}
