"""Cross-check installed per-state physics against backed-up OPFA controllers.

Run check-install-source-normals.cjs first. This reads source and writes audit
artifacts only; it never installs a pack or changes original game files.
"""
from pathlib import Path
import hashlib,json,re,sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from compile_source_normals import detailed_controllers,section_evidence,sections,fields
from fighter_proportions import FITS,units
ORIGINAL=Path(r'D:\abap.ind\OPFA-easy-20261202\original\chars')
PROFILES={'opfa-luffy-v2':'Luffy_v2','opfa-luffy-eastblue':'Luffy_EastBlue',
          'opfa-sanji':'Sanji','opfa-sanji-eastblue':'Sanji_EastBlue','opfa-boahancock':'BoaHancock'}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()

def compact(f):
    return [v.replace(' ','').replace('\t','').lower() for k,vs in f.items() if k.startswith('trigger') for v in vs]

def numeric(c,k):return float(c['fields'][k][0])

def find(controllers,kind,predicate=lambda c:True):
    return next((c for c in controllers if c['type']==kind and predicate(c)),None)

def expected_air(controllers,state):
    if state==1050:
        vx=find(controllers,'velmul');vy=find(controllers,'velset');gravity=find(controllers,'veladd')
        assert compact(vx['fields'])==['!time'] and compact(vy['fields'])==['time=0']
        assert compact(gravity['fields'])==['time>=0']
        return {'sourceAirPhysics':{'initial':{'vxMul':numeric(vx,'x'),'vy':numeric(vy,'y')}},
                'voyageGravity':{'start':0,'acceleration':numeric(gravity,'y')}}
    physics={}
    hit=lambda c:'movehit=1' in compact(c['fields']) and 'p2statetype=a' in compact(c['fields'])
    vx=find(controllers,'velmul',hit);vy=find(controllers,'velset',hit)
    if vx or vy:
        assert vx and vy and compact(vx['fields'])==compact(vy['fields'])
        gates=compact(vy['fields'])
        lift={'unlessDown':'command!="holddown"' in gates,'vxMul':numeric(vx,'x'),
              'vy':numeric(vy,'y'),'once':vy['fields'].get('persistent')==['0']}
        previous=next((g for g in gates if re.fullmatch(r'prevstateno!=\d+',g)),None)
        if previous:lift['unlessPreviousSourceState']=int(previous.split('!=')[1])
        physics['confirmedAirHit']=lift
    for kind,output in [('velset','initialWhenPreviousSourceState'),('posadd','initialOffsetWhenPreviousSourceState')]:
        c=find(controllers,kind,lambda c:'time=0' in compact(c['fields']) and
               any(re.fullmatch(r'prevstateno=\d+',g) for g in compact(c['fields'])))
        if c:
            branch={'state':int(next(g for g in compact(c['fields']) if re.fullmatch(r'prevstateno=\d+',g)).split('=')[1])}
            branch.update({axis:numeric(c,axis) for axis in ['x','y'] if axis in c['fields']})
            if kind=='velset':branch={('v'+k if k in ['x','y'] else k):v for k,v in branch.items()}
            physics[output]=branch
    push=find(controllers,'playerpush')
    if push:
        assert compact(push['fields'])==['p2statetype=c','var(4)=1','time>=0'] and push['fields']['value']==['0']
        physics['suppressPush']=True
    helper=find(controllers,'helper',lambda c:c['fields'].get('id')==['690'])
    if helper:
        assert compact(helper['fields'])==['numhelper(690)=0','p2statetype!=a','var(4)=1','movecontact>=1']
        physics['shortHopBlock']={'helperId':690,'onContactGroundTarget':True}
    return {'sourceAirPhysics':physics} if physics else {}

def main():
    installed=json.loads((HERE/'installer-model-check.json').read_text('utf-8'))
    assert installed['status']=='PASS_MODEL_INSTALLER'
    rows=[];files={}
    for case in installed['cases']:
        profile=PROFILES[case['id']];folder=ORIGINAL/profile
        for number in case['sourceStates']:
            if number==202:continue # Supplied as data, intentionally not wired by this installer.
            source=None
            for path in sorted(folder.glob('*.cns')):
                try:evidence=section_evidence(path,number)
                except ValueError:continue
                source=path;break
            assert source,(profile,number,'source missing')
            files[str(source)]=sha(source)
            controllers=detailed_controllers(source,number)
            text=sections(source.read_text('latin1'),'statedef')[number]
            header=fields(re.split(r'(?im)^\s*\[state\b',text,maxsplit=1)[0])
            runtime=case['runtimePhysics'][str(number)]
            if number>=600:expected=expected_air(controllers,number)
            elif profile in ['Sanji','Sanji_EastBlue']:
                expected={'voyageSteps':[[0,units(15,FITS[profile])]]} if number==200 else {'voyageVelocity':[[5,5]]}
            elif profile=='BoaHancock':
                expected={'voyageVelocity':[[6,2.5]],'voyageDrag':.85,'voyageDragFrom':7} if number==200 else {'voyageSteps':[[0,12],[3,12]]}
            else:expected={}
            actual={k:v for k,v in runtime.items() if k!='cancelable'}
            assert actual==expected,(profile,number,expected,actual)
            selected=[{'line':c['line'],'type':c['type'],'fields':dict(c['fields'])} for c in controllers
                      if c['type'] in ['velset','velmul','veladd','posadd','playerpush','helper']]
            rows.append({'id':case['id'],'profile':profile,'state':number,'source':evidence,
                         'stateHeader':header,'physicsControllers':selected,'expectedRuntime':expected,
                         'actualRuntime':actual,'preservedVoyageCancelable':runtime.get('cancelable',False),'result':'PASS'})
    receipt={'status':'PASS_SOURCE_TO_INSTALLED_MODEL_PHYSICS','rows':rows,'sourceFilesSha256':files,
      'inputs':{str(HERE/'install-source-normals.mjs'):sha(HERE/'install-source-normals.mjs'),
                str(HERE/'installer-model-check.json'):sha(HERE/'installer-model-check.json')},
      'limits':['Static source-to-installed-model comparison; does not prove native tick order, collision push, replay, browser or iOS acceptance.',
                'Hancock state202 atlas/move is supplied but not reachable through this installer; its previous-state movement remains uninstalled.',
                'Already-shipped Voyage cancelable=true is retained only on Luffy-v2 and Sanji source600/610 plus short variants. Named special/super source mapping is still incomplete; this is compatibility access, not full source equivalence.',
                'Source state headers, power gain, MoveType idle thresholds, sounds, Explod helpers and palette effects are retained as evidence rather than claimed fully equivalent runtime mechanics.']}
    (HERE/'source-physics-matrix.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n','utf-8')
    lines=['Source physics audit: PASS_SOURCE_TO_INSTALLED_MODEL_PHYSICS',
           f'Checked {len(rows)} installed states, {len(PROFILES)} profiles. Original controller line references below.',
           'Raw source Y is negative upward; target engine is responsible for conversion.','']
    for r in rows:
        refs=','.join(str(c['line']) for c in r['physicsControllers']) or 'none'
        lines.append(f"{r['profile']} {r['state']} | {Path(r['source']['path']).name}:{r['source']['line']} physics lines {refs} | {json.dumps(r['actualRuntime'],ensure_ascii=False,separators=(',',':'))}")
    lines.extend(['','Limits:']+receipt['limits'])
    (HERE/'source-physics-matrix.txt').write_text('\n'.join(lines)+'\n','utf-8')
    print(json.dumps({'status':receipt['status'],'states':len(rows),'profiles':len(PROFILES)}))

if __name__=='__main__':main()
