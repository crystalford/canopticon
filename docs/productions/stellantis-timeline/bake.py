# The line: one carrier = one month. usage: scene.py <shot> <out.png> <w> <h> <samples>
import bpy,sys,math,random,datetime
from mathutils import Vector
OUT,W,H,S,WHAT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5].split(',')
out=OUT
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=S; sc.cycles.use_denoising=True
sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=2; sc.cycles.glossy_bounces=3; sc.cycles.sample_clamp_indirect=4
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.filepath=out
sc.view_settings.view_transform='AgX'
try: sc.view_settings.look='AgX - Medium High Contrast'
except Exception as e: print(e)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0025,.004,.008,1)
def mat(n,col,rough=.4,metal=0,emit=None,es=0,coat=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.05
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    return m
def cube(loc,dim,m,bev=0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=dim; o.data.materials.append(m)
    if bev:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def area(loc,at,sx,sy,pw,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=pw; l.color=col
    o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def font(n): return bpy.data.fonts.load('/root/.fonts/Geist-%s.ttf'%n)
FB,FS=font('Bold'),font('SemiBold')
def text(s,loc,size,m,rot=(0,0,0),f=None,al='LEFT'):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.font=f or FS; c.align_x=al
    o=bpy.data.objects.new('t',c); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; c.materials.append(m); return o
def cam(loc,at,lens,focus,f):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.sensor_fit='HORIZONTAL'; c.sensor_width=24; c.dof.use_dof=True; c.dof.focus_distance=(Vector(focus)-Vector(loc)).length; c.dof.aperture_fstop=f; c.clip_end=600
    o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.camera=o
# ---- materials
def concrete():
    m=mat('concrete',(.05,.055,.062),.3); nt=m.node_tree; b=nt.nodes['Principled BSDF']
    tc=nt.nodes.new('ShaderNodeNewGeometry'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.55; n.inputs['Detail'].default_value=8
    r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.68; r.inputs[3].default_value=.12; r.inputs[4].default_value=.46
    nt.links.new(tc.outputs['Position'],n.inputs['Vector']); nt.links.new(n.outputs['Fac'],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Roughness'])
    return m
conc=concrete(); steel=mat('steel',(.30,.33,.37),.32,.9); dsteel=mat('dst',(.06,.07,.085),.42,.8)
paint=mat('paint',(.42,.46,.52),.28,.75,coat=1); glass=mat('glass',(.006,.008,.011),.16); tyre=mat('tyre',(.012,.012,.013),.75); rim=mat('rim',(.45,.47,.5),.25,1)
white=mat('white',(.75,.8,.88),.6,emit=(.75,.85,1),es=.9); dim=mat('dim',(.35,.4,.47),.7,emit=(.6,.75,1),es=.22)
tube_on=mat('on',(1,1,1),.5,emit=(.80,.90,1),es=16); tube_off=mat('off',(.05,.055,.06),.4)
red=mat('tail',(.3,.01,.01),.2,emit=(1,.05,.03),es=1.2)
cob=mat('cob',(.02,.07,.45),.22,0,emit=(.03,.14,1),es=.95,coat=1); cobt=mat('cobt',(.3,.5,1),.4,emit=(.45,.68,1),es=3.2)
# ---- a plain coupe, lofted from side profiles (generic: no maker's shape)
def lerp(a,x):
    for (x0,y0),(x1,y1) in zip(a,a[1:]):
        if x<=x1:
            t=(x-x0)/(x1-x0); t=t*t*(3-2*t); return y0+(y1-y0)*t
    return a[-1][1]
L=2.35
belt=[(-L,.70),(-2.2,.86),(-1.2,.93),(0,.90),(1.0,.86),(1.9,.76),(L,.58)]
half=[(-L,.70),(-2.1,.88),(-1.2,.95),(0,.91),(1.2,.94),(2.0,.86),(L,.62)]
roof=[(-1.95,.0),(-1.55,.12),(-.85,.44),(-.25,.52),(.25,.46),(1.05,.04),(1.12,.0)]
def car_mesh():
    xs=[-L+2*L*i/56 for i in range(57)]; v=[];f=[]
    ring=[(1,.22),(1.0,.42),(1.03,.62),(.98,.86),(.90,.97),(.62,1.03),(.3,1.06),(0,1.07)]
    R=ring+[(-a,b) for a,b in reversed(ring[:-1])]
    for x in xs:
        h=lerp(belt,x); y=lerp(half,x)
        for a,b in R: v.append((x,a*y,.24+(h-.24)*max(0,(b-.22)/.85)))
    n=len(R)
    for i in range(len(xs)-1):
        for j in range(n-1): f.append((i*n+j,(i+1)*n+j,(i+1)*n+j+1,i*n+j+1))
    f.append(tuple(range(n))[::-1]); f.append(tuple((len(xs)-1)*n+j for j in range(n)))
    f+= [(i*n,i*n+n-1,(i+1)*n+n-1,(i+1)*n) for i in range(len(xs)-1)]
    me=bpy.data.meshes.new('body'); me.from_pydata(v,[],f); me.update(); return me
def cabin_mesh():
    xs=[-1.95+3.07*i/30 for i in range(31)]; v=[];f=[]
    P=[(1,0),(.96,.35),(.88,.72),(.76,.93),(.5,1),(0,1.02),(-.5,1),(-.76,.93),(-.88,.72),(-.96,.35),(-1,0)]
    for x in xs:
        h=lerp(roof,x); b=lerp(belt,x)*1.0-.03; y=lerp(half,x)*.86
        for a,c in P: v.append((x,a*y*(1-.16*c*min(1,h/.4)),b+c*h))
    n=len(P)
    for i in range(30):
        for j in range(n-1): f.append((i*n+j,(i+1)*n+j,(i+1)*n+j+1,i*n+j+1))
    me=bpy.data.meshes.new('cab'); me.from_pydata(v,[],f); me.update(); return me
body=car_mesh(); body.materials.append(paint)
cab=cabin_mesh(); cab.materials.append(glass); cab.materials.append(paint)
for p in cab.polygons:
    c=p.center
    if -.95<c.x<.42 and c.z>1.27: p.material_index=1
    if -1.02<c.x<-.86 : p.material_index=1
for me in (body,cab):
    for p in me.polygons: p.use_smooth=True
bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.36,depth=.27); wt=bpy.context.object; wt.data.materials.append(tyre); bm=wt.modifiers.new('b','BEVEL'); bm.width=.04; bm.segments=3; bpy.ops.object.modifier_apply(modifier='b'); wm=wt.data; bpy.data.objects.remove(wt)
bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.245,depth=.285); wt=bpy.context.object; wt.data.materials.append(rim); rm=wt.data; bpy.data.objects.remove(wt)
def inst(me,loc,rot=(0,0,0)):
    o=bpy.data.objects.new('i',me); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; return o
arch=mat('arch',(.004,.004,.005),.9)
bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.43,depth=.1); wt=bpy.context.object; wt.data.materials.append(arch); am=wt.data; bpy.data.objects.remove(wt)
bpy.ops.mesh.primitive_cube_add(size=1); wt=bpy.context.object; wt.scale=(.03,.42,.045); bpy.ops.object.transform_apply(scale=True); wt.data.materials.append(red); tl=wt.data; bpy.data.objects.remove(wt)
Z=.42
def car(y):   # nose points away from us, along +y
    q=(0,0,math.pi/2)
    o=inst(body,(0,y,Z-.08),q); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
    inst(cab,(0,y,Z-.08),q)
    for sx in (-1,1):
        for dy in (-1.42,1.45):
            inst(am,(sx*.875,y+dy,Z+.36),(0,math.pi/2,0)); inst(wm,(sx*.80,y+dy,Z+.30),(0,math.pi/2,0)); inst(rm,(sx*.80,y+dy,Z+.30),(0,math.pi/2,0))
        inst(tl,(sx*.40,y-L-.0,Z+.52),q)
# ---- a carrier: skid + two posts
deck=mat('deck',(.20,.225,.26),.36,.55); led=mat('led',(.5,.6,.8),.4,emit=(.55,.75,1),es=2.2)
P=6.0  # one month
cm=[]
def carrier(y):
    if not cm:
        for loc,dim,mm in [((0,0,.24),(2.16,4.9,.10),deck),((-1.05,0,.33),(.09,4.9,.12),steel),((1.05,0,.33),(.09,4.9,.12),steel),((0,-2.42,.33),(2.18,.08,.12),steel),((0,2.42,.33),(2.18,.08,.12),steel),((0,-2.475,.33),(1.5,.02,.05),led)]+[((sx*.72,d+e,.35),(.42,.10,.14),steel) for sx in (-1,1) for d in (-1.42,1.45) for e in (-.27,.27)]+[((sx*1.05,d,.62),(.09,.09,.52),steel) for sx in (-1,1) for d in (-2.38,2.38)]:
            o=cube((loc[0],loc[1],loc[2]),dim,mm,.015); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='b'); cm.append((o.data,loc)); o.location=(loc[0],loc[1]+y,loc[2])
        return
    for me,l in cm: inst(me,(l[0],l[1]+y,l[2]))
def month(i): # 0 = May 2022
    m=4+i; return ['January','February','March','April','May','June','July','August','September','October','November','December'][m%12],2022+m//12
def hall(y0,y1,lit):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,(y0+y1)/2,0)); o=bpy.context.object; o.scale=(90,y1-y0+120,1); o.data.materials.append(conc)
    ln=y1-y0
    for x in (-.78,.78): cube((x,(y0+y1)/2,.05),(.18,ln,.10),dsteel)          # floor rails
    for x in (-1.62,1.62): cube((x,(y0+y1)/2,.006),(.05,ln,.012),dim)
    k=y0
    while k<y1:
        for x in (-7.4,7.4): cube((x,k,6),(.36,.36,12),dsteel,.02)
        cube((0,k,11.6),(15,.22,.4),dsteel); k+=P*2
    k=y0
    while k<y1:
        on=lit(k)
        for x in (-3.4,3.4):
            cube((x,k,10.4),(.10,3.4,.07),tube_on if on else tube_off); cube((x,k,10.48),(.34,3.6,.05),dsteel)
            if on: area((x,k,10.3),(x*.5,k,0),.6,3.4,on*330,(.78,.88,1))
        k+=P

