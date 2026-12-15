// The installed-content session consumes the operator's files unchanged.
// The host supplies the match identity; neither a URL parameter nor a player can select a file.
import { bindIkemenTouch } from './ikemen-touch.mjs';
import { describeBout } from './ikemen-match.mjs';
import { prepareWebEngine, runInstalledWebMatch, installedVersion, fsCall } from './ikemen-web-match.mjs';
import { openTournamentLink, watchTournament } from './installed-net.mjs';
import { selectPracticePair, sourceSelection } from './installed-picker.mjs';
import { movesFor,lessonGlyph,hudSideOffsets,spreadCharacterHud } from './dojo-controls.mjs';
import dojoBackdrop from './dojo-deck.webp';
import {installStagePanorama} from './stage-panorama.mjs';

import kit from './installed-content.json';
import moveBook from './installed-moves.json';
const {files,archive} = kit;

async function checkedBytes(url, pin, signal, expectedSize) {
  const response = await fetch(url, {signal, credentials:'omit', redirect:'error'});
  if (!response.ok) throw new Error('安裝的格鬥檔案無法讀取。');
  const declared = response.headers.get('content-length');
  if (expectedSize !== undefined && declared !== null && !response.headers.has('content-encoding') && Number(declared) !== expectedSize)
    throw new Error('格鬥檔案長度與清單不符。');
  const bytes = await response.arrayBuffer();
  if (expectedSize !== undefined && bytes.byteLength !== expectedSize) throw new Error('格鬥檔案未完整下載。');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== pin) {
    throw new Error('格鬥檔案與本場指定的版本不符。');
  }
  return bytes;
}

async function loadScript(base, [name, hex], signal) {
  const script = document.createElement('script');
  script.src = new URL(name, base);
  script.integrity = 'sha256-' + btoa(String.fromCharCode(...hex.match(/../g).map(s => parseInt(s,16))));
  script.crossOrigin = 'anonymous';
  await new Promise((resolve,reject) => {
    signal.throwIfAborted();
    const stop = () => {script.remove(); reject(signal.reason);};
    const finish = callback => {signal.removeEventListener('abort',stop); callback();};
    script.onload = () => finish(resolve);
    script.onerror = () => finish(() => reject(new Error('已安裝的格鬥執行檔驗證失敗。')));
    signal.addEventListener('abort',stop,{once:true});
    document.head.append(script);
  });
}

