"""Division accounts: administrator, teacher on two devices, reset, results. Uses the stand-in server at /gas."""
import sys,re
from playwright.sync_api import sync_playwright
R0='http://localhost:8199/'; U=R0+'app/'; S=R0+'gas'; import subprocess,time,urllib.request
srv=subprocess.Popen(['node','test/serve.mjs','8199']); time.sleep(1); code=urllib.request.urlopen(R0+'gas-code').read().decode(); bad=[]; n=0
def ok(c,m):
    global n
    if c: n+=1
    else: bad.append(m); print('FAIL',m)
with sync_playwright() as p:
    b=p.chromium.launch()
    def page(vp=(1280,820)):
        c=b.new_context(viewport={'width':vp[0],'height':vp[1]},accept_downloads=True); g=c.new_page(); g.on('pageerror',lambda e:bad.append('js '+str(e)[:300])); g.on('console',lambda m:bad.append(m.text[:200]) if m.type=='error' else None); return g
    def signin(g,u,pw,rec=None):
        g.goto(U); g.get_by_role('button',name='Sign in with a division account').click(); g.get_by_label('Server address').fill(S); g.get_by_label('Username').fill(u); g.get_by_label('Password',exact=True).fill(pw); g.get_by_role('button',name='Sign in',exact=True).click()
        if rec: g.wait_for_selector('text=Your password was reset'); g.get_by_label('Recovery code').fill(rec); g.get_by_role('button',name='Sign in',exact=True).click()
    AD=R0+'admin/'; a=page(); a.goto(AD); a.get_by_role('button',name='First administrator').click(); a.get_by_label('Server address').fill(S); a.get_by_label('Setup code').fill(code.lower()); a.get_by_label('Your name').fill('LRMS Admin'); a.get_by_label('Username').fill('lrms.admin'); a.get_by_label('Password',exact=True).fill('ang admin ng LRMS'); a.get_by_role('button',name='Create administrator').click(); a.wait_for_selector('nav.side')
    a.goto(AD+'#accounts'); a.get_by_role('button',name='New account').click(); a.get_by_label('Full name').fill('Ana Reyes'); a.get_by_label('Username').fill('ana.reyes'); a.get_by_role('button',name='Create account').click(); a.wait_for_selector('.code'); tmp=a.inner_text('.code'); a.get_by_role('button',name='Done').click(); a.wait_for_selector('text=ana.reyes')
    t=page(); signin(t,'ana.reyes','mali po'*3); t.wait_for_selector('text=The username or password is not right'); ok(True,'wrong password refused'); signin(t,'ana.reyes',tmp); t.wait_for_selector('.code'); rec=t.inner_text('.code'); t.get_by_role('button',name='I have saved it').click()
    t.wait_for_selector('text=Choose your own password'); t.get_by_label('New password',exact=True).fill('sampaguita sa umaga'); t.get_by_label('New password again').fill('sampaguita sa umaga'); t.get_by_role('button',name='Change password').click(); t.wait_for_selector('nav.side'); ok(t.locator('nav.side >> text=Division').count()==0,'teacher has no Division page')
    t.goto(U+'#division'); ok(t.locator('h1').inner_text()!='Division','old division address opens Home')
    t.evaluate("""async()=>{const V=await import('/app/js/core/vault.js'),M=await import('/app/js/core/model.js');const c=await V.put({t:'class',name:'Mabini',grade:'Grade 7',learners:Array.from({length:8},(_,i)=>({id:'l'+i,no:i+1,name:'Learner '+(i+1),sex:''}))});
      const x=await V.put({t:'test',title:'Term Exam in Math 7',subject:'Mathematics',grade:'Grade 7',term:'Term 1',type:'Term Examination',date:'2026-12-01',made:Date.now(),code:777,classes:[c.id],comp:[],spec:{...M.blankSpec(),sections:[{type:'choice',title:'',count:10,labels:'ABCD',points:1}]},keys:[Array(10).fill(1)]});
      for(let i=0;i<8;i++)await V.put({t:'res',test:x.id,cls:c.id,lrn:'l'+i,no:i+1,set:0,ans:Array.from({length:10},(_,k)=>k<=i+1?1:2),chk:[],flg:{},idq:'',src:'camera',at:Date.now()});}""")
    t.goto(U+'#setup'); t.get_by_role('button',name='Sync now').click(); t.wait_for_selector('.toast:has-text("Synced")')
    t.goto(U+'#tests'); t.get_by_role('link',name='Term Exam in Math 7').click(); t.get_by_role('link',name='Analysis').click(); t.get_by_role('button',name='Submit to division').click(); t.get_by_role('button',name='Submit results').click(); t.wait_for_selector('text=Results submitted')
    # second device: phone
    q=page((390,844)); signin(q,'ana.reyes','sampaguita sa umaga'); q.wait_for_selector('nav.side'); ok(q.locator('text=Term Exam in Math 7').count()>0,'work appears on the second device'); q.evaluate("async()=>{const V=await import('/app/js/core/vault.js');const t=V.list('test')[0];t.title='Renamed on the phone';await V.put(t);const C=await import('/app/js/core/cloud.js');await C.sync()}")
    t.goto(U+'#setup'); t.get_by_role('button',name='Sync now').click(); t.wait_for_timeout(1500); t.goto(U+'#tests'); ok(t.locator('text=Renamed on the phone').count()==1,'phone change reaches the laptop')
    # lock and unlock signs in by itself
    t.goto(U+'#setup'); t.get_by_role('button',name='Lock now').click(); t.get_by_label('Password',exact=True).fill('sampaguita sa umaga'); t.get_by_role('button',name='Unlock').click(); t.wait_for_selector('#sync:has-text("Account connected")'); ok(True,'signs in after unlock')
    # division sees totals only
    a.goto(AD+'#results'); a.get_by_label('Refresh').click(); a.wait_for_selector('.finding'); ok('Term Exam in Math 7' in a.inner_text('main') and 'Learner' not in a.inner_text('table.data'),'results without names'); a.screenshot(path='/tmp/shots/21-division.png')
    import json; blob=json.dumps(urllib.request.urlopen(urllib.request.Request(S,data=json.dumps({'action':'ping'}).encode())).read().decode())
    # reset: old password dies, recovery code opens the saved work
    a.goto(AD+'#accounts'); a.get_by_label('Reset password of Ana Reyes').click(); a.get_by_role('button',name='Reset password',exact=True).last.click(); a.wait_for_selector('.code'); tmp2=a.inner_text('.code'); a.get_by_role('button',name='Done').click(); a.wait_for_timeout(300); a.screenshot(path='/tmp/shots/22-users.png')
    r=page(); signin(r,'ana.reyes',tmp2,rec); r.wait_for_selector('text=Choose your own password'); r.get_by_label('New password',exact=True).fill('bagong password ko na'); r.get_by_label('New password again').fill('bagong password ko na'); r.get_by_role('button',name='Change password').click(); r.wait_for_selector('nav.side'); ok(r.locator('text=Renamed on the phone').count()>0,'recovered after reset')
    a.goto(AD+'#activity'); a.wait_for_selector('text=password reset'); ok(True,'activity log'); b.close()
srv.kill(); print(n,'checks passed;',len(bad),'problems'); [print(' -',x) for x in bad]
