"""Give the middle and strong source buttons separate directional heavy inputs."""
from source_melee import neutral_inputs, compile_move


def install(name,command,states,air,fit,fields,animation,moves,poses,bindings,
            *, stage_pose=None, absent_helpers=()):
    # Inputs use the same joystick and heavy button on touch and keyboard.
    # The cardinal numbers are relative to the fighter's current facing.
    request={}
    rows={}
    geometry=fit if stage_pose else fit._replace(stage_height=fit.source_height)
    for button in ('b','c'):
        for stance,down,pose,direction in [('S',False,'heavy','4' if button=='b' else '6'),
                                          ('C',True,'crouchHeavy','1' if button=='b' else '3'),
                                          ('A',False,'airHeavy','4' if button=='b' else '6')]:
            key=('air' if stance=='A' else 'ground')+direction
            request[key]=(button,stance,down)
            rows[key]=(pose,button,stance,direction)
    # var(2) guards are evaluated again through the form-specific profile in
    # battle. A normal which spawns or requires an active helper stays gated.
    neutral=neutral_inputs(command,{'var(2)!=1','var(2)=0',*absent_helpers},buttons=request)
    found={}
    labels={'S':'立姿','C':'蹲姿','A':'躍起'}
    for key,target in neutral.items():
        pose,button,stance,direction=rows[key]
        current=bindings.get(pose,{})
        entry=current.get('state') if isinstance(current,dict) else current[0] if current else None
        if entry==target:continue
        # Preserve a same-input legacy move, including special forward attacks.
        if key=='ground6' and 'heavyFwd' in moves:
            if 'ground4' in found or 'heavyBack' in moves:continue
            key='ground4'
        if key=='ground4' and 'heavyBack' in moves:continue
        slot=next((slot for slot,desc in bindings.items() if isinstance(desc,dict) and desc.get('state')==target and
                  not desc.get('form') and slot in moves and moves[slot].get('kind')=='normal' and
                  moves[slot].get('stance')=={'S':'stand','C':'crouch','A':'air'}[stance]),None)
        if not slot:
            attack=compile_move(states.get(target,''),air,geometry,fields,animation)
            if not attack:continue
            number,frames,move=attack
            slot='strength_'+str(target)
            pose_name=labels[stance]+('中攻擊' if button=='b' else '強攻擊')
            if stage_pose:
                if pose not in moves:continue
                visual=stage_pose(number,frames,pose)
            else:
                visual=slot
                poses[slot]=frames
            moves[slot]=dict(move,anim=visual,name=pose_name,voyageSourceState=target)
            bindings[slot]=dict(state=target,action=number)
        if stance=='A':
            # Dedicated names share airHeavy's one-use-per-jump lock.
            alias='airStrengthBack' if key=='air4' else 'airStrengthForward'
            moves[alias]=dict(moves[slot])
            bindings[alias]=dict(state=target,action=bindings[slot]['action'])
            slot=alias
        found[key]=slot
    return found
