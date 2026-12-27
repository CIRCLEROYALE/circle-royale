# CIRCLE ROYALE — Rig Facing Fix (Dec 26, 2026 playtest)

Marke' screenshot 225954 (Free Roam, Frost Scout): faceless head,
gun in chest pointing at camera. Prior head-clamp fix failed.

## Root cause (probe-measured, known-axis cameras, group yaw 0)
Face/toes/chest front already faced game forward +Z (idle front
cam shows face, back cam shows backpack). The v5 skin sync
mirrored every bone delta: `delta.set(-x,-y,z,w)` — a front/back
reflection. Game-skeleton hands in aim sat forward (L z +0.594,
R z +0.166); after mirrored sync v5 hands sat behind the torso
(L z -0.631, R z -0.246), and the gun holder snapped to that
rear hand, so from the behind-player camera arms+gun appeared
on his back/chest. Game and v5 rigs share rest pose and facing
(both glTF -Z, rotY PI to game +Z), so no mirror is correct.
Prior mirror-variant probe was invalid: all variant captures
were byte-identical files.

## Fix
Removed the mirror delta and un-mirrored hips X translation in
the embedded v5-hero-fix sync (all 3 HTML copies) and in layer
sources v5-hero-fix / v5-skins / haven-v4 / dune-v2 (+src).
No POI/emote/swim/axe/building/shop changes; bots free-4,
same animations.

## Proof (headless SwiftShader, captures viewed)
- rigfix-captures-before/ + rigfix-captures-after/: Dune/Haven/
  Frost x idle/run/aim x frontZ/backZ/sideX sheets + probe.json.
  After: aim hands L z +0.62..0.65, R z +0.27..0.31, gun box
  fully +Z; run hands z +0.59..0.70; back view = backpack +
  back of head, gun forward away from camera.
- rigfix-captures-after/motion/: 6-frame run/aim strips,
  hands stay +Z every frame.
- Tests: rigfix-facing 19/19, head-quality 12/12, v5-hero-fix
  261, fbx-clips 385/385, no-emotes 30, split-game 10/10.
- Publish: split-game parts (19) to CIRCLEROYALE/circle-royale,
  verify Render /health MD5 byte-exact vs local
  b57cd1f79e14acb26bfd62bdc29e3f0f.
- Unproven until Marke' PC: feel/FPS/grip exactness on Intel.
