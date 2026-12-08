/**
 * Bridge for the original, remotely imported One Piexel runtime.
 * No fighter simulation, assets, move data, AI, or results are implemented here.
 * Contracts were checked against the current public scenes/online/app modules;
 * see ENGINE_SESSION_SOURCE_CONTRACTS.json in the implementation QA directory.
 */

const MODES = new Set(['local', 'versusCpu', 'cpuVsCpu', 'online']);
const ROLES = new Set(['host', 'guest', 'spectator']);
const PRIVATE_ROOM = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;
const REQUIRED_SCENES = ['SelectScene', 'VersusScene', 'FightScene', 'ResultsScene'];
const presentationTitles = new WeakMap();

// The audited provider gives Caribou the title of Franky's Coup de Vent move.
// Scope this one display field by fighter ID; never relabel that shared move
// string globally or replace any fighter, move, manifest, stat or animation.
export function applyCharacterPresentationTitles(roster) {
  const character = roster.find(entry => entry.id === 'caribou');
  if (!character) return () => {};
  let state = presentationTitles.get(character);
  if (state && character.title !== '濕髮') throw contractError('ENGINE_CHARACTER_LABEL_CHANGED', '原始角色稱號介面已變更。');
  if (!state) {
    if (character.title === '濕髮') return () => {};
    const descriptor = Object.getOwnPropertyDescriptor(character, 'title');
    if (character.title !== 'Coup de Vent' || !descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.writable) {
      throw contractError('ENGINE_CHARACTER_LABEL_CHANGED', '原始角色稱號介面已變更。');
    }
    state = { descriptor, users: 0 };
    character.title = '濕髮';
    presentationTitles.set(character, state);
  }
  state.users++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--state.users === 0) {
      Object.defineProperty(character, 'title', state.descriptor);
      presentationTitles.delete(character);
    }
  };
}

function contractError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function isInstance(value, Class) {
  return typeof Class === 'function' && value instanceof Class;
}

function normalizeRoomCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase().replace(/[\s-]/g, '');
  // Original tournament codes have a separate account/check-in workflow.
  // This integration uses private rooms only.
  return PRIVATE_ROOM.test(code) && !/^TR\d{4}$/.test(code) ? code : null;
}

function originalCharacter(roster, player, fallbackIndex) {
  const preferred = player?.character;
  if (preferred !== undefined) {
    if (typeof preferred !== 'string' || !roster.some(character => character.id === preferred)) {
      throw contractError('UNKNOWN_CHARACTER', '選擇的角色不在原始引擎名單中。');
    }
    return preferred;
  }
  return roster[fallbackIndex % roster.length].id;
}

/**
 * @param {{app: object, modules: object, request: object,
 *   post: (type: string, data: object) => void, signal?: AbortSignal}} options
 * @returns {{updateRoom: (update: object|string) => boolean,
 *   releaseInputs: () => void, dispose: (reason?: string) => void}}
 */
