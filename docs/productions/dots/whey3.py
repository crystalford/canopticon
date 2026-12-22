"""Whey in hot coffee, third pass: one camera move from the cup into a lump and back out. No cuts."""
import kit
from kit import *
import whey as Wh
from whey import powder,lumps,motes,PRO,drop,UN,FO,MA,MB,G,SH,lc,LG
frm=Wh.at
kit.Y0=338
def spl(t,K):
    """a smooth path through keys (time, value)"""
    ts=[k[0] for k in K]; vs=[np.array(k[1],float) for k in K]
    if t<=ts[0]: return vs[0]
    if t>=ts[-1]: return vs[-1]
    i=int(np.searchsorted(ts,t,side='right'))-1; h=ts[i+1]-ts[i]; u=(t-ts[i])/h
    def m(j):      # no overshoot: flat where the path turns or rests, flowing where it keeps going
        if j in (0,len(ts)-1): return 0*vs[0]
        a=(vs[j]-vs[j-1])/(ts[j]-ts[j-1]); b=(vs[j+1]-vs[j])/(ts[j+1]-ts[j]); ok=(a*b>0); return np.where(ok,2*a*b/np.where(ok,a+b,1),0.)
    a,b=m(i)*h,m(i+1)*h; u2,u3=u*u,u**3
    return (2*u3-3*u2+1)*vs[i]+(u3-2*u2+u)*a+(-2*u3+3*u2)*vs[i+1]+(u3-u2)*b
def zoomblur(im,z,c,n=9):
    """pushing in faster than the lens can hold: the picture grows from one point and smears along the way"""
    if z<1.004: return im
    acc=np.zeros_like(im)
    for i in range(n):
        zz=z*(1+.019*i*min(z-1,2.5)); M=np.float32([[zz,0,c[0]*SC*(1-zz)],[0,zz,c[1]*SC*(1-zz)]]); acc+=cv2.warpAffine(im,M,(w_,h_),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    o=acc/n; sg=(z-1)*1.5*SC
    return cv2.GaussianBlur(o,(0,0),sg) if sg>.4 else o
CY=.57
P0=dict(yaw=-24.,pitch=-1.,dist=20.5,at=(.2,-.78,0.))            # the low side view the film opens and closes on
TOT=59.2; TW=4.75
JL=int(np.argmax(np.array([len(p) for p in LG])*(np.hypot(lc[:,0],lc[:,1])<.95)))
# ------------------------------------------------------------------ the cup, start
def cup1(t,f):
    u=t-TW; T=t
    yaw=float(spl(t,[(0,P0['yaw']),(2.3,-12),(4.5,2),(6.5,18),(8.4,28),(9.7,34)])); pitch=float(spl(t,[(0,P0['pitch']),(2.3,-33),(4.5,-38),(6.5,-45),(8.4,-50),(9.7,-60)]))
    bl=lumps(Dots(),u,T) if u>0 else None; tg=np.array([bl[JL,0],-.02,bl[JL,1]]) if bl is not None else np.zeros(3)
    at_=spl(t,[(0,P0['at']),(2.3,(.24,-.45,0)),(4.5,(.2,-.35,0)),(6.5,(.0,.12,0)),(8.4,(0,.22,0)),(9.7,tuple(tg))]); dist=float(spl(t,[(0,P0['dist']),(2.3,19.5),(4.5,18.6),(6.5,14.8),(8.4,12.6),(9.7,5.2)]))
    def d(dt):
        q=Dots()
        if t<TW+.3: powder(q,t-.7+dt,False)
        if u>-.1: powder(q,u+dt,True,1.5); lumps(q,u+dt,T+dt)
        return q
    k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),fov=30,cy=CY)
    fb=cupshot(d,T,focus=dist-.3,ap=float(lerp(.55,.30,ss(4.5,6.5,t))),fall=(t-.7 if u<0 else u),cloud=float(ss(.7,2.8,u)),swirl=float(lerp(ss(1.0,2.2,t),.7,ss(TW,TW+1,t))),blobs=bl,steam_a=float(lerp(1,.7,ss(5,7,t))),**k)
    im=grade(fb,f,bloom=.6); z=float(np.exp(ss(8.75,9.65,t)*np.log(6.5)))
    if z>1.004: im=zoomblur(im,z,proj(tg,**k))
    return im,[]
