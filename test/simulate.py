"""Makes phone-like photos of filled sheets. The PDF is rasterised by poppler, pencil marks are drawn,
then curl, perspective, uneven light, shadow, blur, noise and JPEG are applied.
usage: simulate.py layouts.json pdfdir outdir count level seed"""
import json, sys, numpy as np, cv2, subprocess, os
lay, pdfs, out, count, level, seed = sys.argv[1:7]; count=int(count); rng=np.random.default_rng(int(seed)); os.makedirs(out, exist_ok=True)
LAY=json.load(open(lay)); D=200/25.4; truth=[]
ROUGH=level=='rough'; LV={'easy':0,'normal':1,'hard':2,'rough':1}[level]
pages={}
for k in LAY:
    subprocess.run(['pdftoppm','-r','200','-gray','-f','1','-l','1','-png',f'{pdfs}/{k}.pdf',f'/tmp/pg_{k}'],check=True)
    f=[x for x in os.listdir('/tmp') if x.startswith(f'pg_{k}-')][0]; pages[k]=cv2.imread('/tmp/'+f,0)[:int(LAY[k]['h']*D)+1,:int(LAY[k]['w']*D)+1]
def pencil(im,x,y,r,dark,cover,sloppy):
    """scribbled pencil disc: strokes with gaps, off centre, a bit outside"""
    R=int(r*D*1.6); cx,cy=x*D+rng.normal(0,sloppy)*D,y*D+rng.normal(0,sloppy)*D; n=2*R+1; m=np.zeros((n,n),np.uint8)
    rr=r*D*cover; ang=rng.uniform(0,np.pi); step=rng.uniform(1.2,2.2); t=-rr
    while t<rr:
        half=np.sqrt(max(0,rr*rr-t*t))*rng.uniform(.88,1.05); a=np.array([np.cos(ang),np.sin(ang)]); b=np.array([-a[1],a[0]])
        p=b*t-a*half+R; q=b*t+a*half+R; cv2.line(m,tuple(int(v*8) for v in p),tuple(int(v*8) for v in q),255,int(rng.integers(2,4)),cv2.LINE_AA,3); t+=step
    x0,y0=int(round(cx))-R,int(round(cy))-R; a=(m/255.)*dark*np.clip(rng.normal(1,.12,(n,n)),.6,1.2); roi=im[y0:y0+n,x0:x0+n]
    roi[:]=np.minimum(roi,roi*(1-np.clip(a,0,1))+40*np.clip(a,0,1)) 
def erased(im,x,y,r):
    R=int(r*D*1.2); x0,y0=int(x*D)-R,int(y*D)-R; n=2*R+1; yy,xx=np.mgrid[-R:R+1,-R:R+1]; a=(xx**2+yy**2<(r*D)**2)*rng.uniform(.06,.16)*np.clip(rng.normal(1,.3,(n,n)),0,2)
    roi=im[y0:y0+n,x0:x0+n]; roi[:]=roi*(1-a)+60*a
