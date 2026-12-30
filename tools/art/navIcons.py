# META3-R2 export the approved dock icons (assets/raw/icons/nav-*.png, 512 px RGBA) to 128 px WebP in public/ui/nav/,
# and the calendar of the daily gift (gift-daily.png, ECO-R31), which is drawn larger.
# Usage: python tools/art/navIcons.py assets/raw/icons public/ui/nav
import sys
from pathlib import Path
from PIL import Image
# play.webp is owned by tools/art/playIcon.mjs (white-triangle raster); do not export it here.
DOCK_PX = 128
GIFT_PX = 192  # 58 CSS px on a phone with three pixels per CSS px
ICONS = {f"nav-{n}": (n, DOCK_PX) for n in ("shop", "skins", "home", "skills", "settings")} | {"gift-daily": ("gift-daily", GIFT_PX)}
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
for master, (n, px) in ICONS.items():
    im = Image.open(src / f"{master}.png").convert("RGBA").resize((px, px), Image.LANCZOS)
    im.save(dst / f"{n}.webp", "WEBP", quality=90, method=6)
    print(n, (dst / f"{n}.webp").stat().st_size)
