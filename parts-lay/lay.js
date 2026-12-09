/* ---- Drawer layout: drag a drawer, undo, grow columns with parts in place (Dec 9 2026) ----
   Every layout change goes through layDo(). It records what changed, so Undo and Redo can step through it,
   and it notes which drawer labels no longer match what is printed. Counts and pull history are never touched. */
var LAYU={u:[],r:[],base:null,mv:null,eat:0};
function layGet(p){return [p.bin||null,p.loc||null,!!p.stocked,p.min||0]}
function laySame(a,b){return a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]&&a[3]===b[3]}
function layCabStr(c){return c?[c.name,c.cols,c.rows].join('|'):''}
function layCabsStr(C){return Object.keys(C||{}).sort().map(function(k){return k+':'+layCabStr(C[k])}).join(';')}
function layBinSort(a,b){var x=/^([A-Z])(\d+)$/.exec(a),y=/^([A-Z])(\d+)$/.exec(b);if(!x||!y)return a<b?-1:a>b?1:0;return x[1]===y[1]?(+x[2])-(+y[2]):(x[1]<y[1]?-1:1)}
function layWords(bin){var I=binInfo(bin);return I?[I.name,I.fits,I.pns].join('\n'):''}
function layBase(){if(!LAYU.base){LAYU.base={};try{var r=localStorage.getItem('renew-lay-reprint');if(r)LAYU.base=JSON.parse(r)||{}}catch(e){}}return LAYU.base}
function layBaseSave(){try{localStorage.setItem('renew-lay-reprint',JSON.stringify(LAYU.base||{}))}catch(e){}}
/* the drawers whose label words changed since the labels were last printed on this device */
function layReprint(){var B=layBase();return Object.keys(B).filter(function(b){var w=layWords(b);return w&&w!==B[b]}).sort(layBinSort)}
function layDo(label,fn){
  var a={},ca={},C=cabs(),k,w0={};S.parts.forEach(function(p){a[p.id]=layGet(p);if(p.bin&&w0[p.bin]===undefined)w0[p.bin]=layWords(p.bin)});
  for(k in C)ca[k]=JSON.parse(JSON.stringify(C[k]));
  if(fn()===false)return false;
  var ch=[],cc=[],B=layBase();C=cabs();
  S.parts.forEach(function(p){var b=layGet(p),x=a[p.id];if(!x||laySame(x,b))return;ch.push({id:p.id,a:x,b:b});
    [x[0],b[0]].forEach(function(bin){if(bin&&B[bin]===undefined)B[bin]=w0[bin]||''})});
  Object.keys(ca).concat(Object.keys(C)).forEach(function(k2,i,all){if(all.indexOf(k2)!==i)return;if(layCabStr(ca[k2])!==layCabStr(C[k2]))cc.push({k:k2,a:ca[k2]||null,b:C[k2]?JSON.parse(JSON.stringify(C[k2])):null})});
  if(!ch.length&&!cc.length)return false;
  LAYU.u.push({label:label,ch:ch,cc:cc});if(LAYU.u.length>60)LAYU.u.shift();LAYU.r=[];layBaseSave();save();return true}
function layUndo(redo){var st=(redo?LAYU.r:LAYU.u).pop();if(!st){toast(redo?'Nothing to do again.':'Nothing to undo.');return}
  var skip=0,C=cabs();
  st.ch.forEach(function(c){var p=partById(c.id),from=redo?c.a:c.b,to=redo?c.b:c.a;if(!p||!laySame(layGet(p),from)){skip++;return}p.bin=to[0];p.loc=to[1];p.stocked=to[2];p.min=to[3]});
  st.cc.forEach(function(c){var from=redo?c.a:c.b,to=redo?c.b:c.a;if(layCabStr(C[c.k])!==layCabStr(from)){skip++;return}if(to)C[c.k]=JSON.parse(JSON.stringify(to));else delete C[c.k]});
  (redo?LAYU.u:LAYU.r).push(st);LAYU.mv=null;if(UI.lay&&UI.lay.bin&&!layBinOk(UI.lay.bin))UI.lay=null;save();render();
  toast((redo?'Done again: ':'Undone: ')+st.label+'.'+(skip?' '+skip+' item'+(skip>1?'s':'')+' had changed on another device and stayed as they are.':''))}
function layBinOk(bin){var m=/^([A-Z])(\d+)$/.exec(bin||''),c=m&&cabs()[m[1]];return !!(c&&+m[2]>=1&&+m[2]<=c.cols*c.rows)}
/* move a whole drawer. If the target has parts, the two drawers trade places. */
function layMove(a,b){if(!a||!b||a===b||!layBinOk(b))return false;var A=binParts(a),B=binParts(b);if(!A.length)return false;
  var ok=layDo(B.length?'drawers '+a+' and '+b+' traded places':'drawer '+a+' moved to '+b,function(){A.forEach(function(p){p.bin=b;p.loc='bin'});B.forEach(function(p){p.bin=a;p.loc='bin'})});
  if(!ok)return false;LAYU.mv=null;if(UI.lay&&UI.lay.bin===a)UI.lay.bin=b;else if(UI.lay&&UI.lay.bin===b&&B.length)UI.lay.bin=a;render();
  toast(B.length?a+' and '+b+' traded places.':a+' moved to '+b+'.');return true}
