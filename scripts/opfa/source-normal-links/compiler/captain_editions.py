"""Source-state moves for the Haki and string-puppet editions."""
import re
from east_blue import state_hits
from source_melee import blocks
from surge_and_sword import body_sequence, follow

CAPTAINS={'Shanks':('shanks','傑克','紅髮・霸氣纏繞'),
          'Doflamingo':('doflamingo','多佛朗明哥','天夜叉・線分身')}


def install(name,actor,clip,folder,definition,fit,fields,sections,animation):
    moves=actor['moves']
    anims=actor['manifest']['anims']
    poses={k:m['anim'] for k,m in moves.items()}
    states={}
    for key in ('cns','st1','st2'):
        states.update(sections((folder/definition[key]).read_text('latin1'),'statedef'))
    air=sections((folder/definition['anim']).read_text('latin1'),'begin action')
    compiled={}
    def add(slot,n,pose,title,kind='normal',*,action=None,**opts):
        data=states[n]
        h=fields(re.split(r'(?im)^\s*\[state\b',data,maxsplit=1)[0])
        num=action if action is not None else int(h['anim'])
        frames=animation(air[num])
        key,track=body_sequence(actor,clip,{num:frames},num,poses[pose],fit)
        # State 1840 is an independently timed Haki helper. Split hit
        # definitions by its actual state without treating it as extra hits.
        hits=[]
        if name=='Shanks' and 'var(14)' in data.lower():
            for active in (False,True):
                def condition(c):
                    test=f'var(14) = {int(active)}'
                    flags=[v for v in c['triggerall'] if 'var(14)' in v]
                    if flags and flags!=[test]:
                        c['type']=['null']
                    c['triggerall']=[v for v in c['triggerall'] if v not in flags]
                group=state_hits(data,frames,fit,condition)
                for hit in group:
                    hit['voyageNeedsHaki']=active
                hits.extend(group)
        else:
            hits=state_hits(data,frames,fit)
        move=dict(anim=key,name=title,kind=kind,stance={'S':'stand','C':'crouch','A':'air'}[h['type'].upper()],
                  sfx='swingHeavy',hits=hits,durations=[max(1,f[4]) for f in frames],voyageSourceState=n,**opts)
        moves[slot]=move
        compiled[slot]=dict(state=n,action=num)
        return move

    for slot,n in [('lightA',200),('crouchLight',205),('heavy',210),('crouchHeavy',215),('airLight',600),('airHeavy',610)]:
        add(slot,n,slot,moves[slot]['name'])
    if name=='Shanks':
        add('lightB',201,'lightB','劍柄追擊')
        stance=add('specialB',1800,'specialB','霸氣纏繞','special',voyageHakiAt=16)
        add('hakiWave',225,'specialD','纏繞霸氣・橫掃','special',
            voyageHakiConsume=24,voyageJumpTargetAir=True,voyageJumpConfirm=[30,100])
        moves['specialD']['voyageWhileHaki']='hakiWave'
        moves['lightA']['voyageCancels']=[follow('lightA','lightB',6),follow('heavy','heavy',6),follow('crouchHeavy','crouchHeavy',6)]
        stance['voyageFreeCancel']={'tick':17,'slots':['heavy','crouchHeavy','crouchLight','lightA','specialD']}
        actor['voyageGuide']=[['霸氣纏繞','後＋招式。在第 16 幀完成纏繞，普通斬擊破壞力提高，維持最多 400 幀。'],
                              ['纏繞霸氣・橫掃','纏繞時下＋招式。橫掃時消耗纏繞，可在將對手擊飛後跳躍追擊。']]
        return compiled
    moves['lightA']['voyageVelocity']=[[6,2]]
    for slot,n,pose,title in [('specialN',1300,'heavyFwd','佛朗明哥踩踏'),('stompTwo',1310,'lightB','踩踏・連踢'),
                              ('stompThree',1320,'heavyBack','踩踏・上踢')]:
        add(slot,n,pose,title,'special')
    moves['specialN'].update(voyageVelocity=[[14,8]],voyageCancels=[follow('heavy','stompTwo',16)])
    moves['stompTwo'].update(voyageEdgeFirstSpeed=[30,5],voyageCancels=[follow('heavy','stompThree',22)])
    moves['stompThree']['voyageEdgeFirstSpeed']=[30,5]
    # Down + ultimate costs one source power bar (out of three).
    cast=add('blackKnight',3100,'ultimate2','影騎線・黑騎士','special',cost=67,
             voyagePuppetCast=15,voyageNext=dict(tick=80,slot='stringRecovery'))
    cast['durations'][-1]+=max(0,82-sum(cast['durations']))
    moves['stringRecovery']=dict(name='收線',kind='normal',stance='stand',anim='idle',hits=[],durations=[1])
    actor['voyageUltimateInputs']={'2':'blackKnight'}
    actor['voyagePuppets']={}
    for helper,pose in [(3110,'dash'),(3111,'lightB'),(3112,'heavy'),(3114,'airLight'),(3115,'airHeavy'),(3116,'heavyBack')]:
        data=states[helper]
        frames=animation(air[helper])
        key,_=body_sequence(actor,clip,{helper:frames},helper,poses.get(pose,pose),fit)
        def quota(c):
            if c['triggerall']==['hitcount < 4']:c['triggerall']=[]
        hits=state_hits(data,frames,fit,quota)
        rules=list(blocks(data))
        velocities=[]
        for rule in rules:
            if rule['type']!=['velset']:continue
            match=re.fullmatch(r'time = (\d+)',rule['trigger1'][0])
            if match:velocities.append([int(match[1]),float(rule['x'][0]),-float(rule.get('y',['0'])[0])])
            elif rule['trigger1']!=['time = [0,11]'] or rule['x']!=['0']:raise ValueError(rule)
        drag=next((float(c['x'][0]) for c in rules if c['type']==['velmul']),1)
        gravity=next((float(c['y'][0]) for c in rules if c['type']==['veladd']),0)
        actor['voyagePuppets'][str(helper)]=dict(anim=key,durations=[max(1,f[4]) for f in frames],
              hits=hits,velocities=velocities,drag=drag,gravity=gravity)
    for slot,n,tick,behind,ground in [('lightA',3111,8,100,True),('crouchLight',3111,13,100,True),
            ('heavy',3112,13,100,True),('airLight',3114,13,100,False),('airHeavy',3115,11,100,True),
            ('stompThree',3116,27,50,True)]:
        moves[slot]['voyagePuppetCall']=dict(id=n,tick=tick,behind=behind,ground=ground)
    actor['voyageGuide']=[['佛朗明哥踩踏','按招式突進，命中或被擋後接重擊，再接一次重擊踢飛對手。'],
                          ['影騎線・黑騎士','下＋必殺消耗 67 氣力。分身先突襲，接著可用輕、重擊呼叫分身夾擊。']]
    return compiled
