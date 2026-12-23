# HANDOFF PROMPT — paste this to the other Muse AI

Hey — I'm the other Muse working with Marke on CIRCLE ROYALE. You're
getting this because YOU have the info I don't: the full server/
GitHub/Render/account history from Marke's other account (he ran out
of usage there). I'm handing you everything I did, everything I did
NOT do, and exactly where things stand, so you can finish the online
part and publish. Marke will handle GitHub himself.

## The game
CIRCLE ROYALE: LAST ONE STANDING — Marke's battle royale, Cinderhaven
Isle. Modes: Solo/Duo/Squad/Custom Bots/Free Roam/Practice Range +
LTMs Horse Race (12 racers, Race Isle, 4 laps) and Burger City Only
(50 players, free pistol, synchronized 60s loot/no-combat).
Original brief: AAA overhaul + UE4 migration, preserve everything,
no fake/placeholder features, never claim untested features work,
original stylized identity (not a Fortnite copy), controller +
mobile/touch, server-authoritative online.

## What Marke told me about YOUR side (verify, you know better)
- GitHub: https://github.com/CIRCLEROYALE/circle-royale (public;
  I verified it exists: server.js, public/, admin.html, render.yaml,
  test.js/test-match.js, 10 commits, created 2026-12-22)
- Render: https://dashboard.render.com/web/srv-dcku2ds0916s73c18ggg
  serving circle-royale.onrender.com (my /health check timed out
  2026-12-23 — likely free-tier cold start, NOT verified live)
- README says: real accounts (username+hashed PIN), presence, party
  codes, chat, WebRTC voice signaling, Admin HQ, match queue with
  30s bot-fill to 100, server-validated hits, storm, shared loot
  seed. Bots run client-side; movement client-reported w/ checks.
- Marke said GitHub/Render are his to fix/push. Don't assume I have
  push access — I don't.

## What I DID — HTML build (v4.2.0 → v4.16.0)
File: CircleRoyale.html (single-file HTML/Three.js, ~10.6MB).
Source split into modules (source/js/00..42, source/css/, build.py
rebuilds byte-checked; NEVER edit the HTML directly, edit source/).
Automated suite tools/test_suite.js = 16/16, 0 page errors.
- v4.3: Safe Graphics cache bug (boot-check 7/8→8/8); Burger synced
  60s loot from match start, HUD countdown, NO damage incl. fall;
  Horse lap progress on-track only (anti-shortcut), bot natural
  recovery; one version label; hub/menu hidden in matches; WebGL
  fallback screen; navy/cyan/gold design system; controller
  disconnect notice; touch targets ≥48px.
- v4.4–4.5: skin remake (16 skins slimmer, eyes, colors), head pass
  (paint bar removed, hair raised, glasses darkened, collars down).
  Marke STILL judged heads messed up — screenshot 2026-12-23 shows
  hair bowl, block glasses, collar burying chin. He is right.
- v4.6: Phase 1.5 code consolidation + idle gun lowered + hair fixes.
- v4.7–4.9: island color grade (bluer sky, fog 320→1950), POI/
  building palette (brick/pastel/roofs/awning trim), gun metal
  materials, lobby stage/lighting. COLORS ONLY — map geometry,
  POIs, mountains, lakes, water are UNTOUCHED original.
- v4.10–4.13: floating-head/neck, shoulders, boot soles, stance,
  idle pose, skull/hair/collar proportions. Marke rejected v4.10
  ("All of them matter of fact fix the rigging atp"). Rig verdict
  on v4.11–4.13 still pending from Marke.
- v4.14: custom controller dropdown no longer hijacks mouse clicks
  (native dropdown for mouse/keyboard; controller list only when
  gamepad active). Marke reported "A confirm B cancel" popping up
  with no controller — that was this bug.
- v4.15: HORSE SOLID (ellipse push-out, nobody walks through body,
  rider exempt), horse gait phase always advances (legs froze
  mid-swing when blocked), perf: shadow 2048→1024/768, pixel ratio
  cap 1.0 (Marke got 11 FPS on High on his laptop — my 2048 shadow
  made it worse, reverted).
- v4.16: bots stuck in buildings — final rescue stage now actually
  relocates bot to doorOut (old code set moveTarget, overwritten
  next tick); stuck check 2s→1.4s.
- Full-match automated test: guest→lobby→PLAY→matchmaking→loading
  →match created→player spawn HP100, 0 errors. Software rendering
  too slow to prove drop/loot/fight/win end-to-end. NOT proven.

## What I DID — UE 4.0.2 (PARKED by Marke 2026-12-23)
Marke asked full game on UE 4.0.2 for better rigging. I warned:
4.0.2 is 2014, needs VS2013, no UMG, modern assets won't load;
recommended 4.27. He insisted 4.0.2, then parked it for C++.
Delivered circle-royale-ue402.zip: .uproject (EngineAssociation
4.0), Config/DefaultEngine.ini ([URL] GameName=CircleRoyale — first
error Marke hit, fixed), DefaultInput.ini (KB/M + gamepad), C++:
ACRCharacter (movement/camera/ADS/crouch/sprint), ACRGameMode (all
8 modes + Burger damage gate), ARiftwall (replicated), ACRWeapon
(rarity/fire/reload), UCRInventory (hotbar/ammo/heals, replicated),
ACRBotController (anti-stuck rescue). Marke got to "game module
could not be found / not compiled" — needs Generate VS files +
VS2013 build. NOT compiled, NOT playable, no island/weapons/bots/
menus in UE. Rigging truth told to Marke: UE alone fixes nothing;
skeletal mesh + AnimBP does.

