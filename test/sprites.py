"""Picture enemies, chests and hats: right picture, right way round, feedback still shows, hat follows the class."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);bad=[];errs=[]
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    pg=b.new_page(viewport={'width':390,'height':780});pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if 'THREE' in m.text else None)
    pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg)
    pg.evaluate('''()=>{proto.setMode('dungeon');proto.begin();const {M,S}=proto;S.safe=9;
      window.one=o=>{proto.E.length=0;const e=proto.newEnemy(M.x+3,M.z,!!o.big,-1);Object.assign(e,{t:1,el:null,arm:0,sk:false},o);S.time=0;e.ph=0;proto.render();const h=proto.hordeS;return {n:h.mesh.count,col:h.cell.getX(0),row:3-h.cell.getY(0),fx:h.fx.getW(0),e}}}''')
    D=lambda f:pg.evaluate('f=>one({face:f,vw:undefined}).col',f)
    q=3.14159265/4
    T('front, right, back, left',[D(q),D(3*q),D(5*q),D(7*q)],lambda v:v==[0,1,2,3])
    T('view does not flicker near a diagonal',pg.evaluate('q=>[one({face:2*q-.05,vw:0}).col,one({face:2*q+.05,vw:0}).col,one({face:3*q,vw:0}).col]',q),lambda v:v==[0,0,1])
    T('rows',pg.evaluate('()=>[one({}).row,one({sk:true}).row,one({big:true}).row,one({big:true,sk:true}).row]'),lambda v:v==[0,1,2,3])
    T('hit flash, elite tint, plain',pg.evaluate('()=>[one({flash:.1}).fx,one({el:"quick"}).fx>.5,one({}).fx]'),lambda v:v==[2,True,0])
    T('freeze tint',pg.evaluate('()=>{proto.S.freeze=1;const v=one({}).fx;proto.S.freeze=0;return v}'),lambda v:.5<v<1)
    T('skeletons only from floor 4',pg.evaluate('''()=>{const c=f=>{proto.S.floor=f;proto.E.length=0;for(let i=0;i<200;i++)proto.newEnemy(proto.M.x,proto.M.z,false,-1);const n=proto.E.filter(e=>e.sk).length;proto.E.length=0;return n};const v=[c(1),c(3),c(4),c(9)];proto.S.floor=1;return v}'''),lambda v:v[:2]==[0,0] and all(50<n<150 for n in v[2:]))
    T('a horde is one draw',pg.evaluate('''()=>{proto.E.length=0;proto.render();const a=proto.ren.info.render.calls;for(let i=0;i<150;i++){const e=proto.newEnemy(proto.M.x+i%12-6,proto.M.z+(i/12|0)-6,false,-1);e.t=1;e.arm=0}proto.render();return [proto.hordeS.mesh.count,proto.ren.info.render.calls-a]}'''),lambda v:v[0]==150 and v[1]<=2)
    T('chests: shut and open, wood and gold',pg.evaluate('''()=>{const {M}=proto,r=[];for(const [g,o] of[[0,0],[0,1],[1,0],[1,1]]){proto.chests.length=0;proto.chests.push({m:proto.D.rooms[0],gold:!!g,x:M.x,z:M.z,y:M.y,shut:false,open:o});proto.render();r.push(proto.chestS.cell.getX(0))}proto.chests.length=0;return r}'''),lambda v:v==[0,1,2,3])
    T('one hat, the class one',pg.evaluate('''()=>Object.keys(proto.CLS).map(k=>{proto.setClass(k);proto.render();const on=Object.keys(proto.hats).filter(h=>proto.hats[h].visible);return on.length===1&&on[0]===k})'''),lambda v:v==[True]*4)
    T('hat stays upright while the marble rolls',pg.evaluate('''()=>{const {M}=proto;proto.E.length=0;let low=1;for(let i=0;i<120;i++){proto.inp.keys.r=1;proto.update(1/60);proto.render();proto.hats[proto.SAVE.cls].updateWorldMatrix(true,false);low=Math.min(low,proto.hats[proto.SAVE.cls].matrixWorld.elements[5]/Math.hypot(...proto.hats[proto.SAVE.cls].matrixWorld.elements.slice(4,7)))}proto.inp.keys.r=0;return +low.toFixed(2)}'''),lambda v:v>.85)
    T('no errors',errs,lambda v:v==[]);print('bad',bad);b.close();assert not bad
