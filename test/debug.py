"""The debug buttons on the opening page: gold, and wiping what is saved. Players never see them."""
import subprocess,sys
from playwright.sync_api import sync_playwright
from page import serve,ready,ROOT
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
SV="JSON.parse(localStorage.getItem('marble-save'))"
# stands in for the iPhone's own copy of the save, which outlives a reload
APP="""window.__manual=true;const K='test-prefs',all=()=>JSON.parse(sessionStorage.getItem(K)||'{}'),put=o=>sessionStorage.setItem(K,JSON.stringify(o));
window.Capacitor={isNativePlatform:()=>true,Plugins:{Preferences:{set:async({key,value})=>put({...all(),[key]:value}),get:async({key})=>({value:all()[key]??null}),remove:async({key})=>{await new Promise(r=>setTimeout(r,60));const o=all();delete o[key];put(o)}}}}"""
T('the pack check copes with a debug build',subprocess.run(['node','scripts/check-packs.mjs','--debug'],cwd=ROOT,capture_output=True).returncode,lambda v:v==0)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve()
    pg=b.new_page(viewport={'width':430,'height':932});pg.add_init_script('window.__manual=true');pg.goto(url);ready(pg)
    T('players never see them',pg.is_visible('#dbg'),lambda v:v is False);pg.close()
    for n,w,h in(('iphone',430,932),('small',375,667),('duo-cover',466,678),('duo-open',669,951),('duo-sideways',951,669)):
        pg=b.new_page(viewport={'width':w,'height':h});pg.add_init_script('window.__manual=true');pg.goto(url+'?debug');ready(pg);pg.wait_for_timeout(250);pg.screenshot(path=f'shots/debug-{n}.png')
        T(n+': both on screen',pg.evaluate("()=>[...document.querySelectorAll('#dbg button')].map(e=>e.getBoundingClientRect()).every(r=>r.width>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight)"),lambda v:v);pg.close()
    pg=b.new_page(viewport={'width':430,'height':932});er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script(APP);pg.goto(url+'?debug');ready(pg);ev=pg.evaluate
    pg.click('#moreGold');pg.click('#moreGold')
    T('two taps, 2,000 gold, saved and shown',ev(f"()=>[proto.SAVE.gold,{SV}.gold,document.getElementById('purseN').textContent]"),lambda v:v==[2000,2000,'2,000'])
    ev("()=>{localStorage.setItem('marble-tune','{}');proto.gain(5)}") # leaves a save waiting to happen
    pg.click('#wipe');T('one tap only asks',ev(f"()=>[{SV}.gold>=2000,document.getElementById('wipe').textContent]"),lambda v:v==[True,'Tap again to wipe'])
    with pg.expect_navigation():pg.click('#wipe')
    ready(pg);pg.wait_for_timeout(900)
    T('the second wipes it, and the iPhone copy does not bring it back',ev("()=>[proto.SAVE.gold,proto.SAVE.pts,localStorage.getItem('marble-tune'),(JSON.parse(sessionStorage.getItem('test-prefs')||'{}')['marble-save']||'').includes('2005')]"),lambda v:v==[0,0,None,False])
    T('still in debug',pg.is_visible('#dbg'),lambda v:v);T('no page errors',er,lambda v:v==[]);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
