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
import mmap
import multiprocessing
import os
import queue
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Before anything is drawn: threads OpenCV had started would not be there in the
# processes this is split over (main).
cv2.setNumThreads(1)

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


_least = np.full((PH, PW, 3), GROUND, np.uint8)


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


def opens():
    """When a graphic comes up: once the picture behind has gone dark, or a little
    before its first part when that is a while off, so it never stands there empty
    and the dark is never left on its own (2027-01-01, the author: "it should fade
    to dark and then the graphic comes up")."""
    its = (chart or board or {}).get("items") or []
    if not MINE or not (chart or quote or board) or (board and board["kind"] == "said"):
        return 0.0
    at = its[0].get("at") if its and not (board and board["kind"] == "split") else None
    return DARK if at is None or at < 3.2 else min(at - 1.5, 2.2)


# How long the speaker is seen going dark before anything comes up over them.
DARK = 0.5
OPEN = opens()
# Whether something comes up over the darkened picture.
GOES = bool(chart or quote or board or shot.get("over"))

# Him, in a corner while he speaks (2027-01-01, the author: "put the camera on
# ... in the corner ... a little nice rounded rectangle"). On a wide frame it
# stands at the bottom right, under where a graphic ends; on a tall one under the
# picture, above what TikTok writes.
ME = shot.get("me")
MEW, MEH = (340, 408) if TALL else (408, 272)
MEX, MEY = (60, PY + PH + 24) if TALL else (W - 70 - MEW, H - 34 - MEH)


def _panel():
    m = Image.new("L", (MEW * 2, MEH * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, MEW * 2 - 1, MEH * 2 - 1), 60, fill=255)
    e = Image.new("L", (MEW * 2, MEH * 2), 0)
    ImageDraw.Draw(e).rounded_rectangle((1, 1, MEW * 2 - 2, MEH * 2 - 2), 59, outline=255, width=4)
    a, b = (np.asarray(x.resize((MEW, MEH), Image.LANCZOS), np.float32)[..., None] / 255 for x in (m, e))
    return np.repeat(a, 3, 2), np.repeat(b * 0.34, 3, 2)


