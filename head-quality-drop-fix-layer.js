/* ===== CIRCLE ROYALE HEAD + QUALITY + DROP FIX =====
   Marke' playtest Dec 26 22:22 (screenshots): heads twisted/
   cocked in idle/run/aim/crouch, quality changes look blurry/
   no-effect in match, jumping from Jetcar lands in coast water.

   Root causes found by probe (probe-head-quality-drop.js):
   1. Head: FBX clip neck/head world deltas (aim head cocked
      27deg roll, run/crouch pitched down 22-27deg) pass through
      the v5 mirrored sync unclamped, so heads sit twisted
      against the chest in every state. Fix: after animation,
      clamp head roll/pitch/yaw in character space (neck takes
      40% of the correction, head the rest) on the v5 rig, the
      game GLB bones and the head proxy. Clip motion inside the
      limits is untouched (idle look-around still turns).
   2. Quality: lobby changes DO apply (0.55/0.85/1.0 measured),
      but in-match five governors (PC-fix cap to 0.37 on Intel,
      v3.7 scale steps, perf governor) re-cap pixel ratio after
      a manual pick, the video preset and quality select desync
      (changing one reverts the other), a saved resScale <1
      makes every tier blurry, and the glitch-fix realloc
      coalescer can defer the buffer resize so the change is
      invisible. Fix: one final authority — manual tier ratio
      is a floor governors cannot go under, Auto floor 0.6,
      picking Medium/High resets resScale to 100%, preset and
      select stay synced, buffer realloc is forced immediately,
      Applied pill shows the real canvas resolution.
   3. Drop: auto-drop fires as the Jetcar LEAVES the gate
      (coast edge, momentum outward) and a no-input fall from
      the gate edge / over Dragon Lake lands in water (probe:
      2/48 route sims water, both gate-close). Fix: auto-drop
      backtracks to the last gate-open point on the route, and
      a landing guard steers the falling player to the nearest
      dry land when the projected landing is water below 90m.
   No gameplay numbers, skins, unlocks or modes changed. */
