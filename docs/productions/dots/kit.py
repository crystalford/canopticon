"""Canopticon dots: one material, many shots. Camera space is x right, y up, z forward."""
import ctypes,numpy as np,cv2,subprocess,sys,os,re
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1)
W,H,FPS=1080,1920,30
SC=float(os.environ.get('SC','1')); w_,h_=int(W*SC)//2*2,int(H*SC)//2*2
HERE=os.path.dirname(os.path.abspath(__file__)); lib=ctypes.CDLL(HERE+'/dots.so'); FP=ctypes.POINTER(ctypes.c_float); fp=lambda a:np.ascontiguousarray(a,np.float32)
ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
ease=lambda x:1-(1-np.clip(x,0,1))**3.2
lerp=lambda a,b,t:a+(b-a)*t
COB=np.array([.055,.15,1.]); WHT=np.array([.80,.83,.88]); INK=np.array([.012,.014,.02]); HOT=np.array([1.,.035,.085]); COF=np.array([.022,.0105,.0065]); CRM=np.array([.78,.75,.70])
def rot(yaw,pitch):
    a,b=np.radians(yaw),np.radians(pitch); Y=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); P=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]]); return P@Y
class Dots:
    def __init__(s): s.a=[]
    def add(s,P,r,col=WHT,emit=0,gloss=.55,alpha=1,sss=.0,rough=.0):
        P=np.atleast_2d(P); n=len(P); o=np.zeros((n,12),np.float32); o[:,:3]=P; o[:,3]=r; o[:,4:7]=col; o[:,7]=emit; o[:,8]=gloss; o[:,9]=alpha; o[:,10]=sss; o[:,11]=rough; s.a.append(o); return s
def norm(v): v=np.array(v,float); return v/np.linalg.norm(v)
_bg={}
def backdrop(kind):
    if kind in _bg: return _bg[kind].copy()
    y,x=np.mgrid[0:h_,0:w_].astype(np.float32); y/=h_; x/=w_
    if kind=='dark':
        g=np.exp(-(((x-.24)/.50)**2+((y-.36)/.30)**2)); g2=np.exp(-(((x-1.0)/.42)**2+((y-.78)/.26)**2)); g3=np.exp(-(((x-.5)/.9)**2+((y-1.05)/.22)**2))
        b=np.array([.0016,.0021,.0040])+g[...,None]*np.array([.0065,.0125,.036])+g2[...,None]*np.array([.0035,.0045,.019])+g3[...,None]*np.array([.0012,.002,.007])
    elif kind=='hot':
        g=np.exp(-(((x-.5)/.62)**2+((y-1.04)/.46)**2)); g2=np.exp(-(((x-.2)/.5)**2+((y-.3)/.3)**2)); b=np.array([.0022,.0020,.0036])+g[...,None]*np.array([.075,.005,.016])+g2[...,None]*np.array([.010,.002,.008])
    else:
        g=np.exp(-(((x-.32)/.62)**2+((y-.40)/.42)**2)); b=np.array([.56,.62,.78])+g[...,None]*np.array([.36,.33,.23])
    _bg[kind]=b.astype(np.float32); return _bg[kind].copy()
LK=dict(L=(-.55,.72,-.55),Rm=(.72,.32,.62),T=(.12,.96,.28),kc=(.92,.90,.86),rc=(.26,.58,2.4),su=(.42,.66,1.7),sd=(.14,.18,.50),amb=.21,sig=.36,top=.55,soft=.75,st=(1.0,.80,.66),bounce=.17)
def pack(f,zf,ap,cy,bg,fog,k,gnd=None):
    P=np.zeros(64,np.float32); P[0:7]=[f,zf,ap,k['amb'],fog[0],fog[1],cy]; P[7:10]=[.003,.004,.008] if bg!='light' else [.72,.77,.88]
    P[10:13]=norm(k['L']); P[13:16]=norm(k['Rm']); P[16:19]=k['kc']; P[19:22]=k['rc']; P[22:25]=k['su']; P[25:28]=k['sd']; P[28]=k['sig']; P[38:41]=norm(k['T']); P[41]=k['top']; P[42]=k['soft']; P[43:46]=k['st']; P[51]=k['bounce']
    if gnd is not None: P[29]=1; P[30:33]=gnd['p']; P[33:36]=gnd['n']; P[36]=gnd.get('shadow',.6); P[37]=gnd.get('contact',.5); P[46:49]=gnd.get('tint',(.10,.14,.30)); P[49:51]=gnd.get('fade',(1e4,1e5))
    return P
