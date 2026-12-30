"""TsekMate and TsekMate Admin as two installed apps: identity, installing side by side, moving on from 1.3.0, offline, Android files."""
import subprocess,time,atexit,os,json,shutil,re,sys
from playwright.sync_api import sync_playwright
OLD=sys.argv[1] if len(sys.argv)>1 else None # a copy of version 1.3.0, to test the move
bad=[]; n=0; W='/tmp/site2'; O='/tmp/shots/two/'; os.makedirs(O,exist_ok=True)
def ok(c,m):
    global n
    if c: n+=1; print('ok',m)
    else: bad.append(m); print('FAIL',m)
def site(src): shutil.rmtree(W+'/docs',ignore_errors=True); os.makedirs(W+'/test',exist_ok=True); shutil.copytree(src+'/docs',W+'/docs'); shutil.copy('test/serve.mjs',W+'/test/'); shutil.copy('test/gas-mock.mjs',W+'/test/'); shutil.copytree('server',W+'/server',dirs_exist_ok=True)
def serve(cwd,port): p=subprocess.Popen(['node','test/serve.mjs',str(port)],cwd=cwd); atexit.register(p.kill); time.sleep(1); return p
site('.'); R0='http://localhost:8241/'; srv=serve(W,8241); PW='sampaguita sa umaga'
def start(g): g.get_by_label('Your name').fill('Ana'); g.get_by_label('Password for this device').fill(PW); g.get_by_label('Password again').fill(PW); g.get_by_role('button',name='Start using').click(); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side')
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1100,'height':760}); g=c.new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.on('console',lambda m:err.append(m.text) if m.type=='error' else None)
    g.goto(R0); ok(g.locator('a.door').count()==2 and g.evaluate("document.documentElement.scrollWidth<=innerWidth"),'start page has two doors'); g.screenshot(path=O+'start.png'); g.set_viewport_size({'width':320,'height':600}); g.wait_for_timeout(100); ok(g.evaluate("document.documentElement.scrollWidth<=innerWidth"),'start page fits 320 px'); g.screenshot(path=O+'start320.png'); g.set_viewport_size({'width':1100,'height':760})
    ids=[]
    for path,name in(('app/','TsekMate'),('admin/','TsekMate Admin')):
        g.goto(R0+path); g.wait_for_selector('.gatebox'); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); s=c.new_cdp_session(g); m=s.send('Page.getAppManifest'); man=json.loads(m['data']); ids.append(man['id']); e=[x['errorId'] for x in s.send('Page.getInstallabilityErrors')['installabilityErrors'] if x['errorId']!='in-incognito']
        ok(man['short_name']==name and not e and not m['errors'],f'{name} can be installed '+str(e+m['errors'])); ok(g.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.scope)")==R0+path,f'{name} has its own offline copy')
    ok(sorted(g.evaluate("caches.keys()"))[0].startswith('tsekmate-admin') and len(g.evaluate("caches.keys()"))==2,'neither app deletes the other one\'s files')
    if os.environ.get('DISPLAY'): # needs a window: xvfb-run -a python3 test/two_apps.py
        shutil.rmtree('/tmp/prof2',ignore_errors=True); w=p.chromium.launch_persistent_context('/tmp/prof2',headless=False,args=['--no-sandbox']); q=w.new_page(); bs=w.browser.new_browser_cdp_session(); got=[]
        for path in('app/','admin/'): q.goto(R0+path); q.evaluate("navigator.serviceWorker.ready.then(()=>1)"); q.wait_for_timeout(800); i=w.new_cdp_session(q).send('Page.getAppId')['appId']; bs.send('PWA.install',{'manifestId':i,'installUrlOrBundleUrl':R0+path}); bs.send('PWA.getOsAppState',{'manifestId':i}); got.append(i)
        ok(len(set(got))==2,'both really installed side by side in one browser '+str(got))
        with w.expect_page() as np: bs.send('PWA.launch',{'manifestId':got[1]})
        ok('/admin/' in np.value.url,'TsekMate Admin opens in its own window'); w.close()
    ok(ids==['tsekmate-teacher','tsekmate-admin'],'two different identities')
    # offline: stop the server
    g.goto(R0+'app/'); start(g); g.reload(); g.goto(R0+'admin/'); g.wait_for_selector('text=Administrator sign-in'); srv.kill(); srv.wait(); g.goto('about:blank'); g.goto(R0+'app/'); g.get_by_label('Password').first.fill(PW); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('nav.side')
    ok(g.evaluate("async()=>{const S=await import('/app/js/core/camera.js');return 1}")==1,'teacher app works offline'); g.goto(R0+'admin/'); g.wait_for_selector('text=Administrator sign-in'); ok(True,'admin app opens offline'); g.get_by_label('Server address').fill('https://script.google.com/macros/s/x/exec'); g.get_by_label('Username').fill('boss'); g.get_by_label('Password',exact=True).fill('x'*12); c.set_offline(True); g.get_by_role('button',name='Sign in',exact=True).click(); g.wait_for_timeout(2500); tx=g.inner_text('.gatebox'); ok('internet' in tx.lower() or 'connection' in tx.lower(),'and says why it cannot sign in'); g.screenshot(path=O+'admin-offline.png'); print('  page errors',[x for x in err if 'ERR_' not in x]); c.close(); 
    # moving on from 1.3.0
    if OLD:
        site(OLD); srv=serve(W,8241); c=b.new_context(); g=c.new_page(); g.goto(R0); start(g); g.evaluate("async()=>{await navigator.serviceWorker.ready;const V=await import('/js/core/vault.js');await V.put({id:'c1',t:'class',name:'Sampaguita',grade:'Grade 7',learners:[{id:'l1',no:1,name:'Abad, Ana',sex:''}]})}"); g.reload(); g.wait_for_selector('.gatebox')
        site('.'); g.reload(); g.get_by_role('button',name='Update',exact=True).click(timeout=20000); g.wait_for_selector('a.door'); ok(True,'a device on 1.3.0 is offered the update and lands on the start page')
        g.locator('a.door').first.click(); g.get_by_label('Password').first.fill(PW); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('nav.side'); ok(g.evaluate("async()=>{const V=await import('/app/js/core/vault.js');return V.list('class')[0].learners[0].name}")=='Abad, Ana','classes and scores are still there'); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); k=g.evaluate("caches.keys()"); r=g.evaluate("navigator.serviceWorker.getRegistrations().then(r=>r.map(x=>x.scope))"); ok(k==['tsekmate-app-1.4.0'] and r==[R0+'app/'],'old offline copy is gone '+str((k,r)))
        g.goto('about:blank'); g.goto(R0+'#scan'); g.wait_for_url('**/app/#scan'); ok(True,'old bookmarks reach the teacher app'); c.close(); srv.kill(); srv.wait()
    # the files inside each Android app
    keep=os.path.exists('capacitor.config.json')
    for app,name in(('teacher','TsekMate'),('admin','TsekMate Admin')):
        subprocess.run(['node','tools/android.mjs',app],check=True,capture_output=True,env={**os.environ,'GITHUB_REPOSITORY':'AdnLrms/tsekmate'}); cfg=json.load(open('capacitor.config.json')); files=[os.path.relpath(os.path.join(d,f),'www') for d,_,fs in os.walk('www') for f in fs]; tx=''.join(open('www/'+f).read() for f in files if f.endswith('.js') and 'vendor' not in f)
        ok(cfg['appName']==name and ("address: 'https://adnlrms.github.io/tsekmate/'" in tx),f'{name}: name, identity {cfg["appId"]}, address'); ok(('admin.load' not in tx and "act('load')" not in tx) if app=='teacher' else not any(x in f for f in files for x in('omr','vault','scan','camera','pdfjs')),f'{name}: carries nothing of the other app')
        s2=subprocess.Popen(['python3','-m','http.server','8242','-d','www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); g=b.new_page(); e=[]; g.on('pageerror',lambda x:e.append(str(x))); g.on('response',lambda r:e.append(r.url) if r.status>=400 and 'sw.js' not in r.url and 'manifest' not in r.url else None); g.goto('http://localhost:8242/'); g.wait_for_selector('.gatebox h1'); ok(not e,f'{name}: opens from the packed files '+str(e)); s2.kill(); s2.wait()
    for d in('www','assets'): shutil.rmtree(d)
    os.remove('capacitor.config.json'); b.close()
print(n,'checks passed;',len(bad),'problems',bad)
