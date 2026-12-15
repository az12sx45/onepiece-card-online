import { describeBout, matchResultMessage } from './ikemen-match.mjs';

const coreSha256 = 'ddddb40af4de6c431e160f59237750c88eaaec09615bdc068b8aede1c184e935';
export const webEngine = 'opfa-ikemen-web:' + coreSha256.slice(0, 32);

import kit from './installed-content.json' with {type:'json'};
import dojoRuntime from './dojo-runtime.lua';
import dojoCheck from './dojo-check.lua';
import { mobilePowerbarLayout, spreadFightHud } from './dojo-controls.mjs';
export const installedVersion = kit.version;

export function fsCall(fs, method, ...args) {
  return new Promise((resolve, reject) => {
    fs[method](...args, (err, value) => err ? reject(err) : resolve(value));
  });
}

async function readOutput(fs, path, limit, allowEmpty = false) {
  const fd = await fsCall(fs, 'open', path, 0, 0);
  try {
    const { size } = await fsCall(fs, 'fstat', fd);
    if (size === 0 && allowEmpty) return '';
    if (!Number.isInteger(size) || size <= 0 || size > limit) throw new Error('invalid_match_stats');
    const buffer = new Uint8Array(size);
    let offset = 0;
    while (offset < size) {
      const count = await fsCall(fs, 'read', fd, buffer, offset, size - offset, offset);
      if (count === 0) throw new Error('incomplete_match_stats');
      offset += count;
    }
    return new TextDecoder().decode(buffer);
  } finally {
    await fsCall(fs, 'close', fd);
  }
}

// Each bout owns a disposable game document with its own Go runtime and mounted installation.
// The caller closes that document on cancellation. Do not deliver a late result to a new bout.
// Compile while the two selected fighters and the stage are being mounted.
const compiled = new WeakMap();
export async function prepareWebEngine(engineBytes, mode) {
  const previous = compiled.get(engineBytes);
  if (previous?.mode === mode) return previous.promise;
  const promise = (async () => {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', engineBytes));
    const actual = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
    if (actual !== (mode === 'online' ? kit.files.online[1] : coreSha256)) throw new Error('engine_identity_mismatch');
    return WebAssembly.compile(engineBytes);
  })();
  compiled.set(engineBytes, {mode, promise});
  return promise;
}

