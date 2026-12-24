// CIRCLE ROYALE Version 1.0 server
const GAME_VERSION = '1.0';
// Real accounts, presence/lobby, party rooms, chat, WebRTC voice signaling,
// real Admin HQ data (accounts/reports/appeals/audit auto from this server).
// Zero dependencies: Node built-ins only. Run: node server.js
// Real match sync (queue/bot-fill/staging/Jetcar/positions/shooting/health/circle/loot seed).
// Friends: real server accounts only (no bot directory).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '::'; // dual-stack IPv6+IPv4 (Render port scan)
const IS_PROD = process.env.NODE_ENV === 'production';
// Secrets come from environment variables on the host (never commit them).
// Local defaults exist ONLY for Marke's PC test; production refuses them.
const ADMIN_KEY = String(process.env.ADMIN_KEY || 'change-me-admin-key').trim();
const OWNER_PIN = String(process.env.OWNER_PIN || '1111').trim();
const ADMIN_PIN = String(process.env.ADMIN_PIN || process.env['K'+'AI_PIN'] || '2222').trim();
const SECRETS_OK = !(ADMIN_KEY === 'change-me-admin-key' || OWNER_PIN === '1111' || ADMIN_PIN === '2222'
  || ADMIN_KEY.length < 16 || !/^\d{4,8}$/.test(OWNER_PIN) || !/^\d{4,8}$/.test(ADMIN_PIN));
// Deploy fix: never exit before binding the port (Render health check then
// times out for ~18 min with no clear reason). If production secrets are
// missing/invalid (e.g. blueprint sync cleared them), start in LOCKED mode:
// game + /health work, Admin HQ login is disabled until env vars are fixed.
const ADMIN_LOCKED = IS_PROD && !SECRETS_OK;
if (ADMIN_LOCKED) console.error('ADMIN LOCKED: set OWNER_PIN, ADMIN_PIN (4-8 digits, not defaults) and ADMIN_KEY (16+ chars) in Render Environment, then redeploy. Game is running; HQ login disabled.');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC = path.join(__dirname, 'public');
fs.mkdirSync(DATA, { recursive: true });
const ACCOUNTS_FILE = path.join(DATA, 'accounts.json');
const MOD_FILE = path.join(DATA, 'moderation.json');
const STAFF_FILE = path.join(DATA, 'staff.json');

function load(f, fb) {
  // v4.9.1 P5: a corrupt file is quarantined (never silently dropped),
  // then the .bak rotation is tried before falling back to empty.
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') {
      try { const q = f + '.corrupt-' + Date.now(); fs.renameSync(f, q);
        console.error('CORRUPT DATA QUARANTINED', q, e.message); } catch {}
      try { const bak = JSON.parse(fs.readFileSync(f + '.bak', 'utf8'));
        console.error('Recovered', f, 'from .bak rotation'); return bak; } catch {}
    }
    return fb;
  }
}
function save(f, o) { // tmp + fsync + .bak rotation + rename + dir fsync
  try {
    const tmp = f + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, JSON.stringify(o, null, 2)); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    try { if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak'); } catch {}
    fs.renameSync(tmp, f);
    try { const dfd = fs.openSync(path.dirname(f), 'r'); fs.fsyncSync(dfd); fs.closeSync(dfd); } catch {}
    return true;
  } catch (e) { console.error('SAVE FAILED', f, e.message); return false; } }
const SERVER_STARTED_AT = Date.now();
// Render free tier disk is EPHEMERAL: data/ is wiped on every restart/
// redeploy unless DATA_DIR points at a paid persistent disk. HQ warns
// about this and offers backup export/import until then.
const PERSISTENCE = process.env.DATA_DIR
  ? { mode: 'persistent-disk', persistent: true, warning: null }
  : IS_PROD
    ? { mode: 'ephemeral-free-host', persistent: false,
        warning: 'Free host storage resets on restart. Admin HQ auto-save is the persistence system: keep HQ open signed in as Owner/Admin so it auto-saves and auto-restores everyone after a reset.' }
    : { mode: 'local-folder', persistent: true, warning: null };

let accounts = load(ACCOUNTS_FILE, {}); // lowerName -> record (username keeps display case)
if (!accounts || typeof accounts !== 'object' || Array.isArray(accounts)) accounts = {};
// v3.0 migration: old test name -> Teammate in saved accounts/friends
(function(){const OLD='K'+'ai';let changed=false;
 for(const a of Object.values(accounts)){ensureAccount(a);
  for(const k of ['friends','friendRequestsIn','friendRequestsOut','blocked']){
   const before=a[k].join('|');
   a[k]=[...new Set(a[k].map(n=>n===OLD?'Teammate':n))];
   if(a[k].join('|')!==before)changed=true;}}
 if(accounts[OLD.toLowerCase()]&&!accounts.teammate){
  const rec=accounts[OLD.toLowerCase()];rec.username='Teammate';
  accounts.teammate=rec;delete accounts[OLD.toLowerCase()];changed=true;}
 if(changed)save(ACCOUNTS_FILE,accounts);})();

