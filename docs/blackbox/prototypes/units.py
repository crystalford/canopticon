"""Type as image: the cover units, parametric (design pass, 2026-11-29).

Every unit is a function that takes a piece's own words and figures and returns
the inside of one 400x250 SVG. Sizes are fitted with Geist Black's real letter
widths (geist_black_widths.py), so the port can be exact. Flat inks only, no
outlined type, the logomark in the bottom right corner (kept clear by each unit).
`cover(unit, ground, ink, **args)` draws one; `TEXTS` holds every string the last
cover drew, for the check that each is in the piece's own file.
"""
import html, math, mark
from geist_black_widths import W as GW

K = '#0b0c0f'; WH = '#ffffff'
INK = {'cobalt': '#2b50d6', 'red': '#dc3b2c', 'violet': '#6f4fe8', 'green': '#0c9a6e', 'pink': '#ee5396', 'yellow': '#ffdd00'}
TINT = {'sky': '#dbe5ff', 'lilac': '#e6defd', 'mint': '#cdeede', 'blush': '#fbd9e2', 'lemon': '#fbf3b4', 'fog': '#e9ecf1'}
GROUND = {'black': K, 'white': WH, **INK, **TINT}
DEFAULT_INK = {'black': 'yellow', 'white': 'red', 'sky': 'cobalt', 'lilac': 'violet', 'mint': 'green', 'blush': 'red', 'lemon': 'red', 'fog': 'cobalt',
               'cobalt': 'yellow', 'violet': 'yellow', 'green': 'yellow', 'red': 'black', 'pink': 'black', 'yellow': 'red'}
F = 'font-family="Geist,system-ui,sans-serif"'; M = 'font-family="IBM Plex Mono,ui-monospace,monospace"'
E = html.escape
TEXTS = []
P = {}  # the current cover's palette: bg, fg, pale, ink, ground name

def hexmix(a, b, t):
    a = a.lstrip('#'); b = b.lstrip('#')
    return '#' + ''.join(f'{round(int(a[i:i+2], 16) * (1 - t) + int(b[i:i+2], 16) * t):02x}' for i in (0, 2, 4))

def tw(t, s, ls=None):
    ls = -0.045 * s if ls is None else ls
    return sum(GW.get(c, 600) for c in t) / 1000 * s + ls * len(t)

def fit(t, maxw, maxs, ls_k=-0.045):
    w = tw(t, maxs, ls_k * maxs)
    return maxs if w <= maxw else maxs * maxw / w

def T(x, y, t, size, fill=None, anchor='start', ls=None, extra='', w=900):
    TEXTS.append(t)
    if ls is None: ls = -0.045 * size
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size:.1f}" font-weight="{w}" fill="{fill or P["fg"]}" text-anchor="{anchor}" letter-spacing="{ls:.2f}" {F} {extra}>{E(t)}</text>'

def m(x, y, t, fill=None, anchor='start', size=10.5, w=500):
    TEXTS.append(t)
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" fill="{fill or P["fg"]}" text-anchor="{anchor}" {M}>{E(t)}</text>'

def letters(x, y, t, size, ls=None):
    """Each letter with its own x, for devices that move letters one by one."""
    ls = -0.045 * size if ls is None else ls
    out = []
    for c in t:
        adv = GW.get(c, 600) / 1000 * size
        out.append((c, x, adv)); x += adv + ls
    return out

def strike(x, y, w, size, col=None):
    return f'<rect x="{x - 4:.1f}" y="{y - size * 0.31:.1f}" width="{w + 8:.1f}" height="{size * 0.095:.1f}" fill="{col or P["ink"]}"/>'

# ---------- lines of words ----------
def line(x, y, t, size, style=None, maxw=368):
    """One line at a size already chosen. style: None, hot, pale, struck, band, gap, jitter, cut, lean, ('leak', [i, j])."""
    key = style[0] if isinstance(style, tuple) else style
    w = tw(t, size)
    if key == 'hot': return T(x, y, t, size, P['ink'])
    if key == 'pale': return T(x, y, t, size, P['pale'])
    if key == 'struck': return T(x, y, t, size) + strike(x, y, w, size)
    if key == 'band':
        return f'<rect x="0" y="{y - size * 0.76:.1f}" width="400" height="{size * 0.96:.1f}" fill="{P["ink"]}"/>' + T(x, y, t, size, P['bg'] if P['ink'] != K else WH)
    if key == 'gap':
        TEXTS.append(t); out = ''
        for c, lx, adv in letters(x, y, t, size):
            if c != ' ': out += f'<rect x="{lx + 1:.1f}" y="{y - size * 0.085:.1f}" width="{max(2, adv - 5):.1f}" height="{size * 0.085:.1f}" fill="{P["ink"]}"/>'
        return out
    if key == 'jitter':
        TEXTS.append(t); out = ''
        for i, (c, lx, adv) in enumerate(letters(x, y, t, size, ls=0)):
            dy = (((i * 37) % 7) - 3) * size * 0.022; rot = (((i * 53) % 9) - 4) * 1.6
            out += f'<text x="{lx:.1f}" y="{y + dy:.1f}" font-size="{size:.1f}" font-weight="900" fill="{P["fg"]}" transform="rotate({rot:.1f} {lx + adv / 2:.1f} {y - size * .3:.1f})" {F}>{E(c)}</text>'
        return out
    if key == 'cut':
        cw = w * 0.66; cid = f'ct{P["id"]}_{round(y)}'
        return f'<clipPath id="{cid}"><rect x="0" y="{y - size:.1f}" width="{x + cw:.1f}" height="{size * 1.3:.1f}"/></clipPath><g clip-path="url(#{cid})">{T(x, y, t, size)}</g><rect x="{x + cw:.1f}" y="{y - size * 0.76:.1f}" width="{size * .07:.1f}" height="{size * .9:.1f}" fill="{P["ink"]}"/>'
    if key == 'lean':
        return f'<g transform="rotate(-7 {x} {y})">{T(x, y, t, size, P["ink"])}</g>'
    if key == 'leak':
        TEXTS.append(t); out = ''; drops = style[1]
        for i, (c, lx, adv) in enumerate(letters(x, y, t, size)):
            if i in drops:
                n = drops.index(i); dy = size * (0.2 + 0.11 * n); rot = 10 + 7 * n
                out += f'<text x="{lx:.1f}" y="{y + dy:.1f}" font-size="{size:.1f}" font-weight="900" fill="{P["ink"]}" transform="rotate({rot} {lx + adv / 2:.1f} {y + dy - size * .3:.1f})" {F}>{E(c)}</text>'
            else:
                out += f'<text x="{lx:.1f}" y="{y:.1f}" font-size="{size:.1f}" font-weight="900" fill="{P["fg"]}" {F}>{E(c)}</text>'
        return out
    return T(x, y, t, size)

