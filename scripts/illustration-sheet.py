# A contact sheet of saved illustrations, for checking a batch at a glance.
#   python scripts/illustration-sheet.py <out.jpg> <id> <id> ...
import sys, os
from PIL import Image, ImageDraw

out, ids = sys.argv[1], sys.argv[2:]
W, H, PAD = 640, 360, 12
cols = 3
rows = (len(ids) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (W + PAD) + PAD, rows * (H + 30 + PAD) + PAD), "#555555")
d = ImageDraw.Draw(sheet)
for n, i in enumerate(ids):
    path = next((f".claude/illustrations/{i}.{e}" for e in ("png", "jpg") if os.path.exists(f".claude/illustrations/{i}.{e}")), None)
    x, y = PAD + (n % cols) * (W + PAD), PAD + (n // cols) * (H + 30 + PAD)
    d.text((x, y), i, fill="white")
    if not path:
        continue
    im = Image.open(path).convert("RGB")
    im.thumbnail((W, H))
    sheet.paste(im, (x + (W - im.width) // 2, y + 18 + (H - im.height) // 2))
sheet.save(out, quality=85)
print(out)
