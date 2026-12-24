const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/public/game.html','utf8');
const ids=['throwGrenade','tossGrenade','grenadeThrowLong','throwCrouch','crouchIdle','standingIdle','standingJump','pickupClip','kneelIdle','kneelStandPistol','kneelStandRifle','standKneelPistol','standKneelRifle','kneeling','drinking','reloadRifle','reloadShotgun','reloadPistol','reloadKneel','gettingUp','fallingDown','dying','crawling'];
let pass=0;
for(const id of ids){
  const m=html.match(new RegExp('"'+id+'":\\[([\\d.]+),(\\d+),(\\d+),"([A-Za-z0-9+/=]+)"\\]'));
  assert(m,'missing clip '+id);
  const buf=Buffer.from(m[4],'base64');
  assert.strictEqual(buf.length,parseInt(m[2])*45,id+' stride');
  assert(parseFloat(m[1])>0.3,id+' dur');
  pass++;
}
for(const needle of ['opts.throwAge','opts.reloadProg','channelAge:e.channel','st.getUpAge','__mxChannelClip','__mxReloadClip','id:"crawling"','id:"dying"','Version 1.0'])
  {assert(html.includes(needle),'missing '+needle);pass++;}
assert(!/swimming/i.test(html.split('var RAW={')[1].split('};')[0]),'no swimming clip');
console.log('mixamo-v10: '+pass+' passed');