def stack(lines, cap=None, top=None, lead=0.84, maxs=150, x=16, small=32):
    """Words stacked, each line fitted to the width. A line is a string or (string, style); style 'small' keeps a line small."""
    rows = [(l, None) if isinstance(l, str) else l for l in lines]
    y0 = 14 + (14 if top else 0); y1 = 238 - (22 if cap else 0)
    sizes = []
    for i, (t, st) in enumerate(rows):
        last = i == len(rows) - 1
        mw = 384 - x - (36 if last and not cap else 0)
        if st == 'small': sizes.append(min(small, fit(t, mw * .7, small)))
        elif st == 'jitter': sizes.append(fit(t, mw, maxs, 0))
        else: sizes.append(fit(t, mw, maxs))
    h = sum(s * lead for s in sizes)
    if h > y1 - y0:
        k = (y1 - y0) / h; sizes = [s * k for s in sizes]; h = y1 - y0
    y = y0 + (y1 - y0 - h) / 2
    out = ''
    for (t, st), s in zip(rows, sizes):
        base = y + s * 0.745
        out += line(x, base, t, s, None if st == 'small' else st)
        y += s * lead
    if top: out += m(x + 2, 26, top)
    if cap: out += m(x + 2, 232, cap)
    return out

def rows(word, n=4, gap=None, label=None, struck=(), cap=None):
    """One word on every row; one row left out (gap) or some struck."""
    s = min(fit(word, 368, 120), (222 - (20 if cap else 0)) / (n * 0.86))
    out = ''; y = 14
    for i in range(n):
        base = y + s * 0.745
        if i == gap:
            TEXTS.append(word)
            if label: out += m(18, base - s * .2, label, P['ink'], w=600)
        else:
            out += T(16, base, word, s) + (strike(16, base, tw(word, s), s) if i in struck else '')
        y += s * 0.86
    if cap: out += m(18, 232, cap)
    return out

def grow(lines, notes=()):
    """Lines growing down the frame; the last runs off the bottom."""
    ls = [lines] * 5 if isinstance(lines, str) else list(lines)
    n = len(ls); out = ''; y = 10
    s0 = 16 if isinstance(lines, str) else 22
    for i, t in enumerate(ls):
        s = s0 * (1.62 ** i) if isinstance(lines, str) else min(fit(t, 368, 150), s0 * (1.55 ** i))
        base = y + s * 0.745
        out += T(14, base, t, s)
        y += s * 0.84
    for i, t in enumerate(notes): out += m(386, 24 + i * 13, t, P['fg'], 'end')
    return out

def funnel(lines, cap=None):
    """Lines shrinking down the frame."""
    n = len(lines); s = fit(lines[0], 368, 92); sizes = [min(s * (0.8 ** i), fit(t, 336, 92)) for i, t in enumerate(lines)]
    avail = 222 - (20 if cap else 0); gapy = max(0, (avail - sum(z * 0.82 for z in sizes)) / max(1, n - 1)); gapy = min(gapy, 26)
    out = ''; y = 14 + (avail - sum(z * 0.82 for z in sizes) - gapy * (n - 1)) / 2
    for i, (t, si) in enumerate(zip(lines, sizes)):
        base = y + si * 0.745
        out += T(16, base, t, si, P['ink'] if i == n - 1 else None)
        y += si * 0.82 + gapy
    if cap: out += m(18, 234, cap)
    return out

def shrink(word, n=5, cap=None):
    out = ''; y = 10; s = fit(word, 372, 150)
    for i in range(n):
        si = s * (0.66 ** i); base = y + si * 0.745
        out += T(14, base, word, si, P['ink'] if i == n - 1 else None)
        y += si * 0.86
    if cap: out += m(386, 26, cap, anchor='end')
    return out