# ------------------------------------------------------------------ one protein: folded, then heated
EX=[(np.array([-1.9,2.5,3.6]),40),(np.array([2.4,-2.7,2.2]),130),(np.array([-1.35,-3.9,-2.6]),210),(np.array([2.9,1.4,6.5]),300),(np.array([-3.4,-.4,6.0]),75)]
BLU=np.array([.35,.45,.8]); RED=np.array([.9,.16,.24])
def column(d,X,Y0_,Y1_,deg,a,z=-.4,r=.027,R=None,o=np.zeros(3)):
    """one dot a degree"""
    Y=np.linspace(Y0_,Y1_,100); on=np.arange(100)<deg; c=lerp(COB*.9,HOT,ss(50,78,np.arange(100.))[:,None]); q=np.stack([np.full(100,X),Y,np.full(100,z)],1)
    if R is not None: q=q@R
    q=q+o
    if a<=.01: return q[min(99,int(deg))]
    d.add(q[on],r,c[on]*1.7,emit=1,alpha=a); d.add(q[~on],r*.78,np.array([.05,.055,.07]),gloss=.3,alpha=a); d.add(q[on][-1:],r*1.67,c[on][-1:]*3.2,emit=1,alpha=a); return q[on][-1]
def hotlook(h): return dict(kc=lerp(np.array(LK['kc']),np.array([1.45,1.02,.95]),h),rc=lerp(np.array(LK['rc']),np.array([2.3,.22,.42]),h),st=lerp(np.array(LK['st']),np.array([1.,.55,.46]),h),su=lerp(np.array(LK['su']),np.array([1.2,.42,.5]),h))
def mol1(u,f):
    deg=float(lerp(20,80,ss(5.0,8.7,u))); h=float(ss(48,76,deg)); he=h*(1-float(ss(9.7,10.5,u))); idx=max(0,deg-65)/15.*88+float(ss(8.7,10.4,u))*38
    d=Dots(); motes(d,u,col=lerp(BLU,RED,he)); R=rot(u*14,u*6); i=np.arange(150); pul=np.exp(-((i-((u-1.55)/1.7*175-12))/7.)**2)
    jit=.010*ss(35,70,deg)+.008*h; P=frm(UN,idx)+np.random.default_rng(f).normal(0,jit,(150,3))*.6
    d.add(P@R.T,.112*(1+.08*pul),lerp(lerp(CRM,np.array([.60,.80,1.7]),pul[:,None]*.85),np.array([.95,.74,.70]),h*.5),**PRO); d.a[-1][:,7]=pul*.62
    for n,(p,a) in enumerate(EX): d.add(frm(UN,max(0,idx-6-3*n)*.9)@rot(a+u*13,a*2+u*5).T+p,.112,lerp(CRM*.85,np.array([.95,.74,.70])*.85,h*.5),**PRO)
    ca=float(ss(4.6,5.3,u)*(1-ss(9.5,10.1,u))); top=column(d,1.38,-2.0,2.15,deg,ca)
    dist=float(spl(u,[(0,25),(1.4,9.2),(4.4,8.7),(5.8,12.0),(9.6,11.5),(10.7,24)])); at_=spl(u,[(0,(0,.42,0)),(4.4,(0,.42,0)),(5.8,(.35,1.0,0)),(9.6,(.35,1.0,0)),(10.7,(.1,.4,0))])
    k=dict(yaw=8-2*u,pitch=-4,dist=dist,at=tuple(at_),ap=.26,fov=30,bg='dark',mix=('hot',he))
    im=grade(haze(shoot(d,focus=dist+9*(1-ease(np.clip((u-.1)/1.25,0,1))),**hotlook(he),**k),u,float(ss(45,78,deg))*(1-float(ss(9.6,10.3,u)))),f)
    def lab(im):
        a=float(ss(1.9,2.4,u)*(1-ss(4.1,4.4,u))); p=proj((R@np.array([-.35,-.6,0])),**k)
        if a>0: tag(im,250,1590,"One whey protein",a,to=proj((-.25,-.70,0),**k),size=42,wt='SemiBold',ink=(1,1,1))
        a=float(ss(5.0,5.4,u)*(1-ss(9.3,9.6,u))); x,y=proj(top,**k)
        if a>0: glyph(im,x-34,y+30,f"{deg:.0f}°",'SemiBold',92,(1,1,1),a,0,'rs')
    return im,[lab]
