// node pinui.js -> the real PIN screens in a browser: office setup, the wall device, first PIN, wrong PIN, practice, blocked device, any-device person
const {spawn}=require('child_process');const fs=require('fs');const {chromium}=require('playwright');
const PORT=18084,B='http://127.0.0.1:'+PORT,DATA=__dirname+'/srvtest/pinui';
let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(bin){const p=spawn(bin||__dirname+'/rps',['-port',''+PORT,'-data',DATA],{stdio:'pipe'});return new Promise(res=>{p.stdout.on('data',d=>{if(String(d).includes('Leave this window'))res(p)})})}
(async()=>{fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});
let html=fs.readFileSync('/mnt/user-data/outputs/renew-parts.html','utf8');const mark='\nwindow.renewRole=function(v)';
html=html.replace(mark,'\nwindow.__t={S:function(){return S},save:save,render:render,LIVE:LIVE,A:A,partById:partById,admin:function(){return ADMIN},setF:function(o){for(var k in o)F[k]=o[k]},getF:function(){return F},idle:function(){WALL_ACT=0},pp:function(){return PP}};'+mark);fs.writeFileSync(DATA+'/app/index.html',html);
const OLD=process.env.OLD_RPS;let srv=await start(OLD);
await fetch(B+'/api/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:'lab1234',pin:'4821',people:['Richard','Will','Maya','Kyle','Josh']})});
const br=await chromium.launch();const errs=[];
async function dev(name,vp){const ctx=await br.newContext({viewport:vp||{width:390,height:844}});const p=await ctx.newPage();await p.route(/fonts\.googleapis|cdnjs|jsdelivr|unpkg/,r=>r.abort());p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto(B+'/');await p.waitForSelector('#ll-go');await p.selectOption('#ll-name',name);await p.fill('#ll-pass','lab1234');await p.click('#ll-go');await p.waitForSelector('#live-badge',{timeout:20000});await sleep(1500);return p}
async function admin(p){await p.locator('[data-act="pin-open"]').first().evaluate(b=>b.click());await p.waitForSelector('#pin-in');await p.fill('#pin-in','4821');await p.locator('[data-act="pin-go"]').click();await sleep(900)}
const type=async(p,pin)=>{for(const d of pin){await p.click('.pp-keys [data-ppk="'+d+'"]');await sleep(60)}};
const tryPull=(p,pid,q)=>p.evaluate(([id,q])=>{const t=window.__t;t.setF({partId:id,qty:q,patient:'10482'});t.A['pull-one']()},[pid,q||1]);
const lastPull=p=>p.evaluate(()=>{const S=window.__t.S();const pl=S.pulls[S.pulls.length-1];return pl?{by:pl.by,q:pl.q,n:S.pulls.length}:{n:0}});
const R=await dev('Richard',{width:1280,height:900});await admin(R);
const pid=await R.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.stocked&&p.bin)[0];p.onHand=30;window.__t.save();return p.id});await sleep(700);
if(OLD){ // ---- the new app on the installed 1.0.1 server: all as before
  const W=await dev('Will');await tryPull(W,pid,1);await sleep(700);const lp=await lastPull(W);ok(lp.by==='Will'&&!(await W.$('.pp-keys')),'old server: a pull works with no PIN pad');
  await R.click('#live-badge');await R.click('#lm-pins');await sleep(300);ok((await R.textContent('#live-err')).includes('1.1.0'),'old server: the office sees that PINs need the new program');
  srv.kill();await sleep(600);srv=await start();await R.reload();await R.waitForSelector('#live-badge');await sleep(1500);
  ok(await R.evaluate(()=>window.__t.LIVE.name)==='Richard','after the program file is replaced, the device is still signed in');await W.close()}