def cam(B,R,at,dist,roll=0):
    B=B.copy(); B[:,:3]=(B[:,:3]-np.array(at))@R.T; B[:,2]+=dist
    if roll: c,q=np.cos(np.radians(roll)),np.sin(np.radians(roll)); x,y=B[:,0].copy(),B[:,1].copy(); B[:,0]=c*x-q*y; B[:,1]=q*x+c*y
    return fp(B)
def draw(fb,B,P,zb=None): lib.render(fb.ctypes.data_as(FP),zb.ctypes.data_as(FP) if zb is not None else None,w_,h_,B.ctypes.data_as(FP),len(B),P.ctypes.data_as(FP))
def shoot(d,yaw=0,pitch=0,dist=10,at=(0,0,0),fov=30,focus=None,ap=0.,cy=.52,bg='dark',fog=(1e4,1e5),roll=0,floor=None,mix=None,ground=None,refl=.16,fb=None,**lk):
    """d: Dots in world space. floor: height of a dark glossy floor that mirrors the scene. ground: dict(y=, shadow=, contact=, tint=) catches shadows."""
    if fb is None:
        fb=backdrop(bg)
        if mix is not None: fb=lerp(fb,backdrop(mix[0]),np.float32(mix[1]))
    A=np.concatenate(d.a) if d.a else np.zeros((0,12),np.float32); R=rot(yaw,pitch); k={**LK,**lk}
    f=h_/2/np.tan(np.radians(fov/2)); zf=dist if focus is None else focus; g=None
    if ground is not None: g=dict(ground); g['p']=(np.array([0,ground['y'],0.])-np.array(at))@R.T+np.array([0,0,dist]); g['n']=np.array([0,1.,0])@R.T
    P=pack(f,zf,ap,h_*cy,bg,fog,k,g)
    if len(A):
        if floor is not None:
            M=A.copy(); M[:,1]=2*floor-M[:,1]; m0=fb.copy(); draw(fb,cam(M,R,at,dist,roll),pack(f,zf,ap,h_*cy,bg,fog,k)); q=cv2.resize(fb-m0,(w_//4,h_//4),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),5*SC); fb=m0+cv2.resize(q,(w_,h_))*refl
        draw(fb,cam(A,R,at,dist,roll),P)
    return fb
# ---- the cup: a solid scene, the dots laid over it
cupl=ctypes.CDLL(HERE+'/cup.so')
CUP=dict(cer=(.50,.51,.54),cofa=(.0075,.0032,.0018),cofb=(.30,.185,.105),tab=(.012,.015,.028),sau=(.40,.41,.44),KI=7.5,TI=1.7,RI=5.,sky=.045)
def dof(fb,zb,f,zf,ap):
    c=np.minimum(ap*np.abs(1/np.minimum(zb,zf*3)-1/zf)*f,60*SC).astype(np.float32)*.5; c=cv2.GaussianBlur(c,(0,0),2*SC)
    b1=cv2.GaussianBlur(fb,(0,0),2.4*SC); h=cv2.resize(fb,(w_//2,h_//2),interpolation=cv2.INTER_AREA); b2=cv2.resize(cv2.GaussianBlur(h,(0,0),3.4*SC),(w_,h_)); q=cv2.resize(fb,(w_//4,h_//4),interpolation=cv2.INTER_AREA); b3=cv2.resize(cv2.GaussianBlur(q,(0,0),4.6*SC),(w_,h_))
    o=lerp(fb,b1,np.clip(c/(2.4*SC),0,1)[...,None]); o=lerp(o,b2,np.clip((c-2.4*SC)/(4.4*SC),0,1)[...,None]); return lerp(o,b3,np.clip((c-6.8*SC)/(11.6*SC),0,1)[...,None])
def steam(fb,T,k,a=1.,n=7,seed=5,H0=3.4,spread=1.3):
    """soft ribbons rising off the surface"""
    r=np.random.default_rng(seed); q=np.zeros((h_//4,w_//4),np.float32)
    for i in range(n):
        x0,z0=r.uniform(-spread,spread),r.uniform(-.9,.9); ph,ph2,sp,amp=r.uniform(0,6.3),r.uniform(0,6.3),r.uniform(.75,1.3),r.uniform(.22,.5); life=((T*.11*sp+r.uniform(0,1))%1)
        s=np.linspace(0,1,26); y=-.1+s*H0*(.55+.45*life+.2); x=x0+amp*np.sin(s*5.2+ph+T*.7*sp)*(.2+1.3*s)+.5*s*s*np.sin(ph2+T*.3); z=z0+.3*np.sin(s*3+ph2+T*.4)*s
        pts=np.array([proj((x[j],y[j],z[j]),**k) for j in range(26)])/4*SC; inten=np.sin(np.pi*np.clip(s*1.05,0,1))**1.3*(.35+.65*np.sin(np.pi*life))*(1-s*.55)
        for j in range(25): cv2.line(q,tuple(int(v*16) for v in pts[j]),tuple(int(v*16) for v in pts[j+1]),float(inten[j]),max(1,int((2+15*s[j])*SC)),cv2.LINE_AA,4)
    q=cv2.GaussianBlur(q,(0,0),5*SC)*.55+cv2.GaussianBlur(q,(0,0),13*SC)*.45; q=cv2.resize(q,(w_,h_)); fb+=q[...,None]*np.array([.10,.125,.19],np.float32)*a; return fb
def cupshot(front,T,yaw,pitch,dist,at,fov=30,focus=None,ap=1.,cy=.52,fall=0.,cloud=0.,swirl=0.,blobs=None,steam_a=1.,under=None,**lk):
    """the cup, then the dots over it; dots below the liquid are hidden, dots above it are mirrored in it"""
    fb=backdrop('dark'); R=rot(yaw,pitch); k={**LK,**lk}; f=h_/2/np.tan(np.radians(fov/2)); zf=dist if focus is None else focus
    C=np.zeros(64,np.float32); C[0:2]=[f,h_*cy]; C[2:5]=at; C[5:14]=R.ravel(); C[14]=dist; C[15:19]=[T,fall,cloud,swirl]
    C[19:22]=norm(k['L'])@R; C[22:25]=norm(k['Rm'])@R; C[25:28]=norm(k['T'])@R; C[28:31]=k['kc']; C[31:34]=k['rc']; o=34
    for n in ('cer','cofa','cofb','tab','sau'): C[o:o+3]=CUP[n]; o+=3
    C[49:53]=[CUP['KI'],CUP['TI'],CUP['RI'],CUP['sky']]
    zb=np.zeros((h_,w_),np.float32); idb=np.zeros((h_,w_),np.float32); B=fp(blobs if blobs is not None and len(blobs) else np.zeros((1,4))); nb=0 if blobs is None else len(blobs)
    cupl.cup(fb.ctypes.data_as(FP),zb.ctypes.data_as(FP),idb.ctypes.data_as(FP),w_,h_,C.ctypes.data_as(FP),B.ctypes.data_as(FP),nb)
    fb=dof(fb,zb,f,zf,ap); P=pack(f,zf,ap,h_*cy,'dark',(1e4,1e5),k)
    def lay(fb,d):
        A=np.concatenate(d.a) if d.a else np.zeros((0,12),np.float32)
        if not len(A): return fb
        M=A[A[:,1]>-.13].copy(); hh=M[:,1]+.13; M[:,1]=2*(-.13)-M[:,1]; M[:,4:7]*=np.exp(-hh*1.25)[:,None]; M[:,7]=0
        if len(M):
            m=np.zeros_like(fb); draw(m,cam(M,R,at,dist),P); m=cv2.GaussianBlur(m,(0,0),1.6*SC); fb+=m*wl[...,None]*.16
        draw(fb,cam(A,R,at,dist),P,zb); return fb
    wl=cv2.GaussianBlur((idb==2).astype(np.float32),(0,0),1.5*SC)
    if callable(front):      # moving dots are drawn at three moments while the shutter is open
        acc=np.zeros_like(fb)
        for dt in (-.013,-.0065,0.,.0065,.013): acc+=lay(fb.copy(),front(dt))
        fb=acc/5
    else: fb=lay(fb,front)
    if steam_a>0: steam(fb,T,dict(yaw=yaw,pitch=pitch,dist=dist,at=at,fov=fov,cy=cy),steam_a)
    return fb
_hz={}
def haze(fb,T,a):
    """hot air: the picture wavers, rising"""
    if a<=.01: return fb
    if 'g' not in _hz: _hz['g']=np.mgrid[0:h_,0:w_].astype(np.float32)
    y,x=_hz['g']; dx=np.sin(y*(.030/SC)+T*8.5+np.sin(x*(.011/SC)+T*1.3)*2.2)*np.sin(x*(.021/SC)-T*2.1); dy=np.sin(y*(.041/SC)+T*11+x*(.013/SC))
    return cv2.remap(fb,x+dx*a*3.2*SC,y+dy*a*1.6*SC,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def grade(fb,seed,light=False,bloom=1.,dark_top=True):
    s=cv2.resize(fb,(w_//4,h_//4),interpolation=cv2.INTER_AREA); hi=np.maximum(s-(.9 if not light else 9),0)
    g=cv2.GaussianBlur(hi,(0,0),5*SC)*.50+cv2.GaussianBlur(hi,(0,0),20*SC)*.45+cv2.GaussianBlur(hi,(0,0),58*SC)*.32
    st=cv2.GaussianBlur(hi,(0,0),sigmaX=95*SC,sigmaY=1.6*SC)*np.array([.30,.50,1.0],np.float32)*.20
    x=fb+cv2.resize(g+st,(w_,h_))*bloom
    x=np.maximum(x,0)
    if not light:
        x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x=np.clip(x,0,1)**(1/2.2)
        x=x*x*(3-2*x)*.28+x*.72                                    # a little more contrast
        r=cv2.resize(x[...,0],None,fx=1.0026,fy=1.0026,interpolation=cv2.INTER_LINEAR); b=cv2.resize(x[...,2],None,fx=.9976,fy=.9976,interpolation=cv2.INTER_LINEAR)
        oy,ox=(r.shape[0]-h_)//2,(r.shape[1]-w_)//2; x[...,0]=r[oy:oy+h_,ox:ox+w_]; py,px=(h_-b.shape[0])//2,(w_-b.shape[1])//2; x[py:py+b.shape[0],px:px+b.shape[1],2]=b
        yy,xx=np.ogrid[0:h_,0:w_]
        if dark_top: x*=(1-.50*(1-ss(.17,.40,yy/h_))*np.ones_like(xx,np.float32))[...,None].astype(np.float32)
        v=1-.38*np.clip(((xx/w_-.5)/.74)**2+((yy/h_-.5)/.70)**2,0,1)**1.2; x*=v[...,None].astype(np.float32)
    else: x=np.clip(x,0,1)
    n=np.random.default_rng(seed).normal(0,1,(h_,w_)).astype(np.float32); n=cv2.GaussianBlur(n,(0,0),.7); x+=n[...,None]*(.020 if not light else .010)
    return np.clip(x,0,1)
# ---- type
_f={}
def font(wt,s):
    k=(wt,int(s*SC));
    if k not in _f: _f[k]=ImageFont.truetype(HERE+f'/Geist-{wt}.ttf',k[1])
    return _f[k]
def wrap(t,wt,s,mw):
    f=font(wt,s); sp=t.split(); best=None; one=f.getlength(t)/SC; n=max(1,int(np.ceil(one/mw)))
    def lay(m):
        L=[];c=''
        for q in sp:
            if c and f.getlength(c+' '+q)/SC>m: L.append(c);c=q
            else: c=(c+' '+q).strip()
        return L+[c]
    n=len(lay(mw)); m=mw
    while m>200 and len(lay(m-12))==n and all(f.getlength(l)/SC<=m-12 for l in lay(m-12)): m-=12
    return lay(m)
def glyph(img,x,y,t,wt,s,col,a=1.,blur=0.,anchor='ls'):
    """one piece of type over a finished frame (display space)"""
    if a<=.003: return
    f=font(wt,s); X,Y=x*SC,y*SC; l,tp,r,b=f.getbbox(t,anchor=anchor); p=int(blur*3*SC)+3; x0,y0=int(np.floor(X+l))-p,int(np.floor(Y+tp))-p; ww,hh=int(r-l)+2*p+2,int(b-tp)+2*p+2
    m=Image.new('L',(ww,hh),0); ImageDraw.Draw(m).text((X-x0,Y-y0),t,font=f,fill=255,anchor=anchor); m=np.asarray(m,np.float32)/255
    if blur>.2: m=cv2.GaussianBlur(m,(0,0),blur*SC)
    ax,ay=max(0,x0),max(0,y0); bx,by=min(w_,x0+ww),min(h_,y0+hh)
    if bx<=ax or by<=ay: return
    m=m[ay-y0:by-y0,ax-x0:bx-x0,None]*a; R=img[ay:by,ax:bx]; R+=(np.array(col,np.float32)-R)*m
def disc(img,x,y,r,col,a=1.,ring=0):
    X,Y,R=x*SC,y*SC,r*SC; x0,x1,y0,y1=max(0,int(X-R-3)),min(w_,int(X+R+4)),max(0,int(Y-R-3)),min(h_,int(Y+R+4))
    if x1<=x0 or y1<=y0: return
    yy,xx=np.mgrid[y0:y1,x0:x1]; d=np.hypot(xx-X,yy-Y); m=np.clip(R-d+.5,0,1)
    if ring: m*=np.clip(d-(R-ring*SC)+.5,0,1)
    q=img[y0:y1,x0:x1]; q+=(np.array(col,np.float32)-q)*(m[...,None]*a).astype(np.float32)
CO=(.36,.52,1.)
X0,Y0,FS,LH=84,300,70,84
def say(img,t,text,dur,ink=(1,1,1),stop=CO,hold_stop=True,size=FS):
    """The sentence, large, word by word as it is spoken; it ends in the cobalt stop. Returns the stop's place."""
    body=text[:-1]; L=wrap(body,'SemiBold',size,900); f=font('SemiBold',size); n=len(body.split()); k=0; lh=size*1.2; px=X0;y=Y0; end=text[-1]
    out=1-ss(dur-.22,dur,t); step=min(.16,(dur-1.5)/max(n,1))
    for li,l in enumerate(L):
        x=X0; y=Y0+li*lh
        for wd in l.split():
            u=np.clip((t-.12-k*step)/.42,0,1); e=ease(u); glyph(img,x,y+14*(1-e),wd,'SemiBold',size,ink,e*out,7*(1-e)); x+=f.getlength(wd+' ')/SC; k+=1
        px=x-f.getlength(' ')/SC
    u=np.clip((t-.12-n*step)/.3,0,1); b=1+1.5*np.sin(np.pi*np.clip(u,0,1))*(1-u); R=size*.088; pos=(px+size*.115,y-R)
    if u>0: disc(img,*pos,R*b*ease(u),stop,1 if hold_stop else out)
    return pos
def tag(img,x,y,text,a,ink=(.80,.85,.95),size=36,to=None,anchor='ls',wt='Medium'):
    if to is not None and a>0:
        p=np.array(to,float);q=np.array([x-14 if anchor=='ls' else x+14,y-size*.33]); 
        c=(np.clip((img*255),0,255)).astype(np.uint8); e=p+(q-p)*ease(a); cv2.line(c,tuple(int(v*SC*16) for v in p),tuple(int(v*SC*16) for v in e),tuple(int(v*190) for v in ink),max(1,int(2*SC)),cv2.LINE_AA,4); M=(np.abs(c.astype(np.float32)/255-img).sum(2)>.02)[...,None]; img[:]=np.where(M,lerp(img,c/255.,a*.8),img); disc(img,*p,5,ink,a)
    glyph(img,x,y,text,wt,size,ink,a,4*(1-a),anchor)
def iris(a,b,pos,t,dur,glow=CO):
    """the full stop opens into the next shot"""
    u=np.clip(t/dur,0,1); R=(8+ (u**2.6)*2300); X,Y=pos[0]*SC,pos[1]*SC; yy,xx=np.ogrid[0:h_,0:w_]; d=np.hypot(xx-X,yy-Y).astype(np.float32); r=R*SC; m=np.clip((r-d)/(2+r*.012)+.5,0,1)[...,None]
    e=np.exp(-((d-r)/(5*SC+r*.03))**2)[...,None]*(1-u*.55); fl=(1-ss(.0,.38,u)); inn=lerp(b,np.array(glow,np.float32),np.float32(fl))
    return np.clip(a*(1-m)+inn*m+e*np.array(glow,np.float32)*.75,0,1)
def proj(P,yaw=0,pitch=0,dist=10,at=(0,0,0),fov=30,cy=.52,**_):
    q=(np.array(P,float)-np.array(at))@rot(yaw,pitch).T; z=q[2]+dist; f=H/2/np.tan(np.radians(fov/2)); return W/2+f*q[0]/z,H*cy-f*q[1]/z
def writer(path):
    return subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w_}x{h_}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','16','-preset','medium','-threads','1','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',path],stdin=subprocess.PIPE)
