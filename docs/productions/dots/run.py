import sys,importlib,os
from kit import *
M=importlib.import_module(sys.argv[1]); mode=sys.argv[2]
def build():
    T=[];t=0
    for i,(fn,D) in enumerate(M.SHOTS): T.append((t,fn,D,i)); t+=D
    return T,t
T,TOT=build()
def frame(n):
    t=n/FPS
    for a,fn,D,i in T[::-1]:
        if t>=a-1e-6: break
    u=t-a; im,_=fn(u,D,n)
    if i-1 in M.IR and u<M.IR[i-1]:
        _,fp_,Dp,_i=T[i-1]; prev,pos=fp_(Dp-.24,Dp,n)
        im=iris(prev,im,pos or (540,960),u,M.IR[i-1])
    return im
if mode=='stills':
    ts=[float(x) for x in sys.argv[4].split(',')]
    for i,t in enumerate(ts): cv2.imwrite(f'{sys.argv[3]}_{i:02d}.png',(frame(int(t*FPS))[...,::-1]*255+.5).astype(np.uint8))
    S=[cv2.resize(cv2.imread(f'{sys.argv[3]}_{i:02d}.png'),(360,640),interpolation=cv2.INTER_AREA) for i in range(len(ts))]; c=5; S+= [S[0]*0]*((-len(S))%c); cv2.imwrite(sys.argv[3]+'.jpg',np.vstack([np.hstack(S[j:j+c]) for j in range(0,len(S),c)]),[1,92])
else:
    k,n=int(sys.argv[4]),int(sys.argv[5]); N=int(round(TOT*FPS)); a,b=N*k//n,N*(k+1)//n; w=writer(f'{sys.argv[3]}_{k}.mp4')
    for f in range(a,b): w.stdin.write((frame(f)*255+.5).astype(np.uint8).tobytes()); print(k,f,flush=True) if f%60==0 else 0
    w.stdin.close(); w.wait()