export function startEngineSession({ app, modules, request, post, signal, verifyCombatProfiles = false } = {}) {
  if (!app || typeof app.go !== 'function' || typeof app.tick !== 'function') {
    throw contractError('ENGINE_APP_UNAVAILABLE', '原始遊戲引擎尚未完成啟動。');
  }
  if (!request || !MODES.has(request.mode) || !ROLES.has(request.role)) {
    throw contractError('INVALID_REQUEST', '對戰模式或參與身分無效。');
  }
  if (typeof post !== 'function') {
    throw contractError('INVALID_CALLBACK', '缺少對戰事件接收器。');
  }
  const { scenes, online, characters, app: inputModule } = modules ?? {};
  if (!scenes || REQUIRED_SCENES.some(name => typeof scenes[name] !== 'function')) {
    throw contractError('ENGINE_API_CHANGED', '原始引擎的場景介面已變更。');
  }
  const roster = characters?.t ?? characters?.ROSTER;
  if (!Array.isArray(roster) || !roster.length || !roster.every(char => typeof char?.id === 'string')) {
    throw contractError('ENGINE_ROSTER_UNAVAILABLE', '無法取得原始角色名單。');
  }
  if (!request.p1 || !request.p2 || typeof request.providerVersion !== 'string' || !request.providerVersion) {
    throw contractError('INVALID_REQUEST', '缺少玩家資料或引擎版本。');
  }
  if (request.mode !== 'online' && request.role !== 'host') {
    throw contractError('INVALID_ROLE', '本機對戰須由建立者啟動。');
  }
  if (request.mode === 'online' && ['HostScene', 'JoinScene', 'OnlineResultsScene', 'OnlineSession']
    .some(name => typeof online?.[name] !== 'function')) {
    throw contractError('ENGINE_ONLINE_API_CHANGED', '原始引擎的連線介面已變更。');
  }

  const requestedCharacters = [
    originalCharacter(roster, request.p1, 0),
    originalCharacter(roster, request.p2, 1)
  ];
  // Board's paid draft is authoritative only when both fighter IDs are supplied.
  // Older callers without a completed draft retain the original selection flow.
  const charactersLocked = [request.p1, request.p2].every(player => typeof player.character === 'string' && player.character.length > 0);
  const reverseSides = request.mode === 'versusCpu' && request.p1.controller === 'cpu' && request.p2.controller === 'human';
  const engineToRequest = reverseSides ? ['p2', 'p1'] : ['p1', 'p2'];
  const engineCharacters = reverseSides ? [...requestedCharacters].reverse() : requestedCharacters;
  const originalGo = app.go;
  const originalTick = app.tick;
  const ownedScenes = new Set();
  const sessions = new Set();
  const protectedSessions = new WeakSet();
  const rooms = new Set();
  const startedScenes = new WeakSet();
  const configuredScenes = new WeakSet();
  const seenErrors = new Set();
  const networkRestorers = [];
  let disposed = false;
  let resultReported = false;
  let currentRoomCode = null;
  let announcedRoomCode = null;
  let networkJoinStarted = false;
  let lastFightSetup = null;

  const identity = {
    eventId: request.eventId,
    matchId: request.matchId,
    nonce: request.nonce
  };
  const emit = (type, data = {}) => {
    if (!disposed) post(type, { ...identity, providerVersion: request.providerVersion, mode: request.mode, ...data });
  };
  const reportError = (code, message) => {
    const key = `${code}:${message}`;
    if (!seenErrors.has(key)) {
      seenErrors.add(key);
      emit('error', { code, message });
    }
  };

  function releaseInputs() {
    // g is the original exported keyboard binding table; n clears its per-tick
    // gameplay input buffer. Key-up/blur also clear the original held-key set.
    const keyCodes = new Set();
    for (const bindings of inputModule?.g ?? []) {
      for (const values of Object.values(bindings ?? {})) {
        if (Array.isArray(values)) values.forEach(code => keyCodes.add(code));
      }
    }
    if (typeof window !== 'undefined') {
      if (typeof KeyboardEvent === 'function') {
        for (const code of keyCodes) window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
      }
      if (typeof Event === 'function') window.dispatchEvent(new Event('blur'));
    }
    inputModule?.n?.();
  }

  function dispose(reason = 'disposed') {
    if (disposed) return;
    // Publish closure before disabling callbacks. A successful result is never
    // inferred from closure, disconnect, cancellation, or an interrupted match.
    emit('closed', { reason: typeof reason === 'string' ? reason : 'disposed' });
    disposed = true;
    restorePresentationTitles();
    signal?.removeEventListener('abort', onAbort);
    releaseInputs();
    for (const scene of ownedScenes) {
      scene.abort?.abort?.();
      if (isInstance(scene, online?.HostScene) || isInstance(scene, online?.SpectatorHostScene)) scene.leave?.();
      scene.onExit?.();
    }
    for (const session of sessions) {
      session.closeAll?.();
      session.release?.();
      session.link?.close?.();
    }
    for (const room of rooms) room.close?.();
    for (const restore of networkRestorers) restore();
    if (app.go === hookedGo) app.go = originalGo;
    if (app.tick === hookedTick) app.tick = originalTick;
    if (ownedScenes.has(app.scene)) app.scene = null;
    if (ownedScenes.has(app.next)) app.next = null;
  }

  function onAbort() {
    dispose('aborted');
  }

  function setupData(setup) {
    if (!setup || !roster.some(char => char.id === setup.p1) || !roster.some(char => char.id === setup.p2)) return null;
    const byRequest = {
      [engineToRequest[0]]: setup.p1,
      [engineToRequest[1]]: setup.p2
    };
    return {
      p1Character: byRequest.p1,
      p2Character: byRequest.p2,
      stage: setup.stage
    };
  }

  function assertLockedSetup(setup) {
    if (charactersLocked && request.role !== 'spectator'
      && (!setup || setup.p1 !== engineCharacters[0] || setup.p2 !== engineCharacters[1])) {
      throw contractError('LOCKED_CHARACTER_MISMATCH', '對戰角色與已鎖定的抽籤結果不符。');
    }
  }

  function protectOnlineSession(session) {
    if (!charactersLocked || request.role === 'spectator' || protectedSessions.has(session)) return;
    if (session.side !== (request.role === 'host' ? 0 : 1)) {
      throw contractError('ENGINE_PLAYER_SIDE_CHANGED', '原始連線座位與本次玩家身分不符。');
    }
    const take = session.take;
    const send = session.send;
    const startSetup = session.startSetup;
    if (typeof take !== 'function' || typeof send !== 'function' || typeof startSetup !== 'function') {
      throw contractError('ENGINE_ONLINE_API_CHANGED', '原始連線選角介面已變更。');
    }
    const check = (message, side) => {
      if (message?.type === 'select' && message.char !== engineCharacters[side]) {
        throw contractError('LOCKED_CHARACTER_MISMATCH', '連線角色與已鎖定的抽籤結果不符。');
      }
      if (message?.type === 'start') assertLockedSetup(message);
    };
    session.take = function (...args) {
      const messages = take.apply(this, args);
      for (const message of messages) check(message, 1 - this.side);
      return messages;
    };
    session.send = function (message, ...args) {
      check(message, this.side);
      return send.call(this, message, ...args);
    };
    session.startSetup = function (message, ...args) {
      assertLockedSetup(message);
      return startSetup.call(this, message, ...args);
    };
    protectedSessions.add(session);
    networkRestorers.push(() => { session.take = take; session.send = send; session.startSetup = startSetup; });
  }

  function started(scene, setup) {
    if (startedScenes.has(scene) || resultReported) return;
    const details = setupData(setup);
    if (!details) return;
    if (verifyCombatProfiles) {
      const actors = (scene.rb?.state ?? scene.state)?.fighters;
      // Network spectators can receive the setup before the first snapshot.
      if (!actors?.length) return;
      if (actors.length !== 2 || actors[0].char !== setup.p1 || actors[1].char !== setup.p2) {
        throw contractError('COMBAT_PROFILE_MISMATCH', '實際出戰角色與選角不符，請返回選角。');
      }
    }
    startedScenes.add(scene);
    lastFightSetup = { ...setup };
    emit('match-started', { ...details, roomCode: currentRoomCode, role: request.role });
  }

  function reportResult(winner, setup, details = {}) {
    if (resultReported || (winner !== 0 && winner !== 1 && winner !== 2)) return;
    if (verifyCombatProfiles && (!lastFightSetup || lastFightSetup.p1 !== setup?.p1 || lastFightSetup.p2 !== setup?.p2)) {
      throw contractError('COMBAT_PROFILE_MISMATCH', '賽果的出戰角色與開場不一致。');
    }
    const charactersAndStage = setupData(setup);
    if (!charactersAndStage) return;
    // 2 is the original engine's draw value. No Board winner is invented.
    resultReported = true;
    releaseInputs();
    emit('match-result', {
      winnerSide: winner === 2 ? 2 : reverseSides ? 1 - winner : winner,
      draw: winner === 2,
      ...charactersAndStage,
      roomCode: currentRoomCode,
      role: request.role,
      ...details
    });
  }

  function rememberRoom(room) {
    if (!room) return;
    rooms.add(room);
    const code = normalizeRoomCode(room.code);
    if (!code) {
      reportError('INVALID_ENGINE_ROOM', '原始引擎傳回的私人房間代碼無效。');
      return;
    }
    currentRoomCode = code;
    if (request.role === 'host' && announcedRoomCode !== code) {
      announcedRoomCode = code;
      emit('room-created', { roomCode: code });
    }
  }

  function configureScene(scene) {
    if (!scene || configuredScenes.has(scene)) return;
    configuredScenes.add(scene);
    ownedScenes.add(scene);
    if (charactersLocked && request.role !== 'spectator' && scene.setup) assertLockedSetup(scene.setup);
    if (isInstance(scene, online?.HostScene)) {
      // HostScene.listen receives the actual live room returned by PeerJS.
      const listen = scene.listen;
      if (typeof listen !== 'function') throw contractError('ENGINE_ONLINE_API_CHANGED', '原始房間建立介面已變更。');
      scene.listen = function (room) {
        if (disposed) {
          room?.close?.();
          return;
        }
        rememberRoom(room);
        return listen.call(this, room);
      };
    }
    if (request.mode === 'cpuVsCpu' && isInstance(scene, scenes.FightScene)) {
      if (!scene.cpu?.[1] || typeof scene.cpu[1].next !== 'function') {
        throw contractError('CPU_MODE_UNAVAILABLE', '原始引擎目前無法建立電腦控制器。');
      }
      // FightScene's original versusCpu constructor creates one real controller.
      // Obtain a second independent controller through that same constructor;
      // its original tick already supports cpu[side].next(state, side) for both
      // sides. The donor's match is never ticked and never supplies a result.
      const donor = new scenes.FightScene(app, { ...scene.setup, mode: 'versusCpu' });
      if (!donor.cpu?.[1] || typeof donor.cpu[1].next !== 'function' || donor.cpu[1] === scene.cpu[1]) {
        throw contractError('CPU_MODE_UNAVAILABLE', '無法取得兩個獨立的原始電腦控制器。');
      }
      scene.cpu[0] = donor.cpu[1];
    }
    const session = scene.session;
    if (session && typeof session.take === 'function' && session.link) {
      sessions.add(session);
      protectOnlineSession(session);
      if (session.room) rememberRoom(session.room);
      currentRoomCode = normalizeRoomCode(session.code) ?? currentRoomCode;
      if (request.role === 'spectator' && isInstance(session, online?.OnlineSession)) {
        // The original spectator UI offers seat swaps. Board spectators must
        // remain observers for this request, so do not promote them to a seat.
        throw contractError('SPECTATOR_ROLE_CHANGED', '此對戰身分僅可觀戰。');
      }
      if (isInstance(scene, online?.OnlineSelectScene)) {
        const preferred = request[session.side === 0 ? 'p1' : 'p2']?.character;
        const index = preferred ? roster.findIndex(char => char.id === preferred) : -1;
        if (index >= 0 && scene.mine) scene.mine.index = index;
        if (charactersLocked && request.role !== 'spectator') {
          if (!Array.isArray(scene.cursors) || scene.cursors.length !== 2
            || typeof scenes.lockPick !== 'function' || typeof scene.announce !== 'function'
            || typeof scene.tick !== 'function') {
            throw contractError('ENGINE_ONLINE_API_CHANGED', '原始角色鎖定介面已變更。');
          }
          for (let side = 0; side < 2; side++) scene.cursors[side].index = roster.findIndex(char => char.id === engineCharacters[side]);
          const lockMine = () => {
            scene.mine.index = roster.findIndex(char => char.id === engineCharacters[session.side]);
            if (!scene.mine.locked) scenes.lockPick(scene.mine);
          };
          const announce = scene.announce;
          const tick = scene.tick;
          scene.announce = function (...args) { lockMine(); return announce.apply(this, args); };
          // Let the original tick receive the peer's real select/ready/stage/start
          // messages. Selection input cannot unlock or replace a paid draft.
          scene.tick = function () { lockMine(); return tick.call(this, []); };
          lockMine();
        }
      }
      if (charactersLocked && request.role !== 'spectator' && isInstance(scene, online?.OnlineStageScene)) {
        assertLockedSetup(scene);
        const tick = scene.tick;
        if (typeof tick !== 'function') throw contractError('ENGINE_ONLINE_API_CHANGED', '原始場地同步介面已變更。');
        // Original stage changes, confirmation, seed and synchronization remain
        // intact; its Back action must not reopen the free character selector.
        scene.tick = function (events = []) { return tick.call(this, events.filter(event => event.action !== 'back')); };
      }
    }
  }

  function observeScene(scene) {
    if (!scene || disposed) return;
    const localFight = request.mode !== 'online' && isInstance(scene, scenes.FightScene);
    const networkPlayerFight = request.mode === 'online' && request.role !== 'spectator'
      && isInstance(scene.session, online?.OnlineSession) && scene.rb?.state && scene.setup;
    const observerFight = request.mode === 'online' && request.role === 'spectator'
      && scene.session && !isInstance(scene.session, online?.OnlineSession)
      && scene.session.link && scene.feed && scene.state && scene.setup;
    if (localFight && scene.ready !== false) started(scene, scene.setup);
    if (networkPlayerFight || observerFight) started(scene, scene.setup);
    if (isInstance(scene, scenes.ResultsScene) && request.mode !== 'online') {
      reportResult(scene.winner, scene.setup ?? lastFightSetup);
    }
    if (isInstance(scene, online?.OnlineResultsScene) && request.mode === 'online' && request.role !== 'spectator') {
      reportResult(scene.winner, scene.setup ?? lastFightSetup);
    }
    if (observerFight && scene.state.phase === 'matchEnd') {
      reportResult(scene.state.winner, scene.setup, { observed: true });
    }
    if (typeof scene.error === 'string' && scene.error) reportError('ENGINE_CONNECTION_ERROR', scene.error);
    if (isInstance(scene, online?.NetNoticeScene) && typeof scene.message === 'string') {
      reportError('ENGINE_CONNECTION_CLOSED', scene.message);
    }
    if (!resultReported && ownedScenes.has(scene) && (isInstance(scene, scenes.MainMenuScene)
      || isInstance(scene, scenes.TitleScene) || isInstance(scene, online?.VersusMenuScene))) {
      dispose('left-match');
    }
  }

  function hookedGo(scene, immediate) {
    if (disposed) return;
    try {
      if (charactersLocked && request.mode !== 'online' && isInstance(scene, scenes.SelectScene)) {
        scene = new scenes.VersusScene(app, lockedLocalSetup());
      }
      configureScene(scene);
      observeScene(scene);
      if (disposed) return;
      return originalGo.call(this, scene, immediate);
    } catch (error) {
      reportError(error.code ?? 'ENGINE_SCENE_ERROR', error.message ?? '原始引擎切換場景失敗。');
      dispose('engine-error');
      throw error;
    }
  }

  function hookedTick(...args) {
    if (disposed) return;
    try {
      const value = originalTick.apply(this, args);
      observeScene(this.current ?? this.scene);
      return value;
    } catch (error) {
      reportError(error.code ?? 'ENGINE_RUNTIME_ERROR', error.message ?? '原始引擎執行失敗。');
      dispose('engine-error');
      throw error;
    }
  }

  function updateRoom(update) {
    if (disposed || request.mode !== 'online' || request.role === 'host' || resultReported) return false;
    if (typeof update === 'object' && update !== null) {
      if (update.protocol !== request.protocol || update.eventId !== request.eventId
        || update.matchId !== request.matchId || update.nonce !== request.nonce) return false;
    }
    const code = normalizeRoomCode(typeof update === 'string' ? update : update?.roomCode);
    if (!code) {
      reportError('INVALID_ROOM_CODE', '私人房間代碼無效。');
      return false;
    }
    if (networkJoinStarted) return code === currentRoomCode;
    currentRoomCode = code;
    networkJoinStarted = true;
    // auto=true enters the given private room; spectate=true uses the original
    // observer path rather than a player controller or public matchmaking.
    app.go(new online.JoinScene(app, code, true, request.role === 'spectator'), true);
    return true;
  }

  const restorePresentationTitles = applyCharacterPresentationTitles(roster);
  app.go = hookedGo;
  app.tick = hookedTick;
  const handle = { updateRoom, releaseInputs, dispose };
  if (signal?.aborted) {
    dispose('aborted');
    return handle;
  }
  signal?.addEventListener('abort', onAbort, { once: true });
  function lockedLocalSetup() {
    if (charactersLocked && typeof scenes.p !== 'function') {
      throw contractError('ENGINE_API_CHANGED', '原始隨機場地介面已變更。');
    }
    return {
      mode: request.mode === 'local' ? 'versus' : 'versusCpu',
      p1: engineCharacters[0], p2: engineCharacters[1],
      stage: typeof scenes.p === 'function' ? scenes.p() : 'marineford', cpuLevel: 2
    };
  }
  try {
    emit('ready', { role: request.role, waitingForRoom: request.mode === 'online' && request.role !== 'host' && !request.roomCode });
    if (request.mode === 'online') {
      if (request.role === 'host') app.go(new online.HostScene(app), true);
      else if (request.roomCode) updateRoom({ ...request, roomCode: request.roomCode });
    } else {
      const practice = request.mode === 'versusCpu' && !charactersLocked && request.eventId.startsWith('practice:');
      const mode = practice ? 'training' : request.mode === 'local' ? 'versus' : 'versusCpu';
      const setup = lockedLocalSetup();
      // A completed Board draft goes straight to the original introduction and
      // FightScene. Legacy callers retain the original human selector.
      app.go(charactersLocked || request.mode === 'cpuVsCpu'
        ? new scenes.VersusScene(app, setup)
        : new scenes.SelectScene(app, mode, setup), true);
    }
  } catch (error) {
    reportError(error.code ?? 'ENGINE_START_ERROR', error.message ?? '無法開始原始引擎對戰。');
    dispose('engine-error');
    throw error;
  }
  return handle;
}
