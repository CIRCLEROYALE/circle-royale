const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/public/game.html','utf8');
const ids=['injuredIdle','injuredHurting','injuredStumble','injuredWalk','injuredRun','injuredWalkBack','injuredRunBack','injuredTurnL','injuredTurnR','axeSwingH','axeSwingDown','axeSwingBack','axeSwing360H','axeSwing360L','axeCombo1','axeCombo2','axeCombo3','axeJumpAttack','axeIdle','axeWalk','axeRun'];
let pass=0;
for(const id of ids){
  const m=html.match(new RegExp('"'+id+'":\\[([\\d.]+),(\\d+),(\\d+),"([A-Za-z0-9+/=]+)"\\]'));
  assert(m,'missing clip '+id);
  assert.strictEqual(Buffer.from(m[4],'base64').length,parseInt(m[2])*45,id+' stride');
  assert(parseFloat(m[1])>0.3,id+' dur'); pass++;
}
for(const needle of ['opts.hp<55','opts.hp<35','opts.hp<18','"injuredWalkBack":"injuredWalk"','"injuredRunBack":"injuredRun"',
 'axeSwingH','axeSwingDown','axeSwingBack','axeSwing360L','axeJumpAttack','id:"axeIdle"',
 'e.swingCombo','e.swingT=.8','damage(o,20,e,"Axe",false)','hp:e.hp','__crAxe','crAxeProcedural',
 'horseRiding:"procedural"','Version 1.0','am.innerHTML="AXE"','"Axe"'])
  {assert(html.includes(needle),'missing '+needle);pass++;}
assert(!html.includes('Strike Tool'),'Strike Tool renamed to Axe');pass++;
assert(!/swimming/i.test(html.split('var RAW={')[1].split('};')[0]),'no swimming clip');pass++;
console.log('axe-injured: '+pass+' passed');
