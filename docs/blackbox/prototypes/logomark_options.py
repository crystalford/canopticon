import math, html
K='#0b0c0f'; W='#ffffff'; C='#2b50d6'
F='font-family="Geist,system-ui,sans-serif"'
def arc(cx,cy,r,gap,sw,col):
    a0=math.radians(gap); a1=math.radians(360-gap)
    x0,y0=cx+r*math.cos(a0),cy+r*math.sin(a0); x1,y1=cx+r*math.cos(a1),cy+r*math.sin(a1)
    return f'<path d="M{x0:.2f} {y0:.2f}A{r} {r} 0 1 1 {x1:.2f} {y1:.2f}" fill="none" stroke="{col}" stroke-width="{sw}"/>'
def glyph(kind,fg,dot,bg):
    if kind=='stop': return f'<text x="27" y="47" font-size="48" font-weight="900" text-anchor="middle" fill="{fg}" letter-spacing="-2" {F}>c</text><circle cx="48" cy="43" r="4.8" fill="{dot}"/>'
    if kind=='aperture': return arc(32,32,17,40,8.5,fg)+f'<circle cx="32" cy="32" r="5" fill="{dot}"/>'
    if kind=='mouth': return arc(30,32,17,48,9.5,fg)+f'<circle cx="46" cy="32" r="5.4" fill="{dot}"/>'
    if kind=='corner': return f'<text x="25" y="52" font-size="44" font-weight="900" text-anchor="middle" fill="{fg}" letter-spacing="-2" {F}>c</text><circle cx="48" cy="17" r="5" fill="{dot}"/>'
    if kind=='split': return f'<rect x="43" y="0" width="21" height="64" fill="{dot}"/><text x="23" y="47" font-size="46" font-weight="900" text-anchor="middle" fill="{fg}" letter-spacing="-2" {F}>c</text>'
    if kind=='square': return f'<circle cx="31" cy="32" r="14.5" fill="{bg[1]}"/><rect x="31" y="23.5" width="40" height="17" fill="{bg[1]}"/><circle cx="50" cy="32" r="5.2" fill="{dot}"/>'
def mark(kind,size,tile=K,fg=W,dot=C,page=W):
    if kind=='square': body=glyph(kind,fg,dot,(tile,page)); 
    else: body=glyph(kind,fg,dot,(tile,page))
    return f'<svg width="{size}" height="{size}" viewBox="0 0 64 64"><clipPath id="t{kind}{size}{tile[1:]}"><rect width="64" height="64" rx="14.5"/></clipPath><g clip-path="url(#t{kind}{size}{tile[1:]})"><rect width="64" height="64" fill="{tile}"/>{body}</g></svg>'
OPTS=[('stop','1. The full stop','Your favicon as it is, sharpened: a heavier c and the dot as its full stop.'),
('corner','2. The corner dot','The element tile, changed: the letter sits low and left like a symbol, and the dot takes the corner where the number would be.'),
('mouth','3. The dot in the c','The c drawn as a ring, holding the dot in its opening. It also reads as an eye in profile.'),
('aperture','4. The aperture','A ring with a gap and the dot at its centre: a c, a lens, and the plan of a panopticon.'),
('square','5. The square c','The tile itself is the c: a round opening cut to the right edge, with the dot in it.'),
('split','6. The split','The c on black beside a bar of blue: "can" and "opticon".')]
def cover(kind):
    return f'<div class="cv"><svg viewBox="0 0 400 250"><rect width="400" height="250" fill="#e6defd"/><text x="14" y="152" font-size="132" font-weight="900" fill="{K}" letter-spacing="-5" {F}>g</text><rect x="98" y="142" width="68" height="11" fill="#6f4fe8"/><rect x="174" y="142" width="64" height="11" fill="#6f4fe8"/><text x="242" y="152" font-size="132" font-weight="900" fill="{K}" letter-spacing="-5" {F}>ss</text><text x="20" y="222" font-size="44" font-weight="900" fill="{K}" letter-spacing="-2" {F}>first.</text></svg><span class="st">{mark(kind,26)}</span></div>'
css='body{margin:0;padding:34px 40px 44px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:30px;letter-spacing:-.03em;margin:0 0 6px}p.l{font-size:15px;color:#3a4150;max-width:86ch;margin:0 0 22px;line-height:1.5}.o{display:grid;grid-template-columns:220px 150px 300px 230px 1fr;gap:26px;align-items:center;padding:20px 24px;background:#fff;border-radius:16px;margin-bottom:14px}.o h2{font-size:18px;letter-spacing:-.02em;margin:0 0 6px}.o p{font-size:13.5px;line-height:1.45;color:#3a4150;margin:0}.sz{display:flex;align-items:flex-end;gap:14px}.sz svg:last-child{outline:1px solid #dfe3ea;border-radius:15px}.dk{display:flex;gap:14px;align-items:center;padding:16px 18px;border-radius:12px;background:#0b0c0f}.dk b{color:#fff;font-size:22px;letter-spacing:-.03em}.lt{display:flex;gap:12px;align-items:center;margin-bottom:12px}.lt b{font-size:22px;letter-spacing:-.03em}.cv{position:relative;border-radius:9px;overflow:hidden;aspect-ratio:16/10}.cv svg{display:block}.cv>svg{width:100%;height:100%}.st{position:absolute;right:10px;bottom:10px;line-height:0}svg{display:block}'
out=f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700;800;900&display=swap"><style>{css}</style><h1>Six logomarks</h1><p class="l">Each is an app-style tile built from the favicon\'s two parts, a c and a dot. Shown large, at small sizes down to a browser tab, beside the wordmark as it is now, and as the small stamp in the corner of a cover.</p>'
for kind,name,desc in OPTS:
    out+=f'<div class="o"><div><h2>{html.escape(name)}</h2><p>{html.escape(desc)}</p></div>{mark(kind,150)}<div class="sz">{mark(kind,64)}{mark(kind,32)}{mark(kind,16)}{mark(kind,64,C,W,K)}{mark(kind,64,W,K,C,K) if kind!="square" else mark(kind,64,"#e9ecf1",K,C,"#fff")}</div><div><div class="lt">{mark(kind,34)}<b>canopticon</b></div><div class="dk">{mark(kind,34,W,K,C,K) if kind!="square" else mark(kind,34,W,K,C,K)}<b>canopticon</b></div></div>{cover(kind)}</div>'
open('logomark-options.html','w').write(out)
