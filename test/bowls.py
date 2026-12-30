"""The sewers' fire bowls, in the real game: found on the floor, lit at speed, and what that does. Run: python3 test/bowls.py"""
from playwright.sync_api import sync_playwright
from page import serve, ready

TUNED = "window.__manual=true;localStorage.setItem('marble-tune',JSON.stringify({upper:0,mines:0,dark:0,depths:%d,lesson:0,floor:5}));"
HELP = '''async()=>{const at=new URL('src/',location.href).href;window.level=await import(at+'world/level.js');window.fire=await import(at+'bowls/bowls.js');
  const {S,M}=proto;
  window.begin=()=>{proto.setMode('dungeon');proto.seeded(window.seed=(window.seed||0)+1,()=>proto.begin());for(let i=0;i<9&&proto.choice.open;i++)proto.autoPick();const room=level.rooms().find(m=>m.id&&m!==level.exitRoom());return level.bowls().filter(b=>b.rm===room.id)};
  window.put=(x,z,vx=0,vz=0)=>Object.assign(M,{x,z,y:proto.ground(x,z).h+.45,vx,vz,vy:0,air:false,fall:0});
  window.run=n=>{for(let i=0;i<n;i++){S.hp=5;S.safe=9;proto.inp.tx=proto.inp.ty=0;for(let k=0;k<9&&proto.choice.open;k++)proto.autoPick();proto.update(1/60)}};
  window.over=(b,v)=>{put(b.x+.6,b.z,-v,0);run(3)};
  window.glow=b=>{const g=proto.crowd.parent.children.find(c=>c.material===proto.landMat).geometry,p=g.attributes.position,a=g.attributes.glow.array;let sum=0;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-b.x,p.getZ(i)-b.z)<3)sum+=a[i*2]+a[i*2+1];return sum}}'''

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=metal', '--mute-audio'])
    errs, bad = [], []

    def T(name, v, ok):
        print('ok  ' if ok(v) else 'FAIL', name, v)
        if not ok(v):
            bad.append(name)

    def page(depths=1, more=''):
        pg = b.new_page(viewport={'width': 390, 'height': 780})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(TUNED % depths + more)
        pg.goto(serve() + '?debug')
        ready(pg)
        pg.evaluate(HELP)
        return pg.evaluate

    ev = page()
    T('rolling over it slowly does nothing', ev('()=>{window.mine=begin();proto.E.length=0;over(mine[0],2);return [mine.length>0,mine.some(fire.isLit)]}'), lambda v: v == [True, False])
    T('fast, it lights and the stone round it gets brighter', ev('()=>{const was=glow(mine[0]);over(mine[0],14);return [fire.isLit(mine[0]),+was.toFixed(1),+glow(mine[0]).toFixed(1)]}'), lambda v: v[0] and v[2] > v[1] + 5)
    T('an enemy beside it is smashed, one across the room is not', ev('''()=>{window.mine=begin();const [b]=mine;proto.E.length=0;const near=proto.newEnemy(b.x,b.z+2.5,false,-1,'grunt',true),far=proto.newEnemy(b.x,b.z+9,false,-1,'grunt',true);
      for(const e of [near,far])Object.assign(e,{t:1,hp:1,mhp:1,arm:0,sp:0});over(b,14);return [near.mode>0,far.mode]}'''), lambda v: v == [True, 0])
    T('gold for the last one in the room, and only then', ev('()=>{window.mine=begin();proto.E.length=0;const lie=()=>proto.coins.length,out=[lie()];mine.forEach((b,i)=>{over(b,14);if(i<mine.length-1)out.push(lie())});return [Math.max(...out),lie(),mine.every(fire.isLit)]}'), lambda v: v[0] == 0 and v[1] > 0 and v[2])
    T('it draws, lit and unlit', ev('()=>{for(let i=0;i<20;i++)proto.render();return proto.S.on}'), lambda v: v is True)
    T('flames burn on the floor round a new one', ev('()=>{window.mine=begin();proto.E.length=0;const was=proto.fires.length;over(mine[0],14);return proto.fires.length-was}'), lambda v: v > 3)
    T('a burning one throws you to the platform above once this one is clear, and not before', ev('''()=>{window.mine=begin();const b=mine[0],at=()=>level.roomAt(M.x,M.z);const {M,S}=proto,out=[];over(b,14);run(90);put(b.x+.6,b.z,-14);run(4);out.push(fire.canThrow(b,S.time));
            put(b.x+4,b.z);for(const e of [...proto.E])if(e.rm===b.rm)level.enemyLeft(b.rm);proto.E.length=0;run(30);put(b.x+.6,b.z,-14);run(4);out.push(M.vy>10&&!proto.boost?.(1,0));run(130);out.push(at()===b.rm-1);return out}'''), lambda v: v == [False, True, True])
    ev("async()=>{for(let i=0;i<50&&!proto.assets.has('sprite.flames');i++)await new Promise(r=>setTimeout(r,100))}")
    T('its pictures come by themselves', ev("()=>['sprite.firebowl','sprite.flames'].map(id=>proto.assets.has(id))"), lambda v: v == [True, True])
    T('its light is still there after the pictures are put on again', ev('async()=>{const was=glow(mine[0]);(await import(new URL("src/game/stage.js",location.href).href)).scenery.dress();return Math.abs(glow(mine[0])-was)<.5}'), lambda v: v is True)
    T('the other parts of the dungeon have none of this', page(0)('()=>{begin();return level.bowls().length}'), lambda v: v == 0)
    T('without pictures it still works', page(1, 'window.__noArt=true;')('()=>{const [b]=begin();over(b,14);for(let i=0;i<5;i++)proto.render();return fire.isLit(b)}'), lambda v: v is True)
    T('no errors', errs, lambda v: v == [])
    b.close()
    assert not bad, bad
