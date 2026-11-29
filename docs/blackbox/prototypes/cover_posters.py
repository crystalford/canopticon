"""Poster covers: after the author's own Substack covers (condensed capitals, flat
blocks, simple geometry, print grain), with the type-as-image devices. Design pass, 2026-11-29."""
import html, math
P='#f1e7d3'; K='#151412'; R='#df4428'; B='#1d6aa8'; G='#2e8b57'; GY='#8d8a82'
A='font-family="Anton,Impact,sans-serif"'; C='font-family="Barlow Condensed,Arial Narrow,sans-serif"'
E=html.escape
def T(x,y,t,size,fill=K,anchor='start',ls=.5,extra=''): return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}" {A} {extra}>{E(t)}</text>'
def S(x,y,t,size=18,fill=K,anchor='start',w=600): return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill}" text-anchor="{anchor}" letter-spacing=".6" {C}>{E(t)}</text>'
def svg(u,body,bg):
    grain=(f'<filter id="g1{u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 .08  0 0 0 0 .08  0 0 0 0 .07  0 0 0 -24 9.6"/></filter>'
           f'<filter id="g2{u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".95" numOctaves="3" seed="11"/><feColorMatrix type="matrix" values="0 0 0 0 .95  0 0 0 0 .91  0 0 0 0 .83  0 0 0 -24 9.5"/></filter>')
    return f'<svg viewBox="0 0 400 250"><defs>{grain}</defs><rect width="400" height="250" fill="{bg}"/>{body}<rect width="400" height="250" filter="url(#g1{u})" opacity=".3"/><rect width="400" height="250" filter="url(#g2{u})" opacity=".38"/></svg>'

def p_x():
    b=f'<rect width="96" height="84" fill="{R}"/>'+T(48,74,'X',92,P,'middle')+f'<rect x="96" width="304" height="84" fill="{K}"/>'+T(108,62,'HAS FEATURES.',46,P)
    b+=f'<rect x="96" y="84" width="304" height="70" fill="{P}"/>'+T(108,136,'IT LACKS',38,R)+T(240,136,'SYSTEMS',38,B)
    b+=f'<rect y="84" width="96" height="166" fill="{K}"/><clipPath id="px"><rect y="84" width="96" height="60"/></clipPath><g clip-path="url(#px)" fill="none" stroke="{G}" stroke-width="8">'+''.join(f'<circle cx="48" cy="84" r="{r}"/>' for r in (14,30,46))+'</g>'
    b+=f'<rect x="10" y="158" width="62" height="15" fill="{P}"/><rect x="26" y="182" width="62" height="15" fill="{P}"/><rect x="18" y="206" width="54" height="15" fill="{GY}"/>'
    b+=f'<rect x="96" y="154" width="112" height="96" fill="{K}"/>'+''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{w}" fill="{c}"/>' for x,y,w,c in ((112,170,16,P),(150,186,12,R),(126,212,14,P),(176,166,10,P),(178,214,16,GY)))
    b+=f'<rect x="208" y="154" width="192" height="96" fill="{B}"/>'
    N=[(232,180),(270,168),(306,190),(346,172),(378,200),(252,222),(296,228),(336,222)]
    L=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,4),(1,6),(2,7),(2,5),(3,7)]
    b+=''.join(f'<path d="M{N[a][0]} {N[a][1]}L{N[c][0]} {N[c][1]}" stroke="{P}" stroke-width="2.4"/>' for a,c in L)+''.join(f'<circle cx="{x}" cy="{y}" r="{7 if i%3 else 9}" fill="{P}"/>' for i,(x,y) in enumerate(N))
    return svg('x',b,K)
def p_certainty():
    dots=''
    for i,cx in enumerate(range(170,404,6)):
        r=max(.35,3.7*max(0,1-(cx-170)/226)**1.1)
        for cy in range(60,180,6): dots+=f'<circle cx="{cx}" cy="{cy+(3 if i%2 else 0)}" r="{r:.2f}" fill="#fff"/>'
    b=f'<mask id="pc"><rect width="170" height="250" fill="#fff"/>{dots}</mask>'+T(16,54,'LOW',42,R)+'<g mask="url(#pc)">'+T(12,168,'CERTAINTY',98,P,ls=1)+'</g>'
    b+=f'<rect y="190" width="400" height="60" fill="{R}"/>'+T(16,232,'MEASURES THE RESEARCH.',34,P)
    return svg('c',b,K)
