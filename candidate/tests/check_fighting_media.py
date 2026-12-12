"""Execute real Godot media/update scripts using isolated ephemeral RSA fixtures."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--godot',type=Path,required=True);parser.add_argument('--out',type=Path,required=True);args=parser.parse_args()
    root=Path(__file__).resolve().parents[1];out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    project=out/'project';project.mkdir();(project/'project.godot').write_bytes(b'config_version=5\n[application]\nconfig/name="PO Fighting Isolated Signed Media Fixture"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
    source_facts={}
    for name in ['ios_assets.gd','ios_board_transport.gd','ios_board_update.gd','ios_host.gd','native_asset_cache.gd',
                 'ios_opfa_catalog.gd','ios_opfa_install.gd','ios_opfa_loopback.gd','ios_opfa_release.gd']:
        source=root/'project'/name
        data=source.read_bytes() if source.is_file() else subprocess.check_output(['git','show','HEAD:candidate/project/'+name],cwd=root.parent)
        if name=='native_asset_cache.gd' and hashlib.sha256(data).hexdigest()!='f2e7c2450ef1f35bf1a35281a18c801780d07dc02dffc19430cf8fef977cf0ed':raise ValueError('Retained Board cache source drifted')
        (project/name).write_bytes(data);source_facts[name]={'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
    shutil.copyfile(root/'tests/fighting_media_test.gd',project/'test.gd')
    temp=out/'temp';temp.mkdir();userdata=out/'userdata';userdata.mkdir()
    env=dict(os.environ,TEMP=str(temp),TMP=str(temp))
    if os.name=='nt':env.update(APPDATA=str(userdata),LOCALAPPDATA=str(userdata))
    else:env['XDG_DATA_HOME']=str(userdata)
    reports=[]
    for phase in ['active','rollback-readback','invalid-catalog']:
        report=out/(phase+'.json')
        result=subprocess.run([str(args.godot),'--headless','--path',str(project),'--script',str(project/'test.gd'),'--',phase,str(report)],env=env,capture_output=True,text=True,timeout=60)
        (out/(phase+'.log')).write_bytes((result.stdout+result.stderr).encode())
        if not report.exists():raise RuntimeError('Godot did not write '+phase+' report; inspect '+str(out/(phase+'.log')))
        observed=json.loads(report.read_bytes());reports.append(observed)
        if result.returncode or not observed['passed']:raise RuntimeError('Actual Godot '+phase+' failed; inspect '+str(report))
    final={'schemaVersion':1,'status':'ACTUAL_GODOT_RSA_MOUNT_CATALOG_ROLLBACK_AND_PNG_CALLBACK_FIXTURES_PASS_NOT_IPA_OR_PHONE','godotVersion':subprocess.check_output([str(args.godot),'--version'],env=env,text=True,timeout=20).strip(),'sourceFiles':source_facts,'phases':reports,'formalSigningKeyUsed':False,'actualDownloadTransportToPublicCAS':False,'physicalIOS':False,'linkedIPA':False}
    (out/'RESULT.json').write_bytes((json.dumps(final,indent=2)+'\n').encode());print(json.dumps({'status':final['status'],'phases':len(reports),'checks':sum(len(r['checks']) for r in reports)}))

if __name__=='__main__':main()
