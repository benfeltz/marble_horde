from playwright.sync_api import sync_playwright
import json, os, pathlib
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':780})
    errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('**/*',lambda r:r.fulfill(path='node_modules/three/build/three.min.js',content_type='text/javascript') if 'three.min.js' in r.request.url else (r.continue_() if r.request.url.startswith('file') else r.abort()))
    pg.add_init_script('window.__manual=true')
    pg.goto(''+(pathlib.Path(__file__).parent.parent/'index.html').as_uri()+''); pg.wait_for_timeout(500)
    ev=pg.evaluate
    ev('()=>{for(let i=0;i<60;i++)proto.render()}'); pg.screenshot(path='shots/s1.png')
    pg.click('#touchGo')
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
    tn=ev('''()=>{const {S,M,T,inp,update,render,arrow}=proto,out=[],keep=T.turn;
      for(const g of [0,keep]){T.turn=g;proto.E.length=0;S.queue=0;S.gap=-99;S.safe=99;inp.tilt=true;inp.sx=inp.sy=0;
        Object.assign(M,{x:-3,y:.6,z:20-9,vx:12*.7071,vy:0,vz:-12*.7071,fall:0,air:false});inp.tx=0;inp.ty=1;let t=0,s=0;
        for(;t<180;t++){update(1/60);const r=(M.vx-M.vz)*.7071,u=(-M.vx-M.vz)*.7071;s=Math.hypot(r,u);if(u>0&&Math.atan2(Math.abs(r),u)<.35)break}
        out.push({grip:g,sec:+(t/60).toFixed(2),speed:+s.toFixed(1)})}
      T.turn=keep;const tip=()=>{render();const p=arrow[1].geometry.attributes.position,i=p.count-1;const x=p.getX(i)-M.x,z=p.getZ(i)-M.z;return [arrow[1].visible,+((x-z)*.7071).toFixed(2),+((-x-z)*.7071).toFixed(2)]};
      const a=[];for(const [x,y] of [[1,0],[0,1],[.3,0],[0,0]]){inp.tx=x;inp.ty=y;a.push(tip())}return {out,a}}''')
    print('turn',tn)
    assert tn['out'][1]['sec']<tn['out'][0]['sec']*.75, tn
    a=tn['a'];assert a[0][1]>3 and abs(a[0][2])<.01 and a[1][2]>3 and .5<a[2][1]<a[0][1]-1 and not a[3][0], a
    pg.click('#tuneBtn');pg.click('#tuneX');ev("()=>{proto.S.on=false;document.getElementById('again').click()}")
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
    if ev('()=>!proto.S.on'): ev("()=>document.getElementById('again').click()")
    ev('''()=>{const {S,M,inp,update,render}=proto;for(let i=0;i<330;i++){let bx=0,bz=0,bd=1e9;for(const e of proto.E)if(!e.mode){const d=Math.hypot(e.x-M.x,e.z-M.z);if(d<bd){bd=d;bx=e.x-M.x;bz=e.z-M.z}}const m=Math.hypot(bx,bz)||1;inp.tx=(bx-bz)/m*.7;inp.ty=(-bx-bz)/m*.7;update(1/60);if(i>250)render()}}'''); pg.screenshot(path='shots/s2.png')
    # ramp jump clears the pit?
    print('jump',ev('''()=>{const {S,M,inp,update}=proto;proto.E.length=0;S.queue=0;S.gap=-99;S.safe=99;S.hp=5;S.stop=0;Object.assign(M,{x:15,y:1,z:-5,vx:0,vy:0,vz:11,fall:0});inp.tx=-.7071;inp.ty=-.7071;let mx=0;for(let i=0;i<120;i++){update(1/60);mx=Math.max(mx,M.y);if(M.z>13)break}return {z:M.z,maxY:mx,fall:M.fall,hp:S.hp}}'''))
    print('noramp',ev('''()=>{const {S,M,inp,update}=proto;S.hp=5;S.gap=-99;Object.assign(M,{x:20,y:1,z:10,vx:-9,vy:0,vz:0,fall:0});inp.tx=0;inp.ty=0;for(let i=0;i<90;i++)update(1/60);return {x:M.x,z:M.z,hp:S.hp}}'''))
    pg.click('#tuneBtn');ev('()=>proto.render()');pg.screenshot(path='shots/s3.png')
    pg.set_viewport_size({'width':900,'height':820});pg.click('#tuneX');ev('()=>{for(let i=0;i<80;i++)proto.render()}');pg.screenshot(path='shots/s4.png')
    print('errs',errs); assert not errs;b.close()