def stagger(word, n=4, cap=None):
    s = min(fit(word, 300, 110), 200 / (n * 0.84)); out = ''; y = 12
    offs = [0, 58, -34, 86, 20]
    for i in range(n):
        base = y + s * 0.745
        out += T(16 + offs[i % 5], base, word, s, P['ink'] if i == 1 else None)
        y += s * 0.84
    if cap: out += m(18, 234, cap)
    return out

def para(text, hot=(), pale=(), struck=(), gap=(), maxs=70, y0=14, y1=204, cap=None, lead=0.86, x0=16, x1=384):
    """A paragraph in Geist Black filling the frame; words can be lit, faded or struck."""
    words = text.split()
    def lay(s):
        sp = GW[' '] / 1000 * s * 0.8; lines = [[]]; x = x0
        for wd in words:
            w = tw(wd, s)
            if w > x1 - x0: return None
            if x + w > x1 and lines[-1]: lines.append([]); x = x0
            lines[-1].append((wd, x)); x += w + sp
        return lines if len(lines) * s * lead <= y1 - y0 else None
    lo, hi = 10.0, float(maxs); best = lay(lo); bs = lo
    for _ in range(18):
        mid = (lo + hi) / 2; l = lay(mid)
        if l: best, bs, lo = l, mid, mid
        else: hi = mid
    out = ''; y = y0
    norm = lambda w: w.strip('.,;:·').lower()
    for ln in best or []:
        base = y + bs * 0.745
        for wd, x in ln:
            k = norm(wd)
            fill = P['ink'] if k in hot else hexmix(P['bg'], P['fg'], .34) if k in pale else None
            if k in gap: out += line(x, base, wd, bs, 'gap')
            else: out += T(x, base, wd, bs, fill) + (strike(x, base, tw(wd, bs), bs) if k in struck else '')
        y += bs * lead
    if cap: out += m(x0 + 2, 232, cap)
    return out

def over(top, base, struck=(), pale=(), cap=None):
    """One word resting on a line of others."""
    s = fit(top, 368, 124); b = 14 + s * 0.745
    out = T(16, b, top, s) + f'<rect x="16" y="{b + s * .08:.1f}" width="368" height="8" fill="{P["fg"]}"/>'
    return out + para(base, struck=struck, pale=pale, y0=b + s * .08 + 16, y1=206 if not cap else 204, maxs=40, cap=cap)

def ceiling(label, text, hot=()):
    """Words crowding up under a bar."""
    out = f'<rect x="0" y="0" width="400" height="50" fill="{P["fg"]}"/>' + T(16, 35, label, fit(label, 368, 28), P['bg'])
    return out + para(text, hot=hot, y0=54, y1=206, maxs=58, lead=0.8)

# ---------- single devices ----------
def dissolve(word, top=None, cap=None):
    s = fit(word, 420, 104); dots = ''
    for i, cx in enumerate(range(150, 404, 6)):
        r = max(.35, 3.7 * max(0, 1 - (cx - 150) / 236) ** 1.15)
        for cy in range(56, 184, 6): dots += f'<circle cx="{cx}" cy="{cy + (3 if i % 2 else 0)}" r="{r:.2f}" fill="#fff"/>'
    out = f'<mask id="dv{P["id"]}"><rect width="150" height="250" fill="#fff"/>{dots}</mask>'
    if top: out += T(20, 60, top, 34, w=800)
    out += f'<g mask="url(#dv{P["id"]})">' + T(-4, 156, word, s) + '</g>'
    if cap: out += m(20, 222, cap, hexmix(P['fg'], P['bg'], .4), w=400)
    return out

def truncate(sentence):
    s = fit(sentence, 368, 44); out = ''; full = tw(sentence, s)
    for i, k in enumerate((1.02, .92, .72, .49, .25)):
        y = 50 + i * 42; wd = 18 + full * k
        out += f'<clipPath id="tr{i}_{P["id"]}"><rect x="0" y="{y - 40}" width="{wd:.1f}" height="50"/></clipPath><g clip-path="url(#tr{i}_{P["id"]})">' + T(18, y, sentence, s) + '</g>'
        if i: out += f'<rect x="{wd:.1f}" y="{y - 31}" width="7" height="38" fill="{P["ink"]}"/>'
    return out

def missing(word, hide, tail=None):
    """A word with some letters left out. hide = indices of the letters replaced by a bar."""
    TEXTS.append(word); s = fit(word, 372, 132); out = ''; y = 152 if tail else 170
    for i, (c, lx, adv) in enumerate(letters(14, y, word, s)):
        if i in hide: out += f'<rect x="{lx + 3:.1f}" y="{y - 10}" width="{adv - 8:.1f}" height="11" fill="{P["ink"]}"/>'
        else: out += f'<text x="{lx:.1f}" y="{y}" font-size="{s:.1f}" font-weight="900" fill="{P["fg"]}" {F}>{E(c)}</text>'
    if tail: out += T(20, 222, tail, 44)
    return out

