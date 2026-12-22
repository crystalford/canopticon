"""Whey in hot coffee, fourth pass: why no whey dissolves in hot coffee, and what it would take.
One take. The molecules are one space the camera travels through."""
import kit
from kit import *
import whey as Wh
from whey import powder,lumps,motes,PRO,UN,FO,MA,MB,G,SH,lc,LG
import whey3 as w3
from whey3 import spl,zoomblur,column,hotlook,relax,CY,P0,JL,EX,BLU,RED,RC,RV,ROT,OFFW,TG,PC,P3,SCN,BIT,NPC,XC
frm=Wh.at; TW=4.75; TOT=84.0
assert (np.diff(G)>=0).all()
S=[(0.15,4.45,"Stir collagen into a hot black coffee and it disappears."),(4.45,8.2,"Stir in whey and you get this."),
   (8.2,13.3,"Part of it happens even in cold water. A lump wets on the outside and seals dry powder inside."),(13.3,17.4,"Instant whey fixes that part with a coating. The rest is chemistry."),
   (18.3,22.7,"Whey protein is one long chain, folded into a tight ball."),(22.7,28.0,"Above about 65 degrees the ball comes undone. Fresh coffee is hotter than that."),
   (28.0,32.2,"The loose chains carry the same charge, so they push each other away."),(32.2,37.2,"Acid takes that charge away. Coffee sits almost exactly where whey has none."),
   (37.2,42.4,"So the chains grab each other. Hot whey and a little acid is how ricotta is made."),(42.4,47.4,"Collagen gets away with it. It is sold cut into short pieces, with nothing left to come undone."),
   (47.4,52.6,"Cut whey the same way and it survives boiling water. But the cutting makes it bitter."),(52.6,58.0,"So labs cook whey first, into particles that cannot react again. The drink gets thicker."),
   (58.0,63.0,"Others bond sugar to the chain, so it keeps pushing its neighbours away, even in acid."),(63.0,67.8,"The likely first product is a blend of these, with a buffer to make the coffee less acidic."),
   (67.8,72.6,"So far these are tested in factory drinks. Nobody has published a test of a powder in hot black coffee."),(73.3,77.7,"No company has announced one. The research's rough guess is 2027 to 2029."),
   (77.7,82.4,"A whey that disappears into hot coffee does not exist yet. Whoever makes it changes protein powder.")]
W1=dict(wt='SemiBold',s=42,col=(1,1,1))
def note(im,x,y,text,a,dot=None,back=False):
    """one label style: Geist SemiBold 42 on the sentence's margin, a small disc where it names a colour"""
    if a<=.01: return
    if back:
        w=font('SemiBold',42).getlength(text)/SC+(40 if dot is not None else 0); x0,x1,y0,y1=int((x-22)*SC),int((x+w+22)*SC),int((y-50)*SC),int((y+20)*SC); m=np.zeros((y1-y0+40,x1-x0+40),np.float32); cv2.rectangle(m,(20,20),(x1-x0+20,y1-y0+20),1.,-1); m=cv2.GaussianBlur(m,(0,0),9*SC)
        R_=im[y0-20:y1+20,x0-20:x1+20]; R_*=(1-.62*a*m[:R_.shape[0],:R_.shape[1],None])
    if dot is not None: disc(im,x+13,y-14,13,dot,a); x+=40
    glyph(im,x,y,text,'SemiBold',42,(1,1,1),a,4*(1-a))
