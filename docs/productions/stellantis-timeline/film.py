import cv2,json,math,sys,numpy as np,cairocffi as cairo,subprocess
from functools import lru_cache
cv2.setNumThreads(1)
D='/tmp/line/full/'; W,H=1080,1920; P=6.; FPS=30
# ---- the camera
C=np.array([3.1,-13.5,9.]); A=np.array([.35,16,1.9]); f_=38/24*W
zc=(A-C)/np.linalg.norm(A-C); xc=np.cross(zc,[0,0,1]); xc/=np.linalg.norm(xc); yc=np.cross(xc,zc)
def pj(x,y,z):
    d=np.array([x,y,z],float)-C; k=max(.05,d@zc); return W/2+f_*(d@xc)/k, H/2-f_*(d@yc)/k
def dep(y): return max(.1,(np.array([0,y,.5])-C)@zc)
def Hq(src,dst): return cv2.getPerspectiveTransform(np.float32(src),np.float32(dst))
# ---- pieces
BL=cv2.imread(D+'BL.png').astype(np.float32); BD=cv2.imread(D+'BD.png').astype(np.float32)
class Set:
    def __init__(s,tag,bg,lim=None):
        s.m=[]; s.tag=tag
        for i,(y,b) in sorted(json.load(open(D+tag+'.json')).items(),key=lambda q:q[1][0]):
            S=cv2.imread(f'{D}{tag}_{i}.png'); a=cv2.imread(f'{D}{tag}_{i}m.png',0)
            x0,y0,w,h=b; h,w=min(h,S.shape[0]),min(w,S.shape[1]); S=S[:h,:w].astype(np.float32); a=a[:h,:w].astype(np.float32)[...,None]/255
            q=S-(1-a)*bg[y0:y0+h,x0:x0+w]
            fe=np.ones((h,w),np.float32); n=max(2,int(min(h,w)*.05)); r=np.linspace(0,1,n+1)[1:]
            r=r.astype(np.float32)
            if x0>0: fe[:,:n]*=r
            if x0+w<W: fe[:,-n:]*=r[::-1]
            if y0>0: fe[:n]*=r[:,None]
            if y0+h<H: fe[-n:]*=r[::-1,None]
            a_=a[...,0]*fe; q=q*np.where(a>0.02,np.maximum(fe[...,None],0),fe[...,None])
            s.m.append((y,x0,y0,np.dstack([q,a_]).astype(np.float32)))
        s.ys=[m[0] for m in s.m]
    def draw(s,dst,y,quad,gain=1.,rise=1.,q1=None):
        if y<s.ys[0] or y>s.ys[-1]: return
        j=int(np.searchsorted(s.ys,y)); j=min(max(j,1),len(s.ys)-1); a,b=s.m[j-1],s.m[j]; t=(y-a[0])/(b[0]-a[0])
        q1=quad(y) if q1 is None else q1; parts=[]
        for (yy,x0,y0,im),wt in ((a,1-t),(b,t)):
            if wt<.02: continue
            h,w=im.shape[:2]; M=Hq(quad(yy),q1)@np.array([[1,0,x0],[0,1,y0],[0,0,1.]])
            if rise<1:
                by=q1[0][1]; M=np.array([[1,0,0],[0,rise,by*(1-rise)],[0,0,1]])@M
            c=cv2.perspectiveTransform(np.float32([[[0,0],[w,0],[0,h],[w,h]]]),M)[0]
            parts.append((im,M,wt,c))
        if not parts: return
        c=np.vstack([q[3] for q in parts]); X0,Y0=np.maximum(np.floor(c.min(0)).astype(int),0); X1,Y1=np.ceil(c.max(0)).astype(int); X1,Y1=min(W,X1),min(H,Y1)
        if X1-X0<2 or Y1-Y0<2: return
        acc=0; tot=sum(q[2] for q in parts); T=np.array([[1,0,-X0],[0,1,-Y0],[0,0,1.]])
        for im,M,wt,_ in parts: acc=acc+cv2.warpPerspective(im,T@M,(int(X1-X0),int(Y1-Y0)),flags=cv2.INTER_LINEAR)*(wt/tot)
        R=dst[Y0:Y1,X0:X1]; al=acc[...,3:]; R*=1-al; R+=acc[...,:3]*gain; np.maximum(R,0,out=R)
