# CIRCLE ROYALE — Version 1.0 👑

Our first game. 100-player battle royale: Solo/Duos/Squads/Custom/Free
Roam/Practice, Horse Race + Burger City Only LTMs, real accounts,
friends, party voice, Admin HQ. Everything earned by playing — no shop,
no payments. Live: https://circle-royale.onrender.com (Version 1.0 goes
live after the GitHub push in LAUNCH-1.0.md; verify the Version 1.0
stamp on screen and `"version":"1.0"` at /health).

History below keeps its old version numbers.

---
## Earlier: v4.7.0 — REAL GAME, Step 2

## v4.7.0 changes
- **Voice connects either order:** explicit server voice-room join/leave;
  staggered mic enable converges via voice-join events + re-offer +
  delivered-count retry. Signaling and SSE are authenticated (SSE uses a
  short single-use ticket), `from` is server-derived, party/friend +
  not-blocked is enforced on server and client, kind allowlist, size cap
  and rate limit on signals. Channel OFF/proximity gates transmit and
  hear; block/remove/party-leave/logout drop peers and stop the mic.
  ICE candidate queue, ICE restart/recreate with backoff + bye, mic gain
  node, enable-mic race guard, touch HOLD TO TALK, honest privacy note
  in VOICE CHAT (peer-to-peer, server never records, peers see your IP,
  browser speech service may process Teammate listening online).
- **Burger City Only synced:** one shared server loot deadline
  (`burgerLootEndsAt`, `BURGER_LOOT_MS` env, default 75000) with
  `serverNow` offset sync, polled through the whole match. Shooting,
  reviving and reported hp changes are locked pre-play and during loot,
  on client and server. Guest/offline keeps a landing clock.
- **Free-tier persistence:** HQ auto-save is identity-checked (never
  overwrites if any saved username is missing) with two rotating
  browser slots; auto-restore triggers when any saved username is
  missing and merges field-by-field (stats max, friends/history union,
  ban in either copy, resolved report wins, audit newest 500). Empty
  full-replace imports are refused without `confirmWipe`; corrupt data
  files are quarantined with `.bak` rotation + fsync; autosave exports
  no longer flood the audit log. This is still NOT permanent storage:
  download backup files regularly. Permanent storage needs a paid disk
  / Mom-approved hosting change — none added.
- Env: `ADMIN_PIN`, optional `BURGER_LOOT_MS`.

## What "real" means now
The HTML game alone can't do real multiplayer/voice/accounts — each player's
browser is its own world. This folder adds the missing piece: **`server.js`**,
a program both PCs connect to. Now these are REAL (not simulated):
- Real accounts (username + hashed PIN) saved on the server
- Real online presence / lobby list
- Real party room codes + ready-up
- Real chat between players
- Real voice chat signaling (WebRTC player-to-player, hold V)
- Real Admin HQ (`/admin.html`): accounts/reports/appeals pop up
  **automatically** from the server — no sync codes, no test mode

Honest steps:
- **Step 1:** real accounts/lobby/party/chat/voice/HQ + full game served
- **Step 2 (this):** REAL MATCH SYNC — server queue, 30-second bot-fill
  to 100, Staging Isle + Haven Jetcar timing/route synced, real players
  replace bot slots (nametags + health bars), position/animation
  broadcast, server-validated shooting hits, health/knocked/revive/
  elims, server circle phases + storm damage, shared loot seed
- **Step 3 (PREPARED, not published):** hosting pack ready — see **HOSTING.md**
  (Render/Railway/Fly configs, secrets via env, /health check). Goes live
  only when Marke' says "publish it".

Honest Step 2 limits: bots still run on each player's PC (they fill the
slots real players didn't take, so bot fights can differ per screen);
real-vs-real is server-validated. Movement is client-reported with
server speed/bounds checks (basic anti-cheat, not full simulation).
Loot placement uses the shared seed for its seeded part.

## Step by step (Marke')
1. **Install Node.js** (free): nodejs.org → LTS version → install.
   Check it worked: open terminal, type `node --version`
2. **Unzip** `circle-royale-real.zip` → e.g. `Documents\CircleRoyaleReal`
3. **Open the folder** in Visual Studio Code (**File → Open Folder**).
   Visual Studio 2019 can open it too, but VS Code is made for JavaScript.
   Do NOT press the green Play button — that's for C#.
4. **Start the server:** Terminal → New Terminal, type:
   ```
   node server.js
   ```
   (No `npm install` — zero dependencies on purpose.)
5. **Play:** open **http://localhost:3000** in Chrome.
   Create your account (username + PIN) → you're in the real lobby.
   Click **PLAY CIRCLE ROYALE** for the full game (`/game.html`).
   In the game lobby press **PLAY!** — you join the REAL queue.
   The counter shows real players; after **30 seconds** bots fill the
   rest to 100 ("Filling match with bots..."), then Staging Isle,
   Haven Jetcar, and the match — real players are in there with you.
6. **Second real player (test):** open http://localhost:3000 in a second
   tab (or second PC on Wi-Fi, step 7), create a second account, open
   the game, and press **PLAY!** in BOTH tabs within 30 seconds — you
   land in the SAME match. On Staging Isle you'll see each other move
   with real nametags; drop together, shoot each other (server checks
   the hit), watch the same circle. Chat/party/voice (Enable voice,
   hold V) work from the launcher. Two tabs on one PC share one
   mic/speakers and one keyboard — a second PC is the real test.
