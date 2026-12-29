"""The daily downhill: one track a day for everyone, your best time per class, and gold that can't be farmed."""
import json,sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
DAY=20800
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);er=[];url=serve()
    def page(day,save=None,art=True):
        pg=b.new_context(viewport={'width':390,'height':780}).new_page();pg.on('pageerror',lambda e:er.append(str(e)))
        pg.add_init_script("window.__manual=true;window.day=%d;Date.now=()=>(window.day+.5)*864e5;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save',%s)"%(day,json.dumps(json.dumps(save or {}))));pg.goto(url);ready(pg)
        pg.evaluate("""()=>{const P=proto,{S}=P;window.look=()=>JSON.stringify([P.D.segs.map(g=>[g.kind,g.ax,g.s]),S.floor,P.PILLARS,P.E.map(e=>[e.x,e.z,+e.s.toFixed(4),e.look])]);window.end=(t)=>{proto.race.before=S.ko-proto.race.count;proto.race.clock=t;proto.race.pits=proto.race.combos=0;P.finish()};window.txt=()=>document.getElementById('pick').innerText.replace(/\\s+/g,' ')}""");return pg
    a,c,d=page(DAY),page(DAY,{'cls':'mage','gold':900,'stats':{'runs':50}}),page(DAY+1)
    for q in(a,c,d):q.click('#mDaily');q.evaluate("()=>{Math.random();Math.random()}");q.click('#play')
    A,C,D=[q.evaluate('()=>look()') for q in(a,c,d)]
    T('two players get the same track and scarecrows, whoever they are',len(A),lambda v:A==C and v>500);T('tomorrow is different',A==D,lambda v:not v)
    T('everyone starts with a boost',[q.evaluate('()=>proto.tank.full') for q in(a,c,d)],lambda v:v==[1,1,1])
    T('and it is the same when you go again',a.evaluate("()=>{proto.begin();return look()}")==A,lambda v:v)
    T('dungeon tracks stay random',a.evaluate("()=>{const f=()=>{proto.S.floor=6;return JSON.stringify(proto.slopeWorld(6).D.segs.map(g=>[g.kind,g.ax,g.s]))};return new Set(Array.from({length:12},f)).size}"),lambda v:v>4)
    T('a month of tracks: all different enough, and random numbers are put back',a.evaluate("()=>{const R=Math.random,s=new Set();for(let n=0;n<30;n++)s.add(JSON.stringify(proto.seeded((20000+n)*7+1,()=>proto.slopeWorld(3+3*(n%3))).D.segs.map(g=>[g.kind,g.ax,g.s])));return [s.size,Math.random===R]}"),lambda v:v[0]>=27 and v[1])
    e=a.evaluate;e("()=>proto.begin()")
    T('map and clock show, nobody hurts you',e("()=>{proto.update(1/60);proto.render();return [document.getElementById('map').hidden,document.getElementById('info').className.includes('run'),proto.S.hp]}"),lambda v:v==[False,True,5])
    r=e("()=>{const at=proto.medalTimes(),S=proto.SAVE;S.gold=0;const o=[];const go=t=>{end(t);const w=txt();o.push([S.gold,S.daily.best.archer,w]);proto.choice.open=false;proto.begin()};go(at[2]+20);go(at[1]-.1);go(at[1]-.1);go(at[0]-1);go(at[0]-1);return o}")
    T('a better medal pays only what it adds, the same one nothing',[x[0] for x in r],lambda v:v==[10,40,40,60,60])
    T('the best time is kept',[x[1] for x in r],lambda v:v[0]>v[1]==v[2]>v[3]==v[4])
    T('and it says how you did',[x[2] for x in r],lambda v:'first time today' in v[0] and 'New best!' in v[1] and 'Your best is' in v[2] and all('Go again' in x and 'A new track in 12 hours' in x for x in v))
    T('it says how much of the day\'s gold you have',[x[2].split('hours. ')[1] for x in r],lambda v:v[0]=='Gold today: 10 of 120.' and v[4]=='Gold today: 60 of 120.')
    T('and when you have it all',e("()=>{const d=proto.SAVE.daily,c=d.coins;d.coins=75;end(20);const t=txt();proto.SAVE.daily.coins=c;proto.choice.open=false;proto.begin();return t}"),lambda v:"You have all of today's gold." in v)
    T('coins stop paying after one track of them',e("()=>{const S=proto.SAVE;S.gold=0;for(let k=0;k<3;k++){proto.begin();for(let i=0;i<60;i++){const c=proto.coins[i%proto.coins.length];if(!c)break;Object.assign(proto.M,{x:c.x,y:c.y,z:c.z,vx:0,vy:0,vz:0,fall:0});proto.update(1/60)}}return S.gold}"),lambda v:20<v<=60)
    e("()=>{proto.begin();end(20)}");a.wait_for_timeout(400);a.click('#dayX');T('Menu goes to the opening page, with your best on it',[a.is_visible('#start'),a.is_visible('#hud'),a.inner_text('#modeSay')],lambda v:v[0] and not v[1] and 'Your best: 0:' in v[2])
    e("()=>proto.setClass('mage')");T('each class has its own best',a.inner_text('#modeSay'),lambda v:v=='Combos take time off the clock.')
    a.reload();ready(a);a.click('#mDaily');T('it is still there after a restart',e("()=>proto.SAVE.daily.best.archer>0"),lambda v:v)
    e("()=>{window.day++}");T('a new day starts fresh',e("()=>[proto.dayBook().best.archer,proto.dayBook().paid]"),lambda v:v==[None,0])
    a.click('#play');e("()=>{for(let i=0;i<30;i++)proto.update(1/60);proto.rest(true)}");T('pause offers to start over',a.is_visible('#again'),lambda v:v)
    a.click('#again');T('which puts you back at the top',e("()=>[proto.paused.resting,proto.S.on,proto.race.clock]"),lambda v:v==[False,True,0])
    e("()=>{window.w=[proto.SAVE.pts,proto.SAVE.stats.runs];proto.rest(true)}");a.click('#quitRun');a.click('#quitRun');a.wait_for_selector('#start:not([hidden])',timeout=3000)
    T('quitting goes to the opening page and is not a dungeon run',e("()=>[document.getElementById('tree').hidden,proto.SAVE.pts===w[0],proto.SAVE.stats.runs===w[1]]"),lambda v:v==[True,True,True])
    a.click('#mDungeon');a.click('#play');T('the dungeon still works, and a new player still gets the first lesson',e("()=>[proto.S.floor,proto.race,!!proto.les]"),lambda v:v==[1,None,True]);e("()=>proto.rest(true)");T('no starting over there',a.is_visible('#again'),lambda v:not v)
    for s in({'daily':'x'},{'daily':{'day':DAY}},{'daily':{'day':DAY,'best':None}},{'daily':{'day':DAY+9,'best':{'archer':1}}}):
        q=page(DAY,s);q.click('#mDaily');T(f'an odd save is fine {s}',q.evaluate("()=>[proto.dayBook().day,Object.keys(proto.dayBook().best).length]"),lambda v:v==[DAY,0]);q.close()
    T('no errors',er,lambda v:not v);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
