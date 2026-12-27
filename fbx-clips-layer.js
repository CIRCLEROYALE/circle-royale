/* ================================================================
   CIRCLE ROYALE — FBX FULL-CLIP PLAYBACK LAYER (fix task A)
   Inject fbx-clips-data.js THEN this file as the LAST scripts
   before </body> (outermost animateChar wrapper). Do not edit the
   HTML copies from here; the integrator injects both files.

   Why: Slice 18 deleted Mixamo clip playback and replaced gait
   with a 5-point procedural curve; later layers stayed procedural,
   so Marke's FBXs were not what played. This layer restores real
   clip playback: 68 of his FBXs converted at native 30 fps (every
   keyframe, see fbx-clips-staging/convert-fbx-clips.py), retargeted
   as character-space delta quats on the shared 22-bone rig, root
   XZ travel stripped, loops seamless (authored dup last frame
   dropped, wrap interpolation otherwise).

   Per frame: prev chain poses first (procedural + RigSpec + skin
   anchors, unchanged), then this layer selects a clip from the
   same opts the entity loop already passes (speed/moveF/moveS/
   crouch/airborne/vy/skywing/knocked/healing/revive/pickup/
   throwAge/reloading/reloadProg/channelAge/hp/dt), crossfades
   (smootherstep, interrupted-transition pose snapshot, gait phase
   kept across locomotion swaps), applies the blended pose to GLB
   bones + proxies, re-runs RigSpec gun placement (arms restored
   from the clip; channel/reload arms stay clip-owned via the
   existing __mxChannelClip/__mxReloadClip flags), then re-syncs
   v5 / char-v6 / premium-8 skin anchors to the clip pose.
   Player, bots, remotes and lobby share this one path.

   Still procedural (honest list): dead (existing mx36 death clips
   + procedural), riding (no horse clip in his pack), skywing arms
   (hands-on-handles IK over the Flying clip body/legs), gun prop
   placement + equip dip (RigSpec), recoil (RigSpec holder), aim
   pitch (holder only). Celebration clips excluded at conversion,
   no axe/building/swimming added.
   ================================================================ */
