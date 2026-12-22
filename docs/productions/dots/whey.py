from kit import *
Z=np.load('hero.npz'); UN=Z['un']; FO=Z['fold']; Q=np.load('many.npz'); MA,MB,G=Q['a'],Q['b'],Q['g']
rg=np.random.default_rng(1)
def at(A,k): k=np.clip(k,0,len(A)-1.001); i=int(k); return lerp(A[i],A[i+1],k-i)
N1=620; fx=rg.normal(0,.13,N1); fz=rg.normal(0,.13,N1); ft=np.sort(rg.uniform(0,1,N1)); fr=rg.uniform(.6,1.15,N1); fa=rg.uniform(0,2*np.pi,N1); fs=rg.uniform(.2,1,N1)
NL=15; lc=[]; 
while len(lc)<NL:
    a=rg.uniform(0,6.28); r=1.5*np.sqrt(rg.uniform(0,1)); c=np.array([r*np.cos(a),r*np.sin(a)]); 
    if all(np.hypot(*(c-q))>.52 for q in lc): lc.append(c)
lc=np.array(lc); LG=[]; 
for i in range(NL):
    n=int(rg.uniform(55,150)); p=rg.normal(0,1,(n,3)); p*=.036*n**.333/np.linalg.norm(p,axis=1,keepdims=True)**.62*1.45
    for _ in range(25):
        D=p[:,None]-p[None]; q=np.linalg.norm(D,axis=2)+1e-6; m=np.clip(.068-q,0,None); np.fill_diagonal(m,0); p=p+(D/q[...,None]*m[...,None]).sum(1)*.3; p*=.992
    p[:,1]*=.75; LG.append(p)
LI=np.repeat(np.arange(NL),[len(p) for p in LG]); LP=np.vstack(LG); LU=rg.uniform(0,1,len(LP))
def powder(d,u,whey,D=2.1):
    """a stream of dots; collagen spreads and is gone, whey gathers"""
    t0=ft*D; a=u-t0; fallT=.50
    m=(a>0)&(a<fallT); q=a[m]/fallT; P=np.stack([fx[m]*(.35+.65*q)*.8,3.4*(1-q**1.7)-.08,fz[m]*(.35+.65*q)*.8],1); d.add(P,.034*fr[m]*np.clip((3.3-P[:,1])/.9,0,1),CRM*1.05,gloss=.5,sss=.6)
    m=(a>=fallT)
    if not whey:
        b=a[m]-fallT; g=np.exp(-b*2.0); R=1.05*fs[m]*(1-np.exp(-b*1.9)); sw=b*1.1*(1-np.exp(-b)); an=fa[m]+sw; P=np.stack([fx[m]*.8+R*np.cos(an),-.085-.035*b,fz[m]*.8+R*np.sin(an)],1); k=g>.04; d.add(P[k],.034*fr[m][k]*(.45+.55*g[k]),CRM*(.55+.45*g[k,None]),gloss=.5,sss=.5,alpha=np.clip(g[k]*1.6,0,1)**1.3)
def lumps(d,u,T,amt=1.):
    s=ss(.0,1.5,u-.5-LU*1.1-(LI%5)*.12); g=ease(np.clip((u-.4)/2.2,0,1)); ang=.35*np.exp(-u*.5)*u; ca,sa=np.cos(ang),np.sin(ang); c=np.stack([lc[:,0]*ca-lc[:,1]*sa,lc[:,0]*sa+lc[:,1]*ca],1)[LI]; bob=.014*np.sin(T*1.3+LI*1.9)
    P=np.stack([c[:,0]*g+LP[:,0]*(2.4-1.4*s),-.105+bob+LP[:,1]*(.4+.6*s),c[:,1]*g+LP[:,2]*(2.4-1.4*s)],1); k=(s>.02)&(np.hypot(P[:,0],P[:,2])<1.86); d.add(P[k],.037*s[k]*amt*LR[k],LC[k],gloss=.35,sss=.75,rough=.5)
    cc=np.stack([lc[:,0]*ca-lc[:,1]*sa,lc[:,0]*sa+lc[:,1]*ca],1)*g; n=np.array([len(p) for p in LG]); return np.column_stack([cc,.115*n**.333*1.25,np.full(NL,.55*float(ss(.6,2.6,u)))])
