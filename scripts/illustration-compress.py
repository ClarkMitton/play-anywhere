# Shrinks the approved illustrations to the sizes the app uses (the same rules
# as src/lib/pictures.ts PICTURE_RULES), so no screen downloads more than it shows.
#
#   python scripts/illustration-compress.py
#
# Reads .claude/illustrations/<id>.png|jpg (the 2K originals, kept locally),
# writes .claude/illustrations/out/<id>-<size>.jpg and prints each file's size.
#   Scenes (s-*, 16:9):  host 1920 px (big screen), learner 1280 px (tablets, touch screens), small 480 px (picker thumbnails)
#   Spots  (o-*, p-*, 1:1): learner 1280 px, small 480 px (step cards, thumbnails, print icons)
import os, sys, json
from PIL import Image

SRC = ".claude/illustrations"
OUT = f"{SRC}/out"
os.makedirs(OUT, exist_ok=True)
SIZES = {
    "s": [("host", 1920, 80), ("learner", 1280, 75), ("small", 480, 75)],
    "o": [("learner", 1280, 75), ("small", 480, 75)],
    "p": [("learner", 1280, 75), ("small", 480, 75)],
}
made = {}
total = 0
for f in sorted(os.listdir(SRC)):
    base, ext = os.path.splitext(f)
    if ext not in (".png", ".jpg") or base[:2] not in ("s-", "o-", "p-"):
        continue
    im = Image.open(f"{SRC}/{f}").convert("RGB")
    for name, px, q in SIZES[base[0]]:
        c = im.copy()
        c.thumbnail((px, px), Image.LANCZOS)
        path = f"{OUT}/{base}-{name}.jpg"
        c.save(path, "JPEG", quality=q, optimize=True, progressive=True)
        kb = os.path.getsize(path) // 1024
        total += kb
        made.setdefault(base, {})[name] = {"w": c.width, "h": c.height, "kb": kb}
json.dump(made, open(f"{OUT}/sizes.json", "w"), indent=1)
print(f"{len(made)} pictures, {sum(len(v) for v in made.values())} files, {total // 1024} MB in all")
big = sorted(((v[k]["kb"], f"{i}-{k}") for i, v in made.items() for k in v), reverse=True)[:5]
print("largest:", big)
