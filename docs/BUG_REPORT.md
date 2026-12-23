# CIRCLE ROYALE — Bug Report (2026-12-23 playtest)

Tested the uploaded v4.2.0 build in headless Chromium **with working
WebGL (SwiftShader)**, so the earlier "could not create WebGL context"
blocker did not reproduce here — the 3D world, lobby, Staging Isle,
Race Isle and Burger City setup all ran with **0 page errors**.
Frame rates in this environment (16–54 FPS) reflect software rendering,
not a real GPU; do not treat them as performance verdicts.

## Critical / High — fixed in v4.3.0
1. **Safe Graphics fallback broken.** Texture/material caches ignored
   Safe Graphics mode. The game's own boot-check failed 1 of 8 checks.
   Fixed; boot-check now 8/8.
2. **Burger City loot timer unsynchronized.** Started on local-player
   ground contact, so players effectively got different loot windows.
   Now one match-wide countdown from play-phase start.
3. **Fall damage bypassed Burger no-combat.** Fixed: no damage at all
   during the loot phase.
4. **Horse Race shortcutting.** Lap progress was pure track-angle, so
   cutting the infield banked progress. Progress now pauses off-track,
   with an on-screen warning.
5. **No-WebGL machines got cascading JS errors** (undefined camera fov,
   forEach/some on undefined, background on unavailable object). Now a
   clear WebGL-unavailable screen. Root cause of those cascades is the
   failed renderer creation; they do not occur when WebGL works.

## Medium — fixed in v4.3.0
6. Version labels disagreed (v3.1.1 footer, v3.2.0 footer text, v4.2.0
   badge/title, plus historical labels in code). Visible UI now v4.3.0.
7. LTM cards were below the fold in mode select at 720p; stale card text
   ("8 racers, 1 lap" in an old code path). Cards now visible + accurate.
8. Floating "v3.2 HUB" button covered the hotbar in matches; lobby menu
   buttons were cut off at 1280×720; top banners collided with FPS pill.
9. Horse bots teleported back to track after 3s stuck. Now natural
   steer-back recovery first; reposition only after 9s.
10. Controller disconnect was silent. Now shows a notice.

## Open — needs real-device / server testing
- **Online systems unverified.** The client calls `/api/register`,
  `/api/login`, `/api/friends/*`, `/api/report`, `/api/signal`,
  `/api/events`, `/api/match/*`, `/api/heartbeat`, `/api/appeal`.
  From a standalone HTML file there is no server, so account security,
  matchmaking with real players, voice signaling, reward validation and
  anti-cheat cannot be confirmed. Client-submitted results must never be
  trusted once the server is live.
- **Controller hardware**: Xbox / PS4 / PS5 DualSense, wired + wireless,
  disconnect/reconnect mid-match, menu navigation end-to-end. Code has
  deadzone, sensitivity, remapping, prompts and vibration; untested on
  physical pads.
- **Mobile hardware**: touch joystick/buttons exist; needs real iPhone/
  Android testing for layout, safe areas, thermals and battery.
- **Full-match QA**: complete Solo/Duo/Squad matches to victory, Riftwall
  phases, revive/spectate, Horse Race full 4 laps, Burger City full
  match. Automated tests covered setup/phases, not full completions.
- **Performance on real GPUs**: loading a 50-player Burger match and
  100-player lobby is heavy in software rendering; measure on target PCs
  and phones with the High/Medium/Low presets.
- **Architecture**: ~10.6 MB single HTML file, 42 script blocks, layered
  version fold-ins wrapping earlier functions. Works, but every future
  change risks wrapper-order bugs. Consolidation is Phase 1.5 work.
- **Art**: characters/environment are stylized low-poly, not the
  cinematic stylized-realism target. That is an asset-production phase
  (and ultimately the Unreal rebuild), not a code patch.

## Known visual issue — floating heads (Marke, 2026-12-23)
Some skins' heads sit above / offset from the neck instead of attaching
to the body. Marke flagged it and chose to park it while Phase 1.5
consolidation runs; fix in the next character pass (head/neck anchor
audit per skin, screenshot-verified).
