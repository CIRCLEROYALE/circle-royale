<script>
/* ================================================================
   CIRCLE ROYALE — V5 HERO FIX x10 (fix task B).
   Marke' verdict on the shipped v5 skins: trash, nothing like
   the preview, rigging trash. Cause: heroes were decimated
   75k-196k -> ~40k tris with 96px JPEG atlas tiles, int8
   normals and collapse-unioned weights that doubled joint
   weight gradients (candy-wrapper/spikes in motion).
   This layer is outermost (after v5-skins) and swaps in the
   FULL approved geometry: 100% of source tris, native 128px
   atlas tiles (JPEG q95), int16 normals/positions, and skin
   weights Laplacian-smoothed over the mesh graph (rigid parts
   frozen: eyes/hat/carrot/hooves never bend) for clean
   shoulders/elbows/knees/wrists/neck. Player/lobby/locker/
   party/team (ownMaterials) always hero; bots hero near at
   every quality (low 14m / medium 28m / high 45m / epic 60m),
   ~7.5k LOD only for distant bots. Same 22-bone sync and
   animation state machine as the player; roster/gating
   untouched, bots free-4 only, Violet deep purple (never
   white), Snowman/Horse not humanized. Prior v5/v6/premium
   rigs hidden with exact visibility snapshot; revert(ch)
   restores them. Lazy per-skin parse, free-4 idle-preload;
   missing data/parse failure leaves the v5 look visible.
   Injection: v5-hero-fix-data-a.js, v5-hero-fix-data-b.js,
   then this file, immediately before </body>, after
   v5-skins-layer.js. No payments/ranked/building/swimming/
   horses added. Publish: WAITING on Marke'.
   ================================================================ */
