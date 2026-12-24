# META3-R19 export the approved currency icons (assets/raw/icons/cur-*.png, 512 px RGBA) to 128 px WebP in public/ui/currency/.
# Usage: python tools/art/currencyIcons.py assets/raw/icons public/ui/currency
import sys
from pathlib import Path
from PIL import Image
NAMES = ["coin", "marble"]
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
for n in NAMES:
    im = Image.open(src / f"cur-{n}.png").convert("RGBA").resize((128, 128), Image.LANCZOS)
    im.save(dst / f"{n}.webp", "WEBP", quality=90, method=6)
    print(n, (dst / f"{n}.webp").stat().st_size)
