"""Columns and torches: sensible places, the marble banks off them, enemies and bolts respect them, and you can see through one you're behind."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);bad=[];errs=[]
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    def page(js=''):
        pg=b.new_page(viewport={'width':390,'height':780});pg.on('pageerror',lambda e:errs.append(str(e)));pg.add_init_script('window.__manual=true;'+js);pg.goto(serve());ready(pg);return pg
    pg=page();ev=pg.evaluate
    T('few, and never at the start, the exit, a pit, a ramp or an edge',ev('''()=>{const bad=new Set(),per={};for(let i=0;i<300;i++){const w=proto.dungeonWorld(1+i%12),{rooms,exit}=w.D;for(const m of rooms){const cs=w.PILLARS.filter(c=>Math.abs(c.x-m.cx)<m.hx&&Math.abs(c.z-m.cz)<m.hz);per[cs.length]=(per[cs.length]||0)+1;if(cs.length&&(m===exit||m===rooms[0]))bad.add('start or exit');
        for(const c of cs){if(m.hx-Math.abs(c.x-m.cx)<5||m.hz-Math.abs(c.z-m.cz)<5)bad.add('edge');if(w.PITS.some(p=>c.x>p.x0-3&&c.x<p.x1+3&&c.z>p.z0-3&&c.z<p.z1+3))bad.add('pit');if([[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>w.ramp(c.x+a,c.z+b)))bad.add('ramp')}}}return [Object.keys(per).join(),per[0]>per[2],[...bad]]}'''),lambda v:v==['0,1,2',True,[]])
    ev('''()=>{const {S,M}=proto;window.col=()=>{proto.setMode('dungeon');proto.begin();for(let i=0;i<60;i++){S.floor=3;proto.descend();const c=proto.PILLARS[0];if(c&&!proto.PITS.some(p=>c.x>p.x0-7&&c.x<p.x1+7&&c.z>p.z0-7&&c.z<p.z1+7))break}proto.E.length=0;proto.D.rooms.forEach(r=>{r.alive=0;r.awake=true});S.hp=5;S.safe=0;proto.powerTimers.next=999;proto.PILLARS[0].vine=false;proto.setWorld({...proto.WORLD});return proto.posts[0].column};
      window.put=(x,z,vx=0,vz=0)=>Object.assign(M,{x,z,y:proto.ground(x,z).h+.6,vx,vz,vy:0,fall:0});window.run=(n,f)=>{for(let i=0;i<n;i++){proto.inp.tx=proto.inp.ty=0;proto.update(1/60);if(f&&f(i))return i}return -1}}''')
    T('marble banks off and keeps over half its speed (bar the odd one thrown up a slope), never inside',ev('''()=>{const {M}=proto;let near=9,slow=0,n=0;for(let i=0;i<24;i++){const c=col(),a=i*.7;put(c.x+Math.cos(a)*3,c.z+Math.sin(a)*3,-Math.cos(a)*14+Math.sin(a)*2,-Math.sin(a)*14-Math.cos(a)*2);let hit=false,was=14;run(30,()=>{const v=Math.hypot(M.vx,M.vz);near=Math.min(near,Math.hypot(M.x-c.x,M.z-c.z));if(!hit&&(M.x-c.x)*M.vx+(M.z-c.z)*M.vz>0){hit=true;n++;if(v/was<.55)slow++}was=v})}return [near>=1.549,n,slow]}'''),lambda v:v[0] and v[1]==24 and v[2]<=3)
    T('an enemy walks round it',ev('''()=>{const {M,S}=proto,c=col();S.safe=99;const e=proto.newEnemy(c.x+4,c.z+.3,false,-1,'grunt',true);e.t=1;put(c.x-4,c.z);let near=9;const n=run(600,()=>{put(c.x-4,c.z);near=Math.min(near,Math.hypot(e.x-c.x,e.z-c.z));return e.x<c.x-1.5});return [n>0,near>1.2]}'''),lambda v:v==[True,True])
    T('knocked into it hard, an enemy takes damage',ev('''()=>{const c=col(),e=proto.newEnemy(c.x+2.4,c.z,true,-1,'grunt',true);e.t=1;e.kx=-26;put(c.x+9,c.z);proto.S.safe=99;run(20);return e.hp<e.mhp||e.mode>0}'''),lambda v:v is True)
    T('a minotaur stuns itself on it, and its warning stops there',ev('''()=>{const {S}=proto,c=col();S.safe=99;const e=proto.newEnemy(c.x+4.5,c.z,false,proto.roomAt(c.x,c.z),'minotaur');Object.assign(e,{t:1,awake:true,tm:0});put(c.x-4,c.z);run(30,()=>e.wind>0);const len=e.len;const n=run(150,()=>{put(c.x-4,c.z);return e.stun>1});return [len<5,n>0]}'''),lambda v:v==[True,True])
    T('bolts stop at it',ev('''()=>{const {foe}=proto,c=col();put(c.x-4,c.z);foe.push({k:'bolt',x:c.x+4,z:c.z,y:c.y+.6,vx:-15,vz:0,t:0,by:{x:c.x+4,z:c.z}});run(60,()=>{put(c.x-4,c.z)});return [foe.length,proto.S.hp]}'''),lambda v:v==[0,5])
    pg.wait_for_timeout(200)
    T('it fades when you are behind it, and only then',ev('''()=>{const c=col(),p=()=>proto.posts.find(q=>q.column===c).mesh.material.opacity,go=(a,b)=>{put(c.x+a,c.z+b);for(let i=0;i<60;i++)proto.render();return +p().toFixed(1)};return [go(-1.6,-1.6),go(2,2),go(4,-4)]}'''),lambda v:v in([.4,1,1],[.5,1,1]))
    T('torches are drawn after the walls and before all else, so never over the marble',ev('()=>{const t=proto.torchM.children;return [proto.kerb.renderOrder<t[0].renderOrder,t.every(m=>m.renderOrder<0&&!m.material.depthWrite)]}'),lambda v:v==[True,True])
    T('torches hang on tall walls, on the wall face',ev('''()=>{let n=0,off=0;for(let f=0;f<6;f++){proto.S.floor=f;proto.descend();proto.torchM.children.forEach((m,k)=>{const a=m.instanceMatrix.array;for(let i=0;i<m.count;i++){n++;const x=a[i*16+12],z=a[i*16+14],[u,v]=k?[0,.5]:[.5,0];if(!proto.isFloor(x+u,z+v)||proto.isFloor(x-u,z-v))off++}})}return [n>60,off]}'''),lambda v:v==[True,0])
    T('torchlight is stored in the stone, brighter near a torch',ev('''()=>{const g=proto.kerb.geometry,a=g.attributes.glow.array;let hi=0;for(const v of a)hi=Math.max(hi,v);return [a.length===g.attributes.position.count*2,hi>.5,a.some(v=>v===0)]}'''),lambda v:v==[True,True,True])
    T('building a floor stays quick (ms)',ev('''()=>{let w=0;for(let f=0;f<9;f++){proto.S.floor=f;const t=performance.now();proto.descend();w=Math.max(w,performance.now()-t)}return Math.round(w)}'''),lambda v:v<250)
    # pictures
    ev('''()=>{const {S,M}=proto;for(const [i,d] of[[0,-1.6]]){const c=col();S.safe=99;put(c.x+d,c.z+d);for(let k=0;k<90;k++)proto.render()}}''');pg.screenshot(path='shots/column.png')
    ev('''()=>{const c=col(),m=proto.D.rooms.find(m=>m.id&&m!==proto.D.exit);put(m.cx-m.hx+4,m.cz-m.hz+6);for(let k=0;k<120;k++)proto.render()}''');pg.screenshot(path='shots/torches.png')
    g=page('window.__noArt=true');T('without pictures: plain columns, no errors',g.evaluate('''()=>{proto.setMode('dungeon');proto.begin();for(let i=0;i<60&&!proto.PILLARS.length;i++){proto.S.floor=3;proto.descend()}proto.render();return [proto.posts.length===proto.PILLARS.length,proto.posts[0].mesh.geometry.type]}'''),lambda v:v==[True,'CylinderGeometry'])
    T('no errors',errs,lambda v:v==[]);print('bad',bad);b.close();assert not bad
