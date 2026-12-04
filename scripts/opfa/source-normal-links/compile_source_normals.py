"""Compile original Luffy/Hancock normals into supplemental source-SFF atlases.
No source, target character registry, existing atlas or pack is changed.
"""
from pathlib import Path
import collections,copy,hashlib,json,re,sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
COMPILER=(Path(__file__).resolve().parent/'compiler')
sys.path.insert(0,str(COMPILER))
from build_body_pack import fields,sections,animation
from source_melee import compile_move,blocks,source_contacts
from fighter_proportions import FITS
from render_source_timeline import render_source_timeline,file_proof
ORIGINAL=Path(r'D:\abap.ind\OPFA-easy-20261202\original')
GAME=Path(r'D:\abap.ind\One Piece Fighting Adventure\One Piece Fighting Adventure')
TASKS={
 'Luffy_v2':('luffy-v2-normals',[200,201,600,601,610,620,1050],{200:'橡膠拳',201:'橡膠拳・第二段',600:'空中橡膠拳',601:'空中橡膠拳・第二段',610:'空中橡膠踢',620:'空中橡膠火箭',1050:'空中橡膠機關槍'}),
 'Luffy_EastBlue':('luffy-eastblue-normals',[200,201,600,601,610,620,1050],{200:'正拳',201:'正拳・追擊',600:'空中拳',601:'空中拳・第二段',610:'空中踢',620:'空中橡膠火箭',1050:'空中橡膠機關槍'}),
 'BoaHancock':('hancock-normals',[200,201,202],{200:'鞭腿',201:'鞭腿・追擊',202:'上挑追擊'})
}

def load_text(p):return Path(p).read_text('latin1')
def source_path(relative):
 original=ORIGINAL/relative
 return original if original.exists() else GAME/relative

def section_evidence(path,number):
 text=load_text(path);lines=text.splitlines();heads=[]
 for i,l in enumerate(lines):
  m=re.match(r'\s*\[Statedef\s+(-?\d+)\]',l.split(';',1)[0],re.I)
  if m:heads.append((i,int(m.group(1))))
 for j,(line,n) in enumerate(heads):
  if n!=number:continue
  stop=heads[j+1][0] if j+1<len(heads) else len(lines)
  return {'path':str(path),'state':number,'line':line+1,'endLine':stop,
          'sha256':hashlib.sha256(('\n'.join(lines[line:stop])).encode('latin1')).hexdigest(),
          'originalBackup':path.is_relative_to(ORIGINAL)}
 raise ValueError((path,number,'missing state'))

def detailed_controllers(path,number):
 text=load_text(path);lines=text.splitlines();bound=section_evidence(path,number);lo=bound['line']-1;hi=bound['endLine'];heads=[]
 for i in range(lo+1,hi):
  m=re.match(r'\s*\[State\b([^]]*)\]',lines[i].split(';',1)[0],re.I)
  if m:heads.append((i,m.group(0)))
 out=[]
 for j,(i,title) in enumerate(heads):
  end=heads[j+1][0] if j+1<len(heads) else hi;raw='\n'.join(lines[i:end]);parsed=list(blocks(raw));fs=parsed[0] if parsed else {}
  out.append({'file':str(path),'line':i+1,'endLine':end,'section':title,'type':fs.get('type',[''])[0],
              'fields':dict(fs),'raw':raw})
 return out

def expand_element_or(ctrl):
 result=copy.deepcopy(ctrl);changes=[]
 keys=[k for k in result if re.fullmatch(r'trigger[1-9]\d*',k)]
 disjunction=[]
 for key in keys:
  vals=result[key]
  if len(vals)==1 and '||' in vals[0]:
   pieces=[p.strip().strip('()') for p in vals[0].split('||')]
   if not all(re.fullmatch(r'animelem\s*=\s*\d+',p,re.I) for p in pieces):
    raise ValueError(('Unsupported disjunction',vals[0]))
   changes.append({'original':vals[0],'equivalentAlternatives':pieces});del result[key];disjunction.extend(pieces)
 if disjunction:
  first=max([int(k[7:]) for k in result if re.fullmatch(r'trigger[1-9]\d*',k)]+[0])+1
  for i,p in enumerate(disjunction,first):result['trigger'+str(i)]=[p]
 return result,changes

