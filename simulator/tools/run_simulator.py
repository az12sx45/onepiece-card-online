"""Run the linked tiny QA App only in a fresh, recorded simulator we create."""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import time
import urllib.request
import uuid

BUNDLE='tw.rihdi.po.fighting.sim.qa'
COMMAND_REPORT=None
COMMAND_PHASE='setup'
COMMAND_RECORDS=[]
COMMAND_OUTPUT_BYTES=0
MAX_COMMANDS=96
MAX_COMMAND_OUTPUT=64*1024
MAX_TOTAL_COMMAND_OUTPUT=1024*1024

def command(args,timeout=30):
    global COMMAND_OUTPUT_BYTES
    if len(COMMAND_RECORDS)>=MAX_COMMANDS:raise ValueError('Fixed command diagnostic count exceeds96 bound')
    argv=[str(a) for a in args];start=time.monotonic()
    row={'phase':COMMAND_PHASE,'argv':argv,'timeoutSeconds':timeout}
    stdout=b'';stderr=b''
    try:
        done=subprocess.run(argv,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=False)
        stdout=done.stdout or b'';stderr=done.stderr or b''
        row.update(status='exit',exitCode=done.returncode)
        if done.returncode:raise subprocess.CalledProcessError(done.returncode,argv,output=stdout,stderr=stderr)
        # Existing simctl help probes consume both streams; keep that visibility.
        return (stdout+stderr).decode('utf-8',errors='replace')
    except subprocess.TimeoutExpired as error:
        stdout=error.stdout or b'';stderr=error.stderr or b'';row.update(status='timeout',exitCode=None)
        raise
    except OSError as error:
        row.update(status='exec-error',exitCode=None,errorType=type(error).__name__)
        raise
    finally:
        row['elapsedSeconds']=round(time.monotonic()-start,3)
        for name,body in [('stdout',stdout),('stderr',stderr)]:
            if isinstance(body,str):body=body.encode('utf-8',errors='replace')
            bound=max(0,min(MAX_COMMAND_OUTPUT,MAX_TOTAL_COMMAND_OUTPUT-COMMAND_OUTPUT_BYTES))
            excerpt=body[:bound];COMMAND_OUTPUT_BYTES+=len(excerpt)
            row[name+'Bytes']=len(body);row[name+'Truncated']=len(excerpt)<len(body)
            row[name]=excerpt.decode('utf-8',errors='replace')
        COMMAND_RECORDS.append(row)
        if COMMAND_REPORT:
            COMMAND_REPORT.write_text(json.dumps({'schemaVersion':1,'maximumCommands':MAX_COMMANDS,'maximumBytesPerStream':MAX_COMMAND_OUTPUT,'maximumTotalOutputBytes':MAX_TOTAL_COMMAND_OUTPUT,'retainedOutputBytes':COMMAND_OUTPUT_BYTES,'commands':COMMAND_RECORDS},indent=2)+'\n')

def phase(name):
    global COMMAND_PHASE
    COMMAND_PHASE=name
def sim(*args,timeout=30):return command(['xcrun','simctl',*args],timeout=timeout)
def devices():
    data=json.loads(sim('list','devices','--json'))
    return {row['udid']:{**row,'runtime':runtime} for runtime,rows in data['devices'].items() for row in rows}
def ensure_owned(identifier,name,runtime):
    if not re.fullmatch('[0-9A-Fa-f-]{36}',identifier):raise ValueError('Invalid owned simulator identifier')
    uuid.UUID(identifier);row=devices().get(identifier)
    if not row or row.get('name')!=name or row['runtime']!=runtime:raise ValueError('Simulator ownership readback failed; no action allowed')
    return row

def own_snapshot(out,label,identifier,name,runtime):
    row=ensure_owned(identifier,name,runtime)
    (out/('own-device-'+label+'.json')).write_text(json.dumps({'label':label,'device':row,'scope':'Read only exact simulator returned by this run create'},indent=2)+'\n')
    return row

