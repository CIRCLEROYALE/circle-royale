/* Version 1.0 PC fix checks (Marke PC videos Dec 23 22:23) */
const fs=require("fs"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"public","game.html"),"utf8");
let pass=0,fail=0;
function ok(name,cond){if(cond){pass++;console.log("ok -",name)}
 else{fail++;console.log("FAIL -",name)}}
ok("pc-fix layer present",html.includes("__crPcFix"));
ok("integrated GPU detect",/INTEGRATED=\/intel\|uhd\|iris/.test(html));
ok("pixel cap steps to .37",html.includes("CAPS=[.58,.50,.43,.37]"));
ok("env off + shadow 512 on integrated",
 html.includes("scene.environment=null")&&html.includes("shadow.mapSize.set(512,512)"));
ok("shadow every 3rd frame struggling",html.includes("frameN%3===0"));
ok("tighter prop culling 240",html.includes("240*240"));
ok("weapon scale up 1.34",html.includes("w.scale*1.34"));
ok("gun states pushed out",html.includes("p[2]+=.12"));
ok("axe holder bigger",html.includes('kind==="striketool"')&&
 html.includes("gunHolder.scale.setScalar(1.08)"));
ok("ground vertex darken",html.includes("r*.80")&&html.includes("vertexColors"));
ok("exposure cap 1.04",html.includes("toneMappingExposure,1.04"));
ok("minimap cool post-process",html.includes("r*.84")&&html.includes("mapPaintCache=null"));
ok("patch single column",html.includes("crPatchScroll")&&
 html.includes("flex-direction:column"));
ok("patch history head",html.includes("PATCH HISTORY"));
ok("version 1.0 head kept",html.includes("PATCH NOTES \\u2014 Version 1.0")||
 html.includes("PATCH NOTES — Version 1.0"));
ok("no KAI text in layer",!html.slice(html.indexOf("__crPcFix")).includes('"KAI"'));
console.log(`pcfix: ${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