def redact(top, small, word, frm, to, cap=None):
    """Two lines; part of the second is blacked out."""
    s1 = fit(top, 372, 104); s2 = fit(word, 300, 72)
    ls = letters(14, 196, word, s2); x0 = ls[frm][1]; x1 = ls[to][1] + ls[to][2]
    out = T(12, 108, top, s1) + m(18, 134, small) + T(14, 196, word, s2, P['ink']) + f'<rect x="{x0 - 2:.1f}" y="142" width="{x1 - x0 + 2:.1f}" height="62" fill="{K}"/>'
    if cap: out += m(18, 232, cap, w=400)
    return out

def step(a, b, cap=None, up=False):
    s = min(fit(a, 184, 96), fit(b, 190, 96)); wa = tw(a, s)
    ya, yb = (172, 122) if up else (122, 172)
    out = f'<path d="M0 {ya}H{16 + wa:.1f}V{yb}H400" fill="none" stroke="{P["fg"]}" stroke-width="4"/>'
    out += T(12, ya - 6, a, s) + T(20 + wa, yb - 6, b, s, P['ink'])
    if cap: out += m(18, 226, cap, w=400)
    return out

def fade(word, labels):
    s = fit(word, 268, 80)
    out = T(10, 80, word, s) + T(10, 154, word, s, P['pale']) + f'<rect x="0" y="166" width="300" height="74" fill="{P["ink"]}"/>' + T(10, 228, word, s, P['bg'])
    return out + m(388, 36, labels[0], anchor='end') + m(388, 110, labels[1], hexmix(P['fg'], P['bg'], .45), 'end') + m(388, 184, labels[2], P['ink'], 'end')

def quiet(a, b, la=None, lb=None):
    s = min(fit(a, 372, 96), fit(b, 372, 96))
    out = T(10, 108, a, s) + T(10, 202, b, s, P['pale'])
    if la: out += m(386, 36, la, anchor='end')
    if lb: out += m(350, 230, lb, P['ink'], 'end')
    return out

def spread(a, b, filler, cap=None):
    s = 118; out = T(6, 164, a, s) + T(396, 164, b, s, anchor='end')
    for i in range(5): out += m(190, 112 + i * 13, filler, P['ink'] if i != 2 else hexmix(P['ink'], WH, .5), 'start', 8.6, 400)
    if cap: out += m(14, 228, cap, hexmix(P['fg'], P['bg'], .4), w=400)
    return out

def runoff(head, ln):
    s = fit(ln, 330, 40); out = T(16, 46, head, 30, K if P['bg'] != K else WH)
    for i in range(6): out += T(16, 84 + i * 38, ln, s, WH if P['bg'] != WH else K)
    return out

def press(a, b, cap=None):
    """One word set wide and easy, the other crushed tight."""
    sa = 30; sb = fit(b, 372, 150, -0.11)
    out = T(18, 62, a, sa, ls=sa * .42) + T(12, 190, b, sb, P['ink'], ls=-0.11 * sb)
    if cap: out += m(18, 232, cap)
    return out

def leave(word, cap=None, top=None):
    """A word leaving by the right edge."""
    out = T(150, 176, word, 190)
    if top: out += m(18, 30, top)
    if cap: out += T(16, 228, cap, fit(cap, 320, 26), P['ink'])
    return out

def mirror(word, cap=None):
    s = fit(word, 368, 104); y = 122
    out = T(16, y, word, s) + f'<g transform="translate(0 {2 * y + 8}) scale(1 -1)">{T(16, y, word, s, P["pale"])}</g>'
    if cap: out += m(18, 26, cap)
    return out

def straddle(word, frac=0.5, cap=None, top=None):
    """A word half inside a block and half out of it."""
    s = fit(word, 380, 120); x = (400 - tw(word, s)) / 2; px = 400 * frac
    out = f'<rect x="0" y="0" width="{px}" height="250" fill="{K}"/>'
    out += f'<clipPath id="sa{P["id"]}"><rect x="0" y="0" width="{px}" height="250"/></clipPath><clipPath id="sb{P["id"]}"><rect x="{px}" y="0" width="400" height="250"/></clipPath>'
    out += f'<g clip-path="url(#sa{P["id"]})">{T(x, 150, word, s, WH)}</g><g clip-path="url(#sb{P["id"]})">{T(x, 150, word, s, P["ink"])}</g>'
    if top: out += m(16, 30, top, WH)
    if cap: out += m(px + 14, 232, cap)
    return out

def figureground(big, small, lbig=None, lsmall=None):
    """The ground word huge and faint, the figure word small and sharp on it."""
    out = T(-12, 196, big, 220, P['pale']) + T(20, 78, small, 46)
    if lsmall: out += m(22, 98, lsmall)
    if lbig: out += m(22, 232, lbig, P['ink'], w=600)
    return out

def overprint(a, b, cap=None, inks=('pink', 'cobalt')):
    sa = fit(a, 390, 150); sb = fit(b, 372, 100)
    out = '<g style="mix-blend-mode:multiply">' + T(4, 132, a, sa, INK[inks[0]]) + '</g><g style="mix-blend-mode:multiply">' + T(14, 204, b, sb, INK[inks[1]]) + '</g>'
    if cap: out += m(18, 236, cap, K, w=600)
    return out

