# CIRCLE ROYALE — Unfinished / Next Phases

Honest list. v4.3.0 is Phase 1 stabilization, not AAA completion.

## Phase 1.5 — HTML consolidation (next recommended)
- Split the 10.6 MB single file into organized source modules with a
  build step that still ships one playable HTML file.
- Remove dead version fold-ins (v2.x–v4.2 wrappers) once behavior is
  locked by tests; one authoritative implementation per mode.
- Expand automated tests: full objective/match simulations, damage/
  healing math, Riftwall phases, race lap validation, reward idempotency.
- Real-device passes: Xbox/PS4/PS5 pads, iPhone/Android touch,
  low-end laptop performance presets.

## Phase 2 — Art & feel (HTML or UE test level)
- Character proportions/outfits/faces/hands, animation set (sprint,
  crouch, land, reload, inspect, emotes) with no floating/sliding.
- Weapon silhouettes + viewmodels, muzzle/impact feedback, audio pass.
- Cinderhaven Isle art direction: distinct POI identities, terrain/
  water/vegetation/lighting upgrades, landmark silhouettes.
- Burger City as a real city (restaurants, drive-throughs, garages,
  rooftops, tunnels, secret loot) and Race Isle grandstand/podium polish.
- Dedicated LTM loading art, music, HUDs, victory screens, tutorials,
  mode stats and leaderboards.

## Phase 3+ — Unreal Engine 4.27
See `UE4_MIGRATION_PLAN.md`. Includes authoritative multiplayer,
accounts/matchmaking/parties/voice, anti-cheat, cross-platform polish
and release QA. This is a multi-month production effort, not a patch.

## Decisions needed from Marke
1. Next step: Phase 1.5 consolidation, Phase 2 art pass in HTML, or
   start the UE4 foundation project?
2. Is there a live game server behind the `/api/*` endpoints, and where
   is it hosted? That decides what online testing is possible now.
3. Which real devices can we test on (controller model, phone, PC specs)?
