#!/usr/bin/env python3
"""RUN-LOOK: export the in-run art from its masters in assets/raw/run-look/ (never changed).

Usage: python tools/art/runLook.py [bg] [icons] [hand]      (needs Pillow and numpy; run from anywhere; no argument = all)
bg     bg/biome<n>.png     -> public/bg/run/biome<n>.webp, 720 px wide (RUN-LOOK-R1)
icons  icons/<part>.png    -> public/skills/run/<part>.webp and <part>-off.webp, the copy for "not enough energy" (R6, R7)
                           -> public/skills/<id>.webp, one finished picture per skill for Loadout and Skills
                              (run stateImages.py afterwards for the locked copies)
hand   hand.png            -> public/ui/swipe-hand.webp (R9)
Icon and hand masters stand on flat magenta.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
RAW, PUBLIC = ROOT / 'assets/raw/run-look', ROOT / 'public'
BG_W, BG_QUALITY = 720, 86
ICON_PX = {'slowmoBody': 160, 'scissors': 160, 'shield': 160, 'mangoBig': 160, 'mangoSmall': 80}  # longest side
HAND_PX = 240
# "Asleep": the art as a teal duotone with a little of its own colour, from dark to light.
OFF_DARK, OFF_LIGHT, OFF_KEEP = np.array([8, 52, 58]), np.array([150, 190, 186]), 0.18
# One finished picture per skill: 160 px, the 36-unit icon box of the mockup scaled by CARD_SCALE. Entries: part, height, centre x, centre y.
CARD_PX, CARD_SCALE, BOX = 160, 3.4, 36
CARD = {'slowmo': [('slowmoBody', 39, 18, 18)], 'tailSnip': [('scissors', 36, 18, 18)], 'shield': [('shield', 35, 18, 18)],
        'mangoRain': [('mangoSmall', 13, 4.3, 9.4), ('mangoSmall', 13, 32.4, 13), ('mangoBig', 30, 18, 20.5)]}
CLOCK_PIVOT, CLOCK_HANDS, HAND_W, HAND_INK = (18, 20.9), [(10, 60), (8, -55)], 3.4, (38, 50, 126, 255)  # length, degrees from 12 o'clock


def save(im, target, quality):
    target.parent.mkdir(parents=True, exist_ok=True)
    im.save(target, quality=quality, method=6)
    print(f'{target.relative_to(ROOT).as_posix()}  {im.size[0]}x{im.size[1]}  {target.stat().st_size / 1024:.1f} KB')


def cut(master):
    """Removes the magenta, un-mixes it from soft edges and crops to the drawing."""
    a = np.asarray(Image.open(master).convert('RGB')).astype(float)
    key = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)]), axis=0)
    share = np.clip((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] - 12) / (min(key[0], key[2]) - key[1] - 24), 0, 1)
    share = np.where(share < .06, 0, share)
    alpha = 1 - share
    rgb = np.clip((a - share[..., None] * key) / np.maximum(alpha, .05)[..., None], 0, 255)
    alpha = np.clip((alpha - .12) / .8, 0, 1)
    ys, xs = np.where(alpha > .3)
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).round().astype('uint8'), 'RGBA')
    return im.crop((xs.min() - 2, ys.min() - 2, xs.max() + 3, ys.max() + 3))


def fit(im, box):
    out = im.copy()
    out.thumbnail((box, box), Image.LANCZOS)
    return out


def asleep(im):
    a = np.asarray(im).astype(float)
    light = (a[..., :3] @ [.3, .59, .11])[..., None] / 255
    a[..., :3] = (OFF_DARK * (1 - light) + OFF_LIGHT * light) * (1 - OFF_KEEP) + a[..., :3] * OFF_KEEP
    return Image.fromarray(a.round().clip(0, 255).astype('uint8'), 'RGBA')


def card(skill, art):
    over = 4  # drawn larger, then reduced: smooth clock hands
    s, side = CARD_SCALE * over, CARD_PX * over
    at = lambda v: side / 2 + (v - BOX / 2) * s
    out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    for part, h, cx, cy in CARD[skill]:
        im = art[part]
        im = im.resize((round(im.width * h * s / im.height), round(h * s)), Image.LANCZOS)
        out.alpha_composite(im, (round(at(cx) - im.width / 2), round(at(cy) - im.height / 2)))
    if skill == 'slowmo':
        d, (px, py), r = ImageDraw.Draw(out), CLOCK_PIVOT, HAND_W * s / 2
        for length, deg in CLOCK_HANDS:
            tip = (at(px + length * math.sin(math.radians(deg))), at(py - length * math.cos(math.radians(deg))))
            d.line([(at(px), at(py)), tip], fill=HAND_INK, width=round(2 * r))
            for x, y in ((at(px), at(py)), tip):
                d.ellipse((x - r, y - r, x + r, y + r), fill=HAND_INK)
    return out.resize((CARD_PX, CARD_PX), Image.LANCZOS)


def bg():
    for master in sorted((RAW / 'bg').glob('biome*.png')):
        im = Image.open(master).convert('RGB')
        save(im.resize((BG_W, round(im.height * BG_W / im.width)), Image.LANCZOS), PUBLIC / f'bg/run/{master.stem}.webp', BG_QUALITY)


def icons():
    art = {part: cut(RAW / f'icons/{part}.png') for part in ICON_PX}
    for part, box in ICON_PX.items():
        im = fit(art[part], box)
        save(im, PUBLIC / f'skills/run/{part}.webp', 90)
        save(asleep(im), PUBLIC / f'skills/run/{part}-off.webp', 88)
    for skill in CARD:
        save(card(skill, art), PUBLIC / f'skills/{skill}.webp', 90)


def hand():
    save(fit(cut(RAW / 'hand.png'), HAND_PX), PUBLIC / 'ui/swipe-hand.webp', 90)


JOBS = {'bg': bg, 'icons': icons, 'hand': hand}

if __name__ == '__main__':
    for name in sys.argv[1:] or JOBS:
        JOBS[name]()
