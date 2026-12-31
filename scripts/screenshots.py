"""Takes the App Store and website pictures from the real game: python3 scripts/screenshots.py OUTDIR [NAME...]
Name some (1-horde 4-arena) to take only those; several copies can run at once.
Writes 1290x2796 PNGs (Apple's 6.7 and 6.9 inch size). Needs Playwright and Chrome, like the tests."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'test'))
from playwright.sync_api import sync_playwright
from page import serve
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
LIB = r'''()=>{const P=proto,{S,M,inp}=P;
  window.push=(x,z)=>{const l=Math.hypot(x,z)||1;inp.tilt=true;inp.tx=(x-z)/l*.7071;inp.ty=(-x-z)/l*.7071};
  window.near=()=>{let e=null,bd=1e9;for(const q of P.E)if(!q.mode&&!q.gone){const l=Math.hypot(q.x-M.x,q.z-M.z);if(l<bd&&l>1){bd=l;e=q}}return e};
  window.hunt=()=>{const e=near();if(e)push(e.x-M.x,e.z-M.z);else push(8-M.x,-M.z)};
  window.start=(cls,floor,picks)=>{P.setMode('dungeon');P.setClass(cls);P.begin();S.floor=floor-1;P.descend();S.level=floor*2;for(const k of picks)P.LV[k]=1;P.applyUps();proto.choice.open=false};
  window.play=(n,f,keep=4)=>{for(let i=0;i<n;i++){if(proto.choice.open)return;S.hp=Math.max(S.hp,keep);if(f)f(i);P.update(1/60);P.render()}};
  window.action=k=>{proto.powerTimers.rush=6;let n=0;do play(1,hunt);while(n++<1500&&(proto.powerTimers.rush=Math.max(proto.powerTimers.rush,1),P.E.filter(e=>e.mode===1&&e.t<.6&&Math.hypot(e.x-M.x,e.z-M.z)<9).length<k||Math.hypot(M.vx,M.vz)<11))};   // full speed with bodies in the air
  window.quiet=()=>{document.getElementById('pop').style.transition='none';document.getElementById('pop').style.opacity=0}}'''
SEED = 's=>{Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}}'   # after loading, which uses up a different number of them each time
# name, seed, what to do. Each ends on the frame to photograph.
SCENES = [
    ('1-horde', 7, '''()=>{const {S,M}=proto;start('mage',2,['fire','split','magnet']);const m=proto.D.rooms.find(m=>m.id&&m!==proto.D.exit&&m.kind==='ring')||proto.D.rooms[1];Object.assign(M,{x:m.cx+3,z:m.cz+3,y:m.y+2,vx:0,vz:0,fall:0});play(110,()=>{const a=S.time*2.2;push(Math.cos(a),Math.sin(a))});action(6);quiet()}'''),
    ('2-boss', 4, '''()=>{const {S,M}=proto;start('bruiser',6,['quake']);const m=proto.D.exit;for(const e of proto.E)if(e.kind==='boss')m.alive--;proto.E.length=0;const e=proto.spawnBoss(m,{move:'charge',attack:'rings',weak:'back',twist:'rage'});Object.assign(M,{x:m.cx+6,z:m.cz+7,y:m.y+2,vx:0,vz:0,fall:0});e.hp*=.7;let n=0;play(60);while(e.st!=='aim'&&n++<500)play(1,()=>push(e.x-M.x+3,M.z-e.z-3));play(26,()=>push(1,-1));quiet()}'''),
    ('3-downhill', 4, '''()=>{const {S,M}=proto;start('archer',6,[]);proto.bonus();const g=proto.D.segs[0];let n=0;while(S.combo<7&&n++<900)play(1,()=>{const e=near(),g=proto.D.segs[Math.max(0,proto.roomAt(M.x,M.z))];e&&Math.hypot(e.x-M.x,e.z-M.z)<9?push(e.x-M.x,e.z-M.z):push(g.ax?1:0,g.ax?0:1)});quiet()}'''),
    ('4-arena', 47, '''()=>{const {S,M}=proto;let i=0;do{start('guardian',5,['heavy','magnet'])}while(!proto.D.door&&i++<60);proto.enterDen();play(150);proto.den.wave=5;proto.den.queue=0;proto.den.rest=.01;proto.E.length=0;let n=0;while((proto.den.queue||n<200)&&n++<700)play(1,hunt,5);action(6);quiet()}'''),
    ('5-skills', 9, '''()=>{const {S,M}=proto;start('mage',10,['fire','split']);const m=proto.D.rooms[1];Object.assign(M,{x:m.cx+3,z:m.cz+3,y:m.y+2,vx:0,vz:0,fall:0});play(200,hunt);S.xp=proto.xpNeed();proto.update(1/60);for(let i=0;i<40;i++)proto.render();quiet()}'''),
]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-gl=angle', '--use-angle=metal' if sys.platform == 'darwin' else '--use-angle=swiftshader', '--no-sandbox']); url = serve()
    for name, seed, go in [s for s in SCENES if not sys.argv[2:] or s[0] in sys.argv[2:]]:
        pg = b.new_page(viewport={'width': 430, 'height': 932}, device_scale_factor=3); pg.on('pageerror', lambda e: sys.exit(f'{name}: {e}'))
        pg.add_init_script(f"window.__manual=true;{{let s={seed};Math.random=()=>{{s=(s*16807)%2147483647;return s/2147483647}}}}")
        pg.goto(url); pg.wait_for_function('window.proto&&proto.assets.ready', timeout=8000)
        pg.evaluate("()=>{for(let f=1;f<8;f++)proto.assets.preload(proto.assets.group('floor.'+f))}"); pg.wait_for_timeout(900)
        pg.evaluate(LIB); pg.evaluate(SEED, seed); pg.evaluate(go); pg.wait_for_timeout(250); pg.evaluate('()=>proto.render()')
        pg.screenshot(path=str(OUT / f'{name}.png')); pg.close(); print(name)
    b.close()
