"""A save from 1.0 still loads: everything bought, earned, worn and switched is there, and it survives being saved again.
test/fixtures/save-1.0.json was written by 1.0 itself. Never change it; add a new file for a new version."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import json, os

os.chdir(ROOT)
old = json.load(open('test/fixtures/save-1.0.json'))
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 780})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script("window.__manual=true;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save',%s)" % json.dumps(json.dumps(old)))
    pg.goto(serve())
    ready(pg)
    now = pg.evaluate('()=>JSON.parse(JSON.stringify(proto.SAVE))')
    lost = {k: (v, now.get(k)) for k, v in old.items() if now.get(k) != v}
    print('kept', sorted(old), 'lost', lost)
    assert not lost, lost
    worn = pg.evaluate("()=>Object.fromEntries(Object.keys(proto.SAVE.wear).map(s=>[s,proto.worn(proto.SAVE,s)]))")
    print('wearing', worn)
    assert worn == old['wear'], worn
    # play a moment, collect a coin's worth, and look at what gets written
    again = pg.evaluate("()=>{proto.begin();for(let i=0;i<60;i++){proto.update(1/60);proto.render()}proto.endRun('Run over');return JSON.parse(localStorage.getItem('marble-save'))}")
    assert again['have'] == old['have'] and again['own'] == old['own'] and again['wear'] == old['wear'], again
    assert again['gold'] >= old['gold'] and again['stats']['runs'] == old['stats']['runs'] + 1, again
    b.close()
print('errors', errors)
assert not errors, errors