async function readHudMember(fs,member,size) {
  if(!Number.isInteger(size) || size<1 || size>1<<20)throw new Error('invalid_hud_source_size');
  const fd=await fsCall(fs,'open','/ikemen/'+member,fs.constants.O_RDONLY,0);
  try{
    const bytes=new Uint8Array(size);
    for(let at=0;at<size;){
      const read=await fsCall(fs,'read',fd,bytes,at,size-at,at);
      if(!read)throw new Error('incomplete_hud_source');
      at+=read;
    }
    return bytes;
  }finally{await fsCall(fs,'close',fd);}
}
async function writeMember(fs,member,data,signal) {
  let directory = '/ikemen';
  const parts = member.split('/');
  for (const part of parts.slice(0,-1)) {
    directory += '/' + part;
    try { await fsCall(fs,'mkdir',directory,0o755); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const fd = await fsCall(fs,'open','/ikemen/' + member,fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC,0o644);
  try {
    for (let offset = 0; offset < data.length;) {
      signal.throwIfAborted();
      const count = await fsCall(fs,'write',fd,data,offset,data.length-offset,offset);
      if (!(count > 0 && count <= data.length-offset)) throw new Error('格鬥資料裝載中斷。');
      offset += count;
    }
  } finally { await fsCall(fs,'close',fd); }
}

export { installedVersion };
// Store a single, already verified sprite file without recompression. Ikemen
// uses an in-memory reader for ZIP members instead of crossing JS for every
// sprite header field. All paths are virtual and live for this bout only.
async function spriteArchive(fs, fd, size) {
  const name=new TextEncoder().encode('sprites.sff');
  const directory=30+name.length+size, end=directory+46+name.length;
  const bytes=new Uint8Array(end+22), view=new DataView(bytes.buffer);
  const data=bytes.subarray(30+name.length,directory);
  if (await fsCall(fs,'read',fd,data,0,size,0)!==size) throw new Error('incomplete_sprites');
  const crcTable = new Uint32Array(256);
  for (let n=0;n<256;n++) {
    let crc=n;
    for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    crcTable[n]=crc;
  }
  let crc=-1;
  for(let i=0;i<data.length;i++)crc=crcTable[(crc^data[i])&255]^(crc>>>8);
  const u16=(i,v)=>view.setUint16(i,v,true),u32=(i,v)=>view.setUint32(i,v,true);
  // ZIP32, one stored member. The directory repeats the local header's
  // version, flags, method, CRC, lengths and file name.
  u32(0,0x04034b50);
  u16(4,20);
  u32(14,~crc);u32(18,data.length);u32(22,data.length);u16(26,name.length);
  bytes.set(name,30);
  u32(directory,0x02014b50);u16(directory+4,20);
  bytes.set(bytes.subarray(4,30),directory+6);
  bytes.set(name,directory+46);
  u32(end,0x06054b50);u16(end+8,1);u16(end+10,1);
  u32(end+12,end-directory);u32(end+16,directory);
  return bytes;
}

async function useMemorySprites(fs, definitions, signal) {
  const mounted=new Set();
  for (const path of definitions) {
    signal.throwIfAborted();
    const dir=path.slice(0,path.lastIndexOf('/')+1);
    const {size}=await fsCall(fs,'stat','/ikemen/'+path);
    const bytes=await readHudMember(fs,path,size);
    const text=new TextDecoder('utf-8',{ignoreBOM:true}).decode(bytes);
    if(text.includes('\uFFFD')) continue;
    let next=text;
    const fields=/^[ \t]*(?:sprite|sff|fightfx\.sff)[ \t]*=[ \t]*([\w .-]+\.sff)(?=[\s;]|$)/gim;
    for (const match of text.matchAll(fields)) {
      const source=dir+match[1];
      if(!mounted.has(source)) {
        let fd;
        try {
          fd=await fsCall(fs,'open','/ikemen/'+source,fs.constants.O_RDONLY,0);
        } catch(error) {
          if(error.code==='ENOENT') continue; // Leave nonlocal references to Ikemen.
          throw error;
        }
        try {
          const info=await fsCall(fs,'fstat',fd);
          // Large sprites use the normal file reader to bound peak mobile memory.
          if(info.size>20*1024*1024) continue;
          await writeMember(fs,source+'.zip',await spriteArchive(fs,fd,info.size),signal);
          mounted.add(source);
        } finally { await fsCall(fs,'close',fd); }
      }
      next=next.replace(match[0],()=>match[0]+'.zip/sprites.sff');
    }
    if(next!==text) await writeMember(fs,path,new TextEncoder().encode(next),signal);
  }
  // Release the duplicate buffers in the private in-memory FS. There is no
  // write to the device asset store or save directory.
  for (const source of mounted) await fsCall(fs,'unlink','/ikemen/'+source);
}

export async function prepareInstalledEntry({request,featureBase,signal,post,press,fighters,onLoading,onPlaying,onDisconnect,onWaiting,onWatchEnd}) {
  if (request.providerVersion === installedVersion && request.mode === 'online' && request.role === 'spectator') {
    return async function observe() {
      const video=document.createElement('video');
      video.id='ikemen-canvas'; video.autoplay=true; video.playsInline=true; video.muted=true;
      document.getElementById('screen').replaceWith(video);
      onLoading(); onWaiting();
      await watchTournament({request,featureBase,signal,video,onPlaying});
      onWatchEnd();
    };
  }
  if (request.providerVersion !== installedVersion || (request.role !== 'host' && !(request.mode === 'online' && request.role === 'guest')) ||
      !['versusCpu','cpuVsCpu','online','local'].includes(request.mode)) {
    throw new Error('目前的原檔格鬥包未包含本場組合。');
  }
  const base = new URL('./installed/' + kit.contentId + '/', featureBase);
  const read = ([path,sha]) => checkedBytes(new URL(path,base),sha,signal);
  function readMoveList(id) {
    return (moveBook[id] || []).map(([name,input]) => [name,input].filter(Boolean).join(' ')).join('\n');
  }
  async function mountBase(){
    const archiveUrl=new URL(archive.name,base);
    const head=await fetch(archiveUrl,{method:'HEAD',signal,credentials:'omit',redirect:'error'});
    if (!head.ok || head.headers.get('ETag') !== '"'+archive.sha256+'"' ||
        Number(head.headers.get('Content-Length'))!==archive.bytes ||
        head.headers.get('Accept-Ranges')!=='bytes') throw new Error('格鬥資料包版本或分段讀取不相符。');
    await loadScript(base,files.go,signal);
    await loadScript(base,files.fs,signal);
    signal.throwIfAborted();
    const mounted=await window.mountZipIndex(archiveUrl.href,'/ikemen');
    if (!mounted.lazy || mounted.total!==archive.bytes) throw new Error('格鬥資料裝載失敗。');
  }
  // A practice selection may take minutes. Start the independent local reads
  // together and handle errors immediately, even if the player exits the picker.
  async function prepareResources(){
    const online=request.mode==='online';
    const engine=read(online ? files.online : files.core).then(engineBytes=>({
      engineBytes,preparing:prepareWebEngine(engineBytes,request.mode).then(()=>null,error=>error)
    }));
    const [compiled,hooks]=await Promise.all([engine,read(online ? files.onlineHooks : files.hooks),mountBase()]);
    return {...compiled,hooks};
  }
  return async function start() {
    onLoading();
    const resources=prepareResources().catch(error=>({error}));
    const [catalog,source] = await Promise.all([files.roster,files.index].map(async descriptor =>
      JSON.parse(new TextDecoder().decode(await read(descriptor)))));
    const playable = sourceSelection(catalog, fighters);
    let practiceStage, practice;
    if (request.eventId.startsWith('practice:') && !request.p1.character && !request.p2.character) {
      const [p1,p2,stage,settings] = await selectPracticePair({fighters:playable,stages:catalog.stages,featureBase,signal,readMoveList});
      practice=settings;
      practiceStage = stage || undefined;
      request = {...request,p1:{...request.p1,character:p1},p2:{...request.p2,character:p2}};
    }
    onLoading();
    const bout = describeBout(catalog,request,{stageId:practiceStage,resultFile:'save/voyage-check/result.txt'});
    const stageId = bout.stage;
    const paths = new Set();
    const definitions = new Set(['data/fight.def']);
    for (const id of [bout.p1Character,bout.p2Character]) {
      const fighter = catalog.fighters.find(row => !row.variantOf && row.id === id);
      definitions.add(fighter.definition);
      for (const member of source.profiles[fighter.definition]) paths.add(member);
    }
    const stage = catalog.stages.find(row => row.id === stageId);
    for (const member of source.stages[stage.definition]) paths.add(member);
    const {engineBytes, hooks, preparing, error}=await resources;
    if(error) throw error;
    signal.throwIfAborted();
    // The game, including its per-form command/state logic, reads the original DEF paths.
    // Only the selected pair and arena are mounted. Each non-base file is fetched by digest.
    const members = [];
    for (const member of paths) {
      const row = source.files[member];
      if (!row || member.includes('\\') || member.split('/').some(part => !part || part === '.' || part === '..'))
        throw new Error('格鬥檔案清單無效。');
      if (!row.base) members.push({member, row});
    }
    // These pinned Quick VS resources are opened in every bout. Hydrate them with the
    // selected fighter files so the engine does not stall on sequential range reads.
    const common = ['font/zh-TW/MicrosoftJhengHei-local.ttf','data/fightfx.sff',
      'data/fight.sff','data/fight.snd','data/common.snd'];
    members.sort((a,b) => b.row.bytes-a.row.bytes);
    members.unshift(...common.map(member => ({member})));
    let next = 0, loaded = 0, failure;
    async function loadMember() {
      while (!failure && next < members.length) {
        const {member, row} = members[next++];
        try {
          signal.throwIfAborted();
          if (row) {
            const data = await checkedBytes(new URL('files/' + row.sha256, base), row.sha256, signal, row.bytes);
            signal.throwIfAborted();
            await writeMember(window.fs, member, new Uint8Array(data), signal);
          } else {
            const fd = await fsCall(window.fs,'open','/ikemen/' + member,window.fs.constants.O_RDONLY,0);
            await fsCall(window.fs,'close',fd);
          }
          onLoading(++loaded, members.length);
        } catch (error) {
          failure ??= error;
        }
      }
    }
    // Bound live file buffers on mobile. Finish outstanding writes before unmount or exit.
    await Promise.all(Array.from({length: Math.min(3, members.length)}, loadMember));
    if (failure) throw failure;
    await window.mountZipBuffer(new Uint8Array(hooks),'/ikemen');
    signal.throwIfAborted();
    const canvas = document.getElementById('screen');
    canvas.id = 'ikemen-canvas';
    const bounds=canvas.getBoundingClientRect();
    const style=getComputedStyle(document.body);
    const hudOffsets=hudSideOffsets(bounds.width,bounds.height,parseFloat(style.paddingLeft)||0,parseFloat(style.paddingRight)||0);
    if(hudOffsets.some(Boolean)){
      for(const member of paths){
        if(!/_(ia|constants)\.cns$/i.test(member))continue;
        const original=await readHudMember(window.fs,member,source.files[member].bytes);
        const adjusted=spreadCharacterHud(original,hudOffsets);
        if(adjusted!==original)await writeMember(window.fs,member,adjusted,signal);
      }
    }
    await useMemorySprites(window.fs, definitions, signal);
    installStagePanorama(canvas,signal,hudOffsets);
    const controls = document.getElementById('touch');
    const panel = controls.querySelector('[data-control-side="p1"]');
    const mobileHud=navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches;
    const visible = request.mode !== 'cpuVsCpu' && mobileHud;
    controls.hidden = !visible;
    document.body.classList.toggle('touch-mode', visible);
    const inputs = new AbortController();
    const facing=[1,-1];
    const info=document.getElementById('touch-move-hint');
    const lessonText=document.getElementById('dojo-step');
    function touchOptions(player,side) {
      return {moves:movesFor(player.character),facing:()=>facing[side],
        hint(text){info.textContent=text;info.hidden=!text;}};
    }
    function updateHud([one,two,step,done]){
      facing[0]=one;facing[1]=two;
      if(!practice?.lesson)return;
      const lesson=practice.lesson, row=lesson.steps[step-1];
      lessonText.hidden=false;
      const walk=row?.stateno?.length===2 && row.stateno[0]===20 && row.stateno[1]===0;
      const instruction=walk?((row.animno?.[0]===21?'向後走':'向前走')+'，再放開搖桿站穩'):row?row.text+'　'+lessonGlyph(row.glyphs):'';
      lessonText.textContent=done?'完成・'+lesson.title:lesson.title+'　'+step+'/'+lesson.steps.length+'　'+instruction;
    }
    const stop = () => inputs.abort();
    signal.addEventListener('abort',stop,{once:true});
    if (request.mode==='local' && visible) {
      document.body.classList.add('local-touch');
      let second=controls.querySelector('[data-control-side="p2"]');
      if (!second) {
        second=panel.cloneNode(true);
        second.dataset.controlSide='p2';
        controls.append(second);
      }
      const p2Keys={KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight',
        KeyU:'Digit1',KeyI:'Digit2',KeyO:'Digit3',KeyJ:'Digit4',KeyK:'Digit5',KeyL:'Digit6',
        KeyP:'Digit7',Enter:'Digit8'};
      bindIkemenTouch(second,(key,down)=>press(p2Keys[key],down),inputs.signal,touchOptions(request.p2,1));
    }
    const humanSide=request.p1.controller==='cpu' && request.p2.controller==='human' || request.role==='guest'?1:0;
    bindIkemenTouch(panel,press,inputs.signal,touchOptions(humanSide?request.p2:request.p1,humanSide));
    const countdown=document.createElement('div');
    countdown.id='round-countdown';
    countdown.setAttribute('aria-live','assertive');
    let link;
    let finished = false;
    try {
      if (request.mode === 'online') {
        onWaiting();
        link = await openTournamentLink({request,featureBase,signal,
          onRoom:roomCode=>post('room-created',{roomCode}),
          onDisconnect:error=>{ if (!finished && !signal.aborted) onDisconnect(error); }
        });
        window.VoyageIkemenLink = link;
      }
      const compileError = await preparing;
      if (compileError) throw compileError;
      const result = await runInstalledWebMatch({catalog,request,stageId,engineBytes,signal,practice,mobileHud,hudOffsets,
        onCountdown(count){
          onPlaying();
          document.body.dataset.fightingPhase='countdown';
          countdown.textContent=count===4?'準備':String(count);
          if (!countdown.isConnected) document.body.append(countdown);
        },
        onInputState:visible || practice?.lesson ? updateHud : undefined,
        onStarted(event){
          countdown.remove();
          onPlaying();
          document.body.dataset.fightingPhase='fight';
          post(event.type,event.data);
        }
      });
      signal.throwIfAborted();
      finished = true;
      link?.finishWatching();
      post(result.type,result.data);
    } finally {
      countdown.remove();
      if (link) {
        delete window.VoyageIkemenLink;
        if (!finished) link.close();
      }
      stop();
      signal.removeEventListener('abort',stop);
      controls.hidden = true;
      info.hidden=true;
      lessonText.hidden=true;
    }
  };
}

export async function openOriginalBattle({request,featureBase,signal,post,press,begin,status,statusText,fail,build,takeControls}) {
  document.body.classList.add('opfa-dojo');
  document.getElementById('return').textContent=request.eventId.startsWith('practice:')?'離開練習':'返回賽程';
  document.body.style.setProperty('--dojo-art','url("data:image/webp;base64,'+dojoBackdrop+'")');
  const response = await fetch(new URL('installed-provider.json',featureBase),{credentials:'omit',redirect:'error',signal});
  if (!response.ok) throw new Error('無法確認本場的格鬥版本。');
  const provider = await response.json();
  if (!provider.available || provider.version !== installedVersion || provider.viewerBuild !== build ||
      provider.installedContent?.indexSha256 !== files.index[1] || provider.fighters?.length !== 61)
    throw new Error('本場指定的 OPFA 引擎尚未就緒。');
  const start = await prepareInstalledEntry({
    request, featureBase, signal, post, press, fighters:provider.fighters,
    onLoading(done, total) {
      statusText.textContent = total && done===total ? '角色與場地已就緒，正在啟動對戰…' : total ? `正在載入角色與場地（${done}／${total}）` : '正在載入兩位角色、場地與原作格鬥引擎…';
      status.hidden = false;
    },
    onWatchEnd() { statusText.textContent='觀戰已結束，可以返回賽程。'; status.hidden=false; },
    onDisconnect:fail,
    onWaiting() { statusText.textContent = '等候另一位玩家進入這場對戰…'; },
    onPlaying() { status.hidden = true; }
  });
  takeControls();
  statusText.textContent = request.eventId.startsWith('practice:') ? '選擇出戰角色與陪練角色。' : '對戰已準備好。';
  const launch = async () => {
    begin.hidden = true;status.hidden = true;
    try { await start(); } catch (error) { if (!signal.aborted) fail(error); }
  };
  post('ready');
  if (request.eventId.startsWith('practice:')) {
    begin.addEventListener('click',launch,{once:true,signal});
    begin.hidden = false;
  } else {
    // The tournament already confirmed this pair in the bracket.
    await launch();
  }
}