def p_better():
    b=f'<path d="M-20 164H150C190 164 190 224 230 224H250C290 224 290 164 330 164H420" fill="none" stroke="{K}" stroke-width="22"/><circle cx="252" cy="224" r="15" fill="{R}"/>'
    return svg('b',b+T(16,66,'BETTER,',58,K)+T(16,124,'SO YOU STOP.',58,R),P)
def p_guess():
    b=T(14,150,'G',146,P)+f'<rect x="98" y="136" width="62" height="14" fill="{R}"/><rect x="170" y="136" width="62" height="14" fill="{R}"/>'+T(242,150,'SS',146,P)
    return svg('g',b+T(16,228,'FIRST.',60,K),B)
def p_baseline():
    b=f'<path d="M0 126H196V186H400" fill="none" stroke="{K}" stroke-width="6"/>'+T(12,118,'BASE',112,K)+T(204,178,'LINE',112,R)
    return svg('l',b+S(16,234,'THE SHIFT GOES UNNOTICED',20,K),P)
def p_awake():
    b=T(12,112,'AWAKE',118,P)+S(16,138,'BUT NOT',20,K,w=700)+T(14,214,'RECORDING',82,P)+f'<rect x="110" y="148" width="160" height="72" fill="{K}"/>'
    return svg('a',b,G)
def p_fire():
    b=f'<circle cx="318" cy="92" r="40" fill="{R}"/>'+''.join(f'<circle cx="{318+70*math.cos(math.radians(a)):.0f}" cy="{92+70*math.sin(math.radians(a)):.0f}" r="9" fill="{P}"/>' for a in range(0,360,60))
    b+=T(12,172,'FIRE',150,P)+f'<rect y="190" width="400" height="60" fill="{R}"/>'+T(16,232,'IS A KIND OF DIALOGUE.',34,P)+S(16,40,'McLUHAN, 1966',17,P,w=700)
    return svg('f',b,K)
def p_mouse():
    b=T(10,158,"97%",126,K)+S(14,192,'MICE',20,K,w=700)
    b+=f'<rect x="282" y="18" width="104" height="84" fill="{B}"/>'+T(334,74,'30%',54,P,'middle')+S(334,94,'GUINEA PIGS',14,P,'middle',700)
    b+=f'<rect x="282" y="112" width="104" height="84" fill="{R}"/>'+S(334,134,'HUMANS',14,P,'middle',700)+T(334,166,'NO TRIAL',30,P,'middle')+T(334,190,'FILED',22,P,'middle')
    return svg('m',b+f'<rect y="210" width="400" height="40" fill="{K}"/>'+S(16,237,'DORMANT VIRUS CLEARED',19,P),P)
ITEMS=[(p_x,'X Has Features. It Lacks Systems.'),(p_certainty,'Why the research on supplements says low certainty'),(p_better,'Self-extinguishing maintenance'),(p_guess,'Guess before you look'),(p_baseline,'Why you can\'t see your own addiction'),(p_awake,'Alcohol blackouts'),(p_fire,'Fire as a dialogue'),(p_mouse,'Fred Hutch\'s HSV gene therapy')]
css='body{margin:0;padding:34px 40px 44px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:30px;letter-spacing:-.03em;margin:0 0 6px}p{font-size:15px;color:#3a4150;max-width:88ch;margin:0 0 20px;line-height:1.5}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:22px 16px}figure{margin:0}.c{border-radius:8px;overflow:hidden;aspect-ratio:16/10}.c svg{display:block;width:100%;height:100%}figcaption{font-size:11.5px;color:#5d6370;margin-top:6px}.th{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}.th .c{width:150px;border-radius:6px}'
out=f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Barlow+Condensed:wght@500;600;700&family=Geist:wght@400;600;700&display=swap"><style>{css}</style><h1>Poster covers, after your Substack ones</h1><p>Condensed capitals, flat blocks of black, cream, red, blue and green, simple geometry and print grain, taken from your own covers. The type still does what the idea says, as in the type-as-image samples.</p><div class="g">'+''.join(f'<figure><div class="c">{f()}</div><figcaption>{E(c)}</figcaption></figure>' for f,c in ITEMS)+'</div><div class="th">'+''.join(f'<div class="c">{f()}</div>' for f,_ in ITEMS)+'</div>'
open('poster.html','w').write(out)
