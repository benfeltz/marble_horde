"""Cosmetic packs: the shipped ones are sound, a new pack or a swapped mesh needs no code, and a bad one does no harm."""
import json,os,shutil,subprocess,sys,tempfile
from playwright.sync_api import sync_playwright
from page import serve,ready,ROOT
os.chdir(ROOT);bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
r=subprocess.run(['node','scripts/check-packs.mjs'],capture_output=True,text=True);T('the shipped packs pass the check',(r.stdout+r.stderr).strip(),lambda v:r.returncode==0)
classic=json.load(open('assets/packs/classic/pack.json'));IDS=['archer','mage','bruiser','guardian','party','cap','santa','pirate','halo','crown','cape_red','cape_race','banner','cape_royal','tinsel','scarf','ribbons','flowers','swirl','stars','fireworks']
T('nothing people may own has gone or changed its id',[i for i in IDS if i not in [x['id'] for x in classic['items']]],lambda v:v==[])
# the checker notices each kind of mistake
D=tempfile.mkdtemp()
for f in('src','scripts','assets'):shutil.copytree(f,D+'/'+f,ignore=lambda d,n:[x for x in n if x.endswith(('.m4a','.webp')) and 'packs' not in d])
def check(items,files=()):
    d=D+'/assets/packs/demo';shutil.rmtree(d,ignore_errors=True);os.makedirs(d);json.dump({'format':1,'name':'Demo','items':items},open(d+'/pack.json','w'))
    for f in files:shutil.copy('assets/packs/classic/cap.glb',d+'/'+f)
    r=subprocess.run(['node','scripts/check-packs.mjs','demo'],cwd=D,capture_output=True,text=True);return r.stderr if r.returncode else 'fine'
H={'id':'demo.hat','slot':'hat','name':'Hat','cost':10,'mesh':'a.glb'}
for n,items,files,say in[('a good item',[H],['a.glb'],'fine'),('a missing file',[H],[],'a.glb is missing'),('a file nothing uses',[H],['a.glb','b.glb'],'nothing uses b.glb'),('an id without the pack name',[{**H,'id':'hat'}],['a.glb'],'must start with'),('the same id twice',[H,H],['a.glb'],'id is taken'),
    ('no price',[{k:v for k,v in H.items() if k!='cost'}],['a.glb'],'exactly one of'),('a file somewhere else',[{**H,'mesh':'../classic/cap.glb'}],[],'must be a .glb beside'),('a cloth picture that is missing',[{'id':'demo.c','slot':'back','name':'C','cost':1,'kind':'cape','colour':'#ffffff','trim':'#ffffff','picture':'c.webp'}],[],'c.webp is missing'),('a picture of the wrong sort',[{'id':'demo.c','slot':'back','name':'C','cost':1,'kind':'cape','colour':'#ffffff','trim':'#ffffff','picture':'c.png'}],[],'must be a .webp'),('a bad colour',[{'id':'demo.c','slot':'back','name':'C','cost':1,'kind':'cape','colour':'red','trim':'#ffffff'}],[],'not a colour'),('too many triangles',[{'id':'demo.w','slot':'wrap','name':'W','cost':1,'kind':'wrap','tails':[{'length':3,'pieces':[{'mesh':'a.glb','count':100}]}]}],['a.glb'],'triangles, over')]:
    T('the check: '+n,check(items,files).strip()[-90:],lambda v,say=say:say in check(items,files))
