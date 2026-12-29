"""The sewers in the real game: water carries you and your enemies, and the vaults open for you. Run: python3 test/sewers.py"""
from playwright.sync_api import sync_playwright
from page import serve, ready

TUNED = "window.__manual=true;localStorage.setItem('marble-tune',JSON.stringify({upper:0,mines:0,depths:0,dark:%d,lesson:0,floor:4}));"
HELP = '''()=>{const {S,M}=proto;
  proto.setMode('dungeon');proto.begin();for(let i=0;i<9&&proto.choice.open;i++)proto.autoPick();proto.E.length=0;
  for(const id in proto.LV)proto.LV[id]=0;proto.applyUps(); // no small marbles knocking things about
  window.W=proto.WORLD;window.T=(W.tunnels||[])[0];window.G=(W.gutters||[])[0];
  window.put=(x,z,vx=0,vz=0)=>Object.assign(M,{x,z,y:proto.ground(x,z).h+.45,vx,vz,vy:0,air:false,fall:0});
  window.run=(n,sx=0,sy=0)=>{for(let i=0;i<n;i++){S.hp=5;S.safe=9;proto.inp.tx=sx;proto.inp.ty=sy;proto.update(1/60);proto.render()}};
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
    T('water and vaults are drawn', ev('()=>[proto.water.length>W.gutters.length*3,proto.vaults.length===W.tunnels.length]'), lambda v: v == [True, True])
    T('a dry floor has neither', page(0)('()=>{run(5);return [proto.WORLD.gutters?.length??0,proto.water.length,proto.vaults.length]}'), lambda v: v == [0, 0, 0])
    T('without pictures it still works', page(1, 'window.__noArt=true;')('()=>{put(...middle());run(40);return along()>4}'), lambda v: v is True)
    T('no errors', errs, lambda v: v == [])
    b.close()
    assert not bad, bad
