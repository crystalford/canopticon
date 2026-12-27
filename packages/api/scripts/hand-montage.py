"""Hand a finished montage to Canopticon (clips/montage.ts).

python3 scripts/hand-montage.py ID KEYFILE WIDE.mp4 TALL.mp4 PICTURE.jpg META.json

ID comes from POST /v1/admin/clips/montage?hash=<SHA-256 of the key>. The key
stays in KEYFILE, outside the repository, and is never printed.
"""
import subprocess
import sys

PART = 20 * 1024 * 1024
clip, keyfile, wide, tall, picture, meta = sys.argv[1:]
base = f"https://canopticon.com/clips/in/{clip}"
head = "x-key: " + open(keyfile).read().strip()


def curl(*args, data=None):
    # The key goes through a header file on stdin's side, not the process list.
    r = subprocess.run(
        ["curl", "-sS", "-m", "280", "-H", f"@{keyfile}.h", *args], input=data, capture_output=True
    )
    out = r.stdout.decode() or r.stderr.decode()
    if '"ok":true' not in out.replace(" ", ""):
        sys.exit(f"Stopped: {out[:300]}")
    return out


open(f"{keyfile}.h", "w").write(head + "\n")
for name, path in (("wide", wide), ("tall", tall)):
    with open(path, "rb") as f:
        n = 1
        while part := f.read(PART):
            curl("-X", "PUT", f"{base}/{name}/{n}", "--data-binary", "@-", data=part)
            print(name, n, flush=True)
            n += 1
print(curl("-X", "POST", f"{base}/finish", "-F", f"picture=@{picture};type=image/jpeg", "-F", f"meta=<{meta}"))
