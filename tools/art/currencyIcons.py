# META3-R19 export the approved currency icons (assets/raw/icons/cur-*.png, 512 px RGBA) as WebP to public/ui/currency/.
# Usage: python tools/art/currencyIcons.py assets/raw/icons public/ui/currency
import sys
from pathlib import Path
from PIL import Image
COUNTER_PX = 128
PIECE_PX = 320  # ECO-R23 a shard is shown up to 150 CSS px wide, on a phone with two pixels per CSS px
SIZES = {"coin": COUNTER_PX, "marble": COUNTER_PX, "shard-rare": PIECE_PX, "shard-epic": PIECE_PX, "shard-wild": PIECE_PX}
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(parents=True, exist_ok=True)
for n, px in SIZES.items():
    im = Image.open(src / f"cur-{n}.png").convert("RGBA").resize((px, px), Image.LANCZOS)
    im.save(dst / f"{n}.webp", "WEBP", quality=90, method=6)
    print(n, (dst / f"{n}.webp").stat().st_size)
