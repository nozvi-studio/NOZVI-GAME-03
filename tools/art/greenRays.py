#!/usr/bin/env python3
"""ECO-R22 the rays behind a green egg: the blue fan with its hue turned to green, as in the approved mockup.

Usage: python tools/art/greenRays.py, then python tools/art/shipPng.py marble/rays-green.png     (needs Pillow; run from anywhere)
assets/raw/marble/rays-blue.png -> assets/raw/png/marble/rays-green.png (same shape and alpha)
"""
from pathlib import Path

from PIL import Image

RAW = Path(__file__).resolve().parents[2] / 'assets' / 'raw'
MARBLE = RAW / 'png' / 'marble'
HUE_TURN = -90 * 256 // 360  # Pillow counts a full turn as 256
SATURATION = 1.3


def main():
    blue = Image.open(RAW / 'marble' / 'rays-blue.png').convert('RGBA')
    h, s, v = blue.convert('RGB').convert('HSV').split()
    green = Image.merge('HSV', (h.point(lambda x: (x + HUE_TURN) % 256), s.point(lambda x: min(255, round(x * SATURATION))), v)).convert('RGB')
    green.putalpha(blue.getchannel('A'))
    green.save(MARBLE / 'rays-green.png', optimize=True)


if __name__ == '__main__':
    main()
