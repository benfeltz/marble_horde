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
     window.idle=()=>{P.E.length=0;S.queue=0;S.quiet=0;proto.choice.open=false;P.drops.length=0;proto.powerTimers.next=99};   // no power-ups: a Rush lying in the way changes every speed
     window.roll=(x,z,vx,vz,n,each)=>{idle();Object.assign(M,{x:-5,z:20,y:.6,vx:0,vy:0,vz:0,fall:0});for(let i=0;i<30;i++){idle();P.update(1/60)}Object.assign(M,{x,z,y:P.ground(x,z).h+.6,vx,vy:0,vz,fall:0,air:false});for(let i=0;i<n;i++){idle();P.update(1/60);if(each&&each(i))break}return [M.vx,M.vz,M.x,M.z]};
     window.hitWall=(z,v)=>{let o=0,was=v;roll(-20,z,-v,0,60,()=>M.vx>0?(o=M.vx/was,true):(was=-M.vx,false));return +o.toFixed(2)}}''')
    T('speed kept: vine wall gives more than you came with, flat stone most of it',pg.evaluate("()=>[hitWall(0,12),hitWall(-16,12)]"),lambda v:v[0]>1.02 and .7<v[1]<.9)
    T('vine column: a gentle touch still kicks',pg.evaluate("()=>{let m=0;roll(-9,-.6,0,-4,60,()=>{m=Math.max(m,proto.M.vz)});return +m.toFixed(2)}"),lambda v:v>6.5)
    T('nudging the same vines again and again does not keep throwing you back',pg.evaluate("()=>{const P=proto,M=P.M;let n=0,was=0;P.inp.keys={};roll(-8.8,1.5,0,-6,600,i=>{P.inp.keys={u:1,r:1};if(M.vz>6&&was<=6)n++;was=M.vz;return M.z<-6});P.inp.keys={};return [n<=4,M.z<-6]}"),lambda v:v==[True,True])
    T('three vine columns never pump you up for ever',pg.evaluate("()=>{let m=0;for(let k=0;k<12;k++){const a=k*.52;roll(-7,-7,Math.cos(a)*20,Math.sin(a)*20,240,()=>{m=Math.max(m,Math.hypot(proto.M.vx,proto.M.vz))})}return +m.toFixed(1)}"),lambda v:v<=proto_top*1.36 if (proto_top:=pg.evaluate('()=>proto.T.top')) else False)
    pg.evaluate('''()=>{const P=proto,{S,M}=P;window.push=(x,y)=>{P.inp.keys={r:+(x>0),l:+(x<0),u:+(y>0),d:+(y<0)}};window.far=n=>{for(let i=0;i<n;i++){S.queue=0;S.quiet=0;Object.assign(M,{x:-5,z:20,vx:0,vz:0});P.update(1/60)}}}''')
    pg.evaluate('''()=>{const {M,inp}=proto;window.sling=(vx,vz,x,y,wait=36)=>{let a=-1,o=null;inp.keys={};roll(2-vx*.12,-21,vx,vz,200,i=>{const h=proto.held;if(h&&h.on){if(a<0){a=i;if(x||y)push(x,y)}if(i-a===wait)proto.useAbility()}else if(a>=0){o=[(i-a)/60,M.vx,M.vz];return true}});inp.keys={};return o}}''')
    T('a tap launches you off a web, hardest at full stretch; left alone it lets go softly',pg.evaluate("()=>[sling(0,-10,0,0,2),sling(0,-10,0,0,36),sling(0,-10,0,0,999)].map(r=>[+r[0].toFixed(1),+r[2].toFixed(1)])"),lambda v:v[0][0]<.2 and v[1][1]>v[0][1]+3 and 1.4<v[2][0]<1.6 and 8<v[2][1]<v[1][1])
    T('nothing lets go of the web while paused or choosing a card',pg.evaluate('''()=>{const P=proto,out=[];for(const [stop,go] of [[()=>P.rest(true),()=>P.rest(false)],[()=>P.choice.open=true,()=>P.choice.open=false]])for(const press of [()=>P.useAbility(),()=>P.boost(0,1)]){let on=0,a=-1;roll(2,-21,0,-10,60,i=>{if(P.held?.on&&a<0){a=i;stop();press();go()}else if(a>=0&&i===a+12){on=!!P.held?.on;return true}});out.push(on)}return out}'''),lambda v:v==[True]*4)
    T('that tap does not spend your ability',pg.evaluate("()=>{const {S}=proto;proto.ability.charges=1;sling(0,-10,0,0,10);return proto.ability.charges}"),lambda v:v==1)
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
    T('the arena is itself afterwards',pg.evaluate("()=>{Object.assign(proto.T,{mines:0,dark:0});proto.setMode('arena');proto.begin();const r=[!!proto.WORLD.lab,proto.WORLD.muds===undefined];proto.setWorld(proto.arenaWorld(false));return [...r,proto.PITS.length]}"),lambda v:v==[False,True,2])
    T('enemies still fall into pits in the ordinary arena',pg.evaluate("()=>{const P=proto,p=P.PITS[0];P.S.queue=0;P.E.length=0;const e=P.newEnemy((p.x0+p.x1)/2,(p.z0+p.z1)/2,false,-1,'grunt',true);e.t=1;for(let i=0;i<20;i++){P.S.quiet=0;P.update(1/60)}return e.mode}"),lambda v:v==2)
    # the mine's test room: rails to ride, carts to ram
    pg.evaluate('''()=>{const P=proto,{S,M}=P;window.mine=(x,z,vx,vz,n,foes=[],each)=>{P.setMode('mine');P.begin();S.queue=0;P.E.length=0;P.powerTimers.next=99;P.inp.keys={};
      for(const [a,b] of foes)Object.assign(P.newEnemy(a,b,false,-1,'grunt',true),{t:1,awake:true,stun:99});
      Object.assign(M,{x,z,y:P.ground(x,z).h+.6,vx,vz,vy:0,air:false,fall:0});for(let i=0;i<n;i++){S.queue=S.quiet=0;P.update(1/60);if(each&&each(i))break}P.render();return [M.x,M.z,M.vx,M.vz]}}''')
    T('rails carry you over a hole at more than top speed',pg.evaluate("()=>{let m=0;const r=mine(-11,7.3,9,0,120,[],()=>{m=Math.max(m,proto.M.vx);return proto.M.x>9});return [r[0]>9,proto.S.hp,m>proto.T.top]}"),lambda v:v==[True,5,True])
    T('beside them you fall in as ever',pg.evaluate("()=>{let f=false;mine(-6,9.4,9,0,60,[],()=>f=f||proto.M.fall>0);return f}"),lambda v:v)
    T('a rammed cart bowls over everyone on the track, and never hurts you',pg.evaluate("()=>{mine(-8,-8,15,0,60,[[1,-8],[2.5,-8.3],[4,-7.6]]);return [proto.S.ko,proto.S.hp]}"),lambda v:v==[3,5])
    T('a minute of rolling about in the mine: you ride often, are never stuck, and nothing breaks',pg.evaluate('''()=>{const P=proto,{S,M}=P;P.setMode('mine');P.begin();let still=0,most=0,rides=0,was=false,bad=0,seed=7;const next=()=>(seed=seed*16807%2147483647)/2147483647;
      for(let i=0;i<3600;i++){S.queue=S.quiet=0;P.E.length=0;if(i%40===0){const a=next()*6.28;P.inp.keys={r:+(Math.cos(a)>.3),l:+(Math.cos(a)<-.3),u:+(Math.sin(a)>.3),d:+(Math.sin(a)<-.3)}}S.hp=5;P.update(1/60);if(i%30===0)P.render();
      const on=P.isRiding();if(on&&!was)rides++;was=on;const v=Math.hypot(M.vx,M.vz);still=v<.5&&!M.fall?still+1:0;most=Math.max(most,still);if(!Number.isFinite(M.x+M.y+M.vx)||!P.isFloor(M.x,M.z))bad++}P.inp.keys={};return [rides,most,bad]}'''),lambda v:v[0]>5 and v[1]<120 and v[2]==0)
    seen=[]
    for _ in range(2):
        pg.evaluate("()=>{proto.setMode('mine');proto.begin();proto.render()}");pg.wait_for_function("proto.landMat.map&&proto.landMat.map===proto.assets.texture(proto.floorId)&&proto.scene.background?.isTexture",timeout=8000);seen.append(pg.evaluate('()=>proto.floorId'))
    T('the mine shows its two floors by turns, each with its picture',sorted(seen),lambda v:v==['floor.earth','floor.planks'])
    T('the dungeon has no tracks or carts left over',pg.evaluate("()=>{proto.setMode('dungeon');proto.begin();proto.render();return [proto.WORLD.tracks===undefined,proto.isRiding()]}"),lambda v:v==[True,False])
    pg.evaluate("()=>{proto.setMode('lab');proto.begin()}")
    T('the test room loads its own floor and backdrop',pg.wait_for_function("proto.assets.texture('floor.mossy')&&proto.assets.texture('back.ruins')&&['vinecolumn','vinewall','webwall','mud','ice'].every(k=>proto.assets.texture('sprite.'+k))",timeout=8000) is not None,lambda v:v)
    # hot stone: laid only where you roll at smashing speed, and it cools. No columns: a vine one beside the marble bounces it up to speed
    HOT="()=>{const P=proto,{S,M}=P,A=P.heat.geometry.attributes.hot.array,warm=()=>{let n=0;for(let i=0;i<A.length;i+=3)if(S.time-A[i]<1.1&&S.time>=A[i])n++;return n};Object.assign(proto.T,{mines:0,dark:0});P.setMode('arena');P.begin();P.S.queue=0;P.setWorld({...P.WORLD,PILLARS:[]});const go=(v,y,n)=>{P.E.length=0;proto.choice.open=false;S.quiet=0;Object.assign(M,{x:-6,z:12,y:P.ground(-6,12).h+y,vx:v,vz:0,vy:0,fall:0});for(let i=0;i<n;i++){P.E.length=0;S.quiet=0;S.stillLeft=0;P.update(1/60)}return warm()};"
    T('rolling slowly leaves the stone cold',pg.evaluate(HOT+"return go(4,.6,20)}"),lambda v:v==0)
    T('smashing speed heats it, and it cools again',pg.evaluate(HOT+"const a=go(16,.6,20);M.vx=M.vz=0;for(let i=0;i<80;i++){P.E.length=0;S.quiet=0;M.vx=M.vz=0;P.update(1/60)}return [a>30,warm()]}"),lambda v:v==[True,0])
    T('nothing is heated in the air',pg.evaluate(HOT+"return go(16,9,8)}"),lambda v:v==0)
    T('a new floor starts cold',pg.evaluate(HOT+"const a=go(16,.6,20);P.begin();return [a>30,warm()]}"),lambda v:v==[True,0])
    # placement: many floors, checked against the rules in DESIGN.md
    R=pg.evaluate('''()=>{const out={},bad=new Set(),say=(f,t)=>bad.add(t+' (floor '+f+')'),tall={vine:0,web:0};
      for(let f=1;f<=12;f++){const c={floors:0,rally:0,vine:0,web:0,flat:0,vcol:0,mud:0,ice:0,bossWeb:0,noVine:0};out[f]=c;for(let k=0;k<40;k++){const w=proto.dungeonWorld(f),{rooms,halls,exit}=w.D,h=w.N/2,fl=(x,z)=>{const i=Math.floor(x+h),j=Math.floor(z+h);return i>=0&&j>=0&&i<w.N&&j<w.N&&w.F[j*w.N+i]===1};c.floors++;for(const p of w.PILLARS)if(!fl(p.x,p.z)||w.PITS.some(q=>p.x>q.x0-1.5&&p.x<q.x1+1.5&&p.z>q.z0-1.5&&p.z<q.z1+1.5)||w.PILLARS.some(o=>o!==p&&Math.hypot(o.x-p.x,o.z-p.z)<4.5))say(f,'column in a bad spot');
        const V=w.strips.filter(s=>s.vine),W=w.strips.filter(s=>s.web);c.vine+=V.length;c.web+=W.length;if(V.length)c.rally++;c.flat+=w.strips.length-V.length-W.length;c.vcol+=w.PILLARS.filter(p=>p.vine).length;c.mud+=w.muds.length;c.ice+=w.ices.length;c.bossWeb+=W.filter(s=>rooms[s.rm]===exit).length;if(!V.length&&!w.PILLARS.some(p=>p.vine))c.noVine++;
        for(const s of w.strips){const m=rooms[s.rm];if(!s.rm)say(f,'terrain in the start room');if((s.vine||s.web)&&(m.kind==='jump'||m.kind==='twin'))say(f,'a throw could end in a pit');if(s.web&&s.in<0)say(f,'web on a low wall');if(s.to-s.from<6.9)say(f,'too short');
          for(let t=s.from+.5;t<s.to;t++)for(const [d,want] of[[.5,true],[-.5,false]]){const x=s.a==='x'?s.at+d*s.in:t,z=s.a==='x'?t:s.at+d*s.in;if(fl(x,z)!==want)say(f,'not along a wall')}
          for(let t=s.from;t<=s.to;t++){const i=(s.a==='x'?s.at:t)+h,j=(s.a==='x'?t:s.at)+h;if(Math.abs(w.H[Math.round(j)*(w.N+1)+Math.round(i)]-m.y)>.75)say(f,'still banked')}
          if(s.vine&&!V.some(o=>o!==s&&o.rm===s.rm&&o.a===s.a&&o.in===-s.in)&&!w.PILLARS.some(p=>p.vine&&p.rm===s.rm&&(s.a==='x'?p.z>s.from&&p.z<s.to:p.x>s.from&&p.x<s.to)))say(f,'vines without a partner')}
        const P=[...w.muds,...w.ices];if(P.length>2)say(f,'too many patches');if(new Set(P.map(p=>p.rm)).size<P.length)say(f,'two patches in a room');
        for(const p of P){if(!p.rm||rooms[p.rm]===exit)say(f,'patch in the start or exit room');for(let a=0;a<6.3;a+=.5){const x=p.x+Math.cos(a)*p.r,z=p.z+Math.sin(a)*p.r;{const H=(x,z)=>{const i=Math.floor(x+h),j=Math.floor(z+h),u=x+h-i,v=z+h-j,g=(a,b)=>w.H[(j+b)*(w.N+1)+i+a];return (g(0,0)*(1-u)+g(1,0)*u)*(1-v)+(g(0,1)*(1-u)+g(1,1)*u)*v};if(Math.abs(H(x,z)-H(p.x,p.z))>.35)say(f,'patch on a slope')}if(!fl(x,z)||w.PITS.some(q=>x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1))say(f,'patch over an edge or pit')}}
        if(!w.D.rooms.filter(m=>m!==exit&&m.id).some(m=>!P.some(p=>p.rm===m.id)))say(f,'no clean room')}}
      return [out,[...bad]]}''')
    for f,c in R[0].items():print('     floor',f,{k:round(v/c['floors'],2) for k,v in c.items() if k!='floors'})
    T('placement keeps to the rules',R[1],lambda v:v==[])
    T('it comes in step by step',[R[0]['1'],R[0]['3'],R[0]['4'],R[0]['7']],lambda v:v[0]['vcol']>0 and v[0]['vine']+v[0]['web']+v[0]['flat']+v[0]['mud']+v[0]['ice']==0 and v[1]['vine']>0 and v[1]['web']==0 and v[2]['web']>0 and v[2]['mud']==0 and v[3]['mud']+v[3]['ice']>0)
    T('no errors',er,lambda v:not v);b.close()
sys.exit(1 if bad else 0)
