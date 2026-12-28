#!/usr/bin/env python3
"""BOARD-ART-R12, R14: the layers of the two patrol monsters and the dots of their route, as masters of the board atlas.

Usage: python tools/art/patrolLayers.py        then: python tools/art/boardArt.py, python tools/art/shipPng.py board
Reads  assets/raw/patrol/layers.png            six layers on #FF00FF (agy, 2026-12-28)
Writes assets/raw/board/{jelly_*,pot_*,route_*}.png
The layers of a monster share one square, so they fit when they lie on each other; only pot_lid is centred, because it turns.
Lengths are in units: a layer has 0.56 units per pixel of the drawing; the feet stand 0.48 cells below the middle of the cell.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw

REPO = Path(__file__).resolve().parents[2]
SRC, OUT = REPO / 'assets/raw/patrol/layers.png', REPO / 'assets/raw/board'
MASTER, FILL, UNIT, FEET = 384, .88, .56, .48
NAMES = ('body', 'pupil', 'blink', 'pot', 'eyes', 'lid')
JELLY, POT = 206, 222  # units per cell
SKIN, LASH = '#bfe0d1', '#2c5a54'
DARK = '#35130f'
DOT, DOT_EDGE = '#ffe95c', '#5a3a10'


def layers():
    """Magenta key with the background colour taken back out of soft edges, then one crop per layer."""
    a = np.asarray(Image.open(SRC).convert('RGB')).astype(float)
    bg = np.median(a[:8].reshape(-1, 3), 0)
    key = np.clip((np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) / (min(bg[0], bg[2]) - bg[1]), 0, 1)
    alpha, k = np.clip((1 - key - .12) / .76, 0, 1), np.clip(key, 0, .97)[..., None]
    im = Image.fromarray(np.dstack([np.clip((a - k * bg) / (1 - k), 0, 255), alpha * 255]).astype('uint8'), 'RGBA')
    w, h, out = im.width // 3, im.height // 2, {}
    for i, name in enumerate(NAMES):
        cell = im.crop((i % 3 * w, i // 3 * h, i % 3 * w + w, i // 3 * h + h))
        out[name] = cell.crop(cell.getchannel('A').point(lambda v: 255 * (v > 60)).getbbox())
    return out


def place(canvas, part, cell, x, y, scale=1.0, squash=1.0):
    """The middle of `part` goes to (x, y) units from the feet."""
    k = MASTER * FILL / cell
    p = part.resize((round(part.width * UNIT * scale * k), round(part.height * UNIT * scale * squash * k)), Image.LANCZOS)
    layer = Image.new('RGBA', canvas.size)
    layer.paste(p, (round(MASTER / 2 + x * k - p.width / 2), round(MASTER / 2 + (y + FEET * cell) * k - p.height / 2)))
    canvas.alpha_composite(layer)
    return canvas


def new():
    return Image.new('RGBA', (MASTER, MASTER))


def drawn(paint, cell):
    """Shapes drawn four times as large, then scaled down."""
    big = Image.new('RGBA', (MASTER * 4, MASTER * 4))
    k = big.width * FILL / cell
    paint(big, lambda x, y: (big.width / 2 + x * k, big.width / 2 + (y + FEET * cell) * k), k)
    return big.resize((MASTER, MASTER), Image.LANCZOS)


def curve(a, b, c, n=40):
    return [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(a, b, c)) for t in (i / n for i in range(n + 1))]


def slanted_lid(big, at, k):
    """The heavy lid makes the jelly look sly instead of friendly."""
    line = curve((-17, -97), (24, -108), (62, -120))
    eye, above = Image.new('L', big.size), Image.new('L', big.size)
    ImageDraw.Draw(eye).ellipse((*at(23.5 - 35, -89.5 - 35), *at(23.5 + 35, -89.5 + 35)), fill=255)
    ImageDraw.Draw(above).polygon([at(-20, -140), *(at(*p) for p in line), at(68, -140)], fill=255)
    big.paste(Image.new('RGBA', big.size, SKIN), (0, 0), ImageChops.multiply(eye, above))
    draw, r = ImageDraw.Draw(big), 4.5 * k
    for x, y in (at(*p) for p in curve((-17, -97), (24, -108), (62, -120), 400)):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=LASH)


def dark_inside(big, at, _k):
    ImageDraw.Draw(big).ellipse((*at(-76, -149), *at(76, -89)), fill=DARK)


def dot(rings):
    big = Image.new('RGBA', (MASTER * 4, MASTER * 4))
    draw, c, full = ImageDraw.Draw(big), big.width / 2, big.width * FILL / 2
    for share, colour in rings:
        draw.ellipse((c - full * share, c - full * share, c + full * share, c + full * share), fill=colour)
    return big.resize((MASTER, MASTER), Image.LANCZOS)


def main():
    p = layers()
    eyes = place(drawn(dark_inside, POT), p['eyes'], POT, 0, -119, .88)  # the dark goes away with the eyes when the lid is shut
    lid = new()
    k = MASTER * FILL / POT * UNIT
    flat = p['lid'].resize((round(p['lid'].width * k), round(p['lid'].height * k * .86)), Image.LANCZOS)
    lid.paste(flat, ((MASTER - flat.width) // 2, (MASTER - flat.height) // 2))
    frames = {
        'jelly_body': place(new(), p['body'], JELLY, 0, -81.5), 'jelly_blink': place(new(), p['blink'], JELLY, 0, -81.5),
        'jelly_pupil': place(new(), p['pupil'], JELLY, 23.5, -87, .66), 'jelly_lid': drawn(slanted_lid, JELLY),
        'pot_body': place(new(), p['pot'], POT, 0, -69, squash=.86), 'pot_eyes': eyes, 'pot_lid': lid,
        'route_rest': dot([(1, DOT_EDGE), (.72, DOT)]), 'route_warn': dot([(1, DOT_EDGE), (.88, DOT), (.62, DOT_EDGE), (.44, DOT)]),
    }
    for name, im in frames.items():
        im.save(OUT / f'{name}.png', optimize=True)
    print(f'{len(frames)} masters written')


if __name__ == '__main__':
    main()
