from kit import *
Z=np.load('hero.npz'); UN=Z['un']; FO=Z['fold']; Q=np.load('many.npz'); MA,MB,G=Q['a'],Q['b'],Q['g']
rg=np.random.default_rng(1)
def at(A,k): k=np.clip(k,0,len(A)-1.001); i=int(k); return lerp(A[i],A[i+1],k-i)
# ---- the cup
def hexd(R,d):
    P=[]; n=int(R/d)+2
    for j in range(-n,n+1):
        for i in range(-n,n+1):
            x=(i+(j&1)*.5)*d; z=j*d*.866
            if x*x+z*z<R*R: P.append((x,z))
    return np.array(P)
SF=hexd(1.93,.062); 
wall=[]
for k in range(27):
    y=.16-k*.083; R=2.06-.012*k-.0016*k*k; n=int(2*np.pi*R/.083); a=(np.arange(n)+(k&1)*.5)/n*2*np.pi; wall.append(np.stack([R*np.cos(a),np.full(n,y),R*np.sin(a)],1))
RIM=wall[0]; WALL=np.vstack(wall[1:])
hs=[]
for q in np.linspace(0,1,24):
    a=np.pi*q; c=np.array([2.0+ .82*np.sin(a),-.35-1.15*q,0]); T=np.array([.82*np.cos(a)*np.pi,-1.15,0]); T/=np.linalg.norm(T); U=np.array([-T[1],T[0],0]); 
    for b in np.arange(9)/9*2*np.pi+q*9: hs.append(c+.13*(U*np.cos(b)+np.array([0,0,1])*np.sin(b)))
HAND=np.array(hs)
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
MUG=np.array([.036,.042,.058])
def cup(t,fall=None,lumps=0.,cloud=0.,T=0.,surf=True):
    """fall: seconds since the powder began. lumps 0..1 formed"""
    d=Dots(); r=np.hypot(SF[:,0],SF[:,1]); y=.012*np.sin(SF[:,0]*3.1+T*1.7)+.010*np.sin(SF[:,1]*3.7-T*1.3); col=np.tile(COF*.8,(len(SF),1)); 
    if fall is not None:
        for q in (.0,.55,1.1,1.7):
            u=fall-.42-q; 
            if u>0: y=y+.055*np.exp(-u*1.3)*np.exp(-((r-u*1.25)/.17)**2)*np.cos((r-u*1.25)*16)
    if cloud: 
        n=.5+.5*np.sin(SF[:,0]*2.6+np.sin(SF[:,1]*2.2+T*.5)*1.6)*np.cos(SF[:,1]*2.9-T*.3); col=lerp(col,np.array([.15,.080,.045]),(cloud*(.35+.65*n))[:,None])
    for q in range(13):
        R=.75+q*.155; n=int(2*np.pi*R/.15); a=(np.arange(n)+(q&1)*.5)/n*2*np.pi; d.add(np.stack([R*np.cos(a),np.full(n,-2.36+.0145*q*q*.6),R*np.sin(a)],1),.062,MUG*.8,gloss=.5)
    if surf: d.add(np.stack([SF[:,0],y-.13,SF[:,1]],1),.044,col,gloss=.26)
    d.add(WALL,.047,MUG,gloss=.42); d.add(RIM,.052,MUG*2.6,gloss=.7); d.add(HAND,.047,MUG,gloss=.42)
    return d
def powder(d,u,whey,D=2.1):
    """a stream of dots; collagen spreads and is gone, whey gathers"""
    t0=ft*D; a=u-t0; fallT=.50; 
    m=(a>0)&(a<fallT); q=a[m]/fallT; P=np.stack([fx[m]*(.35+.65*q)*.8,3.2*(1-q**1.7)-.08,fz[m]*(.35+.65*q)*.8],1); d.add(P,.034*fr[m],WHT*1.05,gloss=.4)
    m=(a>=fallT)
    if not whey:
        b=a[m]-fallT; g=np.exp(-b*2.4); R=.95*fs[m]*(1-np.exp(-b*2.1)); P=np.stack([fx[m]*.8+R*np.cos(fa[m]),-.075-.03*b,fz[m]*.8+R*np.sin(fa[m])],1); k=g>.05; d.add(P[k],.034*fr[m][k]*(.35+.65*g[k]),lerp(COF,WHT,g[k,None]**.7),gloss=.5)
