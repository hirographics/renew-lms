// Drawer layout: drag a drawer (mouse and finger), undo and redo, grow columns with parts in place, the reprint list.
const {chromium}=require('playwright');const fs=require('fs');let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
const APP=process.env.APP||'/mnt/user-data/outputs/renew-parts.html';const mark='\nwindow.renewRole=function(v)';
const TMP=__dirname+'/srvtest/laydrag.html';fs.mkdirSync(__dirname+'/srvtest',{recursive:true});
fs.writeFileSync(TMP,fs.readFileSync(APP,'utf8').replace(mark,'\nwindow.__t={S:function(){return S},LAYU:LAYU,cabs:cabs,layReprint:layReprint,UI:function(){return UI},LD:function(){return LD}};'+mark));
const snap=p=>p.evaluate(()=>{const S=window.__t.S();const o={bins:{},oh:0,pulls:S.pulls.length,stocked:0};S.parts.forEach(q=>{if(q.bin)(o.bins[q.bin]=o.bins[q.bin]||[]).push(q.pn);o.oh+=q.onHand||0;if(q.stocked)o.stocked++});Object.keys(o.bins).forEach(k=>o.bins[k].sort());o.cabs=JSON.stringify(Object.keys(window.__t.cabs()).sort().map(k=>[k,window.__t.cabs()[k].cols,window.__t.cabs()[k].rows,window.__t.cabs()[k].name]));o.u=window.__t.LAYU.u.length;o.r=window.__t.LAYU.r.length;o.rp=window.__t.layReprint();o.panel=window.__t.UI().lay&&window.__t.UI().lay.bin;return o});
const same=(a,b)=>JSON.stringify(a.bins)===JSON.stringify(b.bins)&&a.cabs===b.cabs;
const mid=async(p,id)=>{const el=await p.$('.lay-c[data-v="'+id+'"]');await el.scrollIntoViewIfNeeded();const r=await el.boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
async function open(br,opt){const ctx=await br.newContext(opt);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+TMP);await p.waitForFunction(()=>window.renewCatalog);await p.evaluate(()=>{window.print=function(){window.__printed=(window.__printed||0)+1};window.renewRole('lead');window.renewGo('layout')});await p.waitForTimeout(400);return {ctx,p,errs}}
async function mouseDrag(p,a,b){const A=await mid(p,a);await p.mouse.move(A.x,A.y);await p.mouse.down();await p.mouse.move(A.x+12,A.y+9,{steps:3});const B=await mid(p,b);await p.mouse.move(B.x,B.y,{steps:12});await p.waitForTimeout(60);const st=await p.evaluate(()=>({ghost:!!document.querySelector('.lay-ghost'),drop:(document.querySelector('.lay-c.drop')||{dataset:{}}).dataset.v||null,src:(document.querySelector('.lay-c.drag-src')||{dataset:{}}).dataset.v||null}));await p.mouse.up();await p.waitForTimeout(150);return st}
(async()=>{const br=await chromium.launch();
// ---------- mouse ----------
let {ctx,p,errs}=await open(br,{viewport:{width:1400,height:900}});
const s0=await snap(p);ok(Object.keys(s0.bins).length>=40&&s0.u===0&&s0.rp.length===0,'start: '+Object.keys(s0.bins).length+' filled drawers, no undo steps, no labels to reprint');
ok(await p.$eval('[data-act="lay-undo"]',e=>e.disabled)&&await p.$eval('[data-act="lay-redo"]',e=>e.disabled),'Undo and Redo are off at the start');
// find an empty drawer and two filled ones in cabinet A
const A=await p.evaluate(()=>{const c=window.__t.cabs().A,S=window.__t.S(),f=[],e=[];for(let i=1;i<=c.cols*c.rows;i++)(S.parts.some(q=>q.bin==='A'+i)?f:e).push('A'+i);return {f,e,cols:c.cols,rows:c.rows}});
if(!A.e.length){await p.evaluate(()=>{});}
// a click with no drag still opens the drawer
await p.click('.lay-c[data-v="'+A.f[0]+'"]');await p.waitForTimeout(100);ok((await snap(p)).panel===A.f[0]&&!!(await p.$('.lay-panel')),'a plain click opens the drawer panel');
await p.click('[data-act="lay-close"]');
// drag filled onto filled: swap
let st=await mouseDrag(p,A.f[0],A.f[1]);ok(st.ghost&&st.drop===A.f[1]&&st.src===A.f[0],'while dragging: a copy follows the mouse, the target is marked, the source is dimmed '+JSON.stringify(st));
let s1=await snap(p);ok(JSON.stringify(s1.bins[A.f[0]])===JSON.stringify(s0.bins[A.f[1]])&&JSON.stringify(s1.bins[A.f[1]])===JSON.stringify(s0.bins[A.f[0]]),'drop on a full drawer: the two trade places');
ok(s1.u===1&&!s1.panel&&!(await p.$('.lay-ghost'))&&!(await p.$('.lay-panel')),'one undo step, the drag did not open the panel, the copy is gone');
ok(s1.rp.join()===[A.f[0],A.f[1]].join(),'both labels are on the reprint list: '+s1.rp);ok(s1.oh===s0.oh&&s1.pulls===s0.pulls&&s1.stocked===s0.stocked,'counts, pulls and stocked parts did not change');
ok(/traded places/.test(await p.textContent('#toast')),'the message says they traded places');
// drag to an empty drawer in another cabinet
const E2=await p.evaluate(()=>{const C=window.__t.cabs(),S=window.__t.S();for(const k of ['C','B']){const c=C[k];for(let i=c.cols*c.rows;i>=1;i--)if(!S.parts.some(q=>q.bin===k+i))return k+i}return null});
st=await mouseDrag(p,A.f[2],E2);let s2=await snap(p);ok(!s2.bins[A.f[2]]&&JSON.stringify(s2.bins[E2])===JSON.stringify(s1.bins[A.f[2]]),'drag to an empty drawer in another cabinet: '+A.f[2]+' to '+E2);
ok(s2.u===2&&s2.rp.indexOf(E2)>=0&&s2.rp.indexOf(A.f[2])<0,'the new spot is on the reprint list, the emptied spot is not: '+s2.rp);
// dropping outside any drawer or on itself changes nothing
let Am=await mid(p,A.f[0]);await p.mouse.move(Am.x,Am.y);await p.mouse.down();await p.mouse.move(Am.x+40,Am.y+5,{steps:4});await p.mouse.move(5,5,{steps:5});await p.mouse.up();await p.waitForTimeout(100);
ok(same(await snap(p),s2)&&(await snap(p)).u===2&&!(await p.$('.lay-ghost')),'a drop outside the cabinets changes nothing');
Am=await mid(p,A.f[0]);await p.mouse.move(Am.x,Am.y);await p.mouse.down();await p.mouse.move(Am.x+30,Am.y+5,{steps:4});await p.keyboard.press('Escape');await p.mouse.up();await p.waitForTimeout(100);ok(same(await snap(p),s2)&&!(await p.$('.lay-ghost')),'Escape cancels a drag');
// an empty drawer cannot be picked up
const E1=A.e[0]||A.f[2];Am=await mid(p,E1);const Bm=await mid(p,A.f[1]);await p.mouse.move(Am.x,Am.y);await p.mouse.down();await p.mouse.move(Bm.x,Bm.y,{steps:8});const g=!!(await p.$('.lay-ghost'));await p.mouse.up();await p.waitForTimeout(100);ok(!g&&same(await snap(p),s2),'an empty drawer cannot be dragged');
await p.evaluate(()=>{window.__t.UI().lay=null});
// undo, redo
await p.click('[data-act="lay-undo"]');await p.waitForTimeout(100);let s3=await snap(p);ok(same(s3,s1)&&s3.u===1&&s3.r===1,'Undo steps back one change');
await p.click('[data-act="lay-undo"]');await p.waitForTimeout(100);s3=await snap(p);ok(same(s3,s0)&&s3.u===0&&s3.r===2&&s3.rp.length===0,'a second Undo is back at the start, and the reprint list is empty: '+s3.rp);
ok(await p.$eval('[data-act="lay-undo"]',e=>e.disabled),'Undo is off again');
await p.click('[data-act="lay-redo"]');await p.click('[data-act="lay-redo"]');await p.waitForTimeout(100);s3=await snap(p);ok(same(s3,s2)&&s3.u===2&&s3.r===0,'Redo twice puts both changes back');
await p.click('[data-act="lay-undo"]');await p.click('[data-act="lay-undo"]');await p.waitForTimeout(100);
// a new change after an undo clears Redo
await mouseDrag(p,A.f[0],A.f[1]);ok((await snap(p)).r===0,'a new change clears Redo');await p.click('[data-act="lay-undo"]');await p.waitForTimeout(80);ok(same(await snap(p),s0),'back at the start');
// ---------- columns ----------
const before=await p.evaluate(()=>{const S=window.__t.S(),c=window.__t.cabs().A,o={cols:c.cols,rows:c.rows,at:{}};S.parts.forEach(q=>{const m=/^A(\d+)$/.exec(q.bin||'');if(m){const i=+m[1];o.at[q.id]=[Math.floor((i-1)/c.cols),(i-1)%c.cols,i]}});return o});
await p.click('[data-act="lay-size"][data-v="A|cols|1"]');await p.waitForTimeout(150);
const after=await p.evaluate(()=>{const S=window.__t.S(),c=window.__t.cabs().A,o={cols:c.cols,rows:c.rows,at:{}};S.parts.forEach(q=>{const m=/^A(\d+)$/.exec(q.bin||'');if(m){const i=+m[1];o.at[q.id]=[Math.floor((i-1)/c.cols),(i-1)%c.cols,i]}});return o});
ok(after.cols===before.cols+1&&after.rows===before.rows,'cabinet A grew by one column with parts in it: '+before.cols+' to '+after.cols);
const ids=Object.keys(before.at);ok(ids.length>0&&ids.every(id=>after.at[id]&&after.at[id][0]===before.at[id][0]&&after.at[id][1]===before.at[id][1]),'every part is in the same row and column as before');
const moved=ids.filter(id=>after.at[id][2]!==before.at[id][2]).length;ok(moved>0,'drawer numbers changed for parts below row 1: '+moved);
ok(await p.evaluate(c=>{for(let r=0;r<4;r++)if(window.__t.S().parts.some(q=>q.bin==='A'+(r*c+c)))return false;return true},after.cols),'the new column is empty');
let s4=await snap(p);ok(s4.u===1&&s4.oh===s0.oh&&s4.stocked===s0.stocked,'one undo step; counts unchanged');
const rpWant=await p.evaluate(()=>{const S=window.__t.S(),seen={};S.parts.forEach(q=>{if(/^A\d+$/.test(q.bin||''))seen[q.bin]=1});return Object.keys(seen)});
ok(s4.rp.length>0&&s4.rp.every(b=>/^A\d+$/.test(b)),'reprint list holds only cabinet A labels: '+s4.rp.length);
const txt=await p.textContent('.lay-rp');ok(/labels? changed/.test(txt)&&/Print these labels/.test(txt),'the screen lists the labels to print again');
await p.click('[data-act="lay-rp-print"]');await p.waitForTimeout(300);ok(await p.evaluate(()=>window.__printed>=1)&&await p.evaluate(n=>document.querySelectorAll('#print-area .lbl').length===n,s4.rp.length),'"Print these labels" prints exactly those labels');
await p.click('[data-act="lay-undo"]');await p.waitForTimeout(120);ok(same(await snap(p),s0)&&(await snap(p)).rp.length===0,'Undo puts the columns and every drawer number back');
await p.click('[data-act="lay-redo"]');await p.waitForTimeout(120);ok(same(await snap(p),s4),'Redo grows the columns again');
// removing a column: refused while it holds parts, allowed when it is empty
await p.click('[data-act="lay-size"][data-v="A|cols|-1"]');await p.waitForTimeout(120);let s5=await snap(p);ok(s5.cabs===s0.cabs&&JSON.stringify(s5.bins)===JSON.stringify(s0.bins),'removing the empty new column gives the first numbers back');
await p.click('[data-act="lay-size"][data-v="A|cols|-1"]');await p.waitForTimeout(120);let s6=await snap(p);ok(s6.cabs===s5.cabs&&/Move the parts out of/.test(await p.textContent('#toast')),'removing a column that holds parts is refused with a clear message');
// clear the reprint list
await p.click('[data-act="lay-size"][data-v="A|cols|1"]');await p.waitForTimeout(100);await p.click('[data-act="lay-rp-clear"]');await p.waitForTimeout(100);ok((await snap(p)).rp.length===0&&!(await p.$('.lay-rp')),'"Clear the list" empties the reprint list');
// rows, add cabinet, rename, put, take out: all can be undone
const s7=await snap(p);await p.click('[data-act="lay-size"][data-v="B|rows|1"]');await p.click('[data-act="lay-add-cab"]');await p.waitForTimeout(100);
const first=await p.evaluate(()=>window.__t.S().parts.filter(q=>q.bin==='B1')[0].id);await p.click('.lay-c[data-v="B1"]');await p.waitForTimeout(80);await p.click('[data-act="lay-out"][data-v="'+first+'"]');await p.waitForTimeout(80);
let s8=await snap(p);ok(s8.u===s7.u+3&&!s8.bins.B1&&s8.cabs!==s7.cabs,'rows, a new cabinet and "Take out" each add an undo step');
for(let i=0;i<3;i++){await p.click('[data-act="lay-undo"]');await p.waitForTimeout(60)}ok(same(await snap(p),s7),'three Undos put all of it back');
// move with taps (no drag)
await p.click('[data-act="lay-close"]').catch(()=>{});await p.click('.lay-c[data-v="B1"]');await p.waitForTimeout(80);await p.click('[data-act="lay-mv"]');await p.waitForTimeout(100);
ok(/Moving drawer B1/.test(await p.textContent('.lay-mv'))&&!(await p.$('.lay-panel')),'"Move this drawer" shows a clear banner');
await p.click('.lay-c[data-v="B2"]');await p.waitForTimeout(120);let s9=await snap(p);ok(JSON.stringify(s9.bins.B1)===JSON.stringify(s7.bins.B2)&&JSON.stringify(s9.bins.B2)===JSON.stringify(s7.bins.B1)&&!(await p.$('.lay-mv')),'tap the target: the two drawers trade places and the banner closes');
await p.click('[data-act="lay-undo"]');await p.waitForTimeout(80);
await p.click('.lay-c[data-v="B1"]');await p.click('[data-act="lay-mv"]');await p.click('[data-act="lay-mv-cancel"]');await p.waitForTimeout(80);ok(same(await snap(p),s7)&&!(await p.$('.lay-mv')),'Cancel leaves everything as it was');
await p.screenshot({path:__dirname+'/laydrag1.png'});
ok(errs.length===0,'no page errors (mouse): '+errs.slice(0,3).join(' | '));await ctx.close();
// ---------- finger (iPad size) ----------
({ctx,p,errs}=await open(br,{viewport:{width:1024,height:768},hasTouch:true,isMobile:true,deviceScaleFactor:2}));
const cdp=await ctx.newCDPSession(p);const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(q=>({x:Math.round(q.x),y:Math.round(q.y),id:1}))});
const t0=await snap(p);const tA=await p.evaluate(()=>{const c=window.__t.cabs().A,S=window.__t.S(),f=[];for(let i=1;i<=c.cols*c.rows;i++)if(S.parts.some(q=>q.bin==='A'+i))f.push('A'+i);return f});
async function hold(a,b,ms){const P=await mid(p,a);await T('touchStart',[P]);await p.waitForTimeout(ms);const Q=await mid(p,b);const steps=10;for(let i=1;i<=steps;i++){await T('touchMove',[{x:P.x+(Q.x-P.x)*i/steps,y:P.y+(Q.y-P.y)*i/steps}]);await p.waitForTimeout(16)}const g=await p.evaluate(()=>({ghost:!!document.querySelector('.lay-ghost'),drop:(document.querySelector('.lay-c.drop')||{dataset:{}}).dataset.v||null}));await T('touchEnd',[]);await p.waitForTimeout(250);return g}
let tg=await hold(tA[0],tA[1],520);let t1=await snap(p);ok(tg.ghost&&tg.drop===tA[1],'finger: hold, then drag shows the copy and marks the target '+JSON.stringify(tg));
ok(JSON.stringify(t1.bins[tA[0]])===JSON.stringify(t0.bins[tA[1]])&&JSON.stringify(t1.bins[tA[1]])===JSON.stringify(t0.bins[tA[0]])&&t1.u===1&&!t1.panel,'finger: the two drawers trade places and no panel opens');
// a quick swipe scrolls the page and moves nothing
await p.evaluate(()=>window.scrollTo(0,0));const P=await mid(p,tA[4]||tA[2]);await T('touchStart',[P]);for(let i=1;i<=12;i++){await T('touchMove',[{x:P.x,y:P.y-i*22}]);await p.waitForTimeout(12)}await T('touchEnd',[]);await p.waitForTimeout(500);
const sc=await p.evaluate(()=>window.scrollY);let t2=await snap(p);ok(same(t2,t1)&&t2.u===1&&!(await p.$('.lay-ghost')),'finger: a quick swipe moves no drawer');ok(sc>40,'finger: a quick swipe scrolls the page ('+sc+' px)');
// a tap opens the panel
await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(100);const Pt=await mid(p,tA[2]);await p.touchscreen.tap(Pt.x,Pt.y);await p.waitForTimeout(200);ok((await snap(p)).panel===tA[2],'finger: a tap opens the drawer panel');
// hold and release with no move: nothing changes, no panel flips
await p.evaluate(()=>{window.__t.UI().lay=null});await p.click('[data-act="lay-undo"]');await p.waitForTimeout(100);ok(same(await snap(p),t0),'finger: Undo works');
ok(errs.length===0,'no page errors (finger): '+errs.slice(0,3).join(' | '));await p.screenshot({path:__dirname+'/laydrag2.png'});await ctx.close();
await br.close();console.log('LAYOUT DRAG checks passed',pass,'failed',failN);process.exit(failN?1:0)})();
