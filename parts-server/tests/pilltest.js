// node pilltest.js -> the green status pill must not cover a button, at tablet, PC and phone sizes
const {spawn}=require('child_process');const fs=require('fs');const {chromium}=require('playwright');
const PORT=18085,B='http://127.0.0.1:'+PORT,DATA=__dirname+'/srvtest/pill';let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{fs.rmSync(DATA,{recursive:true,force:true});fs.mkdirSync(DATA+'/app',{recursive:true});fs.copyFileSync('/mnt/user-data/outputs/renew-parts.html',DATA+'/app/index.html');
const srv=spawn(__dirname+'/rps',['-port',''+PORT,'-data',DATA],{stdio:'pipe'});await new Promise(res=>srv.stdout.on('data',d=>{if(String(d).includes('Leave this window'))res()}));
await fetch(B+'/api/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({passcode:'lab1234',pin:'4821',people:['Richard','Maya']})});
const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:1180,height:820},hasTouch:true});const p=await ctx.newPage();await p.route(/fonts\.googleapis|cdnjs/,r=>r.abort());
await p.goto(B+'/');await p.waitForSelector('#ll-go');await p.selectOption('#ll-name','Richard');await p.fill('#ll-pass','lab1234');await p.click('#ll-go');await p.waitForSelector('#live-badge');await sleep(1500);
const hit=()=>p.evaluate(()=>{const b=document.getElementById('live-badge').getBoundingClientRect(),bad=[];document.querySelectorAll('button,a,input,select').forEach(e=>{if(e.id==='live-badge'||e.closest('#live-ov'))return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;
  if(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top){const mid=document.elementFromPoint((Math.max(r.left,b.left)+Math.min(r.right,b.right))/2,(Math.max(r.top,b.top)+Math.min(r.bottom,b.bottom))/2);if(mid&&mid.id==='live-badge')bad.push((e.dataset.act||e.id||e.tagName)+' '+(e.textContent||'').trim().slice(0,24))}});return bad});
const sizes=[[1180,820],[1366,1024],[1024,768],[1280,720],[1920,1080],[820,1180],[390,844]];
for(const admin of [false,true]){
  if(admin){await p.setViewportSize({width:1280,height:900});await p.locator('[data-act="pin-open"]').first().tap();await p.waitForSelector('#pin-in');await p.tap('#pin-in');await p.keyboard.type('4821');await p.locator('[data-act="pin-go"]').tap();await sleep(1000);ok(!!(await p.$('[data-act="admin-off"]')),'a tap on the PIN box works against the real server, and the admin view opens')}
  for(const [w,h] of sizes){await p.setViewportSize({width:w,height:h});for(const v of (admin?['find','stockhub','reports','layout','map']:['find','patient','learn','map'])){await p.evaluate(v=>window.renewGo(v),v);await sleep(120);
      for(const y of (w>900?[0,99999]:[99999])){ /* on a narrow screen the pill floats over the page while it scrolls. The page has free space at its end, so the check is at the end. */await p.evaluate(y=>{window.scrollTo(0,y);const s=document.querySelector('.side');if(s)s.scrollTop=y},y);await sleep(40);const bad=await hit();ok(bad.length===0,(admin?'admin ':'tech ')+w+'x'+h+' '+v+(y?' bottom':' top')+': pill covers '+bad.join(', '))}}}
  if(!admin){await p.setViewportSize({width:1180,height:820});await p.screenshot({path:__dirname+'/pill_ipad.png'})}}
await br.close();srv.kill();console.log('PILL checks passed',pass,'failed',failN);process.exit(failN?1:0)})();