# ------------------------------------------------------------------ the cup: collagen, whey, a lump opened, coated grains
_g=np.random.default_rng(21); GA=_g.uniform(0,6.28,64); GR=np.sqrt(_g.uniform(0,1,64)); GT=_g.uniform(0,1.3,64)
def mylumps(d,u,T,t,vd=np.array([0,-1.,0])):
    LI,LP,LU,LR,LC=Wh.LI,Wh.LP,Wh.LU,Wh.LR,Wh.LC
    s=ss(.0,1.5,u-.5-LU*1.1-(LI%5)*.12); g=ease(np.clip((u-.4)/2.2,0,1)); ang=.35*np.exp(-u*.5)*u; ca,sa=np.cos(ang),np.sin(ang); c=np.stack([lc[:,0]*ca-lc[:,1]*sa,lc[:,0]*sa+lc[:,1]*ca],1)[LI]; bob=.014*np.sin(T*1.3+LI*1.9)
    P=np.stack([c[:,0]*g+LP[:,0]*(2.4-1.4*s),-.105+bob+LP[:,1]*(.4+.6*s),c[:,1]*g+LP[:,2]*(2.4-1.4*s)],1)
    h=LI==JL; sq=float(ss(8.6,10.0,t)*(1-ss(15.8,17.0,t))); cm=P[h].mean(0); P[h]=cm+(P[h]-cm)*(1-.30*sq); rn=np.linalg.norm(LP,axis=1); rn=rn/rn[h].max(); dry=h&(rn<.70); wet=float(ss(8.5,9.6,t)); near=(P-P[h].mean(0))@vd; s=np.where(h&(near<-.02),s*(1-float(ss(9.2,10.4,t))*(1-float(ss(15.6,16.8,t)))),s)
    k=(s>.02)&(np.hypot(P[:,0],P[:,2])<1.86); r=.037*s*LR*np.where(h,1+.35*float(ss(8.6,10.0,t)*(1-ss(15.8,17.0,t))),1.)
    o=k&~h; d.add(P[o],r[o],LC[o],gloss=.35,sss=.75,rough=.5)
    o=k&h&~dry; d.add(P[o],r[o],lerp(LC[o],LC[o]*np.array([.70,.58,.46]),wet),gloss=.35+.9*wet,sss=.6,rough=.5*(1-wet))
    o=k&dry; d.add(P[o],r[o]*(1-.12*wet),lerp(LC[o],np.array([1.0,.99,.96]),wet),gloss=.12,sss=.35,rough=1.)
def coated(d,t,tg):
    a=t-13.7-GT; m=a>0
    if not m.any(): return
    e=ease(np.clip(a[m]/2.4,0,1)); r=.06+.62*GR[m]*e; c=tg+GO; P=np.stack([c[0]+r*np.cos(GA[m]),np.full(int(m.sum()),-.085),c[2]+r*np.sin(GA[m])],1); al=ss(0,.3,a[m])*(1-ss(1.7,3.3,a[m]))
    d.add(P,.036,np.array([.62,.72,1.15]),gloss=1.0,alpha=al); d.a[-1][:,7]=.18
_c=np.array([lc[JL]+1.3*np.array([np.cos(a),np.sin(a)]) for a in np.linspace(0,6.28,48,endpoint=False)]); _ok=[(min(np.hypot(*(p-q)) for j,q in enumerate(lc) if j!=JL) if np.hypot(*p)<1.45 else -1) for p in _c]; _b=_c[int(np.argmax(_ok))]-lc[JL]; GO=np.array([_b[0],0,_b[1]])
CREAM=np.array([.80,.74,.64],np.float32); COFFEE=np.array([.030,.022,.020],np.float32)
def cup1(t,f):
    u=t-TW; T=t; bl=lumps(Dots(),u,T) if u>0 else None; tg=np.array([bl[JL,0],-.02,bl[JL,1]]) if bl is not None else np.zeros(3)
    yaw=float(spl(t,[(0,P0['yaw']),(2.3,-12),(4.5,2),(6.5,18),(8.4,28),(10.4,36),(17.0,48),(18.4,54)])); pitch=float(spl(t,[(0,P0['pitch']),(2.3,-33),(4.5,-38),(6.5,-45),(8.4,-50),(10.4,-56),(17.0,-58),(18.4,-64)]))
    at_=spl(t,[(0,P0['at']),(2.3,(.24,-.45,0)),(4.5,(.2,-.35,0)),(6.5,(.0,.12,0)),(8.4,(0,.22,0)),(10.4,tuple(tg+np.array([0,.05,0]))),(13.2,tuple(tg+np.array([0,.05,0]))),(14.8,tuple(tg+GO*.55)),(16.6,tuple(tg+GO*.55)),(18.4,tuple(tg))])
    dist=float(spl(t,[(0,P0['dist']),(2.3,19.5),(4.5,18.6),(6.5,14.8),(8.4,12.6),(10.4,4.5),(13.2,4.3),(14.8,5.8),(16.6,5.6),(18.4,2.4)]))
    def d(dt):
        q=Dots()
        if t<TW+.3: powder(q,t-.7+dt,False)
        if u>-.1: powder(q,u+dt,True,1.5); mylumps(q,u+dt,T+dt,t,rot(yaw,pitch)[2])
        if t>13.6: coated(q,t+dt,tg)
        return q
    k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),fov=30,cy=CY)
    fb=cupshot(d if t<8 else d(0),T,focus=dist-.3*float(1-ss(8.6,10.2,t)),ap=float(lerp(lerp(.55,.30,ss(4.5,6.5,t)),.07,ss(8.6,10.2,t))),fall=(t-.7 if u<0 else u),cloud=float(ss(.7,2.8,u)),swirl=float(lerp(ss(1.0,2.2,t),.7,ss(TW,TW+1,t))*(1-.75*ss(8.5,11,t))),blobs=bl,steam_a=float(lerp(1,.7,ss(5,7,t))),**k)
    im=grade(fb,f,bloom=.6); z=float(np.exp(ss(17.25,18.25,t)*np.log(7.0)))
    if z>1.004: im=zoomblur(im,z,proj(tg,**k))
    def lab(im):
        a=float(ss(9.8,10.3,t)*(1-ss(13.0,13.3,t))); note(im,84,1540,"Wet skin outside",a,(.50,.40,.31),True); note(im,84,1612,"Dry powder inside",a,(1,1,.97),True)
        a=float(ss(14.3,14.8,t)*(1-ss(16.9,17.3,t))); note(im,84,1560,"Coated grains spread out and get wet",a,(.36,.52,1.),True)
    return im,[lab]
