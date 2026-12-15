import { Peer } from 'peerjs';

async function createFightingPeer(featureBase, signal, createPeer) {
  if (createPeer) return createPeer();
  const response = await fetch(new URL('ice', featureBase), {signal, cache:'no-store', credentials:'omit', redirect:'error'});
  if (!response.ok) throw new Error('未能取得對戰中繼設定。');
  const {iceServers} = await response.json();
  if (!Array.isArray(iceServers) || !iceServers.length) throw new Error('對戰中繼未就緒。');
  signal.throwIfAborted();
  return new Peer({host:'0.peerjs.com', port:443, path:'/', secure:true, config:{iceServers}});
}

function binding(request) {
  // Older hosts ignore extra keys. Negotiate the new control lock both ways.
  return {protocol:3, event:request.eventId, match:request.matchId, version:request.providerVersion,
    p1:request.p1.character, p2:request.p2.character};
}

function sameMatch(message, expected) {
  return message && Object.entries(expected).every(([key,value])=>message[key]===value);
}

// A spectator receives the host's battle canvas. This peer has no path into the
// engine input stream and does not contribute a tournament result.
export async function watchTournament({request, featureBase, signal, video, onPlaying, createPeer}) {
  if (request.role!=='spectator' || request.mode!=='online' || !/^[A-Za-z0-9_-]{1,64}$/.test(request.roomCode || ''))
    throw new Error('缺少觀戰房號。');
  signal.throwIfAborted();
  const peer=await createFightingPeer(featureBase,signal,createPeer);
  const expected=binding(request);
  return new Promise((resolve,reject)=>{
    let media, started=false, finished=false;
    const deadline=setTimeout(()=>finish(new Error('等候觀戰畫面逾時。')),120000);
    function finish(error) {
      if (finished) return;
      finished=true; clearTimeout(deadline); signal.removeEventListener('abort',abort);
      video.srcObject=null; media?.close(); peer.destroy();
      if (error) reject(error); else resolve();
    }
    function abort(){finish(signal.reason);}
    signal.addEventListener('abort',abort,{once:true});
    if (signal.aborted) return abort();
    peer.on('error',()=>finish(new Error('無法連上觀戰席。')));
    peer.on('call',call=>{
      if(media || call.peer!==request.roomCode || !sameMatch(call.metadata,expected)) {call.close();return;}
      media=call;
      call.on('stream',async stream=>{
        try{
          if (!stream.getVideoTracks().length) throw new Error('觀戰畫面未就緒。');
          video.srcObject=stream;
          await video.play();
          if(finished)return;
          started=true; clearTimeout(deadline); onPlaying();
        }catch(e){finish(e);}
      });
      call.on('error',()=>finish(new Error('觀戰畫面已中斷。')));
      call.answer();
    });
    peer.on('open',()=>{
      const control=peer.connect(request.roomCode,{reliable:true,metadata:{...expected,seat:'spectator'}});
      control.on('data',message=>{if(message==='finished')finish();});
      control.on('close',()=>finish(started ? null : new Error('觀戰連線已關閉。')));
      control.on('error',()=>finish(new Error('觀戰連線已中斷。')));
    });
  });
}

// The engine exchanges its own config, random seed, frame inputs and results.
// Only the signaling provider and the ordered DataChannel are browser-specific.
export async function openTournamentLink({request, featureBase, signal, onRoom, onDisconnect, createPeer}) {
  signal.throwIfAborted();
  const host = request.role === 'host';
  if (!host && (request.role !== 'guest' || !/^[A-Za-z0-9_-]{1,64}$/.test(request.roomCode || ''))) {
    throw new Error('缺少本場的連線房號。');
  }
  const expected=binding(request);
  const peer=await createFightingPeer(featureBase,signal,createPeer);
  return new Promise((resolve, reject) => {
    const watchers=new Set();
    let feed;
    let connection, receiver, disconnected, queued = [], buffered = 0, opened = false, disposed = false;
    const timeout = setTimeout(()=>fail('等候另一位玩家連線逾時。'),120000);
    function close() {
      if (disposed) return;
      disposed = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      queued = []; buffered = 0;
      if (disconnected) disconnected();
      feed?.getTracks().forEach(t=>t.stop());
      peer.destroy();
    }
    function fail(message) {
      if (disposed) return;
      close();
      const error = new Error(message);
      if (opened) onDisconnect(error); else reject(error);
    }
    function abort() { if (!disposed) { close(); reject(signal.reason); } }
    signal.addEventListener('abort', abort, {once:true});
    if (signal.aborted) { abort(); return; }
    function attachConnection(c) {
      if (connection) { c.close(); return; }
      connection=c;
      c.on('error',()=>fail('對戰資料連線中斷。'));
      c.on('close',()=>fail('對手已離線，請返回賽程後重新準備。'));
      c.on('data', raw => {
        if (disposed) return;
        const packet = raw instanceof ArrayBuffer ? new Uint8Array(raw) : raw;
        if (!(packet instanceof Uint8Array) || !packet.length || packet.length>65536) {
          fail('對戰資料格式不符。'); return;
        }
        if (receiver) receiver(packet);
        else if ((buffered += packet.length) <= 262144 && queued.length < 1024) queued.push(packet);
        else fail('等候對手載入逾時。');
      });
      c.on('open', () => {
        if (disposed) return;
        opened=true;clearTimeout(timeout);
        resolve({
          host, close,
          finishWatching() { for (const watcher of watchers) if (watcher.open) watcher.send('finished'); },
          attach(read, end) {
            receiver=read;disconnected=end;
            if (disposed) { end(); return; }
            const pending=queued; queued=[];buffered=0;
            for (const packet of pending) read(packet);
          },
          detach() { receiver=null;disconnected=null; },
          send(packet) {
            if (disposed || !c.open || c.bufferSize>1024) return false;
            try { c.send(packet.buffer); return true; }
            catch { return false; }
          }
        });
      });
    }
    peer.on('error',()=>fail('無法建立本場對戰連線。'));
    peer.on('close',()=>fail('對戰連線已關閉。'));
    peer.on('connection', incoming => {
      if (disposed || !host || !sameMatch(incoming.metadata,expected)) {incoming.close();return;}
      if (incoming.metadata.seat === 'spectator') {
        if (watchers.size>=6) {incoming.close();return;}
        watchers.add(incoming);
        let call;
        incoming.on('close',()=>{
          watchers.delete(incoming); call?.close();
          if (!watchers.size) {feed?.getTracks().forEach(t=>t.stop()); feed=null;}
        });
        incoming.on('error',()=>incoming.close());
        incoming.on('open',()=>{
          try {
            const canvas=document.getElementById('ikemen-canvas');
            feed ??= canvas.captureStream(20);
            call=peer.call(incoming.peer,feed,{metadata:expected});
            call.on('error',()=>incoming.close());
          } catch {incoming.close();}
        });
        return;
      }
      if (incoming.metadata.seat!=='guest') {incoming.close();return;}
      attachConnection(incoming);
    });
    peer.on('open', id => {
      if (disposed) return;
      if (host) onRoom(id);
      else attachConnection(peer.connect(request.roomCode,{reliable:true,serialization:'raw',metadata:{...expected,seat:'guest'}}));
    });
  });
}
