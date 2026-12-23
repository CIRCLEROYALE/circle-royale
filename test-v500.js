// v5.0.0: HQ autosave persistence, server bots/loot, 3D island assertions
const {spawn}=require('child_process');const fs=require('fs'),os=require('os'),path=require('path');
const PORT=3117,BASE=`http://localhost:${PORT}`;let pass=0,fail=0;
const check=(n,ok)=>{console.log((ok?'PASS':'FAIL')+' '+n);ok?pass++:fail++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function api(p,body,token){const r=await fetch(BASE+p,{method:body?'POST':'GET',
 headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
 body:body?JSON.stringify(body):undefined});return{status:r.status,body:await r.json().catch(()=>({}))}}
(async()=>{
 const html=fs.readFileSync('public/game.html','utf8'),admin=fs.readFileSync('public/admin.html','utf8');
 check('v5 title + authority client',html.includes('v5.0.0')&&html.includes('__claimServerLoot'));
 check('POI baseH terraces',html.includes('baseH:30')&&html.includes('baseH:19'));
 check('hillshade contours minimap',html.includes('hillshade + contours'));
 check('slope model + coast barrier',html.includes('slope model')&&html.includes('coast barrier'));
 check('HQ union guard + cross-server refusal',admin.includes('allSavedUsernames')&&admin.includes('cross-server'));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cr-v500-'));
 const srv=spawn('node',['server.js'],{cwd:__dirname,env:{...process.env,PORT,DATA_DIR:dir,
  ADMIN_KEY:'test-key',OWNER_PIN:'1111',ADMIN_PIN:'2222',MATCH_QUEUE_MS:'300',MATCH_STAGING_MS:'300',MATCH_JETCAR_MS:'300'}});
 await sleep(900);
 const h=await api('/health');check('health v1.0',h.body.version==='1.0');
 await api('/api/register',{username:'AuthA',pin:'1234'});
 const login=await api('/api/login',{username:'AuthA',pin:'1234'});
 const q=await api('/api/match/queue',{mode:'solo'},login.body.token);
 check('queue authority snapshot',q.body.match.authority===1);
 await sleep(1600);
 const st=await api('/api/match/status?matchId='+q.body.match.matchId,null,login.body.token);
 check('server bots owned',Array.isArray(st.body.match.bots)&&st.body.match.bots.length>50);
 check('server loot registry',Array.isArray(st.body.match.loot)&&st.body.match.loot.length>100);
 const loot=st.body.match.loot[0];
 const claim=await api('/api/match/loot',{matchId:q.body.match.matchId,lootId:loot.id},login.body.token);
 check('loot claim distance validated',claim.body.ok===false&&claim.body.reason==='too-far');
 // Admin merge restore allowed, full replace refused
 const adm=await api('/api/admin/login',{role:'Admin',pin:'2222',adminKey:'test-key'});
 const exp=await api('/api/admin/backup/export',{autosave:true},adm.body.adminToken);
 check('export carries startedAt',!!exp.body.backup.serverStartedAt);
 const imp=await api('/api/admin/backup/import',{backup:exp.body.backup,merge:true},adm.body.adminToken);
 check('Admin merge auto-restore',imp.status===200&&imp.body.merge===true);
 const full=await api('/api/admin/backup/import',{backup:exp.body.backup,merge:false},adm.body.adminToken);
 check('Admin full replace refused',full.status===403);
 srv.kill();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
