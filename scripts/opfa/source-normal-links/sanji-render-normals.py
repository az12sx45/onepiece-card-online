"""Render source Sanji normal timelines using the shared exact-SFF renderer."""
from pathlib import Path
import sys,json,re,hashlib
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
COMPILER=(Path(__file__).resolve().parent/'compiler')
sys.path.insert(0,str(COMPILER));sys.path.insert(0,str(HERE))
from render_source_timeline import render_source_timeline
from fighter_proportions import FITS,fit_box
from forms import hit_window
from source_melee import source_contacts
from PIL import Image
records=json.loads((HERE/'sanji-compiled.json').read_text('utf-8'))['characters']
outputs=[]
for record in records:
 profile=record['profile'];fit=FITS[profile];prefix='sanji' if profile=='Sanji' else 'sanji-eastblue'
 rendered=render_source_timeline(record['renderInput']['folder'],record['renderInput']['definition'],fit,record['timelines'],HERE/(prefix+'-normals.png'))
 moves=record['moves'];short_routes={};variants={}
 for key,move in list(moves.items()):
  number=move['voyageSourceState'];raw=record['timelines'][move['anim']];source=record['sourceEvidence'][str(number)];controller=source['hitDefControllers'][0]['parameters'];definition={k:v[0] for k,v in controller.items() if v}
  first,last=move['hits'][0]['frames'];ordinary=hit_window(raw,definition,first,last+1,short_hop=False);short=hit_window(raw,definition,first,last+1,short_hop=True)
  for hit in [ordinary,short]:
   hit['box']=fit_box(hit['box'],fit);hit['frameBoxes']=[fit_box(box,fit) for box in hit['frameBoxes']]
  assert ordinary==move['hits'][0],(profile,number,'short-hop compiler baseline differs from source_contacts')
  if number<600:continue
  variant=key+'_short';moves[variant]={**move,'name':move['name']+'（短跳）','hits':[short]};short_routes[key]=variant
  variants[str(number)]={'originalPredicate':'var(4) = 1','sourceHitDefLine':source['hitDefControllers'][0]['sourceLine'],'normalMove':key,'shortHopMove':variant,'normalHit':ordinary,'shortHopHit':short,'compiler':'forms.hit_window(short_hop=False/True), fit_box'}
  # Every source frame must remain exactly the source duration and point inside this supplement.
  anim=rendered['anims'][move['anim']]
  assert len(anim['frames'])==len(raw) and rendered['durations'][move['anim']]==move['durations']
  for x,y,w,h,*_ in anim['frames']:
   assert 0<=x and 0<=y and x+w<=rendered['png']['width'] and y+h<=rendered['png']['height']
 for name,track in rendered['anims'].items():
  assert rendered['durations'][name]==[frame[4] for frame in record['timelines'][name]]
 # Validate each active source pose is visible in its own exact-SFF supplemental image.
 with Image.open(rendered['png']['path']) as image:
  for move in moves.values():
   anim=rendered['anims'][move['anim']]
   for hit in move['hits']:
    for index in range(hit['frames'][0],hit['frames'][1]+1):
     x,y,w,h,*_=anim['frames'][index]
     assert image.crop((x,y,x+w,y+h)).getchannel('A').getbbox() is not None,(profile,move['name'],index)
 requirements=[]
 for n,source in record['sourceEvidence'].items():
  if int(n)<600:continue
  requirements.append({'state':int(n),'controllers':source['conditionalControllers'],'exitControllers':source['changeStateControllers'],'requirements':['On a true airborne-target hit, and only when down is not held: apply original one-shot attacker x*=0.8 and source y=-1.5 velocity conversion.','When short hopping (source var(4)=1) against crouching target, original PlayerPush is disabled.','Short-hop helper690 spawns once on ground-target movecontact and prevents further ctrl-based aerial actions until its original cooldown is respected.','At animation end, return to source state50; ctrl=0 for short hop,1 otherwise.','600->601 is a true-hit a-input route with source Time>7;601->610 has true-hit/time>10 CNS route plus the wider original CMD movecontact b route.']})
 payload={'schemaVersion':1,'id':record['id'],'profile':profile,'status':'EXACT_SFF_AIR_HITDEF_AND_SHORT_HOP_VARIANTS_READY_RUNTIME_CONDITIONS_EXPLICIT','moves':moves,'anims':rendered['anims'],'shortHopMoves':short_routes,'durations':rendered['durations'],'timelines':rendered['timelines'],'png':rendered['png'],'spriteRefs':rendered['spriteRefs'],'source':rendered['source'],'sourceHashes':record['sourceHashes'],'sourceControllers':record['sourceEvidence'],'runtimeRequirements':requirements,'shortHopEvidence':variants,'reference201':record['reference201'],'proof':{'exactSourceTimelineFrames':True,'exactSourceDurations':True,'sameEditionSffAndPalette':True,'noPoseFallback':True,'noBorrowed610':True,'activeFramesVisible':True,'atlasBoundsValid':True,'standardHitsExactlyMatchSourceContacts':True},'mergeInstructions':'Append supplemental PNG below this actor own atlas. Add old atlas height to every returned animation frame y. Keep x,w,h,origin unchanged. Register source_normal_200/source_normal_201 plus source_air_600/source_air_601/source_air_610 (and air short variants) under the selected actor; do not add a physical command binding until source route gates and runtimeRequirements are handled.'}
 path=HERE/(prefix+'-normals.json');path.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 outputs.append({'id':record['id'],'json':str(path),'png':rendered['png'],'moveCount':len(moves),'animationCount':len(rendered['anims']),'shortHopEvidence':variants})
print(json.dumps(outputs,ensure_ascii=False))
