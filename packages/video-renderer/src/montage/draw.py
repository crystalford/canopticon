"""One shot of a montage, drawn (2026-12-27; clip/montage.ts sends the work).

python3 draw.py SHOT.json SEGMENT.mkv OUT.mp4

This is the drawing the Stellantis montage was made with, for any montage: the
footage cropped to the speaker with a slow push, a date line across the top, a
question with its figure on the right, who is speaking, what they say, and a
date card over footage. One shot is one file, so changing a shot draws that
shot again and nothing else. Times in SHOT.json are seconds from the shot's
start; places are shares of the picture, 0 to 1.
"""
import json
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

F = 30
WHITE, GREY, SOFT = (255, 255, 255), (196, 200, 206), (220, 224, 229)
DIM = (92, 96, 102)
# Nothing is written above this on a tall frame: TikTok's search box is there.
TALL_CLEAR = 280

shot = json.load(open(sys.argv[1]))
SEG, OUT = sys.argv[2], sys.argv[3]
TALL = shot["layout"] == "vertical"
W, H = (1080, 1920) if TALL else (1920, 1080)
look = shot.get("look") or {}
# The film look: a wide frame held in bars, colour like a graded film, grain,
# a push that keeps moving, plain cuts, and the names out of the picture.
FILM = bool(look.get("film"))
BAR = 138
# How a video he reads looks (2026-12-31): each has its own colour, type and
# paper, so one day's is not the last one's again. Nothing is amber.
STYLES = {
    "night": dict(accent=(232, 62, 58), ground=(10, 12, 15), font="inter", marker=(255, 186, 178), size=70),
    "ink": dict(accent=(104, 214, 150), ground=(7, 7, 7), font="geist", marker=(176, 236, 200), size=80),
    "deep": dict(accent=(92, 206, 238), ground=(4, 11, 24), font="geist", marker=(170, 226, 246), size=70),
    "paper": dict(accent=(212, 48, 44), ground=(17, 19, 23), font="serif", marker=(255, 178, 172), size=76),
}
STYLE = look.get("style") if FILM and look.get("style") in STYLES else None
HOW = STYLES.get(STYLE) or {}
if FILM:
    PW, PH, PY = (1080, 1050, 384) if TALL else (1920, H - 2 * BAR, BAR)
    # Everything that has to be read sits above what TikTok and YouTube write
    # along the bottom of a tall video.
    if STYLE and TALL:
        PH, PY = 930, 300
else:
    PW, PH, PY = (1080, 922, 488) if TALL else (1920, 1080, 0)
N = int(shot["frames"])
TAIL = int(shot.get("tail", 0))
ACCENT = tuple(look.get("accent") or HOW.get("accent") or (232, 62, 58))
GROUND = tuple(look.get("ground") or HOW.get("ground") or (10, 12, 15))
FACE = "/usr/share/fonts/opentype/inter/Inter-%s.otf"
if "geist" in (look.get("font"), HOW.get("font")):
    FACE = "/usr/share/fonts/truetype/geist/Geist-%s.ttf"
BOLD, SEMI, MED = (FACE % x for x in ("Bold", "SemiBold", "Medium"))
SERIF, SERIF_B = (f"/usr/share/fonts/truetype/geist/SourceSerif4-{x}.ttf" for x in ("Regular", "SemiBold"))
# His own words, and the words of others when they stand alone.
VOICE = SERIF_B if HOW.get("font") == "serif" else SEMI

_fonts = {}
_measure = ImageDraw.Draw(Image.new("L", (8, 8)))


def font(path, size):
    if (path, size) not in _fonts:
        _fonts[(path, size)] = ImageFont.truetype(path, size)
    return _fonts[(path, size)]


def _lines(words, f, width):
    out, c = [], ""
    for w in words:
        if c and _measure.textlength(c + " " + w, font=f) > width:
            out.append(c)
            c = w
        else:
            c = (c + " " + w).strip()
    return out + [c]


def wrap(s, f, width):
    """The narrowest lines that keep the same number of them, so none is a
    word on its own."""
    words = s.split()
    got = _lines(words, f, width)
    if len(got) < 2:
        return got
    lo, hi = max(_measure.textlength(w, font=f) for w in words), width
    if len(_lines(words, f, lo)) > len(got):
        while hi - lo > 4:
            q = (lo + hi) / 2
            if len(_lines(words, f, q)) > len(got):
                lo = q
            else:
                hi = q
        return _lines(words, f, hi)
    return _lines(words, f, lo)


_laid = {}


