"""The first room teaches by pictures in the floor, once: lean, tap, flick. Dummies can't hurt you and nothing blocks the way."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();er=[]
    def page(q='',save='{}'):
        c=b.new_context(viewport={'width':430,'height':932});pg=c.new_page();pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script(f"window.__manual=true;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save','{save}')");pg.goto(url+q);ready(pg);return pg
    GO="()=>{const P=proto;P.inp.tilt=true;P.begin();P.update(1/60);P.render();return [!!P.les,P.E.filter(e=>e.dummy).length]}"
    pg=page();ev=pg.evaluate;T('a new player gets the lesson',ev(GO),lambda v:v[0] and v[1]>=4)
    # many layouts: everything lies on level floor, clear of walls, and you start still
    v=ev("""()=>{const P=proto,o=[];P.ren.render=()=>{};for(let i=0;i<40;i++){P.begin();const a=P.D.rooms[0],l=P.les;if(!l){o.push('none');continue}for(const k of['lean','tap','flick']){const [x,z]=l[k].at;if(Math.abs(x-a.cx)>a.hx-1||Math.abs(z-a.cz)>a.hz-1)o.push(k+' off the floor')}if(P.E.filter(e=>e.dummy).length<4)o.push('few dummies');const x=P.M.x,z=P.M.z;for(let n=0;n<60;n++)P.update(1/60);if(Math.hypot(P.M.x-x,P.M.z-z)>.05)o.push('rolls away at the start')}return o}""")
    T('40 layouts: pictures on the floor, a still start',v,lambda v:v==[])
    v=ev("()=>{const P=proto,{M,S}=P;P.begin();const e=P.E.find(e=>e.dummy);let n=0;for(let i=0;i<400;i++){M.x=e.x-1;M.z=e.z;M.vx=1;M.vz=0;P.update(1/60)}return S.hp}");T('leaning on a dummy never hurts',v,lambda v:v==5)
    # each starts untaught: the flick, now and then, carries the marble into the next room
    v=ev("()=>{const P=proto,{M,S}=P;delete P.SAVE.taught;P.begin();const t=P.les.tap.at,d=P.E.find(e=>e.dummy);M.x=t[0];M.z=t[1];M.vx=M.vz=0;P.inp.sx=P.inp.sy=P.inp.tx=P.inp.ty=0;P.update(1/60);P.render();const a=document.getElementById('act').classList.contains('hint'),x=d.x-M.x,z=d.z-M.z,l=Math.hypot(x,z);M.vx=x/l;M.vz=z/l;P.useAbility();for(let i=0;i<40;i++)P.update(1/60);P.render();return [a,document.getElementById('act').classList.contains('hint'),d.mode>0||!P.E.includes(d)]}")
    T('the button beckons until you fire, and a tap hits the dummy',v,lambda v:v==[True,False,True])
    v=ev("()=>{const P=proto,{M,S}=P;delete P.SAVE.taught;P.begin();for(let i=0;i<100;i++)P.update(1/60);const w=P.les.flick,y=w.rotation.y,x=-Math.sin(y),z=-Math.cos(y);M.x=w.at[0]-x*2;M.z=w.at[1]-z*2;const k=S.ko;P.boost((x-z)*Math.SQRT1_2,(-x-z)*Math.SQRT1_2);for(let i=0;i<60;i++){proto.choice.open=false;P.update(1/60)}return S.ko-k}");T('a flick along the arrow smashes through the dummies',v,lambda v:v>=4)
    ev("()=>{const P=proto;delete P.SAVE.taught;P.begin();P.update(1/60)}");T('quitting in the first room: it comes back',ev("()=>[!!proto.les,!!proto.SAVE.taught]"),lambda v:v==[True,False])
    T('leaving the room ends it for good',ev("()=>{const P=proto,m=P.D.rooms[1];P.M.x=m.cx;P.M.z=m.cz;P.update(1/60);const a=P.SAVE.taught&&JSON.parse(localStorage.getItem('marble-save')).taught===true;P.begin();return [a,!!P.les,P.E.some(e=>e.dummy)]}"),lambda v:v==[True,False,False])
    T('not on floor 2',page().evaluate("()=>{const P=proto;P.begin();P.descend();return !!P.les}"),lambda v:v is False)
    T('not for someone who has played before',page(save='{"stats":{"runs":3}}').evaluate(GO),lambda v:v==[False,0])
    T('not in the arena',page().evaluate("()=>{proto.setMode('arena');proto.begin();proto.render();return !!proto.les}"),lambda v:v is False)
    c=page('?debug','{"taught":true}');c.evaluate("localStorage.setItem('marble-tune','{\"lesson\":1}')");c.reload();ready(c);T('Tune brings it back',c.evaluate(GO),lambda v:v[0])
    pg=page();T('without tilt a hand shows the way',pg.evaluate("()=>{const P=proto;P.inp.tilt=false;P.begin();P.update(1/60);P.render();return !!P.les}"),lambda v:v);pg.screenshot(path='shots/lesson-touch.png')
    T('no page errors',er,lambda v:v==[]);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
