"""The bonus level after a boss: any track can be finished, nothing hurts, the clock adds up, and each medal pays out and leads on."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);bad=[];errs=[]
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    pg=b.new_page(viewport={'width':390,'height':780});pg.on('pageerror',lambda e:errs.append(str(e)));pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg);ev=pg.evaluate
    # a simple player: roll down the middle, cut the corner, aim for the hole at the end
    ev('''()=>{const {S,M,inp}=proto;window.go=(x,z,k=1)=>{const l=Math.hypot(x,z)||1;x*=k/l;z*=k/l;inp.tilt=true;inp.tx=(x-z)*.7071;inp.ty=(-x-z)*.7071};
      window.bot=(k=1)=>{const D=proto.D,g=D.segs[Math.max(0,proto.roomAt(M.x,M.z))],t=(g.ax?M.x-g.x:M.z-g.z)-5,l=g.ax?M.z-g.z:M.x-g.x;if(t>g.L+3.2){if(g.i<D.segs.length-1)return g.ax?go(-.5,1,k):go(1,-.5,k);const p=proto.PITS.find(p=>p.exit);return go((p.x0+p.x1)/2-M.x-M.vx*.3,(p.z0+p.z1)/2-M.z-M.vz*.3,k)}
        let side=-l*.25;for(const c of proto.PILLARS){const a=g.ax?c.x-M.x:c.z-M.z,b=g.ax?c.z-M.z:c.x-M.x;if(a>0&&a<5&&Math.abs(b)<1.9)side=-Math.sign(b||1)*1.6}return g.ax?go(1,side,k):go(side,1,k)};
      window.start=f=>{proto.setMode('dungeon');proto.begin();S.floor=f;proto.bonus()};window.ride=(k,max=90)=>{let i=0;for(;i<60*max&&!S.pick;i++){bot(k);proto.update(1/60)}return S.pick}}''')
    T('the way out of a boss room leads downhill, other floors just go down',ev('''()=>{const {S,M}=proto,fall=f=>{proto.begin();S.floor=f-1;proto.descend();const p=proto.PITS.find(p=>p.exit);p.shut=false;Object.assign(M,{x:(p.x0+p.x1)/2,z:(p.z0+p.z1)/2,y:p.y-1,vx:0,vy:-1,vz:0,fall:0});for(let i=0;i<90;i++)proto.update(1/60);return [S.floor,!!S.run]};proto.setMode('dungeon');return [fall(2),fall(3),fall(6)]}'''),lambda v:v==[[3,False],[3,True],[6,True]])
    for k,name in((1,'full tilt'),(.45,'gentle tilt')):
        T(f'60 random tracks at {name}: all finished, never hurt',ev('''k=>{const {S}=proto;let done=0,hurt=0,slow=0;for(let j=0;j<60;j++){start([3,6,9,12][j%4]);const hp=S.hp;if(ride(k))done++;hurt+=hp-S.hp;slow=Math.max(slow,S.run.t)}return [done,hurt,+slow.toFixed(1)]}''',k),lambda v:v[0]==60 and v[1]==0 and v[2]<60)
    T('tracks differ, never repeat a stretch, and fit the map',ev('''()=>{const seen=new Set();let twice=0,out=0,few=999;for(let i=0;i<200;i++){const w=proto.slopeWorld(3+3*(i%5)),k=w.D.segs.map(g=>g.kind);seen.add(k.join()+w.D.segs[0].ax);k.forEach((q,j)=>{if(j&&q===k[j-1])twice++});for(let q=0;q<w.N;q++)if(w.F[q]||w.F[(w.N-1)*w.N+q]||w.F[q*w.N]||w.F[q*w.N+w.N-1])out++;few=Math.min(few,k.length)}return [seen.size,twice,out,few]}'''),lambda v:v[0]>40 and v[1:3]==[0,0] and v[3]>=6)
    T('the clock waits for you, and a pit costs two seconds and puts you past it',ev('''()=>{const {S,M,inp}=proto;let g;do{start(9);g=proto.D.segs.find(g=>g.kind==='jump')}while(!g);inp.tx=inp.ty=0;for(let i=0;i<120;i++)proto.update(1/60);const wait=S.run.t;const [x,z]=proto.along(g,16,0);Object.assign(M,{x,z,y:g.y-4,vx:0,vy:-1,vz:0});const hp=S.hp;for(let i=0;i<80&&!S.run.pen;i++)proto.update(1/60);return [wait,S.run.pen,hp-S.hp,(g.ax?M.x-g.x:M.z-g.z)-5>18]}'''),lambda v:v==[0,2,0,True])
    T('final time = clock + pits + half a second for each one missed - combos',ev('''()=>{const {S}=proto;start(3);ride(1);const u=S.run;return Math.abs(u.final-Math.max(0,u.t+u.pen-u.off)-.5*(u.n-u.smashed()))<1e-6}'''),lambda v:v is True)
    T('everything on the track is a scarecrow, drawn from its own sheet, and the big one looks big',ev('''async()=>{start(6);await proto.assets.preload(proto.assets.group('floor.3'));proto.render();const {E}=proto;return [E.every(e=>e.dummy&&!e.sk),E.every(e=>(e.look===3)===e.big),new Set(E.map(e=>e.look)).size,proto.crowS.n===E.length]}'''),lambda v:v==[True,True,4,True])
    T('straw flies from a scarecrow, stone from a wall, never bones',ev('''()=>{const {E,M,bits}=proto;start(6);proto.render();const e=E[0],got=()=>[...new Set(bits.all.filter(b=>b.solid).map(b=>b.c))].join();bits.all.length=0;M.x=e.x-1;M.z=e.z;proto.hit(proto.E[0],9,8,3,0,0);const a=got();bits.all.length=0;proto.chip(M.x,M.z,1,0,9);return [a,got()]}'''),lambda v:v==['7','5'])
    T('gold: a relic. silver: a level. bronze: a heart. Then the next floor',ev('''()=>{const {S}=proto,out=[];for(const m of[0,1,2,-1]){start(3);S.hp=2;const at=proto.medalTimes();S.run.ko=S.ko-S.run.n;S.run.t=m<0?at[2]+5:at[m]-.5;proto.finish();const got=S.run.medal;proto.cards[0].go();const three=S.pick?proto.cards.length:0;if(S.pick)proto.cards[0].go();out.push([got,three,Object.keys(proto.RL).length,S.lvl,Object.values(proto.LV).reduce((a,b)=>a+b,0),S.hp>2,S.floor,S.pick,!!S.run])}return out}'''),
      lambda v:[r[:5] for r in v]==[[0,3,1,1,0],[1,3,0,2,1],[2,0,0,1,0],[-1,0,0,1,0]] and v[2][5] and not v[3][5] and all(r[6:]==[4,False,False] for r in v))
    T('with every relic owned, gold gives a level',ev('''()=>{const {S}=proto;start(3);for(const k in proto.RELIC)proto.RL[k]=1;S.run.ko=S.ko-S.run.n;S.run.t=1;proto.finish();proto.cards[0].go();const c=proto.cards[0].id;proto.cards[0].go();return [c.slice(0,3),S.floor]}'''),lambda v:v==['up-',4])
    T('starting again mid-run leaves nothing behind',ev('''()=>{const {S}=proto;start(3);proto.begin();proto.render();return [S.run,S.floor,document.getElementById('info').className.includes('run')]}'''),lambda v:v==[None,1,False])
    ev('()=>{start(6);for(let i=0;i<400&&proto.S.run.t<3;i++){bot();proto.update(1/60);proto.render()}}');pg.screenshot(path='shots/downhill.png')
    ev('()=>{ride(1);proto.render()}');pg.screenshot(path='shots/downhill-end.png')
    dots=ev('''()=>{start(6);for(let i=0;i<12;i++){proto.update(1/60);proto.render()}const c=document.getElementById('map'),d=c.getContext('2d').getImageData(0,0,224,224).data;let top=999,low=-1,l=999,r=-1;for(let y=0;y<224;y++)for(let x=0;x<224;x++)if(d[(y*224+x)*4+3]>200){top=Math.min(top,y);low=Math.max(low,y);l=Math.min(l,x);r=Math.max(r,x)}return [top,low,l,r]}''')
    print('map',dots);assert (dots[1]-dots[0]>170 or dots[3]-dots[2]>170) and min(dots)>2 and max(dots)<221,'the whole track should fill the map'
    print('errors',errs);assert not errs and not bad,bad
    b.close()
