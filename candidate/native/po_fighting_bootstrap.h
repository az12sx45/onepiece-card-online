#pragma once
// Executed as a main-frame-only WKUserScript at document start. The native
// request placeholder is replaced with JSON, never with page-provided source.
static const char *POFightingBootstrap = R"POJS((function () {
'use strict';
if (window !== window.top || location.origin !== 'https://onepiece-card-online.onrender.com' || location.pathname !== '/board-fighting/index.html' || location.search) return;
const request = __PO_FIGHTING_REQUEST__;
function freeze(value) {
  if (value && typeof value === 'object') { Object.keys(value).forEach(k => freeze(value[k])); Object.freeze(value); }
  return value;
}
freeze(request);
const types = new Set(['ready','room-created','match-started','match-result','closed','error']);
function postMessage(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message) ||
      message.protocol !== 1 || message.eventId !== request.eventId ||
      message.matchId !== request.matchId || message.nonce !== request.nonce ||
      !types.has(message.type) || !message.data || typeof message.data !== 'object' || Array.isArray(message.data)) return false;
  let value;
  try { value = JSON.stringify(message); } catch (_) { return false; }
  if (value.length > 8192) return false;
  window.webkit.messageHandlers.poFighting.postMessage(value);
  return true;
}
function release(reason) {
  window.dispatchEvent(new CustomEvent('po-fighting-release-inputs', {detail:{reason}}));
  document.querySelectorAll('audio,video').forEach(media => { try { media.pause(); } catch (_) {} });
}
window.addEventListener('blur', () => release('blur'));
window.addEventListener('pagehide', () => release('pagehide'));
window.addEventListener('orientationchange', () => release('orientationchange'));
document.addEventListener('visibilitychange', () => { if (document.hidden) release('hidden'); });
Object.defineProperty(window, 'POFightingHost', {value:Object.freeze({protocol:1,request,postMessage}), writable:false, configurable:false});
})();)POJS";
