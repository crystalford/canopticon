"""Where given words really are in a recording (2026-12-30, the author on the
Stellantis film: "it chops off some of the dialogue"). A speech recogniser says
roughly when a word was said, and can be half a second out. This is told the
words and finds each one's edges in the sound, to about a fiftieth of a second.
It never decides what was said. The method is Aldershot's (container/align.py,
decision 107 there): torchaudio's MMS_FA, with its wildcard either side for
whatever else is said round the words.

One process, one JSON a line, because the model takes seconds to load.

  in   {"wav": "x.wav", "says": [["we", "will"], ...]}   ways of saying one line
  out  {"ok": true, "pick": 0, "words": [[start, end, score] | null, ...],
        "before": s | null, "after": s | null, "levels": [dB per 0.01 s]}

`before` is when the speech before the words ends, `after` when the speech after
them starts. `*` in a line is any sound at all.

python3 align.py keep   fetches the model and keeps it at half size, for the image
"""
import json
import os
import sys

import numpy as np
import torch
import torchaudio
import torchaudio.functional as AF
from scipy.io import wavfile

BUNDLE = torchaudio.pipelines.MMS_FA
RATE = BUNDLE.sample_rate
STAR = "*"


def quote(emission, seconds, words, letters):
    """These words, wherever they are in it, with anything either side."""
    lead = [] if words[0] == STAR else [STAR]
    tail = [] if words[-1] == STAR else [STAR]
    toks = [[letters[c] for c in w if c in letters] for w in lead + words + tail]
    flat = [t for w in toks for t in w]
    if len(flat) <= len(lead) + len(tail) or emission.shape[1] < len(flat):
        return None
    aligned, scores = AF.forced_align(emission, torch.tensor([flat], dtype=torch.int32), blank=0)
    spans = AF.merge_tokens(aligned[0], scores[0].exp())
    ratio = seconds / emission.shape[1]
    out, at = [], 0
    for ids in toks:
        seg = spans[at : at + len(ids)]
        at += len(ids)
        whole = seg and len(seg) == len(ids)
        out.append([seg[0].start * ratio, seg[-1].end * ratio, sum(s.score for s in seg) / len(seg)] if whole else None)
    out = out[len(lead) : len(out) - len(tail)]
    here = [t for t, w in zip(out, words) if t and w != STAR]
    if not here:
        return None
    # What the model hears by itself, letter by letter: the last letter that is
    # not ours before the words, and the first after them.
    best = emission[0].clone()
    best[:, letters[STAR]] = float("-inf")
    said = []
    was = 0
    for i, b in enumerate(best.argmax(-1).tolist()):
        if b and b == was:
            said[-1][2] = i + 1
        elif b:
            said.append([b, i, i + 1])
        was = b
    first, last = here[0][0], here[-1][1]
    before = [x for x in said if x[2] * ratio <= first + 0.005]
    after = [x for x in said if x[1] * ratio >= last - 0.005]
    within = said[len(before) : len(said) - len(after)]
    # A letter of the line's own can be heard a frame or two outside where it was
    # placed. It is the line's.
    ours = [ids for ids, w in zip(toks[len(lead) :], words) if ids and w != STAR]
    a, z = ours[0][0], ours[-1][-1]
    if before and before[-1][0] == a and before[-1][1] * ratio > first - 0.15 and not (within and within[0][0] == a):
        here[0][0] = before.pop()[1] * ratio
    if after and after[0][0] == z and after[0][1] * ratio < last + 0.15 and not (within and within[-1][0] == z):
        here[-1][1] = after.pop(0)[2] * ratio
    return {
        "words": out,
        "score": sum(t[2] for t in here) / len(here),
        "before": before[-1][2] * ratio if before else None,
        "after": after[0][1] * ratio if after else None,
    }


def heard(model, letters, job):
    rate, x = wavfile.read(job["wav"])
    if rate != RATE:
        return {"ok": False, "error": f"the sound is at {rate}"}
    x = (x.astype(np.float32) / 32768).reshape(len(x), -1).mean(1)
    if len(x) < RATE // 5:
        return {"ok": False, "error": "there is no sound there"}
    with torch.inference_mode():
        emission, _ = model(torch.from_numpy(x)[None])
    got = None
    for i, words in enumerate(job["says"]):
        r = quote(emission, len(x) / RATE, words, letters) if words else None
        if r and (got is None or r["score"] > got["score"]):
            got = {**r, "pick": i}
    if got is None:
        return {"ok": False, "error": "none of the words could be placed"}
    step = RATE // 100
    n = len(x) // step
    levels = 10 * np.log10((x[: n * step].reshape(n, step) ** 2).mean(1) + 1e-10)
    return {"ok": True, **got, "levels": [round(float(v), 1) for v in levels]}


def main():
    if sys.argv[1:] == ["keep"]:
        BUNDLE.get_model()
        # Numbers half as long, read back at full length: 630 MB in place of 1.26 GB.
        path = os.path.join(torch.hub.get_dir(), "checkpoints", "model.pt")
        kept = {k: v.half() if v.is_floating_point() else v for k, v in torch.load(path, weights_only=True).items()}
        torch.save(kept, path)
        return
    letters = BUNDLE.get_dict()
    model = None
    for line in sys.stdin:
        if not line.strip():
            continue
        try:
            if model is None:
                model = BUNDLE.get_model().eval()
            out = heard(model, letters, json.loads(line))
        except Exception as e:  # one bad stretch must not end the process
            out = {"ok": False, "error": f"{type(e).__name__}: {e}"[:300]}
        print(json.dumps(out), flush=True)


if __name__ == "__main__":
    main()
