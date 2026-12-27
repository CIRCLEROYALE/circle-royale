/* Head clamp + quality authority + drop water guard. */
const fs=require('fs');
const html=fs.readFileSync(__dirname+'/public/game.html','utf8');
const layer=fs.readFileSync(__dirname+'/head-quality-drop-fix-layer.js','utf8');
let pass=0,fail=0;
function ok(c,m){if(c){pass++}else{fail++;console.log('FAIL',m)}}
ok(html.includes(layer),'layer injected verbatim into game.html');
ok(html.indexOf('__crHeadQualityDrop')>html.indexOf('__crGlitchFix'),
 'fix layer is after glitch-fix (outermost)');
ok(/HEAD_LIMITS=\{roll:\.21/.test(layer),'head roll clamp present');
ok(layer.includes('clampHeadPose'),'head clamp wired');
ok(layer.includes('floorRatio'),'quality floor present');
ok(/return \.6; \/\* Auto/.test(layer),'auto floor 0.6, never 0.37 blur');
ok(layer.includes('G.resScale=1'),'manual medium/high resets resScale');
ok(layer.includes('syncVideoPreset'),'preset/select sync');
ok(layer.includes('forceRealloc'),'buffer realloc forced');
ok(layer.includes('lastGateOpenPoint'),'auto-drop backtrack');
ok(layer.includes('nearestDryLand')&&layer.includes('waterGuard'),
 'water landing guard');
ok(!/emote|dance/i.test(layer),'no emotes re-added');
console.log(`test-head-quality-drop: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
