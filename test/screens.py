"""Opens every screen at many widths and looks for overflow, tiny targets and script errors. usage: screens.py"""
from playwright.sync_api import sync_playwright
import os; R0='http://localhost:8123/'; U=R0+'app/'; W='/tmp/e2e'; O='/tmp/shots/m'; os.makedirs(O,exist_ok=True); bad=[]
LONG='Ikalawang Lagumang Pagsusulit sa Edukasyong Pantahanan at Pangkabuhayan Baitang Anim'
CHECK="""()=>{const o=[];const w=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>w+1)o.push('page scrolls sideways by '+(document.documentElement.scrollWidth-w));for(const e of document.querySelectorAll('button,a.btn,summary,select,input:not([type=radio]):not([type=checkbox]):not([type=file])')){if(!e.checkVisibility())continue;const r=e.getBoundingClientRect();if(r.width&&(r.height<30||r.width<30)&&!e.closest('th'))o.push('small target '+e.className+' '+e.textContent.slice(0,20)+' '+Math.round(r.width)+'x'+Math.round(r.height))}for(const e of document.querySelectorAll('button:not([aria-label]),a:not([aria-label])'))if(!e.textContent.trim()&&!e.querySelector('[aria-label]')&&e.checkVisibility())o.push('no name '+e.outerHTML.slice(0,80));if(/(?<!or )\\bfalse\\b|undefined|NaN|\\[object/.test(document.body.innerText))o.push('leaked value: '+document.body.innerText.match(/.{0,20}(false|undefined|NaN|\\[object).{0,20}/));return o}"""
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844}); g=c.new_page(); g.on('pageerror',lambda e:bad.append(('js',str(e)[:200])))
    g.goto(U)
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Restore a backup').click()
    fc.value.set_files(f'{W}/b.tsekmate'); g.get_by_label('Password or recovery code').fill('masaya ang klase ko'); g.get_by_label('New password for this device').fill('camera test lang ito'); g.get_by_role('button',name='Restore').click(); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side')
    ids=g.evaluate("""async(L)=>{const V=await import('/app/js/core/vault.js'),M=await import('/app/js/core/model.js');const c=V.list('class')[0],t=V.list('test')[0];const c2=await V.put({t:'class',name:'Bonifacio Science Curriculum Section',grade:'Grade 8',learners:Array.from({length:45},(_,i)=>({id:'z'+i,no:i+1,name:i%7?'Learner Number '+(i+1):'De los Santos-Villanueva, Maria Concepcion Guadalupe '+i,sex:''}))});
     const mk=async(title,n,sets,d,type)=>{const x=await V.put({t:'test',title,subject:'EPP',grade:'Grade 6',term:'Term 1',type,date:d,made:Date.now(),code:0,classes:[c.id,c2.id],comp:Array.from({length:n},(_,i)=>i<n/2?'Naipaliliwanag ang mga hakbang sa pag-aalaga ng hayop':'Nakagagawa ng plano sa pagtatanim ng gulay'),spec:{...M.blankSpec(),classCol:true,sets,sections:[{type:'choice',title:'I. Pagpipilian',count:n-5,labels:'ABCD',points:1},{type:'points',title:'II. Sanaysay',count:5,labels:'012345',points:1}]},keys:Array.from({length:sets},()=>Array.from({length:n},(_,i)=>i<n-5?1<<(i%4):0))});await M.freeze(x);let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<45;i++){const a=.3+.65*r();await V.put({t:'res',test:x.id,cls:c2.id,lrn:'z'+i,no:i+1,set:i%sets,ans:Array.from({length:n},(_,k)=>k>=n-5?1<<Math.floor(r()*6):r()<a?1<<(k%4):1<<Math.floor(r()*4)),chk:i==4?[2]:[],flg:{2:'erased'},idq:i==6?'dup':'',src:'upload',at:Date.now()})}return x.id};
     const ids=[await mk(L,60,2,'2026-10-02','Term Examination'),await mk('Diagnostic',30,1,'2026-08-02','Diagnostic')];return {t:t.id,big:ids[0],two:ids[1],c:c2.id,r:V.list('res').find(r=>r.test===ids[0]&&r.chk.length).id,d:V.list('res').find(r=>r.test===ids[0]&&r.idq).id}}""",LONG)
    pages={'home':'home','tests':'tests','new':'new','sheet':f"test-{ids['big']}",'key':f"test-{ids['big']}-key",'results':f"test-{ids['big']}-results",'analysis':f"test-{ids['big']}-analysis",'check':f"check-{ids['r']}",'dup':f"check-{ids['d']}",'classes':'classes','class':f"class-{ids['c']}",'scan':'scan','setup':'setup','help':'help','privacy':'privacy'}
    for w,h in [(320,568),(390,844),(600,960),(768,1024),(1024,768),(1440,900),(1920,1080)]:
        g.set_viewport_size({'width':w,'height':h})
        for n,u in pages.items():
            g.goto(U+'#'+u); g.wait_for_timeout(160)
            if n=='new': g.evaluate("document.querySelector('details.more').open=true")
            for m in g.evaluate(CHECK): bad.append((w,n,m))
            if w in(320,390,768,1440,1920): g.screenshot(path=f'{O}/{n}-{w}.png',full_page=n not in('scan',) and w!=1920)
    # 200% zoom equals half the width; keyboard: skip link then nav
    g.goto(U+'#home'); g.reload(); b.close()
for x in dict.fromkeys(bad): print(x)
print(len(set(bad)),'issues')
