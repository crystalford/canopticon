from kit import *
rg=np.random.default_rng(5)
G=np.array([(i-11,j-11) for j in range(23) for i in range(23)],float); S=.25   # 23 x 23 = 529
ORD=np.argsort(np.hypot(G[:,0],G[:,1])+rg.uniform(0,.9,529)); RK=np.empty(529); RK[ORD]=np.arange(529)
PAID=np.zeros(529,bool); PAID[np.lexsort((G[:,0],-G[:,1]))[:222]]=True           # 222 paid
PR=np.zeros(529); PR[np.lexsort((G[:,0],-G[:,1]))]=np.arange(529)
assert PAID.sum()==222 and len(G)==529
def car():
    """477 dots on the skin of a car, evenly spread"""
    prof=np.array([(-2.45,.42),(-2.48,.80),(-2.30,1.02),(-1.75,1.10),(-1.05,1.62),(-.55,1.76),(.35,1.74),(1.20,1.20),(1.95,1.05),(2.38,.86),(2.46,.55),(2.40,.36)]); 
    t=np.linspace(0,1,len(prof)); u=np.linspace(0,1,500); X=np.interp(u,t,prof[:,0]); Y=np.interp(u,t,prof[:,1]); kr=np.hanning(31);kr/=kr.sum(); X=np.convolve(np.pad(X,15,'edge'),kr,'valid'); Y=np.convolve(np.pad(Y,15,'edge'),kr,'valid')
    top=lambda x:np.interp(x,X,Y); hw=lambda y:.98-.30*np.clip((y-1.08)/.68,0,1)**1.2-.05*np.clip(.6-y,0,1); C=[]
    for _ in range(9000):
        k=rg.integers(0,500); z=rg.uniform(-1,1); C.append((X[k],Y[k],z*hw(Y[k])))
    wh=[-1.55,1.52]
    for _ in range(9000):
        x=rg.uniform(-2.45,2.42); y=rg.uniform(.34,1.76)
        if y>top(x) or any(np.hypot(x-a,y-.36)<.50 for a in wh): continue
        C.append((x,y,rg.choice([-1,1])*hw(y)))
    C=np.array(C); W_=[]
    for a in wh:
        for z in (-1,1):
            for q in range(13): W_.append((a+.33*np.cos(q/13*6.283),.36+.33*np.sin(q/13*6.283),z*.93))
    W_=np.array(W_); n=477-len(W_); sel=[0]; D=np.full(len(C),1e9)
    for _ in range(n-1): D=np.minimum(D,np.linalg.norm(C-C[sel[-1]],axis=1)); sel.append(int(D.argmax()))
    return np.vstack([C[sel],W_]),n
CAR,NB=car(); assert len(CAR)==477
CS=rg.uniform(0,1,477); CF=rg.normal(0,1,(477,3)); CF[:,1]=0; CO_=np.argsort(np.argsort(CAR[:,0]+rg.normal(0,.35,477)))/477.
def tagline(im,t,D,a0=.9,text="One dot is one million dollars"):
    a=ss(a0,a0+.5,t)*(1-ss(D-.25,D,t)); disc(im,97,1642,11,(.90,.93,1),a); glyph(im,126,1654,text,'Medium',38,(.80,.85,.95),a,4*(1-a))
def grid(t,up=None,lit=None,T=0.):
    d=Dots(); u=np.clip((t-.15-RK/529*1.9)/.55,0,1); e=ease(u); y=.095+(1-e)*2.6+.05*np.sin(G[:,0]*.45+T*1.3)*np.cos(G[:,1]*.4-T)*(u>=1); k=u>0; c=np.tile(WHT*.9,(529,1)); em=np.zeros(529)
    if lit is not None: y=y+up; c=lerp(c,COB*1.3,lit[:,None]); em=lit*.75
    P=np.stack([G[:,0]*S,y,G[:,1]*S],1); d.add(P[k],.095*np.minimum(1,u[k]*3),c[k],gloss=.9); d.a[-1][:,7]=em[k]; return d
