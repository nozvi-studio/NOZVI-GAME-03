#!/usr/bin/env python3
"""ECO-R22 what flies when an egg breaks, once per colour of the egg, and the rays of a hit that promise no colour (ECO-R21).

Usage: python tools/art/eggBreak.py, then python tools/art/shipPng.py marble     (needs Pillow; run from anywhere)
assets/raw/marble/break/{chip-1..4,confetti-1,confetti-2,star}.png -> assets/raw/png/marble/<name>-{common,rare,epic}.. .png
assets/raw/marble/rays-blue.png -> assets/raw/png/marble/rays-white.png
assets/raw/marble/break/shockwave.png -> assets/raw/png/marble/shockwave.png (the ring of every egg and of a hit: no colour)
Every picture keeps its shape, outline and highlights: only hue and saturation change, and near-white parts stay white.
"""
from pathlib import Path

from PIL import Image

RAW = Path(__file__).resolve().parents[2] / 'assets' / 'raw'
SOURCE, MARBLE = RAW / 'marble', RAW / 'png' / 'marble'
# hue in degrees, saturation factor, brightness factor
TONES = {'common': (96, 1.0, .92), 'rare': (274, .85, .98), 'epic': (43, 1.0, 1.0)}
CONFETTI_LIGHT = .55  # the second confetti is a paler shade of the same colour
RING_BRIGHTER = 1.1
WHITE_BELOW = 60  # saturation of shell and highlights, 0..255
NAMES = {'chip-1': 1, 'chip-2': 1, 'chip-3': 1, 'chip-4': 1, 'confetti-1': 1, 'confetti-2': CONFETTI_LIGHT, 'star': 1}


def recolour(src, hue, saturation, value):
    h, s, v = src.convert('RGB').convert('HSV').split()
    turned = Image.merge('HSV', (
        h.point(lambda _: round(hue * 256 / 360) % 256),
        s.point(lambda x: x if x < WHITE_BELOW else min(255, round(x * saturation))),
        v.point(lambda x: min(255, round(x * value))),
    )).convert('RGB')
    turned.putalpha(src.getchannel('A'))
    return turned


def main():
    for name, strength in NAMES.items():
        src = Image.open(SOURCE / 'break' / f'{name}.png').convert('RGBA')
        kind, _, number = name.partition('-')
        for tier, (hue, saturation, value) in TONES.items():
            file = '-'.join(part for part in (kind, tier, number) if part)
            recolour(src, hue, saturation * strength, value).save(MARBLE / f'{file}.png', optimize=True)
    blue = Image.open(SOURCE / 'rays-blue.png').convert('RGBA')
    white = Image.new('RGBA', blue.size, (255, 255, 255, 0))
    white.putalpha(blue.getchannel('A'))
    white.save(MARBLE / 'rays-white.png', optimize=True)
    ring = Image.open(SOURCE / 'break' / 'shockwave.png').convert('RGBA')
    pale = ring.convert('RGB').convert('HSV').getchannel('V').point(lambda x: min(255, round(x * RING_BRIGHTER)))
    Image.merge('RGBA', (pale, pale, pale, ring.getchannel('A'))).save(MARBLE / 'shockwave.png', optimize=True)


if __name__ == '__main__':
    main()
