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
    # iOS cleared the browser's storage: the copy in the iPhone app comes back, and stays there
    app = b.new_context(viewport={'width': 390, 'height': 780}).new_page()
    app.on('pageerror', lambda e: errors.append(str(e)))
    app.add_init_script("""window.__manual=true;window.copy=%s;
        const Preferences={get:async()=>({value:copy}),set:async o=>{copy=o.value},remove:async()=>{copy=null}};
        window.Capacitor={isNativePlatform:()=>true,Plugins:{Preferences}}""" % json.dumps(json.dumps(old)))
    app.goto(serve())
    ready(app)
    app.wait_for_function('proto.SAVE.pts===%d' % old['pts'], timeout=5000)
    back, copy, shown = app.evaluate("()=>[JSON.parse(localStorage.getItem('marble-save')),JSON.parse(copy),document.getElementById('purseN').textContent]")
    assert all(back[k] == copy[k] == old[k] for k in ('pts', 'gold', 'own', 'have', 'wear', 'cls')), (back, copy)
    assert shown.replace(',', '') == str(old['gold']), shown
    print('brought back', back['pts'], 'points and', back['gold'], 'gold')
    # a damaged save doesn't stop the game from starting
    hurt = b.new_context(viewport={'width': 390, 'height': 780}).new_page()
    hurt.on('pageerror', lambda e: errors.append(str(e)))
    hurt.add_init_script("window.__manual=true;localStorage.setItem('marble-save','{\"own\":null,\"pts\":6}')")
    hurt.goto(serve())
    ready(hurt)
    assert hurt.evaluate("()=>{proto.begin();proto.update(1/60);proto.render();return [proto.S.on,proto.SAVE.pts]}") == [True, 6]
    b.close()
print('errors', errors)
assert not errors, errors
