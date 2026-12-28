"""Flick to boost: a finger that lifts while still moving fast shoots the marble that way. Steering drags don't."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
# a finger with an exact clock: [ms, x, y] points, then the lift. Real touches would depend on how busy the machine is.
FINGER="""pts=>{const c=document.querySelector('canvas'),t0=performance.now();pts.forEach(([t,x,y],i)=>{const go=(k,t)=>{const e=new PointerEvent(k,{pointerId:7,clientX:x,clientY:y,bubbles:true});Object.defineProperty(e,'timeStamp',{value:t0+t});c.dispatchEvent(e)};
 go(i?'pointermove':'pointerdown',t);if(i===pts.length-1)go('pointerup',t+8)})}"""
FULL="()=>{const P=proto,M=P.M;P.tank.full=1;proto.ability.charges=1;proto.ability.cooldown=0;P.S.time+=9;P.E.length=0;M.x=M.z=0;M.vx=M.vz=M.vy=0;M.fall=0;P.inp.sx=P.inp.sy=0}"
SAY="()=>{const {M,S,T}=proto;return {v:+Math.hypot(M.vx,M.vz).toFixed(2),vx:+M.vx.toFixed(1),vz:+M.vz.toFixed(1),boost:proto.tank.full,chg:proto.ability.charges,top:T.top}}"
line=lambda n,ms,dx,dy=0:[[i*ms/n,215+dx*i/n,500+dy*i/n] for i in range(n+1)]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();er=[]
    def page(q,mode,w=430,h=932):
        pg=b.new_page(viewport={'width':w,'height':h});pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script('window.__manual=true');pg.goto(url+q);ready(pg)
        pg.evaluate("m=>{proto.setMode(m);proto.begin();proto.S.queue=0;for(let i=0;i<5;i++)proto.update(1/60);proto.render()}",mode);return pg
    pg=page('?debug','lab');ev=pg.evaluate
    def finger(pts):ev(FULL);ev(FINGER,pts);return ev(SAY)
    v=finger(line(5,80,140));T('a flick right goes right, just above top speed, and spends the boost',v,lambda v:v['top']*1.3<v['v']<v['top']*1.4 and v['vx']>10 and v['vz']<-10 and v['boost']==0 and v['chg']==1)
    v=finger(line(4,60,0,-90));T('a flick up goes up',v,lambda v:v['vx']<-10 and v['vz']<-10)
    v=finger([[0,215,500],[900,214,500]]+[[900+i*12,214-i*18,500] for i in range(1,5)]);T('a flick after resting the thumb works',v,lambda v:v['vx']<-10 and v['boost']==0)
    v=finger(line(8,130,-110)+[[230,104,500],[400,104,500]]);T('a quick steering drag that stops does not',v,lambda v:v['v']==0 and v['boost']==1)
    v=finger(line(30,500,-150));T('nor a slow drag let go while moving',v,lambda v:v['v']==0 and v['boost']==1)
    v=finger([[0,215,500],[30,221,502]]);T('nor a tap, which still fires the ability',v,lambda v:v['boost']==1 and v['chg']==0)
    ev(FULL);ev("()=>{proto.tank.full=.5}");ev(FINGER,line(5,80,140));T('no boost until it is full',ev(SAY),lambda v:v['v']==0 and v['boost']==.5)
    ev(FULL);T('turning round keeps your speed',ev("()=>{const {M}=proto;M.vx=-14;M.vz=14;proto.boost(1,0);return [M.vx>14,M.vz<-14]}"),lambda v:v==[True,True])
    # into the plain column at 11,3, then away
    T('right after a bounce it goes further',ev("""()=>{const P=proto,{M,S,T}=P;proto.tank.full=1;M.x=8;M.z=3;M.y=P.ground(8,3).h+.7;M.vx=14;M.vz=0;let n=0;while(M.vx>0&&n++<60)P.update(1/60);P.boost(-1,0);const a=Math.hypot(M.vx,M.vz)/T.top;S.time+=1;proto.tank.full=1;M.vx=M.vz=0;P.boost(-1,0);return [n,a,Math.hypot(M.vx,M.vz)/T.top].map(v=>+v.toFixed(2))}"""),lambda v:v[0]<60 and abs(v[1]-1.62)<.02 and abs(v[2]-1.35)<.02)
    ev(FULL);n=ev("""()=>{const P=proto,{S,E}=P;proto.tank.full=0;let n=0;while(proto.tank.full<1&&n<50){const e=P.newEnemy(5,5,false,-1);P.hit(e,99,1,1,1,0);n++}const f=proto.tank.full;proto.tank.full=0;P.hit(P.newEnemy(5,5,false,-1),99,1,1,1,9);return [n,f,proto.tank.full]}""");T('eight smashes fill it, blasts do not count',n,lambda v:v==[8,1,0])
    # the same speed meter shows both
    ev(FULL);bar="()=>{proto.render();return [document.getElementById('spd').textContent,document.querySelector('#boost').offsetHeight>0,document.querySelector('#boost i').style.transform,document.getElementById('bar').className,proto.halo.visible]}"
    T('the meter and a glow say it is ready',ev(bar),lambda v:v==['Flick!',True,'scaleX(1)','boosts full',True]);pg.screenshot(path='shots/boost-ready.png')
    T('the glow stays behind the marble and its hat',ev("()=>{const {halo,hatG,upG}=proto,o=[];proto.update(1/60);proto.render();let n=0;for(const c of [...hatG.children,...upG.children])c.traverse(m=>{n++;if(!(m.renderOrder>halo.renderOrder))o.push(m.type)});return [n>0,halo.material.transparent,o]}"),lambda v:v==[True,False,[]])
    ev("()=>{proto.tank.full=.5;proto.M.vx=10}");T('half full',ev(bar),lambda v:v==['Smashing',True,'scaleX(0.5)','boosts',False]);pg.screenshot(path='shots/boost-half.png')
    pg.keyboard.down('ArrowLeft');ev("()=>{proto.tank.full=1;proto.update(1/60)}");pg.keyboard.press('Shift');T('Shift boosts on a computer',ev('()=>proto.tank.full'),lambda v:v==0);pg.keyboard.up('ArrowLeft')
    pg=page('?debug','dungeon');T('ready on arriving at a floor',pg.evaluate("()=>{proto.tank.full=0;proto.descend();return proto.tank.full}"),lambda v:v==1)
    T('and at the top of every downhill',pg.evaluate("()=>['dungeon','daily'].map(m=>{proto.setMode(m);proto.begin();proto.tank.full=.3;m==='daily'?proto.begin():proto.bonus();proto.render();const b=proto.tank.full;return [b,proto.boost(1,0),proto.tank.full,document.getElementById('boost').offsetHeight>0]})"),lambda v:v==[[1,True,0,True]]*2)
    T('a scarecrow counts for less: twenty fill it',pg.evaluate("()=>{const {S,E}=proto;let n=0;while(proto.tank.full<1&&n<50){proto.hit(E[n],99,1,1,1,0);n++}return [n,proto.tank.full]}"),lambda v:v==[20,1])
    pg=page('','dungeon');T('players have it without the debug flag',pg.evaluate("()=>{const r=proto.boost(1,0);proto.render();return [r,document.getElementById('boost').hidden,proto.tank.full]}"),lambda v:v==[True,False,0])
    pg=page('?debug','lab',466,678);pg.evaluate('()=>proto.render()');pg.screenshot(path='shots/boost-duo.png')
    T('no page errors',er,lambda v:v==[]);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
