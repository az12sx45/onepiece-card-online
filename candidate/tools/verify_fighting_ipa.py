"""Independently inspect the actual unsigned host72 IPA; no device claim."""
import argparse
import hashlib
import json
from pathlib import Path
import plistlib
import re
import struct
import zipfile
from verify_ipa import read_pck
from fighting_intake_authority import validate as validate_intake_authority

def require_full_runtime_probe(built):
    probe=built.get('packedRuntimeProbe',{})
    if probe.get('checkpoint')!='full' or not probe.get('compiledRootExecuted') or not probe.get('mediaIndexPrepared') or not probe.get('assetPipelineTextureCallbacks'):
        raise ValueError('Both actual compiled root and full media checkpoints are required; root-only is insufficient')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--ipa',type=Path,required=True)
    parser.add_argument('--plan',type=Path,required=True)
    parser.add_argument('--prepared',type=Path,required=True)
    parser.add_argument('--build-result',type=Path,required=True)
    parser.add_argument('--report',type=Path,required=True)
    args=parser.parse_args()
    plan=json.loads(args.plan.read_text(encoding='utf-8'));prepared=json.loads(args.prepared.read_text(encoding='utf-8'));built=json.loads(args.build_result.read_text(encoding='utf-8'))
    authority=json.loads((args.plan.parent/'fighting-products-v072-authority.json').read_bytes())
    validate_intake_authority(plan,authority)
    if authority.get('finalIntegrationContractSha256')!=built.get('finalIntegrationContractSha256'):
        raise ValueError('Actual IPA was not built under the reviewed unpublished candidate/art authority')
    if built.get('versionCode')!=72 or not built.get('macCompiled') or not built.get('boardFightingHost'):
        raise ValueError('Actual linked host72 build proof required')
    require_full_runtime_probe(built)
    with args.ipa.open('rb') as stream:ipa_sha=hashlib.file_digest(stream,'sha256').hexdigest()
    if ipa_sha!=built.get('sha256') or args.ipa.stat().st_size!=built.get('bytes') or hashlib.sha256(args.plan.read_bytes()).hexdigest()!=built.get('fightingPlanSha256') or plan['ownerSealSha256']!=built.get('ownerSealSha256'):
        raise ValueError('Actual IPA/plan/owner seal do not match linked build proof')
    with zipfile.ZipFile(args.ipa) as archive:
        if archive.testzip():raise ValueError('IPA ZIP integrity failure')
        names=archive.namelist()
        if len(names)!=len(set(names)) or any(p.startswith('/') or '\\' in p or '..' in p.split('/') for p in names):raise ValueError('Duplicate or unsafe IPA ZIP members')
        infos=[p for p in names if p.startswith('Payload/') and p.count('/')==2 and p.endswith('.app/Info.plist')]
        if len(infos)!=1:raise ValueError('Expected exactly one App')
        prefix=infos[0][:-len('Info.plist')];info=plistlib.loads(archive.read(infos[0]))
        if info.get('CFBundleIdentifier')!='tw.rihdi.po.native.ios' or str(info.get('CFBundleVersion'))!='72':raise ValueError('Bundle identity/build mismatch')
        if prefix+'embedded.mobileprovision' in names or any(p.startswith(prefix+'_CodeSignature/') for p in names):raise ValueError('Expected an unsigned App without provisioning or App signature')
        executable=archive.read(prefix+info['CFBundleExecutable'])
        if len(executable)<8 or struct.unpack('<II',executable[:8])!=(0xFEEDFACF,0x0100000C):raise ValueError('Expected an arm64 Mach-O device executable')
        packs=[p for p in names if p.startswith(prefix) and p.endswith('.pck')]
        if len(packs)!=1:raise ValueError('Expected exactly one game PCK')
        pack_body=archive.read(packs[0]);entries=read_pck(pack_body)
        runtime_probe=built['packedRuntimeProbe']
        if runtime_probe.get('packSha256')!=hashlib.sha256(pack_body).hexdigest():raise ValueError('Runtime probe did not execute this actual PCK')
        api=runtime_probe.get('apiMetadata',{})
        if api.get('source')!='actual-pck-bodies' or api.get('preparedBeforeEngineLaunch')!=True or not api.get('files'):raise ValueError('Prelaunch API metadata provenance is missing')
        actual_api={name for name in entries if name.startswith('res://.godot/.api_dumping/')}
        if set(api['files'])!=actual_api or api.get('fileCount')!=len(actual_api) or api.get('bytes')!=sum(len(entries[name]) for name in actual_api):raise ValueError('Runtime API metadata set/count differs from actual final PCK')
        for name,row in api['files'].items():
            body=entries.get(name,b'')
            if not name.startswith('res://.godot/.api_dumping/') or len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256']:raise ValueError('Runtime API metadata differs from actual final IPA PCK: '+name)
        for name,row in runtime_probe.get('compiledScripts',{}).items():
            body=entries.get(name,b'')
            if len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256']:raise ValueError('Runtime probe compiled script differs from actual IPA: '+name)
        artwork=[];catalog=json.loads(entries['res://ios-media.json'])
        for row in plan['bundledAssets']:
            body=entries.get('res://'+row['path'],b'')
            if len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256'] or not body.startswith(b'\x89PNG\r\n\x1a\n'):raise ValueError('Actual bundled PNG bytes differ from owner authority: '+row['path'])
            if catalog.get(row['path'])!={'kind':'image','size':row['bytes'],'sha256':row['sha256'],'bundled':True}:raise ValueError('Actual packed media resolver catalog differs: '+row['path'])
            artwork.append(dict(row,packedPath='res://'+row['path']))
        profile_bytes=entries.get('res://ios-board-program-v1.json',b'');profile=json.loads(profile_bytes)
        if profile!=prepared['profile'] or profile['hostBuild']!=72 or profile['storeRoot']!='user://po-ios-board-program/host-72':raise ValueError('Packed host72 profile mismatch')
        if profile['base']!=built['boardFightingHost']['base'] or set(profile['resourceLimits'])!=set(built['boardFightingHost']['resources']):raise ValueError('Full effective allowlist mismatch')
        if set(profile['resourceLimits'])!=set(prepared['sourceProfileTargets'])|set(plan['newTargets']) or len(profile['resourceLimits'])!=plan['expectedResourceCount']:
            raise ValueError('Packed target set differs from original25 plus exact owned additions')
        program_records={}
        for target,record in built['boardFightingHost']['resources'].items():
            content=entries.get('res://'+target)
            if content is None or len(content)!=record['bytes'] or hashlib.sha256(content).hexdigest()!=record['sha256']:raise ValueError('Packed game body differs: '+target)
            if target.endswith('.gdc'):
                raw_name=target[:-4]+'.gd';remap=entries.get('res://'+raw_name+'.remap',b'')
                if re.fullmatch(rb'\[remap\]\s+path="res://'+re.escape(target.encode())+rb'"\s*',remap) is None or not content.startswith(b'GDSC'):raise ValueError('Compiled resource/remap invalid: '+target)
            program_records[target]={'bytes':len(content),'sha256':hashlib.sha256(content).hexdigest()}
        identity={'schemaVersion':1,'platform':'ios','hostBuild':72,'files':[{'path':target,**program_records[target]} for target in sorted(program_records)]}
        if runtime_probe.get('mediaIndexSha256')!=program_records['native-media-index.json']['sha256']:raise ValueError('Runtime media index differs from the packaged signed target')
        independently_derived=hashlib.sha256(b'PO-BOARD-PROGRAM-BASE-V1\n'+json.dumps(identity,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode('utf-8')).hexdigest()
        if profile['base']=='0'*64 or profile['base']!=independently_derived or prepared.get('baseDerivationPending'):
            raise ValueError('Final base does not match independent actual packed-byte canonical derivation')
        overlay=built['retainedCurrentPackedPrograms']
        for name,record in overlay['immutableGdRemaps'].items():
            data=entries.get(name)
            if data is None or len(data)!=record['bytes'] or hashlib.sha256(data).hexdigest()!=record['sha256']:
                raise ValueError('Immutable remap differs after full packaging: '+name)
        for target,row in plan['retainedPacked'].items():
            if program_records[target]['bytes']!=row['bytes'] or program_records[target]['sha256']!=row['sha256']:
                raise ValueError('Retained current signed resource differs after packaging: '+target)
        old_path=args.plan.parent/'host71-immutable-scripts.json';old_raw=old_path.read_bytes();old=json.loads(old_raw)
        if old.get('sourceIpaSha256')!='59cc1cf18e2093a33bb933540a1abf708057147c20f663888535f21f49bee785' or hashlib.sha256(old_raw).hexdigest()!=built['retainedHostImmutableScripts']['baselineSha256']:
            raise ValueError('Original host71 immutable-script authority differs')
        host_exceptions={'res://ios_assets.gdc','res://ios_board_update.gdc','res://ios_board_transport.gdc','res://ios_host.gdc'};unchanged_scripts=0;unchanged_remaps=0
        for name,row in old['records'].items():
            if name.endswith('.gdc') and (name in host_exceptions or name.removeprefix('res://') in profile['resourceLimits']):continue
            body=entries.get(name,b'')
            if len(body)!=row['bytes'] or hashlib.sha256(body).hexdigest()!=row['sha256']:raise ValueError('Original immutable compiled script/remap drifted in actual IPA: '+name)
            unchanged_scripts+=name.endswith('.gdc');unchanged_remaps+=name.endswith('.gd.remap')
        bridge_files=[]
        for item in names:
            if not item.startswith(prefix+'Frameworks/') or not item.endswith('.framework/Info.plist'):continue
            framework=plistlib.loads(archive.read(item));binary=item[:-len('Info.plist')]+framework['CFBundleExecutable'];body=archive.read(binary)
            if 'po_ios_bridge' in item:
                if len(body)<8 or struct.unpack('<II',body[:8])!=(0xFEEDFACF,0x0100000C):raise ValueError('Bridge framework is not arm64')
                required=[b'po_ios_bridge_init',b'fighting_available',b'fighting_open',b'fighting_poll',b'fighting_close',b'fighting_update_room',b'fighting_active',b'POFightingHost',b'po-fighting-room-update',b'po-fighting-release-inputs',b'nonPersistentDataStore',b'tw.rihdi.po.native.session.v1']
                if any(token not in body for token in required):raise ValueError('Actual linked fighting bridge bindings/isolation/storage marker missing')
                bridge_files.append({'path':binary,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()})
        if len(bridge_files)!=1:raise ValueError('Expected one linked fighting native framework')
        api_count=sum(p.startswith(prefix+'.godot/.api_dumping/') for p in names)
        if api_count<100:raise ValueError('Physical-engine API metadata missing')
    result={'schemaVersion':1,'status':'LINKED_UNSIGNED_HOST72_IPA_ZIP_BUNDLE_PACK_AND_BRIDGE_VERIFIED_NOT_DEVICE_ACCEPTANCE','macCompiled':True,'unsigned':True,'signed':False,'physicalIOS':False,'oldPrivateSaveOverwriteAccepted':False,'candidateBuild':72,'hostBuild':72,'bundleIdentifier':'tw.rihdi.po.native.ios','base':profile['base'],'resources':program_records,'nativeBridge':bridge_files[0],'physicalApiMetadataFiles':api_count,'ownerSealSha256':plan['ownerSealSha256'],'bytes':args.ipa.stat().st_size,'sha256':ipa_sha,'remotePublication':False,'oldHost71StoreTouched':False}
    result['bundledArtwork']=artwork
    result['artApprovalStatus']=authority['artApprovalStatus'];result['finalIntegrationContractSha256']=authority['finalIntegrationContractSha256']
    result['oldHost71UnchangedScripts']=unchanged_scripts;result['oldHost71UnchangedRemaps']=unchanged_remaps
    args.report.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))

if __name__=='__main__':main()
