// v4.9.1 client-logic test: runs the actual v4.9.1 script block from
// public/game.html in a VM with stubbed DOM/WebRTC. Covers ICE queue,
// channel gates, non-party signal rejection, Burger time-based loot
// + combat lock. Real two-device voice still needs a real playtest.
const fs = require('fs'); const path = require('path'); const vm = require('vm');
let pass = 0, fail = 0;
const check = (n, ok, extra) => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (extra ? ' — ' + extra : ''));
  ok ? pass++ : fail++;
};
const html = fs.readFileSync(path.join(__dirname, 'public', 'game.html'), 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const src = blocks.find(b => b.includes('patchV470'));
check('v4.9.1 script block present in game.html', !!src);
check('title stamped Version 1.0', html.includes('<title>CIRCLE ROYALE Version 1.0'));
check('jetcar GLB embedded v5.0.1', html.includes('v5.0.1 HAVEN JETCAR REMAKE') && html.includes('FlameOuter'));
check('jetcar flame axis patch', html.includes('world.bus.userData.flameAxis'));
check('jetcar fallback kept', html.includes('procedural-fallback'));
check('no game-facing KAI word', !/\bKAI\b/.test(
  html.split('\n').filter(l => l.length < 2000).join('\n')));

const intervals = [];
const fetchCalls = [];
class FakePC {
  constructor() { this.signalingState = 'stable'; this.connectionState = 'new';
    this.iceAdded = []; this.localDescription = null; }
  addTrack() {}
  getSenders() { return []; }
  async createOffer() { return { type: 'offer', sdp: 'o' }; }
  async createAnswer() { return { type: 'answer', sdp: 'a' }; }
  async setLocalDescription(d) { this.localDescription = d;
    this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable'; }
  async setRemoteDescription(d) { this.remote = d;
    if (d.type === 'answer') this.signalingState = 'stable'; }
  async addIceCandidate(c) { this.iceAdded.push(c); }
  close() { this.connectionState = 'closed'; }
}
class FakeES {
  constructor(url) { this.url = url; this.handlers = {}; FakeES.last = this; }
  addEventListener(ev, fn) { this.handlers[ev] = fn; }
  dispatch(ev, data) { if (this.handlers[ev]) this.handlers[ev]({ data: JSON.stringify(data) }); }
  close() {}
}
function fakeEl() {
  return { style: {}, children: [], classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {}, addEventListener() {}, appendChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
    textContent: '', innerHTML: '' };
}
const micTrack = { kind: 'audio', enabled: true, stop() {} };
const sandbox = {
  console, performance, setTimeout, clearTimeout, Promise, Date, Math, JSON,
  setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; },
  clearInterval: () => {},
  fetch: (url, opts) => { fetchCalls.push({ url, opts });
    const body = url.includes('/api/events/ticket') ? { ticket: 't1' }
      : url.includes('/api/voice/join') ? { members: ['Zulu'] }
      : { delivered: 1 };
    return Promise.resolve({ status: 200, json: async () => body }); },
  EventSource: FakeES, RTCPeerConnection: FakePC,
  RTCSessionDescription: class { constructor(d) { Object.assign(this, d); } },
  RTCIceCandidate: class { constructor(d) { Object.assign(this, d); } },
  document: { title: '', body: fakeEl(),
    querySelector: () => null, querySelectorAll: () => [],
    getElementById: () => null, createElement: () => fakeEl() },
  navigator: {},
  G: { partyFriends: ['Alpha'], friends: { blocked: [] },
    voice: { mode: 'ptt', channel: 'team', muted: false, vol: .9, micVol: 1 },
    profile: { username: 'Zulu' }, state: 'lobby', match: null },
  playerName: () => 'Zulu',
  ltmActive: k => k === 'burger' && sandbox._burger === true,
  burgerLootActive: () => false, burgerTick29: () => {},
  setupBurgerTown: () => 'setup',
  shootWeapon: () => { sandbox._shots = (sandbox._shots || 0) + 1; },
  throwGrenade: () => {}, swingStrikeTool: () => {}, damage: () => {},
  enableMic: () => {}, disableMic: () => {}, logoutAccount: () => {},
  blockPlayer: () => {}, removeFriend: () => {}, removePartyFriend: () => {},
  inviteFriend: () => true, setVoiceChannel: ch => { sandbox.G.voice.channel = ch; },
  voicePTT: d => { sandbox.pttHeld = d; }, voiceToggleMute: () => {},
  stopTeammateVoice: () => {}, teammateListen: { rec: null },
  toast: () => {}, banner: () => {}, feed: () => {},
  fmtTime: s => s + 's', SFX: { champion() {}, powerup() {} },
  bindLabel: () => 'V', bindCode: () => 'KeyV', audio: () => null,
  micState: 'on', micStream: { getTracks: () => [micTrack],
    getAudioTracks: () => [micTrack] },
  micAnalyser: null, micLevel: 0, pttHeld: false,
  rtc30: { peers: {}, es: null, room: null, active: false },
  rtcTrackState30: () => {}, rtcSignal30: () => {}, rtcDrop30: () => {},
  rtcPeer30: () => null, rtcStart30: () => {}, rtcStop30: () => {},
  __serverSession: { token: 'tok' }, __hasGameServer: true,
  isSecureContext: true,
  matchMedia: () => ({ matches: true }),
  addEventListener: () => {},
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

(async () => {
  const tick = () => new Promise(r => setTimeout(r, 30));
  check('CR_VERSION 4.9.1 block', sandbox.CR_VERSION === '4.9.1');
  check('BURGER_LOOT_MS aligned 75000', sandbox.CR_BURGER_LOOT_MS === 75000);

  // Burger time-based loot (B8) + combat lock (B4)
  sandbox._burger = true;
  sandbox.G.state = 'play';
  sandbox.G.match = { burgerPhase: 'loot', burgerLootEnd: performance.now() + 60000, all: [] };
  check('loot active before deadline', sandbox.burgerLootActive() === true);
  check('combat locked during loot', sandbox.__cr470.combatLocked() === true);
  sandbox.shootWeapon();
  check('shoot blocked during loot', !sandbox._shots);
  sandbox.G.match.burgerLootEnd = performance.now() - 1000;
  check('loot inactive after deadline even before phase flip',
    sandbox.burgerLootActive() === false);
  sandbox.G.match.burgerPhase = 'fight';
  sandbox.shootWeapon();
  check('shoot allowed after loot', sandbox._shots === 1);
  sandbox.G.state = 'bus'; sandbox.G.match.burgerPhase = 'loot';
  sandbox.G.match.burgerLootEnd = 0;
  check('combat locked pre-play (bus)', sandbox.__cr470.combatLocked() === true);
  sandbox.G.state = 'lobby'; sandbox._burger = false; sandbox.G.match = null;

  // Voice: start, SSE ticket used, non-party rejected, ICE queue
  sandbox.__cr470.startVoice();
  await tick();
  check('SSE opened with ticket URL', !!FakeES.last &&
    FakeES.last.url.includes('/api/events?ticket=t1'));
  check('voice join posted', fetchCalls.some(c => c.url === '/api/voice/join'));
  const es = FakeES.last;
  es.dispatch('signal', { from: 'Stranger', kind: 'offer', data: { type: 'offer', sdp: 'x' } });
  await tick();
  check('non-party signal rejected client-side',
    sandbox.__cr470.peers().length === 0);
  sandbox.G.friends.blocked = ['Alpha'];
  es.dispatch('signal', { from: 'Alpha', kind: 'offer', data: { type: 'offer', sdp: 'x' } });
  await tick();
  check('blocked signal rejected client-side',
    sandbox.__cr470.peers().length === 0);
  sandbox.G.friends.blocked = [];
  // ICE before offer -> queued, flushed after remote description
  es.dispatch('voice-join', { from: 'Alpha', room: 'TEAM-Alpha-Zulu' });
  await tick();
  check('peer created on voice-join', sandbox.__cr470.peers().includes('Alpha'));
  const peer = sandbox.__cr470.voice.peers.Alpha;
  es.dispatch('signal', { from: 'Alpha', kind: 'ice', data: { candidate: 'c1' } });
  await tick();
  check('ICE queued before remote description', peer.iceQueue.length === 1 &&
    peer.pc.iceAdded.length === 0);
  es.dispatch('signal', { from: 'Alpha', kind: 'offer', data: { type: 'offer', sdp: 'o' } });
  await tick(); await tick();
  check('ICE flushed after offer', peer.pc.iceAdded.length === 1 &&
    peer.iceQueue.length === 0);
  check('answer signaled back', fetchCalls.some(c => c.url === '/api/signal' &&
    JSON.parse(c.opts.body).kind === 'answer'));

  // Channel OFF gates transmit (V3)
  sandbox.pttHeld = true;
  sandbox.rtcTrackState30();
  check('track enabled: team channel + PTT held', micTrack.enabled === true);
  sandbox.setVoiceChannel('off');
  check('track disabled: channel OFF', micTrack.enabled === false);
  sandbox.setVoiceChannel('proximity');
  check('track disabled: proximity channel (party voice is team)',
    micTrack.enabled === false);
  sandbox.setVoiceChannel('team');
  check('track re-enabled: team channel', micTrack.enabled === true);

  // bye drops peer
  es.dispatch('signal', { from: 'Alpha', kind: 'bye', data: null });
  await tick();
  check('bye drops peer', sandbox.__cr470.peers().length === 0);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
