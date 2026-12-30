"""Nothing you press or read sits under a phone's camera: the iPhone Duo keeps a strip clear at the side, not the top."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
# (name, width, height, top, right, bottom, left). The first is what the Duo's cover screen reports in the simulator.
S=[('duo cover',466,678,0,84,34,0),('duo open, upright',669,951,0,84,34,0),('duo open, sideways',951,669,0,84,34,0),('camera on the left',951,669,0,0,34,84),('ordinary iPhone',430,932,59,0,34,0),('smaller iPhone',375,812,50,0,34,0),('smallest iPhone',375,667,20,0,0,0)]
IN='''ids=>{const q=getComputedStyle(document.documentElement),i=document.createElement('i');i.style.cssText='position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(i);
 const c=getComputedStyle(i),n=k=>parseFloat(c['padding'+k]),t=n('Top'),r=innerWidth-n('Right'),l=n('Left');i.remove();
 return ids.flatMap(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth).map(e=>[s,e.getBoundingClientRect()])).filter(([,b])=>b.right>r+.5||b.left<l-.5||b.top<t-.5||b.bottom>innerHeight).map(([s,b])=>s+' '+[b.left,b.top,b.right,b.bottom].map(Math.round))}'''
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve()
    for n,w,h,t,r,bo,l in S:
        c=b.new_context(viewport={'width':w,'height':h});pg=c.new_page();er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script("window.__manual=true;localStorage.setItem('marble-save',JSON.stringify({gold:12345}))")
        c.new_cdp_session(pg).send('Emulation.setSafeAreaInsetsOverride',{'insets':{'top':t,'right':r,'bottom':bo,'left':l}})
        pg.goto(url);ready(pg);k=n.replace(' ','-').replace(',','');T(n+': the strip is felt',pg.evaluate("()=>{const i=document.createElement('i');i.style.cssText='position:fixed;padding-right:env(safe-area-inset-right)';document.body.append(i);const v=parseFloat(getComputedStyle(i).paddingRight);i.remove();return v}"),lambda v,r=r:v==r)
        pg.screenshot(path=f'shots/inset-{k}-start.png');T(n+': sound buttons clear',pg.evaluate(IN,['#snds button']),lambda v:v==[])
        T(n+': title not behind them',pg.evaluate("()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#start h1'));const t=[...r.getClientRects()];return [...document.querySelectorAll('#snds button')].some(e=>{const b=e.getBoundingClientRect();return t.some(a=>a.width&&a.right+4>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom)})}"),lambda v:v is False)
        T(n+': gold shows',pg.evaluate("()=>document.querySelector('#purse').offsetWidth"),lambda v:v>0)
        T(n+': sound buttons cover no other button',pg.evaluate("()=>[...document.querySelectorAll('#snds button')].flatMap(s=>{const g=s.getBoundingClientRect();return [...document.querySelectorAll('#start button')].filter(e=>e.offsetWidth&&!e.closest('#snds')).filter(e=>{const a=e.getBoundingClientRect();return a.right>g.left&&a.left<g.right&&a.bottom>g.top&&a.top<g.bottom}).map(e=>e.textContent)})"),lambda v:v==[])
        T(n+': gold clear',pg.evaluate(IN,['#purse']),lambda v:v==[])
        T(n+': gold not over the title or a button',pg.evaluate("()=>{const g=document.querySelector('#purse').getBoundingClientRect(),r=document.createRange();r.selectNodeContents(document.querySelector('#start h1'));const words=[...r.getClientRects()].map(a=>({width:a.width,left:a.left,right:a.right,top:a.top+a.height*.15,bottom:a.bottom-a.height*.15}));return [...words,...[...document.querySelectorAll('#start button,#snds button')].filter(e=>e.offsetWidth&&e.id!=='purse'&&!e.closest('#purse')).map(e=>e.getBoundingClientRect())].some(a=>a.width&&a.right>g.left&&a.left<g.right&&a.bottom>g.top&&a.top<g.bottom)}"),lambda v:v is False)
        for go,what in (('#sheetGo','sheet'),('#shopGo','shop')):
            pg.click(go);pg.wait_for_timeout(300);pg.screenshot(path=f'shots/inset-{k}-{what}.png')
            T(n+f': {what} clear',pg.evaluate(IN,['#sheetX','#sheetH','#sheet .gold','#slots button','#sheet section','#sheetB']),lambda v:v==[]);pg.click('#sheetX')
        pg.evaluate("()=>{const P=proto;P.setMode('dungeon');P.begin();for(let i=0;i<20;i++){P.update(1/60);P.render()}}");pg.wait_for_timeout(100)
        pg.screenshot(path=f'shots/inset-{k}-play.png');T(n+': pause, map and score clear',pg.evaluate(IN,['#pause','#map','#info']),lambda v:v==[])
        pg.evaluate("()=>{document.querySelector('#bossN').textContent='Splitting Raging Bull of Thunder';document.querySelector('#boss').hidden=false}");T(n+': boss card clear',pg.evaluate(IN,['#boss']),lambda v:v==[])
        pg.evaluate("async()=>{const w=await import('./src/win/page.js'),c=await import('./src/win/winner.js'),{UP}=await import('./src/skills/table.js'),{RELIC}=await import('./src/pickups/relics.js');c.crown({name:'Wwwwwwwwwwwwww',title:'the Unkillable',cls:'archer',wear:{},ko:1234,level:20,seconds:900,best:99,lost:30,gold:999,relics:Object.keys(RELIC).slice(0,4),skills:Object.fromEntries(Object.keys(UP).map(k=>[k,2]))},false);w.openWinPage(()=>{})}");pg.wait_for_timeout(200)
        pg.screenshot(path=f'shots/inset-{k}-win.png');T(n+': the page after a win clear, with every skill',pg.evaluate(IN,['#winN','#winS div','#winK li','#winGo']),lambda v:v==[])
        T(n+': no page errors',er,lambda v:v==[]);c.close()
    b.close()
print('bad',bad);sys.exit(1 if bad else 0)