keys=list(LAY)
for i in range(count):
    k=keys[i%len(keys)]; L=LAY[k]; im=np.ascontiguousarray(pages[k].astype(np.float32).copy()); bub=L['bubbles']; r=L['r']
    ans={}; dark=rng.uniform(.3,.7) if ROUGH else rng.uniform(*[(.75,.95),(.55,.95),(.42,.95)][LV]); cover=rng.uniform(.6,1.1) if ROUGH else rng.uniform(*[(.95,1.1),(.85,1.1),(.75,1.1)][LV]); slop=[.1,.18,.28][LV]
    rows={}
    for b in bub: rows.setdefault((b['k'],b['i']),[]).append(b)
    era=[]; ticks=[]
    for (kk,ii),bs in rows.items():
        u=rng.random()
        if kk=='q' and u<.03: ans[f'{kk}{ii}']=0; continue
        ch=[bs[rng.integers(len(bs))]]
        if kk=='q' and u>.985: ch=list(rng.choice(len(bs),2,replace=False)); ch=[bs[c] for c in ch]
        m=0
        if ROUGH and kk=='q' and len(ch)==1 and rng.random()<.06:
            b=ch[0]; q=r*D*.75; X,Y=b['x']*D,b['y']*D; c=float(rng.uniform(40,100))
            if rng.random()<.5: cv2.line(im,(int(X-q),int(Y-q)),(int(X+q),int(Y+q)),c,2,cv2.LINE_AA); cv2.line(im,(int(X-q),int(Y+q)),(int(X+q),int(Y-q)),c,2,cv2.LINE_AA)
            else: cv2.line(im,(int(X-q),int(Y)),(int(X-q*.2),int(Y+q)),c,2,cv2.LINE_AA); cv2.line(im,(int(X-q*.2),int(Y+q)),(int(X+q),int(Y-q)),c,2,cv2.LINE_AA)
            ans[f'{kk}{ii}']=1<<b['o']; ticks.append(ii); continue
        for b in ch: pencil(im,b['x'],b['y'],r,dark*rng.uniform(.88,1.08),cover*rng.uniform(.93,1.05),slop); m|=1<<b['o']
        if kk=='q' and len(ch)==1 and rng.random()<.03:
            o=[b for b in bs if b is not ch[0]]; b=o[rng.integers(len(o))]; erased(im,b['x'],b['y'],r); era.append(ii)
        ans[f'{kk}{ii}']=m
    h,w=im.shape
    if ROUGH:
        if rng.random()<.4: im=255*(np.clip(im,0,255)/255)**rng.uniform(1.2,2.2); im=cv2.GaussianBlur(im,(0,0),rng.uniform(.5,1.1)); im+=rng.normal(0,5,im.shape)  # photocopy
        for _ in range(int(rng.integers(0,7))): # stray pen strokes in the margins and between columns
            a=(rng.uniform(.15,.85)*w_,rng.uniform(.2,.95)*h_) if False else (rng.uniform(.15,.85)*im.shape[1],rng.uniform(.3,.95)*im.shape[0]); b=(a[0]+rng.normal(0,60),a[1]+rng.normal(0,25)); cv2.line(im,tuple(map(int,a)),tuple(map(int,b)),float(rng.uniform(60,140)),1,cv2.LINE_AA)
    # curl
    amp=[0,.6,1.5][LV]*D*rng.uniform(-1,1); amp2=[0,.4,1.0][LV]*D*rng.uniform(-1,1)
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
    im=cv2.remap(im,xx+amp2*np.sin(np.pi*yy/h),yy+amp*np.sin(np.pi*xx/w)*(.4+.6*yy/h)+amp2*np.sin(np.pi*yy/h),cv2.INTER_LINEAR,borderValue=255)
    # camera
    W,H=[(1080,1920),(1440,1920),(2268,3024)][rng.integers(3)] if LV else (1080,1920)
    if rng.random()<.25: W,H=H,W
    fillf=rng.uniform(*[(.88,.96),(.78,.96),(.68,.96)][LV]); s=min(W/w,H/h)*fillf; rot=np.deg2rad(rng.uniform(-1,1)*[2,7,14][LV]); s*=1/(abs(np.cos(rot))+abs(np.sin(rot))*min(w/h,1)*.6)
    if rng.random()<.15: rot+=np.pi*(1 if LV else 0)
    c=np.array([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]])*s; R=np.array([[np.cos(rot),-np.sin(rot)],[np.sin(rot),np.cos(rot)]]); c=c@R.T
    tilt=[.01,.05,.10][LV]; kx,ky=rng.uniform(-tilt,tilt,2); z=1+kx*c[:,0]/W*2+ky*c[:,1]/H*2; c=c/z[:,None]; c+=np.array([W/2,H/2])
    M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),np.float32(c))
    desk=rng.uniform(30,190); bg=np.full((H,W),desk,np.float32); bg+=cv2.resize(rng.normal(0,14,(H//40,W//40)).astype(np.float32),(W,H))
    k2=max(1,int(D/ (s*D/1)/2)|1) if s<1 else 1
    src=cv2.GaussianBlur(im,(0,0),max(.01,.42/s)) if s<1 else im
    ph=cv2.warpPerspective(src,M,(W,H),flags=cv2.INTER_LINEAR); ma=cv2.warpPerspective(np.ones_like(im),M,(W,H)); ph=ph*ma+bg*(1-ma)
    # light: gradient, soft shadow of the phone, vignette
    Y,X=np.mgrid[0:H,0:W].astype(np.float32); a=rng.uniform(0,2*np.pi); g=1-[.1,.3,.5][LV]*rng.uniform(.3,1)*((X/W-.5)*np.cos(a)+(Y/H-.5)*np.sin(a)+.5)
    if LV and rng.random()<.6:
        a=rng.uniform(0,2*np.pi); d=(X-W*rng.uniform(.2,.8))*np.cos(a)+(Y-H*rng.uniform(.2,.8))*np.sin(a); g*=1-[0,.25,.45][LV]*1/(1+np.exp(np.clip(-d/ (W*.02),-30,30)))
    ph=20+(ph-20)*g*rng.uniform(.62,1.0)
    if ROUGH and rng.random()<.25: # glare spot
        gx,gy,gr=rng.uniform(.25,.75)*W,rng.uniform(.25,.75)*H,rng.uniform(.05,.12)*W; ph+=rng.uniform(150,400)*np.exp(-((X-gx)**2+(Y-gy)**2)/(2*gr*gr)); glare=True
    else: glare=False
    pxmm=s*D; ph=cv2.GaussianBlur(ph,(0,0),max(.35,rng.uniform(*[(.3,.6),(.4,.95),(.5,1.5)][LV])*max(1,pxmm/6)))
    if LV and rng.random()<.35:
        n=int(rng.integers(2,[3,4,6][LV]+1)); kr=np.zeros((n,n),np.float32); kr[n//2]=1/n; kr=cv2.warpAffine(kr,cv2.getRotationMatrix2D((n/2-.5,n/2-.5),rng.uniform(0,180),1),(n,n)); ph=cv2.filter2D(ph,-1,kr/max(kr.sum(),1e-6))
    ph+=rng.normal(0,[2,4,7][LV],ph.shape); ph=np.clip(ph,0,255).astype(np.uint8)
    ph=cv2.imdecode(cv2.imencode('.jpg',ph,[1,[92,85,72][LV]])[1],0)
    f=f'{out}/{i:04d}.pgm'; cv2.imwrite(f,ph); truth.append(dict(f=f,k=k,ans=ans,era=era,ticks=ticks,glare=bool(glare),dark=float(dark),cover=float(cover),pxmm=float(pxmm)))
json.dump(truth,open(f'{out}/truth.json','w'))