LR=rg.uniform(.78,1.2,len(LP)); LC=np.array([.74,.66,.54])*rg.uniform(.86,1.1,(len(LP),1))
CAM=dict(fov=30)
def fin(fb,f,**k): return grade(fb,f,**k)
# ---- shots: (seconds, function(t,dur,frame) -> image, place of the stop)
def s_open(t,D,f):
    def d(dt):
        q=Dots(); powder(q,t-.7+dt,False); return q
    fb=cupshot(d,t,yaw=-14+t*4,pitch=-36+t*1.1,dist=19.6-t*.42,at=(.24,-.45,0),focus=19.3-t*.42,ap=.55,fall=t-.7,swirl=float(ss(1.0,2.2,t)),**CAM); im=fin(fb,f,bloom=.6)
    return im,say(im,t,"Stir collagen into a hot black coffee and it disappears.",D)
def s_whey(t,D,f):
    u=t-.25; bl=lumps(Dots(),u,t)
    def d(dt):
        q=Dots(); powder(q,u+dt,True,1.5); lumps(q,u+dt,t+dt); return q
    fb=cupshot(d,t+9,yaw=34-t*5,pitch=-48+t*2.2,dist=13.6-t*.5,at=(.0,.30,0),focus=13.5-t*.5,ap=.30,fall=u,cloud=float(ss(.7,2.8,u)),swirl=.7,blobs=bl,steam_a=.7,**CAM); im=fin(fb,f,bloom=.6)
    return im,say(im,t,"Stir in whey and you get this.",D)
PRO=dict(gloss=.85,sss=.62,rough=.10)
def motes(d,T,n=150,seed=3,R=7,col=np.array([.35,.45,.8]),lights=18,hdr=13.):
    r=np.random.default_rng(seed); P=r.uniform(-R,R,(n,3)); P[:,1]=(P[:,1]+T*.12*r.uniform(.4,1.4,n)+R)%(2*R)-R; d.add(P,r.uniform(.010,.028,n),col,gloss=.6,alpha=.49)
    if lights:   # small lights far off, which the lens turns into discs
        Q=r.uniform(-1,1,(lights,3))*np.array([5.5,8,2.5])+np.array([0,0,1.])*np.where(r.uniform(0,1,lights)<.72,9.5,-5.5)[:,None]; Q[:,1]=(Q[:,1]+T*.07*r.uniform(.3,1.2,lights)+8)%16-8; Q[:,0]+=.25*np.sin(T*.3+np.arange(lights))
        d.add(Q,r.uniform(.035,.075,lights),col*hdr*r.uniform(.4,1.,(lights,1)),emit=1,alpha=.49)
extra=[(np.array([-1.9,2.5,3.6]),40),(np.array([2.4,-2.7,2.2]),130),(np.array([-1.35,-3.9,-2.6]),210),(np.array([2.9,1.4,6.5]),300)]
def s_fold(t,D,f):
    d=Dots(); motes(d,t); R=rot(t*16,t*7); br=1+.012*np.sin(t*2.6); i=np.arange(150)
    pul=np.exp(-((i-((t-1.15)/1.7*175-12))/7.)**2)            # a pulse of light runs the length of the chain
    d.add(FO@R.T*br,.112*(1+.08*pul),lerp(CRM,np.array([.60,.80,1.7]),pul[:,None]*.85),**PRO); d.a[-1][:,7]=pul*.62
    for p,a in extra: d.add(FO@rot(a+t*13,a*2+t*5).T+p,.112,CRM*.85,**PRO)
    u=ease(np.clip(t/1.5,0,1)); dist=lerp(13.5,9.0,u)-t*.09; k=dict(yaw=8-t*2,pitch=-4,dist=dist,at=(0,.42,0),ap=.26,fov=30); im=fin(shoot(d,focus=dist+9*(1-ease(np.clip((t-.15)/1.2,0,1))),**k),f)
    a=ss(1.5,2.1,t)*(1-ss(D-.25,D,t)); p=proj((-.35,-.72,0),**k); tag(im,250,1560,"One whey protein",a,to=p)
    return im,say(im,t,"Whey protein is one long chain, folded into a tight ball.",D)
