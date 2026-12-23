# CIRCLE ROYALE v4.9.1 — deep pass (balance/anti-cheat/HQ/TURN/keyboard/touch/map/faces/animations)

Three read-only audits found real gaps in v4.9.0; fixed:
- Touch grenade crashed (throwGrenade() no args) → real inventory throw path; touch Strike fired gun → real equip/swing; portrait positions clear of joystick/heal; hidden spectating.
- Controller keyboard had no trap (D-pad/A/B also drove menu, B discarded entry, opening typed "1") → trapped in pollGamepad, held-button snapshot, active pad, space/case/PIN-digit/textarea, caret editing, portrait flex keys, disconnect closes.
- Map pinch transformed label overlay only + double-fired old handlers → pinch drives mapView.dist (island+labels together), capture-phase, pointer capture.
- Fabric texture was dead code (no UVs) → generated UVs + bumpMap on GLB skins; face LOD dots + castShadow fixed.
- Channel double-bend removed; chest/execute no longer heal pose; grenade throw swing animation.
- Server: match status/SSE wallhack closed (auth+membership), speed-hop exploit closed, state-by-phase trust, solo partyCode spoof + team cap, shield/heal sync up rate-capped, hp0 knocked, pump 9x8 pellets + rarity bound + 1.9 headshot (client balance), fire-rate .92, origin 3.5m, Horse Race combat lock, direct ban kicks session + authUser banned check, Manager false-report ban capped, Owner protection in report resolve, appeal 24h cooldown + audit, TURN turnConfigured truthful + scheme check, client ICE fetch on token change.
- HQ: staff inputs + one-time code survive 3s refresh, apostrophe usernames (Marke') buttons fixed, login checks server (autosave ready), version stamps unified.
- Water: slow wading x0.45, no swimming (confirmed).

Tests: npm test full suite incl. new test-v491.js (23 checks).
Honest limits: real controller/phone/FPS/two-device voice = Marke device verdict; client still simulates bots/loot locally (server match endpoints exist + hardened, full server-authoritative replication future); TURN needs env creds from a provider Marke/Mom chooses (STUN fallback works); permanent storage paid disk via Mom; live link old build until GitHub push.
Mixamo clips needed from Marke (FBX Binary, Without Skin, 30 FPS, In Place): Crawling, Lying/injured idle, Falling flat, Getting up, Horse Riding, Rifle Reload (+Pistol Reload), Drinking, Kneeling, Picking Up, Melee Attack/Axe Chop, Throwing Object. No swimming clip.
