// node pintest.js  -> personal PINs, the practice PIN, the wall device, the lockout, and the upgrade from 1.0.1
const {spawn}=require('child_process');const fs=require('fs');const B='http://127.0.0.1:18083';
let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
const j=async(p,body,tok,method)=>{const r=await fetch(B+p,{method:method||(body?'POST':'GET'),headers:Object.assign({'Content-Type':'application/json'},tok?{Authorization:'Bearer '+tok}:{}),body:body?JSON.stringify(body):undefined});let d=null;try{d=await r.json()}catch(e){}return {s:r.status,d}};
function start(bin){const p=spawn(bin||'./rps',['-port','18083','-data','srvtest/pin'],{stdio:'pipe'});return new Promise(res=>{p.stdout.on('data',d=>{if(String(d).includes('Leave this window'))res(p)})})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const K='k:dess|19.006|x|RP|sc';let n=0;
const pull=(tok,actor,by)=>{n++;const a=actor?{a:actor}:{};return j('/api/ops',{ops:[Object.assign({o:'i'+n,t:'inc',c:'parts',id:K,k:'onHand',n:-1},a),Object.assign({o:'p'+n,t:'put',c:'pulls',id:'u'+n,d:{d:'2026-12-01',p:K,q:1,pt:'10482',by:by||'x'}},a)]},tok)};
(async()=>{fs.rmSync('srvtest/pin',{recursive:true,force:true});
// ---- upgrade: a 1.0.1 server is set up and in use, then the program file is replaced
const OLD=process.env.OLD_RPS;let srv;
if(OLD){srv=await start(OLD);let r=await j('/api/hello');ok(r.d.server==='1.0.1'&&!r.d.pins,'old server runs first');}
else srv=await start();
let r=await j('/api/setup',{passcode:'lab1234',pin:'9911',people:['Richard','Maya','Will','Kyle','Josh','Practice','parts wall']});ok(r.s===200,'setup');
const tRich=(await j('/api/login',{passcode:'lab1234',name:'Richard'})).d.token,tWill=(await j('/api/login',{passcode:'lab1234',name:'Will'})).d.token;
r=await j('/api/ops',{ops:[{o:'s1',t:'set',c:'parts',id:K,f:{stocked:true,bin:'C7'}},{o:'s2',t:'inc',c:'parts',id:K,k:'onHand',n:50}]},tRich);ok(r.s===200,'stock set');
r=await pull(tWill,null,'Will');ok(r.s===200,'a pull before the upgrade');
if(OLD){srv.kill();await sleep(500);srv=await start()}
r=await j('/api/hello');ok(r.d.server==='1.1.0'&&r.d.pins===true,'new server answers 1.1.0 with PINs: '+r.d.server);
if(OLD)ok(r.d.people.indexOf('Practice')>=0,'upgrade keeps the old name list as it was');
r=await j('/api/state',null,tWill);ok(r.s===200&&r.d.name==='Will'&&r.d.kind==='person'&&r.d.pull===false&&r.d.pinmode===false&&r.d.docs.pulls.length===1,'sign-ins and data are kept, PIN rule is off');
r=await pull(tWill,null,'Will');ok(r.s===200,'with the PIN rule off, a pull works as before');
// ---- office setup
r=await j('/api/pin/config',{anywhere:['Richard','Maya']},tWill);ok(r.s===403,'config needs the office PIN');
await j('/api/admin',{pin:'9911'},tRich);
r=await j('/api/people',{people:['Richard','Maya','Will','Kyle','Josh','Practice','Parts Wall']},tRich);ok(r.s===200&&r.d.people.join()==='Josh,Kyle,Maya,Richard,Will','reserved names are not people: '+r.d.people);
r=await j('/api/pin/config',{anywhere:['Richard','Maya','Josh','Nobody'],pinmode:true},tRich);ok(r.s===200&&r.d.anywhere.join()==='Josh,Maya,Richard'&&r.d.pinmode===true,'any-device list and PIN rule saved');
r=await j('/api/pin/practice',{pin:'12'},tRich);ok(r.s===400,'practice PIN must be 4 digits');
r=await j('/api/pin/practice',{pin:'7007'},tRich);ok(r.s===200,'practice PIN set');
await j('/api/admin',{off:true},tRich);
// ---- regular technician on a personal device
r=await pull(tWill,null,'Will');ok(r.s===400,'regular technician cannot pull from a personal device');
r=await j('/api/ops',{ops:[{o:'rq1',t:'put',c:'requests',id:'r1',d:{kind:'info',by:'Will'}},{o:'fl1',t:'put',c:'flags',id:'f1',d:{note:'x',by:'Will'}}]},tWill);ok(r.s===200,'requests and flags still work from a personal device');
r=await j('/api/pin/unlock',{pin:'1234'},tWill);ok(r.s===403&&!r.d.left,'unlock is only for the any-device list');
r=await j('/api/pin/verify',{pin:'7007'},tWill);ok(r.s===403,'a personal device cannot use a PIN at each pull');
// ---- any-device person: first PIN, then unlock
r=await pull(tRich,null,'Richard');ok(r.s===400,'any-device person must type the PIN first');
r=await j('/api/pin/set',{name:'Richard',pin:'12a4'},tRich);ok(r.s===400,'PIN must be digits');
r=await j('/api/pin/set',{name:'Richard',pin:'7007'},tRich);ok(r.s===403&&r.d.left===4,'a PIN in use is refused');
r=await j('/api/pin/set',{name:'Richard',pin:'2468'},tRich);ok(r.s===200,'Richard picks a PIN');
r=await j('/api/pin/set',{name:'Richard',pin:'1111'},tRich);ok(r.s===409,'a second PIN for the same name is refused');
r=await j('/api/pin/unlock',{pin:'7007'},tRich);ok(r.s===403,'the practice PIN does not unlock Richard');
r=await j('/api/pin/unlock',{pin:'2468'},tRich);ok(r.s===200,'unlock with the correct PIN');
r=await j('/api/state',null,tRich);ok(r.d.pull===true&&r.d.hasPin.Richard===true&&r.d.hasPin.Practice===true&&!r.d.hasPin.Will,'state shows who has a PIN');
r=await pull(tRich,null,'Richard');ok(r.s===200,'any-device person pulls after the PIN');
// ---- wall device
const tWall=(await j('/api/login',{passcode:'lab1234',name:'Maya'})).d.token;
r=await j('/api/wall',{on:true},tWall);ok(r.s===403,'wall mode needs the office PIN');
await j('/api/admin',{pin:'9911'},tWall);r=await j('/api/wall',{on:true},tWall);ok(r.s===200,'device becomes the wall device');
r=await j('/api/state',null,tWall);ok(r.d.kind==='wall'&&r.d.name==='Parts wall'&&r.d.admin===false,'wall device is signed in to no person');
r=await j('/api/admin',{pin:'9911'},tWall);ok(r.s===403,'wall device has no admin view');
r=await pull(tWall,null,'Parts wall');ok(r.s===400,'wall device cannot pull without a PIN');
r=await j('/api/pin/set',{name:'Will',pin:'2468'},tWall);ok(r.s===403,'Will cannot take the PIN of Richard');
r=await j('/api/pin/set',{name:'Will',pin:'1357'},tWall);ok(r.s===200,'Will picks a PIN at the wall');
r=await j('/api/pin/verify',{pin:'1357'},tWall);ok(r.s===200&&r.d.name==='Will'&&r.d.actor,'PIN names Will');const aWill=r.d.actor;
const ev=[];const ctl=new AbortController();fetch(B+'/api/events?token='+tRich,{signal:ctl.signal}).then(async res=>{const rd=res.body.getReader();const dec=new TextDecoder();let buf='';for(;;){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value);let i;while((i=buf.indexOf('\n\n'))>=0){const m=buf.slice(0,i);buf=buf.slice(i+2);const d=m.split('\n').find(l=>l.startsWith('data: '));if(d&&!m.startsWith('event:'))ev.push(JSON.parse(d.slice(6)))}}}).catch(()=>{});
await sleep(200);
r=await pull(tWall,aWill,'Somebody Else');ok(r.s===200,'wall pull with a PIN');await sleep(150);
ok(ev.length===2&&ev[0].who==='Will'&&ev[1].who==='Will'&&ev[1].op.d.by==='Will'&&!ev[1].op.a,'the log and the record name Will, not the name the device sent: '+JSON.stringify(ev.map(e=>[e.who,e.op.d&&e.op.d.by])));
r=await pull(tRich,aWill,'Richard');ok(r.s===200,'(Richard may pull anyway)');await sleep(150);
r=await j('/api/export',null,tRich);await j('/api/admin',{pin:'9911'},tRich);r=await j('/api/export',null,tRich);await j('/api/admin',{off:true},tRich);
const hl=r.d.history[r.d.history.length-1];ok(hl.who==='Richard','a PIN token from the wall does not work on another device: the log says '+hl.who);
r=await j('/api/ops',{ops:[{o:'rp1',t:'put',c:'pulls',id:'u'+(n-1),a:aWill,d:{d:'2026-12-01',p:K,q:1,pt:'10482',by:'Somebody Else'}}]},tWall);r=await j('/api/state',null,tRich);
ok(r.d.docs.pulls.filter(p=>p.id==='u'+(n-1))[0].d.by==='Somebody Else','a change to an old record keeps the name that the device sent');
r=await j('/api/pin/verify',{pin:'7007'},tWall);ok(r.s===200&&r.d.name==='Practice','practice PIN names Practice');
r=await pull(tWall,r.d.actor,'Practice');ok(r.s===200,'practice pull');
// ---- lockout
let st=[];for(let i=0;i<5;i++){r=await j('/api/pin/verify',{pin:'000'+i},tWall);st.push(r.s+':'+(r.d.left||0))}
ok(st.join()==='403:4,403:3,403:2,403:1,429:0','5 wrong tries lock the device: '+st);
r=await j('/api/pin/verify',{pin:'1357'},tWall);ok(r.s===429&&r.d.wait>50,'correct PIN waits during the lock');
r=await j('/api/pin/unlock',{pin:'2468'},tRich);ok(r.s===200,'the lock is for one device only');
// ---- office resets a PIN
await j('/api/admin',{pin:'9911'},tRich);
r=await j('/api/pin/reset',{name:'Richard'},tRich);ok(r.s===200,'office resets a PIN');await j('/api/admin',{off:true},tRich);
r=await pull(tRich,null,'Richard');ok(r.s===400,'after a reset the person must pick a PIN again');
r=await j('/api/pin/set',{name:'Richard',pin:'8642'},tRich);r=await j('/api/pin/unlock',{pin:'8642'},tRich);ok(r.s===200,'new PIN works');
// ---- removing a person removes the PIN
await j('/api/admin',{pin:'9911'},tRich);r=await j('/api/people',{people:['Richard','Maya','Kyle','Josh']},tRich);
r=await j('/api/state',null,tRich);ok(!r.d.hasPin.Will&&r.d.anywhere.join()==='Josh,Maya,Richard','a removed name loses its PIN');
// ---- stock is exact, restart keeps all
r=await j('/api/state',null,tRich);const before=r.d.docs.parts[0].d.onHand,np=r.d.docs.pulls.length;ok(before===50-np,'stock equals 50 minus the pulls: '+before+' with '+np+' pulls');
ctl.abort();srv.kill();await sleep(500);srv=await start();
r=await j('/api/state',null,tWall);ok(r.s===200&&r.d.kind==='wall'&&r.d.pinmode===true,'after restart: wall device and PIN rule kept');
r=await j('/api/pin/verify',{pin:'7007'},tWall);ok(r.s===200,'after restart: PINs kept and the lock is cleared');
r=await j('/api/wall',{on:false,pin:'0000'},tWall);ok(r.s===403,'leaving wall mode needs the office PIN');
r=await j('/api/wall',{on:false,pin:'9911'},tWall);r=await j('/api/state',null,tWall);ok(r.s===401,'wall mode off signs the device out');
// ---- PIN rule off again: all as before
r=await j('/api/pin/config',{pinmode:false},tRich);const tK=(await j('/api/login',{passcode:'lab1234',name:'Kyle'})).d.token;r=await pull(tK,null,'Kyle');ok(r.s===200,'PIN rule off: any signed-in device pulls');
const raw=fs.readFileSync('srvtest/pin/parts.db').toString('latin1')+(fs.existsSync('srvtest/pin/parts.db-wal')?fs.readFileSync('srvtest/pin/parts.db-wal').toString('latin1'):'');
ok(!/"(2468|1357|7007|8642)"/.test(raw)&&raw.indexOf('ppins')>=0,'no PIN is stored as plain text');
srv.kill();console.log('PIN checks passed',pass,'failed',failN);process.exit(failN?1:0)})();
