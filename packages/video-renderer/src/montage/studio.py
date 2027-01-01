"""His voice as a studio would have heard it (2027-01-01, the author, asking for
what Descript calls Studio Sound, and after hearing his own lines three ways:
"the studio version sounds the best").

Sidon (Nakata and Saito, MIT licence) listens to a recording and says it again
clean: no room, no clicks, no hiss. It makes the sound afresh, so each line is
held against what he recorded before it is used: the loud and the quiet have to
fall where they fell, or the recording itself is used.

python3 studio.py keep            fetches the model, for the image, and tries it
python3 studio.py IN.wav OUT.wav [ENDS.txt]
                                  one recording, mono at 48 kHz, same length out,
                                  and where he starts and stops talking in it
"""
import hashlib
import os
import sys
import urllib.request

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

SR = 48000
HOME = os.environ.get("STUDIO_HOME", "/opt/studio")
FROM = "https://huggingface.co/sarulab-speech/sidon-v0.1/resolve/b3b02d8bbd55fdbc410e6e46e76ef95ace4fbf52/"
FILES = {
    "feature_extractor_cpu.pt": "fd9abc906a9048b3c047bd3d246a25f6485d09c2d6bb85e098f527f844efc019",
    "decoder_cpu.pt": "34dcc80fab75bd1336369ba5b2063f6da475887aa824db94b495c4059c5fdea4",
}
# It answers this much late, in samples: put back so his lips match.
LATE = 384
# At most this long at once, parted where he is quietest.
LONG = 26
# How alike the loud and the quiet must be. His 13 lines gave 0.97 and up.
ALIKE = 0.8


def keep():
    os.makedirs(HOME, exist_ok=True)
    for name, want in FILES.items():
        to = os.path.join(HOME, name)
        urllib.request.urlretrieve(FROM + name, to)
        h = hashlib.sha256()
        with open(to, "rb") as f:
            for b in iter(lambda: f.read(1 << 20), b""):
                h.update(b)
        if h.hexdigest() != want:
            sys.exit(f"{name} is not the file it was")


def parts(x):
    """Where to part a long recording: the quietest moment in its last ten seconds."""
    at, out = 0, []
    while len(x) - at > LONG * SR:
        lo = at + (LONG - 10) * SR
        hop = SR // 20
        e = [float((x[i : i + hop] ** 2).mean()) for i in range(lo, at + LONG * SR - hop, hop)]
        cut = lo + int(np.argmin(e)) * hop + hop // 2
        out.append((at, cut))
        at = cut
    return out + [(at, len(x))]


def shape(x):
    """How loud it is every 20 ms, in dB, nothing below the room."""
    hop = SR // 50
    n = len(x) // hop
    e = 10 * np.log10((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    return np.maximum(e, e.max() - 45)


def alike(a, b):
    a, b = shape(a), shape(b)
    a, b = a - a.mean(), b - b.mean()
    return float((a @ b) / (np.sqrt((a @ a) * (b @ b)) + 1e-9))


def said(x):
    """Where he starts and stops talking, in seconds, by the sound of it. A speech
    recogniser counts the quiet before the first word as part of that word, so he
    was left standing there for up to a second and a half (2027-01-01)."""
    hop = SR // 100
    n = len(x) // hop
    e = 10 * np.log10((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    e = np.convolve(np.pad(e, 1, "edge"), np.ones(3) / 3, "valid")
    on = (e > np.percentile(e, 95) - 32).astype(int)
    edge = np.flatnonzero(np.diff(np.concatenate([[0], on, [0]])))
    runs = [(int(a), int(b)) for a, b in zip(edge[::2], edge[1::2])]
    long = [r for r in runs if r[1] - r[0] >= 12]
    if not long:
        return None
    a, b = long[0][0], long[-1][1]
    # A short sound beside a word is part of it, and a quiet "and" half a second
    # before the rest is a word. A click is over in a few hundredths.
    with_it = lambda c, d, gap: gap < 15 or (gap < 55 and d - c >= 6)
    for c, d in reversed(runs):
        if d <= a and with_it(c, d, a - d):
            a = c
    for c, d in runs:
        if c >= b and with_it(c, d, c - b):
            b = d
    return a / 100, b / 100


def studio(x):
    import torch
    from transformers import SeamlessM4TFeatureExtractor

    hear = SeamlessM4TFeatureExtractor(
        feature_size=80, num_mel_bins=80, sampling_rate=16000, stride=2, padding_value=1.0
    )
    fe = torch.jit.load(os.path.join(HOME, "feature_extractor_cpu.pt"), map_location="cpu")
    de = torch.jit.load(os.path.join(HOME, "decoder_cpu.pt"), map_location="cpu")
    top = np.abs(x).max()
    if top < 1e-4:
        return x
    out = np.zeros(len(x))
    for a, b in parts(x):
        y = resample_poly(0.9 * x[a:b] / top, 1, 3).astype(np.float32)
        y = np.pad(y, (160, 24160))
        with torch.inference_mode():
            f = hear(y, sampling_rate=16000, return_tensors="pt")["input_features"]
            h = fe(f)
            h = h["last_hidden_state"] if isinstance(h, dict) else h
            z = de(h.transpose(1, 2)).view(-1).numpy()
        z = z[LATE : LATE + b - a]
        out[a : a + len(z)] = z
    return out * top / 0.9


def main():
    if sys.argv[1] == "keep":
        keep()
        t = np.arange(2 * SR) / SR
        y = studio(0.3 * np.sin(2 * np.pi * 150 * t) * (np.sin(2 * np.pi * 2 * t) > 0))
        if len(y) != 2 * SR or not np.isfinite(y).all():
            sys.exit("it does not run here")
        return
    sr, x = wavfile.read(sys.argv[1])
    if sr != SR or x.ndim != 1:
        sys.exit("mono at 48 kHz, please")
    x = x / 32768.0
    y = studio(x)
    like = alike(x, y)
    if like < ALIKE:
        sys.exit(f"it does not follow what he said ({like:.2f})")
    wavfile.write(sys.argv[2], SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
    ends = said(y)
    if ends and len(sys.argv) > 3:
        with open(sys.argv[3], "w") as f:
            f.write(f"{ends[0]:.2f},{ends[1]:.2f}")


if __name__ == "__main__":
    main()
