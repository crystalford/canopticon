# The line: one carrier = one month. usage: scene.py <shot> <out.png> <w> <h> <samples>
import bpy,sys,math,random,datetime
from mathutils import Vector
shot,out,W,H,S=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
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
cob=mat('cob',(.02,.07,.45),.22,0,emit=(.03,.14,1),es=1.15,coat=1); cobt=mat('cobt',(.3,.5,1),.4,emit=(.45,.68,1),es=3.2)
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
LASTCAR=19 # December 2023
def label(i,y,m):
    a,b=month(i)
    text(a,(1.95,y-.1,.012),.66,m,f=FB); text(str(b),(1.95,y-.82,.012),.54,m)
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
def slab(y,h,l1,l2,side=-1,ghost=False):
    x=side*3.7
    o=cube((x,y,h/2+.02),(1.7,1.7,h),cob if not ghost else gm,.03)
    if l1: text(l1,(x+.0,y-.8,h+.95),.95,cobt,(math.pi/2,0,0),FB,'CENTER'); text(l2,(x+.0,y-.8,h+.34),.44,white,(math.pi/2,0,0),FS,'CENTER')
gm=mat('ghost',(.02,.05,.2),.3,emit=(.08,.22,.75),es=.45)
U=.030 # metres a $ million
now={'cars':16.6,'last':20.35,'stop':39.0,'gap':50,'clip':55.35,'future':55.6}[shot]
yo=lambda i:(now-i)*P        # older months are further away
if shot!='future':
    hall(-P*3,P*34,lambda y:1.0 if (now-y/P)<=LASTCAR+1 else (.34 if round((now-y/P)*1)%4==0 else 0))
    for i in range(0,int(now)+4):
        y=yo(i)
        if y<-P*2.5: continue
        carrier(y)
        if i<=LASTCAR: car(y)
        label(i,y,white if (i in(LASTCAR,int(now)) ) else dim)
    for i,v,a,b in [(10.95,18.6,'$19 million','paid by March 2023'),(22.95,104.6,'$105 million','paid by March 2024'),(34.95,222.4,'$222 million','paid by March 2025')]:
        y=yo(i)
        if y>P*1.2: slab(y,v*U,a if (now-i)<9 else '',b)
    if shot!='cars': area((4.5,P*.6,9),(0,P*1.6,0),3,7,1500,(.66,.80,1)); area((-5.5,P*4,9),(0,P*5,0),3,14,1900,(.55,.72,1))
    cam((3.1,-13.5,9.0),(.35,16,1.9),38,(0,P*.9,.6),3.2)
else:
    # turned round: the next three years, coming towards us
    z=lambda i:(i-now)*P
    hall(-P*3,P*44,lambda y:.34 if round(y/P)%4==0 else 0)
    for i in range(54,92):
        y=z(i); 
        if y<-P*2: continue
        carrier(y); label(i,y,white if i in(56,74) else dim)
    for k,i in enumerate((60,72,84)): slab(z(i),159*U,('Up to $159 million','','')[k],('2027','2028','2029')[k])
    area((4.5,P*.6,9),(0,P*1.6,0),3,7,1500,(.66,.80,1)); area((-5.5,P*4,9),(0,P*5,0),3,14,1900,(.55,.72,1))
    cam((3.1,-13.5,9.0),(.35,16,1.9),38,(0,P*.9,.6),3.2)
if shot=='clip':
    m=bpy.data.materials.new('scr'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=bpy.data.images.load('/tmp/line/joly.png')
    b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Roughness'].default_value=.3; nt.links.new(tx.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.25
    sw=9.4; sh=sw*9/16; at=(.9,P*2.6,5.35)
    bpy.ops.mesh.primitive_plane_add(size=1,location=at,rotation=(math.radians(82),0,math.radians(5))); o=bpy.context.object; o.scale=(sw,sh,1); o.data.materials.append(m)
    cube((at[0],at[1]+.14,at[2]+.02),(sw+.22,.12,sh+.22),dsteel,.03,(math.radians(-8),0,math.radians(5)))
    for dx in (-3.2,3.2): cube((at[0]+dx,at[1]+.3+dx*.087,9.6),(.05,.05,4.2),steel)
# depth for haze
vl=sc.view_layers[0]; vl.use_pass_mist=True; w.mist_settings.start=10; w.mist_settings.depth=150
sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER' if False else 'PNG'
bpy.ops.render.render(write_still=True)
