// v4.9.1 deep-pass regression: anti-cheat/HQ/TURN/client fixes
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3111, BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-v491-'));
const env = { ...process.env, PORT, DATA_DIR: dataDir, ADMIN_KEY: 'test-key-1234567890',
  OWNER_PIN: '1357', ADMIN_PIN: '2468', MATCH_QUEUE_MS: '300', MATCH_STAGING_MS: '300', MATCH_JETCAR_MS: '300' };
const srv = spawn('node', ['server.js'], { cwd: __dirname, env });
let pass = 0, fail = 0;
const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); ok ? pass++ : fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, body, token, headers) {
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(headers || {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
(async () => {
  await sleep(800);
  try {
    const html = fs.readFileSync(path.join(__dirname, 'public/game.html'), 'utf8');
    const admin = fs.readFileSync(path.join(__dirname, 'public/admin.html'), 'utf8');
    check('version 4.9.1 client', html.includes('CR_VERSION="4.9.1"') || html.includes("CR_VERSION = '4.9.1'") || html.includes('v4.9.1'));
    check('touch grenade real throw path', html.includes('throwGrenade(p,camDir())') && !html.includes('throwGrenade();else'));
    check('touch strike real equip', html.includes('p.striketool=true') && html.includes('crStrike'));
    check('keyboard trap flag', html.includes('__crKbOpen') && html.includes('if(window.__crKbOpen)'));
    check('keyboard space+case+textarea', html.includes('" "') && html.includes('TEXTAREA') && html.includes('kbUpper'));
    check('map pinch drives mapView', html.includes('mapView.dist=clamp(mapView.dist*pinchD'));
    check('no overlay map transform', !html.includes('cv.style.transform="translate("'));
    check('fabric applied bump', html.includes('bumpMap=fabricTex'));
    check('water slow no swim state', html.includes('speed*=.45'));
    check('HQ staff preserve', admin.includes('renderStaff(){preserveInputs'));
    check('HQ version', admin.includes('Version 1.0'));

    const mk = async name => { const r = await api('/api/register', { username: name, pin: '1234' }); return { name, token: r.body.token }; };
    const A = await mk('DeepAlpha'), B = await mk('DeepBravo');
    check('unauth match status 401', (await api('/api/match/status?matchId=M12345678')).status === 401);
    const ice = await api('/api/voice/ice', {}, A.token);
    check('TURN STUN fallback truthful', ice.status === 200 && ice.body.turnConfigured === false && ice.body.iceServers.length === 1);
    check('unauth ICE 401', (await api('/api/voice/ice', {})).status === 401);

    const q = await api('/api/match/queue', { mode: 'solo', partyCode: 'SPOOF' }, A.token);
    const q2 = await api('/api/match/queue', { mode: 'solo', partyCode: 'SPOOF' }, B.token);
    const mid = q.body.match && q.body.match.matchId;
    check('queue match', !!mid);
    const st = await api('/api/match/status?matchId=' + mid, null, A.token);
    const players = (st.body.match && st.body.match.players) || [];
    const pa = players.find(p => p.username === 'DeepAlpha'), pb = players.find(p => p.username === 'DeepBravo');
    check('solo partyCode spoof ignored (different teams)', !pb || !pa || pa.team !== pb.team, JSON.stringify(players.map(p => [p.username, p.team])));
    check('non-member status blocked', (await api('/api/match/status?matchId=' + mid, null, (await mk('DeepOutsider')).token)).status === 404);
    check('SSE ticket non-member match blocked', (await api('/api/events/ticket', { room: mid }, (await mk('DeepOutsider2')).token)).status === 403);

    await sleep(1200); // queue+staging+jetcar -> play
    // speed hop exploit: immediate 2.7m hops must reject
    let x = 1095, rejected = 0;
    for (let i = 0; i < 5; i++) { x += 2.7;
      const r = await api('/api/match/state', { matchId: mid, x, y: 2.4, z: 430, state: 'ground' }, A.token);
      if (r.body.rejected) rejected++; }
    check('speed hops rejected', rejected >= 4, 'rejected=' + rejected);
    // shield sync upward (rate capped, >0)
    await sleep(300);
    const sh = await api('/api/match/state', { matchId: mid, x: 1095, y: 2.4, z: 430, state: 'ground', shield: 50, hp: 100 }, A.token);
    check('shield syncs up', sh.body.shield > 0, JSON.stringify(sh.body));
    // direct ban kicks live session
    const adm = await api('/api/admin/login', { role: 'Owner', pin: '1357', adminKey: 'test-key-1234567890' });
    check('admin login', !!adm.body.adminToken, JSON.stringify(adm.body).slice(0, 120));
    await api('/api/admin/ban', { username: 'DeepBravo', banned: true, reason: 'test' }, adm.body.adminToken);
    check('banned session dead', (await api('/api/me', null, B.token)).status === 401);
    check('banned queue blocked', (await api('/api/match/queue', { mode: 'solo' }, B.token)).status === 401);
  } catch (e) { check('no exception', false, e.message); }
  console.log(`\n${pass} passed, ${fail} failed`);
  srv.kill(); process.exit(fail ? 1 : 0);
})();
