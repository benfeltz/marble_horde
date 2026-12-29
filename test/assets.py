"""The asset system: every format loads from our own files, bad files fall back, odd scales are fixed, the horde stays one draw call."""
from playwright.sync_api import sync_playwright
from page import serve, ready, ROOT
import os, subprocess
os.chdir(ROOT); os.makedirs('shots',exist_ok=True)
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=ARGS);bad=[];U=serve()
    def T(name,v,ok):
        print(('ok  ' if ok(v) else 'FAIL'),name,v);bad.append(name) if not ok(v) else None
    def page(url,routes=(),js=''):
        pg=b.new_page(viewport={'width':390,'height':780});pg.errs=[];pg.urls=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)));pg.on('request',lambda q:pg.urls.append(q.url))
        for pat,f in routes:pg.route(pat,f)
        pg.add_init_script('window.__manual=true;'+js);pg.goto(url);ready(pg);return pg
    PLAY='()=>{const {S,M}=proto;proto.setMode("dungeon");proto.begin();S.floor=3;proto.descend();const m=proto.D.rooms.find(r=>r.id&&r!==proto.D.exit);Object.assign(M,{x:m.cx+4,z:m.cz+4,y:m.y+2,fall:0});for(let i=0;i<70;i++){S.hp=5;S.safe=9;proto.update(1/60);proto.render()}return S.on}'
    pg=page(U)
    T('shipped art all loads',pg.evaluate('()=>[proto.assets.problems,proto.assets.group("core").filter(k=>!proto.assets.has(k))]'),lambda v:v==[[],[]])
    T('nothing comes from another site',[u for u in pg.urls if '127.0.0.1' not in u and not u.startswith(('data:','blob:'))],lambda v:v==[])
    T('each file fetched once',max(pg.urls.count(u) for u in pg.urls if '/assets/' in u),lambda v:v==1)
    T('decoders stay home until needed',[u for u in pg.urls if u.endswith('.wasm')],lambda v:v==[])
    T('horde is instanced',pg.evaluate('()=>[proto.hordeS.mesh.isInstancedMesh,proto.hordeS.mesh.material.map===proto.assets.texture("sprite.horde"),!!proto.landMat.map]'),lambda v:v==[True,True,True])
    T('props appear',pg.evaluate('()=>{proto.begin();return proto.props.count}'),lambda v:v>=12)
    T('plays with art',pg.evaluate(PLAY),lambda v:v);pg.screenshot(path='shots/a1.png')
    L='''async(o)=>{const A=proto.assets;Object.assign(A.manifest.assets,o);const k=Object.keys(o);let seen=0;await A.preload(k,p=>seen=p);const r={};for(const id of k){const f=A.geometry(id),t=A.texture(id);if(f){f.geometry.computeBoundingBox();const b=f.geometry.boundingBox;r[id]=[f.geometry.attributes.position.count,+(b.max.y-b.min.y).toFixed(2),+Math.abs(b.min.y).toFixed(2),+Math.abs(b.max.x+b.min.x).toFixed(2)]}else r[id]=t?[t.isCompressedTexture===true,t.image.width]:null}return [r,seen]}'''
    F='../test/fixtures/'
    v=pg.evaluate(L,{'plain':{'src':'models/imp.glb','height':2},'draco':{'src':F+'imp-draco.glb','height':2},'meshopt':{'src':F+'imp-meshopt.glb','height':2},'ktx2':{'src':F+'stone.ktx2'}});r=v[0]
    T('draco, meshopt and plain agree',[r['plain'],r['draco'],r['meshopt']],lambda v:all(q and abs(q[1]-2)<.02 and q[2]<.02 and q[3]<.02 for q in v) and abs(v[1][0]-v[0][0])<400 and v[2][0]>1800)
    T('ktx2',r['ktx2'],lambda v:v and v[1]==256)
    T('decoders come from our own files',sorted({u.split('/marble_horde/')[1] for u in pg.urls if 'decoder' in u or 'transcoder' in u}),lambda v:len(v)>=3 and all(u.startswith('vendor/') for u in v))
    n=pg.evaluate('''async()=>{const {normalize}=await import('./src/assets.js'),T=await import('three');const m=new T.Mesh(new T.BoxGeometry(100,300,50));m.position.set(40,-700,9);const g=normalize(m,{height:1.5,yaw:90});g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g);return [b.min.x,b.max.x,b.min.y,b.max.y,b.min.z,b.max.z].map(v=>+v.toFixed(3))}''')
    T('a 300-unit off-centre model is fixed',n,lambda v:v==[-.125,.125,0,1.5,-.25,.25])
    T('model copies share memory',pg.evaluate('async()=>{await proto.assets.load("prop.brazier");const g=k=>{let r;k.traverse(o=>{if(o.isMesh)r=o.geometry});return r};const a=proto.assets.model("prop.brazier"),b=proto.assets.model("prop.brazier");return [a!==b,g(a)===g(b)]}'),lambda v:v==[True,True])
    T('missing and broken files return null',pg.evaluate(L,{'gone':{'src':'models/nope.glb'},'junk':{'src':'manifest.json','type':'model'}}),lambda v:v==[{'gone':None,'junk':None},1])
    T('no page errors',pg.errs,lambda v:v==[])
    g=page(U,[('**/horde.webp',lambda r:r.fulfill(status=404)),('**/chests.webp',lambda r:r.fulfill(status=404)),('**/brazier.webp',lambda r:r.fulfill(status=404))]);T('missing pictures fall back to built-in shapes',[g.evaluate(PLAY),g.evaluate('()=>[proto.hordeS,proto.chestS,proto.crowd.count>0]'),g.errs],lambda v:v==[True,[None,None,True],[]]);g.close()
    for name,routes,q in [('art switched off',[],'window.__noArt=true'),('no manifest',[('**/manifest.json',lambda r:r.abort())],''),('every model corrupt',[('**/*.glb',lambda r:r.fulfill(body='not a model'))],''),('textures and sounds 404',[('**/*.webp',lambda r:r.fulfill(status=404)),('**/*.m4a',lambda r:r.fulfill(status=404))],'')]:
        g=page(U,routes,q);T('still plays: '+name,[g.evaluate(PLAY),g.errs],lambda v:v==[True,[]]);g.screenshot(path='shots/a2.png') if q else None;g.close()
    subprocess.run(['node','scripts/build.mjs'],check=True)
    g=page(serve(ROOT/'www').replace('/marble_horde/','/'));T('the packaged app folder plays on its own',[g.evaluate(PLAY),g.errs,g.evaluate('()=>proto.assets.problems')],lambda v:v==[True,[],[]])
    c=b.new_context();g=c.new_page();g.add_init_script("""window.__log=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Haptics:{impact:async o=>{__log.push(o.style)}},Preferences:{get:async()=>({value:JSON.stringify({pts:42,own:['quake'],cls:'mage'})}),set:async o=>{__log.push(o.key)}}}}""")
    g.goto(U);ready(g);g.wait_for_timeout(200);T('native: save restored, haptics fire',g.evaluate('()=>{const v=[proto.SAVE.pts,proto.SAVE.cls];proto.begin();proto.S.safe=0;proto.hurt();return [...v,__log.includes("HEAVY")]}'),lambda v:v==[42,'mage',True])
    print('bad',bad);assert not bad;b.close()
