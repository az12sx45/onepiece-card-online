'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { manifestFor, openOfflinePack } = require('./opfa-local-reader');
const originalObjects = new Set(require('./opfa-origin-objects.json'));

const pin = 'd85792a54eff43c1cc0c47a2cda1d8a96f96fb15bc24cd81eaad72b40b2fff43';
const raw = fs.readFileSync(path.join(__dirname, 'opfa-content-manifest.json'));
const manifest = manifestFor(raw, pin);
const assets = [...manifest.files].map(([key, row]) => ({
  path: key.slice(1), sha256: row.sha256, size: row.bytes
}));

function immutableSource(sha) {
  if (!manifest.objects.has(sha)) throw new Error('未知的 OPFA 素材。');
  const prefix = 'https://game-assets.rihdi.tw/';
  return prefix + (originalObjects.has(sha)
    ? 'board-fighting/ikemen/sha256/' + sha
    : 'desktop/blobs/sha256/' + sha.slice(0, 2) + '/' + sha);
}

class OpfaInstaller {
  constructor(store) {
    this.store = store;
    store.additionalCacheAssets = assets;
    this.prepared = null;
    this.state = { status: 'checking', bytes: manifest.identity.totalBytes };
  }

  async prepare() {
    const root = this.store.cacheRoot;
    const prepared = await openOfflinePack(raw, pin, root);
    if (root !== this.store.cacheRoot) throw new Error('下載位置已變更。');
    return { root, pack: prepared };
  }

  async check() {
    if (this.store.activeInstall?.gameId === 'opfa') return;
    const root = this.store.cacheRoot;
    this.state.status = 'checking';
    try {
      const prepared = await this.prepare();
      if (root !== this.store.cacheRoot || this.store.activeInstall?.gameId === 'opfa') return;
      this.prepared = prepared;
      this.state.status = 'installed';
    } catch {
      if (root !== this.store.cacheRoot || this.store.activeInstall?.gameId === 'opfa') return;
      this.prepared = null;
      this.state.status = 'missing';
    }
  }

  async providerResponse(request) {
    const pack = await this.getPack(manifest.identity.providerVersion);
    return pack ? pack.serve('GET', '/board-fighting/installed-provider.json', request.headers) : null;
  }

  async selectionResponse(request, url) {
    if (url.search || !manifest.files.has(url.pathname)) return new Response(null, { status: 404 });
    const pack = await this.getPack(manifest.identity.providerVersion);
    if (!pack) return new Response(null, { status: 503 });
    const response = await pack.serve(request.method, url.pathname, request.headers);
    if (response.status === 503) this.reportUnavailable();
    return response;
  }

  async getPack(version) {
    if (!this.prepared || this.prepared.root !== this.store.cacheRoot ||
        version !== manifest.identity.providerVersion) return null;
    return this.prepared.pack;
  }

  reportUnavailable() {
    this.prepared = null;
    if (this.state.status === 'checking' || this.state.status === 'downloading') return;
    this.state.status = 'missing';
    this.store.getState().then(state => this.store.emit('state', state)).catch(() => {});
  }

  start() {
    const store = this.store;
    if (store.activeInstall || store.activeRemoval) return { ok: false, error: '請等目前的下載或移除完成。' };
    const controller = new AbortController();
    store.activeInstall = { gameId: 'opfa', controller };
    this.state.status = 'downloading';
    this.state.error = '';
    this.prepared = null;
    const publish = () => store.getState().then(state => store.emit('state', state)).catch(() => {});
    publish();
    (async () => {
      try {
        await store.validateCacheOwnership(store.cacheRoot);
        await store.ensureManifestBlobs('opfa', { assets }, controller.signal, '', {
          message: '正在下載 OPFA 格鬥素材', hasInstalled: false
        }, immutableSource);
        const prepared = await this.prepare();
        if (controller.signal.aborted) throw new DOMException('Cancelled','AbortError');
        this.prepared = prepared;
        this.state.status = 'installed';
      } catch (error) {
        this.state.status = controller.signal.aborted ? 'paused' : 'error';
        this.state.error = controller.signal.aborted ? '' : String(error.message);
      } finally {
        if (store.activeInstall?.controller === controller) store.activeInstall = null;
        await publish();
      }
    })();
    return { ok: true };
  }
}

module.exports = { OpfaInstaller, immutableSource };
