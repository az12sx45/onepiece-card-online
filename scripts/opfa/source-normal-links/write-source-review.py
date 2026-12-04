"""Create the requested source-versus-old-draft review without editing games."""
from pathlib import Path
import hashlib,json,re,sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from compile_source_normals import detailed_controllers,section_evidence,sections,fields,animation
ROOT=Path(r'D:\abap.ind\OPFA-easy-20261202\original\chars')
GAME=Path(r'D:\abap.ind\One Piece Fighting Adventure\One Piece Fighting Adventure\chars')
QA=Path(r'D:\Codex_QA\board-combo-reachability-20261203')
SOURCE_TREE=Path(r'D:\Codex_Release_Worktrees\board-combo-resume-20261204')
PROFILES={'opfa-luffy-v2':'Luffy_v2','opfa-luffy-eastblue':'Luffy_EastBlue',
 'opfa-sanji':'Sanji','opfa-sanji-eastblue':'Sanji_EastBlue','opfa-boahancock':'BoaHancock',
 'opfa-bartholomewkuma':'BartholomewKuma','opfa-ivankov':'Ivankov','opfa-eustasskid':'EustassKid',
 'opfa-akainu':'Akainu','opfa-doflamingo':'Doflamingo'}
STANDING=['opfa-luffy-v2','opfa-luffy-eastblue','opfa-sanji-eastblue','opfa-bartholomewkuma',
          'opfa-ivankov','opfa-boahancock','opfa-eustasskid','opfa-akainu','opfa-doflamingo']
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
hash_object=lambda x:hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def state(profile,number):
    for path in sorted((ROOT/profile).glob('*.cns')):
        try:evidence=section_evidence(path,number)
        except ValueError:continue
        controllers=detailed_controllers(path,number)
        return {'evidence':evidence,'controllers':controllers,'header':fields(re.split(r'(?im)^\s*\[state\b',sections(path.read_text('latin1'),'statedef')[number],maxsplit=1)[0])}

def routes(profile,number):
    source=state(profile,number)
    if not source:return []
    return [{'source':{'path':c['file'],'line':c['line']},'target':c['fields'].get('value'),
             'conditions':{k:v for k,v in c['fields'].items() if k.startswith('trigger')},
             'ctrl':c['fields'].get('ctrl')} for c in source['controllers']
            if c['type']=='changestate' and any(re.search(r'command\s*=\s*"[abc]"',v,re.I)
                for k,vs in c['fields'].items() if k.startswith('trigger') for v in vs)]

def source_move(profile,number):
    source=state(profile,number)
    if not source:return None
    definition=fields((ROOT/profile/(profile+'.def')).read_text('latin1'))
    airpath=GAME/profile/definition['anim'];airs=sections(airpath.read_text('latin1'),'begin action')
    number_anim=int(source['header']['anim']);timeline=animation(airs[number_anim])
    hitdefs=[{'path':c['file'],'line':c['line'],'fields':dict(c['fields'])} for c in source['controllers'] if c['type']=='hitdef']
    return {'source':source['evidence'],'stateHeader':source['header'],'air':{'path':str(airpath),'sha256':sha(airpath),
            'action':number_anim,'frameCount':len(timeline),'durations':[r[4] for r in timeline],
            'spriteRefs':[[r[0],r[1]] for r in timeline]},'hitDefs':hitdefs}

def target_move(move):
    if move is None:return None
    result={k:move[k] for k in ['name','anim','kind','stance','voyageSourceState','durations','voyageCancels','voyageFreeInputs','chain','cancelable'] if k in move}
    result['hits']=[{k:h[k] for k in ['frames','damage','hitstun','blockstun','push','launch'] if k in h} for h in move.get('hits',[])]
    result['animationFrameCount']=len(move.get('animation',{}).get('frames',[]))
    result['animationSha256']=hash_object(move.get('animation'))
    return result

