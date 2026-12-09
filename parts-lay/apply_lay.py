# Installs the Dec 9 2026 Drawer layout changes into renew-parts.html: drag a drawer, undo and redo,
# grow columns with parts in place, the reprint list, and saving the cabinet list on the lab server.
import sys
p=sys.argv[1] if len(sys.argv)>1 else '/mnt/user-data/outputs/renew-parts.html'
s=open(p,encoding='utf8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
assert 'var LAYU=' not in s,'already installed'
# 1. new code, before the layout actions
rep("var LAY_ACT={\n",open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'lay.js'),encoding='utf8').read()+"var LAY_ACT={\n")
# 2. the top of the screen
i=s.index("function viewLayout(){");j=s.index("  h+='<div class=\"lay-wrap\"><div class=\"lay-cabs\">';",i)
s=s[:i]+'''function viewLayout(){
  var C=cabs(),L=UI.lay||{},h='<header class="vh"><h1>Drawer layout</h1><p class="lede">The cabinets as they stand in the lab. Each box shows the same words as the printed label. To move a drawer, hold it and drag it to its new spot. Tap a drawer to see what is in it or to print its label.</p></header>';
  h+=layBarHTML();
'''+s[j:]
rep('''<button class="lay-c'+(I?'':' empty')+(sel?' on':'')+'" data-act="lay-pick"''','''<button class="lay-c'+(I?'':' empty')+(sel?' on':'')+(LAYU.mv===id?' mv-src':'')+(LAYU.mv&&LAYU.mv!==id?' mv-to':'')+'" data-act="lay-pick"''')
rep('''<button class="btn sm" data-act="lay-print-one" data-v="'+L.bin+'">Print this label</button>';''','''<div class="row" style="gap:8px"><button class="btn sm" data-act="lay-print-one" data-v="'+L.bin+'">Print this label</button>'+(ps.length?'<button class="btn sm ghost" data-act="lay-mv" data-v="'+L.bin+'">Move this drawer</button>':'')+'</div>';''')
# 3. the actions
rep("  'lay-pick':function(v){UI.lay={bin:v,q:''};render()},","  'lay-pick':function(v){if(LAYU.mv){if(v===LAYU.mv){LAYU.mv=null;render()}else layMove(LAYU.mv,v);return}UI.lay={bin:v,q:''};render()},\n  'lay-undo':function(){layUndo(false)},\n  'lay-redo':function(){layUndo(true)},\n  'lay-mv':function(v){LAYU.mv=v;UI.lay=null;render();window.scrollTo(0,0)},\n  'lay-mv-cancel':function(){LAYU.mv=null;render()},\n  'lay-rp-print':function(){var b=layReprint();if(b.length)printLabels(b)},\n  'lay-rp-clear':function(){LAYU.base={};layBaseSave();render();toast('List cleared.')},")
rep("var from=p.bin;p.bin=to;p.loc='bin';if(!p.stocked){p.stocked=true;p.min=p.min||0}save();UI.lay.q='';render();","var from=p.bin;layDo(partName(p)+' put in '+to,function(){p.bin=to;p.loc='bin';if(!p.stocked){p.stocked=true;p.min=p.min||0}});UI.lay.q='';render();")
rep("var from=p.bin;p.bin=null;p.loc='tbd';save();render();","var from=p.bin;layDo(partName(p)+' taken out of '+from,function(){p.bin=null;p.loc='tbd'});render();")
i=s.index("    /* drawers are numbered left to right, top to bottom, so changing the column count renumbers filled drawers");j=s.index("  'lay-add-cab':",i)
old_head="    if(used.length){toast('Move the parts out of '+used.map(function(x){return a[0]+x}).join(', ')+' first.');return}\n"
assert s[i-len(old_head):i]==old_head
s=s[:i-len(old_head)]+"    if(nv===c[k])return;if(k==='cols'){layCols(a[0],nv);return}\n"+old_head+"    layDo('cabinet '+a[0]+' changed from '+c.rows+' to '+nv+' rows',function(){c.rows=nv});render()},\n"+s[j:]
rep("C[k]={name:'New cabinet',cols:4,rows:4};save();render();","layDo('cabinet '+k+' added',function(){C[k]={name:'New cabinet',cols:4,rows:4}});render();")
rep("if(usedBins(v).length){toast('Take the parts out first.');return}delete cabs()[v];if(UI.lay&&UI.lay.bin&&UI.lay.bin.charAt(0)===v)UI.lay=null;save();render();","if(usedBins(v).length){toast('Take the parts out first.');return}if(Object.keys(cabs()).length<2){toast('Keep at least one cabinet.');return}layDo('cabinet '+v+' removed',function(){delete cabs()[v]});if(UI.lay&&UI.lay.bin&&UI.lay.bin.charAt(0)===v)UI.lay=null;render();")
rep("if(el&&el.value.trim()){cabs()[v].name=el.value.trim();save()}","if(el&&el.value.trim()){var nm=el.value.trim();layDo('cabinet '+v+' renamed',function(){cabs()[v].name=nm})}")
# 4. the cabinet list is saved on the lab server (it was kept on one device only)
rep("var LIVE_KV=['pairings','suppliers','draftQty','draftRemoved'];","var LIVE_KV=['pairings','suppliers','draftQty','draftRemoved','cabs'];")
rep("  LIVE_KV.forEach(function(c){var m=S[c]||{},k;for(k in m)if(m[k]!==undefined&&m[k]!==null)s.kv[c][c.indexOf('draft')===0?liveKvOut(k):k]=liveCanon(m[k])});\n  return s}",
    "  LIVE_KV.forEach(function(c){var m=S[c]||{},k;\n    /* cabinets: a device that still shows the starting cabinets sends nothing until the server has a cabinet list or a person changes one */\n    if(c==='cabs'&&!LIVE.cabsSrv){if(!S.cabs||layCabsStr(S.cabs)===layCabsStr(CABS))return;LIVE.cabsSrv=true}\n    for(k in m)if(m[k]!==undefined&&m[k]!==null)s.kv[c][c.indexOf('draft')===0?liveKvOut(k):k]=liveCanon(m[k])});\n  return s}")
