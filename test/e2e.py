"""Full teacher journey in a real browser. usage: e2e.py [url] [shots dir]"""
import sys, os, json, subprocess, glob, numpy as np, cv2, re
from playwright.sync_api import sync_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8123/app/'; OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/shots'; os.makedirs(OUT,exist_ok=True); W='/tmp/e2e'; os.makedirs(W,exist_ok=True); rng=np.random.default_rng(5)
errs=[]; passed=0
def ok(c,m):
    global passed
    if c: passed+=1
    else: errs.append(m); print('FAIL',m)
NAMES=['Abad, Lito','Bautista, Rosa','Cruz, Pedro','Dela Peña, Ana','Escobar, Jun','Flores, Mila','Garcia, Noel','Hizon, Tess','Ilagan, Rey','Jacinto, Luz','Katigbak, Bea','Lopez, Dan']
KEY='ABCDABCDABCDABCDABCDABCDA'
JS_LAYOUT="""async()=>{const M=await import('/app/js/core/model.js');const t=M.tests()[0];const L=M.layoutOf(t);return {w:L.w,h:L.h,r:L.r,per:L.per,b:L.bubbles}}"""
def mark(im,x,y,r,D,dark=.8):
    R=int(r*D); cv2.circle(im,(int(x*D+rng.normal(0,1.2)),int(y*D+rng.normal(0,1.2))),int(R*rng.uniform(.82,.98)),int(255*(1-dark)),-1,cv2.LINE_AA)
