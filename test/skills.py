"""Each class ability and skill does what its card says."""
from playwright.sync_api import sync_playwright
from page import serve, ready
import os, pathlib
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':780},has_touch=True);errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    remote=[];pg.on('request',lambda q:remote.append(q.url) if '127.0.0.1' not in q.url and not q.url.startswith(('data:','blob:')) else None)
    pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg);assert not errs,errs
    ev=pg.evaluate;ev('()=>{for(let i=0;i<60;i++)proto.render()}');pg.screenshot(path='shots/k1.png')
    # flat test bench: arena with hand-placed enemies. pack(n,r) = ring of n at radius r
    B='''const {S,M,LV,E:_,inp,update}=proto,O={x:0,z:0},flat=()=>{const w=proto.arenaWorld();w.H.fill(0);w.PITS=[];w.ramp=()=>false;return w};
      const mk=(x,z,big)=>({x:O.x+x,z:O.z+z,rm:-1,awake:true,y:proto.ground(O.x+x,O.z+z).h,vx:0,vy:0,vz:0,kx:0,kz:0,s:big?1.7:1,kind:'grunt',arm:0,hp:big?2:1,mhp:big?2:1,stun:0,hitT:0,flash:0,atk:9,big:!!big,mode:0,t:1,gen:0,sp:0,ph:0,face:0,spin:0,c:{r:1,g:0,b:0,isColor:true}});
      const start=(o={},max)=>{Object.assign(proto.T,{mines:0,dark:0});proto.setMode('arena');proto.begin();proto.setWorld(flat());proto.E.length=0;S.queue=0;S.quiet=-999;proto.powerTimers.next=999;S.safe=0;for(const k in o)LV[k]=o[k];proto.applyUps();S.hp=S.max;proto.ability.charges=1+LV.twin;Object.assign(M,{x:O.x,z:O.z,y:proto.ground(O.x,O.z).h+.6,vx:0,vy:0,vz:0,fall:0,air:false});inp.tilt=true;inp.tx=inp.ty=inp.sx=inp.sy=0};
      const run=s=>{for(let i=0;i<s*60;i++)update(1/60)},ring=(n,r,big)=>{for(let i=0;i<n;i++){const a=i/n*6.283;proto.E.push(mk(Math.cos(a)*r,Math.sin(a)*r,big))}};'''
    def T(name,js,ok):
        v=ev('()=>{'+B+js+'}');print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    bad=[]
    T('arrow pierces a line',"proto.setClass('archer');start();for(let i=3;i<9;i+=2)proto.E.push(mk(-i*.707,-i*.707));proto.useAbility();const c=proto.ability.charges;run(.7);return [S.ko,c]",lambda v:v==[3,0])
    T('arrow aims with tilt',"proto.setClass('archer');start();proto.E.push(mk(5,-5));proto.E.push(mk(-3,-3));inp.tx=inp.sx=1;proto.useAbility();inp.tx=0;run(.5);return [S.ko,proto.E.some(e=>!e.mode&&e.x<O.x)]",lambda v:v==[1,True])
    T('cooldown',"proto.setClass('archer');start();proto.useAbility();const a=proto.useAbility();run(2.2);const b=proto.ability.charges;run(.4);return [a,b,proto.ability.charges]",lambda v:v==[False,0,1])
    T('double tap',"start({twin:1});const a=[proto.useAbility(),proto.useAbility(),proto.useAbility()];run(5.2);return [a,proto.ability.charges]",lambda v:v==[[True,True,False],2])
    T('fireball',"proto.setClass('mage');start();for(const [x,z] of [[-5,-5],[-6,-5],[-5,-6],[-3,3]])proto.E.push(mk(x,z));proto.useAbility();run(.7);return S.ko",lambda v:v==3)
    T('knockback',"proto.setClass('bruiser');start();ring(6,2);ring(6,5);proto.useAbility();run(.5);const d=proto.E.filter(e=>!e.mode).map(e=>Math.hypot(e.x-O.x,e.z-O.z));return [S.ko,Math.min(...d)]",lambda v:v[0]==6 and v[1]>7)
    T('shield',"proto.setClass('guardian');start();ring(8,1);ring(1,-1.2,1);proto.useAbility();const h=S.hp;run(1);return [S.hp===h,S.ko]",lambda v:v[0] and v[1]>=6)
    T('no shield hurts',"start();ring(8,1);const h=S.hp;run(.3);return S.hp<h",lambda v:v)
    T('thick glass',"start({tough:2});return [S.max,document.querySelectorAll('#hp i').length]",lambda v:v==[7,7])
    T('plow',"const f=o=>{start(o);for(let i=2;i<9;i++)proto.E.push(mk(-i*.707,-i*.707));M.vx=M.vz=-7;S.stillLeft=0;run(.5);return Math.hypot(M.vx,M.vz)};return [f({}),f({plow:2})]",lambda v:v[1]>v[0]*1.2)
    T('quake',"const f=o=>{start(o);ring(8,4);M.y+=7;run(1.2);return S.ko};return [f({}),f({quake:1})]",lambda v:v==[0,8])
    T('steel shot',"const f=o=>{start(o);ring(3,3.2,1);inp.tx=0;let k=0;for(let i=0;i<360;i++){S.hp=9;S.safe=9;inp.tx=Math.cos(i*.09);inp.ty=Math.sin(i*.09);M.vx*=.2;update(1/60)}return proto.minis.length};return f({split:3,shell:1})",lambda v:v==4)
    T('pinball',"const f=o=>{start(o);ring(6,5);S.safe=99;run(3);return S.ko};return [f({split:3}),f({split:3,pinball:1})]",lambda v:v[0]<=1 and v[1]>=4)
    T('embers',"let n=0;for(let k=0;k<3;k++){start({embers:2});M.vx=M.vz=-8;for(let i=2;i<10;i++)proto.E.push(mk(-i*.707,-i*.707));run(.5);n+=proto.fires.length}return n",lambda v:v>=4)  # by chance, so three rounds added up
    T('afterburner',"const f=o=>{start(o);for(let i=0;i<10;i++){proto.flame(M.x-i*.6,M.z-i*.6,9);}proto.fires.forEach(f=>f.t=1);M.vx=M.vz=-6;run(.4);return Math.hypot(M.vx,M.vz)};return [f({}),f({after:2})]",lambda v:v[1]>v[0]*1.4)
    T('ring of fire',"const f=o=>{start(o);ring(5,.8);for(const e of proto.E){e.x+=0;e.z+=0}S.safe=99;for(let i=0;i<80;i++){const a=i*.12;M.x=O.x+Math.cos(a)*4;M.z=O.z+Math.sin(a)*4;M.y=proto.ground(M.x,M.z).h+.6;M.vx=-Math.sin(a)*12;M.vz=Math.cos(a)*12;M.air=false;S.stillLeft=0;update(1/60)}return S.ko};return [f({fire:2}),f({fire:2,loop:1})]",lambda v:v==[0,5])
    T('undertow',"const f=o=>{start(o);for(let i=3;i<9;i++)proto.E.push(mk(-i*.707+1.6,-i*.707-1.6));M.vx=M.vz=-8;run(.7);return S.ko};return [f({}),f({drag:2})]",lambda v:v[1]>v[0]+1)
    T('tree rules',"const {SAVE}=proto,K=proto.UP,o=SAVE.own;SAVE.own=[];const a=[proto.canBuy('quake'),proto.canBuy('plow'),proto.canBuy('twin')];start();const pool=proto.avail().sort().join();SAVE.own=['plow','quake'];LV.heavy=1;const x=proto.avail(),b=[proto.canBuy('quake'),x.includes('plow'),x.includes('quake')];LV.heavy=2;b.push(proto.avail().includes('quake'));SAVE.own=o;return [a,b,pool]",lambda v:v==[[False,True,True],[False,True,False,True],'fire,heavy,magnet,power,split'])
    T('magnet, recharge, collapse',"proto.setMode('dungeon');proto.setClass('guardian');proto.begin();proto.E.length=0;const st=proto.D.rooms[0],f=()=>{proto.orbs.length=0;proto.orbs.push({x:st.cx+8,y:st.y+.4,z:st.cz,vx:0,vy:0,vz:0,t:1,go:0});Object.assign(M,{x:st.cx,z:st.cz,y:st.y+.6,vx:0,vy:0,vz:0,fall:0});const x=S.xp;run(1);return S.xp-x};const a=f();LV.magnet=3;const b=f();LV.recharge=2;LV.hole=1;proto.collapse.gems=24;proto.ability.charges=0;proto.ability.cooldown=5;f();return [a,b,proto.ability.cooldown<3.85,proto.powerTimers.rush>0]",lambda v:v==[0,1,True,True])
    # toughness and ranged enemies
    T('speed is damage',"const f=(v,hp,arm)=>{start();const e=mk(-2,-2);e.hp=e.mhp=hp;e.arm=arm;proto.E.push(e);S.safe=0;M.vx=M.vz=-v*.7071;for(let i=0;i<14;i++){inp.tx=0;update(1/60)}return S.ko};return [f(7,2,0),f(15,2,0),f(7,1,.8),f(15,1,.8)]",lambda v:v==[0,1,0,1])
    T('bounce off, no hurt',"start();const e=mk(-2,-2,1);e.hp=e.mhp=9;proto.E.push(e);M.vx=M.vz=-7;const h=S.hp;run(.3);return [S.hp===h,e.hp<9,M.vx>-3]",lambda v:v==[True,True,True])
    T('shoves wear off',"start();const e=mk(3,0);e.hp=e.mhp=9;proto.E.push(e);e.kx=12;run(1.5);const a=e.x;run(1);return [a>4,Math.abs(e.x-a)<.05]",lambda v:v==[True,True])
    T('stats by depth',"proto.setMode('dungeon');proto.begin();const g=f=>{S.floor=f;const a=[...Array(400)].map(()=>proto.newEnemy(M.x,M.z,false,-1));return [+a[0].hp.toFixed(2),a.filter(e=>e.arm).length>0,a.filter(e=>e.el).length>0]};return [1,3,5,10].map(g)",lambda v:v[0]==[1,False,False] and v[1][0]>1 and v[2][1] and v[2][2] and v[3][0]>3)
    SP="const e=mk(7,0);e.kind=`toad`;e.atk=.1;e.hp=e.mhp=9;proto.E.push(e);"
    T('spitter: stand still and it hits',"start();"+SP+"const h=S.hp;run(1.5);return h-S.hp",lambda v:v==1)
    T('spitter: keep rolling and it misses',"let k=0;for(let g=0;g<20;g++){start();"+SP+"M.vz=-9;inp.ty=.7071;inp.tx=.7071;const h=S.hp;M.z=9;for(let i=0;i<84;i++)update(1/60);k+=h-S.hp}return k",lambda v:v<=3)
    TU="const e=mk(8,0);e.kind='turret';e.atk=.1;e.hp=e.mhp=2;proto.E.push(e);"
    T('turret hits, warns first',"start();"+TU+"const h=S.hp;run(.6);const w=e.wind>0,a=h-S.hp;run(1);return [w,a,h-S.hp]",lambda v:v==[True,0,1])
    T('shield sends shots back',"proto.setClass('guardian');start();"+TU+"run(1.05);const h=S.hp;proto.useAbility();run(1.4);return [h===S.hp,e.mode]",lambda v:v==[True,1])
    T('knockback clears shots',"proto.setClass('bruiser');start();"+TU+"run(1.25);const n=proto.foe.length;proto.useAbility();return [n>0,proto.foe.filter(s=>!s.dead).length]",lambda v:v==[True,0])
    T('knockback slams the edge',"proto.setClass('bruiser');start();M.x=20;const e=mk(22.6,0);e.hp=e.mhp=3;proto.E.push(e);S.safe=9;proto.useAbility();run(.5);return S.ko",lambda v:v==1)
    T('bomb',"start();const e=mk(-2,-2);e.el='bomb';proto.E.push(e,mk(-3.5,-2));M.vx=M.vz=-1;proto.hit(e,5,0,0,0,9);const h=S.hp;S.safe=0;run(.5);const a=h-S.hp;run(.6);return [a,h-S.hp,S.ko]",lambda v:v==[0,1,2])
    T('splitter keeps the room honest',"proto.setMode('dungeon');proto.begin();const m=proto.D.rooms[1],n=m.alive,e=proto.E.find(e=>e.rm===1);e.el='split';proto.hit(e,99,0,0,0,9);return m.alive-n",lambda v:v==1)
    # taps and screens
    pg.reload();ready(pg);pg.click('#c-bruiser');pg.click('#play');pg.wait_for_function('proto.S.on');ev('()=>{for(let i=0;i<50;i++)proto.update(1/60);proto.render()}')
    c=[ev('()=>proto.ability.charges')];pg.touchscreen.tap(150,400);c.append(ev('()=>proto.ability.charges'));ev('()=>{proto.ability.charges=1}');pg.mouse.move(150,400);pg.mouse.down();pg.mouse.move(290,400,steps=6);c.append([ev('()=>proto.ability.charges'),ev('()=>proto.inp.touch.dx>.9')]);pg.mouse.up();c.append(ev('()=>proto.ability.charges'));pg.click('#act');c.append(ev('()=>proto.ability.charges'))
    print('taps',c);assert c==[1,0,[1,True],1,0]
    ev('()=>{const {LV,S}=proto;proto.setClass("archer");Object.assign(LV,{heavy:2,plow:1,split:2,fire:3,loop:1,magnet:1,power:2,twin:1});proto.applyUps();proto.ability.charges=2;for(let i=0;i<30;i++)proto.update(1/60);const m=proto.D.rooms[1];Object.assign(proto.M,{x:m.cx+7,z:m.cz+7,y:m.y+1,vx:-6,vz:-6});for(let i=0;i<50;i++){proto.inp.tilt=true;proto.inp.tx=0;proto.inp.ty=.8;S.hp=5;if(i===45)proto.useAbility();proto.update(1/60);proto.render()}}');pg.screenshot(path='shots/k2.png')
    ev('()=>{proto.SAVE.pts=9;proto.SAVE.own=["plow","tough"];proto.choice.open=false;document.getElementById("pick").hidden=true;proto.over()}');pg.screenshot(path='shots/k3.png')
    assert pg.locator('#tree').is_hidden();pg.wait_for_selector('#tree:not([hidden])',timeout=3000);pg.wait_for_timeout(600)
    assert pg.evaluate("()=>[...document.querySelectorAll('.br button')].every(b=>!!b.querySelector('[aria-label=yours]')===b.classList.contains('own')&&!!b.querySelector('[aria-label=locked]')===b.classList.contains('no'))"),'a tick on what is yours, a padlock on what is not open yet'
    assert pg.inner_text('#treeT').startswith('Floor') and 'point' in pg.inner_text('#treeSay') and pg.locator('#treeGo').is_visible() and pg.locator('.br .can').count()>0
    pg.click('[data-k=quake]');pg.screenshot(path='shots/k4.png');pg.click('#buy');assert ev('()=>proto.owned("quake")') and 'Unlocked' in pg.inner_text('#selO');pg.screenshot(path='shots/k7.png')
    pg.click('#treeGo');assert ev('()=>proto.S.on') and pg.locator('#tree').is_hidden() and pg.locator('#start').is_hidden()
