"""Owned tiny profile/pack-gate fixtures, not game or linked-App acceptance."""
import argparse
import copy
import hashlib
import json
from pathlib import Path
import shutil
import sys
import unittest

TOOLS=Path(__file__).resolve().parents[1]/'tools'
sys.path.insert(0,str(TOOLS))
from fighting_full_profile import validate_plan,prepare_project,verify_pack,packed_name,MINIMUM_PRODUCTS,finalize_profile,derive_packed_base,canonical_identity_base,BASE_DOMAIN
from fighting_asset_inputs import REQUIRED_ASSETS,keep_asset_seeds
from fighting_immutable_scripts import verify as verify_immutable
from fighting_intake_authority import validate as validate_intake_authority,OWNER_CODE_SEAL,READY_STATUS,ARTWORK_SCOPE

def digest(data):return hashlib.sha256(data).hexdigest()

class ProfileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.project=OUTPUT/'project';cls.project.mkdir(parents=True)
        source=Path(__file__).resolve().parents[1]/'project'
        cls.profile_bytes=(source/'ios-board-program-v1.json').read_bytes()
        cls.preset_bytes=(source/'export_presets.cfg').read_bytes()
        cls.baseline=json.loads(cls.profile_bytes)
        (cls.project/'project.godot').write_bytes((source/'project.godot').read_bytes())
        sources={target[:-4]+'.gd' if target.endswith('.gdc') else target for target in cls.baseline['resourceLimits']}
        for name in sources|MINIMUM_PRODUCTS:
            data=(('extends RefCounted\n# '+name+'\n') if name.endswith('.gd') else ('// owned fixture '+name+'\n')).encode()
            (cls.project/name).write_bytes(data)
        cls.plan={'schemaVersion':1,'platform':'ios','candidateBuild':72,'hostBuild':72,'ownerSealSha256':OWNER_CODE_SEAL,'baselineAuthoritySha256':'2'*64,'providerVersion':'owned-fixture-provider',
                  'newTargets':{'native-fighting-markup.js':2*1024*1024,'native_fighting_event_modal.gdc':2*1024*1024,'native_choice_modal.gdc':2*1024*1024,'po_fighting_bridge_adapter.gdc':2*1024*1024,'native-media-index.json':2*1024*1024},'products':[],
                  'expectedResourceCount':0,'retainedPacked':{},'bundledAssets':[]}
        cls.plan['expectedResourceCount']=len(cls.baseline['resourceLimits'])+len(cls.plan['newTargets'])
        # Deliberately tiny byte-gate inputs, not final artwork or render proof.
        catalog={}
        for path in sorted(REQUIRED_ASSETS):
            body=b'\x89PNG\r\n\x1a\n'+path.encode();file=cls.project/path;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(body)
            row={'path':path,'bytes':len(body),'sha256':digest(body)};cls.plan['bundledAssets'].append(row)
            catalog[path]={'kind':'image','size':len(body),'sha256':digest(body),'bundled':True}
        (cls.project/'ios-media.json').write_bytes(json.dumps(catalog).encode())
        index={'schemaVersion':1,'game':'board','files':[{'path':row['path'],'kind':'image','bytes':row['bytes'],'sha256':row['sha256']} for row in cls.plan['bundledAssets']]}
        (cls.project/'native-media-index.json').write_bytes((json.dumps(index,sort_keys=True,separators=(',',':'))+'\n').encode())
        for name in sorted(MINIMUM_PRODUCTS):
            data=(cls.project/name).read_bytes();row={'projectPath':name,'packedPath':packed_name(name),'bytes':len(data),'sha256':digest(data)}
            if name.endswith('.gd'):
                body=b'GDSC'+digest(data).encode();remap=('[remap]\npath="res://'+packed_name(name)+'"\n').encode()
                row.update(packedBytes=len(body),packedSha256=digest(body),remapBytes=len(remap),remapSha256=digest(remap))
            cls.plan['products'].append(row)
        payloads=OUTPUT/'program-baseline-71';payloads.mkdir()
        replaced={row['packedPath'] for row in cls.plan['products']}
        for target in cls.baseline['resourceLimits']:
            if not target.endswith('.gdc') or target in replaced:continue
            data=b'GDSC'+digest(target.encode()).encode();(payloads/target).write_bytes(data)
            cls.plan['retainedPacked'][target]={'payloadPath':'program-baseline-71/'+target,'bytes':len(data),'sha256':digest(data)}

    def setUp(self):
        (self.project/'ios-board-program-v1.json').write_bytes(self.profile_bytes)
        (self.project/'export_presets.cfg').write_bytes(self.preset_bytes)

    def test_exact_union_and_profile_identity(self):
        self.assertEqual(set(validate_plan(self.plan,self.project,self.baseline)),set(self.baseline['resourceLimits'])|set(self.plan['newTargets']))
        original=(self.project/'project.godot').read_bytes();prepared=prepare_project(self.project,self.plan)
        self.assertEqual(prepared['hostBuild'],72);self.assertEqual(prepared['profile']['publicKey'],self.baseline['publicKey'])
        self.assertNotEqual(prepared['base'],self.baseline['base']);self.assertEqual(prepared['profile']['storeRoot'],'user://po-ios-board-program/host-72')
        self.assertTrue(prepared['baseDerivationPending'])
        self.assertEqual(prepared['profile']['bundledVersion'],'Board iOS v072')
        self.assertEqual(prepared['profile']['manifestUrl'],'https://game-assets.rihdi.tw/ios/board-program/v1/host-72/release.json')
        self.assertIn('application/version="72"',(self.project/'export_presets.cfg').read_text(encoding='utf-8'))
        self.assertEqual((self.project/'project.godot').read_bytes(),original)

    def test_build_copy_uses_verified_source_retained_payloads(self):
        build=OUTPUT/'isolated-build-copy'/'project'
        shutil.copytree(self.project,build)
        original=(self.project/'ios-board-program-v1.json').read_bytes()
        self.assertFalse((build.parent/'program-baseline-71').exists())
        with self.assertRaises(FileNotFoundError):prepare_project(build,self.plan)
        with self.assertRaises(FileNotFoundError):prepare_project(build,self.plan,retained_root=OUTPUT/'wrong-root')
        before={target:(OUTPUT/row['payloadPath']).read_bytes() for target,row in self.plan['retainedPacked'].items()}
        prepared=prepare_project(build,self.plan,retained_root=OUTPUT)
        self.assertEqual(prepared['hostBuild'],72)
        self.assertEqual((self.project/'ios-board-program-v1.json').read_bytes(),original)
        self.assertTrue(all((OUTPUT/self.plan['retainedPacked'][target]['payloadPath']).read_bytes()==body for target,body in before.items()))
        target,row=next(iter(self.plan['retainedPacked'].items()))
        payload=OUTPUT/row['payloadPath'];body=payload.read_bytes()
        try:
            payload.unlink()
            with self.assertRaises(FileNotFoundError):validate_plan(self.plan,self.project,self.baseline,retained_root=OUTPUT)
            payload.write_bytes(body+b'corrupt')
            with self.assertRaises(ValueError):validate_plan(self.plan,self.project,self.baseline,retained_root=OUTPUT)
        finally:payload.write_bytes(body)

    def test_unknown_and_noninteger_identity_rejected(self):
        for key,value in [('schemaVersion',True),('candidateBuild',True),('hostBuild',71),('sequence',1)]:
            p=copy.deepcopy(self.plan);p[key]=value
            with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_path_escape_or_duplicate_rejected(self):
        for value in ['../original-core.js','folder/core.js','.hidden.js','core..js']:
            p=copy.deepcopy(self.plan);p['products'][0]['projectPath']=value
            with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)
        p=copy.deepcopy(self.plan);p['products'].append(dict(p['products'][0]))
        with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_final_source_hash_is_required(self):
        p=copy.deepcopy(self.plan);p['products'][0]['sha256']='0'*64
        with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_new_target_scope_and_transport_bounds(self):
        for target,size in [('arbitrary.so',1024),('other-index.json',1024),('native-modal-bridge.js',1024),('extra.js',16*1024*1024+1)]:
            p=copy.deepcopy(self.plan);p['newTargets'][target]=size;p['expectedResourceCount']+=1
            with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)
        p=copy.deepcopy(self.plan);p['expectedResourceCount']-=1
        with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_missing_final_program_rejected(self):
        p=copy.deepcopy(self.plan);p['products']=p['products'][1:]
        with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_artwork_descriptor_rejects_unknown_paths_or_wrong_owner_bytes(self):
        for key,value in [('path','../image.png'),('sha256','0'*64),('bytes',True)]:
            p=copy.deepcopy(self.plan);p['bundledAssets'][0][key]=value
            with self.assertRaises(ValueError):validate_plan(p,self.project,self.baseline)

    def test_three_initial_image_paths_are_exact(self):
        reveal='images/board/events/foxy_pk_fighting_v1.png'
        self.assertIn(reveal,{row['path'] for row in self.plan['bundledAssets']})
        missing=copy.deepcopy(self.plan)
        missing['bundledAssets']=[row for row in missing['bundledAssets'] if row['path']!=reveal]
        with self.assertRaises(ValueError):validate_plan(missing,self.project,self.baseline)
        extra=copy.deepcopy(self.plan);extra['bundledAssets'].append(dict(extra['bundledAssets'][0]))
        with self.assertRaises(ValueError):validate_plan(extra,self.project,self.baseline)
        other=copy.deepcopy(self.plan)
        next(row for row in other['bundledAssets'] if row['path']==reveal)['path']='images/board/events/unapproved.png'
        with self.assertRaises(ValueError):validate_plan(other,self.project,self.baseline)

    def test_raw_artwork_export_inputs_are_kept_in_build_copy(self):
        identity=(self.project/'project.godot').read_bytes()
        keep_asset_seeds(self.project,self.plan)
        for path in REQUIRED_ASSETS:
            self.assertIn(path,(self.project/'export_presets.cfg').read_text())
            self.assertIn(b'importer="keep"',Path(str(self.project/path)+'.import').read_bytes())
        self.assertEqual((self.project/'project.godot').read_bytes(),identity)

    def test_old_host_remaps_are_not_exempted_with_changed_host_scripts(self):
        old={'schemaVersion':1,'sourceHostBuild':71,'sourceCommit':'96cd5cc6a31c3d86dcafd74314dc77ae175ec9a3','sourceIpaSha256':'59cc1cf18e2093a33bb933540a1abf708057147c20f663888535f21f49bee785','records':{}}
        entries={'res://ios_host.gdc':b'GDSCold-host','res://ios_host.gd.remap':b'fixed-host-remap','res://unchanged.gdc':b'GDSCretained'}
        for name,body in entries.items():old['records'][name]={'bytes':len(body),'sha256':digest(body)}
        (OUTPUT/'host71-immutable-scripts.json').write_bytes(json.dumps(old).encode())
        prepared={'profile':{'resourceLimits':{}}};entries['res://ios_host.gdc']=b'GDSCdeclared-host-change'
        self.assertTrue(verify_immutable(entries,OUTPUT,prepared)['allOtherOldScriptsAndAllOldRemapsByteIdentical'])
        entries['res://ios_host.gd.remap']=b'changed-remap'
        with self.assertRaises(ValueError):verify_immutable(entries,OUTPUT,prepared)
        entries['res://ios_host.gd.remap']=b'fixed-host-remap';entries['res://unchanged.gdc']=b'GDSCundeclared-change'
        with self.assertRaises(ValueError):verify_immutable(entries,OUTPUT,prepared)

    def test_root_review_provider_and_withdrawn_source_gate(self):
        authority={'status':READY_STATUS,'finalIntegrationContractSha256':'2'*64,'sourceSelection':'candidate-foxy-v6','ownerCodeSeal':{'sha256':self.plan['ownerSealSha256']},'providerVersion':self.plan['providerVersion'],'artApprovalStatus':'OWNER_CURRENT_ORIGINAL_FRAME_MASKED_CANDIDATE','artworkScope':ARTWORK_SCOPE,'noExtraArtworkApprovalBlock':True,'published':False}
        self.assertIs(validate_intake_authority(self.plan,authority),authority)
        for key,value in [('status','WAIT_ROOT_REVIEW'),('finalIntegrationContractSha256',None),('sourceSelection','candidate-foxy-v3'),('sourceSelection','candidate-foxy-v4'),('sourceSelection','candidate-foxy-v5'),('providerVersion','stale-provider'),('ownerCodeSeal',{'sha256':'0'*64}),('published',0),('noExtraArtworkApprovalBlock',1),('artworkScope','OTHER')]:
            bad=copy.deepcopy(authority);bad[key]=value
            with self.assertRaises(ValueError):validate_intake_authority(self.plan,bad)
        # Historical art labels are evidence, not another approval requirement.
        legacy=copy.deepcopy(authority);legacy['artApprovalStatus']='ART_PENDING_NOT_APPROVED_FOR_PUBLICATION'
        self.assertIs(validate_intake_authority(self.plan,legacy),legacy)
        other=copy.deepcopy(self.plan);other['ownerSealSha256']='1'*64
        relabeled=copy.deepcopy(authority);relabeled['ownerCodeSeal']={'sha256':other['ownerSealSha256']}
        with self.assertRaises(ValueError):validate_intake_authority(other,relabeled)
        previous=copy.deepcopy(self.plan);previous['ownerSealSha256']='32faf5cc6ce7c2e6931cd4f976164c8bc5b65250b18bea833831f25959ad1079'
        old_relabeled=copy.deepcopy(authority);old_relabeled['ownerCodeSeal']={'sha256':previous['ownerSealSha256']}
        with self.assertRaises(ValueError):validate_intake_authority(previous,old_relabeled)
        pending=copy.deepcopy(self.plan);pending['providerVersion']='PENDING-ROOT-CONTRACT';authority['providerVersion']=pending['providerVersion']
        with self.assertRaises(ValueError):validate_intake_authority(pending,authority)
        withdrawn=copy.deepcopy(self.plan);withdrawn['ownerSealSha256']='3a0dfdfc46a4383b9dc7da5ea1122c68544e6b3eed1607e6b8fa7f521ae31bf7';authority['ownerCodeSeal']={'sha256':withdrawn['ownerSealSha256']};authority['providerVersion']=withdrawn['providerVersion']
        with self.assertRaises(ValueError):validate_intake_authority(withdrawn,authority)

    def test_public_choice_replaces_builtin_gdc_with_every_old_remap_fixed(self):
        old={'sourceHostBuild':71,'sourceCommit':'96cd5cc6a31c3d86dcafd74314dc77ae175ec9a3','sourceIpaSha256':'59cc1cf18e2093a33bb933540a1abf708057147c20f663888535f21f49bee785','records':{}}
        entries={'res://native_choice_modal.gdc':b'GDSCold-choice','res://native_choice_modal.gd.remap':b'fixed-choice-remap'}
        for name,body in entries.items():old['records'][name]={'bytes':len(body),'sha256':digest(body)}
        (OUTPUT/'host71-immutable-scripts.json').write_bytes(json.dumps(old).encode());entries['res://native_choice_modal.gdc']=b'GDSCnew-public-choice'
        prepared={'profile':{'resourceLimits':{'native_choice_modal.gdc':1024}}}
        self.assertEqual(verify_immutable(entries,OUTPUT,prepared)['effectiveProgramExceptionsCheckedSeparately'],['res://native_choice_modal.gdc'])
        entries['res://native_choice_modal.gd.remap']=b'changed-choice-remap'
        with self.assertRaises(ValueError):verify_immutable(entries,OUTPUT,prepared)

    def entries(self,prepared):
        entries={'res://ios-board-program-v1.json':(self.project/'ios-board-program-v1.json').read_bytes()}
        entries['res://ios-media.json']=(self.project/'ios-media.json').read_bytes()
        for row in self.plan['bundledAssets']:entries['res://'+row['path']]=(self.project/row['path']).read_bytes()
        for target in prepared['profile']['resourceLimits']:
            source=target[:-4]+'.gd' if target.endswith('.gdc') else target
            data=(self.project/source).read_bytes()
            if target.endswith('.gdc'):
                # Deliberately a byte-gate fixture, not executable Godot bytecode.
                row=self.plan['retainedPacked'].get(target)
                entries['res://'+target]=(OUTPUT/row['payloadPath']).read_bytes() if row else b'GDSC'+digest(data).encode()
                entries['res://'+source+'.remap']=('[remap]\npath="res://'+target+'"\n').encode()
            else:entries['res://'+target]=data
        finalize_profile(entries,self.project,prepared)
        return entries

    def test_packed_base_is_content_only_order_independent_and_sensitive(self):
        prepared=prepare_project(self.project,self.plan);entries=self.entries(prepared);limits=prepared['profile']['resourceLimits']
        base,_=derive_packed_base(entries,limits);reverse=dict(reversed(list(entries.items())))
        self.assertEqual(base,derive_packed_base(reverse,dict(reversed(list(limits.items()))))[0])
        entries['res://ios-board-program-v1.json']=b'other receipt/machine metadata is excluded'
        self.assertEqual(base,derive_packed_base(entries,limits)[0])
        entries['res://native-fighting-markup.js']+=b'changed'
        self.assertNotEqual(base,derive_packed_base(entries,limits)[0])

    def test_sealed_cross_platform_canonical_reference(self):
        fixture=json.loads((Path(__file__).parent/'program_base_reference_v1.json').read_bytes())
        for example in fixture['examples']:
            with self.subTest(platform=example['identity']['platform']):
                base,canonical=canonical_identity_base(example['identity'])
                self.assertEqual(canonical.decode('utf-8'),example['canonicalJson'])
                self.assertEqual(len(BASE_DOMAIN+canonical),example['inputUtf8Bytes'])
                self.assertEqual(base,example['base'])

    def test_pack_gate_accepts_exact_fixture_and_rejects_changed_js(self):
        prepared=prepare_project(self.project,self.plan);entries=self.entries(prepared)
        self.assertEqual(verify_pack(entries,self.project,self.plan,prepared)['resourceCount'],self.plan['expectedResourceCount'])
        entries['res://native-fighting-markup.js']+=b'changed'
        with self.assertRaises(ValueError):verify_pack(entries,self.project,self.plan,prepared)

    def test_new_adapter_remap_and_expected_compiled_hash_required(self):
        prepared=prepare_project(self.project,self.plan);entries=self.entries(prepared)
        del entries['res://po_fighting_bridge_adapter.gd.remap']
        with self.assertRaises(ValueError):verify_pack(entries,self.project,self.plan,prepared)
        entries=self.entries(prepared);p=copy.deepcopy(self.plan)
        row=next(row for row in p['products'] if row['projectPath']=='po_fighting_bridge_adapter.gd');row.update(packedBytes=68,packedSha256='0'*64)
        with self.assertRaises(ValueError):verify_pack(entries,self.project,p,prepared)
        p=copy.deepcopy(self.plan);row=next(row for row in p['products'] if row['projectPath']=='native_fighting_event_modal.gd');row.update(remapBytes=54,remapSha256='0'*64)
        with self.assertRaises(ValueError):verify_pack(entries,self.project,p,prepared)

def main():
    global OUTPUT
    parser=argparse.ArgumentParser();parser.add_argument('--out',type=Path,required=True);args=parser.parse_args()
    OUTPUT=args.out.resolve();OUTPUT.mkdir(parents=True,exist_ok=False)
    result=unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(ProfileTests))
    report={'status':'PASS' if result.wasSuccessful() else 'FAIL','tests':result.testsRun,'failures':len(result.failures),'errors':len(result.errors),
            'scope':'Owned tiny profile/byte-gate fixtures. No Godot execution, real compiled GDC, linked App, device, account or save acceptance.'}
    (OUTPUT/'RESULT.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps(report));return 0 if result.wasSuccessful() else 1

if __name__=='__main__':raise SystemExit(main())