def mix(lines, inks=('red', 'violet', 'green'), cap=None):
    """Words printed into each other."""
    out = ''; y = 14; n = len(lines)
    for i, t in enumerate(lines):
        s = fit(t, 372, 112 if n < 3 else 90); base = y + s * 0.745
        out += '<g style="mix-blend-mode:multiply">' + T(12, base, t, s, INK[inks[i % len(inks)]]) + '</g>'
        y += s * (0.64 if n > 2 else 0.68)
    if cap: out += m(18, 234, cap, K, w=600)
    return out

def blank(text, cap=None):
    out = f'<rect x="20" y="22" width="7" height="58" fill="{P["ink"]}"/>' + T(20, 226, text, 30)
    if cap: out += m(22, 196, cap, hexmix(P['fg'], P['bg'], .45))
    return out

def wall(a, b, whisper):
    """Two words either side of a thick wall, and what comes through it."""
    sa = fit(a, 150, 60); sb = fit(b, 150, 60)
    out = f'<rect x="188" y="0" width="24" height="250" fill="{P["fg"]}"/>' + T(176, 140, a, sa, anchor='end') + T(224, 140, b, sb)
    for i in range(4): out += m(224, 168 + i * 14, whisper, P['ink'] if i == 0 else hexmix(P['ink'], P['bg'], .25 + i * .2), size=9.5)
    return out

# ---------- methods: each acts out its own procedure; what comes out is lit at the foot ----------
def foot(out_line):
    return T(16, 232, out_line, fit(out_line, 330, 24), P['ink'])

def checklist(items, out_line, done=None):
    """A checklist: a square box and a line each; done boxes are filled and ticked."""
    n = len(items); done = n if done is None else done; rh = 186 / n; s = min(rh * 0.74, min(fit(t, 384 - 16 - rh * .9, 60) for t in items)); bx = min(rh * 0.62, 30)
    out = ''
    for i, t in enumerate(items):
        cy = 14 + rh * (i + .5); x = 16; y = cy - bx / 2
        if i < done:
            out += f'<rect x="{x}" y="{y:.1f}" width="{bx:.1f}" height="{bx:.1f}" fill="{P["fg"]}"/><path d="M{x + bx * .22:.1f} {cy:.1f}l{bx * .2:.1f} {bx * .2:.1f}l{bx * .36:.1f} -{bx * .42:.1f}" fill="none" stroke="{P["bg"]}" stroke-width="{bx * .14:.1f}"/>'
        else:
            out += f'<rect x="{x + 2}" y="{y + 2:.1f}" width="{bx - 4:.1f}" height="{bx - 4:.1f}" fill="none" stroke="{P["fg"]}" stroke-width="4"/>'
        out += T(x + bx + 12, cy + s * .34, t, s, None if i < done else P['pale2'])
    return out + foot(out_line)

def marked(count, lit, out_line, top=None, label=None):
    """Numbered things in a row, some marked: the numerals 1..count, the marked ones in the ink."""
    per = (count + 1) // 2; s = min(96, 368 / per / 0.66); out = ''
    for i in range(count):
        r, c = divmod(i, per); x = 16 + c * (368 / per); y = (14 if not top else 26) + s * .74 + r * s * .86
        TEXTS.append(str(i + 1))
        out += f'<text x="{x:.1f}" y="{y:.1f}" font-size="{s:.1f}" font-weight="900" fill="{P["ink"] if (i + 1) in lit else P["pale2"]}" letter-spacing="{-0.045 * s:.1f}" {F}>{i + 1}</text>'
    if top: out += m(18, 24, top)
    if label: out += m(384, 24, label, P['ink'], 'end', w=600)
    return out + foot(out_line)

def links(words, out_line):
    """Words as blocks joined corner to corner, stepping down: a chain."""
    n = len(words); bh = 178 / n; s = bh * 0.7; out = ''; x = 16
    widths = [tw(w, s) + s * .7 for w in words]; total = sum(widths) - (n - 1) * s * .35
    k = min(1, 368 / total)
    for i, w in enumerate(words):
        bw = widths[i] * k; y = 14 + i * bh
        col = P['fg'] if i % 2 == 0 else P['ink']
        out += f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{bh + 1:.1f}" fill="{col}"/>' + T(x + s * .32 * k, y + bh * .5 + s * k * .34, w, s * k, P['bg'])
        x += bw - s * .35 * k
    return out + foot(out_line)

def drain(word, marker, end, out_line, at=0.6, top=None):
    """A bar of one word that runs out, with a marker set ahead of the end."""
    y = 62; bh = 82; s = bh * 0.8; full = 368; mx = 16 + full * at
    out = f'<rect x="16" y="{y}" width="{full}" height="{bh}" fill="{P["pale"]}"/><rect x="16" y="{y}" width="{full * .8:.1f}" height="{bh}" fill="{P["fg"]}"/>'
    out += f'<clipPath id="dr{P["id"]}"><rect x="16" y="{y}" width="{full * .8:.1f}" height="{bh}"/></clipPath><g clip-path="url(#dr{P["id"]})">' + T(26, y + bh * .76, ((word + ' ') * 6).strip(), s, P['bg']) + '</g>'
    out += f'<rect x="{mx - 5:.1f}" y="{y - 18}" width="10" height="{bh + 36}" fill="{P["ink"]}"/>' + m(mx + 10, y - 8, marker, P['ink'], w=600) + m(384, y + bh + 16, end, anchor='end')
    if top: out += m(18, 30, top)
    return out + foot(out_line)

