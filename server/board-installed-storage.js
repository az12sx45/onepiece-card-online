'use strict';

const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const {Readable} = require('node:stream');
const {createGzip} = require('node:zlib');
const {pipeline} = require('node:stream/promises');
const kit = require('../public/board-fighting/installed-content.json');

const origin = 'https://game-assets.rihdi.tw/board-fighting/ikemen/sha256/';
const digest = /^[0-9a-f]{64}$/;
const strongTag = /^"[A-Za-z0-9._-]{1,128}"$/;

// A publisher records the origin's strong ETag after independently reading and
// hashing the entire public object. Bind every subsequent range to those bytes.
async function openPublishedInstallation(receiptFile, fetchObject = fetch) {
  const receipt = JSON.parse(await fs.readFile(receiptFile, 'utf8'));
  if (receipt.schema !== 1 || receipt.version !== kit.version || !Array.isArray(receipt.objects))
    throw new Error('installed_receipt_identity');
  const objects = new Map();
  for (const {sha256, bytes, etag} of receipt.objects) {
    if (!digest.test(sha256) || !Number.isSafeInteger(bytes) || bytes < 0 || !strongTag.test(etag) || objects.has(sha256))
      throw new Error('installed_receipt_row');
    objects.set(sha256, {sha256, bytes, etag});
  }
  const used = new Set();
  function descriptor(sha, bytes) {
    const item = objects.get(sha);
    if (!item || (bytes !== undefined && bytes !== item.bytes)) throw new Error('installed_receipt_incomplete');
    used.add(sha);
    return item;
  }
  async function retrieve(item, method, range, signal) {
    const headers = {'If-Match': item.etag, 'Accept-Encoding':'identity'};
    if (range) headers.Range = 'bytes=' + range.first + '-' + range.last;
    const upstream = await fetchObject(origin + item.sha256, {method, headers, signal, redirect:'error'});
    const expected = range ? range.last - range.first + 1 : item.bytes;
    const interval = range ? 'bytes ' + range.first + '-' + range.last + '/' + item.bytes : null;
    const encoding = upstream.headers.get('content-encoding');
    if (upstream.status !== (range ? 206 : 200) || upstream.headers.get('etag') !== item.etag ||
        upstream.headers.get('content-length') !== String(expected) ||
        upstream.headers.get('content-range') !== interval || (encoding && encoding !== 'identity')) {
      await upstream.body?.cancel();
      throw new Error('installed_origin_changed');
    }
    return upstream;
  }
  async function readIndex(item) {
    if (item.bytes > 4 * 1024 * 1024) throw new Error('installed_index_limit');
    const result = await retrieve(item, 'GET', null, AbortSignal.timeout(20000));
    const parts = [];
    let length = 0;
    for await (const part of Readable.fromWeb(result.body)) {
      length += part.length;
      if (length > item.bytes) throw new Error('installed_index_length');
      parts.push(part);
    }
    const body = Buffer.concat(parts);
    if (body.length !== item.bytes || crypto.createHash('sha256').update(body).digest('hex') !== item.sha256)
      throw new Error('installed_index_integrity');
    return JSON.parse(body.toString('utf8'));
  }
  async function send(item, req, res, range, gzip = false) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    try {
      const result = await retrieve(item, req.method, range,
        AbortSignal.any([controller.signal, AbortSignal.timeout(120000)]));
      if (req.method === 'HEAD' || item.bytes === 0) {
        await result.body?.cancel();
        res.end();
      } else {
        const input=Readable.fromWeb(result.body);
        if (gzip) await pipeline(input,createGzip({level:1}),res,{signal:controller.signal});
        else await pipeline(input,res,{signal:controller.signal});
      }
    } finally { res.removeListener('close', abort); }
  }
  return {descriptor, readIndex, send, finish() {
    if (used.size !== objects.size) throw new Error('installed_receipt_has_extra_files');
  }};
}
module.exports = {openPublishedInstallation};
