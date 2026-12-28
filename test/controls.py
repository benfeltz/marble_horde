"""One Play button: tilt, dragging, tapping and keys all work in the same run, and the ability button can sit on either side."""
import sys,time
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
# a phone lying in your hand: the sensor speaks 30 times a second. window.lean sets how far it leans to the right
PHONE="window.__manual=true;window.lean=0;window.told=0;setInterval(()=>{dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:40,gamma:window.lean}));told++},33);"
ASK="DeviceOrientationEvent.requestPermission=async()=>%s;"
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--enable-unsafe-swiftshader']);url=serve();er=[]
    def page(js,touch=True,w=430,h=932):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch);pg=c.new_page();pg.on('pageerror',lambda e:er.append(str(e)));pg.add_init_script(js);pg.goto(url);ready(pg);return pg
    def go(pg):pg.click('#play');pg.wait_for_function('proto.S.on',timeout=5000)
    STEP="n=>{const P=proto;for(let i=0;i<n;i++){P.S.hp=5;proto.choice.open=false;P.update(1/60)}P.render();return [+P.inp.sx.toFixed(2),+P.inp.sy.toFixed(2)]}"
    pg=page(PHONE+ASK%"'granted'");ev=pg.evaluate;go(pg)
    T('Play turns tilt on',ev('()=>proto.inp.tilt'),lambda v:v is True)
    heard=lambda:(ev('()=>{told=0}'),pg.wait_for_function('told>2'))   # the first word after Play is the resting pose
    heard();ev('()=>{window.lean=25}');heard();T('leaning right steers right',ev(STEP,40),lambda v:v[0]>.5)
    c=pg.context.new_cdp_session(pg)
    def touch(kind,*pts,at=None):c.send('Input.dispatchTouchEvent',{'type':kind,**({'timestamp':at} if at else {}),'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    chg='()=>proto.ability.charges';full='()=>{proto.ability.charges=1;proto.ability.cooldown=0}'
    ev(full);t=time.time();touch('touchStart',(215,500),at=t);a=ev(chg);pg.wait_for_timeout(500);touch('touchEnd',at=t+.1);T('a quick tap fires when the finger lifts, even if the game is slow to hear of it',[a,ev(chg)],lambda v:v==[1,0])
    ev(full);t=time.time();touch('touchStart',(215,500),at=t);touch('touchEnd',at=t+.4);T('a long press does not',ev(chg),lambda v:v==1)
    ev(full);touch('touchStart',(215,500));touch('touchMove',(209,503));s=ev(STEP,40);pg.wait_for_timeout(350);touch('touchEnd');T('a resting thumb neither steers nor fires',[s[0]>.5,ev(chg),pg.is_visible('#knob')],lambda v:v==[True,1,False])
    def drag():
        touch('touchStart',(215,500))
        for x in(190,140,95):
            touch('touchMove',(x,500));pg.wait_for_function('x=>proto.inp.touch&&Math.abs(proto.inp.touch.way.at(-1)[1]-x)<1',arg=x,timeout=5000);pg.wait_for_timeout(40)      # a busy machine hears of it late
    drag();s=ev(STEP,40);pg.screenshot(path='shots/controls-ring.png');T('dragging left beats leaning right',[s,pg.is_visible('#knob')],lambda v:v[0][0]<-.9 and v[1])
    ev(full);touch('touchStart',(95,500),(60,300));T('a second finger fires at once, still steering',[ev(chg),ev(STEP,5)[0]<-.9],lambda v:v==[0,True]);touch('touchEnd')
    drag();ev(full);box=pg.locator('#act').bounding_box();touch('touchStart',(95,500),(box['x']+40,box['y']+40));T('so does the ability button',[ev(chg),ev(STEP,5)[0]<-.9],lambda v:v==[0,True]);touch('touchEnd')
    push=[]
    for d in(20,40,60,85,110,150):
        touch('touchStart',(215,500));touch('touchMove',(215-d//2,500));pg.wait_for_timeout(40);touch('touchMove',(215-d,500));pg.wait_for_timeout(40);push.append(-ev(STEP,90)[0]);touch('touchEnd');ev(STEP,30)
    T('a short drag is a gentle push, and only a long one is everything',push,lambda v:v==sorted(v) and v[1]<.25 and .2<v[2]<.5 and v[4]>.95)
    drag();ev(full);touch('touchEnd');T('letting go of a drag does not fire, and tilt takes over again',[ev(chg),ev(STEP,60)[0]>.5],lambda v:v==[1,True])
    T('ability button on the left',pg.locator('#act').bounding_box(),lambda v:v['x']<40);pg.screenshot(path='shots/controls-left.png')
    pg.click('#pause');pg.click('#rest .setGo');pg.click('[data-hand=right]');pg.screenshot(path='shots/settings.png');pg.keyboard.press('Escape')
    T('Escape closes settings, not the pause menu',[pg.is_visible('#set'),pg.is_visible('#rest')],lambda v:v==[False,True])
    pg.click('#resume');T('or on the right',pg.locator('#act').bounding_box(),lambda v:v['x']+v['width']>390);pg.screenshot(path='shots/controls-right.png')
    pg.reload();ready(pg);T('and it is remembered',ev("()=>[proto.SAVE.hand,document.body.classList.contains('right')]"),lambda v:v==['right',True])
    pg.click('#start .setGo');T('settings open from the first page',pg.get_attribute('[data-hand=right]','aria-pressed'),lambda v:v=='true');pg.click('#setX')
    for n,js in(('motion refused',PHONE+ASK%"'denied'"),('no sensor','window.__manual=true')):
        pg=page(js);go(pg);T(n+': the game starts, by touch',pg.evaluate('()=>[proto.S.on,proto.inp.tilt]'),lambda v:v==[True,False])
        pg.wait_for_timeout(1700);T(n+': it says how to steer',pg.inner_text('#pop'),lambda v:v=='Drag to steer');pg.evaluate(STEP,1);pg.screenshot(path='shots/controls-drag.png')
    pg=page("window.__manual=true;window.asked=0;DeviceOrientationEvent.requestPermission=async()=>{asked++;return 'denied'}");T('iOS is asked before the tap is over',pg.evaluate("()=>{document.getElementById('play').click();return asked}"),lambda v:v==1)
    pg=page("window.__manual=true;let n=0;DeviceOrientationEvent.requestPermission=async()=>{if(!n++)throw new DOMException('','NotAllowedError');return 'denied'}");pg.click('#play');pg.wait_for_timeout(100)
    T('when Safari wants a second tap, it says so',[pg.inner_text('#note'),pg.evaluate('()=>proto.S.on')],lambda v:v==['Tap Play once more to turn on tilt.',False]);go(pg)
    pg=page('window.__manual=true',False);go(pg);pg.keyboard.down('ArrowRight');T('keys work on a computer',pg.evaluate(STEP,5),lambda v:v[0]>.9)
    T('no page errors',er,lambda v:v==[]);b.close()
print('bad',bad);sys.exit(1 if bad else 0)
