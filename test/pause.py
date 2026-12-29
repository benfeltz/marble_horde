"""Pausing: time stops, recentring and sound work from the menu, and quitting takes two taps and keeps your points."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);bad=[];errs=[]
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    pg=b.new_page(viewport={'width':390,'height':780});pg.on('pageerror',lambda e:errs.append(str(e)));pg.add_init_script('window.__manual=true');pg.goto(serve());ready(pg);ev=pg.evaluate
    T('nothing to pause on the title screen',ev("()=>{proto.rest(true);return proto.paused.resting}"),lambda v:not v)
    ev("()=>{proto.begin();proto.inp.tilt=true;for(let i=0;i<120;i++)proto.update(1/60);proto.render()}")
    T('the button clears the map and the health panel',ev('''()=>{const r=k=>document.getElementById(k).getBoundingClientRect(),a=r('pause'),hit=k=>{const q=r(k);return a.left<q.right&&a.right>q.left&&a.top<q.bottom&&a.bottom>q.top};return [hit('map'),hit('info'),hit('act'),a.width>=44&&a.height>=44]}'''),lambda v:v==[False,False,False,True])
    before=ev("()=>document.getElementById('info').offsetHeight");ev("()=>{proto.LV.fire=3;proto.LV.magnet=1;proto.RL.wind=1;proto.applyUps()}")
    T('skills never make the box on the board bigger',[ev("()=>document.getElementById('info').offsetHeight")==before,pg.is_visible('#ups')],lambda v:v==[True,False])
    pg.click('#pause');T('they are listed by name when you pause',ev("()=>[...document.querySelectorAll('#ups li')].map(e=>e.innerText.replace(/\\s+/g,' ').trim())"),lambda v:v==['Second wind','Fire trail 3','Magnet'])
    T('time stops',ev('''()=>{const {S,M}=proto,a=[S.time,M.x,M.y,proto.E.length].join();proto.inp.tx=1;for(let i=0;i<60;i++)proto.update(1/60);proto.render();return [proto.paused.resting,a===[S.time,M.x,M.y,proto.E.length].join()]}'''),lambda v:v==[True,True])
    pg.screenshot(path='shots/pause.png')
    pg.click('#center');T('recentring says so',pg.inner_text('#center'),lambda v:v=='Centered')
    pg.click('#rest [data-snd=music]');T('music switch',ev("()=>[proto.SAVE.music,document.querySelector('#rest [data-snd=music]').textContent]"),lambda v:v==[False,'Music off'])
    pg.click('#resume');T('resume carries on',ev("()=>{const t=proto.S.time;proto.update(1/60);return [proto.paused.resting,proto.S.time>t]}"),lambda v:v==[False,True])
    pg.keyboard.press('Escape');a=ev('()=>proto.paused.resting');pg.keyboard.press('Escape');T('Escape pauses and resumes',[a,ev('()=>proto.paused.resting')],lambda v:v==[True,False])
    ev("()=>{proto.setClass('archer');proto.begin();for(let i=0;i<60;i++)proto.update(1/60);proto.rest(true)}")
    T('no ability while paused',ev("()=>proto.useAbility()"),lambda v:v is False)
    pg.keyboard.press('Space');T('Space presses Resume and nothing else',ev("()=>[proto.paused.resting,proto.useAbility()]"),lambda v:v==[False,True])
    ev("()=>{proto.inp.tilt=false;proto.rest(true)}");T('no recentring without tilt',pg.is_visible('#center'),lambda v:not v);ev("()=>proto.rest(false)")
    T('a card on screen keeps the pause menu away',ev("()=>{const {S}=proto;proto.choice.open=true;proto.rest(true);const r=proto.paused.resting;proto.choice.open=false;return r}"),lambda v:not v)
    for where in('the dungeon','the arena','downhill'):
        ev("w=>{const {S}=proto;proto.begin();S.floor=4;proto.descend();S.ko=200;proto.RL.wind=1;if(w==='downhill'){S.floor=3;proto.bonus()}if(w==='the arena'){for(;!proto.D.door;){S.floor=4;proto.descend()}proto.enterDen()}proto.render();window.p0=proto.SAVE.pts;proto.rest(true)}",where)
        pg.click('#quitRun');one=ev('()=>[proto.S.on,proto.paused.resting]');pg.click('#quitRun');pg.wait_for_selector('#tree:not([hidden])',timeout=3000)
        T(f'quit from {where}: two taps, points kept, on to the skill tree',[one,ev("()=>{proto.render();return [proto.S.on,proto.paused.resting,proto.SAVE.pts-p0>=5,document.getElementById('rest').hidden,document.getElementById('hud').hidden]}")],lambda v:v==[[True,True],[False,False,True,True,True]])
    q=b.new_page(viewport={'width':390,'height':780});q.add_init_script('window.__manual=true');q.goto(serve());ready(q);q.evaluate("()=>{proto.begin();proto.inp.tilt=true;for(const k in proto.LV)proto.LV[k]=1;for(const k in proto.RELIC)proto.RL[k]=1;proto.applyUps();proto.rest(true)}")
    for w,h in((375,667),(466,678),(844,390),(667,375)):
        q.set_viewport_size({'width':w,'height':h});T(f'the menu fits {w} by {h} with every skill there is',q.evaluate("()=>[document.querySelector('#rest>div'),document.getElementById('quitRun')].every(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})"),lambda v:v)
    q.close()
    pg.wait_for_timeout(600);pg.click('#treeGo');T('and play again works',ev("()=>[proto.S.on,proto.S.floor,proto.den,proto.race]"),lambda v:v==[True,1,None,None])
    print('errors',errs);assert not errs and not bad,bad
    b.close()
