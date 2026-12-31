"""Builds the public website, checks nothing is missing, then follows Play into the game."""
import os,re,shutil,subprocess,sys,tempfile
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright
from page import ROOT,serve,ready
# a released game that isn't the working copy: another title
with tempfile.TemporaryDirectory() as live:
    for f in('src','vendor','assets'):shutil.copytree(ROOT/f,live+'/'+f)
    shutil.copy(ROOT/'package.json',live);open(live+'/index.html','w').write((ROOT/'index.html').read_text().replace('<title>Marble Horde','<title>Released'))
    subprocess.run(['node','scripts/web.mjs'],cwd=ROOT,check=True,env={**os.environ,'LIVE_DIR':live,'LIVE_TAG':'web-7','BLOG_DIR':'test/fixtures/blog'})
bad=[];errs=[]
def ok(name,v):
    print('ok  ' if v else 'FAIL',name)
    if not v:bad.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844});missing=[];scripts=[]
    pg.on('request',lambda r:scripts.append(r.url) if '/play/src/' in r.url and r.resource_type=='script' else None)
    pg.on('response',lambda r:missing.append(r.url) if r.status>=400 and 'favicon' not in r.url else None);pg.on('pageerror',lambda e:errs.append(str(e)))
    url=serve(ROOT/'_site');pg.goto(url)
    broken=pg.evaluate("async()=>{const o=[];for(const i of document.images){i.loading='eager';await i.decode().catch(()=>o.push(i.src))}return o}")
    ok(f'every picture loads {broken}',not broken)
    ok('no sideways scrolling',pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    ok('every menu link has its section',pg.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].every(a=>document.querySelector(a.getAttribute('href')))"))
    social=pg.evaluate("[...document.querySelectorAll('.follow a,footer a')].map(a=>a.href).filter(h=>/youtube|instagram/.test(h)).sort()")
    ok(f'YouTube and Instagram are linked under the pictures and in the footer {social}',social==['https://www.instagram.com/marblehordegame/']*2+['https://www.youtube.com/@MarbleHordeGame']*2)
    ok('the App Store button opens the game there',pg.get_attribute('a.store','href')=='https://apps.apple.com/app/marble-horde/id6851892545')
    share=pg.get_attribute('meta[property="og:image"]','content');ok('the share picture exists',(ROOT/'_site'/share.split('marblehorde.app/')[-1]).is_file())
    HERO="()=>{const v=document.querySelector('.hero video');return [v.classList.contains('on'),v.currentSrc.split('/').pop()]}"
    pg.wait_for_selector('.hero video.on',timeout=15000);ok('the top picture moves, with a tall one for phones',pg.evaluate(HERO)==[True,'hero-tall.mp4'])
    pg.set_viewport_size({'width':900,'height':844});pg.wait_for_selector('.hero video.on',timeout=15000);pg.wait_for_function("document.querySelector('.hero video').currentSrc.endsWith('hero.mp4')");ok('unfolding swaps to the wide one',True);pg.set_viewport_size({'width':390,'height':844})
    for motion in('no-preference','reduce'):
        c=b.new_context(viewport={'width':1280,'height':800},reduced_motion=motion);w=c.new_page();w.goto(url)
        if motion=='reduce':w.wait_for_timeout(500);ok('anyone who asked for less motion keeps the still',w.evaluate(HERO)==[False,''])
        else:w.wait_for_selector('.hero video.on',timeout=15000);ok('wide screens get the wide one',w.evaluate(HERO)==[True,'hero.mp4'])
        c.close()
    # the blog: from the front page to the timeline, a post, and the next one, on a phone and a wide screen
    WIDE='document.documentElement.scrollWidth<=innerWidth'
    pg.click('.story a');ok('the front page leads to the timeline, newest day first',pg.url==urljoin(url,'blog/') and pg.eval_on_selector_all('.line time','t=>t.map(e=>e.textContent)')==['December 25, 2026','December 24, 2026'])
    ok('the timeline fits a phone, where it is the only list',pg.evaluate(WIDE) and not pg.is_visible('.toc'));pg.set_viewport_size({'width':1280,'height':800});ok('wide screens have the list at the side',pg.evaluate("()=>document.querySelector('.toc').getBoundingClientRect().left>document.querySelector('main').getBoundingClientRect().right"))
    SOCIAL="()=>[...document.querySelectorAll('.follow a')].filter(a=>a.offsetHeight>40&&a.querySelector('svg')).map(a=>new URL(a.href).host)"
    ok('our YouTube and Instagram are at the bottom',pg.evaluate(SOCIAL)==['www.youtube.com','www.instagram.com'])
    pg.click('.line h3 a[href^=first-roll]');ok('and under a post',pg.evaluate(SOCIAL)==['www.youtube.com','www.instagram.com']);ok('a post opens with its picture, and the list says where you are',pg.url==urljoin(url,'blog/first-roll/') and pg.evaluate("async()=>{const i=document.querySelector('.first img');await i.decode();return i.naturalWidth>0&&document.querySelector('.toc [aria-current]').href===location.href}"))
    pg.click('.toc ol ol a');ok('its headings are in the list',pg.url.endswith('#why-its-round'));pg.click('.next');ok('and it leads on to the next',pg.url==urljoin(url,'blog/second-day/'));pg.set_viewport_size({'width':390,'height':844});ok('a post fits a phone',pg.evaluate(WIDE))
    feed=pg.evaluate("async()=>{const d=new DOMParser().parseFromString(await (await fetch('../feed.xml')).text(),'text/xml');return [!d.querySelector('parsererror'),d.querySelectorAll('item').length]}");ok('the feed can be read',feed==[True,2])
    ok('the way a post is written stays out of the site',not list((ROOT/'_site/blog').rglob('*.md')))
    pg.set_viewport_size({'width':1280,'height':500});pg.goto(url+'blog/first-roll/#what-came-next');pg.wait_for_timeout(1200);ok('a link to a heading lands there',pg.evaluate("()=>{const y=document.querySelector('#what-came-next').getBoundingClientRect().top;return y>-2&&(y<60||scrollY+innerHeight>=document.documentElement.scrollHeight-2)}"));pg.set_viewport_size({'width':390,'height':844})
    pg.goto(url)
    pg.click('a.go');ready(pg)
    ok('Play opens the game at /play',pg.url==urljoin(url,'play/'))
    label=pg.text_content('#ver');ok(f'the opening page says which version this is: {label}',re.fullmatch(r'v\d+(\.\d+)+ web 7',label) and pg.title()=='Released')
    old=[u for u in scripts if '?v=' not in u];ok(f'all {len(scripts)} game scripts carry the version, in folders too {old}',len(scripts)>10 and not old)
    shown=pg.is_visible('#tuneGo');pg.goto(url+'next/');ready(pg);label=pg.text_content('#ver');ok(f'/next is the working copy: {label}',re.fullmatch(r'v\d+(\.\d+)+ next \(\d{6,}\)',label) and pg.title()=='Marble Horde')
    ok('search engines leave /next alone, and nothing links to it',pg.get_attribute('meta[name=robots]','content')=='noindex' and '"next' not in (ROOT/'site/index.html').read_text() and '/next' not in (ROOT/'site/index.html').read_text())
    ok('/next has Tune on its opening page, /play does not',pg.is_visible('#tuneGo') and not shown)
    played='{"gold":77}';pg.evaluate("text=>localStorage.setItem('marble-save',text)",played);pg.reload();ready(pg)
    gold=pg.evaluate("()=>proto.SAVE.gold");pg.evaluate("()=>proto.gain(5)");pg.wait_for_function("localStorage.getItem('marble-save-next')")
    ok('/next has its own save and leaves the real one alone',gold==0 and pg.evaluate("localStorage.getItem('marble-save')")==played)
    ok(f'nothing is missing {missing}',not missing);ok(f'no page errors {errs}',not errs)
    b.close()
subprocess.run(['node','scripts/web.mjs'],cwd=ROOT,check=True,env={**os.environ,'BLOG_DIR':'no-posts'});ok('without posts there is no blog and no link to it',not (ROOT/'_site/blog').exists() and 'blog' not in (ROOT/'_site/index.html').read_text())
sys.exit(bool(bad))
