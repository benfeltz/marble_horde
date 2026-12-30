"""The sewers in the real game: water carries you and your enemies, and the vaults open for you. Run: python3 test/sewers.py"""
from playwright.sync_api import sync_playwright
from page import serve, ready

TUNED = "window.__manual=true;localStorage.setItem('marble-tune',JSON.stringify({upper:0,mines:0,depths:0,dark:%d,lesson:0,floor:4}));"
HELP = '''()=>{const {S,M}=proto;
  proto.setMode('dungeon');proto.seeded(7,()=>proto.begin());for(let i=0;i<9&&proto.choice.open;i++)proto.autoPick();proto.E.length=0;
  for(const id in proto.LV)proto.LV[id]=0;proto.applyUps(); // no small marbles knocking things about
  window.W=proto.WORLD;window.T=(W.tunnels||[])[0];{const h=proto.D.halls[0],d=h.a.y>h.b.y||(h.a.y===h.b.y&&h.a.id<h.b.id)?1:-1;window.G={dx:h.flat?d:0,dz:h.flat?0:d}}
  window.put=(x,z,vx=0,vz=0)=>Object.assign(M,{x,z,y:proto.ground(x,z).h+.45,vx,vz,vy:0,air:false,fall:0});
  window.run=(n,sx=0,sy=0)=>{for(let i=0;i<n;i++){S.hp=5;S.safe=9;proto.inp.tilt=true;proto.inp.tx=sx;proto.inp.ty=sy;proto.update(1/60);proto.render()}};
  window.middle=()=>[(T.x0+T.x1)/2,(T.z0+T.z1)/2];window.along=()=>M.vx*G.dx+M.vz*G.dz}'''

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=metal', '--mute-audio'])
    errs, bad = [], []

    def T(name, v, ok):
        print('ok  ' if ok(v) else 'FAIL', name, v)
        if not ok(v):
            bad.append(name)

    def page(dark=1, more=''):
        pg = b.new_page(viewport={'width': 390, 'height': 780})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(TUNED % dark + more)
        pg.goto(serve() + '?debug')
        ready(pg)
        pg.evaluate(HELP)
        return pg.evaluate

    ev = page()
    T('a tunnel sweeps you along without a push', ev('()=>{put(...middle());run(40);return +along().toFixed(1)}'), lambda v: v > 4)
    T('an enemy that stands in it drifts the same way', ev("""()=>{const [x,z]=middle();proto.E.length=0;put(x-G.dx*3,z-G.dz*3);const e=proto.newEnemy(x+G.dz*.5,z+G.dx*.5,false,-1,'grunt',true);
      Object.assign(e,{t:1,sp:.01,awake:true});for(let i=0;i<30;i++){put(x+G.dx*40,z+G.dz*40);Object.assign(proto.M,{x:x-G.dx*4,z:z-G.dz*4});run(1)}const d=(e.x-x)*G.dx+(e.z-z)*G.dz;proto.E.length=0;return +d.toFixed(2)}"""), lambda v: v > 0.2)
    T('the vault opens for you, and closes behind you', ev('()=>{put(...middle());run(1);for(let i=0;i<40;i++){put(...middle());run(1)}const a=proto.vaults[0];const m=proto.D.rooms.find(m=>Math.hypot(m.cx-middle()[0],m.cz-middle()[1])>40)||proto.D.rooms.at(-1);for(let i=0;i<60;i++){put(m.cx+5,m.cz+5);run(1)}return [+a.toFixed(2),+proto.vaults[0].toFixed(2)]}'), lambda v: v[0] < 0.15 and v[1] > 0.95)
    T('the vault opens for an awake enemy inside, too', ev('()=>{const m=proto.D.rooms.reduce((a,b)=>Math.hypot(b.cx-middle()[0],b.cz-middle()[1])>Math.hypot(a.cx-middle()[0],a.cz-middle()[1])?b:a);const e=proto.newEnemy(...middle(),false,-1,"grunt",true);for(let i=0;i<40;i++){put(m.cx+5,m.cz+5);Object.assign(e,{x:middle()[0],z:middle()[1],awake:true,t:1});run(1)}const v=proto.vaults[0];proto.E.length=0;return +v.toFixed(2)}'), lambda v: v < 0.15)
    T('all the water is five meshes, however much there is', ev('()=>[proto.water.length,proto.vaults.length===W.tunnels.length]'), lambda v: v == [5, True])
    T('against it, a push gets you back up the tunnel', ev('()=>{const l=(T.flat?T.x1-T.x0:T.z1-T.z0)/2-.5,[x,z]=middle(),wx=-G.dx,wz=-G.dz;put(x+G.dx*l,z+G.dz*l);let n=0;while(n<300&&(M=>(M.x-x)*G.dx+(M.z-z)*G.dz)(proto.M)>-l){run(1,(wx-wz)*Math.SQRT1_2,-(wx+wz)*Math.SQRT1_2);n++}return +(n/60).toFixed(1)}'), lambda v: v < 3.5)
    T('a dry floor has neither', page(0)('()=>{run(5);return [proto.WORLD.streams?.length??0,proto.water.length,proto.vaults.length]}'), lambda v: v == [0, 0, 0])
    # 2.5 metres upstream of the marble, whichever way the tunnel runs, once the camera has caught up with it
    T('the water moves: two moments don\'t look the same', ev('()=>{for(let i=0;i<60;i++){put(...middle());run(1)}const w=proto.water.find(m=>m.geometry.attributes.whirl),[mx,mz]=middle(),wx=mx-G.dx*2.5,wz=mz-G.dz*2.5,c=document.querySelector("canvas"),q=proto.cam.position.clone().set(wx,proto.ground(wx,wz).h,wz).project(proto.cam),at={x:Math.round((q.x+1)/2*c.width),y:Math.round((q.y+1)/2*c.height)},shot=()=>{proto.render();const g=document.querySelector("canvas").getContext("webgl2");const p=new Uint8Array(4*900);g.readPixels(at.x-15,at.y-15,30,30,g.RGBA,g.UNSIGNED_BYTE,p);return p};const a=shot();proto.S.time+=.5;const b=shot();return [!!w,a.reduce((n,v,i)=>n+(Math.abs(v-b[i])>6),0)>50]}'), lambda v: v == [True, True])
    ev("async()=>{for(let i=0;i<50&&!proto.fittings;i++)await new Promise(r=>setTimeout(r,100))}")
    T('drains and pipes hang on the walls, once their picture has come by itself', ev("()=>[proto.assets.has('sprite.sewerwalls'),!!proto.fittings]"), lambda v: v == [True, True])
    T('enemies are dim away from the light', ev('()=>proto.lightAt({x:500,z:500})'), lambda v: v == 0.35)
    T('there are no fire bowls: those are for the depths', ev('()=>(proto.WORLD.bowls||[]).length'), lambda v: v == 0)
    T('without pictures it still works', page(1, 'window.__noArt=true;')('()=>{put(...middle());run(40);return along()>4}'), lambda v: v is True)
    T('no errors', errs, lambda v: v == [])
    b.close()
    assert not bad, bad