# ------------------------------------------------------------------ the molecules: one space
OB=np.array([0,-11.5,0.]); Cb=OB+w3.C; Ccb=OB+w3.Cc; Cwb=OB+w3.Cw; D0=Cb+np.array([0,-10.5,0]); E0=D0+RV*9.5; DB=rot(-24,0)[0]; SCB=OB+np.array([0,-3.35,0]); SCE=E0+np.array([0,-3.35,0]); OFW=[np.array([o[0],np.clip(o[1],-1.3,.9),o[2]]) for o in OFFW]
_q=np.random.default_rng(31); NPD=46; PD=relax(_q.uniform(-1,1,(NPD,3))*np.array([1.9,1.6,1.5]),.80,box=np.array([2.0,1.7,1.6])); KD=[relax(_q.normal(0,.10,(int(_q.integers(8,13)),3)),.165,it=50) for _ in range(NPD)]
JBIT=[3,9,14,21,27]; JB=JBIT[int(np.argmax([P3[i,0]-P3[i,1] for i in JBIT]))]
PX=lambda v:(v-4.5)*.86
def phscale(d,base,dr,a,mark):
    xs=np.linspace(2,7,51); big=(np.arange(51)%10==0); P=base+np.outer(PX(xs),dr); d.add(P,np.where(big,.075,.036),np.where(big[:,None],np.array([.55,.62,.85]),np.array([.25,.30,.45])),gloss=.5,alpha=a)
    m=base+dr*PX(mark)+np.array([0,.42,0]); d.add([m],.19,np.array([.25,.45,1.6])*1.7,emit=1,alpha=a); return m
def phlabels(im,base,dr,a,k,mid=None,ma=0.):
    if a<=.01: return
    for v in range(2,8):
        q=proj(base+dr*PX(v),**k); glyph(im,q[0],q[1]+58,str(v),'SemiBold',42,(.80,.85,.96),a,0,'ms')
    I=(.72,.77,.90); q=proj(base+dr*PX(2),**k); glyph(im,q[0]-12,q[1]+112,"lemon juice",'Medium',34,I,a,0,'ls'); q=proj(base+dr*PX(7),**k); glyph(im,q[0]+12,q[1]+112,"water",'Medium',34,I,a,0,'rs')
    if mid: q=proj(base+dr*PX(mid[1]),**k); glyph(im,q[0]+10,q[1]+112,mid[0],'SemiBold',34,(1,1,1),a*ma,0,'ms')
def chains(d,P,glow,t,g,R=.112):
    d.add(P,R,lerp(CRM,np.array([.50,.66,1.3]),glow[:,None]*.55),**PRO); d.a[-1][:,7]=glow*.20
    k=glow>.02; pu=.85+.15*np.sin(t*5+g[k]*1.3)
    if k.any(): d.add(P[k],R*2.5,np.array([.07,.20,1.0])*2.0,emit=1,gloss=-1,alpha=.042*glow[k]*pu)