shutil.rmtree(D)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal'] if sys.platform=='darwin' else []);url=serve();man=json.load(open('assets/manifest.json'))
    def page(save,routes=()):
        pg=b.new_context(viewport={'width':390,'height':780}).new_page();pg.er=[];pg.on('pageerror',lambda e:pg.er.append(str(e)))
        for pat,f in routes:pg.route(pat,f)
        pg.add_init_script("performance.setResourceTimingBufferSize(2000);window.__manual=true;localStorage.setItem('marble-save',%s)"%json.dumps(json.dumps(save)));pg.goto(url);ready(pg);return pg
    js=lambda o:(lambda r:r.fulfill(body=json.dumps(o),content_type='application/json'));glb=lambda f:(lambda r:r.fulfill(body=open(f,'rb').read()))
    SEE='''async ids=>{const P=proto;await P.closet.load(ids);P.render();const size=o=>{if(!o)return null;o.updateWorldMatrix(true,true);let lo=[9,9,9],hi=[-9,-9,-9],n=0;o.traverse(m=>{if(!m.isMesh)return;n++;const a=m.geometry.attributes.position,v=m.position.clone();for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);v.applyMatrix4(P.hats.group.matrixWorld.clone().invert()).toArray().forEach((x,k)=>{lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)})}});return {parts:n,low:+lo[1].toFixed(2),high:+(hi[1]-lo[1]).toFixed(2)}};return [P.hats.on,size(P.hats.part)]}'''
    # a mesh is only fetched when something needs it
    pg=page({'cls':'mage'});got=[];pg.on('request',lambda q:got.append(q.url))
    T('the start fetches the class hats and no more',pg.evaluate("()=>performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()).filter(n=>n.endsWith('.glb')).sort()"),lambda v:v==['archer.glb','bruiser.glb','guardian.glb','mage.glb'])
    pg.click('#shopGo');pg.wait_for_function("document.querySelectorAll('#items img').length===17",timeout=60000);T('the shop fetches the rest, and every card gets its picture',len(got)>=15,lambda v:v);T('no errors',[pg.er,pg.evaluate('()=>proto.assets.problems')],lambda v:v==[[],[]]);pg.close()
    # swapping a mesh: the crown becomes a big textured-style model from elsewhere, sized by the pack
    swap=json.loads(json.dumps(classic));next(i for i in swap['items'] if i['id']=='crown')['mesh']={'src':'crown.glb','height':.6,'yaw':90,'at':[0,.05,0]}
    pg=page({'cls':'mage','have':['crown'],'wear':{'hat':'crown'}},[('**/classic/pack.json',js(swap)),('**/classic/crown.glb',glb('test/fixtures/imp-meshopt.glb'))])
    T('a swapped mesh is worn at the size and place the pack says',pg.evaluate(SEE,['crown']),lambda v:v[0]=='crown' and abs(v[1]['high']-.6)<.03 and abs(v[1]['low']-.05)<.03);pg.close()
    # a second pack, with one of everything and some mistakes in it
    demo={'format':1,'name':'Demo','items':[{'id':'demo.hat','slot':'hat','name':'Tall hat','cost':90,'mesh':{'src':'hat.glb','height':1}},{'id':'demo.wings','slot':'back','name':'Wings','cost':80,'mesh':{'src':'hat.glb','at':[0,0,-.6],'tilt':[90,0,0]}},{'id':'demo.cape','slot':'back','name':'Class cape','cost':70,'kind':'cape','colour':'class','trim':'#ffffff'},
        {'id':'demo.tail','slot':'wrap','name':'Chain','cost':60,'kind':'wrap','tails':[{'length':2,'pieces':[{'mesh':'hat.glb','count':6,'size':.2,'colours':['class']}]}]},{'id':'demo.orb','slot':'inside','name':'Orb','cost':50,'kind':'glass','mesh':{'src':'hat.glb','height':.5,'at':[0,-.25,0]}},
        {'id':'demo.lost','slot':'hat','name':'Lost','cost':40,'mesh':'lost.glb'},{'id':'crown','slot':'hat','name':'Fake crown','cost':1,'mesh':'hat.glb'},{'id':'demo.bad','slot':'nose','name':'Nose','cost':1,'mesh':'hat.glb'}]}
    R=[('**/manifest.json',js({**man,'packs':['classic','demo','nowhere']})),('**/demo/pack.json',js(demo)),('**/demo/hat.glb',glb('assets/packs/classic/cap.glb'))]
    all_=['demo.hat','demo.wings','demo.cape','demo.tail','demo.orb','demo.lost'];pg=page({'cls':'mage','gold':1000,'have':all_,'wear':{'hat':'demo.hat'}},R);ev=pg.evaluate
    T('a new pack is in the shop, mistakes are left out',ev("()=>{proto.wardrobe.open(true);const r=[...document.querySelectorAll('#items [data-item]')].map(e=>e.dataset.item).filter(i=>i.startsWith('demo')||i==='crown');const c=[...document.querySelectorAll('[data-item=crown] b')].map(e=>e.textContent);proto.wardrobe.close();return [r,c]}"),lambda v:sorted(v[0])==sorted(all_+['crown']) and v[1]==['Crown'])
    T('its hat is worn',ev(SEE,all_),lambda v:v[0]=='demo.hat' and abs(v[1]['high']-1)<.03)
    T('every kind works from data alone',ev("()=>{const P=proto,n=w=>{P.SAVE.wear=w;P.render();return [P.gear.parts.length,P.gear.ropes.length,P.gear.glass.length]};return [n({back:'demo.wings'}),n({back:'demo.cape'}),n({wrap:'demo.tail'}),n({inside:'demo.orb'})]}"),lambda v:v==[[1,0,0],[1,0,0],[2,1,0],[2,0,2]])
    T('a missing mesh becomes a plain cap',ev("()=>{const P=proto;P.SAVE.wear={hat:'demo.lost'};P.render();return [P.hats.on,P.hats.group.children.length]}"),lambda v:v==['demo.lost',1])
    T('no page errors',pg.er,lambda v:v==[]);pg.close()
    # packs that can't be read at all
    # cloth pictures: worn when there, plain colours when not
    CLOTH="async()=>{const P=proto,o=[];await P.closet.load(['cape_red','ribbons']);for(const w of[{back:'cape_red'},{wrap:'ribbons'}]){P.SAVE.wear=w;P.render();let n=0,plain=0;for(const p of P.gear.parts)p.traverse(m=>{if(m.isMesh&&!m.userData.shared&&m.material.vertexColors){m.material.map?n++:plain++}});o.push([n,plain])}return o}"
    for n,routes,ok in[('cloth wears its picture',[],lambda v:v==[[1,0],[3,0]]),('without the pictures it keeps its plain colours',[('**/classic/*.webp',lambda r:r.fulfill(status=404))],lambda v:v==[[0,1],[0,3]])]:
        pg=page({'cls':'mage','have':['cape_red','ribbons']},routes);T(n,pg.evaluate(CLOTH),ok);T('no page errors',pg.er,lambda v:v==[]);pg.close()
    S={'cls':'archer','gold':7,'have':['cap','crown'],'wear':{'hat':'cap'}};pg=page(S,[('**/pack.json',lambda r:r.fulfill(status=404))])
    T('without any packs the game still plays, and nothing you own is lost',pg.evaluate("()=>{const P=proto;P.setMode('dungeon');P.begin();for(let i=0;i<30;i++){P.update(1/60);P.render()}P.wardrobe.open();P.wardrobe.close();P.endRun('x',0);const s=JSON.parse(localStorage.getItem('marble-save'));return [s.have,s.wear,P.hats.group.children.length]}"),lambda v:v==[['cap','crown'],{'hat':'cap'},1]);T('no page errors',pg.er,lambda v:v==[]);pg.close()
    b.close()
print('bad',bad);sys.exit(1 if bad else 0)
