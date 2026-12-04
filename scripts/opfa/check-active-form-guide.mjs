// Exercise the real viewer guide functions with a small DOM fixture. This is
// data/engine coverage, not a browser or physical-device acceptance test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as links from '../../public/board-fighting/combat-links.mjs';
const {combatMoveKey}=links;

const [pack,output]=process.argv.slice(2);
assert(pack&&output,'usage: node check-active-form-guide.mjs PACK OUTPUT.json');
const config=JSON.parse(fs.readFileSync(path.join(pack,'pack-config.json')));
const asset=name=>import(pathToFileURL(path.resolve(pack,'files',name)));
const {t:roster}=await asset(config.modules.characters);
const {r:create,l:tick}=await asset('assets/match-BXnBdzW3.js');
const sourcePath=fileURLToPath(new URL('../../public/board-fighting/bootstrap.js',import.meta.url));
const source=fs.readFileSync(sourcePath,'utf8');
const helperPath=fileURLToPath(new URL('../../public/board-fighting/combat-links.mjs',import.meta.url));
const digest=body=>createHash('sha256').update(body).digest('hex');

function row(){return {cells:[],append(cell){this.cells.push(cell);},insertCell(){const cell={textContent:''};this.cells.push(cell);return cell;}};}
function table(){return {rows:[],caption:null,replaceChildren(){this.rows=[];this.caption=null;},insertRow(){const r=row();this.rows.push(r);return r;},createTHead(){return this;},createTBody(){return this;},createCaption(){return this.caption={textContent:''};}};}
const guideRows=table(),quickGrid=table();
const guideDialog={hidden:true,querySelector(){return {textContent:'',innerHTML:'',focus(){}};}};
const sandbox={guideRows,quickGrid,guideDialog,...links,manifest:{fighters:roster},practiceRoster:roster,
 display:{},localized:s=>s,document:{createElement:()=>({textContent:''})},gridAvailable:false,
 releaseInputs(){},showGuidePage(){},radarMarkup(){return '';}};
