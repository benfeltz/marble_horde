"""The character sheet: what you own, what you wear, and that you can always go back to the default look."""
import json,sys
from playwright.sync_api import sync_playwright
from page import serve,ready
bad=[]
def T(n,v,ok):
    r=ok(v);print('ok  ' if r else 'FAIL',n,v)
    if not r:bad.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-gl=angle','--use-angle=metal'] if sys.platform=='darwin' else []);er=[];url=serve()
    def page(save,w=390,h=780):
        c=b.new_context(viewport={'width':w,'height':h});pg=c.new_page();pg.on('pageerror',lambda e:er.append(str(e)))
        pg.add_init_script("window.__manual=true;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save',%s)"%json.dumps(json.dumps(save)));pg.goto(url);ready(pg);pg.evaluate('()=>proto.closet.load([...document.querySelectorAll("#classes button")].map(b=>b.id.slice(2)).concat(proto.SAVE.have)).then(()=>0)');return pg
    HAT="()=>{proto.render();return proto.hats.on?[proto.hats.on]:[]}";tap=lambda pg,i:pg.click(f'[data-item={i}]')
    pg=page({'pts':3,'own':['heavy'],'cls':'mage'});ev=pg.evaluate
    T('a save from before the wardrobe still works',[ev(HAT),ev("()=>[proto.SAVE.have,proto.SAVE.wear,proto.SAVE.pts]")],lambda v:v==[['mage'],[[],{},3]])
    pg.click('#sheetGo');T('it opens with your marble in it',ev("()=>[!document.getElementById('sheet').hidden,document.querySelectorAll('#sheetV canvas').length,document.getElementById('sheetC').textContent]"),lambda v:v==[True,1,'Mage'])
    T('the class hats show from the start, but only as something to earn',ev("()=>[...document.querySelectorAll('#items [data-item]')].map(e=>e.dataset.item+(e.classList.contains('off')?'-':''))"),lambda v:v==['class','none','archer-','mage-','bruiser-','guardian-'])
    tap(pg,'bruiser');T('tapping one says how to earn it',[ev(HAT),ev("()=>document.getElementById('sheetC').textContent")],lambda v:v==[['mage'],'Reach floor 2 as the Bruiser'])
    T('and goes on saying it when the pictures arrive',ev("()=>{proto.wardrobe.draw();return document.getElementById('sheetC').textContent}"),lambda v:v=='Reach floor 2 as the Bruiser')
    ev("()=>{proto.SAVE.have.push('bruiser','guardian');proto.wardrobe.draw()}")
    tap(pg,'none');T('no hat',ev(HAT),lambda v:v==[])
    tap(pg,'bruiser');T("another class's hat",ev(HAT),lambda v:v==['bruiser'])
    ev("()=>proto.setClass('guardian')");T('a hat you chose stays when you change class',ev(HAT),lambda v:v==['bruiser'])
    ev("()=>proto.wardrobe.draw()");tap(pg,'guardian');ev("()=>proto.setClass('mage')");T('your own class hat stays on too, if you picked it',ev(HAT),lambda v:v==['guardian'])
    ev("()=>proto.wardrobe.draw()");tap(pg,'class');T('back to the class hat',ev(HAT),lambda v:v==['mage'])
    ev("()=>proto.setClass('archer')");T('and then it follows the class again',ev(HAT),lambda v:v==['archer'])
    ev("()=>proto.wardrobe.wear('cap')");T('you cannot wear what you do not own',ev(HAT),lambda v:v==['archer'])
    ev("async()=>{proto.SAVE.have.push('cap');await proto.closet.load(['cap']);proto.wardrobe.draw()}");tap(pg,'cap');T('the cap takes the class colour',[ev(HAT),ev("()=>[(()=>{let c;proto.hats.part.traverse(o=>{if(o.material?.name==='class')c=o.material.color.getHexString()});return c})(),proto.CLS.archer.col]")],lambda v:v[0]==['cap'] and '#'+v[1][0]==v[1][1])
    pg.click('#sheetX');T('closing lets go of the drawing surface',ev("()=>document.querySelectorAll('#sheetV canvas').length"),lambda v:v==0)
    for i in range(12):pg.click('#sheetGo');pg.click('#sheetX')
    T('opening it many times does no harm to the game',ev("()=>[proto.ren.getContext().isContextLost(),document.getElementById('start').hidden]"),lambda v:v==[False,False])
    pg.reload();ready(pg);T('your choice is kept',ev(HAT),lambda v:v==['cap'])
    ev("()=>{const P=proto;P.setMode('dungeon');P.begin();Object.assign(P.S,{floor:6,ko:50,best:12,bosses:1});P.endRun('x',0);window.h1=[P.S.hat,P.SAVE.have.includes('archer')];P.begin();Object.assign(P.S,{floor:2,ko:10,best:4});P.endRun('x',0)}")
    T('a run earns the hat of its class, once',ev("()=>[...h1,proto.S.hat]"),lambda v:v==['Archer',True,''])
    T('but not one that ends on floor 1, or in the arena',ev("()=>{const P=proto,n=()=>P.SAVE.have.includes('mage');P.setClass('mage');P.begin();P.endRun('x',0);const a=n();Object.assign(proto.T,{mines:0,dark:0});P.setMode('arena');P.begin();P.S.floor=5;P.endRun('x',0);const b=n();P.setMode('dungeon');P.setClass('archer');P.S.dead=false;return [a,b]}"),lambda v:v==[False,False])
    T('lifetime numbers add up',ev("()=>proto.SAVE.stats"),lambda v:v=={'floor':6,'combo':12,'bosses':1,'ko':60,'runs':4})
    q=page({'pts':9,'gold':500,'cls':'archer'});e=q.evaluate;GO="()=>[document.getElementById('sheetB').textContent,document.getElementById('sheetB').disabled]"
    q.click('#shopGo');T('the shop asks you to choose first',e(GO),lambda v:v==['Choose something',True])
    tap(q,'santa');T('trying on is free and does not change what you wear',[e(HAT),e("()=>[proto.SAVE.gold,proto.wardrobe.look().hat]"),e(GO)],lambda v:v==[['archer'],[500,'santa'],['Buy for 400',False]])
    q.click('#sheetB');T('buying takes the gold once and puts it on',[e(HAT),e("()=>[proto.SAVE.gold,proto.SAVE.have,proto.SAVE.pts,document.getElementById('sheetGold').textContent]"),e(GO)],lambda v:v==[['santa'],[100,['santa'],9,'100'],['Wearing it',True]])
    tap(q,'pirate');T('what you cannot afford says how much more',e(GO),lambda v:v==['450 more to go',True]);e("()=>{const b=document.getElementById('sheetB');b.disabled=false;b.click()}")
    T('and cannot be bought',e("()=>[proto.SAVE.gold,proto.SAVE.have]"),lambda v:v==[100,['santa']])
    q.click('#sheetX');q.reload();ready(q);T('bought things are kept',e("()=>[proto.SAVE.gold,proto.SAVE.have,proto.SAVE.wear]"),lambda v:v==[100,['santa'],{'hat':'santa'}])
    q.click('#sheetGo');tap(q,'class');q.click('#sheetB');tap(q,'santa');T('something you own can be put on from the shop, free',e(GO),lambda v:v==['Wear it',False]);q.click('#sheetB');T('it goes on',[e(HAT),e("()=>proto.SAVE.gold")],lambda v:v==[['santa'],100])
    T('every item has a picture',e("async()=>await proto.closet.load(['fireworks','flowers','tinsel','cape_red','banner','crown','halo','pirate'])&&[...document.querySelectorAll('#items img')].every(i=>i.src.length>3000)"),lambda v:v)
    T('gold cannot be made up by tapping, outside debug',e("()=>{document.getElementById('purse').click();return proto.SAVE.gold}"),lambda v:v==100);q.close()
    # capes and banners
    q=page({'cls':'guardian','have':['cape_red','banner','scarf','ribbons','tinsel','flowers'],'gold':5});e=q.evaluate
    ON="()=>{proto.render();return [proto.worn(proto.SAVE,'back'),proto.gear.parts.length,proto.gear.up.children.length]}"
    T('nothing on your back to begin with',e(ON),lambda v:v==[None,0,0])
    q.click('#sheetGo');q.click('[data-slot=back]');tap(q,'cape_red');T('a cape goes on',e(ON),lambda v:v==['cape_red',1,1])
    tap(q,'banner');T('a banner takes its place',e(ON),lambda v:v==['banner',1,1]);tap(q,'none');T('and comes off again',e(ON),lambda v:v==[None,0,0]);tap(q,'cape_red');q.click('#sheetX')
    T('a cape streams out behind and settles',e('''()=>{const P=proto,{M,S}=P;P.setMode('dungeon');P.begin();const go=(v,n)=>{for(let i=0;i<n;i++){P.E.length=0;S.hp=5;proto.choice.open=false;M.x=M.z=0;M.vx=v;M.vz=0;P.update(1/60);M.vx=v;P.render()}const p=P.gear.parts[0].geometry.attributes.position.array;let z=0;for(let i=2;i<p.length;i+=3)z=Math.min(z,p[i]);return +z.toFixed(2)};return [go(0,60),go(15,60),go(0,90)]}'''),lambda v:v[1]<v[0]-.5 and abs(v[2]-v[0])<.15)
    T('looks change nothing about how it rolls',e('''()=>{const P=proto,{M,S}=P;P.ren.render=()=>{};const run=w=>{P.SAVE.wear=w;let s=9;const R=Math.random;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647};P.begin();for(let i=0;i<400;i++){P.inp.keys={r:i%90<45,u:i%70<40};S.hp=5;proto.choice.open=false;P.update(1/60);P.render()}P.inp.keys={};Math.random=R;return [M.x,M.z,S.ko].join()};return run({hat:'none'})===run({back:'cape_red',wrap:'scarf',inside:'stars'})}'''),lambda v:v);q.close()
    # wraps
    q=page({'cls':'archer','have':['scarf','ribbons','tinsel','flowers','cape_red'],'gold':5});e=q.evaluate
    q.click('#sheetGo');q.click('[data-slot=wrap]');tap(q,'scarf');T('a wrap goes on',e("()=>{proto.render();return [proto.worn(proto.SAVE,'wrap'),proto.gear.ropes.length]}"),lambda v:v==['scarf',1]);q.click('#sheetX')
    ROLL='''w=>{const P=proto,{M,S}=P;P.SAVE.wear={wrap:w};const draw=P.ren.render;P.ren.render=()=>{};P.setMode('dungeon');P.begin();const r=P.WORLD.D.rooms[0];let bad=0,longest=0;
      const go=(v,n)=>{for(let i=0;i<n;i++){P.E.length=0;S.hp=5;proto.choice.open=false;const a=S.time*2;M.x=r.cx+Math.sin(a)*v;M.z=r.cz+Math.cos(a)*v;M.vx=Math.cos(a)*v*2;M.vz=-Math.sin(a)*v*2;P.update(1/60);P.render();for(const [q] of P.gear.ropes){let l=0;q.p.forEach((p,j)=>{if(!isFinite(p.x+p.y+p.z))bad++;if(j)l+=p.distanceTo(q.p[j-1])});longest=Math.max(longest,l)}}};
      go(4,150);const fast=Math.max(...P.gear.ropes.map(([q])=>q.p.at(-1).distanceTo(q.p[0])));for(let i=0;i<150;i++){P.E.length=0;S.hp=5;M.x=r.cx;M.z=r.cz;M.vx=M.vz=0;P.update(1/60);P.render()}
      const low=Math.min(...P.gear.ropes.map(([q])=>q.p.at(-1).y-P.ground(q.p.at(-1).x,q.p.at(-1).z).h));P.ren.render=draw;return {bad,longest:+longest.toFixed(1),fast:+fast.toFixed(1),low:+low.toFixed(2)}}'''
    for w in('scarf','ribbons','tinsel','flowers'):T(f'{w}: streams out, never stretches, and settles on the floor',e(ROLL,w),lambda v:v['bad']==0 and v['longest']<6 and v['fast']>1 and -.05<v['low']<.5)
    T('a new run never drags the tail over from the opening screen',e('''()=>{const P=proto,{M,S}=P,draw=P.ren.render;P.ren.render=()=>{};P.SAVE.wear={wrap:'scarf'};let far=0;for(let n=0;n<150;n++){Object.assign(proto.T,{mines:0,dark:0});P.setMode('arena');P.begin();P.update(1/60);P.render();P.setMode('dungeon');P.begin();P.update(1/60);P.render();let l=0;const q=P.gear.ropes[0][0];q.p.forEach((p,j)=>{if(j)l+=p.distanceTo(q.p[j-1])});far=Math.max(far,l)}P.ren.render=draw;return +far.toFixed(1)}'''),lambda v:v<4.5)
    T('changing wraps leaves nothing behind',e('''()=>{const P=proto,n=()=>{P.render();return P.scene.children.length},put=w=>{P.SAVE.wear=w;return n()};for(const w of['scarf','ribbons','tinsel','flowers'])put({wrap:w});const a=put({});P.render();const g=P.ren.info.memory.geometries;for(let i=0;i<4;i++)for(const w of['scarf','ribbons','tinsel','flowers'])put({wrap:w});return [put({})-a,P.ren.info.memory.geometries-g]}'''),lambda v:v[0]==0 and v[1]<=1)
    T('the busiest outfit is cheap to draw',e('''()=>{const P=proto,cost=w=>{P.SAVE.wear=w;P.render();const c=P.ren.info.render.calls;let t=performance.now();for(let i=0;i<300;i++)P.gear.tick({t:i/60,dt:1/60,v:1,k:1,floor:()=>-9});return [c,(performance.now()-t)/300]};const a=cost({}),b=cost({back:'cape_red',wrap:'flowers'}),c=cost({back:'cape_red',wrap:'tinsel'});return {calls:Math.max(b[0],c[0])-a[0],ms:+Math.max(b[1],c[1]).toFixed(2)}}'''),lambda v:v['calls']<=30 and v['ms']<2);q.close()
    # the crown
    q=page({'cls':'mage','gold':99999});e=q.evaluate;q.click('#shopGo');tap(q,'crown');T('gold can\'t buy the crown',e("()=>{const b=document.getElementById('sheetB');b.disabled=false;b.click();return [proto.SAVE.have.length,proto.SAVE.gold,document.getElementById('sheetC').textContent]}"),lambda v:v[:2]==[0,99999] and 'wave 10' in v[2])
    T('it is not in your inventory until you win it',e("()=>{const w=proto.wardrobe,n=()=>{w.close();w.open();return !!document.querySelector('[data-item=crown]')};return [n(),proto.award('arena10').join(),proto.award('arena10').join(),n()]}"),lambda v:v==[False,'Crown','',True])
    tap(q,'crown');T('then you can wear it',e(HAT),lambda v:v==['crown'])
    # tall hats: the whole of every hat is in its picture, so none of the top row of pixels is painted
    T('no hat is cut off at the top of its picture',e('''async()=>{const P=proto,w=P.wardrobe,ids=['archer','mage','bruiser','guardian','party','cap','santa','pirate','halo','crown'],bad=[];await P.closet.load(ids);w.open();
      for(const id of ids){const i=new Image();i.src=w.shot('hat',id);await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,2).data;let n=0;for(let k=3;k<d.length;k+=4)n+=d[k]>20;if(n)bad.push(id)}return bad}'''),lambda v:v==[]);q.close()
    # inside
    q=page({'cls':'mage','have':['swirl','stars','fireworks'],'gold':5});e=q.evaluate
    q.click('#sheetGo');q.click('[data-slot=inside]');tap(q,'stars');T('the marble turns to glass',e("()=>{proto.render();return [proto.worn(proto.SAVE,'inside'),proto.gear.glass.length,proto.gear.ball.material!==proto.gear.skin]}"),lambda v:v==['stars',2,True])
    T('it wears the colour of your class',e("()=>['mage','archer'].map(c=>{proto.setClass(c);proto.render();return proto.gear.glass[0].uniforms.c.value.getHexString()})"),lambda v:v[0]!=v[1])
    T('it still glows at smashing speed',e("()=>{const P=proto,{M,S}=P;P.setMode('dungeon');P.begin();return [0,20].map(v=>{for(let i=0;i<3;i++){P.E.length=0;M.vx=v;M.vz=0;P.render()}return P.gear.glass[0].uniforms.hot.value})}"),lambda v:v[0]==0 and v[1]>.3)
    T('and turns solid again',e("()=>{const P=proto,g=P.gear;P.SAVE.wear={};P.render();return [g.ball.material===g.skin,g.ball.children.length]}"),lambda v:v==[True,0]);q.close()
    for s in({'have':'x','wear':[1],'stats':None,'cls':'mage'},{'wear':{'hat':'gone'},'have':['gone']},{'wear':{'hat':'bruiser'},'cls':'mage'},{'wear':{'hat':'cap'}}):
        q=page(s);T(f'an odd save falls back to the class hat {s}',q.evaluate(HAT),lambda v:v in(['mage'],['archer']));q.close()
    q=page({'gold':5},844,390);q.click('#sheetGo');T('sideways you can still reach every item and the button',q.evaluate("()=>['[data-item=guardian]','#sheetB'].map(k=>{const e=document.querySelector(k);e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!h&&e.contains(h)})"),lambda v:v==[True,True]);q.close()
    for w,h in((375,667),(440,956),(844,390)):
        q=page({'have':['cap'],'gold':99999},w,h);q.click('#sheetGo');q.wait_for_timeout(150)
        T(f'it fits {w} by {h}',q.evaluate("()=>{const s=document.getElementById('sheet');return [s.scrollWidth<=innerWidth,document.getElementById('sheetX').getBoundingClientRect().top>=0,[...document.querySelectorAll('#slots button')].every(e=>e.getBoundingClientRect().bottom<=document.getElementById('sheetV').getBoundingClientRect().bottom+1),innerHeight<500||document.querySelector('#sheet section').getBoundingClientRect().bottom<=innerHeight]}"),lambda v:v==[True]*4);q.close()
    T('no errors',er,lambda v:not v);b.close()
sys.exit(1 if bad else 0)
