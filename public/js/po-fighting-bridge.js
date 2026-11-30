(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.defineProperty(root, 'POFightingBridgeTools', { value: Object.freeze(api), writable: false, configurable: false });
})(globalThis, function () {
'use strict';

const protocol = 1;
const methods = Object.freeze({ open: 'open_json', poll: 'poll_json', close: 'close_json', updateRoom: 'update_room_json' });

function providerVersion() {
  const value = globalThis.BOARD_FIGHTING_PROVIDER && globalThis.BOARD_FIGHTING_PROVIDER.version;
  return typeof value === 'string' && value.length <= 128 ? value : '';
}

/** The wrapper runs in owned game code, where content-updated provider metadata lives. */
function withProviderVersion(transport) {
  if (!transport || transport.protocol !== protocol || ['available', ...Object.keys(methods)].some(name => typeof transport[name] !== 'function')) throw new TypeError('Unsupported fighting transport');
  function available() {
    const value = transport.available();
    return value && typeof value.then === 'function' ? Promise.resolve(value).then(result => result === true) : value === true;
  }
  return Object.freeze({ protocol, get providerVersion() { return providerVersion(); }, available, open: input => transport.open(input), poll: input => transport.poll(input), close: input => transport.close(input), updateRoom: input => transport.updateRoom(input) });
}

/** For the owned Godot/QuickJS Board runtime only, never the remote fighting viewer. */
function create(adapter) {
  if (!adapter || typeof adapter.call !== 'function') throw new TypeError('A native adapter is required');
  function available() { return adapter.call('available') === true; }
  function invoke(name, input) {
    // Capture caller data at invocation, before an asynchronous result can mutate it.
    let encoded;
    try {
      if (name !== 'open' && input && typeof input === 'object' && !Array.isArray(input) && !Object.prototype.hasOwnProperty.call(input, 'nonce')) {
        const current = JSON.parse(adapter.call('active_binding_json'));
        if (current.eventId === input.eventId && current.matchId === input.matchId && typeof current.nonce === 'string') input = { ...input, nonce: current.nonce };
      }
      encoded = JSON.stringify(input);
    } catch (_) { return Promise.reject(new TypeError('Invalid fighting request')); }
    if (typeof encoded !== 'string' || encoded.length > 8192) return Promise.reject(new TypeError('Fighting request exceeds transport limit'));
    return Promise.resolve().then(() => {
      const raw = adapter.call(methods[name], encoded);
      if (typeof raw !== 'string' || raw.length > 1048576) throw new TypeError('Invalid native fighting response');
      const value = JSON.parse(raw);
      if (name === 'poll' ? !Array.isArray(value) : !value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid native fighting response shape');
      return value;
    });
  }
  return withProviderVersion({ protocol, available, open: input => invoke('open', input), poll: input => invoke('poll', input), close: input => invoke('close', input), updateRoom: input => invoke('updateRoom', input) });
}

return { protocol, create, withProviderVersion };
});