def compile_one(state,air,fit):
 header=fields(re.split(r'(?im)^\s*\[state\b',state,maxsplit=1)[0]);attack=compile_move(state,air,fit,fields,animation,allow_previous=True)
 if attack:
  anim,frames,move=attack
  return anim,frames,move,'source_melee.compile_move',[]
 if not header.get('anim','').isdigit():raise ValueError('Dynamic animation requires a separate source branch')
 anim=int(header['anim']);frames=animation(air[anim]);defs=[c for c in blocks(state) if c['type']==['hitdef']]
 if len(defs)!=1:raise ValueError(('Expected single precise HitDef',len(defs)))
 h,changes=expand_element_or(defs[0]);hits=source_contacts(h,frames,fit)
 move={'kind':'normal','stance':{'S':'stand','C':'crouch','A':'air'}[header['type'].upper()],
       'sfx':'swing','hits':hits,'durations':[f[4] for f in frames]}
 return anim,frames,move,'source_melee.source_contacts + preserved conditional controllers',changes

def links_for(number,controllers):
 result=[]
 for c in controllers:
  f=c['fields']
  if c['type']!='changestate' or not f.get('value',[''])[0].isdigit():continue
  target=int(f['value'][0]);conditions=[x for k,vals in f.items() if k.startswith('trigger') for x in vals]
  if not any(re.search(r'command\s*=\s*"[abc]"',s,re.I) for s in conditions):continue
  mode='none'
  if any(re.search(r'hitcount\s*>=\s*1',s,re.I) for s in conditions):mode='hit'
  elif any(re.search(r'movecontact\s*=\s*1',s,re.I) for s in conditions):mode='contactEquals1'
  elif any(re.search(r'\bmovecontact\b',s,re.I) for s in conditions):mode='contact'
  times=[int(m[2])+int(m[1]=='>') for s in conditions for m in [re.fullmatch(r'time\s*(>|>=)\s*(\d+)',s,re.I)] if m]
  button=next((m[1] for s in conditions for m in [re.search(r'command\s*=\s*"([abc])"',s,re.I)] if m),None)
  result.append({'fromState':number,'toState':target,'button':button,'firstTick':max(times) if times else 0,
                 'contactMode':mode,'sourceConditions':{k:v for k,v in f.items() if k.startswith('trigger')},
                 'sourceRef':{'file':c['file'],'line':c['line']},'note':'Original alternatives and order remain authoritative; CMD can provide additional cancel alternatives.'})
 return result

