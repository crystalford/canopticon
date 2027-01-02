"""The sound of a montage: every shot's voice at one level, the music under
them, and the join (2026-12-27; clip/montage.ts sends the work).

python3 sound.py JOIN.json OUT.wav

The music is made here, note by note, so there is nothing to license: a steady
pulse that gains a layer at each chapter, falls back under a voice, and stops
for a line that should stand alone.
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.signal import butter, fftconvolve, firwin2, lfilter, sosfilt

SR, F = 48000, 30
# Voices and the music's chords are each worked out by themselves, so they are done
# side by side: one after another was most of the wait (2027-01-01).
HANDS = ThreadPoolExecutor(max(2, min(4, os.cpu_count() or 1)))


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def band(lo, hi, x):
    return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)


def note(f, d, k=5, br=0.5):
    z = np.arange(int(d * SR)) / SR
    parts = ((1, 1), (2, 0.45 * br), (3, 0.28 * br), (5, 0.12 * br), (7, 0.06 * br))
    w = sum(np.sin(2 * np.pi * f * h * z) * a * np.exp(-z * k * (1 + 0.6 * h)) for h, a in parts)
    return w * np.minimum(1, z * 400)


def low(m):
    z = np.arange(int(0.5 * SR)) / SR
    w = np.sin(2 * np.pi * hz(m) * z + 2.2 * np.exp(-z * 30)) + 0.3 * np.sin(4 * np.pi * hz(m) * z)
    return w * np.exp(-z * 5.5) * np.minimum(1, z * 300)


# Four bars of chords each, as a low note and the figure played over it.
MOODS = {
    "steady": (104, [(38, [62, 65, 69, 74]), (38, [62, 65, 69, 72]), (34, [58, 65, 70, 74]), (36, [60, 64, 67, 72])]),
    "urgent": (118, [(40, [64, 67, 71, 76]), (36, [60, 67, 72, 76]), (43, [62, 67, 71, 74]), (38, [62, 66, 69, 74])]),
    "calm": (84, [(36, [60, 64, 67, 71]), (33, [57, 64, 69, 72]), (41, [60, 65, 69, 72]), (43, [59, 62, 67, 74])]),
}
FIGURE = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2]


def music(total, marks, quiet, mood):
    """marks: where each chapter starts; quiet: (from, to, level)."""
    bpm, prog = MOODS.get(mood) or MOODS["steady"]
    n_all, st = int((total + 4) * SR), 60 / bpm / 4
    rng = np.random.default_rng(4)
    pluck, bass, tick, pad, high = (np.zeros(n_all) for _ in range(5))
    kept = {}

    def keep(key, make):
        if key not in kept:
            kept[key] = make()
        return kept[key]

    def put(b, t, w, g):
        p = int(t * SR)
        e = min(n_all, p + len(w))
        if p < n_all:
            b[p:e] += w[: e - p] * g

    def level(t):
        return sum(t >= m for m in marks)

    for s in range(int(total / st)):
        t, n, lv = s * st, s % 16, level(s * st)
        root, ch = prog[(s // 32) % 4]
        if lv >= 1 and (lv >= 2 or n % 2 == 0):
            m = ch[FIGURE[n]]
            w = keep(("p", m), lambda: note(hz(m), 0.6, 6, 0.7))
            put(pluck, t, w, (0.75 if n % 4 == 0 else 0.5) * (0.8 + 0.2 * rng.random()))
        if lv >= 4 and n % 4 == 2:
            m = ch[FIGURE[(n + 3) % 16]] + 12
            put(high, t, keep(("h", m), lambda: note(hz(m), 0.5, 9, 0.5)), 0.35)
        if n % 4 == 0 or (lv >= 3 and n in (6, 14)):
            g = (1 if n == 0 else 0.72) * (0.55 if lv < 2 else 1)
            put(bass, t, keep(("b", root), lambda: low(root)), g)
        if n % 4 == 0 or (lv >= 3 and n % 2 == 0):
            z = np.arange(int(0.03 * SR)) / SR
            w = keep("t", lambda: band(2500, 9000, rng.normal(0, 1, len(z))) * np.exp(-z * 220))
            put(tick, t, w, (1 if n % 8 == 0 else 0.6) * 0.55)
    span = st * 32
    for b in range(int(total / span) + 1):
        _, ch = prog[b % 4]
        z = np.arange(int((span + 1.2) * SR)) / SR
        e = np.minimum(1, z / 1.1) * np.minimum(1, (z[-1] - z) / 1.2)
        w = sum(
            np.sin(2 * np.pi * hz(m) * c * z + p)
            for m in (ch[0] - 12, ch[1], ch[2])
            for c, p in ((1, 0), (1.003, 1), (0.997, 2))
        )
        put(pad, b * span, w / 9 * e, 0.5 + 0.12 * level(b * span))
    room = np.arange(int(1.8 * SR)) / SR
    ir = sosfilt(butter(1, 4000, "low", fs=SR, output="sos"), rng.normal(0, 1, len(room))) * np.exp(-room * 3.2)
    ir /= np.sqrt((ir**2).sum())
    d8, echo = int(st * 3 * SR), np.zeros(n_all)
    echo[d8:] += pluck[:-d8] * 0.35
    echo[2 * d8 :] += pluck[: -2 * d8] * 0.15
    dry = pluck * 0.30 + echo * 0.3 + bass * 0.42 + tick * 0.16 + pad * 0.22 + high * 0.28
    x = dry + fftconvolve(pluck * 0.4 + high * 0.5 + pad * 0.3 + tick * 0.1, ir)[:n_all] * 0.22
    env, h = np.ones(n_all), np.hanning(int(0.35 * SR))
    h /= h.sum()
    for a, b, g in quiet:
        m = np.ones(n_all)
        m[max(0, int(a * SR)) : int(b * SR)] = g
        env *= fftconvolve(m, h, "same")
    tt = np.arange(n_all) / SR
    env *= np.interp(tt, [0, 0.3, total - 2.6, total - 0.2, total + 9], [0, 1, 1, 0, 0])
    return x * env / max(1e-6, np.percentile(np.abs(x), 99.7))


# ------------------------------------------------- the score that builds
# Low and slow, under the voices from the first second to the last (made again
# 2026-12-29, the author: "more ambient, darker, lower it is too high of a
# register and is too pronounced", and of the stop before the moment: "the music
# cuts and i guess restarts"). Long low chords that move into each other, a
# breath of air, and a far-off thump. Nothing is played above middle C, there is
# no tune and no clock, and it never stops.
SPAN = 11.0
# A root and the notes over it: D minor, B flat, G minor, A with nothing decided.
DARK = [(38, (50, 53, 57)), (34, (50, 53, 58)), (31, (46, 50, 55)), (33, (45, 52, 57))]


def saws(f, z, bright):
    """A few detuned strings of harmonics; `bright` (0 to 1) opens the tone."""
    out = np.zeros(len(z))
    for det, ph in ((0.9975, 0.3), (1.0021, 1.7)):
        for h in range(1, 13):
            if f * h > 1600:
                break
            out += np.sin(2 * np.pi * f * det * h * z + ph * h) / h * np.exp(-h / (1.3 + 9 * bright))
    return out


# What a phone's speaker plays of a sound: next to nothing under this.
PHONE = butter(4, 350, "high", fs=SR, output="sos")


def loudest(y):
    n = SR // 5
    r = np.sort(np.sqrt((y[: len(y) // n * n].reshape(-1, n) ** 2).mean(1)))
    return float(np.sqrt((r[len(r) // 2 :] ** 2).mean())) if len(r) else 0.0


def heard(x):
    """How loud `x` is on a phone, over the half of it that is loudest."""
    return loudest(sosfilt(PHONE, x))


def climb(t, total, peak):
    """How far up the build is at `t`, 0 to 1."""
    top = peak if peak else total * 0.82
    up = 0.10 + 0.88 * np.clip(t / max(1, top), 0, 1) ** 1.25
    left = np.clip((t - top) / max(1, total - top), 0, 1)
    return np.where(t < top, up, 0.98 - 0.5 * left)


def swell(z, up, down):
    """Opens over `up` seconds and closes over `down`, with no corner in it."""
    x = np.minimum(1, z / up) * np.minimum(1, (z[-1] - z) / down)
    return np.sin(np.pi / 2 * np.clip(x, 0, 1)) ** 2


def dark(total, peak, quiet):
    n_all = int((total + 5) * SR)
    rng = np.random.default_rng(11)
    dry, wet = np.zeros(n_all), np.zeros(n_all)

    def put(b, t, w, g):
        p = int(t * SR)
        if p < 0:
            w, p = w[-p:], 0
        e = min(n_all, p + len(w))
        if p < n_all and len(w):
            b[p:e] += w[: e - p] * g

    E = lambda t: float(climb(np.float64(max(0, t)), total, peak))
    # A chord begins on the moment itself.
    first = ((peak or 0) % SPAN) - SPAN
    over = 5.0
    z = np.arange(int((SPAN + 2 * over) * SR)) / SR
    bars = []
    for b in range(int((total - first) / SPAN) + 2):
        t0 = first + b * SPAN
        root, ch = DARK[b % 4]
        x = E(t0 + SPAN / 2)
        played = [HANDS.submit(saws, hz(root), z, 0.10 + 0.16 * x)]
        played += [HANDS.submit(saws, hz(m), z, 0.42 + 0.30 * x) for m in ch]
        bars.append((b, t0, root, ch, x, played))
    for b, t0, root, ch, x, played in bars:
        env = swell(z, 2 * over, 2 * over)
        slow = 1 + 0.12 * np.sin(2 * np.pi * z / 9.1 + b)
        low_ = played[0].result() + 0.6 * np.sin(2 * np.pi * hz(root - 12) * z)
        put(dry, t0 - over, low_ * env * slow, 0.10 + 0.04 * x)
        for k, m in enumerate(ch):
            # Each note leans in and out by itself, so the chord is never still.
            lean = 0.72 + 0.28 * np.sin(2 * np.pi * z / (6.3 + 1.7 * k) + 1.9 * k + b)
            put(wet, t0 - over, played[k + 1].result() * env * lean, 0.12 + 0.05 * x)
    # Air moving in a large dark room.
    n = band(140, 620, rng.normal(0, 1, n_all))
    tt = np.arange(n_all) / SR
    wet += n * (0.45 + 0.55 * np.sin(np.pi * tt / 14.7) ** 2) * 0.05
    # The thump, a long way off: more often as it builds.
    y = np.arange(int(2.6 * SR)) / SR
    thump = np.sin(2 * np.pi * (41 * y + 12 * (1 - np.exp(-y * 10)) / 10)) * np.exp(-y * 2.4) * np.minimum(1, y * 60)
    t = first
    while t < total:
        if t > 2:
            put(dry, t, thump, 0.20 + 0.22 * E(t))
            put(wet, t, thump, 0.10)
        t += SPAN if E(t) < 0.45 else SPAN / 2
    room = np.arange(int(4.0 * SR)) / SR
    ir = sosfilt(butter(1, 1500, "low", fs=SR, output="sos"), rng.normal(0, 1, len(room))) * np.exp(-room * 1.5)
    ir /= np.sqrt((ir**2).sum())
    x = dry + wet * 0.6 + fftconvolve(wet + dry * 0.10, ir)[:n_all] * 0.55
    x = sosfilt(butter(2, 1000, "low", fs=SR, output="sos"), x)
    x *= 0.66 + 0.34 * climb(tt, total, peak)
    env, h = np.ones(n_all), np.hanning(int(1.4 * SR))
    h /= h.sum()
    for a, b, g in quiet:
        m = np.ones(n_all)
        # It falls back for a line that stands alone; it does not stop.
        m[max(0, int(a * SR)) : int(b * SR)] = max(g, 0.4)
        env *= fftconvolve(m, h, "same")
    env *= np.interp(tt, [0, 2.0, total - 3.6, total - 0.2, total + 9], [0, 1, 1, 0, 0])
    return x * env / max(1e-6, np.percentile(np.abs(x), 99.7))


def boom():
    """The moment: a low swell that arrives with it, felt more than heard."""
    z = np.arange(int(6.0 * SR)) / SR
    sub = np.sin(2 * np.pi * (36 * z + 9 * (1 - np.exp(-z * 5)) / 5)) * np.exp(-z * 0.8)
    wall = sum(saws(hz(m), z, 0.12) for m in (26, 33, 38)) * np.exp(-z * 0.9)
    x = sosfilt(butter(2, 500, "low", fs=SR, output="sos"), 1.0 * sub + 0.18 * wall)
    return np.tanh(x) * np.minimum(1, z * 9) * np.minimum(1, (z[-1] - z) / 2.0)


def scene_of(path, seconds):
    """A place's own sound, kept as it is and under a voice's level."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
        capture_output=True,
    ).stdout
    x = np.frombuffer(raw, np.float32).copy()[: int(round(seconds * SR))]
    if len(x) < SR // 10:
        return np.zeros(0)
    x *= min(6, 0.095 / max(1e-6, np.sqrt(np.mean(x**2))))
    n = int(0.04 * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return np.clip(x, -0.5, 0.5)


def ring(x):
    """What a small room does with the last word when the talking went straight
    on and the voice had to stop there: it dies away in place of stopping dead."""
    n = int(0.16 * SR)
    end = x[-n:] * np.linspace(0, 1, min(n, len(x))) ** 0.5
    z = np.arange(int(0.55 * SR)) / SR
    r = np.random.default_rng(7).normal(0, 1, len(z)) * np.exp(-z * 11)
    r = sosfilt(butter(1, [250, 3200], "band", fs=SR, output="sos"), r)
    r /= max(1e-9, np.sqrt((r**2).sum()))
    # Only what comes after the voice, about 12 dB under it.
    return fftconvolve(end, r)[n:] * 0.5


# ---- how loud a voice is ------------------------------------------------------
# Every voice is set by how loud it sounds (BS.1770, the broadcast measure), so a
# clip and his own line sit together whatever each was recorded on (2026-12-31,
# the author: "a certain standard volume throughout, but also equalize the voices").
# His is a little above the clips: it is his video.
CLIP_LUFS = -19.5
HIS_LUFS = CLIP_LUFS + 2.0
# Where the sound of a voice on air sits, by band, measured on news clips.
BANDS = [(80, 160), (160, 300), (300, 600), (600, 1200), (1200, 2500), (2500, 5000), (5000, 9000)]
ON_AIR = np.array([-8.7, -5.4, -4.5, -8.4, -14.5, -17.3, -18.2])


def blocks(x):
    """Loudness of each 0.4 s, every 0.1 s, as an ear weighs it."""
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
    n, hop = int(0.4 * SR), int(0.1 * SR)
    if len(y) < n:
        y = np.pad(y, (0, n - len(y)))
    c = np.concatenate([[0], np.cumsum(y**2)])
    at = np.arange(0, len(y) - n + 1, hop)
    return -0.691 + 10 * np.log10((c[at + n] - c[at]) / n + 1e-12)


def lufs(x):
    """How loud somebody is while they talk: the gaps do not count."""
    b = blocks(x)
    b = b[b > -65]
    if not len(b):
        return None
    mean = lambda v: 10 * np.log10(np.mean(10 ** (v / 10)))
    b = b[b > mean(b) - 10]
    return float(mean(b))


def toned(x, like=ON_AIR, part=0.75, most=6):
    """A microphone brought towards how a voice sounds on air: most home ones
    are heavy underneath and thin in the middle, which is where words carry."""
    n = int(0.1 * SR)
    f = x[: len(x) // n * n].reshape(-1, n)
    if len(f) < 4:
        return x
    e = np.sqrt((f**2).mean(1))
    f = f[e > e.max() * 0.08]
    p = (np.abs(np.fft.rfft(f * np.hanning(n))) ** 2).mean(0)
    fr = np.fft.rfftfreq(n, 1 / SR)
    have = np.array([p[(fr >= a) & (fr < b)].sum() for a, b in BANDS]) + 1e-15
    want = like - 10 * np.log10(have / have.sum())
    want = np.clip(part * (want - want.mean()), -most, most)
    # An s is not turned up with the words.
    want[-1] = min(want[-1], 2)
    mid = [np.sqrt(a * b) for a, b in BANDS]
    grid = np.linspace(0, SR / 2, 1025)
    g = np.interp(np.log(np.maximum(grid, 20)), np.log(mid), want)
    h = firwin2(2047, grid, 10 ** (g / 20), fs=SR)
    return fftconvolve(x, h)[1023 : 1023 + len(x)]


def ridden(x, most, part=1.0):
    """The quiet words of a line brought up to the rest of it, as a hand on the
    fader would, and the loud ones down. Breaths and the room are left."""
    now = lufs(x)
    if now is None or len(x) < SR:
        return x
    b = blocks(x)
    at = (np.arange(len(b)) * 0.1 + 0.2) * SR
    said = b > now - 16
    if said.sum() < 3:
        return x
    g = np.interp(np.arange(len(b)), np.flatnonzero(said), np.clip(part * (now - b[said]), -most, most))
    g = np.convolve(np.pad(g, 3, "edge"), np.hanning(7) / np.hanning(7).sum(), "same")[3:-3]
    return x * 10 ** (np.interp(np.arange(len(x)), at, g) / 20)


def set_at(x, target):
    now = lufs(x)
    if now is None:
        return x
    x = x * 10 ** (min(30, target - now) / 20)
    # Nothing past here: a shout is rounded off before it is cut.
    top = 0.75
    over = np.abs(x) > top * 0.7
    y = x.copy()
    y[over] = np.sign(x[over]) * (top * 0.7 + top * 0.3 * np.tanh((np.abs(x[over]) - top * 0.7) / (top * 0.3)))
    return y


# His own microphone is a good one in a quiet room, and what was done to it made
# it worse (2027-01-01, the author: "this weird, like, tinny, clangy kind of
# digitization"). Measured on his 13 lines: the noise removal took the soft parts
# of his words for noise, the news-clip tone put 5 dB into the middle that a voice
# sounds boxed in with, and two compressors and a 9 dB fader lifted the room. None
# of that is done to him now. Where the sound of his voice sits on his own
# microphone: one far from it is brought part of the way.
HIS_TONE = np.array([-9.6, -3.9, -5.2, -12.6, -12.8, -14.9, -13.6])
WARM = (
    "highpass=f=65,equalizer=f=140:t=q:w=0.9:g=2,equalizer=f=350:t=q:w=1:g=-1.5,"
    "equalizer=f=4200:t=q:w=0.9:g=1.5,highshelf=f=9500:g=2,deesser=i=0.25:f=0.3"
)
HELD = "acompressor=threshold=-20dB:ratio=2:attack=15:release=180:knee=8:makeup=1"


def through(x, af):
    """A sound through ffmpeg's filters, as long as it was."""
    got = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", af]
        + ["-f", "f32le", "-"],
        input=x.astype(np.float32).tobytes(),
        capture_output=True,
    ).stdout
    y = np.frombuffer(got, np.float32).copy()
    return y[: len(x)] if len(y) >= len(x) else x


def hushed(x, by=16.0):
    """Between his words, turned down: the room, and the click of the button he
    started and stopped with. What is loud for less than a word is not one."""
    hop = int(0.01 * SR)
    n = len(x) // hop
    if n < 30:
        return x
    y = lfilter([1, -1], [1, -0.97], x)
    e = 10 * np.log10((y[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    e = np.convolve(np.pad(e, 2, "edge"), np.ones(5) / 5, "valid")
    on = e > np.percentile(e, 95) - 32
    edge = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]])))
    keep = np.zeros(n, bool)
    runs = list(zip(edge[::2], edge[1::2]))
    for a, b in runs:
        # A short sound close to a word is the end or the start of it.
        near = any(d - c >= 12 and c - 20 < b and a < d + 20 for c, d in runs)
        if b - a >= 12 or near:
            keep[max(0, a - 8) : b + 16] = True
    if not keep.any():
        return x
    g = np.where(keep, 0.0, -by)
    k = np.hanning(13)[1:-1]
    g = np.convolve(np.pad(g, 5, "edge"), k / k.sum(), "valid")
    return x * 10 ** (np.interp(np.arange(len(x)), (np.arange(n) + 0.5) * hop, g) / 20)


