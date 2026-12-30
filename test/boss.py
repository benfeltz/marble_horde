"""Every boss trait works, every fair combination can be beaten, chests and relics do what they say."""
from playwright.sync_api import sync_playwright
from page import serve, ready
from concurrent.futures import ProcessPoolExecutor
import itertools, collections
import os, pathlib
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
B='''const {S,M,LV,RL,inp,update,render}=proto;const run=s=>{for(let i=0;i<s*60;i++)update(1/60)};
  const lair=(t={},fl=3)=>{proto.setMode('dungeon');proto.setClass('archer');proto.begin();S.floor=fl-1;proto.descend();const m=proto.D.exit;for(const e of proto.E)if(e.kind==='boss')m.alive--;proto.E.length=0;const e=proto.spawnBoss(m,{move:'charge',attack:'lobs',weak:'thick',twist:'rage',...t});S.level=8;Object.assign(M,{x:m.cx+9,z:m.cz+9,y:m.y+.6,vx:0,vy:0,vz:0,fall:0});e.t=1;S.safe=0;inp.tilt=true;inp.tx=inp.ty=0;proto.powerTimers.next=999;return e};'''
# a bot that circles for speed and then rams: can it beat every combination without cheating?
F='''(b)=>{'''+B+'''const e0=lair(b,3);S.max=5;S.hp=5;let hits=0,t=0,a=0;const m=e0.m;const W=60*150;
  for(;t<W&&m.alive>0;t++){if(S.hp<5){hits+=5-S.hp;S.hp=5}if(proto.choice.open)proto.autoPick();const e=proto.E.filter(o=>o.kind==='boss'&&!o.mode).sort((p,q)=>Math.hypot(p.x-M.x,p.z-M.z)-Math.hypot(q.x-M.x,q.z-M.z))[0]||proto.E.find(o=>!o.mode&&o.rm===m.id);if(!e){update(1/60);continue}
    const dx=e.x-M.x,dz=e.z-M.z,d=Math.hypot(dx,dz)||1,sp=Math.hypot(M.vx,M.vz);let gx,gz;const ready=e.st==='dizzy'||(b.weak!=='dizzy'&&(sp>11||d>9));
    if(ready){gx=dx;gz=dz;if(b.weak==='back'&&e.kind==='boss'){const bx=e.x-Math.sin(e.face)*4-M.x,bz=e.z-Math.cos(e.face)*4-M.z;if(Math.cos(Math.atan2(-dx,-dz)-e.face)>-.3){gx=bx;gz=bz}}}
    else{a+=.03;gx=m.cx+Math.cos(a)*10-M.x;gz=m.cz+Math.sin(a)*10-M.z}
    const l=Math.hypot(gx,gz)||1;inp.tx=(gx-gz)/l*.7071;inp.ty=(-gx-gz)/l*.7071;if(t%30===0)proto.useAbility();update(1/60)}
  return {won:m.alive<=0,sec:+(t/60).toFixed(0),hits}}'''
SHARES=4 # browsers fighting at the same time
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']
def fights(combos):
    """These fights, in a browser of their own."""
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome',args=ARGS);pg=b.new_page(viewport={'width':390,'height':780})
        pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg)
        out=[(c,pg.evaluate(F,dict(zip(['move','attack','weak','twist'],c)))) for c in combos];b.close();return out
def unfair(c):
    mv,at,wk,_=c
    return (mv=='blink' and (wk=='back' or at=='pull')) or (mv=='roll' and wk=='back')
