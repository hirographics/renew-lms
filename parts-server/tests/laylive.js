// Drawer layout on the lab server: moves, columns and undo reach every device, and the cabinet list is saved on the server.
const {spawn}=require('child_process');const fs=require('fs');const {chromium}=require('playwright');
const PORT=18089,B='http://127.0.0.1:'+PORT,DATA=__dirname+'/srvtest/laylive';
// the page from before this change: commit 40818f6 of this repo
let OLD=process.env.OLD_APP;if(!OLD){OLD=__dirname+'/srvtest/old-app-40818f6.html';fs.mkdirSync(__dirname+'/srvtest',{recursive:true});fs.writeFileSync(OLD,require('child_process').execSync('git show 40818f6:parts/index.html',{cwd:__dirname,maxBuffer:64*1024*1024}))}
const NEW=process.env.APP||'/mnt/user-data/outputs/renew-parts.html';
let pass=0,failN=0;function ok(c,m){if(process.env.V)console.log(c?'ok  ':'FAIL',m);if(c)pass++;else{failN++;if(!process.env.V)console.log('FAIL',m)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function start(){const p=spawn(__dirname+'/rps',['-port',''+PORT,'-data',DATA],{stdio:'pipe'});return new Promise(res=>{p.stdout.on('data',d=>{if(String(d).includes('Leave this window'))res(p)})})}
const mark='\nwindow.renewRole=function(v)';
function hook(f){const s=fs.readFileSync(f,'utf8');return s.replace(mark,'\nwindow.__t={S:function(){return S},save:save,LIVE:LIVE,byWho:byWho,cabs:cabs,LAYU:typeof LAYU!=="undefined"?LAYU:null,layMove:typeof layMove!=="undefined"?layMove:null};'+mark)}
const snap=pg=>pg.evaluate(()=>{const S=window.__t.S(),o={bins:{},oh:0,pulls:S.pulls.length,stocked:0};S.parts.forEach(q=>{if(q.bin)(o.bins[q.bin]=o.bins[q.bin]||[]).push(q.pn);o.oh+=q.onHand||0;if(q.stocked)o.stocked++});Object.keys(o.bins).forEach(k=>o.bins[k].sort());const C=window.__t.cabs();o.cabs=JSON.stringify(Object.keys(C).sort().map(k=>[k,C[k].cols,C[k].rows,C[k].name]));o.q=window.__t.LIVE.q.length;return o});
const same=(a,b)=>JSON.stringify(a.bins)===JSON.stringify(b.bins)&&a.cabs===b.cabs;
async function signIn(br,name,first){const ctx=await br.newContext({viewport:{width:1300,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(B+'/');
  if(first){await p.waitForSelector('#ls-go');await p.fill('#ls-pass','lab1234');await p.fill('#ls-pin','4821');await p.fill('#ls-people','Richard\nWill\nMaya');await p.click('#ls-go')}
  await p.waitForSelector('#ll-go');await p.selectOption('#ll-name',name);await p.fill('#ll-pass','lab1234');await p.click('#ll-go');await p.waitForSelector('#live-badge',{timeout:20000});await sleep(2200);return {ctx,p,errs}}
const lay=async p=>{await p.evaluate(()=>{window.renewRole('lead');window.renewGo('layout')});await sleep(300)};
const mid=async(p,id)=>{const el=await p.$('.lay-c[data-v="'+id+'"]');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
async function drag(p,a,b){const A=await mid(p,a);await p.mouse.move(A.x,A.y);await p.mouse.down();await p.mouse.move(A.x+12,A.y+9,{steps:3});const Bq=await mid(p,b);await p.mouse.move(Bq.x,Bq.y,{steps:10});await p.mouse.up();await sleep(900)}
(async()=>{fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});fs.writeFileSync(DATA+'/app/index.html',hook(OLD));
let srv=await start();const br=await chromium.launch();
// the lab as it is today: set up with the page from before this change, with counts and a pull
let a=await signIn(br,'Richard',true);await a.p.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='A1')[0];p.onHand-=1;S.pulls.push({d:'2026-12-09',p:p.id,q:1,pt:'10482',by:window.__t.byWho()});window.__t.save()});await sleep(1200);
const tok=await a.p.evaluate(()=>localStorage.getItem('renew-live-token'));const api=async q=>(await fetch(B+q,{headers:{Authorization:'Bearer '+tok}})).json();
const old0=await snap(a.p);let sv=await api('/api/state');ok(!(sv.docs.cabs||[]).length,'old page: the server has no cabinet list');await a.ctx.close();
// "Update the app": same server, new page, two devices
fs.writeFileSync(DATA+'/app/index.html',hook(NEW));a=await signIn(br,'Richard');const b=await signIn(br,'Will');await lay(a.p);await lay(b.p);
let A0=await snap(a.p),B0=await snap(b.p);ok(same(A0,old0)&&same(B0,old0)&&A0.oh===old0.oh&&A0.pulls===1,'new page shows the same drawers, cabinets, counts and pull as before');
sv=await api('/api/state');const seq0=sv.seq;
await b.p.evaluate(()=>{const S=window.__t.S();const p=S.parts.filter(p=>p.bin==='B1')[0];p.onHand-=1;S.pulls.push({d:'2026-12-09',p:p.id,q:1,pt:'10561',by:window.__t.byWho()});window.__t.save()});await sleep(1200);
sv=await api('/api/state');ok(!(sv.docs.cabs||[]).length&&sv.seq-seq0<=3,'a pull on a device that only looks at the layout does not send a cabinet list ('+(sv.seq-seq0)+' changes)');
A0=await snap(a.p);
// drag on A reaches B and the server
await drag(a.p,'A1','A2');let A1=await snap(a.p),B1=await snap(b.p);ok(JSON.stringify(A1.bins.A1)===JSON.stringify(A0.bins.A2)&&JSON.stringify(A1.bins.A2)===JSON.stringify(A0.bins.A1),'device 1: A1 and A2 traded places');
ok(same(A1,B1),'device 2 shows the same layout');ok(await b.p.evaluate(()=>!!document.querySelector('.lay-c[data-v="A1"]')),'device 2 redrew the screen');
ok(A1.oh===A0.oh&&A1.pulls===2&&B1.oh===A0.oh,'counts and pulls unchanged by the move');ok(A1.q===0,'nothing waits to send');
sv=await api('/api/state');ok(sv.docs.parts.filter(r=>r.d.bin==='A1').length===A1.bins.A1.length&&!(sv.docs.cabs||[]).length,'server has the move; still no cabinet list (no cabinet changed)');
// grow columns on A
await a.p.click('[data-act="lay-size"][data-v="A|cols|1"]');await sleep(1200);let A2=await snap(a.p),B2=await snap(b.p);
ok(/\["A",5,4/.test(A2.cabs)&&same(A2,B2),'device 1 grew cabinet A to 5 columns; device 2 shows 5 columns and the same drawer numbers');
sv=await api('/api/state');const cd=(sv.docs.cabs||[]).map(r=>r.id+':'+r.d.v.cols+'x'+r.d.v.rows).sort().join(' ');ok(cd==='A:5x4 B:4x4 C:6x5','the server now holds the cabinet list: '+cd);
// reload both: the columns stay
await a.p.goto(B+'/');await a.p.waitForSelector('#live-badge',{timeout:20000});await sleep(2200);await lay(a.p);await b.p.reload();await b.p.waitForSelector('#live-badge',{timeout:20000});await sleep(2200);await lay(b.p);
let A3=await snap(a.p),B3=await snap(b.p);ok(same(A3,A2)&&same(B3,A2),'after a reload both devices still show 5 columns and the same drawers');ok(A3.oh===A0.oh&&A3.pulls===2,'counts and pulls still unchanged');
// a third device that signs in later
const c=await signIn(br,'Maya');await lay(c.p);ok(same(await snap(c.p),A2),'a device that signs in later gets the same cabinets');
// a change from device 2 while device 1 holds a drawer: device 1 is not redrawn until it lets go
const FB=await b.p.evaluate(()=>{const C=window.__t.cabs().B,S=window.__t.S(),f=[];for(let i=1;i<=C.cols*C.rows;i++)if(S.parts.some(q=>q.bin==='B'+i))f.push('B'+i);return f});
{const P=await mid(a.p,'A3');await a.p.evaluate(()=>{document.querySelector('.lay-c[data-v="A3"]').setAttribute('data-held','1')});await a.p.mouse.move(P.x,P.y);await a.p.mouse.down();await a.p.mouse.move(P.x+20,P.y+8,{steps:3});
 const hb=await snap(b.p);await drag(b.p,FB[0],FB[1]);await sleep(600);
 ok(await a.p.evaluate(()=>!!document.querySelector('.lay-c[data-held]')&&!!document.querySelector('.lay-ghost')),'device 1 keeps its screen while it holds a drawer');
 const Q=await mid(a.p,'A4');await a.p.mouse.move(Q.x,Q.y,{steps:6});await a.p.mouse.up();await sleep(1000);
 const ha=await snap(a.p),hb2=await snap(b.p);ok(!(await a.p.$('.lay-c[data-held]'))&&!(await a.p.$('.lay-ghost'))&&same(ha,hb2),'after the drop device 1 is redrawn and both devices agree');
 ok(JSON.stringify(ha.bins[FB[0]])===JSON.stringify(hb.bins[FB[1]])&&JSON.stringify(ha.bins[FB[1]])===JSON.stringify(hb.bins[FB[0]])&&JSON.stringify(ha.bins.A3)===JSON.stringify(hb.bins.A4),'both moves are there: '+FB[0]+'/'+FB[1]+' from device 2 and A3/A4 from device 1');
 await a.p.click('[data-act="lay-undo"]');await sleep(700);await b.p.click('[data-act="lay-undo"]');await sleep(900);ok(same(await snap(a.p),A2)&&same(await snap(b.p),A2),'each device undoes its own move')}
 // a held drawer that is let go on itself also lets the held-back redraw through
{const P=await mid(a.p,'A3');await a.p.mouse.move(P.x,P.y);await a.p.mouse.down();await a.p.mouse.move(P.x+15,P.y+6,{steps:3});await drag(b.p,FB[0],FB[1]);await a.p.mouse.move(P.x,P.y,{steps:2});await a.p.mouse.up();await sleep(900);
 ok(same(await snap(a.p),await snap(b.p)),'a cancelled drag still shows the change from device 2');await b.p.click('[data-act="lay-undo"]');await sleep(900);ok(same(await snap(a.p),A2),'back to the same layout')}
// undo is per device and this page: do a change, then undo it
await a.p.click('[data-act="lay-size"][data-v="C|rows|1"]');await sleep(900);ok(/\["C",6,6/.test((await snap(b.p)).cabs),'rows change reaches device 2');
await a.p.click('[data-act="lay-undo"]');await sleep(900);ok(same(await snap(a.p),A2)&&same(await snap(b.p),A2),'Undo on device 1 reaches device 2');
// undo after another device touched the same drawer: the other device's change stays
const E=await a.p.evaluate(()=>{const C=window.__t.cabs().B,S=window.__t.S(),e=[];for(let i=C.cols*C.rows;i>=1&&e.length<2;i--)if(!S.parts.some(q=>q.bin==='B'+i))e.push('B'+i);return e});
if(E.length<2){await a.p.click('[data-act="lay-size"][data-v="B|rows|1"]');await sleep(900)}
const E2=await a.p.evaluate(()=>{const C=window.__t.cabs().B,S=window.__t.S(),e=[];for(let i=C.cols*C.rows;i>=1&&e.length<2;i--)if(!S.parts.some(q=>q.bin==='B'+i))e.push('B'+i);return e});
const pre=await snap(a.p);await drag(a.p,'B2',E2[0]);await drag(b.p,E2[0],E2[1]);let A4=await snap(a.p);ok(A4.bins[E2[1]]&&!A4.bins[E2[0]]&&!A4.bins.B2,'device 2 moved the same drawer on: '+E2[0]+' to '+E2[1]);
await a.p.click('[data-act="lay-undo"]');await sleep(900);const A5=await snap(a.p),B5=await snap(b.p);ok(same(A5,A4)&&same(B5,A4),'Undo on device 1 leaves the newer change from device 2 alone');
ok(/stayed as they are/.test(await a.p.textContent('#toast')),'device 1 gets a clear message about it');
ok(A5.oh===A0.oh&&A5.pulls===2&&A5.stocked===A0.stocked,'after all of this: counts, pulls and stocked parts are the same as at the start');
sv=await api('/api/state');const tot=sv.docs.parts.reduce((s,r)=>s+(r.d.onHand||0),0);ok(tot===A0.oh&&sv.docs.pulls.length===2,'server totals match: '+tot+' on hand, '+sv.docs.pulls.length+' pulls');
const errs=a.errs.concat(b.errs,c.errs);ok(errs.length===0,'no page errors: '+errs.slice(0,3).join(' | '));
await a.ctx.close();await b.ctx.close();await c.ctx.close();srv.kill();await sleep(400);
// a new server set up with the new page
fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});fs.writeFileSync(DATA+'/app/index.html',hook(NEW));srv=await start();
const d=await signIn(br,'Richard',true);await lay(d.p);const D0=await snap(d.p);await d.p.click('[data-act="lay-add-cab"]');await sleep(300);await d.p.click('[data-act="lay-size"][data-v="D|cols|-1"]');await sleep(900);
await d.p.goto(B+'/');await d.p.waitForSelector('#live-badge',{timeout:20000});await sleep(2200);await lay(d.p);const D1=await snap(d.p);ok(/\["D",3,4,"New cabinet"\]/.test(D1.cabs)&&JSON.stringify(D1.bins)===JSON.stringify(D0.bins),'new server: an added cabinet with 3 columns is still there after a reload');
ok(d.errs.length===0,'no page errors on the new server: '+d.errs.slice(0,3).join(' | '));await d.ctx.close();srv.kill();
await br.close();console.log('LAYOUT LIVE checks passed',pass,'failed',failN);process.exit(failN?1:0)})();
