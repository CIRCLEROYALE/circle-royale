// Split-game publish regression: parts reassemble to the exact game.html,
// manifest hashes match, and the server prefers verified parts.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log('ok ' + name); } else { fail++; console.log('FAIL ' + name); } };

const game = fs.readFileSync(path.join(__dirname, 'public/game.html'));
const dir = path.join(__dirname, 'public/game-parts');
const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
ok('manifest bytes match game', man.bytes === game.length);
ok('manifest md5 matches game', man.md5 === crypto.createHash('md5').update(game).digest('hex'));
ok('manifest sha256 matches game', man.sha256 === crypto.createHash('sha256').update(game).digest('hex'));
ok('parts exist and are push-sized', man.parts.length > 1 && man.parts.every(p => {
  const t = fs.readFileSync(path.join(dir, p.file), 'utf8');
  return t.length === p.chars && t.length <= 1500000 && /^[A-Za-z0-9+/=]+$/.test(t);
}));
const back = zlib.gunzipSync(Buffer.from(man.parts.map(p => fs.readFileSync(path.join(dir, p.file), 'utf8')).join(''), 'base64'));
ok('reassembled parts byte-identical to game.html', back.equals(game));

const server = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
ok('server loads + hash-verifies parts', server.includes('loadGameParts') && server.includes('game parts hash mismatch'));
ok('server prefers parts for / and /game.html', server.includes("p === '/' || p === '/game.html'") && server.includes('serveGameParts'));
ok('health reports game md5/source', server.includes('gameMd5') && server.includes('gameSource'));
ok('parts not served directly', server.includes("p.startsWith('/game-parts/')"));
ok('split-game.js present', fs.existsSync(path.join(__dirname, 'split-game.js')));

console.log(pass + ' pass, ' + fail + ' fail');
process.exit(fail ? 1 : 0);
