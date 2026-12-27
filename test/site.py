"""Builds the public website, checks nothing is missing, then follows Play into the game."""
import subprocess,sys
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright
from page import ROOT,serve,ready
subprocess.run(['node','scripts/web.mjs'],cwd=ROOT,check=True)
bad=[];errs=[]
def ok(name,v):
    print('ok  ' if v else 'FAIL',name)
    if not v:bad.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal' if sys.platform=='darwin' else '--use-angle=swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844});missing=[]
    pg.on('response',lambda r:missing.append(r.url) if r.status>=400 and 'favicon' not in r.url else None);pg.on('pageerror',lambda e:errs.append(str(e)))
    url=serve(ROOT/'_site');pg.goto(url)
    broken=pg.evaluate("async()=>{const o=[];for(const i of document.images){i.loading='eager';await i.decode().catch(()=>o.push(i.src))}return o}")
    ok(f'every picture loads {broken}',not broken)
    ok('no sideways scrolling',pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    ok('every menu link has its section',pg.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].every(a=>document.querySelector(a.getAttribute('href')))"))
    share=pg.get_attribute('meta[property="og:image"]','content');ok('the share picture exists',(ROOT/'_site'/share.split('marblehorde.app/')[-1]).is_file())
    HERO="()=>{const v=document.querySelector('.hero video');return [v.classList.contains('on'),v.currentSrc.split('/').pop()]}"
    pg.wait_for_timeout(500);ok('a phone keeps the still picture',pg.evaluate(HERO)==[False,''])
    for motion in('no-preference','reduce'):
        c=b.new_context(viewport={'width':1280,'height':800},reduced_motion=motion);w=c.new_page();w.goto(url)
        if motion=='reduce':w.wait_for_timeout(500);ok('so does anyone who asked for less motion',w.evaluate(HERO)==[False,''])
        else:w.wait_for_selector('.hero video.on',timeout=15000);ok('on a wide screen the picture moves',w.evaluate(HERO)==[True,'hero.mp4'])
        c.close()
    pg.click('a.go');ready(pg)
    ok('Play opens the game at /play',pg.url==urljoin(url,'play/'))
    ok(f'nothing is missing {missing}',not missing);ok(f'no page errors {errs}',not errs)
    b.close()
sys.exit(bool(bad))
