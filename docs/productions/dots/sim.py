# the chains, simulated once: folded, coming undone, pushing apart, sticking
import numpy as np
rng=np.random.default_rng(4)
def fold(n,R,it=700):
    p=rng.normal(0,R*.5,(n,3)); 
    for k in range(it):
        d=np.diff(p,axis=0); l=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; c=(l-.17)/l*d*.42; p[:-1]+=c; p[1:]-=c
        D=p[:,None]-p[None]; q=np.linalg.norm(D,axis=2)+1e-6; m=np.clip(.205-q,0,None); np.fill_diagonal(m,0); i=np.arange(n-1); m[i,i+1]=m[i+1,i]=0; p+=(D/q[...,None]*m[...,None]).sum(1)*.32
        r=np.linalg.norm(p,axis=1,keepdims=True); p-=p*np.clip(r-R,0,None)/r*.3
        if k<it*.6: p=.85*p+.15*np.vstack([p[:1],(p[:-2]+p[2:])/2,p[-1:]])
    return p-p.mean(0)
N=150; hero=fold(N,.86)
# unfolding: attraction off, stiffness on, ends drawn out
def relax(p,it,bond=.17,ex=.205,groups=None,force=None,damp=.9,stiff=0.,rec=1):
    v=np.zeros_like(p); out=[]
    n=len(p); g=np.zeros(n,int) if groups is None else groups; adj=g[:-1]==g[1:]
    for k in range(it):
        F=force(p,k) if force else 0; v=(v+F)*damp; sp=np.linalg.norm(v,axis=1,keepdims=True); v*=np.minimum(1,.05/np.maximum(sp,1e-9)); p=p+v
        for _ in range(4):
            d=p[1:]-p[:-1]; l=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; c=(l-bond)/l*d*.45*adj[:,None]; p[:-1]+=c; p[1:]-=c
            if stiff:
                a2=(g[:-2]==g[2:]); d=p[2:]-p[:-2]; l=np.linalg.norm(d,axis=1,keepdims=True)+1e-6; c=np.minimum(l-bond*1.82,0)/l*d*stiff*a2[:,None]; p[:-2]+=c; p[2:]-=c
        D=p[:,None]-p[None]; q=np.einsum('ijk,ijk->ij',D,D)**.5+1e-6; m=np.clip(ex-q,0,None); np.fill_diagonal(m,0); i=np.arange(n-1); m[i[adj],i[adj]+1]=0; m[i[adj]+1,i[adj]]=0; p=p+(D*(m/q)[...,None]).sum(1)*.3
        out.append(p.copy())
    return np.array(out)
s=np.linspace(0,1,N)
def pull(p,k):
    a=min(1,k/40.); F=rng.normal(0,.0022,p.shape); w=np.abs(s-.5)[:,None]*2; tgt=np.stack([np.sin(s*8.4)*.95,(s-.5)*4.2,np.cos(s*5.1)*.7],1); return F+a*(tgt-p)*(.0012+.0045*w**2)
un=relax(hero.copy(),150,force=pull,stiff=.12)
np.savez_compressed('hero.npz',fold=hero,un=un.astype(np.float32))
# many chains
M,K=11,34; g=np.repeat(np.arange(M),K); P=[]
for i in range(M):
    c=np.array([np.cos(i*2.4)*(.5+.13*i),np.sin(i*2.4)*(.7+.17*i),rng.uniform(-.9,.9)]); q=np.cumsum(rng.normal(0,1,(K,3)),0); q=np.vstack([q[:3],[(q[max(0,j-4):j+5]).mean(0) for j in range(3,K)]]); 
    d=np.diff(q,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True); q=np.vstack([[0,0,0],np.cumsum(d*.17,0)]); P.append(q-q.mean(0)+c)
P=np.vstack(P); P=relax(P,60,groups=g,stiff=.15,force=lambda p,k:rng.normal(0,.001,p.shape))[-1]
def rep(p,k):
    c=np.array([p[g==i].mean(0) for i in range(M)]); F=np.zeros((M,3)); D=c[:,None]-c[None]; q=np.linalg.norm(D,axis=2)+1e-3; w=np.clip(2.3-q,0,None); np.fill_diagonal(w,0); F=(D/q[...,None]*w[...,None]).sum(1)*.0022; return F[g]+np.stack([np.sin(k*.05+g*1.7+np.arange(len(g))*.12),np.cos(k*.043+g+np.arange(len(g))*.1),np.sin(k*.05+g*.6)],1)*.0011-p*.0003
A=relax(P,130,groups=g,force=rep,stiff=.15); 
def att(p,k): return -p*.0019*min(1,k/14.)+rng.normal(0,.0035,p.shape)*max(0,1-k/90)
B=relax(A[-1].copy(),130,groups=g,force=att,stiff=.05)
np.savez_compressed('many.npz',a=A.astype(np.float32),b=B.astype(np.float32),g=g); print(hero.std(0),un[-1].min(0),un[-1].max(0),A[-1].std(0),B[-1].std(0))
