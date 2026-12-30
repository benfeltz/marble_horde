"""The end of a run: the way down from floor 12 leads straight to the duel, and winning gives the Heart of the Mountain. Also who gets to see it before it is out."""
import sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
SETUP="""()=>{const P=proto,{S,M}=P,R=P.duel.rival,$=i=>document.getElementById(i);
  window.go=n=>{for(let i=0;i<n;i++){P.update(1/60);if(i%10===0)P.render()}};window.pick=()=>{for(let i=0;i<9&&P.choice.open;i++)P.autoPick()};
  // from the bottom of the downhill after this floor; the medal is the slowest, so there is one card
  window.race=floor=>{P.setMode('dungeon');P.begin();pick();S.floor=floor;S.skipped=false;P.bonus();P.race.clock=999;P.finish();pick();go(5)};
  // down the open hatch of this floor
  window.fall=floor=>{P.setMode('dungeon');P.begin();pick();S.floor=floor-1;S.skipped=false;P.descend();P.E.length=0;const p=P.PITS.find(p=>p.exit);p.shut=false;S.quiet=-99;Object.assign(M,{x:(p.x0+p.x1)/2,z:(p.z0+p.z1)/2,y:p.y-1,vx:0,vy:-1,vz:0,fall:0,air:true});for(let i=0;i<90&&S.floor===floor&&!R.isHere&&!P.race;i++){P.update(1/60);pick()}if(!P.race)go(5)};
  window.over=(o,y)=>Object.assign(o,{x:16.5,z:0,y,vx:9,vz:0,falling:0,fall:0});window.gap=()=>P.duel.rim().forEach((p,i)=>(i<2||i>17)&&P.duel.breakPiece(i,S.time));
  window.beat=()=>{gap();R.hearts=2;R.safe=0;over(R,1);go(80)}}"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();er=[]
    def page(q='',isNext=False):
        pg=b.new_context(viewport={'width':375,'height':667}).new_page();pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script('window.__manual=true')
        if isNext:
            def mark(route):
                r=route.fetch();route.fulfill(response=r,body=r.text().replace('<html','<html data-next',1))
            pg.route(lambda u:u.split('?')[0]==url,mark)
        pg.goto(url+q);ready(pg);pg.evaluate(SETUP);return pg
    AFTER="floor=>{fall(floor);if(proto.race)race(floor);return [proto.S.floor,proto.duel.rival.isHere]}"
    for name,q,isNext,want in(('players','',False,[13,False]),('players who know','?ending',False,[13,False]),('the experimental page','',True,[13,False]),('the experimental page, if you know','?ending',True,[12,True]),('debug','?debug',False,[12,True])):
        pg=page(q,isNext);T(f'{name}: after floor 12',pg.evaluate(AFTER,12),lambda v:v==want);T(f'{name}: the shop keeps the prize a secret',[pg.evaluate("()=>proto.DEBUG"),pg.evaluate("()=>{proto.wardrobe.open(true);const r=[...document.querySelectorAll('#items [data-item]')].map(e=>e.dataset.item);proto.wardrobe.close();return [r.includes('swirl'),r.includes('heart')]}")],lambda v:v==[isNext or q=='?debug',[True,False]])
        if q!='?debug':pg.close()
    ev=pg.evaluate
    T('the floors before it go on as always, with a downhill after a boss',ev("()=>{fall(9);const r=[!!proto.race,proto.duel.rival.isHere];race(9);return [...r,proto.S.floor,proto.duel.rival.isHere]}"),lambda v:v==[True,False,10,False])
    T('a run that started below it ends with that floor',ev(AFTER,14),lambda v:v==[14,True])
    T('nobody but the rival waits at the end: no boss on floor 12 of the depths',ev("()=>{proto.setMode('dungeon');proto.begin();pick();proto.S.floor=11;proto.descend();return [!!proto.WORLD.rims?.length,proto.E.some(e=>e.kind==='boss'),proto.E.filter(e=>e.rm===proto.D.exit.id).length>15]}"),lambda v:v==[True,False,True])
    T('you arrive with all your hearts, against a stronger rival, on its platform',ev("()=>{fall(12);const {S}=proto,R=proto.duel.rival;return [S.hp===S.max,R.most-(R.who.skills.includes('tough')?1:0)-S.max,R.who.skills.length,!!proto.race,proto.D,document.getElementById('map').hidden,document.getElementById('mine').hidden]}"),lambda v:v==[True,2,5,False,None,True,True])
    for w,h in((375,531),(390,844),(951,669)):
        pg.set_viewport_size({'width':w,'height':h})
        T(f'its card fits with ten hearts on {w}x{h}',ev("""()=>{const R=proto.duel.rival;Object.assign(R,{most:10,hearts:10,who:{...R.who,name:'Old Knuckle Chainbiter',skills:['tough','after','twin','power','heavy'],cls:'guardian'}});proto.render();const box=i=>document.getElementById(i).getBoundingClientRect(),c=box('boss');
          return ['info','pause','recenter','tuneBtn'].filter(i=>{const o=box(i);return o.width&&c.left<o.right&&o.left<c.right&&c.top<o.bottom&&o.top<c.bottom}).concat(c.bottom>innerHeight*.42||c.right>innerWidth?['too big']:[])}"""),lambda v:v==[])
    # relics work on the rival as on anyone: how much of a heart one ram costs it, and how far it gets in half a second
    RELICS='''()=>{const P=proto,{S,M}=P,R=P.duel.rival,out=[];for(const k of [null,'glass','rubber','feather']){fall(12);go(60);if(k)P.RL[k]=1;S.safe=0;Object.assign(R,{x:0,z:0,y:R.radius,vx:0,vz:0,safe:0,worn:0,hearts:9,who:{...R.who,cls:'archer'}});R.mind.doing='tired';R.mind.left=9;
      if(k==='rubber'){Object.assign(M,{x:15.2,z:0,y:.6,vx:4.5,vz:0,air:false});for(let i=0;i<4;i++)P.update(1/60)}Object.assign(M,{x:-R.radius-.75,z:0,y:k==='feather'?1.5:.6,vx:14,vz:0,vy:0,air:k==='feather'});for(let i=0;i<6&&R.hearts===9&&!R.worn;i++)P.update(1/60);out.push(R.hearts<9?'heart':+R.worn.toFixed(1))}
      const far=[];for(const slow of [0,9]){fall(12);go(60);S.slow=slow;Object.assign(M,{x:-12,z:0,vx:0,vz:0});Object.assign(R,{x:0,z:0,y:R.radius,vx:8,vz:0});R.mind.doing='tired';R.mind.left=9;for(let i=0;i<30;i++){S.slow=slow;P.update(1/60)}far.push(R.x)}return [...out,far[1]<far[0]*.75&&far[1]>.5]}'''
    T('relics count against the rival too',ev(RELICS),lambda v:v==[1,1.6,2,2,True])
    SEE="()=>{const {S,SAVE,duel}=proto;return [S.on,S.isWon,duel.heart.isOut,duel.heart.isTaken,SAVE.have.includes('heart'),SAVE.wear.inside??null,(SAVE.wins??[]).length]}"
    ev("()=>{fall(12);go(60);proto.S.safe=0;proto.S.hp=2;proto.RL.wind=2;gap();over(proto.M,.6);go(90)}");T('losing is the end, and wins nothing',ev(SEE),lambda v:v==[False,False,False,False,False,None,0])
    HEARD='()=>{proto.render();return proto.snd.want}'
    ev("()=>{fall(12);go(60);Object.assign(proto.LV,{heavy:2,plow:1,quake:1,fire:1,embers:2,after:1,magnet:2,drag:1,split:1,power:1});Object.assign(proto.RL,{echo:1,comet:1,greed:1,clock:1})}");was=ev(HEARD);ev('()=>beat()');T('the duel has its own music, until it is won',[was,ev(HEARD)],lambda v:v[0] in ('music.duel','music.duel2') and v[1] not in('music.duel','music.duel2',None))
    T('the rival in the lava: it is won, and the heart comes down',ev(SEE),lambda v:v==[True,True,True,False,True,None,1])
    T('the marble that won is written down',ev("()=>{const {day,rival,...w}=proto.SAVE.wins[0];return [w.floor,w.cls,w.skills.heavy,w.wear.hat,Object.keys(w.skills).length,w.relics.length,/^\\d{4}-\\d\\d-\\d\\d$/.test(day),rival===proto.duel.rival.who.name]}"),lambda v:v==[12,'archer',2,'archer',10,4,True,True])
    T('from here on the lava is free, and you come back beside the heart',ev("()=>{const {S,M}=proto,had=S.hp;S.safe=0;over(M,.6);go(90);return [S.on,had-S.hp,Math.hypot(M.x,M.z)>3,proto.duel.heart.isOut]}"),lambda v:v==[True,0,True,True])
    ev("()=>{go(120);Object.assign(proto.M,{x:0,z:0,vx:0,vz:0});go(3)}");T('roll into it and it burns in your marble, for good',ev(SEE),lambda v:v==[False,True,False,True,True,'heart',1])
    T('and shows',ev("async()=>{await proto.closet.load(['heart']);proto.render();return proto.gear.key.includes('heart')}"),lambda v:v)
    pg.wait_for_function("()=>!document.getElementById('win').hidden",timeout=9000)
    T('the screen goes white, then your marble is there, with a name, a title and six facts',ev("()=>[!document.getElementById('white').classList.contains('on'),document.querySelector('#winN').value===proto.SAVE.wins[0].name,document.querySelector('#winT').textContent===proto.SAVE.wins[0].title,document.querySelectorAll('#winS div').length,!!document.querySelector('#winV canvas'),document.getElementById('pop').textContent.includes('You win')]"),lambda v:v==[True,True,True,6,True,False])
    pg.wait_for_timeout(900);pg.fill('#winN','  <b>Sir Rolls A Lot</b>');pg.press('#winN','Enter');T('you can name it, and it is kept as text',ev("()=>[document.querySelector('#winN').value,proto.SAVE.wins[0].name,document.querySelector('#win header b')]"),lambda v:v==['<b>Sir Rolls']*2+[None])
    pg.fill('#winN','Rolly the 2nd');pg.press('#winN','Space')
    for w,h in((320,568),(375,667),(390,844),(667,375),(951,669)):
        pg.set_viewport_size({'width':w,'height':h});pg.wait_for_timeout(150);pg.screenshot(path=f'shots/win-{w}.png')
        T(f'it fits on {w}x{h}',ev("()=>{const box=i=>document.getElementById(i).getBoundingClientRect(),b=box('winGo'),v=box('winV'),n=box('winN');return [document.getElementById('win').scrollHeight<=innerHeight+1,b.bottom<=innerHeight,v.height>=165,n.top>=0&&n.right<=innerWidth,[...document.querySelectorAll('#winS b')].every(e=>e.scrollWidth<=e.clientWidth+1)]}"),lambda v:v==[True]*5)
    pg.set_viewport_size({'width':375,'height':667});seen=ev("async()=>{const c=document.querySelector('#winV canvas'),t=Object.assign(document.createElement('canvas'),{width:c.width,height:c.height*.4|0}),g=t.getContext('2d'),hat=()=>new Promise(r=>requestAnimationFrame(()=>{g.clearRect(0,0,t.width,t.height);g.drawImage(c,0,0);r(t.toDataURL())}));const a=await hat();await new Promise(r=>setTimeout(r,300));return a.length>5000&&a!==await hat()}");T('the marble is drawn, and turns',seen,lambda v:v)
    pg.click('#winGo');T('then on to the page every run ends with, and its stage is gone',ev("()=>[proto.SAVE.wins[0].name,document.getElementById('win').hidden,!!document.querySelector('#winV canvas'),!document.getElementById('tree').hidden]"),lambda v:v==['Rolly the 2nd',True,False,True])
    T('the page after says so',ev("()=>[document.getElementById('treeT').textContent,document.getElementById('treeSay').textContent.includes('Mountain heart is yours!')]"),lambda v:v==['You win!',True])
    ev("()=>{fall(12);go(60);beat();proto.endRun('Run over',0)}");pg.wait_for_function("()=>!document.getElementById('win').hidden");T('quitting before you pick it up is still a win',ev("()=>[proto.S.isWon,proto.SAVE.wins.length,proto.S.prize]"),lambda v:v==[True,2,''])
    T('a run that was helped keeps nothing',ev("()=>{const {S,M,SAVE}=proto,was=JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear]);fall(12);S.skipped=true;const now=JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear]);go(60);beat();go(120);Object.assign(M,{x:0,z:0});go(3);proto.endRun('x',0);return [S.isWon,JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear])===now]}"),lambda v:v==[True,True])
    T('the next run starts at the top, without it all',ev("()=>{proto.begin();go(10);const {S,duel}=proto;return [S.floor,S.isWon,duel.rival.isHere,duel.heart.isTaken,document.getElementById('map').hidden,document.getElementById('win').hidden]}"),lambda v:v==[1,False,False,False,False,True])
    T('once it is yours the shop shows it',ev("()=>{proto.wardrobe.open(true);const r=!!document.querySelector('#items [data-item=heart]');proto.wardrobe.close();return r}"),lambda v:v)
    T('no errors',er,lambda v:v==[])
print('bad',bad);sys.exit(1 if bad else 0)
