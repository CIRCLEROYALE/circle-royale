// Step 2 test: two simulated real clients in one server match.
// Short phase timers via env so the whole flow runs in seconds.
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3108, BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-match-'));
const env = { ...process.env, PORT, DATA_DIR: dataDir, ADMIN_KEY: 'test-key',
  OWNER_PIN: '1111', ADMIN_PIN: '2222',
  MATCH_QUEUE_MS: '700', MATCH_STAGING_MS: '700', MATCH_JETCAR_MS: '700' };
const srv = spawn('node', ['server.js'], { cwd: __dirname, env });
let pass = 0, fail = 0;
function check(name, ok, extra) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : '')); ok ? pass++ : fail++; }
async function api(p, body, token) {
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function sse(room, username, events, token) {
  const ctrl = new AbortController();
  const tk = await api('/api/events/ticket', { room }, token);
  fetch(`${BASE}/api/events?ticket=${tk.body.ticket}&playerId=net-${username}`, { signal: ctrl.signal })
    .then(async r => { const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      while (true) { const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) { const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (chunk.match(/event: (\w+)/) || [])[1];
          const data = (chunk.match(/data: (.*)/s) || [])[1];
          if (ev && data) { try { events.push({ ev, data: JSON.parse(data) }); } catch {} } } } }).catch(() => {});
  return ctrl;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(700);
  try {
    const a = await api('/api/register', { username: 'MatchA', pin: '1234' });
    const b = await api('/api/register', { username: 'MatchB', pin: '5678' });
    check('register both', a.status === 200 && b.status === 200);

    const qa = await api('/api/match/queue', { mode: 'solo' }, a.body.token);
    const qb = await api('/api/match/queue', { mode: 'solo' }, b.body.token);
    check('same match room', qa.body.match.matchId === qb.body.match.matchId, qa.body.match.matchId);
    check('queue phase, 2 real', qa.body.match.phase === 'queue' && qb.body.match.realCount === 2);
    check('shared loot seed + Jetcar route',
      qa.body.match.lootSeed === qb.body.match.lootSeed &&
      qa.body.match.busAngle === qb.body.match.busAngle);
    const mid = qa.body.match.matchId;

    const evB = []; const ctrlB = await sse(mid, 'MatchB', evB, b.body.token);
    await sleep(900); // queue 700ms -> staging + bot-fill
    let st = await api('/api/match/status?matchId=' + mid, null, a.body.token);
    check('30s rule (shortened): bot-fill to 100', st.body.match.phase === 'staging' &&
      st.body.match.botCount === 98 && st.body.match.realCount === 2,
      st.body.match.phase + ' bots=' + st.body.match.botCount);
    check('bot names generated', st.body.match.botNames.length === 98);

    // staging positions near Staging Isle spawn (1095,430)
    await api('/api/match/state', { matchId: mid, x: 1092, y: 2.4, z: 430, yaw: 1.5, speed: 0, state: 'spawn', hp: 100, shield: 0 }, a.body.token);
    await api('/api/match/state', { matchId: mid, x: 1098, y: 2.4, z: 430, yaw: -1.5, speed: 0, state: 'spawn', hp: 100, shield: 0 }, b.body.token);
    await sleep(450);
    check('B sees A position via SSE snapshot', evB.some(e => e.ev === 'match' &&
      e.data.players.some(p => p.username === 'MatchA' && Math.round(p.x) === 1092)));

    const tp = await api('/api/match/state', { matchId: mid, x: 0, y: 2, z: 0, state: 'ground', hp: 100 }, a.body.token);
    check('teleport rejected (speed validation)', tp.body.rejected === true);

    await sleep(1600); // staging+jetcar -> play
    st = await api('/api/match/status?matchId=' + mid, null, a.body.token);
    check('Jetcar -> play phase', st.body.match.phase === 'play', st.body.match.phase);
    check('server circle present', st.body.match.circle && st.body.match.circle.cur.r > 800 &&
      st.body.match.circle.next.r === 555);

    // storm: both still at Staging Isle, outside first circle -> server dps
    await api('/api/match/state', { matchId: mid, x: 1092, y: 2.4, z: 430, state: 'ground', hp: 100, shield: 0 }, a.body.token);
    await sleep(1300);
    st = await api('/api/match/status?matchId=' + mid, null, a.body.token);
    const pa = st.body.match.players.find(p => p.username === 'MatchA');
    check('storm damage server-side', pa.hp < 100, 'hp=' + pa.hp);

    // shooting: A shoots B (6m east), server ray validation
    const miss = await api('/api/match/shoot', { matchId: mid, weapon: 'ar',
      origin: { x: 1092, y: 3.9, z: 430 }, dir: { x: 0, y: 0, z: 1 } }, a.body.token);
    check('miss validated as miss', miss.body.hit === false);
    await sleep(200);
    let hit;
    for (let i = 0; i < 9; i++) {
      hit = await api('/api/match/shoot', { matchId: mid, weapon: 'ar',
        origin: { x: 1092, y: 3.9, z: 430 }, dir: { x: 1, y: 0, z: 0 } }, a.body.token);
      if (i === 0) check('hit validated, dmg capped', hit.body.hit === true && hit.body.dmg <= 30,
        JSON.stringify(hit.body));
      await sleep(160);
      if (hit.body.targetAlive === false) break;
    }
    check('elim server-side', hit.body.targetAlive === false, JSON.stringify(hit.body));
    await sleep(400);
    check('B got elim event', evB.some(e => e.ev === 'matchElim' && e.data.username === 'MatchB' && e.data.by === 'MatchA'));
    check('B got hit events', evB.some(e => e.ev === 'matchHit' && e.data.username === 'MatchB'));
    const meA = await api('/api/me', null, a.body.token);
    check('elim credited to account', meA.body.account.elims >= 1 && meA.body.account.matches === 1,
      JSON.stringify(meA.body.account));


    // duos: knocked + revive server-side
    const c = await api('/api/register', { username: 'MatchC', pin: '9999' });
    const party = await api('/api/party/create', {}, a.body.token);
    await api('/api/party/join', { code: party.body.party.code }, b.body.token);
    // B is dead in match 1; queue duos fresh (new mode = new match)
    const qd1 = await api('/api/match/queue', { mode: 'duos', partyCode: party.body.party.code }, a.body.token);
    const qd2 = await api('/api/match/queue', { mode: 'duos', partyCode: party.body.party.code }, b.body.token);
    const qd3 = await api('/api/match/queue', { mode: 'duos' }, c.body.token);
    const mid2 = qd1.body.match.matchId;
    check('duos same match, party same team', mid2 === qd2.body.match.matchId && mid2 === qd3.body.match.matchId &&
      qd3.body.match.players.find(p => p.username === 'MatchA').team ===
      qd3.body.match.players.find(p => p.username === 'MatchB').team &&
      qd3.body.match.players.find(p => p.username === 'MatchC').team !==
      qd3.body.match.players.find(p => p.username === 'MatchA').team);
    await sleep(2400); // queue+staging+jetcar -> play
    await api('/api/match/state', { matchId: mid2, x: 1092, y: 2.4, z: 430, state: 'ground', hp: 100, shield: 0 }, a.body.token);
    await api('/api/match/state', { matchId: mid2, x: 1094, y: 2.4, z: 430, state: 'ground', hp: 100, shield: 0 }, b.body.token);
    await api('/api/match/state', { matchId: mid2, x: 1098, y: 2.4, z: 430, state: 'ground', hp: 100, shield: 0 }, c.body.token);
    let kh;
    for (let i = 0; i < 9; i++) {
      kh = await api('/api/match/shoot', { matchId: mid2, weapon: 'ar',
        origin: { x: 1098, y: 3.9, z: 430 }, dir: { x: -1, y: 0, z: 0 } }, c.body.token);
      await sleep(160);
      if (kh.body.targetKnocked) break;
    }
    // C's ray passes B first (1094) — B is the one knocked; either way a teammate is down
    check('knocked instead of elim (teammate alive)', kh.body.targetKnocked === true && kh.body.targetAlive === true,
      JSON.stringify(kh.body));
    const downed = kh.body.target;
    const reviver = downed === 'MatchA' ? b : a;
    const rv = await api('/api/match/revive', { matchId: mid2, target: downed }, reviver.body.token);
    check('teammate revive server-side', rv.body.ok === true, JSON.stringify(rv.body));

    await api('/api/heartbeat', { matchId: mid2 }, a.body.token);
    await api('/api/heartbeat', { matchId: mid2 }, b.body.token);
    await api('/api/heartbeat', { matchId: mid2 }, c.body.token);
    const adm = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
    const ov = await api('/api/admin/overview', null, adm.body.adminToken);
    check('HQ sees live match, old empty match already gone', ov.body.matches && ov.body.matches.some(m => m.id === mid2 && m.real === 3) && !ov.body.matches.some(m => m.id === mid), JSON.stringify(ov.body.matches.map(m=>[m.id,m.real])));

    // leave removes immediately from HQ live matches (no stale delay)
    const lv = await api('/api/match/leave', { matchId: mid2 }, c.body.token);
    const ovL = await api('/api/admin/overview', null, adm.body.adminToken);
    const mAfter = ovL.body.matches.find(m => m.id === mid2);
    check('leave removes player from HQ instantly', lv.body.removed === true && mAfter && mAfter.real === 2 &&
      !mAfter.players.some(p => p.username === 'MatchC'), JSON.stringify(mAfter && mAfter.real));
    await api('/api/match/leave', { matchId: mid2 }, a.body.token);
    await api('/api/match/leave', { matchId: mid2 }, b.body.token);
    const ovL2 = await api('/api/admin/overview', null, adm.body.adminToken);
    check('empty match gone from HQ instantly', !ovL2.body.matches.some(m => m.id === mid2));
    // LTM queues: real players first, bot-fill to LTM total (12 / 50)
    const qh1 = await api('/api/match/queue', { mode: 'horserace', label: 'Horse Race LTM' }, a.body.token);
    const qh2 = await api('/api/match/queue', { mode: 'horserace', label: 'Horse Race LTM' }, b.body.token);
    check('horse queue: same match, 2 real, total 12, waits in queue',
      qh1.body.match.matchId === qh2.body.match.matchId && qh2.body.match.realCount === 2 &&
      qh2.body.match.total === 12 && qh2.body.match.phase === 'queue',
      JSON.stringify([qh2.body.match.realCount, qh2.body.match.total, qh2.body.match.phase]));
    await sleep(900); // shortened 30s window -> bot-fill
    let sth = await api('/api/match/status?matchId=' + qh1.body.match.matchId, null, a.body.token);
    check('horse bot-fill to 12 after queue window',
      sth.body.match.phase === 'staging' && sth.body.match.botCount === 10,
      sth.body.match.phase + ' bots=' + sth.body.match.botCount);
    // Race Isle out-of-bounds: beyond barrier rejected, inside accepted
    const oob = await api('/api/match/state', { matchId: qh1.body.match.matchId, x: 5200 + 300, y: 2.4, z: -5200, state: 'ground' }, a.body.token);
    check('race barrier: server rejects position beyond Race Isle edge', oob.body.rejected === true, JSON.stringify(oob.body));
    const inb = await api('/api/match/state', { matchId: qh1.body.match.matchId, x: 5205, y: 2.4, z: -5200, state: 'ground' }, a.body.token);
    check('race barrier: server accepts position inside Race Isle', inb.body.ok === true, JSON.stringify(inb.body));
    await api('/api/match/leave', { matchId: qh1.body.match.matchId }, a.body.token);
    await api('/api/match/leave', { matchId: qh1.body.match.matchId }, b.body.token);
    const qb1 = await api('/api/match/queue', { mode: 'burger', label: 'Burger Town Only LTM' }, a.body.token);
    check('burger queue: total 50, waits for real players',
      qb1.body.match.total === 50 && qb1.body.match.phase === 'queue' && qb1.body.match.realCount === 1);
    await sleep(900);
    let stb = await api('/api/match/status?matchId=' + qb1.body.match.matchId, null, a.body.token);
    check('burger bot-fill to 50 after queue window',
      stb.body.match.phase === 'staging' && stb.body.match.botCount === 49,
      stb.body.match.phase + ' bots=' + stb.body.match.botCount);
    await api('/api/match/leave', { matchId: qb1.body.match.matchId }, a.body.token);
    ctrlB.abort();
  } catch (e) { console.error(e); fail++; }
  console.log(`\n${pass} passed, ${fail} failed`);
  srv.kill(); fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})();
