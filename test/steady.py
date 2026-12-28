"""Nothing moves under your finger because some text got longer or shorter: tries every choice on each screen and measures."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
# name, width, height, right, bottom
SZ=[('duo cover',466,678,84,34),('duo open',951,669,84,34),('iPhone',430,932,0,34),('small',375,667,0,0),('smallest',320,568,0,0)]
BOX="sel=>[...document.querySelectorAll(sel)].filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.dataset.slot||e.dataset.tab||e.className||e.tagName,...[r.left,r.top,r.width,r.height].map(Math.round)]})"
START='#modes,#classes,#play,#sheetGo,#shopGo,#treeA,#start .setGo,#snds,#purse'
SHEET='#sheetX,#sheetV,#slots button,#sheetT,#tabs,#sheetB,#sheet section'
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();er=[]
    for n,w,h,ri,bo in SZ:
        pg=b.new_page(viewport={'width':w,'height':h});pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script("window.__manual=true;localStorage.setItem('marble-save','{\"gold\":14,\"pts\":3}')")
        pg.context.new_cdp_session(pg).send('Emulation.setSafeAreaInsetsOverride',{'insets':{'top':0,'right':ri,'bottom':bo,'left':0}});pg.goto(url);ready(pg);ev=pg.evaluate
        def still(what,sel,states):
            seen={}
            for label,js in states:
                ev(js)
                for k,*r in ev(BOX,sel):seen.setdefault(k,[]).append(r)
            moved={k:[max(c)-min(c) for c in zip(*l)] for k,l in seen.items()};T(f'{n}: {what}',{k:v for k,v in moved.items() if max(v)>1} or f'{len(seen)} things, {len(states)} choices',lambda v:isinstance(v,str) and len(seen)>0 and len(states)>1)
        each=lambda sel:[(i,f"()=>document.querySelectorAll('{sel}')[{i}].click()") for i in range(ev(f"()=>document.querySelectorAll('{sel}').length"))]
        still('choosing a mode',START,each('#modes button:not([hidden])'))
        still('choosing a class',START,each('#classes button'))
        still('a message comes and goes',START,[(0,"()=>{note.textContent='Tap Play once more to turn on tilt.';note.hidden=false}"),(1,'()=>{note.hidden=true}')])
        ev("()=>document.getElementById('sheetGo').click()");still('choosing a slot',SHEET,each('#slots button'));ev("()=>document.getElementById('sheetX').click()")
        ev("()=>document.getElementById('shopGo').click()");still('shop tabs',SHEET,each('#tabs button'));ev("()=>document.querySelector('#tabs button').click()");still('trying things on',SHEET,each('#items button'));ev("()=>document.getElementById('sheetX').click()")
        ev("()=>document.getElementById('treeA').click()");still('skill tree','#tree header,#treeSay,#branches,#sel,#treeX',each('#branches button'))
        T(n+': the unlock button keeps its place',ev("()=>{const s=new Set;for(let i=0;i<document.querySelectorAll('#branches button').length;i++){document.querySelectorAll('#branches button')[i].click();const e=[...document.querySelectorAll('#buy,#selO')].find(e=>e.offsetWidth),r=e.getBoundingClientRect();s.add([r.left,r.top,r.width,r.height].map(Math.round).join())}return s.size}"),lambda v:v==1);ev("()=>document.getElementById('treeX').click()")
        ev("()=>{proto.begin();proto.E.length=0;proto.update(1/60);proto.powerTimers.rush=proto.powerTimers.freeze=5}")
        v=ev("""()=>{const P=proto,g=s=>document.querySelector(s).getBoundingClientRect(),o=[];for(const k of [0,4,9,14]){for(const j in P.LV)P.LV[j]=0;Object.keys(P.LV).slice(0,k).forEach(j=>P.LV[j]=1);P.applyUps();document.getElementById('gold').classList.add('on');P.render();o.push([Math.round(g('#fx').top-g('#info').bottom),Math.round(g('#hp').height)])}return o}""")
        T(n+': timers stay clear of the skills, hearts on one line',v,lambda v:all(a>=4 and h<=21 for a,h in v));pg.close()
    T('no page errors',er,lambda v:v==[]);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
