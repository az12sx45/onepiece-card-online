// Coordinates and launch speeds use Voyage's native world units. Projectiles use the
// normal rollback-safe projectile system and share collision data with both players.
const shotPlans = {
  fleet:       {offset:[0,67],speed:1.7,speedY:-2.7,gravity:.09,atFoe:{frame:2,min:30,max:128},again:[4,6],damage:57,box:[-9,-9,18,18]},
  airblade:    {offset:[17,33],speed:5.1,again:[5],damage:78,box:[-10,-17,20,34]},
  bloom:       {offset:[0,25],speed:0,atFoe:{frame:2,min:24,max:88},life:27,damage:138,box:[-17,-23,34,48]},
  aircannon:   {offset:[24,29],speed:6.6,damage:152,box:[-19,-16,38,32]},
  bomb:        {offset:[20,33],speed:3.8,speedY:1.5,gravity:.14,damage:146,box:[-13,-13,26,26]},
  cannonballs: {offset:[17,43],speed:3.1,speedY:.4,gravity:.11,again:[4,6],damage:54,box:[-8,-8,16,16]},
  ghost:       {offset:[18,32],speed:2.35,life:90,damage:133,box:[-20,-18,40,36]},
  wax:         {offset:[0,22],speed:0,atFoe:{frame:2,min:20,max:82},life:28,damage:140,box:[-17,-22,34,46]},
  crossfire:   {offset:[19,28],speed:4.9,damage:149,box:[-17,-19,34,38]},
  comet:       {offset:[17,28],speed:6.8,damage:147,box:[-16,-8,32,16]},
  thunder:     {offset:[0,56],speed:0,speedY:-1.8,atFoe:{frame:2,min:28,max:133},life:39,damage:196,box:[-23,-23,46,46]}
};
function makeSignature(fighter,design,form) {
  const {moves,manifest}=fighter;
  const selected=slot=>moves[form?.moves[slot] || slot];
  const frames=slot=>manifest.anims[selected(slot)?.anim || form?.animations?.[slot] || slot]?.frames;
  const pose=frames(design.pose),secondary=frames('heavy'),rest=frames('idle');
  if(!pose?.length || !secondary?.length || !rest?.length)throw Error('Missing finisher poses: '+fighter.id);
  const key=form?'form_signatureFinish':'ultimate';
  if(moves[key] || manifest.anims[key])throw Error('Occupied finisher: '+fighter.id+' '+key);
  const pick=(seq,fraction)=>seq[Math.round((seq.length-1)*fraction)];
  manifest.anims[key]={fps:60,loop:false,frames:[pick(rest,.2),pick(pose,.15),pick(pose,.38),pick(pose,.61),
    pick(secondary,.68),pick(pose,.82),pick(secondary,.87),pick(pose,1)]};
  const high=form?.body?.height || fighter.height;
  const impact={signatureMotif:design.motif,guard:'mid',hitstun:23,blockstun:13,push:8,hitstop:7,spark:'heavy'};
  const finisher={name:design.name,kind:'ultimate',stance:'stand',cost:design.cost,anim:key,
    signatureMotif:design.motif,superFreeze:design.cost===200?32:24,durations:design.durations,
    sfx:selected(design.pose)?.sfx || 'swingHeavy',hits:design.strikes.map(([frame,damage],index,all)=>{
      const last=index===all.length-1;
      const width=design.reach,wrap=design.motif==='urchin'?Math.round(width*.45):0;
      return {...impact,frames:[frame,frame],box:[-wrap,0,width+wrap,Math.round(high*(design.lift?1.08:.89))],
        damage,push:last?11:1.2,hitstop:last?8:3,...(last&&design.lift?{launch:[2,2.7+design.lift],knockdown:true}:{})};
    })};
  if(design.step)finisher.motion=[[1,design.step,0],[design.motif==='fencer'?5:4,0,0]];
  if(['diamond','elbow','hammer'].includes(design.motif))finisher.armor=[1,3];
  const plan=shotPlans[design.motif];
  if(plan){
    const {damage,box,...flight}=plan;
    finisher.projectile={signatureMotif:design.motif,atFrame:2,anim:key,fps:18,life:64,speedY:0,gravity:0,hits:1,...flight,box,
      hit:{...impact,damage,...(design.lift?{launch:[1.6,3+design.lift],knockdown:true}:{})}};
    if(design.motif==='cannonballs'||design.motif==='fleet'||design.motif==='airblade'){
      // Variant definitions are complete because the renderer resolves each shot separately.
      const variations={};
      for(const [i,frame] of flight.again.entries())variations[frame]={...finisher.projectile,
        speed:flight.speed+(i+1)*.45,offset:[flight.offset[0],flight.offset[1]+(i+1)*4]};
      finisher.projectile.variants=variations;
    }
  }
  moves[key]=finisher;
  if(form)form.moves.ultimate=key;
}
export function installSignatureFinishers(roster,designs){
  const missing=roster.filter(c=>c.id.startsWith('opfa-')&&!c.moves.ultimate&&!c.moves.ultimate2);
  if(missing.length!==designs.length || new Set(designs.map(d=>d.id)).size!==missing.length)
    throw Error('Finisher roster differs from the published baseline');
  for(const fighter of missing){
    const design=designs.find(row=>row.id===fighter.id);
    if(!design || fighter.voyageUltimateInputs?.[2])throw Error('Direction occupied or missing design: '+fighter.id);
    makeSignature(fighter,design,null);
    if(fighter.voyageForm)makeSignature(fighter,design,fighter.voyageForm);
    fighter.voyageUltimateInputs={...fighter.voyageUltimateInputs,2:'ultimate'};
    fighter.voyageSignature={name:design.name,description:design.description,cost:design.cost};
  }
}