# ------------------------------------------------------------------ many chains, charged
def field(P,glow,t,g,R=.112,seed=8):
    d=Dots(); motes(d,t+seed)
    d.add(P,R,lerp(CRM,np.array([.50,.66,1.3]),glow[:,None]*.55),**PRO); d.a[-1][:,7]=glow*.20
    k=glow>.02; pu=.85+.15*np.sin(t*5+g[k]*1.3)
    if k.any(): d.add(P[k],R*2.5,np.array([.07,.20,1.0])*2.0,emit=1,gloss=-1,alpha=.042*glow[k]*pu)
    return d
def mny(v,f):
    P=frm(MA,np.clip(v,0,9)/3.85*128); d=field(P,np.full(len(P),float(ss(.3,1.3,v))),v,G)
    dist=float(spl(v,[(-.5,26),(.8,13.7),(4.2,12.5)])); k=dict(yaw=20-7*v,pitch=6,dist=dist,at=(0,.15,0),ap=.20,fov=30)
    return grade(shoot(d,focus=dist-.5,**k),f),[]
# ------------------------------------------------------------------ the bright table: where coffee sits on the scale
def phs(w,f):
    t=w; pd=float(ss(4.55,5.5,w)); d=Dots(); k=dict(yaw=float(lerp(-3,3,w/5.)),pitch=-24+pd*4,dist=9.7-w*.09-pd*4.2,at=(pd*.14,.02+pd*.22,0),fov=30,cy=.50); ph=lambda v:-1.08+2.16*(v-2)/5.; xs=np.linspace(2,7,51); big=(np.arange(51)%10==0)
    e=ss(0,1,np.clip(t*2.4-np.arange(51)*.03,0,1)); r=np.where(big,.040,.021)*e; d.add(np.stack([ph(xs),r,np.zeros(51)],1),r,np.where(big[:,None],np.array([.16,.20,.34]),np.array([.44,.50,.66])),gloss=.5)
    y1=drop(t-.55); y2=drop(t-1.45); R=.29
    if t>.55: d.add([[ph(5.0),R+y1,-.03]],R,COF*1.0,gloss=1.25,rough=.0)
    if t>1.45: d.add([[ph(5.2)+.10,R+y2,2*R*.96]],R,CRM*1.12,gloss=.75,sss=.5)
    fb=shoot(d,ap=.14,bg='light',amb=.55,kc=(1.0,1.0,1.02),rc=(.0,.0,.0),L=(-.52,.74,-.42),su=(1.,1.,1.02),sd=(.66,.70,.84),top=.9,bounce=.1,ground=dict(y=0,shadow=.50,contact=.55,tint=(.50,.58,.84)),**k)
    im=grade(fb,f,light=True)
    def lab(im):
        o=float(1-ss(4.25,4.55,w)); I=(.07,.08,.11); a1=float(ss(.95,1.35,t))*o; a2=float(ss(1.9,2.3,t))*o; g=float(ease(np.clip((t-.2)/.8,0,1)))*o
        for v in range(2,8):
            q=proj((ph(v),0,-.16),**k); glyph(im,q[0],q[1]+44,str(v),'SemiBold',40,(.26,.30,.42),g,0,'ms')
        q=proj((ph(2),0,-.16),**k); glyph(im,q[0]-12,q[1]+100,"lemon juice",'Medium',34,(.34,.38,.50),g,0,'ls'); q2=proj((ph(7),0,-.16),**k); glyph(im,q2[0]+12,q2[1]+100,"water",'Medium',34,(.34,.38,.50),g,0,'rs')
        y0=q[1]+290; x0=q[0]-12
        disc(im,x0+20,y0-19,20,(.10,.06,.045),a1); glyph(im,x0+62,y0,"Coffee, about pH 5",'SemiBold',54,I,a1,4*(1-a1))
        disc(im,x0+20,y0+81,20,(1,1,1),a2); disc(im,x0+20,y0+81,20,(.45,.5,.66),a2,ring=3); glyph(im,x0+62,y0+100,"Whey loses its charge",'SemiBold',54,I,a2,4*(1-a2)); glyph(im,x0+62,y0+166,"at about pH 5",'SemiBold',54,I,a2,4*(1-a2))
    return im,[lab]