def campath(t):
    A=lambda p,o=(0,0,0):tuple(np.array(p,float)+np.array(o,float)); mid=(D0+E0)/2
    K=[(17.6,(0,.42,0),25,8,-4),(19.0,(0,.42,0),9.2,5,-4),(22.5,(0,.42,0),8.7,-2,-4),(23.9,(.35,1.0,0),12.0,-5,-4),(27.7,(.35,1.0,0),11.5,-11,-4),
       (29.7,A(OB,(0,.15,0)),15.5,-14,6),(32.4,A(OB,(0,.35,0)),25,-20,3),(37.0,A(OB,(0,.35,0)),24.4,-27,3),(39.6,A(OB,(0,.3,0)),10.2,-38,0),(42.0,A(OB,(0,1.25,0)),19.5,-47,-6),
       (44.2,A(Ccb,(0,.95,0)),17.6,-47,0),(47.2,A(Ccb,(0,.9,0)),17.0,-47,0),(48.5,A(Cb,(0,1.05,0)),24.5,-48,0),(52.2,A(Cb,(0,1.05,0)),24,-52,0),
       (54.3,A(D0,(0,.9,0)),15.0,-50,0),(57.6,A(D0,(0,.9,0)),14.4,-48,0),(59.5,A(E0,(0,.35,0)),25,-47,3),(67.4,A(E0,(0,.35,0)),24.4,-52,3),(71.6,A(mid,(0,3.2,0)),40,-50,-4),(73.8,A(mid,(0,3.2,0)),110,-50,-4)]
    return spl(t,[(k[0],k[1]) for k in K]),float(spl(t,[(k[0],k[2]) for k in K])),float(spl(t,[(k[0],k[3]) for k in K])),float(spl(t,[(k[0],k[4]) for k in K]))