def host_snapshot(out,label):
    rows=[]
    for argv in [['/usr/bin/uptime'],['/usr/sbin/sysctl','-n','hw.ncpu','hw.memsize'],['/usr/bin/vm_stat']]:
        try:command(argv,timeout=10);rows.append({'argv':argv,'completed':True})
        except Exception as error:rows.append({'argv':argv,'completed':False,'errorType':type(error).__name__})
    (out/('host-load-'+label+'.json')).write_text(json.dumps({'label':label,'commands':rows,'scope':'Read only host load/memory; no service or device changes'},indent=2)+'\n')
def find_file(container,name):
    matches=[];visited=0
    for path in container.rglob(name):
        visited+=1
        if visited>8:raise ValueError('Ambiguous QA report locations')
        if path.is_file() and path.resolve().is_relative_to(container):matches.append(path)
    if len(matches)>1:raise ValueError('Multiple own-App QA report files')
    return matches[0] if matches else None
def provider_snapshot(out,name):
    try:
        with urllib.request.urlopen('https://onepiece-card-online.onrender.com/api/board-fighting/provider',timeout=15) as response:raw=response.read(128*1024+1)
        if len(raw)>128*1024:raise ValueError('Anonymous provider metadata exceeds bound')
        data=json.loads(raw);result={'received':True,'version':data.get('version'),'protocol':data.get('protocol'),'locale':data.get('locale')}
    except Exception as error:result={'received':False,'errorType':type(error).__name__}
    (out/name).write_text(json.dumps(result,indent=2)+'\n');return result
