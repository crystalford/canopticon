"""The sound of a montage: every shot's voice at one level, the music under
them, and the join (2026-12-27; clip/montage.ts sends the work).

python3 sound.py JOIN.json OUT.wav

The music is made here, note by note, so there is nothing to license: a steady
pulse that gains a layer at each chapter, falls back under a voice, and stops
for a line that should stand alone.
"""
import json
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR, F = 48000, 30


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
# One line from the first second to the moment everything turns on: a drone and
# a clock, then a heartbeat, then a low figure whose tone opens as it climbs,
# then strings that rise until it all stops. After the moment, what is left.
DARK_BPM = 96
DARK = [(38, (50, 57, 62, 65)), (38, (50, 57, 60, 65)), (34, (50, 53, 58, 65)), (33, (49, 52, 57, 64))]


def saws(f, z, bright):
    """A few detuned strings of harmonics; `bright` (0 to 1) opens the tone."""
    out = np.zeros(len(z))
    for det, ph in ((0.9975, 0.3), (1.0021, 1.7)):
        for h in range(1, 13):
            if f * h > 5200:
                break
            out += np.sin(2 * np.pi * f * det * h * z + ph * h) / h * np.exp(-h / (1.3 + 9 * bright))
    return out


# Two long notes to a chord: A F, A C, B flat F, A C sharp.
LINE = [((0, 69), (8, 65)), ((0, 69), (8, 72)), ((0, 70), (8, 65)), ((0, 69), (8, 73))]


def swell(m, x):
    """A brass-like synthesiser note that opens and closes, a little unsteady."""
    z = np.arange(int(5.4 * SR)) / SR
    shape = np.minimum(1, z / 0.7) * np.exp(-np.maximum(0, z - 2.2) * 0.75) * np.minimum(1, (5.4 - z) / 0.5)
    drift = z + 0.0011 * np.sin(2 * np.pi * 4.7 * z) * np.minimum(1, z / 1.5) / 4.7
    return (saws(hz(m), drift, 0.10 + 0.22 * x) + 0.5 * saws(hz(m - 12), drift, 0.12 + 0.2 * x)) * shape


# What a phone's speaker plays of a sound: next to nothing under this.
PHONE = butter(4, 350, "high", fs=SR, output="sos")


