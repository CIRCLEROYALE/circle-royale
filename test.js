// Automated test: two real clients + Admin HQ against a throwaway server/data.
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3107, BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-real-'));
const env = { ...process.env, PORT, DATA_DIR: dataDir, ADMIN_KEY: 'test-key', OWNER_PIN: '1111', ADMIN_PIN: '2222' };
const srv = spawn('node', ['server.js'], { cwd: __dirname, env });
let pass = 0, fail = 0;
function check(name, ok) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + name); ok ? pass++ : fail++; }
async function api(p, body, token) {
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
async function sse(room, playerId, username, events, token) {
  const ctrl = new AbortController();
  const tk = await api('/api/events/ticket', { room }, token);
  fetch(`${BASE}/api/events?ticket=${tk.body.ticket}&playerId=${playerId}`, { signal: ctrl.signal })
    .then(async r => { const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      while (true) { const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value); let i;
        while ((i = buf.indexOf('\n\n')) >= 0) { const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = (chunk.match(/event: (\w+)/) || [])[1];
          const data = (chunk.match(/data: (.*)/s) || [])[1];
          if (ev && data) events.push({ ev, data: JSON.parse(data) }); } } }).catch(() => {});
  return ctrl;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(700);
  try {
    const game = await fetch(BASE + '/game.html'); const gt = await game.text();
    check('game.html served', game.status === 200 && gt.length > 1000000);
    const adminPage = await fetch(BASE + '/admin.html');
    check('admin.html served', adminPage.status === 200);

    const bad = await api('/api/register', { username: 'admin', pin: '1234' });
    check('inappropriate exact message', bad.body.error === 'No inappropiate name please make another username');
    const a = await api('/api/register', { username: 'MarkeTest', pin: '1234' });
    check('register A', a.status === 200 && !!a.body.token);
    const dup = await api('/api/register', { username: 'marketest', pin: '9999' });
    check('taken exact message', dup.body.error === 'Username taken.');
    const b = await api('/api/register', { username: 'TeammateTest', pin: '5678' });
    check('register B', b.status === 200);
    const login = await api('/api/login', { username: 'MarkeTest', pin: '1234' });
    check('login A', login.status === 200);
    const long20 = await api('/api/register', { username: 'TwentyCharacterName1', pin: '1234' });
    check('20-char username allowed', long20.status === 200 && long20.body.account.username.length === 20);
    const long21 = await api('/api/register', { username: 'TwentyOneCharacterNm1', pin: '1234' });
    check('21-char username rejected with message', long21.status === 400 && /3–20 characters/.test(long21.body.error || ''));
    const longSearch = await fetch(BASE + '/api/friends/search?q=TwentyCharacterName1', { headers: { Authorization: 'Bearer ' + a.body.token } }).then(r=>r.json());
    check('friend search finds 20-char name', longSearch.results.some(x=>x.username==='TwentyCharacterName1'));

    const ja = await api('/api/join', { room: 'LOBBY' }, a.body.token);
    const jb = await api('/api/join', { room: 'LOBBY' }, b.body.token);
    check('both join lobby', !!ja.body.playerId && !!jb.body.playerId);
    const pres = await api('/api/presence');
    check('presence shows both', pres.body.online.length >= 2);

    const evB = []; const ctrlB = await sse('LOBBY', jb.body.playerId, 'TeammateTest', evB, b.body.token);
    await sleep(300);
    await api('/api/move', { room: 'LOBBY', playerId: ja.body.playerId, x: 500, y: 200, angle: 0 }, a.body.token);
    await api('/api/chat', { room: 'LOBBY', text: 'hello real lobby' }, a.body.token);
    // v4.9.0 voice: friends + explicit voice-room join, then signal
    await api('/api/friends/request', { username: 'TeammateTest' }, a.body.token);
    await api('/api/friends/accept', { username: 'MarkeTest' }, b.body.token);
    const vroom = 'TEAM-MarkeTest-TeammateTest';
    await api('/api/voice/join', { room: vroom, peers: ['TeammateTest'] }, a.body.token);
    await api('/api/voice/join', { room: vroom, peers: ['MarkeTest'] }, b.body.token);
    const sig = await api('/api/signal', { room: vroom, from: 'SPOOFED', to: 'TeammateTest', kind: 'offer', data: { sdp: 'test' } }, a.body.token);
    check('signal delivered count = 1', sig.body.delivered === 1);
    await sleep(500);
    check('B saw A move', evB.some(e => e.ev === 'state' && e.data.players.some(p => p.username === 'MarkeTest' && p.x === 500)));
    check('B saw A chat', evB.some(e => e.ev === 'chat' && e.data.text === 'hello real lobby'));
    check('B got voice signal, from derived server-side', evB.some(e => e.ev === 'signal' && e.data.kind === 'offer' && e.data.from === 'MarkeTest'));
    ctrlB.abort();

    const party = await api('/api/party/create', {}, a.body.token);
    check('party code created', !!party.body.party.code);
    const join = await api('/api/party/join', { code: party.body.party.code }, b.body.token);
    check('B joins party', join.body.party.members.length === 2);
    const ready = await api('/api/party/ready', { code: party.body.party.code, ready: true }, b.body.token);
    check('ready up', ready.body.party.members.find(m => m.username === 'TeammateTest').ready === true);

    // real friends only: search finds real accounts + Teammate, never bots
    const search = await fetch(BASE + '/api/friends/search?q=Teammate', { headers: { Authorization: 'Bearer ' + a.body.token } }).then(r=>r.json());
    check('friend search real+Teammate, no bots', search.results.some(x=>x.username==='Teammate'&&x.isTeammate) && !search.results.some(x=>x.username==='CopperCat'));
    const searchBot = await fetch(BASE + '/api/friends/search?q=CopperCat', { headers: { Authorization: 'Bearer ' + a.body.token } }).then(r=>r.json());
    check('bot name not searchable', searchBot.results.length === 0);
    const bFriends = await fetch(BASE + '/api/friends', { headers: { Authorization: 'Bearer ' + b.body.token } }).then(r=>r.json());
    check('friendship server-side (accepted for voice test above)', bFriends.friends.some(x=>x.username==='MarkeTest'));
    const aFriends = await fetch(BASE + '/api/friends', { headers: { Authorization: 'Bearer ' + a.body.token } }).then(r=>r.json());
    check('accept = friends both ways, online status', aFriends.friends.some(x=>x.username==='TeammateTest'&&x.online));
    const teammateAdd = await api('/api/friends/request', { username: 'Teammate' }, a.body.token);
    check('Teammate added by request only', teammateAdd.body.accepted === true);
    await api('/api/report', { target: 'TeammateTest', reason: 'Other', note:'test report', context:'match', evidence: { note: 'evidence-test', stats:{elims:2,accuracy:50,headshotPct:10,damage:100}, events:['x'] } }, a.body.token);

    const badAdmin = await api('/api/admin/login', { role: 'Owner', pin: '0000', adminKey: 'test-key' });
    check('bad admin PIN rejected', badAdmin.status === 401);
    const adm = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
    check('owner admin login', adm.status === 200 && !!adm.body.adminToken);
    const ov = await api('/api/admin/overview', null, adm.body.adminToken);
    check('HQ accounts = 3 players + 50 bots', ov.body.accounts.length === 53 && ov.body.playerAccounts.length === 3 && ov.body.botAccounts.length === 50 && ov.body.counts.players === 3 && ov.body.counts.bots === 50);
    check('HQ bots marked BOT with level/status', ov.body.botAccounts.every(a => a.isBot && a.kind === 'bot' && a.level >= 1 && /Bot|live match/.test(a.status)));
    check('HQ persistence info present', !!ov.body.persistence && !!ov.body.server.startedAt);
    const health = await api('/health');
    check('health player/bot/total counts', health.body.accounts === 3 && health.body.playerAccounts === 3 && health.body.botAccounts === 50 && health.body.totalAccounts === 53);
    const botNameReg = await api('/api/register', { username: 'EmberFox', pin: '1234' });
    check('bot username reserved (taken)', botNameReg.status === 409 && botNameReg.body.error === 'Username taken.');
    check('HQ auto report', ov.body.reports.length === 1);
    check('HQ profile detail+evidence', ov.body.accounts[0].friendsList !== undefined && ov.body.accounts[0].history !== undefined && ov.body.reports[0].evidence.note === 'evidence-test' && ov.body.matches !== undefined);

    await api('/api/admin/ban', { username: 'TeammateTest', banned: true, reason: 'test ban' }, adm.body.adminToken);
    const bannedLogin = await api('/api/login', { username: 'TeammateTest', pin: '5678' });
    check('banned cannot login', bannedLogin.status === 403);
    await api('/api/appeal', { username: 'TeammateTest', text: 'please unban test', pin: '5678' });
    const ovA = await api('/api/admin/overview', null, adm.body.adminToken);
    check('HQ auto appeal', ovA.body.appeals.length === 1);
    const apId = ovA.body.appeals[0].id;
    await api('/api/admin/appeal/note', { id: apId, text: 'Teammate: looks fine' }, adm.body.adminToken);
    const decide = await api('/api/admin/appeal/decide', { id: apId, approve: true }, adm.body.adminToken);
    check('appeal approve unban+gift', decide.body.account.banned === false && /Second Chance Wings/.test(decide.body.account.gift) && decide.body.account.xp === 500);
    const relogin = await api('/api/login', { username: 'TeammateTest', pin: '5678' });
    check('unbanned can login', relogin.status === 200);
    const ov2 = await api('/api/admin/overview', null, adm.body.adminToken);
    check('audit logged', ov2.body.audit.length >= 4);


    // staff system: Owner creates Manager+Employee, email+code login, role gates
    const mkMgr = await api('/api/admin/staff/create', { email: 'mgr@test.com', name: 'Mgr', role: 'Manager' }, adm.body.adminToken);
    check('owner creates manager, code shown once', mkMgr.status === 200 && /^CR-/.test(mkMgr.body.code) && /mgr@test.com/.test(mkMgr.body.sendText));
    const mkEmp = await api('/api/admin/staff/create', { email: 'emp@test.com', name: 'Emp', role: 'Employee' }, adm.body.adminToken);
    check('owner creates employee', mkEmp.status === 200 && !!mkEmp.body.code);
    const dupStaff = await api('/api/admin/staff/create', { email: 'mgr@test.com', role: 'Employee' }, adm.body.adminToken);
    check('duplicate staff email rejected', dupStaff.status === 409);
    const mgrLogin = await api('/api/admin/login', { email: 'mgr@test.com', code: mkMgr.body.code });
    check('manager email+code login, no admin key', mgrLogin.status === 200 && mgrLogin.body.admin.role === 'Manager');
    const empLogin = await api('/api/admin/login', { email: 'emp@test.com', code: mkEmp.body.code });
    check('employee email+code login', empLogin.status === 200 && empLogin.body.admin.role === 'Employee');
    const badCode = await api('/api/admin/login', { email: 'mgr@test.com', code: 'CR-XXXX-XXXX' });
    check('wrong staff code rejected', badCode.status === 401);
    const mgrTok = mgrLogin.body.adminToken, empTok = empLogin.body.adminToken;
    check('manager cannot ban', (await api('/api/admin/ban', { username: 'MarkeTest', banned: true }, mgrTok)).status === 403);
    check('manager can warn', (await api('/api/admin/warn', { username: 'MarkeTest', reason: 'mgr warn' }, mgrTok)).status === 200);
    check('manager cannot create staff', (await api('/api/admin/staff/create', { email: 'x@test.com', role: 'Employee' }, mgrTok)).status === 403);
    check('manager cannot decide appeals', (await api('/api/admin/appeal/decide', { id: apId, approve: true }, mgrTok)).status === 403);
    const repId = ov.body.reports[0].id;
    check('employee can note reports', (await api('/api/admin/report/note', { id: repId, text: 'emp note' }, empTok)).status === 200);
    check('employee cannot warn/resolve/ban',
      (await api('/api/admin/warn', { username: 'MarkeTest' }, empTok)).status === 403 &&
      (await api('/api/admin/report/resolve', { id: repId, status: 'dismissed' }, empTok)).status === 403 &&
      (await api('/api/admin/ban', { username: 'MarkeTest', banned: true }, empTok)).status === 403);
    const empOv = await api('/api/admin/overview', null, empTok);
    check('employee overview view-only, staff list hidden', empOv.status === 200 && empOv.body.staff.length === 0 && empOv.body.me.role === 'Employee');
    const admLogin = await api('/api/admin/login', { role: 'Admin', pin: '2222', adminKey: 'test-key' });
    check('admin cannot manage staff (owner only)',
      (await api('/api/admin/staff/create', { email: 'y@test.com', role: 'Employee' }, admLogin.body.adminToken)).status === 403);
    const staffList = await api('/api/admin/staff', null, adm.body.adminToken);
    const empRec = staffList.body.staff.find(x => x.email === 'emp@test.com');
    await api('/api/admin/staff/disable', { id: empRec.id, disabled: true }, adm.body.adminToken);
    check('disabled staff session killed + login blocked',
      (await api('/api/admin/overview', null, empTok)).status === 401 &&
      (await api('/api/admin/login', { email: 'emp@test.com', code: mkEmp.body.code })).status === 401);
    const reset = await api('/api/admin/staff/reset', { id: empRec.id }, adm.body.adminToken);
    check('owner resets code, reset keeps disabled, enable + new code works',
      reset.status === 200 && reset.body.code !== mkEmp.body.code &&
      (await api('/api/admin/login', { email: 'emp@test.com', code: reset.body.code })).status === 401 &&
      (await api('/api/admin/staff/disable', { id: empRec.id, disabled: false }, adm.body.adminToken)).status === 200 &&
      (await api('/api/admin/login', { email: 'emp@test.com', code: mkEmp.body.code })).status === 401 &&
      (await api('/api/admin/login', { email: 'emp@test.com', code: reset.body.code })).status === 200);
    await api('/api/admin/staff/delete', { id: empRec.id }, adm.body.adminToken);
    check('deleted staff cannot login',
      (await api('/api/admin/login', { email: 'emp@test.com', code: reset.body.code })).status === 401);
    const ovStaff = await api('/api/admin/overview', null, adm.body.adminToken);
    check('staff actions audit-logged', ovStaff.body.audit.some(x => x.action === 'staff-create') &&
      ovStaff.body.audit.some(x => x.action === 'staff-delete'));


    // ---- report system E2E ----
    const guestRep = await api('/api/report', { guest:true, guestName:'GuestTester', target:'EmberFox', reason:'Aimbot', note:'guest saw it', context:'spectate', evidence:{stats:{elims:9,accuracy:90,headshotPct:80,damage:900}} });
    check('guest report accepted + marked', guestRep.status===200 && !!guestRep.body.reportId);
    const dupeRep = await api('/api/report', { guest:true, guestName:'GuestTester', target:'EmberFox', reason:'Aimbot', context:'spectate' });
    check('duplicate report deduped', dupeRep.body.duplicate===true && dupeRep.body.reportId===guestRep.body.reportId);
    check('self report rejected', (await api('/api/report',{target:'MarkeTest',reason:'Other'},a.body.token)).status===400);
    check('unknown target rejected', (await api('/api/report',{target:'NoSuchPlayer99',reason:'Other'},a.body.token)).status===404);
    check('no-login non-guest report rejected', (await api('/api/report',{target:'EmberFox',reason:'Other'})).status===401);
    const ovRep = await api('/api/admin/overview', null, adm.body.adminToken);
    const gRep = ovRep.body.reports.find(r=>r.id===guestRep.body.reportId);
    check('HQ sees guest report + evidence + context', !!gRep && gRep.reporterGuest===true && gRep.context==='spectate' && gRep.evidence.stats.accuracy===90);
    const confWarn = await api('/api/admin/report/resolve', { id: repId, status:'confirmed', action:'warn' }, adm.body.adminToken);
    check('confirm+warn applies warning', confWarn.status===200 && /WARNING/.test(confWarn.body.action));
    check('re-resolve blocked', (await api('/api/admin/report/resolve',{id:repId,status:'dismissed'},adm.body.adminToken)).status===409);
    const cheater = await api('/api/register', { username:'CheaterTest', pin:'1234' });
    const aimRep = await api('/api/report', { target:'CheaterTest', reason:'Aimbot', context:'death', evidence:{stats:{accuracy:99}} }, a.body.token);
    const confBan = await api('/api/admin/report/resolve', { id:aimRep.body.reportId, status:'confirmed', action:'auto' }, adm.body.adminToken);
    check('confirmed Aimbot = 30-day ban', /BANNED CheaterTest 30 days/.test(confBan.body.action));
    check('report-banned cannot login', (await api('/api/login',{username:'CheaterTest',pin:'1234'})).status===403);
    const falseRep = await api('/api/register', { username:'FalseReporter', pin:'1234' });
    const targets=['EmberFox','QuietQuinn','CopperCat','NightOwl99','PineRunner'];
    let lastDismiss=null;
    for (let i=0;i<5;i++){
      const rr=await api('/api/report',{target:targets[i],reason:'Other',note:'false '+i,context:'lobby'},falseRep.body.token);
      lastDismiss=await api('/api/admin/report/resolve',{id:rr.body.reportId,status:'dismissed'},adm.body.adminToken);
      if(i===2) check('3 dismissed = false-report warning', /WARNED/.test(lastDismiss.body.action));
    }
    check('5 dismissed = false-report ban', /BANNED 3 days for false reporting/.test(lastDismiss.body.action));
    check('false-reporter cannot login', (await api('/api/login',{username:'FalseReporter',pin:'1234'})).status===403);
    const ovRep2 = await api('/api/admin/overview', null, adm.body.adminToken);
    const frAcct = ovRep2.body.playerAccounts.find(x=>x.username==='FalseReporter');
    check('HQ reporter record strikes/bans', frAcct.reportStats.dismissed===5 && frAcct.reportStats.falseBans===1 && frAcct.banned===true);
    // guest report dismiss = no strikes crash
    const gDismiss = await api('/api/admin/report/resolve',{id:guestRep.body.reportId,status:'dismissed'},adm.body.adminToken);
    check('guest report dismiss safe', gDismiss.status===200 && /guest reporter/.test(gDismiss.body.action));

    // backup export/import + bot moderation
    const bk = await api('/api/admin/backup/export', {}, adm.body.adminToken);
    check('owner exports backup with accounts', bk.status === 200 && bk.body.backup.kind === 'circle-royale-backup' && !!bk.body.backup.accounts.marketest);
    check('employee cannot export backup', (await api('/api/admin/backup/export', {}, mgrTok)).status === 403);
    check('manager cannot import backup', (await api('/api/admin/backup/import', { backup: bk.body.backup }, mgrTok)).status === 403);
    const botBan = await api('/api/admin/ban', { username: 'EmberFox', banned: true, reason: 'bot test' }, adm.body.adminToken);
    check('bot ban works in HQ', botBan.status === 200 && botBan.body.account.isBot && botBan.body.account.banned);
    const ovBot = await api('/api/admin/overview', null, adm.body.adminToken);
    check('banned bot shows in HQ roster', ovBot.body.botAccounts.find(a => a.username === 'EmberFox').banned === true);
    await api('/api/admin/ban', { username: 'EmberFox', banned: false }, adm.body.adminToken);
    const imp = await api('/api/admin/backup/import', { backup: bk.body.backup }, adm.body.adminToken);
    check('owner imports backup, counts restored', imp.status === 200 && imp.body.counts.players === 5 && imp.body.counts.bots === 50);
    const loginAfterImport = await api('/api/login', { username: 'MarkeTest', pin: '1234' });
    check('restored account can login with same PIN', loginAfterImport.status === 200);
    // sessions were cleared by import; re-login admin + B for later checks
    const adm2 = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
    adm.body.adminToken = adm2.body.adminToken;
    const reloginB2 = await api('/api/login', { username: 'TeammateTest', pin: '5678' });
    relogin.body.token = reloginB2.body.token;
    login.body.token = loginAfterImport.body.token; // import cleared old sessions

    // v2.8 account separation: logout kills the session for real,
    // the other account is untouched, re-login is a fresh session
    const meBefore = await api('/api/me', null, login.body.token);
    check('me before logout', meBefore.status === 200 && meBefore.body.account.username === 'MarkeTest');
    const lo = await api('/api/logout', {}, login.body.token);
    check('logout ok', lo.status === 200 && lo.body.ok === true);
    const meAfter = await api('/api/me', null, login.body.token);
    check('session dead after logout (no auto-login)', meAfter.status === 401);
    const meOther = await api('/api/me', null, relogin.body.token);
    check('other account session untouched', meOther.status === 200 && meOther.body.account.username === 'TeammateTest');
    const presAfter = await api('/api/presence');
    check('presence cleared on logout', !presAfter.body.online.some(p => p.username === 'MarkeTest'));
    const reloginA = await api('/api/login', { username: 'MarkeTest', pin: '1234' });
    check('re-login after logout works, own account', reloginA.status === 200 &&
      reloginA.body.account.username === 'MarkeTest' && reloginA.body.token !== login.body.token);
  } catch (e) { console.error(e); fail++; }
  console.log(`\n${pass} passed, ${fail} failed`);
  srv.kill(); fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(fail ? 1 : 0);
})();
