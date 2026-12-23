// v4.9.1 simulated two-client tests: voice signaling (staggered mic
// enable in BOTH orders, unauth/blocked/stranger rejected), Burger
// shared loot deadline + combat gates, persistence merge/wipe guard.
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3110, BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-v470-'));
const env = { ...process.env, PORT, DATA_DIR: dataDir, ADMIN_KEY: 'test-key',
  OWNER_PIN: '1111', ADMIN_PIN: '2222',
  MATCH_QUEUE_MS: '700', MATCH_STAGING_MS: '700', MATCH_JETCAR_MS: '700',
  BURGER_LOOT_MS: '3000' };
const srv = spawn('node', ['server.js'], { cwd: __dirname, env });
let pass = 0, fail = 0;
function check(name, ok, extra) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : ''));
  ok ? pass++ : fail++;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, body, token) {
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function sse(room, events, token) {
  const ctrl = new AbortController();
  const tk = await api('/api/events/ticket', { room }, token);
  fetch(`${BASE}/api/events?ticket=${tk.body.ticket}`, { signal: ctrl.signal })
    .then(async r => { const reader = r.body.getReader();
      const dec = new TextDecoder(); let buf = '';
      while (true) { const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (chunk.match(/event: ([\w-]+)/) || [])[1];
          const data = (chunk.match(/data: (.*)/s) || [])[1];
          if (ev && data) { try { events.push({ ev, data: JSON.parse(data) }); } catch {} }
        } } }).catch(() => {});
  return ctrl;
}
async function befriend(x, y) {
  await api('/api/friends/request', { username: y.name }, x.token);
  await api('/api/friends/accept', { username: x.name }, y.token);
}

