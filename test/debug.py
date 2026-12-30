"""The debug tools: Tune, which says what a run is made of, and in it free gold and wiping what is saved. Players never see them. Also the duel, until it has a suite of its own in ci.yml."""
import json,subprocess,sys
from playwright.sync_api import sync_playwright
from page import serve,ready,ROOT
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
SV="JSON.parse(localStorage.getItem('marble-save'))"
# stands in for the iPhone's own copy of the save, which outlives a reload
APP="""window.__manual=true;const K='test-prefs',all=()=>JSON.parse(sessionStorage.getItem(K)||'{}'),put=o=>sessionStorage.setItem(K,JSON.stringify(o));
window.Capacitor={isNativePlatform:()=>true,Plugins:{Preferences:{set:async({key,value})=>put({...all(),[key]:value}),get:async({key})=>({value:all()[key]??null}),remove:async({key})=>{await new Promise(r=>setTimeout(r,60));const o=all();delete o[key];put(o)}}}}"""
T('the pack check copes with a debug build',subprocess.run(['node','scripts/check-packs.mjs','--debug'],cwd=ROOT,capture_output=True).returncode,lambda v:v==0)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve()
    pg=b.new_page(viewport={'width':430,'height':932});pg.add_init_script('window.__manual=true');pg.goto(url);ready(pg)
    T('players never see them',pg.is_visible('#dbg') or pg.is_visible('#mLab'),lambda v:v is False);pg.close()
    for n,w,h in(('iphone',430,932),('small',375,667),('duo-cover',466,678),('duo-open',669,951),('duo-sideways',951,669)):
        pg=b.new_page(viewport={'width':w,'height':h});pg.add_init_script('window.__manual=true');pg.goto(url+'?debug');ready(pg);pg.wait_for_timeout(250);pg.screenshot(path=f'shots/debug-{n}.png')
        SEEN="q=>[...document.querySelectorAll(q)].map(e=>e.getBoundingClientRect()).filter((r,i,all)=>r.top===all[0].top&&r.width>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight).length"
        T(n+': Tune is on the opening page, and gold and wiping are not',[pg.evaluate(SEEN,'#dbg button'),pg.is_visible('#moreGold') or pg.is_visible('#wipe')],lambda v:v==[1,False])
        pg.click('#tuneGo');pg.locator('#wipe').scroll_into_view_if_needed();pg.screenshot(path=f'shots/tools-{n}.png')
        T(n+': they are at the bottom of Tune, side by side',pg.evaluate(SEEN,'#moreGold,#wipe'),lambda v:v==2);pg.close()
    pg=b.new_page(viewport={'width':430,'height':932});er=[];pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script(APP);pg.goto(url+'?debug');ready(pg);ev=pg.evaluate
    pg.click('#tuneGo');pg.click('#moreGold');pg.click('#moreGold')
    T('two taps, 2,000 gold, saved and shown',ev(f"()=>[proto.SAVE.gold,{SV}.gold,document.getElementById('purseN').textContent,document.getElementById('tuneGold').textContent]"),lambda v:v==[2000,2000,'2,000','2,000 gold']);pg.click('#tuneX')
    ev("()=>{localStorage.setItem('marble-tune','{}');proto.gain(5)}") # leaves a save waiting to happen
    # what a run is made of is set in Tune, and players' runs don't look at it
    TUNED=lambda **k:"window.__manual=true;if(!localStorage.getItem('marble-tune'))localStorage.setItem('marble-tune','%s')"%json.dumps(k)
    AT="()=>{const P=proto;P.setMode('dungeon');P.begin();for(let i=0;i<30;i++)P.update(1/60);P.render();return [P.S.floor,P.S.level,Object.keys(P.RL).length,P.S.on]}"
    for q,want in (('?debug',[7,13,2,True]),('',[1,1,0,True])):
        p2=b.new_page();p2.on('pageerror',lambda e:er.append(str(e)));p2.add_init_script(TUNED(floor=7));p2.goto(url+q);ready(p2);T(f'{q or "a player"} starts where it should',p2.evaluate(AT),lambda v:v==want);p2.close()
    # only mines: every floor is one. Its bridge carries you over (the longest takes 123 frames), and standing still over the gap costs one heart
    m=b.new_page();m.errs=[];m.on('pageerror',lambda e:m.errs.append(str(e)));m.add_init_script(TUNED(upper=0,dark=0,depths=0,floor=5));m.goto(url+'?debug');ready(m)
    mine=m.evaluate('''()=>{const P=proto,{M,S}=P;P.setMode('dungeon');P.begin();for(let i=0;i<99&&P.choice.open;i++)P.autoPick();P.E.length=0;const g=P.PITS.find(p=>p.gap),h=P.D.halls.find(h=>g.x0>=h.x0&&g.x1<=h.x1&&g.z0>=h.z0&&g.z1<=h.z1),over=()=>M.x>g.x0&&M.x<g.x1&&M.z>g.z0&&M.z<g.z1;
      const put=(x,z,vx,vz)=>Object.assign(M,{x,z,y:P.ground(x,z).h+.6,vx,vz,vy:0,air:false,fall:0}),run=n=>{let was=false,fell=0;for(let i=0;i<n;i++){P.update(1/60);was=was||over();if(M.fall)fell=1}return [was,fell]};
      S.hp=5;h.flat?put(h.x0-2,(h.z0+h.z1)/2,11,0):put((h.x0+h.x1)/2,h.z0-2,0,11);const [was,fell]=run(140),there=!over()&&P.roomAt(M.x,M.z)>=0,hp=S.hp;S.safe=0;S.hp=5;put((g.x0+g.x1)/2,(g.z0+g.z1)/2,0,0);const down=run(120);P.render();return {floor:P.floorId,was,fell,there,hp,down,left:S.hp}}''')
    print('mine floor',mine,m.errs);assert mine=={'floor':'floor.earth','was':True,'fell':0,'there':True,'hp':5,'down':[True,1],'left':4} and not m.errs,mine
    # a debug run goes through the parts of the dungeon; a player's doesn't yet
    LOOK='''async()=>{await proto.assets.preload(proto.assets.group('mine'));const P=proto,out=[];P.setMode('dungeon');P.begin();for(let f=1;f<=10;f++){for(let i=0;i<9&&P.choice.open;i++)P.autoPick();P.render();out.push([P.floorId,P.PITS.some(p=>p.gap),!!P.beams,!!P.bats?.count]);P.descend()}return out}'''
    for q in ('?debug',''):
        m.evaluate("localStorage.setItem('marble-tune','{}')");m.goto(url+q);ready(m);f=m.evaluate(LOOK);mines=[i+1 for i,x in enumerate(f) if x[1]];print('mines',q,mines)
        assert (mines in([4,5,6],[7,8,9]) and f[9][0]=='floor.obsidian' and all((x[0] in('floor.planks','floor.earth'))==x[1]==x[2]==x[3] for x in f)) if q else ([x[0] for x in f]==['floor.cracked']*3+['floor.flagstone']*3+['floor.mossy']*3+['floor.cracked'] and not mines and not any(x[2] or x[3] for x in f)),f
    assert not m.errs,m.errs
    # whoever lives there has a picture, also when a part comes first
    for alone in ('mines','dark','depths'):
        p2=b.new_page();p2.add_init_script(TUNED(**{k:int(k==alone) for k in ('upper','mines','dark','depths')},floor=2));p2.goto(url+'?debug');ready(p2)
        T('only '+alone+': its monsters have pictures',p2.evaluate("async()=>{const P=proto;P.setMode('dungeon');P.begin();for(let i=0;i<200&&!P.assets.texture('sprite.deep');i++)await new Promise(q=>setTimeout(q,20));return [P.E.some(e=>P.SPECIALS[e.kind]),!!P.assets.texture('sprite.deep')]}"),lambda v:v==[True,True]);p2.close()
    p2=b.new_page();p2.add_init_script(TUNED(floor=9));p2.goto(url+'?debug');ready(p2)
    T('a run that skipped floors leaves no record, points, gold or hat',p2.evaluate("()=>{const P=proto,V=()=>JSON.stringify([P.SAVE.pts,P.SAVE.gold,P.SAVE.stats,P.SAVE.have]),a=V();P.setMode('dungeon');P.begin();P.gain(50);P.endRun('x');return V()===a}"),lambda v:v);p2.close()
    # skulls have a room to themselves on the second floor: their own picture, and teeth you hear only once they are awake
    p2=b.new_page();p2.on('pageerror',lambda e:er.append(str(e)));p2.add_init_script(TUNED(floor=2));p2.goto(url+'?debug');ready(p2)
    T('a swarm of skulls: its picture, and the sound of it',p2.evaluate('''async()=>{const P=proto,{M,S}=P,heard=[];P.setMode('dungeon');P.begin();for(let i=0;i<9&&P.choice.open;i++)P.autoPick();for(let i=0;i<200&&!P.assets.texture('sprite.skulls');i++)await new Promise(q=>setTimeout(q,20));
      const play=P.snd.play;P.snd.play=function(id,...a){heard.push(id);return play.call(this,id,...a)};const skulls=P.E.filter(e=>e.body==='skull'),has=()=>heard.includes('sfx.chatter');S.safe=99;P.update(1/60);const asleep=has(),e=skulls[0];Object.assign(M,{x:e.x,z:e.z,y:e.y+3,vx:0,vy:0,vz:0});for(let i=0;i<20;i++)P.update(1/60);P.render();return [!!P.assets.texture('sprite.skulls'),skulls.length>20,asleep,has()]}'''),lambda v:v==[True,True,False,True]);p2.close()
    # monsters as tough as on another floor (which ones is up to the place), and the skills and boss rewards you ask for, instead of random ones
    GIVEN="()=>{const P=proto,V=()=>JSON.stringify([P.SAVE.pts,P.SAVE.gold,P.SAVE.stats]),a=V();P.setMode('dungeon');P.begin();const had=[P.S.floor,Object.entries(P.LV).filter(([,n])=>n).map(String).join(),Object.keys(P.RL).join(),P.S.max,P.E.some(e=>e.kind==='caller'||e.kind==='mole'||e.kind==='snake'),Math.max(...P.E.map(e=>e.mhp))>3];P.gain(50);P.endRun('x');return [...had,V()===a]}"
    for q,tuned,want in (('?debug',{'monsters':12,'skill-tough':2,'skill-quake':1,'relic-greed':1},[1,'tough,2,quake,1','greed',7,False,True,True]),('?debug',{'monsters':1,'floor':8,'skill-heavy':1,'upper':0,'mines':0,'depths':0},[8,'heavy,1','',5,True,False,True]),('',{'monsters':12,'skill-tough':2},[1,'','',5,False,False,False])):
        p2=b.new_page();p2.on('pageerror',lambda e:er.append(str(e)));p2.add_init_script(TUNED(**tuned));p2.goto(url+q);ready(p2);T(f'{q or "a player"} with {tuned}',p2.evaluate(GIVEN),lambda v:v==want);p2.close()
    p2=b.new_page();p2.on('pageerror',lambda e:er.append(str(e)));p2.add_init_script(TUNED(downhill=1,floor=3,mines=0,upper=0));p2.goto(url+'?debug');ready(p2);T('you can start on the downhill of a place, and go on from there',p2.evaluate("()=>{const P=proto;P.setMode('dungeon');P.begin();const r=[P.S.floor,!!P.race,!!P.WORLD.streams?.length];P.finish();for(let i=0;i<4&&P.choice.open;i++)P.cards[0].go();return [...r,P.S.floor,!!P.race]}"),lambda v:v==[3,True,True,4,False]);p2.close()
    # Tune opens from the opening page too; only the sewers, from floor 4
    pg.click('#tuneGo');pg.wait_for_timeout(200);pg.screenshot(path='shots/tune.png')
    for k in('upper','mines','depths'):pg.click(f'label[for=t-{k}]')
    pg.fill('#t-floor','4');pg.click('#tuneX')
    T('Tune on the opening page says what the next run is made of',ev("()=>{const P=proto;P.setMode('dungeon');P.begin();P.update(1/60);P.render();const r=[P.S.floor,!!P.WORLD.dark,document.getElementById('tune').hidden];P.endRun('x');return r}"),lambda v:v==[4,True,True])
    ev("()=>{proto.begin();while(proto.choice.open)proto.autoPick()}");pg.click('#tuneBtn');pg.focus('#t-mines');pg.keyboard.press('Space');now=ev("()=>document.getElementById('t-mines').checked");pg.keyboard.press('Space');pg.click('#tuneX')
    T('Space ticks a box during a run too',[now,ev("()=>{proto.endRun('x');return document.getElementById('t-mines').checked}")],lambda v:v==[True,False])
    pg.reload();ready(pg);T('and remembers it',ev("()=>['upper','mines','dark','depths','lesson'].map(k=>document.getElementById('t-'+k).checked)"),lambda v:v==[False,False,True,False,False])
    pg.click('#tuneGo');pg.click('#wipe');T('one tap only asks',ev(f"()=>[{SV}.gold>=2000,document.getElementById('wipe').textContent]"),lambda v:v==[True,'Tap again to wipe'])
    with pg.expect_navigation():pg.click('#wipe')
    ready(pg);pg.wait_for_timeout(900)
    T('the second wipes it, and the iPhone copy does not bring it back',ev("()=>[proto.SAVE.gold,proto.SAVE.pts,localStorage.getItem('marble-tune'),(JSON.parse(sessionStorage.getItem('test-prefs')||'{}')['marble-save']||'').includes('2005')]"),lambda v:v==[0,0,None,False])
    T('still in debug',pg.is_visible('#dbg'),lambda v:v);
    DUEL='''mode=>{const P=proto,{S,M}=P,go=n=>{for(let i=0;i<n;i++){P.update(1/60);if(i%10===0)P.render()}};P.setMode(mode);P.begin();go(90);const R=P.duel.rival,out=[S.hp,!document.getElementById('boss').hidden,document.querySelectorAll('#bossL i').length===R.most];
      S.safe=9;P.duel.rim().forEach((p,i)=>P.duel.breakPiece(i,S.time));Object.assign(R,{x:16.5,z:0,y:1,vx:9,vz:0});const had=R.hearts;go(70);out.push(had-R.hearts);
      Object.assign(M,{x:-16.5,z:0,y:.6,vx:-5,vz:0,fall:0});R.mind.doing='tired';R.mind.left=9;const hp=S.hp;go(70);out.push(hp-S.hp,Math.hypot(M.x,M.z)<16);
      R.hearts=1;Object.assign(R,{x:16.5,z:0,y:1,vx:9,falling:0});go(70);out.push(S.on);const pts=P.SAVE.pts;P.setMode('dungeon');P.begin();go(30);P.render();out.push(document.getElementById('boss').hidden,P.SAVE.pts===pts,S.floor);return out}'''
    # the rival's card stays at the top, clear of your hearts, the pause button and the debug tools, whatever its name and skills
    CARD='''()=>{const P=proto;P.setMode('duel');P.begin();const box=i=>document.getElementById(i).getBoundingClientRect(),bad=[];for(const [name,sk] of [['Old Knuckle Chainbiter',['tough','after','twin']],['Grimble the Patient',['power','heavy','fire']]]){Object.assign(P.duel.rival,{who:{...P.duel.rival.who,name,skills:sk,cls:'guardian'},most:6,hearts:6});for(let i=0;i<5;i++)P.update(1/60);P.render();
      const c=box('boss');for(const i of ['info','pause','recenter','tuneBtn']){const o=box(i);if(o.width&&c.left<o.right&&o.left<c.right&&c.top<o.bottom&&o.top<c.bottom)bad.push(i)}if(c.top<0||c.bottom>innerHeight*.42||c.width<120||document.getElementById('boss').scrollWidth>Math.ceil(c.width))bad.push([c.top,c.bottom,c.width])}return bad}'''
    was=pg.viewport_size
    for size in((375,531),(390,844),(744,900)):
        pg.set_viewport_size(dict(zip(('width','height'),size)));T(f'the rival card is out of the way on {size}',ev(CARD),lambda v:v==[])
    # a boss has the same card, in place of the map, and the pause button doesn't move for it
    BOSS='''()=>{const P=proto,box=i=>document.getElementById(i).getBoundingClientRect(),bad=[];P.setMode('dungeon');P.begin();for(let i=0;i<99&&P.choice.open;i++)P.autoPick();const home=[P.M.x,P.M.z],D=P.D.exit;Object.assign(P.M,{x:D.cx+3,z:D.cz+3});P.S.boss=null;P.render();const was=box('pause').top;const e=P.spawnBoss(P.D.exit,{move:'roll',attack:'pull',weak:'thick',twist:'split'});e.seen=true;P.S.boss=e;P.render();
      const c=box('boss');for(const i of ['info','pause','recenter','tuneBtn']){const o=box(i);if(o.width&&c.left<o.right&&o.left<c.right&&c.top<o.bottom&&o.top<c.bottom)bad.push(i)}if(!c.width||c.top<0||c.bottom>innerHeight*.42||box('pause').top!==was||getComputedStyle(document.getElementById('map')).visibility!=='hidden')bad.push([c.top,c.bottom,c.width,was]);Object.assign(P.M,{x:home[0],z:home[1]});P.render();if(box('boss').width||getComputedStyle(document.getElementById('map')).visibility!=='visible')bad.push('shown in another room');P.S.boss=null;P.render();if(getComputedStyle(document.getElementById('map')).visibility!=='visible')bad.push('map');return bad}'''
    for size in((375,531),(390,844),(744,900)):
        pg.set_viewport_size(dict(zip(('width','height'),size)));T(f'and so is a boss card on {size}',ev(BOSS),lambda v:v==[])
    pg.set_viewport_size(was)
    # you play a champion of the class you chose, with random skills and looks, and are yourself again after
    CHAMP='''()=>{const P=proto,seen=new Set(),bad=[];for(const cls of ['archer','mage','bruiser','guardian'])for(let i=0;i<10;i++){P.setClass(cls);P.setMode('duel');P.begin();P.update(1/60);P.render();const who=document.getElementById('wave').textContent,does=document.getElementById('mine').textContent;seen.add(who);if(P.SAVE.cls!==cls||!who||!does.toLowerCase().startsWith(cls+': '))bad.push([who,does,cls])}
      P.setMode('dungeon');P.begin();P.update(1/60);P.render();return [seen.size>12,bad,document.getElementById('mine').hidden]}'''
    T('duel: you play a champion of your class, and are yourself again after',ev(CHAMP),lambda v:v==[True,[],True])
    # losing, quitting and both falling at once: ends once, back to the menu, and nothing is won or counted
    ENDS='''()=>{const P=proto,{S,M}=P,go=n=>{for(let i=0;i<n;i++)P.update(1/60)},R=P.duel.rival,keep=()=>JSON.stringify([P.SAVE.gold,P.SAVE.pts,P.SAVE.stats,P.SAVE.have]),was=keep(),out=[];
      const start=()=>{P.setMode('duel');P.begin();go(90);S.safe=0;P.duel.rim().forEach((p,i)=>P.duel.breakPiece(i,S.time))},over=(o,x)=>Object.assign(o,{x,z:0,y:o===M?.6:1,vx:x>0?9:-9,vz:0});
      start();S.hp=1;R.mind.doing='tired';R.mind.left=9;over(M,-16.5);M.fall=0;go(90);out.push([S.on,R.hearts>=5]);
      start();S.hp=2;R.hearts=2;over(M,-16.5);M.fall=0;over(R,16.5);R.falling=0;go(90);out.push(S.on);
      start();P.endRun('Run over');out.push(S.on);P.setMode('dungeon');P.begin();go(20);out.push(P.duel.rival.isHere,keep()===was);return out}'''
    T('duel: losing, both falling and quitting end it, and nothing is counted',ev(ENDS),lambda v:v==[[False,True],False,False,False,True])
    T('duel: hearts for both, lava costs two of them, and winning ends it',ev(DUEL,'duel'),lambda v:v==[v[0],True,True,2,2,True,False,True,True,1] and v[0]>=5)
print('bad',bad);sys.exit(1 if bad else 0)