fl=lambda z:(lambda y:[pj(-1.1,y-2.4,z),pj(1.1,y-2.4,z),pj(1.1,y+2.4,z),pj(-1.1,y+2.4,z)])
def fquad(z):
    def g(y):
        lo=y-2.4
        if dep(lo)<2.5: lo=y  # keep corners in front of the lens
        return [pj(-1.1,lo,z),pj(1.1,lo,z),pj(1.1,y+2.4,z),pj(-1.1,y+2.4,z)]
    return g
SX=.75
def slabq(h,d=0): return lambda y:[pj(-4.55+d,y-.85,0),pj(-2.85+d,y-.85,0),pj(-2.85+d,y-.85,h),pj(-4.55+d,y-.85,h)]
# ---- time
MN=['January','February','March','April','May','June','July','August','September','October','November','December']
def month(i): m=4+i; return MN[m%12],2022+m//12
LINES=[ # words, month at the end of them (month + .6 = that month standing in front of us)
("In May 2022, Ottawa offered Stellantis up to $529 million to rebuild its car plants in Windsor and Brampton.",2.6),
("A year later, the deal got a condition.",14.4),
("If Brampton closes before 2036, Stellantis is in default, unless the plant can't pay its way for reasons beyond its control.",17.2),
("In December 2023, Brampton built its last car.",19.75),
("That was the plan. The old models were finished, and the plant was being refitted for a new Jeep.",30.5),
("Then in February 2025, with Donald Trump threatening tariffs on Canada, Stellantis stopped the work. It called that temporary.",34.0),
("By that March, Ottawa had paid $222 million for the two plants.",35.6),
("In April, the tariffs on cars arrived.",36.3),
("By October, Stellantis had given the Jeep to a plant in Illinois.",42.2),
("Ottawa said that broke the deal. Stellantis blamed the tariffs.",45.0),
("In November 2026, Stellantis agreed to sell the plant to a company that makes armoured trucks.",54.8),
("Its filing for American investors didn't mention tariffs. It said the sale would help bring its North American plants to 80 percent of capacity.",55.1),
("Stellantis offered to return $24 million. The industry minister said $831 million was on the table.",55.4),
("On December 11, the sale was cancelled. Stellantis keeps the plant, and Ottawa and Ontario will pay it up to $159 million a year for three years.",62.6),
("For the first eighteen months, it doesn't have to make anything there.",74.6),
("It has been three years since Brampton built a car.",19.75)]
T=[];t=.5;K=[(0,.6)]
for s,m in LINES:
    d=len(s.replace('$','a ').replace('2022','a b c').split())/2.5+.75
    if s.startswith('It has'): d=5.4
    T.append((t,t+d)); t+=d; K.append((t,m))
K.append((t+3.6,.6)); END=K[-1][0]; N=int(END*FPS)
kt=np.array([k[0] for k in K]); kv=np.array([k[1] for k in K])
dl=np.diff(kv)/np.diff(kt); sl=np.zeros(len(kt))
for i in range(1,len(kt)-1):
    if dl[i-1]*dl[i]>0: sl[i]=2/(1/dl[i-1]+1/dl[i])
def now(t):
    t=min(max(t,0),END-1e-6); i=int(np.searchsorted(kt,t,side='right')-1); h=kt[i+1]-kt[i]; u=(t-kt[i])/h
    return kv[i]*(1+2*u)*(1-u)**2+h*sl[i]*u*(1-u)**2+kv[i+1]*u*u*(3-2*u)+h*sl[i+1]*u*u*(u-1)
sm=lambda a,b,x:(lambda u:u*u*(3-2*u))(min(1,max(0,(x-a)/(b-a))))
REW=T[15][0]
CAPS=[]
for (a_,b_),(s_,_) in zip(T,LINES):
    if len(s_)<=112 and 'plan. The' not in s_: CAPS.append((a_,b_,s_)); continue
    pp=[p if p.endswith('.') else p+'.' for p in s_.split('. ')]; tw=sum(len(p) for p in pp); q=a_
    for p in pp: CAPS.append((q,q+(b_-a_)*len(p)/tw,p)); q=CAPS[-1][1]