import os,json,time
from bpy_extras.object_utils import world_to_camera_view as w2c
os.makedirs(OUT,exist_ok=True)
sc.render.use_persistent_data=True; sc.cycles.seed=1
cam((3.1,-13.5,9.0),(.35,16,1.9),38,(0,P*.9,.6),3.2)
C=sc.camera; vl=sc.view_layers[0]
hall(-P*3,P*34,lambda y:.8)
base=[o for o in sc.objects if o is not C]
tubes=[o for o in base if o.type=='MESH' and o.data.materials and o.data.materials[0]==tube_on]; tl_=[o for o in base if o.type=='LIGHT']
f1=area((4.5,P*.6,9),(0,P*1.6,0),3,7,1500,(.66,.80,1)); f2=area((-5.5,P*4,9),(0,P*5,0),3,14,1900,(.55,.72,1))
def state(L):
    for o in tubes+tl_:
        on=L or round(o.location.y/P)%4==0
        if o.type=='LIGHT': o.hide_render=not on; o.data.energy=330*(.8 if L else .34)
        else: o.data.materials[0]=tube_on if on else tube_off
    k=.35 if L else 1
    f1.data.energy=1500*k; f2.data.energy=1900*k
    for o in base: o.hide_render=o.hide_render if o.type=='LIGHT' else False
