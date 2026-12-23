# CIRCLE ROYALE — Hosting Guide (Version 1.0)

**Status: live on Render free tier** at https://circle-royale.onrender.com.
Version 1.0 updates go live by the GitHub push in LAUNCH-1.0.md.
Free-tier accounts reset on restart — Admin HQ autosave (keep HQ open
as Owner/Admin regularly + download backups) is the persistence plan;
no paid storage.

## What hosting does
Right now the server runs on Marke's PC (`node server.js`,
localhost:3000) — friends can only join on his Wi-Fi, and only while
his PC is on. Hosting puts `server.js` on a computer that's online
24/7 with a public link like `https://circle-royale.onrender.com`.
Then: real accounts from anywhere, real match queue, Admin HQ live,
and **HTTPS unlocks the microphone for every player** (browsers only
allow mic on localhost or https — that's why voice needs hosting).

## Pick a host (honest comparison)

| Host | Cost | Sleeps? | Accounts survive restart? | Catch |
|---|---|---|---|---|
| **Render** (recommended first) | Free tier | Yes — first visit after idle waits ~1 min | **No** on free (disk wipes); paid disk fixes it | Free = test with friends, not forever-accounts |
| **Railway** | Trial credit, then paid (~$5/mo) | No | Yes with a Volume | Needs payment method → **Mom's account/card, her yes first** |
| **Fly.io** | Pay-as-you-go, tiny app ≈ a few $/mo | Can auto-stop | Yes with a Volume (config included) | Needs payment method → Mom; more technical (CLI) |

**Call:** start on **Render free** to prove friends can join from
their houses. When accounts need to be permanent, move to Railway or
Render + persistent disk — that step needs Mom, because payment
accounts must be hers (Marke' is under 18). Never put a card on a
host account without her yes.

## Before ANY host: secrets (5 minutes, do this first)
The test PINs (1111/2222) and key (`change-me-admin-key`) are public
knowledge now — the server **refuses to start in production** with
them. Pick:
- `OWNER_PIN` — Marke's Owner PIN, 4–8 digits, not 1111, not his
  birthday, not reused anywhere
- `ADMIN_PIN` — Admin PIN, 4–8 digits, not 2222
- `BURGER_LOOT_MS` — optional Burger loot window in ms (default 75000)
- `ADMIN_KEY` — 16+ random characters (mash the keyboard)
These go ONLY into the host's Environment settings page. Never into
git, never into chat, never in a screenshot.

## Option A — Render (free, beginner path)
1. Put this folder on GitHub (steps below) — Render deploys from GitHub.
2. render.com → sign up (GitHub login is easiest).
3. **New → Web Service** → connect the `circle-royale` repo.
   Render reads `render.yaml` automatically.
4. **Environment** tab → add `OWNER_PIN`, `ADMIN_PIN`, `ADMIN_KEY`
   (values from the secrets step). `NODE_ENV=production` is already
   in the blueprint.
5. **Create Web Service** → wait for "Live".
6. Open your link: `https://<name>.onrender.com` → launcher.
   `/game.html` = game, `/admin.html` = Admin HQ, `/health` = status.
7. Send the link to a friend. They make an account, press PLAY!,
   you press PLAY! within 30 seconds → same real match, voice works
   (allow mic when Chrome asks).

Free-tier truths: the server sleeps after ~15 min idle (first player
waits ~1 minute for it to wake), and **accounts reset when it
restarts** because the free disk is temporary. Fine for testing;
permanent accounts = persistent disk (paid) + set `DATA_DIR=/var/data`,
or move to Railway.

## Option B — Railway (permanent accounts, needs Mom)
1. railway.com → sign up. Payment method = **Mom's, with her yes**.
2. **New Project → Deploy from GitHub repo** → pick `circle-royale`.
   `railway.json` sets start command + `/health` check.
3. **Variables** tab → `NODE_ENV=production`, `OWNER_PIN`, `ADMIN_PIN`,
   `ADMIN_KEY`.
4. **Volume**: project → New → Volume, mount path `/data`, then add
   variable `DATA_DIR=/data`. This is what makes accounts permanent.
5. **Settings → Networking → Generate Domain** → your public link.

## Option C — Fly.io (cheapest always-on, most technical)
Config is ready (`fly.toml`, volume + HTTPS + health check).
Needs Fly account + payment method (Mom) and their CLI:
`fly launch --no-deploy`, `fly volumes create cr_data --size 1`,
`fly secrets set OWNER_PIN=... ADMIN_PIN=... ADMIN_KEY=...`, `fly deploy`.
Do this one step by step.

## GitHub steps (needed for Render/Railway)
1. github.com → sign up / log in → **New repository** →
   name `circle-royale`, **Private** is fine for Render/Railway.
2. In VS Code open this folder → Source Control icon →
   **Publish to GitHub** (or `git init`, `git add .`,
   `git commit -m "Circle Royale real game"`, push).
3. `.gitignore` already keeps `data/*.json` (accounts!) and `.env`
   OUT of GitHub. Double-check no `accounts.json` is in the repo —
   that file never gets shared.

## After it's live — first-day checklist
- [ ] `/health` shows `"ok":true`
- [ ] Make Marke's real account + a friend account from another house
- [ ] PLAY! both within 30s → same match, nametags, voice both ways
- [ ] Admin HQ login with the NEW Owner PIN; both accounts listed
- [ ] Ban the friend's test account → they can't log in → unban
- [ ] Restart the service on the host → accounts still there?
      (Render free: NO — expected. Railway/Fly with volume: YES.)

## Security checklist
- [ ] New OWNER_PIN / ADMIN_PIN / ADMIN_KEY set on host (server blocks defaults in production)
- [ ] Secrets only in host Environment page — not git/chat/screenshots
- [ ] `data/` (accounts.json, moderation.json) never committed or shared
- [ ] Repo private, or public only after checking no secrets/data inside
- [ ] Payment method is Mom's with her yes; no card without her
- [ ] Back up `data/` before big updates (download from host/volume)
- [ ] Players told: PIN is game-only, never reuse a real password
- [ ] No real Epic/PlayStation/Xbox passwords collected, ever
- [ ] Admin HQ link not posted publicly; PINs not shared with players

## What hosting does NOT fix yet (honest)
Bots still run per-client (real-vs-real is server-checked; bot fights
can differ per screen). Voice is player-to-player WebRTC — works for
duos/squads, big lobbies may need a TURN relay later. One small server
= friends-scale, not thousands of players. All fine for launch-with-friends.
