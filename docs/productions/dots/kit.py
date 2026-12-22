"""Canopticon dots: one material, many shots. Camera space is x right, y up, z forward."""
import ctypes,numpy as np,cv2,subprocess,sys,os,re
from PIL import Image,ImageDraw,ImageFont
cv2.setNumThreads(1); HERE=os.path.dirname(os.path.abspath(__file__))
W,H,FPS=1080,1920,30
SC=float(os.environ.get('SC','1')); w_,h_=int(W*SC)//2*2,int(H*SC)//2*2
lib=ctypes.CDLL(os.path.join(HERE,'dots.so')); FP=ctypes.POINTER(ctypes.c_float); fp=lambda a:np.ascontiguousarray(a,np.float32)
ss=lambda a,b,x:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
ease=lambda x:1-(1-np.clip(x,0,1))**3.2
lerp=lambda a,b,t:a+(b-a)*t
COB=np.array([.055,.15,1.]); WHT=np.array([.80,.83,.88]); INK=np.array([.012,.014,.02]); HOT=np.array([1.,.035,.085]); COF=np.array([.022,.0105,.0065])
def rot(yaw,pitch):
    a,b=np.radians(yaw),np.radians(pitch); Y=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); P=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]]); return P@Y
class Dots:
    def __init__(s): s.a=[]
    def add(s,P,r,col=WHT,emit=0,gloss=.55,alpha=1):
        P=np.atleast_2d(P); n=len(P); o=np.zeros((n,10),np.float32); o[:,:3]=P; o[:,3]=r; o[:,4:7]=col; o[:,7]=emit; o[:,8]=gloss; o[:,9]=alpha; s.a.append(o); return s
def norm(v): v=np.array(v,float); return fp(v/np.linalg.norm(v))
_bg={}
def backdrop(kind):
    if kind in _bg: return _bg[kind].copy()
    y,x=np.mgrid[0:h_,0:w_].astype(np.float32); y/=h_; x/=w_
    if kind=='dark':
        g=np.exp(-(((x-.30)/.55)**2+((y-.42)/.34)**2)); g2=np.exp(-(((x-.95)/.5)**2+((y-.72)/.3)**2))
        b=np.array([.0022,.0028,.0048])+g[...,None]*np.array([.006,.011,.030])+g2[...,None]*np.array([.004,.004,.014])
    elif kind=='hot':
        g=np.exp(-(((x-.5)/.6)**2+((y-1.02)/.42)**2)); b=np.array([.0025,.0025,.004])+g[...,None]*np.array([.062,.006,.014])
    else:
        g=np.exp(-(((x-.35)/.7)**2+((y-.35)/.5)**2)); b=np.array([.60,.66,.80])+g[...,None]*np.array([.26,.22,.14])
    _bg[kind]=b.astype(np.float32); return _bg[kind].copy()
def shoot(d,yaw=0,pitch=0,dist=10,at=(0,0,0),fov=30,focus=None,ap=0.,cy=.52,bg='dark',L=(-.55,.72,-.55),Rm=(.7,.35,.62),kc=(1.22,1.28,1.42),rc=(.30,.62,2.3),amb=.085,fog=(1e4,1e5),roll=0,floor=None,mix=None):
    """d: Dots in world space. floor: height of a dark glossy floor that mirrors the scene."""
    fb=backdrop(bg)
    if mix is not None: fb=lerp(fb,backdrop(mix[0]),np.float32(mix[1]))
    A=np.concatenate(d.a) if d.a else np.zeros((0,10),np.float32); R=rot(yaw,pitch)
    f=h_/2/np.tan(np.radians(fov/2)); zf=dist if focus is None else focus
    def go(B,fb):
        B=B.copy(); B[:,:3]=(B[:,:3]-np.array(at))@R.T; B[:,2]+=dist
        if roll: c,q=np.cos(np.radians(roll)),np.sin(np.radians(roll)); x,y=B[:,0].copy(),B[:,1].copy(); B[:,0]=c*x-q*y; B[:,1]=q*x+c*y
        B=fp(B); fc=fp([.003,.004,.008] if bg!='light' else [.72,.77,.88]); 
        lib.render(fb.ctypes.data_as(FP),w_,h_,B.ctypes.data_as(FP),len(B),ctypes.c_float(f),ctypes.c_float(zf),ctypes.c_float(ap),norm(L).ctypes.data_as(FP),norm(Rm).ctypes.data_as(FP),fp(kc).ctypes.data_as(FP),fp(rc).ctypes.data_as(FP),ctypes.c_float(amb),ctypes.c_float(fog[0]),ctypes.c_float(fog[1]),fc.ctypes.data_as(FP),ctypes.c_float(h_*cy)); return fb
    if len(A):
        if floor is not None:
            M=A.copy(); M[:,1]=2*floor-M[:,1]; m0=fb.copy(); fb=go(M,fb); q=cv2.resize(fb-m0,(w_//4,h_//4),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),5*SC); fb=m0+cv2.resize(q,(w_,h_))*.16
        fb=go(A,fb)
    return fb
def grade(fb,seed,light=False,bloom=1.):
    s=cv2.resize(fb,(w_//4,h_//4),interpolation=cv2.INTER_AREA); hi=np.maximum(s-(.95 if not light else 9),0); g=cv2.GaussianBlur(hi,(0,0),6*SC)*.55+cv2.GaussianBlur(hi,(0,0),22*SC)*.5+cv2.GaussianBlur(hi,(0,0),60*SC)*.35
    x=fb+cv2.resize(g,(w_,h_))*bloom
    x=np.maximum(x,0); x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14) if not light else np.minimum(x,1)
    x=np.clip(x,0,1)**(1/2.2)
    if not light:
        yy,xx=np.ogrid[0:h_,0:w_]; x*=(1-.52*(1-ss(.17,.40,yy/h_))*np.ones_like(xx,np.float32))[...,None].astype(np.float32); v=1-.34*np.clip(((xx/w_-.5)/.75)**2+((yy/h_-.5)/.72)**2,0,1); x*=v[...,None].astype(np.float32)
    n=np.random.default_rng(seed).normal(0,1,(h_//2,w_//2)).astype(np.float32); n=cv2.resize(n,(w_,h_)); x+=n[...,None]*(.011 if not light else .006)
    return np.clip(x,0,1)
# ---- type
_f={}
def font(wt,s):
    k=(wt,int(s*SC));
    if k not in _f: _f[k]=ImageFont.truetype(os.path.join(HERE,'../../../packages/video-renderer/fonts',f'Geist-{wt}.ttf'),k[1])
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
