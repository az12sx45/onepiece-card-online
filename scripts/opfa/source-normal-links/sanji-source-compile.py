"""Compile Sanji source AIR/HitDef only; no actor-pose fallback or game edits."""
from pathlib import Path
import sys,re,json,hashlib
sys.dont_write_bytecode=True
COMPILER=(Path(__file__).resolve().parent/'compiler')
sys.path.insert(0,str(COMPILER))
from source_melee import compile_move,blocks,source_contacts
from build_body_pack import fields,sections,animation,SpriteBank
from fighter_proportions import FITS
ORIGINAL=Path(r'D:\abap.ind\OPFA-easy-20261202\original\chars')
GAME=Path(r'D:\abap.ind\One Piece Fighting Adventure\One Piece Fighting Adventure\chars')
OUT=Path(__file__).with_name('sanji-compiled.json')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def located_sections(path):
 lines=path.read_bytes().decode('latin1').split('\n');state=None;rows={};current=None
 for line,text in enumerate(lines,1):
  match=re.match(r'\s*\[statedef\s+(-?\d+)\s*\]',text,re.I)
  if match:
   state=int(match.group(1));rows.setdefault(state,{'line':line,'controllers':[]});current=None
  elif state is not None:
   match=re.match(r'\s*\[state\b([^\]]+)\]',text,re.I)
   if match:
    current={'line':line,'section':match.group(1).strip(),'pairs':[]};rows[state]['controllers'].append(current)
   elif current is not None:
    live=text.split(';',1)[0].strip()
    match=re.match(r'([^=]+?)\s*=\s*(.*)',live)
    if match:current['pairs'].append({'line':line,'key':match.group(1).strip(),'value':match.group(2).strip()})
 return rows