wm_=bpy.data.materials.new('matte'); wm_.use_nodes=True; nt=wm_.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],ou.inputs[0])
wcol=w.node_tree.nodes['Background'].inputs[0]; W0=tuple(wcol.default_value)
look=sc.view_settings.look
def border(pts,pad):
    q=[w2c(sc,C,Vector(p)) for p in pts]; q=[a for a in q if a.z>.2]
    x0=max(0,min(a.x for a in q)-pad); x1=min(1,max(a.x for a in q)+pad); y0=max(0,min(a.y for a in q)-pad*W/H); y1=min(1,max(a.y for a in q)+pad*W/H)
    X0,X1=int(x0*W),min(W,int(math.ceil(x1*W))); Y0,Y1=int(y0*H),min(H,int(math.ceil(y1*H)))
    if X1-X0<6 or Y1-Y0<6: return None
    r=sc.render; r.use_border=r.use_crop_to_border=True
    r.border_min_x=X0/W; r.border_max_x=X1/W; r.border_min_y=Y0/H; r.border_max_y=Y1/H
    return X0,H-Y1,X1-X0,Y1-Y0
def shoot(name,spp):
    sc.cycles.samples=spp; sc.render.filepath=f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
def matte(name,objs):
    hid=[(o,o.hide_render) for o in sc.objects]
    for o in base: o.hide_render=True
    f1.hide_render=f2.hide_render=True
    vl.material_override=wm_; wcol.default_value=(0,0,0,1); sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'; sc.cycles.use_denoising=False
    shoot(name,40)
    vl.material_override=None; wcol.default_value=W0; sc.view_settings.view_transform='AgX'; sc.view_settings.look=look; sc.cycles.use_denoising=True
    for o,h in hid: o.hide_render=h