# ---- cairo helpers
def surf(w,h): a=np.zeros((h,w,4),np.uint8); s=cairo.ImageSurface.create_for_data(memoryview(a.reshape(-1)),cairo.FORMAT_ARGB32,w,h); return a,s,cairo.Context(s)
def put(c,x,y,s,sz,col,face='Geist SemiBold',w=0,al='l'):
    c.select_font_face(face,cairo.FONT_SLANT_NORMAL,w); c.set_font_size(sz); e=c.text_extents(s)[4]; x-= {'l':0,'c':e/2,'r':e}[al]; c.set_source_rgba(*col); c.move_to(x,y); c.show_text(s); return e
@lru_cache(None)
def lab(i):
    a,s,c=surf(520,190); m,y=month(i); put(c,6,80,m,86,(1,1,1,1),'Geist',1); put(c,6,164,str(y),70,(1,1,1,1)); s.flush(); return a[...,3].astype(np.float32)/255
def warpin(dst,tex,quad,col,op,blur):
    h,w=tex.shape[:2]; M=Hq([(0,0),(w,0),(w,h),(0,h)],quad); q=np.float32(quad); pad=int(3*blur+3)
    X0,Y0=np.maximum(np.floor(q.min(0)).astype(int)-pad,0); X1,Y1=np.ceil(q.max(0)).astype(int)+pad; X1,Y1=min(W,X1),min(H,Y1)
    if X1-X0<4 or Y1-Y0<4: return
    a=cv2.warpPerspective(tex,np.array([[1,0,-X0],[0,1,-Y0],[0,0,1.]])@M,(int(X1-X0),int(Y1-Y0)),flags=cv2.INTER_AREA if h>60*4 else cv2.INTER_LINEAR)
    if blur>.4: a=cv2.GaussianBlur(a,(0,0),blur)
    R=dst[Y0:Y1,X0:X1]
    if a.ndim==2: a=a[...,None]*op; R*=1-a; R+=a*np.float32(col)
    else: al=a[...,3:]*op; R*=1-al; R+=a[...,:3]*op
def label(dst,i,y,b,lit):
    if y<-4.6 or y>66: return
    w=520/86*.66*.72; h=190/86*.66*.72*1.32; k=1.0
    w,h=3.05,1.50
    q=[pj(1.95,y+.65,.012),pj(1.95+w,y+.65,.012),pj(1.95+w,y+.65-h,.012),pj(1.95,y+.65-h,.012)]
    if dep(y+.65-h)<3: return
    d=dep(y); bl=abs(1/d-1/dep(P*.9))*f_*.42*.0119*1.0*10
    warpin(dst,lab(i),q,(235,226,214) if b else (190,178,162),(.95 if b else .55)*(1 if y<40 else max(0,1-(y-40)/26)),min(bl,4))
# tariff gate
def gate_tex():
    a,s,c=surf(760,900)
    for lw,al in ((60,.05),(40,.10),(24,.22),(13,.98)):
        c.set_line_width(lw); c.set_source_rgba(1,.36,.25,al); c.move_to(40,900); c.line_to(40,250); c.line_to(720,250); c.line_to(720,900); c.stroke()
    put(c,380,120,'25% US tariff',104,(1,1,1,1),'Geist',1,'c'); put(c,380,196,'on imported cars',68,(1,.80,.74,1),al='c'); s.flush(); return a.astype(np.float32)/np.float32([1,1,1,255])
GATE=gate_tex()
def gate(dst,y):
    if y<-1 or y>120: return
    op=sm(-1,3.5,y); z=3.7*900/650
    warpin(dst,GATE,[pj(-1.85,y,z),pj(1.75,y,z),pj(1.75,y,0),pj(-1.85,y,0)],0,op*(1-.75*sm(30,80,y)),0)
