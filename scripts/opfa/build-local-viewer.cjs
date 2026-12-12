'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');

// The mobile host packages this document for its local origin. All other
// viewer and engine resources keep their original identities in the asset store.
function localViewerHtml(raw, manifest) {
  const entry = manifest.files.find(row => row.path === '/board-fighting/index.html');
  if (!entry || raw.length !== entry.bytes || createHash('sha256').update(raw).digest('hex') !== entry.sha256)
    throw new Error('Local viewer entry differs from the installed catalog');
  const origin = 'https://onepiece-card-online.onrender.com';
  const backdrop = manifest.files.filter(row => row.path.startsWith('/board-fighting/vendor/') &&
    row.path.endsWith('/stages/dressrosa.png') && row.contentType === 'image/png');
  if (backdrop.length !== 1) throw new Error('Expected the original selector backdrop');
  const html = raw.toString('utf8');
  const remoteImage = 'url("' + origin + backdrop[0].path + '")';
  if (html.split(remoteImage).length !== 2) throw new Error('Expected one backdrop URL');
  const relativeImage = '.' + backdrop[0].path.slice('/board-fighting'.length);
  const ported = html.replace(remoteImage, 'url("' + relativeImage + '")').replace(
    /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/g,
    (_, start, policy, end) => start + policy.split(';').map(directive =>
      directive.split(' ').filter(token => ![
        origin + '/board-fighting/', origin + '/api/board-fighting/provider'
      ].includes(token)).join(' ')).join(';') + end
  );
  if (ported.includes(origin)) throw new Error('Unresolved network origin in local viewer');
  return Buffer.from(ported);
}

async function build(store, pin, output) {
  const raw = await fs.readFile(path.join(store, 'manifests', pin + '.json'));
  if (createHash('sha256').update(raw).digest('hex') !== pin) throw new Error('Unexpected install manifest');
  const manifest = JSON.parse(raw);
  const {sha256} = manifest.files.find(row => row.path === '/board-fighting/index.html');
  const entry = await fs.readFile(path.join(store, 'blobs', 'sha256', sha256.slice(0, 2), sha256));
  const body = localViewerHtml(entry, manifest);
  await fs.writeFile(output, body);
  return {bytes:body.length, sha256:createHash('sha256').update(body).digest('hex'), original:sha256};
}

if (require.main === module) {
  const [store, pin, output] = process.argv.slice(2);
  if (!store || !/^[a-f0-9]{64}$/.test(pin) || !output)
    throw new Error('Usage: node build-local-viewer.cjs STORE MANIFEST_SHA OUTPUT_HTML');
  build(store, pin, output).then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {localViewerHtml};
