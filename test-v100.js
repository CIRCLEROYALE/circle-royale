// Version 1.0 launch assertions: stamps unified, polish, no shop.
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
function check(name, ok) { if (ok) { pass++; } else { fail++; console.log('FAIL', name); } }
const html = fs.readFileSync(path.join(__dirname, 'public/game.html'), 'utf8');
const admin = fs.readFileSync(path.join(__dirname, 'public/admin.html'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
check('title Version 1.0', html.includes('<title>CIRCLE ROYALE Version 1.0'));
check('launch layer present', html.includes('VERSION 1.0 LAUNCH') && html.includes('window.CR_VERSION="1.0"'));
check('launch patch card', html.includes('patchV100') && html.includes('our first game'));
check('hub label polished', html.includes("replace(/v3\\.2 HUB/g,'HUB')"));
check('HQ Version 1.0', admin.includes('CIRCLE ROYALE Version 1.0') && !admin.includes('v4.9.1'));
check('server GAME_VERSION 1.0', server.includes("const GAME_VERSION = '1.0';"));
check('package 1.0.0', pkg.version === '1.0.0');
check('no shop/payment UI added', !/item shop|buy now|checkout/i.test(html.replace(/no item shop|no shop/gi, '')));
check('jetcar kept', html.includes('FlameOuter'));
check('snowman mythic kept', /Snowman/.test(html) && /Blizzard Breaker/.test(html));
console.log(`test-v100: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
