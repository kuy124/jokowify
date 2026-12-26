"""Build the Jokowify target + importance map from the public-domain official portrait.

Usage: python tools/make_assets.py
Requires: Pillow, numpy
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "jokowi.jpg"
OUT = ROOT / "assets"
SIZE = 256

# Square crop around the face on the 880x1058 portrait.
CROP = (186, 22, 746, 582)  # 560 x 560


def build_target():
    im = Image.open(SRC).convert("RGB")
    crop = im.crop(CROP).resize((SIZE, SIZE), Image.LANCZOS)
    crop.save(OUT / "target.png", optimize=True)
    return crop


def build_weights():
    s = SIZE
    mask = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(mask)

    def sc(v):
        return int(round(v / 560.0 * s))

    # shoulders / collar: low importance
    d.ellipse([sc(40), sc(440), sc(520), sc(760)], fill=70)
    # songkok: medium importance, so the silhouette reads
    d.rounded_rectangle([sc(118), sc(18), sc(448), sc(238)], radius=sc(36), fill=185)
    # ears
    d.ellipse([sc(86), sc(245), sc(180), sc(420)], fill=215)
    d.ellipse([sc(382), sc(245), sc(476), sc(420)], fill=215)
    # face oval: maximum importance
    d.ellipse([sc(108), sc(185), sc(456), sc(520)], fill=255)
    # neck
    d.ellipse([sc(190), sc(440), sc(372), sc(590)], fill=190)

    mask = mask.filter(ImageFilter.GaussianBlur(radius=sc(22)))
    arr = np.asarray(mask, dtype=np.float32) / 255.0
    # keep background from being completely ignored
    arr = np.clip(0.07 + arr * 0.93, 0, 1)
    out = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), "L").convert("RGB")
    out.save(OUT / "weights.png", optimize=True)
    return out


if __name__ == "__main__":
    build_target()
    build_weights()
    print("wrote", OUT / "target.png", "and", OUT / "weights.png")
