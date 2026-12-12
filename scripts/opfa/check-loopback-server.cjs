'use strict';
const http = require('node:http');
const {randomUUID} = require('node:crypto');
const {Readable} = require('node:stream');
const {pipeline} = require('node:stream/promises');
const {localViewerHtml} = require('./build-local-viewer.cjs');

// Test transport for a WebKit local-origin contract. Only the isolated QA store
// is mounted. The production socket and WKNavigationDelegate belong to the host.
async function openTestServer(assets, report) {
  const prefix = '/' + randomUUID();
  const published = 'https://onepiece-card-online.onrender.com';
  const server = http.createServer(async (req, res) => {
    try {
      const route = req.url;
      if (req.headers.host !== server.address().address + ':' + server.address().port ||
          !['GET', 'HEAD'].includes(req.method) || !route.startsWith(prefix + '/board-fighting/')) {
        res.writeHead(404).end();
        return;
      }
      const path = route.slice(prefix.length);
      const response = await assets.respond(new Request(published + path,
        {method:req.method, headers:req.headers}));
      const headers = Object.fromEntries(response.headers);
      if (!response.ok) report.failures.push(path + ': ' + response.status);
      if (path === '/board-fighting/index.html' && req.method === 'GET' && response.ok) {
        const raw = Buffer.from(await response.arrayBuffer());
        const body = localViewerHtml(raw, assets.manifest);
        report.localDocumentBytes = body.length;
        res.writeHead(200, {'Content-Type':headers['content-type'], 'Content-Length':body.length, 'Cache-Control':'no-store'}).end(body);
        report.localBytes += body.length;
      } else {
        res.writeHead(response.status, headers);
        if (response.body) await pipeline(Readable.fromWeb(response.body), res);
        else res.end();
        if (req.method !== 'HEAD') report.localBytes += Number(headers['content-length'] || 0);
      }
      report.requests++;
      if (response.status === 206) report.rangeReads++;
    } catch (err) {
      report.failures.push(err.message);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {origin, path:prefix + '/board-fighting/index.html', close:async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }};
}
module.exports = {openTestServer};