# ------------------------------------------------------------------ they stick; the curd; then collagen, and whey cut the same way
RC=rot(-47,0); RV=RC[0]; C=9.5*RV+np.array([0,.2,0]); Cc=C+np.array([0,1.5,0]); Cw=C+np.array([0,-1.75,0])
_r=np.random.default_rng(11); OFF=[]; ROT=[]
while len(OFF)<9:
    o=_r.uniform(-1,1,3)*np.array([7.5,9,6])+np.array([0,0,5.5])
    if np.linalg.norm(o)>5.6 and not (o[0]>3.6 and o[2]<9) and all(np.linalg.norm(o-q)>5.2 for q in OFF): OFF.append(o); ROT.append(rot(_r.uniform(0,360),_r.uniform(-60,60)))
OFFW=[o@RC for o in OFF]
JB=0
def relax(P,sep,it=80,box=None):
    for _ in range(it):
        D_=P[:,None]-P[None]; q_=np.linalg.norm(D_,axis=2)+1e-6; m_=np.clip(sep-q_,0,None); np.fill_diagonal(m_,0); P=P+(D_/q_[...,None]*m_[...,None]).sum(1)*.12
        if box is not None: P=np.clip(P,-box,box)
    return P
TG=relax(np.array([o/np.linalg.norm(o)*2.0 for o in OFFW]),1.9,it=120)
NPC=34; PC=relax(_r.uniform(-1,1,(NPC,3))*np.array([1.2,1.25,1.2]),.95,box=np.array([1.25,1.3,1.3])); P3=relax(_r.uniform(-1,1,(30,3))*np.array([1.25,1.0,.9]),.62,box=np.array([1.35,1.1,1.0]))
JB=[3,9,14,21,27][int(np.argmax([P3[i,0]-P3[i,1] for i in [3,9,14,21,27]]))]; SCN=[p.mean(0) for p in np.split(FO,np.arange(5,150,5))]; BIT=np.zeros(30); BIT[[3,9,14,21,27]]=1; XC=15.3
def mol2(x,f):
    fi=np.clip(x-.5,0,99)/4.4*126; Pm=frm(MB,fi); w=ss(0,1,((x-.35)*3.4-1.2)-(Pm[:,0]+2.2)*.7); ga=float(ss(4.9,8.0,x)); Ps=[Pm]+[Pm@R.T+lerp(o,g,ga) for R,o,g in zip(ROT,OFFW,TG)]; n=len(Ps)
    d=field(np.vstack(Ps),np.tile(1-w,n),x+3,np.tile(G,n),seed=5)
    # collagen: short pieces that never had a fold to lose
    for i in range(NPC): d.add(SH[i%30]@rot(i*50+x*24,i*31+x*17).T+Cc+PC[i]+.07*np.sin(x*.9+i*np.array([1,1.7,2.3])),.112,CRM,**PRO)
    # whey, whole and then cut
    Rw=rot(min(x,XC)*14+30,min(x,XC)*5); e=float(ease(np.clip((x-XC-.2)/1.7,0,1))); b=float(ss(17.0,17.8,x))
    for i,s in enumerate(SH[:30]):
        cut=float(np.exp(-((x-XC-.05-i*.012)/.16)**2)); c0=SCN[i]@Rw.T+Cw+np.array([0,-3.2*(1-float(ease(np.clip((x-13.6)/1.5,0,1)))),0]); c1=Cw+P3[i]+.06*np.sin(x*1.1+i*np.array([1,1.7,2.3])); bb=b*BIT[i]
        col=lerp(lerp(CRM,np.array([.5,.72,1.8]),cut*.8),np.array([1.0,.20,.24]),bb*.85); d.add(s@Rw.T@rot(e*(i*50+(x-XC)*24),e*(i*31+(x-XC)*17)).T+lerp(c0,c1,e),.112,col,**PRO); d.a[-1][:,7]=cut*.7+bb*.35
    dist=float(spl(x,[(0,17),(1.4,11.6),(4.8,8.9),(8.2,19.5),(10.4,17.6),(13.8,17.0),(15.1,23),(19.0,22.4),(20.3,70)]))
    at_=spl(x,[(0,(0,.2,0)),(4.8,(0,.42,0)),(8.2,(0,1.25,0)),(10.4,tuple(Cc+np.array([0,.95,0]))),(13.8,tuple(Cc+np.array([0,.9,0]))),(15.1,tuple(C+np.array([0,.75,0]))),(19.0,tuple(C+np.array([0,.75,0]))),(20.3,tuple(C+np.array([0,.3,0])))])
    yaw=float(spl(x,[(0,-14),(4.8,-40),(8.2,-47),(10.4,-47),(19,-53),(20.3,-53)])); pitch=float(spl(x,[(0,6),(4.8,0),(8.2,-6),(10.4,0),(20.3,0)]))
    k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),ap=float(lerp(.24,.20,ss(8,10,x))),fov=30)
    cu=float(ss(5,7.5,x)*(1-ss(8.4,9.8,x))); fb=shoot(d,focus=dist+7*(1-float(ease(np.clip(x/1.2,0,1)))),amb=.21+.30*cu,bounce=.17+.36*cu,**k)
    sp=np.linalg.norm(spl(x+.5/FPS,[(8.2,(0,1.25,0)),(10.4,tuple(Cc))])-spl(x-.5/FPS,[(8.2,(0,1.25,0)),(10.4,tuple(Cc))]))*3583/dist*SC      # px a frame while the camera travels
    if sp>3: L=int(sp*.55)|1; fb=cv2.blur(fb,(L,1))
    im=grade(fb,f,bloom=float(lerp(1.1,1.0,ss(5,8,x))))
    def lab(im):
        W1=dict(size=42,wt='SemiBold',ink=(1,1,1)); o=float(1-ss(18.7,19.0,x))
        a=float(ss(10.7,11.2,x))*o; p=proj(Cc+np.array([0,1.55,0]),**k); glyph(im,84,p[1]-18,"Collagen",'SemiBold',42,(1,1,1),a,4*(1-a))
        a=float(ss(15.0,15.4,x))*o; p=proj(Cw+np.array([0,1.28,0]),**k); glyph(im,84,p[1]-10,"Whey",'SemiBold',42,(1,1,1),a,4*(1-a))
        a=float(ss(17.5,17.9,x))*o; p=proj(Cw+np.array([0,-1.62,0]),**k); glyph(im,84,p[1]+30,"The red pieces taste bitter",'SemiBold',42,(1,1,1),a,4*(1-a))
    return im,[lab]
