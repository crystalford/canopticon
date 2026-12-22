"""The directed share: a second say on the tax return. One table, one take: a ballot, the year's spending as
beads (one a billion dollars), a page for the return, other countries, an experiment. Canopticon dots."""
import sys,os,numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from kit import *
# ------------------------------------------------------------------ what is said (c = the sentence carries on)
U=[("When you vote in a federal election, you get one vote, for one person in your riding,",'c',17),
   ("and that's your whole say for the next few years.",'e',10),
   ("The government spent about 547 billion dollars last year, and you don't get asked about any of it.",'e',18),
   ("I don't see why there couldn't be a second say, and the tax return is the place for it.",'e',19),
   ("You'd pay the same tax you pay now.",'e',8),
   ("More than half of what Ottawa spends is already committed before anyone decides anything:",'c',38),
   ("None of that would change.",'e',5),
   ("The rest is what the departments spend, and that's where you'd come in.",'e',13),
   ("Every area would keep 80 percent of what it had the year before, so nothing shuts down.",'e',17),
   ("The other 20 percent, which comes to about 47.5 billion dollars a year,",'c',15),
   ("would go wherever taxpayers send it.",'e',6),
   ("So when you file your return there'd be one more page.",'e',11),
   ("It lists ten areas, things like housing, defence, science, transit and foreign aid,",'c',13),
   ("and you decide how your part gets divided between them.",'e',10),
   ("If you paid 10,000 dollars in federal tax, your part would be about 870 dollars.",'e',15),
   ("If you leave the page blank, your part goes where Parliament put it in the budget.",'e',16),
   ("Some of this already happens in other countries.",'e',8),
   ("In Italy, people have been able to direct a small part of their income tax since 1990.",'e',17),
   ("In Japan, more than 7 million people in 2021 moved part of their local tax to a town they picked themselves.",'e',21),
   ("But in every case we found, the money goes to a church, a charity, a campaign or another town.",'e',19),
   ("Nobody lets taxpayers divide up what the national government spends on its own programs.",'e',14),
   ("There's also an experiment where people were asked where they wanted their tax to go, and more of them paid in full:",'c',22),
   ("68 percent, compared to 52 percent of the people who weren't asked.",'e',12),
   ("The obvious worry is that the popular causes would take all the money.",'e',13),
   ("That's what the 80 percent is for, because no area can lose more than a fifth in a year.",'e',19),
   ("And Parliament would still be deciding about nine-tenths of all the spending.",'e',12)]
T0=[.2]
for _,_,n in U: T0.append(T0[-1]+max(2.7,n/2.9+.55))
TAIL=4.2; TOT=round(T0[-1]+TAIL,2)
def at(i,o=0.): return T0[i-1]+o            # unit i (1-based) starts
# ------------------------------------------------------------------ helpers
def spl(t,K):
    ts=[k[0] for k in K]; vs=[np.array(k[1],float) for k in K]
    if t<=ts[0]: return vs[0]
    if t>=ts[-1]: return vs[-1]
    i=int(np.searchsorted(ts,t,side='right'))-1; h=ts[i+1]-ts[i]; u=(t-ts[i])/h
    def m(j):
        if j in (0,len(ts)-1): return 0*vs[0]
        a=(vs[j]-vs[j-1])/(ts[j]-ts[j-1]); b=(vs[j+1]-vs[j])/(ts[j+1]-ts[j]); ok=(a*b>0); return np.where(ok,2*a*b/np.where(ok,a+b,1),0.)
    a,b=m(i)*h,m(i+1)*h; u2,u3=u*u,u**3
    return (2*u3-3*u2+1)*vs[i]+(u3-2*u2+u)*a+(-2*u3+3*u2)*vs[i+1]+(u3-u2)*b
def note(im,x,y,text,a,dot=None,back=True,size=42):
    if a<=.01: return
    if back:
        w=font('SemiBold',size).getlength(text)/SC+(40 if dot is not None else 0); x0,x1,y0,y1=int((x-22)*SC),int((x+w+22)*SC),int((y-size*1.2)*SC),int((y+size*.5)*SC); x0,y0=max(20,x0),max(20,y0); x1,y1=min(w_-21,x1),min(h_-21,y1)
        if x1>x0 and y1>y0:
            m=np.zeros((y1-y0+40,x1-x0+40),np.float32); cv2.rectangle(m,(20,20),(x1-x0+20,y1-y0+20),1.,-1); m=cv2.GaussianBlur(m,(0,0),9*SC); R_=im[y0-20:y1+20,x0-20:x1+20]; R_*=(1-.70*a*m[:R_.shape[0],:R_.shape[1],None])
    if dot is not None: disc(im,x+13,y-14,13,dot,a); x+=40
    glyph(im,x,y,text,'SemiBold',size,(1,1,1),a,4*(1-a))
def say2(img,t,text,dur,ends,size=FS):
    body=text[:-1] if ends else text; L=wrap(body,'SemiBold',size,900); f=font('SemiBold',size); n=len(body.split()); k=0; lh=size*1.2; px=X0; y=Y0
    out=1-ss(dur-.22,dur,t); step=min(.16,(dur-1.5)/max(n,1))
    for li,l in enumerate(L):
        x=X0; y=Y0+li*lh
        for wd in l.split():
            u=np.clip((t-.12-k*step)/.42,0,1); e=ease(u); glyph(img,x,y+14*(1-e),wd,'SemiBold',size,(1,1,1),e*out,7*(1-e)); x+=f.getlength(wd+' ')/SC; k+=1
        px=x-f.getlength(' ')/SC
    if ends:
        u=np.clip((t-.12-n*step)/.3,0,1); b=1+1.5*np.sin(np.pi*np.clip(u,0,1))*(1-u); R=size*.088
        if u>0: disc(img,px+size*.115,y-R,R*b*ease(u),CO,out)