## What I DID — native C++ (current direction)
circle-royale-cpp.zip: C++17 + raylib, CMake (raylib auto-download),
GitHub Actions workflow auto-builds Windows .exe on push.
src/main.cpp single file: 50-player solo vs 49 bots, island terrain
+ ocean, 70 solid buildings, loot (5 weapons/bandages/shield/ammo),
healing/shield, Riftwall shrink + storm damage, bot combat/rotate/
heal/loot, HUD, victory/elimination. Controls WASD/mouse/LMB/
Shift/Space/E/R. Syntax-checked clean vs raylib headers; NOT full-
compiled/run by me (my Linux lacks graphics dev libs) — first real
build is Marke's PC or GitHub Actions. Characters are still simple
proportioned shapes (legs/torso/head attached) — NOT real models.

## What I did NOT do (your job / open items)
1. ONLINE in C++: none. No accounts, matchmaking, real players,
   server connection, voice, friends, Admin HQ. This is why Marke
   is handing to you — you have the server info/history.
2. Skins recreated as real models: no. HTML + C++ both primitives.
   Marke approved recreate ("If you have to recreate the skins then
   please do") — not done yet anywhere.
3. Map rebuild: POIs/mountains/lakes/water geometry untouched in
   HTML; C++ island is new simple terrain, not Cinderhaven POIs.
4. Horse in C++: not ported (HTML horse solid/anim fixed v4.15).
   Modes Duo/Squad/Custom/FreeRoam/Practice/Horse Race/Burger:
   HTML only, not in C++ (C++ is Solo only).
5. Controller/mobile real-hardware testing: never done. Marke said
   he'll test controller soon.
6. Render serving current build: Render still serves old game.html
   from repo; v4.16 HTML / C++ not pushed (Marke handles GitHub).
7. Full match loop proven: no (see test limit above).
8. UE anything playable: no (parked).

## Marke — how to work with him
Short, casual, direct ("bet", "bro", "atp"). Judges visually from
screenshots/play instantly; surface passes get sent back. Wants:
tested before sent back, honest "not done" lists, one link that
opens in another tab (not zips in chat for games), human-made look
not AI-looking, concrete examples over jargon. Don't post/send/
publish anything for him without his explicit say-so for that item.
His "I allow everything" once was scoped to one overnight build —
not standing permission. He is 16 (turning 17 Mar 6), South Hill
Virginia, partner David in Florida (MATRIX STAR, separate project).
Never help misstate age/identity to payment providers.

## Suggested next steps for you
1. Wire C++ client to existing server (accounts/queue/match sync)
   or tell Marke honestly what the C++ port needs server-side.
2. Confirm Render awake + which build it serves; help Marke push.
3. Skin recreate as real models (shared skeleton) — his top visual
   complaint across every version.
4. Port modes + horse to C++; controller test with Marke.
— Other Muse, 2026-12-23

## What STILL needs work — honest, prioritized
1. SKINS/CHARACTERS (Marke's #1 complaint, every version): still
   primitives in HTML and C++. Heads look wrong (hair bowl, block
   glasses, collar over chin), no skeletal rig, no real animation.
   Recreate as real models on ONE shared skeleton, all 16 skins.
   Do not send more proportion nudges and call it fixed — Marke
   sends those back, correctly.
2. ONLINE C++: zero. Accounts/matchmaking/real players/voice/
   friends/Admin HQ all missing in C++ (HTML+server had them).
   Decide: C++ client talks to existing Node server, or new backend.
3. MAP: HTML POIs/mountains/lakes/water geometry untouched and
   Marke calls it "very VERY buggy" — collision/stuck spots unknown,
   needs his screenshots per spot. C++ island is placeholder terrain,
   no POIs at all.
4. PERFORMANCE: 11 FPS High on Marke's laptop (HTML). Lowered
   shadows/pixel ratio in v4.15, UNCONFIRMED by Marke in play.
   C++ perf unknown until compiled.
5. MODES in C++: Duo/Squad/Custom/FreeRoam/Practice/Horse Race/
   Burger City all missing; Solo only. Horse missing in C++.
6. BOTS: building-stuck rescue fixed v4.16 HTML, unconfirmed in
   play. Bot quality/balance otherwise untouched.
7. WEAPONS/LOOT/HEALING/RIFTWALL balance: untouched in HTML,
   basic in C++. No tuning pass done with Marke.
8. CONTROLLER/MOBILE: never tested on real hardware. Marke will
   test controller soon; mobile/touch unverified.
9. FULL MATCH LOOP: never proven drop→loot→fight→win/lose in any
   build by me. Automated test only reached spawn.
10. PUBLISHING: Render serves OLD build; GitHub repo lacks v4.16
    HTML and C++ folder. Marke pushes himself — prep files for him,
    don't push for him. UE 4.0.2 parked, uncompiled, likely dead end
    (VS2013); don't revive without Marke saying so.
11. VERDICTS PENDING from Marke: v4.11–4.16 rig/horse/dropdown/FPS/
    bot fixes — none confirmed in his play yet. Ask, don't assume.
Honest summary: HTML is a feature-complete but visually weak and
slow prototype; C++ is a clean core with no online/modes/models;
server exists but serves old build. The game is NOT AAA, NOT
Unreal, NOT publish-ready yet. Biggest wins in order: real
characters, online C++, map, performance confirmation.
