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
    for i, s in enumerate(shots):
        d = s["frames"] / F
        if s.get("chapter") and t > 0:
            marks.append(t)
        if s.get("card"):
            add(fx, t, thud, 0.42)
            add(fx, t - 0.34, air, 0.06)
        else:
            add(voice, t, voice_of(s["file"], d))
            if i and not s.get("join"):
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
        m = music(total, marks, quiet, mood)[:size]
        m = np.pad(m, (0, max(0, size - len(m))))
        k = np.ones(int(0.2 * SR)) / int(0.2 * SR)
        near = np.sqrt(fftconvolve(voice**2, k, "same").clip(0))
        h = np.hanning(int(0.35 * SR))
        duck = fftconvolve(1 - 0.5 * np.clip(near / 0.07, 0, 1), h / h.sum(), "same")
        m = m * 0.23 * duck
        room = np.arange(int(0.9 * SR)) / SR

        def side(seed):
            r = np.random.default_rng(seed).normal(0, 1, len(room)) * np.exp(-room * 6)
            return fftconvolve(m, r / np.sqrt((r**2).sum()))[:size] * 0.22

        bed = np.stack([m + side(1), m + side(2)])
    out = np.tanh((voice + fx + bed).T[: len(v)] * 1.15)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-"]
        + ["-af", "loudnorm=I=-15:TP=-1.5:LRA=9", "-ar", str(SR), sys.argv[2]],
        input=out.astype(np.float32).tobytes(),
        check=True,
    )
    print(json.dumps({"seconds": round(total, 3), "marks": [round(x, 2) for x in marks], "last": round(last, 2)}))


if __name__ == "__main__":
    main()