(function(){try{
if(typeof window!=="undefined"&&window.__crFbxClips)return;

/* ================= PURE CORE (unit-tested in Node) ================= */
var STRIDE=91;
var BONES=["Hips","Spine","Spine1","Spine2","Neck","Head",
 "LeftShoulder","LeftArm","LeftForeArm","LeftHand",
 "RightShoulder","RightArm","RightForeArm","RightHand",
 "LeftUpLeg","LeftLeg","LeftFoot","LeftToeBase",
 "RightUpLeg","RightLeg","RightFoot","RightToeBase"];
function cl(v,a,b){return Math.max(a,Math.min(b,v))}
function sm01(x){x=cl(x,0,1);return x*x*x*(x*(x*6-15)+10)}

function decodeClips(raw){
 var clips={};
 if(!raw||!raw.clips)return clips;
 Object.keys(raw.clips).forEach(function(id){
  var r=raw.clips[id],bin=atob(r[3]),data=new Int8Array(bin.length);
  for(var i=0;i<bin.length;i++)data[i]=bin.charCodeAt(i)<<24>>24;
  clips[id]={dur:r[0],n:r[1],loop:!!r[2],data:data};
 });
 return clips;
}
function frameAt(c,i,out){
 var o=i*STRIDE,d=c.data;
 out[0]=d[o]/100;out[1]=d[o+1]/100+1;out[2]=d[o+2]/100;
 for(var j=3;j<STRIDE;j++)out[j]=d[o+j]/127;
 return out;
}
function normQ(a,o){
 var l=Math.sqrt(a[o]*a[o]+a[o+1]*a[o+1]+a[o+2]*a[o+2]+a[o+3]*a[o+3])||1;
 a[o]/=l;a[o+1]/=l;a[o+2]/=l;a[o+3]/=l;
}
function slerpQ(a,ao,b,bo,w,out,oo){
 var dot=a[ao]*b[bo]+a[ao+1]*b[bo+1]+a[ao+2]*b[bo+2]+a[ao+3]*b[bo+3];
 var s=1;if(dot<0){dot=-dot;s=-1}
 if(dot>.9995){
  for(var i=0;i<4;i++)out[oo+i]=a[ao+i]+(s*b[bo+i]-a[ao+i])*w;
 }else{
  var th=Math.acos(Math.min(1,dot)),sn=Math.sin(th);
  var wa=Math.sin((1-w)*th)/sn,wb=Math.sin(w*th)/sn;
  for(var i=0;i<4;i++)out[oo+i]=wa*a[ao+i]+wb*s*b[bo+i];
 }
 normQ(out,oo);
}
var _fa=new Float32Array(STRIDE),_fb=new Float32Array(STRIDE);
function sampleClip(clips,id,time,out){
 var c=clips[id];if(!c)return null;
 out=out||new Float32Array(STRIDE);
 var t=time;
 if(c.loop){t=t%c.dur;if(t<0)t+=c.dur}
 else t=cl(t,0,c.dur);
 var pos=c.loop?(t/c.dur*c.n):(c.n>1?t/c.dur*(c.n-1):0);
 var i0=Math.floor(pos),frac=pos-i0;
 var i1=c.loop?(i0+1)%c.n:Math.min(c.n-1,i0+1);
 i0=c.loop?i0%c.n:Math.min(c.n-1,i0);
 frameAt(c,i0,_fa);frameAt(c,i1,_fb);
 for(var j=0;j<3;j++)out[j]=_fa[j]+(_fb[j]-_fa[j])*frac;
 for(var b=0;b<22;b++)slerpQ(_fa,3+b*4,_fb,3+b*4,frac,out,3+b*4);
 return out;
}
/* blend two stride-91 poses; maskW: optional per-bone weight scale
   (array 22, 0..1) multiplied into w — hit overlay uses upper body. */
function blendPose(a,b,w,maskW,out){
 out=out||new Float32Array(STRIDE);
 for(var j=0;j<3;j++)out[j]=a[j]+(b[j]-a[j])*w;
 for(var i=0;i<22;i++){
  var ww=maskW?w*maskW[i]:w,o=3+i*4;
  if(ww<=0){for(var k=0;k<4;k++)out[o+k]=a[o+k];normQ(out,o)}
  else slerpQ(a,o,b,o,ww,out,o);
 }
 return out;
}
function gunKindOfKind(kind){
 if(!kind||kind.indexOf("item:")===0)return null;
 if(kind==="pistol")return "pistol";
 if(kind==="rocket"||kind==="blizzard"||kind==="snowball")return "rocket";
 return "rifle";
}
/* native ground speed (m/s) each locomotion loop was authored at;
   playback rate = speed/native keeps feet planted, clamped. */
var NATIVE={walk:1.4,walkBack:1.2,walkStrafeL:1.2,walkStrafeR:1.2,
 jog:3.2,jogBack:2.6,jogStrafeL:2.8,jogStrafeR:2.8,run:5.5,runBack:4.5,
 sprint:8.5,unarmedWalk:1.5,unarmedRun:5.0,rifleWalk:1.6,rifleRun:5.2,
 rifleRunAlt:5.2,rifleRunBack:4.2,strafeL:4.5,strafeR:4.5,
 crouchWalk:1.6,crouchWalkAlt:1.6,crouchBack:1.3,crouchLeft:1.3,
 crouchRight:1.3,crawl:1.1};
function locoRate(id,speed){
 var n=NATIVE[id];if(!n)return 1;
 return cl(speed/n,.55,1.75);
}
/* Pure state selection. inp: plain opts snapshot + tracker fields.
   Returns {id,mode:"loop"|"once"|"progress",rate,progress,blend}
   or null when procedural/existing systems own the state. */
function selectClip(inp){
 var speed=inp.speed||0,moveF=inp.moveF==null?1:inp.moveF,
     moveS=inp.moveS||0,crouch=cl(inp.crouch||0,0,1),
     kind=gunKindOfKind(inp.gunKind),aiming=!!inp.aiming;
 if(inp.dead||inp.riding)return null;
 if(inp.getUpAge!=null&&inp.getUpAge<1.3)
  return{id:"getUp",mode:"progress",progress:cl(inp.getUpAge/1.3,0,1),blend:.12};
 if(inp.knocked){
  if(speed>.35)return{id:"crawl",mode:"loop",rate:locoRate("crawl",speed),blend:.2};
  if((inp.knockT||0)<2.27)
   return{id:"fallingDown",mode:"progress",progress:cl((inp.knockT||0)/2.27,0,1),blend:.15};
  return{id:"crawl",mode:"loop",rate:.22,blend:.3};
 }
 if(inp.skywing)return{id:"fly",mode:"loop",rate:1,blend:.3,skywingArms:true};
 if(inp.throwAge!=null){
  var tid=crouch>.45?"throwGrenade2":aiming?"throwGrenade":
          speed>4?"tossGrenade":"throw";
  return{id:tid,mode:"progress",progress:cl(inp.throwAge/.85,0,1),blend:.1,channel:true};
 }
 if(inp.revive){
  var rp=cl((inp.channelAge||0)/Math.max(.1,inp.channelTotal||5),0,1);
  var stand=kind==="pistol"?"pistolStandKneel":"rifleStandKneel",
      up=kind==="pistol"?"pistolKneelStand":"rifleKneelStand",
      idleK=kind==="pistol"?"pistolKneelIdle":"kneel";
  if(rp<.12)return{id:stand,mode:"progress",progress:rp/.12,blend:.12,channel:true};
  if(rp>.88)return{id:up,mode:"progress",progress:(rp-.88)/.12,blend:.12,channel:true};
  return{id:idleK,mode:"loop",rate:1,blend:.2,channel:true};
 }
 if(inp.healing){
  var ck=(inp.channelItemKind||"")+"";
  var drink=ck.indexOf("shard")>=0||ck.indexOf("aegis")>=0||
            ck.indexOf("shield")>=0||ck.indexOf("drink")>=0;
  if(drink)return{id:"drink",mode:"progress",
   progress:cl((inp.channelAge||0)/Math.max(.1,inp.channelTotal||4),0,1),
   blend:.15,channel:true};
  return{id:kind==="pistol"?"pistolKneelIdle":"kneel",mode:"loop",
   rate:1,blend:.2,channel:true};
 }
 if(inp.pickup)
  return{id:"pickup",mode:"progress",
   progress:cl((inp.pickupAge||0)/.5,0,1),blend:.1,channel:true};
 if(inp.reloading&&kind){
  /* Reload.fbx is a KNEELING reload (hips 0.40m, capture-checked);
     standing variants: Reloading / Reload (1) / Reload (2) */
  var rid=crouch>.45?"reload":kind==="pistol"?"reload2":
          kind==="rocket"||inp.gunKind==="pump"?"reload1":"reloading";
  return{id:rid,mode:"progress",
   progress:cl(inp.reloadProg!=null?inp.reloadProg:0,0,1),
   blend:.12,channel:true,reload:true};
 }
 if(inp.airborne){
  var vy=inp.vy||0,airT=inp.airT||0;
  if(vy>1){
   if(speed>6)return{id:"runJump",mode:"progress",progress:cl(airT/.85,0,1),blend:.1};
   if(speed>3)return{id:"walkJump",mode:"progress",progress:cl(airT/.95,0,1),blend:.1};
   return{id:"standJump",mode:"progress",progress:cl(airT/1.1,0,1),blend:.1};
  }
  if(vy<-16)return{id:"falling",mode:"progress",progress:cl(airT/4.5,0,1),blend:.25};
  if(vy<-10)return{id:"freeFall",mode:"progress",progress:cl(airT/3.57,0,1),blend:.25};
  if(airT>.5&&speed>6)return{id:"runJump",mode:"progress",progress:cl(airT/.85,0,1),blend:.15};
  return{id:kind?"fallIdle":"fallLoop",mode:"loop",rate:1,blend:.2};
 }
 if(inp.landAge!=null&&inp.landAge<.55){
  var lid=(inp.landVy||0)<-12?"land":(inp.landVy||0)<-8?"fallLand":"landFast";
  return{id:lid,mode:"progress",progress:cl(inp.landAge/.55,0,1),blend:.08};
 }
 /* grounded locomotion / idle */
 var back=moveF<-.35,strafe=Math.abs(moveS)>.55&&Math.abs(moveF)<.75;
 if(crouch>.45){
  if(speed<.55){
   if(aiming&&kind)return{id:"crouchAimIdle",mode:"loop",rate:1,blend:.2};
   return{id:kind?"crouchIdle":"crouchIdleU",mode:"loop",rate:1,blend:.2};
  }
  var cid=back?"crouchBack":strafe?(moveS>0?"crouchRight":"crouchLeft"):
          kind?"crouchWalk":"crouchWalkAlt";
  return{id:cid,mode:"loop",rate:locoRate(cid,speed),blend:.16,loco:true};
 }
 if(speed<.55){
  if(aiming&&kind==="rifle")return{id:"rifleAimIdle",mode:"loop",rate:1,blend:.18};
  if(kind==="rifle")return{id:"rifleIdle",mode:"loop",rate:1,blend:.22};
  if(kind)return{id:"holdIdle",mode:"loop",rate:1,blend:.22};
  var seed=inp.seed||0;
  if(seed%7===3)return{id:"lookAround",mode:"loop",rate:1,blend:.3};
  if(seed%3===1)return{id:"idleStand",mode:"loop",rate:1,blend:.25};
  return{id:"idle",mode:"loop",rate:1,blend:.25};
 }
 var id;
 if(speed<2.6){ /* walk band */
  id=back?"walkBack":strafe?(moveS>0?"walkStrafeR":"walkStrafeL"):
     kind==="rifle"?"rifleWalk":kind?"walk":"unarmedWalk";
 }else if(speed<4.6){ /* jog band */
  id=back?"jogBack":strafe?(moveS>0?"jogStrafeR":"jogStrafeL"):
     kind==="rifle"?"rifleWalk":kind?"jog":"jog";
  if(id==="rifleWalk")return{id:id,mode:"loop",rate:locoRate(id,speed),blend:.16,loco:true};
 }else if(speed<8.6){ /* run band */
  id=back?(kind==="rifle"?"rifleRunBack":"runBack"):
     strafe?(moveS>0?"strafeR":"strafeL"):
     kind==="rifle"?"rifleRun":kind?"run":"unarmedRun";
 }else{ /* sprint band */
  id=back?"runBack":strafe?(moveS>0?"strafeR":"strafeL"):
     kind==="rifle"?"rifleRunAlt":"sprint";
 }
 return{id:id,mode:"loop",rate:locoRate(id,speed),blend:.16,loco:true};
}
var HIT_MASK=BONES.map(function(n){
 return /Arm|Hand|Shoulder|Spine|Neck|Head|Hips/.test(n)?1:.25;
});

var api={version:"1.0-fbx-clips",clips:[],frames:0,applied:0,
 decodeClips:decodeClips,sampleClip:sampleClip,blendPose:blendPose,
 selectClip:selectClip,locoRate:locoRate,BONES:BONES,STRIDE:STRIDE,
 state:function(ch){var st=ch&&ch.__fbx;return st?
  {cur:st.cur,prev:st.prev,blend:st.blend,phase:st.phase,
   hitAge:st.hitAge,airT:st.airT}:null},
 trigger:function(ch,name){
  if(!ch)return false;
  var st=ch.__fbx||(ch.__fbx=newTracker());
  if(name==="hit"||name==="hitLarge"){st.hitId=name;st.hitAge=0;return true}
  if(name==="getUp"){st.getUpAge=0;return true}
  return false;
 }};
if(typeof window!=="undefined")window.__crFbxClips=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;

function newTracker(){
 return{cur:null,prev:null,blend:1,blendDur:.18,phase:Math.random(),
  time:0,pose:new Float32Array(STRIDE),from:new Float32Array(STRIDE),
  target:new Float32Array(STRIDE),seed:(Math.random()*997)|0,
  airT:0,prevAir:false,prevVy:0,landAge:null,landVy:0,
  prevKnocked:false,getUpAge:null,prevHp:null,hitId:null,hitAge:null,
  hasPose:false};
}

/* ================= ADAPTER (outermost wrapper) ================= */
if(typeof window==="undefined"||typeof animateChar!=="function"||
   typeof THREE==="undefined"){
 api.note="core only: animateChar/THREE not present (Node test)";
 return;
}
var CLIPS=decodeClips(window.__crFbxClipData);
api.clips=Object.keys(CLIPS);
api.frames=api.clips.reduce(function(s,id){return s+CLIPS[id].n},0);
if(!api.clips.length){api.note="no clip data: inject fbx-clips-data.js first";return}

var REST_DIR={Hips:[0,1,0],Spine:[0,1,0],Spine1:[0,1,0],Spine2:[0,1,0],
 Neck:[0,1,0],Head:[0,1,0],LeftShoulder:[1,0,0],LeftArm:[1,0,0],
 LeftForeArm:[1,0,0],LeftHand:[1,0,0],RightShoulder:[-1,0,0],
 RightArm:[-1,0,0],RightForeArm:[-1,0,0],RightHand:[-1,0,0],
 LeftUpLeg:[0,-1,0],LeftLeg:[0,-1,0],LeftFoot:[0,0,1],LeftToeBase:[0,0,1],
 RightUpLeg:[0,-1,0],RightLeg:[0,-1,0],RightFoot:[0,0,1],RightToeBase:[0,0,1]};
var ARM_BONES=["LeftShoulder","LeftArm","LeftForeArm","LeftHand",
 "RightShoulder","RightArm","RightForeArm","RightHand"];
var _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),
    _pq=new THREE.Quaternion(),_gq=new THREE.Quaternion(),
    _v=new THREE.Vector3(),_v2=new THREE.Vector3();
function quatAt(d,boneIdx,out){
 var o=3+boneIdx*4;
 return out.set(d[o],d[o+1],d[o+2],d[o+3]).normalize();
}
function dirAt(d,name,out){
 var idx=BONES.indexOf(name),rd=REST_DIR[name];
 quatAt(d,idx,_q);
 return out.set(rd[0],rd[1],rd[2]).applyQuaternion(_q).normalize();
}
function dirBasisQ(dir,ref,out){
 var y=_v.copy(dir).multiplyScalar(-1).normalize();
 var z=_v2.copy(ref).sub(y.clone().multiplyScalar(ref.dot(y)));
 if(z.lengthSq()<.001)z.set(0,1,0).sub(y.clone().multiplyScalar(y.y));
 if(z.lengthSq()<.001)z.set(1,0,0);
 z.normalize();
 var x=new THREE.Vector3().crossVectors(y,z).normalize();
 z.crossVectors(x,y).normalize();
 return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}
function applyPose(ch,d){
 var hipsQ=quatAt(d,0,new THREE.Quaternion());
 var chestQ=quatAt(d,3,new THREE.Quaternion());
 var chestFwd=new THREE.Vector3(0,0,1).applyQuaternion(chestQ);
 if(ch.glbBones&&ch.glbRest){
  ch.body.position.set(d[0],d[1]-1.0304,d[2]);
  ch.body.quaternion.identity();
  ch.group.getWorldQuaternion(_gq);
  for(var i=0;i<22;i++){
   var name=BONES[i],b=ch.glbBones[name],r=ch.glbRest[name];
   if(!b||!r)continue;
   quatAt(d,i,_q);
   _q2.copy(_gq).multiply(_q).multiply(r.wq);
   b.parent.updateWorldMatrix(true,false);
   b.parent.getWorldQuaternion(_pq).invert();
   b.quaternion.copy(_pq.multiply(_q2));
  }
 }else{
  ch.body.quaternion.copy(hipsQ);
  ch.body.position.set(d[0],d[1],d[2])
   .sub(new THREE.Vector3(0,1,0).applyQuaternion(hipsQ));
 }
 /* proxies (gun IK fallback, capture, non-GLB characters).
    armL/legL proxies are anatomical Right, armR/legR Left. */
 var hipsInv=hipsQ.clone().invert(),glb=!!ch.glbBones;
 function limb(parentObj,childObj,upper,fore){
  if(!parentObj)return null;
  var qU=dirBasisQ(dirAt(d,upper,new THREE.Vector3()),chestFwd,
                   new THREE.Quaternion());
  var qF=dirBasisQ(dirAt(d,fore,new THREE.Vector3()),chestFwd,
                   new THREE.Quaternion());
  parentObj.quaternion.copy(glb?qU:hipsInv.clone().multiply(qU));
  if(childObj)childObj.quaternion.copy(qU.clone().invert().multiply(qF));
  return qF;
 }
 limb(ch.armL,ch.elbowL,"RightArm","RightForeArm");
 limb(ch.armR,ch.elbowR,"LeftArm","LeftForeArm");
 limb(ch.legL,ch.kneeL,"RightUpLeg","RightLeg");
 limb(ch.legR,ch.kneeR,"LeftUpLeg","LeftLeg");
 if(ch.torso)ch.torso.quaternion.copy(glb?chestQ:
  hipsInv.clone().multiply(chestQ));
 if(ch.head)ch.head.quaternion.copy(glb?quatAt(d,5,new THREE.Quaternion()):
  hipsInv.clone().multiply(quatAt(d,5,new THREE.Quaternion())));
 ch.__fbxPose=d;
}
function snapshotArms(ch){
 if(!ch.glbBones)return null;
 var s={};
 ARM_BONES.forEach(function(n){
  if(ch.glbBones[n])s[n]=ch.glbBones[n].quaternion.clone()});
 s._armL=ch.armL&&ch.armL.quaternion.clone();
 s._elbowL=ch.elbowL&&ch.elbowL.quaternion.clone();
 s._armR=ch.armR&&ch.armR.quaternion.clone();
 s._elbowR=ch.elbowR&&ch.elbowR.quaternion.clone();
 return s;
}
function restoreArms(ch,s){
 if(!s)return;
 ARM_BONES.forEach(function(n){
  if(s[n]&&ch.glbBones[n])ch.glbBones[n].quaternion.copy(s[n])});
 if(s._armL)ch.armL.quaternion.copy(s._armL);
 if(s._elbowL)ch.elbowL.quaternion.copy(s._elbowL);
 if(s._armR)ch.armR.quaternion.copy(s._armR);
 if(s._elbowR)ch.elbowR.quaternion.copy(s._elbowR);
}
function resyncSkins(ch,t,speed){
 try{if(window.__crV5Skins&&ch.__v5)window.__crV5Skins.sync(ch,true)}catch(e){}
 /* force=true: the distance gate would otherwise alternate anchors
    between the procedural pose (prev chain) and the clip pose;
    animateChar itself is already anim-rate LOD tiered upstream */
 try{if(window.__crCharV6&&ch.__pipe6)
  window.__crCharV6.update(ch,t,speed,true)}catch(e){}
 try{if(window.__crCharPremium&&ch.__premium8)
  window.__crCharPremium.update(ch,t,speed,true)}catch(e){}
}

var prevAnimate=animateChar;
animateChar=function(ch,speed,t,aiming,knocked,opts){
 opts=opts||{};
 var dt=cl(opts.dt||.016,.001,.3);
 if(!ch||!ch.body)return prevAnimate(ch,speed,t,aiming,knocked,opts);
 var st=ch.__fbx||(ch.__fbx=newTracker());
 /* tracker updates (air/land/get-up/hit from existing signals) */
 var airborne=!!opts.airborne;
 if(airborne)st.airT+=dt;else{
  if(st.prevAir&&(st.prevVy<-3||(opts.landT||0)>0)){
   st.landAge=0;st.landVy=st.prevVy;
  }
  st.airT=0;
 }
 if(st.landAge!=null){st.landAge+=dt;if(st.landAge>.6)st.landAge=null}
 st.prevAir=airborne;st.prevVy=opts.vy||0;
 if(st.prevKnocked&&!knocked&&!opts.dead)st.getUpAge=0;
 st.prevKnocked=!!knocked;
 if(st.getUpAge!=null){st.getUpAge+=dt;if(st.getUpAge>1.35)st.getUpAge=null}
 if(opts.hp!=null){
  if(st.prevHp!=null&&!knocked&&!opts.dead){
   var drop=st.prevHp-opts.hp;
   if(drop>=26){st.hitId="hitLarge";st.hitAge=0}
   else if(drop>=6){st.hitId="hit";st.hitAge=0}
  }
  st.prevHp=opts.hp;
 }
 if(st.hitAge!=null){st.hitAge+=dt;
  if(st.hitAge>(CLIPS[st.hitId]?CLIPS[st.hitId].dur:.5))st.hitAge=null}

 var sel=selectClip({
  speed:speed||0,moveF:opts.moveF,moveS:opts.moveS,crouch:opts.crouch,
  gunKind:ch.gunKind,aiming:aiming,knocked:knocked,dead:opts.dead,
  riding:opts.riding,skywing:opts.skywing,airborne:airborne,vy:opts.vy,
  airT:st.airT,landAge:st.landAge,landVy:st.landVy,
  throwAge:opts.throwAge,revive:opts.revive,healing:opts.healing,
  channelItemKind:opts.channelItemKind,channelAge:opts.channelAge,
  channelTotal:opts.channelTotal,pickup:opts.pickup,
  pickupAge:opts.pickupAge,reloading:opts.reloading,
  reloadProg:opts.reloadProg,knockT:opts.knockT,
  getUpAge:st.getUpAge,seed:st.seed});
 /* flags BEFORE prev chain so its RigSpec slings/rides instead of
    IK-ing arms over the channel/reload clip pose */
 ch.__mxChannelClip=!!(sel&&sel.channel);
 ch.__mxReloadClip=!!(sel&&sel.reload);
 var r=prevAnimate(ch,speed,t,aiming,knocked,opts);
 if(!sel||!CLIPS[sel.id])return r;
 try{
  var clip=CLIPS[sel.id];
  if(st.cur!==sel.id){
   if(st.hasPose)st.from.set(st.pose);
   st.prev=st.cur;st.cur=sel.id;st.blend=st.hasPose?0:1;
   st.blendDur=sel.blend||.18;st.time=0;
   /* locomotion swaps keep gait phase; others restart */
   if(!sel.loco)st.phase=0;
  }
  var sampleT;
  if(sel.mode==="progress"){
   sampleT=cl(sel.progress||0,0,1)*clip.dur;
   st.phase=clip.dur?sampleT/clip.dur:0;
  }else{
   var rate=sel.rate||1;
   st.phase=(st.phase+dt*rate/clip.dur)%1;
   if(st.phase<0)st.phase+=1;
   sampleT=st.phase*clip.dur;
  }
  sampleClip(CLIPS,sel.id,sampleT,st.target);
  /* hit overlay: upper-body weighted blend over locomotion/idle */
  if(st.hitAge!=null&&CLIPS[st.hitId]&&!sel.channel&&!knocked){
   var hd=CLIPS[st.hitId].dur,hu=cl(st.hitAge/hd,0,1);
   var hw=Math.sin(hu*Math.PI)*.8;
   var hitPose=sampleClip(CLIPS,st.hitId,st.hitAge,new Float32Array(STRIDE));
   blendPose(st.target,hitPose,hw,HIT_MASK,st.target);
  }
  if(st.blend<1){
   st.blend=Math.min(1,st.blend+dt/Math.max(.03,st.blendDur));
   blendPose(st.from,st.target,sm01(st.blend),null,st.pose);
  }else st.pose.set(st.target);
  st.hasPose=true;
  applyPose(ch,st.pose);
  api.applied++;
  /* gun: RigSpec places the prop; clip keeps the arms */
  if(window.RigSpec&&RigSpec.solveFinal&&!knocked&&!opts.dead){
   if(sel.channel||sel.reload){
    RigSpec.solveFinal(ch,speed,t,aiming,knocked,opts);
   }else if(sel.skywingArms){
    RigSpec.solveFinal(ch,speed,t,aiming,knocked,opts);
   }else if(ch.gunKind&&ch.gunKind.indexOf("item:")!==0){
    /* IK owns arms when gun equipped (audit Dec 27): clip arms
       cannot reach both grip+foregrip, restoring them floated gun */
    RigSpec.solveFinal(ch,speed,t,aiming,knocked,opts);
    /* nudge holder grip toward the clip's trigger hand, barrel
       orientation stays RigSpec's (never guessed from hands) */
    try{
     var hand=RigSpec.handPosBody(ch,true);
     if(hand&&ch.gunHolder&&hand.y>.4)
      ch.gunHolder.position.lerp(hand,.45);
    }catch(e){}
   }else if(ch.gunKind){
    RigSpec.solveFinal(ch,speed,t,aiming,knocked,opts);
   }
  }
  resyncSkins(ch,t,speed);
 }catch(e){
  if(window.console)console.warn("[fbx-clips]",e&&e.message);
 }
 return r;
};
animateChar.__crFbxClips=1;
api.CLIPS=CLIPS;
}catch(e){
 if(typeof window!=="undefined"&&window.console)
  console.warn("[fbx-clips] skipped",e&&e.message);
}})();