# ------------------------------------------------------------------ the next cup, cooled first
def cup2(v,f):
    T=v-11.6; u=v-5.3
    yaw=float(spl(v,[(-.7,44),(1.7,30),(5,14),(9.7,-8),(11.6,P0['yaw'])])); pitch=float(spl(v,[(-.7,-64),(1.7,-36),(5,-38),(9.7,-35),(11.6,P0['pitch'])]))
    dist=float(spl(v,[(-.7,5.5),(1.7,19.8),(5,18.6),(9.7,19.0),(11.6,P0['dist'])])); at_=spl(v,[(-.7,(0,-.05,0)),(1.7,(.65,-.45,0)),(5,(.65,-.4,0)),(9.7,(.6,-.5,0)),(11.6,P0['at'])])
    deg=float(lerp(80,60,ss(.9,4.3,v))); ca=float(ss(.5,1.3,v)*(1-ss(9.5,10.4,v))); Ry=rot(yaw,0); top=[None]
    def d(dt):
        q=Dots(); top[0]=column(q,2.55,-1.5,2.9,deg,ca,z=0,r=.036,R=Ry)
        if u>-.1: powder(q,u+dt,False)
        return q
    k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),fov=30,cy=CY)
    fb=cupshot(d if u>-.1 else d(0),T,focus=dist-.3,ap=.5,fall=max(u,0),cloud=float(.9*ss(.7,3.6,u)),swirl=float(.85*ss(.6,1.8,u)*(1-.6*ss(4.3,6.2,u))),steam_a=float(lerp(1,.45,ss(.9,4.3,v))*lerp(1,1/.45,ss(9.6,11.6,v))),**k)
    im=grade(fb,f,bloom=.6); z=float(np.exp((1-ss(-.55,.75,v))*np.log(6.0)))
    if z>1.004: im=zoomblur(im,z,proj((0,-.13,0),**k))
    def lab(im):
        a=float(ss(1.2,1.6,v)*(1-ss(9.2,9.6,v))); x,y=proj(top[0],**k)
        if a>0: glyph(im,x-30,y+26,f"{deg:.0f}°",'SemiBold',84,(1,1,1),a,0,'rs')
    return im,[lab]
