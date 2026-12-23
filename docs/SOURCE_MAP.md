# CIRCLE ROYALE — Source Map (Phase 1.5)

The game still ships as ONE playable HTML file, but it is now built from
organized source modules. Edit modules, rebuild, test, ship.

## Layout
- `source/index.template.html` — page shell + UI markup (35 KB)
- `source/css/00..05-*.css` — styles (00/01 hold embedded font/image data)
- `source/js/00..42-*.js` — game modules in load order
- `source/manifest.json` — module order, sizes, hashes, style tag ids
- `tools/extract_source.py` — split CircleRoyale.html into source/
- `tools/build.py` — reassemble source/ into CircleRoyale.html
  (`--write` to save; prints round-trip hash comparison)
- `tools/test_suite.js` — 16 automated checks, run via `tools/cdp.mjs`
- `tools/cdp.mjs` — headless Chromium playtest harness (SwiftShader WebGL)

## Module guide (load order matters)
| # | Module | Owns |
|---|---|---|
| 00 | webgl-preflight | no-WebGL fallback screen |
| 01 | vendor-three | Three.js bundle (do not edit) |
| 02 | boot-guard | startup checks (boot-check 8/8) |
| 03 | core-world | renderer, island, POIs, characters, skins |
| 04 | game-state | match state, modes, Riftwall |
| 05 | save-migration | old save compatibility |
| 06 | loot-chests | loot tables, chests, drops |
| 07 | entities-combat | bots, damage, weapons fire |
| 08 | input-player | keyboard/mouse/controller/touch, movement |
| 09 | inventory | hotbar, backpack UI |
| 10 | account | sign-in, guest, progression |
| 11 | ui-wiring | menus, lobby, locker, settings |
| 12-19 | v23..poi-expansion | version systems, emotes, POI growth |
| 20-21 | horse-race / race-xp | Horse Race LTM + rewards |
| 22-24 | v30 / voice / presence | Burger City, voice, heartbeat |
| 25-26 | safe-vibe / v32-hub | safety settings, hub |
| 27-32 | v33..video-fix | graphics push, gun hold, mobile, fixes |
| 33-34 | mixamo-anim / perf-map | animation pack, perf governor |
| 35-36 | hard-challenges / rotation | challenge skins + rotation |
| 37-38 | v40-polish / skin-audit | material polish, GLB preload |
| 39 | blender-world-pack | embedded GLB landmarks/props (4.3 MB data) |
| 40-42 | v42/v43/v44 fold-ins | design system, stabilization, proportions |

## Rules
1. Never edit CircleRoyale.html directly anymore — edit source/, build.
2. After any module edit: `python3 tools/build.py --write`, then run
   `node tools/cdp.mjs CircleRoyale.html tools/test_suite.js` (16/16).
3. Load order is behavior. Moving a module is a gameplay change.
4. Fold-in wrappers (40-42) wrap earlier functions; when consolidating
   one into its home module, delete the wrapper in the same change and
   re-run the full suite + mode spot-checks.

## Known parked issue
Floating/offset heads on some skins (Marke, 2026-12-23) — parked by
Marke during Phase 1.5; head/neck anchor audit is next character pass.