# dying twice at once pays once; nothing but the board shows before the tree; Menu goes to the start screen
    v=ev('()=>{const a=proto.SAVE.pts;proto.S.ko=80;proto.over();proto.over();proto.S.safe=0;proto.hurt();return [proto.SAVE.pts-a,document.getElementById("start").hidden,document.getElementById("tree").hidden,document.getElementById("hud").hidden]}');print('death',v);assert v==[2,True,True,False],v
    ev('()=>{for(let i=0;i<4;i++)proto.render()}');pg.screenshot(path='shots/k8.png');pg.wait_for_selector('#tree:not([hidden])',timeout=3000);assert pg.locator('#start').is_hidden();pg.wait_for_timeout(600);pg.click('#treeX');assert pg.locator('#start').is_visible()
    ev('()=>{proto.begin();proto.over();proto.begin()}');pg.wait_for_timeout(1400);assert pg.locator('#tree').is_hidden() and ev('()=>proto.S.on');print('tree after death ok')
    pg.reload();ready(pg);assert ev('()=>proto.owned("quake")&&proto.SAVE.cls==="archer"')
    pg.set_viewport_size({'width':382,'height':580});ev('()=>proto.render()');pg.screenshot(path='shots/k5.png')
    pg.set_viewport_size({'width':390,'height':780});pg.click('#play');pg.wait_for_function('proto.S.on');ev('''()=>{const {S,M}=proto;S.floor=6;proto.descend();S.level=12;const m=proto.D.rooms.find(r=>r.id&&r.kind!=='jump'&&r!==proto.D.exit);Object.assign(M,{x:m.cx,z:m.cz,y:m.y+3,fall:0});for(let i=0;i<150;i++){S.hp=5;S.safe=9;proto.update(1/60);proto.render()}for(const e of proto.E)if(e.rm===m.id&&Math.random()<.5)e.hp*=.5;proto.render()}''');pg.screenshot(path='shots/k6.png')
    print('errs',errs,'bad',bad);assert not errs and not bad;b.close()