def push(a, b, label=None, frac=0.36):
    """A block coming in from the right against a few words held at the left edge."""
    px = 400 * frac; al = a.split('|'); bl = b.split('|')
    out = f'<rect x="{px}" y="0" width="{400 - px}" height="250" fill="{P["ink"]}"/>'
    sa = min(fit(t, px - 28, 80) for t in al); y = 125 - len(al) * sa * .42 + sa * .74
    for t in al: out += T(14, y, t, sa); y += sa * .86
    sb = min(fit(t, 400 - px - 48, 110) for t in bl); y = 125 - len(bl) * sb * .42 + sb * .74
    for t in bl: out += T(px + 18, y, t, sb, P['bg'] if P['ink'] != K else WH); y += sb * .86
    if label: out += m(px + 20, 28, label, P['bg'] if P['ink'] != K else WH)
    P['bg'] = P['ink']
    return out

# ---------- formulas ----------
OPS = '+−=→>×≠'
def formula(rows, cap=None, maxs=76):
    """The piece's formula. A row is (operator, text) or (operator, text, style); operators are drawn in the ink."""
    rows = [r if len(r) == 3 else (r[0], r[1], None) for r in rows]
    n = len(rows); avail = 226 - (20 if cap else 0)
    s = min(maxs, avail / (n * 0.9))
    out = ''; y = 14 + (avail - n * s * 0.9) / 2
    for i, (op, t, st) in enumerate(rows):
        opw = (max(GW[r[0]] for r in rows if r[0]) / 1000 + 0.14) * s if op else 0
        mw = 368 - opw - (34 if i == n - 1 and not cap else 0)
        si = min(s, fit(t, mw, s)); base = y + s * 0.78
        if op: TEXTS.append(op); out += f'<text x="14" y="{base:.1f}" font-size="{s:.1f}" font-weight="900" fill="{P["ink"]}" {F}>{op}</text>'
        out += line(16 + opw, base, t, si, st)
        y += s * 0.9
    if cap: out += m(18, 232, cap)
    return out

# ---------- numbers ----------
def numbers(big, blabel, others, cap=None):
    """Figures sized by what they say. others = [(figure, label, 'bad' or None)]."""
    s = fit(big, 246, 128); out = T(4, 150, big, s) + m(14, 178, blabel)
    y = 98
    for fig, label, st in others:
        col = P['ink'] if st == 'bad' else None
        out += T(262, y, fig, fit(fig, 126, 62), col)
        for j, l in enumerate(label.split('|')): out += m(264, y + 18 + j * 14, l, col)
        y += 72
    if cap: out += m(14, 232, cap, hexmix(P['fg'], P['bg'], .4), w=400)
    return out

def number(fig, label, sub=None, sublabel=None):
    s = fit(fig, 384, 150); out = T(4, 150, fig, s) + m(14, 182, label)
    if sub: out += T(14, 228, sub, 20, K if P['bg'] != K else P['ink']) + (m(22 + tw(sub, 20), 227, sublabel, K if P['bg'] != K else WH) if sublabel else '')
    return out

def ratio(a, la, b, lb):
    sa = 46; sb = fit(b, 240, 98); wa = tw(a, sa)
    out = T(14, 150, a, sa) + T(22 + wa, 150, '→', sa, P['ink']) + T(146, 160, b, sb)
    for j, l in enumerate(la.split('|')): out += m(16, 176 + j * 14, l)
    return out + m(150, 196, lb)

def grid(lit, nrows, ncols, words, cap=None):
    out = ''
    for r in range(nrows):
        for c in range(ncols):
            on = (r, c) in lit
            out += f'<circle cx="{40 + c * 46}" cy="{42 + r * 52}" r="18" fill="{P["fg"] if on else "none"}" stroke="{P["fg"]}" stroke-width="2.2"/>'
    y = 112
    for wd in words: out += T(262, y, wd, fit(wd, 126, 36)); y += 36
    if cap:
        for j, l in enumerate(cap.split('|')): out += m(264, y - 14 + j * 13, l, K if P['bg'] != K else WH, size=9.5)
    return out

def axis(points, per=None, cap=None):
    """A number line. points = [(position 0..1, figure, label, 'bad' or None)]."""
    out = f'<rect x="0" y="150" width="400" height="12" fill="{P["fg"]}"/>'
    for pos, fig, label, st in points:
        x = 24 + pos * 330; col = P['ink'] if st == 'bad' else P['fg']
        out += f'<rect x="{x:.1f}" y="128" width="12" height="56" fill="{col}"/>' + T(x - 6, 118, fig, 92, col)
        for j, l in enumerate(label.split('|')): out += T(x, 212 + j * 22, l, 22, col)
    if per: out += m(384, 30, per, anchor='end')
    if cap: out += m(18, 236, cap)
    return out

