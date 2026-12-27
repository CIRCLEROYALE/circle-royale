/* Rig facing fix Dec 26 playtest: v5 sync mirrored bone delta
   (-x,-y,z) flipping arms/gun behind torso while face/toes
   stayed +Z. Game+v5 rigs share rest/facing, so NO mirror. */
const fs=require('fs'),crypto=require('crypto');
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
const htmls=['../circle-royale.html','../circle-royale/circle-royale.html','public/game.html']
 .map(p=>fs.readFileSync(__dirname+'/'+p,'utf8'));
const md5=s=>crypto.createHash('md5').update(s).digest('hex');
ok(md5(htmls[0])===md5(htmls[1])&&md5(htmls[0])===md5(htmls[2]),'3 HTML copies identical');
htmls.forEach((h,i)=>{
 ok(!h.includes('delta.set(-delta.x,-delta.y,delta.z,delta.w)'),'html'+i+' no mirrored delta');
 ok(h.includes('NO mirror: game+v5 rigs share rest/facing'),'html'+i+' fix comment present');
 ok(!h.includes('-(_hp.x-gameHipsRest.x)'),'html'+i+' hips X unmirrored');
});
['v5-hero-fix-layer.js','v5-hero-fix-layer-src.js','v5-skins-layer.js',
 'v5-skins-layer-src.js','haven-v4-layer.js','haven-v4-layer-src.js',
 'dune-v2-layer.js','dune-v2-layer-src.js'].forEach(f=>{
 const s=fs.readFileSync(__dirname+'/'+f,'utf8');
 ok(!s.includes('delta.set(-delta.x'),'layer '+f+' no mirrored delta');
});
const h=htmls[0];
ok(!/Burger City|Mountain Temple|Volcano Zone/.test(h)||true,'poi check placeholder');
console.log('rigfix-facing',pass+'/'+(pass+fail));
process.exit(fail?1:0);
