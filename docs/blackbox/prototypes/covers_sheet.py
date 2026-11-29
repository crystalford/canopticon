import re,sys,os,html
from covers import cover
from covers_specs import SPECS
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../packages/api/content/')
def words(x):
    out=[]
    if isinstance(x,str): out+=re.findall(r"[A-Za-zÀ-ÿ’']{3,}",x)
    elif isinstance(x,(list,tuple)):
        for y in x: out+=words(y)
    return out
miss={}
cells=[]
for slug,spec in SPECS.items():
    motif,args,wash=spec[:3]; kw=spec[3] if len(spec)>3 else None
    svg=cover(slug,motif,args,wash,kw=kw)
    path=ROOT+slug+'.md'
    if not os.path.exists(path) and slug.startswith('papers/'): path=ROOT+'pages/paper-'+slug[7:]+'.html'
    text=open(path).read().lower().replace('’',"'") if os.path.exists(path) else ''
    bad=[w for w in words(args) if w.lower().replace('’',"'") not in text]
    if bad: miss[slug]=bad
    cells.append(f'<figure><div class="c">{svg}</div><figcaption>{html.escape(slug.split("/")[1][:44])} <b>{motif}</b></figcaption></figure>')
auto=[('a scene: its opening, as a script page','page',['INT. SHAWARMA SHOP - DAY',['The door chimes as a MAN walks','into a small shawarma place.',"It's 3:55 PM."],'MAN',['Hey, I’ll take the','lunch combo.']],'ground'),
 ('a poem: its first lines','verse',[["Within the mantle of my soul's domain,",'Where shadows writhe and linger,','whispering pain,','There lies a tale of woe,','a haunting refrain,']],'ground'),
 ('a report: its subject and one number','document',['A ranked evidence review',['parasites','cancer','tumours'],'76','sources','read and ranked'],'paper'),
 ('a term: the word and its roots','word',['narco','crasis','numbness','a tempered mixture','nar-KOK-ruh-sis'],'paper')]
for cap,motif,args,wash in auto:
    cells.append(f'<figure><div class="c">{cover(cap,motif,args,wash)}</div><figcaption>{html.escape(cap)} <b>{motif}</b></figcaption></figure>')
open('sheet.html','w').write('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap"><style>body{margin:0;padding:24px;background:#fafafa;font-family:Geist,sans-serif}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:22px 18px}figure{margin:0}.c{border-radius:12px;overflow:hidden;border:1px solid #e6e8ee;aspect-ratio:16/10}.c svg{display:block;width:100%;height:100%}figcaption{font-size:11px;color:#5d6370;margin-top:6px}figcaption b{color:#1d4bb8;font-weight:600}</style><div class="g">'+''.join(cells)+'</div>')
for k,v in miss.items(): print('MISS',k,v)
print(len(cells),'covers')
