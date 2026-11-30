"""Build only an isolated simulator QA App from unchanged V8 native sources."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import plistlib
import shutil
import subprocess
import sys
import tarfile
import zipfile
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'candidate/tools'))
from build_macos import fetch
from inspect_sim_binary import inspect

BUNDLE='tw.rihdi.po.fighting.sim.qa'
def fact(path):
    with path.open('rb') as stream:sha=hashlib.file_digest(stream,'sha256').hexdigest()
    return {'path':str(path),'bytes':path.stat().st_size,'sha256':sha}
def platform_metadata(info):
    return {key:info.get(key) for key in ['DTPlatformName','DTSDKName','CFBundleSupportedPlatforms']}
def verify_sources(root):
    pins=json.loads((root/'simulator/source-pins.json').read_bytes())
    for name,expected in pins['files'].items():
        actual=fact(root/name)
        if actual['sha256']!=expected['sha256'] or actual['bytes']!=expected['bytes']:raise ValueError('Original V8 source changed: '+name)
    inputs=json.loads((root/'simulator/input-sha256.json').read_bytes())
    for name,expected in inputs.items():
        path=(root/name).resolve()
        if not path.is_relative_to(root) or fact(path)['sha256']!=expected:raise ValueError('Sealed QA input changed: '+name)
    return pins
def run(command,cwd,log,env=None,timeout=600):
    print('START '+log.name,flush=True)
    with log.open('w') as output:subprocess.run([str(a) for a in command],cwd=cwd,env=env,stdout=output,stderr=subprocess.STDOUT,check=True,timeout=timeout)
def extract_cpp(archive,destination):
    with tarfile.open(archive) as source:
        for item in source:
            if not item.isfile():continue
            relative='/'.join(item.name.split('/')[1:]);path=(destination/relative).resolve()
            if not path.is_relative_to(destination.resolve()):raise ValueError('Unsafe pinned CPP source path')
            path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(source.extractfile(item).read())
def framework_library(archive,architecture,destination):
    with zipfile.ZipFile(archive) as source:
        names=[n for n in source.namelist() if n.endswith('libgodot.ios.release.xcframework/Info.plist')]
        if len(names)!=1:raise ValueError('Exact release engine framework metadata missing')
        name=names[0];metadata=plistlib.loads(source.read(name));rows=[r for r in metadata['AvailableLibraries'] if r.get('SupportedPlatform')=='ios' and r.get('SupportedPlatformVariant')=='simulator' and architecture in r.get('SupportedArchitectures',[])]
        if len(rows)!=1:raise ValueError('Matching engine simulator slice is absent')
        row=rows[0];member=name[:-len('Info.plist')]+row['LibraryIdentifier']+'/'+row['LibraryPath']
        with source.open(member) as incoming,destination.open('xb') as output:shutil.copyfileobj(incoming,output,2*1024*1024)
        return member
def wrap_library(native_dir,entry,folder,project,out,env,args,arch):
    profile=native_dir/'bridge-api-profile.json';profile.write_text(json.dumps({'enabled_classes':['RefCounted','OS']}))
    run([sys.executable,'-m','SCons','platform=ios','arch='+arch,'api_version=4.7','build_profile='+str(profile),'target=template_release','ios_simulator=yes','ios_min_version=16.0','debug_symbols=no','-j3'],native_dir,out/'logs'/(folder+'-compile.log'),env)
    libraries=list((native_dir/'bin').glob('*simulator*.dylib'))
    if len(libraries)!=1:raise ValueError('Expected exactly one simulator native library')
    evidence=inspect(libraries[0],arch)
    addon=project/'addons'/folder;addon.mkdir(parents=True);xcframework=addon/(folder+'.xcframework')
    run(['xcodebuild','-create-xcframework','-library',libraries[0],'-output',xcframework],out,out/'logs'/(folder+'-framework.log'))
    (addon/(folder+'.gdextension')).write_text('[configuration]\nentry_symbol="'+entry+'"\ncompatibility_minimum="4.7"\nreloadable=false\n[libraries]\nios.release="res://addons/'+folder+'/'+folder+'.xcframework"\n')
    return evidence
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--root',type=Path,required=True);parser.add_argument('--godot',type=Path,required=True);parser.add_argument('--out',type=Path,required=True);a=parser.parse_args()
    root=a.root.resolve();out=a.out.resolve()
    if sys.platform!='darwin':raise ValueError('Real macOS/Xcode required; no desktop substitute')
    pins=verify_sources(root);arch=platform.machine()
    if arch not in {'arm64','x86_64'}:raise ValueError('Unsupported actual runner architecture')
    out.mkdir(parents=True,exist_ok=False);(out/'logs').mkdir();vendor=out/'vendor';vendor.mkdir()
    version=subprocess.check_output([str(a.godot),'--version'],text=True).strip()
    if version!='4.7.2.stable.official.ed1daf0bf':raise ValueError('Exact Godot editor required')
    sdk=subprocess.check_output(['xcrun','--sdk','iphonesimulator','--show-sdk-path'],text=True).strip()
    if not sdk:raise ValueError('Actual Simulator SDK missing')
    sdk_version=subprocess.check_output(['xcrun','--sdk','iphonesimulator','--show-sdk-version'],text=True).strip()
    if int(sdk_version.split('.')[0])<26:raise ValueError('Pinned Godot4.7.2 template requires SDK26 or newer')
    if '4.11.1' not in subprocess.check_output([sys.executable,'-m','SCons','--version'],text=True):raise ValueError('Pinned SCons4.11.1 required')
    template=Path.home()/'Library/Application Support/Godot/export_templates/4.7.2.stable/ios.zip'
    engine=vendor/'engine-simulator.a';member=framework_library(template,arch,engine)
    lipo=subprocess.run(['xcrun','lipo','-archs',str(engine)],text=True,capture_output=True)
    lipo_archs=lipo.stdout.split();engine_evidence=None;probe_error=None
    try:engine_evidence=inspect(engine,arch)
    except Exception as error:probe_error=error
    with engine.open('rb') as stream:header=stream.read(16).hex()
    gate={'runnerMachine':arch,'platformMachine':platform.platform(),'sdk':sdk,'sdkVersion':sdk_version,'templateMember':member,'actualLipoExitCode':lipo.returncode,'actualLipoArchitectures':lipo_archs,'actualLipoStdout':lipo.stdout[:2000],'actualLipoStderr':lipo.stderr[:2000],'archiveHeader16Hex':header,'engineArchive':fact(engine),'engine':engine_evidence,'targetProbeErrorType':type(probe_error).__name__ if probe_error else None,'targetProbeError':str(probe_error)[:2000] if probe_error else None,'godotJsRequiredOrLoaded':False}
    (out/'engine-architecture-gate.json').write_text(json.dumps(gate,indent=2)+'\n')
    if lipo.returncode or arch not in lipo_archs:raise ValueError('Actual lipo did not report runner architecture; inspect saved lipo and independent bounded object evidence')
    if probe_error:raise probe_error
    # Stop before native compilation if the real required engine object is absent.
    lock=json.loads((root/'candidate/dependencies.json').read_bytes());cpp_tar=vendor/'godot-cpp.tar.gz';fetch(lock['godotCpp'],cpp_tar);cpp=vendor/'godot-cpp';cpp.mkdir();extract_cpp(cpp_tar,cpp)
    env={**os.environ,'GODOT_CPP_DIR':str(cpp)};project=out/'project';shutil.copytree(root/'simulator/project',project)
    shutil.copyfile(root/'candidate/project/ios-icon.png',project/'ios-icon.png')
    preset=(root/'candidate/project/export_presets.cfg').read_text();preset=preset.replace('application/app_store_team_id=""','application/app_store_team_id="UNSIGNED"').replace('application/bundle_identifier="tw.rihdi.po.native.ios"','application/bundle_identifier="'+BUNDLE+'"').replace('application/version="71"','application/version="1"')
    (project/'export_presets.cfg').write_text(preset)
    native=out/'native';shutil.copytree(root/'candidate/native',native);qa_native=out/'qa-native';shutil.copytree(root/'simulator/native',qa_native)
    bridge=wrap_library(native,'po_ios_bridge_init','po-ios',project,out,env,a,arch)
    observer=wrap_library(qa_native,'po_sim_ui_qa_init','po-sim-ui-qa',project,out,env,a,arch)
    # iOS extensions are discovered by export, never loaded in the macOS editor.
    (project/'.godot').mkdir(exist_ok=True);(project/'.godot/extension_list.cfg').write_text('')
    run([a.godot,'--headless','--editor','--path',project,'--import'],out,out/'logs/editor-import.log',timeout=90)
    export=out/'xcode';export.mkdir();run([a.godot,'--headless','--path',project,'--export-release','iOS',export/'SimQA.zip'],out,out/'logs/godot-export.log',timeout=180)
    projects=list(export.glob('*.xcodeproj'))
    if len(projects)!=1:raise ValueError('Expected one actual exported Xcode project')
    data=json.loads(subprocess.check_output(['xcodebuild','-list','-json','-project',str(projects[0])],text=True));schemes=data['project']['schemes']
    if len(schemes)!=1:raise ValueError('Ambiguous actual simulator App scheme')
    run(['xcodebuild','-project',projects[0],'-scheme',schemes[0],'-configuration','Release','-sdk','iphonesimulator','-destination','generic/platform=iOS Simulator','-derivedDataPath',out/'derived','ARCHS='+arch,'ONLY_ACTIVE_ARCH=YES','CODE_SIGNING_ALLOWED=NO','CODE_SIGNING_REQUIRED=NO','CODE_SIGN_IDENTITY=','DEVELOPMENT_TEAM=','build'],out,out/'logs/xcode-simulator.log',timeout=600)
    apps=list((out/'derived/Build/Products/Release-iphonesimulator').glob('*.app'))
    if len(apps)!=1:raise ValueError('Actual linked simulator App missing')
    app=apps[0];info=plistlib.loads((app/'Info.plist').read_bytes())
    if info.get('CFBundleIdentifier')!=BUNDLE or (app/'embedded.mobileprovision').exists():raise ValueError('QA identity/provisioning mismatch')
    app_evidence=inspect(app/info['CFBundleExecutable'],arch)
    frameworks=[]
    for folder in app.rglob('*.framework'):
        metadata=plistlib.loads((folder/'Info.plist').read_bytes());binary=folder/metadata['CFBundleExecutable'];evidence=inspect(binary,arch);evidence['actualFrameworkPlatformMetadata']=platform_metadata(metadata)
        frameworks.append(evidence);run(['codesign','--force','--sign','-','--timestamp=none',folder],out,out/'logs'/('adhoc-framework-'+str(len(frameworks))+'.log'))
    if not any('po_ios_bridge' in r['path'] for r in frameworks) or not any('po_sim_ui_qa' in r['path'] for r in frameworks):raise ValueError('Both actual native simulator frameworks are required')
    # Ad-hoc signature applies only to this throwaway simulator App, no keychain identity.
    run(['codesign','--force','--sign','-','--timestamp=none',app],out,out/'logs/adhoc-simulator-app.log')
    result={'schemaVersion':1,'status':'ACTUAL_SIMULATOR_APP_COMPILE_LINK_PASS_RUNTIME_PENDING','appPath':str(app),'bundleIdentifier':BUNDLE,'architecture':arch,'godotVersion':version,'nativeSourceBaseCommit':pins['baseCommit'],'nativeSourceSha256':pins['files'],'engine':engine_evidence,'nativeBridgeSimulator':bridge,'readOnlyInspectorSimulator':observer,'actualAppMachO':app_evidence,'actualAppPlatformMetadata':platform_metadata(info),'frameworks':frameworks,'godotJsLoaded':False,'fullBoardLoaded':False,'adHocSimulatorOnlySigning':True,'appleAccountOrCredentialsUsed':False,'physicalDeviceUsed':False,'frozenV8Changed':False}
    (out/'build-result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'status':result['status'],'architecture':arch,'app':str(app)}))
if __name__=='__main__':main()