// ---- office setup
await R.click('#live-badge');await R.click('#lm-pins');await R.waitForSelector('#pa-any-go');
await R.screenshot({path:__dirname+'/pin_office.png',fullPage:false});
await R.check('.pa-any[value="Richard"]');await R.check('.pa-any[value="Maya"]');await R.click('#pa-any-go');await sleep(500);
ok((await R.textContent('#live-err')).includes('List saved')&&await R.isChecked('.pa-any[value="Maya"]'),'office saves the any-device list');
await R.fill('#pa-prac','70');await R.click('#pa-prac-go');await sleep(200);ok((await R.textContent('#live-err')).includes('4 digits'),'practice PIN must be 4 digits');
await R.fill('#pa-prac','7007');await R.click('#pa-prac-go');await sleep(500);ok((await R.textContent('body')).includes('A practice PIN is set'),'practice PIN saved');
// ---- the wall device (a tablet)
const WALL=await dev('Maya',{width:820,height:1180});await admin(WALL);await WALL.click('#live-badge');await WALL.click('#lm-pins');await WALL.waitForSelector('#pa-wall');
await WALL.click('#pa-wall');ok((await WALL.textContent('#pa-wall')).includes('Yes, make this the wall device'),'wall mode asks one more time');
await WALL.click('#pa-wall');await WALL.waitForSelector('#live-badge',{timeout:20000});await sleep(1800);
ok((await WALL.textContent('#live-badge')).includes('Parts wall')&&await WALL.evaluate(()=>window.__t.admin())===false,'the tablet is now the wall device, signed in to no person');
await R.click('#pa-close');await R.click('#live-badge');await R.click('#lm-pins');await R.waitForSelector('#pa-mode');ok((await R.textContent('body')).includes('1 device is set as the wall device'),'office sees one wall device');
await R.click('#pa-mode');await sleep(500);ok((await R.textContent('body')).includes('The PIN rule is ON'),'office turns the PIN rule on');await R.click('#pa-close');
await WALL.reload();await WALL.waitForSelector('#live-badge');await sleep(1500);
ok(await WALL.$('.pin-note.wall')!==null&&await WALL.$('[data-act="pin-open"]')===null,'wall device shows its note and has no admin button');
// first pull at the wall: Will picks a PIN
const n0=(await lastPull(WALL)).n,oh0=await R.evaluate(id=>window.__t.partById(id).onHand,pid);
await tryPull(WALL,pid,2);await WALL.waitForSelector('.pp-keys');ok((await lastPull(WALL)).n===n0,'the PIN pad shows before anything is pulled');
await WALL.screenshot({path:__dirname+'/pin_pad.png'});
await WALL.click('[data-ppa="first"]');await WALL.waitForSelector('.pp-names');const names=await WALL.$$eval('.pp-names button',b=>b.map(x=>x.textContent));ok(names.join()==='Josh,Kyle,Maya,Richard,Will','first time: the names with no PIN: '+names);
await WALL.screenshot({path:__dirname+'/pin_names.png'});
await WALL.click('.pp-names [data-ppn="Will"]');await type(WALL,'1357');await sleep(150);ok((await WALL.textContent('#live-ov')).includes('Type it again'),'the new PIN is typed two times');
await type(WALL,'1358');await sleep(200);ok((await WALL.textContent('#live-ov')).includes('not the same'),'two different PINs start again');
await type(WALL,'1357');await type(WALL,'1357');await sleep(1500);
let lp=await lastPull(WALL);ok(lp.by==='Will'&&lp.q===2&&await WALL.$('.pp-keys')===null,'pull logged for Will: '+JSON.stringify(lp));
ok((await WALL.textContent('#toast')).includes('Logged for Will.'),'the message names the person: '+await WALL.textContent('#toast'));
await sleep(800);ok((await lastPull(R)).by==='Will'&&await R.evaluate(id=>window.__t.partById(id).onHand,pid)===oh0-2,'the office device sees the pull by Will and the new count');
// wrong PIN, then the right one
await tryPull(WALL,pid,1);await WALL.waitForSelector('.pp-keys');await type(WALL,'0000');await sleep(900);ok((await WALL.textContent('.pp-msg')).includes('not right. 4 tries left'),'wrong PIN message: '+await WALL.textContent('.pp-msg'));
ok((await lastPull(WALL)).n===n0+1,'a wrong PIN pulls nothing');await WALL.keyboard.type('1357');await sleep(1200);ok((await lastPull(WALL)).n===n0+2,'the keyboard works too, and the right PIN pulls');
// practice
await tryPull(WALL,pid,1);await WALL.waitForSelector('.pp-keys');await type(WALL,'7007');await sleep(1200);lp=await lastPull(WALL);ok(lp.by==='Practice','practice PIN logs Practice: '+lp.by);
// no patient number: the app asks for it before the PIN
await WALL.evaluate(id=>{const t=window.__t;t.setF({partId:id,qty:1,patient:''});const e=document.getElementById('pt2');if(e)e.value='';t.A['pull-one']()},pid);await sleep(300);ok(await WALL.$('.pp-keys')===null&&(await WALL.textContent('#toast')).includes('patient number'),'no patient number: no PIN pad');
// cancel pulls nothing
await tryPull(WALL,pid,1);await WALL.waitForSelector('.pp-keys');await WALL.click('[data-ppa="cancel"]');await sleep(300);ok((await lastPull(WALL)).n===n0+3&&await WALL.$('#live-ov')===null,'cancel pulls nothing');
// lockout
await tryPull(WALL,pid,1);await WALL.waitForSelector('.pp-keys');for(const p of ['0001','0002','0003','0004','0005']){await type(WALL,p);await sleep(800)}
ok((await WALL.textContent('.pp-msg')).includes('Too many wrong tries')&&await WALL.isDisabled('.pp-keys [data-ppk="1"]'),'5 wrong tries lock the pad: '+await WALL.textContent('.pp-msg'));
await WALL.screenshot({path:__dirname+'/pin_locked.png'});await WALL.click('[data-ppa="cancel"]');
// the wall clears the patient number for the next person
await WALL.evaluate(()=>window.__t.idle());await sleep(16500);ok(await WALL.evaluate(()=>window.__t.getF().patient)==='','after a pause the wall device clears the patient number');
// ---- a regular technician on a personal phone
const W=await dev('Will');ok(await W.$('.pin-note')!==null&&(await W.textContent('.pin-note')).includes('parts wall'),'personal phone tells the technician to use the wall device');
await tryPull(W,pid,1);await sleep(500);ok(await W.$('.pp-keys')===null&&(await W.textContent('#toast')).includes('parts wall')&&(await lastPull(W)).n===n0+3,'a regular technician cannot pull from a phone');
ok(await W.evaluate(()=>document.documentElement.scrollWidth)===390,'the phone screen fits');await W.screenshot({path:__dirname+'/pin_blocked.png'});
// ---- an any-device person without the admin view
await R.locator('[data-act="admin-off"]').first().evaluate(b=>b.click());await sleep(500);
await tryPull(R,pid,1);await R.waitForSelector('.pp-keys');ok((await R.textContent('#live-ov')).includes('Pick a PIN, Richard'),'any-device person picks a PIN the first time');
await type(R,'2468');await type(R,'2468');await sleep(1500);lp=await lastPull(R);ok(lp.by==='Richard'&&lp.n===n0+4,'any-device person pulls after the PIN: '+JSON.stringify(lp));
await tryPull(R,pid,1);await sleep(900);ok(await R.$('.pp-keys')===null&&(await lastPull(R)).n===n0+5,'the PIN is asked one time only on a personal device');
// ---- leave wall mode
await WALL.click('#live-badge');await WALL.waitForSelector('#pw-off');await WALL.fill('#pw-pin','0000');await WALL.click('#pw-off');await sleep(1200);ok((await WALL.textContent('#live-err')).includes('not right'),'leaving wall mode needs the office PIN');
await WALL.fill('#pw-pin','4821');await WALL.click('#pw-off');await WALL.waitForSelector('#ll-go',{timeout:15000});ok(true,'wall mode off returns to the sign-in screen');
const st=await (await fetch(B+'/api/hello')).json();ok(st.server==='1.1.0','server 1.1.0');
ok(errs.length===0,'no page errors: '+errs.slice(0,3).join(' | '));
await br.close();srv.kill();console.log('PIN UI checks passed',pass,'failed',failN);process.exit(failN?1:0)})();
