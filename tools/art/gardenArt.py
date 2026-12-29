#!/usr/bin/env python3
"""BOARD-ART-R12: masters of the garden pieces of biome 6 (hedge, storm ring, bomb, blast).

Usage: python tools/art/gardenArt.py      then: python tools/art/boardArt.py and python tools/art/shipPng.py board
Reads  assets/raw/garden/<name>.png       eight drawings on flat #FF00FF (agy image generation, 2026-12-29)
Writes assets/raw/board/<frame>.png       those eight, and eleven more that are made from them and from shipped frames, so the
                                          states of a piece share size and place: face on the cube, yellow frame with the lane arrow, target, brackets, digits
"""
import colorsys
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
from boardArt import MASTER, REPO, SRC, cut  # noqa: E402

RAW, FONT = REPO / 'assets/raw/garden', REPO / 'public/fonts/lilita-one-latin-400.woff2'
FILL = .88                                    # a sprite fills this share of its square (ui.boardArt.spriteFill)
SHARE = {'hedge_block': FILL, 'hedge_warn': FILL, 'ring_block': FILL, 'bomb_body': .84, 'blast_core': FILL}
SS = 4                                        # supersampling of the drawn parts
INK, WINE, CORAL, CORAL_LIGHT = (43, 26, 92), (94, 20, 48), (255, 122, 77), (255, 158, 112)


def load(name):
    return Image.open(SRC / f'{name}.png').convert('RGBA')


def save(im, name):
    im.resize((MASTER, MASTER), Image.LANCZOS).save(SRC / f'{name}.png', optimize=True)


def fit(name, share, middle=None):
    """The longer side of the visible part gets `share` of the square; `middle` (x, y of the part that must be centred) in shares of it."""
    im = load(name)
    im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox())
    k = MASTER * share / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    mx, my = middle or (.5, .5)
    out = Image.new('RGBA', (MASTER, MASTER))
    out.paste(im, (round(MASTER / 2 - im.width * mx), round(MASTER / 2 - im.height * my)))
    save(out, name)


def recolour(im, hue, sat=1.0, dark=None):
    """Every colour takes one hue and keeps its light; the outline (dark pixels) takes `dark`."""
    a = np.asarray(im).astype(float)
    lum = a[..., :3] @ [.299, .587, .114] / 255
    base = np.array(colorsys.hsv_to_rgb(hue / 360, sat, 1)) * 255
    light = np.clip((lum - .45) / .55, 0, 1)[..., None]
    rgb = base * (.72 + .28 * light) * (1 - light * .45) + 255 * light * .45
    if dark:
        k = np.clip((.5 - lum) / .22, 0, 1)[..., None]
        rgb = rgb * (1 - k) + np.array(dark) * k
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a[..., 3]]).astype('uint8'), 'RGBA')


def shade(im, stops, turn=0.0):
    """Keeps the drawing and its outline and gives the body the colours `stops` (place 0..1, rgb), top to bottom, or turned to the right by `turn`."""
    a = np.asarray(im).astype(float)
    ys, xs = np.mgrid[0:MASTER, 0:MASTER] / (MASTER - 1)
    t = np.clip(((ys * (1 - turn) + xs * turn) - .06) / .88, 0, 1)
    body = np.dstack([np.interp(t, [p for p, _ in stops], [c[i] for _, c in stops]) for i in range(3)])
    lum = a[..., :3] @ [.299, .587, .114] / 255
    mid = np.median(lum[(a[..., 3] > 200) & (lum > .4)])
    gloss = np.clip((lum - mid - .1) / (1 - mid - .1), 0, 1)[..., None] * .85           # the light spots of the drawing stay
    dim = np.clip(lum / mid, .8, 1.1)[..., None]
    ink = np.clip((.4 - lum) / .16, 0, 1)[..., None]
    rgb = (body * dim * (1 - gloss) + 255 * gloss) * (1 - ink) + a[..., :3] * ink
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a[..., 3]]).astype('uint8'), 'RGBA')


def lip(im, colour, height):
    """A darker front edge at the foot of a cube, like the red fence cube: it stands up and is no ice."""
    a = np.asarray(im).astype(float)
    ys, xs = np.mgrid[0:MASTER, 0:MASTER] / (MASTER - 1)
    lo, hi, r, top = .5 - FILL / 2 + .035, .5 + FILL / 2 - .035, .15, .5 + FILL / 2 - height
    edge = top - np.maximum(np.maximum(lo + r - xs, xs - hi + r), 0) ** 2 * 2.2          # its upper edge curves up at the sides
    lum = a[..., :3] @ [.299, .587, .114] / 255
    k = (np.clip((ys - edge) * MASTER / 3, 0, 1) * np.clip((lum - .3) / .15, 0, 1))[..., None]
    return Image.fromarray(np.dstack([a[..., :3] * (1 - k) + np.array(colour) * k, a[..., 3]]).astype('uint8'), 'RGBA')


def cubes():
    violet = [(0, (196, 158, 255)), (.55, (150, 104, 255)), (1, (118, 72, 236))]
    save(lip(shade(load('hedge_block'), violet), (84, 44, 186), .17), 'hedge_block')
    bubble = [(0, (255, 112, 222)), (.42, (196, 130, 255)), (.75, (70, 206, 226)), (1, (46, 214, 190))]   # Bubble Squeeze: pink to teal
    save(shade(load('ring_block'), bubble, .45), 'ring_block')
    body = load('bomb_body')
    rope = np.asarray(body).astype(int)
    keep = (rope[..., 0] > rope[..., 2] + 15) & (rope[..., 3] > 0)                        # the brown fuse keeps its colour
    for name, stops in (('bomb_body', [(0, (206, 120, 255)), (1, (150, 52, 240))]), ('bomb_hot', [(0, (255, 120, 170)), (1, (255, 38, 110))])):
        out = np.array(shade(body, stops))
        out[keep] = np.asarray(body)[keep]
        save(halo(Image.fromarray(out, 'RGBA'), 'white' if name == 'bomb_hot' else (226, 196, 255)), name)


