"""Draw every piece's cover on one page and check each word and figure against the piece's own file."""
import re, os, html, sys
from units import cover
from covers_list import SPECS
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('CONTENT') or os.path.join(HERE, '../../../packages/api/content/')
def text_of(slug):
    for p in (ROOT + slug + '.md', ROOT + 'pages/paper-' + slug.split('/')[1] + '.html'):
        if os.path.exists(p): return open(p).read().lower().replace('’', "'")
    return ''
miss = {}; cells = {}
for slug, (unit, ground, ink, args) in SPECS.items():
    svg, texts = cover(unit, ground, ink, **args)
    body = text_of(slug); bad = []
    for t in texts:
        for w in re.findall(r"[A-Za-zÀ-ÿ'’-]{3,}", t):
            if w.lower().replace('’', "'").strip("-'") not in body: bad.append(w)
        for n in re.findall(r"\d[\d.,–]*\d|\d", t):
            if n not in body: bad.append(n)
    if bad: miss[slug] = sorted(set(bad))
    cells.setdefault(slug.split('/')[0], []).append(f'<figure><div class="c">{svg}</div><figcaption>{html.escape(slug.split("/")[1][:46])} <b>{unit}</b></figcaption></figure>')
NAMES = {'theories': 'Theories', 'methods': 'Methods', 'articles': 'Essays and briefs', 'papers': 'Papers', 'probes': 'Probes'}
css = 'body{margin:0;padding:30px 36px 40px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:28px;letter-spacing:-.03em;margin:0 0 4px}p{font-size:14px;color:#3a4150;margin:0 0 6px;max-width:90ch;line-height:1.5}h2{font-size:18px;letter-spacing:-.02em;margin:28px 0 12px}.g{display:grid;grid-template-columns:repeat(5,1fr);gap:18px 14px}figure{margin:0;min-width:0}.c{border-radius:9px;overflow:hidden;aspect-ratio:16/10}.c svg{display:block;width:100%;height:100%}figcaption{font-size:10.5px;color:#5d6370;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}figcaption b{color:#2b50d6;font-weight:600}'
out = f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;500;600&display=swap"><style>{css}</style><h1>Every cover</h1><p>{len(SPECS)} pieces, each drawn from its own words and figures. The unit is named in blue under each.</p>'
for k, name in NAMES.items():
    if k in cells: out += f'<h2>{name}</h2><div class="g">' + ''.join(cells[k]) + '</div>'
from covers_list import BY_TYPE
out += '<h2>Pieces with no entry: drawn from their type</h2><div class="g">' + ''.join(f'<figure><div class="c">{cover(u, g, i, **a)[0]}</div><figcaption>{html.escape(cap)} <b>{u}</b></figcaption></figure>' for cap, u, g, i, a in BY_TYPE) + '</div>'
open(os.path.join(HERE, 'covers-all.html'), 'w').write(out)
for k, v in miss.items(): print('NOT IN PIECE', k, v)
print(len(SPECS), 'covers;', len(miss), 'with words or figures not in the piece')
