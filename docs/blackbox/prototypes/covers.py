"""Reference drawings for Canopticon covers (design pass, 2026-11-29).
Each motif is a function returning one self-contained SVG, 400x250.
Port to site/pages/covers.ts; colours become tokens. Marks on a label:
* lit (cobalt), ! failing (brick), ? missing or unknown (dashed)."""
import html, math, hashlib
INK='#12151c'; BODY='#3a4150'; MUT='#6b7382'; LINE='#9aa3b5'; SOFT='#cdd3de'
COB='#2f55d4'; COBI='#1f44be'; BR='#c9432b'; BRI='#9e321b'; BRS='#fbe3dc'
WASH={'blue':('#f1f5ff','#d3defc'),'violet':('#f6f2ff','#dbcffa'),'teal':('#ecfaf5','#c2e6da'),'rose':('#fff3ef','#f3d1c6'),'paper':('#ffffff','#ffffff'),'ground':('#f3f5f8','#e3e7ef')}
F='font-family="Geist,system-ui,sans-serif"'
E=html.escape
def mk(t):
    if t and t[0] in '*!?': return t[1:], {'*':'hot','!':'bad','?':'ghost'}[t[0]]
    return t,''
def tw(t,size,w=500): return len(t)*size*(0.565 if w>=600 else 0.535)
def T(x,y,t,size=14,fill=BODY,w=500,anchor='start',maxw=None,ls=None):
    if maxw and tw(t,size,w)>maxw: size=max(9.5,size*maxw/tw(t,size,w))
    l=f' letter-spacing="{ls}"' if ls else ''
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size:.1f}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}"{l} {F}>{E(t)}</text>'
def chip(u,x,y,t,kind='',size=14,anchor='start',maxw=None):
    if maxw and tw(t,size)+26>maxw: size=max(10,size*(maxw-26)/tw(t,size))
    w=round(tw(t,size,600 if kind=='hot' else 500)+26); h=round(size+15)
    if anchor=='middle': x-=w/2
    if anchor=='end': x-=w
    r=h/2 if kind in('hot','bad') else 10
    if kind=='hot': b=f'<rect x="{x:.0f}" y="{y+3}" width="{w}" height="{h}" rx="{r}" fill="{COB}" opacity=".32" filter="url(#gl{u})"/><rect x="{x:.0f}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#hot{u})"/>'; tc='#fff'
    elif kind=='bad': b=f'<rect x="{x:.0f}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{BRS}" stroke="#efb9aa" stroke-width="1"/>'; tc=BRI
    elif kind=='ghost': b=f'<rect x="{x:.0f}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="none" stroke="{LINE}" stroke-width="1.5" stroke-dasharray="4 4"/>'; tc=MUT
    else: b=f'<rect x="{x:.0f}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="#fff" filter="url(#sh{u})"/>'; tc=INK
    return b+T(x+w/2,y+h/2+size*.355,t,size,tc,600 if kind=='hot' else 500,'middle'),w,h
def arrow(x1,y1,x2,y2,col=COB,wd=2):
    a=math.atan2(y2-y1,x2-x1); hx,hy=x2-7*math.cos(a),y2-7*math.sin(a)
    px,py=5*math.cos(a+math.pi/2),5*math.sin(a+math.pi/2)
    return f'<path d="M{x1:.1f} {y1:.1f}L{hx:.1f} {hy:.1f}" stroke="{col}" stroke-width="{wd}" stroke-linecap="round"/><path d="M{x2:.1f} {y2:.1f}L{hx+px:.1f} {hy+py:.1f}L{hx-px:.1f} {hy-py:.1f}z" fill="{col}"/>'
def dot(u,x,y,r,kind=''):
    if kind=='hot': return f'<circle cx="{x}" cy="{y}" r="{r+9}" fill="{COB}" opacity=".38" filter="url(#gl{u})"/><circle cx="{x}" cy="{y}" r="{r}" fill="url(#hot{u})"/><circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>'
    if kind=='bad': return f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#bad{u})"/>'
    if kind=='ghost': return f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{LINE}" stroke-width="1.5" stroke-dasharray="3 3"/>'
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" stroke="{INK}" stroke-width="2.8"/>'
GLOW={'blue':'#7fa2ff','violet':'#a78bfa','teal':'#5fd0bd','rose':'#f29a86','paper':'#ffffff','ground':'#b9c3d6'}
def frame(u,body,wash,label,vb='14 9 372 232'):
    a,b=WASH[wash]
    light='' if wash=='paper' else f'<rect width="400" height="250" fill="url(#hi{u})"/><circle cx="356" cy="236" r="150" fill="{GLOW[wash]}" opacity=".16" filter="url(#bl{u})"/><rect width="400" height="250" fill="url(#dp{u})" mask="url(#dm{u})"/>'
    return (f'<svg viewBox="{vb}" role="img" aria-label="{E(label)}"><defs>'
      f'<linearGradient id="w{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'
      f'<radialGradient id="hi{u}" cx=".12" cy="0" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
      f'<linearGradient id="hot{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#739bff"/><stop offset="1" stop-color="#2242c4"/></linearGradient>'
      f'<linearGradient id="bad{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f08a72"/><stop offset="1" stop-color="#b6371f"/></linearGradient>'
      f'<filter id="gl{u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>'
      f'<filter id="bl{u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>'
      f'<filter id="sh{u}" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#1b2540" flood-opacity=".11"/></filter>'
      f'<pattern id="dp{u}" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1" fill="{INK}" opacity=".12"/></pattern>'
      f'<radialGradient id="dg{u}" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="dm{u}"><rect width="400" height="250" fill="url(#dg{u})"/></mask>'
      f'</defs><rect width="400" height="250" fill="url(#w{u})"/>{light}{body}</svg>')