def text(items, dark=0.78):
    """items: (words, font, size, x, top, l|c|r, width, colour), laid out once
    with a soft shade behind them and kept."""
    k = repr((items, dark))
    if k in _laid:
        return _laid[k]
    im, sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)), Image.new("L", (W, H), 0)
    d, q = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for s, p, size, x, y, al, width, col in items:
        f = font(p, size)
        for line in wrap(s, f, width):
            w = _measure.textlength(line, font=f)
            xx = x - w / 2 if al == "c" else x - w if al == "r" else x
            q.text((xx, y + 2), line, font=f, fill=235, stroke_width=max(3, size // 10), stroke_fill=235)
            d.text((xx, y), line, font=f, fill=tuple(col) + (255,))
            y += int(size * 1.2)
    s, a = cv2.GaussianBlur(np.asarray(sh), (0, 0), 9), np.asarray(im)
    rows = np.where((s.max(1) > 2) | (a[..., 3].max(1) > 0))[0]
    if len(_laid) > 60:
        _laid.pop(next(iter(_laid)))
    if not len(rows):
        _laid[k] = None
        return None
    t, b = rows[0], rows[-1] + 1
    al = cv2.merge([a[t:b, :, 3]] * 3)
    pre = cv2.multiply(a[t:b, :, :3].copy(), al, scale=1 / 255)
    _laid[k] = (t, b, cv2.merge([255 - (s[t:b] * dark).astype(np.uint8)] * 3), 255 - al, pre)
    return _laid[k]


def put(fr, laid, o=1.0):
    if laid is None or o <= 0:
        return
    t, b, s, na, pre = laid
    r = cv2.add(cv2.multiply(cv2.multiply(fr[t:b], s, scale=1 / 255), na, scale=1 / 255), pre)
    fr[t:b] = r if o >= 1 else cv2.addWeighted(r, o, fr[t:b], 1 - o, 0)


# A little more contrast, the corners held down, and shade where words sit.
_x = np.arange(256) / 255
CURVE = np.clip(255 * (_x + 0.055 * np.sin((_x - 0.5) * 2 * np.pi)), 0, 255).astype(np.uint8)
_yy, _xx = np.mgrid[0:PH, 0:PW]
_v = 1 - 0.30 * np.clip(
    np.sqrt(((_xx / PW - 0.5) / 0.75) ** 2 + ((_yy / PH - 0.5) / 0.75) ** 2) - 0.45, 0, 1
)
_r = np.arange(PH)
if TALL:
    _v = _v * np.minimum(1, np.minimum(_r, PH - 1 - _r) / 46)[:, None]
    # Behind the name, which a white lectern would swallow.
    if FILM:
        _v = _v * (1 - 0.62 * np.clip((_r - 0.76 * PH) / (0.12 * PH), 0, 1))[:, None]
elif FILM:
    _v = _v * (1 - 0.55 * np.clip((_r - 0.62 * PH) / (0.34 * PH), 0, 1))[:, None]
else:
    _v = _v * (1 - 0.62 * np.clip((_r - 690) / 270, 0, 1))[:, None]
    _v = _v * (1 - 0.5 * np.clip((250 - _r) / 250, 0, 1) ** 1.2)[:, None]
SHADE = cv2.merge([(_v * 255).astype(np.uint8)] * 3)

# The film's colour: a deeper curve, cold shadows and warm lights, a little
# less of every colour; a glow round the lights; grain that never repeats.
if FILM:
    _s = 0.012 + 0.98 * _x + 0.028 * np.sin((_x - 0.5) * 2 * np.pi)
    _low, _high = (1 - _x) ** 2, _x**2
    GRADE = cv2.merge(
        [
            np.clip(255 * (_s + c), 0, 255).astype(np.uint8)[None, :, None]
            for c in (-0.030 * _low + 0.020 * _high, 0.004 * _low + 0.004 * _high, 0.034 * _low - 0.034 * _high)
        ]
    )
    _k = 0.80
    MUTE = np.float32([[_k + (1 - _k) * (0.3 if j == 0 else 0.59 if j == 1 else 0.11) if i == j else (1 - _k) * (0.3, 0.59, 0.11)[j] for j in range(3)] for i in range(3)])
    _g = np.random.default_rng(7)
    GRAIN = [
        cv2.resize(np.clip(_g.normal(128, 15, (PH // 2 + 40, PW // 2 + 40)), 0, 255).astype(np.uint8), None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR)
        for _ in range(5)
    ]


    INKED = np.clip(255 * (_x + 0.10 * np.sin((_x - 0.5) * 2 * np.pi)), 0, 255).astype(np.uint8)
    DUO = cv2.merge([np.clip(a + (b - a) * _x**0.94, 0, 255).astype(np.uint8)[None, :, None] for a, b in ((3, 226), (12, 242), (30, 252))])


def filmed(o, k):
    o = cv2.LUT(cv2.transform(o, MUTE), GRADE)
    small = cv2.resize(o, (PW // 8, PH // 8), interpolation=cv2.INTER_AREA)
    lit = cv2.GaussianBlur(cv2.subtract(small, (165, 165, 165, 0)), (0, 0), 7)
    lit = cv2.merge([cv2.convertScaleAbs(lit[..., 0], alpha=0.75), cv2.convertScaleAbs(lit[..., 1], alpha=0.45), cv2.convertScaleAbs(lit[..., 2], alpha=0.4)])
    o = cv2.add(o, cv2.resize(lit, (PW, PH), interpolation=cv2.INTER_LINEAR))
    if STYLE and STYLE != "night":
        g = cv2.cvtColor(o, cv2.COLOR_RGB2GRAY)
        if STYLE == "ink":
            o = cv2.cvtColor(cv2.LUT(g, INKED), cv2.COLOR_GRAY2RGB)
        elif STYLE == "deep":
            o = cv2.addWeighted(cv2.LUT(cv2.cvtColor(g, cv2.COLOR_GRAY2RGB), DUO), 0.66, o, 0.34, 0)
        else:
            o = cv2.addWeighted(cv2.cvtColor(g, cv2.COLOR_GRAY2RGB), 0.62, o, 0.38, 0)
    n = GRAIN[k % 5]
    a, b = (k * 37) % 70, (k * 53) % 70
    n = cv2.merge([n[a : a + PH, b : b + PW]] * 3)
    return cv2.addWeighted(o, 1, n, 0.20, -0.20 * 128)


def crop(im, c, z, whole):
    ih, iw = im.shape[:2]
    x0, x1 = c.get("x") or (0, 1)
    y0, y1 = c.get("y") or (0, 1)
    sx, sy, aw, ah = x0 * iw, y0 * ih, (x1 - x0) * iw, (y1 - y0) * ih
    tw, th = PW, PH
    w = min(aw, ah * tw / th) / z
    h = w * th / tw
    if whole and TALL:
        w = aw / z
        th = min(PH, int(PW * ah / aw))
        h = w * th / tw
    left = sx + min(max(c.get("cx", 0.5) * iw - sx - w / 2, 0), aw - w)
    top = sy + max(0, ah - h) * c.get("cy", 0.4)
    m = np.float32([[tw / w, 0, -left * tw / w], [0, th / h, -top * th / h]])
    o = cv2.warpAffine(
        im,
        m,
        (tw, th),
        flags=cv2.INTER_AREA if tw < w * 0.7 else cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )
    if th < PH:
        p = np.zeros((PH, PW, 3), np.uint8)
        a = (PH - th) // 2
        p[a : a + th] = o
        o = p
    o = cv2.LUT(o, CURVE)
    return cv2.addWeighted(o, 1.16, cv2.GaussianBlur(o, (0, 0), 2.2), -0.16, 0)


def ease(t):
    return 1 - (1 - min(1, max(0, t))) ** 3


LX, LW = (70, 940) if TALL else (70, 1780)
LY = 462 if TALL else 1050
LEFT = (70, 366) if TALL else (70, 52)
RIGHT = (1010, 290) if TALL else (1850, 46)
line = shot.get("line")
date = shot.get("date") or ""
track = shot.get("track") or {}
card = shot.get("card")
# His own voice (2026-12-31): somebody else's picture goes on without its sound,
# held well back so nobody takes his words for theirs; or a chart, or a document.
MINE = bool(shot.get("mine"))
chart, quote, board = shot.get("chart"), shot.get("quote"), shot.get("board")
# Where this is in the line he is saying, which may be cut into several shots.
BEAT = shot.get("beat") or {}
SAID_AT, SAID_OF = float(BEAT.get("at") or 0), float(BEAT.get("of") or 0) or N / F


def date_line(fr, p):
    x = int(LX + LW * p)
    cv2.line(fr, (LX, LY), (LX + LW, LY), DIM, 2, cv2.LINE_AA)
    cv2.line(fr, (LX, LY), (x, LY), (236, 238, 240), 3, cv2.LINE_AA)
    for i in line["at"]:
        on = i <= p + 0.001
        cv2.circle(fr, (int(LX + LW * i), LY), 4, (236, 238, 240) if on else DIM, -1, cv2.LINE_AA)
    cv2.circle(fr, (x, LY), 9, ACCENT, -1, cv2.LINE_AA)


def latest(rows, t):
    got = None
    for r in rows or []:
        if t >= r["t"] - 0.02:
            got = r
    return got


def render(k, src):
    t = k / F
    u = k / max(1, N)
    c = dict(shot.get("frame") or {})
    r = latest(shot.get("reframes"), t)
    if r:
        c.update(r)
    # Another recording's picture over this voice.
    o = over_at(k)
    if o:
        c = dict(o.get("frame") or {})
    if FILM:
        since = t - (o["t"] - (o.get("on") or 0) if o else r["t"] if r else 0)
        if BEAT:
            since = SAID_AT + t
        z = 1.02 + min(0.16, 0.013 * since)
    else:
        z = 1.03 + 0.035 * u
    pic = crop(src, c, c.get("z", 1.0) * z, bool(c.get("whole")))
    if FILM:
        pic = filmed(pic, k)
    if card and card.get("black"):
        pic = np.zeros_like(pic)
    if MINE:
        # From the first frame it is plainly not the speaker talking any more.
        pic = held_back(pic, 1 if shot.get("join") else ease((k + (5 if STYLE else 0)) / 14))
    if k < 2 and not FILM and not shot.get("join") and not shot.get("first"):
        g = 0.45 if k == 0 else 0.2
        pic = cv2.addWeighted(pic, 1 - g, np.full_like(pic, 235 if k == 0 else 150), g, 0)
    pic = cv2.multiply(pic, SHADE, scale=1 / 255)
    if TALL or FILM:
        fr = np.zeros((H, W, 3), np.uint8)
        if TALL:
            fr[:] = GROUND
            if STYLE:
                around(fr, pic)
        fr[PY : PY + PH] = np.maximum(pic, np.uint8(GROUND)) if TALL else pic
    else:
        fr = pic
    if line and not FILM:
        date_line(fr, line["from"] + (line["to"] - line["from"]) * ease(k / 14))
    if card and FILM:
        film_card(fr, k)
    elif card:
        o = ease((k - 2) / 8) * (1 - ease((k - N + 5) / 5) if N - k < 5 else 1)
        cy = PY + 330 if TALL else 400
        if card.get("black"):
            cy += 40 if TALL else 20
        fr[PY : PY + PH] = cv2.convertScaleAbs(fr[PY : PY + PH], alpha=1 - 0.42 * o)
        big = 104 if TALL else 132
        lines = len(wrap(card["big"], font(BOLD, big), W - 120))
        put(
            fr,
            text(
                [
                    (card["big"], BOLD, big, W / 2, cy, "c", W - 120, WHITE),
                    (
                        card.get("small") or "",
                        MED,
                        44 if TALL else 50,
                        W / 2,
                        cy + int(big * 1.2) * lines + (26 if TALL else 27),
                        "c",
                        900 if TALL else 1250,
                        WHITE,
                    ),
                ]
            ),
            o,
        )
    top = []
    if FILM:
        if chart:
            film_chart(fr, k)
        elif quote and STYLE:
            film_page(fr, k)
        elif quote:
            film_quote(fr, k)
        elif board:
            {"said": film_said, "versus": film_versus, "timeline": film_times}[board["kind"]](fr, k)
        if not card:
            film_words(fr, t, k)
        return fr
    if date and not card:
        top.append((date, BOLD, 44 if TALL else 46, LEFT[0], LEFT[1], "l", 560, WHITE))
    x, y = RIGHT
    fig, age = track.get("now"), 99
    pop = latest(track.get("pops"), t)
    if pop:
        fig, age = pop, k - pop["t"] * F
    if fig:
        size = int((74 if TALL else 92) * (1.25 - 0.25 * ease(age / 9)))
        top += [
            (track.get("ask") or "", SEMI, 28 if TALL else 30, x, y, "r", 500, GREY),
            (fig["value"], BOLD, size, x, y + (36 if TALL else 38), "r", 620, WHITE),
            (
                fig.get("label") or "",
                MED,
                26 if TALL else 29,
                x,
                y + (126 if TALL else 150),
                "r",
                470 if TALL else 640,
                GREY,
            ),
        ]
    elif track.get("ask") and not card:
        top.append((track["ask"], SEMI, 34 if TALL else 38, x, y + (82 if TALL else 12), "r", 500, WHITE))
    put(fr, text(top))
    who = latest(shot.get("who"), t)
    if who and not card:
        name, role = who["name"], who.get("role") or ""
        if TALL:
            yy = PY + PH - 104
            rows = [(name, BOLD, 40, 60, yy - 8, "l", 940, WHITE), (role, MED, 31, 60, yy + 42, "l", 960, SOFT)]
        else:
            rows = [
                (name, BOLD, 40, W / 2, 790, "c", 1500, WHITE),
                (role, MED, 30, W / 2, 840, "c", 1500, SOFT),
            ]
        put(fr, text(rows), ease(k / 6))
    cap = latest(shot.get("caps"), t)
    if cap and cap["text"]:
        y = PY + PH + 34 if TALL else 888
        put(fr, text([(cap["text"], SEMI, 56 if TALL else 52, W / 2, y, "c", 960 if TALL else 1500, WHITE)]))
    return fr


def film_card(fr, k):
    """A film's card: on the same left edge as the names and the date, low in
    the frame, in the names' own weight. It comes and goes slowly."""
    o = ease((k - 3) / 16) * (1 - ease((k - N + 12) / 12) if N - k < 12 else 1)
    if not card.get("black"):
        fr[PY : PY + PH] = cv2.convertScaleAbs(fr[PY : PY + PH], alpha=1 - 0.5 * o)
    big, small, wide = (76, 40, 900) if TALL else (84, 38, 1240)
    said = card.get("small") or ""
    rows = len(wrap(card["big"], font(SEMI, big), wide))
    under = len(wrap(said, font(MED, small), wide)) if said else 0
    y = PY + PH - 96 - int(big * 1.2) * rows - (int(small * 1.2) * under + 22 if said else 0)
    items = [(card["big"], SEMI, big, 70, y, "l", wide, WHITE)]
    if said:
        items.append((said, MED, small, 72, y + int(big * 1.2) * rows + 22, "l", wide, GREY))
    put(fr, text(items), o)


_ramp = np.clip(np.abs(np.arange(H) - (PY + PH / 2)) - PH / 2, 0, None)
_fall = np.clip(1 - _ramp / 620, 0.12, 1)[:, None, None].astype(np.float32)


def around(fr, pic):
    """The rest of a tall frame: the same picture far out of focus, falling away
    to the ground, so nothing under it is an empty band."""
    s = cv2.resize(pic, (54, 96), interpolation=cv2.INTER_AREA)
    s = cv2.GaussianBlur(s, (0, 0), 7)
    b = cv2.resize(s, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    n = GRAIN[int(pic[0, 0, 0]) % 5]
    b = b * 0.42 * _fall + np.float32(GROUND) * (1 - 0.42 * _fall)
    b += cv2.resize(n, (W, H), interpolation=cv2.INTER_NEAREST)[..., None].astype(np.float32) * 0.05 - 6.4
    fr[:] = np.clip(b, 0, 255).astype(np.uint8)


def held_back(pic, o):
    """Darker, with most of its colour gone."""
    if STYLE and STYLE != "night":
        # These have their own colour already, so only the light goes down.
        f = 0.17 if chart or quote or (board and board["kind"] != "said") else 0.34
        return cv2.convertScaleAbs(pic, alpha=1 - o * (1 - f))
    grey = cv2.cvtColor(cv2.cvtColor(pic, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
    low = 0.16 if chart or quote or board else 0.40
    if board and board["kind"] == "said":
        low = 0.30
    return cv2.addWeighted(pic, 1 - o * (1 - low * 0.35), grey, o * low * 0.65, 0)


def film_chart(fr, k):
    """One figure, or bars that grow in one after another."""
    out = 1 - ease((k - N + 8) / 8) if N - k < 8 and not shot.get("holds") else 1
    t0 = SAID_AT + k / F if BEAT else 99 if shot.get("join") else k / F
    o = ease(t0 / 0.4) * out
    left, wide = 70, (940 if TALL else 1560)
    items = chart["items"]
    top = PY + (70 if TALL else 56)
    title, src = chart.get("title") or "", chart.get("source") or ""
    f = 48 if TALL else 46
    head = len(wrap(title, font(SEMI, f), wide)) * int(f * 1.2) if title else 0
    rows = [(title, SEMI, f, left, top, "l", wide, WHITE)] if title else []
    # On a wide frame his words run across the bottom of the picture, so the
    # source goes under the title there.
    foot = PY + PH - (176 if TALL else 190)
    if src:
        rows.append((src, MED, 27, left, foot if TALL else top + head + (6 if head else 0), "l", wide, GREY))
        head += 0 if TALL else 34
    if rows:
        put(fr, text(rows), o)
    a, b = top + head + 40, foot - 26
    if len(items) == 1:
        x = items[0]
        size = 210 if TALL else 220
        while _measure.textlength(x["text"], font=font(BOLD, size)) > wide:
            size -= 10
        y = a + max(0, (b - a - size - 70) // 2)
        put(fr, text([(x["text"], BOLD, size, left, y, "l", wide * 2, WHITE), (x.get("label") or "", MED, 44, left + 6, y + int(size * 1.2), "l", wide, SOFT)]), o)
        return
    each = min(190 if TALL else 170, (b - a) // len(items))
    a += max(0, (b - a - each * len(items)) // 2)
    most = max(1e-9, max(i["value"] for i in items))
    lit = any(i.get("hot") for i in items)
    val = min(56, int(each * 0.36))
    room = wide - max(_measure.textlength(i["text"], font=font(BOLD, val)) for i in items) - 24
    for n, i in enumerate(items):
        go = ease((t0 - 0.25 - 0.16 * n) / 0.8)
        y = a + n * each
        lab = min(36, int(each * 0.24))
        h = min(58, int(each * 0.36))
        put(fr, text([(i.get("label") or "", MED, lab, left, y, "l", wide, SOFT)]), min(o, go * 2))
        w = int(max(6, room * i["value"] / most) * go)
        yy = y + int(lab * 1.45)
        col = np.float32(ACCENT if i.get("hot") or not lit else (150, 156, 164))
        if w > 0:
            box = fr[yy : yy + h, left : left + w].astype(np.float32)
            fr[yy : yy + h, left : left + w] = (box * (1 - 0.95 * out) + col * 0.95 * out).astype(np.uint8)
        put(fr, text([(i["text"], BOLD, val, left + w + 20, yy + (h - int(val * 1.2)) // 2, "l", 900, WHITE)]), min(o, go))


def film_quote(fr, k):
    """What a document says, word for word, and whose words they are."""
    o = 1 if shot.get("join") else ease((k - 2) / 12)
    wide = 930 if TALL else 1480
    f = 60 if TALL else 62
    said = "\u201c" + quote["text"].strip("\u201c\u201d\" ") + "\u201d"
    while f > 34 and len(wrap(said, font(SEMI, f), wide)) * f * 1.2 > PH * 0.58:
        f -= 4
    h = len(wrap(said, font(SEMI, f), wide)) * int(f * 1.2)
    y = PY + max(60, (PH - h - (190 if TALL else 270)) // 2)
    put(fr, text([(said, SEMI, f, 70, y, "l", wide, WHITE), (quote.get("who") or "", MED, 34, 72, y + h + 26, "l", wide, GREY)]), o)


# ------------------------------------------------------------ what a line rests on
# The words of a document on its page, what somebody said with the part he means
# marked, two things side by side, or dates in a row (2026-12-31).
SHEET, SHEET_INK, SHEET_GREY = (234, 237, 240), (22, 26, 32), (126, 133, 143)
# A wide picture keeps its foot for his words.
AH = PH - 118 if TALL else PH - 176


def words_of(s, on):
    return [(w, on) for w in (s or "").split()]


def flow(ws, face, face_on, size, width):
    """Words in lines, each with its place, in the narrowest lines that keep the
    same number of them, so the last one is not a word on its own."""
    got = set_out(ws, face, face_on, size, width)
    lo, hi = width * 0.5, width
    while got[1] > 1 and hi - lo > 6:
        mid = (lo + hi) / 2
        if set_out(ws, face, face_on, size, mid)[1] > got[1]:
            lo = mid
        else:
            hi = mid
    return set_out(ws, face, face_on, size, hi) if got[1] > 1 else got


def set_out(ws, face, face_on, size, width):
    """(word, marked, x, line) for each."""
    out, x, n = [], 0.0, 0
    gap = _measure.textlength(" ", font=font(face, size))
    for w, on in ws:
        d = _measure.textlength(w, font=font(face_on if on else face, size))
        # A comma that follows the marked words stays against them.
        if out and w[0] in ",.;:)":
            x -= gap * 0.7
        if x and x + d > width:
            x, n = 0.0, n + 1
        out.append((w, on, x, n, d))
        x += d + gap
    return out, n + 1


def runs(laid):
    """The marked stretches, one to a line: (from, to, line)."""
    out = []
    for _, on, x, n, d in laid:
        if not on:
            continue
        if out and out[-1][2] == n and x - out[-1][1] < 60:
            out[-1][1] = x + d
        else:
            out.append([x, x + d, n])
    return out


def swept(rs, p):
    """How much of each stretch has been gone over, at one speed."""
    left = sum(b - a for a, b, _ in rs) * p
    for a, b, n in rs:
        d = min(b - a, left)
        left -= d
        if d > 0:
            yield a, a + d, n


def went(k, first, most=3.4):
    """From 0 to 1 while he is saying it."""
    return min(1, max(0, (SAID_AT + k / F - first) / max(0.9, min(most, SAID_OF * 0.55))))


_page = []


def page():
    if _page:
        return _page[0]
    mx = 44 if TALL else 170
    w = PW - 2 * mx
    pad = 56 if TALL else 90
    ws = words_of(quote.get("before"), False) + words_of(quote["text"].strip("\u201c\u201d\" "), True) + words_of(quote.get("after"), False)
    size = 62 if TALL else 60
    top = 150
    while size > 30:
        laid, n = flow(ws, SERIF, SERIF_B, size, w - 2 * pad)
        if n * size * 1.42 < AH - top - 90:
            break
        size -= 3
    h = max(AH - 60, int(top + n * size * 1.42 + 80))
    im = Image.new("RGB", (w, h), SHEET)
    d = ImageDraw.Draw(im)
    who = wrap(quote.get("who") or "", font(MED, 30), w - 2 * pad)[:2]
    for i, line in enumerate(who):
        d.text((pad, 38 + i * 38), line, font=font(MED, 30), fill=SHEET_GREY)
    d.line([(pad, 122), (w - pad, 122)], fill=(200, 205, 211), width=2)
    off = top + max(0, (AH - 60 - top - 60 - int(n * size * 1.42)) // 3)
    for word, on, x, ln, _ in laid:
        d.text((pad + x, off + ln * size * 1.42), word, font=font(SERIF_B if on else SERIF, size), fill=SHEET_INK if on else (92, 99, 110))
    _page.append((np.asarray(im), runs(laid), pad, off, size, mx))
    return _page[0]


def film_page(fr, k):
    im, rs, pad, off, size, mx = page()
    t0 = SAID_AT + k / F
    im = im.copy()
    for a, b, n in swept(rs, went(k, 0.7)):
        y = int(off + n * size * 1.42)
        box = im[y - int(size * 0.02) : y + int(size * 1.28), int(pad + a - 8) : int(pad + b + 8)]
        box[:] = cv2.multiply(box, np.full_like(box, HOW["marker"]), scale=1 / 255)
    z = 1 + min(0.05, 0.006 * t0)
    h, w = im.shape[:2]
    up = (1 - ease(t0 / 0.55)) * 90
    m = np.float32([[z, 0, mx - (z - 1) * w / 2], [0, z, 60 + up - (z - 1) * h * 0.35]])
    area = fr[PY : PY + AH]
    mask = cv2.warpAffine(np.full((h, w), 255, np.uint8), m, (PW, AH), flags=cv2.INTER_LINEAR)
    lay = cv2.warpAffine(im, m, (PW, AH), flags=cv2.INTER_LINEAR)
    soft = cv2.GaussianBlur(cv2.resize(mask, (PW // 8, AH // 8)), (0, 0), 5)
    soft = cv2.merge([255 - (cv2.resize(soft, (PW, AH)) * 0.6).astype(np.uint8)] * 3)
    o = ease(t0 / 0.35)
    under = cv2.multiply(area, soft, scale=1 / 255)
    a3 = cv2.merge([mask] * 3)
    done = cv2.add(cv2.multiply(under, 255 - a3, scale=1 / 255), cv2.multiply(lay, a3, scale=1 / 255))
    area[:] = done if o >= 1 else cv2.addWeighted(done, o, area, 1 - o, 0)


_said = []


def film_said(fr, k):
    """What was said, word for word, with a line drawn under the part he means."""
    wide = 900 if TALL else 1480
    if not _said:
        full = board["text"].strip("\u201c\u201d\" ")
        at = full.find(board.get("mark") or "\0")
        end = at + len(board.get("mark") or "")
        ws = words_of(full[:at], False) + words_of(full[at:end], True) + words_of(full[end:], False) if at >= 0 else words_of(full, False)
        ws = [("\u201c" + ws[0][0], ws[0][1]), *ws[1:]]
        ws[-1] = (ws[-1][0] + "\u201d", ws[-1][1])
        size = 76
        while size > 38:
            laid, n = flow(ws, VOICE, VOICE, size, wide)
            if n * size * 1.36 < AH - 250:
                break
            size -= 4
        _said.append((laid, n, size))
    laid, n, size = _said[0]
    step = size * 1.36
    y = PY + int((AH - n * step - 60) / 2)
    p = went(k, 0.5, 2.2)
    quiet = ease((p - 0.6) / 0.4) if any(on for _, on, *_ in laid) else 0
    o = ease((SAID_AT + k / F) / 0.4)
    for on in (False, True):
        rows = [(w, VOICE, size, 70 + x, y + ln * step, "l", 9999, WHITE) for w, m, x, ln, _ in laid if m == on]
        if rows:
            put(fr, text(rows), o * (1 - (0 if on else 0.52 * quiet)))
    for a, b, ln in swept(runs(laid), p):
        yy = int(y + ln * step + size * 1.16)
        cv2.rectangle(fr, (int(70 + a), yy), (int(70 + b), yy + max(5, size // 11)), ACCENT, -1)
    put(fr, text([(board.get("who") or "", MED, 34, 72, y + n * step + 28, "l", wide, SOFT)]), o)


def film_versus(fr, k):
    """What was said, then what the record says."""
    t0 = SAID_AT + k / F
    second = min(2.4, max(0.9, SAID_OF * 0.3))
    for i, side in enumerate((board["left"], board["right"])):
        o = ease((t0 - (0 if i == 0 else second)) / 0.45)
        if o <= 0:
            continue
        w = 900 if TALL else 800
        room = (AH - 120) // 2 - 70 if TALL else AH - 240
        size = 60
        while size > 34 and len(wrap(side["text"], font(VOICE, size), w)) * size * 1.2 > room:
            size -= 3
        x = 70 if TALL or i == 0 else 1000
        y = PY + 64 + (i * (AH - 60) // 2 if TALL else 60)
        slide = int((1 - o) * 26)
        put(
            fr,
            text([(side["who"], SEMI, 34, x, y + slide, "l", w, ACCENT if i else SOFT), (side["text"], VOICE, size, x, y + 56 + slide, "l", w, WHITE)]),
            o,
        )
    g = int((900 if TALL else AH - 200) * ease(t0 / 0.8))
    if TALL:
        yy = PY + 30 + (AH - 60) // 2
        cv2.line(fr, (70, yy), (70 + g, yy), (120, 126, 134), 2, cv2.LINE_AA)
    else:
        cv2.line(fr, (945, PY + 120), (945, PY + 120 + g), (120, 126, 134), 2, cv2.LINE_AA)


def film_times(fr, k):
    """Dates in a row, each coming up as he goes on."""
    t0 = SAID_AT + k / F
    its = board["items"]
    title = board.get("title") or ""
    src = board.get("source") or ""
    top = PY + 60
    rows = [(title, SEMI, 46, 70, top, "l", 900 if TALL else 1700, WHITE)]
    head = len(wrap(title, font(SEMI, 46), 900 if TALL else 1700)) * 55 if title else 0
    if src:
        rows.append((src, MED, 27, 70, top + head + 6, "l", 900 if TALL else 1700, GREY))
        head += 40
    put(fr, text(rows), ease(t0 / 0.4))
    each = min(2.6, SAID_OF * 0.62 / len(its))
    a, b = top + head + 46, PY + AH - 40
    for i, it in enumerate(its):
        o = ease((t0 - 0.35 - i * each) / 0.5)
        if o <= 0:
            break
        col = ACCENT if it.get("hot") else (214, 218, 223)
        if TALL:
            step = min(190, (b - a) // len(its))
            y = a + i * step
            if i:
                cv2.line(fr, (84, y - step + 34), (84, int(y - step + 34 + (step - 14) * o)), (120, 126, 134), 3, cv2.LINE_AA)
            cv2.circle(fr, (84, y + 24), int(11 * o), col, -1, cv2.LINE_AA)
            put(fr, text([(it["when"], BOLD, 40, 124, y, "l", 800, col if it.get("hot") else WHITE), (it["text"], MED, 36, 124, y + 50, "l", 800, SOFT)]), o)
        else:
            step = 1780 // len(its)
            x, y = 70 + i * step, a + 70
            if i:
                cv2.line(fr, (x - step + 14, y), (int(x - step + 14 + (step - 16) * o), y), (120, 126, 134), 3, cv2.LINE_AA)
            cv2.circle(fr, (x + 11, y), int(12 * o), col, -1, cv2.LINE_AA)
            put(fr, text([(it["when"], BOLD, 42, x, y + 36, "l", step - 40, col if it.get("hot") else WHITE), (it["text"], MED, 36, x, y + 94, "l", step - 50, SOFT)]), o)


def film_words(fr, t, k):
    """The date and what is left on the count at the top, who is talking and
    where it is from under the picture, and what is said."""
    y = (PY + 22 if STYLE else 296) if TALL else 46
    if date:
        put(fr, text([(date, SEMI, 42 if TALL else 38, 70, y, "l", 640, SOFT)]))
    n = shot.get("count")
    if n:
        new = n.get("new") and k < 20
        size = int((46 if TALL else 44) * (1.22 - 0.22 * ease(k / 10) if new else 1))
        put(fr, text([(n["text"], BOLD, size, W - 70, y - (4 if TALL else 5), "r", 560, ACCENT if new else WHITE)]))
    o = over_at(k)
    who = latest(shot.get("who"), t)
    credit = (o or {}).get("credit") or shot.get("credit") or ""
    if TALL:
        yy = PY + PH - 112
        if who:
            rows = [(who["name"], BOLD, 42, 60, yy, "l", 940, WHITE), (who.get("role") or "", MED, 31, 60, yy + 52, "l", 960, SOFT)]
            put(fr, text(rows), 1 if MINE and STYLE else ease((t - who["t"]) * F / 8))
        if credit:
            put(fr, text([(credit, MED, 26, W - 60, PY + 22, "r", 600, SOFT)]), 0.8)
    else:
        yy = H - BAR + 30
        if who:
            rows = [(who["name"], BOLD, 36, 70, yy, "l", 1100, WHITE), (who.get("role") or "", MED, 27, 70, yy + 44, "l", 1200, GREY)]
            put(fr, text(rows), 1 if MINE and STYLE else ease((t - who["t"]) * F / 8))
        if credit:
            put(fr, text([(credit, MED, 27, W - 70, yy + 22, "r", 560, GREY)]))
    cap = latest(shot.get("caps"), t)
    if cap and cap["text"] and MINE and not chart and not quote and not board:
        # What he says stands on the picture itself.
        f, wide = (70, 930) if TALL else (72, 1500)
        if STYLE:
            # Clear of the buttons down the right of a phone.
            f, wide = HOW["size"], 850 if TALL else 1400
        rows = len(wrap(cap["text"], font(VOICE, f), wide))
        y = PY + (PH - int(f * 1.2) * rows) // 2 - (20 if TALL else 10)
        if STYLE in ("ink", "paper"):
            y = PY + PH - int(f * 1.2) * rows - (150 if TALL else 90)
        put(fr, text([(cap["text"], VOICE, f, 70, y, "l", wide, WHITE)]), ease((t - cap["t"]) * F / 5 + 0.35))
    elif cap and cap["text"]:
        f = 58 if TALL else 54
        rows = len(wrap(cap["text"], font(SEMI, f), 960 if TALL else 1480))
        y = PY + PH + 14 if TALL else H - BAR - 34 - int(f * 1.2) * rows
        put(fr, text([(cap["text"], SEMI, f, W / 2, y, "c", 960 if TALL else 1480, WHITE)]))


OVERS = shot.get("over") or []


def over_at(k):
    for o in OVERS:
        a = int(round(o["t"] * F))
        if a <= k < a + int(round(o["s"] * F)):
            return o
    return None


def frames():
    """The turn's own picture, or another recording's over its voice."""
    own = read(SEG, N)
    others = {}
    held = None
    for k in range(N):
        mine = next(own)
        # Stopped on the speaker while he goes through what they said.
        if board and board["kind"] == "said":
            held = mine if held is None else held
            yield held
            continue
        o = over_at(k)
        if not o:
            yield mine
            continue
        i = OVERS.index(o)
        if i not in others:
            n = int(round(o["s"] * F))
            late, stop = (0, n + 1) if o.get("hold") else whole_views(o["file"], n)
            it = read(o["file"], late + n + 1)
            for _ in range(late):
                next(it, None)
            others[i] = [it, None, False, stop - late]
        got = others[i]
        got[3] -= 1
        # A scrap of the next view never shows: the last picture stays.
        if got[3] < 0 and got[1] is not None:
            got[2] = True
        if not got[2]:
            nxt = next(got[0], None)
            # Carried over a cut, the last picture stays, so nothing flashes.
            if o.get("hold") and got[1] is not None and nxt is not None and jumped(got[1], nxt):
                got[2] = True
            elif nxt is not None:
                got[1] = nxt
        yield got[1] if got[1] is not None else mine


# A view on screen for less than this looks like a mistake.
SCRAP = int(1.0 * F)


def whole_views(path, n):
    """Footage over a voice, without a scrap of another view at either end: how
    many frames to skip, and the frame to stop at. The file runs a second past
    what was asked for."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-an", "-vf", f"setpts=PTS-STARTPTS,fps={F},scale=64:36:flags=area"]
        + ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True,
    ).stdout
    x = np.frombuffer(raw, np.uint8)
    x = x[: len(x) // 6912 * 6912].reshape(-1, 36, 64, 3).astype(np.int16)
    cuts = cuts_in(x)
    if n < SCRAP * 1.5:
        return 0, n + 1
    first = [c for c in cuts if 0 < c < SCRAP]
    late = first[-1] if first and len(x) - first[-1] > SCRAP else 0
    last = [c for c in cuts if late + n - SCRAP < c < late + n]
    return late, last[0] if last else late + n + 1


def cuts_in(x):
    """Frames where the camera changed: clip/montage.ts, cutsIn."""
    if len(x) < 4:
        return []
    d = np.abs(x[1:] - x[:-1]).mean((1, 2, 3))
    out = []
    for k in np.flatnonzero(d > 5):
        near = np.r_[d[max(0, k - 8) : k], d[k + 1 : k + 9]]
        lasts = np.abs(x[min(len(x) - 1, k + 3)] - x[max(0, k - 1)]).mean() > 5
        if d[k] > 5 * np.median(near) + 1 and lasts and (not out or k + 1 - out[-1] > 3):
            out.append(int(k) + 1)
    return out


def jumped(a, b):
    p, q = (cv2.resize(x, (64, 36), interpolation=cv2.INTER_AREA).astype(np.int16) for x in (a, b))
    return float(np.abs(p - q).mean()) > 24


def read(path, n):
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
        capture_output=True,
        text=True,
    ).stdout.strip().split("\n")[0].strip(",")
    if not probe and path != SEG:
        return
    iw, ih = (int(v) for v in probe.split(",")[:2])
    # Read as an ordinary 16:9 picture whatever shape it was kept in; one filmed
    # on a phone held upright keeps its own shape, or it would be a thin strip.
    if ih > iw * 1.2:
        sw, sh = 1080, 1080 * ih // iw // 2 * 2
    else:
        sw = min(1920, max(960, iw)) // 2 * 2
        sh = sw * 9 // 16 // 2 * 2
    fit = f"scale={sw}:{sh}:force_original_aspect_ratio=decrease:flags=bicubic,pad={sw}:{sh}:(ow-iw)/2:(oh-ih)/2,setsar=1"
    speed = float(shot.get("speed") or 1) if path == SEG else 1
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", path, "-an", "-vf", f"setpts=(PTS-STARTPTS)/{speed},fps={F},{fit}"]
        + ["-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    last, size = None, sw * sh * 3
    for _ in range(n):
        b = p.stdout.read(size)
        if len(b) == size:
            last = np.frombuffer(b, np.uint8).reshape(sh, sw, 3)
        if last is None:
            # One shown over the voice can be missed; the turn's own cannot.
            if path != SEG:
                break
            sys.exit("the recording has no picture there")
        yield last
    p.stdout.close()
    p.wait()


def main():
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-"]
        + ["-i", SEG, "-map", "0:v", "-map", "1:a:0?"]
        + ["-af", f"asetpts=PTS-STARTPTS,aresample=48000,apad,atrim=duration={(N + TAIL) / F:.4f}"]
        + ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24" if FILM else "19", "-pix_fmt", "yuv420p", "-g", "60"]
        + ["-profile:v", "high", "-video_track_timescale", "15360", "-c:a", "aac", "-b:a", "256k", "-ac", "2"]
        + ["-movflags", "+faststart", "-t", f"{(N + TAIL) / F:.4f}", OUT],
        stdin=subprocess.PIPE,
    )
    last = None
    for k, src in enumerate(frames()):
        last = render(k, src)
        enc.stdin.write(last.tobytes())
    for k in range(TAIL):
        enc.stdin.write(cv2.convertScaleAbs(last, alpha=max(0, 1 - k / (TAIL * 0.75))).tobytes())
    enc.stdin.close()
    if enc.wait() != 0:
        sys.exit("the shot could not be written")


if __name__ == "__main__":
    cv2.setNumThreads(2)
    main()