def main():
    model=json.loads((QA/'review-runtime-model-20261204.json').read_text('utf-8'))
    before={r['id']:r for r in model['before']};after={r['id']:r for r in model['after']}
    standing=[]
    for cid in STANDING:
        profile=PROFILES[cid];rs=routes(profile,200);aa=next((r for r in rs if r['target']==['201']),None)
        original201=source_move(profile,201)
        actual=after[cid]['moves']['lightB']
        if not aa:verdict='FAIL_OLD_DRAFT_INVENTED_STANDING_A_REPEAT_NO_SOURCE_200_TO_201'
        elif cid=='opfa-sanji-eastblue':verdict='FAIL_OLD_DRAFT_CONTACT_GATE_AND_TICK_SOURCE_ALLOWS_WHIFF_FROM_TICK6'
        elif actual.get('voyageSourceState')!=201:verdict='FAIL_OLD_DRAFT_TARGET_MOVE_ANIMATION_NOT_SOURCE201'
        else:verdict='SOURCE201_TARGET_PRESENT_OLD_ROUTE_REQUIRES_GATE_CHECK'
        standing.append({'id':cid,'profile':profile,'verdict':verdict,'source200':source_move(profile,200),
          'allSource200ButtonRoutes':rs,'genuineARepeat':aa,'source201':original201,
          'oldDraftEntry':target_move(after[cid]['moves']['lightA']),
          'oldDraftFollowupLightB':target_move(actual),
          'baselineLightB':target_move(before[cid]['moves'].get('lightB')),
          'currentCorrection':'Exact source201 supplemental move/AIR/SFF installed by dedicated installer.' if aa else
            'No standing a repeat installed. Genuine original b/c cancels remain; no synthetic third a/ABC.'})
    air=[]
    for cid in ['opfa-luffy-v2','opfa-luffy-eastblue','opfa-sanji','opfa-sanji-eastblue']:
        profile=PROFILES[cid];numbers=[600,601,610]+([620,1050] if cid.startswith('opfa-luffy-') else [])
        air.append({'id':cid,'profile':profile,'wasOneOfOldThreeAirLinks':cid!='opfa-sanji-eastblue',
          'sourceMoves':{str(n):source_move(profile,n) for n in numbers},
          'sourceButtonRoutes':{str(n):routes(profile,n) for n in numbers},
          'oldDraftAirLight':target_move(after[cid]['moves']['airLight']),
          'oldDraftAerialLink':target_move(after[cid]['moves'].get('aerialLink')),
          'oldDraftAirHeavy':target_move(after[cid]['moves']['airHeavy']),
          'verdict':'OLD_DRAFT_TARGETED_REUSED_OR_GENERIC_ANIMATION_INSTEAD_OF_EACH_SOURCE_STATE',
          'currentCorrection':'Same-edition SFF/AIR source600/601/610 plus original short-hop variants; Luffy also620/1050. Exact physics data checked separately; native acceptance owned by root.'})
    changed=[]
    for cid,row in after.items():
        old=before[cid];changes=[key for key,move in row['moves'].items() if move!=old['moves'].get(key)]
        if changes:changed.append({'id':cid,'changedMoveKeys':changes})
    installers=json.loads((HERE/'installer-model-check.json').read_text('utf-8'))
    physics=json.loads((HERE/'source-physics-matrix.json').read_text('utf-8'))
    result={'schemaVersion':1,'date':'2026-12-04','status':'SOURCE_REVIEW_COMPLETE_IMPLEMENTATION_DATA_DELIVERED_NATIVE_QA_PENDING',
      'scope':{'readOnlySources':[str(ROOT),str(GAME)],'oldDraftTree':r'D:\Codex_Release_Worktrees\board-combo-reachability-20261203',
               'newIsolatedTree':str(SOURCE_TREE),'writesLimitedToDedicatedScriptsAndQA':True},
      'identity':{'pinnedCharactersSha256':model['charactersSha256'],'reviewedOldCombatLinksSha256':model['combatLinksSha256'],
                  'sourceSnapshot':str(QA/'review-runtime-model-20261204.json'),'sourceSnapshotSha256':sha(QA/'review-runtime-model-20261204.json')},
      'standingNine':standing,'additionalAlreadySourceBackedSanji':{'id':'opfa-sanji','source200':source_move('Sanji',200),
        'source201':source_move('Sanji',201),'sourceRoutes':routes('Sanji',200),
        'baselineFollowup':target_move(before['opfa-sanji']['moves']['contact_201']),
        'note':'Already had real201; no source third-a route. This installer recompiles own source and preserves original other normal cancels.'},
      'airThreePlusEastBlueSanji':air,'oldDraftChangedProfiles':changed,
      'oldDraftFormReview':{'status':'REMOVED_FROM_NEW_ISOLATED_TREE_BY_ROOT',
        'finding':'Old setStance/pose copied generic current slots and changed damage/durations or sliced unrelated animations. Those are not evidence of source Luffy Gear3, Sanji Diable Jambe, Jozu, Lucci or XDrake form state machines.',
        'sourceExamples':['Luffy Gear2 var(2)=1 uses2200/2201/2210/2215/2220..2223,2500..2520,2300..2330 rather than base lightA.',
                          'Luffy Gear3 source3502 branches depend on original form state/commands; a cloned lightC stance is insufficient.',
                          'Sanji transformed normals use2200/2210/2400/2410/2600/2610 rather than a renamed base201.',
                          'Jozu form change is original220→221 branch; a generic guard pose is insufficient.'],
        'previousExactSourceEvidence':r'D:\abap.ind\OPFA-easy-20261202\handoff\normal-chain-source-audit-20261203.json'},
      'currentDeliverables':{'installer':str(HERE/'install-source-normals.mjs'),'installerSha256':sha(HERE/'install-source-normals.mjs'),
        'modelStatus':installers['status'],'original53Unchanged':installers['original53Unchanged'],'physicsStatus':physics['status'],
        'physicsStates':len(physics['rows']),'physicsMatrix':str(HERE/'source-physics-matrix.json'),
        'descriptors':[{'json':str(p),'sha256':sha(p),'png':json.loads(p.read_text('utf-8'))['png']} for p in sorted(HERE.glob('*-normals.json'))],
        'sourceRenderer':str(HERE/'render_source_timeline.py'),'compilerVendorReceipt':str(HERE/'compiler-vendor-receipt.json')},
      'prioritizedSmallNextSteps':[
        {'priority':1,'task':'Remove five false standing a links; retain real b/c routes.','state':'DONE_IN_NEW_ISOLATED_APPROACH','profiles':['BartholomewKuma','Ivankov','EustassKid','Akainu','Doflamingo']},
        {'priority':2,'task':'Install genuine201 animations/hitboxes and original contact/whiff timing.','state':'DATA_AND_INSTALLER_DELIVERED_NATIVE_QA_PENDING','profiles':['Luffy_v2','Luffy_EastBlue','Sanji','Sanji_EastBlue','BoaHancock']},
        {'priority':3,'task':'Replace borrowed air chain with source600→601 and Luffy601→1050; preserve per-profile short-hop and source610/620 animations.','state':'DATA_AND_INSTALLER_DELIVERED_NATIVE_QA_PENDING'},
        {'priority':4,'task':'Wire Hancock201→202 on original down+forward+a,Movecontact=1,time>6; handle202 previous-state displacement.','state':'202_SOURCE_MOVE_AND_ATLAS_READY_NOT_WIRED','sourceRoute':next((r for r in routes('BoaHancock',201) if r['target']==['202']),None)},
        {'priority':5,'task':'Compile SanjiEastBlue direction-a207/217 after these first chains pass, using original AIR/SFF and CMD direction gates.','state':'SOURCE_ROUTE_AUDIT_NEXT_NOT_IMPLEMENTED'}],
      'limits':physics['limits']+['These reports do not state a release or physical iOS acceptance. Parent owns engine tests, pack/replay regression, registry integration and publication.','No full61 move completeness claim. The720 named-command index excludes many basic normal states and cannot prove all combos were ported.']}
    QA.mkdir(parents=True,exist_ok=True)
    target=QA/'review-source-20261204.json';target.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf-8')
    lines=['OPFA source → old draft / new isolated correction review (2026-12-04)',
           '9 standing additions: 4 have genuine200→201, 5 have no source201 route. Sanji full already had source201.',
           'Old target move animation/hits were examined in evaluated pinned roster; a chain entry alone did not count as completion.','']
    for row in standing:
        route=row['genuineARepeat'];where=(route['source']['path']+':'+str(route['source']['line'])) if route else 'NO original200→201'
        move=row['oldDraftFollowupLightB']
        lines.append(f"{row['profile']} | {row['verdict']} | {where} | old lightB anim={move['anim']}, sourceState={move.get('voyageSourceState')}, damage={[h.get('damage') for h in move['hits']]}")
        if route:lines.append('  original conditions: '+json.dumps(route['conditions'],ensure_ascii=False))
    lines+=['','Air source differences:','Luffy_v2 600→601 requires movecontact=1,time>5,a; LuffyEastBlue has time>5,a without contact.',
      'Both Luffy601→1050 require time>6,a without contact. Old aerialLink/airHeavy targets were not source601/1050.',
      'Both Sanji600→601 require hitcount>=1,time>7,a. b→610 also has wider original CMD movecontact alternatives.',
      'No universal third a or ABC chain was added.','',
      'Current: '+installers['status']+', '+physics['status']+f" ({len(physics['rows'])} states). Exact per-state source file/line, AIR action, sprite refs, damage and old target animation hashes are in JSON.",
      'New supplemental PNGs use own-edition SFF/ACT/AIR. No generic pose/animation borrowing. Original compiler17files vendored with equal SHA256.',
      'Compatibility: only already-shipped true cancelable flags on Luffy-v2/Sanji600/610 and short variants are retained; named special/super mapping remains incomplete.','',
      'Next small source-backed extension: Hancock201→202 directional-a route; source202 move/atlas exists but is intentionally not yet wired.',
      'Native engine/replay/collision/browser/iOS acceptance and release are not claimed by this static review.']
    (QA/'review-source-20261204.txt').write_text('\n'.join(lines)+'\n','utf-8')
    print(json.dumps({'json':str(target),'standing':len(standing),'genuineStanding201':sum(r['genuineARepeat'] is not None for r in standing),'airProfiles':len(air),'bytes':target.stat().st_size}))

if __name__=='__main__':main()