# ------------------------------------------------------------------ the timeline
T1,T2,T3,T4,T5=8.9,19.1,23.2,28.0,47.6
S=[(0.15,4.45,"Stir collagen into a hot black coffee and it disappears."),(4.45,8.65,"Stir in whey and you get this."),(9.35,13.5,"Whey protein is one long chain, folded into a tight ball."),
   (13.5,18.85,"Above about 65 degrees the ball comes undone. Fresh coffee is hotter than that."),(18.95,22.9,"The loose chains carry the same charge, so they push each other away."),
   (23.4,28.0,"Acid takes that charge away, and coffee is almost exactly acidic enough."),(28.45,33.0,"So they grab on to each other. That is the lump in your cup."),(33.0,37.0,"Hot whey and a little acid is also how ricotta is made."),
   (37.0,42.0,"Collagen is sold already cut into short pieces. There is nothing left to come undone."),(42.0,47.15,"Whey cut the same way survives boiling water. But the cutting makes it bitter."),
   (47.95,52.5,"That is why most protein coffee is sold cold, or with the whey in milk."),(52.5,57.5,"Next time, let the cup cool to about 60 degrees first.")]
WHITE=np.array([.93,.95,1.0],np.float32)
def chrome(im,t,light):
    """the frame every shot wears: the mark, and one stop for each sentence"""
    ink=tuple(lerp(np.array([1,1,1.]),np.array([.06,.07,.10]),light)); y=212
    glyph(im,84,y,"c",'Black',58,ink,.96); disc(im,84+font('Black',58).getlength("c")/SC+10,y-7.5,7.5,ink,.96); glyph(im,84+font('Black',58).getlength("c")/SC+34,y-1,"canopticon",'SemiBold',30,ink,.62)
    n=len(S); cur=max([i for i,s in enumerate(S) if t>=s[0]] or [0])
    for i in range(n):
        x=996-(n-1-i)*27; g=float(ss(S[i][0],S[i][0]+.35,t))
        if i<cur or (i==cur and t>=S[i][1]): disc(im,x,y-14,5,ink,.85)
        elif i==cur: disc(im,x,y-14,5,ink,.30); disc(im,x,y-14,5+2.2*g,lerp(np.array(ink),np.array(CO if light<.5 else (.17,.31,.84)),g),.3+.7*g)
        else: disc(im,x,y-14,5,ink,.30)
