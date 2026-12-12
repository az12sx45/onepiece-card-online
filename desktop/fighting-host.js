'use strict';

// This bridge transports bounded scene messages. Board, never this process,
// decides authority, consensus, rewards and turn continuation.
const crypto = require('node:crypto');
const path = require('node:path');
const OFFICIAL_ORIGIN = 'https://onepiece-card-online.onrender.com';
const PROVIDER_ORIGIN = 'https://www.one-piexel.gg';
const ENTRY_PATH = '/board-fighting/index.html';
const MODES = new Set(['online', 'local', 'versusCpu', 'cpuVsCpu']);
const ROLES = new Set(['host', 'guest', 'spectator']);
const MESSAGE_TYPES = new Set(['ready', 'room-created', 'match-started', 'match-result', 'closed', 'error']);
const ID = /^[A-Za-z0-9_.:-]{1,128}$/;
const LABEL = /^[^\u0000-\u001f\u007f]{1,80}$/u;
const VERSION = /^[^\u0000-\u001f\u007f]{1,128}$/u;
const ROOM = /^[A-Za-z0-9_-]{1,64}$/;

function record(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  return Object.keys(value).every(key => keys.includes(key));
}
function small(value, limit = 8192) {
  try { return Buffer.byteLength(JSON.stringify(value), 'utf8') <= limit; } catch { return false; }
}
function player(value) {
  if (!record(value, ['playerId', 'name', 'controller', 'character']) || typeof value.playerId !== 'string' || !ID.test(value.playerId) ||
      typeof value.name !== 'string' || !LABEL.test(value.name) || !['human', 'cpu'].includes(value.controller) ||
      value.character !== undefined && (typeof value.character !== 'string' || !ID.test(value.character))) return null;
  return { playerId: value.playerId, name: value.name, controller: value.controller,
    ...(value.character === undefined ? {} : { character: value.character }) };
}
function normalizeRequest(value) {
  if (!record(value, ['protocol', 'eventId', 'matchId', 'role', 'mode', 'roomCode', 'p1', 'p2', 'providerVersion']) ||
      !small(value, 8192) || value.protocol !== 1 || typeof value.eventId !== 'string' || !ID.test(value.eventId) ||
      typeof value.matchId !== 'string' || !ID.test(value.matchId) ||
      !MODES.has(value.mode) || !ROLES.has(value.role) ||
      (value.roomCode !== null && value.roomCode !== undefined && (typeof value.roomCode !== 'string' || !ROOM.test(value.roomCode)))) return null;
  if (value.providerVersion !== undefined && (typeof value.providerVersion !== 'string' || !VERSION.test(value.providerVersion))) return null;
  const p1 = player(value.p1), p2 = player(value.p2);
  if (!p1 || !p2 || p1.playerId === p2.playerId) return null;
  return { protocol: 1, eventId: value.eventId, matchId: value.matchId, role: value.role,
    mode: value.mode, roomCode: value.roomCode ?? null, p1, p2,
    ...(value.providerVersion === undefined ? {} : { providerVersion: value.providerVersion }) };
}
function normalizeMessage(value, request) {
  if (!record(value, ['protocol', 'eventId', 'matchId', 'nonce', 'type', 'data']) || !small(value) ||
      value.protocol !== 1 || value.eventId !== request.eventId || value.matchId !== request.matchId ||
      value.nonce !== request.nonce || !MESSAGE_TYPES.has(value.type)) return null;
  const data = value.data ?? {};
  const fields = {
    ready: ['providerVersion', 'locale'], 'room-created': ['roomCode'],
    'match-started': ['mode', 'p1Character', 'p2Character', 'stage', 'providerVersion'],
    'match-result': ['winnerSide', 'mode', 'p1Character', 'p2Character', 'stage', 'providerVersion'],
    closed: ['reason'], error: ['code', 'message']
  }[value.type];
  if (!record(data, fields)) return null;
  for (const key of ['p1Character', 'p2Character', 'stage', 'code']) {
    if (data[key] !== undefined && (typeof data[key] !== 'string' ||
        !(value.type === 'match-started' && data[key] === '') && !ID.test(data[key]))) return null;
  }
  if (data.providerVersion !== undefined && (typeof data.providerVersion !== 'string' || !VERSION.test(data.providerVersion) ||
      request.providerVersion !== undefined && data.providerVersion !== request.providerVersion)) return null;
  if (value.type === 'ready' && (data.locale !== 'zh-TW' || typeof data.providerVersion !== 'string')) return null;
  if (value.type === 'match-started' && (data.mode !== request.mode || typeof data.providerVersion !== 'string')) return null;
  if (data.mode !== undefined && data.mode !== request.mode) return null;
  if (data.roomCode !== undefined && (typeof data.roomCode !== 'string' || !ROOM.test(data.roomCode))) return null;
  if (value.type === 'room-created' && (request.mode !== 'online' || request.role !== 'host' || !data.roomCode)) return null;
  if (value.type === 'closed' && typeof data.reason !== 'string') return null;
  if (value.type === 'error' && (typeof data.code !== 'string' || !ID.test(data.code) || typeof data.message !== 'string')) return null;
  if (value.type === 'match-result' && (!Number.isInteger(data.winnerSide) || data.winnerSide < 0 ||
      data.winnerSide > 2 || data.mode !== request.mode ||
      !['p1Character', 'p2Character', 'stage'].every(key => typeof data[key] === 'string' && ID.test(data[key])) ||
      typeof data.providerVersion !== 'string' || !VERSION.test(data.providerVersion))) return null;
  for (const key of ['reason', 'message']) {
    if (data[key] !== undefined && (typeof data[key] !== 'string' || data[key].length > (key === 'message' ? 1024 : 240) || /[\u0000-\u001f\u007f]/.test(data[key]))) return null;
  }
  return { protocol: 1, eventId: request.eventId, matchId: request.matchId, nonce: request.nonce,
    type: value.type, data: JSON.parse(JSON.stringify(data)) };
}
function cleanUrl(value) {
  try {
    const u = new URL(value);
    return u.username || u.password ? null : u;
  } catch { return null; }
}
function isViewerUrl(value, origin = OFFICIAL_ORIGIN) {
  const u = cleanUrl(value);
  return !!u && u.origin === origin && u.pathname === ENTRY_PATH && !u.search && !u.hash;
}
function allowedResource(details, origin = OFFICIAL_ORIGIN) {
  const u = cleanUrl(details.url);
  if (!u || !['GET', 'HEAD'].includes(details.method || 'GET')) return false;
  if (details.resourceType === 'mainFrame') return isViewerUrl(details.url, origin);
  if (details.resourceType === 'subFrame') return false;
  if (u.protocol === 'blob:') return u.origin === origin;
  if (u.protocol === 'data:') return ['image', 'media', 'font'].includes(details.resourceType);
  if (u.origin === origin) return u.pathname.startsWith('/board-fighting/') ||
    (u.pathname === '/api/board-fighting/provider' && !u.search && (details.method || 'GET') === 'GET');
  if (u.origin === PROVIDER_ORIGIN) return true;
  return ['https://0.peerjs.com', 'wss://0.peerjs.com'].includes(u.origin) &&
    (u.pathname === '/peerjs' || u.pathname.startsWith('/peerjs/'));
}

