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
        pg.add_init_script("window.__manual=true;if(!localStorage.getItem('marble-save'))localStorage.setItem('marble-save',%s)"%json.dumps(json.dumps(save)));pg.goto(url);ready(pg);return pg
    HAT="()=>{proto.render();return Object.keys(proto.hats).filter(k=>proto.hats[k].visible)}";tap=lambda pg,i:pg.click(f'[data-item={i}]')
    pg=page({'pts':3,'own':['heavy'],'cls':'mage'});ev=pg.evaluate
    T('a save from before the wardrobe still works',[ev(HAT),ev("()=>[proto.SAVE.have,proto.SAVE.wear,proto.SAVE.pts]")],lambda v:v==[['mage'],[[],{},3]])
    pg.click('#sheetGo');T('it opens with your marble in it',ev("()=>[!document.getElementById('sheet').hidden,document.querySelectorAll('#sheetV canvas').length,document.getElementById('sheetC').textContent]"),lambda v:v==[True,1,'Mage'])
    T('every class hat and no hat are there from the start',ev("()=>[...document.querySelectorAll('#items [data-item]')].map(e=>e.dataset.item)"),lambda v:v==['none','archer','mage','bruiser','guardian'])
    tap(pg,'none');T('no hat',ev(HAT),lambda v:v==[])
    tap(pg,'bruiser');T("another class's hat",ev(HAT),lambda v:v==['bruiser'])
    ev("()=>proto.setClass('guardian')");T('a hat you chose stays when you change class',ev(HAT),lambda v:v==['bruiser'])
    ev("()=>proto.wardrobe.draw()");tap(pg,'guardian');T('back to your own hat',ev(HAT),lambda v:v==['guardian'])
    ev("()=>proto.setClass('archer')");T('and then it follows the class again',ev(HAT),lambda v:v==['archer'])
    ev("()=>proto.wardrobe.wear('cap')");T('you cannot wear what you do not own',ev(HAT),lambda v:v==['archer'])
    ev("()=>{proto.SAVE.have.push('cap');proto.wardrobe.draw()}");tap(pg,'cap');T('the cap takes the class colour',[ev(HAT),ev("()=>[proto.hats.cap.children[0].material.color.getHexString(),proto.CLS.archer.col]")],lambda v:v[0]==['cap'] and '#'+v[1][0]==v[1][1])
    pg.click('#sheetX');T('closing lets go of the drawing surface',ev("()=>document.querySelectorAll('#sheetV canvas').length"),lambda v:v==0)
    for i in range(12):pg.click('#sheetGo');pg.click('#sheetX')
    T('opening it many times does no harm to the game',ev("()=>[proto.ren.getContext().isContextLost(),document.getElementById('start').hidden]"),lambda v:v==[False,False])
    pg.reload();ready(pg);T('your choice is kept',ev(HAT),lambda v:v==['cap'])
    ev("()=>{const P=proto;P.setMode('dungeon');P.begin();Object.assign(P.S,{floor:6,ko:50,best:12,bosses:1});P.endRun('x',0);P.begin();Object.assign(P.S,{floor:2,ko:10,best:4});P.endRun('x',0)}")
    T('lifetime numbers add up',ev("()=>proto.SAVE.stats"),lambda v:v=={'floor':6,'combo':12,'bosses':1,'ko':60,'runs':2})
    q=page({'pts':9,'gold':500,'cls':'archer'});e=q.evaluate;GO="()=>[document.getElementById('sheetB').textContent,document.getElementById('sheetB').disabled]"
    q.click('#shopGo');T('the shop asks you to choose first',e(GO),lambda v:v==['Choose something',True])
    tap(q,'santa');T('trying on is free and does not change what you wear',[e(HAT),e("()=>[proto.SAVE.gold,proto.wardrobe.look().hat]"),e(GO)],lambda v:v==[['archer'],[500,'santa'],['Buy for 400',False]])
    q.click('#sheetB');T('buying takes the gold once and puts it on',[e(HAT),e("()=>[proto.SAVE.gold,proto.SAVE.have,proto.SAVE.pts,document.getElementById('sheetGold').textContent]"),e(GO)],lambda v:v==[['santa'],[100,['santa'],9,'100'],['Wearing it',True]])
    tap(q,'pirate');T('what you cannot afford says how much more',e(GO),lambda v:v==['450 more to go',True]);e("()=>{const b=document.getElementById('sheetB');b.disabled=false;b.click()}")
    T('and cannot be bought',e("()=>[proto.SAVE.gold,proto.SAVE.have]"),lambda v:v==[100,['santa']])
    q.click('#sheetX');q.reload();ready(q);T('bought things are kept',e("()=>[proto.SAVE.gold,proto.SAVE.have,proto.SAVE.wear]"),lambda v:v==[100,['santa'],{'hat':'santa'}])
    q.click('#sheetGo');tap(q,'archer');q.click('#sheetB');tap(q,'santa');T('something you own can be put on from the shop, free',e(GO),lambda v:v==['Wear it',False]);q.click('#sheetB');T('it goes on',[e(HAT),e("()=>proto.SAVE.gold")],lambda v:v==[['santa'],100])
    T('every item has a picture',e("()=>[...document.querySelectorAll('#items img')].every(i=>i.src.length>3000)"),lambda v:v)
    T('gold cannot be made up by tapping, outside debug',e("()=>{document.getElementById('purse').click();return proto.SAVE.gold}"),lambda v:v==100);q.close()
    for s in({'have':'x','wear':[1],'stats':None,'cls':'mage'},{'wear':{'hat':'gone'},'have':['gone']},{'wear':{'hat':'cap'}}):
        q=page(s);T(f'an odd save falls back to the class hat {s}',q.evaluate(HAT),lambda v:v in(['mage'],['archer']));q.close()
    for w,h in((375,667),(440,956),(844,390)):
        q=page({'have':['cap'],'gold':99999},w,h);q.click('#sheetGo');q.wait_for_timeout(150)
        T(f'it fits {w} by {h}',q.evaluate("()=>{const s=document.getElementById('sheet');return [s.scrollWidth<=innerWidth,document.getElementById('sheetX').getBoundingClientRect().top>=0,[...document.querySelectorAll('#slots button')].every(e=>e.getBoundingClientRect().bottom<=document.getElementById('sheetV').getBoundingClientRect().bottom+1),document.querySelector('#sheet section').getBoundingClientRect().bottom<=innerHeight]}"),lambda v:v==[True]*4);q.close()
    T('no errors',er,lambda v:not v);b.close()
sys.exit(1 if bad else 0)