7. **Friend on same Wi-Fi:** run `ipconfig`, find IPv4 (like 192.168.1.50).
   Friend opens `http://192.168.1.50:3000`. Allow Node through Windows
   Firewall (Private networks) if asked. Mic on plain http only works on
   localhost — full voice for everyone comes with HTTPS hosting (Step 3).
8. **Admin HQ:** open **http://localhost:3000/admin.html**
   - Marke': role **Owner**, PIN `1111`
   - Teammate: role **Admin**, PIN `2222`
   - Admin key: `change-me-admin-key`
   Accounts/reports/appeals appear automatically. Ban/unban/warn, confirm or
   dismiss reports, discuss appeals, approve = unban + Second Chance Wings
   gift + 500 XP, deny = stays banned. Everything audit-logged.
9. **Change the secrets before hosting** (PowerShell):
   ```
   $env:OWNER_PIN="yourpin"; $env:ADMIN_PIN="teammatepin"; $env:ADMIN_KEY="long-secret"; node server.js
   ```

## Hosting (Step 3 prep)
See **HOSTING.md** — beginner click-by-click for Render (free),
Railway/Fly (permanent accounts, Mom's payment method with her yes),
secrets checklist, GitHub steps. Configs included: `render.yaml`,
`railway.json`, `fly.toml`, `.env.example`. Production mode refuses
the test PINs/key; hosts ping `/health`.

## Files
- `server.js` — the real server (accounts, presence, party, chat, voice
  signaling, reports/appeals/audit, Admin API)
- `public/index.html` — launcher (login, lobby, party, chat, voice, PLAY)
- `public/game.html` — the full CIRCLE ROYALE Version 1.0 game (single file — 3D engine built in, no assets folder needed; it also opens on its own from Downloads/Desktop/inside the zip), served by the server
- `public/admin.html` — real Admin HQ
- `data/` — server database JSON (accounts + moderation), auto-created.
  Back this folder up; never share it (it has hashed PINs).
- `test.js` + `test-match.js` — automated tests: `npm test`
  (Step 1: two clients + admin; Step 2: two clients in one real match —
  queue/bot-fill/staging/Jetcar/positions/shooting/storm/knocked/revive)

## Rules that stay
No payments/item shop/season pass/ranked. No collecting real
Epic/PlayStation/Xbox passwords — platform login stays simulated until
official developer programs. Don't reuse a real password as your PIN.


## Update: real friends + Admin HQ profiles
Friends ADD searches real server accounts only (no bot directory). Teammate appears in search as an Admin teammate and is added only by request — never auto-added. Admin HQ: click any account for profile (level/XP/wins/elims/online/last login/friends/history/reports/appeals), report evidence, and Live Matches tab.

## Update: staff accounts + live-match freshness + Horse Race fix
Admin HQ Staff tab (Owner only): create a Manager or Employee with their
email, copy the one-time message (email + `CR-XXXX-XXXX` code) and send it
to them. They sign in at `/admin.html` with email + code — no admin key.
Manager: view, warn, resolve reports, report/appeal notes. No bans, no
appeal decisions, no staff creation. Employee: view + report/appeal notes
only. Owner can disable (kills their session instantly), reset code (old
code dies), or delete staff. Every staff action is audit-logged. Staff
records live in `data/staff.json` (codes stored hashed, shown once).

Live Matches: the game heartbeats every 2.5s, leaving/closing removes you
from HQ instantly, and anything with no heartbeat for ~10s is pruned.
HQ auto-refreshes every 3s.

Horse Race: fixed the setup crash (`h.group`/`e.group` on objects that use
`h.g`/`e.char.group`) and the old 8-racer AI overriding bot steering, plus
bot stuck-rescue back onto the track.

## Admin HQ is private/separate
HQ is NOT linked anywhere in the game, sign-in, or launcher. Only people
Marke'/Admin send the direct `/admin.html` link to can reach it: staff sign
in with email + code, Owner/Admin with PIN + admin key. Page is noindex
(meta + X-Robots-Tag + robots.txt) and never posted publicly.

## v3.0.3 — spectate/animation/controller/horses + standalone Admin HQ

- Spectate can only target player entities (teammates/bots/real
  players) — never horses or practice targets. Animation, bot
  simulation, culling and nameplates now follow the spectate target,
  not your dead body, so spectated riders animate instead of freezing.
- Controller (PS/Xbox) + PC audit: menus/matchmaking/loading, match,
  Horse Race (ping button = back on track), Burger LTM, spectate
  (L1/R1 or D-pad switch, sticks orbit, Square/X report,
  Triangle/Y play again, Circle/B lobby).
- Horses rebuilt: tapered body/neck/head, eyes/nostrils/ears, blaze +
  socks, flowing mane/tail, two-segment legs with knees/fetlocks/
  hooves, saddle/pommel/cantle/stirrups/girth/saddlebags, bridle +
  reins; walk/trot/gallop gaits, idle graze/ear flicks; hoofbeats,
  neigh on mount, snorts, hurt whinny (all spatial).
- **Admin HQ as a standalone HTML file:** `circle-royale-admin-hq.html`
  (also delivered separately as `circle-royale-admin-hq.html`).
  Open it from Downloads/Desktop — no GitHub needed for the HQ file.
  Enter the server URL (default https://circle-royale.onrender.com),
  then Owner/Admin PIN + admin key, or staff email + code. The server
  `/admin.html` copy still works too. Push the updated `server.js`
  once (CORS for the standalone file) with the usual GitHub upload.