def s_heat(t,D,f):
    deg=lerp(20,93,ss(.3,D-1.0,t)); h=float(ss(55,90,deg)); k0=max(0,(deg-69))/24.; d=Dots(); motes(d,t+4,col=lerp(np.array([.35,.45,.8]),np.array([.9,.16,.24]),h))
    jit=.010*ss(35,70,deg)+.008*h; P=at(UN,0) if k0<=0 else at(UN,k0*88+ss(D-1.6,D+.4,t)*38); P=P+rg.normal(0,jit,P.shape)*.6; d.add(P@rot(t*9+60,0).T+np.array([-.35,-.75,0]),.112,lerp(CRM,np.array([.95,.74,.70]),h*.5),**PRO)
    # one dot per degree
    X=1.33; Y=np.linspace(-3.0,1.5,100); on=np.arange(100)<deg; c=lerp(COB*.9,HOT,ss(50,78,np.arange(100.))[:,None]); q=np.stack([np.full(100,X),Y,np.full(100,-.4)],1)
    k=dict(yaw=0,pitch=0,dist=12.0-t*.12,at=(.0,.25,0),ap=.22,fov=30,bg='dark',mix=('hot',h))
    d.add(q[on],.027,c[on]*1.7,emit=1); d.add(q[~on],.021,np.array([.05,.055,.07]),gloss=.3)
    top=q[on][-1:]; d.add(top,.045,c[on][-1:]*3.2,emit=1)
    im=fin(haze(shoot(d,kc=lerp(np.array(LK['kc']),np.array([1.45,1.02,.95]),h),rc=lerp(np.array(LK['rc']),np.array([2.3,.22,.42]),h),st=lerp(np.array(LK['st']),np.array([1.,.55,.46]),h),su=lerp(np.array(LK['su']),np.array([1.2,.42,.5]),h),**k),t,float(ss(45,88,deg))),f); x,y=proj((X,-3.0+4.5*deg/99,-.4),**k); a=ss(.1,.5,t)*(1-ss(D-.25,D,t))
    glyph(im,x-34,y+30,f"{deg:.0f}°",'SemiBold',92,(1,1,1),a,0,'rs')
    return im,say(im,t,"Past about 70 degrees the ball comes undone. Coffee is brewed at over 90.",D)
def many(P,glow,t,R=.112):
    d=Dots(); motes(d,t+8)
    if np.ndim(glow)==0: glow=np.full(len(P),float(glow))
    d.add(P,R,lerp(CRM,np.array([.50,.66,1.3]),glow[:,None]*.55),**PRO); d.a[-1][:,7]=glow*.20
    k=glow>.02; pu=.85+.15*np.sin(t*5+G[k]*1.3)
    if k.any(): d.add(P[k],R*2.5,np.array([.07,.20,1.0])*2.0,emit=1,gloss=-1,alpha=.042*glow[k]*pu)    # the charge: a soft cobalt field round each chain
    return d
def s_push(t,D,f):
    P=at(MA,t/D*128); d=many(P,ss(.3,1.3,t),t); dist=13.2-t*.25; k=dict(yaw=20-t*7,pitch=6,dist=dist,at=(0,.15,0),ap=.20,fov=30); im=fin(shoot(d,focus=dist-.5,**k),f)
    return im,say(im,t,"The loose chains carry the same charge, so they push each other away.",D)
def drop(u,h=3.2):
    """falls and settles with one small bounce; 0 on the ground"""
    if u<=0: return h
    if u<.45: return h*(1-(u/.45)**2)
    v=(u-.45)/.34; return .16*4*v*(1-v) if v<1 else 0.
def s_ph(t,D,f):
    # the bright shot: the same dots on a white table, a scale from lemon juice to water
    d=Dots(); k=dict(yaw=0,pitch=-24,dist=9.7-t*.08,at=(0,.02,0),fov=30,cy=.50); ph=lambda v:-1.08+2.16*(v-2)/5.; xs=np.linspace(2,7,51); big=(np.arange(51)%10==0)
    e=ss(0,1,np.clip(t*2.4-np.arange(51)*.03,0,1)); r=np.where(big,.040,.021)*e; d.add(np.stack([ph(xs),r,np.zeros(51)],1),r,np.where(big[:,None],np.array([.16,.20,.34]),np.array([.44,.50,.66])),gloss=.5)
    y1=drop(t-.55); y2=drop(t-1.45); R=.29
    if t>.55: d.add([[ph(5.0),R+y1,-.03]],R,COF*1.0,gloss=1.25,rough=.0)
    if t>1.45: d.add([[ph(5.2)+.10,R+y2,2*R*.96]],R,CRM*1.12,gloss=.75,sss=.5)
    fb=shoot(d,ap=.14,bg='light',amb=.55,kc=(1.0,1.0,1.02),rc=(.0,.0,.0),L=(-.52,.74,-.42),su=(1.,1.,1.02),sd=(.66,.70,.84),top=.9,bounce=.1,ground=dict(y=0,shadow=.50,contact=.55,tint=(.50,.58,.84)),**k)
    im=grade(fb,f,light=True); o=1-ss(D-.2,D,t); I=(.07,.08,.11); a1=ss(.95,1.35,t)*o; a2=ss(1.9,2.3,t)*o; g=ease(np.clip((t-.2)/.8,0,1))*o
    for v in range(2,8):
        q=proj((ph(v),0,-.16),**k); glyph(im,q[0],q[1]+44,str(v),'SemiBold',40,(.26,.30,.42),g,0,'ms')
    q=proj((ph(2),0,-.16),**k); glyph(im,q[0]-12,q[1]+100,"lemon juice",'Medium',34,(.34,.38,.50),g,0,'ls'); q2=proj((ph(7),0,-.16),**k); glyph(im,q2[0]+12,q2[1]+100,"water",'Medium',34,(.34,.38,.50),g,0,'rs')
    y0=q[1]+290; x0=q[0]-12
    disc(im,x0+20,y0-19,20,(.10,.06,.045),a1); glyph(im,x0+62,y0,"Coffee, about pH 5",'SemiBold',54,I,a1,4*(1-a1))
    disc(im,x0+20,y0+81,20,(1,1,1),a2); disc(im,x0+20,y0+81,20,(.45,.5,.66),a2,ring=3); glyph(im,x0+62,y0+100,"Whey loses its charge",'SemiBold',54,I,a2,4*(1-a2)); glyph(im,x0+62,y0+166,"at about pH 5",'SemiBold',54,I,a2,4*(1-a2))
    return im,say(im,t,"Acid takes that charge away, and coffee is almost exactly acidic enough.",D,ink=(.05,.06,.085),stop=(.17,.31,.84))
