'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// The independent viewer preload never asks game:get-bootstrap or touches storage.
if (process.isMainFrame) {
  const request = ipcRenderer.sendSync('fighting:viewer-bootstrap');
  if (request && request.protocol === 1 && typeof request.nonce === 'string') {
    contextBridge.exposeInMainWorld('POFightingHost', Object.freeze({
      protocol: 1,
      request,
      postMessage: message => {
        // Main is authoritative; this cheap bound also avoids accidentally huge IPC.
        try {
          if (JSON.stringify(message).length > 8192) return false;
          ipcRenderer.send('fighting:viewer-message', message);
          return true;
        } catch { return false; }
      }
    }));
  }
}