def bars(rws):
    """Bars filled with their own word. rws = [(label, word, 0..1, hot?)]."""
    n = len(rws); bh = 62 if n == 2 else 42; gap = (212 - n * (bh + 16)) / max(1, n - 1) if n > 1 else 0
    out = ''; y = 22
    for i, (label, word, frac, hot) in enumerate(rws):
        col = P['ink'] if hot else P['fg']; bw = 16 + 348 * frac
        s = bh * 0.84; rep = (word + ' ') * 8
        out += m(20, y, label, col, w=600 if hot else 500)
        out += f'<clipPath id="gb{i}_{P["id"]}"><rect x="20" y="{y + 8:.1f}" width="{bw:.1f}" height="{bh}"/></clipPath><rect x="20" y="{y + 8:.1f}" width="{bw:.1f}" height="{bh}" fill="{col}"/><g clip-path="url(#gb{i}_{P["id"]})">' + T(28, y + 8 + bh * .77, rep.strip(), s, P['bg']) + '</g>'
        y += bh + 16 + gap
    return out

# ---------- graphs ----------
def curve(kind, **a):
    fg = P['fg']; ink = P['ink']; out = ''
    if kind == 'dip':
        out = f'<path d="M30 28V204H384" fill="none" stroke="{fg}" stroke-width="1.5"/><path d="M112 28V204M242 28V204" stroke="{fg}" stroke-width="1" stroke-dasharray="2 4"/>'
        out += f'<path d="M30 72H112C152 72 152 176 192 176H242" fill="none" stroke="{fg}" stroke-width="12"/><path d="M242 176C282 176 282 84 322 84H384" fill="none" stroke="{ink}" stroke-width="12"/>'
        out += m(36, 44, a['labels'][0]) + m(118, 44, a['labels'][1], INK['cobalt']) + m(248, 44, a['labels'][2], ink) + T(30, 238, a['line'], fit(a['line'], 310, 30))
    elif kind == 'cross':
        out = f'<path d="M26 128C150 128 200 122 384 56" fill="none" stroke="{ink}" stroke-width="13"/><path d="M26 128C150 128 200 136 384 196" fill="none" stroke="{fg}" stroke-width="13"/><circle cx="26" cy="128" r="11" fill="{INK["yellow"] if P["bg"] == K else fg}"/>'
        out += T(384, 40, a['up'], fit(a['up'], 300, 40), ink, 'end') + T(352, 238, a['down'], fit(a['down'], 300, 40), fg, 'end')
        if a.get('start'): out += m(22, 160, a['start'], INK['yellow'] if P['bg'] == K else fg)
    elif kind == 'diverge':
        out = f'<path d="M22 196C140 190 250 150 384 40" fill="none" stroke="{ink}" stroke-width="13"/><path d="M22 196C150 192 260 176 384 150" fill="none" stroke="{fg}" stroke-width="13"/>'
        out += T(16, 60, a['up'], fit(a['up'], 230, 56), ink) + T(352, 236, a['down'], fit(a['down'], 250, 30), fg, 'end')
        if a.get('cap'): out += m(18, 84, a['cap'])
    elif kind == 'arch':
        out = f'<path d="M14 200C116 200 128 70 200 70S284 200 386 200" fill="none" stroke="{fg}" stroke-width="13"/><circle cx="200" cy="70" r="15" fill="{INK["cobalt"]}"/><circle cx="270" cy="131" r="12" fill="{INK["red"]}"/>'
        out += T(200, 40, a['title'], fit(a['title'], 360, 32), fg, 'middle') + m(16, 240, a['left'], INK['cobalt'], w=600) + m(352, 240, a['right'], INK['red'], 'end', w=600)
    elif kind == 'bell':
        out = f'<path d="M-10 206C118 206 128 40 200 40S282 206 410 206z" fill="{fg}"/>' + T(200, 184, a['mid'], fit(a['mid'], 150, 46), P['bg'], 'middle') + f'<circle cx="322" cy="170" r="10" fill="{ink}"/>'
        out += T(388, 124, a['tail'], fit(a['tail'], 110, 26), ink, 'end') + (m(16, 232, a['cap']) if a.get('cap') else '')
    elif kind == 'ratchet':
        out = f'<path d="M0 214H96V172H192V130H288V88H400" fill="none" stroke="{fg}" stroke-width="13"/>'
        for i, x in enumerate((96, 192, 288)): out += f'<rect x="{x - 6.5}" y="{172 - i * 42 - 6.5}" width="13" height="13" fill="{ink}"/>'
        out += T(16, 74, a['word'], fit(a['word'], 250, 76)) + T(16, 110, a['line'], fit(a['line'], 200, 26), ink)
    return out

def versus(left, right, inks=('red', 'cobalt'), across=False):
    """Two halves on two grounds, side by side or (across) one over the other. left/right = (head, [small lines])."""
    gl, gr = GROUND[inks[0]], GROUND[inks[1]]
    lit = lambda n: WH if n in ('black', 'cobalt', 'red', 'violet', 'green', 'pink') else K
    fl, fr = lit(inks[0]), lit(inks[1])
    if across:
        out = f'<rect x="0" y="0" width="400" height="125" fill="{gl}"/><rect x="0" y="125" width="400" height="125" fill="{gr}"/>'
        sl = fit(left[0], 368, 96); sr = fit(right[0], 330, 96)
        out += T(14, 62 + sl * .36, left[0], sl, fl) + T(14, 187 + sr * .36, right[0], sr, fr)
        if left[1]: out += m(384, 26, ' '.join(left[1]), fl, 'end')
        if right[1]: out += m(384, 150, ' '.join(right[1]), fr, 'end')
    else:
        s = min(fit(left[0], 168, 92), fit(right[0], 168, 92))
        out = f'<rect x="0" y="0" width="200" height="250" fill="{gl}"/><rect x="200" y="0" width="200" height="250" fill="{gr}"/>'
        out += T(14, 132, left[0], s, fl) + T(214, 132, right[0], s, fr)
        for j, l in enumerate(left[1]): out += m(16, 156 + j * 14, l, fl)
        for j, l in enumerate(right[1]): out += m(216, 156 + j * 14, l, fr)
    P['bg'] = gr
    return out