import kit; kit.Y0=338; Y0=338
# ------------------------------------------------------------------ paper: things you can hold, drawn flat and real
TPU=340                                                  # texture pixels to a world unit
PAPER=(247,245,240); INKC=(24,27,38); GREY=(150,156,170); PALE=(226,230,238); COBT=(40,84,235)
def F(wt,s): return ImageFont.truetype(kit.HERE+f'/Geist-{wt}.ttf',s)
def sheet(w,h,draw,bg=PAPER,rad=10):
    """a sheet w by h world units; draw(d,W,H) paints it. Returns mip levels of linear RGBA."""
    Wp,Hp=int(w*TPU),int(h*TPU); im=Image.new('RGBA',(Wp,Hp),(0,0,0,0)); d=ImageDraw.Draw(im); d.rounded_rectangle((0,0,Wp-1,Hp-1),rad,fill=bg+(255,)); draw(d,Wp,Hp)
    a=np.asarray(im,np.float32)/255; a[...,:3]=a[...,:3]**2.2*.84; L=[np.ascontiguousarray(a)]
    for _ in range(3): L.append(cv2.resize(L[-1],(L[-1].shape[1]//2,L[-1].shape[0]//2),interpolation=cv2.INTER_AREA))
    sh=np.zeros((Hp//8+24,Wp//8+24),np.float32); sh[12:-12,12:-12]=1; sh=cv2.GaussianBlur(sh,(0,0),4.5)
    return dict(L=L,w=w,h=h,sh=sh)
def ballot_draw(d,W,H):
    d.text((70,70),"Ballot",font=F('Bold',64),fill=INKC); d.text((70,150),"Vote for one candidate",font=F('Medium',30),fill=GREY); d.line((70,215,W-70,215),fill=PALE,width=3)
    for i in range(4):
        y=270+i*275; d.rounded_rectangle((70,y,W-70,y+225),18,outline=(206,211,222),width=3)
        d.rounded_rectangle((110,y+72,110+[330,290,360,250][i],y+104),10,fill=(92,98,116)); d.rounded_rectangle((110,y+128,110+[210,250,180,230][i],y+148),8,fill=(196,201,214))
        d.ellipse((W-250,y+38,W-100,y+188),outline=INKC,width=6)
BAL=sheet(3.0,4.2,ballot_draw)
_xc={}
def xmark(p):
    """the pencil mark, as far as it has been drawn"""
    q=int(np.clip(p,0,1)*30)
    if q not in _xc:
        S_=150; im=Image.new('RGBA',(S_,S_),(0,0,0,0)); d=ImageDraw.Draw(im); a=min(1,q/15); b=max(0,(q-15)/15); col=(34,38,58,255)
        if a>0: d.line((34,30,34+(118-34)*a,30+(122-30)*a),fill=col,width=13)
        if b>0: d.line((118,28,118-(118-30)*b,28+(120-28)*b),fill=col,width=13)
        arr=np.asarray(im.filter(__import__('PIL.ImageFilter',fromlist=['x']).GaussianBlur(.8)),np.float32)/255; arr[...,:3]=arr[...,:3]**2.2
        _xc[q]=dict(L=[np.ascontiguousarray(arr),cv2.resize(arr,(75,75),interpolation=cv2.INTER_AREA),cv2.resize(arr,(38,38),interpolation=cv2.INTER_AREA)],w=S_/TPU,h=S_/TPU,sh=None)
    return _xc[q]
def return_draw(d,W,H):
    d.text((70,70),"Tax return",font=F('Bold',64),fill=INKC); d.text((70,150),"What you owe this year",font=F('Medium',30),fill=GREY); d.line((70,215,W-70,215),fill=PALE,width=3)
    for i in range(9):
        y=270+i*108
        if i==5:
            d.rounded_rectangle((50,y-22,W-50,y+62),14,fill=(232,238,253)); d.text((70,y),"Federal tax",font=F('SemiBold',38),fill=INKC); d.text((W-70,y),"Same as now",font=F('SemiBold',38),fill=COBT,anchor='ra'); continue
        d.rounded_rectangle((70,y+4,70+[300,380,260,340,300,0,280,360,240][i],y+32),9,fill=(120,127,146)); d.rounded_rectangle((W-70-[150,120,170,140,130,0,160,120,150][i],y+4,W-70,y+32),9,fill=(176,182,198))
    d.text((70,H-80),"A concept, not a government form",font=F('Medium',24),fill=GREY)
RET=sheet(3.0,4.2,return_draw)
AREAS=["Housing","Defence","Science","Transit and infrastructure","Foreign aid","Health research","Indigenous services","Environment","Policing and borders","Public administration"]
ROWY=lambda i:300+i*86; TRK=(455,975)                     # track, in page pixels
def share_draw(d,W,H):
    d.text((60,62),"Your directed share",font=F('Bold',60),fill=INKC); d.text((60,140),"Divide your part between ten areas.",font=F('Medium',30),fill=GREY); d.line((60,205,W-60,205),fill=PALE,width=3)
    for i,a in enumerate(AREAS):
        y=ROWY(i); d.text((60,y),a,font=F('Medium',29),fill=INKC,anchor='lm'); d.rounded_rectangle((TRK[0]-22,y-24,TRK[1]+22,y+24),24,fill=(231,234,242))
    d.rounded_rectangle((60,1150,W-60,1330),22,fill=(232,238,253)); d.text((84,1176),"Your part",font=F('SemiBold',28),fill=COBT)
    d.text((60,1352),"Left blank, it goes where Parliament put it in the budget.",font=F('Medium',24),fill=GREY); d.text((60,H-50),"A concept, not a government form",font=F('Medium',22),fill=GREY)
SHR=sheet(3.0,4.2,share_draw)
def italy_draw(d,W,H):
    d.text((44,36),"Italy",font=F('Bold',54),fill=INKC); d.text((W-44,56),"since 1990",font=F('Medium',28),fill=GREY,anchor='ra')
    d.rounded_rectangle((44,128,W-44,H-92),16,fill=(231,234,242)); d.text((44,H-66),"8 dots in every 1,000 of income tax",font=F('SemiBold',28),fill=COBT)
ITA=sheet(2.5,1.75,italy_draw)
def japan_draw(d,W,H):
    d.text((44,36),"Japan",font=F('Bold',54),fill=INKC); d.text((W-44,56),"2021",font=F('Medium',28),fill=GREY,anchor='ra')
    d.rounded_rectangle((44,128,W//2-34,H-92),16,fill=(231,234,242)); d.rounded_rectangle((W//2+34,128,W-44,H-92),16,fill=(232,238,253))
    d.text((44,H-66),"Where they live",font=F('Medium',26),fill=GREY); d.text((W//2+34,H-66),"A town they picked",font=F('SemiBold',26),fill=COBT)
    d.line((W//2-18,H//2-10,W//2+18,H//2-10),fill=GREY,width=4); d.polygon([(W//2+18,H//2-22),(W//2+30,H//2-10),(W//2+18,H//2+2)],fill=GREY)
JAP=sheet(2.5,1.75,japan_draw)
def goes_draw(d,W,H):
    d.text((44,30),"Where the money goes",font=F('Bold',40),fill=INKC)
    for i,n in enumerate(["A church","A charity","A campaign","Another town"]):
        x=44+i*(W-88+18)/4; d.rounded_rectangle((x,110,x+(W-88-54)/4,H-80),14,fill=(232,238,253)); d.text((x+4,H-58),n,font=F('SemiBold',25),fill=INKC)
GOE=sheet(3.4,1.45,goes_draw)
def empty_draw(d,W,H):
    d.text((44,28),"The national government's own programs",font=F('Bold',36),fill=INKC)
    x0,y0,x1,y1=44,100,W-44,H-78
    for a in range(x0,x1,34): d.line((a,y0,min(a+18,x1),y0),fill=GREY,width=4); d.line((a,y1,min(a+18,x1),y1),fill=GREY,width=4)
    for b in range(y0,y1,34): d.line((x0,b,x0,min(b+18,y1)),fill=GREY,width=4); d.line((x1,b,x1,min(b+18,y1)),fill=GREY,width=4)
    d.text((44,H-56),"No scheme we found lets taxpayers divide this",font=F('SemiBold',26),fill=COBT)
EMP=sheet(3.4,1.25,empty_draw)
def trial_draw(d,W,H):
    d.text((44,32),"One experiment",font=F('Bold',44),fill=INKC); d.text((W-44,46),"Who paid in full",font=F('Medium',27),fill=GREY,anchor='ra')
    for i,(n,m) in enumerate([("Not asked","52 of 100"),("Asked where it should go","68 of 100")]):
        x=44+i*(W/2-14); d.rounded_rectangle((x,112,x+W/2-74,H-118),16,fill=(231,234,242)); d.text((x,H-96),n,font=F('Medium',25),fill=GREY); d.text((x,H-58),m,font=F('SemiBold',30),fill=INKC if i==0 else COBT)
TRI=sheet(3.4,2.3,trial_draw)
def place(sh,c,ang): return dict(sh,c=np.array(c,float),ang=np.radians(ang))
def onpage(p,px,py,r):
    """page pixels to the world, resting on the sheet"""
    u=px/TPU-p['w']/2; v=p['h']/2-py/TPU; c,s=np.cos(p['ang']),np.sin(p['ang']); u=np.asarray(u,float); v=np.asarray(v,float)
    return np.stack([p['c'][0]+u*c-v*s,np.broadcast_to(r,u.shape)+.006,p['c'][1]+u*s+v*c],-1)
# ------------------------------------------------------------------ the table
TAB=np.array([.010,.013,.024],np.float32); KEY=(-.72,.60,-.34)
def desk(k,papers,pool,far=(26,60),E=1.0):
    """the table and the sheets on it, seen through the camera k; returns the picture (linear), its depth, f"""
    R=rot(k['yaw'],k['pitch']); f=h_/2/np.tan(np.radians(k['fov']/2)); cyp=h_*k['cy']; a_=np.array(k['at'],np.float32); dist=k['dist']; c0,c1,c2=[R[:,i].astype(np.float32) for i in range(3)]
    dx=((np.arange(w_,dtype=np.float32)-w_*.5)/f)[None,:]; dy=((cyp-np.arange(h_,dtype=np.float32))/f)[:,None]
    den=dx*c1[0]+dy*c1[1]+c1[2]; hit=den<-2e-3; t=np.where(hit,(dist*c1[2]-a_[1])/np.minimum(den,-2e-3),1e4).astype(np.float32)
    wx=(dx*c0[0]+dy*c0[1]+c0[2])*t-dist*c0[2]+a_[0]; wz=(dx*c2[0]+dy*c2[1]+c2[2])*t-dist*c2[2]+a_[2]
    L=norm(KEY); Rm=norm(LK['Rm']); nl=max(0.,float(c1@L)); kc=np.array(LK['kc'],np.float32)
    g=np.exp(-((wx-pool[0])**2+(wz-pool[1])**2)/(2*pool[2]**2)).astype(np.float32); lit=(pool[3]+(1-pool[3])*g)*E
    vn=1/np.sqrt(dx*dx+dy*dy+1); vd=(dx*c1[0]+dy*c1[1]+c1[2])*vn; rx,ry,rz=dx*vn-2*vd*c1[0],dy*vn-2*vd*c1[1],vn-2*vd*c1[2]
    s1=np.clip(rx*Rm[0]+ry*Rm[1]+rz*Rm[2],0,1)**26; T_=norm(LK['T']); s2=np.clip(rx*T_[0]+ry*T_[1]+rz*T_[2],0,1)**60
    fb=TAB[None,None]*(nl*kc+.35)[None,None]*lit[...,None]+(s1*.055)[...,None]*np.array([.26,.58,2.4],np.float32)*(.35+.65*lit[...,None])+(s2*.05*lit)[...,None]*kc
    cov=np.zeros((h_,w_),np.float32)
    for p in papers:
        c,s=np.cos(p['ang']),np.sin(p['ang']); zc=((p['c'][0]-a_[0])*c2[0]+(0-a_[1])*c2[1]+(p['c'][1]-a_[2])*c2[2])+dist    # depth of its middle
        if zc<.3: continue
        lv=int(np.clip(np.floor(np.log2(max(TPU/(f/zc)*1.15,1))),0,len(p['L'])-1)); tex=p['L'][lv]; th,tw=tex.shape[:2]
        u=(wx-p['c'][0])*c+(wz-p['c'][1])*s; v=-(wx-p['c'][0])*s+(wz-p['c'][1])*c
        if p.get('sh') is not None:
            sh=p['sh']; mx=(u/p['w']+.5)*(sh.shape[1]-24)+12+1.2; my=(.5-v/p['h'])*(sh.shape[0]-24)+12+1.6; q=cv2.remap(sh,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0); fb*=(1-.62*q*hit)[...,None]
        mx=((u/p['w']+.5)*tw-.5).astype(np.float32); my=((.5-v/p['h'])*th-.5).astype(np.float32); q=cv2.remap(tex,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
        al=q[...,3:4]*hit[...,None]*p.get('a',1.); fb=fb*(1-al)+q[...,:3]*(nl*kc*1.05+.22)[None,None]*lit[...,None]*al; cov=np.maximum(cov,al[...,0])
    bg=backdrop('dark'); fz=ss(far[0],far[1],t)[...,None]; fb=np.where(hit[...,None],fb*(1-fz)+bg*fz,bg).astype(np.float32)
    return fb,np.where(hit,t,1e4).astype(np.float32),f,cov*hit
PEARL=dict(gloss=.8,sss=.22,rough=.0); WH=np.array([.57,.56,.54]); POOL=[np.array([0,0,3.,.012,.05])]
def litat(P):
    p=POOL[0]; g=np.exp(-((P[:,0]-p[0])**2+(P[:,2]-p[1])**2)/(2*p[2]**2)); return (p[4]+(1-p[4])*g)[:,None]
SLATE=np.array([.115,.135,.20]); COBD=np.array([.10,.26,1.5])
def beads(d,P,r,kind,a=1.):
    """kind per bead: 0 pearl, 1 slate (committed), 2 cobalt (directed); fractions blend"""
    kind=np.broadcast_to(np.asarray(kind,float),(len(P),)); s=np.clip(kind,0,1)[:,None]; c=np.clip(kind-1,0,1)[:,None]
    lt=litat(np.asarray(P)); col=lerp(lerp(WH,SLATE,s),COBD,c)*lerp(lt,1.,c*.5); d.add(P,r,col,alpha=a,**PEARL); d.a[-1][:,7]=c[:,0]*.30*lt[:,0]**.5; d.a[-1][:,8]=lerp(.8,.5,s[:,0]*(1-c[:,0]))*lt[:,0]**.7
# ------------------------------------------------------------------ where things are on the table
P_BAL=place(BAL,(0,0),5)
def p_ret(t):
    e=ease(np.clip((t-at(4,.5))/1.3,0,1))*(1-ease(np.clip((t-(TOT-5.6))/1.3,0,1))); return place(RET,(3.15+7*(1-e),0.25-1.2*(1-e)),-4-10*(1-e))   # it leaves again before the camera comes home, so the film loops
def p_shr(t):
    e=ease(np.clip((t-at(12,.5))/1.3,0,1)); return place(SHR,lerp(np.array([3.15,.25]),np.array([6.55,.05]),e),lerp(-4,3,e))
P_ITA=place(ITA,(10.4,.1),-3); P_JAP=place(JAP,(13.6,.1),2); P_GOE=place(GOE,(17.1,0.),-1.5); P_EMP=place(EMP,(17.12,-1.72),1.2); P_TRI=place(TRI,(8.4,6.5),2)
# the year's spending: 547 beads, one a billion dollars (2024-25: 53.4, 105.1, 133.8, 17.5 and 237.6, rounded to add up)
NG=[53,105,134,17,238]; assert sum(NG)==547 and sum(NG[:4])==309
FX,FZ,PIT,NC=1.55,19.6,.27,18; RB=.108
def block(n,z0,cols=NC,x0=FX):
    i=np.arange(n); r=i//cols; c=i%cols; last=n-(n//cols)*cols; off=np.where((r==n//cols)&(last>0),(cols-last)/2,0); return np.stack([x0+(c+off-(cols-1)/2)*PIT,np.full(n,RB),z0-r*PIT],1)
F_ALL=block(547,FZ)
_z=FZ; F_GRP=[]
for n,g in zip(NG,[.62,.62,.62,1.15,0]): F_GRP.append(block(n,_z)); _z-=(int(np.ceil(n/NC)))*PIT+g
F_GRP=np.concatenate(F_GRP); GZ=[F_GRP[sum(NG[:i]),2] for i in range(5)]; GC=[F_GRP[sum(NG[:i]):sum(NG[:i+1]),2].mean() for i in range(5)]
# the departments' 238 as ten areas, drawn equal: each keeps 19 or so of 24 (80 percent); the other 48 are the fifth
PC,CG,ZB=.232,.125,7.75; PZ=6.75; NCOL=[24]*8+[23]*2; NFL=19; ND=48; assert sum(NCOL)==238 and sum(n-NFL for n in NCOL)==ND
CX=[FX+(c-4.5)*(2*PC+CG) for c in range(10)]
def slot(c,b,n=None):
    """bead b of column c: pairs, a single one centred where a segment ends"""
    r=b//2; x=CX[c]+(b%2-.5)*PC
    if b==NFL-1: x=CX[c]                                    # the floor's last bead
    if b>=NFL: bb=b-NFL; r=10+bb//2; x=CX[c]+(bb%2-.5)*PC
    if n is not None and b==n-1 and (n-NFL)%2==1: x=CX[c]
    return (x,RB,ZB+r*PC)
ZLINE=ZB+9.72*PC
_o=np.lexsort((F_GRP[309:,2],F_GRP[309:,0])); F_COL=np.zeros((238,3)); DIRECT=np.zeros(238,bool); _i=0; F_POP=np.zeros((238,3)); _pc=[0,0]
for c,n in enumerate(NCOL):
    for b in range(n):
        j=_o[_i]; _i+=1; F_COL[j]=slot(c,b,n); DIRECT[j]=b>=NFL
_dj=np.where(DIRECT)[0]; _dj=_dj[np.argsort(F_COL[_dj,0])]; F_PILE=F_COL.copy(); F_POP=F_COL.copy(); POPC=(2,6)
for q,j in enumerate(_dj):
    F_PILE[j]=(FX+(q%12-5.5)*.238+((q//12)%2)*.119,RB,PZ-(q//12)*.208); w=q%2; F_POP[j]=slot(POPC[w],NFL+_pc[w]); _pc[w]+=1
assert _pc==[24,24]
def field(d,t,vis):
    """the beads of the year, wherever they are at time t"""
    if vis<.01: return
    e=ease(np.clip((t-at(6,.4))/1.6,0,1)); P=lerp(F_ALL,F_GRP,e); kind=np.zeros(547); kind[:309]=ss(at(7,.2),at(7,1.6),t)
    D=P[309:]; i=np.arange(238)
    e=ease(np.clip((t-at(9,.3)-(F_COL[:,0]-CX[0])*.12)/1.5,0,1))[:,None]; D=lerp(D,F_COL,e); D[:,1]+=np.sin(np.pi*e[:,0])*.25
    k2=ss(at(10,.5),at(10,1.9),t-(F_COL[:,0]-CX[0])*.1)*DIRECT; kind[309:]=2*k2
    q=np.cumsum(DIRECT)*DIRECT
    e1=ease(np.clip((t-at(11,.2)-q*.02)/1.3,0,1))*DIRECT; e2=ease(np.clip((t-at(24,2.0)-q*.035)/1.5,0,1))*DIRECT; e3=ease(np.clip((t-at(26,.4)-q*.02)/1.4,0,1))*DIRECT
    D=lerp(lerp(lerp(D,F_PILE,e1[:,None]),F_POP,e2[:,None]),F_PILE,e3[:,None]); D[:,1]+=(np.sin(np.pi*e1)*.5+np.sin(np.pi*e2)*.7+np.sin(np.pi*e3)*.5)
    P=np.concatenate([P[:309],D]); beads(d,P,RB,kind,a=vis)
    a=float(ss(at(9,2.4),at(9,3.2),t)); n=70                                     # the floor: 80 percent of last year
    if a>0: x=np.linspace(CX[0]-PC,CX[-1]+PC,n); g=np.clip(a*1.5-np.arange(n)/n*.5,0,1); d.add(np.stack([x,np.full(n,.03),np.full(n,ZLINE)],1),.028,np.array([.9,.93,1.]),emit=.9,alpha=g*vis)
# the page: 87 beads, one ten dollars
EQ=[9,9,9,9,9,9,9,8,8,8]; FIN=[12,9,11,9,6,12,9,8,6,5]; assert sum(EQ)==87 and sum(FIN)==87
def rowslots(counts):
    o=[]
    for i,n in enumerate(counts): o+= [(TRK[0]+j*32.5,ROWY(i)) for j in range(n)]
    return np.array(o,float)
TRAY=np.array([(98+ (j%29)*30.2,1222+(j//29)*31.0) for j in range(87)],float)
SL_EQ=rowslots(EQ)
def _fin():
    rows=[list(range(sum(EQ[:i]),sum(EQ[:i+1]))) for i in range(10)]; spare=[]
    for i in range(10):
        while len(rows[i])>FIN[i]: spare.append(rows[i].pop())
    tg=np.zeros((87,2)); mv=np.zeros(87,bool)
    for i in range(10):
        while len(rows[i])<FIN[i]: b=spare.pop(0); rows[i].append(b); mv[b]=True
        for j,b in enumerate(rows[i]): tg[b]=(TRK[0]+j*32.5,ROWY(i))
    return tg,mv
SL_FIN,MOVED=_fin(); RP=.044
def pagebeads(d,t,pg):
    if t<at(13,1.2) or t>at(17,3): return
    i=np.arange(87); a0=ease(np.clip((t-at(13,1.2)-i*.02)/.8,0,1))                 # they land in the tray
    e1=ease(np.clip((t-at(14,.3)-(i%29)*.03-(i//29)*.08)/1.1,0,1))                # dealt into the rows, evenly
    e2=ease(np.clip((t-at(14,2.4)-np.cumsum(MOVED)*.14)/.9,0,1))*MOVED          # then some are moved: the choice
    e3=ease(np.clip((t-at(16,1.2)-i*.01)/1.2,0,1))                                # left blank: back to the tray
    q=lerp(lerp(lerp(TRAY,SL_EQ,e1[:,None]),SL_FIN,e2[:,None]),TRAY,e3[:,None]); hop=np.sin(np.pi*e1)*.16+np.sin(np.pi*e2)*.2+np.sin(np.pi*e3)*.16
    P=onpage(pg,q[:,0],q[:,1],RP); P[:,1]+=hop+(1-a0)**2*1.6; P[:,2]-=(1-a0)*.5
    beads(d,P,RP,np.full(87,2.),a=np.clip(a0*2.5,0,1))
# other countries
IT_G=np.array([(70+(j%50)*14.2+7,160+(j//50)*14.6+7) for j in range(1000)],float); IT_ON=np.zeros(1000,bool); IT_ON[[137,268,341,455,590,688,772,903]]=True
def countrybeads(d,t):
    if t<at(17)-1 or t>at(22)+3: return
    P=onpage(P_ITA,IT_G[:,0],IT_G[:,1],.0165); g=ss(at(18,2.2),at(18,3.4),t)*IT_ON; beads(d,P[~IT_ON],.0165,0.); d.add(P[IT_ON],.0165*(1+.9*g[IT_ON]),lerp(WH,COBD,g[IT_ON][:,None]),**PEARL); d.a[-1][:,7]=g[IT_ON]*.5
    W_,H_=JAP['w']*TPU,JAP['h']*TPU; j=np.arange(7); a=np.stack([120+(j%4)*62+(j//4)*31,250+(j//4)*70],1).astype(float); b=a+np.array([W_/2,0])
    e=ease(np.clip((t-at(19,2.6)-j*.42)/1.0,0,1)); q=lerp(a,b,e[:,None]); P=onpage(P_JAP,q[:,0],q[:,1],.075); P[:,1]+=np.sin(np.pi*e)*.3; beads(d,P,.075,2*e)
    Wg=GOE['w']*TPU; n=12; j=np.arange(n); bw=(Wg-88-54)/4; bx=44+(j%4)*(Wg-88+18)/4+bw/2; e=ease(np.clip((t-at(20,2.2)-(j%4)*.9-(j//4)*.12)/.9,0,1)); q=np.stack([bx+((j//4)-1)*46,np.full(n,235.)],1)
    P=onpage(P_GOE,q[:,0],q[:,1],.062); P[:,1]+=(1-e)**2*1.8; beads(d,P,.062,np.full(n,2.),a=np.clip(e*3,0,1))
def trialbeads(d,t):
    if t<at(22)-1 or t>at(24)+3: return
    W_=TRI['w']*TPU
    for s,(n,t0) in enumerate([(52,at(23,2.3)),(68,at(23,.4))]):
        j=np.arange(100); x0=44+s*(W_/2-14); q=np.stack([x0+34+(j%10)*((W_/2-74-68)/9),112+40+(j//10)*((TRI['h']*TPU-230-80)/9)],1); on=(j<n)*ss(t0,t0+1.3,t-(j%10)*.03-(j//10)*.05)
        P=onpage(P_TRI,q[:,0],q[:,1],.062); beads(d,P,.062,(1-on) if s==0 else (1-on)+2*on)
# ------------------------------------------------------------------ the camera's way round the table: (time, yaw, pitch, dist, at x, at z, light x, light z, its spread, how much of the year's beads show)
KEYS=[(0,-14,-34,14.6,.15,.15,0,.2,3.2,0),(at(2),-10,-37,13.8,.15,.15,0,.2,3.2,0),(at(3,-.3),-7,-39,13.3,.15,.15,0,.2,3.2,0),
 (at(3,1.9),-3,-38,25.5,FX,15.4,FX,15.5,6.0,1),(at(4,-.3),0,-39,24.8,FX,15.4,FX,15.5,6.0,1),
 (at(4,1.9),6,-44,15.4,2.75,.1,2.6,.3,3.2,0),(at(5,-.2),5,-45,14.8,2.85,.1,2.8,.3,3.0,0),(at(5,1.4),3,-50,10.0,3.2,0,3.2,.1,2.6,0),(at(6,-.3),2,-51,9.6,3.2,0,3.2,.1,2.6,0),
 (at(6,1.9),-3,-46,20.5,FX,16.2,FX,16.2,5.5,1),(at(6,4.6),-2,-46,20.0,FX,16.2,FX,16.2,5.5,1),(at(6,5.6),-2,-46,20.0,FX,16.2,FX,GC[0],1.7,1),(at(6,7.9),-1,-46,20.0,FX,16.2,FX,GC[1],1.9,1),(at(6,10.2),1,-46,20.0,FX,16.2,FX,GC[2],2.1,1),(at(6,12.9),2,-46,20.0,FX,16.2,FX,GC[2]-.6,2.8,1),
 (at(7,.8),3,-46,20.3,FX,16.0,FX,16.2,5.0,1),(at(8,-.2),3,-46,20.3,FX,15.8,FX,16.2,5.0,1),
 (at(8,1.8),4,-44,19.0,FX,10.1,FX,10.0,2.9,1),(at(9,.2),5,-44,18.8,FX,10.1,FX,10.0,2.9,1),(at(9,2.0),4,-45,23.0,FX,9.1,FX,9.1,2.8,1),(at(10,-.3),3,-45,22.4,FX,9.1,FX,9.1,2.8,1),
 (at(10,2.0),1,-41,22.4,FX,9.4,FX,9.8,2.8,1),(at(11,.2),0,-40,21.8,FX,9.2,FX,9.4,2.8,1),(at(11,1.9),-2,-35,13.6,FX,7.1,FX,6.9,2.5,1),(at(12,-.3),-4,-34,13.0,FX,7.1,FX,6.9,2.5,1),
 (at(12,1.9),3,-46,15.5,5.0,.2,5.0,.3,3.2,0),(at(13,-.2),3,-46,15.3,6.4,.2,6.5,.3,3.0,0),(at(13,1.8),4,-50,8.6,6.05,.95,6.3,.8,2.6,0),(at(14,-.2),3,-50,8.4,6.05,.45,6.3,.4,2.6,0),
 (at(14,1.6),2,-50,12.6,6.5,.15,6.5,.1,3.0,0),(at(16,-.2),0,-51,11.8,6.5,.05,6.5,.1,3.0,0),(at(16,1.5),-1,-50,13.2,6.5,-.35,6.5,-.4,3.0,0),(at(17,-.2),-2,-50,13.0,6.5,-.35,6.5,-.4,3.0,0),
 (at(17,1.7),8,-36,13.0,9.6,.2,9.8,.2,3.0,0),(at(18,.9),3,-50,10.8,10.4,.05,10.4,.1,2.2,0),(at(19,-.2),1,-51,10.3,10.4,.05,10.4,.1,2.2,0),
 (at(19,1.3),2,-50,10.6,13.6,.05,13.6,.1,2.2,0),(at(20,-.2),0,-51,10.1,13.6,.05,13.6,.1,2.2,0),
 (at(20,1.4),2,-50,13.6,17.1,-.75,17.1,.0,1.7,0),(at(21,-.2),1,-50,13.2,17.1,-.8,17.1,.0,1.7,0),(at(21,1.2),0,-51,12.6,17.1,-1.1,17.1,-1.75,1.7,0),(at(22,-.3),-1,-51,12.2,17.1,-1.1,17.1,-1.75,1.7,0),
 (at(22,1.9),3,-50,13.6,8.4,6.45,8.4,6.5,2.4,0),(at(24,-.3),1,-51,12.8,8.4,6.45,8.4,6.5,2.4,0),
 (at(24,1.8),-3,-45,24.5,FX,10.4,FX,10.6,3.2,1),(at(26,-.3),0,-45,23.6,FX,10.5,FX,10.6,3.2,1),(at(26,1.9),0,-36,33.5,FX,13.3,FX,13.0,7.6,1),(TOT-3.8,2,-36,32.6,FX,13.3,FX,13.0,7.6,1),
 (TOT-1.5,-14,-34,14.6,.15,.15,0,.2,3.2,0),(TOT,-14,-34,14.6,.15,.15,0,.2,3.2,0)]
def campath(t):
    v=spl(t,[(k[0],k[1:]) for k in KEYS]); fl=.04+.24*float(ss(at(6,4.2),at(6,5.2),t)*(1-ss(at(7,.2),at(8,1.2),t))); return dict(yaw=float(v[0]),pitch=float(v[1]),dist=float(v[2]),at=(float(v[3]),0.,float(v[4])),fov=30,cy=.60),np.array([v[5],v[6],v[7],.012,fl]),float(np.clip(v[8],0,1))
def travel(im,k,k2):
    """the camera moving: the picture smears along its way"""
    p1=np.array(proj(k['at'],**k)); p2=np.array(proj(k['at'],**k2)); v=(p2-p1)*SC*.55; n=float(np.hypot(*v))
    if n<3: return im
    n=min(n,70*SC+20); L=int(n)|1; K=np.zeros((L,L),np.float32); c=L//2; u=v/np.hypot(*v)*c; cv2.line(K,(int(round(c-u[0])),int(round(c-u[1]))),(int(round(c+u[0])),int(round(c+u[1]))),1.,1,cv2.LINE_AA); return cv2.filter2D(im,-1,K/K.sum(),borderType=cv2.BORDER_REFLECT)
def world(t,f):
    k,pl,vis=campath(t); papers=[P_BAL]
    xm=float(np.clip((t-3.0)/.9,0,1))*(1-float(ss(at(12),at(12)+.1,t)))                     # the mark is made; the ballot is fresh again when the camera comes back
    if xm>0: papers.append(place(xmark(xm),onpage(P_BAL,3.0*TPU-175,270+275+113,0)[[0,2]],5))
    if at(12)<t<TOT-5: papers.append(p_shr(t))
    if t>at(4): papers.append(p_ret(t))
    if at(16)<t<at(23): papers+=[P_ITA,P_JAP,P_GOE,P_EMP]
    if at(20)<t<at(24,2.4): papers.append(dict(P_TRI,a=float(1-ss(at(24,2.0),at(24,2.4),t))))
    POOL[0]=pl; fb,zb,fl,cov=desk(k,papers,pl); R=rot(k['yaw'],k['pitch']); fo=float(k['dist']); ap=float(lerp(.10,np.clip(4.0/k['dist'],.13,.34),vis))
    fb=dof(fb,zb,fl,fo,ap*.55); d=Dots(); field(d,t,vis)
    if d.a:
        A=np.concatenate(d.a).copy(); A[:,1]=-A[:,1]; A[:,7]*=.5; m=np.zeros_like(fb); draw(m,cam(A,R,k['at'],k['dist']),pack(fl,fo,ap,h_*k['cy'],'dark',(40,80),{**LK,'L':KEY})); q=cv2.resize(m,(w_//2,h_//2),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),2.2*SC); fb+=cv2.resize(q,(w_,h_))*((1-cov)*.20)[...,None]   # the table mirrors them, faintly
    pagebeads(d,t,p_shr(t)); countrybeads(d,t); trialbeads(d,t)
    fb=shoot(d,fb=fb,focus=fo,ap=ap,ground=dict(y=0,shadow=.74,contact=.6,tint=(.06,.08,.19)),fog=(40,80),L=KEY,**k)
    im=travel(grade(fb,f,bloom=.75),k,campath(t+1/FPS)[0]); labs=[]
    def L(wp,text,a,dx=0,dy=0,dot=None,size=38):
        a=float(a)
        if a>.01:
            x,y=proj(wp,**k); x+=dx; y+=dy; w=font('SemiBold',size).getlength(text)/SC+(40 if dot is not None else 0); x=float(np.clip(x,70,1000-w)); a*=float(ss(650,720,y)); y=min(y,1600)
            labs.append(lambda im,x=x,y=y,a=a: note(im,x,y,text,a,dot,size=size))
    XL=FX-NC*PIT/2-.05; off=lambda i,o=.5:(1-ss(at(i,o-.5),at(i,o),t))
    L((XL,0,F_ALL[-1,2]-.75),"One dot is a billion dollars",ss(at(3,2.4),at(3,3.0),t)*off(4,.4),dot=(.8,.82,.86))
    for g,(tx,t0) in enumerate([("Interest on the debt: 53",at(6,5.6)),("Transfers to the provinces: 105",at(6,7.9)),("Benefits already promised: 134",at(6,10.2)),("Pollution pricing returned, and other: 17",at(6,12.4))]):
        L((XL,0,GZ[g]+.42),tx,ss(t0,t0+.5,t)*off(8,1.0),size=34)
    L((XL,0,GZ[4]+.5),"What departments spend: 238",ss(at(8,1.8),at(8,2.4),t)*off(9,.8))
    L((CX[0]-PC,0,ZB-.62),"Ten areas, drawn equal to show the rule",ss(at(9,1.9),at(9,2.5),t)*off(11,.4),size=34)
    L((CX[0]-PC,0,ZLINE+.1),"80 percent of last year",ss(at(9,3.0),at(9,3.6),t)*off(10,.6)+ss(at(25,.6),at(25,1.2),t)*off(26,.4),dy=-10,size=34)
    L((CX[0]-PC,0,ZB+13*PC+.25),"The other 20 percent: about 47.5",ss(at(10,1.9),at(10,2.5),t)*off(11,.4),dot=(.30,.46,1.))
    L((F_PILE[_dj,0].min()-.1,0,PZ-.208*3-.5),"Wherever taxpayers send it",ss(at(11,1.6),at(11,2.2),t)*off(12,.3),dot=(.30,.46,1.))
    pg=p_shr(t); L(onpage(pg,84,1262,0),"One dot is ten dollars. 87 dots, about 870 dollars",ss(at(15,.8),at(15,1.4),t)*off(16,.5),dot=(.30,.46,1.),size=34)
    L((XL,0,GZ[4]+.62),"Parliament decides: 499 of 547",ss(at(26,2.2),at(26,2.8),t)*(1-ss(TOT-4.1,TOT-3.6,t)),dot=(.8,.82,.86))
    L((F_PILE[_dj,0].min()-.1,0,PZ-.208*3-.5),"Taxpayers direct: 48",ss(at(26,2.6),at(26,3.2),t)*(1-ss(TOT-4.1,TOT-3.6,t)),dot=(.30,.46,1.),dy=40)
    return im,labs
def chrome(im,t):
    ink=(1,1,1); y=212; w=font('Black',58).getlength("c")/SC
    glyph(im,84,y,"c",'Black',58,ink,.96); disc(im,84+w+10,y-7.5,7.5,ink,.96); glyph(im,84+w+34,y-1,"canopticon",'SemiBold',30,ink,.62)
    n=len(U); cur=max([i for i in range(n) if t>=T0[i]] or [0])
    for i in range(n):
        x=996-(n-1-i)*21; g=float(ss(T0[i],T0[i]+.35,t))
        if i<cur or (i==cur and t>=T0[i+1]): disc(im,x,y-14,4.2,ink,.85)
        elif i==cur: disc(im,x,y-14,4.2,ink,.30); disc(im,x,y-14,4.2+2.2*g,lerp(np.array(ink),np.array(CO),g),.3+.7*g)
        else: disc(im,x,y-14,4.2,ink,.30)
def frame(n):
    t=n/FPS; im,labs=world(t,n); im=np.ascontiguousarray(np.clip(im,0,1),np.float32)
    for l in labs: l(im)
    chrome(im,t)
    for i,(text,e,_) in enumerate(U):
        if T0[i]<=t<T0[i+1]: say2(im,t-T0[i],text,T0[i+1]-T0[i]-.12,e=='e')
    return im
if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='times': print(TOT,[round(x,1) for x in T0])
    elif mode=='stills':
        ts=[float(x) for x in sys.argv[3].split(',')]; S_=[]
        for i,t in enumerate(ts):
            im=(frame(int(round(t*FPS)))[...,::-1]*255+.5).astype(np.uint8); cv2.imwrite(f'{sys.argv[2]}_{i:02d}.png',im); S_.append(cv2.resize(im,(360,640),interpolation=cv2.INTER_AREA))
        c=int(sys.argv[4]) if len(sys.argv)>4 else 5; S_+=[S_[0]*0]*((-len(S_))%c); cv2.imwrite(sys.argv[2]+'.jpg',np.vstack([np.hstack(S_[j:j+c]) for j in range(0,len(S_),c)]),[1,90])
    elif mode=='range':                     # frames a to b into one file
        a,b=int(sys.argv[3]),int(sys.argv[4]); tmp=f'{sys.argv[2]}.part.mp4'; w=writer(tmp)
        for f in range(a,b):
            w.stdin.write((frame(f)*255+.5).astype(np.uint8).tobytes())
            if f%30==0: print(f,flush=True)
        w.stdin.close()
        if w.wait()==0: os.rename(tmp,f'{sys.argv[2]}.mp4')
    else:
        k,n=int(sys.argv[3]),int(sys.argv[4]); N=int(round(TOT*FPS)); a,b=N*k//n,N*(k+1)//n; tmp=f'{sys.argv[2]}_{k}.part.mp4'; w=writer(tmp)
        for f in range(a,b):
            w.stdin.write((frame(f)*255+.5).astype(np.uint8).tobytes())
            if f%30==0: print(k,f,flush=True)
        w.stdin.close()
        if w.wait()==0: os.rename(tmp,f'{sys.argv[2]}_{k}.mp4')