export async function runInstalledWebMatch({
  catalog, request, stageId, engineBytes, signal, onStarted, onCountdown, seconds = 99, cpuLevel = 8,
  runtime = globalThis, practice, onInputState, mobileHud = false, hudOffsets = [0,0],
}) {
  if (request?.protocol !== 1 || ![webEngine,installedVersion].includes(request.providerVersion) || (request.role !== 'host' && !(request.mode === 'online' && request.role === 'guest')) ||
      !request.eventId || !request.matchId || !request.nonce) throw new Error('unsupported_match_binding');
  signal.throwIfAborted();
  const compiledEngine = await prepareWebEngine(engineBytes, request.mode);

  const directory = 'save/voyage-' + crypto.randomUUID();
  const resultFile = directory + '/result.txt';
  const bout = describeBout(catalog, request, { stageId, resultFile, seconds, cpuLevel });
  class MatchGo extends runtime.Go {
    _makeFuncWrapper(id) {
      const invoke = super._makeFuncWrapper(id);
      const match = this;
      // A keyup or animation callback can arrive between the final result and window close.
      // Callbacks belong to the Go instance which registered them.
      return function (...args) {
        if (!match.exited) return invoke.apply(this, args);
      };
    }
  }
  const go = new MatchGo();
  const instance = await WebAssembly.instantiate(compiledEngine, go.importObject);
  signal.throwIfAborted();
  const fs = runtime.fs;
  runtime.process.chdir('/ikemen');
  await fsCall(fs, 'mkdir', directory, 0o700);
  const specialPractice = practice && ['training','tutorials','trials'].includes(practice.mode);
  if(specialPractice && !(request.eventId.startsWith('practice:') && request.mode==='versusCpu' &&
      request.role==='host' && request.p1.controller==='human'))throw new Error('invalid_practice_context');
  async function writeText(file,text) {
    const fd=await fsCall(fs,'open',file,fs.constants.O_CREAT|fs.constants.O_WRONLY|fs.constants.O_TRUNC,0o600);
    try {
      const bytes=new TextEncoder().encode(text);
      if(await fsCall(fs,'write',fd,bytes,0,bytes.length,0)!==bytes.length)throw new Error('practice_file_incomplete');
    } finally {await fsCall(fs,'close',fd);}
  }
  // RoundState 1: Ikemen locks both players and stops the match clock.
  const fightDef='data/fight.def';
  const original=await readOutput(fs,fightDef,128000);
  const controlTime=/^([ \t]*ctrl\.time[ \t]*=[ \t]*)30(?=[ \t;\r\n]|$)/gim;
  if(original.match(controlTime)?.length!==1)throw new Error('unknown_round_timing');
  const rounds=original.replace(controlTime,(_,prefix)=>prefix+'180');
  await writeText(fightDef,spreadFightHud(mobileHud ? mobilePowerbarLayout(rounds) : rounds,hudOffsets));
  const debugFile='external/script/debug.lua';
  const debug=await readOutput(fs,debugFile,180000);
  const needsDojo=onInputState || specialPractice;
  if(needsDojo) {
    await writeText(directory+'/controls.json',JSON.stringify(specialPractice?practice:{}));
    if(practice?.lesson)await writeText(directory+'/check.lua',dojoCheck);
  }
  // Publish phase changes through the same per-bout FS as voyagePlayableFrame.
  // Countdown follows simulation ticks, never wall time or network speed.
  const introRuntime = `
local countdownPath = logPath:gsub('result%.txt$', 'countdown')
local lastCount
hook.add('loop', 'voyageRoundIntro', function()
    if matchStarted or roundState() ~= 1 then return end
    local ticks = gameVar('introtime')
    local count = ticks >= 180 and 4 or math.ceil(ticks / 60)
    if count == lastCount then return end
    local f = assert(io.open(countdownPath, 'w'))
    f:write(tostring(count))
    f:close()
    lastCount = count
end)
`;
  await writeText(debugFile,debug+introRuntime+(needsDojo ? '\n'+dojoRuntime : ''));
  if(specialPractice){
    const mainFile='external/script/main.lua',main=await readOutput(fs,mainFile,500000);
    const anchor="setGameMode('quickvs')";
    if(main.split(anchor).length!==2)throw new Error('unknown_practice_script');
    await writeText(mainFile,main.replace(anchor,"setGameMode('"+practice.mode+"')"));
    bout.args[bout.args.indexOf('-p2.ai')+1]='0';
    bout.args[bout.args.indexOf('-time')+1]='-1';
  }
  go.argv = ['ikemen', ...bout.args];
  const localConfig = directory + '/local.ini';
  if (request.mode==='local') {
    const defaults=await readOutput(fs,'save/config.ini',65536);
    const keymap='\n[Keys_P2]\nup=UP\ndown=DOWN\nleft=LEFT\nright=RIGHT\na=1\nb=2\nc=3\nx=4\ny=5\nz=6\nw=7\nstart=8\n';
    const fd=await fsCall(fs,'open',localConfig,fs.constants.O_CREAT|fs.constants.O_WRONLY|fs.constants.O_EXCL,0o600);
    try {
      const bytes=new TextEncoder().encode(defaults+keymap);
      if (await fsCall(fs,'write',fd,bytes,0,bytes.length,0)!==bytes.length) throw new Error('local_input_config_incomplete');
    } finally {await fsCall(fs,'close',fd);}
    go.argv.push('-config',localConfig);
  }
  const audioEvents = new AbortController();
  const resumeAudio = () => { if (!signal.aborted) runtime.__ikemenResumeAudio?.(); };
  for (const event of ['pointerdown','touchend','keydown']) {
    runtime.addEventListener?.(event,resumeAudio,{capture:true,passive:true,signal:audioEvents.signal});
  }
  let exitCode, started = false;
  go.exit = code => {
    exitCode = code;
    audioEvents.abort();
    runtime.VoyageIkemenLink?.detach();
    // The pinned Go browser runtime retains its last scheduler timeout on exit.
    // Cancel this instance's pending callbacks before its WASM stack is released.
    for (const timer of go._scheduledTimeouts.values()) clearTimeout(timer);
    go._scheduledTimeouts.clear();
  };

  // The original game loop creates this marker on the first playable frame.
  async function observeStart() {
    if (started || signal.aborted) return;
    try {
      await fsCall(fs, 'stat', directory + '/started');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      let count;
      try {
        count = await readOutput(fs, directory + '/countdown', 1, true);
      } catch (e) {
        if (e.code !== 'ENOENT') throw e;
      }
      if (!started && !signal.aborted && /^[1-4]$/.test(count) && count!==previousCount) {
        previousCount=count;
        onCountdown?.(Number(count));
      }
      return;
    }
    if (started || signal.aborted) return;
    started = true;
    onStarted?.({
      protocol: 1, eventId: request.eventId, matchId: request.matchId, nonce: request.nonce,
      type: 'match-started', data: {
        mode: bout.mode, p1Character: bout.p1Character, p2Character: bout.p2Character,
        stage: bout.stage, providerVersion: request.providerVersion,
      },
    });
  }
  let observeError, previousCount, readingInput=false, lastInput;
  const poll = setInterval(() => {
    if (!observeError && !started) observeStart().catch(error => { observeError = error; });
    if(started && onInputState && !readingInput){
      readingInput=true;
      readOutput(fs,directory+'/touch-state',64,true).then(value=>{
        if(value!==lastInput && !signal.aborted && /^-?1,-?1,\d+,[01]$/.test(value)){
          lastInput=value;
          onInputState(value.split(',').map(Number));
        }
      }).catch(()=>{
        // Facing and the on-screen prompt come from a transient HUD snapshot.
        // A missed snapshot is retried on the next poll. The engine owns the result.
      }).finally(()=>{readingInput=false;});
    }
  }, 100);
  try {
    await go.run(instance);
    signal.throwIfAborted();
    if (exitCode !== 0) throw new Error('engine_exited_without_result');
    if (observeError) throw observeError;
    await observeStart();
    if (!started) throw new Error('no_playable_round');
    const outcome = await readOutput(fs, directory + '/outcome', 3);
    if (!/^-?[0-2]$/.test(outcome)) throw new Error('invalid_match_outcome');
    const stats = await readOutput(fs, resultFile, 262144);
    signal.throwIfAborted();
    return matchResultMessage(request, bout, stats, Number(outcome));
  } finally {
    audioEvents.abort();
    clearInterval(poll);
    for (const file of [resultFile, localConfig, ...['started','countdown','outcome','controls.json','check.lua','touch-state'].map(name=>directory+'/'+name)]) {
      try { await fsCall(fs, 'unlink', file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    await fsCall(fs, 'rmdir', directory);
  }
}
