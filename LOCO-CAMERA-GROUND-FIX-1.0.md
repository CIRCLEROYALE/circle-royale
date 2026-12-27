# Loco/Camera/Ground Fix 1.0
Marke' Dec 26 23:52 videos confirmed: small/far character, top-down camera, gun grip, stiff locomotion, empty flat ground, blurry.
Layer: loco-camera-ground-fix-layer.js (outermost, all 3 HTML copies MD5 63ef62345f0beead4f793779883c48dd)
- Camera 3.0m (ADS 2.0, fall 5.6), pivot 1.58m, pitch clamp [-.62,.72] no top-down, wall ray respected.
- Gun holder at right hand, muzzle axis from right->left hand blended to body forward.
- Locomotion lean/bob over FBX clips (forward+strafe lean, gait bob).
- Near ground scatter ring: ~1100 instanced tufts + 260 patches following player, hash-stable, no water.
- Blurry: resolution floor raised (auto .78, low .72, med .92, high >=1), anisotropy up to 8.
Proof: probe-motion before/after (Dune/Frost run/aim), integrated match captures, tests loco 8/8 rigfix 19/19 head 12/12 fbx 385/385 no-emotes 30 split 10/10.
Honest: SwiftShader only; FPS/feel/grip on Marke's PC unproven. Integrated capture timed out after match-run/jump shots (protocol error on close).
Publish: split parts pushed pairs, manifest last commit 4b652247; Render verify pending at write time.