def halo(im, colour):
    """A light rim around the dark outline: the bomb lifts off the violet floor."""
    grown = im.getchannel('A').filter(ImageFilter.MaxFilter(2 * round(MASTER * .016) + 1)).filter(ImageFilter.GaussianBlur(1.2))
    out = Image.new('RGBA', im.size, colour if isinstance(colour, str) else colour + (255,))
    out.putalpha(grown)
    out.alpha_composite(im)
    return out


def canvas():
    im = Image.new('RGBA', (MASTER * SS, MASTER * SS))
    return im, ImageDraw.Draw(im), MASTER * SS


def eyes(d, n, gap, size, pupil, y):
    for side in (-1, 1):
        x, r = n * (.5 + side * gap), n * size
        d.ellipse([x - r, n * y - r * 1.12, x + r, n * y + r * 1.12], fill='white', outline=INK, width=round(n * .016))
        px, pr = x - side * r * .18, r * pupil
        d.ellipse([px - pr, n * y - pr, px + pr, n * y + pr], fill=INK)
        d.ellipse([px - pr * .1, n * y - pr * .8, px + pr * .6, n * y - pr * .1], fill='white')


def hedge_face():
    im, d, n = canvas()
    eyes(d, n, .145, .098, .58, .48)
    pts = [(n * (.42 + .16 * i / 40), n * (.655 + .014 * math.sin(i / 40 * 3 * math.pi))) for i in range(41)]
    d.line(pts, fill=INK, width=round(n * .024), joint='curve')
    base = load('hedge_block')
    base.alpha_composite(im.resize(base.size, Image.LANCZOS))
    save(base, 'hedge_face')


def ring_warn():
    frame = recolour(load('hedge_warn'), 36, .8, (92, 46, 10))
    save(frame, 'ring_edge')                                                             # every second cell has no arrow: a calmer ring
    arrow = load('lane_warn').rotate(-90, Image.BICUBIC).resize((round(MASTER * .62),) * 2, Image.LANCZOS)  # it points right; the ring needs down
    frame.alpha_composite(arrow, ((MASTER - arrow.width) // 2,) * 2)
    save(frame, 'ring_warn')


def bomb_warn():
    im, d, n = canvas()

    def disc(r, colour):
        d.ellipse([n * (.5 - r), n * (.5 - r), n * (.5 + r), n * (.5 + r)], fill=colour)
    for r, colour in ((.44, WINE), (.42, CORAL), (.315, WINE), (.295, (0, 0, 0, 0)), (.135, WINE), (.115, CORAL)):
        disc(r, colour)
    save(im, 'bomb_warn')


def bomb_panic():
    im, d, n = canvas()
    eyes(d, n, .125, .105, .42, .47)
    d.ellipse([n * .455, n * .61, n * .545, n * .72], fill=(160, 40, 60), outline=INK, width=round(n * .018))
    save(im, 'bomb_panic')


def bomb_area():
    im, d, n = canvas()
    lo, hi, arm = n * .11, n * .89, n * .2
    d.rounded_rectangle([lo, lo, hi, hi], n * .06, fill=CORAL + (34,))                    # a breath of colour: the cross also shows in grey
    for colour, w in ((WINE, .12), (CORAL_LIGHT, .078)):
        w = n * w
        for cx, sx in ((lo, 1), (hi, -1)):
            for cy, sy in ((lo, 1), (hi, -1)):
                pts = [(cx, cy + sy * arm), (cx, cy), (cx + sx * arm, cy)]
                d.line(pts, fill=colour, width=round(w), joint='curve')
                for x, y in pts:
                    d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=colour)
    save(im, 'bomb_area')
    im, d, n = canvas()                                                                  # the last second: a closed frame, still see-through
    d.rounded_rectangle([lo, lo, hi, hi], n * .06, fill=(255, 56, 72, 88), outline=(255, 214, 196), width=round(n * .05))
    save(im, 'bomb_area_hot')


def digit(value):
    im, d, n = canvas()
    font = ImageFont.truetype(str(FONT), round(n * .92))
    d.text((n / 2, n / 2), str(value), font=font, anchor='mm', fill='white', stroke_width=round(n * .085), stroke_fill=INK)
    save(im, f'digit_{value}')


def main():
    for f in sorted(RAW.glob('*.png')):
        cut(f, f.stem)
    for name, share in SHARE.items():
        fit(name, share, (.5, .6) if name == 'bomb_body' else None)  # the ball of the bomb is the middle, not its fuse
    arm, side = load('blast_arm'), round(MASTER * FILL)  # the flame fills its cell, so the cross shows what kills
    out = Image.new('RGBA', (MASTER, MASTER))
    out.paste(arm.crop(arm.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox()).resize((side, side), Image.LANCZOS), ((MASTER - side) // 2,) * 2)
    save(out, 'blast_arm')
    fit('bomb_calm', .5)
    fit('bomb_spark', .44)
    cubes()
    hedge_face()
    ring_warn()
    bomb_warn()
    bomb_panic()
    bomb_area()
    for value in (1, 2, 3):
        digit(value)


if __name__ == '__main__':
    main()
