# Draws og.png, the 1200x630 picture WhatsApp and other apps show when the link is shared.
# Usage: python -I tools/make_og.py <folder to write og.png in> <Inter-Bold.ttf> <Inter-Regular.ttf>
import sys, math
from PIL import Image, ImageDraw, ImageFont

out_dir, bold, regular = sys.argv[1], sys.argv[2], sys.argv[3]
S = 2                      # draw at double size, then shrink, so the edges are smooth
W, H = 1200 * S, 630 * S
BG, WHITE, GREY, DIM = (11, 11, 14), (245, 245, 247), (174, 174, 178), (142, 142, 147)
GREEN, OFF = (48, 209, 88), (58, 58, 60)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)
F = lambda path, px: ImageFont.truetype(path, px * S)

# the app's mark: a green disc with an open white ring (same shape as the tab icon)
def logo(x, y, size):
    d.ellipse([x, y, x + size * S, y + size * S], fill=(52, 214, 104))
    k = size * S / 48
    cx, cy, r, w = x + 24 * k, y + 24 * k, 13 * k, 4.5 * k
    d.arc([cx - r, cy - r, cx + r, cy + r], start=270, end=198, width=round(w), fill=WHITE)
    for ang in (270, 198):  # round ends
        px, py = cx + r * math.cos(math.radians(ang)), cy + r * math.sin(math.radians(ang))
        d.ellipse([px - w / 2, py - w / 2, px + w / 2, py + w / 2], fill=WHITE)

logo(80 * S, 64 * S, 64)
d.text((162 * S, 96 * S), "Samajhdar", font=F(bold, 34), fill=WHITE, anchor="lm")

d.text((80 * S, 232 * S), "Mahina chalega?", font=F(bold, 124), fill=WHITE, anchor="ls")

sub = F(regular, 40)
for i, line in enumerate(["See the day your family's food money runs out,", "from your city's prices."]):
    d.text((80 * S, (300 + i * 54) * S), line, font=sub, fill=GREY, anchor="ls")

# an example month: 19 of 31 days covered (labelled as an example, not a promise)
dot, gap_, x0, y0 = 24, 8, 80, 428
for i in range(31):
    x = (x0 + i * (dot + gap_)) * S
    d.ellipse([x, y0 * S, x + dot * S, (y0 + dot) * S], fill=GREEN if i < 19 else OFF)
d.text((80 * S, 500 * S), "An example month: the food money covers 19 of 31 days.", font=F(regular, 27), fill=DIM, anchor="ls")
d.text((80 * S, 566 * S), "Free. No sign-up. Works in your browser.", font=F(bold, 28), fill=GREEN, anchor="ls")

img = img.resize((1200, 630), Image.LANCZOS)
path = out_dir.rstrip("/\\") + "/og.png"
img.save(path, optimize=True)
print("wrote", path)
