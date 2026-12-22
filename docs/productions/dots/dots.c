// Spheres with depth of field, soft key shadow, contact shading and a softbox highlight.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define SM 1500
typedef struct{float z;int i;}K;
static int cmp(const void*a,const void*b){float d=((K*)b)->z-((K*)a)->z;return (d>0)-(d<0);}
static inline float cl(float x){return x<0?0:x>1?1:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
// s: x y z r  cr cg cb  emit gloss alpha (10 floats), camera space, z forward
void render(float*fb,int W,int H,const float*s,int n,float f,float zf,float ap,
  const float*L,const float*Rm,const float*kc,const float*rc,float amb,float fog0,float fog1,const float*fogc,float cy){
  float ux,uy,uz,vx,vy,vz;
  {float ax=0,ay=1,az=0;ux=ay*L[2]-az*L[1];uy=az*L[0]-ax*L[2];uz=ax*L[1]-ay*L[0];float m=1/sqrtf(ux*ux+uy*uy+uz*uz);ux*=m;uy*=m;uz*=m;
   vx=L[1]*uz-L[2]*uy;vy=L[2]*ux-L[0]*uz;vz=L[0]*uy-L[1]*ux;}
  float a0=1e9,a1=-1e9,b0=1e9,b1=-1e9,rmx=0;
  for(int i=0;i<n;i++){const float*p=s+i*10;if(p[9]<.5||p[3]<=0||p[7]>.8)continue;float a=p[0]*ux+p[1]*uy+p[2]*uz,b=p[0]*vx+p[1]*vy+p[2]*vz;
    if(a<a0)a0=a;if(a>a1)a1=a;if(b<b0)b0=b;if(b>b1)b1=b;if(p[3]>rmx)rmx=p[3];}
  a0-=rmx;b0-=rmx;a1+=rmx;b1+=rmx;float sc=(SM-2)/fmaxf(1e-3f,fmaxf(a1-a0,b1-b0));
  float*sm=malloc(SM*SM*4);for(int i=0;i<SM*SM;i++)sm[i]=-1e9;
  for(int i=0;i<n;i++){const float*p=s+i*10;if(p[9]<.5||p[3]<=0||p[7]>.8)continue;
    float a=(p[0]*ux+p[1]*uy+p[2]*uz-a0)*sc,b=(p[0]*vx+p[1]*vy+p[2]*vz-b0)*sc,d=p[0]*L[0]+p[1]*L[1]+p[2]*L[2],r=p[3]*sc;
    for(int y=fmaxf(0,b-r);y<=b+r&&y<SM;y++)for(int x=fmaxf(0,a-r);x<=a+r&&x<SM;x++){float q=1-((x-a)*(x-a)+(y-b)*(y-b))/(r*r);
      if(q>0){float h=d+p[3]*sqrtf(q);if(h>sm[y*SM+x])sm[y*SM+x]=h;}}}
  // contact shading: neighbours on a hash grid
  float cs=0;int m=0;for(int i=0;i<n;i++)if(s[i*10+3]>0){cs+=s[i*10+3];m++;}cs=m?cs/m*4.2f:1;
  int HN=1<<16;int*hd=malloc(HN*4),*nx=malloc(n*4);memset(hd,-1,HN*4);
  #define HH(a,b,c) ((((a)*73856093)^((b)*19349663)^((c)*83492791))&(HN-1))
  for(int i=0;i<n;i++){const float*p=s+i*10;nx[i]=-1;if(p[3]<=0||p[9]<.4||p[7]>.8)continue;int h=HH((int)floorf(p[0]/cs),(int)floorf(p[1]/cs),(int)floorf(p[2]/cs));nx[i]=hd[h];hd[h]=i;}
  K*k=malloc(n*sizeof(K));int c=0;for(int i=0;i<n;i++)if(s[i*10+2]>.2&&s[i*10+3]>0&&s[i*10+9]>.004){k[c].z=s[i*10+2];k[c++].i=i;}
  qsort(k,c,sizeof(K),cmp);
  for(int q=0;q<c;q++){int i=k[q].i;const float*p=s+i*10;float z=p[2],r=p[3],X=W*.5f+f*p[0]/z,Y=cy-f*p[1]/z,R=f*r/z,C=ap*fabsf(1/z-1/zf)*f,T=R+C;
    if(T<.35f)T=.35f;if(X+T<0||X-T>W||Y+T<0||Y-T>H)continue;
    float ox=0,oy=0,oz=0,oc=0;
    if(p[7]<.8f){int gx=floorf(p[0]/cs),gy=floorf(p[1]/cs),gz=floorf(z/cs);
      for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int d=-1;d<2;d++)for(int j=hd[HH(gx+a,gy+b,gz+d)];j>=0;j=nx[j]){if(j==i)continue;
        const float*o=s+j*10;float dx=o[0]-p[0],dy=o[1]-p[1],dz=o[2]-z,dd=dx*dx+dy*dy+dz*dz;if(dd>cs*cs||dd<1e-9f)continue;
        float w=o[3]*o[3]/dd*.55f,iv=1/sqrtf(dd);ox+=dx*iv*w;oy+=dy*iv*w;oz+=dz*iv*w;oc+=w;}}
    float ao0=1-.42f*cl(oc*.55f);
    float fg=ss(fog0,fog1,z);float al=p[9]*fminf(1,(R*R)/(T*T)*1.9f+.0f);if(C<R*.35f)al=p[9];if(T<=.36f)al=p[9]*cl(R*R/(.35f*.35f));
    float ed=fmaxf(1.15f/T,fminf(1.f,1.5f*C/T)),si=1-.6f*cl(C/R*.5f);
    for(int y=fmaxf(0,ceilf(Y-T-1));y<=Y+T+1&&y<H;y++)for(int x=fmaxf(0,ceilf(X-T-1));x<=X+T+1&&x<W;x++){
      float dx=(x-X)/T,dy=(Y-y)/T,d2=dx*dx+dy*dy;float d=sqrtf(d2),cv=1-ss(1-ed,1+(1.15f/T)*.6f,d);if(cv<=0)continue;
      float nz2=1-fminf(d2,.998f);float nn=sqrtf(nz2),Nx=dx,Ny=dy,Nz=-nn;
      float e=p[7],cr,cg,cb;
      {float px=p[0]+Nx*r,py=p[1]+Ny*r,pz=z+Nz*r;
       float nl=Nx*L[0]+Ny*L[1]+Nz*L[2],sh=0;
       float A=(px*ux+py*uy+pz*uz-a0)*sc,B=(px*vx+py*vy+pz*vz-b0)*sc,D=px*L[0]+py*L[1]+pz*L[2]+r*.55f+1.5f/sc;
       if(p[7]<.8f){static const float o[5][2]={{0,0},{5,2},{-2,5},{-5,-2},{2,-5}};for(int t=0;t<5;t++){int xx=A+o[t][0],yy=B+o[t][1];sh+=(xx<0||yy<0||xx>=SM||yy>=SM||sm[yy*SM+xx]<=D);}sh*=.2f;}else sh=1;
       float ao=cl(ao0*(1-.75f*fmaxf(0,Nx*ox+Ny*oy+Nz*oz)));
       float df=cl((nl+.12f)/1.12f)*sh,sk=(.55f+.45f*Ny);
       float fr=1-nn;fr=fr*fr*fr;float rm=cl(Nx*Rm[0]+Ny*Rm[1]+Nz*Rm[2]+.25f);rm=rm*rm*(.25f+1.6f*fr)*ao;
       float rx=2*nn*Nx,ry=2*nn*Ny,rz=1-2*nn*nn;// reflect (0,0,1)
       float a=rx*ux+ry*uy+rz*uz,b=rx*vx+ry*vy+rz*vz,g=rx*L[0]+ry*L[1]+rz*L[2];
       float bx=g>0?(1-ss(.26f,.42f,fabsf(a)))*(1-ss(.40f,.56f,fabsf(b))):0;
       float sp=p[8]*(bx*(.35f+.65f*sh)*(.55f+2*fr)+fr*.35f*(.5f+.5f*Ny)*ao)*si;
       cr=p[4]*(df*kc[0]+amb*sk*ao*.8f)+rm*rc[0]*(.12f+p[4]*.6f)+sp*kc[0];
       cg=p[5]*(df*kc[1]+amb*sk*ao*.95f)+rm*rc[1]*(.12f+p[5]*.6f)+sp*kc[1];
       cb=p[6]*(df*kc[2]+amb*sk*ao*1.2f)+rm*rc[2]*(.12f+p[6]*.6f)+sp*kc[2];
       if(e>0){float w=e*(.75f+.45f*nn);cr=cr*(1-cl(e))+p[4]*w;cg=cg*(1-cl(e))+p[5]*w;cb=cb*(1-cl(e))+p[6]*w;}}
      cr+=(fogc[0]-cr)*fg;cg+=(fogc[1]-cg)*fg;cb+=(fogc[2]-cb)*fg;
      float w=al*cv,*o=fb+3*(y*W+x);o[0]+=(cr-o[0])*w;o[1]+=(cg-o[1])*w;o[2]+=(cb-o[2])*w;}}
  free(sm);free(hd);free(nx);free(k);}