(function(){try{
if(typeof window!=="undefined"&&window.__crHeadQualityDrop)return;
var api={version:"1.0-head-quality-drop",enabled:true,
 stats:{headClamps:0,qualityPaints:0,governorClamps:0,
  reallocForced:0,autoDropBacktracks:0,waterGuards:0},
 lastError:null};
if(typeof window!=="undefined")window.__crHeadQualityDrop=api;
function cl(v,a,b){return Math.max(a,Math.min(b,v))}

/* ================= 1. HEAD CLAMP ================= */
var HEAD_LIMITS={roll:.21,pitchDown:-.20,pitchUp:.28,yaw:.72};
function clampHeadPose(ch){
 if(typeof THREE==="undefined"||!ch||!ch.group)return;
 var rigs=[];
 try{
  if(ch.__v5hf){
   var rec=ch.__v5hf;
   var rig=rec.current==="lod"&&rec.lod?rec.lod:rec.hero;
   if(rig&&rig.bones)rigs.push(rig.bones);
  }
  if(ch.glbBones)rigs.push(ch.glbBones);
 }catch(e){}
 if(!rigs.length)return;
 ch.group.updateMatrixWorld(true);
 var gq=ch.group.getWorldQuaternion(new THREE.Quaternion());
 var gqi=gq.clone().invert();
 rigs.forEach(function(bones){
  var neck=bones.Neck,head=bones.Head;
  if(!head)return;
  for(var pass=0;pass<2;pass++){
   var bone=pass===0?neck:head;
   if(!bone)continue;
   bone.updateWorldMatrix(true,false);
   var hw=bone.getWorldQuaternion(new THREE.Quaternion());
   var local=gqi.clone().multiply(hw);
   var up=new THREE.Vector3(0,1,0).applyQuaternion(local);
   var fwd=new THREE.Vector3(0,0,1).applyQuaternion(local);
   /* character forward is -Z in group space; face = bone +Z */
   var wantUp=up.clone();
   wantUp.x=cl(wantUp.x,-HEAD_LIMITS.roll,HEAD_LIMITS.roll);
   wantUp.z=cl(wantUp.z,-.22,.22);
   wantUp.y=Math.sqrt(Math.max(.5,1-wantUp.x*wantUp.x-wantUp.z*wantUp.z));
   wantUp.normalize();
   var corr=new THREE.Quaternion()
    .setFromUnitVectors(up.clone().normalize(),wantUp);
   /* yaw clamp: face yaw from -Z */
   var yaw=Math.atan2(fwd.x,-fwd.z);
   var yawCorr=null;
   if(Math.abs(yaw)>HEAD_LIMITS.yaw){
    yawCorr=new THREE.Quaternion().setFromAxisAngle(
     new THREE.Vector3(0,1,0),
     (yaw-Math.sign(yaw)*HEAD_LIMITS.yaw));
   }
   var total=corr;
   if(yawCorr)total=yawCorr.multiply(total);
   var ang=2*Math.acos(Math.min(1,Math.abs(total.w)));
   if(ang<.01)continue;
   if(pass===0){ /* neck takes 40% */
    total=new THREE.Quaternion().slerp(total,.4);
   }
   var corrWorld=gq.clone().multiply(total).multiply(gqi);
   var desired=corrWorld.multiply(hw);
   bone.parent.updateWorldMatrix(true,false);
   var pq=bone.parent.getWorldQuaternion(
    new THREE.Quaternion()).invert();
   bone.quaternion.copy(pq.multiply(desired));
   bone.updateMatrixWorld(true);
   api.stats.headClamps++;
  }
 });
 /* head proxy (gun IK / non-GLB fallback) follows the same idea */
 try{
  if(ch.head&&ch.head.quaternion){
   var e=new THREE.Euler().setFromQuaternion(ch.head.quaternion,"YXZ");
   e.z=cl(e.z,-.21,.21);e.x=cl(e.x,-.35,.45);
   ch.head.quaternion.setFromEuler(e);
  }
 }catch(e){}
}
api.clampHeadPose=clampHeadPose;
api.HEAD_LIMITS=HEAD_LIMITS;

/* ================= 2. QUALITY AUTHORITY ================= */
function ratioFor(applied){
 var dpr=(typeof window!=="undefined"&&window.devicePixelRatio)||1;
 var rs=(typeof G!=="undefined"&&G.resScale)||1;
 var base=applied==="low"?.55:applied==="medium"?.85:
  Math.min(dpr,1.25);
 return Math.max(.4,base*rs);
}
function floorRatio(){
 try{
  if(typeof G==="undefined"||!G)return .6;
  if(G.quality&&G.quality!=="auto")return ratioFor(G.quality);
  return .6; /* Auto: governors may step down to here, never blurrier */
 }catch(e){return .6}
}
function forceRealloc(){
 try{
  if(typeof renderer==="undefined"||!renderer)return;
  var wantW=Math.round(innerWidth*renderer.getPixelRatio());
  if(Math.abs(renderer.domElement.width-wantW)>2){
   /* size toggle bypasses the glitch-fix realloc coalescer
      (real size changes are never deferred) */
   renderer.setSize(innerWidth+1,innerHeight);
   renderer.setSize(innerWidth,innerHeight);
   api.stats.reallocForced++;
  }
 }catch(e){}
}
function paintPill(){
 try{
  var sel=document.getElementById("qualitySel");
  var applied=(typeof G!=="undefined"&&
   (G.appliedQuality||G.quality))||"auto";
  var res=(typeof renderer!=="undefined"&&renderer)?
   renderer.domElement.width+"×"+renderer.domElement.height:"";
  var read=document.getElementById("qualityApplied");
  if(read)read.textContent="Applied: "+String(applied).toUpperCase()+
   (res?" • "+res:"");
  if(sel)sel.title="Selected: "+((typeof G!=="undefined"&&G.quality)||"auto")+
   " • Applied: "+applied+(res?" • "+res:"");
  var vel=document.getElementById("crVideoApplied");
  if(vel&&typeof G!=="undefined"&&G.quality&&G.quality!=="auto"&&
     vel.textContent.indexOf("AUTO")>=0){
   vel.textContent="Applied: "+G.quality.toUpperCase()+
    (res?" • "+res:"");
  }
 }catch(e){}
}
function syncVideoPreset(q){
 try{
  if(window.__crOverhaul&&window.__crOverhaul.video){
   var v=window.__crOverhaul.video;
   if(q==="high"&&v.preset==="epic"){/* keep epic */}
   else v.preset=q;
   try{localStorage.setItem("crVideoSettingsV1",
    JSON.stringify(v))}catch(e){}
  }
 }catch(e){}
}
if(typeof renderer!=="undefined"&&renderer&&
   typeof renderer.setPixelRatio==="function"){
 var origSPR=renderer.setPixelRatio.bind(renderer);
 renderer.setPixelRatio=function(v){
  var floor=floorRatio();
  if(v<floor){v=floor;api.stats.governorClamps++}
  var r=origSPR(v);
  forceRealloc();
  return r;
 };
}
if(typeof applyQuality==="function"){
 var origAQ=applyQuality;
 applyQuality=function(q,auto){
  var r=origAQ(q,auto);
  try{
   if(!auto&&q&&q!=="auto"){
    /* manual pick: full resolution scale, synced preset,
       exact tier ratio governors cannot undercut */
    if((q==="medium"||q==="high")&&typeof G!=="undefined"&&
       G.resScale&&G.resScale<1){
     G.resScale=1;
     var rs=document.getElementById("resScaleSel");
     if(rs)rs.value="1";
    }
    syncVideoPreset(q);
    if(typeof renderer!=="undefined"&&renderer){
     renderer.setPixelRatio(ratioFor(q));
     forceRealloc();
    }
    api.stats.qualityPaints++;
   }else if(!auto&&q==="auto"){
    syncVideoPreset("auto");
   }
   paintPill();
  }catch(e){api.lastError=String(e&&e.message||e).slice(0,160)}
  return r;
 };
 try{window.applyQuality=applyQuality}catch(e){}
}
setInterval(paintPill,1500);
api.ratioFor=ratioFor;api.floorRatio=floorRatio;

/* ================= 3. DROP / WATER GUARD ================= */
function lastGateOpenPoint(){
 try{
  var m=(typeof G!=="undefined")&&G.match;
  if(!m||!m.busFrom||!m.busTo||typeof jetcarGateOpen!=="function")
   return null;
  var prof=function(t){return t*.72+(t*t*(3-2*t))*.28};
  var best=null;
  for(var t=0;t<=1;t+=.004){
   var te=prof(t);
   var x=m.busFrom.x+(m.busTo.x-m.busFrom.x)*te;
   var z=m.busFrom.z+(m.busTo.z-m.busFrom.z)*te;
   if(jetcarGateOpen(x,z))best={x:x,z:z,t:t};
   else if(best&&t>best.t+.02)break;
  }
  return best;
 }catch(e){return null}
}
if(typeof jumpFromBus==="function"){
 var origJump=jumpFromBus;
 jumpFromBus=function(e,force){
  var wasDropped=e&&e.dropped;
  var r=origJump(e,force);
  try{
   if(force&&e&&e.dropped&&!wasDropped&&
      typeof jetcarGateOpen==="function"&&
      !jetcarGateOpen(e.pos.x,e.pos.z)){
    var p=lastGateOpenPoint();
    if(p){e.pos.x=p.x;e.pos.z=p.z;
     api.stats.autoDropBacktracks++}
   }
  }catch(err){api.lastError=String(err&&err.message||err).slice(0,160)}
  return r;
 };
 try{window.jumpFromBus=jumpFromBus}catch(e){}
}
function nearestDryLand(x,z){
 var best=null,bestD=1e12;
 for(var ring=20;ring<=320;ring+=20){
  for(var a=0;a<16;a++){
   var px=x+Math.cos(a/16*Math.PI*2)*ring;
   var pz=z+Math.sin(a/16*Math.PI*2)*ring;
   if(typeof groundH!=="function")return null;
   if(groundH(px,pz)>1.4&&
      (typeof isWaterPoint!=="function"||!isWaterPoint(px,pz))){
    var d=ring;
    if(d<bestD){bestD=d;best={x:px,z:pz}}
   }
  }
  if(best)return best;
 }
 return best;
}
function waterGuard(ch,opts,dt){
 try{
  if(typeof G==="undefined"||!G.match||!G.match.player)return;
  var p=G.match.player;
  if(p.char!==ch||p.state!=="fall"||!p.pos)return;
  if(typeof groundH!=="function"||typeof isWaterPoint!=="function")
   return;
  var gy=groundH(p.pos.x,p.pos.z);
  var alt=p.pos.y-gy;
  if(alt>90||alt<2)return;
  /* projected landing with current input */
  var fwd=0,str=0;
  if(typeof input!=="undefined"&&input){
   fwd=(typeof keyDown==="function"&&keyDown("forward")?1:0)-
       (typeof keyDown==="function"&&keyDown("back")?1:0)+
       (-input.padMoveY||0)+(input.touchMoveY||0);
   str=(typeof keyDown==="function"&&keyDown("right")?1:0)-
       (typeof keyDown==="function"&&keyDown("left")?1:0)+
       (input.padMoveX||0)+(input.touchMoveX||0);
  }
  var sp=p.skywingOpen?19.5:31,vy=p.skywingOpen?-6.2:-38;
  var tFall=Math.max(0,alt/Math.abs(vy));
  var fx=0,fz=0;
  if(typeof input!=="undefined"&&input){
   fx=-Math.sin(input.yaw);fz=-Math.cos(input.yaw);
  }
  var rx=-fz,rz=fx;
  var lx=p.pos.x+(fx*fwd+rx*str)*sp*tFall;
  var lz=p.pos.z+(fz*fwd+rz*str)*sp*tFall;
  if(!isWaterPoint(lx,lz)&&groundH(lx,lz)>0.6)return;
  var land=nearestDryLand(lx,lz);
  if(!land)return;
  var dx=land.x-p.pos.x,dz=land.z-p.pos.z;
  var d=Math.sqrt(dx*dx+dz*dz);
  if(d<3)return;
  var step=Math.min(d,9*dt);
  p.pos.x+=dx/d*step;p.pos.z+=dz/d*step;
  api.stats.waterGuards++;
 }catch(e){}
}
api.lastGateOpenPoint=lastGateOpenPoint;
api.nearestDryLand=nearestDryLand;


/* ================= 4. CAMERA CLOSER + GUN IN HAND =================
   Video: character tiny/far (5.4m at FOV62, focus above head),
   gun floating away from hands (holder placed from game-bone
   hand, v5 hero hand is elsewhere after mirrored sync). */
function snapGunToHand(ch,opts){
 try{
  if(!ch||!ch.gunHolder||!ch.gunKind||!ch.body)return;
  if(ch.gunKind.indexOf("item:")===0)return;
  if(opts&&(opts.dead))return;
  var bones=null;
  if(ch.__v5hf){
   var rec=ch.__v5hf;
   var rig=rec.current==="lod"&&rec.lod?rec.lod:rec.hero;
   if(rig&&rig.bones)bones=rig.bones;
  }
  if(!bones)bones=ch.glbBones;
  if(!bones||!bones.RightHand)return;
  bones.RightHand.updateWorldMatrix(true,false);
  var hw=bones.RightHand.getWorldPosition(new THREE.Vector3());
  ch.body.updateWorldMatrix(true,false);
  var local=ch.body.worldToLocal(hw.clone());
  if(local.y<.35||local.y>2.1)return;
  ch.gunHolder.position.copy(local);
  api.stats.gunSnaps=(api.stats.gunSnaps||0)+1;
 }catch(e){}
}
api.snapGunToHand=snapGunToHand;
if(typeof updateCamera==="function"){
 var origCam=updateCamera;
 updateCamera=function(dt){
  var r=origCam(dt);
  try{
   if(typeof G==="undefined"||!G.match||!G.match.player)return r;
   if(["play","drop","spawn"].indexOf(G.state)<0)return r;
   if(G.match.spectating)return r;
   var p=G.match.player;
   var target=(typeof input!=="undefined"&&input.ads)?2.3:
    p.state==="fall"?6.2:3.9;
   if(typeof camDist!=="undefined"&&camDist>target){
    var pivot=new THREE.Vector3(p.pos.x,
     p.pos.y+1.7-((typeof input!=="undefined"&&input.crouchAmt)||0)*.5,
     p.pos.z);
    var right=new THREE.Vector3(
     Math.cos(input.yaw),0,-Math.sin(input.yaw));
    pivot.addScaledVector(right,
     (typeof input!=="undefined"&&input.ads)?.8:.45);
    var dir=camera.position.clone().sub(pivot);
    var len=dir.length();
    if(len>target){
     dir.normalize();
     camera.position.copy(pivot).addScaledVector(dir,target);
     camDist=target;
     var look=pivot.clone().addScaledVector(camDir(),14);
     camera.lookAt(look);
     api.stats.cameraPulls=(api.stats.cameraPulls||0)+1;
    }
   }
  }catch(e){api.lastError=String(e&&e.message||e).slice(0,160)}
  return r;
 };
 try{window.updateCamera=updateCamera}catch(e){}
}

/* ================= animateChar outermost ================= */
if(typeof animateChar==="function"){
 var prevAnimate=animateChar;
 animateChar=function(ch,speed,t,aiming,knocked,opts){
  var r=prevAnimate(ch,speed,t,aiming,knocked,opts);
  if(api.enabled&&ch&&!knocked&&!(opts&&opts.dead)){
   try{clampHeadPose(ch)}catch(e){
    api.lastError=String(e&&e.message||e).slice(0,160)}
  }
  if(api.enabled&&ch&&!knocked)snapGunToHand(ch,opts);
  if(api.enabled&&opts&&(opts.airborne||opts.skywing)){
   waterGuard(ch,opts,cl(opts.dt||.016,.001,.3));
  }
  return r;
 };
 try{window.animateChar=animateChar}catch(e){}
}
api.diagnostics=function(){
 var d={version:api.version,enabled:api.enabled,stats:api.stats,
  lastError:api.lastError};
 try{
  d.quality=(typeof G!=="undefined"&&G)?
   {selected:G.quality,applied:G.appliedQuality,
    resScale:G.resScale}:null;
  d.pixelRatio=(typeof renderer!=="undefined"&&renderer)?
   renderer.getPixelRatio():null;
  d.canvas=(typeof renderer!=="undefined"&&renderer)?
   [renderer.domElement.width,renderer.domElement.height]:null;
  d.floor=floorRatio();
 }catch(e){}
 return d;
};
if(typeof console!=="undefined")
 console.log("[head-quality-drop] layer active",api.version);
}catch(e){
 if(typeof window!=="undefined"&&window.console)
  console.warn("[head-quality-drop] skipped",e&&e.message);
}})();
