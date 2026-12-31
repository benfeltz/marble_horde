"""A whole run as a player gets it, from the first floor to the Heart of the Mountain, with the mines first and with the sewers first.
Nobody steers: enemies are smashed from outside and the marble is put over the hatch. What it checks is that every floor follows the last, looks right and has loaded."""
import sys
from playwright.sync_api import sync_playwright
from page import serve, ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
RUN='''async sewersFirst=>{const P=proto,{S,M}=P,R=P.duel.rival,A=P.assets,seen=[],wrong=[],wait=()=>new Promise(r=>setTimeout(r,15));
  const pick=()=>{for(let i=0;i<30&&P.choice.open;i++)P.autoPick()},go=n=>{for(let i=0;i<n;i++){S.hp=S.max;P.update(1/60);pick()}P.render()};
  const place=()=>P.WORLD.rims?.length?'depths':P.WORLD.dark?'sewers':P.PITS.some(p=>p.gap)||P.WORLD.tracks?'mine':'dungeon';
  const loaded=async what=>{for(let i=0;i<200;i++){P.render();const b=P.E.find(e=>e.kind==='boss'&&!e.mode);if(P.landMat.map===A.texture(P.floorId)&&P.landMat.map&&P.scene.background?.isTexture&&(!b||P.bossPictures.sheetOf(b.b)))return;await wait()}wrong.push(what+': pictures missing')};
  // the order is drawn at the start of a run
  for(let tries=0;tries<60;tries++){P.setMode('dungeon');P.begin();S.floor=3;P.descend();if((place()==='sewers')===sewersFirst)break}
  S.floor=0;P.descend();go(5);let most=0;
  for(let steps=0;steps<40&&!R.isHere;steps++){const f=S.floor;await loaded('floor '+f);most=Math.max(most,P.bossPictures.sheets().length);
    if(P.race){seen.push('down');P.finish();pick();for(let i=0;i<200&&P.race;i++){P.update(1/60);pick()}if(P.race){wrong.push('stuck on the downhill after '+f);break}continue}
    const boss=P.E.find(e=>e.kind==='boss');seen.push(f+' '+place()+(boss?' '+boss.b.move:''));
    for(let round=0;round<40&&P.E.some(e=>!e.mode);round++){for(const e of [...P.E])if(!e.mode){e.awake=true;e.gone=false;e.stun=1;if(e.b){e.st='dizzy';e.shieldHp=0;e.t=5}P.hit(e,1e6,1,6,1,9)}go(20)}
    if(P.E.some(e=>!e.mode)){wrong.push('floor '+f+' keeps '+P.E.filter(e=>!e.mode).map(e=>e.kind));break}
    for(const m of P.D.rooms){Object.assign(M,{x:m.cx,z:m.cz,y:m.y+3,vx:0,vy:0,vz:0,fall:0});go(4)}
    const chest=P.chests.find(c=>c.gold);if(boss){if(!chest){wrong.push('no chest after the boss on '+f);break}Object.assign(M,{x:chest.x,z:chest.z,y:chest.y+1,vx:0,vy:0,vz:0,fall:0});go(40)}
    const p=P.PITS.find(p=>p.exit);if(p.shut){wrong.push('the way down stays shut on '+f);break}
    Object.assign(M,{x:(p.x0+p.x1)/2,z:(p.z0+p.z1)/2,y:p.y-1,vx:0,vy:-1,vz:0,fall:0,air:true});for(let i=0;i<150&&S.floor===f&&!P.race&&!R.isHere;i++){S.hp=S.max;P.update(1/60);pick()}
    if(S.floor===f&&!P.race&&!R.isHere){wrong.push('no way on from '+f);break}}
  const rival=R.isHere;let won=false;if(rival){go(5);P.duel.rim().forEach((p,i)=>(i<2||i>17)&&P.duel.breakPiece(i,S.time));R.hearts=2;R.safe=0;Object.assign(R,{x:16.5,z:0,y:1,vx:9,vz:0,falling:0,fall:0});go(120);for(let i=0;i<60&&!S.isWon;i++){S.hp=S.max;P.update(1/60)}won=S.isWon}
  return {seen,wrong,most,rival,won,failed:[...A.problems]}}'''
def right(sewers_first):
    a,b=('sewers','mine') if sewers_first else ('mine','sewers')
    lives={'dungeon':('blink','throw'),'mine':('charge','roll'),'sewers':('hop','flow')}
    def ok(v):
        floors=[s for s in v['seen'] if s!='down'];want=['dungeon']*3+[a]*3+[b]*3+['depths']*3
        if [s.split()[:2] for s in floors]!=[[str(i+1),k] for i,k in enumerate(want)]:return False
        bosses={int(s.split()[0]):s.split()[2] for s in floors if len(s.split())>2}
        return sorted(bosses)==[3,6,9] and all(bosses[f] in lives[want[f-1]] for f in bosses) and v['seen'].count('down')==3 and not v['wrong'] and not v['failed'] and v['most']==1 and v['rival'] and v['won']
    return ok
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();errs=[]
    pg=b.new_page(viewport={'width':390,'height':780});pg.on('pageerror',lambda e:errs.append(str(e)));pg.add_init_script('window.__manual=true');pg.goto(url);ready(pg)
    T('a player has no debug tools',pg.evaluate('()=>[proto.DEBUG,document.getElementById("tuneBtn").hidden]'),lambda v:v==[False,True])
    for first in (False,True):T('from floor 1 to the end, '+('sewers' if first else 'mines')+' first',pg.evaluate(RUN,first),right(first))
    T('no errors',errs,lambda v:v==[]);b.close()
print('bad',bad);assert not bad
