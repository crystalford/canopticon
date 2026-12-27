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
PW, PH, PY = (1080, 922, 488) if TALL else (1920, 1080, 0)
N = int(shot["frames"])
TAIL = int(shot.get("tail", 0))
look = shot.get("look") or {}
ACCENT = tuple(look.get("accent") or (232, 62, 58))
GROUND = tuple(look.get("ground") or (10, 12, 15))
FACE = "/usr/share/fonts/opentype/inter/Inter-%s.otf"
if look.get("font") == "geist":
    FACE = "/usr/share/fonts/truetype/geist/Geist-%s.ttf"
BOLD, SEMI, MED = (FACE % x for x in ("Bold", "SemiBold", "Medium"))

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
else:
    _v = _v * (1 - 0.62 * np.clip((_r - 690) / 270, 0, 1))[:, None]
    _v = _v * (1 - 0.5 * np.clip((250 - _r) / 250, 0, 1) ** 1.2)[:, None]
SHADE = cv2.merge([(_v * 255).astype(np.uint8)] * 3)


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
    pic = crop(src, c, c.get("z", 1.0) * (1.03 + 0.035 * u), bool(c.get("whole")))
    if k < 2 and not shot.get("join") and not shot.get("first"):
        g = 0.45 if k == 0 else 0.2
        pic = cv2.addWeighted(pic, 1 - g, np.full_like(pic, 235 if k == 0 else 150), g, 0)
    pic = cv2.multiply(pic, SHADE, scale=1 / 255)
    if TALL:
        fr = np.zeros((H, W, 3), np.uint8)
        fr[:] = GROUND
        fr[PY : PY + PH] = np.maximum(pic, np.uint8(GROUND))
    else:
        fr = pic
    if line:
        date_line(fr, line["from"] + (line["to"] - line["from"]) * ease(k / 14))
    if card:
        o = ease((k - 2) / 8) * (1 - ease((k - N + 5) / 5) if N - k < 5 else 1)
        cy = PY + 330 if TALL else 400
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


def frames():
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", SEG],
        capture_output=True,
        text=True,
    ).stdout.strip().split("\n")[0].strip(",")
    iw, ih = (int(v) for v in probe.split(",")[:2])
    # Read as an ordinary 16:9 picture whatever shape it was kept in.
    sw = min(1920, max(960, iw)) // 2 * 2
    sh = sw * 9 // 16 // 2 * 2
    fit = f"scale={sw}:{sh}:force_original_aspect_ratio=decrease:flags=bicubic,pad={sw}:{sh}:(ow-iw)/2:(oh-ih)/2,setsar=1"
    speed = float(shot.get("speed") or 1)
    p = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", SEG, "-an", "-vf", f"setpts=(PTS-STARTPTS)/{speed},fps={F},{fit}"]
        + ["-frames:v", str(N), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    last, size = None, sw * sh * 3
    for _ in range(N):
        b = p.stdout.read(size)
        if len(b) == size:
            last = np.frombuffer(b, np.uint8).reshape(sh, sw, 3)
        if last is None:
            sys.exit("the recording has no picture there")
        yield last
    p.stdout.close()
    p.wait()


def main():
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(F), "-i", "-"]
        + ["-i", SEG, "-map", "0:v", "-map", "1:a:0?"]
        + ["-af", f"asetpts=PTS-STARTPTS,aresample=48000,apad,atrim=duration={(N + TAIL) / F:.4f}"]
        + ["-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-g", "60"]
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
