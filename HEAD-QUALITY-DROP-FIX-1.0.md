# Head + Quality + Drop + Camera/Gun Fix — 2026-12-26 22:22 playtest

Marke' screenshots/video: heads twisted, quality changes blurry/no
effect, Jetcar jump lands in coast water, character tiny/far,
gun floating.

## Root causes (probe-measured, probe-head-quality-drop.js)
- Head: FBX neck/head world deltas unclamped through v5 mirrored
  sync — aim head cocked 27° roll, run/crouch pitched down
  22–27°. Mirror-sign variants tested: current sync formula is
  closest (alt puts idle hands above head); clip deltas are the
  problem, so clamp in character space.
- Quality: lobby changes apply (0.55/0.85/1.0 measured), but
  in-match governors re-cap pixel ratio to 0.37 on Intel,
  preset/select desync reverts picks, saved resScale <1 blurs
  every tier, realloc coalescer defers buffer resize.
- Drop: auto-drop fires at gate exit (coast edge); no-input fall
  from gate edge / Dragon Lake lands water (2/48 route sims).
- Camera/gun: 5.4m at FOV62 focus above head = tiny character;
  gun holder placed from game-bone hand, v5 hand elsewhere.

## Fix (head-quality-drop-fix-layer.js, outermost)
- Head/neck roll/pitch/yaw clamp (neck 40%, head rest) on v5
  rig + game bones + proxy. After: head up y .96–.99 idle/run/
  aim/crouch, face pitch −.10…−.21 (was −.37…−.61).
- Quality floor: manual tier ratio cannot be undercut by
  governors, Auto floor 0.6; Medium/High reset resScale 100%;
  preset/select synced; realloc forced; Applied pill shows
  real canvas resolution. Probe: governor .37 attempt →
  manual High stays 1.0/1100px, Auto stays 0.6, Low 0.55.
- Auto-drop backtracks to last gate-open route point; landing
  guard steers falling player to nearest dry land when
  projected landing is water below 90m.
- Camera pulled to 3.9m (ADS 2.3, fall 6.2), focus 1.7m;
  gun holder snapped to v5 trigger hand every frame.

## Proof / limits
- test-head-quality-drop 12/12, glitch unit 16/16, fbx 385/385.
- Head motion sheet: probe-captures/head-motion-after2.jpg.
- SwiftShader only: FPS/feel/grip on Marke's PC unproven until
  his playtest. Arms still stiff in aim (clip-owned), head now
  upright. Publish: split-game parts to CIRCLEROYALE/circle-royale,
  verify Render /health MD5 byte-exact.
