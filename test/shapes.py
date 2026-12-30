"""Shaped sheets end to end: design a round sheet and a hand-arranged one, print, fill, photograph, scan."""
import sys,subprocess,glob,json,numpy as np,cv2; sys.argv=['x']; src=open('test/e2e.py').read(); exec(src[:src.index('with sync_playwright()')])
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1366,'height':900},accept_downloads=True); g=c.new_page(); g.on('pageerror',lambda e: errs.append('js '+str(e)[:300])); g.on('console',lambda m: errs.append(m.text[:200]) if m.type=='error' else None)
    g.goto(URL); g.get_by_label('Your name').fill('T'); g.get_by_label('Password for this device').fill('hugis ng papel'); g.get_by_label('Password again').fill('hugis ng papel'); g.get_by_role('button',name='Start using').click(); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side')
    for name in ('round','own'):
        g.goto(URL+'#tests'); g.goto(URL+'#new'); g.get_by_label('Title',exact=True).fill('Test '+name)
        if name=='round': g.get_by_role('button',name='Round sheet').click(); g.wait_for_timeout(300); g.screenshot(path=f'{OUT}/30-round.png')
        else:
            g.locator('summary').first.click(); g.get_by_label('Number of items').fill('30'); g.get_by_label('My own').check(); g.wait_for_timeout(300); g.get_by_role('button',name='Ring').click(); g.wait_for_timeout(200)
            r=g.locator('.grp').nth(0).bounding_box(); g.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2); g.mouse.down(); q=g.locator('.grp').nth(3).bounding_box(); g.mouse.move(q['x']+q['width']/2,q['y']+q['height']/2,steps=6); g.mouse.up(); g.wait_for_timeout(200); ok(g.locator('.grp.clash').count()>=2,'overlap shown in red'); g.locator('aside').scroll_into_view_if_needed(); g.screenshot(path=f'{OUT}/31-clash.png')
            g.get_by_role('button',name='Create test').click(); ok('overlap' in g.inner_text('.fit'),'overlap cannot be saved')
            r=g.locator('.grp').nth(0).bounding_box(); s=g.locator('.arrange').bounding_box(); g.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2); g.mouse.down(); g.mouse.move(s['x']+s['width']*.5,s['y']+s['height']*.62,steps=6); g.mouse.up(); g.get_by_role('button',name='Turn right').click(); g.get_by_role('button',name='Turn right').click(); g.wait_for_timeout(200); ok(g.locator('.grp.clash').count()==0,'moved clear'); g.screenshot(path=f'{OUT}/32-own.png')
        g.get_by_role('button',name='Create test').click(); g.get_by_label('Copies').fill('4'); pdf=dl=None
        with g.expect_download() as d: g.get_by_role('button',name='Download answer sheets').click()
        pdf=f'{W}/{name}.pdf'; d.value.save_as(pdf); J=g.evaluate("""async()=>{const M=await import('/app/js/core/model.js'),V=await import('/app/js/core/vault.js');const t=V.get(location.hash.split('-')[1]);const L=M.layoutOf(t);t.keys[0]=L.items.map((_,i)=>1<<(i%4));await V.put(t);return {id:t.id,w:L.w,r:L.r,n:L.items.length,b:L.bubbles}}""")
        [__import__('os').remove(f) for f in glob.glob(f'{W}/sp*')]; subprocess.run(['pdftoppm','-r','200','-gray','-png',pdf,f'{W}/sp'],check=True); D=200/25.4; want={}; files=[]
        for k,f in enumerate(sorted(glob.glob(f'{W}/sp*.png'))):
            im=cv2.imread(f,0); no=k+11; sc=0
            for x in J['b']:
                if x['k']=='id' and x['o']==int(f'{no:02d}'[x['i']]): mark(im,x['x'],x['y'],J['r'],D)
            for i in range(J['n']):
                a=i%4 if rng.random()<.7 else int(rng.integers(4)); sc+=a==i%4; z=[x for x in J['b'] if x['k']=='q' and x['i']==i and x['o']==a][0]; mark(im,z['x'],z['y'],J['r'],D,.17 if (k==1 and i==7) else .8)
            want[no]=int(sc); q=f'{W}/{name}{k}.jpg'; cv2.imwrite(q,photo(im),[1,85]); files.append(q)
        g.goto(URL+'#scan')
        with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
        fc.value.set_files(files); g.wait_for_selector('text=4 sheets read',timeout=60000); got=dict(g.evaluate("async(id)=>{const M=await import('/app/js/core/model.js'),V=await import('/app/js/core/vault.js');return M.results(id).map(r=>[r.no,M.score(V.get(id),r)])}",J['id'])); ok({int(k):v for k,v in got.items()}==want,f'{name} want {want} got {got}')
        g.locator('.scans a:has(.warn)').first.click(); g.wait_for_selector('.crop image'); g.wait_for_timeout(200); g.screenshot(path=f'{OUT}/33-check-{name}.png')
    b.close()
print(passed,'checks passed',len(errs),'problems'); [print(' -',e) for e in errs]
