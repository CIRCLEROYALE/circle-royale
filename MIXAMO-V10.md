# CIRCLE ROYALE Version 1.0 — Mixamo pack 2

Marke' FBXs integrated (23 files): Toss_Grenade, Grenade_Throw,
Throw_Grenade, Throw, Crouch_Idle, Standing_Jump, Standing_Idle,
Picking_Up_Object, Pistol_Kneeling_Idle, Pistol/Rifle Kneel_To_Stand,
Pistol/Rifle Stand_To_Kneel, Kneeling, Drinking, Reloading, Reload,
Reload (1), Reload (2), Getting_Up, Falling_Down, Dying, Crawling.

Method: Blender extraction into the existing clip space (hips pos +
hips/chest/head basis quats + 10 limb segment directions, 15fps,
int8-quantized, stride 45), validated against the existing Jumping
clip (mean byte diff 2.1). Shared 22-bone mixamorig skeleton, so all
10 skins + player + bots use them. LOD-safe: same sampled clip path,
bot animation-rate LOD unchanged. No swimming (water = slow wading).

Wiring: grenade throw (standing Throw / aiming Grenade_Throw /
crouch Throw_Grenade; Toss_Grenade embedded alt), crouch idle,
standing idle/jump (no-gun), pickup, revive stand→kneel→kneel idle→
stand (pistol/rifle variants), shield drinking, heal kneeling,
reload by weapon (rifle/shotgun/pistol/kneel, progress-scaled),
knocked falling-down → crawling / dying idle, getting up after
revive, bleed-out dying + back-hit falling-down death variants.
RigSpec: channel/reload Mixamo arms are not overwritten by IK
(__mxChannelClip/__mxReloadClip); gun slung/resting accordingly.

Tests: 54 inline scripts node --check clean; npm test 283 passed
(84+29+17+48+27+23+13+10+32 mixamo-v10), 0 failed.

Pack 3 integrated: Male Injured (idle/hurting/stumble/walk/run/back/turns
at HP<55, hurting<35, stumble<18) + Pro Melee Axe (horizontal/downward/
backhand/360 swings combo, jump attack, axe idle/walk/run carry).
Strike Tool replaced by original Blender Axe (GLB embedded, procedural
fallback), HUD renamed Axe. Mixamo has no Horse Riding clip — horse
riding stays procedural, do not ask again. No swimming clip.
Honest limit: in-game look/timing unproven until Marke' PC/phone
video; live link updates after GitHub push of the zip contents.