def heard(x):
    """How loud `x` is on a phone, over the half of it that is loudest."""
    y = sosfilt(PHONE, x)
    n = SR // 5
    r = np.sort(np.sqrt((y[: len(y) // n * n].reshape(-1, n) ** 2).mean(1)))
    return float(np.sqrt((r[len(r) // 2 :] ** 2).mean())) if len(r) else 0.0


def climb(t, total, peak):
    """How far up the build is at `t`, 0 to 1."""
    top = peak if peak else total * 0.82
    up = 0.10 + 0.88 * np.clip(t / max(1, top), 0, 1) ** 1.25
    left = np.clip((t - top) / max(1, total - top), 0, 1)
    return np.where(t < top, up, 0.62 - 0.38 * left)


def dark(total, peak, quiet):
    n_all, beat = int((total + 5) * SR), 60 / DARK_BPM
    rng = np.random.default_rng(11)
    dry, wet = np.zeros(n_all), np.zeros(n_all)

    def put(b, t, w, g):
        p = int(t * SR)
        e = min(n_all, p + len(w))
        if 0 <= p < n_all:
            b[p:e] += w[: e - p] * g

    E = lambda t: float(climb(np.float64(t), total, peak))
    kept = {}

    def keep(key, make):
        if key not in kept:
            kept[key] = make()
        return kept[key]

    # The clock is wound from the moment itself, so a beat falls on it.
    zero = (peak or 0) % (beat * 16)
    span, first = beat * 16, zero - beat * 16 if zero else 0
    for b in range(int((total - first) / span) + 2):
        t0 = first + b * span
        root, ch = DARK[b % 4]
        z = np.arange(int((span + 2.0) * SR)) / SR
        env = np.minimum(1, z / 2.0) * np.minimum(1, (z[-1] - z) / 2.0)
        x = E(max(0, t0 + span / 2))
        low_ = saws(hz(root - 12), z, 0.12 + 0.5 * x) + 0.7 * saws(hz(root), z, 0.05 + 0.5 * x)
        slow = 1 + 0.18 * np.sin(2 * np.pi * z / 7.3)
        a = max(0, int(-t0 * SR))
        put(dry, max(0, t0), (low_ * env * slow)[a:], 0.06 + 0.06 * x)
        pad = sum(saws(hz(m), z, 0.12 + 0.30 * x) for m in ch)
        pad += 0.5 * sum(saws(hz(m + 12), z, 0.05 + 0.20 * x) for m in ch[1:])
        put(wet, max(0, t0), (pad * env)[a:], 0.05 + 0.07 * x)
        # A slow synthesiser line, in the range a phone can play.
        for at_, m in LINE[b % 4]:
            t1 = t0 + at_ * beat
            if t1 > 1:
                put(wet, t1, keep(("l", m, at_, int(x * 5)), lambda m=m, x=x: swell(m, x)), 0.20 + 0.16 * x)
        if x > 0.42:
            shake = 0.62 + 0.38 * np.sin(2 * np.pi * 7.5 * z)
            hi = sum(saws(hz(m + 12), z, 0.10 + 0.25 * x) for m in ch[1:3])
            put(wet, max(0, t0), (hi * env * shake)[a:], 0.10 * (x - 0.42))
    step = beat / 4
    z30 = np.arange(int(0.045 * SR)) / SR
    tick = band(2100, 6500, rng.normal(0, 1, len(z30))) * np.exp(-z30 * 150)
    tick += 0.5 * np.sin(2 * np.pi * 1850 * z30) * np.exp(-z30 * 190)
    for s in range(int((total - first) / step)):
        t, n = first + s * step, s % 16
        if t < 0:
            continue
        x, root = E(t), DARK[int((t - first) / span) % 4][0]
        if n % 4 == 0 or (x > 0.62 and n % 2 == 0):
            put(dry, t, tick, (0.17 if n % 8 == 0 else 0.11) * (0.6 + 0.6 * x))
        if x < 0.55 and n in (0, 3):
            put(dry, t, keep(("k", root), lambda: low(root - 12)), (0.5 if n == 0 else 0.3) * min(1, x * 3))
        if x >= 0.55 and n % 4 == 0:
            put(dry, t, keep(("k", root), lambda: low(root - 12)), 0.62)
        if x > 0.30:
            q = min(5, int((x - 0.30) / 0.12))
            m = root + (0, 0, 12, 0, 7, 0, 12, 0, 0, 3, 0, 12, 0, 7, 0, 10)[n]

            def figure(q=q, m=m):
                z = np.arange(int(0.26 * SR)) / SR
                return saws(hz(m), z, 0.08 + 0.14 * q) * np.exp(-z * 13) * np.minimum(1, z * 500)

            g = min(1, (x - 0.30) / 0.25) * (0.30 if n % 4 == 0 else 0.20)
            put(dry, t, keep(("f", q, m), figure), g * 0.8)
            put(dry, t, keep(("f", q, m + 12), lambda q=q, m=m: figure(q, m + 12)), g * 0.75)
    if peak:
        # Twelve seconds of rise, cut off before the moment.
        d = min(12.0, peak * 0.4)
        z = np.arange(int(d * SR)) / SR
        u = z / d
        ph = 2 * np.pi * np.cumsum(220 * 2 ** (u * 1.5)) / SR
        rise = (np.sin(ph) + 0.6 * np.sin(ph * 1.498) + 0.4 * np.sin(ph * 2.003)) * u**2.2
        rise += band(600, 7000, rng.normal(0, 1, len(z))) * u**3.2 * 0.7
        put(wet, peak - d, rise, 0.13)
    room = np.arange(int(3.0 * SR)) / SR
    ir = sosfilt(butter(1, 3200, "low", fs=SR, output="sos"), rng.normal(0, 1, len(room))) * np.exp(-room * 2.0)
    ir /= np.sqrt((ir**2).sum())
    x = dry + wet * 0.7 + fftconvolve(wet + dry * 0.12, ir)[:n_all] * 0.55
    # Quiet at first, so there is somewhere to go.
    x *= 0.48 + 0.52 * climb(np.arange(n_all) / SR, total, peak)
    env, h = np.ones(n_all), np.hanning(int(0.12 * SR))
    h /= h.sum()
    for a, b, g in quiet:
        m = np.ones(n_all)
        m[max(0, int(a * SR)) : int(b * SR)] = g
        env *= fftconvolve(m, h, "same")
    tt = np.arange(n_all) / SR
    env *= np.interp(tt, [0, 1.2, total - 3.2, total - 0.2, total + 9], [0, 1, 1, 0, 0])
    return x * env / max(1e-6, np.percentile(np.abs(x), 99.7))


def boom():
    """The moment: a drop under everything and a wall of low brass over it."""
    z = np.arange(int(5.0 * SR)) / SR
    sub = np.sin(2 * np.pi * (34 * z + 26 * (1 - np.exp(-z * 9)) / 9)) * np.exp(-z * 1.1)
    wall = sum(saws(hz(m), z, 0.5) for m in (26, 33, 38, 41)) * np.minimum(1, z * 25) * np.exp(-z * 1.25)
    crack = band(80, 2600, np.random.default_rng(3).normal(0, 1, len(z))) * np.exp(-z * 7)
    return np.tanh(1.1 * sub + 0.30 * wall + 0.8 * crack) * np.minimum(1, (z[-1] - z) / 1.0)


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


def voice_of(path, seconds):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(SR), "-af"]
        + ["highpass=f=85,afftdn=nr=8:nf=-42,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=140:makeup=1"]
        + ["-f", "f32le", "-"],
        capture_output=True,
    ).stdout
    x = np.frombuffer(raw, np.float32).copy()[: int(round(seconds * SR))]
    if len(x) < SR // 10:
        return np.zeros(0)
    e = np.sqrt(np.convolve(x**2, np.ones(2400) / 2400, "same"))
    loud = e > max(0.004, np.percentile(e, 95) * 0.25)
    if loud.any():
        x *= min(9, 0.105 / max(1e-6, np.sqrt(np.mean(x[loud] ** 2))))
    a, b = int(0.018 * SR), int(0.05 * SR)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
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

    t, marks, quiet = 0.0, [0.0], []
    last = 0.0
    peak = None
    for i, s in enumerate(shots):
        d = s["frames"] / F
        if s.get("peak") and peak is None:
            peak = t
            quiet.append((t - 1.15, t, 0.0))
            add(fx, t, boom(), 0.55)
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
            add(voice, t, voice_of(s["file"], d))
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
        way, below = 0.5, {"dark": 13, "calm": 17}.get(mood, 15)
        under = 0.23
        if heard(voice) > 0 and heard(m) > 0:
            under = min(1.2, 10 ** (-below / 20) * heard(voice) / (heard(m) * (1 - way)))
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
        ["ffmpeg", "-v", "error", "-y", *take, "-af", level, "-ar", str(SR), sys.argv[2]],
        input=raw,
        check=True,
    )
    print(json.dumps({"seconds": round(total, 3), "marks": [round(x, 2) for x in marks], "last": round(last, 2)}))


if __name__ == "__main__":
    main()