let moderation = load(MOD_FILE, { reports: [], appeals: [], audit: [] });
if (!moderation || typeof moderation !== 'object' || Array.isArray(moderation)) moderation = { reports: [], appeals: [], audit: [] };
for (const k of ['reports', 'appeals', 'audit']) if (!Array.isArray(moderation[k])) moderation[k] = [];
if (!moderation.botAccounts || typeof moderation.botAccounts !== 'object') moderation.botAccounts = {};
// ---- BOT ACCOUNTS (HQ roster) ----
// The 50 named bots that fill matches. They are not login accounts and
// never appear in friend search, but Admin HQ lists them (marked BOT)
// with level/status so Marke' can see every account in the game.
// Ban/warn state for bots lives in moderation.botAccounts.
const BOT_ACCOUNT_NAMES = ['EmberFox','QuietQuinn','CopperCat','NightOwl99','PineRunner','MirrorMara','CrownChaser','HarvestHank','SeaglassSue','IronIvy','MapleMoss','RidgeRex','CinderCleo','KestrelVale','VelvetVic','CopperCoyote','AmberAnt','FrostFern','OnyxOtter','JuniperJay','SableSam','TopazTess','WillowWren','CobaltCole','HazelHawk','RowanRue','FlintFaye','GarnetGus','IndigoIris','JasperJolt','KarmaKite','LumenLou','MagmaMia','NomadNina','OpalOmar','PepperPaz','QuartzQuill','RavenRook','SierraSol','TalonTara','UmberUgo','VaporVera','WickWanda','XenonXan','YarrowYara','ZephyrZed','BrambleBen','CloverCai','DuneDara','EchoElio'];
function botSeed(name) { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function botState(name) {
  if (!moderation.botAccounts[name]) moderation.botAccounts[name] = { banned: false, banReason: null, warnings: 0, bans:0, banUntil:0, permanent:false, reportStats:null, history: [] };
  ensureReportStats(moderation.botAccounts[name]);
  const st = moderation.botAccounts[name]; if (!Array.isArray(st.history)) st.history = []; return st;
}
function isBotName(name) { return BOT_ACCOUNT_NAMES.includes(String(name || '')); }
function botInLiveMatch(name) {
  for (const m of matches.values())
    if (m.phase !== 'ended' && (m.botNames || []).includes(name)) return m.id;
  return null;
}
function botAccountView(name) {
  const h = botSeed(name), st = botState(name);
  const level = 1 + (h % 24);
  const liveMatch = botInLiveMatch(name);
  return { username: name, kind: 'bot', isBot: true, level, xp: (h % 900) + level * 40,
    wins: h % 37, elims: 20 + (h % 480), matches: 30 + (h % 300),
    banned: isCurrentlyBanned(st), banReason: st.banReason || null, banUntil: st.banUntil||0, permanent:!!st.permanent, warnings: st.warnings || 0, bans: st.bans||0, reportStats: st.reportStats,
    gift: null, createdAt: null, lastLogin: null, online: !!liveMatch, liveMatch,
    status: isCurrentlyBanned(st) ? 'Banned bot — excluded from matches' : liveMatch ? 'In live match ' + liveMatch : 'Bot — fills matches when real players are short',
    friends: 0, friendsList: [], history: st.history,
    reportsAgainst: moderation.reports.filter(r => r.target === name),
    reportsBy: [], appeals: [] };
}
function botAccountsList() { return BOT_ACCOUNT_NAMES.map(botAccountView); }
function accountCounts() {
  const players = Object.keys(accounts).length;
  return { players, bots: BOT_ACCOUNT_NAMES.length, total: players + BOT_ACCOUNT_NAMES.length,
    online: presenceList().length };
}
let staff = load(STAFF_FILE, {}); // emailLower -> {id,email,name,role,salt,codeHash,disabled,createdAt,createdBy,lastLogin}
if (!staff || typeof staff !== 'object' || Array.isArray(staff)) staff = {};
function saveStaff(){ save(STAFF_FILE, staff); }
function staffView(r){ return r?{id:r.id,email:r.email,name:r.name,role:r.role,disabled:!!r.disabled,createdAt:r.createdAt,createdBy:r.createdBy,lastLogin:r.lastLogin||null}:null; }
function genStaffCode(){ const abc='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const part=n=>Array.from({length:n},()=>abc[crypto.randomInt(abc.length)]).join(''); return 'CR-'+part(4)+'-'+part(4); }
const PERMISSIONS={
 Owner:['view','warn','ban','reportResolve','reportNote','appealNote','appealDecide','staffView','staffManage','backupExport','backupImport'],
 Admin:['view','warn','ban','reportResolve','reportNote','appealNote','appealDecide','staffView','backupExport','backupImport'],
 Manager:['view','warn','reportResolve','reportNote','appealNote'],
 Employee:['view','reportNote','appealNote']};
function can(admin,perm){ return !!admin && (PERMISSIONS[admin.role]||[]).includes(perm); }
function permissionsFor(role){ return PERMISSIONS[role]||[]; }
for (const a of Object.values(accounts)) { ensureAccount(a);
  for (const k of ['friends','friendRequestsIn','friendRequestsOut','blocked'])
    a[k] = a[k].map(n => n === 'Teammate' ? 'Teammate' : n); }
function ensureReportStats(rec){ if(!rec) return null;
  if(!rec.reportStats||typeof rec.reportStats!=='object') rec.reportStats={};
  const r=rec.reportStats;
  for(const k of ['filed','confirmed','dismissed','falseStrikes','falseWarnings','falseBans','lastFalseAt']) if(typeof r[k]!=='number') r[k]=0;
  if(typeof r.falseWarned!=='boolean') r.falseWarned=false;
  if(typeof rec.warnings!=='number') rec.warnings=0;
  if(typeof rec.bans!=='number') rec.bans=0;
  if(typeof rec.banUntil!=='number') rec.banUntil=0;
  if(typeof rec.permanent!=='boolean') rec.permanent=false;
  return r; }
function isCurrentlyBanned(rec){ return !!rec && (!!rec.permanent || (rec.banUntil||0)>Date.now() || (!!rec.banned && !(rec.banUntil>0))); }
function decayFalseStrikes(rec){ const r=ensureReportStats(rec); if(!r) return 0;
  if(r.falseStrikes>0 && r.lastFalseAt){ const clean=Math.floor((Date.now()-r.lastFalseAt)/(14*86400000));
    if(clean>0){ r.falseStrikes=Math.max(0,r.falseStrikes-clean); r.lastFalseAt+=clean*14*86400000;
      if(r.falseStrikes<3) r.falseWarned=false; } }
  return r.falseStrikes; }
function moderationRecordFor(name){ const a=findAccount(name); if(a) return {rec:ensureAccount(a), account:a, isBot:false};
  if(isBotName(name)) return {rec:botState(name), account:null, isBot:true}; return null; }
function saveModerationRecord(m){ if(!m) return; if(m.isBot) save(MOD_FILE,moderation); else save(ACCOUNTS_FILE,accounts); }
const REPORT_REASONS=['Stream Sniping','Aimbot','Hacking / Cheats','Macros','Teaming (Solo)','Team Teaming (Duos)','Other'];
const INSTANT_BAN_REASONS=['Aimbot','Hacking / Cheats','Macros'];
function cleanEvidence(ev){ if(!ev||typeof ev!=='object'||Array.isArray(ev)) return null;
  try{ const txt=JSON.stringify(ev); if(txt.length>12000) return {truncated:true, note:'Evidence was too large and was trimmed by the server.'};
    return JSON.parse(txt); }catch(e){ return null; } }
function ensureAccount(a){ if(!a) return a;
  for (const k of ['friends','friendRequestsIn','friendRequestsOut','blocked','history']) if(!Array.isArray(a[k])) a[k]=[];
  a.level=a.level||1; a.xp=a.xp||0; a.wins=a.wins||0; a.elims=a.elims||0; a.matches=a.matches||0; ensureReportStats(a); return a; }
if (!moderation.audit) moderation.audit = [];
const sessions = new Map();      // token -> username (display)
const adminSessions = new Map(); // token -> {role:'Owner'|'Admin', name}
const presence = new Map();      // username -> {username,lastSeen,room,party,ready}
const parties = new Map();       // code -> {code,leader,members:Map(username->{username,ready})}
const clients = new Set();       // SSE {res,room,playerId,username}
const roomPlayers = new Map();   // room -> Map(playerId->{id,username,x,y,angle,hp,color})

const BAD = /(fuck|shit|bitch|nigg|faggot|retard|porn|sex|dick|pussy|admin|moderator|owner|system|circle ?royale|havenfall)/i;
function hashPin(pin, salt) { return crypto.createHash('sha256').update(salt + ':' + pin).digest('hex'); }
function safeEq(a, b) { const x = Buffer.from(String(a ?? '')), y = Buffer.from(String(b ?? ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y); }
// Admin login brute-force brake: 10 failed tries per IP+identity per
// 10 minutes, then 429. Successful login clears the counter.
const adminLoginFails = new Map();
function adminLoginBlocked(key) { const r = adminLoginFails.get(key);
  return !!r && r.count >= 10 && Date.now() - r.first < 600000; }
function adminLoginFailed(key) { const now = Date.now(); let r = adminLoginFails.get(key);
  if (!r || now - r.first >= 600000) r = { count: 0, first: now };
  r.count++; adminLoginFails.set(key, r);
  if (adminLoginFails.size > 5000) adminLoginFails.clear(); }
function findAccount(username) { return accounts[String(username || '').toLowerCase()] || null; }
function publicAccount(a) {
  if (!a) return null;
  return { username: a.username, kind: 'player', isBot: false, level: a.level, xp: a.xp, wins: a.wins, elims: a.elims,
    matches: a.matches || 0, banned: isCurrentlyBanned(a), banReason: a.banReason || null, banUntil:a.banUntil||0, permanent:!!a.permanent,
    warnings: a.warnings || 0, bans:a.bans||0, reportStats:ensureReportStats(a), gift: a.gift || null, createdAt: a.createdAt, lastLogin: a.lastLogin || null,
    online: presence.has(a.username), friends: (a.friends||[]).length };
}
function audit(by, action, target, detail) {
  moderation.audit.unshift({ id: 'AU' + Date.now() + Math.floor(Math.random() * 999), by, action, target, detail: String(detail || '').slice(0,300), at: Date.now() });
  moderation.audit = moderation.audit.slice(0, 500); save(MOD_FILE, moderation);
}
function presenceList() {
  const now = Date.now();
  for (const [u, p] of presence) if (now - p.lastSeen > 10000) presence.delete(u);
  return [...presence.values()];
}
function partyState(code) {
  const p = parties.get(code); if (!p) return null;
  return { code, leader: p.leader, members: [...p.members.values()] };
}
function roomState(code) {
  const r = roomPlayers.get(code);
  return { room: code, players: r ? [...r.values()] : [] };
}
function broadcast(room, type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) if (c.room === room) c.res.write(msg);
}
function broadcastAll(type, data) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.res.write(msg);
}
function sendJson(res, code, obj) {
  const headers = { 'Content-Type': 'application/json' };
  // Standalone Admin HQ HTML (opened as a file / other origin) talks to
  // the admin API with a bearer token — no cookies, PIN/code still required.
  if (res._adminCors) {
    headers['Access-Control-Allow-Origin'] = '*';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Admin-Key';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
  }
  res.writeHead(code, headers); res.end(JSON.stringify(obj));
}
function readBody(req, maxBytes) {
  // v4.9.1 body size caps: default 256KB, backup import passes a larger cap.
  const cap = maxBytes || 262144;
  return new Promise(resolve => { let b = '', tooLarge = false;
    if (+req.headers['content-length'] > cap) tooLarge = true;
    req.on('data', d => { if (b.length + d.length > cap) { tooLarge = true; return; } b += d; });
    req.on('end', () => {
      if (tooLarge) return resolve({ __bodyTooLarge: true });
      try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({})); });
}
function authUser(req, body) {
  const t = (req.headers.authorization || '').replace('Bearer ', '') || (body && body.token);
  const name = sessions.get(t) || null;
  if (name) { const a = findAccount(name); if (a && isCurrentlyBanned(ensureAccount(a))) { sessions.delete(t); return null; } }
  return name;
}
function authAdmin(req, body) {
  const t = (req.headers.authorization || '').replace('Bearer ', '') || (body && body.adminToken);
  if (adminSessions.has(t)) {
    const sess = adminSessions.get(t);
    if (sess.staffId) { // staff sessions die the second Owner disables/deletes/resets them
      const rec = Object.values(staff).find(r => r.id === sess.staffId);
      if (!rec || rec.disabled) { adminSessions.delete(t); return null; }
      sess.role = rec.role; sess.name = rec.name; sess.email = rec.email;
    }
    return sess;
  }
  if (!ADMIN_LOCKED && safeEq(req.headers['x-admin-key'], ADMIN_KEY)) return { role: 'Owner', name: "Marke' (key)" };
  return null;
}
function killStaffSessions(staffId){ for(const [t,sess] of adminSessions) if(sess.staffId===staffId) adminSessions.delete(t); }
function touch(username, extra) {
  const p = presence.get(username) || { username, room: 'LOBBY', party: null, ready: false };
  Object.assign(p, extra || {}, { lastSeen: Date.now() });
  presence.set(username, p); return p;
}

function broadcastUser(username,type,data){const msg=`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for(const c of clients) if(c.username===username) c.res.write(msg);}
function relationOf(me,name){ if(!me) return 'none'; if(me.username===name) return 'self';
  if((me.blocked||[]).includes(name)) return 'blocked'; if((me.friends||[]).includes(name)) return 'friend';
  if((me.friendRequestsIn||[]).includes(name)) return 'in'; if((me.friendRequestsOut||[]).includes(name)) return 'out'; return 'none';}
// ---- v4.9.1 voice rooms (V1/V2/V3) ----
// Membership is explicit: enabling mic POSTs /api/voice/join, the server
// broadcasts voice-join to party peers and returns current members, so
// staggered mic-enable in either order converges (no presence-snapshot
// deadlock). Signaling is authenticated; `from` is derived server-side.
const voiceRooms = new Map(); // room -> Map(username -> {username,joinedAt,lastSeen})
const sseTickets = new Map(); // ticket -> {username,room,exp} (single-use)
const signalRate = new Map(); // username -> [timestamps]
function canVoice(aName, bName) {
  if (!aName || !bName || aName === bName) return false;
  const a = findAccount(aName), b = findAccount(bName);
  if (!a || !b) return false;
  ensureAccount(a); ensureAccount(b);
  if (a.blocked.includes(b.username) || b.blocked.includes(a.username)) return false;
  if (a.friends.includes(b.username) || b.friends.includes(a.username)) return true;
  for (const party of parties.values())
    if (party.members.has(a.username) && party.members.has(b.username)) return true;
  const ma = matches.get(playerMatch.get(a.username));
  if (ma && ma.players.has(b.username) &&
      ma.players.get(a.username).team === ma.players.get(b.username).team) return true;
  return false;
}
function voiceMembers(room) {
  const r = voiceRooms.get(room); if (!r) return [];
  const now = Date.now();
  for (const [u, m] of r) if (now - m.lastSeen > 25000) {
    r.delete(u); broadcastUser(u, 'voice-leave', { room, from: u, reason: 'stale' });
    for (const other of r.keys()) broadcastUser(other, 'voice-leave', { room, from: u, reason: 'stale' });
  }
  if (r.size === 0) voiceRooms.delete(room);
  return r ? [...r.keys()] : [];
}
function voiceLeaveAll(username, reason) {
  for (const [room, r] of [...voiceRooms]) {
    if (!r.delete(username)) continue;
    for (const other of r.keys())
      broadcastUser(other, 'voice-leave', { room, from: username, reason: reason || 'left' });
    if (r.size === 0) voiceRooms.delete(room);
  }
}
function friendView(me,name){ if(name==='Teammate') return {username:'Teammate',level:17,xp:0,wins:0,elims:0,online:true,isTeammate:true,
    status:'Online',relation:relationOf(me,'Teammate')};
  const a=findAccount(name); if(!a) return null; const on=presence.has(a.username);
  return {username:a.username,level:a.level,xp:a.xp,wins:a.wins,elims:a.elims,matches:a.matches||0,online:on,
    status:on?'Online — in lobby':'Offline',lastLogin:a.lastLogin||null,relation:relationOf(me,a.username)};}
function friendsState(me){ ensureAccount(me); const map=arr=>arr.map(n=>friendView(me,n)).filter(Boolean);
  return {friends:map(me.friends),incoming:map(me.friendRequestsIn),outgoing:map(me.friendRequestsOut),blocked:map(me.blocked)};}
function pushHistory(a,entry){ ensureAccount(a); a.history.unshift({at:Date.now(),...entry}); a.history=a.history.slice(0,100);}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

// ---- REAL MATCH SYNC ----
// Queue (30s -> bot-fill to 100) -> staging -> Jetcar -> play.
// Server is authoritative for: roster/bot-fill, loot seed, Jetcar
// route/timing, circle phases + storm damage, real-vs-real shooting
// hits, health/knocked/elims. Bots still run on each client (they
// fill the slots real players didn't take); real players replace
// bot slots. Movement is client-reported but speed/bounds checked.
const MATCH_QUEUE_MS = +(process.env.MATCH_QUEUE_MS || 30000);
const MATCH_STAGING_MS = +(process.env.MATCH_STAGING_MS || 20000);
const MATCH_JETCAR_MS = +(process.env.MATCH_JETCAR_MS || 42000);
const MATCH_TOTAL = 100, ISLAND_R = 880;
// v4.9.1 B3: ONE loot-window constant, mirrored in the client
// (BURGER_LOOT_MS there). The deadline is fixed from the server phase
// (jetcarEndsAt/playStartAt + BURGER_LOOT_MS) so every real player
// unlocks at the same server instant; landing late = less loot time.
const BURGER_LOOT_MS = Math.max(1000, Math.min(600000,
  +(process.env.BURGER_LOOT_MS || 75000)));
function burgerLootEndsAt(m) {
  if (!m || m.mode !== 'burger') return 0;
  const start = m.playStartAt || m.jetcarEndsAt || 0;
  return start ? start + BURGER_LOOT_MS : 0;
}
function burgerLootActiveAt(m, now) { // B8: purely time-based
  const end = burgerLootEndsAt(m);
  return !!end && now < end;
}
function combatLocked(m, now) { if (!m || m.mode === 'horserace') return true;
  if (m.phase !== 'play') return true;
  return burgerLootActiveAt(m, now);
}
const CIRCLE_PHASES = [
  { wait: 205, shrink: 95, r: 555, dps: 1 }, { wait: 150, shrink: 80, r: 358, dps: 1 },
  { wait: 125, shrink: 65, r: 227, dps: 2 }, { wait: 110, shrink: 55, r: 135, dps: 5 },
  { wait: 95, shrink: 48, r: 76, dps: 5 }, { wait: 80, shrink: 42, r: 42, dps: 8 },
  { wait: 65, shrink: 36, r: 20, dps: 10 }, { wait: 50, shrink: 32, r: 6, dps: 10 }];
const WEAPON_TABLE = { // server caps: damage/rate/range mirror the client
  ar: { dmg: 16, rate: .15, range: 190 }, pump: { dmg: 9, pellets: 8, rate: 1.0, range: 42 },
  smg: { dmg: 9, rate: .08, range: 110 }, sniper: { dmg: 80, rate: 1.8, range: 420 },
  pistol: { dmg: 18, rate: .25, range: 120 }, rocket: { dmg: 88, rate: 1.7, range: 340 },
  frostbite: { dmg: 13, rate: .16, range: 190 }, peppermint: { dmg: 9, rate: .075, range: 105 },
  icicle: { dmg: 78, rate: 1.9, range: 440 }, snowball: { dmg: 34, rate: .85, range: 160 },
  blizzard: { dmg: 135, rate: 2.6, range: 380 } };
const BOT_FILL_NAMES = ['EmberFox','QuietQuinn','CopperCat','HarvestHank','SeaglassSue','RidgeRex','CopperCoyote','JuniperJay','TopazTess','CobaltCole','HazelHawk','RowanRue','FlintFaye','MapleMoss','BriarBee','SlateSam'];
const matches = new Map(); // id -> match
const playerMatch = new Map(); // username -> matchId

function genCircle() {
  const phases = []; let cur = { x: 0, z: 0, r: ISLAND_R + 30 };
  for (const ph of CIRCLE_PHASES) {
    let next = null;
    for (let i = 0; i < 80 && !next; i++) {
      const a = Math.random() * Math.PI * 2;
      const maxOff = Math.max(0, cur.r - ph.r) + (ph.r > 400 ? 240 : 0);
      const d = Math.random() * maxOff;
      const x = cur.x + Math.cos(a) * d, z = cur.z + Math.sin(a) * d;
      if (Math.hypot(x, z) < ISLAND_R - ph.r * .35) next = { x: Math.round(x), z: Math.round(z), r: ph.r };
    }
    if (!next) next = { x: 0, z: 0, r: ph.r };
    phases.push({ ...ph, from: { ...cur }, next });
    cur = next;
  }
  return phases;
}
function circleAt(m, now) {
  if (!m.playStartAt) return { phase: 0, state: 'wait', timer: CIRCLE_PHASES[0].wait,
    cur: { x: 0, z: 0, r: ISLAND_R + 30 }, next: m.circle[0].next, dps: 1 };
  let t = (now - m.playStartAt) / 1000;
  for (let i = 0; i < m.circle.length; i++) {
    const ph = m.circle[i];
    if (t < ph.wait) return { phase: i, state: 'wait', timer: ph.wait - t, cur: ph.from, next: ph.next, dps: ph.dps };
    t -= ph.wait;
    if (t < ph.shrink) { const k = t / ph.shrink;
      return { phase: i, state: 'shrink', timer: ph.shrink - t, dps: ph.dps, next: ph.next,
        cur: { x: ph.from.x + (ph.next.x - ph.from.x) * k, z: ph.from.z + (ph.next.z - ph.from.z) * k,
               r: ph.from.r + (ph.next.r - ph.from.r) * k } }; }
    t -= ph.shrink;
  }
  const last = m.circle[m.circle.length - 1].next;
  return { phase: m.circle.length, state: 'final', timer: 16, cur: last, next: last, dps: 10 };
}
function matchPlayer(p) {
  return { username: p.username, team: p.team, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
    speed: p.speed, state: p.state, crouch: p.crouch, weapon: p.weapon, anim: p.anim,
    hp: Math.round(p.hp), shield: Math.round(p.shield), alive: p.alive, knocked: p.knocked,
    elims: p.elims, placement: p.placement || 0, lastSeen: p.lastSeen || p.lastStateAt || null };
}
function matchSnapshot(m) {
  const now = Date.now();
  return { matchId: m.id, mode: m.mode, phase: m.phase, serverNow: now,
    queueEndsAt: m.queueEndsAt, stagingEndsAt: m.stagingEndsAt, jetcarEndsAt: m.jetcarEndsAt,
    playStartAt: m.playStartAt, burgerLootEndsAt: burgerLootEndsAt(m), burgerLootMs: BURGER_LOOT_MS, combatLocked: combatLocked(m, now), total: m.total || MATCH_TOTAL, label: m.label || m.mode, realCount: m.players.size,
    botCount: aliveBotCount(m), botNames: m.botNames, lootSeed: m.lootSeed, busAngle: m.busAngle, authority: 1,
    bots: (m.bots||[]).map(b=>({id:b.id,name:b.name,x:Math.round(b.x*10)/10,y:b.y,z:Math.round(b.z*10)/10,yaw:b.yaw,hp:Math.round(b.hp),shield:Math.round(b.shield),alive:b.alive,weapon:b.weapon,state:b.state})),
    loot: (m.loot||[]).filter(l=>!l.taken).map(l=>({id:l.id,kind:l.kind,x:l.x,z:l.z})), lootTaken: m.lootTaken||0,
    circle: circleAt(m, now), winner: m.winner,
    players: [...m.players.values()].map(matchPlayer) };
}
function broadcastMatch(m, type, data) { broadcast(m.id, type, data || matchSnapshot(m)); }
function creditAccount(username, fn) {
  const a = findAccount(username); if (a) { fn(a); save(ACCOUNTS_FILE, accounts); }
}
function elimPlayer(m, p, attacker, weapon) {
  if (!p.alive) return;
  p.alive = false; p.knocked = false; p.hp = 0;
  p.placement = [...m.players.values()].filter(x => x.alive).length + aliveBotCount(m);
  if (attacker && attacker !== p) {
    attacker.elims++;
    creditAccount(attacker.username, a => { a.elims = (a.elims || 0) + 1; });
  }
  broadcastMatch(m, 'matchElim', { matchId: m.id, username: p.username,
    by: attacker ? attacker.username : null, weapon: weapon || null, placement: p.placement });
  const aliveReal = [...m.players.values()].filter(x => x.alive);
  if (aliveReal.length === 1 && aliveBotCount(m) === 0) {
    m.winner = aliveReal[0].username; m.phase = 'ended'; m.endedAt = Date.now();
    creditAccount(m.winner, a => { a.wins = (a.wins || 0) + 1; });
    broadcastMatch(m, 'matchEnd', { matchId: m.id, winner: m.winner });
  }
}
function damageMatchPlayer(m, p, amt, attacker, weapon) {
  if (!p.alive || amt <= 0) return;
  if (p.knocked) {
    p.knockedHp -= amt;
    broadcastMatch(m, 'matchHit', { matchId: m.id, username: p.username, by: attacker && attacker.username,
      weapon, dmg: amt, hp: 0, shield: 0, knocked: true, knockedHp: Math.max(0, Math.round(p.knockedHp)) });
    if (p.knockedHp <= 0) elimPlayer(m, p, attacker, weapon);
    return;
  }
  let left = amt;
  if (p.shield > 0) { const ab = Math.min(p.shield, left); p.shield -= ab; left -= ab; }
  p.hp -= left;
  if (p.hp <= 0) {
    const teamAlive = m.teamSize > 1 && [...m.players.values()]
      .some(x => x !== p && x.team === p.team && x.alive && !x.knocked);
    if (teamAlive) {
      p.hp = 0; p.knocked = true; p.knockedHp = 100; p.knockedAt = Date.now();
      broadcastMatch(m, 'matchKnocked', { matchId: m.id, username: p.username,
        by: attacker && attacker.username, weapon });
    } else elimPlayer(m, p, attacker, weapon);
  } else {
    broadcastMatch(m, 'matchHit', { matchId: m.id, username: p.username, by: attacker && attacker.username,
      weapon, dmg: amt, hp: Math.round(p.hp), shield: Math.round(p.shield), knocked: false });
  }
}
function removeFromMatch(username, reason) {
  const m = matches.get(playerMatch.get(username));
  if (!m || !m.players.has(username)) { playerMatch.delete(username); return false; }
  const p = m.players.get(username);
  const wasAlive = p.alive;
  m.players.delete(username); playerMatch.delete(username);
  m.lastActivity = Date.now();
  broadcastMatch(m, 'matchLeft', { matchId: m.id, username, reason: reason || 'Left match' });
  if (m.players.size === 0) { matches.delete(m.id); return true; }
  const aliveReal = [...m.players.values()].filter(x => x.alive);
  if (wasAlive && m.phase === 'play' && aliveReal.length === 1 && aliveBotCount(m) === 0 && !m.winner) {
    m.winner = aliveReal[0].username; m.phase = 'ended'; m.endedAt = Date.now();
    creditAccount(m.winner, a => { a.wins = (a.wins || 0) + 1; });
    broadcastMatch(m, 'matchEnd', { matchId: m.id, winner: m.winner });
  }
  broadcastMatch(m, 'match');
  return true;
}
function pruneStaleMatches(now) {
  for (const m of [...matches.values()]) {
    for (const p of [...m.players.values()]) {
      const seen = p.lastSeen || p.lastStateAt || m.createdAt;
      if (now - seen > 10000) removeFromMatch(p.username, 'Disconnected (no heartbeat)');
    }
    const cur = matches.get(m.id); if (!cur) continue;
    if (cur.players.size === 0) matches.delete(cur.id);
    else if (cur.phase === 'ended' && now - (cur.endedAt || cur.createdAt) > 30000) {
      for (const u of cur.players.keys()) playerMatch.delete(u);
      matches.delete(cur.id);
    }
  }
}

// ---- v5.0.0 server-authoritative bots + loot ----
// Server owns bot entities and loot registry for signed-in matches.
// Clients render/report inputs; offline/guest/file modes keep local sim.
const AUTH_POIS=[[330,-360],[0,80],[40,-620],[-560,-300],[-250,-160],[520,-40],[-470,300],[590,390],[-40,610],[300,700]];
function mulberry(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function aliveBotCount(m){return m&&m.bots?m.bots.filter(b=>b.alive).length:(m?m.botCount||0:0)}
function initAuthority(m){
  const rnd=mulberry(m.lootSeed||1); m.bots=[]; m.loot=[]; m.lootTaken=0;
  const weapons=['ar','smg','pump','pistol','sniper'];
  for(let i=0;i<m.botCount;i++){const poi=AUTH_POIS[i%AUTH_POIS.length];
    const a=rnd()*6.283,d=20+rnd()*130;
    m.bots.push({id:'bot'+i,name:m.botNames[i]||('Bot'+i),x:poi[0]+Math.cos(a)*d,y:3,z:poi[1]+Math.sin(a)*d,
      yaw:rnd()*6.283,hp:100,shield:Math.floor(rnd()*50),alive:true,weapon:weapons[Math.floor(rnd()*weapons.length)],
      state:'ground',tx:poi[0],tz:poi[1],nextThink:0,lastShotAt:0,skill:.35+rnd()*.5});}
  const kinds=['ar','smg','pump','pistol','sniper','shield','heal','ammo','grenade'];
  for(let i=0;i<240;i++){const poi=AUTH_POIS[Math.floor(rnd()*AUTH_POIS.length)];
    const a=rnd()*6.283,d=rnd()*150;
    m.loot.push({id:'L'+i,kind:kinds[Math.floor(rnd()*kinds.length)],
      x:Math.round(poi[0]+Math.cos(a)*d),z:Math.round(poi[1]+Math.sin(a)*d),taken:false,takenBy:null});}
}
function damageBot(m,b,amt,attacker,weapon){
  if(!b.alive||amt<=0)return; let left=amt;
  if(b.shield>0){const ab=Math.min(b.shield,left);b.shield-=ab;left-=ab}
  b.hp-=left;
  if(b.hp<=0){b.hp=0;b.alive=false;m.botCount=aliveBotCount(m);
    if(attacker&&attacker.username){attacker.elims++;creditAccount(attacker.username,a=>{a.elims=(a.elims||0)+1})}
    broadcastMatch(m,'matchElim',{matchId:m.id,username:b.name,by:attacker?attacker.username:null,weapon:weapon||null,bot:true});
    checkMatchWinner(m);}
}
function checkMatchWinner(m){
  if(m.phase!=='play'||m.winner)return;
  const aliveReal=[...m.players.values()].filter(x=>x.alive);
  if(aliveReal.length===1&&aliveBotCount(m)===0){m.winner=aliveReal[0].username;m.phase='ended';m.endedAt=Date.now();
    creditAccount(m.winner,a=>{a.wins=(a.wins||0)+1});
    broadcastMatch(m,'matchEnd',{matchId:m.id,winner:m.winner});}
  else if(aliveReal.length===0&&aliveBotCount(m)>0){const b=m.bots.find(x=>x.alive);m.winner=b?b.name:'Bots';m.phase='ended';m.endedAt=Date.now();
    broadcastMatch(m,'matchEnd',{matchId:m.id,winner:m.winner,botWinner:true});}
}
function tickAuthority(m,now){
  if(!m.bots||m.phase!=='play'||m.mode==='horserace')return;
  const dt=Math.min(.25,Math.max(0,(now-(m.lastAuthTick||now))/1000)); m.lastAuthTick=now;
  if(!dt)return; const c=circleAt(m,now),locked=combatLocked(m,now);
  for(const b of m.bots){if(!b.alive)continue;
    if(Math.hypot(b.x-c.cur.x,b.z-c.cur.z)>c.cur.r&&!locked){damageBot(m,b,c.dps*dt,null,'Riftwall');if(!b.alive)continue}
    if(now>=b.nextThink){b.nextThink=now+1500+Math.random()*2500;
      const outside=Math.hypot(b.x-c.cur.x,b.z-c.cur.z)>c.cur.r*.85;
      if(outside){const a=Math.random()*6.283,d=Math.random()*c.cur.r*.5;b.tx=c.cur.x+Math.cos(a)*d;b.tz=c.cur.z+Math.sin(a)*d}
      else{const l=(m.loot||[]).find(x=>!x.taken&&Math.hypot(x.x-b.x,x.z-b.z)<180);
        if(l){b.tx=l.x;b.tz=l.z}else{const a=Math.random()*6.283;b.tx=b.x+Math.cos(a)*120;b.tz=b.z+Math.sin(a)*120}}}
    const dx=b.tx-b.x,dz=b.tz-b.z,dist=Math.hypot(dx,dz);
    if(dist>3){const sp=5.6*dt;b.x+=dx/dist*Math.min(sp,dist);b.z+=dz/dist*Math.min(sp,dist);b.yaw=Math.atan2(dx,dz)}
    const loot=(m.loot||[]).find(l=>!l.taken&&Math.hypot(l.x-b.x,l.z-b.z)<3);
    if(loot){loot.taken=true;loot.takenBy=b.name;m.lootTaken++;
      if(loot.kind==='shield')b.shield=Math.min(100,b.shield+50);
      if(loot.kind==='heal')b.hp=Math.min(100,b.hp+40);}
    if(!locked&&now-b.lastShotAt>1800){
      let target=null,bd=38;
      for(const p of m.players.values()){if(!p.alive||p.knocked)continue;const d=Math.hypot(p.x-b.x,p.z-b.z);if(d<bd){bd=d;target=p}}
      if(target&&Math.random()<b.skill){b.lastShotAt=now;b.yaw=Math.atan2(target.x-b.x,target.z-b.z);
        damageMatchPlayer(m,target,2+Math.random()*4,{username:b.name},b.weapon);}
      else if(!target){const ob=m.bots.find(o=>o!==b&&o.alive&&Math.hypot(o.x-b.x,o.z-b.z)<45);
        if(ob&&Math.random()<b.skill*.6){b.lastShotAt=now;damageBot(m,ob,5+Math.random()*10,{username:b.name},b.weapon)}}}
  }
  m.botCount=aliveBotCount(m); checkMatchWinner(m);
}
function startStaging(m) {
  m.phase = 'staging';
  m.botCount = Math.max(0, (m.total || MATCH_TOTAL) - m.players.size);
  const botPool = BOT_ACCOUNT_NAMES.filter(n => !isCurrentlyBanned(botState(n)));
  m.botNames = Array.from({ length: m.botCount },
    (_, i) => botPool[i % botPool.length] + (i >= botPool.length ? Math.floor(i / botPool.length) + 1 : ''));
  m.stagingEndsAt = Date.now() + MATCH_STAGING_MS; initAuthority(m);
  for (const p of m.players.values())
    creditAccount(p.username, a => { a.matches = (a.matches || 0) + 1; });
  audit('SERVER', 'match-start', m.id, `${m.players.size} real + ${m.botCount} bots (${m.mode})`);
  broadcastMatch(m, 'matchPhase');
}
let _tickBusy=false;
const _tick=setInterval(() => { if(_tickBusy) return; _tickBusy=true; try{
  const now = Date.now();
  pruneStaleMatches(now);
  for (const m of matches.values()) {
    if (m.phase === 'queue' && (now >= m.queueEndsAt || m.players.size >= (m.total || MATCH_TOTAL))) startStaging(m);
    else if (m.phase === 'staging' && now >= m.stagingEndsAt) {
      m.phase = 'jetcar'; m.jetcarEndsAt = now + MATCH_JETCAR_MS; broadcastMatch(m, 'matchPhase');
    } else if (m.phase === 'jetcar' && now >= m.jetcarEndsAt) {
      m.phase = 'play'; m.playStartAt = m.jetcarEndsAt; broadcastMatch(m, 'matchPhase');
    }
    if (m.phase === 'play') { tickAuthority(m, now);
      // storm tick 1/s + knocked bleed-out, server authoritative
      if (!m.lastStormTick || now - m.lastStormTick >= 1000) {
        m.lastStormTick = now;
        const c = circleAt(m, now);
        for (const p of m.players.values()) {
          if (!p.alive || p.state === 'bus' || p.state === 'fall') continue;
          if (m.mode !== 'horserace' && !burgerLootActiveAt(m, now) && Math.hypot(p.x - c.cur.x, p.z - c.cur.z) > c.cur.r)
            damageMatchPlayer(m, p, c.dps, null, 'Riftwall');
          if (p.knocked && now - (p.knockedAt || now) > 60000)
            elimPlayer(m, p, null, 'Bleed out');
        }
      }
      broadcastMatch(m, 'match');
    } else if (m.phase === 'staging' || m.phase === 'jetcar' || m.phase === 'queue') {
      broadcastMatch(m, 'match');
    }
    if (m.players.size === 0) matches.delete(m.id);
  }
 }catch(e){console.error('tick error',e.message)} finally{_tickBusy=false}
}, 200); _tick.unref();


// ---- v4.9.1 P2 field-level merge (backup import / auto-restore) ----
function unionStrings(a, b) { return [...new Set([...(a || []), ...(b || [])])]; }
function mergeHistory(a, b) {
  const seen = new Set(), out = [];
  for (const h of [...(a || []), ...(b || [])]) {
    if (!h || typeof h !== 'object') continue;
    const key = JSON.stringify(h);
    if (seen.has(key)) continue; seen.add(key); out.push(h);
  }
  return out.sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 100);
}
function mergeReportStats(a, b) {
  const ra = ensureReportStats(a || {}), rb = ensureReportStats(b || {});
  const out = {};
  for (const k of ['filed', 'confirmed', 'dismissed', 'falseStrikes', 'falseWarnings', 'falseBans', 'lastFalseAt'])
    out[k] = Math.max(ra[k] || 0, rb[k] || 0);
  out.falseWarned = !!(ra.falseWarned || rb.falseWarned);
  return out;
}
function mergeBanState(cur, old) {
  // Ban in EITHER copy wins (a restore must never unban by accident);
  // permanent beats timed, later banUntil beats earlier.
  const permanent = !!(cur.permanent || old.permanent);
  const banUntil = Math.max(cur.banUntil || 0, old.banUntil || 0);
  const banned = !!(cur.banned || old.banned || permanent || banUntil > Date.now());
  const reasonSrc = permanent ? (cur.permanent ? cur : old)
    : (old.banUntil || 0) > (cur.banUntil || 0) ? old : cur;
  return { banned, permanent, banUntil,
    banReason: banned ? (reasonSrc.banReason || cur.banReason || old.banReason || null) : null };
}
function mergeAccountRecords(cur, old) {
  ensureAccount(cur); ensureAccount(old);
  const out = { ...old, ...cur }; // current credentials/identity win
  out.username = cur.username; out.salt = cur.salt; out.pinHash = cur.pinHash;
  if (cur.pinScheme) out.pinScheme = cur.pinScheme; else delete out.pinScheme;
  for (const k of ['level', 'xp', 'wins', 'elims', 'matches', 'warnings', 'bans'])
    out[k] = Math.max(cur[k] || 0, old[k] || 0);
  out.level = Math.max(1, out.level);
  for (const k of ['friends', 'friendRequestsIn', 'friendRequestsOut', 'blocked'])
    out[k] = unionStrings(cur[k], old[k]);
  // A block in either copy removes the friendship in the merged copy.
  out.friends = out.friends.filter(n => !out.blocked.includes(n));
  out.history = mergeHistory(cur.history, old.history);
  out.reportStats = mergeReportStats(cur, old);
  Object.assign(out, mergeBanState(cur, old));
  out.gift = cur.gift || old.gift || null;
  out.createdAt = Math.min(cur.createdAt || Infinity, old.createdAt || Infinity);
  if (!isFinite(out.createdAt)) out.createdAt = Date.now();
  out.lastLogin = Math.max(cur.lastLogin || 0, old.lastLogin || 0) || null;
  return ensureAccount(out);
}
function mergeNotes(a, b) {
  const seen = new Set(), out = [];
  for (const n of [...(a || []), ...(b || [])]) {
    const key = JSON.stringify(n);
    if (seen.has(key)) continue; seen.add(key); out.push(n);
  }
  return out.sort((x, y) => (x.at || 0) - (y.at || 0));
}
function mergeReports(cur, old) {
  const byId = new Map();
  const keyOf = r => r.id || ((r.at || 0) + ':' + r.by + ':' + r.target + ':' + r.reason);
  for (const r of [...(old || []), ...(cur || [])]) {
    if (!r || typeof r !== 'object') continue;
    const k = keyOf(r), prev = byId.get(k);
    if (!prev) { byId.set(k, r); continue; }
    // Resolved beats open; between two resolved, the newer decision wins.
    const prevResolved = prev.status && prev.status !== 'open';
    const rResolved = r.status && r.status !== 'open';
    let winner = prev;
    if (rResolved && !prevResolved) winner = r;
    else if (rResolved && prevResolved && (r.resolvedAt || 0) > (prev.resolvedAt || 0)) winner = r;
    byId.set(k, { ...winner, notes: mergeNotes(prev.notes, r.notes) });
  }
  return [...byId.values()].sort((a, b) => (b.at || 0) - (a.at || 0));
}
function mergeAppeals(cur, old) {
  const byId = new Map();
  const keyOf = a => a.id || ((a.at || 0) + ':' + a.username);
  for (const a of [...(old || []), ...(cur || [])]) {
    if (!a || typeof a !== 'object') continue;
    const k = keyOf(a), prev = byId.get(k);
    if (!prev) { byId.set(k, a); continue; }
    const decided = x => x.status && x.status !== 'pending';
    const winner = decided(a) && !decided(prev) ? a : decided(a) && decided(prev) && (a.decidedAt||a.resolvedAt||0)>(prev.decidedAt||prev.resolvedAt||0) ? a : prev;
    byId.set(k, { ...winner, notes: mergeNotes(prev.notes, a.notes) });
  }
  return [...byId.values()].sort((a, b) => (b.at || 0) - (a.at || 0));
}
function mergeAudit(cur, old) {
  const seen = new Set(), out = [];
  for (const a of [...(cur || []), ...(old || [])]) {
    if (!a || typeof a !== 'object') continue;
    const key = a.id || JSON.stringify(a);
    if (seen.has(key)) continue; seen.add(key); out.push(a);
  }
  return out.sort((x, y) => (y.at || 0) - (x.at || 0)); // newest first, cap 500 at call site
}
function mergeBotAccounts(cur, old) {
  const out = { ...(old || {}) };
  for (const [name, rec] of Object.entries(cur || {})) {
    if (!out[name]) { out[name] = rec; continue; }
    const o = out[name];
    out[name] = { ...o, ...rec,
      warnings: Math.max(rec.warnings || 0, o.warnings || 0),
      bans: Math.max(rec.bans || 0, o.bans || 0),
      history: mergeHistory(rec.history, o.history),
      reportStats: mergeReportStats(rec, o),
      ...mergeBanState(rec, o) };
  }
  return out;
}

const server = http.createServer(async (req, res) => {
  // Health FIRST, before any parsing/work: Render deploy gate must answer
  // in milliseconds even under load. Counts cached 1s, no fs calls here.
  if (req.url === '/health' || req.url === '/api/health' || req.url.startsWith('/health?')) {
    const nowMs = Date.now();
    if (!server._healthCache || nowMs - server._healthCache.at > 1000) {
      const counts = accountCounts();
      server._healthCache = { at: nowMs, body: JSON.stringify({ ok: true, game: 'CIRCLE ROYALE', version: GAME_VERSION,
        burgerLootMs: BURGER_LOOT_MS, adminCors: true, hqVersion: 'hq-html-2', friends: 'real-accounts-only',
        startedAt: SERVER_STARTED_AT, uptimeSec: Math.round(process.uptime()),
        accounts: counts.players, playerAccounts: counts.players, botAccounts: counts.bots,
        totalAccounts: counts.total, online: counts.online, persistence: PERSISTENCE, adminLocked: ADMIN_LOCKED }) };
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    return res.end(server._healthCache.body);
  }
  if (req.url && req.url.startsWith('/api/admin/')) {
    res._adminCors = true;
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Max-Age': '86400' });
      return res.end();
    }
  }
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  // ---- static pages: game at /, HQ /admin.html ----
  if (req.method === 'GET' && !p.startsWith('/api/')) {
    if (p === '/index.html') { res.writeHead(302, { Location: '/' }); return res.end(); }
    if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('User-agent: *\nDisallow: /admin.html\nDisallow: /api/\n'); }
    const rel = p === '/' ? 'game.html' : p.slice(1);
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
      return sendJson(res, 404, { error: 'Not found' });
    const headers = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' };
    if (rel === 'admin.html') { headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive'; headers['Cache-Control'] = 'no-store'; }
    res.writeHead(200, headers);
    return fs.createReadStream(file).pipe(res);
  }

  // ---- real accounts ----
  if (p === '/api/register' && req.method === 'POST') {
    const { username, pin } = await readBody(req);
    const name = String(username || '').trim();
    if (name.length < 3 || name.length > 20 || !/^[A-Za-z0-9_. ']+$/.test(name))
      return sendJson(res, 400, { error: "Username needs 3–20 characters (letters, numbers, _ or ')." });
    if (!/^\d{4,8}$/.test(pin || ''))
      return sendJson(res, 400, { error: 'Username + 4-8 digit PIN required' });
    const squashed = name.replace(/[\s_\-.0-9]/g, '');
    if (BAD.test(name) || BAD.test(squashed))
      return sendJson(res, 400, { error: 'No inappropiate name please make another username' });
    if (findAccount(name) || isBotName(name) || name.toLowerCase() === 'teammate')
      return sendJson(res, 409, { error: 'Username taken.' });
    const salt = crypto.randomBytes(8).toString('hex');
    const rec = { username: name, salt, pinHash: hashPin(pin, salt), createdAt: Date.now(), lastLogin: Date.now(),
      level: 1, xp: 0, wins: 0, elims: 0, matches: 0, banned: false, warnings: 0, gift: null, friends: [], friendRequestsIn: [], friendRequestsOut: [], blocked: [], history: [] };
    accounts[name.toLowerCase()] = rec;
    if (!save(ACCOUNTS_FILE, accounts)) { delete accounts[name.toLowerCase()];
      return sendJson(res, 500, { error: 'Server could not save your account — try again.' }); }
    const token = crypto.randomBytes(16).toString('hex'); sessions.set(token, name); touch(name);
    audit('SERVER', 'register', name, 'New real account');
    broadcastAll('presence', { online: presenceList() });
    return sendJson(res, 200, { token, account: publicAccount(rec) });
  }
  // ---- migrate an existing LOCAL account to the server ----
  // Marke' already had an account saved on his PC (localStorage) before
  // the server existed / before a free-host wipe. The game sends the
  // username + its stored local PIN hash (never the PIN itself) + stats;
  // if the server has no such account it creates it, so the account he
  // already has shows in Admin HQ without recreating it. Sign-in with
  // the same PIN then works (and upgrades the hash scheme, see login).
  if (p === '/api/migrate-local' && req.method === 'POST') {
    const body = await readBody(req);
    const name = String(body.username || '').trim();
    const localPinHash = String(body.localPinHash || '');
    // Existing local names keep working even if created under an older limit.
    if (!name || name.length > 24 || !/^sha256:[0-9a-f]{64}$/.test(localPinHash))
      return sendJson(res, 400, { error: 'Username + saved PIN hash required to migrate' });
    const squashed = name.replace(/[\s_\-.0-9]/g, '');
    if (BAD.test(name) || BAD.test(squashed))
      return sendJson(res, 400, { error: 'No inappropiate name please make another username' });
    if (isBotName(name) || name.toLowerCase() === 'teammate')
      return sendJson(res, 409, { error: 'Username taken.' });
    const existing = findAccount(name);
    if (existing) return sendJson(res, 409, { error: 'Account already on server — sign in with your PIN.', exists: true, username: existing.username });
    const st = (body.stats && typeof body.stats === 'object') ? body.stats : {};
    const num = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    const salt = crypto.randomBytes(8).toString('hex');
    const rec = { username: name, salt, pinHash: hashPin(localPinHash, salt), pinScheme: 'local-sha256',
      createdAt: num(body.createdAt, Date.now()) || Date.now(), lastLogin: Date.now(),
      level: Math.max(1, num(st.level, 999)), xp: num(st.xp, 10000000), wins: num(st.wins, 100000),
      elims: num(st.elims, 1000000), matches: num(st.matches, 100000),
      banned: false, warnings: 0, gift: null, friends: [], friendRequestsIn: [], friendRequestsOut: [], blocked: [],
      history: [{ at: Date.now(), type: 'migrated-local', by: 'SERVER', reason: 'Existing local account migrated to server' }] };
    accounts[name.toLowerCase()] = rec;
    if (!save(ACCOUNTS_FILE, accounts)) { delete accounts[name.toLowerCase()];
      return sendJson(res, 500, { error: 'Server could not save your account — try again.' }); }
    const token = crypto.randomBytes(16).toString('hex'); sessions.set(token, name); touch(name);
    audit('SERVER', 'migrate-local', name, 'Existing local account now on server');
    broadcastAll('presence', { online: presenceList() });
    return sendJson(res, 200, { token, migrated: true, account: publicAccount(rec) });
  }
  if (p === '/api/login' && req.method === 'POST') {
    const { username, pin } = await readBody(req);
    const a = findAccount(username);
    let pinOk = false;
    if (a && a.pinScheme === 'local-sha256') {
      const localHash = 'sha256:' + crypto.createHash('sha256')
        .update('havenfall:' + String(a.username).toLowerCase().replace(/[^a-z0-9]/g, '') + ':' + (pin || '')).digest('hex');
      pinOk = hashPin(localHash, a.salt) === a.pinHash;
      if (pinOk) { a.salt = crypto.randomBytes(8).toString('hex'); a.pinHash = hashPin(pin, a.salt); delete a.pinScheme; }
    } else if (a) pinOk = hashPin(pin || '', a.salt) === a.pinHash;
    if (!a || !pinOk) return sendJson(res, 401, { error: 'Wrong username or PIN' });
    ensureAccount(a); if (isCurrentlyBanned(a)) return sendJson(res, 403, { error: 'Account banned. You may appeal below.', banned: true, username: a.username, banUntil:a.banUntil||0, permanent:!!a.permanent, banReason:a.banReason||null });
    a.lastLogin = Date.now(); save(ACCOUNTS_FILE, accounts);
    const token = crypto.randomBytes(16).toString('hex'); sessions.set(token, a.username); touch(a.username);
    broadcastAll('presence', { online: presenceList() });
    return sendJson(res, 200, { token, account: publicAccount(a) });
  }
  if (p === '/api/logout' && req.method === 'POST') {
    const body = await readBody(req);
    const t = (req.headers.authorization || '').replace('Bearer ', '') || (body && body.token);
    const u = sessions.get(t);
    if (t) sessions.delete(t);
    if (u) {
      voiceLeaveAll(u, 'logout');
      for (const c of [...clients]) if (c.username === u) {
        clients.delete(c); try { c.res.end(); } catch {} }
      removeFromMatch(u, 'Logged out');
      presence.delete(u);
      for (const [code, party] of parties) {
        if (party.members.delete(u)) {
          if (party.members.size === 0) parties.delete(code);
          else { if (party.leader === u) party.leader = [...party.members.keys()][0];
            broadcast(code, 'party', partyState(code)); }
        }
      }
      audit(u, 'logout', u, 'Session cleared');
      broadcastAll('presence', { online: presenceList() });
    }
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/me') {
    const u = authUser(req, {}); if (!u) return sendJson(res, 401, { error: 'Login first' });
    return sendJson(res, 200, { account: publicAccount(findAccount(u)) });
  }
  if (p === '/api/presence') return sendJson(res, 200, { online: presenceList() });
  if (p === '/api/heartbeat' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    touch(u, { room: body.room || 'LOBBY' });
    const hm = matches.get(body.matchId || playerMatch.get(u));
    if (hm && hm.players.has(u)) { const hp = hm.players.get(u); hp.lastSeen = Date.now(); hm.lastActivity = Date.now(); }
    return sendJson(res, 200, { online: presenceList(), matchId: hm ? hm.id : null });
  }


  // ---- real friends (server accounts only; NO bot directory) ----
  if (p === '/api/friends' || p.startsWith('/api/friends/')) {
    const body = req.method === 'POST' ? await readBody(req) : {};
    const u = authUser(req, body); if (!u) return sendJson(res, 401, { error: 'Login first' });
    const me = ensureAccount(findAccount(u));
    if (p === '/api/friends') return sendJson(res, 200, friendsState(me));
    if (p === '/api/friends/search') {
      const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
      if (q.length < 2) return sendJson(res, 200, { results: [] });
      const results = Object.values(accounts).filter(a => a.username !== u && a.username.toLowerCase().includes(q))
        .sort((a,b)=>a.username.localeCompare(b.username)).slice(0,20).map(a=>friendView(me,a.username));
      if ('teammate'.includes(q) || q.includes('teammate') || 'admin'.includes(q)) results.unshift(friendView(me,'Teammate'));
      return sendJson(res, 200, { results });
    }
    const targetName = String(body.username || '').trim();
    const isTeammate = targetName === 'Teammate';
    const target = isTeammate ? null : ensureAccount(findAccount(targetName));
    if (!isTeammate && !target) return sendJson(res, 404, { error: 'No account with that username' });
    const tName = isTeammate ? 'Teammate' : target.username;
    if (tName === u) return sendJson(res, 400, { error: "That's you!" });
    const saveBoth = () => { save(ACCOUNTS_FILE, accounts);
      broadcastUser(u,'friends',friendsState(me)); if(target) broadcastUser(tName,'friends',friendsState(target)); };
    const rm=(arr,n)=>{const i=arr.indexOf(n); if(i>=0)arr.splice(i,1);};
    if (p === '/api/friends/request') {
      if (me.blocked.includes(tName)) return sendJson(res,400,{error:tName+' is blocked — unblock them first'});
      if (target && target.blocked.includes(u)) return sendJson(res,403,{error:'Cannot send request to this player'});
      if (me.friends.includes(tName)) return sendJson(res,409,{error:tName+' is already your friend'});
      if (me.friendRequestsIn.includes(tName)) { // mutual = accept
        rm(me.friendRequestsIn,tName); if(target) rm(target.friendRequestsOut,u);
        me.friends.push(tName); if(target) target.friends.push(u); saveBoth();
        return sendJson(res,200,{ok:true,accepted:true,state:friendsState(me)}); }
      if (isTeammate) { me.friends.push('Teammate'); saveBoth(); audit(u,'friend-add-teammate','Teammate','Teammate added by request (not auto)');
        return sendJson(res,200,{ok:true,accepted:true,state:friendsState(me)}); }
      if (!me.friendRequestsOut.includes(tName)) me.friendRequestsOut.push(tName);
      if (!target.friendRequestsIn.includes(u)) target.friendRequestsIn.push(u);
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)});
    }
    if (p === '/api/friends/accept') {
      if (!me.friendRequestsIn.includes(tName)) return sendJson(res,404,{error:'No request from '+tName});
      rm(me.friendRequestsIn,tName); if(target) rm(target.friendRequestsOut,u);
      if(!me.friends.includes(tName)) me.friends.push(tName);
      if(target && !target.friends.includes(u)) target.friends.push(u);
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)});
    }
    if (p === '/api/friends/decline') { rm(me.friendRequestsIn,tName); if(target) rm(target.friendRequestsOut,u);
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)}); }
    if (p === '/api/friends/cancel') { rm(me.friendRequestsOut,tName); if(target) rm(target.friendRequestsIn,u);
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)}); }
    if (p === '/api/friends/remove') { rm(me.friends,tName); if(target) rm(target.friends,u);
      broadcastUser(u,'voice-drop',{from:tName,reason:'removed'});
      broadcastUser(tName,'voice-drop',{from:u,reason:'removed'});
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)}); }
    if (p === '/api/friends/block') { if(!me.blocked.includes(tName)) me.blocked.push(tName);
      rm(me.friends,tName); rm(me.friendRequestsIn,tName); rm(me.friendRequestsOut,tName);
      if(target){rm(target.friends,u);rm(target.friendRequestsIn,u);rm(target.friendRequestsOut,u);}
      broadcastUser(u,'voice-drop',{from:tName,reason:'blocked'});
      broadcastUser(tName,'voice-drop',{from:u,reason:'blocked'});
      saveBoth(); return sendJson(res,200,{ok:true,state:friendsState(me)}); }
    if (p === '/api/friends/unblock') { rm(me.blocked,tName); saveBoth();
      return sendJson(res,200,{ok:true,state:friendsState(me)}); }
    return sendJson(res,404,{error:'Not found'});
  }

  // ---- party rooms (codes) ----
  if (p === '/api/party/create' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    let code; do { code = crypto.randomBytes(3).toString('hex').toUpperCase(); } while (parties.has(code));
    parties.set(code, { code, leader: u, members: new Map([[u, { username: u, ready: false }]]) });
    touch(u, { party: code });
    return sendJson(res, 200, { party: partyState(code) });
  }
  if (p === '/api/party/join' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const code = String(body.code || '').toUpperCase();
    const party = parties.get(code);
    if (!party) return sendJson(res, 404, { error: 'Party code not found' });
    if (party.members.size >= 4 && !party.members.has(u)) return sendJson(res, 409, { error: 'Party full (4)' });
    party.members.set(u, { username: u, ready: false }); touch(u, { party: code });
    broadcast(code, 'party', partyState(code)); broadcastAll('presence', { online: presenceList() });
    return sendJson(res, 200, { party: partyState(code) });
  }
  if (p === '/api/party/ready' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const party = parties.get(String(body.code || '').toUpperCase());
    if (!u || !party || !party.members.has(u)) return sendJson(res, 404, { error: 'Not in party' });
    party.members.get(u).ready = !!body.ready; touch(u, { ready: !!body.ready });
    broadcast(party.code, 'party', partyState(party.code));
    return sendJson(res, 200, { party: partyState(party.code) });
  }
  if (p === '/api/party/leave' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const party = parties.get(String(body.code || '').toUpperCase());
    if (party && u) { party.members.delete(u);
      for (const other of party.members.keys())
        broadcastUser(other, 'voice-drop', { from: u, reason: 'party-leave' });
      if (party.members.size === 0) parties.delete(party.code);
      else { if (party.leader === u) party.leader = [...party.members.keys()][0]; broadcast(party.code, 'party', partyState(party.code)); } }
    if (u) touch(u, { party: null, ready: false });
    return sendJson(res, 200, { ok: true });
  }


  if (p === '/api/match/queue' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const mode = ['solo', 'duos', 'squads', 'horserace', 'burger'].includes(body.mode) ? body.mode : 'solo';
    const teamMode = ['duos', 'squads'].includes(body.teamMode) ? body.teamMode : 'solo';
    const teamSize = mode === 'horserace' ? 1 :
      (mode === 'burger' ? teamMode : mode) === 'squads' ? 4 :
      (mode === 'burger' ? teamMode : mode) === 'duos' ? 2 : 1;
    const total = mode === 'horserace' ? 12 : mode === 'burger' ? 50 : MATCH_TOTAL;
    // already in a live match? hand it back (reconnect)
    const existing = matches.get(playerMatch.get(u));
    if (existing && existing.phase !== 'ended' && existing.players.has(u)) {
      const meOld = existing.players.get(u);
      if (existing.mode === mode && meOld.alive)
        return sendJson(res, 200, { match: matchSnapshot(existing), you: u });
      removeFromMatch(u, 'Queued a different match');
    }
    let m = [...matches.values()].find(x => x.phase === 'queue' && x.mode === mode && x.players.size < (x.total || MATCH_TOTAL));
    if (!m) {
      m = { id: 'M' + crypto.randomBytes(4).toString('hex').toUpperCase(), mode, teamSize, total,
        phase: 'queue', createdAt: Date.now(), queueEndsAt: Date.now() + MATCH_QUEUE_MS,
        stagingEndsAt: 0, jetcarEndsAt: 0, playStartAt: 0, players: new Map(), teamKeys: new Map(),
        botCount: 0, botNames: [], lootSeed: crypto.randomBytes(4).readUInt32LE(0),
        busAngle: Math.random() * Math.PI * 2, circle: genCircle(), winner: null, lastStormTick: 0, lastActivity: Date.now(), label: String(body.label || mode).slice(0, 40) };
      matches.set(m.id, m);
    }
    const partyOk = teamSize > 1 && body.partyCode && parties.has(String(body.partyCode).toUpperCase()) && parties.get(String(body.partyCode).toUpperCase()).members.has(u);
    let teamKey = partyOk ? 'party:' + String(body.partyCode).toUpperCase() : 'solo:' + u;
    if (partyOk && [...m.players.values()].filter(x => x.team === m.teamKeys.get(teamKey)).length >= teamSize) teamKey = 'solo:' + u;
    if (!m.teamKeys.has(teamKey)) m.teamKeys.set(teamKey, m.teamKeys.size + 1);
    m.players.set(u, { username: u, team: m.teamKeys.get(teamKey),
      x: mode === 'horserace' ? 5200 : 1095, y: 2.4, z: mode === 'horserace' ? -5200 : 430, yaw: 0, pitch: 0, speed: 0, state: 'spawn', crouch: 0,
      weapon: null, anim: 'idle', hp: 100, shield: 0, alive: true, knocked: false,
      knockedHp: 100, elims: 0, placement: 0, lastStateAt: Date.now(), lastSeen: Date.now(), lastShotAt: 0, speedFlags: 0 });
    playerMatch.set(u, m.id); touch(u, { room: m.id });
    broadcastMatch(m, 'match');
    return sendJson(res, 200, { match: matchSnapshot(m), you: u });
  }
  if (p === '/api/match/status') {
    const u = authUser(req, {});
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const m = matches.get(url.searchParams.get('matchId') || playerMatch.get(u));
    if (!m || !m.players.has(u)) return sendJson(res, 404, { error: 'No match' });
    return sendJson(res, 200, { match: matchSnapshot(m), you: u });
  }
  if (p === '/api/match/state' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const m = matches.get(body.matchId); const pl = m && m.players.get(u);
    if (!pl) return sendJson(res, 404, { error: 'Not in match' });
    const now = Date.now();
    const x = +body.x, y = +body.y, z = +body.z;
    if (![x, y, z].every(Number.isFinite)) return sendJson(res, 400, { error: 'Bad position' });
    // Race Isle out-of-bounds block (v3.0.5): client barrier ring is
    // 248m around (5200,-5200); server allows 260m slack, rejects beyond.
    const inRace = m.mode === 'horserace' && Math.hypot(x - 5200, z + 5200) <= 260;
    if ((!inRace && Math.hypot(x, z) > 1400) || y < -10 || y > 320)
      return sendJson(res, 400, { error: 'Out of bounds', rejected: true });
    let state = ['spawn', 'bus', 'fall', 'ground'].includes(body.state) ? body.state : 'ground';
    if (m.phase === 'play' && state === 'bus') state = 'ground';
    if (m.phase !== 'play' && state === 'fall' && m.phase !== 'jetcar') state = 'ground';
    const dtRaw = (now - pl.lastStateAt) / 1000;
    const dt = Math.min(1, Math.max(0, dtRaw));
    const dist = Math.hypot(x - pl.x, y - pl.y, z - pl.z);
    const maxSpeed = state === 'bus' ? 90 : state === 'fall' ? 55 : 16;
    if (dist > maxSpeed * Math.max(dt,.05) + .35 && pl.alive) {
      pl.speedFlags++;
      if (pl.speedFlags === 5) audit('SERVER', 'speed-flags', u, 'Repeated impossible movement in ' + m.id);
      return sendJson(res, 200, { ok: false, rejected: true, reason: 'speed',
        x: pl.x, y: pl.y, z: pl.z });
    }
    pl.x = x; pl.y = y; pl.z = z; pl.state = state; pl.lastStateAt = now; pl.lastSeen = now; m.lastActivity = now;
    pl.yaw = +body.yaw || 0; pl.pitch = +body.pitch || 0;
    pl.speed = Math.min(60, Math.abs(+body.speed || 0));
    pl.crouch = Math.max(0, Math.min(1, +body.crouch || 0));
    pl.weapon = typeof body.weapon === 'string' ? body.weapon.slice(0, 20) : null;
    pl.anim = typeof body.anim === 'string' ? body.anim.slice(0, 20) : 'idle';
    // bot damage happens on clients: accept reported hp/shield only downward.
    // v4.9.1 B5: while combat is locked (pre-play / burger loot) reported
    // hp/shield changes are ignored entirely — no damage can land early.
    const locked = combatLocked(m, now);
    if (!locked) {
      const gainCap = 60 * Math.max(dt, .05) + 5; // heal/shield channel rate cap
      if (Number.isFinite(+body.hp)) pl.hp = Math.max(0, Math.min(100, Math.min(pl.hp + gainCap, +body.hp)));
      if (Number.isFinite(+body.shield)) pl.shield = Math.max(0, Math.min(100, Math.min(pl.shield + gainCap, +body.shield)));
      if (pl.hp <= 0 && pl.alive && !pl.knocked) { pl.knocked = true; pl.knockedHp = 100; }
    }
    return sendJson(res, 200, { ok: true, hp: Math.round(pl.hp), shield: Math.round(pl.shield),
      alive: pl.alive, knocked: pl.knocked, combatLocked: locked,
      burgerLootEndsAt: burgerLootEndsAt(m), serverNow: now });
  }
  if (p === '/api/match/shoot' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const m = matches.get(body.matchId); const shooter = m && m.players.get(u);
    if (!shooter) return sendJson(res, 404, { error: 'Not in match' });
    if (!shooter.alive || shooter.knocked) return sendJson(res, 200, { hit: false, reason: 'down' });
    if (combatLocked(m, Date.now())) return sendJson(res, 200, { hit: false,
      reason: m.phase !== 'play' ? 'pre-play' : 'loot', combatLocked: true,
      burgerLootEndsAt: burgerLootEndsAt(m), serverNow: Date.now() });
    const w = WEAPON_TABLE[body.weapon];
    if (!w) return sendJson(res, 400, { error: 'Unknown weapon' });
    const now = Date.now();
    if (now - shooter.lastShotAt < w.rate * 1000 * .92) {
      shooter.rateFlags=(shooter.rateFlags||0)+1; if(shooter.rateFlags===8) audit('SERVER','fire-rate-flags',u,'Repeated impossible fire rate in '+m.id); return sendJson(res, 200, { hit: false, reason: 'rate' }); }
    const o = body.origin || {}, d = body.dir || {};
    const dl = Math.hypot(+d.x || 0, +d.y || 0, +d.z || 0);
    if (!dl || ![o.x, o.y, o.z].every(v => Number.isFinite(+v)))
      return sendJson(res, 400, { error: 'Bad shot' });
    if (Math.hypot(+o.x - shooter.x, +o.y - (shooter.y + 1.5), +o.z - shooter.z) > 3.5) {
      shooter.originFlags=(shooter.originFlags||0)+1; if(shooter.originFlags===5) audit('SERVER','shot-origin-flags',u,'Repeated impossible shot origin in '+m.id); return sendJson(res, 200, { hit: false, reason: 'origin' }); }
    shooter.lastShotAt = now;
    const dir = { x: d.x / dl, y: d.y / dl, z: d.z / dl };
    let best = null;
    for (const t of [...m.players.values(), ...(m.bots||[])]) {
      if (t === shooter || !t.alive || t.team === shooter.team) continue;
      for (const part of [{ cy: t.y + 1.62, r: .38, head: true }, { cy: t.y + .95, r: .68, head: false }]) {
        const ox = t.x - o.x, oy = part.cy - o.y, oz = t.z - o.z;
        const tca = ox * dir.x + oy * dir.y + oz * dir.z;
        if (tca < 0 || tca > w.range) continue;
        const d2 = ox * ox + oy * oy + oz * oz - tca * tca;
        if (d2 < part.r * part.r && (!best || tca < best.tca))
          best = { target: t, tca, head: part.head };
      }
    }
    broadcastMatch(m, 'matchShot', { matchId: m.id, by: u, weapon: body.weapon,
      origin: { x: +o.x, y: +o.y, z: +o.z }, dir });
    if (!best) return sendJson(res, 200, { hit: false });
    const rar = Math.max(.85, Math.min(1.3, +body.rarityMult || 1));
    const pellets = w.pellets ? Math.max(1, Math.min(w.pellets, Math.round(+body.pelletsHit || w.pellets))) : 1;
    const dmg = Math.round(w.dmg * pellets * rar * (best.head ? 1.9 : 1));
    if (best.target.id && String(best.target.id).startsWith('bot')) damageBot(m, best.target, dmg, shooter, body.weapon); else damageMatchPlayer(m, best.target, dmg, shooter, body.weapon);
    return sendJson(res, 200, { hit: true, target: best.target.username || best.target.name, head: best.head,
      dmg, targetHp: Math.round(best.target.hp), targetAlive: best.target.alive,
      targetKnocked: best.target.knocked });
  }

  if (p === '/api/match/loot' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const m = matches.get(body.matchId); const pl = m && m.players.get(u);
    if (!pl) return sendJson(res, 404, { error: 'Not in match' });
    const item = (m.loot || []).find(l => l.id === body.lootId);
    if (!item) return sendJson(res, 404, { error: 'No loot' });
    if (item.taken) return sendJson(res, 200, { ok: false, taken: true, takenBy: item.takenBy });
    if (Math.hypot(pl.x - item.x, pl.z - item.z) > 8)
      return sendJson(res, 200, { ok: false, reason: 'too-far' });
    item.taken = true; item.takenBy = u; m.lootTaken = (m.lootTaken || 0) + 1;
    broadcastMatch(m, 'lootTaken', { matchId: m.id, lootId: item.id, kind: item.kind, by: u });
    return sendJson(res, 200, { ok: true, kind: item.kind, lootId: item.id });
  }
  if (p === '/api/match/revive' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const m = matches.get(body.matchId); const me = m && m.players.get(u);
    const t = m && m.players.get(body.target);
    if (m && combatLocked(m, Date.now()))
      return sendJson(res, 409, { error: 'Combat is locked during the loot phase',
        reason: m.phase !== 'play' ? 'pre-play' : 'loot', combatLocked: true,
        burgerLootEndsAt: burgerLootEndsAt(m), serverNow: Date.now() });
    if (!me || !t || !me.alive || me.knocked || !t.knocked || t.team !== me.team)
      return sendJson(res, 400, { error: 'Cannot revive' });
    if (Math.hypot(me.x - t.x, me.z - t.z) > 4) return sendJson(res, 400, { error: 'Too far' });
    t.knocked = false; t.hp = 30; t.knockedHp = 100;
    broadcastMatch(m, 'matchRevived', { matchId: m.id, username: t.username, by: u });
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/match/leave' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const removed = u ? removeFromMatch(u, 'Left match') : false;
    if (u) touch(u, { room: 'LOBBY' });
    return sendJson(res, 200, { ok: true, removed });
  }


  // ---- room join/move/chat/voice signaling (lobby + party rooms) ----
  if (p === '/api/join' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const code = String(body.room || 'LOBBY').toUpperCase().slice(0, 12);
    if (!roomPlayers.has(code)) roomPlayers.set(code, new Map());
    const id = crypto.randomBytes(6).toString('hex');
    const colors = ['#2dd4bf', '#fb923c', '#a78bfa', '#f472b6', '#facc15', '#38bdf8'];
    roomPlayers.get(code).set(id, { id, username: u, x: 100 + Math.random() * 600, y: 100 + Math.random() * 400,
      angle: 0, hp: 100, color: colors[roomPlayers.get(code).size % colors.length] });
    touch(u, { room: code });
    broadcast(code, 'state', roomState(code));
    broadcast(code, 'chat', { from: 'SERVER', text: `${u} joined ${code}` });
    broadcastAll('presence', { online: presenceList() });
    return sendJson(res, 200, { playerId: id, room: code, state: roomState(code), online: presenceList() });
  }
  if (p === '/api/move' && req.method === 'POST') {
    const body = await readBody(req);
    const r = roomPlayers.get(body.room); const pl = r && r.get(body.playerId);
    if (!pl) return sendJson(res, 404, { error: 'Not in room' });
    pl.x = Math.max(0, Math.min(800, body.x)); pl.y = Math.max(0, Math.min(600, body.y)); pl.angle = body.angle || 0;
    broadcast(body.room, 'state', roomState(body.room));
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/chat' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    broadcast(body.room || 'LOBBY', 'chat', { from: u, text: String(body.text || '').slice(0, 200) });
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/events/ticket' && req.method === 'POST') {
    // EventSource cannot send Authorization headers: short single-use
    // ticket bound to the signed-in user + room (V2).
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const room = String(body.room || 'LOBBY').slice(0, 100);
    const rm = matches.get(room); if (rm && !rm.players.has(u)) return sendJson(res, 403, { error: 'Not in that match' });
    const ticket = crypto.randomBytes(24).toString('hex');
    sseTickets.set(ticket, { username: u, room, exp: Date.now() + 60000 });
    for (const [t, v] of sseTickets) if (v.exp < Date.now()) sseTickets.delete(t);
    return sendJson(res, 200, { ticket, room, username: u, expiresInMs: 60000 });
  }
  if (p === '/api/voice/ice' && req.method === 'POST') { // v4.9 TURN env config
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    const turnUrls = String(process.env.TURN_URLS || '').split(',').map(x => x.trim()).filter(Boolean);
    if (turnUrls.length && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL && turnUrls.every(x=>/^turns?:/.test(x)))
      iceServers.push({ urls: turnUrls, username: process.env.TURN_USERNAME, credential: process.env.TURN_CREDENTIAL });
    return sendJson(res, 200, { ok: true, iceServers, turnConfigured: !!(turnUrls.length && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL && turnUrls.every(x=>/^turns?:/.test(x))) });
  }
  if (p === '/api/voice/join' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const room = String(body.room || '').slice(0, 100);
    if (!room) return sendJson(res, 400, { error: 'Voice room required' });
    const peers = Array.isArray(body.peers) ? body.peers.map(x => String(x).slice(0, 24)) : [];
    // Only party/friend peers who are not blocked may share the room.
    const allowed = peers.filter(n => canVoice(u, n));
    if (!voiceRooms.has(room)) voiceRooms.set(room, new Map());
    const r = voiceRooms.get(room);
    const isNew = !r.has(u);
    r.set(u, { username: u, joinedAt: isNew ? Date.now() : r.get(u).joinedAt, lastSeen: Date.now() });
    const members = voiceMembers(room).filter(n => n === u || canVoice(u, n));
    if (isNew || body.announce === true) {
      for (const n of new Set([...members, ...allowed]))
        if (n !== u) broadcastUser(n, 'voice-join', { room, from: u, members });
    }
    return sendJson(res, 200, { ok: true, room, you: u, members, allowedPeers: allowed, serverNow: Date.now() });
  }
  if (p === '/api/voice/leave' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first' });
    const room = String(body.room || '').slice(0, 100);
    const r = voiceRooms.get(room);
    if (r && r.delete(u)) {
      for (const other of r.keys())
        broadcastUser(other, 'voice-leave', { room, from: u, reason: 'mic-off' });
      if (r.size === 0) voiceRooms.delete(room);
    } else if (!room) voiceLeaveAll(u, 'mic-off');
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/signal' && req.method === 'POST') { // WebRTC voice signaling relay (V2)
    const body = await readBody(req, 65536);
    if (body.__bodyTooLarge) return sendJson(res, 413, { error: 'Signal too large', delivered: 0 });
    const u = authUser(req, body);
    if (!u) return sendJson(res, 401, { error: 'Login first', delivered: 0 });
    const to = String(body.to || '').slice(0, 24);
    const kind = String(body.kind || '');
    if (!['offer', 'answer', 'ice', 'bye'].includes(kind))
      return sendJson(res, 400, { error: 'Unknown signal kind', delivered: 0 });
    let dataSize = 0; try { dataSize = JSON.stringify(body.data || null).length; } catch {}
    if (dataSize > 32768) return sendJson(res, 413, { error: 'Signal data too large', delivered: 0 });
    const nowMs = Date.now();
    const hits = (signalRate.get(u) || []).filter(t => nowMs - t < 60000);
    if (hits.length >= 240) { signalRate.set(u, hits);
      return sendJson(res, 429, { error: 'Too many voice signals — slow down', delivered: 0 }); }
    hits.push(nowMs); signalRate.set(u, hits);
    const target = findAccount(to);
    if (!target) return sendJson(res, 404, { error: 'No such player', delivered: 0 });
    if (!canVoice(u, target.username))
      return sendJson(res, 403, { error: 'Voice is party/friends only and blocked players cannot connect', delivered: 0 });
    const room = String(body.room || '').slice(0, 100);
    if (kind !== 'bye') { // both sides must be in the voice room (mic on)
      const members = voiceMembers(room);
      if (!members.includes(u) || !members.includes(target.username))
        return sendJson(res, 200, { ok: false, delivered: 0, reason: 'peer-not-in-voice-room',
          members });
    }
    // `from` is derived from the session — body.from is never trusted.
    const msg = `event: signal\ndata: ${JSON.stringify({ from: u, to: target.username, room, kind, data: body.data })}\n\n`;
    let delivered = 0;
    for (const c of clients) if (c.username === target.username) { c.res.write(msg); delivered++; }
    return sendJson(res, 200, { ok: delivered > 0, delivered });
  }
  if (p === '/api/report' && req.method === 'POST') {
    const body = await readBody(req); const u = authUser(req, body);
    const guestName = String(body.guestName || '').trim().slice(0,20);
    const isGuest = !u && body.guest === true && /^[A-Za-z0-9_. ']{3,20}$/.test(guestName);
    if (!u && !isGuest) return sendJson(res, 401, { error: 'Sign in or play as guest to send a report' });
    const reporter = u || ('Guest: ' + guestName);
    const targetRaw = String(body.target || '').trim().slice(0,20);
    const targetAcct = findAccount(targetRaw);
    const target = targetAcct ? targetAcct.username : (isBotName(targetRaw) ? targetRaw : (targetRaw==='Teammate' ? 'Teammate' : null));
    if (!target) return sendJson(res, 404, { error: 'That player is not on the server — report a player from your match, party, or recent players.' });
    if (target === u || target === guestName) return sendJson(res, 400, { error: "You can't report yourself." });
    let reason = String(body.reason || 'Other').trim().slice(0,60);
    if (!REPORT_REASONS.includes(reason)) reason = 'Other';
    const note = String(body.note || '').trim().slice(0,300);
    const context = ['match','death','spectate','lobby','pause'].includes(body.context) ? body.context : 'match';
    const now = Date.now();
    // Dedupe + cooldown: same reporter/target/reason open in last 10 min = one report.
    const dupe = moderation.reports.find(r => r.by===reporter && r.target===target && r.reason===reason && r.status==='open' && now-(r.at||0)<10*60000);
    if (dupe) return sendJson(res, 200, { ok:true, duplicate:true, reportId:dupe.id, message:'Report already sent — Moderation has it.' });
    const recent = moderation.reports.filter(r => r.by===reporter && now-(r.at||0)<60000);
    if (recent.length >= 5) return sendJson(res, 429, { error:'Too many reports too fast — wait a minute.' });
    const report = { id:'R'+now.toString(36)+crypto.randomBytes(3).toString('hex'), by:reporter, reporterGuest:isGuest,
      target, targetIsBot:isBotName(target), reason, note, context,
      evidence:cleanEvidence(body.evidence), matchId: body.matchId ? String(body.matchId).slice(0,80) : null,
      mode: body.mode ? String(body.mode).slice(0,30) : null,
      at:now, status:'open', notes:[] };
    moderation.reports.unshift(report);
    moderation.reports = moderation.reports.slice(0,1000);
    if (u) { const me=ensureAccount(findAccount(u)); if(me){ me.reportStats.filed++; save(ACCOUNTS_FILE,accounts); } }
    save(MOD_FILE, moderation); audit(reporter, 'report', target, reason + (note?' — '+note:''));
    return sendJson(res, 200, { ok:true, reportId:report.id, message:'Report sent to Moderation.' });
  }
  if (p === '/api/appeal' && req.method === 'POST') {
    const body = await readBody(req);
    const apAcct = findAccount(String(body.username || ''));
    if (apAcct && !safeEq(hashPin(String(body.pin || ''), apAcct.salt), apAcct.pinHash))
      return sendJson(res, 401, { error: 'Enter your account PIN to appeal — this stops other people appealing for you' });
    if (!apAcct || !isCurrentlyBanned(ensureAccount(apAcct))) return sendJson(res, 400, { error: 'Appeals are for banned accounts only' });
    if (moderation.appeals.some(x => x.username === apAcct.username && x.status === 'pending'))
      return sendJson(res, 409, { error: 'You already have a pending appeal' });
    const lastDenied = moderation.appeals.filter(x => x.username === apAcct.username && x.status === 'denied')
      .sort((x,y)=>(y.decidedAt||y.at||0)-(x.decidedAt||x.at||0))[0];
    if (lastDenied && Date.now() - (lastDenied.decidedAt || lastDenied.at) < 86400000)
      return sendJson(res, 429, { error: 'Appeal denied recently — wait 24 hours before re-appealing' });
    moderation.appeals.unshift({ id: 'A' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'), username: apAcct.username, text: String(body.text || '').slice(0, 500), at: Date.now(), status: 'pending', notes: [] });
    moderation.appeals = moderation.appeals.slice(0, 1000);
    save(MOD_FILE, moderation); audit(apAcct.username, 'appeal-submit', apAcct.username, '');
    return sendJson(res, 200, { ok: true });
  }

  // ---- SSE live stream ----
  if (p === '/api/events') {
    // v4.9.1 V2: SSE requires a single-use ticket from
    // POST /api/events/ticket; username is derived from it, never
    // from the query string. Clients reconnect with a fresh ticket.
    const ticketRec = sseTickets.get(url.searchParams.get('ticket') || '');
    if (!ticketRec || ticketRec.exp < Date.now()) {
      if (ticketRec) sseTickets.delete(url.searchParams.get('ticket'));
      return sendJson(res, 401, { error: 'Events ticket required — sign in and reconnect' });
    }
    sseTickets.delete(url.searchParams.get('ticket'));
    const room = ticketRec.room;
    const username = ticketRec.username;
    let playerId = url.searchParams.get('playerId');
    const rp = roomPlayers.get(room);
    if (!playerId || !rp || !rp.has(playerId) || rp.get(playerId).username !== username)
      playerId = null; // cannot claim another player's room slot
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const client = { res, room, playerId, username }; clients.add(client);
    res.write(`event: state\ndata: ${JSON.stringify(roomState(room))}\n\n`);
    res.write(`event: presence\ndata: ${JSON.stringify({ online: presenceList() })}\n\n`);
    if (parties.has(room)) res.write(`event: party\ndata: ${JSON.stringify(partyState(room))}\n\n`);
    if (matches.has(room)) res.write(`event: match\ndata: ${JSON.stringify(matchSnapshot(matches.get(room)))}\n\n`);
    res.write(`event: voice-members\ndata: ${JSON.stringify({ room, members: voiceMembers(room) })}\n\n`);
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => { clearInterval(ping); clients.delete(client);
      const r = roomPlayers.get(room);
      if (r && r.has(playerId)) { const name = r.get(playerId).username; r.delete(playerId);
        broadcast(room, 'state', roomState(room)); broadcast(room, 'chat', { from: 'SERVER', text: `${name} left` }); }
    });
    return;
  }

  // ---- Admin HQ (real): login Owner/Admin PIN + admin key, then data auto from DB ----
  if (p === '/api/admin/login' && req.method === 'POST') {
    const body = await readBody(req);
    const loginKey = (req.socket.remoteAddress || '?') + '|' +
      String(body.email || body.role || 'owner').trim().toLowerCase();
    if (adminLoginBlocked(loginKey))
      return sendJson(res, 429, { error: 'Too many failed sign-in tries — wait 10 minutes and try again' });
    if (body.email || body.code) { // staff: email + code Marke' sent them, no admin key needed
      const rec = staff[String(body.email || '').trim().toLowerCase()];
      const code = String(body.code || '').trim().toUpperCase();
      if (!rec || rec.disabled || !safeEq(hashPin(code, rec.salt), rec.codeHash)) {
        adminLoginFailed(loginKey);
        return sendJson(res, 401, { error: rec && rec.disabled ? 'Staff account disabled — ask Marke\'' : 'Wrong staff email or code' }); }
      adminLoginFails.delete(loginKey);
      rec.lastLogin = Date.now(); saveStaff();
      const staffAdmin = { role: rec.role, name: rec.name, email: rec.email, staffId: rec.id };
      const token = crypto.randomBytes(16).toString('hex'); adminSessions.set(token, staffAdmin);
      audit(rec.name + ' (' + rec.role + ')', 'staff-login', rec.email, '');
      return sendJson(res, 200, { adminToken: token, admin: { ...staffAdmin, permissions: permissionsFor(rec.role) } });
    }
    if (ADMIN_LOCKED) return sendJson(res, 503, { error: 'Admin HQ locked: OWNER_PIN/ADMIN_PIN/ADMIN_KEY not set correctly in Render Environment' });
    if (!safeEq(String(body.adminKey || '').trim(), ADMIN_KEY)) { adminLoginFailed(loginKey);
      return sendJson(res, 401, { error: 'Bad admin key' }); }
    let admin = null;
    if (body.role === 'Owner' && safeEq(body.pin, OWNER_PIN)) admin = { role: 'Owner', name: "Marke'" };
    if (body.role === 'Admin' && safeEq(body.pin, ADMIN_PIN)) admin = { role: 'Admin', name: 'Admin' };
    if (!admin) { adminLoginFailed(loginKey);
      return sendJson(res, 401, { error: 'Wrong role PIN' }); }
    adminLoginFails.delete(loginKey);
    const token = crypto.randomBytes(16).toString('hex'); adminSessions.set(token, admin);
    audit(admin.name, 'admin-login', admin.role, '');
    return sendJson(res, 200, { adminToken: token, admin: { ...admin, permissions: permissionsFor(admin.role) } });
  }
  if (p.startsWith('/api/admin/')) {
    const body = req.method === 'POST'
      ? await readBody(req, p === '/api/admin/backup/import' ? 9000000 : 262144) : {};
    if (body.__bodyTooLarge) return sendJson(res, 413, { error: 'Request body too large' });
    const admin = authAdmin(req, body);
    if (!admin) return sendJson(res, 401, { error: 'Admin login required' });
    if (!can(admin,'view')) return sendJson(res, 403, { error: 'No HQ view permission' });
    const adminAccount = a => ({ ...publicAccount(ensureAccount(a)), createdAt:a.createdAt, lastLogin:a.lastLogin||null,
      friendsList:a.friends, history:a.history,
      reportsAgainst: moderation.reports.filter(r=>r.target===a.username),
      reportsBy: moderation.reports.filter(r=>r.by===a.username),
      appeals: moderation.appeals.filter(x=>x.username===a.username) });
    if (p === '/api/admin/logout' && req.method === 'POST') {
      const t = (req.headers.authorization || '').replace('Bearer ', '') || body.adminToken;
      if (t) adminSessions.delete(t);
      audit(admin.name, 'admin-logout', admin.role, '');
      return sendJson(res, 200, { ok: true }); }
    if (p === '/api/admin/account') { const q=url.searchParams.get('username');
      const a=findAccount(q);
      if(a) return sendJson(res,200,{account:adminAccount(a)});
      if(isBotName(q)) return sendJson(res,200,{account:botAccountView(q)});
      return sendJson(res,404,{error:'No account'}); }
    if (p === '/api/admin/backup/export' && req.method === 'POST') {
      if (!can(admin,'backupExport')) return sendJson(res, 403, { error: 'Only Owner/Admin can export a backup' });
      // P7: HQ auto-save exports every minute — auditing each one would
      // flood the 500-entry audit log and push real events out.
      if (body.autosave !== true)
        audit(admin.name, 'backup-export', 'server', Object.keys(accounts).length + ' player accounts');
      return sendJson(res, 200, { backup: { kind: 'circle-royale-backup', version: 2,
        gameVersion: GAME_VERSION,
        exportedAt: Date.now(), exportedBy: admin.name,
        accounts, moderation, staff, serverStartedAt: SERVER_STARTED_AT } });
    }
    if (p === '/api/admin/backup/import' && req.method === 'POST') {
      if (!can(admin,'backupImport')) return sendJson(res, 403, { error: 'Only Owner/Admin can import a backup' });
      if (admin.role === 'Admin' && body.merge !== true) return sendJson(res, 403, { error: 'Admin auto-restore is merge-only; full replace is Owner-only' });
      const bk = body.backup;
      if (!bk || bk.kind !== 'circle-royale-backup' || !bk.accounts || typeof bk.accounts !== 'object' || Array.isArray(bk.accounts))
        return sendJson(res, 400, { error: 'That is not a CIRCLE ROYALE backup file' });
      if (JSON.stringify(bk).length > 8000000) return sendJson(res, 413, { error: 'Backup file too large' });
      const clean = {};
      for (const [k, a] of Object.entries(bk.accounts)) {
        if (!a || typeof a.username !== 'string' || !a.username.trim() ||
            typeof a.salt !== 'string' || typeof a.pinHash !== 'string') continue;
        for (const nf of ['level','xp','wins','elims','matches','warnings','bans','banUntil'])
          if (typeof a[nf] !== 'number' || !Number.isFinite(a[nf])) a[nf] = nf === 'level' ? 1 : 0;
        clean[a.username.toLowerCase()] = ensureAccount(a);
      }
      const merge = body.merge === true;
      // P4: an empty full-replace would wipe every account — refuse
      // unless the Owner explicitly confirms the wipe.
      if (!merge && Object.keys(clean).length === 0 && body.confirmWipe !== true)
        return sendJson(res, 409, { error: 'That backup has 0 player accounts. Importing it as a full replace would wipe the server. Re-send with confirmWipe only if you really mean to wipe.',
          needsConfirmWipe: true, currentPlayers: Object.keys(accounts).length });
      let restored = 0, kept = 0, mergedCount = 0;
      if (merge) {
        // P2 field-level merge: nobody's progress, friends, history or
        // ban state is lost just because both copies have the account.
        for (const [k, a] of Object.entries(clean)) {
          if (accounts[k]) { accounts[k] = mergeAccountRecords(accounts[k], a); kept++; mergedCount++; }
          else { accounts[k] = a; restored++; }
        }
        const bm = (bk.moderation && typeof bk.moderation === 'object' && !Array.isArray(bk.moderation)) ? bk.moderation : {};
        for (const kk of ['reports','appeals','audit']) if (bm[kk] && !Array.isArray(bm[kk])) bm[kk]=[];
        if (bm.botAccounts && (typeof bm.botAccounts!=='object'||Array.isArray(bm.botAccounts))) bm.botAccounts={};
        for (const kk of ['reports','appeals','audit'])
          if (Array.isArray(bm[kk])) bm[kk] = bm[kk].filter(x => x && typeof x === 'object');
        moderation.reports = mergeReports(moderation.reports, bm.reports).slice(0, 1000);
        moderation.appeals = mergeAppeals(moderation.appeals, bm.appeals).slice(0, 1000);
        moderation.audit = mergeAudit(moderation.audit, bm.audit).slice(0, 500);
        moderation.botAccounts = mergeBotAccounts(moderation.botAccounts, bm.botAccounts);
        if (bk.staff && typeof bk.staff === 'object' && !Array.isArray(bk.staff))
          for (const [k, v] of Object.entries(bk.staff)) {
            if (!v || typeof v !== 'object' || typeof v.email !== 'string' ||
                typeof v.salt !== 'string' || typeof v.codeHash !== 'string' ||
                !['Manager','Employee'].includes(v.role)) continue; // skip malformed staff
            if (!staff[v.email.toLowerCase()]) staff[v.email.toLowerCase()] =
              { ...v, email: v.email.toLowerCase(),
                id: typeof v.id === 'string' ? v.id : 'S' + crypto.randomBytes(6).toString('hex'),
                name: String(v.name || v.email).slice(0,40), disabled: !!v.disabled,
                createdAt: typeof v.createdAt === 'number' ? v.createdAt : Date.now() };
            else { staff[k].disabled = !!(staff[k].disabled || v.disabled);
              staff[k].lastLogin = Math.max(staff[k].lastLogin || 0, v.lastLogin || 0) || null; }
          }
      } else {
        accounts = clean; restored = Object.keys(clean).length;
        if (bk.moderation && typeof bk.moderation === 'object' && !Array.isArray(bk.moderation)) {
          moderation = { reports: [], appeals: [], audit: [], botAccounts: {} };
          for (const kk of ['reports','appeals','audit'])
            if (Array.isArray(bk.moderation[kk]))
              moderation[kk] = bk.moderation[kk].filter(x => x && typeof x === 'object');
          if (bk.moderation.botAccounts && typeof bk.moderation.botAccounts === 'object' &&
              !Array.isArray(bk.moderation.botAccounts)) moderation.botAccounts = bk.moderation.botAccounts;
        }
        if (bk.staff && typeof bk.staff === 'object' && !Array.isArray(bk.staff)) {
          staff = {};
          for (const v of Object.values(bk.staff))
            if (v && typeof v === 'object' && typeof v.email === 'string' &&
                typeof v.salt === 'string' && typeof v.codeHash === 'string' &&
                ['Manager','Employee'].includes(v.role))
              staff[v.email.toLowerCase()] = { ...v, email: v.email.toLowerCase(),
                id: typeof v.id === 'string' ? v.id : 'S' + crypto.randomBytes(6).toString('hex'),
                name: String(v.name || v.email).slice(0,40), disabled: !!v.disabled,
                createdAt: typeof v.createdAt === 'number' ? v.createdAt : Date.now() };
        }
        sessions.clear(); // full replace: everyone signs in again against restored accounts
      }
      if (!moderation.botAccounts) moderation.botAccounts = {};
      for (const k of ['reports', 'appeals', 'audit']) if (!Array.isArray(moderation[k])) moderation[k] = [];
      const okSave = save(ACCOUNTS_FILE, accounts) && save(MOD_FILE, moderation) && save(STAFF_FILE, staff);
      audit(admin.name, merge ? 'backup-auto-restore' : 'backup-import', 'server',
        restored + ' player accounts restored' + (kept ? ', ' + kept + ' merged/kept' : ''));
      return sendJson(res, okSave ? 200 : 500, { ok: okSave, merge, restored, kept, merged: mergedCount, counts: accountCounts(),
        error: okSave ? undefined : 'Restored in memory but saving to disk failed' });
    }
    if (p === '/api/admin/overview') { pruneStaleMatches(Date.now());
      const playerAccounts = Object.values(accounts).map(adminAccount);
      if (!can(admin,'warn')) for (const a of playerAccounts) {
        a.friendsList = []; a.history = []; a.reportsBy = []; } // Employee: view + notes only
      const botAccounts = botAccountsList();
      return sendJson(res, 200, {
      me: { role: admin.role, name: admin.name, email: admin.email || null, permissions: permissionsFor(admin.role) },
      staff: can(admin,'staffView') ? Object.values(staff).map(staffView).sort((a,b)=>a.createdAt-b.createdAt) : [],
      counts: accountCounts(), persistence: PERSISTENCE,
      server: { startedAt: SERVER_STARTED_AT, uptimeSec: Math.round(process.uptime()) },
      playerAccounts, botAccounts,
      accounts: [...playerAccounts, ...botAccounts], reports: moderation.reports,
      appeals: moderation.appeals,
      audit: can(admin,'staffView') ? moderation.audit : [],
      online: presenceList(),
      parties: [...parties.keys()].map(partyState),
      matches: [...matches.values()].filter(m => m.phase !== 'ended' && m.players.size > 0)
        .map(m => ({ id: m.id, mode: m.mode, label: m.label || m.mode, phase: m.phase, real: m.players.size, bots: m.botCount, winner: m.winner, createdAt:m.createdAt, lastActivity:m.lastActivity||m.createdAt, players:[...m.players.values()].map(matchPlayer) })) }); }
    if (p === '/api/admin/accounts') { const playerAccounts = Object.values(accounts).map(publicAccount);
      const botAccounts = botAccountsList();
      return sendJson(res, 200, { accounts: [...playerAccounts, ...botAccounts],
        playerAccounts, botAccounts, counts: accountCounts(), persistence: PERSISTENCE }); }
    if (p === '/api/admin/reports') return sendJson(res, 200, { reports: moderation.reports });
    if (p === '/api/admin/appeals') return sendJson(res, 200, { appeals: moderation.appeals });
    if (p === '/api/admin/audit') return sendJson(res, 200, { audit: moderation.audit });
    if (p === '/api/admin/staff' && req.method === 'GET') {
      if (!can(admin,'staffView')) return sendJson(res, 403, { error: 'Only Owner/Admin can view staff' });
      return sendJson(res, 200, { staff: Object.values(staff).map(staffView) });
    }
    if (p.startsWith('/api/admin/staff/') && req.method === 'POST') {
      if (!can(admin,'staffManage')) return sendJson(res, 403, { error: 'Only the Owner can manage staff accounts' });
      if (p === '/api/admin/staff/create') {
        const email = String(body.email || '').trim().toLowerCase();
        const name = String(body.name || '').trim().slice(0, 40) || email.split('@')[0];
        const role = body.role === 'Manager' ? 'Manager' : body.role === 'Employee' ? 'Employee' : null;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: 'Enter a valid staff email' });
        if (!role) return sendJson(res, 400, { error: 'Role must be Manager or Employee' });
        if (staff[email]) return sendJson(res, 409, { error: 'Staff account already exists for that email' });
        const code = genStaffCode(); const salt = crypto.randomBytes(8).toString('hex');
        const rec = { id: 'S' + crypto.randomBytes(6).toString('hex'), email, name, role, salt,
          codeHash: hashPin(code, salt), disabled: false, createdAt: Date.now(), createdBy: admin.name, lastLogin: null };
        staff[email] = rec; saveStaff();
        audit(admin.name, 'staff-create', email, role + ' account created');
        // code is shown ONCE here so Marke' can send it; only its hash is stored
        return sendJson(res, 200, { ok: true, staff: staffView(rec), code,
          sendText: 'CIRCLE ROYALE Admin HQ — open the Admin HQ HTML file Marke\' sent you (or /admin.html on the game server) and sign in with email ' + email + ' and code ' + code + ' (role: ' + role + '). Keep the code private.' });
      }
      const rec = Object.values(staff).find(r => r.id === body.id || r.email === String(body.email || '').toLowerCase());
      if (!rec) return sendJson(res, 404, { error: 'No staff account' });
      if (p === '/api/admin/staff/disable') {
        if (typeof body.disabled !== 'boolean')
          return sendJson(res, 400, { error: 'disabled must be true or false' });
        rec.disabled = body.disabled; saveStaff();
        if (rec.disabled) killStaffSessions(rec.id);
        audit(admin.name, rec.disabled ? 'staff-disable' : 'staff-enable', rec.email, rec.role);
        return sendJson(res, 200, { ok: true, staff: staffView(rec) });
      }
      if (p === '/api/admin/staff/reset') {
        const code = genStaffCode(); rec.salt = crypto.randomBytes(8).toString('hex');
        rec.codeHash = hashPin(code, rec.salt); saveStaff(); killStaffSessions(rec.id); // reset keeps disabled state; Enable is separate
        audit(admin.name, 'staff-code-reset', rec.email, rec.role + ' new code issued');
        return sendJson(res, 200, { ok: true, staff: staffView(rec), code,
          sendText: 'CIRCLE ROYALE Admin HQ — new code for ' + rec.email + ': ' + code + ' (old code no longer works). Keep it private.' });
      }
      if (p === '/api/admin/staff/delete') {
        delete staff[rec.email]; saveStaff(); killStaffSessions(rec.id);
        audit(admin.name, 'staff-delete', rec.email, rec.role + ' account deleted');
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 404, { error: 'Not found' });
    }
    if (p === '/api/admin/report/note' && req.method === 'POST') {
      if (!can(admin,'reportNote')) return sendJson(res, 403, { error: 'No permission to note reports' });
      const r = moderation.reports.find(x => x.id === body.id); if (!r) return sendJson(res, 404, { error: 'No report' });
      if (!String(body.text || '').trim()) return sendJson(res, 400, { error: 'Write the note first' });
      r.notes = r.notes || []; r.notes.push({ by: admin.name + ' (' + admin.role + ')', text: String(body.text || '').slice(0, 300), at: Date.now() });
      save(MOD_FILE, moderation); audit(admin.name, 'report-note', r.target, '');
      return sendJson(res, 200, { ok: true, report: r });
    }
    if (p === '/api/admin/ban' && req.method === 'POST') {
      if (!can(admin,'ban')) return sendJson(res, 403, { error: admin.role + ' cannot ban — Owner/Admin only' });
      if (typeof body.banned !== 'boolean')
        return sendJson(res, 400, { error: 'banned must be true or false' });
      if (body.banned && ["marke'", 'teammate'].includes(String(body.username || '').trim().toLowerCase()) && admin.role !== 'Owner')
        return sendJson(res, 403, { error: 'Owner/Admin accounts cannot be banned by staff' });
      const a = findAccount(body.username);
      if (!a && isBotName(body.username)) { const st = botState(body.username);
        st.banned = !!body.banned; if (body.banned) st.bans=(st.bans||0)+1; st.permanent=!!body.banned; st.banUntil=0; st.banReason = body.banned ? (String(body.reason || 'Banned by Admin HQ').slice(0,300)) : null;
        st.history.unshift({ at: Date.now(), type: body.banned ? 'ban' : 'unban', by: admin.name, reason: String(body.reason || '').slice(0,300) });
        save(MOD_FILE, moderation); audit(admin.name, body.banned ? 'bot-ban' : 'bot-unban', body.username, String(body.reason || '').slice(0,300));
        return sendJson(res, 200, { ok: true, account: botAccountView(body.username) }); }
      if (!a) return sendJson(res, 404, { error: 'No account' });
      a.banned = !!body.banned; if (body.banned) a.bans=(a.bans||0)+1; a.permanent=!!body.banned; a.banUntil=0; a.banReason = body.banned ? (String(body.reason || 'Banned by Admin HQ').slice(0,300)) : null;
      pushHistory(a,{type:body.banned?'ban':'unban',by:admin.name,reason:body.reason||''}); save(ACCOUNTS_FILE, accounts);
      if (body.banned) { for (const [t,name] of sessions) if (name===a.username) sessions.delete(t); presence.delete(a.username); removeFromMatch(a.username,'Banned by Admin HQ'); } audit(admin.name, body.banned ? 'ban' : 'unban', a.username, String(body.reason || '').slice(0,300));
      return sendJson(res, 200, { ok: true, account: publicAccount(a) });
    }
    if (p === '/api/admin/warn' && req.method === 'POST') {
      if (!can(admin,'warn')) return sendJson(res, 403, { error: admin.role + ' cannot warn — Manager or higher' });
      if (["marke'", 'teammate'].includes(String(body.username || '').trim().toLowerCase()) && admin.role !== 'Owner')
        return sendJson(res, 403, { error: 'Owner/Admin accounts cannot be warned by staff' });
      const a = findAccount(body.username);
      if (!a && isBotName(body.username)) { const st = botState(body.username);
        st.warnings = (st.warnings || 0) + 1;
        st.history.unshift({ at: Date.now(), type: 'warn', by: admin.name, reason: String(body.reason || '').slice(0,300) });
        save(MOD_FILE, moderation); audit(admin.name, 'bot-warn', body.username, String(body.reason || '').slice(0,300));
        return sendJson(res, 200, { ok: true, account: botAccountView(body.username) }); }
      if (!a) return sendJson(res, 404, { error: 'No account' });
      a.warnings = (a.warnings || 0) + 1; pushHistory(a,{type:'warn',by:admin.name,reason:body.reason||''}); save(ACCOUNTS_FILE, accounts);
      audit(admin.name, 'warn', a.username, String(body.reason || '').slice(0,300));
      return sendJson(res, 200, { ok: true, account: publicAccount(a) });
    }
    if (p === '/api/admin/report/resolve' && req.method === 'POST') {
      if (!can(admin,'reportResolve')) return sendJson(res, 403, { error: admin.role + ' cannot resolve reports — Manager or higher' });
      const r = moderation.reports.find(x => x.id === body.id); if (!r) return sendJson(res, 404, { error: 'No report' });
      if (r.status && r.status !== 'open') return sendJson(res, 409, { error:'Report already '+r.status+' by '+(r.resolvedBy||'Moderation'), report:r });
      if (!['confirmed','dismissed'].includes(body.status))
        return sendJson(res, 400, { error: 'status must be confirmed or dismissed' });
      if (body.action !== undefined && !['auto','warn','ban','none'].includes(body.action))
        return sendJson(res, 400, { error: 'action must be auto, warn, ban or none' });
      const status = body.status;
      // Optional explicit action from HQ buttons; default = rules below.
      let wanted = ['auto','warn','ban','none'].includes(body.action) ? body.action : 'auto';
      if (["marke'",'teammate'].includes(String(r.target||'').toLowerCase()) && admin.role !== 'Owner') wanted = 'none';
      if (!can(admin,'ban') && wanted === 'ban') wanted = 'warn';
      let actionText = '';
      const targetM = moderationRecordFor(r.target);
      const reporterM = r.reporterGuest ? null : moderationRecordFor(r.by);
      if (status === 'confirmed') {
        if (reporterM) { const rs=ensureReportStats(reporterM.rec); rs.confirmed++; rs.falseStrikes=0; rs.falseWarned=false; }
        if (targetM && wanted !== 'none') {
          const rec=targetM.rec; ensureReportStats(rec);
          const instant = INSTANT_BAN_REASONS.includes(r.reason);
          if (wanted === 'warn' || !can(admin,'ban') || (wanted==='auto' && !instant && (rec.warnings||0) < 1)) {
            rec.warnings=(rec.warnings||0)+1; actionText='WARNING issued to '+r.target;
          } else if ((wanted === 'ban' || wanted === 'auto') && can(admin,'ban')) {
            rec.bans=(rec.bans||0)+1;
            if (instant && rec.bans>=2) { rec.permanent=true; rec.banned=true; rec.banUntil=0; actionText='PERMANENT BAN for '+r.target+' (repeat '+r.reason+')'; }
            else { const days = instant ? 30 : [1,7,30][Math.min(rec.bans-1,2)];
              rec.banned=true; rec.permanent=false; rec.banUntil=Date.now()+days*86400000;
              actionText='BANNED '+r.target+' '+days+' day'+(days>1?'s':'')+' ('+r.reason+')'; }
            rec.banReason=r.reason;
            // Kick live sessions/match presence for a banned real player.
            if (!targetM.isBot) { for(const [t,name] of sessions) if(name===r.target) sessions.delete(t);
              presence.delete(r.target); if(typeof removeFromMatch==='function') removeFromMatch(r.target,'Banned by Moderation'); }
          }
          const hist={at:Date.now(),type:actionText.startsWith('WARNING')?'warn':'ban',by:admin.name,reason:r.reason+' — report '+r.id};
          if (targetM.isBot) rec.history.unshift(hist); else pushHistory(targetM.account,hist);
        } else actionText = wanted==='none' ? 'Confirmed — no punishment (HQ chose none)' : 'Confirmed — target not on server, no punishment applied';
      } else {
        actionText='Dismissed — not enough evidence';
        if (reporterM) { const rec=reporterM.rec, rs=ensureReportStats(rec); decayFalseStrikes(rec);
          rs.dismissed++; rs.falseStrikes++; rs.lastFalseAt=Date.now();
          const strikes=rs.falseStrikes;
          if (strikes>=5 && rs.falseWarned && can(admin,'ban') && !["marke'",'teammate'].includes(String(r.by||'').toLowerCase())) { rs.falseBans++; const days=[3,7,30][Math.min(rs.falseBans-1,2)];
            rec.bans=(rec.bans||0)+1; rec.banned=true; rec.permanent=false; rec.banUntil=Date.now()+days*86400000; rec.banReason='False Reporting';
            rs.falseStrikes=0; rs.falseWarned=false;
            actionText='Dismissed — reporter '+r.by+' BANNED '+days+' days for false reporting ('+strikes+' dismissed)';
            if (!reporterM.isBot) { for(const [t,name] of sessions) if(name===r.by) sessions.delete(t); presence.delete(r.by);
              if(typeof removeFromMatch==='function') removeFromMatch(r.by,'False reporting ban'); }
          } else if (strikes>=3 && !rs.falseWarned) { rs.falseWarned=true; rs.falseWarnings++; rec.warnings=(rec.warnings||0)+1;
            actionText='Dismissed — reporter '+r.by+' WARNED for false reporting ('+strikes+' dismissed)';
          } else actionText='Dismissed — false-report strike '+strikes+'/3 for '+r.by;
          const hist={at:Date.now(),type:'false-report',by:admin.name,reason:actionText};
          if (reporterM.isBot) rec.history.unshift(hist); else pushHistory(reporterM.account,hist);
        } else if (r.reporterGuest) actionText='Dismissed — guest reporter, no false-report strikes on a guest';
      }
      r.status=status; r.resolvedBy=admin.name; r.resolvedAt=Date.now();
      r.resolveNote=String(body.note||'').slice(0,300); r.action=actionText;
      saveModerationRecord(targetM); saveModerationRecord(reporterM);
      save(MOD_FILE, moderation); audit(admin.name, 'report-' + status, r.target, actionText);
      return sendJson(res, 200, { ok:true, report:r, action:actionText });
    }
    if (p === '/api/admin/appeal/note' && req.method === 'POST') {
      if (!can(admin,'appealNote')) return sendJson(res, 403, { error: 'No permission to note appeals' });
      const a = moderation.appeals.find(x => x.id === body.id); if (!a) return sendJson(res, 404, { error: 'No appeal' });
      if (!String(body.text || '').trim()) return sendJson(res, 400, { error: 'Write the note first' });
      a.notes = a.notes || []; a.notes.push({ by: admin.name, text: String(body.text || '').slice(0, 300), at: Date.now() });
      save(MOD_FILE, moderation); audit(admin.name, 'appeal-note', a.username, '');
      return sendJson(res, 200, { ok: true, appeal: a });
    }
    if (p === '/api/admin/appeal/decide' && req.method === 'POST') {
      if (!can(admin,'appealDecide')) return sendJson(res, 403, { error: admin.role + ' cannot decide appeals — Owner/Admin only' });
      const ap = moderation.appeals.find(x => x.id === body.id); if (!ap) return sendJson(res, 404, { error: 'No appeal' });
      if (ap.status && ap.status !== 'pending') return sendJson(res, 409, { error: 'Appeal already ' + ap.status, appeal: ap });
      const a = findAccount(ap.username);
      if (body.approve && !a)
        return sendJson(res, 409, { error: 'That account is not on this server (wiped restart?) — restore the HQ auto-save first, then approve the appeal' });
      if (body.approve) {
        ap.status = 'approved';
        if (a) { ensureAccount(a); a.banned = false; a.permanent=false; a.banUntil=0; a.banReason = null; a.xp += 500; a.gift = 'Second Chance Wings + 500 XP'; save(ACCOUNTS_FILE, accounts); }
        audit(admin.name, 'appeal-approved+gift', ap.username, 'Unbanned + Second Chance Wings + 500 XP');
      } else {
        ap.status = 'denied'; audit(admin.name, 'appeal-denied', ap.username, body.reason || 'Stays banned');
      }
      ap.decidedBy = admin.name; ap.decidedAt = Date.now(); ap.decideReason = String(body.reason || '').slice(0,300); save(MOD_FILE, moderation);
      return sendJson(res, 200, { ok: true, appeal: ap, account: a ? publicAccount(a) : null });
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.keepAliveTimeout = 65000; server.headersTimeout = 66000;
server.on('error', e => console.error('SERVER ERROR', e.code, e.message));
server.listen(PORT, HOST, () => {
  console.log(`CIRCLE ROYALE: http://localhost:${PORT} (host ${HOST}, ${IS_PROD ? 'production' : 'local'}, data ${DATA})`);
  console.log(`Game: http://localhost:${PORT}/game.html   Admin HQ: http://localhost:${PORT}/admin.html`);
  console.log('Second tab = second real player. Same Wi-Fi: http://<this-PC-IP>:' + PORT);
});
