"""Recorded runs: a script plays the same seeded runs as when they were recorded, and everything must come out the same.
For work that shouldn't change the game. If you changed it on purpose, record again: just record (or name runs: just record mage)"""
from playwright.sync_api import sync_playwright
from page import serve, ROOT
import json, os, sys

os.chdir(ROOT)
BOOK = 'test/fixtures/runs.json'
FIELDS = 'time floor place x y z vx vz hp ko xp lvl gold enemies enemySum shots random'.split()
RUNS = {
    'archer': dict(mode='dungeon', cls='archer', seed=11, seconds=150, skills=True),
    'mage': dict(mode='dungeon', cls='mage', seed=22, seconds=150, skills=True),
    'bruiser': dict(mode='dungeon', cls='bruiser', seed=33, seconds=150, skills=True),
    'guardian': dict(mode='dungeon', cls='guardian', seed=44, seconds=150, skills=True),
    'beginner': dict(mode='dungeon', cls='archer', seed=55, seconds=150, skills=False, god=False),
    'dies': dict(mode='dungeon', cls='mage', seed=56, seconds=150, skills=False, floor=8, god=False),
    'boss': dict(mode='dungeon', cls='bruiser', seed=66, seconds=150, skills=True, floor=3),
    'deep': dict(mode='dungeon', cls='guardian', seed=77, seconds=150, skills=True, floor=8),
    'deepest': dict(mode='dungeon', cls='mage', seed=78, seconds=150, skills=True, floor=12),
    'lab': dict(mode='lab', cls='bruiser', seed=79, seconds=60, skills=True),
    'arena': dict(mode='arena', cls='mage', seed=88, seconds=120, skills=True),
    'den': dict(mode='dungeon', cls='archer', seed=99, seconds=120, skills=True, floor=4, den=True),
    'waves': dict(mode='dungeon', cls='guardian', seed=106, seconds=150, skills=True, floor=4, den=True, stay=True),
    'daily': dict(mode='daily', cls='archer', seed=12, seconds=90, skills=False),
}
args = [a for a in sys.argv[1:] if a != '--record']
record = '--record' in sys.argv
names = args or list(RUNS)
book = json.load(open(BOOK)) if os.path.exists(BOOK) else {}
bad, errors = [], []

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    url = serve()
    for name in names:
        pg = b.new_page(viewport={'width': 390, 'height': 780})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.add_init_script("window.__manual=window.__noArt=true;Date.now=()=>1798000000000;localStorage.setItem('marble-save',JSON.stringify({stats:{runs:5},taught:true}))")
        pg.goto(url)
        pg.wait_for_function('window.proto')
        pg.evaluate('()=>proto.artReady')
        pg.add_script_tag(path='test/replay.js')
        log = pg.evaluate('o=>replay(o)', RUNS[name])
        pg.close()
        end = dict(zip(FIELDS, log[-1]))
        said = f"{name}: {end['time']:.0f} s, floor {end['floor']}, {end['ko']} smashed, been in {sorted({row[2] for row in log})}"
        if record:
            book[name] = log
            print('recorded', said)
            continue
        was = book.get(name, [])
        if log == was:
            print('ok  ', said)
            continue
        bad.append(name)
        print('FAIL', said)
        i = next((i for i, (x, y) in enumerate(zip(was, log)) if x != y), min(len(was), len(log)))
        if i < len(was) and i < len(log):
            print(f'     first difference about {i * 2} s in:', {f: (x, y) for f, x, y in zip(FIELDS, was[i], log[i]) if x != y}, '(recorded, now)')
        else:
            print(f'     recorded {len(was)} entries, now {len(log)}')
    b.close()
if record:
    with open(BOOK, 'w') as f:
        f.write('{\n' + ',\n'.join(f'"{n}": [\n' + ',\n'.join(json.dumps(row, separators=(',', ':')) for row in book[n]) + ']' for n in RUNS if n in book) + '\n}\n')
print('errors', errors)
assert not bad and not errors, (bad, errors)
