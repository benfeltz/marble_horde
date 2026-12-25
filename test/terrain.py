"""The terrain test room: vines bounce, webs catch and fling, mud slows, ice slides, flat walls keep your speed."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal'] if sys.platform=='darwin' else []);pg=b.new_page(viewport={'width':390,'height':780});er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    pg.add_init_script('window.__manual=true');url=serve();pg.goto(url);ready(pg)
    T('the published list of art is never an old copy',"cache: 'no-cache'" in open('src/assets.js').read(),lambda v:v)
    T('players do not see the test room',pg.evaluate("()=>document.getElementById('mLab').hidden"),lambda v:v)
    pg.goto(url+'?debug');ready(pg)
    T('the debug tools do',pg.evaluate("()=>document.getElementById('mLab').hidden"),lambda v:not v)
    pg.evaluate('''()=>{const P=proto,{S,M}=P;P.setMode('lab');P.begin();S.queue=0;P.E.length=0;
     window.idle=()=>{P.E.length=0;S.queue=0;S.gap=0;S.pick=false};
     window.roll=(x,z,vx,vz,n,each)=>{idle();Object.assign(M,{x:-5,z:20,y:.6,vx:0,vy:0,vz:0,fall:0});for(let i=0;i<30;i++){idle();P.update(1/60)}Object.assign(M,{x,z,y:P.ground(x,z).h+.6,vx,vy:0,vz,fall:0,air:false});for(let i=0;i<n;i++){idle();P.update(1/60);if(each&&each(i))break}return [M.vx,M.vz,M.x,M.z]};
     window.hitWall=(z,v)=>{let o=0,was=v;roll(-20,z,-v,0,60,()=>M.vx>0?(o=M.vx/was,true):(was=-M.vx,false));return +o.toFixed(2)}}''')
    T('speed kept: vine wall gives more than you came with, flat stone most of it',pg.evaluate("()=>[hitWall(0,12),hitWall(-16,12)]"),lambda v:v[0]>1.02 and .7<v[1]<.9)
    T('vine column: a gentle touch still kicks',pg.evaluate("()=>{let m=0;roll(-9,-.6,0,-4,60,()=>{m=Math.max(m,proto.M.vz)});return +m.toFixed(2)}"),lambda v:v>6.5)
    T('three vine columns never pump you up for ever',pg.evaluate("()=>{let m=0;for(let k=0;k<12;k++){const a=k*.52;roll(-7,-7,Math.cos(a)*20,Math.sin(a)*20,240,()=>{m=Math.max(m,Math.hypot(proto.M.vx,proto.M.vz))})}return +m.toFixed(1)}"),lambda v:v<=proto_top*1.36 if (proto_top:=pg.evaluate('()=>proto.T.top')) else False)
    pg.evaluate('''()=>{const P=proto,{S,M}=P;window.push=(x,y)=>{P.inp.keys={r:+(x>0),l:+(x<0),u:+(y>0),d:+(y<0)}};window.far=n=>{for(let i=0;i<n;i++){S.queue=0;S.gap=0;Object.assign(M,{x:-5,z:20,vx:0,vz:0});P.update(1/60)}}}''')
    pg.evaluate('''()=>{const {M,inp}=proto;window.sling=(vx,vz,x,y,wait=36)=>{let a=-1,o=null;inp.keys={};roll(2-vx*.12,-21,vx,vz,200,i=>{const h=proto.held;if(h&&h.on){if(a<0){a=i;if(x||y)push(x,y)}if(i-a===wait)proto.useAbility()}else if(a>=0){o=[(i-a)/60,M.vx,M.vz];return true}});inp.keys={};return o}}''')
    T('a tap launches you off a web, hardest at full stretch; left alone it lets go softly',pg.evaluate("()=>[sling(0,-10,0,0,2),sling(0,-10,0,0,36),sling(0,-10,0,0,999)].map(r=>[+r[0].toFixed(1),+r[2].toFixed(1)])"),lambda v:v[0][0]<.2 and v[1][1]>v[0][1]+3 and 1.4<v[2][0]<1.6 and 8<v[2][1]<v[1][1])
    T('that tap does not spend your ability',pg.evaluate("()=>{const {S}=proto;S.chg=1;sling(0,-10,0,0,10);return S.chg}"),lambda v:v==1)
    T('it fires where you tilt, and never into the wall',pg.evaluate("()=>[[1,-1],[-1,-1],[-1,0],[0,-1],[1,1],[1,0],[0,1],[-1,1]].map(([x,y])=>{const r=sling(0,-10,x,y),l=Math.hypot(r[1],r[2]);return [+(r[1]/l).toFixed(2),+(r[2]/l).toFixed(2)]})"),lambda v:v[0][0]>.9 and abs(v[1][0])<.05 and v[2][0]<-.6 and v[3][0]>.6 and all(d[1]>.3 for d in v))
    T('webs keep to the top speed for bounces',pg.evaluate("()=>{const r=sling(0,-40,0,0);return +(Math.hypot(r[1],r[2])/proto.T.top).toFixed(2)}"),lambda v:v<=1.36)
    T('being knocked off a web ends the hold',pg.evaluate("()=>{const M=proto.M;let a=-1,b=-1;roll(2,-21,0,-10,120,i=>{const on=!!proto.held?.on;if(on&&a<0){a=i;M.vx=14}else if(a>=0&&!on){b=i;return true}});return [b-a<=2,M.vx>8]}"),lambda v:v==[True,True])
    T('it lets you go for good',pg.evaluate("()=>{const M=proto.M;sling(0,-10,0,0);for(let i=0;i<60;i++){idle();proto.update(1/60)}return [proto.held===null,M.z>-19]}"),lambda v:v==[True,True])
    T('flicking away just after hitting vines throws you harder; too late does nothing',pg.evaluate("()=>{const M=proto.M,f=d=>{let hit=-1,o=0;proto.inp.keys={};roll(-21,0,-12,0,90,i=>{if(hit<0&&M.vx>0)hit=i;if(hit>=0){if(i===hit+d)push(1,-1);if(i===hit+d+2)proto.inp.keys={};if(i===hit+40){o=M.x;return true}}});proto.inp.keys={};return o+23.4};const none=f(999);return [f(3)/none,f(24)/none].map(v=>+v.toFixed(2))}"),lambda v:v[0]>1.18 and v[1]<v[0]-.1)
    T('ice: you keep your speed, but can hardly turn, and can still get off it',pg.evaluate("()=>{const P=proto,M=P.M,W=P.WORLD.ices[0];const f=(x,z)=>{let sp=0;roll(x,z,8,0,20);sp=M.vx;let t=0;roll(x,z,8,0,20,i=>{push(-1,-1);t=M.vz});P.inp.keys={};return [sp,t]};const a=f(W.x-3.5,W.z),b=f(-3,5);let n=999;roll(W.x,W.z,0,0,240,i=>{push(0,1);if(!P.iceAt(M.x,M.z)){n=i;return true}});P.inp.keys={};return [+(a[0]/8).toFixed(2),+(b[0]/8).toFixed(2),+(a[1]/b[1]).toFixed(2),+(n/60).toFixed(2)]}"),lambda v:v[0]>.97 and v[1]<.8 and v[2]<.5 and v[3]<1.8)
    T('shoved enemies slide much further on ice',pg.evaluate("()=>{const P=proto,W=P.WORLD.ices[0],go=(x,z)=>{idle();const e=P.newEnemy(x,z,false,-1,'grunt',true);Object.assign(e,{t:1,awake:true,stun:9,kx:9,kz:0});far(40);return e.x-x};return +(go(W.x-4,W.z)/go(0,5)).toFixed(1)}"),lambda v:v>1.8)
    T('mud: too slow to smash in it, but speed carries you through and pushing gets you out',pg.evaluate("()=>{const P=proto,W=P.WORLD.muds[0],M=P.M;let m=0;push(1,-1);roll(W.x-3,W.z,0,0,60,i=>{if(!P.mudAt(M.x,M.z))return true;m=Math.max(m,P.M.vx)});P.inp.keys={};let through=false,out=0;push(1,-1);roll(W.x-5,W.z,15,0,90,()=>{if(M.x>W.x+W.r){through=true;out=M.vx;return true}});P.inp.keys={};const t=[];for(const [x,y] of[[1,0],[-1,0],[0,1],[0,-1]]){let n=999;roll(W.x,W.z,0,0,240,i=>{push(x,y);if(!P.mudAt(M.x,M.z)){n=i;return true}});P.inp.keys={};t.push(n/60)}return [+m.toFixed(2),through,+out.toFixed(1),+Math.max(...t).toFixed(2)]}"),lambda v:0<v[0]<5.5 and v[1] and v[3]<1.8)
    T('a jump clears mud',pg.evaluate("()=>{const P=proto,W=P.WORLD.muds[0],M=P.M;const f=y=>{roll(W.x-1,W.z,8,0,0);Object.assign(M,{x:W.x-1,z:W.z,y,vx:8,vz:0,vy:0});for(let i=0;i<10;i++){idle();P.update(1/60)}return M.vx};return [+f(4).toFixed(2),+f(.6).toFixed(2)]}"),lambda v:v[0]>v[1]*1.3)
    T('enemies wade slowly',pg.evaluate("()=>{const P=proto,W=P.WORLD.muds[0],go=(x,z)=>{idle();const e=P.newEnemy(x,z,false,-1,'grunt',true);Object.assign(e,{t:1,awake:true,sp:1});far(1);const a=[e.x,e.z];far(30);return Math.hypot(e.x-a[0],e.z-a[1])};return +(go(W.x,W.z)/go(2,-14)).toFixed(2)}"),lambda v:.3<v<.55)
    T('shoved into webs they stick unhurt, into vines they bounce, into stone it hurts',pg.evaluate("()=>{const P=proto,go=(x,z,kx,kz)=>{idle();const e=P.newEnemy(x,z,false,-1,'grunt',true);Object.assign(e,{t:1,awake:true,hp:50,mhp:50,kx,kz});let back=0;for(let i=0;i<25;i++){far(1);back=Math.max(back,kx?e.kx:e.kz)}return [e.hp<50,e.stun>1,back>4]};return [go(2,-22,0,-25),go(-22,2,-25,0),go(16,-22,0,-25)]}"),lambda v:v[0]==[False,True,False] and v[1]==[False,False,True] and v[2][0])
    T('smashed bodies hang on the web',pg.evaluate("()=>{const P=proto;idle();const e=P.newEnemy(2,-21,false,-1,'grunt',true);Object.assign(e,{t:1,hp:.01});far(1);P.hit(e,1,0,3,-14,0);far(20);const y=e.y;far(20);return [!!e.hung,e.y===y]}"),lambda v:v==[True,True])
    T('the arena is unchanged afterwards',pg.evaluate("()=>{proto.setMode('arena');proto.begin();return [!!proto.WORLD.lab,proto.WORLD.strips===undefined,proto.PITS.length]}"),lambda v:v==[False,True,2])
    T('enemies still fall into pits in the ordinary arena',pg.evaluate("()=>{const P=proto,p=P.PITS[0];P.S.queue=0;P.E.length=0;const e=P.newEnemy((p.x0+p.x1)/2,(p.z0+p.z1)/2,false,-1,'grunt',true);e.t=1;for(let i=0;i<20;i++){P.S.gap=0;P.update(1/60)}return e.mode}"),lambda v:v==2)
    pg.evaluate("()=>{proto.setMode('lab');proto.begin()}")
    T('the test room loads its own floor and backdrop',pg.wait_for_function("proto.assets.texture('floor.mossy')&&proto.assets.texture('back.ruins')&&['vinecolumn','vinewall','webwall','mud','ice'].every(k=>proto.assets.texture('sprite.'+k))",timeout=8000) is not None,lambda v:v)
    T('no errors',er,lambda v:not v);b.close()
sys.exit(1 if bad else 0)