(function(){try{
if(typeof window!=="undefined"&&window.__crV5HeroFix)return;
var BONES=["Hips","Spine","Spine1","Spine2","Neck","Head",
 "LeftShoulder","LeftArm","LeftForeArm","LeftHand",
 "RightShoulder","RightArm","RightForeArm","RightHand",
 "LeftUpLeg","LeftLeg","LeftFoot","LeftToeBase",
 "RightUpLeg","RightLeg","RightFoot","RightToeBase"];
var SKINS=[
 {key:"haven-hero",name:"Haven Hero",glb:"havenhero",free4:true},
 {key:"dune-mechanic",name:"Dune Mechanic",glb:"dunemechanic",free4:true},
 {key:"frost-scout",name:"Frost Scout",glb:"frostscout",free4:true},
 {key:"haven-scout",name:"Haven Scout",glb:"havenscout",free4:true},
 {key:"crimson-vest-runner",name:"Crimson Vest Runner",glb:"crimson"},
 {key:"solar-jacket-scout",name:"Solar Jacket Scout",glb:"solar"},
 {key:"olive-titan",name:"Olive Titan",glb:"olive"},
 {key:"violet-longcoat",name:"Violet Longcoat",glb:"violet"},
 {key:"snowman",name:"Snowman",glb:"snowman"},
 {key:"horse-costume",name:"Horse Costume",glb:"horse"}];
var BY_NAME={};SKINS.forEach(function(s){BY_NAME[s.name]=s});
var STATS={"Haven Hero":{"heroMeshes":1,"heroMaterials":1,"heroTris":139824,"heroGzipBytes":1098431,"tilePx":128,"heroBytes":3628808,"lodMeshes":1,"lodTris":7809,"lodBytes":144464,"sourceMeshes":42,"sourceMaterials":23,"sourceTris":139824,"bones":22,"height":1.901,"free4":true},"Dune Mechanic":{"heroMeshes":1,"heroMaterials":1,"heroTris":131924,"heroGzipBytes":1034598,"tilePx":128,"heroBytes":3427604,"lodMeshes":1,"lodTris":7316,"lodBytes":134480,"sourceMeshes":38,"sourceMaterials":21,"sourceTris":131924,"bones":22,"height":1.925,"free4":true},"Frost Scout":{"heroMeshes":1,"heroMaterials":1,"heroTris":142088,"heroGzipBytes":1534979,"tilePx":128,"heroBytes":4102460,"lodMeshes":1,"lodTris":7567,"lodBytes":142584,"sourceMeshes":52,"sourceMaterials":27,"sourceTris":142088,"bones":22,"height":1.828,"free4":true},"Haven Scout":{"heroMeshes":1,"heroMaterials":1,"heroTris":151000,"heroGzipBytes":1615765,"tilePx":128,"heroBytes":4312920,"lodMeshes":1,"lodTris":7506,"lodBytes":138376,"sourceMeshes":50,"sourceMaterials":24,"sourceTris":151000,"bones":22,"height":1.803,"free4":true},"Crimson Vest Runner":{"heroMeshes":1,"heroMaterials":1,"heroTris":184388,"heroGzipBytes":1862497,"tilePx":128,"heroBytes":5466236,"lodMeshes":1,"lodTris":7395,"lodBytes":141120,"sourceMeshes":22,"sourceMaterials":22,"sourceTris":184388,"bones":22,"height":1.933,"free4":false},"Solar Jacket Scout":{"heroMeshes":1,"heroMaterials":1,"heroTris":195664,"heroGzipBytes":1981326,"tilePx":128,"heroBytes":5774360,"lodMeshes":1,"lodTris":7212,"lodBytes":136752,"sourceMeshes":22,"sourceMaterials":22,"sourceTris":195664,"bones":22,"height":1.832,"free4":false},"Olive Titan":{"heroMeshes":1,"heroMaterials":1,"heroTris":193934,"heroGzipBytes":1972682,"tilePx":128,"heroBytes":5431952,"lodMeshes":1,"lodTris":7586,"lodBytes":133260,"sourceMeshes":20,"sourceMaterials":20,"sourceTris":193934,"bones":22,"height":1.849,"free4":false},"Violet Longcoat":{"heroMeshes":1,"heroMaterials":1,"heroTris":166750,"heroGzipBytes":1796864,"tilePx":128,"heroBytes":4741064,"lodMeshes":1,"lodTris":7375,"lodBytes":127980,"sourceMeshes":21,"sourceMaterials":21,"sourceTris":166750,"bones":22,"height":1.844,"free4":false},"Snowman":{"heroMeshes":1,"heroMaterials":1,"heroTris":74902,"heroGzipBytes":590257,"tilePx":128,"heroBytes":1477708,"lodMeshes":1,"lodTris":7709,"lodBytes":138624,"sourceMeshes":24,"sourceMaterials":14,"sourceTris":74902,"bones":22,"height":1.926,"free4":false},"Horse Costume":{"heroMeshes":1,"heroMaterials":1,"heroTris":76544,"heroGzipBytes":648284,"tilePx":128,"heroBytes":1500248,"lodMeshes":1,"lodTris":7500,"lodBytes":133760,"sourceMeshes":24,"sourceMaterials":12,"sourceTris":76544,"bones":22,"height":1.964,"free4":false}};
var IDENTITY={"Haven Hero":{"BootHavenHero":"#814923","GloveTeal":"#006c73","HavenTealDark":"#02535a","HavenTealJacket":"#007b80","HeroPlacket":"#f2efe5","SkinHavenHero":"#955c37","PantsDark":"#15181f","PantsHavenHero":"#23252c","Sole":"#281f18","BeanieTeal":"#007b80","BeanieOrange":"#fe6504","BuckleMetal":"#a9afb9","Dark":"#0a060c","DarkGear":"#13171f","EyeWhite":"#f4f2f0","HairHavenHero":"#180c06","HavenOrange":"#fe6504","IrisHavenHero":"#391e09","LipsHavenHero":"#9e503a","SkinShadeHavenHero":"#77472a","Spark":"#ffffff","BeltBrown":"#763f19","BootDark":"#5c3115"},"Dune Mechanic":{"BootDune":"#5c3e21","DuneTealDark":"#06817b","DuneMustardDark":"#b18123","DuneMustardTee":"#da9f22","DuneOverall":"#755324","DuneOverallDark":"#5c411c","DuneTeal":"#03c7b9","SkinDune":"#a96a40","SoleDune":"#231b14","Dark":"#0a060a","EyeWhite":"#f6f4f2","GoggleBrass":"#b88632","DarkGearDune":"#1c1511","HairDune":"#200d06","IrisDune":"#613009","LipsDune":"#b15840","SkinShadeDune":"#845130","Spark":"#ffffff","ToolMetal":"#b3b9c1","BootDuneDark":"#442b14","DuneCream":"#f0e7ce"},"Frost Scout":{"CapSlate":"#48627b","BootFrost":"#2c3642","DarkGearfrost-scout":"#1e212a","FrostParkaDark":"#3c678d","FrostParkaLight":"#89bde1","FrostYellow":"#f2b520","GloveFrost":"#3e6183","SkinFrost":"#dda56f","PantsFrost":"#384656","PantsFrostDark":"#34404e","Solefrost-scout":"#191b21","FrostParka":"#5895c7","BlushFrost":"#eb978d","BuckleMetalfrost-scout":"#b1b7c1","Dark":"#07050a","EyeWhite":"#f8f6f4","FrostFurShade":"#c8d6e4","GoggleLensIce":"#95dbf4","HairFrost":"#181c21","HairHiFrost":"#536376","Irisfrost-scout":"#2a5c8b","Lipsfrost-scout":"#ab6654","SkinShadeFrost":"#b57f53","Spark":"#ffffff","FrostFur":"#eef2f6","ScarfShade":"#e3b72f","BootFrostDark":"#262e38"},"Haven Scout":{"BootScout":"#0e6f73","GloveScout":"#242832","HairHiScout":"#5b3b27","HairScout":"#1c1410","ScoutCream":"#f3efe5","PantsScout":"#465836","PantsScoutDark":"#324228","ScoutOrange":"#e75c16","ScoutTealDark":"#0a5d63","ScoutTealLight":"#249f9f","ScoutTopOrange":"#ef6f22","SkinScout":"#a1673c","Solehaven-scout":"#191b21","ScoutTeal":"#08757b","BuckleMetalhaven-scout":"#b1b7c1","Dark":"#07050a","EyeWhite":"#f8f6f4","HairTealEnds":"#12ada6","Irishaven-scout":"#492811","Lipshaven-scout":"#bb655a","SkinShadeScout":"#7f4e2c","Spark":"#ffffff","DarkGearhaven-scout":"#1e212a","BootScoutDark":"#0a5155"},"Crimson Vest Runner":{"BlushCrimson":"#c57f65","CrimsonRed":"#cb242a","CrimsonRedDark":"#911a20","Dark":"#070407","DarkGearCrimson":"#1b1d24","EyeWhite":"#f8f6f4","HairCrimson":"#1c1412","HairRedCrimson":"#ad2527","IrisCrimson":"#81281a","LipsCrimson":"#995a4c","MetalCrimson":"#b1b7bf","PanelWhite":"#f1f2f5","PanelWhiteShade":"#cfd3db","PantsCrimson":"#2a2e3a","PantsCrimsonDark":"#1f222c","SkinCrimson":"#b17550","SkinShadeCrimson":"#895b3e","SoleCrimson":"#141419","Spark":"#ffffff","StitchCrimson":"#c75c5a","VestBlack":"#242730","VestBlackDark":"#191b22"},"Solar Jacket Scout":{"BlushSolar":"#cf8569","Dark":"#070407","DarkGearSolar":"#211f1d","EyeWhite":"#f8f6f4","GoldSolar":"#edb733","HairHiSolar":"#90572d","HairSolar":"#372116","IrisSolar":"#975e15","LipsSolar":"#b5605a","MetalSolar":"#b1b7bf","PantsSolar":"#343c36","PantsSolarDark":"#272e29","ShirtWhite":"#f7f3eb","ShirtWhiteShade":"#d7cfc1","SkinShadeSolar":"#865536","SkinSolar":"#ad6d46","SolarYellow":"#f5ad1a","SolarYellowShade":"#d98712","SoleSolar":"#181614","Spark":"#ffffff","StitchSolar":"#ffe397","Teeth":"#faf8f4"},"Olive Titan":{"ArmorDarkOlive":"#131807","ArmorLightOlive":"#404814","ArmorOlive":"#2b310e","BlushOlive":"#542214","BootOlive":"#161108","ChestLightOlive":"#ff5600","DarkGearOlive":"#1c1c18","DarkOlive":"#070407","EyeWhiteOlive":"#f8f6f4","GloveOlive":"#20201c","HairOlive":"#070402","IrisOlive":"#311a0a","LipsOlive":"#36110a","MetalOlive":"#adb1b5","SkinOlive":"#482210","SkinShadeOlive":"#301409","SparkOlive":"#ffffff","StitchOlive":"#dbcfa9","SuitDarkOlive":"#0f1106","SuitOlive":"#1a1e0a"},"Violet Longcoat":{"BlushViolet":"#953e30","BootViolet":"#1c0940","CoatDarkViolet":"#120530","CoatDeepViolet":"#20084d","CoatVioletLight":"#341068","DarkViolet":"#070407","EyeWhiteViolet":"#f8f6f4","GemViolet":"#b75fff","GloveViolet":"#180736","HairDeepViolet":"#180639","HairVioletHi":"#431a7e","HairVioletLight":"#2b0d5b","InnerViolet":"#08060e","IrisViolet":"#6e33b1","LipsViolet":"#5f162a","PantsDarkViolet":"#06050c","PantsViolet":"#0a0812","SilverViolet":"#c7cbd7","SkinShadeViolet":"#9d6042","SkinViolet":"#cc8961","SparkViolet":"#ffffff"},"Snowman":{"BootSnowmanBrown":"#462a15","SnowmanScarfRed":"#b1131c","SnowWhite":"#f6f9fc","SoleDark":"#18151a","CarrotDark":"#c74d0c","CarrotOrange":"#f24f00","CoalBlack":"#13151c","RosyCheek":"#fa737c","ScarfCream":"#faf0dd","SnowmanScarfDark":"#850c18","SparkWhite":"#ffffff","TwigBrown":"#5f3a1c","SnowShade":"#cee1f0","HollyGreen":"#2b8744"},"Horse Costume":{"CoalBlack":"#13151c","HorseHoofDark":"#372c28","HorseSuitBrown":"#935424","HorseSuitDark":"#774928","EyeWhite":"#faf8f4","HorseCream":"#f6e7c7","HorseSuitLight":"#b06f3a","HorseManeDark":"#402515","HorseManeLight":"#643a1c","HorseNosePink":"#ef9999","BellGold":"#ffcb19","SaddleRed":"#b7191f"}};
/* pure LOD policy (unit-tested): hero near, LOD far, hysteresis */
function heroRange(quality){
 /* hero-fix: full-geometry hero near at EVERY quality;
    the ~7.5k LOD is for distant bots only */
 if(quality==="low")return 14;
 if(quality==="high")return 45;
 if(quality==="epic")return 60;
 return 28; /* medium / unknown */
}
function lodFor(dist,quality,current){
 var range=heroRange(quality);
 if(current==="hero")return dist>range+4?"lod":"hero";
 return dist<range?"hero":"lod";
}
var api={version:"1.0-v5-hero-fix",ready:{},failed:{},
 stats:STATS,identity:IDENTITY,applied:0,heroApplied:0,
 botApplied:0,lodSwitches:0,pending:0,lastError:null,
 core:{BONES:BONES,heroRange:heroRange,lodFor:lodFor,
  SKINS:SKINS.map(function(s){return s.name}),
  FREE4:SKINS.filter(function(s){return s.free4})
   .map(function(s){return s.name})}};
if(typeof window!=="undefined")window.__crV5HeroFix=api;
var state={}; /* key -> {heroTpl,lodTpl,heroMat,rest,pending,loading} */
function stFor(key){
 if(!state[key])state[key]={heroTpl:null,lodTpl:null,heroMat:null,
  rest:null,pending:[],loading:false};
 return state[key];
}
api.diagnostics=function(){
 var r={},f={},p=0;
 SKINS.forEach(function(s){r[s.key]=!!api.ready[s.key];
  f[s.key]=!!api.failed[s.key];p+=stFor(s.key).pending.length});
 return{version:api.version,ready:r,failed:f,stats:api.stats,
  applied:api.applied,heroApplied:api.heroApplied,
  botApplied:api.botApplied,lodSwitches:api.lodSwitches,
  pending:p,lastError:api.lastError}};
function curQuality(){try{return (typeof G!=="undefined"&&
 (G.appliedQuality||G.quality))||"medium"}catch(e){return "medium"}}
function dataFor(key){
 try{return (typeof window!=="undefined"&&window.__crV5HeroFixData&&
  window.__crV5HeroFixData[key])||null}catch(e){return null}
}
function parseGLB(b64,cb,err){
 window.__crParseGLBB64(b64,cb,err);
}
function boneMap(root){
 var m={};root.traverse(function(o){
  if(o.isBone)m[o.name.replace(/^mixamorig:?/,"")]=o});return m;
}
function captureRest(skin,st){
 /* rest pose from the untouched template, never from a live
    (possibly mid-animation) character; same rig/facing/mirror
    as Haven v4 + Dune v2 (verified: 22 joints, hips y 0.92,
    face -Z in glTF for all 10 v5 sources) */
 var rotPI=new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0,Math.PI,0));
 st.heroTpl.updateMatrixWorld(true);
 var bm=boneMap(st.heroTpl),ourRest={};
 BONES.forEach(function(n){
  var b=bm[n];if(!b)return;
  ourRest[n]=rotPI.clone().multiply(
   b.getWorldQuaternion(new THREE.Quaternion()));});
 st.rest={ourRest:ourRest,
  ourHipsRestLocal:bm.Hips?bm.Hips.position.clone()
   :new THREE.Vector3(0,0.92,0),
  gameHipsRest:null,glbKey:skin.glb};
 resolveGameHips(st);
}
function resolveGameHips(st){
 if(!st.rest||st.rest.gameHipsRest)return;
 try{
  var tpl=(typeof GLB_TEMPLATES!=="undefined")&&
   GLB_TEMPLATES[st.rest.glbKey];
  if(tpl){tpl.updateMatrixWorld(true);
   var gb=boneMap(tpl).Hips;
   if(gb){var p=gb.getWorldPosition(new THREE.Vector3());
    /* game template hips through makeGLBCharacter scale 1.12
       + rotY PI, in character space */
    st.rest.gameHipsRest=new THREE.Vector3(-p.x*1.12,p.y*1.12,-p.z*1.12);
    return}}
 }catch(e){}
 /* template not parsed yet: sync() retries; until then the
    shared-rig rest (hips 0.92 x 1.12) is the correct offset */
 st.rest.gameHipsRestFallback=new THREE.Vector3(0,0.92*1.12,0);
}
function loadSkin(skin){
 var st=stFor(skin.key);
 if(st.loading||api.ready[skin.key]||api.failed[skin.key])return;
 var data=dataFor(skin.key);
 if(!data||!data.hero||!data.lod){
  api.failed[skin.key]=true;
  api.lastError="v5 hero-fix data missing for "+skin.key+
   " (inject v5-hero-fix-data-a/b.js before v5-hero-fix-layer.js)";
  st.pending.length=0;return}
 if(typeof THREE==="undefined"||!THREE.GLTFLoader||
    !THREE.SkeletonUtils){
  api.failed[skin.key]=true;
  api.lastError="THREE GLTFLoader unavailable";
  st.pending.length=0;return}
 st.loading=true;
 function fail(e){
  st.loading=false;api.failed[skin.key]=true;
  api.lastError=String(e&&e.message||e).slice(0,220);
  st.pending.length=0; /* v6/premium fallback stays visible */
 }
 try{
  parseGLB(data.hero,function(g){
   st.heroTpl=g.scene;
   st.heroTpl.traverse(function(o){
    if((o.isMesh||o.isSkinnedMesh)&&o.material&&!st.heroMat)
     st.heroMat=o.material;
    if(o.geometry)o.geometry.userData.shared=true;
    if(o.material)o.material.userData.shared=true});
   parseGLB(data.lod,function(g2){
    st.lodTpl=g2.scene;
    st.lodTpl.traverse(function(o){
     if(o.geometry)o.geometry.userData.shared=true});
    try{captureRest(skin,st)}catch(e){
     api.lastError=String(e&&e.message||e).slice(0,220)}
    st.loading=false;api.ready[skin.key]=true;
    var q=st.pending;st.pending=[];
    q.forEach(function(p){
     try{apply(p.ch,p.role)}catch(e){}});
    retryAlive(skin);
   },fail);
  },fail);
 }catch(e){fail(e)}
}
api.preload=function(name){
 var skin=name?BY_NAME[name]:null;
 if(skin)loadSkin(skin);
 else SKINS.forEach(function(s){if(s.free4)loadSkin(s)});
};
function makeRig(st,tpl,isLod){
 var scene=THREE.SkeletonUtils.clone(tpl);
 scene.rotation.y=Math.PI; /* v5 faces -Z in glTF, game +Z */
 var meshes=[];
 scene.traverse(function(o){if(o.isSkinnedMesh||o.isMesh){
  o.frustumCulled=false;o.castShadow=true;
  if(o.material&&"envMapIntensity" in o.material)
   o.material.envMapIntensity=.7;
  if(o.material&&o.material.map)o.material.map.anisotropy=8;
  if(isLod&&st.heroMat)o.material=st.heroMat; /* shared hero atlas */
  meshes.push(o)}});
 return {scene:scene,bones:boneMap(scene),meshes:meshes};
}
function hidePrior(ch){
 /* snapshot exact visibility so revert() restores the prior
    haven-v4 / dune-v2 / premium-8 / v6 look, never a mix */
 var hidden=[];
 function hide(o){if(o&&o.visible!==false){
  hidden.push([o,o.visible]);o.visible=false}}
 if(ch.__v5&&ch.__v5.hero)hide(ch.__v5.hero.scene);
 if(ch.__v5&&ch.__v5.lod)hide(ch.__v5.lod.scene);
 if(ch.__havenV4&&ch.__havenV4.hero)hide(ch.__havenV4.hero.scene);
 if(ch.__havenV4&&ch.__havenV4.lod)hide(ch.__havenV4.lod.scene);
 if(ch.__duneV2&&ch.__duneV2.hero)hide(ch.__duneV2.hero.scene);
 if(ch.__duneV2&&ch.__duneV2.lod)hide(ch.__duneV2.lod.scene);
 if(ch.__premium8&&ch.__premium8.built)hide(ch.__premium8.built.parts);
 if(ch.__pipe6&&ch.__pipe6.built)hide(ch.__pipe6.built.parts);
 if(ch.glbModel)ch.glbModel.traverse(function(o){
  if(o.isMesh||o.isSkinnedMesh)hide(o)});
 return hidden;
}
function apply(ch,role){
 if(!ch||ch.__v5hf)return null;
 var skin=BY_NAME[ch.skinName];
 if(!skin)return null;
 if(!ch.glbModel||!ch.glbBones||!ch.body){
  /* procedural fallback character (no game skeleton to sync
     from): keep existing look, never hide it */
  return null}
 var st=stFor(skin.key);
 if(!api.ready[skin.key]){
  if(api.failed[skin.key])return null; /* fallback stays */
  if(!st.pending.some(function(p){return p.ch===ch}))
   st.pending.push({ch:ch,role:role});
  api.pending=st.pending.length;
  loadSkin(skin);
  return null}
 var hero=makeRig(st,st.heroTpl,false);
 ch.body.add(hero.scene);
 var lod=null;
 if(role==="bot"){lod=makeRig(st,st.lodTpl,true);
  ch.body.add(lod.scene)}
 var rec={skin:skin,role:role,hero:hero,lod:lod,
  current:"hero",frame:0,cast:null,hidden:hidePrior(ch)};
 ch.__v5hf=rec;
 setCurrent(ch,"hero",0);
 api.applied++;
 if(role==="bot")api.botApplied++;else api.heroApplied++;
 sync(ch,true);
 return rec;
}
api.revert=function(ch){
 if(!ch||!ch.__v5hf)return false;
 var rec=ch.__v5hf;
 if(rec.hero&&rec.hero.scene&&rec.hero.scene.parent)
  rec.hero.scene.parent.remove(rec.hero.scene);
 if(rec.lod&&rec.lod.scene&&rec.lod.scene.parent)
  rec.lod.scene.parent.remove(rec.lod.scene);
 (rec.hidden||[]).forEach(function(pair){pair[0].visible=pair[1]});
 delete ch.__v5hf;
 return true;
};
function setCurrent(ch,which,dist){
 var rec=ch.__v5hf;if(!rec)return;
 if(rec.current!==which)api.lodSwitches++;
 rec.current=which;
 rec.hero.scene.visible=which==="hero";
 if(rec.lod)rec.lod.scene.visible=which==="lod";
 var q=curQuality();
 var shadowR=q==="low"?30:q==="medium"?55:90;
 var cast=dist<shadowR;
 if(rec.cast!==cast){rec.cast=cast;
  rec.hero.meshes.forEach(function(m){m.castShadow=cast});
  if(rec.lod)rec.lod.meshes.forEach(function(m){
   m.castShadow=cast&&dist<35});}
}
var _cq=null,_cqi=null,_gq=null,_pq=null,_hp=null;
function temps(){if(!_cq){_cq=new THREE.Quaternion();
 _cqi=new THREE.Quaternion();_gq=new THREE.Quaternion();
 _pq=new THREE.Quaternion();_hp=new THREE.Vector3()}}
function sync(ch,force){
 var rec=ch&&ch.__v5hf;if(!rec)return;
 /* race guard: the v5 layer parses async too; if it applied
    after us it re-showed its rig on top (double arms/body).
    Enforce hidden every sync. */
 if(ch.__v5){
  if(ch.__v5.hero&&ch.__v5.hero.scene.visible)
   ch.__v5.hero.scene.visible=false;
  if(ch.__v5.lod&&ch.__v5.lod.scene.visible)
   ch.__v5.lod.scene.visible=false;}
 var st=stFor(rec.skin.key);
 if(!st.rest)return;
 temps();
 rec.frame++;
 var dist=0;
 try{if(typeof camera!=="undefined"&&camera&&ch.group)
  dist=camera.position.distanceTo(ch.group.position)}catch(e){}
 if(rec.role==="bot"){
  var want=lodFor(dist,curQuality(),rec.current);
  setCurrent(ch,want,dist);
  /* far bots sync bones at a reduced rate, like the v6 anchors */
  if(!force&&dist>120&&(rec.frame%4)!==0)return;
  if(!force&&dist>70&&(rec.frame%2)!==0)return;
 }else setCurrent(ch,"hero",dist);
 var rig=rec.current==="lod"&&rec.lod?rec.lod:rec.hero;
 var ourRest=st.rest.ourRest;
 ch.group.updateMatrixWorld(true);
 ch.body.getWorldQuaternion(_cq);_cqi.copy(_cq).invert();
 for(var i=0;i<BONES.length;i++){
  var n=BONES[i],gb=ch.glbBones[n],ob=rig.bones[n],
   gr=ch.glbRest&&ch.glbRest[n],or_=ourRest[n];
  if(!gb||!ob||!gr||!or_)continue;
  /* game bone delta from rest, in character space, mirrored
     for the v5 skeleton (same rig/facing as Haven v4/Dune v2) */
  _gq.copy(_cqi).multiply(gb.getWorldQuaternion(new THREE.Quaternion()));
  var delta=_gq.multiply(gr.wq.clone().invert());
  /* NO mirror: game+v5 rigs share rest/facing (both glTF -Z, rotY PI to game +Z); mirroring delta (-x,-y,z) flipped arms/gun behind torso (Dec 26 playtest) */
  var desired=delta.multiply(or_.clone());
  ob.parent.getWorldQuaternion(_pq);
  _pq.premultiply(_cqi); /* parent quat in character space */
  ob.quaternion.copy(_pq.invert().multiply(desired));
  ob.updateMatrixWorld(true);
 }
 /* hips translation (crouch/crawl/bob), same axes as game rig */
 resolveGameHips(st);
 var gameHipsRest=st.rest.gameHipsRest||
  st.rest.gameHipsRestFallback;
 var gHips=ch.glbBones.Hips,oHips=rig.bones.Hips;
 if(gHips&&oHips&&gameHipsRest){
  gHips.getWorldPosition(_hp);
  ch.body.worldToLocal(_hp);
  oHips.position.copy(st.rest.ourHipsRestLocal)
   .add(new THREE.Vector3(
    (_hp.x-gameHipsRest.x),_hp.y-gameHipsRest.y,
    _hp.z-gameHipsRest.z));
  oHips.updateMatrixWorld(true);
 }
}
api.apply=apply;api.sync=sync;api.setCurrent=setCurrent;
/* hooks: outermost wrappers, after char-v6 + haven-v4 + dune-v2
   + premium-8, so every prior look exists first (fallback) and
   is hidden only once the v5 rig is actually applied. Locker
   preview and lobby rebuilds flow through makeCharacter with
   ownMaterials, so they get the hero model automatically. */
if(typeof makeCharacter==="function"){
 var _mk=makeCharacter;
 makeCharacter=function(skin,opts){
  var ch=_mk(skin,opts);
  try{apply(ch,opts&&opts.ownMaterials?"hero":"bot")}
  catch(e){api.lastError=String(e&&e.message||e).slice(0,220)}
  return ch};
}
if(typeof animateChar==="function"){
 var _ac=animateChar;
 animateChar=function(ch,speed,t,aiming,knocked,opts){
  var r=_ac(ch,speed,t,aiming,knocked,opts);
  try{if(ch&&ch.__v5hf)sync(ch)}catch(e){}
  return r};
}
function retryAlive(onlySkin){
 try{
  var alive=[];
  if(typeof lobbyPlayer!=="undefined"&&lobbyPlayer)alive.push(lobbyPlayer);
  if(typeof lobbyTeammate!=="undefined"&&lobbyTeammate)alive.push(lobbyTeammate);
  if(typeof bootHero!=="undefined"&&bootHero)alive.push(bootHero);
  if(typeof bootMate!=="undefined"&&bootMate)alive.push(bootMate);
  alive.forEach(function(ch){
   if(!onlySkin||ch.skinName===onlySkin.name)apply(ch,"hero");
  });
 }catch(e){}
}
/* characters already alive when this layer loads (lobby/boot) */
retryAlive(null);
/* idle-preload the free-4 (bots + lobby defaults) one at a time;
   locked skins parse on first locker/player use */
try{
 var queue=SKINS.filter(function(s){return s.free4});
 var step=function(){
  var s=queue.shift();if(!s)return;
  loadSkin(s);
  if(window.requestIdleCallback)requestIdleCallback(step,{timeout:4000});
  else setTimeout(step,600);
 };
 if(window.requestIdleCallback)requestIdleCallback(step,{timeout:4000});
 else setTimeout(step,600);
}catch(e){}
try{
 var news=document.querySelector("#newsPanel .card");
 if(news&&!document.getElementById("patchV5HeroFix")){
  var div=document.createElement("div");
  div.className="newsCard";div.id="patchV5HeroFix";
  div.innerHTML="<h3>✨ ALL 10 SKINS — HERO QUALITY</h3><ul>"+
  "<li><b>Every skin at full quality</b> — the exact preview "+
  "models, smoother joints in motion, same unlocks.</li>"+
  "<li>Bots use a lighter model far away so matches stay "+
  "smooth.</li></ul>";
  news.insertBefore(div,news.children[1]||null);
 }
}catch(e){}
}catch(e){if(typeof window!=="undefined"&&window.console)
 console.warn("[v5-hero-fix] skipped",e&&e.message)}})();
</script>
