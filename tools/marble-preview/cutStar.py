"""MM-R50 one-off: cut the gate star out of assets/raw/png/marble/frame.png into assets/raw/png/marble/star.png.

Run from the repo root:  python tools/marble-preview/cutStar.py [overlay_dir]
The output is the crop STAR_LAYER of the frame (canvas px) with alpha 0 outside STAR_SHAPE.
Keep RECT and POLY identical to STAR_LAYER / STAR_SHAPE in src/game/marble/marbleLayout.ts.
With overlay_dir it also writes star-overlay.png (mask outline on the frame) and star-alone.png.
"""
import sys
from PIL import Image, ImageDraw

RECT = (X0, Y0, X1, Y1) = (688, 214, 818, 340)  # canvas px, x0 y0 x1 y1
POLY = [  # canvas px, clockwise, painted star + dark outline
  [756, 221], [769, 230], [778, 243], [794, 246],
  [808, 252], [810, 260], [807, 274], [798, 283],
  [795, 300], [794, 326], [788, 333], [778, 332],
  [764, 320], [754, 314], [742, 318], [720, 327],
  [705, 330], [699, 323], [703, 308], [713, 292],
  [717, 284], [710, 274], [700, 264], [699, 257],
  [706, 250], [720, 246], [736, 242], [746, 227]
]

def main():
    frame = Image.open('assets/raw/png/marble/frame.png').convert('RGBA')
    crop = frame.crop(RECT)
    mask = Image.new('L', (crop.width * 4, crop.height * 4), 0)
    ImageDraw.Draw(mask).polygon([((x - X0) * 4, (y - Y0) * 4) for x, y in POLY], fill=255)
    mask = mask.resize(crop.size, Image.LANCZOS)
    out = crop.copy()
    alpha = out.getchannel('A')
    out.putalpha(Image.composite(alpha, Image.new('L', crop.size, 0), mask))
    out.save('assets/raw/png/marble/star.png')
    if len(sys.argv) > 1:
        d = sys.argv[1]
        s = 6
        base = frame.crop((X0 - 20, Y0 - 20, X1 + 20, Y1 + 20)).resize(((X1 - X0 + 40) * s, (Y1 - Y0 + 40) * s), Image.LANCZOS)
        ImageDraw.Draw(base).line([((x - X0 + 20) * s, (y - Y0 + 20) * s) for x, y in POLY + POLY[:1]], fill=(255, 0, 255, 255), width=2)
        base.save(d + '/star-overlay.png')
        bg = Image.new('RGBA', out.size, (255, 0, 255, 255)); bg.alpha_composite(out)
        bg.resize((out.width * s, out.height * s), Image.NEAREST).save(d + '/star-alone.png')

if __name__ == '__main__':
    main()
