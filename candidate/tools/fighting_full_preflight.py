"""Verify the complete owned candidate inputs before large SDK downloads."""
import argparse
import hashlib
import json
from pathlib import Path
from fighting_full_profile import validate_plan
from fighting_intake_authority import read as read_intake_authority

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--candidate',required=True,type=Path)
    parser.add_argument('--plan',required=True,type=Path)
    parser.add_argument('--report',required=True,type=Path)
    args=parser.parse_args()
    candidate=args.candidate.resolve();project=candidate/'project'
    plan=json.loads(args.plan.read_text(encoding='utf-8'))
    profile=json.loads((project/'ios-board-program-v1.json').read_text(encoding='utf-8'))
    manifest=json.loads((candidate/'input-sha256.json').read_text(encoding='utf-8'))
    plan_path=args.plan.resolve()
    if not plan_path.is_relative_to(candidate) or manifest.get(plan_path.relative_to(candidate).as_posix())!=hashlib.sha256(plan_path.read_bytes()).hexdigest():
        raise ValueError('Final owned plan must be inside the candidate and fingerprinted in input-sha256.json')
    authority=read_intake_authority(candidate,plan,manifest)
    baseline=candidate/'host71-immutable-scripts.json'
    if manifest.get(baseline.name)!=hashlib.sha256(baseline.read_bytes()).hexdigest():
        raise ValueError('Actual host71 immutable-script readback must be pinned before SDK downloads')
    count=0;total=0
    for name,expected in manifest.items():
        file=(candidate/name).resolve()
        if not file.is_relative_to(candidate) or not file.is_file():raise ValueError('Missing/out-of-root declared input: '+name)
        with file.open('rb') as stream:actual=hashlib.file_digest(stream,'sha256').hexdigest()
        if actual!=expected:raise ValueError('Candidate input fingerprint differs: '+name)
        count+=1;total+=file.stat().st_size
    limits=validate_plan(plan,project,profile)
    preset=(project/'export_presets.cfg').read_text(encoding='utf-8')
    if 'application/bundle_identifier="tw.rihdi.po.native.ios"' not in preset or 'application/version="71"' not in preset:
        raise ValueError('The source must retain the exact v071 identity before isolated build72 preparation')
    native=(candidate/'native/po_ios_bridge.mm').read_text(encoding='utf-8')
    if 'tw.rihdi.po.native.session.v1' not in native or 'fighting_open' not in native:
        raise ValueError('Existing secure-store identity/new fighting native binding is missing')
    result={'schemaVersion':1,'status':'FULL_SOURCE_AND_FINAL_OWNED_PRODUCTS_VERIFIED_BEFORE_SDK_DOWNLOAD_NOT_APP_BUILD',
            'inputFiles':count,'inputLogicalBytes':total,'ownerSealSha256':plan['ownerSealSha256'],'effectiveTargetCount':len(limits),
            'candidateBuild':72,'hostBuild':72,'sourceProfileHostBuild':71,'signed':False,'built':False,'physicalIOS':False,
            'formalSequenceAllocated':False,'publicPointerChanged':False}
    result['finalIntegrationContractSha256']=authority['finalIntegrationContractSha256']
    result['artApprovalStatus']=authority['artApprovalStatus']
    args.report.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');print(json.dumps(result))

if __name__=='__main__':main()