(async () => {
  await sleep(800);
  try {
    const health = await api('/health');
    check('health v4.9.1 + burgerLootMs env', health.body.version === '1.0' &&
      health.body.burgerLootMs === 3000, JSON.stringify(health.body.version));

    const mk = async name => {
      const r = await api('/api/register', { username: name, pin: '1234' });
      return { name, token: r.body.token };
    };
    const A = await mk('AlphaVoice'), B = await mk('BravoVoice');
    const C = await mk('CharlieBlock'), D = await mk('DeltaStranger');
    await befriend(A, B); await befriend(A, C);

    // ---- V2 auth gates ----
    check('unauth signal rejected 401',
      (await api('/api/signal', { room: 'TEAM-x', to: 'BravoVoice', kind: 'offer', data: {} })).status === 401);
    check('unauth voice join rejected 401',
      (await api('/api/voice/join', { room: 'TEAM-x', peers: [] })).status === 401);
    check('unauth events ticket rejected 401',
      (await api('/api/events/ticket', { room: 'TEAM-x' })).status === 401);
    const noTicket = await fetch(BASE + '/api/events?room=TEAM-x&username=AlphaVoice');
    check('SSE without ticket rejected 401 (username query not trusted)',
      noTicket.status === 401);
    check('stranger signal rejected 403 (party/friends only)',
      (await api('/api/signal', { room: 'TEAM-x', to: 'DeltaStranger', kind: 'offer', data: {} }, A.token)).status === 403);
    check('bad signal kind rejected 400',
      (await api('/api/signal', { room: 'TEAM-x', to: 'BravoVoice', kind: 'exec', data: {} }, A.token)).status === 400);
    check('oversized signal data rejected 413',
      (await api('/api/signal', { room: 'TEAM-x', to: 'BravoVoice', kind: 'offer',
        data: { sdp: 'x'.repeat(40000) } }, A.token)).status === 413);

    // ---- V1 staggered enable, order 1: A mic first, then B ----
    const room1 = 'TEAM-AlphaVoice-BravoVoice';
    const evA = [], evB = [];
    const ctrlA = await sse(room1, evA, A.token);
    const ctrlB = await sse(room1, evB, B.token);
    await sleep(300);
    const joinA = await api('/api/voice/join', { room: room1, peers: ['BravoVoice'] }, A.token);
    check('A joins voice room first, alone', joinA.body.members.length === 1 &&
      joinA.body.members[0] === 'AlphaVoice');
    const early = await api('/api/signal',
      { room: room1, to: 'BravoVoice', kind: 'offer', data: { sdp: 'early' } }, A.token);
    check('offer before peer joins: delivered 0 (client retries)',
      early.body.delivered === 0 && early.body.reason === 'peer-not-in-voice-room');
    const joinB = await api('/api/voice/join', { room: room1, peers: ['AlphaVoice'] }, B.token);
    check('B joins second, sees A in members',
      joinB.body.members.includes('AlphaVoice') && joinB.body.members.includes('BravoVoice'));
    await sleep(400);
    check('A got voice-join event for B (re-offer trigger)',
      evA.some(e => e.ev === 'voice-join' && e.data.from === 'BravoVoice'));
    const offer = await api('/api/signal',
      { room: room1, from: 'SPOOFED', to: 'BravoVoice', kind: 'offer', data: { sdp: 'o1' } }, A.token);
    check('offer after both joined: delivered 1', offer.body.delivered === 1);
    await sleep(400);
    check('B received offer with server-derived from',
      evB.some(e => e.ev === 'signal' && e.data.kind === 'offer' && e.data.from === 'AlphaVoice'));
    const answer = await api('/api/signal',
      { room: room1, to: 'AlphaVoice', kind: 'answer', data: { sdp: 'a1' } }, B.token);
    const ice = await api('/api/signal',
      { room: room1, to: 'AlphaVoice', kind: 'ice', data: { candidate: 'c1' } }, B.token);
    check('answer + ice delivered', answer.body.delivered === 1 && ice.body.delivered === 1);

    // leave, then order 2: B mic first, then A
    await api('/api/voice/leave', { room: room1 }, A.token);
    await api('/api/voice/leave', { room: room1 }, B.token);
    await sleep(300);
    check('B got voice-leave for A',
      evB.some(e => e.ev === 'voice-leave' && e.data.from === 'AlphaVoice'));
    evA.length = 0; evB.length = 0;
    const joinB2 = await api('/api/voice/join', { room: room1, peers: ['AlphaVoice'] }, B.token);
    check('order 2: B joins first, alone', joinB2.body.members.length === 1);
    const joinA2 = await api('/api/voice/join', { room: room1, peers: ['BravoVoice'] }, A.token);
    check('order 2: A joins second, sees B', joinA2.body.members.includes('BravoVoice'));
    await sleep(400);
    check('order 2: B got voice-join for A',
      evB.some(e => e.ev === 'voice-join' && e.data.from === 'AlphaVoice'));
    const offer2 = await api('/api/signal',
      { room: room1, to: 'AlphaVoice', kind: 'offer', data: { sdp: 'o2' } }, B.token);
    check('order 2: offer delivered 1', offer2.body.delivered === 1);

    // ---- blocked rejected + voice-drop ----
    const roomC = 'TEAM-AlphaVoice-CharlieBlock';
    const evC = []; const ctrlC = await sse(roomC, evC, C.token);
    await api('/api/voice/join', { room: roomC, peers: ['CharlieBlock'] }, A.token);
    await api('/api/voice/join', { room: roomC, peers: ['AlphaVoice'] }, C.token);
    await api('/api/friends/block', { username: 'CharlieBlock' }, A.token);
    const blockedSig = await api('/api/signal',
      { room: roomC, to: 'CharlieBlock', kind: 'offer', data: { sdp: 'x' } }, A.token);
    check('blocked signal rejected 403', blockedSig.status === 403 &&
      blockedSig.body.delivered === 0);
    await sleep(400);
    check('blocked peer got voice-drop event',
      evC.some(e => e.ev === 'voice-drop' && e.data.from === 'AlphaVoice'));
    ctrlA.abort(); ctrlB.abort(); ctrlC.abort();

    // ---- Burger shared deadline + gates ----
    const qa = await api('/api/match/queue', { mode: 'burger', label: 'Burger City Only LTM' }, A.token);
    const qb = await api('/api/match/queue', { mode: 'burger', label: 'Burger City Only LTM' }, B.token);
    const mid = qa.body.match.matchId;
    check('burger same match', mid === qb.body.match.matchId);
    const preShoot = await api('/api/match/shoot', { matchId: mid, weapon: 'pistol',
      origin: { x: 1095, y: 3.9, z: 430 }, dir: { x: 1, y: 0, z: 0 } }, A.token);
    check('shoot pre-play rejected', preShoot.body.hit === false &&
      preShoot.body.reason === 'pre-play' && preShoot.body.combatLocked === true);
    await sleep(2400); // queue+staging+jetcar -> play, loot window running
    const stA = await api('/api/match/status?matchId=' + mid, null, A.token);
    const stB = await api('/api/match/status?matchId=' + mid, null, B.token);
    check('play phase, combat locked in loot', stA.body.match.phase === 'play' &&
      stA.body.match.combatLocked === true);
    check('deadline sync: same burgerLootEndsAt both clients',
      stA.body.match.burgerLootEndsAt === stB.body.match.burgerLootEndsAt &&
      stA.body.match.burgerLootEndsAt > 0);
    check('deadline fixed from server phase (playStartAt + BURGER_LOOT_MS)',
      stA.body.match.burgerLootEndsAt - stA.body.match.playStartAt === 3000);
    check('serverNow present for offset sync',
      Math.abs(stA.body.match.serverNow - Date.now()) < 5000);
    await api('/api/match/state', { matchId: mid, x: 1092, y: 2.4, z: 430, state: 'ground', hp: 100, shield: 0 }, A.token);
    const hpGate = await api('/api/match/state', { matchId: mid, x: 1098, y: 2.4, z: 430, state: 'ground', hp: 10, shield: 0 }, B.token);
    check('state hp gate during loot (reported damage ignored)',
      hpGate.body.hp === 100 && hpGate.body.combatLocked === true,
      JSON.stringify(hpGate.body));
    const lootShoot = await api('/api/match/shoot', { matchId: mid, weapon: 'pistol',
      origin: { x: 1092, y: 3.9, z: 430 }, dir: { x: 1, y: 0, z: 0 } }, A.token);
    check('shoot during loot rejected', lootShoot.body.hit === false &&
      lootShoot.body.reason === 'loot');
    const lootRevive = await api('/api/match/revive', { matchId: mid, target: 'BravoVoice' }, A.token);
    check('revive during loot rejected 409', lootRevive.status === 409 &&
      lootRevive.body.combatLocked === true);
    const waitMs = stA.body.match.burgerLootEndsAt - Date.now() + 400;
    await sleep(Math.max(0, waitMs));
    const stAfter = await api('/api/match/status?matchId=' + mid, null, A.token);
    check('combat unlocked after shared deadline', stAfter.body.match.combatLocked === false);
    const hit = await api('/api/match/shoot', { matchId: mid, weapon: 'pistol',
      origin: { x: 1092, y: 3.9, z: 430 }, dir: { x: 1, y: 0, z: 0 } }, A.token);
    check('shoot after loot hits', hit.body.hit === true, JSON.stringify(hit.body));
    await api('/api/match/leave', { matchId: mid }, A.token);
    await api('/api/match/leave', { matchId: mid }, B.token);

    // ---- persistence: merge / wipe guard / audit flood ----
    const adm = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
    const admTok = adm.body.adminToken;
    const exp1 = await api('/api/admin/backup/export', {}, admTok);
    check('backup export v2 + gameVersion', exp1.body.backup.version === 2 &&
      exp1.body.backup.gameVersion === '1.0');
    const auditBefore = (await api('/api/admin/audit', null, admTok)).body.audit
      .filter(a => a.action === 'backup-export').length;
    await api('/api/admin/backup/export', { autosave: true }, admTok);
    await api('/api/admin/backup/export', { autosave: true }, admTok);
    const auditAfterAuto = (await api('/api/admin/audit', null, admTok)).body.audit
      .filter(a => a.action === 'backup-export').length;
    check('autosave export does not flood audit', auditAfterAuto === auditBefore,
      auditBefore + ' -> ' + auditAfterAuto);
    check('.bak rotation written', fs.existsSync(path.join(dataDir, 'accounts.json.bak')));

    // divergent copy: higher stats, extra friend/history, ban in old copy
    const bk = JSON.parse(JSON.stringify(exp1.body.backup));
    const rec = bk.accounts.alphavoice;
    rec.wins = 99; rec.elims = 1234; rec.level = 42;
    rec.friends = [...new Set([...(rec.friends || []), 'GhostFriend'])];
    rec.history = [{ at: Date.now(), type: 'warn', by: 'Test', reason: 'merge-history' },
      ...(rec.history || [])];
    rec.banned = true; rec.permanent = true; rec.banReason = 'merge-ban-test';
    const imp = await api('/api/admin/backup/import', { backup: bk, merge: true }, admTok);
    check('field-level merge import ok', imp.status === 200 && imp.body.merged >= 1);
    const ov = await api('/api/admin/overview', null, admTok);
    const alpha = ov.body.playerAccounts.find(a => a.username === 'AlphaVoice');
    check('merge: stats max wins/elims/level', alpha.wins === 99 &&
      alpha.elims === 1234 && alpha.level === 42, JSON.stringify([alpha.wins, alpha.elims, alpha.level]));
    check('merge: friends union', alpha.friendsList.includes('GhostFriend') &&
      alpha.friendsList.includes('BravoVoice'));
    check('merge: history union', alpha.history.some(h => h.reason === 'merge-history'));
    check('merge: ban in either copy wins', alpha.banned === true && alpha.permanent === true);
    check('merged ban blocks login',
      (await api('/api/login', { username: 'AlphaVoice', pin: '1234' })).status === 403);
    await api('/api/admin/ban', { username: 'AlphaVoice', banned: false }, admTok);

    // resolved report wins over open copy
    const rep = await api('/api/report', { target: 'EmberFox', reason: 'Other', note: 'merge report' }, B.token);
    const exp2 = await api('/api/admin/backup/export', { autosave: true }, admTok);
    await api('/api/admin/report/resolve',
      { id: rep.body.reportId, status: 'dismissed' }, admTok);
    await api('/api/admin/backup/import', { backup: exp2.body.backup, merge: true }, admTok);
    const ov2 = await api('/api/admin/overview', null, admTok);
    const repAfter = ov2.body.reports.find(r => r.id === rep.body.reportId);
    check('merge: resolved report wins over open backup copy',
      repAfter && repAfter.status === 'dismissed');

    // empty full-replace refused without confirmWipe
    const emptyBk = { kind: 'circle-royale-backup', version: 2, accounts: {},
      moderation: { reports: [], appeals: [], audit: [] }, staff: {} };
    const wipeTry = await api('/api/admin/backup/import', { backup: emptyBk }, admTok);
    check('empty full-replace refused 409 needsConfirmWipe',
      wipeTry.status === 409 && wipeTry.body.needsConfirmWipe === true);
    const ov3 = await api('/api/admin/overview', null, admTok);
    check('accounts intact after refused wipe', ov3.body.counts.players >= 4);

    // signal rate limit (240/min): stranger spam eventually 429
    let saw429 = false;
    for (let i = 0; i < 245 && !saw429; i++) {
      const r = await api('/api/signal',
        { room: 'TEAM-x', to: 'AlphaVoice', kind: 'bye', data: null }, D.token);
      if (r.status === 429) saw429 = true;
    }
    check('signal rate limit 429', saw429);
  } catch (e) { console.error(e); fail++; }
  srv.kill();

  // ---- corrupt quarantine + .bak recovery (fresh instance) ----
  try {
    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-corrupt-'));
    const good = { survivor: { username: 'Survivor', salt: 'aa',
      pinHash: 'bb', createdAt: 1, level: 3, xp: 0, wins: 1, elims: 2,
      matches: 3, friends: [], friendRequestsIn: [], friendRequestsOut: [],
      blocked: [], history: [] } };
    fs.writeFileSync(path.join(dir2, 'accounts.json'), '{corrupt!!!');
    fs.writeFileSync(path.join(dir2, 'accounts.json.bak'), JSON.stringify(good));
    const srv2 = spawn('node', ['server.js'], { cwd: __dirname,
      env: { ...process.env, PORT: PORT + 1, DATA_DIR: dir2,
        ADMIN_KEY: 'test-key', OWNER_PIN: '1111', ADMIN_PIN: '2222' } });
    await sleep(900);
    const h = await fetch(`http://localhost:${PORT + 1}/health`).then(r => r.json());
    check('corrupt accounts.json recovered from .bak', h.playerAccounts === 1,
      'players=' + h.playerAccounts);
    check('corrupt file quarantined',
      fs.readdirSync(dir2).some(f => f.startsWith('accounts.json.corrupt-')));
    srv2.kill();
    fs.rmSync(dir2, { recursive: true, force: true });
  } catch (e) { console.error(e); fail++; }

  console.log(`\n${pass} passed, ${fail} failed`);
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})();