def his_voice(x):
    """A line of his, clean, warm and even, and otherwise as he said it."""
    now = lufs(x)
    if now is None:
        return x
    x = hushed(x) * 10 ** ((-20 - now) / 20)
    x = through(toned(x, HIS_TONE, 0.5, 3), WARM)
    return set_at(through(ridden(x, 4, 0.6), HELD), HIS_LUFS)


def voice_of(path, seconds, ends=None, his=False):
    clean = "highpass=f=85,afftdn=nr=8:nf=-42,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=140:makeup=1"
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), "-af"]
        + ["highpass=f=40" if his else clean]
        + ["-f", "f32le", "-"],
        capture_output=True,
    ).stdout
    x = np.frombuffer(raw, np.float32).copy()[: int(round(seconds * SR))]
    if len(x) < SR // 10:
        return np.zeros(0)
    if his:
        x = his_voice(x)
    else:
        # Two people in one clip, one nearer the microphone, are evened out.
        x = set_at(ridden(x, 4), CLIP_LUFS)
    if ends is None:
        a, b = int(0.018 * SR), int(0.05 * SR)
        x[:a] *= np.linspace(0, 1, a)
        x[-b:] *= np.linspace(1, 0, b)
        return x
    # The recording's own quiet comes up before the first word and goes away
    # after the last one, under whatever is next.
    up, down, tight = ends
    a = max(int(0.006 * SR), min(len(x) // 3, int(up * SR)))
    b = max(int(0.012 * SR), min(len(x) // 3, int(down * SR)))
    tail = ring(x) if tight else np.zeros(0)
    x[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    if len(tail):
        y = np.zeros(len(x) - b + len(tail))
        y[: len(x)] = x
        # It comes up as the voice goes down.
        k = min(b, len(tail))
        tail[:k] *= np.linspace(0, 1, k)
        y[len(x) - b :] += tail
        return y
    return x


def main():
    job = json.load(open(sys.argv[1]))
    shots, mood = job["shots"], job.get("music", "steady")
    total = sum(s["frames"] + s.get("tail", 0) for s in shots) / F
    size = int((total + 4) * SR)
    voice, fx = np.zeros(size), np.zeros(size)

    def add(b, t, w, g=1.0):
        p = max(0, int(round(t * SR)))
        e = min(size, p + len(w))
        if e > p:
            b[p:e] += w[: e - p] * g

    rs = np.random.default_rng(2)
    z = np.arange(int(1.4 * SR)) / SR
    thud = np.sin(2 * np.pi * (46 * z + 20 * (1 - np.exp(-z * 14)) / 14)) * np.exp(-z * 4.2)
    thud = (thud + 0.18 * band(180, 900, rs.normal(0, 1, len(z))) * np.exp(-z * 16)) * np.minimum(1, z * 300)
    z = np.arange(int(0.05 * SR)) / SR
    click = band(1400, 7000, rs.normal(0, 1, len(z))) * np.exp(-z * 130)
    z = np.arange(int(0.5 * SR)) / SR
    air = band(500, 5200, rs.normal(0, 1, len(z))) * np.exp(-(((z - 0.32) / 0.12) ** 2))

    # Each shot's own voice, listened to and set at its level.
    voices = {}
    for i, s in enumerate(shots):
        if s.get("scene") or s.get("card"):
            continue
        v = s.get("voice")
        args = (v["seconds"], (v["up"], v["down"], v.get("tight")), bool(v.get("his"))) if v else (s["frames"] / F,)
        voices[i] = HANDS.submit(voice_of, s["file"], *args)

    t, marks, quiet = 0.0, [0.0], []
    last = 0.0
    peak = None
    for i, s in enumerate(shots):
        d = s["frames"] / F
        if s.get("peak") and peak is None:
            peak = t
            add(fx, t - 0.1, boom(), 0.26)
        if s.get("tick"):
            for off in (0, 0.09):
                add(fx, t + off, click, 0.16)
        if s.get("chapter") and t > 0:
            marks.append(t)
        if s.get("scene"):
            add(voice, t, scene_of(s["file"], d))
        elif s.get("card"):
            add(fx, t, thud, 0.42)
            if mood != "dark":
                add(fx, t - 0.34, air, 0.06)
        else:
            v = s.get("voice")
            if v:
                # Its own stretch of sound, a little longer than its picture.
                w = voices[i].result()
                at = t - v["lead"]
                add(voice, at, w if at >= 0 else w[int(-at * SR) :])
            else:
                add(voice, t, voices[i].result())
            if i and not s.get("join") and mood != "dark":
                add(fx, t - 0.01, click, 0.05)
        for p in s.get("pops") or []:
            for off, w, g in ((0, click, 0.22), (0.07, click, 0.16), (0.14, click, 0.12), (0.14, thud, 0.2)):
                add(fx, t + p + off, w, g)
        if s.get("alone") is not None:
            quiet.append((t + s["alone"] - 0.1, t + d + (0.35 if d > 3 else 0.05), 0.02))
        t += d
        last = t
    v = voice[: int(total * SR)]
    if mood == "none":
        bed = np.zeros((2, size))
    else:
        m = (dark(total, peak, quiet) if mood == "dark" else music(total, marks, quiet, mood))[:size]
        m = np.pad(m, (0, max(0, size - len(m))))
        k = np.ones(int(0.2 * SR)) / int(0.2 * SR)
        near = np.sqrt(fftconvolve(voice**2, k, "same").clip(0))
        h = np.hanning(int(0.35 * SR))
        # Set by what a phone plays, or it cannot be heard on one: under somebody
        # talking, this many dB below them at its fullest.
        way, below = 0.5, {"dark": 17, "calm": 15}.get(mood, 13)
        under = 0.23
        if heard(voice) > 0 and heard(m) > 0:
            under = min(1.2, 10 ** (-below / 20) * heard(voice) / (heard(m) * (1 - way)))
        if mood == "dark" and loudest(m) > 0:
            # What a phone cannot play still fills a room: not past this.
            under = min(under, 10 ** (-12 / 20) * loudest(voice) / (loudest(m) * (1 - way)))
        duck = fftconvolve(1 - way * np.clip(near / 0.07, 0, 1), h / h.sum(), "same")
        m = m * under * duck
        room = np.arange(int(0.9 * SR)) / SR

        def side(seed):
            r = np.random.default_rng(seed).normal(0, 1, len(room)) * np.exp(-room * 6)
            return fftconvolve(m, r / np.sqrt((r**2).sum()))[:size] * 0.22

        bed = np.stack([m + side(1), m + side(2)])
    out = np.tanh((voice + fx + bed).T[: len(v)] * 1.15)
    raw = out.astype(np.float32).tobytes()
    take = ["-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
    level = "loudnorm=I=-15:TP=-1.5:LRA=9"
    rate = ["-b:a", "160k"] if sys.argv[2].endswith(".mp3") else []
    if mood == "dark":
        # One gain for all of it: levelling as it goes would undo the build.
        said = subprocess.run(
            ["ffmpeg", "-hide_banner", *take, "-af", f"{level}:print_format=json", "-f", "null", "-"],
            input=raw,
            capture_output=True,
        ).stderr.decode()
        now = float(json.loads(said[said.rindex("{") :])["input_i"])
        level = f"volume={min(18, -15.5 - now):.2f}dB,alimiter=limit=0.84:level=false"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *take, "-af", level, "-ar", str(SR), *rate, sys.argv[2]],
        input=raw,
        check=True,
    )
    print(json.dumps({"seconds": round(total, 3), "marks": [round(x, 2) for x in marks], "last": round(last, 2)}))


if __name__ == "__main__":
    main()
