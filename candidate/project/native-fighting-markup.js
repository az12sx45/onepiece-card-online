'use strict';
// Explicit native projection of authored fighting markup. Original closures,
// commands, disabled state and player datasets retain all game authority.
const {parse}=require('./native-research-markup');
let sequence=0;
const classHas=(node,key)=>(node?.attrs?.class||'').split(/\s+/).includes(key);
const descendants=node=>{const out=[];for(const child of node?.children||[])if(typeof child!=='string'){out.push(child,...descendants(child));}return out;};
const text=node=>typeof node==='string'?node:(node?.children||[]).map(text).join('');
const copy=node=>text(node).replace(/\s+/g,' ').trim();
const find=(node,key)=>descendants(node).find(child=>classHas(child,key));
exports.project=function(html,bridge){
 if(!/\bdata-fighting-action\s*=|class="fighting-tournament(?: |")|id="fighting(?:Recovery|Start)ReturnBtn"/.test(html))return null;
 const root=parse(html),nodes=descendants(root),buttons=nodes.filter(node=>node.tag==='button');
 if(nodes.some(node=>['input','select','textarea','iframe','video','canvas'].includes(node.tag)))throw Error('Fighting screen contains an unsupported native input');
 const serial=++sequence,actionsByNode=new Map();
 for(const [index,node]of buttons.entries()){
  const originalId=node.attrs.id||'',fallback=/^fighting(?:Recovery|Start)ReturnBtn$/.test(originalId);
  if(!fallback&&typeof node.attrs['data-fighting-action']!=='string')throw Error('Unsupported fighting modal control '+originalId);
  const key=fallback?originalId:'fighting-'+serial+'-'+index,dataset={};
  for(const [name,value]of Object.entries(node.attrs))if(name.startsWith('data-fighting-')||name==='data-player-id')dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
  const label=copy(node),control=bridge.control(key,dataset,label);control.disabled=Object.hasOwn(node.attrs,'disabled');
  const listen=control.addEventListener.bind(control);control.addEventListener=(type,fn)=>listen(type,(...args)=>{if(!control.disabled&&bridge.controls.get(key)===control)fn(...args);});
  actionsByNode.set(node,{key,label,disabled:control.disabled,action:dataset.fightingAction||'',playerId:dataset.playerId||''});
 }
 const seatNodes=nodes.filter(node=>node.tag==='article'&&Object.hasOwn(node.attrs,'data-fighting-draft-player'));
 const seatButtons=new Set(seatNodes.flatMap(node=>descendants(node).filter(child=>child.tag==='button')));
 const seats=seatNodes.map(node=>({
  playerId:node.attrs['data-fighting-draft-player'],locked:node.attrs['data-locked']==='true',
  captain:copy(find(node,'fighting-captain-name')),character:copy(find(node,'fighting-character-name')),
  characterTitle:copy((node.children||[]).find(child=>typeof child!=='string'&&child.tag==='p'&&!child.attrs.class)),
  purse:copy(find(node,'fighting-purse')),rerolls:copy(find(node,'fighting-reroll-count')),
  order:copy(find(node,'fighting-draft-order')),actions:descendants(node).filter(child=>child.tag==='button').map(child=>actionsByNode.get(child))
 }));
 const heading=nodes.find(node=>['h1','h2','h3'].includes(node.tag)),rules=find(root,'fighting-rules');
 const rows=container=>descendants(container).filter(node=>node.tag==='tr').map(row=>row.children.filter(child=>typeof child!=='string'&&['td','th'].includes(child.tag)).map(copy));
 const tables=nodes.filter(node=>node.tag==='table').map(node=>({kind:classHas(node,'fighting-rewards')?'rewards':'schedule',rows:rows(node)}));
 const current=find(root,'fighting-current');
 function body(node){if(typeof node==='string')return node;if(node===heading||node===rules||node===current||seatNodes.includes(node)||node.tag==='button'||node.tag==='table'||node.tag==='img')return '';const value=(node.children||[]).map(body).join('');return ['p','div','section','article','li','tr','h4','br'].includes(node.tag)?value+'\n':value;}
 function ruleCopy(node){if(typeof node==='string')return node;if(node.tag==='summary')return '';const value=(node.children||[]).map(ruleCopy).join('');return ['p','li','div','br'].includes(node.tag)?value+'\n':value;}
 const clean=value=>value.replace(/[\t ]+/g,' ').replace(/\n[ ]*/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
 const presentationNode=nodes.find(node=>Object.hasOwn(node.attrs||{},'data-fighting-presentation'));
 let presentation=null;
 if(presentationNode){
  const step=presentationNode.attrs['data-fighting-presentation'],eventId=presentationNode.attrs['data-fighting-event-id'],picture=find(presentationNode,'fighting-presentation-art'),art=picture?.attrs?.src||'';
  if(!['intro','category'].includes(step)||typeof eventId!=='string'||!eventId||eventId.length>240||!['images/board/events/foxy_pk_card_v1.png','images/board/events/foxy_pk_fighting_v1.png'].includes(art))throw Error('Invalid competition presentation contract');
  presentation={step,eventId,art,copy:clean(copy(find(presentationNode,'fighting-presentation-copy'))),unavailable:copy(find(presentationNode,'fighting-presentation-unavailable'))};
 }
 return {kind:'fighting-event',title:copy(heading)||'弗克西 PK 大賽',subtitle:'',current:copy(current),body:clean(body(root)),rules:clean(rules?ruleCopy(rules):''),hero:'images/board/events/foxy_pk_card_v1.png',presentation,seats,tables,sourceText:copy(root),actions:[...actionsByNode].filter(([node])=>!seatButtons.has(node)).map(([,action])=>action)};
};
