// Admin HQ fix regression: logout, login brake, note/appeal guards,
// Employee overview redaction, staff-disable boolean, HQ frontend guards.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
let pass = 0, fail = 0;
const check = (n, c, extra) => { if (c) { pass++; console.log('PASS', n); }
  else { fail++; console.log('FAIL', n, extra || ''); } };
const PORT = 3417, BASE = 'http://127.0.0.1:' + PORT;
async function api(p, body, tok) {
  const r = await fetch(BASE + p, { method: body === null ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body === null ? undefined : JSON.stringify(body) });
  let d = null; try { d = await r.json(); } catch {}
  return { status: r.status, body: d };
}
(async () => {
  const hq = fs.readFileSync(path.join(__dirname, 'public/admin.html'), 'utf8');
  check('HQ cancel-ban aborts', hq.includes('if(reason===null)return'));
  check('HQ appeals decide pending-only', hq.includes('a.status==="pending")&&can("appealDecide")'));
  check('HQ mobile table scroll + media query', hq.includes('.scroll{overflow-x:auto') && hq.includes('@media(max-width:640px)'));
  check('HQ adminLocked warning', hq.includes('d.adminLocked'));
  check('HQ onclick ids use qn', hq.includes("qn(r.id)") && hq.includes("qn(a.id)") && hq.includes("qn(s.id)"));
  check('HQ backup buttons gated', hq.includes('gateBackupButtons'));
  check('HQ import kind validated', hq.includes('backup.kind!=="circle-royale-backup"'));

  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-hqfix-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: __dirname,
    env: { ...process.env, PORT: String(PORT), DATA_DIR: data,
      OWNER_PIN: '1357', ADMIN_PIN: '2468', ADMIN_KEY: 'test-key-1234567890' },
    stdio: 'ignore' });
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch(BASE + '/health');
      if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 200)); }
    await api('/api/register', { username: 'HqVictim', pin: '1234' });
    const badKey = await api('/api/admin/login', { role: 'Owner', pin: '1357', adminKey: 'wrong' });
    check('wrong admin key 401', badKey.status === 401);
    const adm = await api('/api/admin/login', { role: 'Owner', pin: '1357', adminKey: 'test-key-1234567890' });
    check('owner login', adm.status === 200 && !!adm.body.adminToken);
    const tok = adm.body.adminToken;
    // staff employee + redaction
    const emp = await api('/api/admin/staff/create',
      { email: 'emp@test.com', name: 'Emp', role: 'Employee' }, tok);
    check('employee created', emp.status === 200 && !!emp.body.code);
    const empLogin = await api('/api/admin/login', { email: 'emp@test.com', code: emp.body.code });
    const empTok = empLogin.body.adminToken;
    const ovE = await api('/api/admin/overview', null, empTok);
    check('employee overview audit redacted', Array.isArray(ovE.body.audit) && ovE.body.audit.length === 0);
    check('employee overview friends/history redacted',
      ovE.body.playerAccounts.every(a => a.friendsList.length === 0 && a.history.length === 0));
    check('employee cannot export backup',
      (await api('/api/admin/backup/export', {}, empTok)).status === 403);
    // staff disable needs boolean
    const ov = await api('/api/admin/overview', null, tok);
    const empRec = ov.body.staff.find(x => x.email === 'emp@test.com');
    check('staff disable without boolean 400',
      (await api('/api/admin/staff/disable', { id: empRec.id }, tok)).status === 400);
    // empty notes rejected (report + appeal paths need ids; use report flow)
    await api('/api/admin/ban', { username: 'HqVictim', banned: true, reason: 'test' }, tok);
    const ap = await api('/api/appeal', { username: 'HqVictim', text: 'sorry', pin: '1234' });
    const ov2 = await api('/api/admin/overview', null, tok);
    const apId = ov2.body.appeals[0] && ov2.body.appeals[0].id;
    check('appeal exists', !!apId, JSON.stringify(ap.body));
    check('appeal without PIN rejected',
      (await api('/api/appeal', { username: 'HqVictim', text: 'junk' })).status === 401);
    check('owner-protection ban case-insensitive',
      (await api('/api/admin/ban', { username: 'TEAMMATE', banned: true }, empTok)).status === 403);
    check('ban string boolean rejected',
      (await api('/api/admin/ban', { username: 'HqVictim', banned: 'false' }, tok)).status === 400);
    check('empty appeal note 400',
      (await api('/api/admin/appeal/note', { id: apId, text: '  ' }, tok)).status === 400);
    const decide = await api('/api/admin/appeal/decide', { id: apId, approve: true }, tok);
    check('appeal approve unbans+gift', decide.status === 200 && decide.body.account.banned === false);
    check('re-decide appeal 409',
      (await api('/api/admin/appeal/decide', { id: apId, approve: false }, tok)).status === 409);
    // logout kills admin token
    check('admin logout ok', (await api('/api/admin/logout', {}, tok)).status === 200);
    check('admin token dead after logout',
      (await api('/api/admin/overview', null, tok)).status === 401);
    // login brake: 10 fails then 429 (fresh identity Admin)
    let last = 0;
    for (let i = 0; i < 11; i++)
      last = (await api('/api/admin/login', { role: 'Admin', pin: '0000', adminKey: 'test-key-1234567890' })).status;
    check('admin login brake 429 after repeated fails', last === 429, 'last=' + last);
  } finally { srv.kill(); fs.rmSync(data, { recursive: true, force: true }); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