/* change the columns of a cabinet. Each part stays in the same row and column, so its drawer number changes. */
function layCols(cab,nv){var c=cabs()[cab],oc=c.cols,used=usedBins(cab);
  var bad=used.filter(function(i){return (i-1)%oc>=nv}).sort(function(x,y){return x-y});
  if(bad.length){toast('Move the parts out of '+bad.map(function(x){return cab+x}).join(', ')+' first. They are in the column to remove.');return false}
  var map={},n=0;used.forEach(function(i){var to=Math.floor((i-1)/oc)*nv+((i-1)%oc)+1;map[cab+i]=cab+to;if(to!==i)n++});
  var ok=layDo('cabinet '+cab+' changed from '+oc+' to '+nv+' columns',function(){S.parts.forEach(function(p){if(p.bin&&map[p.bin])p.bin=map[p.bin]});c.cols=nv});
  if(!ok)return false;if(UI.lay&&UI.lay.bin&&map[UI.lay.bin])UI.lay.bin=map[UI.lay.bin];LAYU.mv=null;render();
  toast('Cabinet '+cab+' now has '+nv+' columns.'+(n?' '+n+' drawer number'+(n>1?'s':'')+' changed. The parts did not move.':''));return true}
/* drag: with a mouse, press and move. With a finger, hold the drawer still for a moment, then move. */
var LD=null;
function layCellAt(x,y){var e=document.elementFromPoint(x,y);return e&&e.closest?e.closest('.lay-c[data-v]'):null}
function layDragBegin(){if(!LD||LD.on)return;clearTimeout(LD.timer);LD.on=true;
  var src=document.querySelector('.lay-c[data-v="'+LD.bin+'"]'),r=src?src.getBoundingClientRect():{left:LD.x-70,top:LD.y-48,width:140,height:96};
  var g=document.createElement('div');g.className='lay-c lay-ghost';g.innerHTML=src?src.innerHTML:'<b>'+esc(LD.bin)+'</b>';g.style.width=r.width+'px';g.style.height=r.height+'px';document.body.appendChild(g);
  LD.ghost=g;LD.dx=LD.x0-r.left;LD.dy=LD.y0-r.top;document.documentElement.classList.add('lay-dragging');
  if(LD.touch&&navigator.vibrate)try{navigator.vibrate(12)}catch(e){}
  layDragTo(LD.x,LD.y);LD.raf=requestAnimationFrame(layDragLoop)}
function layDragTo(x,y){if(!LD||!LD.on)return;LD.x=x;LD.y=y;LD.ghost.style.transform='translate('+Math.round(x-LD.dx)+'px,'+Math.round(y-LD.dy)+'px) rotate(-1.5deg)';
  var c=layCellAt(x,y),b=c?c.dataset.v:null;if(b===LD.bin)b=null;LD.over=b;
  [].forEach.call(document.querySelectorAll('.lay-c.drop'),function(e){if(e!==c||!b)e.classList.remove('drop')});if(b&&c)c.classList.add('drop');
  var s=document.querySelector('.lay-c[data-v="'+LD.bin+'"]');if(s)s.classList.add('drag-src')}
function layDragLoop(){if(!LD||!LD.on)return;var m=72,v=0;if(LD.y<m)v=-Math.ceil((m-LD.y)/5);else if(LD.y>window.innerHeight-m)v=Math.ceil((LD.y-(window.innerHeight-m))/5);
  if(v){window.scrollBy(0,Math.max(-18,Math.min(18,v)));layDragTo(LD.x,LD.y)}LD.raf=requestAnimationFrame(layDragLoop)}
function layDragEnd(drop){var d=LD;LD=null;if(!d)return;clearTimeout(d.timer);if(!d.on){layIdle();return}cancelAnimationFrame(d.raf);
  if(d.ghost&&d.ghost.parentNode)d.ghost.parentNode.removeChild(d.ghost);document.documentElement.classList.remove('lay-dragging');
  [].forEach.call(document.querySelectorAll('.lay-c.drop,.lay-c.drag-src'),function(e){e.classList.remove('drop');e.classList.remove('drag-src')});
  LAYU.eat=Date.now();if(!(drop&&d.over&&layMove(d.bin,d.over)))layIdle();else LIVE.pending=false}