function createFightingHost({ WebContentsView, session, ipcMain, getBoardWindow, isBoardAuthorized,
  origin = OFFICIAL_ORIGIN, preload = path.join(__dirname, 'fighting-viewer-preload.js'),
  show = true, getOfflinePack, onOfflineFailure } = {}) {
  // origin is an app-owned construction option for isolated QA, never an IPC input.
  const parsedOrigin = cleanUrl(origin);
  if (!parsedOrigin || parsedOrigin.origin !== origin || !['https:', 'http:'].includes(parsedOrigin.protocol)) throw new Error('invalid fighting host origin');
  const slots = new Map(), viewers = new Map(), terminalHistory = new Map(), owners = new Map();
  let disposed = false;
  const channels = ['fighting:available', 'fighting:open', 'fighting:poll', 'fighting:close', 'fighting:update-room'];
  function owner(event) {
    const window = getBoardWindow();
    if (disposed || !window || window.isDestroyed() || event.sender !== window.webContents ||
        !event.senderFrame || event.senderFrame !== event.sender.mainFrame || !isBoardAuthorized(event)) return null;
    return window;
  }
  function sameBinding(value, slot) {
    return record(value, ['eventId', 'matchId', 'nonce', 'roomCode']) && small(value, 512) &&
      value.eventId === slot.request.eventId && value.matchId === slot.request.matchId && value.nonce === slot.request.nonce;
  }
  function bindingKey(value) { return `${value?.eventId}\u0000${value?.matchId}\u0000${value?.nonce}`; }
  function archiveTerminal(ownerId, slot) {
    if (!slot.queue.length) return;
    const history = terminalHistory.get(ownerId) || new Map();
    history.set(bindingKey(slot.request), { request: slot.request, queue: slot.queue, closed: true });
    while (history.size > 8) history.delete(history.keys().next().value);
    terminalHistory.set(ownerId, history);
  }
  function push(slot, type, data) {
    if (slot.queue.length >= 32) return false;
    slot.queue.push({ protocol: 1, eventId: slot.request.eventId, matchId: slot.request.matchId,
      nonce: slot.request.nonce, type, data });
    return true;
  }
  async function dispatch(slot, name, detail) {
    const contents = slot.contents;
    if (!contents || contents.isDestroyed()) return;
    const code = `window.dispatchEvent(new CustomEvent(${JSON.stringify(name)}, {detail:${JSON.stringify(detail)}}));void 0;`;
    await Promise.race([contents.executeJavaScript(code).catch(() => {}),
      new Promise(resolve => { const timer = setTimeout(resolve, 200); timer.unref?.(); })]);
  }
  function closeSlot(slot, reason) {
    if (slot.closePromise) return slot.closePromise;
    slot.closing = true;
    slot.closePromise = (async () => {
      slot.ownerContents.removeListener('did-start-navigation', slot.onOwnerNavigate);
      for (const [target, eventName, callback] of slot.listeners) target.removeListener(eventName, callback);
      slot.listeners.length = 0;
      const view = slot.view, contents = slot.contents;
      if (contents) viewers.delete(contents.id);
      await dispatch(slot, 'po-fighting-release-inputs', { reason });
      if (!slot.board.isDestroyed() && view) slot.board.contentView.removeChildView(view);
      if (contents && !contents.isDestroyed()) {
        // A WebContentsView is not owned/destroyed automatically by its window.
        // Bypass beforeunload so a provider page cannot retain input or the view.
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { contents.removeListener('destroyed', done); reject(new Error('viewer_close_timeout')); }, 2000);
          const done = () => { clearTimeout(timer); resolve(); };
          contents.once('destroyed', done);
          contents.close({ waitForBeforeUnload: false });
          if (contents.isDestroyed()) done();
        });
      }
      slot.view = null;
      slot.closed = true;
      // Only actual detach + destroyed WebContents permits the terminal receipt.
      if (slot.queue.length >= 32) slot.queue.shift();
      push(slot, 'closed', { reason });
      if (slot.offlinePack) slot.session.protocol.unhandle(parsedOrigin.protocol.slice(0, -1));
      slot.session.webRequest.onBeforeRequest(null);
      slot.session.webRequest.onBeforeSendHeaders(null);
      slot.session.webRequest.onHeadersReceived(null);
      await slot.session.clearStorageData().catch(() => {});
      await slot.session.clearCache().catch(() => {});
      if (!slot.board.isDestroyed() && !slot.ownerContents.isDestroyed() && slot.board.isFocused()) slot.ownerContents.focus();
    })();
    return slot.closePromise;
  }
  function viewerSlot(event) {
    const slot = viewers.get(event.sender.id);
    return slot && !slot.closed && !slot.closing && event.sender === slot.contents &&
      event.senderFrame && event.senderFrame === event.sender.mainFrame && isViewerUrl(event.senderFrame.url, origin) ? slot : null;
  }
  ipcMain.on('fighting:viewer-bootstrap', event => {
    const slot = viewerSlot(event);
    event.returnValue = slot ? { ...slot.request, p1: { ...slot.request.p1 }, p2: { ...slot.request.p2 } } : null;
  });
  ipcMain.on('fighting:viewer-message', (event, value) => {
    const slot = viewerSlot(event);
    if (!slot) return;
    const message = normalizeMessage(value, slot.request);
    if (!message) return;
    if (message.type === 'closed') { closeSlot(slot, 'viewer-closed').catch(() => {}); return; }
    if (message.type !== 'error' && slot.seen.has(message.type)) return;
    if (message.type === 'error' && ++slot.errors > 8) return;
    slot.seen.add(message.type);
    push(slot, message.type, message.data);
  });
  ipcMain.handle('fighting:available', event => !!owner(event));
  ipcMain.handle('fighting:open', async (event, value) => {
    const board = owner(event), request = normalizeRequest(value);
    if (!board) return { opened: false, error: 'unauthorized_board' };
    if (!request) return { opened: false, error: 'invalid_request' };
    const prior = slots.get(board.webContents.id);
    if (prior?.closing && !prior.closed) return { opened: false, error: 'viewer_closing' };
    if (prior && !prior.closed) {
      if (JSON.stringify(prior.input) === JSON.stringify(request)) return { opened: true, nonce: prior.request.nonce, alreadyOpen: true };
      return { opened: false, error: 'viewer_busy' };
    }
    if (prior?.view) return { opened: false, error: 'viewer_closing' };
    if (prior) archiveTerminal(board.webContents.id, prior);
    let offlinePack;
    if (getOfflinePack) {
      offlinePack = await getOfflinePack(request.providerVersion);
      if (!offlinePack) {
        return { opened: false, error: '請先從啟動器下載管理安裝或修復 OPFA 格鬥素材。' };
      }
      if ((slots.get(board.webContents.id) || null) !== (prior || null)) return { opened: false, error: 'viewer_busy' };
    }
    const nonce = crypto.randomBytes(32).toString('hex');
    const targetSession = session.fromPartition(`onepiece-fighting-${nonce}`, { cache: false });
    if (offlinePack) {
      targetSession.protocol.handle(parsedOrigin.protocol.slice(0, -1), async req => {
        const url = cleanUrl(req.url);
        if (!url || url.hash) return new Response(null, { status: 404 });
        if (url.origin !== origin) {
          if (request.mode === 'online' && url.origin === 'https://0.peerjs.com' &&
              (url.pathname === '/peerjs' || url.pathname.startsWith('/peerjs/'))) {
            return targetSession.fetch(req, { bypassCustomProtocolHandlers: true, redirect: 'error' });
          }
          return new Response(null, { status: 404 });
        }
        if (url.search) return new Response(null, { status: 404 });
        // Only multiplayer needs live ICE credentials. All viewer assets stay on the pinned pack.
        if (request.mode === 'online' && req.method === 'GET' && url.pathname === '/board-fighting/ice') {
          return targetSession.fetch(req, { bypassCustomProtocolHandlers: true, redirect: 'error' });
        }
        const response = await offlinePack.serve(req.method, url.pathname, req.headers);
        if (response.status === 503) onOfflineFailure?.();
        return response;
      });
    }
    targetSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
    targetSession.setPermissionCheckHandler(() => false);
    targetSession.setDevicePermissionHandler?.(() => false);
    targetSession.on('will-download', event => event.preventDefault());
    targetSession.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => callback({ cancel: !allowedResource(details, origin) ||
      (offlinePack && request.mode !== 'online' && cleanUrl(details.url)?.origin === 'wss://0.peerjs.com') }));
    targetSession.webRequest.onBeforeSendHeaders((details, callback) => {
      const headers = { ...details.requestHeaders };
      for (const name of Object.keys(headers)) if (['cookie', 'authorization', 'proxy-authorization'].includes(name.toLowerCase())) delete headers[name];
      callback({ requestHeaders: headers });
    });
    targetSession.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...details.responseHeaders };
      for (const name of Object.keys(headers)) if (name.toLowerCase() === 'set-cookie') delete headers[name];
      callback({ responseHeaders: headers });
    });
    const view = new WebContentsView({
      webPreferences: { preload, session: targetSession, nodeIntegration: false, nodeIntegrationInSubFrames: false,
        contextIsolation: true, sandbox: true, webSecurity: true, allowRunningInsecureContent: false,
        webviewTag: false, navigateOnDragDrop: false, spellcheck: false, devTools: false } });
    view.setBackgroundColor('#071b27');
    const slot = { input: request, request: { ...request, nonce }, view, contents: view.webContents, board, session: targetSession, ownerContents: board.webContents,
      offlinePack, queue: [], seen: new Set(), errors: 0, closed: false, closing: false, listeners: [] };
    slots.set(board.webContents.id, slot);
    viewers.set(view.webContents.id, slot);
    const listen = (target, eventName, callback) => { target.on(eventName, callback); slot.listeners.push([target, eventName, callback]); };
    const release = reason => dispatch(slot, 'po-fighting-release-inputs', { reason }).catch(() => {});
    const layout = () => {
      if (slot.closed || slot.closing || board.isDestroyed()) return;
      const [width, height] = board.getContentSize();
      view.setBounds({ x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, height) });
    };
    board.contentView.addChildView(view);
    layout();
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    for (const eventName of ['will-navigate', 'will-frame-navigate', 'will-redirect']) {
      view.webContents.on(eventName, (event, legacyUrl) => {
        if (!isViewerUrl(event.url ?? legacyUrl, origin) || event.isMainFrame === false) event.preventDefault();
      });
    }
    view.webContents.on('will-attach-webview', event => event.preventDefault());
    view.webContents.once('render-process-gone', () => closeSlot(slot, 'renderer-gone').catch(() => {}));
    view.webContents.once('destroyed', () => { if (!slot.closing) closeSlot(slot, 'viewer-destroyed').catch(() => {}); });
    listen(view.webContents, 'blur', () => release('blur'));
    listen(board, 'blur', () => release('blur'));
    listen(board, 'hide', () => release('hide'));
    listen(board, 'minimize', () => release('minimize'));
    for (const eventName of ['resize', 'enter-full-screen', 'leave-full-screen']) listen(board, eventName, () => { layout(); release('resize'); });
    listen(board, 'focus', () => { if (!slot.closing && !view.webContents.isDestroyed()) view.webContents.focus(); });
    slot.onOwnerNavigate = (_event, _url, isInPlace, isMainFrame) => {
      if (isMainFrame && !isInPlace) closeSlot(slot, 'board-navigation').catch(() => {});
    };
    if (!owners.has(board.webContents.id)) {
      const ownerId = board.webContents.id, ownerContents = board.webContents;
      const onDestroyed = () => {
        const current = slots.get(ownerId);
        Promise.resolve(current && closeSlot(current, 'board-destroyed')).catch(() => {}).finally(() => {
          slots.delete(ownerId); terminalHistory.delete(ownerId); owners.delete(ownerId);
        });
      };
      owners.set(ownerId, { contents: ownerContents, onDestroyed });
      ownerContents.once('destroyed', onDestroyed);
    }
    board.webContents.on('did-start-navigation', slot.onOwnerNavigate);
    view.webContents.loadURL(origin + ENTRY_PATH).then(() => {
      if (slot.closed) return;
      if (show && !board.isDestroyed() && board.isVisible()) view.webContents.focus();
    }).catch(async () => {
      if (slot.closed) return;
      push(slot, 'error', { code: 'viewer_load_failed', message: '格鬥畫面載入失敗。' });
      await closeSlot(slot, 'load-failed');
    });
    // Allocation is immediate; ready/error/closed is delivered through poll.
    // This lets Board cancel a slow or unreachable viewer before it loads.
    return { opened: true, nonce };
  });
  ipcMain.handle('fighting:poll', (event, value) => {
    const board = owner(event);
    if (!board) return [];
    const current = slots.get(board.webContents.id), history = terminalHistory.get(board.webContents.id);
    const slot = current && sameBinding(value, current) ? current : history?.get(bindingKey(value));
    if (!slot || !sameBinding(value, slot)) return [];
    const messages = slot.queue.splice(0, 32);
    if (slot !== current) history.delete(bindingKey(value));
    return messages;
  });
  ipcMain.handle('fighting:close', async (event, value) => {
    const board = owner(event), slot = board && slots.get(board.webContents.id);
    if (!slot || !sameBinding(value, slot)) return { closed: false, error: 'stale_binding' };
    await closeSlot(slot, 'board-closed');
    return { closed: true };
  });
  ipcMain.handle('fighting:update-room', async (event, value) => {
    const board = owner(event), slot = board && slots.get(board.webContents.id);
    if (!slot || slot.closed || !sameBinding(value, slot) || slot.request.mode !== 'online' ||
        typeof value.roomCode !== 'string' || !ROOM.test(value.roomCode)) return { updated: false, error: 'stale_or_invalid_binding' };
    slot.request.roomCode = value.roomCode;
    await dispatch(slot, 'po-fighting-room-update', { protocol: 1, eventId: slot.request.eventId,
      matchId: slot.request.matchId, nonce: slot.request.nonce, roomCode: value.roomCode });
    return { updated: true };
  });
  return {
    closeOwner: ownerWindow => { const slot = ownerWindow && slots.get(ownerWindow.webContents.id); return slot ? closeSlot(slot, 'board-closed') : Promise.resolve(); },
    async dispose() { disposed = true; await Promise.all([...slots.values()].map(slot => closeSlot(slot, 'host-shutdown'))); slots.clear();
      for (const { contents, onDestroyed } of owners.values()) contents.removeListener('destroyed', onDestroyed);
      owners.clear(); terminalHistory.clear();
      for (const channel of channels) ipcMain.removeHandler(channel);
      ipcMain.removeAllListeners('fighting:viewer-bootstrap'); ipcMain.removeAllListeners('fighting:viewer-message'); },
    // No remote renderer receives this handle. It supports bounded native QA only.
    inspect: () => [...slots.values()].map(slot => ({ request: slot.request, closed: slot.closed,
      queueLength: slot.queue.length, view: slot.view, ownerWindow: slot.board, closing: slot.closing, session: slot.session }))
  };
}

module.exports = { createFightingHost, normalizeRequest, normalizeMessage, allowedResource, isViewerUrl };
