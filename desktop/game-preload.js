'use strict';

const { contextBridge, ipcRenderer } = require('electron');

if (process.isMainFrame && window.location.origin === 'https://onepiece-card-online.onrender.com' &&
    window.location.pathname === '/board_game.html') {
  const openings = new Map();
  const key = value => `${String(value?.eventId || '')}\u0000${String(value?.matchId || '')}`;
  const binding = value => ({ eventId: value?.eventId, matchId: value?.matchId,
    nonce: value?.nonce ?? openings.get(key(value)) });
  contextBridge.exposeInMainWorld('POFightingBridge', Object.freeze({
    protocol: 1,
    available: () => ipcRenderer.invoke('fighting:available'),
    open: async request => {
      const result = await ipcRenderer.invoke('fighting:open', request);
      if (result?.opened && typeof result.nonce === 'string') openings.set(key(request), result.nonce);
      return result;
    },
    // Capture the nonce before invoking IPC. An old async close/update cannot
    // silently target a newly opened instance of the same persistent match.
    poll: value => ipcRenderer.invoke('fighting:poll', binding(value)),
    close: value => ipcRenderer.invoke('fighting:close', binding(value)),
    updateRoom: value => ipcRenderer.invoke('fighting:update-room', { ...binding(value), roomCode: value?.roomCode })
  }));
}

try {
  const payload = ipcRenderer.sendSync('game:get-bootstrap') || {};
  const clearKeys = Array.isArray(payload.clearKeys) ? payload.clearKeys : [];
  for (const key of clearKeys) {
    if (typeof key === 'string') window.localStorage.removeItem(key);
  }
  const keys = payload.keys && typeof payload.keys === 'object' ? payload.keys : {};
  for (const [key, value] of Object.entries(keys)) {
    if (typeof key === 'string' && typeof value === 'string') window.localStorage.setItem(key, value);
  }
  window.localStorage.setItem('op_desktop_launcher', '1');
  if (typeof payload.cardMatchReturn?.room === 'string' && Number.isFinite(payload.cardMatchReturn.until)) {
    window.sessionStorage.setItem('op_resume_block_room', payload.cardMatchReturn.room);
    window.sessionStorage.setItem('op_resume_block_until', String(payload.cardMatchReturn.until));
    window.sessionStorage.removeItem('op_pending_join_room');
    window.sessionStorage.removeItem('op_pending_join_via');
  }
} catch {
  // The hosted page falls back to its normal login flow if bootstrap is unavailable.
}