def lumps(d,u,T,amt=1.):
    s=ss(.0,1.5,u-.5-LU*1.1-(LI%5)*.12); c=lc[LI]; bob=.02*np.sin(T*1.3+LI*1.9); g=ease(np.clip((u-.4)/2.2,0,1)); sp=rg0[LI]*0
    P=np.stack([c[:,0]*g+LP[:,0]*(2.4-1.4*s),-.045+bob+LP[:,1]*(.4+.6*s),c[:,1]*g+LP[:,2]*(2.4-1.4*s)],1); k=(s>.02)&(np.hypot(P[:,0],P[:,2])<1.93); d.add(P[k],.037*s[k]*amt,np.array([.70,.60,.47]),gloss=.22)
rg0=np.zeros(NL)
def steam(d,T,a=1.):
    r=np.random.default_rng(9); n=70; u=(r.uniform(0,1,n)+T*.13*r.uniform(.7,1.3,n))%1; x=r.normal(0,.7,n)+.25*np.sin(u*6+r.uniform(0,6,n)+T*.6); d.add(np.stack([x,.1+u*3.2,r.normal(0,.6,n)],1),.011,np.array([.5,.6,.85]),emit=1,alpha=(a*.55*np.sin(np.pi*u)**1.5).astype(np.float32)[:]*1.0)
CAM=dict(fov=30)
def fin(fb,f,**k): return grade(fb,f,**k)
# ---- shots: (seconds, function(t,dur,frame) -> image, place of the stop)
def s_open(t,D,f):
    d=cup(t,fall=t-.7,T=t); powder(d,t-.7,False); steam(d,t); k=dict(yaw=-14+t*4,pitch=-38+t*1.1,dist=19.2-t*.42,at=(.24,-.35,0),focus=18.4-t*.42,ap=1.1,**CAM); im=fin(shoot(d,**k),f)
    return im,say(im,t,"Stir collagen into a hot black coffee and it disappears.",D)
def s_whey(t,D,f):
    u=t-.25; d=cup(t,fall=u,cloud=ss(.8,2.8,u),T=t+9); powder(d,u,True,1.5); lumps(d,u,t); steam(d,t+3); k=dict(yaw=34-t*5,pitch=-47+t*2.2,dist=13.4-t*.5,at=(.0,.38,0),focus=13.2-t*.5,ap=1.0,**CAM); im=fin(shoot(d,**k),f)
    return im,say(im,t,"Stir in whey and you get this.",D)
def motes(d,T,n=150,seed=3,R=7,col=np.array([.35,.45,.8])):
    r=np.random.default_rng(seed); P=r.uniform(-R,R,(n,3)); P[:,1]=(P[:,1]+T*.12*r.uniform(.4,1.4,n)+R)%(2*R)-R; d.add(P,r.uniform(.010,.028,n),col,gloss=.6,alpha=.49)
extra=[(np.array([-1.9,2.5,3.6]),40),(np.array([2.4,-2.7,2.2]),130),(np.array([-1.35,-3.9,-2.6]),210),(np.array([2.9,1.4,6.5]),300)]
def s_fold(t,D,f):
    d=Dots(); motes(d,t); R=rot(t*16,t*7); br=1+.012*np.sin(t*2.6); d.add(FO@R.T*br,.112,WHT,gloss=.8)
    for p,a in extra: d.add(FO@rot(a+t*13,a*2+t*5).T+p,.112,WHT*.8,gloss=.6)
    u=ease(np.clip(t/1.5,0,1)); k=dict(yaw=8-t*2,pitch=-4,dist=lerp(13.5,9.0,u)-t*.09,at=(0,.42,0),ap=.62,fov=30); im=fin(shoot(d,**k),f)
    a=ss(1.5,2.1,t)*(1-ss(D-.25,D,t)); p=proj((-.35,-.72,0),**k); tag(im,250,1560,"One whey protein",a,to=p)
    return im,say(im,t,"Whey protein is one long chain, folded into a tight ball.",D)
