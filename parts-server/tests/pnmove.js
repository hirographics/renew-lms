// A drawer's stand-in part becomes the real catalog part. The lab's count and history must stay with it.
const {spawn}=require('child_process');const fs=require('fs');const http=require('http');const {chromium}=require('playwright');
const PORT=18087,B='http://127.0.0.1:'+PORT,DATA=__dirname+'/srvtest/pnmove';
const OLD=process.env.OLD_APP||'/home/claude/renew-parts.backup-prepnfound.html',NEW='/mnt/user-data/outputs/renew-parts.html';
const OLDK='k:nobel|Not in DESS sheet|nobel-bm|RP|an';
let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(){const p=spawn(__dirname+'/rps',['-port',''+PORT,'-data',DATA],{stdio:'pipe'});return new Promise(res=>{p.stdout.on('data',d=>{if(String(d).includes('Leave this window'))res(p)})})}
const mark='\nwindow.renewRole=function(v)';
function hook(f){return fs.readFileSync(f,'utf8').replace(mark,'\nwindow.__t={S:function(){return S},save:save,LIVE:LIVE,byWho:byWho};'+mark)}
const a4=pg=>pg.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4');return {n:p.length,pn:p[0]&&p[0].pn,real:!!(p[0]&&p[0].real),oh:p[0]&&p[0].onHand,min:p[0]&&p[0].min,stocked:S.parts.filter(p=>p.stocked).length,standin:S.parts.filter(p=>p.pn==='Not in DESS sheet'&&p.sys==='nobel-bm').length,dup:S.parts.filter(p=>p.pn==='DESS 14.002').length,pullOk:S.pulls.filter(x=>p[0]&&x.p===p[0].id).length,pulls:S.pulls.length,q:window.__t.LIVE.q.length}});

// all six drawers that got a number on Dec 2 2026
const SIX={A4:['DESS 14.002','k:nobel|Not in DESS sheet|nobel-bm|RP|an'],A12:['DESS 14.039','k:dess|DESS, number not in sheet|xive|3.8|an'],B16:['KDI','k:biotech|Not in DESS sheet|biotech-x|Unknown|an'],C13:['SCNMU','k:mist|MIST|nobel-mua|Regular|sc-mist'],C21:['PRH 30','k:sin|SIN PRH 30|sin-mua|Standard|sc-sinprh'],C24:['PRH 20','k:sin|SIN MU Angled|sin-mua|Standard|sc-sinang']};
const six=pg=>pg.evaluate(bins=>{const S=window.__t.S(),o={};bins.forEach(b=>{const p=S.parts.filter(p=>p.bin===b);o[b]={n:p.length,pn:p[0]&&p[0].pn,real:!!(p[0]&&p[0].real),oh:p[0]&&p[0].onHand,min:p[0]&&p[0].min,pulls:S.pulls.filter(x=>p[0]&&x.p===p[0].id).length,url:!!(p[0]&&p[0].url)}});o.stocked=S.parts.filter(p=>p.stocked).length;o.noPn=S.parts.filter(p=>p.stocked&&!(p.real&&p.pn)).map(p=>p.bin).sort().join(',');o.q=window.__t.LIVE.q.length;o.allPulls=S.pulls.length;return o},Object.keys(SIX));
async function sixTest(br,errs){fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});fs.writeFileSync(DATA+'/app/index.html',hook(OLD));const srv=await start();
  const ctx=await br.newContext({viewport:{width:1100,height:800}});const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));
  await A.goto(B+'/');await A.waitForSelector('#ls-go');await A.fill('#ls-pass','lab1234');await A.fill('#ls-pin','4821');await A.fill('#ls-people','Richard');await A.click('#ls-go');
  await A.waitForSelector('#ll-go');await A.selectOption('#ll-name','Richard');await A.fill('#ll-pass','lab1234');await A.click('#ll-go');await A.waitForSelector('#live-badge',{timeout:20000});await sleep(2500);
  await A.evaluate(bins=>{const S=window.__t.S();bins.forEach((b,i)=>{const p=S.parts.filter(p=>p.bin===b)[0];p.onHand=10+i;p.min=2+i});window.__t.save()},Object.keys(SIX));await sleep(900);
  await A.evaluate(bins=>{const S=window.__t.S();bins.forEach((b,i)=>{const p=S.parts.filter(p=>p.bin===b)[0];p.onHand-=1;S.pulls.push({d:'2026-12-02',p:p.id,q:1,pt:'2000'+i,by:window.__t.byWho()})});window.__t.save()},Object.keys(SIX));await sleep(1500);
  const before=await six(A);const tok=await A.evaluate(()=>localStorage.getItem('renew-live-token'));const api=async p=>(await fetch(B+p,{headers:{Authorization:'Bearer '+tok}})).json();
  let sv=await api('/api/state');const seq0=sv.seq,n0=sv.docs.parts.length;
  fs.writeFileSync(DATA+'/app/index.html',hook(NEW));await A.goto(B+'/');await A.waitForSelector('#live-badge',{timeout:20000});await sleep(2500);
  const after=await six(A);
  Object.keys(SIX).forEach((b,i)=>{const x=after[b];ok(x.n===1&&x.pn===SIX[b][0]&&x.real&&x.url,b+' shows '+SIX[b][0]+' with a source: '+JSON.stringify(x));ok(x.oh===9+i&&x.min===2+i&&x.pulls===1,b+' keeps count, low mark and pull: '+JSON.stringify(x))});
  ok(after.stocked===before.stocked&&after.allPulls===6,'stocked count the same ('+after.stocked+'), 6 pulls');ok(after.noPn==='A13,A16,C18,C23,C27','drawers still with no number: '+after.noPn);ok(after.q===0,'nothing waits to send');
  sv=await api('/api/state');ok(sv.seq===seq0&&sv.docs.parts.length===n0,'the update sent nothing to the server');
  await A.evaluate(bins=>{const S=window.__t.S();bins.forEach((b,i)=>{const p=S.parts.filter(p=>p.bin===b)[0];p.onHand-=2;S.pulls.push({d:'2026-12-02',p:p.id,q:2,pt:'3000'+i,by:window.__t.byWho()})});window.__t.save()},Object.keys(SIX));await sleep(1500);
  sv=await api('/api/state');Object.keys(SIX).forEach((b,i)=>{const r=sv.docs.parts.filter(r=>r.id===SIX[b][1])[0];ok(r&&r.d.onHand===7+i&&r.d.bin===b,b+' server record keeps its name and counts down: '+JSON.stringify(r&&r.d))});
  ok(sv.docs.parts.length===n0&&sv.docs.pulls.length===12,'no new part records, 12 pulls');
  // a page reload gives the same picture
  await A.goto(B+'/');await A.waitForSelector('#live-badge',{timeout:20000});await sleep(2000);const again=await six(A);ok(Object.keys(SIX).every((b,i)=>again[b].pn===SIX[b][0]&&again[b].oh===7+i&&again[b].pulls===2),'after a reload all six are right');
  await ctx.close();srv.kill();await sleep(400)}
