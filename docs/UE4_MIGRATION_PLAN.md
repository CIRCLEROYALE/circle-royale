# CIRCLE ROYALE — Unreal Engine 4 Migration Plan

Target: **Unreal Engine 4.27** (last UE4 generation). The HTML build is
the prototype and design reference — systems, tuning numbers, POI layout
and mode rules transfer; code and assets are rebuilt natively. Do not
claim the HTML game "is" the Unreal game at any point.

## Architecture mapping
| HTML system | UE4 home |
|---|---|
| Player movement/sprint/crouch/jump | C++ `ACRCharacter` (CharacterMovementComponent tuned to HTML speeds) |
| Camera/ADS/FOV | C++ camera component + Blueprint tuning |
| Skywing + Jetcar staging | Blueprint actors + C++ state machine |
| Weapons (rarity, recoil, reload) | C++ weapon base + **Data Tables** per weapon/rarity |
| Inventory/hotbar/loot | C++ inventory component + UMG widgets |
| Healing/shield/grenades | C++ consumable items (Data Table driven) |
| Riftwall | C++ `ARiftwall` replicated actor + GameState phase timer |
| Bots | AIController + Behavior Trees + EQS; navigation mesh per POI |
| Horse Race | C++ race GameMode, spline track, checkpoint gates, lap validation server-side |
| Burger City | GameMode variant: synchronized loot phase in GameState, damage gate in GameMode |
| Match rules | GameMode (server) / GameState (replicated) / PlayerState (per-player) |
| Accounts/progression/settings | GameInstance + SaveGame locally; server DB for accounts |
| Menus/HUD/lobby/locker | UMG with one design system (navy/cyan/gold) |
| Input | UE4 Input Mappings (KB/M, Xbox, PS4/PS5 via platform input), remapping UI |
| Audio | Sound Cues + attenuation; separate Music/SFX/Voice/Ambience classes |
| Matchmaking/parties/friends | Online Subsystem + custom backend (existing /api surface as spec) |

## Multiplayer rules (non-negotiable)
- Dedicated authoritative server; clients never submit match results,
  inventory, XP or unlocks — server computes and grants.
- Server-validated hit registration, loot pickup, race lap/checkpoint
  order, Burger loot-phase damage gate, reward idempotency keys.
- Reconnection: PlayerState persists for a grace window; rejoin restores
  position/inventory from server state.
- Anti-cheat + moderation/report pipeline server-side from day one.

## Asset naming convention
`SM_` static mesh, `SK_` skeletal, `T_` texture, `M_`/`MI_` material,
`BP_` blueprint, `WBP_` widget, `DT_` data table, `AN_` animation,
`ABP_` anim blueprint, `SFX_`/`MUS_` audio. Folders mirror systems:
`Characters/ Weapons/ Environment/POIs/<Name>/ UI/ Audio/ Modes/`.

## Phased roadmap
1. **HTML stabilization** (v4.3.0 done; continue bug/perf passes).
2. **Art & gameplay production**: character/weapon/environment style
   targets, animation set list, audio direction — proven in HTML or
   standalone UE test level.
3. **UE foundation**: C++ character/camera/input, replication skeleton,
   one test POI, bots on navmesh.
4. **Island & combat**: Cinderhaven Isle rebuild (iconic POIs: volcano
   settlement, coastal city, research facility, observatory, underground
   complex), weapons/inventory/loot, Riftwall.
5. **Modes**: Solo/Duo/Squad/Custom/Free Roam/Practice, then Horse Race
   (Race Isle, 12 racers, 4 laps) and Burger City (50, synced loot).
6. **Multiplayer**: authoritative servers, matchmaking, parties,
   accounts, progression, voice, reporting/moderation.
7. **Cross-platform polish**: PC presets, controller certification pass,
   mobile (landscape, customizable touch layout, thermal budgets),
   accessibility.
8. **Release QA**: full test matrix per platform/input, load testing,
   anti-cheat review, store compliance.

## Migration checklist (per system)
- [ ] Spec extracted from HTML (numbers, timings, rules) into a doc
- [ ] C++/Blueprint/Data Table implementation
- [ ] Replication + server validation reviewed
- [ ] UMG/HUD parity + controller/touch navigation
- [ ] Automated test (logic) + manual playtest recorded
- [ ] Performance budget checked on Low preset hardware