def face():
    """His camera, a frame at a time, cut to the shape of the corner."""
    size = MEW * MEH * 3
    fit = f"scale={MEW}:{MEH}:force_original_aspect_ratio=increase:flags=bicubic,crop={MEW}:{MEH}:(iw-ow)/2:(ih-oh)*0.4,setsar=1"
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", ME["file"], "-an", "-vf", f"fps={F}:start_time=0,{fit},eq=contrast=1.05:saturation=0.94"]
        + ["-frames:v", str(N), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    last = None
    while True:
        b = p.stdout.read(size)
        if len(b) == size:
            last = np.frombuffer(b, np.uint8).reshape(MEH, MEW, 3)
        yield last


if ME:
    _mask, _edge = _panel()
# His camera's picture for the frame being drawn.
_face_now = [None]


def film_me(fr, k):
    """Comes up as he starts and goes as he stops; through a cut it stays."""
    got = _face_now[0]
    if got is None:
        return
    o = ease((k + 1) / 9) if ME.get("in") else 1.0
    if ME.get("out") and N - k < 7:
        o *= ease((N - k) / 7)
    rise = int(round((1 - o) * 26))
    y = min(H - MEH, MEY + rise)
    at = fr[y : y + MEH, MEX : MEX + MEW]
    a = _mask * o
    got = cv2.add(cv2.multiply(got, 1 - _edge, dtype=cv2.CV_32F), 255 * _edge)
    at[:] = cv2.add(cv2.multiply(at, 1 - a, dtype=cv2.CV_32F), cv2.multiply(got, a)).astype(np.uint8)


def risen(k):
    """Seconds since the graphic came up."""
    return SAID_AT + k / F - OPEN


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
    if MINE and shot.get("lit") and o:
        # Footage comes up out of the dark the first time, and cuts after that.
        since = k - int(round(o["t"] * F))
        if o is OVERS[0] and o["t"] > 0 and since < 12:
            pic = cv2.convertScaleAbs(pic, alpha=0.10 + 0.90 * ease((since + 1) / 12))
    elif MINE:
        # From the first frame it is plainly not the speaker talking any more.
        pic = held_back(pic, 1 if shot.get("join") else ease((k + (5 if STYLE else 0)) / 14), k)
    if k < 2 and not FILM and not shot.get("join") and not shot.get("first"):
        g = 0.45 if k == 0 else 0.2
        pic = cv2.addWeighted(pic, 1 - g, np.full_like(pic, 235 if k == 0 else 150), g, 0)
    pic = cv2.multiply(pic, SHADE, scale=1 / 255)
    if TALL or FILM:
        fr = np.zeros((H, W, 3), np.uint8)
        if TALL and STYLE:
            around(fr, pic)
        elif TALL:
            fr[:] = GROUND
        fr[PY : PY + PH] = cv2.max(pic, _least) if TALL else pic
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
        if risen(k) < 0:
            pass
        elif chart and MINE and STYLE:
            film_bars(fr, k)
        elif chart:
            film_chart(fr, k)
        elif quote and STYLE:
            film_page(fr, k)
        elif quote:
            film_quote(fr, k)
        elif board:
            {"said": film_said, "versus": film_versus, "timeline": film_times, "split": film_split, "cross": film_cross, "fork": film_fork}[board["kind"]](fr, k)
        if not card:
            film_words(fr, t, k)
        if ME:
            film_me(fr, k)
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
_fall = np.clip(1 - _ramp / 620, 0.12, 1)[::4, None, None].astype(np.float32)
_dim = np.broadcast_to(0.42 * _fall, (H // 4, W // 4, 3)).copy()
_floor = np.float32(GROUND) * (1 - _dim)


def around(fr, pic):
    """The rest of a tall frame: the same picture far out of focus, falling away
    to the ground, so nothing under it is an empty band."""
    s = cv2.resize(pic, (54, 96), interpolation=cv2.INTER_AREA)
    s = cv2.GaussianBlur(s, (0, 0), 7)
    # Worked out at a quarter of the size: there is nothing sharp in it, and it
    # was nearly half the time a tall frame took (2027-01-01).
    b = cv2.resize(s, (W // 4, H // 4), interpolation=cv2.INTER_CUBIC)
    b = cv2.add(cv2.multiply(b, _dim, dtype=cv2.CV_32F), _floor)
    b = cv2.resize(b, (W, H), interpolation=cv2.INTER_LINEAR)
    cv2.add(b, _specks(int(pic[0, 0, 0]) % 5), dst=b)
    cv2.convertScaleAbs(cv2.max(b, 0), dst=fr)


_noise = {}


def _specks(i):
    """The grain over the soft part, which also keeps its slow fades from banding."""
    if i not in _noise:
        n = cv2.resize(GRAIN[i], (W, H), interpolation=cv2.INTER_NEAREST).astype(np.float32) * 0.05 - 6.4
        _noise[i] = cv2.merge([n] * 3)
    return _noise[i]


def held_back(pic, o, k):
    """Darker, with most of its colour gone, and out of focus under a graphic so
    nothing written in it can be read through one."""
    up = min(o, ease(risen(k) / 0.6)) if chart or quote or (board and board["kind"] != "said") else 0
    if STYLE and up > 0:
        o_soft = up
        q = cv2.GaussianBlur(cv2.resize(pic, (PW // 8, PH // 8), interpolation=cv2.INTER_AREA), (0, 0), 0.5 + 3.5 * o_soft)
        soft = cv2.resize(q, (pic.shape[1], pic.shape[0]), interpolation=cv2.INTER_CUBIC)
        pic = cv2.addWeighted(soft, o_soft, pic, 1 - o_soft, 0)
    if STYLE and STYLE != "night":
        # These have their own colour already, so only the light goes down. With
        # nothing to come up it goes less dark: it is all there is to see.
        f = (0.34 if GOES else 0.52) - (0.17 if GOES else 0) * up
        return cv2.convertScaleAbs(pic, alpha=1 - o * (1 - f))
    grey = cv2.cvtColor(cv2.cvtColor(pic, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
    low = (0.40 if GOES else 0.56) - 0.24 * up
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
# With none of his words written, the picture's foot and the space under a tall
# one are the graphic's.
if MINE and STYLE:
    AH = 1100 if TALL else PH
    if ME:
        # What his own picture leaves.
        AH = 940 if TALL else 640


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
    put(fr, text(rows), ease(risen(k) / 0.4))
    each = min(2.6, SAID_OF * 0.62 / len(its))
    a, b = top + head + 46, PY + AH - 40
    for i, it in enumerate(its):
        o = ease((t0 - (it["at"] if it.get("at") is not None else 0.35 + i * each)) / 0.5)
        if o <= 0:
            break
        col = ACCENT if it.get("hot") else (214, 218, 223)
        if TALL:
            step = min(250, (b - a) // len(its))
            y = a + i * step
            if i:
                cv2.line(fr, (84, y - step + 34), (84, int(y - step + 34 + (step - 14) * o)), (120, 126, 134), 3, cv2.LINE_AA)
            cv2.circle(fr, (84, y + 24), int(11 * o), col, -1, cv2.LINE_AA)
            put(fr, text([(it["when"], BOLD, 50, 124, y - 6, "l", 820, col if it.get("hot") else WHITE), (it["text"], MED, 42, 124, y + 58, "l", 820, SOFT)]), o)
        else:
            step = 1780 // len(its)
            x, y = 70 + i * step, a + max(40, (b - a - 330) // 2)
            if i:
                cv2.line(fr, (x - step + 14, y), (int(x - step + 14 + (step - 16) * o), y), (120, 126, 134), 3, cv2.LINE_AA)
            cv2.circle(fr, (x + 11, y), int(12 * o), col, -1, cv2.LINE_AA)
            put(fr, text([(it["when"], BOLD, 48, x, y + 40, "l", step - 50, col if it.get("hot") else WHITE), (it["text"], MED, 40, x, y + 48 + 58 * len(wrap(it["when"], font(BOLD, 48), step - 50)), "l", step - 60, SOFT)]), o)


# ------------------------------------------------------------ graphics that move
# Each part arrives as he says it (`at`, found in what he said), else in turn
# (1 January 2027, "I definitely like the infographics").
GREY_BAR = (128, 135, 144)


def came(items, i, k, over=0.7, first=0.45):
    """From 0 to 1 as item i arrives."""
    its = items[i]
    each = min(2.4, SAID_OF * 0.6 / max(1, len(items)))
    at = its["at"] if its.get("at") is not None else first + i * each
    return ease((SAID_AT + k / F - at) / over)


_boxes = {}


def box(fr, x0, y0, x1, y1, col, o=1.0, r=18):
    """A rounded box with smooth edges."""
    x0, y0, x1, y1 = (int(round(v)) for v in (x0, y0, x1, y1))
    w, h = x1 - x0, y1 - y0
    if w < 2 or h < 2 or o <= 0:
        return
    r = min(r, w // 2, h // 2)
    key = (w, h, r)
    if key not in _boxes:
        if len(_boxes) > 200:
            _boxes.clear()
        im = Image.new("L", (w * 3, h * 3), 0)
        ImageDraw.Draw(im).rounded_rectangle([0, 0, w * 3 - 1, h * 3 - 1], r * 3, fill=255)
        _boxes[key] = np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    lay(fr, x0, y0, _boxes[key] * o, col)


def lay(fr, x0, y0, m, col):
    """A colour through a mask, kept inside the frame."""
    h, w = m.shape[:2]
    a, b, c, d = max(0, y0), min(H, y0 + h), max(0, x0), min(W, x0 + w)
    if a >= b or c >= d:
        return
    m = m[a - y0 : b - y0, c - x0 : d - x0]
    fr[a:b, c:d] = (fr[a:b, c:d] * (1 - m) + np.float32(col) * m).astype(np.uint8)


def glow(fr, x0, y0, x1, y1, col, o, spread=46):
    """Light round something that matters."""
    if o <= 0.01:
        return
    q = 6
    pad = spread * 2
    a, b = int(x0 - pad), int(y0 - pad)
    w, h = int(x1 - x0 + 2 * pad), int(y1 - y0 + 2 * pad)
    m = np.zeros((max(2, h // q), max(2, w // q)), np.float32)
    cv2.rectangle(m, (pad // q, pad // q), (int((pad + x1 - x0) / q), int((pad + y1 - y0) / q)), 1.0, -1)
    m = cv2.resize(cv2.GaussianBlur(m, (0, 0), spread / q * 0.6), (w, h))[..., None]
    ya, yb, xa, xb = max(0, b), min(H, b + h), max(0, a), min(W, a + w)
    if ya < yb and xa < xb:
        part = fr[ya:yb, xa:xb].astype(np.float32) + m[ya - b : yb - b, xa - a : xb - a] * np.float32(col) * o
        fr[ya:yb, xa:xb] = np.minimum(part, 255).astype(np.uint8)


_figs = {}


def figure(fr, s, size, x, y, al, col, o=1.0, face=None):
    """A figure by itself, drawn small so one that counts up costs little."""
    if o <= 0:
        return
    key = (s, size, face or BOLD)
    if key not in _figs:
        if len(_figs) > 400:
            _figs.clear()
        f = font(face or BOLD, size)
        w = int(_measure.textlength(s, font=f)) + 8
        im = Image.new("L", (w, int(size * 1.35)), 0)
        ImageDraw.Draw(im).text((4, 0), s, font=f, fill=255)
        _figs[key] = np.asarray(im).astype(np.float32)[..., None] / 255
    m = _figs[key]
    xx = x - m.shape[1] if al == "r" else x - m.shape[1] // 2 if al == "c" else x
    lay(fr, int(xx), int(y), m * o, col)


def counting(s, p):
    """"$7,000" on its way up from nothing."""
    import re

    got = re.search(r"\d[\d,]*(?:\.\d+)?", s)
    if p >= 1 or not got:
        return s
    raw = got.group(0)
    dec = len(raw.split(".")[1]) if "." in raw else 0
    v = float(raw.replace(",", "")) * p
    return s[: got.start()] + (f"{v:,.{dec}f}" if "," in raw or dec else f"{v:.0f}") + s[got.end() :]


def heading(fr, title, src, k):
    """The name of it and whose figures they are. Gives back where it ends."""
    top, wide = PY + (64 if TALL else 54), 900 if TALL else 1500
    size = 56 if TALL else 52
    rows = [(title, SEMI, size, 70, top, "l", wide, WHITE)] if title else []
    y = top + (len(wrap(title, font(SEMI, size), wide)) * int(size * 1.2) if title else 0)
    if src:
        rows.append((src, MED, 28, 72, y + 8, "l", wide, GREY))
        y += 48
    if rows:
        put(fr, text(rows), ease(risen(k) / 0.4))
    return y


def film_bars(fr, k):
    """Bars over the whole width, each number counting up as he gets to it."""
    items = chart["items"]
    a = heading(fr, chart.get("title") or "", chart.get("source") or "", k) + (56 if TALL else 40)
    b = PY + AH - (60 if TALL else 50)
    wide = W - 140
    if len(items) == 1:
        o = came(items, 0, k, 1.1)
        size = 260 if TALL else 280
        while _measure.textlength(items[0]["text"], font=font(BOLD, size)) > wide:
            size -= 10
        y = a + (b - a - int(size * 1.5)) // 2
        glow(fr, 90, y + size * 0.3, 90 + _measure.textlength(items[0]["text"], font=font(BOLD, size)) * 0.9, y + size, ACCENT, 0.16 * o, 90)
        figure(fr, counting(items[0]["text"], o), size, 64, y, "l", WHITE, min(1, o * 2))
        put(fr, text([(items[0].get("label") or "", MED, 48, 72, y + int(size * 1.22), "l", wide, SOFT)]), min(1, o * 2))
        return
    each = min(350 if TALL else 210, (b - a) // len(items))
    a += max(0, (b - a - each * len(items)) // (3 if TALL else 2))
    most = max(1e-9, max(i["value"] for i in items))
    lit = any(i.get("hot") for i in items)
    val = min(88 if TALL else 80, int(each * 0.36))
    thick = min(64 if TALL else 52, int(each * 0.26))
    for n, i in enumerate(items):
        go = came(items, n, k, 0.9)
        seen = ease((risen(k) - 0.15 - 0.1 * n) / 0.5)
        hot = i.get("hot") or not lit
        y = a + n * each
        yy = y + int(val * 1.28)
        col = ACCENT if hot else GREY_BAR
        room = wide - _measure.textlength(i["text"], font=font(BOLD, val)) - 40
        lab = min(44 if TALL else 42, int(val * 0.62))
        while lab > 28 and len(wrap(i.get("label") or "", font(MED, lab), room)) > 2:
            lab -= 2
        rows = len(wrap(i.get("label") or "", font(MED, lab), room))
        put(fr, text([(i.get("label") or "", MED, lab, 70, yy - 16 - int(lab * 1.2) * rows, "l", room, SOFT)]), seen * (0.45 + 0.55 * go))
        box(fr, 70, yy, 70 + wide, yy + thick, (255, 255, 255), 0.09 * seen, thick // 2)
        w = max(thick * 0.5 if i["value"] else 0, wide * i["value"] / most) * go
        if hot and i["value"]:
            glow(fr, 70, yy, 70 + w, yy + thick, col, 0.42 * go)
        box(fr, 70, yy, 70 + w, yy + thick, col, 1, thick // 2)
        figure(fr, counting(i["text"], go), val, 74 + wide, y, "r", col if i.get("hot") else WHITE, go)


_art = {}


def art(name, w):
    """A thing drawn by hand, as masks: its body, and what shows through it."""
    if (name, w) in _art:
        return _art[(name, w)]
    q = 4
    s = w * q / 100
    if name == "car":
        h = 38
        im, win = Image.new("L", (w * q, int(h * s)), 0), Image.new("L", (w * q, int(h * s)), 0)
        d, e = ImageDraw.Draw(im), ImageDraw.Draw(win)
        P = lambda pts: [(x * s, y * s) for x, y in pts]
        d.polygon(P([(2, 28), (2.5, 21), (6, 17.5), (20, 14.8), (31, 5.2), (37, 3), (64, 3), (71, 4.6), (83, 14.4), (94, 16.4), (97.4, 20), (98, 28), (96, 30.5), (4, 30.5)]), fill=255)
        im = im.filter(ImageFilter.GaussianBlur(1.1 * s)).point(lambda v: 255 if v > 127 else 0)
        d = ImageDraw.Draw(im)
        for x in (21.5, 78):
            d.ellipse([(x - 9) * s, 20.5 * s, (x + 9) * s, 38.5 * s], fill=0)
            d.ellipse([(x - 7) * s, 22.5 * s, (x + 7) * s, 36.5 * s], fill=255)
            d.ellipse([(x - 3) * s, 26.5 * s, (x + 3) * s, 32.5 * s], fill=0)
        e.polygon(P([(25.5, 14.6), (34, 7), (38, 5.9), (48.5, 5.9), (48.5, 14.6)]), fill=255)
        e.polygon(P([(51.5, 14.6), (51.5, 5.9), (63.5, 5.9), (69, 7.2), (77.5, 14.6)]), fill=255)
        win = win.filter(ImageFilter.GaussianBlur(0.5 * s)).point(lambda v: 255 if v > 127 else 0)
        m = [im, win]
    elif name == "sum":
        # A sum of money: a note.
        h = 36
        im, win = Image.new("L", (w * q, int(h * s)), 0), Image.new("L", (w * q, int(h * s)), 0)
        d, e = ImageDraw.Draw(im), ImageDraw.Draw(win)
        d.rounded_rectangle([1 * s, 1 * s, 99 * s, 35 * s], 2.4 * s, fill=255)
        e.rounded_rectangle([4 * s, 4 * s, 96 * s, 32 * s], 1.4 * s, outline=150, width=int(0.5 * s))
        e.ellipse([39 * s, 7 * s, 61 * s, 29 * s], outline=150, width=int(0.5 * s))
        for x in (13, 87):
            e.ellipse([(x - 4) * s, 14 * s, (x + 4) * s, 22 * s], fill=150)
        m = [im, win]
    elif name == "goods":
        # A parcel, with its tape.
        h = 100
        im = Image.new("L", (w * q, w * q), 0)
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([8 * s, 8 * s, 92 * s, 92 * s], 9 * s, fill=255)
        d.rectangle([43 * s, 8 * s, 57 * s, 40 * s], fill=90)
        d.line([8 * s, 30 * s, 92 * s, 30 * s], fill=90, width=int(3 * s))
        m = [im]
    else:
        # A part: a cog.
        h = 100
        im = Image.new("L", (w * q, w * q), 0)
        d = ImageDraw.Draw(im)
        pts = []
        for i in range(10):
            for off, rad in ((-0.24, 37), (-0.15, 48), (0.15, 48), (0.24, 37)):
                g = (i + off) * 2 * np.pi / 10
                pts.append(((50 + rad * np.cos(g)) * s, (50 + rad * np.sin(g)) * s))
        d.polygon(pts, fill=255)
        im = im.filter(ImageFilter.GaussianBlur(1.0 * s)).point(lambda v: 255 if v > 127 else 0)
        ImageDraw.Draw(im).ellipse([34 * s, 34 * s, 66 * s, 66 * s], fill=0)
        m = [im]
    _art[(name, w)] = [np.asarray(x.resize((w, max(1, int(h * w / 100))), Image.LANCZOS)).astype(np.float32)[..., None] / 255 for x in m]
    return _art[(name, w)]


def film_split(fr, k):
    """A thing cut in two: the part that is charged and the part that is not,
    then what the charge comes to."""
    t0 = SAID_AT + k / F
    a = heading(fr, board.get("title") or "", board.get("source") or "", k)
    left, right = board["parts"][:2]
    share = min(0.9, max(0.1, float(board.get("share") or 0.5)))
    w = 900 if TALL else 860
    x = (W - w) // 2 if TALL else 70
    y = a + (70 if TALL else 96)
    body, glass = art(board.get("thing") or "sum", w)
    h = body.shape[0]
    o = ease(risen(k) / 0.5)
    y += int((1 - o) * 24)
    cut = ease((t0 - (left["at"] if left.get("at") is not None else 1.4)) / 0.9)
    col = np.zeros((h, w, 3), np.float32)
    col[:] = (226, 230, 235)
    at = int(w * share)
    col[:, :at] = np.float32((226, 230, 235)) * (1 - cut) + np.float32((92, 99, 108)) * cut
    col[:, at:] = np.float32((226, 230, 235)) * (1 - cut) + np.float32(ACCENT) * cut
    if cut > 0:
        glow(fr, x + at + 30, y + h * 0.4, x + w - 30, y + h * 0.8, ACCENT, 0.34 * cut, 70)
    m = body * (1 - glass * 0.78) * o
    fr[y : y + h, x : x + w] = (fr[y : y + h, x : x + w] * (1 - m) + col * m).astype(np.uint8)
    if cut > 0:
        end = int((h + 52) * cut)
        for q in range(0, end, 22):
            cv2.line(fr, (x + at, y - 26 + q), (x + at, y - 26 + min(end, q + 12)), (245, 247, 250), 4, cv2.LINE_AA)
    ly = y + h + 34
    for p, side, px in ((left, "l", x + 6), (right, "r", x + w - 6)):
        hot = p is right
        wide = (at if side == "l" else w - at) - 30
        put(fr, text([(p["label"], BOLD, 44 if TALL else 40, px, ly, side, wide, ACCENT if hot else WHITE), (p.get("text") or "", MED, 36 if TALL else 32, px, ly + (54 if TALL else 50), side, wide, SOFT)]), cut)
    its = board.get("items") or []
    if not its:
        return
    big = 124 if TALL else 128
    if TALL:
        y0 = ly + 190
        spots = [(70, y0), (W // 2 + 50, y0)]
        # Beside him, not behind him.
        if ME:
            spots = [(MEX + MEW + 50, MEY + 6), (MEX + MEW + 50, MEY + 212)]
    else:
        spots = [(1080, a + (50 if ME else 110)), (1080, a + (286 if ME else 390))]
    wide = (560 if ME else 400) if TALL else 760
    rows = max(len(wrap(i["label"], font(MED, 40), wide)) for i in its[:2])
    for n, i in enumerate(its[:2]):
        go = came(its, n, k, 0.9, 2.6)
        if go <= 0:
            continue
        xx, yy = spots[n]
        size = big
        while _measure.textlength(i["text"], font=font(BOLD, size)) > (420 if TALL else 760):
            size -= 4
        if i.get("hot"):
            glow(fr, xx + 10, yy + 80, xx + _measure.textlength(i["text"], font=font(BOLD, size)) - 20, yy + 130, ACCENT, 0.2 * go, 70)
        yy += 48 * (rows - 1)
        up = 48 * (len(wrap(i["label"], font(MED, 40), wide)) - 1)
        put(fr, text([(i["label"], MED, 40, xx + 4, yy - up, "l", wide, SOFT)]), min(1, go * 2))
        figure(fr, counting(i["text"], go), size, xx, yy + 50, "l", ACCENT if i.get("hot") else WHITE, go)
    if len(its) > 1 and TALL and not ME:
        go = came(its, 1, k, 0.5, 2.6)
        ax, ay = W // 2 - 44, y0 + 128 + 48 * (rows - 1)
        if go > 0:
            cv2.arrowedLine(fr, (ax, ay), (int(ax + 8 + 62 * go), ay), (200, 205, 212), 5, cv2.LINE_AA, tipLength=0.34)


def film_cross(fr, k):
    """Something going over a border, free and then charged."""
    t0 = SAID_AT + k / F
    a = heading(fr, board.get("title") or "", board.get("source") or "", k)
    its = board["items"][:2]
    o = ease(risen(k) / 0.5)
    mid = W // 2
    top, foot = a + 60, PY + AH - (70 if TALL else 40)
    lane = (foot - top - 110) // 2
    for q in range(top, foot, 34):
        cv2.line(fr, (mid, q), (mid, min(foot, q + 18)), tuple(int(v * o + 20) for v in (150, 156, 164)), 4, cv2.LINE_AA)
    lw = mid - 120
    put(fr, text([(board["from"], SEMI, 42, 70, top, "l", lw, WHITE), (board["to"], SEMI, 42, W - 70, top, "r", lw, WHITE)]), o)
    size = 170 if TALL else 116 if ME else 150
    thing = board.get("thing") or "part"
    cog = art(thing, size)[0]
    for n, i in enumerate(its):
        at = i["at"] if i.get("at") is not None else 0.45 + n * min(2.4, SAID_OF * 0.3)
        p = (t0 - at) / 1.5
        y = top + (70 if ME and not TALL else 110) + n * lane + (lane - size) // 2
        x0, x1 = 90, W - 90 - size
        hot = bool(i.get("hot"))
        f = (92 if hot else 60) if TALL or not ME else (70 if hot else 50)
        wd = _measure.textlength(i["text"], font=font(BOLD, f)) + 70
        hh = int(f * 1.5)
        stop = mid - int(wd / 2) - size - 14
        if p <= 0:
            lay(fr, x0, y, cog * 0.25 * o, (200, 205, 212))
            continue
        # A charged one is stopped at the line first.
        if hot:
            half = ease(min(1, p / 0.45))
            x = x0 + (stop - x0) * half + (x1 - stop) * ease((p - 1.15) / 0.6)
        else:
            x = x0 + (x1 - x0) * ease(p)
        m = cv2.getRotationMatrix2D((size / 2, size / 2), -(x - x0) * 0.45 if thing == "part" else 0, 1)
        lay(fr, int(x), y, cv2.warpAffine(cog, m, (size, size), flags=cv2.INTER_LINEAR)[..., None] * 1.0, ACCENT if hot and p > 0.45 else (226, 230, 235))
        tag = ease((p - (0.4 if hot else 0.25)) / 0.3)
        if tag > 0:
            ty = y + (size - hh) // 2
            if hot:
                glow(fr, mid - wd / 2, ty, mid + wd / 2, ty + hh, ACCENT, 0.4 * tag)
            box(fr, mid - wd / 2, ty, mid + wd / 2, ty + hh, ACCENT if hot else (44, 50, 58), tag, 20)
            figure(fr, i["text"], f, mid, ty + int(hh * 0.5 - f * 0.6), "c", GROUND if hot and sum(ACCENT) > 420 else WHITE, tag)
            # Its name takes the place it left.
            f, room = 40 if TALL else 42, mid - 100 - int(wd / 2)
            rows = len(wrap(i["label"], font(MED, f), room))
            put(fr, text([(i["label"], MED, f, 70, y + size // 2 - int(rows * f * 0.6), "l", room, SOFT)]), ease((p - (1.25 if hot else 0.35)) / 0.4))


def film_fork(fr, k):
    """One in the middle, and two sides each making an offer."""
    t0 = SAID_AT + k / F
    a = heading(fr, board.get("title") or "", board.get("source") or "", k)
    its = board["items"][:2]
    o = ease(risen(k) / 0.5)
    b = PY + AH - (50 if TALL else 40)
    f = 50 if TALL else 46
    wd = _measure.textlength(board["middle"], font=font(BOLD, f)) + 80
    hh = 100
    my = a + (b - a) // 2
    gap = 92 if TALL else 0
    for n, i in enumerate(its):
        go = came(its, n, k, 0.8)
        if go <= 0:
            continue
        hot = bool(i.get("hot"))
        col = ACCENT if hot else (200, 206, 213)
        if TALL:
            h = (b - a - hh) // 2 - gap - 30
            y0 = a + 40 if n == 0 else my + hh // 2 + gap
            x0, x1 = 70, W - 70
            y1 = y0 + h
            s0, s1 = (W // 2, y1 if n == 0 else y0), (W // 2, my - hh // 2 if n == 0 else my + hh // 2)
        else:
            cw = int((W - 140 - wd) / 2 - 90)
            x0 = 70 if n == 0 else W - 70 - cw
            x1 = x0 + cw
            y0, y1 = a + 50, b
            s0, s1 = (x1 if n == 0 else x0, my), (int(mid_x - wd / 2) if n == 0 else int(mid_x + wd / 2), my)
        slide = int((1 - go) * 30) * (-1 if n == 0 else 1)
        if hot:
            glow(fr, x0 + 20, y0 + 20, x1 - 20, y1 - 20, ACCENT, 0.13 * go, 60)
        box(fr, x0, y0, x1, y1, (24, 29, 36), 0.86 * go, 30)
        size = 62 if TALL else 54
        room = x1 - x0 - 100
        while size > 34 and len(wrap(i["text"], font(SEMI, size), room)) * size * 1.2 > (y1 - y0) - 150:
            size -= 2
        high = 60 + len(wrap(i["text"], font(SEMI, size), room)) * int(size * 1.2)
        ty = y0 + (y1 - y0 - high) // 2
        put(fr, text([(i["label"], BOLD, 40, x0 + 50 + (0 if TALL else slide), ty, "l", room, col), (i["text"], SEMI, size, x0 + 50 + (0 if TALL else slide), ty + 62, "l", room, WHITE)]), go)
        # The pull, coming and going.
        beat = 0.5 + 0.5 * np.sin((t0 * 1.6 + n * np.pi) % (2 * np.pi))
        e = (int(s1[0] + (s0[0] - s1[0]) * go), int(s1[1] + (s0[1] - s1[1]) * go))
        cv2.arrowedLine(fr, s1, e, tuple(int(v * (0.55 + 0.45 * beat)) for v in col), 7, cv2.LINE_AA, tipLength=0.3)
    box(fr, mid_x - wd / 2, my - hh / 2, mid_x + wd / 2, my + hh / 2, (240, 243, 246), o, 50)
    figure(fr, board["middle"], f, mid_x, my - int(f * 0.6), "c", (18, 22, 28), o)


mid_x = W // 2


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
            put(fr, text([(credit, MED, 27, (MEX - 30) if ME else W - 70, yy + 22, "r", 560, GREY)]))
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


def pictures():
    """Each frame's own picture, and his camera's."""
    his = face() if ME else None
    for src in frames():
        yield src, next(his) if his else None


# Frames drawn at the same time. One line of his is one shot, and 45 seconds of it
# took one processor of four over three minutes (2027-01-01).
HANDS = min(4, os.cpu_count() or 1)
# A phone's picture held upright is the largest there is.
ROOM = 1080 * 3000 * 3


def drawn():
    """Every frame, in order, as bytes."""
    if HANDS < 2 or N < 45:
        cv2.setNumThreads(2)
        for k, (src, his) in enumerate(pictures()):
            _face_now[0] = his
            yield render(k, src).tobytes()
        return
    many = multiprocessing.get_context("fork")
    todo, done = many.SimpleQueue(), many.Queue()
    places = HANDS * 2
    size, mine = W * H * 3, (MEW * MEH * 3 if ME else 1)
    given, his_at, out = (mmap.mmap(-1, places * n) for n in (ROOM, mine, size))

    def work():
        try:
            while True:
                got = todo.get()
                if got is None:
                    return
                k, at, shape, his = got
                _face_now[0] = np.frombuffer(his_at, np.uint8, mine, at * mine).reshape(MEH, MEW, 3) if his else None
                src = np.frombuffer(given, np.uint8, shape[0] * shape[1] * 3, at * ROOM).reshape(*shape, 3)
                out[at * size : (at + 1) * size] = render(k, src).tobytes()
                done.put((k, at, None))
        except BaseException as e:
            done.put((-1, 0, f"{type(e).__name__}: {e}"))

    hands = [many.Process(target=work, daemon=True) for _ in range(HANDS)]
    for h in hands:
        h.start()
    free, ready, sent, src_of = list(range(places)), {}, 0, pictures()
    for k in range(N):
        while k not in ready:
            if free and sent < N:
                src, his = next(src_of)
                at = free.pop()
                given[at * ROOM : at * ROOM + src.size] = src.tobytes()
                if his is not None:
                    his_at[at * mine : (at + 1) * mine] = his.tobytes()
                todo.put((sent, at, src.shape[:2], his is not None))
                sent += 1
                continue
            try:
                n, at, wrong = done.get(timeout=5)
            except queue.Empty:
                # One stopped from outside, for want of memory say, never answers.
                if not all(h.is_alive() for h in hands):
                    sys.exit("a part of the drawing stopped")
                continue
            if wrong:
                sys.exit(wrong)
            ready[n] = at
        at = ready.pop(k)
        yield out[at * size : (at + 1) * size]
        free.append(at)
    for _ in hands:
        todo.put(None)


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
    for last in drawn():
        enc.stdin.write(last)
    if TAIL:
        last = np.frombuffer(bytes(last), np.uint8).reshape(H, W, 3)
    for k in range(TAIL):
        enc.stdin.write(cv2.convertScaleAbs(last, alpha=max(0, 1 - k / (TAIL * 0.75))).tobytes())
    enc.stdin.close()
    if enc.wait() != 0:
        sys.exit("the shot could not be written")


if __name__ == "__main__":
    main()