vm.createContext(sandbox);
const inputs=source.slice(source.indexOf('  const moveInputs ='),source.indexOf('  const quickGrid ='));
const ground=source.slice(source.indexOf('  function showGroundInputs('),source.indexOf('  let guideScene,'));
const guide=source.slice(source.indexOf('  function openGuide('),source.indexOf('  guideButton.addEventListener('));
assert(inputs.includes('lightA')&&ground.includes('function showGroundInputs')&&guide.includes('function openGuide'),'guide source anchors');
vm.runInContext(inputs+'\nlet guideScene,previousPause,guideOpener;\n'+ground+'\n'+guide,sandbox,{filename:sourcePath});
function render(fighter,actor){
 guideDialog.hidden=true;
 sandbox.fighter=fighter;sandbox.actor=actor;
 vm.runInContext('openGuide(fighter,{focus(){}},{state:{fighters:[actor]},paused:false})',sandbox);
 return {caption:quickGrid.caption?.textContent,grid:quickGrid.rows.map(r=>r.cells.map(c=>c.textContent)),rows:guideRows.rows.map(r=>r.cells.map(c=>c.textContent))};
}
const findings=[],cases=[],formReplays=[];
function check(condition,message){if(!condition)findings.push(message);}
const ordinary=['lightA','lightB','lightC','lightFwd','lightBack','lightUp','heavy','heavyFwd','heavyBack','heavyUp','crouchLight','crouchHeavy','airLight','airHeavy','airSpecial','airSpecialU','airSpecialF','airSpecialD','specialN','specialF','specialB','specialD','specialU','specialUF','throw','throwBack','ultimate','ultimate2'];
function formReplay(fighter,side,slot,shortHop=false){
 const state=create(...(side?['luffy',fighter.id]:[fighter.id,'luffy']));while(state.phase==='intro')tick(state,[0,0]);
 state.training=true;state.fullMeter=true;const a=state.fighters[side],b=state.fighters[1-side],facing=side?-1:1;
 a.x=160*256;a.meter=200;a.health=b.health=30000;a.voyageForm=true;a.voyageShortHop=shortHop;
 const air=slot.startsWith('air');if(air){a.mode='air';a.y=45*256;a.vy=0;}
 const forward=side?4:8,back=side?8:4;
 const bits={lightA:16,heavy:32,specialN:64,specialF:forward|64,specialD:2|64,specialB:back|64,ultimate:2|256,team_call:forward|256,airLight:16,airHeavy:32,airSpecial:64}[slot];
 const expected=combatMoveKey(fighter,a,slot),events=[];
 for(let i=0;i<75;i++){
  b.x=a.x+facing*29*256;a.facing=facing;b.facing=-facing;
  if(air&&i<6){a.y=45*256;a.vy=0;}
  const keys=[0,0];keys[side]=i===5?bits:0;
  for(const e of tick(state,keys))if(e.type==='move'&&e.side===side)events.push({tick:i,slot:e.slot,move:a.move,anim:a.anim});
 }
 if(slot==='team_call')check(events.some(e=>e.slot==='team_call')!==!!fighter.voyageCrew?.baseOnly,fighter.id+' transformed team call disagrees with baseOnly');
 else check(events.some(e=>e.slot===slot&&e.anim===fighter.moves[expected]?.anim),fighter.id+' '+slot+' failed engine dispatch on side '+side+(shortHop?' short hop':''));
 return {id:fighter.id,side,slot,shortHop,expected,events,formAfter:!!a.voyageForm};
}
for(const id of ['opfa-sengoku','opfa-jabura','opfa-kaku']){
 const fighter=roster.find(f=>f.id===id);assert(fighter?.voyageForm,id+' form missing');
 for(const shortHop of [false,true]){
  const actor={voyageForm:true,voyageShortHop:shortHop};
  const rendered=render(fighter,actor),effective={...fighter.voyageForm.moves,...(shortHop?fighter.voyageForm.shortHopMoves:{})};
  for(const [slot,key] of Object.entries(effective))assert.equal(combatMoveKey(fighter,actor,slot),key,id+' '+slot);
  const missing=ordinary.filter(slot=>!effective[slot]);
  for(const slot of missing)assert.equal(combatMoveKey(fighter,actor,slot),undefined,id+' leaked base '+slot);
  check(rendered.caption?.includes(fighter.voyageForm.name),id+' current-form caption missing');
  for(const slot of ['lightA','heavy','specialN','specialF','specialD','specialB','airSpecial','ultimate']){
   const key=effective[slot];if(key)check(rendered.rows.some(([name])=>name===fighter.moves[key].name),id+' omitted '+slot);
  }
  for(const slot of ['throw','throwBack','ultimate2'])if(!effective[slot]&&fighter.moves[slot])check(!rendered.rows.some(([name])=>name===fighter.moves[slot].name),id+' advertises unavailable base '+slot);
  if(fighter.voyageCrew?.baseOnly)check(!rendered.rows.some(([name])=>name.startsWith(fighter.moves.team_call.name+'・搭檔 ')),id+' advertises base-only team call while transformed');
  for (const key of Object.values(effective)) {
   const move=fighter.moves[key];
   for (const [input,[tick,target]] of Object.entries(move.voyageFreeInputs||{})) {
    const next=fighter.moves[combatMoveKey(fighter,actor,target)];
    if (next && tick>0) check(rendered.rows.some(([name,command])=>name===next.name && command.includes(move.name+'出招滿 '+tick+' 幀再按')),id+' missing timed follow-up '+input);
   }
  }
  cases.push({id,shortHop,effective,missing,crewBaseOnly:!!fighter.voyageCrew?.baseOnly,rendered});
 }
 for(const side of [0,1])for(const slot of ['lightA','heavy','specialN','specialF','specialD','specialB','ultimate','team_call'])formReplays.push(formReplay(fighter,side,slot));
 for(const shortHop of [false,true])for(const slot of ['airLight','airHeavy','airSpecial'])formReplays.push(formReplay(fighter,0,slot,shortHop));
}
function gearReplay(){
 const state=create('opfa-luffy-v2','luffy');while(state.phase==='intro')tick(state,[0,0]);
 state.training=true;state.fullMeter=true;const a=state.fighters[0],b=state.fighters[1];
 a.x=160*256;a.voyageGearActive=true;a.voyageGearCharge=200;a.meter=200;a.health=b.health=30000;
 const events=[];let hits=0;
 for(let i=0;i<180;i++){b.x=a.x+29*256;a.facing=1;b.facing=-1;for(const e of tick(state,[i>=5&&(i-5)%10===0?16:0,0])){
  if(e.type==='move'&&e.side===0)events.push({tick:i,slot:e.slot,move:a.move});if(e.type==='hit'&&e.attacker===0)hits++;
 }}
 return {events,hits};
}
const luffy=roster.find(f=>f.id==='opfa-luffy-v2'),gearActor={voyageGearActive:true};
const gearRendered=render(luffy,gearActor),gearRun=gearReplay(),slots=new Set(gearRun.events.map(e=>e.slot));
check(gearRun.hits>0&&slots.has('jetJabFollow')&&slots.has('jetGatling'),'gear hit-confirm chain missing');
for(const [slot,counter] of [['lightB','普攻 ×2'],['lightC','普攻 ×3']]){
 const base=luffy.moves[slot];
 if(base&&!slots.has(slot))check(!gearRendered.rows.some(([name,input])=>name===base.name&&input===counter),'second gear advertises unreachable '+slot+' counter row');
}
cases.push({id:luffy.id,gear:true,effective:luffy.voyageGear.slots,rendered:gearRendered,replay:gearRun});
const report={kind:'active-form-guide-fixture-and-pure-engine',createdAt:new Date().toISOString(),source:{bootstrap:sourcePath,bootstrapSha256:digest(source),helper:helperPath,helperSha256:digest(fs.readFileSync(helperPath)),pack:config.pack,manifestSha256:config.manifestSha256},cases,formReplays,findings,limits:['No browser or physical iOS run','Only the three already-published forms and Luffy second gear; not all61 all-moves acceptance','Form dispatch cases start in the active form; they do not test the entrance timing','Uses current viewer source and specified on-disk pack; does not fetch public release']};
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({cases:cases.length,formReplays:formReplays.length,findings,output},null,2));
if(findings.length)process.exitCode=1;