def s_heat(t,D,f):
    deg=lerp(20,93,ss(.3,D-1.0,t)); h=ss(55,90,deg); k0=max(0,(deg-69))/24.; d=Dots(); motes(d,t+4,col=lerp(np.array([.35,.45,.8]),np.array([.9,.16,.24]),h)); 
    jit=.010*ss(35,70,deg)+.008*h; P=at(UN,0) if k0<=0 else at(UN,k0*88+ss(D-1.6,D+.4,t)*38); P=P+rg.normal(0,jit,P.shape)*.6; d.add(P@rot(t*9+60,0).T+np.array([-.35,-.75,0]),.112,lerp(WHT,np.array([.95,.70,.66]),h*.6),gloss=.8)
    # one dot per degree
    X=1.33; Y=np.linspace(-3.0,1.5,100); on=np.arange(100)<deg; c=lerp(COB*.9,HOT,ss(50,78,np.arange(100.))[:,None]); q=np.stack([np.full(100,X),Y,np.full(100,-.4)],1)
    k=dict(yaw=0,pitch=0,dist=12.0-t*.12,at=(.0,.25,0),ap=.35,fov=30,bg='dark',mix=('hot',h)); 
    d.add(q[on],.027,c[on]*1.5,emit=1); d.add(q[~on],.021,np.array([.05,.055,.07]),gloss=.3)
    im=fin(shoot(d,**k),f); x,y=proj((X,-3.0+4.5*deg/99,-.4),**k); a=ss(.1,.5,t)*(1-ss(D-.25,D,t)); 
    glyph(im,x-34,y+30,f"{deg:.0f}°",'SemiBold',92,(1,1,1),a,0,'rs')
    x7,y7=proj((X,-3.0+4.5*70/99,-.4),**k); a7=ss(70,73,deg)*a*(1-ss(88,90,deg)); 
    return im,say(im,t,"Past about 70 degrees the ball comes undone. Coffee is brewed at over 90.",D)
def many(P,glow,t,R=.112):
    d=Dots(); motes(d,t+8); 
    if np.ndim(glow)==0: glow=np.full(len(P),glow)
    c=lerp(WHT,np.array([.30,.46,1.0]),glow[:,None]*.75); d.add(P,R,c,gloss=.8); o=d.a[-1]; o[:,7]=glow*.30; return d
def s_push(t,D,f):
    P=at(MA,t/D*128); d=many(P,ss(.3,1.3,t),t); k=dict(yaw=20-t*7,pitch=6,dist=13.2-t*.2,at=(0,.15,0),ap=.75,fov=30); im=fin(shoot(d,**k),f,bloom=1.1)
    return im,say(im,t,"The loose chains carry the same charge, so they push each other away.",D)
def s_ph(t,D,f):
    # the bright card: the same dot, the other way round
    d=Dots(); k=dict(yaw=0,pitch=0,dist=12,at=(0,0,0),ap=.0,fov=30,bg='light',amb=.75,kc=(1.0,1.0,1.02),rc=(.0,.0,.0),L=(-.4,.85,-.45)); xs=np.linspace(-1.45,1.45,43); ph=lambda v:-1.45+2.9*(v-2)/7.; g=ease(np.clip(t/.8,0,1))
    e=ss(0,1,np.clip(t*2.2-np.arange(43)*.035,0,1)); d.add(np.stack([xs,np.full(43,-.55),np.zeros(43)],1),.022*e,np.array([.42,.47,.60]),gloss=.2)
    a1=ease(np.clip((t-.55)/.7,0,1)); a2=ease(np.clip((t-1.35)/.7,0,1)); d.add([[ph(5.0),-.55+(1-a1)*3,-.1]],.19*min(1,a1*3),COF*1.2,gloss=1.2); d.add([[ph(5.15),-.55-.39-(1-a2)*3,-.12]],.19*min(1,a2*3),np.array([.85,.87,.92]),gloss=.6)
    im=grade(shoot(d,**k),f,light=True); o=1-ss(D-.2,D,t); I=(.07,.08,.11); 
    x,y=proj((ph(5.0),-.55,0),**k); glyph(im,x-90,y-150,"Coffee, about pH 5",'SemiBold',52,I,a1*o); glyph(im,x-90,y+330,"Whey loses its charge",'SemiBold',52,I,a2*o); glyph(im,x-90,y+396,"at about pH 5",'SemiBold',52,I,a2*o)
    for v,s in ((2,"2, lemon juice"),(7,"7, water")):
        q,_=proj((ph(v),-.55,0),**k); glyph(im,q,y+64,s,'Medium',30,(.33,.37,.46),g*o,0,'ms' if v==7 else 'ls')
    return im,say(im,t,"Acid takes that charge away, and coffee is almost exactly acidic enough.",D,ink=(.05,.06,.085),stop=(.17,.31,.84))
