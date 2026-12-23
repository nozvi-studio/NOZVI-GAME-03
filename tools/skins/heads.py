#!/usr/bin/env python3
"""HEAD-R2 HEAD-R3: ready-made head pictures of every skin, so the screens need no CSS filter.

Usage: python tools/skins/heads.py [--check]
Reads  public/skins/<id>/portrait.webp (never changed)
Writes public/skins/<id>/thumb.webp          the tray tile, every head the same visual size
       public/skins/<id>/thumb-locked.webp   the same as a dark shape with a soft rim
       public/skins/<id>/silhouette.webp     the locked preview, portrait framing with a margin for the glow
       src/game/art/skinHeads.json           where the head sits inside its portrait (fractions)
--check writes nothing and fails when a file is missing or the JSON is stale.
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageFilter

REPO = Path(__file__).resolve().parents[2]
SKINS = REPO / 'public' / 'skins'
TABLE = REPO / 'src' / 'game' / 'art' / 'skinHeads.json'
ALPHA_MIN = 24
THUMB_PX, THUMB_CSS = 156, 52     # 3x the tray tile picture (--tile-img)
THUMB_SIZE, THUMB_MAX = 0.80, 0.98  # sqrt(w * h) and the longest side, of the tile
SIL_PX, SIL_MARGIN, SIL_CSS = 480, 1.25, 330  # SIL_MARGIN = SILHOUETTE_MARGIN in src/game/art/headFit.ts


def head_box(im):
    return im.getchannel('A').point(lambda v: 255 if v > ALPHA_MIN else 0).getbbox()


def locked_colour():
    """The colour the old CSS chain gave a locked tile: brightness(0) invert(.2) sepia(1) hue-rotate(125deg) saturate(1.3)."""
    def mul(m, c):
        return [max(0.0, min(1.0, sum(a * b for a, b in zip(r, c)))) for r in m]
    c = mul([[.393, .769, .189], [.349, .686, .168], [.272, .534, .131]], [0.2] * 3)
    a = math.radians(125)
    s, k = math.sin(a), math.cos(a)
    c = mul([[.213 + k * .787 - s * .213, .715 - k * .715 - s * .715, .072 - k * .072 + s * .928],
             [.213 - k * .213 + s * .143, .715 + k * .285 + s * .140, .072 - k * .072 - s * .283],
             [.213 - k * .213 - s * .787, .715 - k * .715 + s * .715, .072 + k * .928 + s * .072]], c)
    t = 1.3
    c = mul([[.213 + .787 * t, .715 - .715 * t, .072 - .072 * t],
             [.213 - .213 * t, .715 + .285 * t, .072 - .072 * t],
             [.213 - .213 * t, .715 - .715 * t, .072 + .928 * t]], c)
    return tuple(round(v * 255) for v in c)


def flat(im, colour, opacity=1.0):
    out = Image.new('RGBA', im.size, colour + (0,))
    out.putalpha(im.getchannel('A').point(lambda v: round(v * opacity)))
    return out


def glow(im, colour, opacity, blur_px):
    """One CSS drop-shadow(0 0 <blur>) behind the picture: its Gaussian deviation is half the blur."""
    g = Image.new('RGBA', im.size, colour + (0,))
    g.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(blur_px / 2)).point(lambda v: round(v * opacity)))
    return Image.alpha_composite(g, im)


def thumb(im, box):
    w, h = box[2] - box[0], box[3] - box[1]
    k = min(THUMB_SIZE / math.sqrt(w * h), THUMB_MAX / w, THUMB_MAX / h) * THUMB_PX
    head = im.crop(box).resize((round(w * k), round(h * k)), Image.LANCZOS)
    out = Image.new('RGBA', (THUMB_PX, THUMB_PX), (0, 0, 0, 0))
    out.paste(head, ((THUMB_PX - head.width) // 2, (THUMB_PX - head.height) // 2))
    return out


def silhouette(im):
    inner = round(SIL_PX / SIL_MARGIN)
    out = Image.new('RGBA', (SIL_PX, SIL_PX), (0, 0, 0, 0))
    out.paste(im.resize((inner, inner), Image.LANCZOS), ((SIL_PX - inner) // 2,) * 2)
    px = SIL_PX / SIL_CSS
    return glow(glow(flat(out, (0, 0, 0), 0.9), (150, 240, 230), 0.75, 2 * px), (120, 236, 228), 0.45, 12 * px)


def main():
    check = '--check' in sys.argv[1:]
    boxes, bad = {}, []
    for folder in sorted(p for p in SKINS.iterdir() if p.is_dir()):
        im = Image.open(folder / 'portrait.webp').convert('RGBA')
        box = head_box(im)
        boxes[folder.name] = [round(v / n, 4) for v, n in zip(box, im.size * 2)]
        if check:
            bad += [f'{folder.name}/{n}' for n in ('thumb.webp', 'thumb-locked.webp', 'silhouette.webp') if not (folder / n).exists()]
            continue
        t = thumb(im, box)
        t.save(folder / 'thumb.webp', quality=88, method=6)
        px = THUMB_PX / THUMB_CSS
        glow(flat(t, locked_colour()), (150, 240, 230), 0.55, px).save(folder / 'thumb-locked.webp', quality=88, method=6)
        silhouette(im).save(folder / 'silhouette.webp', quality=88, method=6)
    text = '{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in boxes.items()) + '\n}\n'
    if check:
        if not TABLE.exists() or TABLE.read_text(encoding='utf-8') != text:
            bad.append(TABLE.name)
        print('STALE ' + ', '.join(bad) if bad else 'OK')
        sys.exit(1 if bad else 0)
    TABLE.write_text(text, encoding='utf-8', newline='\n')
    print(f'{len(boxes)} skins, locked colour {locked_colour()}')


if __name__ == '__main__':
    main()