def frame(n):
    t=n/FPS; labs=[]; light=0.
    if t<8.95: im,labs=cup1(t,n)
    elif t<9.62:
        a,_=cup1(t,n); b,labs=mol1(t-T1,n); k=float(ss(8.98,9.6,t)); im=lerp(a+np.array([.75,.70,.62],np.float32)*float(np.sin(np.pi*k))*.10,b,k)
    elif t<18.72: im,labs=mol1(t-T1,n)
    elif t<19.5:
        a,_=mol1(t-T1,n); b,_=mny(t-T2,n); im=lerp(a,b,float(ss(18.74,19.48,t)))
    elif t<22.78: im,labs=mny(t-T2,n)
    elif t<23.18:
        a,_=mny(t-T2,n); k=float(ss(22.78,23.18,t)); im=np.clip(a*(1+2.2*k*k)+WHITE*k**1.6,0,1); im=lerp(im,WHITE,k**3); light=k
    elif t<27.95:
        b,labs=phs(t-T3,n); k=float(ss(23.18,23.7,t)); im=lerp(WHITE,b,k); light=1.
    elif t<28.72:
        a,labs=phs(t-T3,n); b,_=mol2(t-T4,n); k=float(ss(27.97,28.7,t)); a=cv2.GaussianBlur(a,(0,0),.5+34*k*SC); im=lerp(a*(1-.55*k),b,k); light=1-float(ss(27.97,28.35,t))
    elif t<47.3: im,labs=mol2(t-T4,n)
    elif t<48.2:
        a,_=mol2(t-T4,n); b,labs=cup2(t-T5,n); im=lerp(a,b,float(ss(47.32,48.15,t)))
    else: im,labs=cup2(t-T5,n)
    im=np.ascontiguousarray(np.clip(im,0,1),np.float32)
    for l in labs: l(im)
    chrome(im,t,light)
    for a,b,text in S:
        if a<=t<b: say(im,t-a,text,b-a,ink=(1,1,1) if light<.5 else (.05,.06,.085),stop=CO if light<.5 else (.17,.31,.84),hold_stop=False)
    return im
if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='stills':
        ts=[float(x) for x in sys.argv[3].split(',')]; S_=[]
        for i,t in enumerate(ts):
            im=(frame(int(round(t*FPS)))[...,::-1]*255+.5).astype(np.uint8); cv2.imwrite(f'{sys.argv[2]}_{i:02d}.png',im); S_.append(cv2.resize(im,(360,640),interpolation=cv2.INTER_AREA))
        c=int(sys.argv[4]) if len(sys.argv)>4 else 5; S_+=[S_[0]*0]*((-len(S_))%c); cv2.imwrite(sys.argv[2]+'.jpg',np.vstack([np.hstack(S_[j:j+c]) for j in range(0,len(S_),c)]),[1,90])
    else:
        k,n=int(sys.argv[3]),int(sys.argv[4]); N=int(round(TOT*FPS)); a,b=N*k//n,N*(k+1)//n; tmp=f'{sys.argv[2]}_{k}.part.mp4'; w=writer(tmp)
        for f in range(a,b):
            w.stdin.write((frame(f)*255+.5).astype(np.uint8).tobytes())
            if f%30==0: print(k,f,flush=True)
        w.stdin.close()
        if w.wait()==0: os.rename(tmp,f'{sys.argv[2]}_{k}.mp4')