records=[]
for profile in ['Sanji','Sanji_EastBlue']:
 folder=ORIGINAL/profile;game=GAME/profile;definition_path=folder/(profile+'.def');definition=fields(definition_path.read_text('latin1'));cns_path=folder/definition['cns'];air_path=game/definition['anim'];states=sections(cns_path.read_text('latin1'),'statedef');airs=sections(air_path.read_text('latin1'),'begin action');located=located_sections(cns_path);fit=FITS[profile]
 sprite_path=game/definition['sprite'];palette_path=game/definition['pal1'];bank=SpriteBank(sprite_path,palette_path)
 id='opfa-'+profile.lower().replace('_','-');moves={};timelines={};evidence={};sprite_refs=[]
 for number in [200,201,600,601,610]:
  text=states[number];head=fields(re.split(r'(?im)^\s*\[state\b',text,maxsplit=1)[0]);action=int(head['anim']);raw=animation(airs[action]);controllers=list(blocks(text));hitdefs=[c for c in controllers if c['type']==['hitdef']]
  assert len(hitdefs)==1,(profile,number,len(hitdefs))
  assert head['type'].upper()==('A' if number>=600 else 'S') and action==number
  hits=source_contacts(hitdefs[0],raw,fit)
  assert len(hits)==1 and hits[0]['damage']==({200:20,201:15,600:25,601:25,610:40}[number])
  full=compile_move(text,airs,fit,fields,animation,allow_previous=True)
  assert (full is None)==(number>=600),'Review changed full compiler support before switching paths'
  anim_key='sanji-source-air'+str(number) if profile=='Sanji' else 'sanji-eastblue-source-air'+str(number)
  slot=('source_air_' if number>=600 else 'source_normal_')+str(number)
  move=full[2] if full is not None else {'kind':'normal','stance':'air','sfx':'swing','durations':[f[4] for f in raw],'hits':hits}
  moves[slot]={**move,'name':{200:'站立輕踢第一段',201:'站立輕踢第二段',600:'空中輕踢第一段',601:'空中輕踢第二段',610:'空中強踢'}[number],'anim':anim_key,'voyageSourceState':number}
  timelines[anim_key]=raw
  extra=[]
  for controller,location in zip(controllers,located[number]['controllers'],strict=True):
   typ=controller['type'][0] if controller['type'] else ''
   if full is None and typ not in ['changestate','explod','modifyexplod','removeexplod','playsnd','statetypeset','hitdef']:
    extra.append({'type':typ,'sourceLine':location['line'],'parameters':dict(controller),'locatedParameters':location['pairs'],'handling':'Requires target runtime mapping; preserved as source evidence, not silently applied or discarded.'})
  evidence[str(number)]={'sourceCns':str(cns_path),'stateLine':located[number]['line'],'stateHeader':head,'sourceAir':str(air_path),'action':action,'compiler':'source_melee.source_contacts' if full is None else 'source_melee.compile_move','fullCompileMoveReturnedNone':full is None,'reason':'Conditional aerial velocity, PlayerPush and helper690 require runtime mapping outside compile_move supported controllers.' if full is None else 'Full source_melee.compile_move succeeded.','hitDefControllers':[{'sourceLine':loc['line'],'parameters':dict(c),'locatedParameters':loc['pairs']} for c,loc in zip(controllers,located[number]['controllers'],strict=True) if c['type']==['hitdef']],'conditionalControllers':extra,'changeStateControllers':[{'sourceLine':loc['line'],'parameters':dict(c),'locatedParameters':loc['pairs']} for c,loc in zip(controllers,located[number]['controllers'],strict=True) if c['type']==['changestate']]}
  for group,index,*_ in raw:
   if group<0:continue
   key=(group,index)
   if any(r['group']==group and r['index']==index for r in sprite_refs):continue
   x,y,picture=bank.sprite(key)
   assert picture.getchannel('A').getbbox() is not None,(profile,key,'empty sprite')
   sprite_refs.append({'group':group,'index':index,'sourceAnchor':[x,y],'sourceSize':list(picture.size),'alphaBounds':list(picture.getchannel('A').getbbox())})
 reference=compile_move(states[201],airs,fit,fields,animation,allow_previous=True)
 assert reference is not None
 action,reference_frames,reference_move=reference
 record={'id':id,'profile':profile,'status':'AIR_AND_HITDEF_COMPILED_SPRITES_VERIFIED_REQUIRES_RUNTIME_CONDITIONALS','renderInput':{'folder':str(game),'definition':definition,'fit':fit._asdict(),'timelines':timelines},'moves':moves,'timelines':timelines,'sourceEvidence':evidence,'verifiedSpriteRefs':sprite_refs,'sourceHashes':{str(p):sha(p) for p in [definition_path,cns_path,air_path,sprite_path,palette_path]},'reference201':{'action':action,'frames':reference_frames,'move':reference_move,'compiler':'source_melee.compile_move'},'integrationRequirements':['Render each raw timeline from this edition own SFF/pal1; never substitute air610 or existing actor poses.','Preserve conditional hit-lift/drag, short-hop helper690 cooldown and PlayerPush conditions in target runtime before claiming full source-equivalent mechanics.','Use actual buffered a input plus original hitcount/time route for 600->601; b->610 from600/601 also has the wider CMD movecontact route without CNS time/hitcount requirements.']}
 records.append(record)
compiler_files=['source_melee.py','build_body_pack.py','fighter_proportions.py','forms.py']
result={'schemaVersion':1,'kind':'sanji-source-normal-compilation','characters':records,'compilerSources':{str(COMPILER/f):sha(COMPILER/f) for f in compiler_files},'summary':{'characters':len(records),'moves':sum(len(c['moves']) for c in records),'rawTimelines':sum(len(c['timelines']) for c in records),'missingSprites':0,'poseFallbacks':0,'directFullMoveCompile600601Supported':False},'scope':'Produces only source AIR timelines and source_contacts HitDef compilation plus exact unsupported conditional controller evidence. No pack, viewer, game, animation or source-state file is modified.'}
OUT.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result['summary'],ensure_ascii=False));print(OUT)