def photo(im):
    h,w=im.shape; H,W2=1920,1440; s=min(W2/w,H/h)*.9; c=np.float32([[0,0],[w,0],[w,h],[0,h]]); d=(c-[w/2,h/2])*s; a=np.deg2rad(rng.uniform(-5,5)); d=d@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]]); z=1+rng.uniform(-.04,.04)*d[:,0]/W2+rng.uniform(-.04,.04)*d[:,1]/H; d=np.float32(d/z[:,None]+[W2/2,H/2])
    o=cv2.warpPerspective(im,cv2.getPerspectiveTransform(c,d),(W2,H),borderValue=70,flags=cv2.INTER_AREA); g=np.linspace(1,.72,W2)[None,:]; return np.clip(cv2.GaussianBlur(o*g,(0,0),.9)+rng.normal(0,3,(H,W2)),0,255).astype(np.uint8)
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1366,'height':850},accept_downloads=True); g=c.new_page()
    g.on('console',lambda m: errs.append('console '+m.text[:200]) if m.type=='error' else None); g.on('pageerror',lambda e: errs.append('js '+str(e)[:300]))
    shot=lambda n: g.screenshot(path=f'{OUT}/{n}.png')
    def dl(name,fn):
        with g.expect_download() as d: fn()
        f=f'{W}/{name}'; d.value.save_as(f); return f
    g.goto(URL); g.wait_for_selector('text=Set up this device'); shot('01-setup')
    g.get_by_label('Your name').fill('Majel Santos'); g.get_by_label('Password for this device').fill('short'); g.get_by_label('Password again').fill('short'); g.get_by_role('button',name='Start using').click(); ok(g.locator('text=at least 10 characters').count()>0,'short password refused')
    g.get_by_label('Password for this device').fill('masaya ang klase ko'); g.get_by_label('Password again').fill('masaya ang klase ko'); g.get_by_role('button',name='Start using').click(); g.wait_for_selector('.code'); code=g.inner_text('.code'); ok(len(code)==29,'recovery code'); shot('02-code'); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('text=Your first test'); shot('03-first')
    g.goto(URL+'#setup'); g.get_by_label('School',exact=True).fill('Sample National High School'); g.get_by_role('button',name='Save details').click()
    g.goto(URL+'#classes'); g.get_by_role('button',name='New class').first.click(); g.get_by_label('Section name').fill('Rizal'); g.get_by_label('Grade').select_option('Grade 8'); g.get_by_label('Class list').fill('\n'.join(NAMES)); g.get_by_role('button',name='Create class').click(); g.wait_for_selector('h1:has-text("Rizal")'); ok(g.locator('table.data tbody tr').count()==12,'12 learners'); shot('04-class')
    g.goto(URL+'#new'); g.get_by_role('button',name='ST, Grades 7 to 10').click(); g.get_by_role('button',name='Create test').click(); ok(g.locator('text=Type a title').count()>0,'title required')
    g.get_by_label('Title').fill('Summative Test 1: Earthquakes and Faults'); g.get_by_label('Subject').fill('Science'); g.get_by_label('Rizal').check(); g.wait_for_timeout(300); shot('05-design'); g.get_by_role('button',name='Create test').click(); g.wait_for_selector('text=Which sheets'); shot('06-sheets')
    pdf=dl('sheets.pdf',lambda:g.get_by_role('button',name='Download answer sheets').click()); ok(open(pdf,'rb').read(5)==b'%PDF-','pdf')
    g.get_by_role('link',name='Answer key').click(); g.get_by_label('Type the key').fill(KEY); g.get_by_role('button',name='Fill the key').click(); g.wait_for_selector('text=Key complete'); g.wait_for_timeout(400); ok(g.locator('.keygrid .bub[aria-pressed=true]').count()==25,'key filled'); shot('07-key')
    # fill in the printed sheets
    L=g.evaluate(JS_LAYOUT); D=200/25.4; subprocess.run(['pdftoppm','-r','200','-gray','-png',pdf,f'{W}/pg'],check=True); pages=[cv2.imread(f,0) for f in sorted(glob.glob(f'{W}/pg*.png'))]; ok(len(pages)==6,'12 sheets on 6 pages'); want={}
    byq={}; [byq.setdefault(x['i'],{}).__setitem__(x['o'],x) for x in L['b'] if x['k']=='q']; files=[]
    for i,n in enumerate(NAMES[:11]):
        pg=pages[i//2]; x0=int((i%2)*L['w']*D); im=pg[:, x0:x0+int(L['w']*D)].copy(); sc=0
        for q in range(25):
            k='ABCD'.index(KEY[q]); right=rng.random()<.93-.045*i-.012*q; a=k if right else (k+1+rng.integers(3))%4; z=byq[q][a]; faint=(i==2 and q==4); mark(im,z['x'],z['y'],L['r'],D,.2 if faint else .8); sc+=a==k
            if i==5 and q==9: z2=byq[q][(a+1)%4]; mark(im,z2['x'],z2['y'],L['r'],D); sc-=a==k
        want[n]=int(sc); f=f'{W}/photo{i+1:02d}.jpg'; cv2.imwrite(f,photo(im),[1,85]); files.append(f)
    json.dump(want,open(f'{W}/want.json','w'))
    blank=np.full((900,700),200,np.uint8); cv2.imwrite(f'{W}/notasheet.jpg',blank)
    # upload: loose photos, one photo of nothing, then a PDF from a "school scanner"
    g.goto(URL+'#home'); g.goto(URL+'#scan'); g.wait_for_selector('text=Upload pictures')
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
    fc.value.set_files(files[:8]+[f'{W}/notasheet.jpg']); g.wait_for_selector('text=8 sheets read',timeout=60000); ok(g.locator('text=1 picture with a problem').count()==1,'bad picture reported'); shot('08-upload')
    subprocess.run(['python3','-c',f"import cv2,img2pdf" ],stderr=subprocess.DEVNULL)
    from PIL import Image; ims=[Image.open(f) for f in files[8:]]; ims[0].save(f'{W}/scanner.pdf',save_all=True,append_images=ims[1:])
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
    fc.value.set_files(f'{W}/scanner.pdf'); g.wait_for_selector('text=3 sheets read',timeout=60000)
    got=g.evaluate("""async()=>{const M=await import('/app/js/core/model.js');const t=M.tests()[0];return M.results(t.id).map(r=>[M.whoIs(r),M.score(t,r),r.chk.map(i=>[i,r.flg[i]]),r.idq])}"""); G={x[0]:x for x in got}
    for n in want: ok(n in G and G[n][1]==want[n],f'score {n} want {want[n]} got {G.get(n)}')
    ok([4,'light'] in G['Cruz, Pedro'][2],'faint mark sent to check'); ok([9,'double'] in G['Flores, Mila'][2],'double mark sent to check'); ok(sum(len(x[2]) for x in got)==2,'nothing else flagged: '+str([x for x in got if x[2]]))
    g.goto(URL+'#home'); g.wait_for_selector('text=to check'); shot('09-home'); g.get_by_role('link',name='Check now').click(); g.wait_for_selector('.crop image'); g.wait_for_timeout(300); shot('10-check')
    g.locator('.q .bub').nth(0).click(); g.wait_for_selector('text=Nothing left to check'); g.get_by_role('link',name='Next to check').click(); g.wait_for_selector('text=1 item to check'); g.get_by_role('button',name='Keep all as read').click(); g.wait_for_selector('text=Nothing left')
    g.locator('.back').click(); g.wait_for_selector('table.data'); ok(g.locator('tbody tr').count()==11,'11 results'); ok('Lopez' in g.inner_text('details.more') or g.locator('text=1 learner without a sheet').count()==1,'missing learner listed'); shot('11-results')
    x=dl('results.xlsx',lambda:g.get_by_role('button',name='Excel').click()); import openpyxl; wb=openpyxl.load_workbook(x); ok(wb.sheetnames==['Scores','Summary','Item analysis','Answers'],str(wb.sheetnames)); ok(wb['Scores']['C5'].value=='Abad, Lito' and wb['Scores']['D5'].value==want['Abad, Lito'],'excel score')
    dl('slips.pdf',lambda:g.get_by_role('button',name='Result slips').click())
    g.get_by_role('link',name='Analysis').click(); g.wait_for_selector('.finding'); shot('12-analysis'); g.screenshot(path=f'{OUT}/12-analysis-full.png',full_page=True); rp=dl('report.pdf',lambda:g.get_by_role('button',name='Report (PDF)').click())
    mps=float(re.search(r'([\d.]+)',g.inner_text('.finding .big')).group(1)); r=g.evaluate("""async()=>{const M=await import('/app/js/core/model.js');const t=M.tests()[0];const a=M.results(t.id).map(r=>M.score(t,r));return a.reduce((x,y)=>x+y)/a.length/25*100}"""); ok(abs(mps-r)<.06,'MPS')
    # rescan the same photo is recognised, a different sheet for the same learner is not overwritten
    g.goto(URL+'#scan');
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
    fc.value.set_files(files[0]); g.wait_for_selector('text=Already scanned')
    # at rest: nothing readable
    raw=g.evaluate("""()=>new Promise(ok=>{const r=indexedDB.open('tsekmate');r.onsuccess=()=>{const t=r.result.transaction(['recs','meta','pics']);const o=[];for(const s of['recs','meta','pics'])t.objectStore(s).getAll().onsuccess=e=>{for(const x of e.target.result)o.push(typeof x.d==='object'?new TextDecoder('latin1').decode(x.d):JSON.stringify(x))};t.oncomplete=()=>ok(o.join('|'))}})"""); ok('Abad' not in raw and 'Earthquakes' not in raw and 'masaya' not in raw and code not in raw,'database is unreadable')
    bk=dl('b.tsekmate',lambda:(g.goto(URL+'#setup'),g.get_by_role('button',name='Download backup').click())); ok('Abad' not in open(bk).read(),'backup is unreadable'); g.screenshot(path=f'{OUT}/13-settings.png',full_page=True)
    g.reload(); g.wait_for_selector('text=Hello, Majel'); shot('14-unlock')
    for i in range(5): g.get_by_label('Password',exact=True).fill('wrong password'); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('.err:not([hidden])'); g.wait_for_timeout(700)
    g.get_by_label('Password',exact=True).fill('masaya ang klase ko'); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('text=Too many tries'); ok(True,'locked after 5')
    g.wait_for_timeout(31000); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('nav.side'); ok(True,'opens after the wait')
    # restore on a new device
    c2=b.new_context(); q=c2.new_page(); q.goto(URL); 
    with q.expect_file_chooser() as fc: q.get_by_role('button',name='Restore a backup').click()
    fc.value.set_files(bk); q.get_by_label('Password or recovery code').fill(code.lower()); q.get_by_label('New password for this device').fill('ibang password naman'); q.get_by_role('button',name='Restore').click(); q.wait_for_selector('.code'); q.get_by_role('button',name='I have saved it').click(); q.wait_for_selector('.testrow, .first'); ok(q.locator('text=Earthquakes and Faults').count()>0,'restored on a new device')
    b.close()
print(f'{passed} checks passed, {len(errs)} problems'); [print(' -',e) for e in errs]