def build(cid,stem,numbers,names):
 folder=GAME/'chars'/cid;definition=fields(load_text(source_path(Path('chars')/cid/(cid+'.def'))));fit=FITS[cid]
 airpath=folder/definition['anim'];air=sections(load_text(airpath),'begin action');states={};locations={}
 for k,v in definition.items():
  if k=='cns' or re.fullmatch(r'st\d*',k):
   p=source_path(Path('chars')/cid/v)
   if not p.is_file():continue
   for n,t in sections(load_text(p),'statedef').items():states.setdefault(n,t);locations.setdefault(n,p)
 timelines={};moves={};evidence=[];links=[];requirements=[]
 for n in numbers:
  state=states[n];path=locations[n];anim,frames,move,compiler,normalizations=compile_one(state,air,fit);key='source_normal_'+str(n);animkey='source_normal_air'+str(anim)
  timelines[animkey]=frames;details=detailed_controllers(path,n);header=fields(re.split(r'(?im)^\s*\[state\b',state,maxsplit=1)[0])
  if n==1050:move['kind']='special'
  moves[key]={**move,'name':names[n],'anim':animkey,'voyageSourceState':n,'voyageSourceAction':anim,'voyageSourceProfile':cid,
              'sourcePoweradd':header.get('poweradd')}
  unhandled=[d for d in details if d['type'] not in ['hitdef','changestate','playsnd','explod','modifyexplod','removeexplod','statetypeset']]
  if 'source_contacts' in compiler:
   requirements.append({'state':n,'status':'RUNTIME_CONDITIONAL_CONTROLLERS_REQUIRED',
                       'controllers':unhandled,'note':'HitDef and exact frames are compiled; do not claim full state/physics reproduction until these conditional controllers are adapted.'})
  evidence.append({'state':n,'action':anim,'sourceRef':section_evidence(path,n),'compiler':compiler,
                   'hitDefNormalizations':normalizations,'controllers':details})
  links.extend(links_for(n,details))
 rendered=render_source_timeline(folder,definition,fit,timelines,HERE/(stem+'.png'))
 for key,move in moves.items():
  assert len(move['durations'])==len(rendered['anims'][move['anim']]['frames'])
  assert all(0<=h['frames'][0]<=h['frames'][1]<len(move['durations']) for h in move['hits'])
 # Source var(4) short-hop variants retain the same art, distinct hit physics.
 for n in [600,601,610,620]:
  key='source_normal_'+str(n)
  if key not in moves:continue
  definitions=[c for c in blocks(states[n]) if c['type']==['hitdef']]
  if len(definitions)!=1 or not any('var(4)' in val for vals in definitions[0].values() for val in vals):continue
  original_hit,_=expand_element_or(definitions[0]);short_hit=copy.deepcopy(original_hit)
  expression=r'ifelse\(\(var\(4\)\s*=\s*1\),\s*(-?[\d.]+),\s*(-?[\d.]+)\)'
  for field,values in short_hit.items():short_hit[field]=[re.sub(expression,lambda m:m[1],v,flags=re.I) for v in values]
  animation_number=int(fields(re.split(r'(?im)^\s*\[state\b',states[n],maxsplit=1)[0])['anim'])
  frames=animation(air[animation_number]);variant=copy.deepcopy(moves[key]);variant['hits']=source_contacts(short_hit,frames,fit);variant['voyageSourceShortHop']=True
  moves[key+'_short']=variant
 data={'schemaVersion':1,'id':'opfa-'+cid.lower().replace('_','-'),'sourceProfile':cid,
       'atlasMode':'supplemental-local-coordinates; append below base sheet then add base.height to every anim frame y',
       'moves':moves,'anims':rendered['anims'],'timelines':rendered['timelines'],'png':rendered['png'],
       'source':rendered['source'],'spriteRefs':rendered['spriteRefs'],'sourceEvidence':evidence,
       'sourceButtonLinks':links,'runtimeRequirements':requirements,'fallbackFrames':0,
       'sourceFiles':[file_proof(source_path(Path('chars')/cid/(cid+'.def'))),file_proof(airpath)]+[file_proof(p) for p in sorted(set(locations[n] for n in numbers))]}
 path=HERE/(stem+'.json');path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
 return {'id':data['id'],'json':str(path),'png':rendered['png'],'states':numbers,
         'conditionalStateCount':len(requirements),'fallbackFrames':0}

if __name__=='__main__':
 results=[build(cid,*task) for cid,task in TASKS.items()]
 imports=[]
 for name,mod in sorted(sys.modules.items()):
  p=getattr(mod,'__file__',None)
  if p and Path(p).is_relative_to(COMPILER) and Path(p).is_file():imports.append({'module':name,**file_proof(p)})
 (HERE/'compiler-provenance.json').write_text(json.dumps({'compilerRoot':str(COMPILER),'dependencies':imports,'helper':file_proof(HERE/'render_source_timeline.py'),'generator':file_proof(Path(__file__))},ensure_ascii=False,indent=2)+'\n','utf-8')
 (HERE/'normal-source-build.json').write_text(json.dumps({'characters':results,'fallbackFrames':0},ensure_ascii=False,indent=2)+'\n','utf-8')
 print(json.dumps(results,ensure_ascii=False))
