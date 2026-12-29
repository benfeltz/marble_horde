from playwright.sync_api import sync_playwright
from page import serve, ready
import json, os, pathlib
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':780})
    errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    remote=[];pg.on('request',lambda q:remote.append(q.url) if '127.0.0.1' not in q.url and not q.url.startswith(('data:','blob:')) else None)
    pg.add_init_script('window.__manual=true')
    pg.goto(serve()+'?debug');ready(pg)
    ev=pg.evaluate
    ev('()=>{for(let i=0;i<60;i++)proto.render()}'); pg.screenshot(path='shots/s1.png')
    pg.click('#mArena');pg.click('#play')
    PITS='()=>proto.setWorld(proto.arenaWorld(false))';ev(PITS)   # the arena is new each visit; these checks need the one with pits
    # tilt mapping: baseline 40deg, then right / away
    print('tilt',ev('''()=>{const f=(b,g)=>{proto.onTilt({beta:b,gamma:g});return [proto.inp.tx.toFixed(2),proto.inp.ty.toFixed(2)]};return [f(40,0),f(40,15),f(28,0),f(52,0)]}'''))
    # real rotations, for a display mounted at any quarter turn while screen.orientation says 0
    ax=ev('''()=>{const r=Math.PI/180,out=[];
      const down=(h,rx,rp)=>{h=(h+rp)*r;const a=rx*r,y=-Math.sin(h),z=-Math.cos(h);return [-z*Math.sin(a),y,z*Math.cos(a)]};
      for(const q of [0,90,180,270])for(const h of [25,45,65,75]){
        const send=(rx,rp)=>{const [x,y,z]=down(h,rx,rp),a=q*r,dx=x*Math.cos(a)+y*Math.sin(a),dy=-x*Math.sin(a)+y*Math.cos(a);
          proto.onTilt({beta:Math.asin(-dy)/r,gamma:Math.atan2(dx,-z)/r});return [+proto.inp.tx.toFixed(2),+proto.inp.ty.toFixed(2)]};
        proto.recenter();send(0,0);out.push({q,h,right:send(15,0),left:send(-15,0),away:send(0,-12),toward:send(0,12)})}
      proto.recenter();return out}''')
    for o in ax:
        print(o)
        assert o['right'][0]>.35 and o['left'][0]<-.35 and abs(o['right'][1])<.2, o
        assert o['away'][1]>.5 and o['toward'][1]<-.5 and abs(o['away'][0])<.1, o
    lv=ev('''()=>{proto.inp.tilt=true;return [[40,0],[40,9],[22,0],[41,0],[80,0]].map(([b,g])=>{proto.onTilt({beta:b,gamma:g});proto.render();const d=document.getElementById('dot');const m=new DOMMatrix(getComputedStyle(d).transform);return [Math.round(m.e),Math.round(m.f),d.className]})}''')
    print('level',lv)
    assert lv[0]==[0,0,'idle'] and lv[3][2]=='idle' and lv[1][0]>8 and lv[1][2]=='', lv
    assert lv[2][1]==-33 and lv[2][2]=='full' and lv[4][1]==33, lv   # away = up, toward = down, clamped at the rim
    ev('()=>proto.onTilt({beta:32,gamma:8})');pg.wait_for_timeout(300);ev('()=>proto.render()');pg.screenshot(path='shots/level.png')
    # turning: roll right at 12, then push up-screen; how long until heading is within 20 degrees, and speed kept
    tn=ev('''()=>{const {S,M,T,inp,update,render,beam}=proto,out=[],keep=T.turn;
      for(const g of [0,keep]){T.turn=g;proto.E.length=0;S.queue=0;S.quiet=-99;S.safe=99;inp.tilt=true;inp.sx=inp.sy=0;
        Object.assign(M,{x:-3,y:.6,z:20-9,vx:12*.7071,vy:0,vz:-12*.7071,fall:0,air:false});inp.tx=0;inp.ty=1;let t=0,s=0;
        for(;t<180;t++){update(1/60);const r=(M.vx-M.vz)*.7071,u=(-M.vx-M.vz)*.7071;s=Math.hypot(r,u);if(u>0&&Math.atan2(Math.abs(r),u)<.35)break}
        out.push({grip:g,sec:+(t/60).toFixed(2),speed:+s.toFixed(1)})}
      T.turn=keep;const tip=()=>{render();const p=beam.geometry.attributes.position,i=p.count-2;const x=p.getX(i)-M.x,z=p.getZ(i)-M.z;return [beam.visible,+((x-z)*.7071).toFixed(2),+((-x-z)*.7071).toFixed(2)]};
      const a=[];for(const [x,y] of [[1,0],[0,1],[.3,0],[0,0]]){inp.tx=x;inp.ty=y;a.push(tip())}return {out,a}}''')
    print('turn',tn)
    assert tn['out'][1]['sec']<tn['out'][0]['sec']*.75, tn
    a=tn['a'];assert a[0][1]>3 and abs(a[0][2])<.01 and a[1][2]>3 and .5<a[2][1]<a[0][1]-1 and not a[3][0], a
    pg.click('#tuneBtn');pg.click('#tuneX');ev("()=>{proto.begin()}")
    # bot: circle through the horde / chase nearest
    r=ev('''()=>{const {S,M,inp,update}=proto;const log=[];let top=0,air=0,nan=0,n=0;
      inp.tilt=true;
      for(let i=0;i<60*60&&S.on;i++){let bx=0,bz=0,bd=1e9;for(const e of proto.E)if(!e.mode){const d=Math.hypot(e.x-M.x,e.z-M.z);if(d<bd){bd=d;bx=e.x-M.x;bz=e.z-M.z}}
        const m=Math.hypot(bx,bz)||1;bx/=m;bz/=m;inp.tx=(bx-bz)*.7071;inp.ty=(-bx-bz)*.7071;
        update(1/60);n++;const s=Math.hypot(M.vx,M.vy,M.vz);top=Math.max(top,s);if(M.air)air++;if(!isFinite(s+M.x+M.y))nan++;
        if(i===240)log.push('t4 ko '+S.ko)}
      return {log,S:{...S},M:{...M,pit:0},top,air:air/n,nan,left:proto.E.length}}''')
    print(json.dumps(r))
    # visual mid-smash
    if ev('()=>!proto.S.on'): ev("()=>proto.begin()")
    ev('''()=>{const {S,M,inp,update,render}=proto;for(let i=0;i<330;i++){let bx=0,bz=0,bd=1e9;for(const e of proto.E)if(!e.mode){const d=Math.hypot(e.x-M.x,e.z-M.z);if(d<bd){bd=d;bx=e.x-M.x;bz=e.z-M.z}}const m=Math.hypot(bx,bz)||1;inp.tx=(bx-bz)/m*.7;inp.ty=(-bx-bz)/m*.7;update(1/60);if(i>250)render()}}'''); pg.screenshot(path='shots/s2.png')
    # ramp jump clears the pit?
    ev(PITS)
    jp=ev('''()=>{const {S,M,inp,update}=proto;proto.E.length=0;proto.choice.open=false;document.getElementById('pick').hidden=true;if(!S.on)proto.begin();proto.E.length=0;S.queue=0;S.quiet=-99;S.safe=99;S.hp=5;S.stillLeft=0;Object.assign(M,{x:15,y:1,z:-5,vx:0,vy:0,vz:11,fall:0});inp.tx=-.7071;inp.ty=-.7071;let mx=0;for(let i=0;i<120;i++){update(1/60);mx=Math.max(mx,M.y);if(M.z>13)break}return {z:M.z,maxY:mx,fall:M.fall,hp:S.hp}}''');print('jump',jp);assert jp['z']>12 and not jp['fall']
    nr=ev('''()=>{const {S,M,inp,update}=proto;S.hp=5;S.quiet=-99;Object.assign(M,{x:20,y:1,z:10,vx:-9,vy:0,vz:0,fall:0});inp.tx=0;inp.ty=0;for(let i=0;i<90;i++)update(1/60);return {x:M.x,z:M.z,hp:S.hp}}''');print('noramp',nr);assert nr['hp']==4
    # upgrades: the pick panel opens on a cleared wave, pauses play, and each card works
    BOT='''const bot=()=>{const {M,inp}=proto;let bx=0,bz=0,bd=1e9;for(const e of proto.E)if(!e.mode){const d=Math.hypot(e.x-M.x,e.z-M.z);if(d<bd){bd=d;bx=e.x-M.x;bz=e.z-M.z}}const m=Math.hypot(bx,bz)||1;bx/=m;bz/=m;inp.tx=(bx-bz)*.7071;inp.ty=(-bx-bz)*.7071;inp.tilt=true};'''
    ev('()=>{const {S}=proto;proto.begin();proto.E.length=0;S.queue=0;for(let i=0;i<90;i++)proto.update(1/60);proto.render()}')
    assert ev('()=>proto.choice.open') and pg.locator('#cards button').count()==3
    pg.wait_for_timeout(500);pg.screenshot(path='shots/pick.png');pg.locator('#cards button').first.click();ev('()=>{for(const k in proto.LV)proto.LV[k]=0;proto.LV.split=1;proto.applyUps()}')
    st=ev('()=>({pick:proto.choice.open,wave:proto.S.wave,minis:proto.minis.length})');print('pick',st);assert st=={'pick':False,'wave':2,'minis':2}
    ev('()=>{'+BOT+'const {LV,S}=proto;LV.fire=2;LV.heavy=1;proto.applyUps();for(let i=0;i<260;i++){S.hp=5;bot();proto.update(1/60);if(i>200)proto.render()}}');pg.screenshot(path='shots/ups.png')
    # balance: same dumb bot, cannot die, horde topped up; smashes in 20 s at each upgrade level
    SIM='(o)=>{'+BOT+'''const {S,LV}=proto;let ko=0,hits=0;for(let g=0;g<6;g++){proto.begin();LV.heavy=o.heavy||0;LV.split=o.split||0;LV.fire=o.fire||0;proto.applyUps();proto.powerTimers.next=1e9;
      for(let i=0;i<1200;i++){if(proto.E.length<100&&!S.queue)S.queue=20;S.quiet=-99;const h=S.hp;bot();proto.update(1/60);if(S.hp<h)hits++;S.hp=5;if(o.drop&&i%600===60)proto.take(o.drop)}ko+=S.ko}return [Math.round(ko/6),+(hits/6).toFixed(1)]}'''
    base=ev(SIM,{});print('smashes, hits taken: none',base)
    for k in ['heavy','split','fire']:print(k,[ev(SIM,{k:n}) for n in (1,3)])
    for k in ['rush','freeze','blast']:print('drop x2',k,ev(SIM,{'drop':k}))
    # drops
    dr=ev('''()=>{const {S,M,drops}=proto;proto.begin();proto.powerTimers.next=1e9;S.queue=0;proto.E.length=0;S.quiet=-999;const out={};
      proto.addDrop('heart');S.hp=2;Object.assign(M,{x:drops[0].x,z:drops[0].z,y:drops[0].y+.6});proto.update(1/60);out.hp=S.hp;out.left=drops.length;
      proto.addDrop('freeze');Object.assign(drops[0],{x:20,z:-20});Object.assign(M,{x:-15,y:1,z:15});for(let i=0;i<60;i++)proto.render();const f=document.querySelector('.far'),b=f.getBoundingClientRect();out.edge=!f.hidden&&b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight;drops.length=0;
      proto.addDrop('rush');proto.addDrop('blast');for(let i=0;i<60*13;i++){M.x=M.z=0;M.y=4;M.vx=M.vz=0;proto.inp.tx=proto.inp.ty=0;S.stillLeft=0;proto.update(1/60)}out.expired=drops.length;return out}''')
    print('drops',dr);assert dr=={'hp':3,'left':0,'edge':True,'expired':0}
    ev('()=>{'+BOT+'''const {S,M,LV}=proto;proto.begin();LV.fire=3;LV.split=1;proto.applyUps();for(let i=0;i<200;i++){S.hp=5;bot();proto.update(1/60);proto.render()}proto.take('rush');proto.addDrop('blast');proto.addDrop('heart');for(let i=0;i<70;i++){bot();proto.update(1/60);proto.render()}}''');pg.screenshot(path='shots/rush.png')
    ev('()=>{'+BOT+'''const {S}=proto;proto.take('freeze');for(let i=0;i<50;i++){bot();proto.update(1/60);proto.render()}}''');pg.screenshot(path='shots/freeze.png')
    ev('()=>{proto.begin()}')
    pg.click('#tuneBtn');ev('()=>proto.render()');pg.screenshot(path='shots/s3.png')
    pg.set_viewport_size({'width':900,'height':820});pg.click('#tuneX');ev('()=>{for(let i=0;i<80;i++)proto.render()}');pg.screenshot(path='shots/s4.png')
    # players never see the tuning tools, and old tuning doesn't change their game
    q=b.new_page();q.add_init_script('window.__manual=true;localStorage.setItem("marble-tune",JSON.stringify({top:26}))');q.goto(serve());ready(q)
    v=q.evaluate("()=>{proto.setMode('dungeon');proto.begin();proto.render();const y=k=>document.getElementById(k).getBoundingClientRect().top;return [...['recenter','tuneBtn','level'].map(k=>document.getElementById(k).offsetParent===null),proto.T.top,Math.abs(y('map')-y('info'))<1]}");print('without ?debug',v);assert v==[True,True,True,16,True]
    print('errs',errs); assert not errs;b.close()
