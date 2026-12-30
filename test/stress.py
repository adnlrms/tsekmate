"""Replays the problems found by the independent stress test of 29 December 2026. Every one must stay fixed."""
import subprocess,time,urllib.request,json,os,sys,cv2,numpy as np
from playwright.sync_api import sync_playwright
P=8231; R0=f'http://localhost:{P}/'; U=R0+'app/'; S=R0+'gas'; W='/tmp/stress2'; os.makedirs(W,exist_ok=True); PW='sampaguita sa umaga'; bad=[]; n=0; D=8; rng=np.random.default_rng(4)
srv=subprocess.Popen(['node','test/serve.mjs',str(P)]); import atexit; atexit.register(srv.kill); time.sleep(1); code=urllib.request.urlopen(R0+'gas-code').read().decode()
def ok(c,m):
    global n
    if c: n+=1; print("ok",m[:60],flush=True)
    else: bad.append(m); print('FAIL',m,flush=True)
MOD="const V=await import('/app/js/core/vault.js'),M=await import('/app/js/core/model.js'),S=await import('/app/js/core/stats.js'),C=await import('/app/js/core/cloud.js');"
ev=lambda g,b,a=None: g.evaluate('async(A)=>{'+MOD+b+'}',a)
MK="""const c=await V.put({t:'class',name:A.cls||'Rizal',grade:'Grade 8',learners:Array.from({length:10},(_,i)=>({id:(A.cls||'')+'l'+i,no:i+1,name:'Learner '+String(i+1).padStart(2,'0'),sex:''}))});const t=await V.put({t:'test',title:A.title||'Quiz 1',subject:'Science',grade:'Grade 8',term:'Term 1',type:'Quiz',date:'2026-12-01',made:Date.now(),code:0,classes:[c.id],comp:[],spec:{...M.blankSpec(),sections:[{type:'choice',title:'',count:20,labels:'ABCD',points:1}]},keys:[Array(20).fill(1)]});await M.freeze(t);"""
SH="const sheet=(t,no,ans,o={})=>({code:{test:t.code,cls:0,no:0,batch:0,...o},digits:[Math.floor(no/10),no%10],idFlag:'',set:0,setFlag:'',answers:ans,flags:ans.map(a=>a?'':'blank')});"
with sync_playwright() as p:
    b=p.chromium.launch()
    def new(vp=(1280,850)):
        c=b.new_context(viewport={'width':vp[0],'height':vp[1]},accept_downloads=True,service_workers='block'); g=c.new_page(); g.on('pageerror',lambda e:bad.append('js '+str(e)[:200])); return c,g
    def setup(g):
        g.goto(U); g.get_by_label('Your name').fill('Majel'); g.get_by_label('Password for this device').fill(PW); g.get_by_label('Password again').fill(PW); g.get_by_role('button',name='Start using').click(); g.wait_for_selector('.code'); r=g.inner_text('.code'); g.get_by_role('button',name='I have saved it').click(); g.wait_for_selector('nav.side'); return r
    def unlock(g,pw=PW): g.get_by_label('Password',exact=True).fill(pw); g.get_by_role('button',name='Unlock').click(); g.wait_for_selector('nav.side')
    def up(g,fs):
        g.goto(U+'#home'); g.goto(U+'#scan')
        with g.expect_file_chooser() as fc: g.get_by_role('button',name='Upload',exact=True).click()
        fc.value.set_files(fs); g.wait_for_selector('.uploading p b'); g.wait_for_timeout(150); return g.inner_text('.uploading')
    def draw(pg,L,name,ans,no=None):
        im=pg.copy()
        for x in L['b']:
            if (x['k']=='q' and ans[x['i']]==x['o']) or (no and x['k']=='id' and int(f'{no:02d}'[x['i']])==x['o']): cv2.circle(im,(int(x['x']*D),int(x['y']*D)),int(L['r']*D*.9),60,-1,cv2.LINE_AA)
        if no: cv2.putText(im,name,(int(L['nx']*D),int(L['ny']*D)),cv2.FONT_HERSHEY_SCRIPT_SIMPLEX,1.5,70,3,cv2.LINE_AA)
        h,w=im.shape; s=.88*min(1440/w,1920/h); M=cv2.getRotationMatrix2D((w/2,h/2),float(rng.uniform(-3,3)),s); M[:,2]+=[720-w/2,960-h/2]; f=f'{W}/{name}.jpg'; cv2.imwrite(f,cv2.GaussianBlur(cv2.warpAffine(im,M,(1440,1920),flags=cv2.INTER_AREA,borderValue=80),(0,0),.8),[1,90]); return f
    def sheets(g,tid,kind,page=1):
        g.goto(U+'#home'); g.goto(U+'#test-'+tid)
        g.get_by_text('Blank' if kind=='blank' else 'With learner names',exact=True).click()
        if kind=='blank': g.get_by_label('Copies').fill('1')
        with g.expect_download() as d: g.get_by_role('button',name='Download answer sheets').click()
        d.value.save_as(W+'/s.pdf'); subprocess.run(['pdftoppm','-r',str(D*25.4),'-f',str(page),'-l',str(page),'-gray','-singlefile','-png',W+'/s.pdf',W+'/s'],check=True)
        return cv2.imread(W+'/s.png',0),ev(g,"const L=M.layoutOf(V.get(A));return {r:L.r,b:L.bubbles,nx:L.nameAt.x,ny:L.nameAt.y}",tid)
    c,g=new(); rec=setup(g); t=ev(g,MK+"return t.id",{}); key=[0]*20

    # C1: two learners shade the same number
    pg,L=sheets(g,t,'blank'); ben=key[:]; ben[3]=1; ben[7]=2; ben[11]=3; ana=draw(pg,L,'Ana',key,5); benf=draw(pg,L,'Ben',ben,5); r=up(g,[ana,benf]); ok('1 number used twice' in r,'C1 said on upload: '+r)
    x=ev(g,"return M.results(A).map(r=>[r.id,M.score(V.get(A),r),M.ask(r).q])",t); ok(sorted(q[1] for q in x)==[17,20] and [q[2] for q in x if q[1]==17]==['dup'],'C1 both papers kept')
    ok(ev(g,"return M.counted(A).length",t)==1,'C1 second sheet not counted yet'); d=[q[0] for q in x if q[2]=='dup'][0]; g.goto(U+'#check-'+d); g.wait_for_selector('.pair .crop >> nth=1'); g.wait_for_timeout(200); g.screenshot(path='/tmp/shots/40-pair.png')
    g.get_by_label('Learner',exact=True).select_option(label='6. Learner 06'); g.wait_for_selector('text=Learner 06'); ok(sorted(ev(g,"return M.counted(A).map(r=>[r.no,M.score(V.get(A),r)])",t))==[[5,20],[6,17]],'C1 settled')
    ok('already scanned before' in up(g,[ana,benf]) and ev(g,"return M.results(A).length",t)==2,'the same files again add nothing')
    # C2 and H2: named sheets, correction, renumbering
    t2=ev(g,MK+"return t.id",{'title':'Named','cls':'Mabini'}); pg,L=sheets(g,t2,'named',3); f=draw(pg,L,'l3',ben); up(g,[f]); rid=ev(g,"const r=M.results(A)[0];return [r.id,M.whoIs(r),M.score(V.get(A),r)]",t2); ok(rid[1:]==['Learner 03',17],'named sheet '+str(rid))
    g.goto(U+'#check-'+rid[0]); g.locator('summary',has_text='Correct an answer').click(); g.get_by_label('Item to correct').select_option('3'); g.get_by_label('Answer to item 4').get_by_role('button',name='A',exact=True).click(); g.wait_for_timeout(200); ok(ev(g,"return M.score(V.get(A),M.results(A)[0])",t2)==18,'C2 corrected by hand')
    b2=ben[:]; b2[15]=9; r=up(g,[draw(pg,L,'l3again',b2)]); ok(ev(g,"return M.results(A).map(r=>[M.score(V.get(A),r),r.chk])",t2)==[[18,[15]]],'C2 correction survives a rescan and the doubtful item is asked')
    ev(g,"const c=V.list('class').find(c=>c.name==='Mabini');c.learners.forEach(l=>{if(l.no>=3)l.no++});c.learners.push({id:'late',no:3,name:'Late Enrollee',sex:''});c.learners.sort((a,b)=>a.no-b.no);await V.put(c);await V.del(...M.results(A).map(r=>r.id))",t2); up(g,[draw(pg,L,'l3late',ben)]); ok(ev(g,"return M.results(A).map(M.whoIs)",t2)==['Learner 03'],'H2 old paper still belongs to Learner 03')
    pg,L=sheets(g,t2,'named',3); up(g,[draw(pg,L,'late',key)]); ok(sorted(ev(g,"return M.results(A).map(r=>[M.whoIs(r),M.score(V.get(A),r)])",t2))==[['Late Enrollee',20],['Learner 03',17]],'H2 new paper belongs to the late enrollee')
    # blanks are shown
    t3=ev(g,MK+"return t.id",{'title':'Blanks','cls':'Luna'}); pg,L=sheets(g,t3,'blank'); bl=key[:]; bl[4]=9; r=up(g,[draw(pg,L,'blank',bl,2)]); ok('1 to check' in r,'M1 blank asked'); g.locator('.scans a').first.click(); g.wait_for_selector('text=1 item read as blank'); g.screenshot(path='/tmp/shots/41-blank.png'); g.get_by_role('button',name='Yes, blank').click(); g.wait_for_selector('text=Nothing left')
    # H3 one set without a key
    s=ev(g,MK+SH+"t.spec.sets=2;t.keys=[Array(20).fill(1),Array(20).fill(0)];t.sheet=null;await V.put(t);await M.freeze(t);for(let i=1;i<=6;i++){const s=sheet(t,i,Array(20).fill(1));s.set=i%2;await M.fileScan(t,s,{src:'x'})}return t.id",{'title':'Two sets','cls':'Jacinto'}); g.goto(U+'#test-'+s+'-analysis'); ok(g.locator('text=every item in every set').count()==1 and g.locator('.finding').count()==0,'H3 no MPS without every key')
    # H4 design locked after scanning
    g.goto(U+'#edit-'+t2); ok(g.locator('text=This design is locked').count()==1,'H4 design locked'); g.get_by_role('button',name='Copy and edit').click(); g.wait_for_selector('text=Edit design'); g.get_by_label('Number of items').fill('15'); g.wait_for_timeout(250); g.get_by_label('Choices').select_option('ABC'); g.get_by_role('button',name='Save design').click(); g.wait_for_selector('text=Which sheets'); ok(ev(g,"const t=V.get(location.hash.split('-')[1]);return [t.keys[0].length,t.keys[0].every(k=>k===1),t.title]")==[15,True,'Named (copy)'],'H4 key follows its items')
    # keys pasted in a layout with two meanings are refused
    g.goto(U+'#test-'+t+'-key'); g.get_by_label('Type the key').fill('1\tA\tB\n2\tB\tC\n3\tC\tD'); k0=ev(g,'return V.get(A).keys',t); g.get_by_role('button',name='Fill the key').click(); g.wait_for_selector('text=more than one column'); ok(ev(g,'return V.get(A).keys',t)==k0,'N5 unclear paste changes nothing')
    # every tap on the key screen is kept, one after the other and fast
    g.goto(U+'#home'); g.goto(U+'#test-'+t+'-key'); g.wait_for_selector('.keygrid'); rows=g.locator('.kr')
    for i in range(20): rows.nth(i).get_by_role('button',name='ABCD'[(i*3+1)%4],exact=True).click()
    g.wait_for_timeout(300); g.evaluate("()=>{const q=[...document.querySelectorAll('.kr')];q[0].querySelectorAll('.bub')[2].click();q[1].querySelectorAll('.bub')[3].click()}"); g.wait_for_timeout(300); want=[(0,2,4,8)[(i*3+1)%4] for i in range(20)]; want[0]=4; want[1]=8
    k=ev(g,'return V.get(A).keys[0]',t); ok(k==want,'tapped keys are all saved '+str(k)); g.reload(); unlock(g); ok(ev(g,'return V.get(A).keys[0]',t)==want,'and still there after reopening')
    # double press
    g.goto(U+'#test-'+t); g.locator('summary',has_text='Manage this test').click(); g.evaluate("()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Copy test'));for(let i=0;i<4;i++)b.click()}"); g.wait_for_timeout(600); ok(ev(g,"return V.list('test').filter(t=>t.title==='Quiz 1 (copy)').length")==1,'one copy from four presses')
    # H6 saving fails: said aloud, screen shows the truth, works again afterwards
    FAIL="()=>{const o=window.__p=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('full','QuotaExceededError')}}"; FIX="()=>{IDBObjectStore.prototype.put=window.__p}"
    g.goto(U+'#test-'+t); g.locator('summary',has_text='Manage this test').click(); g.get_by_role('button',name='Details').click(); g.evaluate(FAIL); g.get_by_label('Title').fill('Never saved'); g.get_by_role('button',name='Save details').click(); g.wait_for_selector('.toast:has-text("NOT SAVED")'); ok(ev(g,"return V.get(A).title",t)=='Quiz 1','H6 memory matches the disk'); g.evaluate(FIX); g.get_by_role('button',name='Save details').click(); g.wait_for_selector('h1:has-text("Never saved")'); ok(True,'H6 saving works again')
    g.evaluate(FAIL); r=up(g,[draw(pg,L,'full',key,7)]); ok('NOT SAVED' in r,'H6 upload says so: '+r); g.evaluate(FIX); ok('1 sheet read' in up(g,[f'{W}/full.jpg']),'H6 same photo accepted later')
    # H7 joining an account fails halfway
    ev(g,"const nr=V.rand(32),rec=await V.lockKey(nr,'x',1000);const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('full','QuotaExceededError')};try{await V.rekey(nr,rec,'other password')}catch(e){}IDBObjectStore.prototype.put=o;await V.put({t:'class',name:'After',grade:'',learners:[]})"); k=ev(g,"return V.raw().length"); g.reload(); unlock(g); ok(ev(g,"return [V.raw().length,V.damage()]")==[k,0],'H7 everything still opens')
    # H8 restore brings back deletions on request
    with g.expect_download() as dd: g.goto(U+'#setup'); g.get_by_role('button',name='Download backup').click()
    dd.value.save_as(W+'/b.tsekmate'); ev(g,"await M.deleteTest(V.get(A))",t2); g.goto(U+'#home'); g.goto(U+'#setup')
    with g.expect_file_chooser() as fc: g.get_by_role('button',name='Restore from a backup').click()
    fc.value.set_files(W+'/b.tsekmate'); g.get_by_label('Password or recovery code').fill(PW); g.get_by_role('button',name='Restore',exact=True).click(); g.wait_for_selector('text=Bring back deleted records?'); ok('1 test' in g.inner_text('dialog >> nth=-1') and '2 scanned sheets' in g.inner_text('dialog >> nth=-1'),'H8 names what was deleted'); g.get_by_role('button',name='Bring them back').click(); g.wait_for_selector('text=restored'); ok(ev(g,"return [!!V.get(A),M.results(A).length]",t2)==[True,2],'H8 test and scores are back')
    # H9 second window
    h=c.new_page(); h.goto(U); unlock(h); g.wait_for_selector('text=opened in another window'); ok(True,'H9 first window closes'); ev(h,"await V.put({t:'class',name:'From window 2',grade:'',learners:[]})"); unlock(g); h.wait_for_selector('text=opened in another window'); ok(ev(g,"return V.list('class').some(c=>c.name==='From window 2')"),'H9 nothing lost between windows'); h.close()
    # M8 damaged records in a backup
    ok(ev(g,"const n=await V.merge([{id:'bad1',t:'test',u:7e15,title:'x'},{id:'bad2',t:'class',u:1e13,name:'q'},{id:'bad3',t:'res',u:1e13,test:A,ans:'zz'},{id:'__proto__',t:'set',u:1e13},{id:'far',t:'class',u:7e15,name:'Far',grade:'',learners:[]}]);const f=V.get('far');f.name='Near';await V.put(f);return [n,V.get('far').name]",t)==[1,'Near'],'M8 malformed records refused'); 
    for q in ('home','tests','classes'): g.goto(U+'#'+q); g.wait_for_timeout(100); ok(g.locator('main h1').count()==1,'M8 '+q)
    # draft survives the idle lock
    g.goto(U+'#new'); g.get_by_label('Title',exact=True).fill('Half finished'); g.evaluate("()=>window.dispatchEvent(new Event('tm-lock'))"); g.wait_for_selector('text=Hello,'); unlock(g); g.goto(U+'#new'); ok(g.get_by_label('Title',exact=True).input_value()=='Half finished','draft kept')
    # M9 size
    ms=ev(g,"""const rs=[];for(let k=0;k<30;k++){const c=await V.put({t:'class',name:'Big '+k,grade:'',learners:Array.from({length:50},(_,i)=>({id:'b'+k+'_'+i,no:i+1,name:'L '+i,sex:''}))});for(let j=0;j<10;j++){const t=await V.put({t:'test',title:'T'+k+'.'+j,subject:'',grade:'',term:'',type:'Quiz',date:'2026-10-01',made:1,code:0,classes:[c.id],comp:[],spec:{...M.blankSpec(),sections:[{type:'choice',title:'',count:30,labels:'ABCD',points:1}]},keys:[Array(30).fill(1)]});for(let i=0;i<50;i++)rs.push({t:'res',test:t.id,cls:c.id,lrn:'b'+k+'_'+i,no:i+1,set:0,ans:Array.from({length:30},()=>1<<Math.floor(Math.random()*4)),chk:[],blk:[],flg:{},idq:'',src:'x',at:1})}}await V.put(...rs);const o={n:M.tests().length+' tests, '+V.list('res').length+' results'};for(const p of['home','tests','classes']){location.hash='privacy';await new Promise(r=>setTimeout(r,60));const a=performance.now();location.hash=p;await new Promise(r=>setTimeout(r,0));document.body.offsetHeight;o[p]=Math.round(performance.now()-a)}return o"""); print('size:',ms); ok(ms['home']<700,'M9 home speed')
    c.close()

    # ---- accounts: two devices ----
    def signin(g,u,pw):
        g.goto(U); g.get_by_role('button',name='Sign in with a division account').click(); g.get_by_label('Server address').fill(S); g.get_by_label('Username').fill(u); g.get_by_label('Password',exact=True).fill(pw); g.get_by_role('button',name='Sign in',exact=True).click()
    _,a=new(); a.goto(R0+'admin/'); adm=lambda js,x=None: a.evaluate('async(x)=>{const N=await import("/admin/js/api.js");'+js+'}',x); adm("await N.bootstrap(x[0],x[1],'boss','Boss','ang admin ng LRMS');await N.login(x[0],'boss','ang admin ng LRMS')",[S,code])
    adm("await N.act('create',{user:'ana',name:'Ana',school:'S',role:'teacher',auth:await N.authFor('ana','unang password ko')})")
    _,l=new(); signin(l,'ana','unang password ko'); l.wait_for_selector('.code'); rec=l.inner_text('.code'); l.get_by_role('button',name='I have saved it').click(); l.get_by_label('New password',exact=True).fill(PW); l.get_by_label('New password again').fill(PW); l.get_by_role('button',name='Change password').click(); l.wait_for_selector('nav.side'); T=ev(l,MK+"await C.sync();return t.id",{})
    _,m=new((390,844)); signin(m,'ana',PW); m.wait_for_selector('nav.side'); ok(ev(m,"return !!V.get(A)",T),'second device has the test')
    # fast clock on the laptop; different fields on each device
    ev(l,"const o=Date.now;Date.now=()=>o()+6e5;const t=V.get(A);t.title='Laptop title';await V.put(t);await C.sync()",T); ev(m,"await C.sync();const t=V.get(A);t.title='Phone title, later';await V.put(t);await C.sync()",T); ev(l,"await C.sync()"); ok(ev(l,"return V.get(A).title",T)=='Phone title, later','H9 later edit wins over a fast clock')
    ev(l,"const t=V.get(A);t.subject='Physics';await V.put(t)",T); ev(m,"const t=V.get(A);t.keys[0]=Array(20).fill(2);await V.put(t);await C.sync()",T); ev(l,"await C.sync()"); ev(m,"await C.sync()"); ok(all(ev(q,"const t=V.get(A);return [t.subject,t.keys[0][0]]",T)==['Physics',2] for q in(l,m)),'H9 key and subject edits are joined')
    F=SH+"const t=V.get(A[0]);await M.fileScan(t,sheet(t,A[1],A[2]),{src:'x'});"; one=[1]*20; two=[2]*20
    ev(l,F,[T,4,one]); ev(m,F,[T,4,one]); ev(l,F,[T,7,one]); ev(m,F,[T,7,two])
    for q in(l,m,l,m): ev(q,"await C.sync()")
    r=[sorted(ev(q,"return M.results(A).map(r=>[r.no,M.ask(r).q])",T)) for q in(l,m)]; ok(r[0]==r[1]==[[4,''],[7,''],[7,'dup']],'H9 one paper once, two papers twice: '+str(r))
    # second round: corrections on both devices, an open key screen, papers given to someone else
    ev(l,F,[T,2,one]); ev(l,"await C.sync()"); ev(m,"await C.sync();const r=M.results(A).find(r=>r.no===2);r.ans[3]=4;await V.put(r)",T); ev(l,"const r=M.results(A).find(r=>r.no===2);r.ans[8]=8;await V.put(r)",T)
    for q in(l,m,l,m): ev(q,"await C.sync()")
    ok(all(ev(q,"const r=M.results(A).find(r=>r.no===2);return [r.ans[3],r.ans[8]]",T)==[4,8] for q in(l,m)),'N3 both corrections kept')
    ev(m,"const t=V.get(A);t.spec.sets=2;t.keys=[Array(20).fill(1),Array(20).fill(1)];await V.put(t);await C.sync()",T); ev(l,"await C.sync()"); l.goto(U+'#test-'+T+'-key'); l.wait_for_selector('.keygrid'); ev(m,"const t=V.get(A);t.keys[1]=Array(20).fill(8);t.title='Renamed meanwhile';await V.put(t);await C.sync()",T)
    l.evaluate("()=>{window.G=document.querySelector('[aria-label=\"Item 1\"] .bub:nth-of-type(2)')}"); l.locator('.kr').nth(0).get_by_role('button',name='B',exact=True).click(); ev(l,"await C.sync()"); l.wait_for_timeout(150); l.locator('.kr').nth(1).get_by_role('button',name='C',exact=True).click(); l.wait_for_timeout(150); ev(l,"await C.sync()"); ev(m,"await C.sync()")
    ok(all(ev(q,"const t=V.get(A);return [t.keys[0].slice(0,3),t.keys[1][0],t.title]",T)==[[2,4,1],8,'Renamed meanwhile'] for q in(l,m)),'N2 open key screen keeps the other device\'s work '+str(ev(l,"const t=V.get(A);return [t.keys[0].slice(0,3),t.keys[1][0],t.title]",T)))
    ev(m,"const t=V.get(A);t.spec.sets=1;t.keys=[Array(20).fill(1)];await V.put(t);await C.sync()",T); ev(l,"await C.sync()")
    w=[1,2,4,8]*5; w2=w[:]; w2[0]=2; ev(l,F,[T,1,w]); ev(l,"const r=M.results(A).find(r=>r.no===1);const c=V.list('class')[0].learners.find(x=>x.no===3);r.lrn=c.id;r.no=3;r.ok=Date.now();await V.put(r)",T); ev(l,F,[T,1,w2]); r=ev(l,"return M.results(A).filter(r=>[1,3].includes(r.no)).map(r=>[r.no,M.ask(r).q])",T); ok(sorted(r)==[[1,'again'],[3,'']],'N4 a paper already given to someone else is asked '+str(r))
    # C3: unsynced scans survive a password reset
    ev(m,F,[T,9,one]); before=ev(m,"return M.results(A).length",T); uid=adm("return (await N.act('users')).users.find(u=>u.user==='ana').id"); adm("await N.act('reset',{id:x,auth:await N.authFor('ana','pansamantala lang ito')})",uid)
    m.reload(); m.get_by_role('button',name='I forgot my password').click(); m.get_by_role('button',name='Sign in again').click(); m.get_by_label('Server address').fill(S); m.get_by_label('Username').fill('ana'); m.get_by_label('Password',exact=True).fill('pansamantala lang ito'); m.get_by_role('button',name='Sign in',exact=True).click(); m.wait_for_selector('text=Your password was reset'); m.get_by_label('Recovery code').fill(rec); m.get_by_role('button',name='Sign in',exact=True).click(); m.wait_for_selector('text=Choose your own password'); m.get_by_label('New password',exact=True).fill('bagong password ko na'); m.get_by_label('New password again').fill('bagong password ko na'); m.get_by_role('button',name='Change password').click(); m.wait_for_selector('nav.side'); ok(ev(m,"return M.results(A).length",T)==before,'C3 unsynced scans survive')
    # the laptop still has the old password: sign in again with the new one, keeping its own work
    ev(l,F,[T,10,one]); l.reload(); l.get_by_role('button',name='I forgot my password').click(); l.get_by_role('button',name='Sign in again').click(); l.get_by_label('Server address').fill(S); l.get_by_label('Username').fill('ana'); l.get_by_label('Password',exact=True).fill('bagong password ko na'); l.get_by_role('button',name='Sign in',exact=True).click(); l.wait_for_selector('nav.side'); ok(ev(l,"return M.results(A).some(r=>r.no===10)&&M.results(A).some(r=>r.no===9)",T),'C3 laptop keeps its own and gets the rest')
    b.close()
srv.kill(); print(n,'checks passed;',len(bad),'problems'); [print(' -',x) for x in bad]