(async()=>{fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});
fs.writeFileSync(DATA+'/app/index.html',hook(OLD));
let srv=await start();const br=await chromium.launch();const errs=[];
const ctx=await br.newContext({viewport:{width:1100,height:800}});const A=await ctx.newPage();A.on('pageerror',e=>errs.push(e.message));
await A.goto(B+'/');await A.waitForSelector('#ls-go');await A.fill('#ls-pass','lab1234');await A.fill('#ls-pin','4821');await A.fill('#ls-people','Richard\nWill');await A.click('#ls-go');
await A.waitForSelector('#ll-go');await A.selectOption('#ll-name','Richard');await A.fill('#ll-pass','lab1234');await A.click('#ll-go');await A.waitForSelector('#live-badge',{timeout:20000});await sleep(2500);
let v=await a4(A);ok(v.n===1&&v.pn==='Not in DESS sheet'&&!v.real,'old app: A4 holds the stand-in part '+JSON.stringify(v));const stocked0=v.stocked;
await A.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4')[0];p.onHand=7;p.min=4;window.__t.save()});await sleep(800);
await A.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4')[0];p.onHand-=2;S.pulls.push({d:'2026-12-02',p:p.id,q:2,pt:'10482',by:window.__t.byWho()});window.__t.save()});await sleep(1200);
const tok=await A.evaluate(()=>localStorage.getItem('renew-live-token'));
const api=async p=>(await fetch(B+p,{headers:{Authorization:'Bearer '+tok}})).json();
let sv=await api('/api/state');const rec0=sv.docs.parts.filter(r=>r.id===OLDK)[0];const nrec0=sv.docs.parts.length,seq0=sv.seq;
ok(rec0&&rec0.d.onHand===5&&rec0.d.bin==='A4'&&rec0.d.min===4,'server holds A4 under the old name: '+JSON.stringify(rec0&&rec0.d));ok(sv.docs.pulls.length===1&&sv.docs.pulls[0].d.p===OLDK,'server pull points at the old name');
// the lab presses "Update the app": same server data, new page
fs.writeFileSync(DATA+'/app/index.html',hook(NEW));await A.goto(B+'/');await A.waitForSelector('#live-badge',{timeout:20000});await sleep(2500);
v=await a4(A);ok(v.n===1&&v.pn==='DESS 14.002'&&v.real,'new app: A4 holds DESS 14.002 '+JSON.stringify(v));ok(v.oh===5&&v.min===4,'count and low mark kept: '+v.oh+' / '+v.min);
ok(v.standin===0&&v.dup===1,'stand-in is gone, one DESS 14.002');ok(v.stocked===stocked0,'stocked count the same: '+v.stocked+' vs '+stocked0);ok(v.pulls===1&&v.pullOk===1,'the old pull now shows on DESS 14.002');ok(v.q===0,'nothing waits to send');
sv=await api('/api/state');ok(sv.seq===seq0&&sv.docs.parts.length===nrec0,'the update sent nothing to the server (seq '+seq0+' -> '+sv.seq+', '+nrec0+' -> '+sv.docs.parts.length+' records)');
// a second device with the new page, and a pull on the new page
const ctx2=await br.newContext();const Bp=await ctx2.newPage();Bp.on('pageerror',e=>errs.push(e.message));await Bp.goto(B+'/');await Bp.waitForSelector('#ll-go');await Bp.selectOption('#ll-name','Will');await Bp.fill('#ll-pass','lab1234');await Bp.click('#ll-go');await Bp.waitForSelector('#live-badge',{timeout:20000});await sleep(1500);
await A.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4')[0];p.onHand-=1;S.pulls.push({d:'2026-12-02',p:p.id,q:1,pt:'10561',by:window.__t.byWho()});window.__t.save()});await sleep(1500);
let vb=await a4(Bp);ok(vb.pn==='DESS 14.002'&&vb.oh===4&&vb.pulls===2&&vb.pullOk===2,'second device sees the pull on DESS 14.002: '+JSON.stringify(vb));
sv=await api('/api/state');const rec1=sv.docs.parts.filter(r=>r.id===OLDK)[0];ok(rec1.d.onHand===4&&sv.docs.parts.length===nrec0,'server count moved under the same name, no new record: '+rec1.d.onHand);
ok(sv.docs.pulls.every(r=>r.d.p===OLDK),'both pulls stored under the same name');
// the label and the drawer words
await A.evaluate(()=>window.renewRole&&window.renewRole('lead'));
srv.kill();
// a new server set up with the new page
fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});fs.writeFileSync(DATA+'/app/index.html',hook(NEW));srv=await start();
const ctx3=await br.newContext();const C=await ctx3.newPage();C.on('pageerror',e=>errs.push(e.message));await C.goto(B+'/');await C.waitForSelector('#ls-go');await C.fill('#ls-pass','lab1234');await C.fill('#ls-pin','4821');await C.fill('#ls-people','Richard');await C.click('#ls-go');
await C.waitForSelector('#ll-go');await C.selectOption('#ll-name','Richard');await C.fill('#ll-pass','lab1234');await C.click('#ll-go');await C.waitForSelector('#live-badge',{timeout:20000});await sleep(2500);
v=await a4(C);ok(v.pn==='DESS 14.002'&&v.real&&v.n===1&&v.standin===0&&v.stocked===stocked0,'new server: A4 is DESS 14.002 '+JSON.stringify(v));srv.kill();
// demo mode with data saved by the old page
let cur=hook(OLD);const web=http.createServer((q,r)=>{if(q.url==='/'){r.setHeader('content-type','text/html');r.end(cur)}else{r.statusCode=404;r.end('{}')}}).listen(18088);
const ctx4=await br.newContext();const D=await ctx4.newPage();D.on('pageerror',e=>errs.push(e.message));await D.goto('http://127.0.0.1:18088/');await D.waitForFunction(()=>window.renewCatalog&&window.__t&&window.__t.S(),null,{timeout:20000});
const d0=await D.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4')[0];p.onHand=11;S.pulls.push({d:'2026-12-02',p:p.id,q:1,pt:'demo-A4',by:'Tech'});window.__t.save();return {pn:p.pn,st:S.parts.filter(p=>p.stocked).length,live:window.__t.LIVE.on}});
ok(d0.pn==='Not in DESS sheet'&&!d0.live,'demo, old page: stand-in at A4');
cur=hook(NEW);await D.goto('http://127.0.0.1:18088/');await D.waitForFunction(()=>window.renewCatalog&&window.__t&&window.__t.S(),null,{timeout:20000});
const d1=await D.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4');return {n:p.length,pn:p[0].pn,oh:p[0].onHand,st:S.parts.filter(p=>p.stocked).length,standin:S.parts.filter(p=>p.pn==='Not in DESS sheet'&&p.sys==='nobel-bm').length,pull:S.pulls.filter(x=>x.pt==='demo-A4'&&x.p===p[0].id).length}});
ok(d1.n===1&&d1.pn==='DESS 14.002'&&d1.oh===11&&d1.standin===0&&d1.st===d0.st&&d1.pull===1,'demo, saved data moves to DESS 14.002: '+JSON.stringify(d1));
await D.goto('http://127.0.0.1:18088/');await D.waitForFunction(()=>window.renewCatalog&&window.__t&&window.__t.S(),null,{timeout:20000});
const d2=await D.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A4');return p.length+':'+p[0].pn+':'+p[0].onHand+':'+S.parts.filter(p=>p.pn==='DESS 14.002').length});ok(d2==='1:DESS 14.002:11:1','demo, second load is stable: '+d2);
web.close();await sixTest(br,errs);ok(errs.length===0,'no page errors: '+errs.slice(0,3).join(' | '));
await br.close();console.log(pass+' passed, '+failN+' failed');process.exit(failN?1:0)})();
