/* CIRCLE ROYALE LOCO/CAMERA/GROUND FIX — Marke' Dec 26 23:52 videos:
   character tiny/far + camera top-down, gun grip off, stiff/messed
   locomotion, empty flat neon ground, blurry.
   Outermost layer. No gameplay numbers/skins/modes changed. */
(function(){try{
if(typeof window!=="undefined"&&window.__crLocoFix)return;
var api={version:"1.0-loco-camera-ground",enabled:true,
 stats:{camFrames:0,gunAligns:0,leanFrames:0,scatterUpdates:0,ratioClamps:0},
 lastError:null,dist:3.0};
if(typeof window!=="undefined")window.__crLocoFix=api;
function cl(v,a,b){return Math.max(a,Math.min(b,v))}

/* ---- blurry: raise resolution floor, anisotropy ---- */
function floorRatio(){
 try{
  if(typeof G==="undefined"||!G)return .75;
  var dpr=window.devicePixelRatio||1,rs=G.resScale||1;
  if(G.quality==="low")return Math.max(.65,.72*rs);
  if(G.quality==="medium")return Math.max(.8,.92*rs);
  if(G.quality==="high")return Math.min(Math.max(dpr,1),1.5)*Math.max(rs,.9);
  return .78; /* auto never blurrier than this */
 }catch(e){return .75}
}
api.floorRatio=floorRatio;
if(typeof renderer!=="undefined"&&renderer&&renderer.setPixelRatio){
 var origSPR=renderer.setPixelRatio.bind(renderer);
 renderer.setPixelRatio=function(v){
  var f=floorRatio();
  if(v<f){v=f;api.stats.ratioClamps++}
  if(Math.abs(v-renderer.getPixelRatio())<.005)return v;
  return origSPR(v);
 };
 try{renderer.setPixelRatio(Math.max(renderer.getPixelRatio(),floorRatio()))}catch(e){}
}
function sharpenTextures(){
 try{
  if(typeof scene==="undefined"||typeof renderer==="undefined")return;
  var maxA=renderer.capabilities.getMaxAnisotropy?renderer.capabilities.getMaxAnisotropy():4;
  var want=Math.min(8,maxA),n=0;
  scene.traverse(function(o){
   var m=o.material;if(!m)return;
   (Array.isArray(m)?m:[m]).forEach(function(mm){
    ["map","normalMap","roughnessMap"].forEach(function(k){
     if(mm[k]&&mm[k].anisotropy<want){mm[k].anisotropy=want;mm[k].needsUpdate=true;n++}
    });
   });
  });
  api.stats.anisoFixed=n;
 }catch(e){}
}
setTimeout(sharpenTextures,4000);setInterval(sharpenTextures,20000);
/* ground detail map: terrain texture was stripped by art layers,
   leaving flat vertex-color neon. Restore foot-scale detail. */
function groundDetail(){
 try{
  if(typeof scene==="undefined"||typeof THREE==="undefined")return;
  if(api._groundDone)return;
  var terrain=null;
  scene.traverse(function(o){
   if(o.isMesh&&o.geometry&&o.geometry.parameters&&
      o.geometry.parameters.width>1500&&o.material&&o.material.vertexColors)
    terrain=o;
  });
  if(!terrain)return;
  var S=512,c=document.createElement('canvas');c.width=c.height=S;
  var g=c.getContext('2d');g.fillStyle='rgb(226,226,226)';g.fillRect(0,0,S,S);
  for(var i=0;i<9000;i++){var x=Math.random()*S,y=Math.random()*S,l=4+Math.random()*6;
   g.strokeStyle='rgba(52,66,40,'+(.25+Math.random()*.35)+')';
   g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*3,y-l);g.stroke();}
  for(var j=0;j<4000;j++){var x2=Math.random()*S,y2=Math.random()*S;
   g.strokeStyle='rgba(255,255,235,.25)';
   g.beginPath();g.moveTo(x2,y2);g.lineTo(x2,y2-5);g.stroke();}
  var t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(210,210);
  if(THREE.SRGBColorSpace)t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  terrain.material.map=t;terrain.material.bumpMap=t;
  terrain.material.bumpScale=.2;terrain.material.needsUpdate=true;
  api._groundDone=true;api.stats.groundDetail=1;
 }catch(e){api.lastError=String(e&&e.message||e).slice(0,140)}
}
setTimeout(groundDetail,5000);setInterval(groundDetail,15000);

/* ---- gun grip: align holder to both hands, muzzle forward ----
   Holder origin = trigger grip. Position at right hand, aim the
   gun's +Z along right->left hand axis blended to body forward,
   so it can never sit sideways/up in the chest. */
function alignGun(ch,opts){
 try{
  if(!ch||!ch.gunHolder||!ch.gunKind||!ch.body)return;
  if(ch.gunKind.indexOf("item:")===0)return;
  if(opts&&opts.dead)return;
  var bones=null;
  if(ch.__v5hf){var rec=ch.__v5hf;
   var rig=rec.current==="lod"&&rec.lod?rec.lod:rec.hero;
   if(rig&&rig.bones)bones=rig.bones;}
  if(!bones)bones=ch.glbBones;
  if(!bones||!bones.RightHand||!bones.LeftHand)return;
  ch.group.updateMatrixWorld(true);
  var rh=bones.RightHand.getWorldPosition(new THREE.Vector3());
  var lh=bones.LeftHand.getWorldPosition(new THREE.Vector3());
  var local=ch.body.worldToLocal(rh.clone());
  if(local.y<.3||local.y>2.2)return;
  ch.gunHolder.position.copy(local);
  /* gun forward in body space */
  var lhLocal=ch.body.worldToLocal(lh.clone());
  var axis=lhLocal.clone().sub(local);
  var fwd=new THREE.Vector3(0,0,1);
  if(axis.lengthSq()>.01){
   axis.normalize();
   /* trust hands mostly, body forward keeps muzzle honest */
   fwd=axis.multiplyScalar(.72).add(new THREE.Vector3(0,0,.28)).normalize();
  }
  fwd.y=cl(fwd.y,-.55,.55);fwd.normalize();
  var up=new THREE.Vector3(0,1,0);
  var right=new THREE.Vector3().crossVectors(up,fwd).normalize();
  var trueUp=new THREE.Vector3().crossVectors(fwd,right).normalize();
  var m=new THREE.Matrix4().makeBasis(right,trueUp,fwd);
  ch.gunHolder.quaternion.setFromRotationMatrix(m);
  api.stats.gunAligns++;
 }catch(e){api.lastError=String(e&&e.message||e).slice(0,140)}
}
api.alignGun=alignGun;

/* ---- locomotion life: lean + bob over the FBX clip ---- */
function locoLife(ch,speed,opts){
 try{
  if(!ch||!ch.body||opts&&opts.dead)return;
  var sp=speed||0;
  if(sp<.6||opts&&(opts.airborne||opts.skywing||opts.knocked))return;
  var run=cl(sp/8,0,1);
  var ph=ch.phase||0;
  /* forward lean grows with speed; lateral lean into strafe */
  ch.body.rotation.x+=.045*run;
  ch.body.rotation.z+=cl((opts&&opts.moveS)||0,-1,1)*-.07*run;
  /* stride bob synced to gait phase, small */
  ch.body.position.y+=Math.abs(Math.sin(ph))*.028*run;
  api.stats.leanFrames++;
 }catch(e){}
}

/* ---- near ground detail ring (fills empty flat ground) ---- */
var scatter=null,scatterCenter=null;
function hash(x,z){var h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)}
function buildScatter(){
 if(typeof THREE==="undefined"||typeof scene==="undefined")return;
 var tuftGeo=new THREE.ConeGeometry(.16,.55,5);
 tuftGeo.translate(0,.24,0);
 var tuftMat=new THREE.MeshLambertMaterial({color:0xffffff});
 var N=1100;
 var tufts=new THREE.InstancedMesh(tuftGeo,tuftMat,N);
 tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 tufts.frustumCulled=false;
 var patchGeo=new THREE.CircleGeometry(1,10);
 patchGeo.rotateX(-Math.PI/2);
 var patchMat=new THREE.MeshBasicMaterial({transparent:true,opacity:.32,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 var patches=new THREE.InstancedMesh(patchGeo,patchMat,260);
 patches.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 patches.frustumCulled=false;
 scatter={tufts:tufts,patches:patches,N:N};
 scene.add(tufts);scene.add(patches);
}
function updateScatter(px,pz){
 try{
  if(!scatter)buildScatter();
  if(!scatter)return;
  if(scatterCenter&&Math.hypot(px-scatterCenter[0],pz-scatterCenter[1])<12)return;
  scatterCenter=[px,pz];
  var m=new THREE.Matrix4(),q=new THREE.Quaternion(),
      e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
  var col=new THREE.Color();
  var R=62,placed=0;
  for(var i=0;i<scatter.N;i++){
   var gx=Math.round(px/2.2)+(i%34)-17,gz=Math.round(pz/2.2)+Math.floor(i/34)-16;
   var x=gx*2.2+(hash(gx,gz)-.5)*1.8,z=gz*2.2+(hash(gz,gx)-.5)*1.8;
   if(Math.hypot(x-px,z-pz)>R)continue;
   var y=(typeof groundH==="function")?groundH(x,z):0;
   if(y<.8)continue; /* not in water/beach */
   e.set((hash(x,z)-.5)*.35,hash(z,x)*6.28,(hash(x*2,z)-.5)*.35);
   q.setFromEuler(e);
   var s=.7+hash(x*3,z*3)*1.15;
   sc.set(s,s*(0.8+hash(z*5,x)*.7),s);
   v.set(x,y-.02,z);
   m.compose(v,q,sc);
   scatter.tufts.setMatrixAt(placed,m);
   col.setHSL(.29+hash(x,z*2)*.06,.62,.26+hash(z,x*2)*.17);
   scatter.tufts.setColorAt(placed,col);
   placed++;
  }
  scatter.tufts.count=placed;
  scatter.tufts.instanceMatrix.needsUpdate=true;
  if(scatter.tufts.instanceColor)scatter.tufts.instanceColor.needsUpdate=true;
  var pp=0;
  for(var j=0;j<260;j++){
   var ax=Math.round(px/6)+(j%17)-8,az=Math.round(pz/6)+Math.floor(j/17)-8;
   var bx=ax*6+(hash(ax,az)-.5)*4,bz=az*6+(hash(az,ax)-.5)*4;
   var by=(typeof groundH==="function")?groundH(bx,bz):0;
   if(by<.8)continue;
   e.set(0,hash(bx,bz)*6.28,0);q.setFromEuler(e);
   var bs=1.6+hash(bx*2,bz)*3.2;
   sc.set(bs,1,bs*.75);v.set(bx,by+.03,bz);
   m.compose(v,q,sc);
   scatter.patches.setMatrixAt(pp,m);
   col.setHSL(hash(bx,bz)>.72?.09:.3,.5,.2+hash(bz,bx)*.12);
   scatter.patches.setColorAt(pp,col);
   pp++;
  }
  scatter.patches.count=pp;
  scatter.patches.instanceMatrix.needsUpdate=true;
  if(scatter.patches.instanceColor)scatter.patches.instanceColor.needsUpdate=true;
  api.stats.scatterUpdates++;api.stats.tufts=placed;api.stats.patches=pp;
 }catch(err){api.lastError=String(err&&err.message||err).slice(0,140)}
}
api.updateScatter=updateScatter;

/* ---- animateChar outermost ---- */
if(typeof animateChar==="function"){
 var prevAnimate=animateChar;
 animateChar=function(ch,speed,t,aiming,knocked,opts){
  opts=opts||{};
  /* strafe sign was inverted in entity opts (audit): D gave strafeL */
  if(opts.moveS)opts=Object.assign({},opts,{moveS:-opts.moveS});
  var r=prevAnimate(ch,speed,t,aiming,knocked,opts);
  if(api.enabled&&!knocked){
   locoLife(ch,speed,opts||{});
   alignGun(ch,opts||{});
  }
  return r;
 };
 try{window.animateChar=animateChar}catch(e){}
}

/* ---- camera: closer, bigger character, no top-down ---- */
if(typeof updateCamera==="function"){
 var origCam=updateCamera;
 updateCamera=function(dt){
  try{
   if(typeof input!=="undefined"&&input)
    input.pitch=cl(input.pitch,-.62,.72); /* no top-down / under-floor */
  }catch(e){}
  var r=origCam(dt);
  try{
   if(typeof G==="undefined"||!G.match||!G.match.player)return r;
   if(["play","drop","spawn"].indexOf(G.state)<0)return r;
   if(G.match.spectating)return r;
   var p=G.match.player;
   updateScatter(p.pos.x,p.pos.z);
   if(p.state==="fall"&&!p.dropped)return r;
   var ads=(typeof input!=="undefined"&&input.ads);
   var target=ads?2.0:p.state==="fall"?5.6:3.0;
   api.dist+=(target-api.dist)*(1-Math.exp(-(dt||.016)*10));
   var pivot=new THREE.Vector3(p.pos.x,
    p.pos.y+1.58-((typeof input!=="undefined"&&input.crouchAmt)||0)*.45,
    p.pos.z);
   var right=new THREE.Vector3(Math.cos(input.yaw),0,-Math.sin(input.yaw));
   pivot.addScaledVector(right,ads?.72:.55);
   var dir=camDir(),toCam=dir.clone().multiplyScalar(-1);
   var dist=api.dist;
   if(typeof rayBlockedDist==="function"){
    var blocked=rayBlockedDist(pivot,toCam,dist,true);
    if(blocked<dist)dist=Math.max(.5,blocked-.4);
   }
   var desired=pivot.clone().addScaledVector(toCam,dist);
   var minY=(typeof groundH==="function")?groundH(desired.x,desired.z)+.45:-50;
   if(desired.y<minY)desired.y=minY;
   camera.position.copy(desired);
   if(typeof camDist!=="undefined")camDist=dist;
   var look=pivot.clone().addScaledVector(dir,11);
   look.y+=.12;
   camera.lookAt(look);
   api.stats.camFrames++;
  }catch(e){api.lastError=String(e&&e.message||e).slice(0,140)}
  return r;
 };
 try{window.updateCamera=updateCamera}catch(e){}
}
api.diagnostics=function(){
 return{version:api.version,stats:api.stats,dist:api.dist,
  floor:floorRatio(),lastError:api.lastError,
  pixelRatio:(typeof renderer!=="undefined"&&renderer)?renderer.getPixelRatio():null,
  canvas:(typeof renderer!=="undefined"&&renderer)?
   [renderer.domElement.width,renderer.domElement.height]:null};
};
if(typeof console!=="undefined")
 console.log("[loco-fix] layer active",api.version);
}catch(e){
 if(typeof window!=="undefined"&&window.console)
  console.warn("[loco-fix] skipped",e&&e.message);
}})();