def world(t,f):
    u=t-17.6; at_,dist,yaw,pitch=campath(t); d=Dots()
    deg=float(lerp(20,80,ss(5.5,9.2,u))); h=float(ss(48,76,deg)); he=h*(1-float(ss(10.2,11.0,u)))
    n0=len(d.a); motes(d,t,col=lerp(BLU,RED,he)); d.a[n0][:,:3]=((d.a[n0][:,:3]-at_+7)%14)-7+at_
    if len(d.a)>n0+1: d.a[n0+1][:,:3]+=at_*.92
    labs=[]; k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),ap=.24,fov=30,bg='dark',mix=('hot',he))
    if t<31.5:      # one protein: folded, then heated
        R=rot(u*14,u*6); i=np.arange(150); pul=np.exp(-((i-((u-1.9)/1.7*175-12))/7.)**2); idx=max(0,deg-65)/15.*88+float(ss(9.2,10.9,u))*38
        jit=.010*ss(35,70,deg)+.008*h; P=frm(UN,idx)+np.random.default_rng(f).normal(0,jit,(150,3))*.6
        d.add(P@R.T,.112*(1+.08*pul),lerp(lerp(CRM,np.array([.60,.80,1.7]),pul[:,None]*.85),np.array([.95,.74,.70]),h*.5),**PRO); d.a[-1][:,7]=pul*.62
        for n,(p,a) in enumerate(EX): d.add(frm(UN,max(0,idx-6-3*n)*.9)@rot(a+u*13,a*2+u*5).T+p,.112,lerp(CRM*.85,np.array([.95,.74,.70])*.85,h*.5),**PRO)
        ca=float(ss(5.1,5.8,u)*(1-ss(10.0,10.6,u))); top=column(d,1.38,-2.0,2.15,deg,ca)
        def lab(im):
            a=float(ss(2.3,2.8,u)*(1-ss(4.7,5.0,u)))
            if a>0: tag(im,250,1590,"One whey protein",a,to=proj((-.25,-.70,0),**k),size=42,wt='SemiBold',ink=(1,1,1))
            a=float(ss(5.5,5.9,u)*(1-ss(9.8,10.1,u))); x,y=proj(top,**k)
            if a>0: glyph(im,x-34,y+30,f"{deg:.0f}°",'SemiBold',92,(1,1,1),a,0,'rs')
        labs.append(lab)
    if 27.4<t<45.6:    # many chains: charge, acid, sticking, the curd
        v=t-28.6; ph=float(lerp(7,5,ss(33.0,36.2,t))); x=t-37.2
        Pm=frm(MA,np.clip(v-.4,0,9)/3.9*128) if x<0 else frm(MB,np.clip(x-.2,0,99)/3.7*126)
        ga=float(ss(39.6,42.0,t)); Ps=[Pm]+[Pm@R.T+lerp(o,g_,ga) for R,o,g_ in zip(ROT,OFW,TG)]; n=len(Ps); gl=float(ss(.9,1.9,v))*np.clip((ph-5)/1.5,0,1)
        chains(d,np.vstack(Ps)+OB,np.full(374*n,gl),t,np.tile(G,n))
        sa=float(ss(32.1,32.9,t)*(1-ss(37.3,38.0,t)))
        if sa>.01:
            mk=phscale(d,SCB,DB,sa,ph)
            def lab(im,mk=mk):
                phlabels(im,SCB,DB,sa,k,("black coffee",5),float(ss(35.9,36.4,t)))
            labs.append(lab)
    if 41.6<t<54.6 or t>67.2:    # collagen, and whey cut the same way
        x=t-33.4
        for i in range(NPC): d.add(SH[i%30]@rot(i*50+x*24,i*31+x*17).T+Ccb+PC[i]+.07*np.sin(x*.9+i*np.array([1,1.7,2.3])),.112,CRM,**PRO)
        Rw=rot(min(x,XC)*14+30,min(x,XC)*5); e=float(ease(np.clip((x-XC-.2)/1.7,0,1))); b=float(ss(17.0,17.8,x))
        for i,s in enumerate(SH[:30]):
            cut=float(np.exp(-((x-XC-.05-i*.012)/.16)**2)); c0=SCN[i]@Rw.T+Cwb+np.array([0,-3.2*(1-float(ease(np.clip((x-13.6)/1.5,0,1)))),0]); c1=Cwb+P3[i]+.06*np.sin(x*1.1+i*np.array([1,1.7,2.3])); bb=b*BIT[i]
            col=lerp(lerp(CRM,np.array([.5,.72,1.8]),cut*.8),np.array([1.0,.20,.24]),bb*.85); d.add(s@Rw.T@rot(e*(i*50+(x-XC)*24),e*(i*31+(x-XC)*17)).T+lerp(c0,c1,e),.112,col,**PRO); d.a[-1][:,7]=cut*.7+bb*.35
        def lab(im):
            o=float(1-ss(18.5,18.8,x)); a=float(ss(10.7,11.2,x))*o; p=proj(Ccb+np.array([0,1.55,0]),**k); note(im,84,p[1]-18,"Collagen",a)
            a=float(ss(15.0,15.4,x))*o; p=proj(Cwb+np.array([0,1.28,0]),**k); note(im,84,p[1]-10,"Whey",a)
            a=float(ss(17.5,17.9,x))*o; p=proj(Cwb+np.array([0,-1.62,0]),**k); note(im,84,p[1]+30,"The red pieces taste bitter",a,(1.,.38,.42))
        if t<54: labs.append(lab)
    if t>51.6:      # cooked first: small particles that stay apart
        for i in range(NPD): d.add(KD[i]@rot(i*40+t*9,i*23+t*6).T+D0+PD[i]+.10*np.sin(t*.7+i*np.array([1,1.7,2.3])),.097,CRM*np.array([.97,.93,.86]),gloss=.55,sss=.5,rough=.3)
        def lab(im):
            a=float(ss(54.4,54.9,t)*(1-ss(57.5,57.9,t))); p=proj(D0+np.array([0,2.0,0]),**k); note(im,84,max(p[1]-18,650),"Whey cooked first, in small particles",a)
        labs.append(lab)
    if t>56.8:      # sugar bonded to the chain; then a buffer
        PE=frm(MA,96+16*np.sin(t*.5))+E0; ph=float(lerp(5,6,ss(64.0,66.4,t))); cen=PE.reshape(11,34,3).mean(1)[G.astype(int)]; dv=PE-cen; dv/=np.linalg.norm(dv,axis=1,keepdims=True)+1e-6; ix=np.arange(0,374,3)
        sg=ease(np.clip((t-59.8-(ix%17)*.05)/1.3,0,1)); chains(d,PE,np.full(374,float(ss(60.6,62.0,t))*(.8+.2*(ph-5))),t,G); d.add(PE[ix]+dv[ix]*(.19+3.5*(1-sg))[:,None],.074,np.array([.40,.62,1.9]),emit=.45,gloss=.9,alpha=np.clip(sg*1.6,0,1))
        sa=float(ss(59.6,60.4,t)*(1-ss(67.4,68.0,t)))
        if sa>.01:
            mk=phscale(d,SCE,RV,sa,ph)
            def lab(im,mk=mk):
                b=float(ss(63.9,66.5,t)); phlabels(im,SCE,RV,sa,k,("black coffee",5),float(1-ss(63.8,64.2,t))); a=sa*float(ss(66.1,66.6,t)); q=proj(mk,**k); glyph(im,q[0],q[1]-44,"with a buffer",'SemiBold',38,(1,1,1),a,4*(1-a),'ms')
            labs.append(lab)
        def lab2(im):
            a=float(ss(60.4,60.9,t)*(1-ss(62.7,63.0,t))); p=proj(SCE,**k); note(im,84,p[1]-96,"Sugar bonded to the chain",a,(.36,.52,1.),True)
        labs.append(lab2)
    cu=float(ss(39.6,41.6,t)*(1-ss(42.2,43.6,t))); fb=shoot(d,focus=dist+9*(1-float(ease(np.clip((u-.1)/1.25,0,1)))),amb=.21+.30*cu,bounce=.17+.36*cu,**hotlook(he),**k)
    fb=haze(fb,u,float(ss(45,78,deg))*(1-float(ss(10.1,10.8,u))))
    a1,_,_,_=campath(t+.5/FPS); a0,_,_,_=campath(t-.5/FPS); Rc=rot(yaw,pitch); dv=(a1-a0); px=abs(dv@Rc[0])*3583/dist*SC; py=abs(dv@Rc[1])*3583/dist*SC      # px a frame while the camera travels
    if max(px,py)>3: fb=cv2.blur(fb,(int(px*.55)|1,int(py*.55)|1))
    return grade(fb,f),labs
