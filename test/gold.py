"""Gold: where it comes from, that it is kept, and that it never touches skill points."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal'] if sys.platform=='darwin' else []);pg=b.new_page(viewport={'width':390,'height':780});er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    pg.add_init_script("window.__manual=true;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save',JSON.stringify({pts:7,own:['heavy'],cls:'mage'}))");url=serve();pg.goto(url);ready(pg)
    ev=pg.evaluate;SV="JSON.parse(localStorage.getItem('marble-save'))"
    T('a save from before gold still works',ev("()=>[proto.SAVE.gold,proto.SAVE.pts,proto.SAVE.cls,document.getElementById('purse').hidden]"),lambda v:v==[0,7,'mage',True])
    ev("()=>{window.run=n=>{for(let i=0;i<n;i++){proto.S.hp=5;proto.update(1/60);proto.render()}};proto.setMode('dungeon');proto.begin();run(60);proto.E.length=0}")
    T('a coin is worth one, and skill points stay as they were',ev("()=>{const P=proto,{M,S}=P;P.spill(M.x+1,M.y+1,M.z,5);run(150);return [S.gold,P.SAVE.gold,P.SAVE.pts,P.coins.length]}"),lambda v:v==[5,5,7,0])
    T('it is saved without the run ending',ev(f"async()=>{{for(let i=0;i<100&&{SV}.gold!==5;i++)await new Promise(r=>setTimeout(r,100));return {SV}.gold}}"),lambda v:v==5)
    T('and at once when you leave the app',ev(f"()=>{{const P=proto;P.gain(1);Object.defineProperty(document,'hidden',{{value:true,configurable:true}});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;const v={SV}.gold;P.SAVE.gold--;P.S.gold--;return v}}"),lambda v:v==6)
    T('coins out of reach fade',ev("()=>{const P=proto,{M}=P;P.spill(M.x,M.y+1,M.z,3);for(const c of P.coins){c.x=M.x+12;c.z=M.z}for(let i=0;i<800;i++){M.vx=M.vz=0;P.S.hp=5;for(const c of P.coins)c.x=Math.max(c.x,M.x+9);P.update(1/60)}return [P.coins.length,P.S.gold]}"),lambda v:v==[0,5])
    T('big enemies pay, small ones do not',ev("()=>{const P=proto,{M}=P,go=big=>{P.coins.length=0;P.E.length=0;const e=P.newEnemy(M.x+3,M.z,big,-1,'grunt',true);e.t=1;e.hp=.01;P.hit(e,1,0,0,0,0);return P.coins.length};return [go(false),go(true)]}"),lambda v:v==[0,2])
    ev("()=>{const P=proto;P.coins.length=0;P.S.floor=3;P.bonus()}")
    T('coins lie down the hill, on solid ground',ev("()=>{const P=proto;return [P.coins.length,P.coins.every(c=>c.lie&&!P.PITS.some(q=>c.x>q.x0&&c.x<q.x1&&c.z>q.z0&&c.z<q.z1))]}"),lambda v:25<v[0]<=160 and v[1])
    T('they wait for you',ev("()=>{const n=proto.coins.length;for(let i=0;i<900;i++){proto.M.vx=proto.M.vz=0;proto.choice.open=false;proto.update(1/60)}return proto.coins.length>=n-3}"),lambda v:v)
    for m,want in((.5,60),(1.1,40),(1.9,25),(4,10)):
        T(f'a run at {m} of gold time pays',ev("m=>{const P=proto,{S}=P;S.floor=3;proto.choice.open=false;P.bonus();P.coins.length=0;const a=S.gold;S.ko+=proto.race.count;proto.race.clock=proto.race.gold*m;P.finish();const v=[S.gold-a,document.getElementById('pick').textContent.includes('+'+(S.gold-a)+' gold')];document.getElementById('pick').hidden=true;return v}",m),lambda v:v==[want,True])
    T('each arena wave pays, and being thrown out keeps it',ev("()=>{const P=proto,{S}=P;P.begin();P.S.floor=1;P.descend();P.coins.push({x:P.M.x+15,y:1,z:P.M.z,vx:0,vy:0,vz:0,t:0,go:0});P.WORLD.D.door={id:1,x:0,z:0,left:true};const a=S.gold;P.enterDen();const none=P.coins.length;proto.den.wave=1;proto.den.rest=0;proto.den.queue=0;P.E.length=0;S.hp=5;P.update(1/60);const w=S.gold-a;P.leaveDen(false);return [none,w,S.gold-a]}"),lambda v:v==[0,10,10])
    T('coins left in the dungeon are still there after the arena',ev("()=>{proto.denDone();return proto.coins.length}"),lambda v:v==1)
    T('the end screen says how much',ev("()=>{const P=proto;proto.choice.open=false;P.S.on=true;P.S.gold=0;P.gain(34);P.endRun('x',0);return new Promise(r=>setTimeout(()=>r(document.getElementById('treeSay').textContent),150))}"),lambda v:'34 gold' in v)
    g=ev("()=>proto.SAVE.gold");pg.reload();ready(pg)
    T('it is there next time, on the opening page',ev("()=>[proto.SAVE.gold,document.getElementById('purse').hidden,document.getElementById('purseN').textContent]"),lambda v:v==[g,False,str(g)])
    pg.goto(url+'?debug');ready(pg);T('none in the test room',ev("()=>{const P=proto;P.setMode('lab');P.begin();const a=P.SAVE.gold;P.gain(50);return P.SAVE.gold-a}"),lambda v:v==0)
    T('no errors',er,lambda v:not v);b.close()
sys.exit(1 if bad else 0)
