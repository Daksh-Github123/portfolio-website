"""Export the site's photos: crop, auto-rotate, strip metadata, save full-colour WebP at two sizes.

The blue tint is added in CSS, so one full-colour file serves both states.
Also cuts The Orca out of its photo for the home page, using the hand-traced shapes in
data/orca-trace.json (the same shapes the site draws as white construction lines).

Originals are never committed. Put them in a folder outside the repo, named by letter (B.jpg, ...).
Usage: python -I scripts/photos.py <originals_dir>
"""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "photos"

# name: (source letter, crop box in upright pixels, quarter turns anticlockwise, widths)
PHOTOS = {
    "orca-pool": ("A", (0, 270, 960, 910), 0, (640, 960)),
    "orca-bench": ("B", (30, 60, 1250, 810), 0, (640, 1220)),
    "profiling-float": ("C", (170, 180, 790, 1110), 0, (360, 620)),
    "leviathan-mark-2-underwater": ("E", (0, 0, 1600, 1000), 0, (720, 1440)),
    "leviathan-mark-2-claw": ("G", (420, 40, 1280, 860), 0, (480, 860)),
    "huayra-top": ("I", (50, 40, 1290, 870), 0, (640, 1240)),
    "huayra-differential": ("K", (190, 250, 710, 1320), 1, (640, 1070)),
    "huayra-side": ("L", (30, 170, 1350, 830), 0, (640, 1320)),
    "voting-machine-panel": ("M", (700, 1930, 2990, 3720), 0, (480, 900)),
}

TRACE = json.loads((ROOT / "data" / "orca-trace.json").read_text())


def save(img: Image.Image, name: str, quality: int = 78) -> None:
    dest = OUT / f"{name}.webp"
    img.save(dest, "WEBP", quality=quality, method=6)  # no exif= argument, so no metadata is written
    print(f"{dest.name}: {img.width}x{img.height}, {dest.stat().st_size // 1024} KB")


def load(src: Path, letter: str) -> Image.Image:
    return ImageOps.exif_transpose(Image.open(src / f"{letter}.jpg")).convert("RGB")


def resized(img: Image.Image, width: int) -> Image.Image:
    return img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)


def orca_mask() -> Image.Image:
    k = 3
    w, h = TRACE["size"]
    mask = Image.new("L", (w * k, h * k), 0)
    draw = ImageDraw.Draw(mask)
    scaled = lambda points: [(x * k, y * k) for x, y in points]
    # Plates with windows go first, so cutting a window never removes a part drawn over it.
    # Thrusters sit behind the plates and show through the windows, so they are drawn again after.
    shapes = sorted(TRACE["shapes"], key=lambda s: "holes" not in s)
    for s in shapes:
        if "poly" in s:
            draw.polygon(scaled(s["poly"]), fill=255)
            for hole in s.get("holes", []):
                draw.polygon(scaled(hole), fill=0)
        elif "line" in s:
            draw.line(scaled(s["line"]), fill=255, width=s["w"] * k, joint="curve")
        else:
            cx, cy, a, b = s["ellipse"]
            draw.ellipse([(cx - a) * k, (cy - b) * k, (cx + a) * k, (cy + b) * k], fill=255)
    # Round the traced corners, then pull the edge in about a pixel so no white wall shows.
    mask = mask.filter(ImageFilter.GaussianBlur(5)).point(lambda v: 255 if v > 150 else 0)
    return mask.resize((w, h), Image.LANCZOS)


def main(src: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (letter, box, turns, widths) in PHOTOS.items():
        img = load(src, letter).crop(box)
        if turns:
            img = img.rotate(90 * turns, expand=True)
        for width, suffix in zip(widths, ("-s", "")):
            save(resized(img, width), name + suffix, 62 if letter == "M" else 78)  # M is noisy, so it compresses badly

    cut = load(src, "B")
    cut.putalpha(orca_mask())
    cut = cut.crop(TRACE["crop"])
    save(cut, "orca-cutout", 84)
    save(resized(cut, 640), "orca-cutout-s", 84)

    # Printed grain: a small tile, repeated by CSS.
    rnd = random.Random(7)
    grain = Image.new("RGBA", (160, 160))
    grain.putdata([(255, 255, 255, rnd.choice((0, 0, 0, 0, 7, 14))) for _ in range(160 * 160)])
    grain.save(OUT / "grain.webp", "WEBP", lossless=True, exact=True)
    print("grain.webp", (OUT / "grain.webp").stat().st_size, "bytes")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
