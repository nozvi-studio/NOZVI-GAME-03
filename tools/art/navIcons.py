# META3-R2 export the approved dock icons (assets/raw/icons/nav-*.png, 512 px RGBA) to 128 px WebP in public/ui/nav/.
# Usage: python tools/art/navIcons.py assets/raw/icons public/ui/nav
import sys
from pathlib import Path
from PIL import Image
# play.webp is owned by tools/art/playIcon.mjs (white-triangle raster); do not export it here.
NAMES = ["shop", "skins", "home", "skills", "settings"]
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
for n in NAMES:
    im = Image.open(src / f"nav-{n}.png").convert("RGBA").resize((128, 128), Image.LANCZOS)
    im.save(dst / f"{n}.webp", "WEBP", quality=90, method=6)
    print(n, (dst / f"{n}.webp").stat().st_size)
