# Cuts a 2 x 2 sheet from illustration-grid.ts into four pieces, trimming the
# white margin and reporting each piece's pixel size.
#   python scripts/illustration-cut.py <sheet.png> <name>
import sys
from PIL import Image, ImageChops

sheet, name = sys.argv[1], sys.argv[2]
im = Image.open(sheet).convert("RGB")
w, h = im.size
half_w, half_h = w // 2, h // 2
pieces = [
    im.crop((0, 0, half_w, half_h)),
    im.crop((half_w, 0, w, half_h)),
    im.crop((0, half_h, half_w, h)),
    im.crop((half_w, half_h, w, h)),
]
for n, p in enumerate(pieces, 1):
    # trim to the drawing, keeping a little white border
    bg = Image.new("RGB", p.size, (255, 255, 255))
    diff = ImageChops.difference(p, bg).convert("L").point(lambda v: 255 if v > 30 else 0)
    box = diff.getbbox()
    if box:
        pad = 24
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(p.width, box[2] + pad), min(p.height, box[3] + pad))
        p = p.crop(box)
    # square it off so it can be used as a 1:1 spot
    side = max(p.size)
    sq = Image.new("RGB", (side, side), (255, 255, 255))
    sq.paste(p, ((side - p.width) // 2, (side - p.height) // 2))
    out = f".claude/illustrations/grid-{name}-{n}.png"
    sq.save(out)
    print(out, sq.size)
