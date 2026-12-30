"""The depths: two smashing hits or one boost break the rim, and whoever rolls or is thrown through the gap falls into the lava."""
from playwright.sync_api import sync_playwright
from page import serve, ready

TUNED = "window.__manual=true;localStorage.setItem('marble-tune',JSON.stringify({upper:0,mines:0,dark:0,depths:%d,lesson:0,floor:10}));"
HELP = '''()=>{const {S,M}=proto;let seed=0;
  window.begin=()=>{proto.setMode('dungeon');proto.seeded(++seed,()=>proto.begin());for(let i=0;i<30&&proto.choice.open;i++)proto.autoPick();for(const id in proto.LV)proto.LV[id]=0;proto.applyUps();proto.E.length=0;
    const all=proto.WORLD.rims,rm=all.findIndex(r=>r.a==='x'&&r.in<0&&!r.holds&&r.chain===undefined&&r.to-r.from>2);window.R=all[rm]};
  window.put=(by,vx=0)=>Object.assign(M,{x:R.at-by,z:(R.from+R.to)/2,y:proto.ground(R.at-by,(R.from+R.to)/2).h+.45,vx,vz:0,vy:0,air:false,fall:0});
  window.run=n=>{let fell=false;for(let i=0;i<n;i++){proto.inp.tx=proto.inp.ty=0;proto.update(1/60);fell=fell||!!M.fall}return fell};
  window.flick=()=>{proto.tank.full=1;return proto.boost(Math.SQRT1_2,-Math.SQRT1_2)}}'''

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
    T('a slow bump does nothing to a rim', ev('()=>{begin();put(1.2,5);const fell=run(20);return [fell,!!R.cracked,proto.M.vx<0]}'), lambda v: v == [False, False, True])
    T('a smashing hit cracks it, the second breaks it, and both throw you back', ev('()=>{const out=[];for(let i=0;i<2;i++){put(2,14);const fell=run(12);proto.render();out.push(fell,!!R.cracked,!!R.broken,proto.M.vx<0)}begin();return out}'), lambda v: v == [False, True, False, True, False, True, True, True])
    T('a boost breaks it, and throws you back', ev('()=>{put(5);const went=flick(),fell=run(25);proto.render();return [went,fell,!!R.broken,proto.M.vx<0]}'), lambda v: v == [True, False, True, True])
    T('roll through the gap and you fall: one heart, like any pit', ev('()=>{proto.S.hp=5;proto.S.safe=0;put(2,9);const fell=run(100);return [fell,proto.S.hp,proto.isFloor(proto.M.x,proto.M.z),!!proto.M.fall]}'), lambda v: v == [True, 4, True, False])
    T('however fast and high you fly out, you fall, and never bounce off thin air', ev('''()=>{const bad=[];for(const v of [10,18,24,30])for(const up of [0,1,2,3]){proto.S.hp=5;put(1,v);proto.M.y+=up;proto.M.air=true;const x=R.at;let back=false,fell=false;for(let i=0;i<200&&!fell;i++){run(1);back=back||proto.M.vx<-.5;fell=!!proto.M.fall}if(!fell||back)bad.push([v,up,fell,back]);run(120)}return bad}'''), lambda v: v == [])
    T('an enemy knocked through it is gone, and its room counts it', ev('''()=>{put(12);const e=proto.newEnemy(R.at-1.5,(R.from+R.to)/2,false,-1,'grunt',true);Object.assign(e,{t:1,hp:99,mhp:99,arm:0,sp:0,kx:22,kz:0});const was=proto.S.ko;run(40);return [e.mode,proto.S.ko-was]}'''), lambda v: v[0] == 2 and v[1] == 1)
    T('the lava is heard, not told', ev("()=>document.getElementById('pop').textContent.includes('pit')"), lambda v: v is False)
    T('through a pit you land on the platform below: no heart lost, rolling fast, and whoever stood there is thrown', ev('''()=>{const {S,M,E}=proto;let pit;for(let i=0;i<20&&!pit;i++){begin();pit=proto.WORLD.PITS.find(p=>p.below)}
      S.hp=5;S.safe=0;const [x,z]=pit.below,m=proto.D.rooms[proto.roomAt(x,z)],l=Math.hypot(m.cx-x,m.cz-z),e=proto.newEnemy(x-(m.cx-x)/l*3,z-(m.cz-z)/l*3,false,-1,'grunt',true);Object.assign(e,{t:1,sp:0});Object.assign(M,{x:(pit.x0+pit.x1)/2,z:(pit.z0+pit.z1)/2,y:pit.y,vx:0,vz:0,vy:0,air:true,fall:0});
      const from=proto.roomAt(M.x,M.z);let fast=0,frames=0;while(frames++<150&&(M.fall||M.air||frames<5))run(1);fast=Math.hypot(M.vx,M.vz);const at=proto.roomAt(M.x,M.z);proto.render();return [at-from,S.hp,fast>6,!!e.mode||e.dead||Math.hypot(e.kx,e.kz)>3,frames<150]}'''), lambda v: v == [1, 5, True, True, True])
    DROP='''const {S,M}=proto;let pit;for(let i=0;i<40&&!pit;i++){begin();pit=proto.WORLD.PITS.find(p=>p.below&&!proto.PILLARS.some(c=>c.rm===proto.roomAt(...p.below)))}Object.assign(M,{x:(pit.x0+pit.x1)/2,z:(pit.z0+pit.z1)/2,y:pit.y,vx:0,vz:0,vy:0,air:true,fall:0});run(3);let n=0;while(M.fall&&n++<60)run(1);const land=()=>{n=0;while(M.air&&n++<150)run(1);return Math.hypot(M.vx,M.vz)};'''
    T('a boost on the way down counts: you land going the way you flicked', ev('()=>{'+DROP+'proto.tank.full=1;const went=proto.boost(0,-1);const v=land();return [went,v>11,Math.min(M.vx,M.vz)/v>.5]}'), lambda v: v == [True, True, True])
    T('a new floor or a new run on the way down forgets the drop', ev('()=>{const out=[];for(const go of [()=>proto.descend(),begin]){'+DROP+'go();proto.E.length=0;out.push(land()<1)}return out}'), lambda v: v == [True, True])
    T('off a ledge you land on the platform below: no heart lost, still fast, and whoever stood there is thrown', ev('''()=>{begin();const {S,M}=proto,h=proto.D.halls[0],f=h.flat,mx=(h.x0+h.x1)/2,mz=(h.z0+h.z1)/2;S.hp=5;S.safe=0;const list=[];for(const by of [4,6,8,10])for(const side of [-2.5,2.5]){const [x,z]=f?[mx+by,mz+side]:[mx+side,mz+by];if(proto.nearPit(x,z,1))continue;const e=proto.newEnemy(x,z,false,-1,'grunt',true);Object.assign(e,{t:1,sp:0});list.push(e)}
      Object.assign(M,{x:f?mx-4:mx,z:f?mz:mz-4,vx:f?10:0,vz:f?0:10,vy:0,fall:0,air:false});M.y=proto.ground(M.x,M.z).h+.6;let low=0;for(let i=0;i<90;i++){run(1);low=Math.min(low,M.vy)}return [proto.roomAt(M.x,M.z),S.hp,low<-14,list.some(e=>e.mode||e.dead)]}'''), lambda v: v == [1, 5, True, True])
    T('along the foot of a ledge the small marbles stay down with you, and a boss never shoves you up it', ev('''()=>{begin();const {S,M,LV}=proto,h=proto.D.halls[0],f=h.flat,m=h.b,mx=(h.x0+h.x1)/2,mz=(h.z0+h.z1)/2,put=by=>f?[mx+by,mz]:[mx,mz+by],low=proto.ground(...put(3)).h;
      const stand=by=>{const [x,z]=put(by);Object.assign(M,{x,z,y:low+.6,vx:0,vz:0,vy:0,fall:0,air:false})};stand(1.7);LV.split=3;proto.applyUps();let high=0;for(let i=0;i<120;i++){S.safe=9;run(1);high=Math.max(high,...proto.minis.map(o=>o.y-low))}LV.split=0;proto.applyUps();
      let up=0;proto.E.length=0;const e=proto.newEnemy(...put(3.4),false,h.b.id,'grunt',true);Object.assign(e,{kind:'boss',m,s:3,t:1,hp:99,mhp:99});stand(1.7);S.safe=9;try{run(1)}catch(err){return String(err)}up=M.y-low;return [high<2,up<2]}'''), lambda v: v == [True, True])
    T('a chain takes two boosts, and then the rim it held falls with it', ev('''()=>{begin();const all=proto.WORLD.rims,i=all.findIndex(r=>r.chain!==undefined&&all.some(o=>o!==r&&o.chain===r.chain)&&proto.WORLD.chains.some((c,k)=>k!==r.chain&&c.rm===r.rm)),r=all[i],c=proto.WORLD.chains[r.chain],mid=(r.from+r.to)/2,out=[];
      const hit=boosted=>{const x=r.a==='x',by=r.at+r.in*3,q=Math.SQRT1_2,[wx,wz]=x?[-r.in,0]:[0,-r.in];Object.assign(proto.M,{x:x?by:mid,z:x?mid:by,vx:wx*12,vz:wz*12,vy:0,air:false,fall:0});proto.M.y=proto.ground(proto.M.x,proto.M.z).h+.6;if(boosted){proto.tank.full=1;proto.boost((wx-wz)*q,(-wx-wz)*q)}const fell=run(20);proto.render();out.push([fell,c.strength,all.filter(o=>o.chain===r.chain&&o.broken).length])};
      hit(false);hit(false);hit(true);hit(true);return out}'''), lambda v: v == [[False, 2, 0], [False, 2, 0], [False, 1, 0], [False, 0, 2]])
    T('the crowd above comes down after you, and the one below stays below', ev('''()=>{begin();const {S,M}=proto,h=proto.D.halls[0],f=h.flat,mx=(h.x0+h.x1)/2,mz=(h.z0+h.z1)/2,put=by=>f?[mx+by,mz]:[mx,mz+by],stand=by=>{const [x,z]=put(by);Object.assign(M,{x,z,vx:0,vz:0,vy:0,fall:0,air:false});M.y=proto.ground(x,z).h+.6};
      const go=(from,to)=>{proto.E.length=0;const [x,z]=put(from),e=proto.newEnemy(x,z,false,-1,'grunt',true);Object.assign(e,{t:1,hp:99,mhp:99});for(let i=0;i<240;i++){stand(to);S.safe=9;S.hp=5;proto.update(1/60)}return proto.roomAt(e.x,e.z)};return [go(-2,5),go(2,-5)]}'''), lambda v: v == [1, 1])
    # always the same room and steps: in this one a snake used to slide off past a corner
    T('nobody walks off a broken edge by itself', ev('''()=>{const P=proto,{S,M}=P;P.setMode('dungeon');P.seeded(17,()=>{P.begin();for(let i=0;i<30&&P.choice.open;i++)P.autoPick()});for(const id in P.LV)P.LV[id]=0;P.applyUps();P.E.length=0;
      const all=P.WORLD.rims,R=all.find(r=>r.a==='x'&&r.in<0&&!r.holds&&r.to-r.from>3),m=P.D.rooms.find(m=>m.id===R.rm),list=[];all.forEach((r,i)=>{if(r.rm===m.id)P.breakRim(i)});
      P.seeded(119,()=>{for(const kind of ['grunt','snake','caller','spider','knight'])for(let i=0;i<5;i++){const a=list.length*2.4,e=P.newEnemy(m.cx+Math.cos(a)*6,m.cz+Math.sin(a)*6,false,-1,kind,true);e.t=1;e.hp=e.mhp=1e6;list.push(e)}
        for(let k=0;k<720;k++){const a=k/60;Object.assign(M,{x:m.cx+Math.cos(a)*(m.hx-1.2),z:m.cz+Math.sin(a)*(m.hz-1.2),vx:0,vz:0,vy:0,fall:0});S.safe=9;S.hp=5;P.update(1/60)}});
      return list.filter(e=>e.mode===2).map(e=>e.kind)}'''), lambda v: v == [])
    ev("async()=>{for(let i=0;i<50&&!proto.assets.has('sprite.crags');i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,200))}")
    T('lava, embers and rocks lie under it, once their pictures have come', ev('()=>{proto.render();return [proto.sea.length,!!proto.rimArt]}'), lambda v: v == [3, True])
    T('ten floors down and back in the upper dungeon it still draws', ev('()=>{for(let i=0;i<10;i++){proto.descend();run(2);proto.render()}return proto.S.on}'), lambda v: v is True)
    T('the other parts of the dungeon have none of this', page(0)('()=>{proto.setMode("dungeon");proto.begin();proto.render();return [(proto.WORLD.rims||[]).length,proto.sea.length,!!proto.rimArt]}'), lambda v: v == [0, 0, False])
    T('without pictures it still works', page(1, 'window.__noArt=true;')('()=>{begin();put(5);flick();run(25);proto.render();return [!!R.broken,proto.sea.length]}'), lambda v: v == [True, 2])
    T('no errors', errs, lambda v: v == [])
    b.close()
    assert not bad, bad
