"""Live camera test: a hand-held video of five sheets is given to the browser as its camera."""
import json,cv2,numpy as np,subprocess,sys,time
from playwright.sync_api import sync_playwright
URL='http://localhost:8123/app/'; W='/tmp/e2e'; rng=np.random.default_rng(2); want=json.load(open(f'{W}/want.json')); names=list(want)
idx=[0,3,6,7,9]; CW,CH=1080,1440; fr=[]; desk=np.full((CH,CW,3),75,np.uint8)
def move(im,t,k):
    a=.6*np.sin(t*2+k); dx,dy=6*np.sin(t*3.1+k),5*np.cos(t*2.3); s=.75*(1+.012*np.sin(t*1.7)); M=cv2.getRotationMatrix2D((720,960),a,s); M[:,2]+=[CW/2-720+dx,CH/2-960+dy]; return M
for k,i in enumerate(idx):
    im=cv2.imread(f'{W}/photo{i+1:02d}.jpg')
    for f in range(8): # sheet slides in, smeared
        M=move(im,f/15,k); M[0,2]+=(8-f)*90; o=cv2.warpAffine(im,M,(CW,CH),borderValue=(75,75,75)); n=int((8-f)*4+3); fr.append(cv2.blur(o,(n,1)))
    for f in range(26): fr.append(cv2.GaussianBlur(cv2.warpAffine(im,move(im,(f+8)/15,k),(CW,CH),borderValue=(75,75,75)),(0,0),.8+.5*max(0,np.sin(f))))
    fr+= [desk]*5
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{CW}x{CH}','-r','15','-i','-','-pix_fmt','yuvj420p','-c:v','mjpeg','-q:v','4',f'{W}/cam.mjpeg'],stdin=subprocess.PIPE); [p.stdin.write(cv2.add(f,rng.integers(0,7,f.shape,np.uint8)).tobytes()) for f in fr]; p.stdin.close(); p.wait()
bad=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-video-capture={W}/cam.mjpeg']); c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2); g=c.new_page(); g.on('pageerror',lambda e:bad.append(str(e)[:300])); g.on('console',lambda m:bad.append(m.text[:200]) if m.type=='error' else None)
    g.goto(URL)
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Restore a backup').click()
    fc.value.set_files(f'{W}/b.tsekmate'); g.get_by_label('Password or recovery code').fill('masaya ang klase ko'); g.get_by_label('New password for this device').fill('camera test lang ito'); g.get_by_role('button',name='Restore').click(); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side')
    g.evaluate("async()=>{const V=await import('/app/js/core/vault.js');await V.del(...V.list('res').map(r=>r.id))}")
    g.evaluate("""()=>{window.T=[];const o=Worker.prototype.postMessage}"""); g.goto(URL+'#home'); g.goto(URL+'#scan'); t0=time.time(); seen={}
    while time.time()-t0<30 and len(seen)<5:
        g.wait_for_timeout(150)
        for l in g.locator('.scans li').all():
            t=l.inner_text().split('\n'); n=t[0]
            if n not in seen: seen[n]=round(time.time()-t0,1); g.screenshot(path=f'/tmp/shots/cam-{len(seen)}.png')
    got=dict(g.evaluate("""async()=>{const M=await import('/app/js/core/model.js');const t=M.tests()[0];return M.results(t.id).map(r=>[M.whoIs(r),[M.score(t,r),r.chk.length]])}""")); print('found at (s):',seen); print({n:(got.get(n),want[n]) for n in [names[i] for i in idx]})
    ok=all(names[i] in got and got[names[i]][0]==want[names[i]] for i in idx) and len(got)==5; print('camera scores correct:',ok,'errors:',bad); print(g.evaluate("()=>{const v=document.querySelector('video');return [v.videoWidth,v.videoHeight]}"))
    g.goto(URL+'#home'); g.wait_for_timeout(500); print('camera released:',g.evaluate("()=>!document.querySelector('video')")); b.close()
sys.exit(0 if ok and not bad else 1)
