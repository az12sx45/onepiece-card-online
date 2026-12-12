#!/usr/bin/env node
// Prepares bytes for the existing controlled RSA signer and assembles its verified envelope.
const fs = require('node:fs');
const crypto = require('node:crypto');

const [manifestPath, sequenceText, destination, signaturePath, publicKeyPath] = process.argv.slice(2);
const sequence = Number(sequenceText);
if (!manifestPath || !destination || !Number.isSafeInteger(sequence) || sequence < 1 || sequence > 2147483647 || Boolean(signaturePath) !== Boolean(publicKeyPath)) {
  throw new Error('Usage: node prepare-opfa-release.cjs catalog.json sequence output-dir [raw-signature public-key.pem]');
}
const raw = fs.readFileSync(manifestPath);
if (raw.length < 1 || raw.length > 4 * 1024 * 1024) throw new Error('Catalog size out of bounds');
const catalog = JSON.parse(raw);
if (catalog.schema !== 1 || catalog.gameId !== 'board' || !Array.isArray(catalog.files) || !Array.isArray(catalog.engineObjects)) {
  throw new Error('Invalid versioned OPFA catalog');
}
const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
const descriptor = Buffer.from(JSON.stringify({schema: 1, hostBuild: 72, gameId: 'board', sequence, bytes: raw.length, sha256}));
const signedBytes = Buffer.concat([Buffer.from('PO-IOS-OPFA-CATALOG-V1\n'), descriptor]);
fs.mkdirSync(destination, {recursive: true});
const output = name => require('node:path').join(destination, name);
if (!signaturePath) {
  fs.writeFileSync(output('signing-input.bin'), signedBytes, {flag: 'wx'});
} else {
  const signature = fs.readFileSync(signaturePath);
  if (!crypto.verify('sha256', signedBytes, fs.readFileSync(publicKeyPath), signature)) throw new Error('Signature did not verify');
  fs.writeFileSync(output(sha256), raw, {flag: 'wx'});
  const envelope = {manifest: descriptor.toString('base64'), signature: signature.toString('base64')};
  fs.writeFileSync(output('release.json'), JSON.stringify(envelope), {flag: 'wx'});
}
process.stdout.write(JSON.stringify({sequence, sha256, bytes: raw.length}) + '\n');