/* while a drawer is held, a change from another device must not redraw the screen under the finger. It is redrawn when the drawer is let go. */
function layIdle(){if(LIVE.on&&LIVE.pending&&!LD)liveRerender()}
function layDragCell(e){if(!UI||UI.view!=='layout'||LAYU.mv)return null;var c=e.target&&e.target.closest?e.target.closest('.lay-c[data-v]'):null;return c&&!c.classList.contains('empty')&&!c.classList.contains('lay-ghost')?c:null}
document.addEventListener('pointerdown',function(e){LAYU.eat=0;if(e.pointerType==='touch'||e.button!==0||LD)return;var c=layDragCell(e);if(!c)return;LD={bin:c.dataset.v,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,touch:false,on:false}});
document.addEventListener('pointermove',function(e){if(!LD||LD.touch||e.pointerType==='touch')return;if(!LD.on){LD.x=e.clientX;LD.y=e.clientY;if(Math.abs(e.clientX-LD.x0)+Math.abs(e.clientY-LD.y0)>7)layDragBegin();return}layDragTo(e.clientX,e.clientY)});
document.addEventListener('pointerup',function(e){if(!LD||LD.touch||e.pointerType==='touch')return;if(LD.on)layDragTo(e.clientX,e.clientY);layDragEnd(true)});
document.addEventListener('pointercancel',function(e){if(LD&&!LD.touch&&e.pointerType!=='touch')layDragEnd(false)});
document.addEventListener('touchstart',function(e){LAYU.eat=0;if(LD){if(LD.touch&&e.touches.length>1)layDragEnd(false);return}if(e.touches.length!==1)return;var c=layDragCell(e);if(!c)return;var t=e.touches[0];
  LD={bin:c.dataset.v,x0:t.clientX,y0:t.clientY,x:t.clientX,y:t.clientY,touch:true,on:false};LD.timer=setTimeout(layDragBegin,380)},{passive:true});
document.addEventListener('touchmove',function(e){if(!LD||!LD.touch)return;var t=e.touches[0];
  if(!LD.on){if(Math.abs(t.clientX-LD.x0)+Math.abs(t.clientY-LD.y0)>10){clearTimeout(LD.timer);LD=null;layIdle()}return} /* a quick swipe is a scroll, not a drag */
  if(e.cancelable)e.preventDefault();layDragTo(t.clientX,t.clientY)},{passive:false});
document.addEventListener('touchend',function(e){if(!LD||!LD.touch)return;if(LD.on&&e.cancelable)e.preventDefault();layDragEnd(true)},{passive:false});
document.addEventListener('touchcancel',function(){if(LD&&LD.touch)layDragEnd(false)});
window.addEventListener('blur',function(){if(LD)layDragEnd(false)});
document.addEventListener('visibilitychange',function(){if(document.hidden&&LD)layDragEnd(false)});
document.addEventListener('contextmenu',function(e){if(LD&&LD.touch)e.preventDefault()});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;if(LD&&LD.on){layDragEnd(false);e.preventDefault()}else if(LAYU.mv&&UI&&UI.view==='layout'){LAYU.mv=null;render()}});
/* the tap or click that ends a drag must not also open the drawer */
document.addEventListener('click',function(e){if(Date.now()-LAYU.eat<450){LAYU.eat=0;e.stopPropagation();e.preventDefault()}},true);
function layBarHTML(){var u=LAYU.u[LAYU.u.length-1],r=LAYU.r[LAYU.r.length-1],rp=layReprint(),h='';
  h+='<div class="lay-bar"><button class="btn ghost" data-act="lay-undo"'+(u?'':' disabled')+'>Undo</button><button class="btn ghost" data-act="lay-redo"'+(r?'':' disabled')+'>Redo</button>'
    +'<span class="small muted lay-last">'+(u?'Last change: '+esc(u.label)+'.':'No changes yet on this device.')+'</span><span class="lay-bar-r"><button class="btn" data-act="lay-print-all">Print all labels</button><button class="btn ghost" data-act="lay-add-cab">Add a cabinet</button></span></div>';
  if(LAYU.mv)h+='<div class="note lay-mv" role="status"><span><b>Moving drawer '+esc(LAYU.mv)+'.</b> Tap the spot it goes to. If that spot is full, the two drawers trade places.</span><button class="btn sm ghost" data-act="lay-mv-cancel">Cancel</button></div>';
  if(rp.length)h+='<div class="note low lay-rp"><span><b>'+rp.length+' label'+(rp.length>1?'s':'')+' changed.</b> Print '+(rp.length>1?'them':'it')+' again: '+esc(rp.slice(0,14).join(', '))+(rp.length>14?' and '+(rp.length-14)+' more':'')+'.</span><span class="row" style="gap:8px"><button class="btn sm" data-act="lay-rp-print">Print these labels</button><button class="btn sm ghost" data-act="lay-rp-clear">I printed them. Clear the list.</button></span></div>';
  return h}
