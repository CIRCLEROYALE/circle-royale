// Split public/game.html into small text parts the GitHub push API accepts.
// The game file alone is ~14.5MB and the push API returns HTTP 413 for it,
// so publish ships public/game-parts/part-XX.b64 (gzip + base64 chunks)
// plus manifest.json; server.js reassembles and SHA-256-verifies them.
// Run after every game build:  node split-game.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const ROOT = __dirname;
const GAME = path.join(ROOT, 'public', 'game.html');
const OUT = path.join(ROOT, 'public', 'game-parts');
const CHUNK = 1400000; // base64 chars per part (~1.4MB, safely under push limits)

const raw = fs.readFileSync(GAME);
const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
const md5 = crypto.createHash('md5').update(raw).digest('hex');
const b64 = zlib.gzipSync(raw, { level: 9 }).toString('base64');

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) fs.unlinkSync(path.join(OUT, f));
const parts = [];
for (let i = 0; i * CHUNK < b64.length; i++) {
  const name = 'part-' + String(i).padStart(2, '0') + '.b64';
  const chunk = b64.slice(i * CHUNK, (i + 1) * CHUNK);
  fs.writeFileSync(path.join(OUT, name), chunk);
  parts.push({ file: name, chars: chunk.length });
}
const manifest = {
  game: 'CIRCLE ROYALE', version: '1.0', encoding: 'gzip+base64',
  bytes: raw.length, md5, sha256, parts,
};
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

// Self-check: reassemble exactly like the server does.
const joined = parts.map(p => fs.readFileSync(path.join(OUT, p.file), 'utf8')).join('');
const back = zlib.gunzipSync(Buffer.from(joined, 'base64'));
if (!back.equals(raw)) { console.error('SPLIT CHECK FAILED: reassembled bytes differ'); process.exit(1); }
console.log('game.html', raw.length, 'bytes md5', md5);
console.log('parts', parts.length, 'gzip+base64 chars', b64.length, 'reassemble check OK');