def group(mk):
    a=set(sc.objects); mk(); return [o for o in sc.objects if o not in a]
def carrier_objs(): cm.clear(); carrier(0)
G={}
G['carrier']=group(carrier_objs)
def cc(): 
    carrier(0); car(0)
G['car']=group(cc)
root={}
for k,v in G.items():
    e_=bpy.data.objects.new(k,None); sc.collection.objects.link(e_)
    for o in v: o.parent=e_
    root[k]=e_
def show(k):
    for n,v in G.items():
        for o in v: o.hide_render=n!=k
meta={}
def grid(a,b,s):
    y=a;r=[]
    while y<b: r.append(round(y,4)); y+=s*(y+13.5)
    return r
t0=time.time()
U=.030
if 'plates' in WHAT:
    show(None); sc.render.use_border=False
    for n,L in (('BL',1),('BD',0)): state(L); shoot(n,96)
def run(tag,k,L,ys,pts,pad,spp):
    state(L); show(k); m={}
    for i,y in enumerate(ys):
        root[k].location.y=y
        b=border([(a,c+y,d) for a,c,d in pts],pad)
        if not b: continue
        if not os.path.exists(f'{OUT}/{tag}_{i}.png'):
            shoot(f'{tag}_{i}',spp); matte(f'{tag}_{i}m',G[k])
        m[i]=(y,b)
    json.dump(m,open(f'{OUT}/{tag}.json','w')); print('SET',tag,len(m),round(time.time()-t0),flush=True)
box=lambda h,ex=.35:[(x*(1.12+ex),y*(2.5+ex),z) for x in (-1,1) for y in (-1,1) for z in (0,h)]
g1=grid(-7,190,.035); g2=grid(-7,190,.022)
if 'try' in WHAT: g1=g1[::12]; g2=g2[::20]
if 'carD' in WHAT: run('carD','carrier',0,g1,box(.95),.012,S)
if 'carL' in WHAT: run('carL','carrier',1,g1,box(.95),.012,S)
if 'cars' in WHAT: run('cars','car',1,g2,box(1.95),.012,S)
if 'slabs' in WHAT:
    for n,v in (('s19',18.6),('s105',104.6),('s222',222.4),('s159',159)):
        h=v*U; o=cube((-3.7,0,h/2+.02),(1.7,1.7,h),cob,.03); e_=bpy.data.objects.new(n,None); sc.collection.objects.link(e_); o.parent=e_; G[n]=[o]; root[n]=e_
        ys=grid(1,190,.09)
        run(n,n,0,ys,[(-3.7+a,c,d) for a in (-2.4,2.4) for c in (-3,1) for d in (0,h)],.012,S)
