'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const {Readable} = require('node:stream');

const origin = 'https://onepiece-card-online.onrender.com';
const digestPattern = /^[a-f0-9]{64}$/;
function byteRange(header, length) {
  const pair = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!pair || (!pair[1] && !pair[2])) return null;
  const start = pair[1] ? Number(pair[1]) : Math.max(0,length - Number(pair[2]));
  const end = pair[1] && pair[2] ? Math.min(length - 1,Number(pair[2])) : length - 1;
  return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < length
    ? {start,end} : null;
}

// The caller supplies the manifest SHA from its installed, signed game metadata.
// This reader only serves assets. Party authority and multiplayer transport use their own handlers.
async function openDeviceAssets(store, manifestSha) {
  if (!digestPattern.test(manifestSha)) throw new Error('invalid OPFA install pin');
  const bytes = await fs.readFile(path.join(store,'manifests',manifestSha + '.json'));
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== manifestSha) throw new Error('invalid OPFA manifest');
  const manifest = JSON.parse(bytes);
  if (manifest.schema !== 1 || manifest.gameId !== 'board' || !Array.isArray(manifest.files))
    throw new Error('invalid OPFA catalog');
  const rows = new Map();
  for (const row of manifest.files) {
    if (!/^\/board-fighting\/[A-Za-z0-9._/-]+$/.test(row.path) ||
        row.path.slice(1).split('/').some(s => !s || s === '.' || s === '..') ||
        !digestPattern.test(row.sha256) || !Number.isSafeInteger(row.bytes) || row.bytes < 0 ||
        !row.contentType || rows.has(row.path)) throw new Error('invalid OPFA asset descriptor');
    rows.set(row.path,row);
  }
  const verified = new Map();
  async function respond(request) {
    const url = new URL(request.url);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
        !rows.has(url.pathname)) return new Response(null,{status:404});
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const row = rows.get(url.pathname), etag = '"' + row.sha256 + '"';
    const headers = new Headers({'Content-Type':row.contentType,'ETag':etag,'Accept-Ranges':'bytes',
      'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Access-Control-Allow-Origin':'*',
      'Access-Control-Expose-Headers':'ETag, Accept-Ranges, Content-Range'});
    const range = request.headers.get('range');
    const ifRange = request.headers.get('if-range');
    let section;
    if (range && (!ifRange || ifRange === etag)) {
      section = byteRange(range,row.bytes);
      if (!section) {
        headers.set('Content-Range','bytes */' + row.bytes);
        return new Response(null,{status:416,headers});
      }
      headers.set('Content-Range','bytes ' + section.start + '-' + section.end + '/' + row.bytes);
    }
    let handle;
    try {
      handle = await fs.open(path.join(store,'blobs','sha256',row.sha256.slice(0,2),row.sha256),'r');
      const stat = await handle.stat({bigint:true});
      if (!stat.isFile() || stat.size !== BigInt(row.bytes)) throw new Error('incomplete OPFA install');
      const stamp = [stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs].join('.');
      if (verified.get(row.sha256) !== stamp) {
        const hash = crypto.createHash('sha256');
        for await (const part of handle.createReadStream({start:0,autoClose:false})) hash.update(part);
        if (hash.digest('hex') !== row.sha256) throw new Error('damaged OPFA install');
        verified.set(row.sha256,stamp);
      }
      headers.set('Content-Length',String(section ? section.end-section.start+1 : row.bytes));
      const options = {status:section ? 206 : 200,headers};
      if (request.method === 'HEAD' || !row.bytes) return new Response(null,options);
      const body = handle.createReadStream({start:section?.start ?? 0,end:section?.end ?? row.bytes-1});
      const response = new Response(Readable.toWeb(body),options);
      handle = null; // The response stream owns the descriptor, including cancellation.
      return response;
    } catch (error) {
      return new Response('格鬥素材尚未完整安裝，請到下載管理修復。',{status:503});
    } finally { await handle?.close(); }
  }
  return {manifest,respond};
}
module.exports = {openDeviceAssets};
