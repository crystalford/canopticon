// A cup of coffee on a dark table, sphere-traced: glazed ceramic, liquid with ripples and real reflection.
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,z;}V;
static inline V v3(float x,float y,float z){V a={x,y,z};return a;}
static inline V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float k){return v3(a.x*k,a.y*k,a.z*k);}
static inline V mulv(V a,V b){return v3(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V nrm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));}
static inline V crs(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float cl(float x){return x<0?0:x>1?1:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
static inline V mix(V a,V b,float t){return add(a,mul(sub(b,a),t));}
static const float YT=.16f,YB=-2.2f,YL=-.13f,TH=.10f,TBL=-2.31f;
static float gT,gFall,gCloud,gSwirl,gKI,gTI,gRI,gSky;
static V Lw,Ux,Vx,Rmw,U2,V2,Tw,U3,V3,KC,RC,CER,COFA,COFB,TAB,SAU;
static int NB;static const float*BL;
static inline float Rout(float y,float*s){float t=cl((YT-y)/(YT-YB));*s=.9f*(1.1f*t+1.35f*t*t)/(YT-YB);return 2.06f-.9f*t*t*(.55f+.45f*t);}
static float map(V p,int*id){
  float r=sqrtf(p.x*p.x+p.z*p.z),s,y=p.y,R=Rout(y,&s),inv=1/sqrtf(1+s*s),dc,yr=YT-TH*.5f;
  if(y>yr){float s2,cr=Rout(yr,&s2)-TH*.5f;dc=sqrtf((r-cr)*(r-cr)+(y-yr)*(y-yr))-TH*.5f;}
  else{dc=(fabsf(r-(R-TH*.5f))-TH*.5f)*inv;if(y<YB)dc=fmaxf(dc,YB-y);}
  float df=fmaxf(fabsf(y-(YB+.07f))-.07f,(r-R+.03f)*inv);dc=fminf(dc,df);
  float d=dc;
  if(p.x>.9f&&fabsf(p.z)<.5f){float hx=p.x-1.90f,hy=y+.72f,k0=sqrtf(hx*hx/.64f+hy*hy/.4356f),k1=sqrtf(hx*hx/.4096f+hy*hy/.18975f),de=k0*(k0-1)/fmaxf(k1,1e-3f);
    float dh=sqrtf(de*de+p.z*p.z*.52f)-.112f;dh=fmaxf(dh,R-.10f-r);float k=.08f,h=cl(.5f+.5f*(dh-dc)/k);d=dh+(dc-dh)*h-k*h*(1-h);}
  *id=1;
  float u=cl((r-1.35f)/2.0f),ys=YB+.30f*u*u,sl=(r>1.35f&&r<3.35f)?.30f*u:0,dsa=(fabsf(y-(ys-.05f))-.05f)/sqrtf(1+sl*sl);
  if(r>3.35f)dsa=sqrtf((r-3.35f)*(r-3.35f)+(y-(YB+.25f))*(y-(YB+.25f)))-.05f;
  if(dsa<d){d=dsa;*id=3;}
  float dl=fmaxf(y-YL,(r-(R-TH*.5f))*inv);if(y<YB+.05f)dl=fmaxf(dl,YB+.05f-y);
  if(dl<d){d=dl;*id=2;}
  return d;}
static V nor(V p){int k;const float e=.0018f;return nrm(v3(map(v3(p.x+e,p.y,p.z),&k)-map(v3(p.x-e,p.y,p.z),&k),map(v3(p.x,p.y+e,p.z),&k)-map(v3(p.x,p.y-e,p.z),&k),map(v3(p.x,p.y,p.z+e),&k)-map(v3(p.x,p.y,p.z-e),&k)));}
static int bound(V ro,V rd,float*a,float*b){V o=sub(ro,v3(.3f,-1.05f,0));float B=dot(o,rd),C=dot(o,o)-3.62f*3.62f,D=B*B-C;if(D<0)return 0;D=sqrtf(D);*a=-B-D;*b=-B+D;return *b>0;}
static int trace(V ro,V rd,float t0,float t1,float*tt,int*id){float t=t0;for(int i=0;i<130;i++){int k;float d=map(add(ro,mul(rd,t)),&k);if(d<.0010f*(1+t*.04f)){*tt=t;*id=k;return 1;}t+=d*.86f;if(t>t1)break;}return 0;}
static float shadow(V ro,V rd){float a,b;if(!bound(ro,rd,&a,&b))return 1;float res=1,t=fmaxf(.03f,a);for(int i=0;i<40;i++){int k;float h=map(add(ro,mul(rd,t)),&k);if(h<.0015f)return 0;res=fminf(res,7.5f*h/t);t+=h<.025f?.025f:(h>.35f?.35f:h);if(t>b)break;}return res<0?0:res*res*(3-2*res);}
static float aof(V p,V n){float o=0,w=1;int k;for(int i=1;i<=5;i++){float h=.05f+.11f*i;o+=(h-map(add(p,mul(n,h)),&k))*w;w*=.62f;}return cl(1-1.9f*o);}
static V env(V d,float e){
  V c=mul(mix(v3(.20f,.26f,.42f),v3(.55f,.85f,1.9f),ss(-.25f,.7f,d.y)),gSky);
  float g=dot(d,Lw);if(g>0){float a=dot(d,Ux),b=dot(d,Vx),m=(1-ss(.30f-e,.30f+e,fabsf(a)))*(1-ss(.46f-e,.46f+e,fabsf(b)));c=add(c,mul(KC,m*gKI*(.72f+.28f*cl((b+.46f)/.92f))));}
  g=dot(d,Tw);if(g>0){float a=dot(d,U3),b=dot(d,V3),m=(1-ss(.42f,.86f,fabsf(a)))*(1-ss(.10f,.52f,fabsf(b)));c=add(c,mul(v3(.86f,.93f,1.12f),m*gTI));}
  g=dot(d,Rmw);if(g>0){float a=dot(d,U2),b=dot(d,V2),m=(1-ss(.05f,.20f,fabsf(a)))*(1-ss(.5f,.85f,fabsf(b)));c=add(c,mul(RC,m*gRI));}
  return c;}
static float hgt(float x,float z){
  float r=sqrtf(x*x+z*z),h=.0035f*sinf(x*3.1f+gT*1.7f)+.003f*sinf(z*3.7f-gT*1.3f)+.0018f*sinf((x+z)*7.3f+gT*2.3f);
  static const float q[4]={0,.55f,1.1f,1.7f};
  if(gFall>.42f)for(int i=0;i<4;i++){float u=gFall-.42f-q[i];if(u>0){float w=r-u*1.2f;h+=.021f*expf(-u*1.15f)*expf(-w*w/.035f)*cosf(w*15);}}
  if(gSwirl>0){float a=atan2f(z,x);h+=gSwirl*.011f*sinf(2*a+4.2f*r-gT*3.4f)*cl(r*1.4f)*cl((1.9f-r)*3);}
  float s,e=Rout(YL,&s)-TH-r;h+=.05f*expf(-fmaxf(e,0)/.05f);
  return h;}
static V surf(V p,V n,V rd,int id,int depth);
static V hemi(V n){float u=.5f+.5f*n.y;return mul(mix(v3(.10f,.12f,.2f),v3(.42f,.60f,1.2f),u),gSky*1.3f);}
static V surf(V p,V n,V rd,int id,int depth){
  V alb=CER;float F0=.05f,ro=.035f,bao=1;
  if(id==3)alb=SAU;
  if(id==2){const float e=.004f;float h0=hgt(p.x,p.z);n=nrm(v3(-(hgt(p.x+e,p.z)-h0)/e,1,-(hgt(p.x,p.z+e)-h0)/e));
    float r=sqrtf(p.x*p.x+p.z*p.z),m=0;
    if(gCloud>0){float a=atan2f(p.z,p.x)+(1.9f-r*.75f)*(.6f+gT*.22f),u=r*cosf(a),w=r*sinf(a);float q=.5f+.5f*sinf(u*2.6f+sinf(w*2.2f+gT*.5f)*1.6f)*cosf(w*2.9f-gT*.3f);float q2=.5f+.5f*sinf(u*6.1f-w*4.3f+sinf(u*3.3f)*2);m=cl(gCloud*(.30f+.55f*q+.25f*q2*q));}
    alb=mix(COFA,COFB,m);F0=.05f;ro=.02f+.10f*m;
    for(int i=0;i<NB;i++){const float*b=BL+i*4;float dx=p.x-b[0],dz=p.z-b[1];bao*=1-b[3]*expf(-(dx*dx+dz*dz)/(b[2]*b[2]));}
    float s,e2=Rout(YL,&s)-TH-r;alb=mix(alb,mul(add(COFA,v3(.05f,.022f,.008f)),1.6f),.6f*expf(-fmaxf(e2,0)/.06f));}
  float nl=dot(n,Lw),sh=nl>0?shadow(add(p,mul(n,.012f)),Lw):0,ao=aof(p,n)*bao,nv=cl(-dot(n,rd)),f1=1-nv,fr=f1*f1*f1*f1*f1,F=F0+(1-F0)*fr;
  V r=sub(rd,mul(n,2*dot(rd,n)));
  V dif=mulv(alb,add(mul(KC,cl(nl)*sh*gKI*.11f),mul(hemi(n),ao)));
  float rm=cl(dot(n,Rmw)+.15f);dif=add(dif,mul(RC,rm*rm*(.03f+.5f*fr)*ao*gRI*.05f));
  V sp;
  if(id==2&&depth==0){float a,b,t;int k;V o=add(p,mul(n,.01f));sp=env(r,ro);
    if(bound(o,r,&a,&b)&&trace(o,r,.02f,fminf(b,7),&t,&k)&&k!=2){V q=add(o,mul(r,t));sp=surf(q,nor(q),r,k,1);}
    sp=mul(sp,bao);}
  else{sp=env(r,ro);float oc=ao*(.35f+.65f*ss(-.1f,.35f,dot(r,n)+ao-.6f));sp=mul(sp,oc);}
  return add(mul(dif,1-F),mul(sp,F));}
static void pixel(V ro,V rd,float*c,float*al,float*zt,int*idp){
  float a,b,t,tp=rd.y<-1e-4f?(TBL-ro.y)/rd.y:1e9f;int id=0;*al=0;*zt=1e9f;*idp=0;c[0]=c[1]=c[2]=0;
  if(bound(ro,rd,&a,&b)&&trace(ro,rd,fmaxf(a,0),fminf(b,tp),&t,&id)){V p=add(ro,mul(rd,t));V n=id==2?v3(0,1,0):nor(p);V q=surf(p,n,rd,id,0);c[0]=q.x;c[1]=q.y;c[2]=q.z;*al=1;*zt=t;*idp=id;return;}
  if(tp<1e8f){V p=add(ro,mul(rd,tp)),n=v3(0,1,0);float r=sqrtf(p.x*p.x+p.z*p.z),fade=1-ss(4.5f,12,r);if(fade<=0)return;
    float sh=shadow(add(p,v3(0,.012f,0)),Lw),ao=r<5?aof(p,n):1,nv=cl(-rd.y),f1=1-nv,fr=f1*f1*f1*f1*f1,F=.07f+.93f*fr;
    float pool=expf(-r*r/30);V dif=mulv(TAB,add(mul(KC,Lw.y*sh*gKI*.11f*pool),mul(hemi(n),ao*pool)));V r2=v3(rd.x,-rd.y,rd.z);V sp=mul(env(r2,.25f),.35f*ao*pool);
    float ta,tb,t2;int k;if(bound(p,r2,&ta,&tb)&&trace(add(p,v3(0,.01f,0)),r2,fmaxf(ta,.02f),tb,&t2,&k)){V q=add(p,mul(r2,t2));float fo=expf(-(q.y-TBL)*1.5f);V s2=surf(q,k==2?v3(0,1,0):nor(q),r2,k,1);sp=mix(sp,s2,fo*.85f);}
    V q=add(mul(dif,1-F),mul(sp,F));c[0]=q.x;c[1]=q.y;c[2]=q.z;*al=fade;*zt=tp;*idp=4;}}
// C: f cy at[3] R[9] dist time fall cloud swirl L[3] Rm[3] T[3] kc[3] rc[3] cer[3] cofa[3] cofb[3] tab[3] sau[3] KI TI RI sky
void cup(float*fb,float*zb,float*idb,int W,int H,const float*C,const float*blobs,int nb){
  float f=C[0],cy=C[1];V at=v3(C[2],C[3],C[4]);const float*R=C+5;float dist=C[14];gT=C[15];gFall=C[16];gCloud=C[17];gSwirl=C[18];
  Lw=nrm(v3(C[19],C[20],C[21]));Rmw=nrm(v3(C[22],C[23],C[24]));Tw=nrm(v3(C[25],C[26],C[27]));KC=v3(C[28],C[29],C[30]);RC=v3(C[31],C[32],C[33]);
  CER=v3(C[34],C[35],C[36]);COFA=v3(C[37],C[38],C[39]);COFB=v3(C[40],C[41],C[42]);TAB=v3(C[43],C[44],C[45]);SAU=v3(C[46],C[47],C[48]);gKI=C[49];gTI=C[50];gRI=C[51];gSky=C[52];
  V cu=v3(R[0],R[1],R[2]),cv=v3(R[3],R[4],R[5]),cw=v3(R[6],R[7],R[8]);   // camera axes in world (rows of R)
  Ux=nrm(crs(v3(0,1,0),Lw));Vx=crs(Lw,Ux);U2=nrm(crs(v3(0,1,0),Rmw));V2=crs(Rmw,U2);U3=nrm(crs(Tw,cw));V3=crs(Tw,U3);
  NB=nb;BL=blobs;V ro=add(at,mul(cw,-dist));
  float*col=malloc((size_t)W*H*4*sizeof(float));
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){float dx=(x-W*.5f)/f,dy=(cy-y)/f,il=1/sqrtf(dx*dx+dy*dy+1);V rd=mul(add(add(mul(cu,dx),mul(cv,dy)),cw),il);
    float c[3],al,t;int id;pixel(ro,rd,c,&al,&t,&id);float*o=col+4*((size_t)y*W+x);o[0]=c[0];o[1]=c[1];o[2]=c[2];o[3]=al;zb[y*W+x]=t<1e8f?t*il:1e9f;idb[y*W+x]=id;}
  // more samples where neighbours disagree
  unsigned char*fl=calloc((size_t)W*H,1);
  #define LUM(o) (sqrtf(fminf(1,(o)[0]*.3f+(o)[1]*.6f+(o)[2]*.1f))*(o)[3])
  for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){size_t i=(size_t)y*W+x;float l=LUM(col+4*i),m=0;static const int nb4[4][2]={{1,0},{-1,0},{0,1},{0,-1}};int e=0;
    for(int k=0;k<4;k++){size_t j=i+nb4[k][0]+nb4[k][1]*W;float d=fabsf(LUM(col+4*j)-l);if(d>m)m=d;if(idb[j]!=idb[i])e=1;}
    if(e||m>.035f)fl[i]=1;}
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){size_t i=(size_t)y*W+x;if(!fl[i])continue;static const float of[4][2]={{.375f,.125f},{-.125f,.375f},{-.375f,-.125f},{.125f,-.375f}};
    float*o=col+4*i,a0=o[0]*o[3],a1=o[1]*o[3],a2=o[2]*o[3],a3=o[3];
    for(int k=0;k<4;k++){float dx=(x+of[k][0]-W*.5f)/f,dy=(cy-y-of[k][1])/f,il=1/sqrtf(dx*dx+dy*dy+1);V rd=mul(add(add(mul(cu,dx),mul(cv,dy)),cw),il);float c[3],al,t;int id;pixel(ro,rd,c,&al,&t,&id);a0+=c[0]*al;a1+=c[1]*al;a2+=c[2]*al;a3+=al;}
    a3/=5;if(a3>1e-4f){o[0]=a0/5/a3;o[1]=a1/5/a3;o[2]=a2/5/a3;}o[3]=a3;}
  for(size_t i=0;i<(size_t)W*H;i++){float*o=col+4*i,*q=fb+3*i;q[0]+=(o[0]-q[0])*o[3];q[1]+=(o[1]-q[1])*o[3];q[2]+=(o[2]-q[2])*o[3];}
  free(col);free(fl);}