def card(u,x,y,w,h,rx=14,op=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="#fff" opacity="{op}" filter="url(#sh{u})"/>'

# ---- motifs -------------------------------------------------------------
def count(u,n,m,big,l1,l2=''):
    cols=5 if m<=25 else 10; rows=math.ceil(m/cols); s=30 if cols==5 else 17; r=10 if cols==5 else 5.5
    x0=46; y0=125-(rows-1)*s/2; lit=set([cols+3] if n==1 else range(n)); o=''
    for i in range(m):
        x=x0+(i%cols)*s; y=y0+(i//cols)*s
        o+=dot(u,x,y,r,'hot') if i in lit else f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" stroke="{SOFT}" stroke-width="1.5"/>'
    tx=x0+cols*s+14
    bs=min(50,50*(376-tx)/tw(big,50,700)); return o+T(tx,128,big,bs,INK,700,ls=-bs*.045)+T(tx+2,154,l1,14,BODY,maxw=378-tx)+(T(tx+2,173,l2,14,BODY,maxw=378-tx) if l2 else '')
def curve(u,a,b,c,d,e):
    (a,_),(b,_),(c,_),(d,_),(e,_)=map(mk,(a,b,c,d,e))
    o=f'<path d="M30 80H96C136 80 136 172 176 172H252C292 172 292 88 332 88H370V250H30z" fill="{INK}" opacity=".035"/>'
    o+=f'<path d="M30 80H96C136 80 136 172 176 172H252" fill="none" stroke="{INK}" stroke-width="3.5" stroke-linecap="round"/><path d="M252 172C292 172 292 88 332 88H370" fill="none" stroke="url(#bad{u})" stroke-width="3.5" stroke-linecap="round"/>'
    o+=dot(u,96,80,6,'hot')+dot(u,252,172,6.5,'bad')
    return o+T(30,62,a,14,BODY)+T(104,106,b,14,COBI,600,'end')+T(170,200,c,14,BODY,500,'middle')+T(246,200,d,14,BRI,600,maxw=130)+T(370,70,e,14,BRI,600,'end')
def late(u,a,b,c):
    (c,_)=mk(c)
    o=f'<path d="M30 176H232C292 176 300 82 370 78V250H30z" fill="{INK}" opacity=".035"/><path d="M30 176H232" fill="none" stroke="{INK}" stroke-width="3.5" stroke-linecap="round"/><path d="M232 176C292 176 300 82 370 78" fill="none" stroke="url(#bad{u})" stroke-width="3.5" stroke-linecap="round"/>'
    return o+dot(u,232,176,6,'hot')+T(30,158,a,14,BODY)+T(232,204,b,14,COBI,600,'middle')+T(370,60,c,14,BRI,600,'end')
def bars(u,*rows):
    n=len(rows); gap=(250-40)/n; o=''
    for i,(lab,note,val) in enumerate(rows):
        lab,k=mk(lab); y=30+i*gap+gap/2; bh=22
        wd=max(30,312*val/100)
        o+=T(44,y-11,lab,15,INK,600 if k=='hot' else 500,maxw=312)
        o+=f'<rect x="44" y="{y:.0f}" width="312" height="{bh}" rx="11" fill="#fff" opacity=".55"/>'
        if k=='hot': o+=f'<rect x="44" y="{y+4:.0f}" width="{wd:.0f}" height="{bh}" rx="11" fill="{COB}" opacity=".34" filter="url(#gl{u})"/><rect x="44" y="{y:.0f}" width="{wd:.0f}" height="{bh}" rx="11" fill="url(#hot{u})"/>'
        elif k=='bad': o+=f'<rect x="44" y="{y:.0f}" width="{wd:.0f}" height="{bh}" rx="11" fill="url(#bad{u})"/>'
        elif k=='ghost': o+=f'<rect x="45" y="{y+1:.0f}" width="{wd:.0f}" height="{bh-2}" rx="10" fill="none" stroke="{LINE}" stroke-width="1.5" stroke-dasharray="4 4"/>'
        else: o+=f'<rect x="44" y="{y:.0f}" width="{wd:.0f}" height="{bh}" rx="11" fill="{INK}" opacity=".78"/>'
        if note:
            inside=wd>tw(note,13.5,600)+30
            if inside and k!='ghost': o+=T(44+wd-13,y+15.5,note,13.5,'#fff',600,'end')
            else: o+=T(44+wd+10,y+15.5,note,13.5,BRI if k=='bad' else COBI if k=='hot' else BODY,500,maxw=346-wd)
    return o
def balance(u,heavy,light,cap=''):
    heavy,hk=mk(heavy); light,lk=mk(light)
    o=f'<path d="M84 176L316 124" stroke="{INK}" stroke-width="4" stroke-linecap="round"/><path d="M200 150l24 50h-48z" fill="{INK}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
    c1,w1,h1=chip(u,100,176-9-34,heavy,hk or 'bad',15,'middle',maxw=170); c2,w2,h2=chip(u,304,124-8-30,light,lk,15,'middle',maxw=170)
    return o+c1+c2+(T(200,232,cap,13.5,BODY,500,'middle') if cap else '')
def chain(u,*nodes,weak=False):
    n=len(nodes); xs=[48+i*(304/(n-1)) for i in range(n)]; y=126; o=''
    for i in range(n-1):
        t2,k2=mk(nodes[i+1])
        if weak or k2=='ghost': o+=f'<path d="M{xs[i]+15:.0f} {y}H{xs[i+1]-15:.0f}" stroke="{BR if weak else LINE}" stroke-width="2.2" stroke-dasharray="3 6" stroke-linecap="round"/>'
        else: o+=arrow(xs[i]+15,y,xs[i+1]-16,y,COB if k2!='bad' else BR,2.6)
    for i,t in enumerate(nodes):
        t,k=mk(t); o+=dot(u,round(xs[i]),y,11,k)
        an='start' if i==0 else 'end' if i==n-1 else 'middle'; dx=-9 if i==0 else 9 if i==n-1 else 0
        up=i%2==0; col=COBI if k=='hot' else BRI if k=='bad' else MUT if k=='ghost' else INK
        o+=T(xs[i]+dx-(2 if i==0 else -2 if i==n-1 else 0),y-27 if up else y+40,t,15,col,600 if k in('hot','bad') else 500,an,maxw=(296/(n-1))*1.75 if 0<i<n-1 else 190)
    return o
def hub(u,centre,*sats,linked=False,ring=False):
    centre,_=mk(centre); cx,cy=200,122; n=len(sats); o=''
    if ring: o+=f'<circle cx="{cx}" cy="{cy}" r="58" fill="#fff" opacity=".45"/><circle cx="{cx}" cy="{cy}" r="58" fill="none" stroke="{INK}" stroke-width="1.6" stroke-dasharray="2 6" stroke-linecap="round"/>'
    pts=[]
    for i,t in enumerate(sats):
        a=-math.pi/2+2*math.pi*i/n+(0.45 if n%2==0 else 0); pts.append((cx+146*math.cos(a),cy+90*math.sin(a),t))
    for x,y,t in pts:
        t,k=mk(t); solid=linked and k!='ghost'
        o+=f'<path d="M{cx} {cy}L{x:.0f} {y:.0f}" stroke="{COB if solid else LINE}" stroke-width="{2 if solid else 1.6}" {"" if solid else "stroke-dasharray=\"3 6\""} stroke-linecap="round"/>'
    for x,y,t in pts:
        t,k=mk(t); o+=chip(u,x,y-14,t,k,13.5,'middle',maxw=120)[0]
    return o+chip(u,cx,cy-16,centre,'hot',15.5,'middle',maxw=150)[0]
def scale(u,segs,marks):
    x=36; o=''; total=328
    for lab,frac in segs:
        lab,k=mk(lab); wd=total*frac
        if k=='ghost': o+=f'<rect x="{x+3:.0f}" y="118" width="{wd-6:.0f}" height="16" rx="8" fill="none" stroke="{LINE}" stroke-width="1.5" stroke-dasharray="4 4"/>'
        else: o+=f'<rect x="{x:.0f}" y="118" width="{wd:.0f}" height="16" rx="8" fill="url(#{"bad" if k=="bad" else "hot"}{u})"/>'
        o+=T(x+wd/2,166,lab,14,BRI if k=='bad' else MUT if k=='ghost' else COBI,600,'middle',maxw=wd+10)
        x+=wd
    for frac,lab in marks:
        lab,k=mk(lab); mx=36+total*frac
        o+=f'<path d="M{mx:.0f} 104V140" stroke="{BRI if k=="bad" else INK}" stroke-width="2" stroke-linecap="round"/>'+(f'<circle cx="{mx:.0f}" cy="126" r="9" fill="{INK}"/>' if not k else '')+T(mx,92,lab,19,BRI if k=='bad' else INK,700,'middle',ls=-.6)
    return o
def versus(u,lt,litems,rt,ritems):
    def rows(items):
        out=[[]]; x=44
        for it in items:
            t,k=mk(it); w=round(tw(t,13.5,600 if k=='hot' else 500)+26)
            if x+w>358 and out[-1]: out.append([]); x=44
            out[-1].append((t,k,x)); x+=w+8
        return out
    bands=[(lt,rows(litems),False),(rt,rows(ritems),True)]
    hs=[42+len(r)*38 for _,r,_ in bands]; y=125-(sum(hs)+12)/2; o=''
    for (title,rws,lit),h in zip(bands,hs):
        o+=card(u,28,round(y),344,h,14,1 if lit else .55)+T(46,y+27,title,14,COBI if lit else MUT,600,maxw=300)
        for j,row in enumerate(rws):
            for t,k,x in row:
                c,w,hh=chip(u,x,round(y+38+j*38),t,k,13.5)
                if not k: c=c.replace('fill="#fff" filter="url(#sh'+u+')"','fill="#eef1f7"')
                o+=c
        y+=h+12
    return o
def gap(u,left,right,mid):
    left,_=mk(left); right,_=mk(right); mid,k=mk(mid)
    o=card(u,26,68,122,114)+card(u,252,68,122,114)
    o+=T(87,131,left,15.5,INK,600,'middle',maxw=106)+T(313,131,right,15.5,INK,600,'middle',maxw=106)
    if k=='hot': o+=arrow(156,125,244,125,COB,2.8)+T(200,104,mid,14,COBI,600,'middle',maxw=100)
    elif k=='bad': o+=f'<path d="M156 125H186M214 125H244" stroke="{BR}" stroke-width="2.8" stroke-linecap="round"/><path d="M192 116l16 18M208 116l-16 18" stroke="{BR}" stroke-width="2.8" stroke-linecap="round"/>'+T(200,100,mid,14,BRI,600,'middle',maxw=100)
    else: o+=f'<path d="M156 125H244" stroke="{LINE}" stroke-width="2.4" stroke-dasharray="3 7" stroke-linecap="round"/>'+T(200,104,mid,14,MUT,500,'middle',maxw=100)
    return o
def stack(u,*layers):
    n=len(layers); h=min(44,170/n); y=125-n*h/2-(n-1)*4; o=''
    for i,t in enumerate(layers):
        t,k=mk(t); wd=200+i*36; x=200-wd/2
        if k=='ghost': o+=f'<rect x="{x:.0f}" y="{y:.0f}" width="{wd}" height="{h:.0f}" rx="12" fill="none" stroke="{LINE}" stroke-width="1.6" stroke-dasharray="5 5"/>'
        elif k=='hot': o+=f'<rect x="{x:.0f}" y="{y+4:.0f}" width="{wd}" height="{h:.0f}" rx="12" fill="{COB}" opacity=".3" filter="url(#gl{u})"/><rect x="{x:.0f}" y="{y:.0f}" width="{wd}" height="{h:.0f}" rx="12" fill="url(#hot{u})"/>'
        elif k=='bad': o+=f'<rect x="{x:.0f}" y="{y:.0f}" width="{wd}" height="{h:.0f}" rx="12" fill="{BRS}" stroke="#efb9aa"/>'
        else: o+=f'<rect x="{x:.0f}" y="{y:.0f}" width="{wd}" height="{h:.0f}" rx="12" fill="#fff" stroke="rgba(18,21,28,.08)"/>'
        o+=T(200,y+h/2+5,t,14.5,'#fff' if k=='hot' else BRI if k=='bad' else MUT if k=='ghost' else INK,600 if k else 500,'middle',maxw=wd-24); y+=h+8
    return o
def split(u,src,a,b):
    c,sw,h=chip(u,30,109,src,'',15.5,maxw=150); o=c; x0=30+sw+6
    for y,(cap,t) in ((70,a),(180,b)):
        t,k=mk(t); col=COB if k=='hot' else BR if k=='bad' else LINE
        o+=f'<path d="M{x0} 125C{x0+44} 125 {x0+30} {y} {x0+76} {y}" fill="none" stroke="{col}" stroke-width="2.6" stroke-linecap="round"/>'
        o+=chip(u,x0+84,y-16,t,k,15,maxw=372-x0-84)[0]+T(x0+88,y-24 if y<125 else y+34,cap,13,COBI if k=='hot' else BRI if k=='bad' else MUT,500)
    return o
def equation(u,parts,result):
    plain=result.startswith('~'); result,rk=mk(result.lstrip('~')); o=''; x=34; y=64; size=15.5
    for p in parts:
        if p in '+−>=': o+=T(x+3,y+22,p,21,COB,600); x+=26; continue
        t,k=mk(p); c,w,h=chip(u,x,y,t,k,size,maxw=330)
        if x+w>370: x=34; y+=44; c,w,h=chip(u,x,y,t,k,size,maxw=330)
        o+=c; x+=w+10
    y2=y+66
    o+=arrow(36,y2,66,y2,COB,2.6)
    return o+chip(u,76,y2-17,result,rk or ('' if plain else 'hot'),16.5,maxw=290)[0]
def tracks(u,top,bottom,gaplab,lit=False,endlit=False):
    o=''; gaplab,gk=mk(gaplab)
    if top:
        o+=T(36,74,top,14,INK,600)+f'<path d="M36 90H364" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>'; yb=156
    else: yb=128
    col=COB if lit else LINE
    o+=T(36,yb-16,bottom,14,INK if not top else BODY,600 if not top else 500)
    o+=f'<path d="M36 {yb}H132" stroke="{INK}" stroke-width="6" stroke-linecap="round"/><path d="M290 {yb}H364" stroke="{COB if (lit or endlit) else INK}" stroke-width="6" stroke-linecap="round"/>'
    o+=f'<path d="M148 {yb}H274" stroke="{col}" stroke-width="{3 if lit else 2}" stroke-dasharray="{"1 9" if lit else "3 8"}" stroke-linecap="round"/>'
    return o+T(211,yb+28,gaplab,13.5,COBI if lit else MUT,600 if lit else 500,'middle',maxw=180)
def funnel(u,*stages):
    n=len(stages); h=min(30,(250-52)/n-6); y=125-(n*(h+6)-6)/2; o=''
    for i,t in enumerate(stages):
        t,k=mk(t); wd=330-i*(210/(n-1)); x=36
        if k=='ghost': o+=f'<rect x="{x}" y="{y:.0f}" width="{wd:.0f}" height="{h:.0f}" rx="{h/2:.0f}" fill="none" stroke="{LINE}" stroke-width="1.5" stroke-dasharray="4 4"/>'
        elif k=='hot': o+=f'<rect x="{x}" y="{y+3:.0f}" width="{wd:.0f}" height="{h:.0f}" rx="{h/2:.0f}" fill="{COB}" opacity=".3" filter="url(#gl{u})"/><rect x="{x}" y="{y:.0f}" width="{wd:.0f}" height="{h:.0f}" rx="{h/2:.0f}" fill="url(#hot{u})"/>'
        else: o+=f'<rect x="{x}" y="{y:.0f}" width="{wd:.0f}" height="{h:.0f}" rx="{h/2:.0f}" fill="#fff" stroke="rgba(18,21,28,.08)"/>'
        o+=T(x+16,y+h/2+4.8,t,13.5,'#fff' if k=='hot' else MUT if k=='ghost' else INK,600 if k=='hot' else 500,maxw=wd-28); y+=h+6
    return o
def diverge(u,up,down,x):
    up,uk=mk(up); down,dk=mk(down)
    cu=f'url(#bad{u})' if uk=='bad' else f'url(#hot{u})' if uk=='hot' else INK; cd=f'url(#bad{u})' if dk=='bad' else f'url(#hot{u})' if dk=='hot' else INK
    o=f'<path d="M36 128C120 128 150 126 364 62" fill="none" stroke="{cu}" stroke-width="4" stroke-linecap="round"/><path d="M36 128C120 128 150 132 364 190" fill="none" stroke="{cd}" stroke-width="4" stroke-linecap="round"/>'
    o+=f'<circle cx="36" cy="128" r="6" fill="{INK}"/>'
    return o+T(364,46,up,15,BRI if uk=='bad' else COBI if uk=='hot' else INK,600,'end')+T(364,216,down,15,BRI if dk=='bad' else COBI if dk=='hot' else INK,600,'end')+T(36,154,x,13,MUT)
def bell(u,peak,tail,lit='peak'):
    o=f'<path d="M30 190C110 190 130 60 190 60S270 190 370 190z" fill="#fff" opacity=".7"/><path d="M30 190C110 190 130 60 190 60S270 190 370 190" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/><path d="M30 190H370" stroke="{SOFT}" stroke-width="1.5"/>'
    o+=dot(u,190,60,8,'hot' if lit=='peak' else '')+dot(u,330,184,8,'hot' if lit=='tail' else 'ghost')
    return o+T(190,40,peak,14,COBI if lit=='peak' else BODY,600 if lit=='peak' else 500,'middle',maxw=330)+T(330,222,tail,14,COBI if lit=='tail' else MUT,600 if lit=='tail' else 500,'middle',maxw=200)
def spiral(u,a,b,c,d):
    pts=[]; 
    for i in range(0,331):
        t=i/330*math.pi*5.2; r=10+t*5.4; pts.append((150+r*math.cos(t-1.2)*1.25,128+r*math.sin(t-1.2)))
    half=len(pts)//2
    p1='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts[:half+1]); p2='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts[half:])
    o=f'<path d="{p1}" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/><path d="{p2}" fill="none" stroke="url(#bad{u})" stroke-width="3.5" stroke-linecap="round"/>'
    ex,ey=pts[-1]; o+=dot(u,150,128,5,'')+dot(u,round(ex),round(ey),6.5,'bad')
    return o+T(268,70,a,14,BODY)+T(268,104,b,14,COBI,600)+T(268,138,c,14,BODY)+T(268,172,d,14,BRI,600,maxw=118)
def leaks(u,src,dst,l1,l2):
    o=f'<rect x="30" y="92" width="340" height="26" rx="13" fill="#fff" stroke="rgba(18,21,28,.08)"/><rect x="30" y="92" width="118" height="26" rx="13" fill="url(#hot{u})"/><rect x="118" y="92" width="150" height="26" fill="url(#hot{u})" opacity=".55"/><rect x="268" y="92" width="102" height="26" rx="0" fill="url(#hot{u})" opacity=".28"/>'
    o+=T(30,76,src,14,COBI,600)+T(370,76,dst,14,BODY,500,'end')
    for x,t in ((132,l1),(268,l2)):
        o+=f'<path d="M{x} 118V168" stroke="{BR}" stroke-width="3" stroke-dasharray="1 8" stroke-linecap="round"/><path d="M{x} 186c-7-9-9-12-9-16a9 9 0 0 1 18 0c0 4-2 7-9 16z" transform="rotate(180 {x} 178)" fill="url(#bad{u})"/>'
    return o+T(132,212,l1,13.5,BRI,600,'middle',maxw=180)+T(280,212,l2,13.5,BRI,600,'middle',maxw=170)
def arch(u,peak,a,b):
    a,_=mk(a); b,_=mk(b)
    o=f'<path d="M36 196C120 196 130 64 200 64S280 196 364 196" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
    o+=arrow(96,176,170,84,COB,2.4)+arrow(214,70,300,168,BR,2.4)+dot(u,200,64,8,'hot')
    return o+T(200,42,peak,14,COBI,600,'middle')+T(36,224,a,13.5,COBI,600,maxw=160)+T(364,224,b,13.5,BRI,600,'end',maxw=170)
def baseline(u,old,new,spike,note):
    o=f'<path d="M30 92H370" stroke="{LINE}" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round"/><path d="M30 92H110C140 92 140 172 170 172H370" fill="none" stroke="{INK}" stroke-width="3.8" stroke-linecap="round"/>'
    o+=f'<path d="M232 172C250 172 252 94 262 94S274 172 292 172" fill="#fff" opacity=".75"/><path d="M232 172C250 172 252 94 262 94S274 172 292 172" fill="none" stroke="url(#hot{u})" stroke-width="3.8" stroke-linecap="round"/>'
    return o+T(30,76,old,13.5,MUT)+T(30,202,new,14.5,BRI,600,maxw=200)+T(262,76,spike,14.5,COBI,600,'middle',maxw=210)+T(370,202,note,14,BODY,500,'end',maxw=130)
def mixer(u,levels,cap,chips=()):
    n=len(levels); o=''; x0=(232 if chips else 200)-(n-1)*22
    for i,l in enumerate(levels):
        x=x0+i*44; ky=176-l*116; hot=i==n//2
        o+=f'<path d="M{x} 54V182" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M{x} {ky:.0f}V182" stroke="{COB if hot else INK}" stroke-width="8" stroke-linecap="round"/>'
        o+=(f'<circle cx="{x}" cy="{ky:.0f}" r="16" fill="{COB}" opacity=".3" filter="url(#gl{u})"/>' if hot else '')+f'<circle cx="{x}" cy="{ky:.0f}" r="11" fill="#fff" stroke="{COB if hot else INK}" stroke-width="3"/>'
    o+=T(232 if chips else 200,222,cap,14,BODY,500,'middle')
    y=70
    for c in chips:
        o+=chip(u,34,y,c,'',12.5)[0]; y+=34
    return o
def presets(u,cap,*sets):
    o=''
    for j,levels in enumerate(sets):
        cx=82+j*118; o+=f'<rect x="{cx-48}" y="44" width="96" height="134" rx="14" fill="#fff" opacity=".75" stroke="rgba(18,21,28,.07)"/>'
        for i,l in enumerate(levels):
            x=cx-27+i*18; ky=160-l*96; hot=j==1
            o+=f'<path d="M{x} 60V164" stroke="#e9ecf2" stroke-width="5" stroke-linecap="round"/><path d="M{x} {ky:.0f}V164" stroke="{COB if hot else INK}" stroke-width="5" stroke-linecap="round"/><circle cx="{x}" cy="{ky:.0f}" r="6.5" fill="#fff" stroke="{COB if hot else INK}" stroke-width="2.4"/>'
    return o+T(200,214,cap,14,BODY,500,'middle')
def slider(u,left,right,a,b,move=''):
    a,ak=mk(a); b,bk=mk(b)
    o=f'<path d="M40 128H360" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M40 128H360" stroke="{SOFT}" stroke-width="2"/>'
    o+=T(40,166,left,13,MUT)+T(360,166,right,13,MUT,500,'end')
    xa,xb=128,250
    o+=dot(u,xa,128,12,'hot')+f'<circle cx="{xb}" cy="128" r="12" fill="#fff" stroke="{INK}" stroke-width="3"/>'
    o+=T(xa,96,a,14,COBI,600,'middle',maxw=180)+T(xb,96,b,14,INK,500,'middle',maxw=160)
    if move: o+=arrow(xa+18,128,xb-18,128,COB,2.2)+T((xa+xb)/2,206,move,13.5,COBI,600,'middle',maxw=320)
    return o
def rooms(u,items,one):
    o=''
    for i,t in enumerate(items):
        y=40+i*58; o+=f'<rect x="28" y="{y}" width="150" height="50" rx="12" fill="#fff" stroke="rgba(18,21,28,.08)"/>'+T(103,y+30,t,13.5,INK,500,'middle',maxw=134)
    o+=f'<rect x="214" y="40" width="158" height="166" rx="14" fill="#fff" filter="url(#sh{u})"/>'
    for i,t in enumerate(items):
        c,w,h=chip(u,293,92+i*30,t,'bad',12.5,'middle',maxw=128); o+=f'<g transform="rotate({(-5,4,-3)[i%3]} 293 {106+i*30})">{c}</g>'
    return o+T(293,66,one,14,BRI,600,'middle')+arrow(182,123,208,123,COB,2.2)
def cups(u,left,right):
    o=''
    for cx,t,bad in ((112,left,False),(288,right,True)):
        o+=f'<path d="M{cx-44} 78h88v62a26 26 0 0 1-26 26h-36a26 26 0 0 1-26-26z" fill="#fff" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/><path d="M{cx+44} 96h12a14 14 0 0 1 0 28h-12" fill="none" stroke="{INK}" stroke-width="3"/>'
        o+=f'<path d="M{cx-37} 100h74v40a19 19 0 0 1-19 19h-36a19 19 0 0 1-19-19z" fill="{INK}" opacity="{.82 if not bad else .82}"/>'
        if bad:
            for dx,dy,r in ((-18,112,7),(4,122,9),(20,108,6),(-6,140,6),(16,142,5)): o+=f'<circle cx="{cx+dx}" cy="{dy}" r="{r}" fill="url(#bad{u})"/>'
        else: o+=f'<path d="M{cx-26} 112c8-6 16 6 26 0s18 6 26 0" fill="none" stroke="#6c95ff" stroke-width="2.4" stroke-linecap="round"/>'
        o+=T(cx,200,t,14,BRI if bad else COBI,600,'middle',maxw=160)
    return o
def feed(u,a,b):
    o=''
    for i in range(5):
        y=28+i*52; op=1-i*0.17
        o+=f'<rect x="212" y="{y}" width="150" height="44" rx="10" fill="#fff" opacity="{op:.2f}" stroke="rgba(18,21,28,.08)"/><circle cx="234" cy="{y+22}" r="9" fill="{INK}" opacity="{op*.85:.2f}"/><path d="M252 {y+16}h86M252 {y+28}h56" stroke="{SOFT}" stroke-width="5" stroke-linecap="round" opacity="{op:.2f}"/>'
    o+=arrow(194,60,194,206,COB,2.4)
    return o+chip(u,34,70,a,'',15)[0]+T(46,122,'+',20,COB,600)+chip(u,34,134,b,'bad',15,maxw=150)[0]
def axis(u,cap,marks):
    o=f'<path d="M36 128H364" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'+arrow(60,128,34,128,INK,3)+T(36,156,cap,13,MUT)
    for i,(fx,t) in enumerate(marks):
        t,k=mk(t); x=36+328*fx; up=i%2==0
        half=tw(t,14,600)/2; tx=min(max(x,34+half),366-half); o+=dot(u,round(x),128,10,k)+T(tx,94 if up else 180,t,14,COBI if k=='hot' else INK,600 if k=='hot' else 500,'middle',maxw=220)
    return o
def share(u,cap,part,frac,note):
    o=T(36,84,cap,14,BODY)+f'<rect x="36" y="98" width="328" height="34" rx="17" fill="#fff" stroke="rgba(18,21,28,.08)"/><rect x="36" y="101" width="{328*frac:.0f}" height="34" rx="17" fill="{COB}" opacity=".28" filter="url(#gl{u})"/><rect x="36" y="98" width="{328*frac:.0f}" height="34" rx="17" fill="url(#hot{u})"/>'
    o+=T(52,120,part,14,'#fff',600,maxw=328*frac-30)
    return o+chip(u,36,160,note,'ghost',13.5,maxw=328)[0]
def build(u,a,b,c,n=5):
    o=''
    for i in range(n):
        h=28+i*27; x=52+i*62; last=i==n-1
        if last: o+=f'<rect x="{x}" y="{196-h+4}" width="44" height="{h}" rx="10" fill="{COB}" opacity=".3" filter="url(#gl{u})"/>'
        o+=f'<rect x="{x}" y="{196-h}" width="44" height="{h}" rx="10" fill="{f"url(#hot{u})" if last else "#fff"}" stroke="rgba(18,21,28,.08)" opacity="{1 if last else .55+i*.11}"/>'
    return o+T(52,224,a,13.5,MUT)+T(200,224,b,13.5,BODY,500,'middle')+T(348,44,c,14,COBI,600,'end')
def shift(u,a,b):
    c1,w1,h1=chip(u,34,106,a,'ghost',17,maxw=150); c2,w2,h2=chip(u,366,104,b,'hot',19,'end',maxw=190)
    o=c1+f'<path d="M{34+8} {106+h1/2:.0f}H{34+w1-8}" stroke="{LINE}" stroke-width="1.6"/>'+c2+arrow(34+w1+10,124,366-w2-12,124,COB,2.8)
    return o
def outside(u,inner,first,second):
    o=f'<circle cx="150" cy="125" r="88" fill="#fff" opacity=".6"/><circle cx="150" cy="125" r="88" fill="none" stroke="{INK}" stroke-width="1.8" stroke-dasharray="2 7" stroke-linecap="round"/>'
    o+=T(150,66,inner,13,MUT,500,'middle')+chip(u,150,110,first,'bad',15,'middle')[0]
    c,w,h=chip(u,368,109,second,'hot',15,'end'); return o+c+arrow(368-w-8,125,150+62,125,COB,2.4)
def paragraphs(u,label,skel,pattern='010110'):
    o=T(36,46,label,13,MUT); y=62
    for i,p in enumerate(pattern):
        wd=(210,190,170,200,180,150)[i%6]
        o+=f'<rect x="36" y="{y}" width="{wd}" height="13" rx="6.5" fill="{f"url(#hot{u})" if p=="1" else "#fff"}" opacity="{1 if p=="1" else .9}" stroke="rgba(18,21,28,.06)"/>'; y+=24
    o+=arrow(262,125,292,125,COB,2.2)+f'<rect x="300" y="72" width="70" height="106" rx="12" fill="#fff" stroke="rgba(18,21,28,.08)"/>'
    for j in range(pattern.count('1')): o+=f'<rect x="312" y="{90+j*24}" width="{46-j*6}" height="12" rx="6" fill="url(#hot{u})"/>'
    return o+T(335,200,skel,13,COBI,600,'middle')
def handoff(u,a,b,passed,kept):
    o=''
    for x,t in ((28,a),(232,b)): o+=f'<rect x="{x}" y="36" width="140" height="178" rx="14" fill="#fff" opacity=".85" filter="url(#sh{u})"/>'+T(x+16,62,t,13,MUT,600)
    y=78
    for p in passed:
        o+=chip(u,44,y,p,'',13.5,maxw=110)[0]+chip(u,248,y,p,'hot',13.5,maxw=110)[0]+arrow(174,y+14,226,y+14,COB,2.2); y+=42
    return o+chip(u,44,y,kept,'bad',13.5,maxw=110)[0]+chip(u,248,y,kept,'ghost',13.5,maxw=110)[0]+f'<path d="M174 {y+14}H226" stroke="{LINE}" stroke-width="1.8" stroke-dasharray="3 6" stroke-linecap="round"/>'
def states3(u,a,b,c):
    o=''
    for i,(t,k) in enumerate(((a,'hot'),(b,'faded'),(c,'ghost'))):
        x=40+i*116; o+=f'<rect x="{x}" y="50" width="88" height="110" rx="14" fill="#fff" opacity=".85" filter="url(#sh{u})"/>'
        if k=='hot': o+=f'<rect x="{x+22}" y="{84}" width="44" height="44" rx="12" fill="{COB}" opacity=".3" filter="url(#gl{u})"/><rect x="{x+22}" y="81" width="44" height="44" rx="12" fill="url(#hot{u})"/>'
        elif k=='faded': o+=f'<rect x="{x+22}" y="81" width="44" height="44" rx="12" fill="#dfe3ec"/>'
        else: o+=f'<rect x="{x+22}" y="81" width="44" height="44" rx="12" fill="none" stroke="{COB}" stroke-width="2" stroke-dasharray="4 4"/>'
        if i<2: o+=arrow(x+92,105,x+110,105,LINE,2)
        o+=T(x+44,190,t,13.5,COBI if k!='faded' else MUT,600 if k!='faded' else 500,'middle',maxw=112)
    return o
def door(u,inside,way,blocked=False):
    o=f'<path d="M210 60H70V190H210" fill="#fff" fill-opacity=".7" stroke="{INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M210 60V96M210 154V190" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
    o+=f'<circle cx="128" cy="125" r="10" fill="{INK}"/>'
    if blocked: o+=arrow(146,125,196,125,BR,2.6)+f'<path d="M210 96V154" stroke="{BR}" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round"/>'
    else: o+=arrow(146,125,300,125,COB,2.6)
    return o+T(128,162,inside,14,BODY,500,'middle',maxw=120)+T(296,130 if blocked else 108,way,14.5,BRI if blocked else COBI,600,'middle',maxw=150)
def steps(u,words,out):
    n=len(words); o=''; pts=[(46+i*(308/(n-1)),188-i*(112/(n-1))) for i in range(n)]
    o+='<path d="M'+'L'.join(f'{x:.0f} {y:.0f}' for x,y in pts)+f'" fill="none" stroke="{INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
    for i,((x,y),t) in enumerate(zip(pts,words)):
        last=i==n-1
        o+=dot(u,round(x),round(y),11,'hot') if last else f'<circle cx="{x:.0f}" cy="{y:.0f}" r="11" fill="#fff" stroke="{INK}" stroke-width="2.2"/>'
        o+=T(x,y+4,str(i+1),11,'#fff' if last else INK,600,'middle')
        if not last: o+=T(x+4,y+30,t,13,BODY,500,'middle',maxw=70)
    return o+T(pts[-1][0]+8,pts[-1][1]-22,out,14,COBI,600,'end',maxw=220)
def page(u,head,action,cue,line):
    M='font-family="IBM Plex Mono,ui-monospace,monospace"'
    o=f'<g transform="rotate(-3 200 140)"><rect x="70" y="30" width="270" height="260" rx="6" fill="#fff" opacity=".55"/></g><rect x="58" y="24" width="284" height="260" rx="6" fill="#fff" filter="url(#sh{u})"/>'
    o+=f'<text x="82" y="62" font-size="11.5" font-weight="600" fill="{INK}" {M}>{E(head)}</text>'
    for i,l in enumerate(action): o+=f'<text x="82" y="{90+i*17}" font-size="11" fill="{BODY}" {M}>{E(l)}</text>'
    y=90+len(action)*17+20
    o+=f'<text x="200" y="{y}" font-size="11.5" font-weight="600" fill="{COBI}" text-anchor="middle" {M}>{E(cue)}</text>'
    for i,l in enumerate(line): o+=f'<text x="200" y="{y+19+i*17}" font-size="11" fill="{INK}" text-anchor="middle" {M}>{E(l)}</text>'
    return o
def verse(u,lines):
    o=f'<path d="M44 52V200" stroke="{COB}" stroke-width="3" stroke-linecap="round"/>'
    for i,l in enumerate(lines): o+=T(62+(16 if i%2 else 0),72+i*29,l,16 if i==0 else 14.5,INK if i==0 else BODY,600 if i==0 else 400,maxw=310)
    return o
def document(u,kind,subjects,num,unit,sub=''):
    o=f'<path d="M352 0H400V48z" fill="#eef1f6"/><path d="M352 0V48H400" fill="none" stroke="#e1e5ec" stroke-width="1.5"/>'+T(30,48,kind,13,MUT); x=30; y=62
    for s in subjects:
        c,w,h=chip(u,x,y,s,'',13)
        if x+w>340: x=30; y+=36; c,w,h=chip(u,x,y,s,'',13)
        o+=c.replace('fill="#fff"','fill="#f1f3f8"'); x+=w+8
    nw=tw(num,60,700)*.92
    return o+T(28,214,num,60,INK,700,ls=-3)+T(40+nw,196,unit,14.5,BODY)+(T(40+nw,215,sub,14,MUT) if sub else '')
def word(u,left,right,lm,rm,say):
    wl=tw(left,40,700)*.9; o=T(30,104,left,40,INK,700,ls=-1.8)+T(30+wl,104,right,40,COB,700,ls=-1.8)
    o+=f'<path d="M30 122H{30+wl-4:.0f}" stroke="{INK}" stroke-width="2.5" stroke-linecap="round"/><path d="M{30+wl+4:.0f} 122H{30+wl+tw(right,40,700)*.9:.0f}" stroke="{COB}" stroke-width="2.5" stroke-linecap="round"/>'
    o+=T(30,146,lm,14,BODY,500,maxw=wl-4)+T(30+wl+4,146,rm,14,COBI,600,maxw=360-wl-34)
    return o+f'<text x="30" y="204" font-size="13" fill="{MUT}" font-family="IBM Plex Mono,ui-monospace,monospace">{E(say)}</text>'

def wall(u,top,listener):
    o=card(u,28,40,150,170,14,.85)+card(u,222,40,150,170,14,.85)
    o+=f'<rect x="192" y="26" width="16" height="198" rx="4" fill="{INK}"/>'+f'<circle cx="92" cy="134" r="11" fill="{INK}"/>'
    for r in (30,52,74,96,118,140): o+=f'<path d="M{92+r*.82:.0f} {134-r*.57:.0f}A{r} {r} 0 0 1 {92+r*.82:.0f} {134+r*.57:.0f}" fill="none" stroke="{COB}" stroke-width="2.4" stroke-linecap="round" opacity="{1-r/190:.2f}"/>'
    o+=f'<circle cx="308" cy="134" r="12" fill="none" stroke="{BR}" stroke-width="2.2" stroke-dasharray="3 4"/>'
    return o+T(92,66,top,13.5,MUT,500,'middle')+T(297,180,listener,14,BRI,600,'middle',maxw=138)
def nest(u,label,inner):
    o=''
    for i,(w,h) in enumerate(((326,172),(258,134),(190,96),(122,58))):
        last=i==3
        o+=f'<rect x="{200-w/2:.0f}" y="{112-h/2:.0f}" width="{w}" height="{h}" rx="{16-i*2}" fill="{"url(#bad"+u+")" if last else "#fff"}" fill-opacity="{1 if last else .35+i*.12}" stroke="{BR if last else INK}" stroke-opacity="{1 if last else .25+i*.2}" stroke-width="{1.6+i*.5}" {"" if last or i else "stroke-dasharray=\"4 6\""}/>'
    return o+T(200,117,inner,14,'#fff',600,'middle',maxw=110)+T(200,224,label,14,BODY,600,'middle')
def waves(u,a,b):
    def w(y,ph,col): return '<path d="M40 %d'%y+''.join(f'L{40+i*4} {y+15*math.sin(i/6.4+ph):.1f}' for i in range(1,81))+f'" fill="none" stroke="{col}" stroke-width="3" stroke-linecap="round"/>'
    o=T(40,42,a,14.5,COBI,600)+w(66,0,COB)+w(86,0,COB)+w(106,0,COB)
    return o+T(40,150,b,14.5,BRI,600)+w(172,0,BR)+w(186,1.9,BR)+w(200,3.6,BR)
def gates(u,a,b):
    o=''
    for y,lab,narrow in ((74,a,True),(170,b,False)):
        for i in range(7): o+=f'<circle cx="{44+ (i%4)*17}" cy="{y-14+(i//4)*17+ (8 if i%2 else 0)}" r="5.5" fill="{INK}"/>'
        gx=150; gh=10 if narrow else 44
        o+=f'<path d="M{gx} {y-34}V{y-gh/2}M{gx} {y+gh/2}V{y+34}" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        if narrow: o+=arrow(120,y,gx+34,y,COB,2.4)+dot(u,gx+56,y,6,'hot')+dot(u,gx+78,y,6,'hot')
        else:
            o+=arrow(120,y,gx+30,y,BR,2.4)
            for i in range(7): o+=f'<circle cx="{gx+52+(i%4)*17}" cy="{y-14+(i//4)*17+(8 if i%2 else 0)}" r="5.5" fill="{BR}"/>'
        o+=T(372,y+5,lab,14,COBI if narrow else BRI,600,'end',maxw=128)
    return o
def blank(u,a,b):
    o=f'<g transform="rotate(4 210 140)"><rect x="96" y="30" width="208" height="250" rx="6" fill="#fff" opacity=".5"/></g><rect x="88" y="26" width="208" height="250" rx="6" fill="#fff" filter="url(#sh{u})"/>'
    o+=f'<rect x="112" y="52" width="3.5" height="26" rx="1.75" fill="{COB}"/><circle cx="113.7" cy="65" r="16" fill="{COB}" opacity=".22" filter="url(#gl{u})"/>'
    return o+chip(u,112,128,a,'ghost',14)[0]+chip(u,112,170,b,'bad',15)[0]
def hearth(u,a,b):
    o=f'<circle cx="112" cy="112" r="30" fill="{BR}" opacity=".3" filter="url(#gl{u})"/><circle cx="112" cy="112" r="11" fill="url(#bad{u})"/>'
    for i in range(6):
        an=math.radians(i*60+30); o+=f'<circle cx="{112+56*math.cos(an):.0f}" cy="{112+56*math.sin(an):.0f}" r="8" fill="{INK}"/>'
    o+=T(112,214,a,14.5,BODY,600,'middle')+arrow(184,112,220,112,COB,2.6)
    for r in range(3):
        for c in range(2):
            x=262+c*58; y=64+r*48
            o+=f'<circle cx="{x}" cy="{y}" r="8" fill="{INK}"/><rect x="{x+14}" y="{y-11}" width="15" height="22" rx="4" fill="url(#hot{u})"/>'
    return o+T(298,214,b,14.5,BODY,600,'middle')

# ---- the six sections: a small wordless drawing each, for the front page's section cards
def _sec_theories(u):
    cx,cy,r=200,125,56; o=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#fff" opacity=".5"/>'
    pts=[(cx+r*math.cos(math.radians(a)),cy+r*math.sin(math.radians(a))) for a in (-90,0,90,180)]
    for i in range(4):
        a0=-90+i*90+16; a1=-90+(i+1)*90-16
        x0,y0=cx+r*math.cos(math.radians(a0)),cy+r*math.sin(math.radians(a0)); x1,y1=cx+r*math.cos(math.radians(a1)),cy+r*math.sin(math.radians(a1))
        cut=i==2
        o+=f'<path d="M{x0:.1f} {y0:.1f}A{r} {r} 0 0 1 {x1:.1f} {y1:.1f}" fill="none" stroke="{BR if cut else INK}" stroke-width="3.5" stroke-linecap="round" {"stroke-dasharray=\"2 8\"" if cut else ""}/>'
    for i,(x,y) in enumerate(pts): o+=dot(u,round(x),round(y),11,'hot' if i==1 else '')
    return o
def _sec_essays(u):
    o=''; x=56
    for i,w in enumerate((50,66,44,74)):
        last=i==3
        if last: o+=f'<rect x="{x}" y="113" width="{w}" height="30" rx="15" fill="{COB}" opacity=".36" filter="url(#gl{u})"/><rect x="{x}" y="110" width="{w}" height="30" rx="15" fill="url(#hot{u})"/>'
        else: o+=f'<rect x="{x}" y="110" width="{w}" height="30" rx="10" fill="#fff" filter="url(#sh{u})"/>'
        if not last: o+=arrow(x+w+3,125,x+w+15,125,COB,2.4)
        x+=w+18
    return o
def _sec_research(u):
    o=f'<g transform="rotate(-7 170 125)"><rect x="110" y="52" width="130" height="150" rx="8" fill="#fff" opacity=".6"/></g><rect x="146" y="46" width="134" height="158" rx="8" fill="#fff" filter="url(#sh{u})"/>'
    for i,w in enumerate((70,98,86,98,60)):
        hot=i==2
        o+=f'<rect x="164" y="{68+i*24}" width="{w}" height="11" rx="5.5" fill="{"url(#hot"+u+")" if hot else "#dfe4ec"}"/>'
    return o+f'<circle cx="264" cy="176" r="19" fill="#fff" fill-opacity=".6" stroke="{INK}" stroke-width="5"/><path d="M278 190l15 15" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>'
def _sec_lexicon(u):
    return T(128,150,'A',92,INK,700)+T(196,150,'a',92,COB,700)+f'<path d="M128 170H188" stroke="{INK}" stroke-width="5" stroke-linecap="round"/><path d="M202 170H252" stroke="{COB}" stroke-width="5" stroke-linecap="round"/>'
def _sec_methods(u):
    pts=[(96,176),(165,146),(234,116),(303,86)]
    o='<path d="M'+'L'.join(f'{x} {y}' for x,y in pts)+f'" fill="none" stroke="{INK}" stroke-width="3.5" stroke-linecap="round"/>'
    for i,(x,y) in enumerate(pts):
        last=i==3; o+=dot(u,x,y,15,'hot') if last else f'<circle cx="{x}" cy="{y}" r="15" fill="#fff" stroke="{INK}" stroke-width="3"/>'
        o+=T(x,y+5.5,str(i+1),15,'#fff' if last else INK,600,'middle')
    return o
def _sec_probes(u):
    o=f'<g transform="rotate(5 215 130)"><rect x="140" y="50" width="140" height="160" rx="8" fill="#fff" opacity=".55"/></g><rect x="128" y="44" width="144" height="166" rx="8" fill="#fff" filter="url(#sh{u})"/>'
    o+=f'<rect x="146" y="64" width="70" height="10" rx="5" fill="{INK}"/><rect x="146" y="86" width="108" height="9" rx="4.5" fill="#dfe4ec"/><rect x="146" y="104" width="84" height="9" rx="4.5" fill="#dfe4ec"/>'
    o+=f'<rect x="180" y="130" width="40" height="10" rx="5" fill="url(#hot{u})"/><rect x="164" y="150" width="72" height="9" rx="4.5" fill="#dfe4ec"/><rect x="172" y="168" width="56" height="9" rx="4.5" fill="#dfe4ec"/>'
    return o
SECTIONS={'Theories':(_sec_theories,'violet'),'Essays':(_sec_essays,'rose'),'Research':(_sec_research,'teal'),'Lexicon':(_sec_lexicon,'blue'),'Methods':(_sec_methods,'violet'),'Probes':(_sec_probes,'ground')}
def section(name):
    fn,wash=SECTIONS[name]; u='s'+hashlib.md5(name.encode()).hexdigest()[:5]
    return frame(u,fn(u),wash,name,vb='40 30 320 190')

MOTIFS={k:v for k,v in globals().items() if callable(v) and k not in('mk','tw','T','chip','arrow','dot','frame','E','card','section') and not k.startswith('_')}
def cover(slug,motif,args,wash='blue',label='',kw=None,dens='c'):
    u=hashlib.md5((slug+dens).encode()).hexdigest()[:6]
    return frame(u,MOTIFS[motif](u,*args,**(kw or {})),wash,label or slug)
