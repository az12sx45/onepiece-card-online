'use strict';
const {Callable,FileAccess,Time}=require('godot');
const original=require('./original-core'),refs=require('./native-scene-refs');
const {NativeMapScene}=require('./native-map-scene'),{NativeBattleScene}=require('./native-battle-scene'),{NativeModalBridge}=require('./native-modal-bridge');
// Product composition: state is initialized by the original startup and server.
// No QA snapshot, default player or fixture room is accepted here.
exports.create=function({context,application,search,fetch,navigate,controlsChanged=()=>{}}){
 if(!context.active()||typeof fetch!=='function'||typeof navigate!=='function')throw Error('Verified native game entry required');
 const query=new context.host.URLSearchParams(search),room=query.get('room');
 if(!room||!['1'].includes(query.get('online')||query.get('lan')))throw Error('Original online game route required');
 context.shared.getLobby(room);
 const scope=require('./native-runtime-scope').create(context.host.window,search,navigate,'/board_game.html',application),window=scope.window;
 // Enable the source's two phone-only Aokiji authority reconciliation guards.
 // This flag does not install CSS or replace any story/rule implementation.
 window.__TABLETOP_PHONE_DIALOG__=true;
 const musicTransport=require('./native-html-audio').create(application.get('music_audio'));
 window.Audio=musicTransport.Audio;window.localStorage=context.host.localStorage;window.performance={now:()=>Time.get_ticks_msec()};
 window.getComputedStyle=node=>{if(node?.nativeComputedStyle)return node.nativeComputedStyle;throw Error('Native style query requires a mounted control');};
 const music=require('./original-bgm').install(window);
 const seaSplash=require('./native-sea-splash').create(application.get('sea_splash'),window);
 const rawSound=require('./native-board-audio').create({node:application.get('ui_sound'),window});
 let nativeCuePlayer=null,nativeCueKinds=new Set(),soundClosed=false;
 const sfxApi={...rawSound.api,playCue:(kind,options={})=>nativeCuePlayer?nativeCuePlayer(kind,options):rawSound.api.playCue(kind,options)};
 const sound={api:sfxApi,control(value){
  if(soundClosed||value.disabled)return;
  const attributes={'data-board-sfx':value.cue,'aria-label':value.label||''};
  const control={id:value.id||'',textContent:value.text||'',value:'',closest:()=>value.cue?control:null,getAttribute:key=>attributes[key]??null,matches:()=>!!value.select};
  sfxApi.unlock();const cue=nativeCueKinds.has(value.cue)?value.cue:require('./original-board-audio').cueFor(control);if(cue)sfxApi.playCue(cue);
 },dispose(){if(soundClosed)return;soundClosed=true;rawSound.dispose();}};
 window.BoardAudio=sfxApi;
 let core,controller,draftAuthority,disposed=false,queued=false,mapQueued=false,lastControls='',started=false,starting=false,battleMusicHold=null,katakuriFocus=null;
 const listeners=[],realSocket=context.host.entrySession.socket,connections=[];
 const snapshotWire=require('./native-json-snapshot-wire').create();
 const joinRecovery=require('./native-join-recovery').create({socket:realSocket,setTimer:window.setTimeout,clearTimer:window.clearTimeout,now:()=>Time.get_ticks_msec(),onExhausted:result=>{if(!disposed)core.functions.showBoardCampaignInitialLoadFailure(result.error);}});
 const socket=new Proxy(realSocket,{get(target,key){
  if(key==='connected')return !disposed&&target.connected;
  if(key==='on')return (event,fn)=>{const wrapped=(...args)=>{if(!disposed)scope.measure('socket:'+event,()=>fn(...args));};listeners.push({event,fn,wrapped});target.on(event,wrapped);return socket;};
  if(key==='off')return (event,fn)=>{for(let i=listeners.length-1;i>=0;i--){const item=listeners[i];if(item.event===event&&item.fn===fn){target.off(event,item.wrapped);listeners.splice(i,1);}}return socket;};
  if(key==='emit')return (event,...args)=>{if(disposed)return false;return scope.measure('socket-send:'+event,()=>{const guarded=args.map(arg=>typeof arg==='function'?(...reply)=>{if(!disposed)arg(...reply);}:arg);if(event==='BOARD_JOIN_GAME'&&typeof guarded[1]==='function')return joinRecovery.emit(guarded[0],guarded[1]);return snapshotWire.emit(target,event,...guarded);});};
  const value=target[key];return typeof value==='function'?value.bind(target):value;
 }});
 window.io=()=>socket;
 const mapAudio={bgm:music,sfx:sound.api};
 function audioSettings(){
  return Object.fromEntries(Object.entries(mapAudio).map(([key,api])=>{
   const {enabled,volume}=api.status();
   return [key,{enabled,volume:Math.round(volume*100)}];
  }));
 }
 function applyAudioSetting(key,value){
  if(key==='audio:sample'){
   sound.api.unlock();sound.api.playCue('reward');return;
  }
  const [,channel,setting]=key.split(':');
  if(!Object.hasOwn(mapAudio,channel))return;
  const api=mapAudio[channel];
  if(setting==='enabled')api.setEnabled(value==='true');
  if(setting==='volume'){
   const level=Number(value);
   if(Number.isFinite(level))api.setVolume(Math.max(0,Math.min(100,level))/100);
  }
  window.__boardSfxBus?.refresh?.();nativeSfx.refresh();
  publishControls();
 }
 function publishControls(){if(disposed||queued)return;queued=true;window.setTimeout(()=>{queued=false;const model={...controls.project(),audio:audioSettings(),available:started&&map.canShowCommands()&&!core.presentation.mapPresentationLocked()},json=JSON.stringify(model);if(json!==lastControls){lastControls=json;application.get('game_tools').call('apply_json',json);controlsChanged(model);}},0);}
 // Like the source phone presenter, reconcile after the synchronous source
 // action finishes. closeModal may immediately open another full-screen page.
 function scheduleMapControls(){if(disposed||mapQueued)return;mapQueued=true;window.requestAnimationFrame(()=>{mapQueued=false;if(!started||disposed)return;controller.sync();publishControls();});}
 const controls=require('./native-game-controls').create(publishControls,{openAdventureGallery,canOpenAdventureGallery}),map=new NativeMapScene(application),modal=new NativeModalBridge(application,{navigate});
 // Original CPU story progression queries the same nodes as human touch.
 // Bind only this live story instance; delayed/stale nodes are never clickable.
 const storyPorts=new WeakSet();
 function bindNativeStoryControls(){
  const story=modal.story;if(!story||storyPorts.has(story))return;storyPorts.add(story);
  const sourceStoryQuery=story.query.bind(story);
  story.query=selector=>{
   if(selector!=='.final-ending-btn.primary:not(:disabled)')return sourceStoryQuery(selector);
   if(disposed||story.disposed||modal.story!==story)return [];
   const matches=[];
   for(const button of story.dialogue.innerHTML.matchAll(/<button\b([^>]*)>/g)){
    const classes=button[1].match(/\bclass=["']([^"']*)["']/)?.[1].split(/\s+/)||[];
    if(!classes.includes('final-ending-btn')||!classes.includes('primary'))continue;
    const key=button[1].match(/\bid=["']([^"']*)["']/)?.[1],node=story.nodes.get(key);
    if(node&&!node.disabled&&!node.hidden&&node.nativeComputedStyle?.display==='block')matches.push(node);
   }
   return matches;
  };
  const sourceNode=story.node.bind(story);
  function adapt(node,key){
   const current=()=>!disposed&&!story.disposed&&modal.story===story&&story.nodes.get(key)===node;
   const geometry=()=>current()?JSON.parse(application.call('story_node_state_json',key)):{visible:false,rect:{x:0,y:0,width:0,height:0}};
   node.getBoundingClientRect=()=>geometry().rect;
   Object.defineProperty(node,'nativeComputedStyle',{get:()=>({display:geometry().visible?'block':'none',visibility:'visible',pointerEvents:'auto'})});
   node.click=()=>{if(current()&&!node.disabled&&!node.hidden&&geometry().visible)story.handle(key);};
   if(node===story.screen){const sourceQuery=node.querySelector.bind(node);node.querySelector=selector=>selector==='.final-ending-dialogue'?story.dialogue:sourceQuery(selector);}
   return node;
  }
  story.node=id=>{const found=story.nodes.get(id);return found||adapt(sourceNode(id),id);};
  for(const [key,node]of story.nodes)adapt(node,key);
 }
 const adventure=require('./native-adventure-gallery'),gallerySurface=application.get('adventure_gallery');
 let galleryCollection,mergeGalleryVoyage;
 function canOpenAdventureGallery(){
  return started&&!disposed&&context.active()&&!!core.state.gameState&&!core.functions.isGameActionLocked();
 }
 function galleryJson(){
  const {unlocked,syncStatus}=galleryCollection.snapshot();
  return JSON.stringify(adventure.project(window.BoardAdventureArt,unlocked,syncStatus));
 }
 function openAdventureGallery(){
  if(!canOpenAdventureGallery()||!map.canShowCommands()||core.presentation.mapPresentationLocked())return false;
  mergeGalleryVoyage(core);
  application.call('show_adventure_gallery',galleryJson());
  galleryCollection.sync(true);
  return true;
 }
 const battleNode=application.get_node('Battle');
 battleNode.get('timeline').get('audio').set('muted',false);
 const battle=new NativeBattleScene(battleNode,{closeModal:()=>modal.clear(),log(){},map(){map.refresh(core.presentation.mapProjection());scheduleMapControls();return true;},ships(){const complete=map.refreshShips(core.presentation.shipProjection());scheduleMapControls();return complete;}});
 // The original first-phase judge starts its clock before creating the target.
 // Native painting must use that same clock, including a delayed first frame.
 const lineageClockBridges=new WeakSet();
 function bindNativeLineageClock(){
  const bridge=battle.lineage;
  if(!bridge||lineageClockBridges.has(bridge))return;
  lineageClockBridges.add(bridge);
  const clock=bridge.scope.window.performance,originalNow=clock.now,originalSchedule=bridge.schedule,originalRefresh=bridge.refresh,originalDispose=bridge.dispose;
  let sourceNow=null,targetUid='',scope=bridge.pendingView?.battle?.lineageExtraction?.scopeKey||'',released=false;
  const clear=()=>{targetUid='';bridge.view.call('set_phase_one_source_time','',0);};
  clock.now=function(...args){const value=originalNow.apply(this,args);sourceNow=value;return value;};
  bridge.schedule=function(...args){
   if(!released){
    const node=bridge.tree.document.querySelector('.lineage-osu-target');
    const active=bridge.api?.state.mode==='phase1-playing'&&node&&!node.classList.contains('is-start')&&!node.classList.contains('lineage-target-preview');
    if(!active){if(targetUid)clear();}
    else if(node.uid!==targetUid&&sourceNow!==null){
     targetUid=node.uid;
     bridge.view.call('set_phase_one_source_time',targetUid,sourceNow/1000);
    }
   }
   return originalSchedule.apply(this,args);
  };
  bridge.dispose=function(...args){
   if(!released){released=true;clock.now=originalNow;bridge.schedule=originalSchedule;bridge.refresh=originalRefresh;clear();}
   return originalDispose.apply(this,args);
  };
  bridge.refresh=function(view,...args){
   const nextScope=view?.battle?.lineageExtraction?.scopeKey||'';
   if(!nextScope||nextScope!==scope){scope=nextScope;sourceNow=null;if(targetUid)clear();}
   return originalRefresh.call(this,view,...args);
  };
 }
 const updateForLineageClock=battle.update.bind(battle);
 battle.update=function(...args){const result=updateForLineageClock(...args);bindNativeLineageClock();return result;};
 const presentationStorage=require('./native-presentation-storage').create(context.host.localStorage);
 window.localStorage=presentationStorage.storage;
 const host={...context.host,localStorage:presentationStorage.storage,window,fetch,measure:scope.measure,captureJsonSnapshot:snapshotWire.capture,initData:{profile:context.profile,lobby:context.shared.getLobby(room)}};
 const crewLevelUpHud=application.get('crew_level_up_hud');
 host.showCrewLevelUps=entries=>{if(!disposed)crewLevelUpHud.call('enqueue_json',JSON.stringify(entries));};
 host.clearCrewLevelUps=()=>crewLevelUpHud.call('clear');
 host.refs=refs.create({extraControls:controls.nodes,clearModal:()=>modal.clear(),controlsChanged:publishControls,renderModalMarkup:(name,html)=>{modal.render(name,html);bindNativeStoryControls();draftAuthority?.capture();},queryModalControls:selector=>modal.query(selector)});
 const remoteControl=require('./native-remote-ui-control');
 host.refs.turnTransitionBanner=remoteControl.create(battleNode.get('timeline').get('turn_banner'));
 const overlayRegistry=new Map([['battlePageOverlay',{classList:{contains:key=>key==='closing'?battle.closing:key==='open'?battleNode.call('is_visible'):key==='ready'?battle.ready():false}}],['battlePageFrame',{dataset:{loaded:true}}]]);
 map.overlayBlocked=()=>[...overlayRegistry.entries()].some(([id,overlay])=>id.endsWith('PageOverlay')&&(overlay.opening||overlay.classList?.contains?.('open')||overlay.classList?.contains?.('closing')));
 const itemReveal=require('./native-item-reveal-bridge').bind(host.refs,overlayRegistry,application.get('item_reveal_hud'));
 const evolution=require('./native-evolution-bridge').bind(host.refs,application.get('evolution_hud'));
 host.document=refs.createOverlayLookup(overlayRegistry,modal.controls,selector=>modal.query(selector));
 const seaTrain=require('./native-sea-train-bridge').bind(host.refs,host.document,application.get('sea_train_layer'));host.document=seaTrain.document;
 const trainDocument=host.document,trainBoard=host.refs.boardGameMap;
 const finalRoute=require('./native-final-route-bridge').bind(host,application,()=>core);
 const kuma=require('./native-kuma-bridge').bind(host,application,()=>core);
 const york=require('./native-york-platform').bind(host,application,()=>core,overlayRegistry);const egghead=require('./native-egghead-bridge').bind(host,application,overlayRegistry);
 // Each map presenter owns its authored nodes. Later presenters wrap the same
 // document/map; retain the train owner instead of sending its div and ship
 // classes through the final-route/Kuma contracts.
 // Each source-owned map effect keeps its own nodes. Extend the existing
 // composition for the authored Imu descent without replacing final-route,
 // train, Kuma or postgame presenters and without changing rule state.
 const descentPresenter=(()=>{
  const images=['final_gate_map_portal.png','final_gate_shadow_pillars.png','final_gate_black_mist_02.png','final_gate_black_mist_03.png','final_gate_haki_lightning_01.png','final_gate_haki_lightning_02.png','final_gate_haki_lightning_03.png','final_gate_map_imu.png'].map(n=>'images/board/final_island/'+n);
  const owned=new WeakSet();let active=null,serial=0,closed=false;
  const publish=node=>{if(closed||active!==node)return;application.call('apply_final_gate_descent_json',JSON.stringify({token:node.token,classes:node.className,style:node.values,images:node.images}));};
  const create=()=>{
   const classes=new Set(),node={token:++serial,values:{},images:[],offsetWidth:1};owned.add(node);
   Object.defineProperty(node,'className',{get:()=>[...classes].join(' '),set:value=>{const tokens=String(value).split(/\s+/).filter(Boolean);if(tokens.some(c=>!['final-gate-map-descent','is-waiting','is-arrival','is-ending'].includes(c)))throw Error('Unsupported Imu map class '+value);classes.clear();tokens.forEach(c=>classes.add(c));publish(node);}});
   node.classList={contains:key=>classes.has(key),add(...names){for(const key of names){if(!['is-ending','is-arrival','is-waiting'].includes(key))throw Error('Unsupported Imu map class '+key);classes.add(key);}publish(node);},remove(...names){names.forEach(key=>classes.delete(key));publish(node);}};
   node.style=new Proxy({},{set(_target,key,value){if(!['left','top'].includes(String(key))||!/^[-\d.]+px$/.test(String(value)))throw Error('Unsupported Imu map style '+String(key));node.values[key]=String(value);publish(node);return true;}});
   Object.defineProperty(node,'innerHTML',{set:html=>{const paths=[...String(html).matchAll(/<img\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(m=>m[1]);if(paths.length!==images.length||paths.some((p,i)=>p!==images[i]))throw Error('Unexpected Imu descent image contract');node.images=paths;publish(node);}});
   node.remove=()=>{if(active!==node)return;active=null;application.call('close_final_gate_descent',node.token);application.call_deferred('emit_signal','map_controls_visibility_changed');};
   return node;
  };
  return {owns:node=>owned.has(node),create,query:()=>active?[active]:[],append(node){if(!owned.has(node)||!node.classList.contains('final-gate-map-descent')||node.images.length!==8)throw Error('Incomplete Imu map descent');if(active&&active!==node)active.remove();active=node;publish(node);return node;},dispose(){if(closed)return;if(active)active.remove();closed=true;}};
 })();
 const composedDocument=host.document,composedBoard=host.refs.boardGameMap;
 host.document=new Proxy(composedDocument,{get(target,key){
  if(key!=='createElement')return Reflect.get(target,key);
  return tag=>{
   if(tag!=='div')return target.createElement(tag);
   let node=null;
   const select=(key,value)=>{if(!node)node=key==='className'&&String(value).split(/\s+/).includes('final-gate-map-descent')?descentPresenter.create():key==='className'&&value==='sea-train-map-layer'?trainDocument.createElement(tag):target.createElement(tag);};
   return new Proxy({},{set(_object,key,value){select(key,value);node[key]=value;return true;},get(_object,key){
    if(key==='__nativeTarget')return node?(node.__nativeTarget||node):null;
    select();const value=node[key];return typeof value==='function'?value.bind(node):value;
   }});
  };
 }});
 host.refs.boardGameMap=new Proxy(composedBoard,{get(target,key){
  if(key==='appendChild')return node=>{node=node.__nativeTarget||node;return descentPresenter.owns(node)?descentPresenter.append(node):node.className==='sea-train-map-layer'?trainBoard.appendChild(node):target.appendChild(node);};
  if(key==='querySelectorAll')return selector=>selector==='.final-gate-map-descent'?descentPresenter.query():target.querySelectorAll(selector);
  if(key==='querySelector')return selector=>{
   const existing=target.querySelector(selector);
   if(!/^\.ship-token\[data-player-id="[^"]+"\]$/.test(selector))return existing;
   const trainShip=trainBoard.querySelector(selector),classes=existing.classList;
   return new Proxy(existing,{get(ship,property){if(property!=='classList')return Reflect.get(ship,property);return new Proxy(classes,{get(base,operation){
    if(operation!=='add')return Reflect.get(base,operation);
    return(...names)=>{for(const name of names){if(name==='sea-train-transforming-source'||name==='sea-train-hidden-source')trainShip.classList.add(name);else base.add(name);}};
   }});}});
  };
  return Reflect.get(target,key);
 }});
 const nika=require('./native-nika-presentation').create(application,host.document);
 host.bindInputs=api=>api.bindNativeInputs();
 host.bindPresentation=api=>{
  presentationStorage.bind(api.presentation.battleSnapshotKey);
  api.presentation.attachBoardActionHud(remoteControl.create(application.get('board_notice')));
  map.camera=require('./native-map-camera').create(api,application,window);
  controller=require('./native-map-platform').create(api,map);
  const bindings=require('./native-battle-platform').bind(api,battle,host.window),render=bindings.renderAll;
  const presentation={...bindings,...controller.bindings,...modal.bindings(),...nika.bind(api),playSeaEncounterSplash:name=>seaSplash.play(name),renderAll(){mergeGalleryVoyage?.(api);render();api.functions.renderHeader();api.functions.renderCurrentPlayer();api.functions.scheduleFightingUi?.();publishControls();}};
  return Object.fromEntries(Object.entries(presentation).map(([name,fn])=>[name,typeof fn==='function'?function(...args){return scope.measure('presentation:'+name,()=>fn.apply(this,args));}:fn]));
 };
 host.shared={...context.shared,showToast:text=>application.get("shared_toasts").call("show_message",String(text||""))};
 const fightingDocument=host.document;host.document=new Proxy(fightingDocument,{get(target,key){if(key==="head")return null;return Reflect.get(target,key);}});
 host.fightingAdapter=application.get("fighting_adapter");
 core=original.create(host);modal.nativeRefs=host.refs;modal.tavernPresentation=new (require('./native-tavern-reveal').NativeTavernReveal)(modal,window);
 function bindNativeSfx(){
  let sourceBus=null,catalog={schemaVersion:1,catalogId:'legacy-fallback',assets:{},cues:{}},catalogAccepted=false;
  const fallbackPrefs=()=>({...rawSound.api.status(),generation:0});
  try{core.functions.boardAudioDirector?.();const bus=window.__boardSfxBus;if(bus&&typeof bus.snapshot==='function'&&typeof bus.subscribe==='function'&&typeof bus.assetCatalog==='function')sourceBus=bus;}catch(error){console.warn('Optional Source audio setup: '+String(error));}
  if(!sourceBus)sourceBus={snapshot:fallbackPrefs,subscribe:()=>()=>{},assetCatalog:()=>catalog,dispose(){}};
  try{catalog=sourceBus.assetCatalog()||catalog;catalogAccepted=application.has_method('install_board_sfx_catalog_json')&&application.call('install_board_sfx_catalog_json',JSON.stringify(catalog));}catch(error){console.warn('Optional SFX catalog: '+String(error));}
  const synchronize=value=>{if(!disposed&&application.has_method('apply_board_sfx_settings_json'))application.call('apply_board_sfx_settings_json',JSON.stringify(value));};
  const refresh=()=>{try{synchronize(sourceBus.snapshot());}catch{synchronize(fallbackPrefs());}};
  refresh();let unsubscribe=()=>{};try{const release=sourceBus.subscribe(synchronize);if(typeof release==='function')unsubscribe=release;}catch{}
  const originalPlay=rawSound.api.playCue;
  let cueSerial=0;
  const nativePlay=(kind,options={})=>{
   if(disposed)return false;
   if(!application.has_method('play_board_sfx_cue_json'))return originalPlay(kind);
   const result=Number(application.call('play_board_sfx_cue_json',JSON.stringify({cue:String(kind),eventId:String(options?.eventId||'native-ui-'+(++cueSerial)),scope:'ui'})));
   return result===0?originalPlay(kind):result===1;
  };
  // Both original BoardAudio and Source facades are immutable. The one
  // Runtime-owned delegate remains live through every Source facade copy.
  nativeCuePlayer=nativePlay;nativeCueKinds=new Set(Object.keys(catalog?.cues||{}));sourceBus.refresh?.();
  const originalUpdate=battle.update.bind(battle),originalClose=battle.close.bind(battle),originalBeginClose=battle.beginClose.bind(battle),originalBattlePlay=battle.play.bind(battle);
  const identity=require('./original-battle-identity'),moveFx=require('./original-move-fx'),fxCatalog=require('./original-fx-catalog');
  let lastIdentity='';
  battle.update=view=>{const next=identity.key(view)||'';if(next!==lastIdentity){application.call('reset_board_sfx_battle_context');lastIdentity=next;}return originalUpdate(view);};
  battle.beginClose=()=>{application.call('reset_board_sfx_battle_context');return originalBeginClose();};
  battle.close=()=>{application.call('reset_board_sfx_battle_context');return originalClose();};
  battle.play=event=>{
   if(!event?.id||!battle.events.has(String(event.id))){
    const sourceSound=phase=>{const path=moveFx.soundFor(fxCatalog,event,phase);return path===undefined?String(event?.[phase+'Sfx']||''):String(path);};
    const side=event?.side==='enemy'?'enemy':event?.side==='player'?'hero':'';
    // Queued snapshots already carry the Source resolver's actor identity. Never
    // borrow a newer active-card/enemy identity while an old event is playing.
    const profile=event?.actorCombatant||event?.actorSnapshot||event?.startSnapshot?.[side==='enemy'?'enemy':'player']||null;
    const captured=profile?.presentationIdentity;
    const actor=captured&&typeof captured.actorId==='string'&&typeof captured.formId==='string'&&['normal','black-turn'].includes(captured.actorPhase)?captured:side&&profile&&typeof core.functions.boardPresentationIdentity==='function'?core.functions.boardPresentationIdentity(profile,{side,formId:profile.evolutionFormId||profile.formId}):null;
    const moveId=moveFx.canonicalMoveId(fxCatalog,event?.moveId||event?.id,event?.moveName||event?.name);
    application.call('begin_board_sfx_action_json',JSON.stringify({id:String(event?.id||''),type:String(event?.type||''),actorId:String(actor?.actorId||''),formId:String(actor?.formId||''),actorPhase:String(actor?.actorPhase||''),moveId:String(moveId||''),moveName:String(event?.moveName||event?.name||''),castPath:sourceSound('cast'),hitPath:sourceSound('hit'),voicePaths:[event?.voiceSfx,event?.hitVoiceSfx].filter(Boolean).map(String),statusCue:event?.type==='heal'?'heal':Number(event?.delta||0)<0?'statusDown':'statusUp'}));
   }
   // Original NativeBattleScene/timeline seen IDs remain the action authority.
   return originalBattlePlay(event);
  };
  return {sourceBus,refresh,async ready(){
   if(!catalogAccepted||!application.has_method('board_sfx_state_json'))return false;
   const deadline=Date.now()+3000;
   for(;;){const state=JSON.parse(application.call('board_sfx_state_json'));if(state.status==='ready')return true;if(state.status==='error'||state.closed||disposed||Date.now()>deadline){console.warn('Optional SFX unavailable; original verified audio remains available');return false;}await new Promise(resolve=>setTimeout(resolve,16));}
  },dispose(){
   unsubscribe();if(nativeCuePlayer===nativePlay)nativeCuePlayer=null;nativeCueKinds.clear();
   if(application.has_method('close_board_sfx_runtime'))application.call('close_board_sfx_runtime');battleNode.get('timeline').get('audio').call('close_audio');
   try{sourceBus.dispose?.();}catch(error){console.warn('Optional Source audio cleanup: '+String(error));}
  }};
 }
 // The original music manager and Audio transport own all scene/fade/focus policy.
 // Metadata installs eagerly; only an actual transport load obtains one byte row.
 let privateMusicBank=null;
 try{privateMusicBank=core.functions.boardMusicBank?.();if(privateMusicBank&&application.has_method('install_board_music_index_json'))application.call('install_board_music_index_json',JSON.stringify(privateMusicBank.index()));}catch(error){console.warn('Optional private music index: '+String(error));}
 connect(application,'board_music_asset_requested',id=>{
  if(disposed||!privateMusicBank)return;
  try{if(!application.call('install_board_music_asset_json',JSON.stringify(privateMusicBank.getAssets([String(id)]))))application.call('reject_board_music_asset',String(id));}catch(error){application.call('reject_board_music_asset',String(id));console.warn('Optional private music asset: '+String(error));}
 });
 const nativeSfx=bindNativeSfx();
 galleryCollection=adventure.createCollection(window.BoardAdventureArt,{
  identity:()=>context.active()?context.profile:null,storage:context.host.localStorage,socket:realSocket,
  setTimer:window.setTimeout,clearTimer:window.clearTimeout,
  changed(){if(!disposed&&gallerySurface.call('is_visible'))gallerySurface.call('update_json',galleryJson());}
 });
 mergeGalleryVoyage=adventure.createVoyageMerger(galleryCollection);
 window.BoardArtCollection=galleryCollection;
 const reconcileTurnControls=require('./native-turn-control-sync').create(core,host.refs);
 const reconcileInteractions=require('./native-interaction-sync').create(core,host.refs);
 const reconcileBattleSurface=require('./native-battle-lifecycle').create(core,battle);
 draftAuthority=require('./native-draft-authority').create(core,modal);
 let lastCpuDiagnostic='',nextCpuDiagnostic=0;
 const waterNode=application.get('water_seven_page'),water=require('./native-water-seven').create({core,parentHost:host,registry:overlayRegistry,catalog:JSON.parse(FileAccess.get_file_as_string('res://water-seven-controls.json')),present:model=>waterNode.call('apply_json',JSON.stringify(model)),hide:()=>waterNode.call('close_surface'),geometry:node=>JSON.parse(waterNode.call('geometry_json',node.id)),scrollIntoView(){/* Reading offsets belong to the persistent native page. */}});
 const marineford=require('./native-marineford-platform').create({core,parentHost:host,registry:overlayRegistry,application});
 const impel=require('./native-impel-down-platform').create({core,parentHost:host,registry:overlayRegistry,application});
 const spar=require('./native-spar-platform').create({core,parentHost:host,registry:overlayRegistry,application});
 function connect(node,name,fn){const callback=Callable.create(node,fn);node.connect(name,callback);connections.push({node,name,callback});}
 connect(application.get_tree(),'process_frame',()=>{if(disposed||!started)return;reconcileBattleSurface();reconcileInteractions();if(reconcileTurnControls()){draftAuthority.reconcile();scheduleMapControls();}});
 // Keep internal diagnostics independent of the JS timers being diagnosed.
 // GDScript print also remains observable in Android template_release.
 connect(application.get_tree(),'process_frame',()=>{const now=Time.get_ticks_msec();if(disposed||!started||now<nextCpuDiagnostic)return;nextCpuDiagnostic=now+2000;const flags=JSON.stringify({cpu:core.functions.isCpuPlayer(core.functions.currentPlayer()),...core.presentation.cpuAutomationStatus(),battle:!!core.state.battleState,battleAnimating:!!core.state.battleState?.animating,battleResult:core.state.battleState?.result||"",battleWindow:core.functions.battleWindowIsActive(),battleVisible:battle.isOpen(),battleClosing:battle.closing,battlePending:battle.hasPendingBattlePresentation(),remoteBattleViews:core.boardLan.pendingRemoteBattleViews.length,restoreAttempts:core.boardLan.initialStateRequestAttempts,joined:core.boardLan.joinedOnce,version:core.boardLan.version,pendingState:!!core.boardLan.pendingState,inFlightState:!!core.boardLan.inFlightState,lastError:core.boardLan.lastError});if(flags!==lastCpuDiagnostic){lastCpuDiagnostic=flags;application.call('report_cpu_diagnostic',flags);}});
 connect(application,'audio_unlock_requested',()=>{music.unlock();sound.api.unlock();});
 connect(crewLevelUpHud,'cue_requested',()=>{if(!disposed)sound.api.playCue('levelUp');});
 connect(gallerySurface,'sync_requested',()=>galleryCollection.sync(true));
 connect(application,'ui_control_activated',json=>sound.control(JSON.parse(json)));
 connect(battleNode,'cinematic_music_hold',held=>{if(held){battleMusicHold?.restore();battleMusicHold=require('./original-battle-bgm').hold(window);}else{battleMusicHold?.restore();battleMusicHold=null;}});
 connect(battleNode,'katakuri_music_focus',held=>{if(held)application.call('reset_board_sfx_battle_context');katakuriFocus?.release();katakuriFocus=held?music.acquireAudioFocus('katakuri-future-sight',{volumeRatio:.08,fadeOutMs:280,fadeInMs:720}):null;});
 connect(application,'map_controls_visibility_changed',()=>{if(started&&!disposed)scheduleMapControls();});
 connect(application.get('game_tools'),'command_requested',(key,value)=>{
  key=String(key);
  if(key.startsWith('audio:')){applyAudioSetting(key,String(value));return;}
  map.camera.beforeTool(key);const result=controls.activate(key,String(value));if(result)map.camera.afterTool(key);
 });
 connect(waterNode,'command_requested',key=>water.activate(String(key)));
 connect(application.get('york_page'),'command_requested',key=>{york.activate(String(key)).catch(e=>console.error('York command: '+e.stack));});
 connect(application.get('york_page'),'drag_requested',(card,target)=>{york.drag(Number(card),Number(target)).catch(e=>console.error('York drag: '+e.stack));});
 connect(application.get('egghead_effect'),'skip_requested',()=>{egghead.skip().catch(e=>console.error('Egghead skip: '+e.stack));});
 connect(waterNode,'resized',()=>water.resize());
 connect(application,'helm_command_json',json=>{const value=JSON.parse(json);controller.command(value.action,value.playerId);});
 connect(application,'map_command_json',json=>{const value=JSON.parse(json);controller.mapCommand(value.type,value.payload);});
 const dispatchBattle=require('./native-battle-command').create(core);
 // Signals have no return contract. Do not ask GodotJS to convert the JS
 // command envelope returned by the dispatcher into an engine Variant.
 connect(battleNode,'command_json',json=>{const intent=JSON.parse(json);scope.measure('battle-command:'+intent.type,()=>dispatchBattle(intent));});
 connect(battleNode,'targets_requested',id=>battleNode.call('apply_targets_json',JSON.stringify(require('./native-battle-menus').itemTargets(core.functions.getBattleView(),String(id)))));
 function startupAssets(){const result=new Set(['mobile/art-ui/mobile-panel-v013.png','mobile/art-ui/mobile-row-v013.png']);const visit=value=>{if(typeof value==='string'&&/^images\/.+\.(?:webp|png|jpe?g)(?:\?|$)/i.test(value))result.add(value.split('?')[0]);else if(value&&typeof value==='object')Object.values(value).forEach(visit);};visit(core.presentation.startupAssets());return [...result];}
 return {core,controls,modal,battle,map,scope,water,marineford,impel,snapshotWire,joinRecovery,async start(){
  if(starting||started||disposed)throw Error('Native game entry already started or disposed');starting=true;
  const assets=JSON.stringify(startupAssets()),deadline=Date.now()+30000;
  while(!application.call('warm_assets_json',assets)){if(disposed)throw Error('Native entry cancelled');if(Date.now()>deadline)throw Error('Original opening assets unavailable');await new Promise(resolve=>setTimeout(resolve,16));}
  if(disposed)throw Error('Native entry cancelled');await nativeSfx.ready();if(disposed)throw Error('Native entry cancelled');started=true;core.startNative();galleryCollection.sync();publishControls();
 },async dispose(){
  if(disposed)return;disposed=true;joinRecovery.dispose();for(const item of listeners)realSocket.off(item.event,item.wrapped);listeners.length=0;
  crewLevelUpHud.call('clear');galleryCollection.dispose();application.call('close_adventure_gallery');
  // This core is being unmounted. Invalidate its transient battle identity
  // before releasing UI waits so the original stale-battle guards terminate
  // continuations. Retain gameState, paid rewards and persisted saves unchanged.
  try{const adapter=host.fightingAdapter;if(adapter){const binding=JSON.parse(adapter.call("active_binding_json"));if(binding.eventId&&binding.matchId&&binding.nonce)adapter.call("close_json",JSON.stringify(binding));}}catch(error){console.warn("Fighting unmount close failed: "+String(error));}
  core.state.battleState=null;
  battle.spectatorPlayback?.dispose();
  seaSplash.dispose();nika.dispose();
  if(battle.judicialReward)battle.judicialReward.close();
  // The source story finishes only after its authoritative command changes
  // the snapshot. Unmounting must release the presentation before waitIdle.
  battle.zephyr.close();
  nativeSfx.dispose();sound.dispose();battleMusicHold?.restore();battleMusicHold=null;katakuriFocus?.release();katakuriFocus=null;music.stop({fadeMs:0});musicTransport.dispose();scope.dispose();for(const {node,name,callback}of connections)node.disconnect(name,callback);
  connections.length=0;
  egghead.dispose();york.dispose();kuma.dispose();descentPresenter.dispose();finalRoute.dispose();water.dispose();marineford.dispose();impel.dispose();spar.dispose();evolution.dispose();itemReveal.dispose();seaTrain.dispose();application.get("shared_toasts").call("clear");application.get('game_tools').call('close_surface');modal.dispose();await battle.waitIdle();battle.dispose();map.dispose();
 }};
};