SL=[('s19',18.6,10.95,'$19 million','paid by March 2023'),('s105',104.6,22.95,'$105 million','paid by March 2024'),('s222',222.4,34.0,'$222 million','paid by March 2025'),('s159',159,57.5,'Up to $159 million','for 2027'),('s159',159,69.5,'Up to $159 million','for 2028')]
def world(t,n,sets,txt):
    """everything in the hall at time t with month n in front of us"""
    # the lights: on for cars and the refit, out from February 2025
    oy=lambda i:(n-i)*P
    sweep=1-sm(33.55,34.35,n)
    rows=np.arange(H,dtype=np.float32)
    if sweep>=.999: im=BL.copy(); L=lambda y:1.
    elif sweep<=.001: im=BD.copy(); L=lambda y:0.
    else:
        L=lambda y:float(sm(0,1,(sweep*1.6-.3)+ (y/90)*.6)) if sweep<1 else 1.
        ms=np.array([L(k) for k in (0,8,20,40,80,160)],np.float32); py=[pj(0,k,0)[1] for k in (0,8,20,40,80,160)]
        m=np.interp(rows,py[::-1],ms[::-1]).astype(np.float32)
        top=[pj(3.4,k,10.3)[1] for k in (0,8,20,40,80,160)]; m2=np.interp(rows,top,ms).astype(np.float32); hz=pj(0,190,0)[1]; m=np.where(rows<hz,m2,m)[:,None,None]
        im=BL*m+BD*(1-m)
    lo=int(math.floor(n-190/P)); hi=int(math.ceil(n+1.2)); last=19
    ev=[]
    for i in range(hi,lo-1,-1): ev.append((oy(i),'c',i))
    for q in SL: ev.append((oy(q[2]),'s',q))
    ev.append((oy(35)-2.0,'g',0))
    for i in range(max(lo,int(n)-12),hi+1): label(im,i,oy(i),i in (int(n),19),1)
    slt=[]
    for y,k,o in sorted(ev,key=lambda q:-q[0]):
        if y>189: continue
        if k=='c':
            if y<-6.95: continue
            l=L(y)
            if o<=last: sets['cars'].draw(im,y,fquad(.95),.45+.55*l)
            else:
                if l>.98: sets['carL'].draw(im,y,fquad(.35))
                elif l<.02: sets['carD'].draw(im,y,fquad(.35))
                else:
                    sets['carD'].draw(im,y,fquad(.35))
                    x0=im.copy() if y<40 else None
                    sets['carL'].draw(im,y,fquad(.35))
                    if x0 is not None: im=im*l+x0*(1-l)
        elif k=='s' and 1.2<y<180:
            h=o[1]*.03; r=sm(1.4,5.6,y); sets[o[0]].draw(im,y,slabq(h),1.,max(.02,r),slabq(h,SX)(y))
            if y<46: slt.append((y,h*r,o,sm(3,6,y)*(1-sm(32,45,y))))
        elif k=='g': gate(im,y)
    return im,slt
JS=json.load(open(D+'jeep.json')); JI=[(JS[k][0],JS[k][1],cv2.imread(f'{D}jeep_{k}.png').astype(np.float32)) for k in sorted(JS,key=int)]
tO=T[8][0]+2.3
def jeep(im,t):
    """the Jeep planned for Brampton: drawn in light, never built there"""
    if not (T[4][0]+2.4<t<T[8][1]+2.4): return None
    op=sm(T[4][0]+2.4,T[4][0]+3.6,t)
    ts=T[5][0]+4.6
    if t>ts: 
        u=t-ts; fk=1 if u>1.1 else (.25+.75*(math.sin(u*41)>-.2)); op*=(1-.5*sm(0,1.1,u))*fk
    if t>tO-.6: op=max(op,.5+.5*sm(tO-.6,tO,t))
    x=13*sm(tO,tO+3.6,t)**1.25
    if x>9.5: op*=1-sm(9.5,12,x)
    j=max(1,min(len(JI)-1,int(np.searchsorted([q[0] for q in JI],x)))); a,b=JI[j-1],JI[j]; k=min(1,max(0,(x-a[0])/(b[0]-a[0]))); best=a if k<.5 else b
    p0=pj(best[0],4.6,1.2); p1=pj(x,4.6,1.2); dx,dy=p1[0]-p0[0],p1[1]-p0[1]
    x0,y0,_,_=best[1]; g=best[2]; M=np.float32([[1,0,x0+dx],[0,1,y0+dy]]); X0=max(0,int(x0+dx)-2);X1=min(W,int(x0+dx)+g.shape[1]+3);Y0=max(0,int(y0+dy)-2);Y1=min(H,int(y0+dy)+g.shape[0]+3)
    if X1-X0<3: return None
    M[0,2]-=X0; M[1,2]-=Y0; G=cv2.warpAffine(g,M,(X1-X0,Y1-Y0)); R=im[Y0:Y1,X0:X1]; al=np.minimum(1,G.max(2,keepdims=True)/90)*.55*op; R*=1-al; R+=G*op
    e=pj(x-1.1,2.2,2.75); return x,op,pj(x,4.6,2.9)
