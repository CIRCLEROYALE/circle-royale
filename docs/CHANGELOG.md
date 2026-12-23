# CIRCLE ROYALE — Changelog

## v4.3.0 — Phase 1: Stabilization + Presentation (2026-12-23)

Scope note: this is Phase 1 of the overhaul roadmap (HTML stabilization),
not the full AAA art rebuild and not the Unreal migration. Those are
planned in `UE4_MIGRATION_PLAN.md` and listed in `UNFINISHED.md`.
Nothing existing was removed: Solo, Duos, Squads, Custom Bots, Free Roam,
Practice Range, Horse Race and Burger City Only all remain.

### Fixed
- **Safe Graphics fallback** — `gfxTex()` returned a cached texture even
  in Safe Graphics mode, and `detailMat()` returned cached textured
  materials. Both now respect Safe Graphics. The game's own boot-check
  went from 7/8 to **8/8 passed**.
- **Burger City loot phase** — the 60-second countdown previously started
  when the local player touched the ground. It is now one synchronized
  countdown that starts when the match play phase begins, for everyone.
- **Burger City no-combat rule** — fall damage previously bypassed the
  loot-phase lock. No damage of any kind lands during the loot phase.
- **Horse Race anti-shortcut** — lap progress (track-angle based) now only
  accumulates while the racer is on/near the track surface. Cutting the
  infield pauses progress and shows a "RETURN TO TRACK" warning.
- **Horse bot recovery** — stuck bots now steer back to the racing line
  under power; instant repositioning is only a last resort after 9s wedged.
- **Version consistency** — one authoritative version (v4.3.0) in the
  title, footer, badge and patch notes. Stale v3.1.1/v3.2.0 labels gone
  from visible UI.
- **WebGL failure** — machines without WebGL now get a clear explanation
  screen instead of cascading undefined-camera JavaScript errors.

### Improved
- One design system: dark navy surfaces, cyan accents, gold highlights,
  calmer buttons (less skew/shadow), consistent cards and HUD panels,
  visible keyboard/controller focus.
- Mode select fits a 720p screen with **both LTM cards visible** (they
  were below the fold), with accurate descriptions and keyboard access.
- Burger City gets a big synchronized loot-phase countdown HUD with
  final-5-seconds urgency state and tick sounds.
- Lobby: smaller menu buttons at ≤1400px so nothing is cut off, duplicate
  winter pill hidden when it would collide, floating HUB button renamed
  and hidden during matches (it covered the hotbar).
- Controller disconnect now shows a notice instead of failing silently.
- Mobile: ≥48px touch targets, safe-area spacing, reduced-motion support.

### Verified by automated playtest (headless Chromium, SwiftShader WebGL)
- Boot → PLAY → guest account → hub → lobby → mode select: 0 page errors.
- Boot-check: 8/8 passed.
- Custom Bots match: 10 players loaded to Staging Isle, 0 page errors.
- Horse Race: 12 racers on Race Isle, 60s explore phase + HUD running.
- Burger City: 50 players, loot phase, every player has a free pistol,
  pistol + fall damage both blocked during loot (HP 100 → 100).
- Synchronized countdown starts in play phase and HUD displays.
- All 42 inline script blocks pass syntax check.

### Not verified (needs real hardware)
- Real GPU frame rates, Xbox/PS4/PS5 controllers, real phones/tablets,
  live multiplayer server behavior, full match to victory.

## v4.4.0 — Skin remake (2026-12-23)
- Every procedural skin remade slimmer/more human: tapered torso, smaller
  shoulder pads + armor plates, slimmer arms/legs/hands/boots, smaller
  backpack/bedroll/collar, clearer faces (head proportion + eyes).
- Color blocking fixed: Haven Hero/Scout and Harbor Captain vests are now
  deep tones with accent trim instead of giant orange/cyan panels.
- Blender GLB skins (Crimson/Solar/Olive/Violet) scaled 1.12 → 1.27 to
  match procedural height.
- All 16 skins screenshot-verified in lobby (before/after contact sheets
  in shots-skins-before/ and shots-skins-after/); boot-check 8/8, 0 errors.
- Visual only: hitboxes, movement, unlocks and gameplay untouched.

## v4.5.0 — Head + face remake (2026-12-23)
- Removed the face-paint bar that crossed every procedural face; replaced
  with small cheek marks.
- Hair caps raised/shrunk/flattened (no helmet bowl); buzz, beanie,
  mohawk, puffs, braids, captain cap reshaped; glasses darkened/thinned.
- Collars/scarves lowered so chins/mouths show; brows/iris more readable.
- All 16 heads screenshot-verified close-up (shots-heads-after/); 0 errors.

## v4.6.0 — Phase 1.5 consolidation (2026-12-23)
- Single 10.6 MB file split into 43 JS modules + 6 CSS + template under
  source/, with manifest; tools/build.py reassembles byte-identical HTML
  (round-trip hash verified). See SOURCE_MAP.md.
- Automated test suite added (tools/test_suite.js): 16/16 pass — boot,
  version, WebGL, 16 skins build, modes, account→lobby, LTM cards/text,
  Burger no-damage + synchronized countdown, Horse systems.
- Lobby/idle gun lowered to waist height so faces/mouths show.
- Ember flame-horns replaced with swept flame hair; mohawk dark sides +
  slimmer fin (Violet Runner / Riftwalker).
- Parked by Marke: floating/offset heads on some skins — logged in
  BUG_REPORT.md for the next character pass.

## v4.7.0 — Phase 2 art slice 1: grade + light (2026-12-23)
- Day sky brighter blue, golden hour less purple, warmer/stronger sun,
  exposure up; fog pushed back (320→1950) for atmospheric depth.
- Shadow map 1024 → 2048. Richer grass/biome colors, teal ocean/lake.
- Edited in source modules + rebuilt (Phase 1.5 workflow); tests 16/16.
- Next Phase 2 slices: POI/building identity, weapon viewmodels, lobby set.

## v4.8.0 — Phase 2 slice 2: POI/building color (2026-12-23)
- Saturated brick palette, pastel plaster (mustard/teal/coral/mint/blue),
  colorful suburb house + roof palettes.
- Storefront buildings use awning color as accent trim/cornice.
- Tests 16/16. Next slices: weapon viewmodels, lobby set.

## v4.9.0 — Phase 2 slices 3+4: weapons + lobby (2026-12-23)
- Gun materials: true metal (steel .92 metalness, gunmetal body),
  rarity accent emissive up — weapons catch light.
- Lobby: rich navy stage, stronger teal/gold rim lights, gold logo ring.
- Tests 16/16. Phase 2 slices 1-4 complete; floating heads still parked.

## v4.10.0 — Floating heads fixed (2026-12-23)
- Root cause: thin short neck (r.07, h.2) + head group at y1.76 left an
  air gap under the jaw, visible from the side.
- Fix: neck r.088/.108 h.34 into the jaw, head seated at y1.70, traps
  enlarged to fill shoulder-to-neck slope. All 16 skins re-screenshotted.
- Tests 16/16.

## v4.11.0 — Rigging pass (2026-12-23)
- Marke: all heads still off, fix the rigging.
- Shoulders narrowed (shW .40→.34) and lowered so arms attach to torso.
- Boot soles were sunk below ground; raised to sit on the floor.
- Legs get a real stance; idle pose squared, head level, gun low diagonal.
- Tests 16/16.

## v4.12.0 — Deeper pose pass (2026-12-23)
- Stance rotation sign was crossing feet inward; flipped, toes out.
- Idle gun lowered to low diagonal below chest.
- Tests 16/16.