# ------------------------------------------------------------------ back out to the cup it started in
def cup3(v,f):
    T=v-11.0; u=9.0+v*.2; bl=lumps(Dots(),u,T)
    yaw=float(spl(v,[(-.7,44),(1.8,30),(7.0,2),(9.2,-12),(11.0,P0['yaw'])])); pitch=float(spl(v,[(-.7,-64),(1.8,-36),(7.0,-35),(9.2,-33),(11.0,P0['pitch'])]))
    dist=float(spl(v,[(-.7,5.5),(1.8,19.4),(7.0,18.8),(9.2,19.2),(11.0,P0['dist'])])); at_=spl(v,[(-.7,(0,-.05,0)),(1.8,(.24,-.45,0)),(9.2,(.24,-.5,0)),(11.0,P0['at'])])
    q=Dots(); lumps(q,u,T); k=dict(yaw=yaw,pitch=pitch,dist=dist,at=tuple(at_),fov=30,cy=CY)
    fb=cupshot(q,T,focus=dist-.3,ap=.5,fall=9.,cloud=1.,swirl=.2,blobs=bl,steam_a=float(lerp(.7,1,ss(8.5,11,v))),**k)
    im=grade(fb,f,bloom=.6); z=float(np.exp((1-ss(-.6,.8,v))*np.log(6.0)))
    if z>1.004: im=zoomblur(im,z,proj((0,-.13,0),**k))
    return im,[]
def chrome(im,t):
    ink=(1,1,1); y=212; w=font('Black',58).getlength("c")/SC
    glyph(im,84,y,"c",'Black',58,ink,.96); disc(im,84+w+10,y-7.5,7.5,ink,.96); glyph(im,84+w+34,y-1,"canopticon",'SemiBold',30,ink,.62)
    n=len(S); cur=max([i for i,s in enumerate(S) if t>=s[0]] or [0])
    for i in range(n):
        x=996-(n-1-i)*24; g=float(ss(S[i][0],S[i][0]+.35,t))
        if i<cur or (i==cur and t>=S[i][1]): disc(im,x,y-14,4.6,ink,.85)
        elif i==cur: disc(im,x,y-14,4.6,ink,.30); disc(im,x,y-14,4.6+2.2*g,lerp(np.array(ink),np.array(CO),g),.3+.7*g)
        else: disc(im,x,y-14,4.6,ink,.30)
T5=73.0
def frame(n):
    t=n/FPS; labs=[]
    if t<17.62:
        im,labs=cup1(t,n); k=float(ss(17.3,17.62,t)); im=lerp(im,CREAM,k*k) if k>0 else im      # through the lump: the frame fills with it
    elif t<18.5:
        im,labs=world(t,n); k=float(ss(17.62,18.45,t)); im=lerp(CREAM,im,k)
    elif t<72.5: im,labs=world(t,n)
    elif t<73.1:
        im,labs=world(t,n); k=float(ss(72.5,73.1,t)); im=lerp(im,COFFEE,k)                           # out through the coffee
    else:
        im,labs=cup3(t-T5,n); k=float(ss(73.1,73.7,t)); im=lerp(COFFEE,im,k) if k<1 else im
    im=np.ascontiguousarray(np.clip(im,0,1),np.float32)
    for l in labs: l(im)
    chrome(im,t)
    for a,b,text in S:
        if a<=t<b: say(im,t-a,text,b-a,hold_stop=False)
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
