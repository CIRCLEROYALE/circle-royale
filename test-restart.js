// Simulates Marke's HQ auto-save idea: server wipes on restart, HQ's
// saved backup auto-imports (merge) and nobody loses anything.
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3109, BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const check = (n, ok) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n); ok ? pass++ : fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, body, token) {
  const r = await fetch(BASE + p, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
function start(dataDir) {
  return spawn('node', ['server.js'], { cwd: __dirname,
    env: { ...process.env, PORT, DATA_DIR: dataDir, ADMIN_KEY: 'test-key', OWNER_PIN: '1111', ADMIN_PIN: '2222' } });
}
(async () => {
  // --- Server instance 1: players exist before HQ ever opens ---
  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-before-'));
  let srv = start(dir1); await sleep(800);
  const h1 = await api('/health');
  check('health hq-html-2 + startedAt', h1.body.hqVersion === 'hq-html-2' && !!h1.body.startedAt);
  await api('/api/register', { username: 'PreExisting', pin: '1234' });
  const p2 = await api('/api/register', { username: 'SecondPlayer', pin: '5678' });
  await api('/api/report', { target: 'EmberFox', reason: 'Teaming', note: 'restart test' }, p2.body.token);
  const adm = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
  const ov1 = await api('/api/admin/overview', null, adm.body.adminToken);
  check('pre-existing real accounts auto-appear in HQ', ov1.body.playerAccounts.length === 2 &&
    ov1.body.playerAccounts.some(a => a.username === 'PreExisting'));
  check('all 50 bots auto-appear in HQ', ov1.body.botAccounts.length === 50);
  check('overview carries server startedAt for restart detection', ov1.body.server.startedAt === h1.body.startedAt);
  // HQ auto-save (what the HTML does every minute into localStorage)
  const bk = await api('/api/admin/backup/export', {}, adm.body.adminToken);
  const autoSave = { backup: bk.body.backup, savedAt: Date.now(), serverStartedAt: h1.body.startedAt };
  check('auto-save export has accounts+reports', !!autoSave.backup.accounts.preexisting &&
    autoSave.backup.moderation.reports.length === 1);
  const staff = await api('/api/admin/staff/create',
    { email: 'mgr@test.com', name: 'Mgr', role: 'Manager' }, adm.body.adminToken);
  const bk2 = await api('/api/admin/backup/export', {}, adm.body.adminToken);
  autoSave.backup = bk2.body.backup;

  // --- Free-host restart: new instance, wiped disk ---
  srv.kill(); await sleep(400);
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-after-'));
  srv = start(dir2); await sleep(800);
  const h2 = await api('/health');
  check('restart detected: startedAt changed, accounts wiped',
    h2.body.startedAt !== autoSave.serverStartedAt && h2.body.playerAccounts === 0);
  check('old admin token dead after restart', (await api('/api/admin/overview', null, adm.body.adminToken)).status === 401);
  // A brand-new player registers on the wiped server before HQ restores
  await api('/api/register', { username: 'BrandNew', pin: '9999' });
  // HQ: Owner signs in again -> auto-import (merge)
  const adm2 = await api('/api/admin/login', { role: 'Owner', pin: '1111', adminKey: 'test-key' });
  const imp = await api('/api/admin/backup/import', { backup: autoSave.backup, merge: true }, adm2.body.adminToken);
  check('auto-restore merge ok', imp.status === 200 && imp.body.merge === true && imp.body.restored === 2);
  const ov2 = await api('/api/admin/overview', null, adm2.body.adminToken);
  check('HQ shows restored + brand-new + 50 bots', ov2.body.counts.players === 3 && ov2.body.counts.bots === 50);
  check('reports restored', ov2.body.reports.length === 1 && ov2.body.reports[0].target === 'EmberFox');
  check('staff restored', ov2.body.staff.some(s => s.email === 'mgr@test.com'));
  check('audit shows auto-restore', ov2.body.audit.some(a => a.action === 'backup-auto-restore'));
  check('restored player logs in with same PIN', (await api('/api/login', { username: 'PreExisting', pin: '1234' })).status === 200);
  check('brand-new player kept + logs in', (await api('/api/login', { username: 'BrandNew', pin: '9999' })).status === 200);
  check('staff code still works after restore',
    (await api('/api/admin/login', { email: 'mgr@test.com', code: staff.body.code })).status === 200);
  // Re-running auto-restore is harmless (idempotent merge)
  const imp2 = await api('/api/admin/backup/import', { backup: autoSave.backup, merge: true }, adm2.body.adminToken);
  check('second auto-restore keeps newer, no dupes', imp2.body.restored === 0 && imp2.body.kept === 2 &&
    imp2.body.counts.players === 3);
  const ov3 = await api('/api/admin/overview', null, adm2.body.adminToken);
  check('no duplicate reports after re-restore', ov3.body.reports.length === 1);
  srv.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
