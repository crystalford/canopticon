// The dot: studio light (softbox, top panel, cobalt strip), light passing through, soft shadows,
// contact shading with bounce, depth of field, a ground that catches shadows, and a depth test against a solid scene.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define SM 1600
#define ST 12
typedef struct{float z;int i;}K;
static int cmp(const void*a,const void*b){float d=((K*)b)->z-((K*)a)->z;return (d>0)-(d<0);}
static inline float cl(float x){return x<0?0:x>1?1:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
static const float PD[16][2]={{0,0},{.53f,.21f},{-.19f,.56f},{-.58f,-.14f},{.17f,-.6f},{.93f,-.27f},{.4f,.86f},{-.72f,.62f},{-.9f,-.4f},{-.2f,-.96f},{.66f,-.72f},{.98f,.3f},{-.1f,.99f},{-.99f,.15f},{.3f,-.25f},{-.35f,.2f}};
// s: x y z r  cr cg cb  emit gloss alpha  sss rough (12 floats), camera space, z forward
// P: 0 f 1 zf 2 ap 3 amb 4 fog0 5 fog1 6 cy 7 fogc[3] 10 L[3] 13 Rm[3] 16 kc[3] 19 rc[3] 22 skyUp[3] 25 skyDn[3] 28 sig
//    29 gnd on 30 gp[3] 33 gn[3] 36 gnd shadow 37 gnd contact 38 T[3] 41 top 42 soft 43 sssTint[3] 46 shadowTint[3] 49 gfade0 50 gfade1 51 bounce
void render(float*fb,const float*zb,int W,int H,const float*s,int n,const float*P){
  float f=P[0],zf=P[1],ap=P[2],amb=P[3],fog0=P[4],fog1=P[5],cy=P[6];const float*fogc=P+7,*L=P+10,*Rm=P+13,*kc=P+16,*rc=P+19,*su=P+22,*sd=P+25,*T=P+38,*st=P+43,*gt=P+46;
  float sig=P[28],ti=P[41],soft=P[42],bnc=P[51];
  float ux,uy,uz,vx,vy,vz,u2x,u2y,u2z,v2x,v2y,v2z,u3x,u3y,u3z,v3x,v3y,v3z;
  #define BAS(D,ax,ay,az,bx,by,bz,ux,uy,uz,vx,vy,vz) {ux=ay*D[2]-az*D[1];uy=az*D[0]-ax*D[2];uz=ax*D[1]-ay*D[0];float m=1/sqrtf(ux*ux+uy*uy+uz*uz);ux*=m;uy*=m;uz*=m;vx=D[1]*uz-D[2]*uy;vy=D[2]*ux-D[0]*uz;vz=D[0]*uy-D[1]*ux;}
  BAS(L,0,1,0,0,0,0,ux,uy,uz,vx,vy,vz) BAS(Rm,0,1,0,0,0,0,u2x,u2y,u2z,v2x,v2y,v2z) BAS(T,0,0,1,0,0,0,u3x,u3y,u3z,v3x,v3y,v3z)
  float a0=1e9,a1=-1e9,b0=1e9,b1=-1e9,rmx=0;
  #define CAST(p) ((p)[9]>=.5f&&(p)[3]>0&&(p)[7]<=.8f)
  for(int i=0;i<n;i++){const float*p=s+i*ST;if(!CAST(p))continue;float a=p[0]*ux+p[1]*uy+p[2]*uz,b=p[0]*vx+p[1]*vy+p[2]*vz;
    if(a<a0)a0=a;if(a>a1)a1=a;if(b<b0)b0=b;if(b>b1)b1=b;if(p[3]>rmx)rmx=p[3];}
  a0-=rmx*2;b0-=rmx*2;a1+=rmx*2;b1+=rmx*2;float sc=(SM-2)/fmaxf(1e-3f,fmaxf(a1-a0,b1-b0));
  float*sm=malloc(SM*SM*4);for(int i=0;i<SM*SM;i++)sm[i]=-1e9;
  for(int i=0;i<n;i++){const float*p=s+i*ST;if(!CAST(p))continue;
    float a=(p[0]*ux+p[1]*uy+p[2]*uz-a0)*sc,b=(p[0]*vx+p[1]*vy+p[2]*vz-b0)*sc,d=p[0]*L[0]+p[1]*L[1]+p[2]*L[2],r=p[3]*sc;
    for(int y=fmaxf(0,b-r);y<=b+r&&y<SM;y++)for(int x=fmaxf(0,a-r);x<=a+r&&x<SM;x++){float q=1-((x-a)*(x-a)+(y-b)*(y-b))/(r*r);
      if(q>0){float h=d+p[3]*sqrtf(q);if(h>sm[y*SM+x])sm[y*SM+x]=h;}}}
  // neighbours on a hash grid
  float cs=0;int m=0;for(int i=0;i<n;i++)if(CAST(s+i*ST)){cs+=s[i*ST+3];m++;}cs=m?cs/m*4.4f:1;
  int HN=1<<17;int*hd=malloc(HN*4),*nx=malloc((n+1)*4);memset(hd,-1,HN*4);
  #define HH(a,b,c) ((((a)*73856093)^((b)*19349663)^((c)*83492791))&(HN-1))
  for(int i=0;i<n;i++){const float*p=s+i*ST;nx[i]=-1;if(p[3]<=0||p[9]<.4f||p[7]>.8f)continue;int h=HH((int)floorf(p[0]/cs),(int)floorf(p[1]/cs),(int)floorf(p[2]/cs));nx[i]=hd[h];hd[h]=i;}
  // the ground: soft shadow and contact
  if(P[29]>.5f&&m){const float*gp=P+30,*gn=P+33;float gk=gp[0]*gn[0]+gp[1]*gn[1]+gp[2]*gn[2],gs=P[36],gc=P[37],nlg=gn[0]*L[0]+gn[1]*L[1]+gn[2]*L[2];
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){float dx=(x-W*.5f)/f,dy=(cy-y)/f,dn=dx*gn[0]+dy*gn[1]+gn[2];if(dn>-1e-5f)continue;float t=gk/dn;if(t<=0)continue;
      float px=dx*t,py=dy*t,pz=t;float A=(px*ux+py*uy+pz*uz-a0)*sc,B=(px*vx+py*vy+pz*vz-b0)*sc;if(A<-60||B<-60||A>SM+60||B>SM+60)continue;float D=px*L[0]+py*L[1]+pz*L[2]+.4f/sc;
      float bl=0;int nbk=0;for(int k=0;k<8;k++){int xx=A+PD[k][0]*sc*rmx*1.2f,yy=B+PD[k][1]*sc*rmx*1.2f;if(xx<0||yy<0||xx>=SM||yy>=SM)continue;float h=sm[yy*SM+xx];if(h>D){bl+=h-D;nbk++;}}
      float sh=1;
      if(nbk){float rad=(.012f+.22f*soft*bl/nbk/fmaxf(nlg,.2f))*sc;if(rad<1.5f)rad=1.5f;sh=0;for(int k=0;k<16;k++){int xx=A+PD[k][0]*rad,yy=B+PD[k][1]*rad;sh+=(xx<0||yy<0||xx>=SM||yy>=SM||sm[yy*SM+xx]<=D);}sh/=16;
        float far=bl/nbk;sh=1-(1-sh)*(.55f+.45f*expf(-far*.25f));}
      float oc=0;{int gx=floorf(px/cs),gy=floorf(py/cs),gz=floorf(pz/cs);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int d=-1;d<2;d++)for(int j=hd[HH(gx+a,gy+b,gz+d)];j>=0;j=nx[j]){const float*o=s+j*ST;float ex=o[0]-px,ey=o[1]-py,ez=o[2]-pz,dd=ex*ex+ey*ey+ez*ez;if(dd>cs*cs)continue;float hh=ex*gn[0]+ey*gn[1]+ez*gn[2];if(hh<=0)continue;oc+=o[3]*o[3]/dd*hh/sqrtf(dd);}}
      float w=(1-sh)*gs+cl(oc*gc)*(1-(1-sh)*gs);w*=1-ss(P[49],P[50],pz);float*o=fb+3*(y*W+x);o[0]*=1-w*(1-gt[0]);o[1]*=1-w*(1-gt[1]);o[2]*=1-w*(1-gt[2]);}}
  K*k=malloc((n+1)*sizeof(K));int c=0;for(int i=0;i<n;i++)if(s[i*ST+2]>.2f&&s[i*ST+3]>0&&s[i*ST+9]>.004f){k[c].z=s[i*ST+2];k[c++].i=i;}
  qsort(k,c,sizeof(K),cmp);
  for(int q=0;q<c;q++){int i=k[q].i;const float*p=s+i*ST;float z=p[2],r=p[3],X=W*.5f+f*p[0]/z,Y=cy-f*p[1]/z,R=f*r/z,C=ap*fabsf(1/z-1/zf)*f,TT=R+C;
    if(TT<.35f)TT=.35f;if(X+TT<0||X-TT>W||Y+TT<0||Y-TT>H)continue;
    float ox=0,oy=0,oz=0,oc=0;int lit=p[7]<.8f;
    if(lit){int gx=floorf(p[0]/cs),gy=floorf(p[1]/cs),gz=floorf(z/cs);
      for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int d=-1;d<2;d++)for(int j=hd[HH(gx+a,gy+b,gz+d)];j>=0;j=nx[j]){if(j==i)continue;
        const float*o=s+j*ST;float dx=o[0]-p[0],dy=o[1]-p[1],dz=o[2]-z,dd=dx*dx+dy*dy+dz*dz;if(dd>cs*cs||dd<1e-9f)continue;
        float w=o[3]*o[3]/dd*.55f,iv=1/sqrtf(dd);ox+=dx*iv*w;oy+=dy*iv*w;oz+=dz*iv*w;oc+=w;}}
    float ao0=1-.52f*cl(oc*.5f);
    float fg=ss(fog0,fog1,z);float al=p[9]*fminf(1,(R*R)/(TT*TT)*1.9f);if(C<R*.35f)al=p[9];if(TT<=.36f)al=p[9]*cl(R*R/(.35f*.35f));
    float ed=fmaxf(1.15f/TT,fminf(1.f,1.5f*C/TT)),si=1-.6f*cl(C/R*.5f),blur=cl(C/R);
    float srad=soft*sc*r;if(srad<1.2f)srad=1.2f;
    for(int y=fmaxf(0,ceilf(Y-TT-1));y<=Y+TT+1&&y<H;y++)for(int x=fmaxf(0,ceilf(X-TT-1));x<=X+TT+1&&x<W;x++){
      float dx=(x-X)/TT,dy=(Y-y)/TT,d2=dx*dx+dy*dy;float d=sqrtf(d2),cv=1-ss(1-ed,1+(1.15f/TT)*.6f,d);if(cv<=0)continue;
      float nz2=1-fminf(d2,.998f);float nn=sqrtf(nz2),Nx=dx,Ny=dy,Nz=-nn;if(p[8]<0)cv*=nz2*nz2;
      float zk=1;if(zb){zk=cl((zb[y*W+x]-(z-r*nn*(1-blur)))/(r*(.22f+1.6f*blur))+.5f);if(zk<=0)continue;}
      float e=p[7],cr,cg,cb;
      {float px=p[0]+Nx*r,py=p[1]+Ny*r,pz=z+Nz*r;
       float nl=Nx*L[0]+Ny*L[1]+Nz*L[2],sh=1,th=0;
       if(lit){float A=(px*ux+py*uy+pz*uz-a0)*sc,B=(px*vx+py*vy+pz*vz-b0)*sc,D=px*L[0]+py*L[1]+pz*L[2]+r*.5f+1.5f/sc;sh=0;
         for(int t=0;t<9;t++){int xx=A+PD[t][0]*srad,yy=B+PD[t][1]*srad;float h=(xx<0||yy<0||xx>=SM||yy>=SM)?-1e9f:sm[yy*SM+xx];if(h<=D)sh+=1;else th+=h-D;}sh*=(1/9.f);th*=(1/9.f);}
       float ao=cl(ao0*(1-.7f*fmaxf(0,Nx*ox+Ny*oy+Nz*oz)));
       float dk=cl((nl+.14f)/1.14f);float direct=dk*sh,S=p[10],tr=S>0?S*expf(-th*sig/r)*(1-direct):0;
       float hm=.5f+.5f*Ny,bo=(1-ao)*bnc*(.35f+.65f*sh);
       float fr1=1-nn,fr3=fr1*fr1*fr1,fr5=fr3*fr1*fr1;float rm=cl(Nx*Rm[0]+Ny*Rm[1]+Nz*Rm[2]+.25f);rm=rm*rm*(.30f+2.0f*fr3)*ao;
       float rx=2*nn*Nx,ry=2*nn*Ny,rz=1-2*nn*nn;// the view (0,0,1) mirrored in the surface
       float a=rx*ux+ry*uy+rz*uz,b=rx*vx+ry*vy+rz*vz,g=rx*L[0]+ry*L[1]+rz*L[2],eg=.035f+p[11]*.3f;
       float bx=g>0?(1-ss(.29f-eg,.29f+eg,fabsf(a)))*(1-ss(.46f-eg,.46f+eg,fabsf(b)))*(.7f+.3f*cl((b+.46f)/.92f)):0;
       a=rx*u3x+ry*u3y+rz*u3z;b=rx*v3x+ry*v3y+rz*v3z;g=rx*T[0]+ry*T[1]+rz*T[2];float tp=g>0?(1-ss(.40f,.85f,fabsf(a)))*(1-ss(.12f,.5f,fabsf(b))):0;
       a=rx*u2x+ry*u2y+rz*u2z;b=rx*v2x+ry*v2y+rz*v2z;g=rx*Rm[0]+ry*Rm[1]+rz*Rm[2];float sp2=g>0?(1-ss(.04f,.17f,fabsf(a)))*(1-ss(.5f,.85f,fabsf(b))):0;
       float F=.04f+.96f*fr5,gl=p[8]*si;
       float sp=gl*(bx*(.3f+.7f*sh)*(.80f+2.4f*fr3)+tp*ti*(.10f+1.6f*F)*ao+ss(-.4f,.6f,ry)*F*.30f*ao);
       float s2=gl*sp2*(.25f+2*F)*ao;
       cr=p[4]*((direct+tr*st[0])*kc[0]+(sd[0]+(su[0]-sd[0])*hm)*amb*ao+bo*p[4]*kc[0])+rm*rc[0]*(.10f+p[4]*.6f)+sp*kc[0]+s2*rc[0];
       cg=p[5]*((direct+tr*st[1])*kc[1]+(sd[1]+(su[1]-sd[1])*hm)*amb*ao+bo*p[5]*kc[1])+rm*rc[1]*(.10f+p[5]*.6f)+sp*kc[1]+s2*rc[1];
       cb=p[6]*((direct+tr*st[2])*kc[2]+(sd[2]+(su[2]-sd[2])*hm)*amb*ao+bo*p[6]*kc[2])+rm*rc[2]*(.10f+p[6]*.6f)+sp*kc[2]+s2*rc[2];
       if(e>0){float w=e*(.75f+.45f*nn),k1=1-cl(e);cr=cr*k1+p[4]*w;cg=cg*k1+p[5]*w;cb=cb*k1+p[6]*w;}}
      cr+=(fogc[0]-cr)*fg;cg+=(fogc[1]-cg)*fg;cb+=(fogc[2]-cb)*fg;
      float w=al*cv*zk,*o=fb+3*(y*W+x);o[0]+=(cr-o[0])*w;o[1]+=(cg-o[1])*w;o[2]+=(cb-o[2])*w;}}
  free(sm);free(hd);free(nx);free(k);}