def main():
    global COMMAND_REPORT
    parser=argparse.ArgumentParser();parser.add_argument('--build',type=Path,required=True);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--run-id',required=True);a=parser.parse_args()
    if not a.run_id.isdigit():raise ValueError('Bounded numeric CI run identifier required')
    build=json.loads((a.build/'build-result.json').read_bytes());app=Path(build['appPath']).resolve()
    if not app.is_relative_to(a.build.resolve()) or not app.is_dir() or build['bundleIdentifier']!=BUNDLE:raise ValueError('Only this build-owned simulator App may be installed')
    out=a.out.resolve();out.mkdir(parents=True,exist_ok=False);(out/'screenshots').mkdir();(out/'logs').mkdir()
    COMMAND_REPORT=out/'command-results.json'
    help_text=sim('help','launch');(out/'simctl-launch-help.txt').write_text(help_text)
    if '--stdout' not in help_text:raise ValueError('Installed simctl lacks the bounded stdout launch interface')
    runtimes=json.loads(sim('list','runtimes','--json'))['runtimes'];runtimes=[r for r in runtimes if r.get('isAvailable') and r['identifier'].startswith('com.apple.CoreSimulator.SimRuntime.iOS-')]
    if not runtimes:raise ValueError('No actually available iOS simulator runtime')
    runtime=max(runtimes,key=lambda r:tuple(int(x) for x in r['version'].split('.')))
    types=json.loads(sim('list','devicetypes','--json'))['devicetypes'];phones=[r for r in types if r['identifier'].startswith('com.apple.CoreSimulator.SimDeviceType.iPhone-')]
    if not phones:raise ValueError('No actual iPhone simulator device type')
    selected=next((r for r in phones if r['identifier'].endswith('.iPhone-17')),phones[-1]);name='PO-Fighting-UIKit-QA-'+a.run_id
    identifier='';result={'schemaVersion':1,'status':'SIMULATOR_QA_NOT_COMPLETED','runId':a.run_id,'physicalIOS':False,'realAccountUsed':False,'godotJsOrFullBoardLoaded':False,'frozenV8Changed':False,'screenshots':[],'installedVerified':False,'launched':False,'installAttempts':0};failure=None
    try:
        phase('before-create');host_snapshot(out,'before-create')
        result['providerBefore']=provider_snapshot(out,'provider-before.json')
        identifier=sim('create',name,selected['identifier'],runtime['identifier']).strip();ensure_owned(identifier,name,runtime['identifier'])
        (out/'owned-simulator.json').write_text(json.dumps({'udid':identifier,'name':name,'runtime':runtime['identifier'],'deviceType':selected['identifier']},indent=2)+'\n')
        phase('boot')
        sim('boot',identifier);sim('bootstatus',identifier,'-b',timeout=180);result['simulatorBooted']=True
        phase('before-install');own_snapshot(out,'before-install',identifier,name,runtime['identifier']);host_snapshot(out,'before-install')
        phase('install');result['installAttempts']=1
        sim('install',identifier,app,timeout=180)
        phase('after-install');own_snapshot(out,'after-install',identifier,name,runtime['identifier'])
        container=Path(sim('get_app_container',identifier,BUNDLE,'data').strip()).resolve()
        if identifier not in container.parts:raise ValueError('Own QA container does not belong to recorded new simulator')
        result['installedVerified']=True
        result['launchedBundleIdentifier']=BUNDLE
        phase('launch')
        launch=sim('launch','--terminate-running-process','--stdout='+str(out/'logs/app-stdout.log'),'--stderr='+str(out/'logs/app-stderr.log'),identifier,BUNDLE,timeout=30)
        result['launched']=True
        (out/'logs/launch.log').write_text(launch)
        phase('actual-godot-ui')
        deadline=time.monotonic()+100;captured=set();runtime_report=None
        while time.monotonic()<deadline:
            state_file=find_file(container,'sim-ui-state.json')
            if state_file:
                try:state=json.loads(state_file.read_bytes())
                except (json.JSONDecodeError,OSError):state={}
                ui_phase=state.get('phase')
                if ui_phase in {'before','ready','closed','passed','failed'} and ui_phase not in captured:
                    image=out/'screenshots'/(ui_phase+'.png');sim('io',identifier,'screenshot','--type=png',image,timeout=20);captured.add(ui_phase);result['screenshots'].append(image.name)
            report_file=find_file(container,'sim-ui-result.json')
            if report_file:
                runtime_report=json.loads(report_file.read_bytes());shutil.copyfile(report_file,out/'actual-godot-ui-result.json');break
            time.sleep(.25)
        if runtime_report is None:raise RuntimeError('Real Godot/native UI QA did not finish before100s deadline')
        result['runtime']=runtime_report
        if not runtime_report.get('passed'):raise RuntimeError('Actual native UIKit lifecycle checks failed')
        if not {'before','ready','closed'}.issubset(captured):raise RuntimeError('Required actual UI phase screenshots were not captured')
        result['providerAfter']=provider_snapshot(out,'provider-after.json')
        result['status']='ACTUAL_IOS_SIMULATOR_GODOT_NATIVE_CHILD_WK_LIFECYCLE_PASS_NOT_FULL_BOARD_OR_PHONE'
        result['passed']=True
    except Exception as error:
        failure=error;result['passed']=False;result['failureType']=type(error).__name__;result['failure']=str(error)[:1500]
        phase('failure-readback');host_snapshot(out,'failure')
        if identifier:
            try:
                own_snapshot(out,'failure',identifier,name,runtime['identifier']);sim('io',identifier,'screenshot','--type=png',out/'screenshots/failure.png',timeout=20)
            except Exception as snapshot_error:result['failureScreenshotErrorType']=type(snapshot_error).__name__
    finally:
        phase('owned-cleanup')
        if identifier:
            try:
                row=ensure_owned(identifier,name,runtime['identifier'])
                try:sim('terminate',identifier,BUNDLE,timeout=15)
                except subprocess.CalledProcessError:pass
                if row.get('state')!='Shutdown':sim('shutdown',identifier,timeout=30)
                ensure_owned(identifier,name,runtime['identifier']);sim('delete',identifier,timeout=30)
                absent=identifier not in devices();result['ownedSimulatorAbsenceReadback']=absent
                if not absent:raise RuntimeError('Created simulator remains present after delete; cleanup is not verified')
                result['onlyCreatedSimulatorDeleted']=True
            except Exception as cleanup_error:
                result['ownedSimulatorCleanupErrorType']=type(cleanup_error).__name__;result['onlyCreatedSimulatorDeleted']=False;result['passed']=False
                if failure is None:failure=cleanup_error;result['status']='SIMULATOR_OWNED_CLEANUP_FAILED'
        (out/'RESULT.json').write_text(json.dumps(result,indent=2)+'\n')
    if failure:raise RuntimeError('Simulator QA failed; inspect '+str(out/'RESULT.json')) from failure
    print(json.dumps({'status':result['status'],'checks':len(result['runtime']['checks']),'screenshots':result['screenshots'],'cleanupOwnedOnly':result.get('onlyCreatedSimulatorDeleted')}))
if __name__=='__main__':main()