if 'jeep' in WHAT:
    # the planned Jeep: a drawn-in-light idea of a car, generic
    belt=[(-L,.95),(-2.25,1.08),(-1.2,1.10),(0,1.08),(1.0,1.07),(1.95,1.0),(L,.78)]
    half=[(-L,.84),(-2.1,.95),(-1.2,.97),(0,.95),(1.2,.97),(2.0,.92),(L,.76)]
    roof=[(-2.2,.0),(-2.05,.42),(-1.6,.66),(-.3,.70),(.35,.62),(1.2,.05),(1.25,.0)]
    gb=car_mesh(); gc=cabin_mesh()
    gh=bpy.data.materials.new('gh'); gh.use_nodes=True; nt=gh.node_tree; nt.nodes.clear(); lw=nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35
    pw=nt.nodes.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.2; mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=.55; mu.inputs[2].default_value=.035
    em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(.16,.42,1,1); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.82,.82,.82,1); ad=nt.nodes.new('ShaderNodeAddShader'); ou=nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(lw.outputs['Facing'],pw.inputs[0]); nt.links.new(pw.outputs[0],mu.inputs[0]); nt.links.new(mu.outputs[0],em.inputs[1]); nt.links.new(em.outputs[0],ad.inputs[0]); nt.links.new(tr.outputs[0],ad.inputs[1]); nt.links.new(ad.outputs[0],ou.inputs[0])
    for me in (gb,gc):
        me.materials.clear(); me.materials.append(gh)
        for p in me.polygons: p.use_smooth=True; p.material_index=0
    wl=wm.copy(); wl.materials.clear(); wl.materials.append(gh)
    e_=bpy.data.objects.new('jeep',None); sc.collection.objects.link(e_); q=(0,0,math.pi/2); objs=[]
    for me,l,r in [(gb,(0,0,.55),q),(gc,(0,0,.55),q)]+[(wl,(sx*.86,dy,.72),(0,math.pi/2,0)) for sx in (-1,1) for dy in (-1.42,1.45)]:
        o=inst(me,l,r); o.parent=e_; objs.append(o)
        if me is gb: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=1
    ln=bpy.data.materials.new('ln'); ln.use_nodes=True; nt=ln.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(.30,.58,1,1); e.inputs[1].default_value=2.6; ou=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],ou.inputs[0])
    def wire(paths,loc,rot=q,r=.010,cyc=False):
        c=bpy.data.curves.new('w','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=1
        for p in paths:
            sp=c.splines.new('POLY'); sp.points.add(len(p)-1); sp.use_cyclic_u=cyc
            for a,b in zip(sp.points,p): a.co=(*b,1)
        o=bpy.data.objects.new('w',c); c.materials.append(ln); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.parent=e_; objs.append(o)
    V=[v.co[:] for v in gb.vertices]; n=15
    wire([V[i*n:(i+1)*n] for i in (0,3,12,24,40,53,56)]+[[V[i*n+j] for i in range(57)] for j in (0,3,5,9,11,14)],(0,0,.55))
    V=[v.co[:] for v in gc.vertices]; n=11
    wire([V[i*n:(i+1)*n] for i in (0,2,7,15,22,30)]+[[V[i*n+j] for i in range(31)] for j in (0,3,7,10)],(0,0,.55))
    ci=lambda r,z:[(r*math.cos(a*math.pi/16),r*math.sin(a*math.pi/16),z) for a in range(32)]
    for sx in (-1,1):
        for dy in (-1.42,1.45): wire([ci(.38,.14),ci(.24,.14),ci(.38,-.14)],(sx*.86,dy,.72),(0,math.pi/2,0),.012,True)
    G['jeep']=objs; show('jeep')
    for o in base: o.hide_render=True
    f1.hide_render=f2.hide_render=True; wcol.default_value=(0,0,0,1); m={}; sc.cycles.transparent_max_bounces=16
    xs=[0] if 'try' in WHAT else [0]+[13*(j/36)**1.6 for j in range(1,37)]
    for i,x in enumerate(xs):
        e_.location=(x,4.6,.12); b=border([(a+x,c+4.6,d) for a in (-1.2,1.2) for c in (-3.3,3) for d in (-.4,2.6)],.02)
        if not b: break
        shoot(f'jeep_{i}',S); m[i]=(x,b)
    json.dump(m,open(f'{OUT}/jeep.json','w'))
print('DONE',round(time.time()-t0),flush=True)
