"""Every sound loads, music follows the game and loops without a click, and the switches work."""
from playwright.sync_api import sync_playwright
from page import serve, ready
import glob, json, os, pathlib, re
os.chdir(pathlib.Path(__file__).parent.parent); os.makedirs('shots',exist_ok=True)
man=json.load(open('assets/manifest.json'));html=''.join(open(f).read() for f in sorted(glob.glob('src/**/*.js',recursive=True)))
used={'sfx.'+k for a in re.findall(r"sfx\(('\w+')|const name = e\.big ([^;]+);|SOUND_OF = Object\.freeze\(\{([^}]+)\}",html) for k in re.findall(r"'(\w+)'",''.join(a))}|set(re.findall(r"'(music\.\w+)'",html))
have={k for k in man['assets'] if k.startswith(('sfx.','music.'))};print('used',len(used),'have',len(have));assert used==have,used^have
assert all(k in man['groups']['core'] for k in have if k.startswith('sfx.'))
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--mute-audio'])
    pg=b.new_page(viewport={'width':390,'height':780});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if '[sound]' in m.text or '[assets]' in m.text else None)
    pg.add_init_script("window.__manual=true;localStorage.setItem('marble-tune','{\"upper\":0,\"mines\":0,\"dark\":0,\"depths\":0}')");pg.goto(serve()+'?debug');ready(pg);ev=pg.evaluate
    now=lambda id:(ev('()=>proto.render()'),pg.wait_for_function('id=>{proto.render();return (proto.snd.now?.id.replace(/\\d$/,"")??null)===id}',arg=id,timeout=8000))
    assert ev('()=>proto.snd.ac===null'),'silent until the first tap'
    pg.click('#mArena');pg.click('#mDungeon');now('music.menu');print('menu music after a tap');pg.screenshot(path='shots/sound.png')
    # the file must sound the same just after the loop ends as it does where the loop starts, or you'd hear a click
    for k in sorted(have):
        r=ev('''async k=>{const {snd,assets}=proto;await assets.load(k);const d=await snd.ac.decodeAudioData(assets.sound(k).slice(0)),c=d.getChannelData(0),sr=d.sampleRate,L=assets.manifest.assets[k].loop;let peak=0;for(const v of c)peak=Math.max(peak,Math.abs(v));
          const out={dur:+d.duration.toFixed(2),peak:+peak.toFixed(2)};if(L){const a=Math.round(.1*sr),b=Math.round((.1+L)*sr);let x=0,y=0,z=0;for(let i=-2000;i<9000;i++){x+=c[a+i]*c[b+i];y+=c[a+i]**2;z+=c[b+i]**2}out.seam=+(x/Math.sqrt(y*z)).toFixed(3);out.room=d.duration>.1+L}return out}''',k)
        print(k,r);assert r['peak']>.2 and (k.startswith('sfx.') and r['dur']<3 or r.get('seam',0)>.95 and r['room']),(k,r)
    pg.click('#play');now('music.crystal')
    for f,t in [(4,'forge'),(7,'ruins'),(10,'crystal')]:
        ev('f=>{proto.S.floor=f-1;proto.descend()}',f);now('music.'+t)
    ev('()=>{proto.S.floor=2;proto.descend();const e=proto.E.find(e=>e.kind==="boss");e.seen=true;proto.S.boss=e}');now('music.boss');ev('()=>{proto.S.boss=null}');now('music.crystal');print('music follows floor and boss')
    for part,track in (('upper','dungeon'),('mines','mines'),('dark','sewers'),('depths','depths')):
        ev('''part=>{for(const k of ['upper','mines','dark','depths'])proto.T[k]=+(k===part);proto.setMode('dungeon');proto.begin();for(let i=0;i<99&&proto.choice.open;i++)proto.autoPick()}''',part);now('music.'+track)
        if part=='mines':ev('()=>{proto.S.floor=3;proto.bonus()}');now('music.mines')
    want=lambda f:ev('f=>{proto.S.floor=f-1;proto.descend();proto.render();return proto.snd.want}',f);takes=[want(f) for f in (10,11,12)];print('floor by floor',takes);assert takes[0]!=takes[1]!=takes[2] and set(takes)=={'music.depths','music.depths2'},takes
    ev("()=>{proto.setMode('duel');proto.begin()}");now('music.duel');ev("()=>{for(const k of ['upper','mines','dark','depths'])proto.T[k]=0;proto.setMode('dungeon');proto.begin()}");now('music.crystal');print('every part and the duel have their own')
    ev("()=>{proto.setMode('daily');proto.begin()}");now('music.boss');ev("()=>{proto.setMode('mine');proto.begin()}");now('music.mines');ev("()=>{proto.setMode('dungeon');proto.begin()}");now('music.crystal');print('the daily keeps the boss music, and a test room has some')
    ev('()=>{proto.choice.open=true;proto.render()}');assert ev('()=>proto.snd.low');ev('()=>{proto.choice.open=false;proto.render()}');assert not ev('()=>proto.snd.low')
    n=ev('()=>{for(let i=0;i<200;i++)for(const k of ["hit","bones","big","boom","orb"])proto.snd.play("sfx."+k);return proto.snd.live.size}');print('voices in a pile-up',n);assert 3<=n<=14
    assert ev('()=>{const s=proto.snd,n=()=>s.live.size;s.last.clear();while(n()<14){s.last.clear();s.play("sfx.roar")}const a=n();s.play("sfx.hatch");return n()-a}')==1,'the hatch is heard even over a crowd'
    d=ev('''()=>{const {snd,S}=proto,r=[],hear=f=>{snd.last.clear();for(const n of [...snd.live])n.stop();snd.live.clear();f();return ['hatch','hatchshut','gate','clear'].filter(k=>snd.last.has('sfx.'+k)).join()};S.floor=0;proto.descend();const D=proto.D,m=D.rooms[1],keep=D.door;
      D.door=null;r.push(hear(()=>proto.roomCleared(m)));D.door={id:m.id,x:0,z:0,y:0};r.push(hear(()=>proto.roomCleared(m)));D.door=keep;r.push(hear(()=>proto.roomCleared(D.exit)));
      proto.enterDen();r.push(hear(()=>proto.denHole(true)),hear(()=>proto.denHole(false)));proto.begin();return r}''');print('hatch and arena door',d);assert d==['clear','gate','hatch','hatch','hatchshut'],d
    pg.click('#tuneBtn');pg.click('#tune [data-snd=music]');now(None);assert not ev('()=>JSON.parse(localStorage.getItem("marble-save")).music')
    pg.click('#tune [data-snd=fx]');pg.wait_for_function('()=>proto.snd.live.size===0',timeout=5000);assert ev('()=>proto.snd.play("sfx.hit")');assert ev('()=>proto.snd.live.size')==0
    pg.reload();ready(pg);assert ev('()=>[...document.querySelectorAll("#snds button")].map(b=>b.ariaPressed)')==['false','false'],'switches are remembered'
    pg.click('#snds [data-snd=music]');now('music.menu');print('switches work and are remembered')
    pg.click('#play');now('music.crystal');ev('()=>{proto.S.hp=0;proto.over()}');now(None);ev('()=>{proto.S.dead=false}');now('music.menu')
    print('errors',errs);assert not errs
    # the iPhone app answers requests for media with status 0, which is not `ok`
    pg=b.new_page();pg.add_init_script('window.__manual=true;const f=fetch;window.fetch=async(u,o)=>{const r=await f(u,o);return /m4a/.test(u)?{ok:false,status:0,arrayBuffer:()=>r.arrayBuffer()}:r}');pg.goto(serve()+'?debug');ready(pg)
    bad=pg.evaluate('()=>proto.assets.problems');print('as served in the app',bad);assert not bad
    b.close()
