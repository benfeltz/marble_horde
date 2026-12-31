"""Floor stone: every part of a run has its own, it loads before it is needed, and the floor is never left without a texture."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']
GO='''async n=>{const {S}=proto;S.floor=n-1;proto.descend();for(let i=0;i<200&&!(proto.assets.has(proto.floorId)&&proto.landMat.map===proto.assets.texture(proto.floorId));i++)await new Promise(r=>setTimeout(r,20));return [proto.floorId,proto.landMat.map===proto.assets.texture(proto.floorId)]}'''
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS);bad=[]
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    def page(routes=()):
        pg=b.new_page(viewport={'width':390,'height':780});pg.errs=[];pg.urls=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)));pg.on('request',lambda q:pg.urls.append(q.url))
        for pat,f in routes:pg.route(pat,f)
        pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg);pg.evaluate('()=>{proto.setMode("dungeon");proto.begin()}');return pg
    pg=page()
    UPPER=['floor.cracked','floor.flagstone','floor.mossy'];MINE=['floor.planks','floor.earth'];SEWERS=['floor.slabs','floor.ironbound','floor.crypt']
    T('the first floor has its stone at once, whichever of the three it is',pg.evaluate('()=>[proto.S.floor,proto.floorId,proto.landMat.map===proto.assets.texture(proto.floorId)]'),lambda v:v[0]==1 and v[1] in UPPER and v[2])
    T('later stone is not downloaded up front',[u for u in pg.urls if any('floor-'+s.split('.')[1] in u for s in [*MINE,*SEWERS,'floor.obsidian'])],lambda v:v==[])
    pg.evaluate(GO,3);pg.wait_for_function('["floor.planks","floor.slabs"].some(id=>proto.assets.has(id))',timeout=10000)
    T('floor 4 stone is ready during floor 3',pg.evaluate('()=>proto.floorId'),lambda v:v in UPPER)
    T('stone by floor',[pg.evaluate(GO,n) for n in range(1,11)],lambda v:all(t for _,t in v) and len({s for s,_ in v[:3]})==1 and v[0][0] in UPPER and [all(s in k for s,_ in v[a:a+3]) for a in(3,6) for k in(MINE,SEWERS)] in([True,False,False,True],[False,True,True,False]) and v[9][0]=='floor.obsidian')
    for n in(1,4,7):
        pg.evaluate(GO,n);pg.evaluate('()=>{const {S}=proto;S.safe=9;for(let i=0;i<50;i++){proto.update(1/60);if(i%5===0)proto.render()}}');pg.screenshot(path=f'shots/f{n}.png')
    # every 2x2 slab, counted from the world's centre, holds one colour. Ramps are left out: they are painted over the grid
    T('slabs line up with the checker',pg.evaluate('''async()=>{const T3=await import('three'),ramp=new Set(['#5b7bff','#7d97ff','#ffab2e','#ffc661'].map(h=>{const c=new T3.Color(h);return (c.r*1e3|0)+'/'+(c.g*1e3|0)}));const m=proto.crowd.parent.children.find(c=>c.material===proto.landMat),P=m.geometry.attributes.position,C=m.geometry.attributes.color,s={};let mixed=0,n=0;
      for(let i=0;i<P.count;i+=6){const x=(P.getX(i)+P.getX(i+2))/2,z=(P.getZ(i)+P.getZ(i+2))/2;if(Math.abs(P.getX(i)-P.getX(i+2))<.5||Math.abs(P.getZ(i)-P.getZ(i+2))<.5)continue;if(proto.PITS.some(p=>x>p.x0&&x<p.x1&&z>p.z0&&z<p.z1))continue;
        const k=Math.floor(x/2)+','+Math.floor(z/2),c=(C.getX(i)*1e3|0)+'/'+(C.getY(i)*1e3|0);if(ramp.has(c))continue;n++;(s[k]??=new Set).add(c)}for(const k in s)if(s[k].size>1)mixed++;return [mixed,n>1000]}'''),lambda v:v==[0,True])
    # not the depths: they have edges that break instead, see test/depths.py
    T('walls: no gaps but beside the bridges of a mine, never on the floor, low on the side nearest the camera, tall at the back',pg.evaluate('''()=>{const {S,isFloor}=proto,bad=new Set();let n=0;proto.setMode('dungeon');proto.begin();for(let f=0;f<12;f++){S.floor=f;proto.descend();if(proto.WORLD.rims?.length)continue;const bridge=(x,z)=>proto.PITS.some(p=>p.gap&&x>=p.x0-2&&x<=p.x1+1&&z>=p.z0-2&&z<=p.z1+1),h=proto.N/2,g=proto.kerb.geometry.attributes.position.array,cap=new Map();
      for(let i=0;i<g.length;i+=18){const x=g[i],z=g[i+2];if(g[i+6]===x+1&&g[i+8]===z+1&&g[i+3]===x&&g[i+5]===z+1)cap.set(x+','+z,g[i+1])}
      for(let z=-h-1;z<=h;z++)for(let x=-h-1;x<=h;x++){const y=cap.get(x+','+z),at=(a,b)=>isFloor(x+a+.5,z+b+.5);if(at(0,0)){if(y!==undefined)bad.add('on the floor');continue}if(!(at(1,0)||at(-1,0)||at(0,1)||at(0,-1)))continue;n++;if(y===undefined){if(!bridge(x,z))bad.add('gap')}else if((at(-1,0)||at(0,-1))&&y-proto.H[(z+h)*(proto.N+1)+x+h]>.6)bad.add('tall in front');else if(y!==undefined&&!at(-1,0)&&!at(0,-1)&&!at(-1,-1)&&!at(-2,0)&&!at(0,-2)&&!at(-2,-2)){const c=at(1,0)?[x+1,z]:[x,z+1];if(y-proto.H[(c[1]+h)*(proto.N+1)+c[0]+h]<1)bad.add('low at the back')}}}return [n>2000,[...bad]]}'''),lambda v:v==[True,[]])
    T('the usual arena keeps its own floor',pg.evaluate('()=>{Object.assign(proto.T,{mines:0,dark:0});proto.setMode("arena");proto.begin();Object.assign(proto.T,{mines:1,dark:1});return [proto.floorId,proto.landMat.map===proto.assets.texture("floor.tile")]}'),lambda v:v==['floor.tile',True])
    T('no page errors',pg.errs,lambda v:v==[])
    g=page([('**/floor-*.webp',lambda r:r.fulfill(status=404))])
    T('missing stone falls back to the plain tile',g.evaluate('''async()=>{const {S}=proto;S.floor=3;proto.descend();await new Promise(r=>setTimeout(r,300));return [proto.floorId,proto.landMat.map===proto.assets.texture("floor.tile"),!!proto.landMat.map]}'''),lambda v:v[0] in [*MINE,*SEWERS] and v[1:]==[True,True])
    T('no page errors without stone',g.errs,lambda v:v==[])
    print('bad',bad);b.close();assert not bad
