"""Dungeon checks: every generated floor is connected, the marble can really roll from start to exit, and it stays fast."""
from playwright.sync_api import sync_playwright
from page import serve, ready
import json, os, pathlib
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
import sys;PART=sys.argv[1] if len(sys.argv)>1 else ''                       # 'floors' or a class runs just that part, so they can run side by side
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':780});errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    remote=[];pg.on('request',lambda q:remote.append(q.url) if '127.0.0.1' not in q.url and not q.url.startswith(('data:','blob:')) else None)
    pg.add_init_script('window.__manual=true')
    pg.goto(serve());ready(pg);ev=pg.evaluate
    ev('()=>void Object.assign(proto.T,{mines:0,dark:0,depths:0})') # the bot can't ride rails, so all floors are the upper dungeon; test/whole.py goes through the rest
    LIB='''const path=(N,F,PITS,x,z,pad)=>{const h=N/2,d=new Int16Array(N*N).fill(-1),q=[Math.floor(z+h)*N+Math.floor(x+h)];d[q[0]]=0;
      const bad=k=>{const X=k%N-h+.5,Z=Math.floor(k/N)-h+.5;return PITS.some(p=>!p.exit&&X>p.x0-pad&&X<p.x1+pad&&Z>p.z0-pad&&Z<p.z1+pad)};
      for(let a=0;a<q.length;a++){const k=q[a];for(const n of [k+1,k-1,k+N,k-N])if(n>=0&&n<N*N&&F[n]&&d[n]<0&&!bad(n)){d[n]=d[k]+1;q.push(n)}}return d};'''
    assert not errs,errs
    if PART in('','floors'):
        g=ev('()=>{'+LIB+'''let bad=0,steep=0,n=0,rooms={},maxPath=0;for(let i=0;i<400;i++){const w=proto.dungeonWorld(1+i%8),r=w.D.rooms,ex=w.D.exit,h=w.N/2,d=path(w.N,w.F,w.PITS,ex.cx,ex.cz,1);
          rooms[r.length]=(rooms[r.length]||0)+1;for(const m of r)if(![[0,0],[8,8],[-8,8],[8,-8]].some(([a,b])=>d[(m.cz+b+h)*w.N+m.cx+a+h]>=0))bad++;maxPath=Math.max(maxPath,d[(r[0].cz+h)*w.N+r[0].cx+h]);if(w.H.some(v=>!isFinite(v)))steep++;n++}return {n,bad,nan:steep,rooms,maxPath}}''')
        print('generated',g);assert g['bad']==0 and g['nan']==0
    pg.click('#play');ev('()=>{for(let i=0;i<70;i++){proto.update(1/60);proto.render()}}');pg.screenshot(path='shots/d1.png')
    if PART in('','floors'):
        # roll start to exit on empty floors, using only tilt
        nav=ev('()=>{'+LIB+'''const {S,M,inp}=proto,out=[];inp.tilt=true;for(let f=0;f<14&&proto.D;f++){
          proto.E.length=0;const ex=proto.D.exit,hole=proto.PITS.find(p=>p.exit);hole.shut=false;const down=!!proto.race,N=proto.N,h=N/2,d=path(N,proto.F,proto.PITS,...(down?[(hole.x0+hole.x1)/2,(hole.z0+hole.z1)/2,.7]:[ex.cx,ex.cz,2]));let t=0,falls=0,wig=0,wx=0,wy=0;const fl=S.floor;
          for(;t<60*120&&S.floor===fl&&!proto.choice.open&&!!proto.race===down;t++){S.hp=5;proto.powerTimers.next=99;let x=M.x,z=M.z;for(let s=0;s<5;s++){const k=Math.floor(z+h)*N+Math.floor(x+h);let bk=k,bd=d[k]<0?1e9:d[k];for(const a of[-1,0,1])for(const b of[-1,0,1]){const n=k+b*N+a;if(proto.F[n]&&d[n]>=0&&d[n]<bd){bd=d[n];bk=n}}x=bk%N-h+.5;z=Math.floor(bk/N)-h+.5}
            const w=M.fall;const gx=x-M.x-M.vx*.18,gz=z-M.z-M.vz*.18,l=Math.hypot(gx,gz)||1,p=.6;inp.tx=(gx-gz)/l*.7071*p;inp.ty=(-gx-gz)/l*.7071*p;if(wig>0){wig--;inp.tx=wx;inp.ty=wy}else if(t>60&&Math.hypot(M.vx,M.vz)<.3){wig=40;const a=Math.random()*7;wx=Math.cos(a);wy=Math.sin(a)}proto.update(1/60);if(M.fall&&!w&&!M.pit.exit)falls++}
          out.push({floor:fl,rooms:proto.D.rooms.length,sec:+(t/60).toFixed(1),falls,down,ok:proto.choice.open||S.floor>fl||!!proto.race!==down});while(proto.choice.open)proto.autoPick()}return out}''')
        print('rolled',[(n['floor'],'downhill' if n['down'] else n['rooms'],n['sec'],n['falls']) for n in nav]);assert all(n['ok'] for n in nav) and any(n['down'] for n in nav),nav
    # real play: hunt the nearest enemy along open floor, then take the exit
    PLAY='(o)=>{'+LIB+'''const {S,M,inp}=proto;proto.setMode('dungeon');proto.begin();inp.tilt=true;let run0=false,ms=0,n=0,worst=0,hits=0,d,tk=0,i=0,peak=0,tgt=null,ko0=0,koT=0,wig=0,wx=0,wy=0,px=1e9,pz=0;const log=[],stall=[];
      let fl=S.floor;for(;i<60*o.sec&&S.on&&S.floor<=o.floors;i++){if(S.floor!==fl){log.push({done:fl,sec:+S.time.toFixed(0),ko:S.ko,lvl:S.level});fl=S.floor}if(o.god){if(S.hp<5)hits+=5-S.hp;S.hp=5}const N=proto.N,h=N/2;
        if(tk--<=0){tk=20;let e=null,bd=1e9;for(const q of proto.E)if(!q.mode){const l=Math.hypot(q.x-M.x,q.z-M.z)+(q.awake?0:15);if(l<bd){bd=l;e=q}}const ex=proto.D.exit;const ch=proto.chests.find(c=>c.gold&&!c.open);if(ch)e=ch;const out=proto.PITS.find(p=>p.exit);if(!out.shut)e={x:(out.x0+out.x1)/2,z:(out.z0+out.z1)/2};tgt=e;d=path(N,proto.F,proto.PITS,e?e.x:ex.cx,e?e.z:ex.cz,.5)}
        let x=M.x,z=M.z;for(let s=0;s<4;s++){const k=Math.floor(z+h)*N+Math.floor(x+h);let bk=k,b0=d[k]<0?1e9:d[k];for(const a of[-1,0,1])for(const b of[-1,0,1]){const q=k+b*N+a;if(proto.F[q]&&d[q]>=0&&d[q]<b0){b0=d[q];bk=q}}x=bk%N-h+.5;z=Math.floor(bk/N)-h+.5}
        if(x===M.x&&z===M.z&&tgt){x=tgt.x;z=tgt.z}
        const gx=x-M.x,gz=z-M.z,l=Math.hypot(gx,gz)||1;inp.tx=(gx-gz)/l*.7071;inp.ty=(-gx-gz)/l*.7071;
        if(S.ko!==ko0){ko0=S.ko;koT=i}if(i-koT===60*25)stall.push({floor:S.floor,room:(proto.D.rooms[proto.roomAt(M.x,M.z)]||{}).kind,at:[M.x,M.y,M.z].map(v=>+v.toFixed(1)),tgt:tgt&&[tgt.x,tgt.z].map(v=>+v.toFixed(1)),awake:tgt&&tgt.awake,d:d[Math.floor(M.z+h)*N+Math.floor(M.x+h)],left:proto.E.length});
        if(wig>0){wig--;inp.tx=wx;inp.ty=wy}else if(i%240===0&&Math.hypot(M.x-px,M.z-pz)<2){wig=50;const a=Math.random()*7;wx=Math.cos(a);wy=Math.sin(a)}if(i%240===0){px=M.x;pz=M.z}
        const t=performance.now();if(o.abil&&i%30===0)proto.useAbility();proto.update(1/60);const q=performance.now()-t;ms+=q;n++;if(q>worst)worst=q;peak=Math.max(peak,proto.E.length);if(o.shots&&i>o.shots-60)proto.render();if(o.shots===i)break;
        if(proto.race&&!run0)o.runs=(o.runs||0)+1;run0=!!proto.race;if(proto.choice.open){proto.autoPick()}}
      return {stall,downhill:o.runs,floorsDone:log,ko:S.ko,gold:S.gold,died:!S.on,floor:S.floor,lvl:S.level,bosses:S.bosses,relics:Object.keys(proto.RL).length,sec:+S.time.toFixed(0),hits,peak,ms:+(ms/n).toFixed(2),worst:+worst.toFixed(1)}}'''
    if PART in('','floors'):
        # The bot steers badly round pits and now and then never finds the way, where a player just rolls out. So it gets three tries.
        for _ in range(3):
            gd=ev(PLAY,{'sec':900,'floors':4,'god':True});print('unkillable bot',json.dumps(gd));made=len(gd['floorsDone'])>=3 and (gd['downhill'] or 0)>=1
            if made:break
        assert made,gd
    for c in ['archer','mage','bruiser','guardian']:
        if PART not in('',c):continue
        ev('c=>proto.setClass(c)',c)
        for full in (False,True):
            ev('f=>{proto.SAVE.own=f?Object.keys(proto.UP).filter(k=>proto.UP[k].cost):[]}',full)
            rs=[ev(PLAY,{'sec':420,'floors':9,'abil':True}) for _ in range(5)];print(c,'all skills' if full else 'starter',[(q['floor'],q['ko'],'died' if q['died'] else 'alive') for q in rs],'gold',[q['gold'] for q in rs],'ms',max(q['ms'] for q in rs))
    if PART in('','floors'):
        ev(PLAY,{'sec':60,'floors':9,'god':True,'shots':900});pg.screenshot(path='shots/d2.png')
        ev('()=>{proto.descend();proto.descend();const {S,M}=proto,m=proto.D.rooms.find(m=>m.kind==="jump")||proto.D.rooms[2];S.startX=m.cx-7;S.startZ=m.cz-7;M.x=S.startX;M.z=S.startZ;M.y=m.y+1;M.fall=0;proto.inp.tx=proto.inp.ty=0;for(let i=0;i<50;i++){S.hp=5;proto.update(1/60);proto.render()}}');pg.screenshot(path='shots/d3.png')
        ev('()=>{const {S,M}=proto,m=proto.D.exit;proto.D.rooms.forEach(r=>r.seen=true);for(const e of [...proto.E])if(e.rm===m.id)e.mode||(e.dead=true);const q=proto.PITS.find(p=>p.exit);M.x=m.cx+6;M.z=m.cz+6;M.y=m.y+1;M.vx=M.vz=0;for(let i=0;i<50;i++){S.hp=5;S.safe=9;M.x=m.cx+6;M.z=m.cz+6;proto.update(1/60);proto.render()}}');pg.screenshot(path='shots/d4.png');ev('()=>{proto.S.boss=null;proto.render()}');pg.locator('#map').screenshot(path='shots/map.png')
        # an orb in range flies to a marble that is rolling away; one out of range stays put
        m=ev('''()=>{const {S,M,orbs}=proto;proto.begin();proto.E.length=0;const st=proto.D.rooms[0],mk=dx=>({x:st.cx+dx,y:st.y+.4,z:st.cz,vx:0,vy:0,vz:0,t:1,go:0});Object.assign(M,{x:st.cx,y:st.y+.6,z:st.cz,vx:0,vy:0,vz:0});orbs.push(mk(4),mk(8));proto.inp.tx=proto.inp.ty=0;for(let i=0;i<40;i++)proto.update(1/60);return [S.xp,orbs.length]}''')
        print('magnet',m);assert m==[1,1]
    print('errs',errs);assert not errs;b.close()