# ---------- shapes, drawn for one piece each ----------
def curdle(a_label, a_word, b_label, b_word):
    TEXTS.append(a_word); out = m(20, 36, a_label)
    for i, ch in enumerate(a_word): out += f'<text x="{20 + i * 41}" y="84" font-size="42" font-weight="{max(300, 800 - i * 50)}" fill="{K}" opacity="{max(.12, 1 - i * .11):.2f}" {F}>{ch}</text>'
    return out + m(20, 122, b_label, P['ink']) + T(12, 206, b_word, fit(b_word, 330, 104, -0.14), P['ink'], ls=-15)

def bigx(top, left, right, foot):
    out = f'<path d="M30 -30L370 280M370 -30L30 280" stroke="{WH}" stroke-width="74"/>' + m(200, 24, top, WH, 'middle')
    for i, t in enumerate(left): out += m(14, 112 + i * 18, t, WH)
    for i, t in enumerate(right): out += m(386, 112 + i * 18, t, WH, 'end')
    return out + m(200, 240, foot, INK['pink'], 'middle')

def tittle(pre, post, line1, line2):
    """A word whose i carries a round dot in the ink: f(i)re."""
    TEXTS.append(pre + 'i' + post)
    out = f'<text x="10" y="176" font-size="170" font-weight="900" fill="{WH}" letter-spacing="-7.6" {F}>{pre}</text><rect x="82" y="88" width="34" height="88" fill="{WH}"/><circle cx="99" cy="50" r="27" fill="{P["ink"]}"/><text x="124" y="176" font-size="170" font-weight="900" fill="{WH}" letter-spacing="-7.6" {F}>{post}</text>'
    return out + m(16, 212, line1, WH) + m(16, 228, line2, '#8a909c', w=400)

def dipshape(top, bottom):
    out = f'<path d="M-20 70H104C150 70 150 176 196 176H236C282 176 282 70 328 70H420" fill="none" stroke="{K}" stroke-width="22"/><circle cx="238" cy="176" r="14" fill="{WH}"/>'
    return out + T(20, 232, bottom, fit(bottom, 320, 30), WH) + m(20, 36, top, WH)

# ---------- drawn from a type's own fields, for pieces with no entry in the list ----------
def roots(a, b, ma, mb, say=None):
    """A coined word split at its roots, each half in its own ink with its meaning under it."""
    s = fit(a + b, 372, 110); wa = tw(a, s); x = (400 - tw(a + b, s)) / 2
    out = T(x, 132, a, s) + T(x + wa, 132, b, s, P['ink'])
    out += m(x + 4, 160, ma) + m(x + wa + 4, 160, mb, P['ink'], w=600)
    if say: out += m(384, 30, say, anchor='end')
    return out

def page(heading, cue, speech, after=None):
    """A scene: its heading as a script page's, then the first line spoken, large."""
    out = m(18, 30, heading, w=600) + m(18, 62, cue, P['ink'], w=600)
    return out + para(speech, y0=70, y1=204 if after else 232, maxs=54) + (m(18, 232, after) if after else '')

UNITS = {f.__name__: f for f in (roots, page, stack, rows, grow, funnel, shrink, stagger, para, over, ceiling, dissolve, truncate, missing, redact, step, fade, quiet,
                                 spread, runoff, press, leave, mirror, straddle, figureground, overprint, mix, blank, wall, formula, numbers, number,
                                 ratio, grid, axis, bars, curve, versus, curdle, bigx, tittle, dipshape, checklist, marked, links, drain, push)}

SEQ = [0]
def cover(unit, ground='white', ink=None, stamp=None, **args):
    """One cover as a whole SVG. Returns (svg, texts drawn)."""
    del TEXTS[:]
    bg = GROUND[ground]; fg = WH if ground in ('black', 'cobalt', 'red', 'violet', 'green', 'pink') else K
    inkname = ink or DEFAULT_INK[ground]
    SEQ[0] += 1
    P.clear(); P.update(id=SEQ[0], bg=bg, fg=fg, ground=ground, ink=K if inkname == 'black' else WH if inkname == 'white' else INK[inkname], pale=hexmix(bg, fg, .15 if fg == K else .28), pale2=hexmix(bg, fg, .3 if fg == K else .4))
    body = UNITS[unit](**args)
    dark_tile = (P['bg'] != K) if stamp is None else stamp
    svg = f'<svg viewBox="0 0 400 250" role="img"><rect width="400" height="250" fill="{bg}"/>{body}{mark.at(364, 214, 24, dark_tile)}</svg>'
    return svg, list(TEXTS)