CL=T[12]; cl0=CL[0]+2.6; cl1=T[13][0]+.5
VID=None
def clip(im,t):
    global VID
    if not cl0<t<cl1: return
    if VID is None:
        cp=cv2.VideoCapture('/tmp/line/joly.mp4'); cp.set(cv2.CAP_PROP_POS_MSEC,VT*1000); VID=[]; fp=cp.get(cv2.CAP_PROP_FPS)
        for _ in range(int((cl1-cl0+.3)*fp)):
            ok,q=cp.read()
            if not ok: break
            VID.append(q)
        VID=(fp,VID)
    q=VID[1][min(len(VID[1])-1,int((t-cl0)*VID[0]))].astype(np.float32); op=sm(cl0,cl0+.35,t)*(1-sm(cl1-.4,cl1,t))
    sw,sh=8.6,8.6*9/16; cx,cy,cz=.55,13.,5.0; q4=[pj(cx-sw/2,cy,cz+sh/2),pj(cx+sw/2,cy+.5,cz+sh/2),pj(cx+sw/2,cy+.5,cz-sh/2),pj(cx-sw/2,cy,cz-sh/2)]
    tx=np.dstack([q,np.ones(q.shape[:2],np.float32)]); tx[:3]*=.3
    # its light on the floor
    g=np.zeros((H//8,W//8),np.float32); e=pj(.5,10,0); cv2.ellipse(g,(int(e[0]/8),int(e[1]/8)),(48,20),0,0,360,1,-1); g=cv2.resize(cv2.GaussianBlur(g,(0,0),12),(W,H))[...,None]; im+=g*np.float32((60,46,34))*op
    warpin(im,tx,q4,0,op,0); return q4,op
VT=62.0
_y=np.arange(H)/H; SH=(np.clip(.12+np.clip((_y-.222)/.08,0,1),0,1)*np.clip(1-(np.clip(_y-.8,0,1)/.2)**2*.35,0,1)).astype(np.float32)[:,None,None]
_m=np.zeros((H//8,W//8),np.uint8); cv2.ellipse(_m,(int(W*.62/8),int(H*.315/8)),(46,20),0,0,360,255,-1); _m=cv2.resize(cv2.GaussianBlur(_m,(0,0),14),(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)[...,None]; HZ=_m*np.float32([.17,.125,.09])
NZ=[np.random.default_rng(k).normal(0,1.9,(H,W,1)).astype(np.float32) for k in range(5)]
def wrap(c,s,mx):
    L=['']
    for w in s.split():
        q=(L[-1]+' '+w).strip()
        if c.text_extents(q)[4]>mx: L.append(w)
        else: L[-1]=q
    return L
def frame(k,sets):
    t=k/FPS; n0=now(t); v=abs(now(t+.5/FPS)-now(t-.5/FPS)); ns=int(min(44,max(1,round(v/.011))))
    im=0; sl=None
    for j in range(ns):
        a,s_=world(t,now(t+(j-(ns-1)/2)/ns*.8/FPS) if ns>1 else n0,sets,0); im=im+a/ns
        if j==ns//2: sl=s_
    jp=jeep(im,t); cp=clip(im,t)
    np.clip(im,0,255,out=im)
    s=cv2.resize(im,(W//4,H//4),interpolation=cv2.INTER_AREA); hi=np.maximum(s-178,0); b=cv2.GaussianBlur(hi,(0,0),5)*.7+cv2.resize(cv2.GaussianBlur(cv2.resize(hi,(W//16,H//16),interpolation=cv2.INTER_AREA),(0,0),6.5),(W//4,H//4),interpolation=cv2.INTER_CUBIC)*.75
    im+=cv2.resize(b,(W,H),interpolation=cv2.INTER_CUBIC); im+=HZ; im*=SH; im+=NZ[k%5]
    a=np.empty((H,W,4),np.uint8); a[...,:3]=np.clip(im,0,255); a[...,3]=255
    sf=cairo.ImageSurface.create_for_data(memoryview(a.reshape(-1)),cairo.FORMAT_RGB24,W,H); c=cairo.Context(sf)
    fast=1-sm(.09,.2,v)
    for y,h,o,op in sl:
        op*=fast
        if op<.02: continue
        x,yy=pj(-3.7+SX,y-.85,h); sc=f_/dep(y); z1=max(26,.80*sc); z2=max(20,.40*sc); e=max(0,1-1); 
        c.select_font_face('Geist',0,1); c.set_font_size(z1); w1=c.text_extents(o[3])[4]; x=max(x,w1/2+40)
        put(c,x,yy-.16*sc-4-z2*1.12,o[3],z1,(.72,.84,1,op),'Geist',1,'c'); put(c,x,yy-.16*sc-4,o[4],z2,(1,1,1,op*.9),al='c')
    if jp and jp[1]>.05:
        x,op,(px,py)=jp; s_='The new Jeep, planned' if t<tO else 'To Belvidere, Illinois'; p_x=px; px=min(max(px,250),W-250); 
        la=min(1,op*1.3) if t>=tO else op*(1-sm(T[5][0]+1,T[5][0]+1.6,t)); put(c,px,py-26,s_,38,(.72,.86,1,la),al='c') if t>=tO else put(c,p_x+128,py+62,s_,38,(.92,.96,1,la))
    if cp: 
        q4,op=cp; put(c,q4[3][0],q4[3][1]+44,'Mélanie Joly, House of Commons, 8 December 2026',27,(.8,.86,.95,op),'Geist Medium')
    for t0,t1,s_ in CAPS:
        if t0-.05<t<t1+.02:
            op=sm(t0-.05,t0+.22,t)*(1-sm(t1-.22,t1,t)); c.select_font_face('Geist SemiBold',0,0); c.set_font_size(50); yy=160
            for l in wrap(c,s_,940): put(c,70,yy,l,50,(1,1,1,op)); yy+=66
            break
    nm=int(n0)-19
    if T[4][1]-1.2<t<T[13][0]+3 and nm>0:
        op=sm(T[4][1]-1.2,T[4][1]-.6,t)*(1-sm(T[13][0]+2.4,T[13][0]+3,t)); q=str(min(nm,36)); w_=put(c,70,436,q,74,(.52,.72,1,op),'Geist',1); put(c,70+w_+18,436,'months without a car',38,(.70,.80,.95,op),'Geist Medium')
    sf.flush(); return a[...,:3]
def load(): return {'cars':Set('cars',BL),'carL':Set('carL',BL),'carD':Set('carD',BD),**{k:Set(k,BD) for k in ('s19','s105','s222','s159')}}
if __name__=='__main__':
    if sys.argv[1]=='times':
        for (a,b),(s,m) in zip(T,LINES): print(f'{a:6.1f} {b:6.1f} {m:5.1f} {s}')
        print(END,N); sys.exit()
    S=load()
    if sys.argv[1]=='still':
        import time
        for q in sys.argv[2].split(','):
            t0=time.time(); cv2.imwrite(f'/tmp/line/st_{q}.jpg',frame(int(float(q)*FPS),S),[1,90]); print(q,round(time.time()-t0,2),flush=True)
    else:
        a,b=int(sys.argv[2]),int(sys.argv[3]); o=sys.argv[4]
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',o+'.tmp.mp4'],stdin=subprocess.PIPE)
        for k in range(a,min(b,N)):
            p.stdin.write(frame(k,S).tobytes())
            if k%100==0: print(k,flush=True)
        p.stdin.close(); assert p.wait()==0
        import os; os.replace(o+'.tmp.mp4',o+'.mp4'); print('OK')