rep("  LIVE_KV.forEach(function(c){var m={};(docs[c]||[]).forEach(function(r){m[c.indexOf('draft')===0?liveKvIn(r.id):r.id]=r.d.v});S[c]=m});\n  LIVE.base=liveSnap();",
    "  LIVE_KV.forEach(function(c){var m={};(docs[c]||[]).forEach(function(r){m[c.indexOf('draft')===0?liveKvIn(r.id):r.id]=r.d.v});S[c]=m});\n  LIVE.cabsSrv=!!(docs.cabs||[]).length;if(!LIVE.cabsSrv)delete S.cabs; /* no cabinet list on the server yet: show the starting cabinets */\n  LIVE.base=liveSnap();")
rep("    if(op.t==='put'){m[lk]=op.d.v;B.kv[c][op.id]=liveCanon(op.d.v)}else if(op.t==='del'){delete m[lk];delete B.kv[c][op.id]}}",
    "    if(c==='cabs')LIVE.cabsSrv=true;\n    if(op.t==='put'){m[lk]=op.d.v;B.kv[c][op.id]=liveCanon(op.d.v)}else if(op.t==='del'){delete m[lk];delete B.kv[c][op.id]}}")
rep("function liveRerender(){if(liveTyping()){LIVE.pending=true;return}","function liveRerender(){if(liveTyping()||(typeof LD!=='undefined'&&LD)){LIVE.pending=true;return}")
# 5. styles
css='''.lay-c{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.lay-c:not(.empty){cursor:grab}
.lay-c.drag-src{opacity:.3}
.lay-c.drop,.lay-c.mv-to:hover{border-color:var(--accent);border-style:solid;background:var(--accent-soft);box-shadow:0 0 0 3px var(--accent-soft)}
.lay-c.mv-src{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.lay-c.mv-to{cursor:pointer;border-style:dashed}
.lay-ghost{position:fixed;left:0;top:0;z-index:80;pointer-events:none;margin:0;border-color:var(--accent);background:var(--surface);box-shadow:0 12px 30px rgba(0,0,0,.3);opacity:.96;will-change:transform}
html.lay-dragging,html.lay-dragging *{cursor:grabbing!important}
html.lay-dragging{-webkit-user-select:none;user-select:none}
.lay-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}
.lay-bar .lay-last{flex:1 1 180px;min-width:0}
.lay-bar-r{display:flex;flex-wrap:wrap;gap:8px}
.lay-bar .btn[disabled]{opacity:.45;cursor:default}
.lay-mv,.lay-rp{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:0 0 14px}
.lay-mv{position:sticky;top:8px;z-index:6;box-shadow:0 4px 14px rgba(0,0,0,.12)}
'''
a=".lay-panel h4{margin:8px 0 0;font-size:14px}\n"
assert s.count(a)==1
s=s.replace(a,a+css)
open(p,'w',encoding='utf8').write(s);print('installed',len(s))
