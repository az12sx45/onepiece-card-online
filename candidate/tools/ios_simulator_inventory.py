"""Read-only CI simulator/slice inventory. Never boots a device or accepts play."""
import argparse
import json
from pathlib import Path
import plistlib
import subprocess
import sys
import zipfile
from apple_macho_inventory import inspect_binary

def command(args):
    try:
        result=subprocess.run(args,capture_output=True,text=True,timeout=45)
        return {'ok':result.returncode==0,'exitCode':result.returncode,'stdout':result.stdout,'stderr':result.stderr[-2000:]}
    except (OSError,subprocess.TimeoutExpired) as error:return {'ok':False,'error':str(error)}

def framework_archive(path):
    if not path or not path.is_file():return {'status':'NOT_PRESENT_OR_NOT_DOWNLOADED','simulatorSlicesObserved':None}
    rows=[];binaries=[];inspected=set()
    with zipfile.ZipFile(path) as archive:
        names=set(archive.namelist())
        def inspect(member):
            if member in inspected or member not in names:return
            inspected.add(member);info=archive.getinfo(member)
            with archive.open(member) as stream:result=inspect_binary(stream,info.file_size)
            binaries.append({'path':member,'bytes':info.file_size,'loadCommands':result})
        for entry in archive.infolist():
            if not entry.filename.endswith('.xcframework/Info.plist'):continue
            if entry.file_size>1024*1024:raise ValueError('Unexpected framework metadata size')
            metadata=plistlib.loads(archive.read(entry))
            rows.append({'path':entry.filename,'availableLibraries':metadata.get('AvailableLibraries',[])})
            prefix=entry.filename[:-len('Info.plist')]
            for library in metadata.get('AvailableLibraries',[]):
                member=prefix+library['LibraryIdentifier']+'/'+library['LibraryPath']
                if member.endswith('.framework'):
                    info_member=member+'/Info.plist'
                    if info_member in names:
                        meta=plistlib.loads(archive.read(info_member));member+='/'+meta['CFBundleExecutable']
                inspect(member)
        # Some Godot templates contain static libraries without xcframework
        # metadata. Read the same real load commands, never infer from arm64.
        for member in sorted(names):
            if member.endswith(('.a','.dylib')) and len(inspected)<64:inspect(member)
            elif member.endswith('.framework/Info.plist') and len(inspected)<64:
                meta=plistlib.loads(archive.read(member));inspect(member[:-len('Info.plist')]+meta['CFBundleExecutable'])
    simulator=any(lib.get('SupportedPlatform')=='ios' and lib.get('SupportedPlatformVariant')=='simulator' for row in rows for lib in row['availableLibraries'])
    actual=any(p['id']==7 for row in binaries for p in row['loadCommands']['platforms'])
    return {'status':'FRAMEWORK_METADATA_AND_MACHO_LOAD_COMMANDS_READ','path':str(path),'frameworks':rows,'binaryPlatformEvidence':binaries,'simulatorSlicesObserved':simulator if rows else None,'iosSimulatorPlatformLoadCommandObserved':actual if binaries else None,'staticArchiveScope':'At most8 actual Mach-O objects per archive/slice; not full link acceptance.'}

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--report',type=Path,required=True);parser.add_argument('--godot-template',type=Path);parser.add_argument('--godotjs-archive',type=Path);parser.add_argument('--native-xcframework',type=Path);args=parser.parse_args()
    report={'schemaVersion':1,'status':'READ_ONLY_SIMULATOR_AND_SDK_INVENTORY_NOT_EXECUTION','platform':sys.platform,'simulatorBooted':False,'gameExecuted':False,'deviceIpaUsedAsSimulatorProof':False}
    if sys.platform=='darwin':
        runtime=command(['xcrun','simctl','list','runtimes','--json']);devices=command(['xcrun','simctl','list','devices','--json']);sdks=command(['xcodebuild','-showsdks'])
        report['runtimeQuerySucceeded']=runtime['ok'];report['deviceQuerySucceeded']=devices['ok'];report['sdkQuery']=sdks
        if runtime['ok']:
            report['runtimes']=[{key:row.get(key) for key in ['name','version','buildversion','isAvailable','availabilityError']} for row in json.loads(runtime['stdout']).get('runtimes',[])]
        else:report['runtimeQueryError']=runtime
        if devices['ok']:
            report['devices']={key:[{field:row.get(field) for field in ['name','state','isAvailable','deviceTypeIdentifier']} for row in rows] for key,rows in json.loads(devices['stdout']).get('devices',{}).items()}
        else:report['deviceQueryError']=devices
    else:report['macRuntimeInventory']='NOT_EXECUTED_NON_MAC_HOST'
    report['godotTemplate']=framework_archive(args.godot_template);report['godotJs']=framework_archive(args.godotjs_archive)
    native=args.native_xcframework/'Info.plist' if args.native_xcframework else None
    if native and native.is_file():
        metadata=plistlib.loads(native.read_bytes());libs=metadata.get('AvailableLibraries',[])
        bodies=[]
        for lib in libs:
            path=args.native_xcframework/lib['LibraryIdentifier']/lib['LibraryPath']
            if path.suffix=='.framework':path=path/plistlib.loads((path/'Info.plist').read_bytes())['CFBundleExecutable']
            with path.open('rb') as stream:body=inspect_binary(stream,path.stat().st_size)
            bodies.append({'path':str(path),'bytes':path.stat().st_size,'loadCommands':body})
        report['nativeBridge']={'status':'FRAMEWORK_METADATA_AND_MACHO_LOAD_COMMANDS_READ','availableLibraries':libs,'binaryPlatformEvidence':bodies,'simulatorSliceObserved':any(lib.get('SupportedPlatformVariant')=='simulator' for lib in libs),'iosSimulatorPlatformLoadCommandObserved':any(p['id']==7 for row in bodies for p in row['loadCommands']['platforms'])}
    else:report['nativeBridge']={'status':'NOT_BUILT_OR_NOT_PRESENT','simulatorSliceObserved':None}
    report['minimumAdditionalSimulatorWork']='Matching simulator Godot/GodotJS slices, a separately compiled native simulator bridge and simulator App export/link plus real game-to-viewer execution are required. Inventory, device IPA and syntax are not simulator acceptance.'
    args.report.write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps({'status':report['status'],'report':str(args.report),'godotSimulatorSlices':report['godotTemplate']['simulatorSlicesObserved'],'godotJsSimulatorSlices':report['godotJs']['simulatorSlicesObserved']}))

if __name__=='__main__':main()