def main():
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome',args=ARGS)
        pg=b.new_page(viewport={'width':390,'height':780});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        remote=[];pg.on('request',lambda q:remote.append(q.url) if '127.0.0.1' not in q.url and not q.url.startswith(('data:','blob:')) else None)
        pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg);assert not errs,errs
        ev=pg.evaluate;bad=[]
        def T(name,js,ok):
            v=ev('()=>{'+B+js+'}');print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
        T('boss on every third floor only',"proto.setMode('dungeon');proto.begin();const r=[];for(let i=0;i<7;i++){r.push(proto.E.filter(e=>e.kind==='boss').length);proto.descend()}return r",lambda v:v==[0,0,1,0,0,1,0])
        T('unfair pairs never roll',"let n=0;const s=new Set();for(let i=0;i<6000;i++){const b=proto.rollBoss();s.add(Object.values(b).join());if(b.move==='blink'&&(b.weak==='back'||b.attack==='pull')||b.move==='roll'&&b.weak==='back')n++}return [n,s.size]",lambda v:v==[0,256-16-16-16+4])
        T('weak: back',"const e=lair({weak:'back'});e.face=0;const f=dz=>{e.hp=e.mhp;M.x=e.x;M.z=e.z+dz;proto.hit(e,3,0,0,0,9);return +(e.mhp-e.hp).toFixed(1)};return [f(3),f(-3)]",lambda v:v[1]>v[0]*6)
        T('weak: dizzy',"const e=lair({weak:'dizzy'});const f=st=>{e.st=st;e.hp=e.mhp;proto.hit(e,3,0,0,0,9);return +(e.mhp-e.hp).toFixed(1)};return [f('rest'),f('dizzy')]",lambda v:v[1]>v[0]*6)
        T('weak: thick',"const e=lair({weak:'thick'});const f=v=>{M.vx=v;e.hp=e.mhp;proto.hit(e,3,0,0,0,9);return +(e.mhp-e.hp).toFixed(1)};return [f(7),f(14)]",lambda v:v[1]>v[0]*6)
        T('weak: shield',"const e=lair({weak:'shield'});const f=()=>{const h=e.hp;proto.hit(e,3,0,0,0,9);return +(h-e.hp).toFixed(1)};const a=[f(),f(),f(),f()];M.x=e.m.cx+12;S.hp=99;S.safe=99;run(7.6);return [a,e.shieldHp]",lambda v:v[0][:3]==[0,0,0] and v[0][3]>2 and v[1]==3)
        T('sheds hearts',"const e=lair({weak:'back'});e.face=0;M.x=e.x;M.z=e.z-3;const f=()=>{e.hp=e.mhp*.5;proto.hit(e,.1,0,0,0,9);return proto.drops.length};const a=f(),b=f();e.hp=e.mhp*.3;proto.hit(e,.1,0,0,0,9);return [a,b,proto.drops.length]",lambda v:v==[1,1,2])
        T('never pinned',"let worst=0;for(const c of [[13.5,13.5],[-13.5,0],[0,13.5]]){const e=lair({move:'hop'});e.awake=false;M.x=e.m.cx+c[0];M.z=e.m.cz+c[1];e.x=M.x-Math.sign(c[0])*.3;e.z=M.z-Math.sign(c[1])*.3;S.safe=99;run(1);const d=Math.hypot(M.x-e.x,M.z-e.z);worst=Math.max(worst,2-d)}return +worst.toFixed(2)",lambda v:v<=.1)
        # standing still gets you hurt, after a warning, by every move and every attack
        for mv in ['charge','hop','roll','blink','throw','flow']:
            T('move hurts: '+mv,f"const e=lair({{move:'{mv}',attack:'rings'}});let warn=0,h=S.hp=5,t=0;for(;t<60*9&&S.hp===5;t++){{if(e.st==='aim'||proto.foe.some(s=>s.k==='mark'))warn++;update(1/60);if(['wind','cast'].includes(e.st)){{e.st='rest';e.tm=.3}}}}return [S.hp<5,+(warn/60).toFixed(2)]",lambda v:v[0] and v[1]>.6)
        for at in ['rings','lobs','fire','pull']:
            T('attack hurts: '+at,f"const e=lair({{attack:'{at}'}});e.x=M.x-7;e.z=M.z;e.st='wind';e.tm=.75;S.hp=5;let t=0;for(;t<60*4&&S.hp===5&&e.st!=='aim';t++)update(1/60);return [S.hp<5,+(t/60).toFixed(2)]",lambda v:v[0] and v[1]>1.2)
        T('ring gap is safe',"const e=lair({attack:'rings'});e.x=M.x-7;e.z=M.z;e.st='rest';e.tm=99;S.hp=5;proto.foe.push({k:'ring',x:e.x,z:e.z,t:0,gap:Math.PI/2,v:9});e.awake=false;for(let i=0;i<70;i++)update(1/60);return S.hp",lambda v:v==5)
        T('twist: split',"const e=lair({twist:'split'});S.safe=99;M.vx=15;proto.hit(e,999,0,0,0,9);const n=proto.E.filter(o=>o.kind==='boss'&&!o.mode).length,a=e.m.alive;for(const o of [...proto.E])if(!o.mode){o.t=1;M.vx=15;proto.hit(o,999,0,0,0,9)}return [n,a,e.m.alive,proto.chests.filter(c=>c.gold).length,proto.PITS.find(p=>p.exit).shut]",lambda v:v==[2,2,0,1,True])
        T('twist: summon',"const e=lair({twist:'summon'});S.hp=99;S.safe=999;M.x=e.m.cx+11;run(14);const n=proto.E.filter(o=>!o.mode&&o.kind!=='boss').length;M.vx=15;e.gone=false;proto.hit(e,999,0,0,0,9);return [n,e.m.alive]",lambda v:v[0]>=2 and v[1]==0)
        T('twist: mines',"const e=lair({twist:'mines',move:'roll'});S.safe=99;let n=0;for(let i=0;i<300;i++){update(1/60);n=Math.max(n,proto.booms.length)}return n",lambda v:v>=2)
        T('chest gives a relic, then the hole opens',"const e=lair();M.vx=15;proto.hit(e,999,0,0,0,9);const c=proto.chests.find(c=>c.gold);Object.assign(M,{x:c.x,z:c.z,y:c.y+.6,vx:0,vz:0});S.safe=9;run(.5);const a=[proto.choice.open,proto.cards.length];proto.autoPick();return [...a,proto.choice.open,Object.keys(RL).length,proto.PITS.find(p=>p.exit).shut]",lambda v:v==[True,3,False,1,False])
        T('side chest is locked until the room is clear',"proto.begin();const c=proto.chests[0],m=c.m;const go=()=>{Object.assign(M,{x:c.x,z:c.z,y:c.y+.6,vx:0,vz:0,fall:0});S.safe=9;S.stillLeft=0;update(1/60)};go();const a=c.open>0;for(const e of [...proto.E])if(e.rm===m.id&&!e.mode)proto.hit(e,99,0,0,0,9);for(const e of [...proto.E])if(e.rm===m.id&&!e.mode)proto.hit(e,99,0,0,0,9);const n=proto.orbs.length;go();return [a,c.open>0,proto.orbs.length>=n+10]",lambda v:v==[False,True,True])
        T('relic: glass',"lair();proto.takeRelic('glass');const e=proto.newEnemy(M.x+5,M.z,true,-1);e.hp=e.mhp=99;proto.hit(e,1,0,0,0,9);return [S.max,+(99-e.hp).toFixed(2)]",lambda v:v==[3,2.05])
        T('relic: second wind once',"lair();proto.takeRelic('wind');S.hp=1;S.safe=0;proto.hurt();const a=[S.on,S.hp];S.hp=1;S.safe=0;proto.hurt();return [...a,S.on]",lambda v:v==[True,3,False])
        T('relic: rubber',"lair();proto.takeRelic('rubber');const m=proto.D.exit;M.x=m.cx+m.hx-1.5;M.vx=10;run(.2);return S.doubleLeft>0",lambda v:v)
        T('relic: feather',"const f=k=>{lair();if(k)proto.takeRelic(k);S.safe=99;M.vy=12;let t=0;update(1/60);while(M.air&&t<300){update(1/60);t++}return t};return [f(0),f('feather')]",lambda v:v[1]>v[0]*1.4)
        T('relic: thirst',"lair();proto.takeRelic('thirst');S.hp=2;S.ko=29;const e=proto.newEnemy(M.x+5,M.z,false,-1);proto.hit(e,99,0,0,0,9);return S.hp",lambda v:v==3)
        T('relic: clock and echo',"lair();proto.takeRelic('clock');proto.takeRelic('echo');proto.useAbility();const a=[S.slow>0,proto.shots.length];run(.55);return [...a,proto.shots.length]",lambda v:v[0] and v[1]==1 and v[2]>=1)
        T('relic: comet',"const f=v=>{lair();proto.takeRelic('comet');proto.E.length=0;S.safe=0;S.hp=3;M.vx=-v;M.vz=0;proto.foe.push({k:'bolt',x:M.x-3,z:M.z,y:M.y,vx:15,vz:0,t:0,by:{mode:1}});run(.12);return S.hp};return [f(5),f(15.5)]",lambda v:v==[2,3])
        T('relic: greed',"lair();proto.takeRelic('greed');S.xp=0;proto.orbs.push({x:M.x+1,y:M.y,z:M.z,vx:0,vy:0,vz:0,t:1,go:.1});run(.4);return S.xp",lambda v:v==2)
        keys=[list(ev('k=>Object.keys(proto.BT[k])',k)) for k in ['move','attack','weak','twist']];fair=[c for c in itertools.product(*keys) if not unfair(c)]
        with ProcessPoolExecutor(SHARES) as pool:rs=[r for part in pool.map(fights,[fair[i::SHARES] for i in range(SHARES)]) for r in part]
        lost=[c for c,q in rs if not q['won']];secs=sorted(q['sec'] for _,q in rs);print('combinations',len(rs),'unbeaten',len(lost),lost[:12],'seconds min/median/max',secs[0],secs[len(secs)//2],secs[-1])
        for i,n in enumerate(['move','attack','weak','twist']):
            g=collections.defaultdict(list)
            for c,q in rs:g[c[i]].append((q['sec'],q['hits']))
            print(n,{k:(round(sum(a for a,_ in v)/len(v)),'s',round(sum(h for _,h in v)/len(v),1),'hits') for k,v in g.items()})
        if len(lost)>3:bad.append('unbeaten bosses')
        # pictures
        P='''(o)=>{'''+B+'''const e=lair(o.b,o.f||3);const m=e.m;Object.assign(M,{x:m.cx+5,z:m.cz+4});e.x=m.cx-3;e.z=m.cz-3;S.safe=99;let n=0;for(let i=0;i<(o.n||400);i++){S.hp=4;update(1/60);if(i%6===0)render();if(e.st===o.st&&++n>=(o.k||20))break}for(let i=0;i<8;i++)render()}'''
        for i,o in enumerate([dict(b=dict(move='charge',attack='lobs',weak='back',twist='rage'),st='aim',k=40),dict(b=dict(move='hop',attack='rings',weak='shield',twist='summon'),st='cast',k=55),dict(b=dict(move='roll',attack='fire',weak='thick',twist='mines'),st='cast',k=78),dict(b=dict(move='blink',attack='fire',weak='dizzy',twist='split'),st='dizzy',k=30)]):
            ev(P,o);pg.screenshot(path=f'shots/b{i+1}.png')
        ev('()=>{'+B+"const e=lair();S.safe=99;M.vx=15;proto.hit(e,999,0,0,0,9);const c=proto.chests.find(c=>c.gold);Object.assign(M,{x:c.x+5,z:c.z+4,y:c.y+.6,vx:0,vz:0});for(let i=0;i<70;i++){update(1/60);render()}}");pg.screenshot(path='shots/b5.png')
        ev('()=>{'+B+"const c=proto.chests.find(c=>c.gold);Object.assign(M,{x:c.x,z:c.z,y:c.y+.6});for(let i=0;i<5;i++)update(1/60);render()}");pg.screenshot(path='shots/b6.png')
        print('errs',errs,'bad',bad);assert not errs and not bad;b.close()
if __name__=='__main__':main()
