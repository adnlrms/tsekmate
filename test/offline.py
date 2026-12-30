"""Offline use, installability, content security, hostile text, speed."""
import json,time,glob
from playwright.sync_api import sync_playwright
R0='http://localhost:8123/'; U=R0+'app/'; W='/tmp/e2e'; bad=[]; n=0
def ok(c,m):
    global n
    if c: n+=1
    else: bad.append(m); print('FAIL',m)
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':390,'height':844}); g=c.new_page(); g.on('pageerror',lambda e:bad.append(str(e)[:200])); g.goto(U); g.evaluate("navigator.serviceWorker.ready"); g.wait_for_timeout(1500)
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Restore a backup').click()
    fc.value.set_files(f'{W}/b.tsekmate'); g.get_by_label('Password or recovery code').fill('masaya ang klase ko'); g.get_by_label('New password for this device').fill('camera test lang ito'); g.get_by_role('button',name='Restore').click(); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side')
    g.evaluate("""async()=>{const V=await import('/app/js/core/vault.js');const c=V.list('class')[0];c.name='<img src=x onerror=window.HACK=1>';c.learners[0].name='<script>window.HACK=1</script>"\\'><svg onload=window.HACK=1>';await V.put(c);const t=V.list('test')[0];t.title='=HYPERLINK("http://x")<b onclick=1>';t.sheet.title=t.title;await V.put(t)}""")
    c.set_offline(True); g.reload(); g.get_by_label('Password',exact=True).fill('camera test lang ito'); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('nav.side'); ok(True,'opens offline')
    for r in ('tests','classes','new','setup','help'): g.goto(U+'#'+r); g.wait_for_timeout(120)
    tid=g.evaluate("async()=>(await import('/app/js/core/vault.js')).list('test')[0].id"); cid=g.evaluate("async()=>(await import('/app/js/core/vault.js')).list('class')[0].id")
    for r in (f'test-{tid}',f'test-{tid}-results',f'test-{tid}-analysis',f'class-{cid}'): g.goto(U+'#'+r); g.wait_for_timeout(200)
    ok(g.evaluate('window.HACK')is None,'hostile names stay text')
    with g.expect_download() as d: g.goto(U+f'#test-{tid}-results'); g.get_by_role('button',name='Excel').click()
    d.value.save_as('/tmp/h.xlsx'); import openpyxl,warnings; warnings.simplefilter('ignore'); ws=openpyxl.load_workbook('/tmp/h.xlsx')['Scores']; ok(ws['A1'].data_type in('s','inlineStr'),'no formula from a title')
    g.goto(U+'#scan')
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
    fc.value.set_files(f'{W}/scanner.pdf'); g.wait_for_selector('text=3 already scanned before',timeout=60000); ok(True,'PDF scans offline and known pages are skipped'); c.set_offline(False)
    ok(g.evaluate("""()=>{const s=document.createElement('script');s.textContent='window.INLINE=1';document.body.append(s);return window.INLINE===undefined}"""),'inline scripts are blocked'); ok(g.evaluate("()=>new Promise(r=>{try{setTimeout('window.EV=1',0)}catch{}setTimeout(()=>r(window.EV===undefined),200)})"),'code from text is blocked')
    ok(g.evaluate("()=>fetch('https://example.org/').then(()=>false,()=>true)"),'cannot send data to other sites')
    m=json.loads(open('docs/app/manifest.webmanifest').read()); ok(m['display']=='standalone' and any(i['purpose']=='maskable' for i in m['icons'] if 'purpose' in i),'manifest')
    cdp=c.new_cdp_session(g); e=cdp.send('Page.getInstallabilityErrors')['installabilityErrors']; ok([x for x in e if x['errorId']!='in-incognito']==[],'installable '+str(e))
    # idle lock
    g.goto(U+'#home'); g.evaluate("()=>{const o=Date.now;Date.now=()=>o()+20*60000}"); g.wait_for_selector('text=Hello,',timeout=9000); ok(True,'locks when idle')
    # slow phone: 4x CPU slowdown, time to first screen and to read a photo
    c2=b.new_context(viewport={'width':390,'height':844}); q=c2.new_page(); s=c2.new_cdp_session(q); s.send('Emulation.setCPUThrottlingRate',{'rate':4}); s.send('Network.enable'); s.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':90000}); t=time.time(); q.goto(U); q.wait_for_selector('.gatebox h1'); print('first screen, 4x slower phone on 1.6 Mbps: %.1f s'%(time.time()-t)); print('LCP/CLS',q.evaluate("()=>new Promise(r=>{let l=0,c=0;new PerformanceObserver(e=>e.getEntries().forEach(x=>l=x.startTime)).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(e=>e.getEntries().forEach(x=>c+=x.value)).observe({type:'layout-shift',buffered:true});setTimeout(()=>r([Math.round(l),+c.toFixed(3)]),500)})"))
    b.close()
print(n,'checks passed;',len(bad),'problems',bad)