def s_prom(t,D,f):
    d=grid(t,T=t); k=dict(yaw=-32+t*5,pitch=-30-t*1.6,dist=lerp(20.,26.5,ss(0,4.6,t)),at=(0,1.3,0),ap=1.1,fov=30,floor=0.,fog=(30,44)); im=grade(shoot(d,**k),f); tagline(im,t,D)
    return im,say(im,t,"In 2022 Ottawa promised Stellantis up to $529 million for Windsor and Brampton.",D)
def s_paid(t,D,f):
    q=np.clip((t-.25-PR/222*1.5)/.7,0,1)*PAID; e=ease(q); d=grid(99,up=e*(.75+.12*np.sin(t*2+G[:,0]*.4)),lit=ss(0,.6,q),T=t+4); u=ss(0,D,t); k=dict(yaw=24-u*14,pitch=-15-u*11,dist=lerp(13.5,25.5,ss(0,.92,u)),focus=lerp(10.5,22.6,ss(.05,.75,t/D)),at=(0,1.0,0),ap=1.3,fov=30,floor=0.,fog=(28,40)); im=grade(shoot(d,**k),f,bloom=1.15); yy=np.arange(h_)[:,None,None]/h_; im*=(1-.8*ss(.74,.86,yy)).astype(np.float32); 
    n=int(round(np.minimum(222,(ss(0,.6,q)>.5).sum()))); a=ss(.2,.6,t)*(1-ss(D-.25,D,t)); glyph(im,84,1660,f"${n} million",'Bold',132,(1,1,1),a)
    return im,say(im,t,"By March 2025 it had paid $222 million.",D)
def carshot(P,r,c,yaw,**kw):
    d=Dots(); d.add(P@rot(yaw,0).T,r,c,gloss=.95); return d
CC=np.vstack([np.tile(WHT*.92,(NB,1)),np.tile(np.array([.10,.12,.17]),(477-NB,1))])
def s_more(t,D,f):
    q=np.clip((t-.2-CO_*1.75)/.75,0,1); e=1-(1-q)**3; st=CAR+np.stack([CF[:,0]*1.6,3.2+CS*3.5,CF[:,2]*1.6],1); th=(1-e)*2.4; P=lerp(st,CAR,e[:,None]); P[:,0]+=np.sin(th*2+CS*6)*(1-e)*.6; k_=q>0
    d=carshot(P[k_],.108*np.minimum(1,q[k_]*4),CC[k_],-36+t*7); k=dict(yaw=0,pitch=-13-t*.8,dist=20.8-t*.2,at=(0,1.6,0),ap=.75,fov=30,floor=0.); im=grade(shoot(d,**k),f); tagline(im,t,D,.6)
    return im,say(im,t,"On December 11, Ottawa and Ontario agreed to pay the company up to $477 million more.",D)
def s_none(t,D,f):
    g=np.clip(t-1.0-(1-CO_)*1.25,0,None); y=CAR[:,1]-4.6*g*g; vy=np.sqrt(np.maximum(CAR[:,1]-.108,.01)/4.6); b=np.clip(g-vy,0,None); h=.30*np.abs(np.sin(b*5.2))*np.exp(-b*2.6); P=CAR.copy(); hit=g>vy; P[:,1]=np.where(hit,.108+h,np.maximum(y,.108)); sp=1-np.exp(-b*1.5); P+=np.stack([CF[:,0]*sp*1.25,0*sp,CF[:,2]*sp*1.35],1)
    dim=ss(.2,1.8,b)[:,None]; d=carshot(P,.108,lerp(CC,np.array([.10,.115,.16]),dim*.8),-8+t*5); u=ss(0,D,t); k=dict(yaw=0,pitch=-16-u*11,dist=19.8+u*1.6,at=(0,1.6,0),ap=.75,fov=30,floor=0.); im=grade(shoot(d,**k),f)
    if t>D-.5: im*=1-ss(D-.45,D,t)*.96
    return im,say(im,t,"For the first 18 months, the deal asks for no cars at all.",D)
SHOTS=[(s_prom,4.8),(s_paid,4.0),(s_more,4.8),(s_none,4.8)]
IR={1:.7}
