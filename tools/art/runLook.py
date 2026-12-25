#!/usr/bin/env python3
"""RUN-LOOK: export the in-run art from its masters.

Usage: python tools/art/runLook.py [bg]      (needs Pillow; run from anywhere; no argument = all)
bg     assets/raw/run-look/bg/biome<n>.png -> public/bg/run/biome<n>.webp, 720 px wide (RUN-LOOK-R1)
The masters are never changed.
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAW, PUBLIC = ROOT / 'assets/raw/run-look', ROOT / 'public'
BG_W, BG_QUALITY = 720, 86


def report(path):
    print(f'{path.relative_to(ROOT).as_posix()}  {path.stat().st_size / 1024:.1f} KB')


def bg():
    out = PUBLIC / 'bg/run'
    out.mkdir(parents=True, exist_ok=True)
    for master in sorted((RAW / 'bg').glob('biome*.png')):
        im = Image.open(master).convert('RGB')
        target = out / f'{master.stem}.webp'
        im.resize((BG_W, round(im.height * BG_W / im.width)), Image.LANCZOS).save(target, quality=BG_QUALITY, method=6)
        report(target)


JOBS = {'bg': bg}

if __name__ == '__main__':
    for name in sys.argv[1:] or JOBS:
        JOBS[name]()