def s_stick(t,D,f):
    P=at(MB,max(0,t-.15)/D*126); w=ss(-.0,1.0,(t*3.4-1.2)-(P[:,0]+2.2)*.7); d=many(P,1-w,t+3); u=ss(D-1.7,D,t); k=dict(yaw=-14-t*6,pitch=6-u*14,dist=lerp(12.6,8.6,ss(0,D-.8,t)),at=(0,lerp(.2,.42,ss(0,D-.8,t)),0),ap=.7,fov=30); im=fin(shoot(d,**k),f,bloom=1.1)
    return im,say(im,t,"So they grab on to each other. That is the lump in your cup.",D)
SH=[p-p.mean(0) for p in np.split(FO,np.arange(5,150,5))]
def s_two(t,D,f):
    d=Dots(); motes(d,t+2,n=90); r=np.random.default_rng(6); P=r.uniform(-1,1,(30,3))*np.array([.40,1.05,.6])+np.array([.80,-.75,0]); 
    for i in range(6):
        for _ in range(12):
            D_=P[:,None]-P[None]; q=np.linalg.norm(D_,axis=2)+1e-6; m=np.clip(.44-q,0,None); np.fill_diagonal(m,0); P=P+(D_/q[...,None]*m[...,None]).sum(1)*.12
    d.add(FO@rot(t*14+30,t*5).T*.66+np.array([-.86,-.75,0]),.072,WHT,gloss=.8); e=ease(np.clip((t-.3)/1.1,0,1)); c0=np.array([.80,-.75,0])
    for i,s in enumerate(SH[:30]): d.add(s@rot(i*50+t*24,i*31+t*17).T*.66+lerp(c0,P[i],e)+.05*np.sin(t*1.1+i),.072,WHT,gloss=.8)
    k=dict(yaw=0,pitch=0,dist=11.4-t*.12,at=(0,-.2,0),ap=.45,fov=30); im=fin(shoot(d,**k),f); a=ss(.5,1.0,t)*(1-ss(D-.25,D,t)); x,_=proj((-.86,0,0),**k); x2,_=proj((.80,0,0),**k)
    glyph(im,x,1650,"Whey",'SemiBold',50,(1,1,1),a,4*(1-a),'ms'); glyph(im,x2,1650,"Collagen",'SemiBold',50,(1,1,1),a,4*(1-a),'ms'); return im,say(im,t,"Collagen is sold already cut into short pieces. There is nothing left to come undone.",D)
def s_end(t,D,f):
    d=cup(t,T=t-D); steam(d,t-D); u=ss(0,D,t); k=dict(yaw=-30+u*16,pitch=-30-u*8,dist=21.-u*1.8,at=(.24,-.35,0),focus=20.2-u*1.8,ap=1.1,**CAM); im=fin(shoot(d,**k),f); return im,None
SHOTS=[(s_open,4.2),(s_whey,3.9),(s_fold,4.0),(s_heat,5.6),(s_push,4.0),(s_ph,4.6),(s_stick,5.0),(s_two,5.0),(s_end,1.6)]
IR={1:.62,4:.62,5:.7}  # these cuts go through the stop; the others are straight cuts