def s_stick(t,D,f):
    P=at(MB,max(0,t-.15)/D*126); w=ss(-.0,1.0,(t*3.4-1.2)-(P[:,0]+2.2)*.7); d=many(P,1-w,t+3); u=ss(D-1.7,D,t); dist=lerp(12.6,8.6,ss(0,D-.8,t)); k=dict(yaw=-14-t*6,pitch=6-u*14,dist=dist,at=(0,lerp(.2,.42,ss(0,D-.8,t)),0),ap=.24,fov=30); im=fin(shoot(d,**k),f,bloom=1.1)
    return im,say(im,t,"So they grab on to each other. That is the lump in your cup.",D)
SH=[p-p.mean(0) for p in np.split(FO,np.arange(5,150,5))]
_r=np.random.default_rng(6); P2=_r.uniform(-1,1,(30,3))*np.array([.40,1.05,.6])+np.array([.80,-.75,0])
for _ in range(72):
    D_=P2[:,None]-P2[None]; q_=np.linalg.norm(D_,axis=2)+1e-6; m_=np.clip(.44-q_,0,None); np.fill_diagonal(m_,0); P2=P2+(D_/q_[...,None]*m_[...,None]).sum(1)*.12
def s_two(t,D,f):
    d=Dots(); motes(d,t+2,n=90)
    d.add(FO@rot(t*14+30,t*5).T*.66+np.array([-.86,-.75,0]),.072,CRM,**PRO); e=ease(np.clip((t-.3)/1.1,0,1)); c0=np.array([.80,-.75,0])
    for i,s in enumerate(SH[:30]): d.add(s@rot(i*50+t*24,i*31+t*17).T*.66+lerp(c0,P2[i],e)+.05*np.sin(t*1.1+i),.072,CRM,**PRO)
    dist=11.4-t*.12; k=dict(yaw=0,pitch=0,dist=dist,at=(0,-.2,0),ap=.22,fov=30); im=fin(shoot(d,**k),f); a=ss(.5,1.0,t)*(1-ss(D-.25,D,t)); x,_=proj((-.86,0,0),**k); x2,_=proj((.80,0,0),**k)
    glyph(im,x,1650,"Whey",'SemiBold',50,(1,1,1),a,4*(1-a),'ms'); glyph(im,x2,1650,"Collagen",'SemiBold',50,(1,1,1),a,4*(1-a),'ms'); return im,say(im,t,"Collagen is sold already cut into short pieces. There is nothing left to come undone.",D)
def s_end(t,D,f):
    u=ss(0,D,t); fb=cupshot(Dots(),t-D,yaw=-30+u*16,pitch=-29-u*7,dist=21.4-u*1.8,at=(.24,-.45,0),focus=21.1-u*1.8,ap=.55,**CAM); im=fin(fb,f,bloom=.6); return im,None
SHOTS=[(s_open,4.2),(s_whey,3.9),(s_fold,4.0),(s_heat,5.6),(s_push,4.0),(s_ph,4.6),(s_stick,5.0),(s_two,5.0),(s_end,1.6)]
IR={1:.62,4:.62,5:.7}  # these cuts go through the stop; the others are straight cuts
