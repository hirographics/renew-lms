// the drawer box, the label and the drawer panel must show the same words
const {chromium}=require('playwright');let pass=0,failN=0;function ok(c,m){if(c)pass++;else{failN++;console.log('FAIL',m)}}
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file:///mnt/user-data/outputs/renew-parts.html');await p.waitForFunction(()=>window.renewCatalog);
await p.evaluate(()=>{window.print=function(){};window.renewRole('lead');window.renewGo('layout')});await p.waitForTimeout(400);
const cells=await p.$$eval('.lay-c:not(.empty)',els=>els.map(e=>({id:e.dataset.v,n:(e.querySelector('.lc-n')||{}).textContent||'',f:(e.querySelector('.lc-f')||{}).textContent||'',p:(e.querySelector('.lc-p')||{}).textContent||'',clipN:e.querySelector('.lc-n').scrollHeight>e.querySelector('.lc-n').clientHeight+1,clipP:e.querySelector('.lc-p')?e.querySelector('.lc-p').scrollWidth>e.querySelector('.lc-p').clientWidth+1:false})));
ok(cells.length>=40,'filled drawers shown: '+cells.length);let diff=[],nopn=0,clip=0;
for(const c of cells){await p.click('.lay-c[data-v="'+c.id+'"]');await p.waitForTimeout(40);
  const l=await p.evaluate(()=>{const L=document.querySelector('.lbl-prevwrap .lbl');const g=s=>(L.querySelector(s)||{}).textContent||'';return {n:g('.lb-n'),f:g('.lb-s'),p:g('.lb-p'),list:[...document.querySelectorAll('.lay-panel .list')][0].innerText}});
  if(l.n!==c.n||l.f!==c.f||l.p!==(c.p==='No part number on file'?'':c.p))diff.push(c.id+': box ['+c.n+' | '+c.f+' | '+c.p+'] label ['+l.n+' | '+l.f+' | '+l.p+']');
  if(c.p&&c.p!=='No part number on file'&&c.p.split(', ').some(x=>l.list.indexOf(x)<0))diff.push(c.id+': panel list does not show '+c.p);
  if(c.p==='No part number on file')nopn++;if(c.clipN||c.clipP)clip++}
ok(diff.length===0,'box, label and panel agree for every drawer: '+diff.slice(0,4).join(' || '));
console.log('  drawers',cells.length,'| with no part number in the catalog',nopn,'| boxes with cut text',clip);
await p.click('.lay-c[data-v="A1"]');await p.fill('#lay-q','14.0');await p.waitForTimeout(300);const res=await p.textContent('#lay-res');ok(/DESS 14\.0/.test(res)&&/Now in drawer|Not stocked|not in a drawer|drawer/i.test(res),'search results show the part number and where the part is now');
await p.screenshot({path:'lay1.png'});
ok(errs.length===0,'no page errors '+errs.join('|'));console.log('LAYOUT NAME checks passed',pass,'failed',failN);await b.close();process.exit(failN?1:0)})();
