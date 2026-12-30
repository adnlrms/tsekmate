"""Admin console, from the setup code to closing submissions, and what teachers see afterwards. Uses the stand-in server at /gas."""
import subprocess,time,urllib.request,json,atexit,os
from playwright.sync_api import sync_playwright
P='8198'; R0=f'http://localhost:{P}/'; U=R0+'app/'; AD=R0+'admin/'; S=R0+'gas'; O='/tmp/shots/admin/'; os.makedirs(O,exist_ok=True)
srv=subprocess.Popen(['node','test/serve.mjs',P]); atexit.register(srv.kill); time.sleep(1); code=urllib.request.urlopen(R0+'gas-code').read().decode(); bad=[]; n=0
def ok(c,m):
    global n
    if c: n+=1; print('ok',m)
    else: bad.append(m); print('FAIL',m)
with sync_playwright() as p:
    b=p.chromium.launch()
    def page(vp=(1360,860)):
        c=b.new_context(viewport={'width':vp[0],'height':vp[1]},accept_downloads=True); g=c.new_page(); g.set_default_timeout(20000); g.on('pageerror',lambda e:bad.append('js '+str(e)[:300])); g.on('console',lambda m:bad.append(m.text[:200]) if m.type=='error' else None); return g
    def adminin(g,u,pw): g.goto(AD); g.get_by_label('Server address').fill(S); g.get_by_label('Username').fill(u); g.get_by_label('Password',exact=True).fill(pw); g.get_by_role('button',name='Sign in',exact=True).click()
    def teach(g,u,pw): g.goto(U); g.get_by_role('button',name='Sign in with a division account').click(); g.get_by_label('Server address').fill(S); g.get_by_label('Username').fill(u); g.get_by_label('Password',exact=True).fill(pw); g.get_by_role('button',name='Sign in',exact=True).click()
    a=page(); a.goto(AD); a.screenshot(path=O+'01-signin.png'); a.get_by_role('button',name='First administrator').click(); a.get_by_label('Server address').fill(S); a.get_by_label('Setup code').fill('MALI'); a.get_by_label('Your name').fill('LRMS Admin'); a.get_by_label('Username').fill('lrms.admin'); a.get_by_label('Password',exact=True).fill('ang admin ng LRMS'); a.get_by_role('button',name='Create administrator').click(); a.wait_for_selector('text=That setup code is not right')
    a.get_by_label('Setup code').fill(code.lower()); a.get_by_role('button',name='Create administrator').click(); a.wait_for_selector('text=Set up your division'); ok(True,'first administrator goes straight in'); a.screenshot(path=O+'02-first.png')
    nav=a.inner_text('.navs'); ok(not any(w in nav for w in('Scan','Tests','Classes')) and 'Accounts' in nav,'no scanning, tests or classes in the console')
    ok(a.evaluate("async()=>(await indexedDB.databases()).length")==0,'nothing stored in the learner database')
    # settings
    a.goto(AD+'#settings'); a.get_by_label('Division name').fill('SDO Sample Province'); a.get_by_label('Notice on the sign-in page').fill('Server maintenance on Friday, 5 PM.'); a.goto(AD+'#accounts'); a.wait_for_selector('text=Leave without saving?'); a.get_by_role('button',name='Stay on this page').click(); a.get_by_role('button',name='Save details').click(); a.wait_for_selector('text=Details saved'); ok(True,'settings saved, unsaved changes guarded')
    # schools
    a.goto(AD+'#schools'); a.get_by_role('button',name='Add schools').first.click(); a.get_by_label('Schools',exact=True).fill('School ID\tSchool Name\tDistrict\n131001\tMabini Elementary School\tNorth\n131002\tRizal National High School\tNorth\n131003\tBonifacio Integrated School\tSouth\n131003\tBonifacio Integrated School\tSouth'); a.locator('dialog').get_by_role('button',name='Add schools').click(); a.wait_for_selector('text=3 schools added'); ok(a.locator('table.data tbody tr').count()==3,'schools pasted, repeated one dropped')
    # many teachers
    a.goto(AD+'#addmany'); a.get_by_label('Names from Excel').fill('Name\tSchool\n'+'\n'.join(['Dela Cruz, Juan P.\tMabini Elementary School','Reyes, Ana M.\tRizal National High School','Santos, Lito\tRizal Natl HS','Santos, Lito\tBonifacio Integrated School']+[f'Guro, Bilang{chr(97+i//26)}{chr(97+i%26)}\tBonifacio Integrated School' for i in range(28)])); a.get_by_role('button',name='Check the list').click(); a.wait_for_selector('text=32 teachers, 1 with a school that is not on your list'); a.screenshot(path=O+'03-check.png')
    a.get_by_label('Username of Reyes, Ana M.').fill('a'); a.wait_for_selector('text=1 to fix'); ok(a.get_by_role('button',name='Create 32 accounts').is_disabled(),'a bad username blocks the batch'); a.get_by_label('Username of Reyes, Ana M.').fill('ana.reyes')
    t0=time.time(); a.get_by_role('button',name='Create 32 accounts').click(); a.wait_for_selector('text=32 accounts created',timeout=120000); print('  32 accounts in',round(time.time()-t0,1),'s'); a.screenshot(path=O+'04-created.png')
    a.goto(AD+'#overview'); a.wait_for_selector('text=Leave without the passwords?'); a.get_by_role('button',name='Stay on this page').click()
    with a.expect_download() as d: a.get_by_role('button',name='Download usernames').click()
    import openpyxl; book=lambda v:(v.save_as('/tmp/x.xlsx'),openpyxl.load_workbook('/tmp/x.xlsx'))[1]; ws=book(d.value).active; R={r[2]:r for r in ws.iter_rows(min_row=2,values_only=True)}; ok(len(R)==32 and 'lito.santos2' in R and R['ana.reyes'][4]==U,'password list has everyone, same names told apart')
    # overview and fixing the school name
    a.goto(AD+'#overview'); a.wait_for_selector('ul.needs'); tx=a.inner_text('main'); ok('1 account without a school on your list' in tx and 'No server copy yet' in tx and '32 teachers not signed in yet' in tx,'overview lists what needs attention'); a.screenshot(path=O+'05-overview.png')
    a.goto(AD+'#schools'); a.get_by_role('button',name='Correct the name').click(); a.get_by_label('Correct school').select_option(label='Rizal National High School'); a.get_by_role('button',name='Replace').click(); a.wait_for_selector('text=School name corrected'); ok('Rizal Natl HS' not in a.inner_text('main'),'misspelled school corrected'); a.screenshot(path=O+'06-schools.png')
    # template
    a.goto(AD+'#template-new'); a.get_by_label('Template name').fill('Division Term Exam, Grades 7 to 10'); a.get_by_label('Short note').fill('Use for all Term 2 exams'); a.wait_for_timeout(300); a.screenshot(path=O+'07-template.png',full_page=True); ok('Answer key' not in a.inner_text('main'),'template editor has no answer key'); a.get_by_role('button',name='Publish to teachers').click(); a.wait_for_selector('text=Shown to teachers'); a.screenshot(path=O+'08-templates.png')
    a.goto(AD+'#settings'); a.get_by_role('button',name='Make a copy now').click(); a.wait_for_selector('text=Last copy'); a.screenshot(path=O+'09-settings.png',full_page=True)
    # teacher side
    t=page((390,844)); teach(t,'ana.reyes',R['ana.reyes'][3]); t.get_by_role('button',name='I have saved it').click(); t.wait_for_selector('text=Choose your own password'); t.get_by_label('New password',exact=True).fill('sampaguita sa umaga'); t.get_by_label('New password again').fill('sampaguita sa umaga'); t.get_by_role('button',name='Change password').click(); t.wait_for_selector('nav.side')
    ok(t.locator('.navs a').count()==5 and 'Division' not in t.inner_text('.navs'),'teacher app has no admin pages'); t.goto(U+'#new'); ok('Division Term Exam, Grades 7 to 10' in t.inner_text('.presets >> nth=0') and 'From SDO Sample Province' in t.inner_text('main'),'official template comes first'); t.screenshot(path=O+'10-teacher-new.png')
    t.get_by_role('button',name='Division Term Exam').click(); t.get_by_label('Title').fill('Term Exam in Science 8'); t.get_by_label('Subject').fill('Science'); t.get_by_role('button',name='Create test').click(); t.wait_for_selector('h1:has-text("Term Exam in Science 8")'); ok(t.evaluate("async()=>{const V=await import('/app/js/core/vault.js');const x=V.list('test')[0];return x.spec.sections[0].count+' '+x.type}")=='50 Term Examination','test made from the official template')
    ok(t.evaluate("async()=>{const C=await import('/app/js/core/cloud.js');return C.divisionName()}")=='SDO Sample Province','division name reaches the reports')
    SUB="async(x)=>{const C=await import('/app/js/core/cloud.js');try{await C.submit(x);return 'sent'}catch(e){return e.message}}"; res=lambda i,**k:{**dict(id=i,title='Term Exam in Science 8',subject='Science',grade='Grade 8',term='Term 2',type='Term Examination',section='Sampaguita',takers=40,items=50,max=50,mean=31.2,mps=62.4,bands=[1,2,3,4,5],rates=[.5],date='2026-12-10'),**k}
    ok([t.evaluate(SUB,res('a')),t.evaluate(SUB,res('b',subject='Mathematics',section='Narra',mps=48.1,mean=24.05)),t.evaluate(SUB,res('c',date='2026-03-02',section='Molave',mps=70))]==['sent']*3,'results submitted')
    # wrong doors
    w=page(); teach(w,'lrms.admin','ang admin ng LRMS'); w.wait_for_selector('text=This is an administrator account'); ok(w.evaluate("async()=>{const V=await import('/app/js/core/vault.js');return V.status()}")=='new','administrator turned away from the teacher app, nothing stored')
    w=page(); adminin(w,'ana.reyes','sampaguita sa umaga'); w.wait_for_selector('text=This is a teacher account'); ok(True,'teacher turned away from the console')
    # results
    a.goto(AD+'#results'); a.get_by_label('Refresh').click(); a.wait_for_selector('.finding'); tx=a.inner_text('main'); ok('2 classes' in tx and 'Molave' not in tx and '2 schools with no results' in tx,'results open on this school year'); a.screenshot(path=O+'11-results.png',full_page=True)
    a.get_by_label('School year').select_option('2025-2026'); ok('Molave' in a.inner_text('main'),'earlier school year can be chosen'); a.get_by_label('School year').select_option('2026-2027'); a.get_by_label('Subject').select_option('Mathematics')
    with a.expect_download() as d: a.get_by_role('button',name='Excel').click()
    wb=book(d.value); ok(wb.sheetnames==['Results','By school','By subject','No results'] and wb['Results'].max_row==2 and wb['No results'].max_row==3,'Excel report follows the filters'); a.get_by_role('button',name='Clear filters').click()
    a.get_by_label('Remove Term Exam in Science 8, Narra').click(); a.get_by_role('button',name='Remove result').click(); a.wait_for_selector('text=Result removed'); ok('Narra' not in a.inner_text('main'),'a wrong result can be removed')
    a.goto(AD+'#settings'); a.locator('label.toggle',has_text='Accept submissions').click(); a.wait_for_selector('text=Submissions closed'); ok(t.evaluate(SUB,res('d'))=='notnow','closed submissions are refused')
    # accounts
    a.goto(AD+'#accounts'); a.get_by_label('Search').fill('juan'); a.get_by_label('Edit details of Dela Cruz, Juan P.').click(); a.locator('dialog').get_by_label('School').select_option(label='Bonifacio Integrated School'); a.get_by_role('button',name='Save',exact=True).click(); a.wait_for_selector('.toast:has-text("Saved")'); a.get_by_label('Search').fill('juan'); ok('Bonifacio' in a.inner_text('table.data'),'teacher moved to another school')
    a.get_by_label('Reset password of Dela Cruz').click(); a.locator('dialog').get_by_role('button',name='Reset password').click(); a.wait_for_selector('.code'); a.get_by_role('button',name='Done').click(); a.wait_for_timeout(200); a.get_by_label('Deactivate account of Dela Cruz').click(); a.locator('dialog').get_by_role('button',name='Deactivate').click(); a.wait_for_selector('text=Account deactivated'); a.screenshot(path=O+'12-accounts.png')
    a.get_by_role('button',name='New account').click(); a.get_by_label('Account for').select_option('admin'); a.get_by_label('Full name').fill('Pangalawang Admin'); a.get_by_label('Username').fill('admin.two'); a.screenshot(path=O+'13-new.png'); a.get_by_role('button',name='Create account').click(); a.wait_for_selector('.code'); tp=a.inner_text('.code'); a.get_by_role('button',name='Done').click()
    x=page(); adminin(x,'admin.two',tp); x.wait_for_selector('text=Choose your own password'); x.get_by_label('New password',exact=True).fill('pangalawa sa opisina'); x.get_by_label('New password again').fill('pangalawa sa opisina'); x.get_by_role('button',name='Change password').click(); x.wait_for_selector('nav.side'); ok(True,'second administrator starts with an own password')
    x.reload(); x.wait_for_selector('nav.side'); ok(True,'a reload keeps the session'); x.evaluate("()=>{const k='tsekmate-admin',s=JSON.parse(sessionStorage.getItem(k));s.at-=16*60000;sessionStorage.setItem(k,JSON.stringify(s))}"); x.goto('about:blank'); x.goto(AD); x.wait_for_selector('text=Administrator sign-in'); ok(True,'an idle session needs the password again')
    a.goto(AD+'#activity'); a.wait_for_selector('text=template published'); ok(all(w in a.inner_text('main') for w in('25 accounts created','7 accounts created','school name corrected','password reset','result removed','server copy made','administrator created')),'every action is in the activity log'); a.screenshot(path=O+'14-activity.png')
    # every page at seven widths
    src=open('test/screens.py').read(); CHECK=eval(src.split('CHECK=')[1].split('\n')[0]); tid=a.evaluate("async()=>{const A=await import('/admin/js/api.js');return A.S.templates[0].id}"); iss=[]
    for w,hh in [(320,568),(390,844),(600,960),(768,1024),(1024,768),(1440,900),(1920,1080)]:
        a.set_viewport_size({'width':w,'height':hh})
        for q in('overview','accounts','addmany','schools','results','templates','template-'+tid,'activity','settings'):
            a.goto(AD+'#'+q); a.wait_for_timeout(200); iss+=[(w,q[:8],m) for m in a.evaluate(CHECK)]
            if w in(320,768): a.screenshot(path=f"{O}w-{q[:8]}-{w}.png",full_page=True)
    for i in dict.fromkeys(iss): print('  ',i)
    ok(not iss,'nine pages at seven widths: no overflow, no small targets, no leaked values'); a.set_viewport_size({'width':1360,'height':860})
    a.get_by_role('button',name='Sign out').first.click(); a.wait_for_selector('text=Administrator sign-in'); ok(a.evaluate("()=>sessionStorage.length")==0,'signing out clears the session'); a.go_back(); a.wait_for_timeout(300); ok(a.locator('nav.side').count()==0,'Back does not reopen the console')
    b.close()
print(n,'checks passed;',len(bad),'problems'); [print(' -',x) for x in bad]
