"""The end of a run: after floor 12 a last downhill leads to the duel, and winning gives the Heart of the Mountain. Also who gets to see it before it is out."""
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
  window.fall=floor=>{P.setMode('dungeon');P.begin();pick();S.floor=floor;S.skipped=false;P.bonus();P.race.clock=999;P.finish();pick();go(5)};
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
    AFTER="floor=>{fall(floor);return [proto.S.floor,proto.duel.rival.isHere]}"
    for name,q,isNext,want in(('players','',False,[13,False]),('players who know','?ending',False,[13,False]),('the experimental page','',True,[13,False]),('the experimental page, if you know','?ending',True,[12,True]),('debug','?debug',False,[12,True])):
        pg=page(q,isNext);T(f'{name}: after floor 12',pg.evaluate(AFTER,12),lambda v:v==want);T(f'{name}: the shop keeps the prize a secret',[pg.evaluate("()=>proto.DEBUG"),pg.evaluate("()=>{proto.wardrobe.open(true);const r=[...document.querySelectorAll('#items [data-item]')].map(e=>e.dataset.item);proto.wardrobe.close();return [r.includes('swirl'),r.includes('heart')]}")],lambda v:v==[isNext or q=='?debug',[True,False]])
        if q!='?debug':pg.close()
    ev=pg.evaluate
    T('the floors before it go on as always',ev(AFTER,9),lambda v:v==[10,False])
    T('a run that started below it ends at its first boss',ev(AFTER,15),lambda v:v==[15,True])
    T('you arrive with all your hearts, against a stronger rival, on its platform',ev("()=>{fall(12);const {S}=proto,R=proto.duel.rival;return [S.hp===S.max,R.most-(R.who.skills.includes('tough')?1:0)-S.max,R.who.skills.length,!!proto.race,proto.D,document.getElementById('map').hidden,document.getElementById('mine').hidden]}"),lambda v:v==[True,2,5,False,None,True,True])
    for w,h in((375,531),(390,844),(951,669)):
        pg.set_viewport_size({'width':w,'height':h})
        T(f'its card fits with ten hearts on {w}x{h}',ev("""()=>{const R=proto.duel.rival;Object.assign(R,{most:10,hearts:10,who:{...R.who,name:'Old Knuckle Chainbiter',skills:['tough','after','twin','power','heavy'],cls:'guardian'}});proto.render();const box=i=>document.getElementById(i).getBoundingClientRect(),c=box('boss');
          return ['info','pause','recenter','tuneBtn'].filter(i=>{const o=box(i);return o.width&&c.left<o.right&&o.left<c.right&&c.top<o.bottom&&o.top<c.bottom}).concat(c.bottom>innerHeight*.42||c.right>innerWidth?['too big']:[])}"""),lambda v:v==[])
    T('the prize of the last downhill: a heart is one more than you had, and without a medal it just goes on',ev('''()=>{const P=proto,{S}=P,out=[];for(const time of [P=>P.medalTimes()[2],()=>999]){P.setMode('dungeon');P.begin();pick();S.floor=12;P.bonus();P.race.clock=time(P);P.finish();const name=document.querySelector('#cards button').textContent;pick();out.push(/Claim a heart/.test(name),/Onwards/.test(name),S.hp,S.max)}return out}'''),lambda v:v==[True,False,6,6,False,True,5,5])
    # relics work on the rival as on anyone: how much of a heart one ram costs it, and how far it gets in half a second
    RELICS='''()=>{const P=proto,{S,M}=P,R=P.duel.rival,out=[];for(const k of [null,'glass','rubber','feather']){fall(12);go(60);if(k)P.RL[k]=1;S.safe=0;Object.assign(R,{x:0,z:0,y:R.radius,vx:0,vz:0,safe:0,worn:0,hearts:9,who:{...R.who,cls:'archer'}});R.mind.doing='tired';R.mind.left=9;
      if(k==='rubber'){Object.assign(M,{x:15.2,z:0,y:.6,vx:4.5,vz:0,air:false});for(let i=0;i<4;i++)P.update(1/60)}Object.assign(M,{x:-R.radius-.75,z:0,y:k==='feather'?1.5:.6,vx:14,vz:0,vy:0,air:k==='feather'});for(let i=0;i<6&&R.hearts===9&&!R.worn;i++)P.update(1/60);out.push(R.hearts<9?'heart':+R.worn.toFixed(1))}
      const far=[];for(const slow of [0,9]){fall(12);go(60);S.slow=slow;Object.assign(M,{x:-12,z:0,vx:0,vz:0});Object.assign(R,{x:0,z:0,y:R.radius,vx:8,vz:0});R.mind.doing='tired';R.mind.left=9;for(let i=0;i<30;i++){S.slow=slow;P.update(1/60)}far.push(R.x)}return [...out,far[1]<far[0]*.75&&far[1]>.5]}'''
    T('relics count against the rival too',ev(RELICS),lambda v:v==[1,1.6,2,2,True])
    SEE="()=>{const {S,SAVE,duel}=proto;return [S.on,S.isWon,duel.heart.isOut,duel.heart.isTaken,SAVE.have.includes('heart'),SAVE.wear.inside??null,(SAVE.wins??[]).length]}"
    ev("()=>{fall(12);go(60);proto.S.safe=0;proto.S.hp=2;proto.RL.wind=2;gap();over(proto.M,.6);go(90)}");T('losing is the end, and wins nothing',ev(SEE),lambda v:v==[False,False,False,False,False,None,0])
    ev("()=>{fall(12);go(60);proto.LV.heavy=2;beat()}");T('the rival in the lava: it is won, and the heart comes down',ev(SEE),lambda v:v==[True,True,True,False,True,None,1])
    T('the marble that won is written down',ev("()=>{const {day,rival,...w}=proto.SAVE.wins[0];return [w.floor,w.cls,w.skills.heavy,w.wear.hat,/^\\d{4}-\\d\\d-\\d\\d$/.test(day),rival===proto.duel.rival.who.name]}"),lambda v:v==[12,'archer',2,'archer',True,True])
    T('from here on the lava is free, and you come back beside the heart',ev("()=>{const {S,M}=proto,had=S.hp;S.safe=0;over(M,.6);go(90);return [S.on,had-S.hp,Math.hypot(M.x,M.z)>3,proto.duel.heart.isOut]}"),lambda v:v==[True,0,True,True])
    ev("()=>{go(120);Object.assign(proto.M,{x:0,z:0,vx:0,vz:0});go(3)}");T('roll into it and it burns in your marble, for good',ev(SEE),lambda v:v==[False,True,False,True,True,'heart',1])
    T('and shows',ev("async()=>{await proto.closet.load(['heart']);proto.render();return proto.gear.key.includes('heart')}"),lambda v:v)
    pg.wait_for_function("()=>!document.getElementById('tree').hidden",timeout=9000);T('the page after says so',ev("()=>[document.getElementById('treeT').textContent,document.getElementById('treeSay').textContent.includes('Mountain heart is yours!')]"),lambda v:v==['You win!',True])
    ev("()=>{fall(12);go(60);beat();proto.endRun('Run over',0)}");T('quitting before you pick it up is still a win',ev("()=>[proto.S.isWon,proto.SAVE.wins.length,proto.S.prize]"),lambda v:v==[True,2,''])
    T('a run that was helped keeps nothing',ev("()=>{const {S,M,SAVE}=proto,was=JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear]);fall(12);S.skipped=true;const now=JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear]);go(60);beat();go(120);Object.assign(M,{x:0,z:0});go(3);proto.endRun('x',0);return [S.isWon,JSON.stringify([SAVE.have,SAVE.wins,SAVE.pts,SAVE.gold,SAVE.stats,SAVE.wear])===now]}"),lambda v:v==[True,True])
    T('the next run starts at the top, without it all',ev("()=>{proto.begin();go(10);const {S,duel}=proto;return [S.floor,S.isWon,duel.rival.isHere,duel.heart.isTaken,document.getElementById('map').hidden]}"),lambda v:v==[1,False,False,False,False])
    T('once it is yours the shop shows it',ev("()=>{proto.wardrobe.open(true);const r=!!document.querySelector('#items [data-item=heart]');proto.wardrobe.close();return r}"),lambda v:v)
    T('no errors',er,lambda v:v==[])
print('bad',bad);sys.exit(1 if bad else 0)
