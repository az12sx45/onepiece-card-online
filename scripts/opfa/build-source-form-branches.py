"""Compile missing form followups from original CNS/AIR/SFF, without pose reuse."""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'source-normal-links'))
from render_source_timeline import render_source_timeline, file_proof
from build_body_pack import fields, sections, animation
from fighter_proportions import FITS, fit_box, units
from forms import hit_window
from source_melee import blocks, source_contacts


def main(source, original, output):
    output.mkdir(parents=True, exist_ok=False)
    result = {'schema': 1, 'fighters': [], 'limits': [
        'These branches are not a complete source character conversion.',
        'Guard-cancel-only effects, sound banks and helper cooldowns require separate coverage.'
    ]}
    for name, filename in [('Jabura', 'Jabura_InuInuMode.cns'), ('Sengoku', 'Sengoku_BuddaMode.cns')]:
        folder = source / 'chars' / name
        baseline = original / name / filename
        definition = fields((folder / (name + '.def')).read_text('latin1'))
        states = sections(baseline.read_text('latin1'), 'statedef')
        air_file = folder / definition['anim']
        air = sections(air_file.read_text('latin1'), 'begin action')
        fit = FITS[name]
        moves, timelines, patches, bindings = {}, {}, {}, []

        def move(number, label, kind='special'):
            text = states[number]
            header = fields(re.split(r'(?im)^\s*\[state\b', text, maxsplit=1)[0])
            action = int(header['anim'])
            frames = animation(air[action])
            key = 'form_source_' + str(number)
            timelines[key] = frames
            value = dict(name=label, anim=key, kind=kind,
                         stance={'S':'stand','C':'crouch','A':'air'}[header['type'].upper()],
                         durations=[f[4] for f in frames], hits=[], sfx='swingHeavy',
                         voyageStateId=key, voyageSourceState=number)
            moves[key] = value
            bindings.append(dict(slot=key, state=number, action=action, file=file_proof(baseline)))
            return key, value, frames

        if name == 'Jabura':
            key, value, frames = move(2310, '指槍・追擊')
            hit = next(c for c in blocks(states[2310]) if c['type'] == ['hitdef'])
            # The original uses the alternate spelling "movecontact!".
            assert hit['triggerall'] == ['movecontact!']
            hit = dict(hit, triggerall=['!movecontact'])
            value['hits'] = source_contacts(hit, frames, fit)
            value.update(voyageVelocity=[[0, 4]], voyageDrag=.75, voyageDragFrom=8)
            patches['form_specialN'] = {'voyageFreeInputs': {'lightA': [14, key]}}
            guide = [[value['name'], '人狼型態・指槍出手後，再按普攻追加；揮空也能接。']]
            form_mapping = {}
        else:
            key, value, frames = move(2500, '突進掌・衝擊波')
            hit = next(c for c in blocks(states[2500]) if c['type'] == ['hitdef'])
            definition_hit = {k:v[0] for k,v in hit.items() if v}
            assert definition_hit['ground.velocity'] == '-1,ifelse(hitcount >= 3,-6.5,0)'
            assert definition_hit['air.velocity'] == '-1,ifelse(hitcount >= 3,-4.5,-1.5)'
            assert definition_hit['pausetime'] == 'ifelse(hitcount >= 3,12,4),ifelse(hitcount >= 3,12,4)'
            definition_hit.update({'ground.velocity':'-1,0','pausetime':'4,4'})
            for first, stop in [(2,4),(4,6),(6,8),(8,len(frames))]:
                attack = hit_window(frames, definition_hit, first, stop)
                attack['box'] = fit_box(attack['box'], fit)
                attack['frameBoxes'] = [fit_box(b, fit) for b in attack['frameBoxes']]
                attack.update(voyageAirVelocity=[1,1.5], voyageAfterHits={
                    'atLeast':3, 'properties':{'hitstop':12, 'launch':[1,6.5], 'voyageAirVelocity':[1,4.5]}})
                value['hits'].append(attack)
            value['voyageCountHits'] = True
            follow_key, follow, follow_frames = move(2510, '突進掌・衝擊波・終掌')
            ctrl = next(c for c in blocks(states[2510]) if c['type'] == ['hitdef'])
            follow['hits'] = source_contacts(ctrl, follow_frames, fit)
            follow['voyageSteps'] = [[0,units(30,fit)]]
            value['voyageFreeInputs'] = {'heavy':[33,follow_key]}
            form_mapping = {'specialF': key}
            guide = [[follow['name'], '大佛型態・前＋招式，接著按重擊出終掌；揮空也能接。']]
        rendered = render_source_timeline(folder, definition, fit, timelines, output / (name.lower() + '.png'))
        result['fighters'].append(dict(id='opfa-' + name.lower(), moves=moves,
            patchMoves=patches, formMoves=form_mapping, guide=guide, atlas=rendered,
            bindings=bindings, air=file_proof(air_file)))
    (output / 'form-branches.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n', 'utf8')
    print(json.dumps({'fighters': len(result['fighters']), 'moves': sum(len(f['moves']) for f in result['fighters'])}))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path)
    p.add_argument('original', type=Path)
    p.add_argument('output', type=Path)
    a = p.parse_args()
    main(a.source, a.original, a.output)
