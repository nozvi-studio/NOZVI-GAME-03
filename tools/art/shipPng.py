#!/usr/bin/env python3
"""ASSET-R14: make the WebP copies the app ships from the lossless masters.

Usage: python tools/art/shipPng.py [--check] [<path under assets/raw/png> ...]     (needs Pillow; run from anywhere)
Reads  assets/raw/png/<path>.png   (never changed)
Writes public/<path>.webp          quality 90, alpha lossless (owner approved the art 2026-12-24)
Without paths every master is converted. A path may be a folder, e.g. skins/duck.
--check writes nothing and fails when a copy is missing or does not match its master (same Pillow version needed).
"""
import io
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
MASTERS, PUBLIC = REPO / 'assets' / 'raw' / 'png', REPO / 'public'
QUALITY, METHOD, WORKERS = 90, 6, 4  # Pillow encodes outside the GIL, so threads are enough


def encode(src):
    out = io.BytesIO()
    Image.open(src).convert('RGBA').save(out, 'WEBP', quality=QUALITY, alpha_quality=100, method=METHOD)
    return out.getvalue()


def main(args):
    check, paths = '--check' in args, [a for a in args if a != '--check']
    files = sorted(f for p in paths or ['.'] for f in ([MASTERS / p] if (MASTERS / p).is_file() else (MASTERS / p).rglob('*.png')))
    if not files:
        sys.exit('no master found')
    before = after = bad = 0
    with ThreadPoolExecutor(WORKERS) as pool:
        copies = list(pool.map(encode, files))
    for src, data in zip(files, copies):
        dst = PUBLIC / src.relative_to(MASTERS).with_suffix('.webp')
        before, after = before + src.stat().st_size, after + len(data)
        if check:
            if not dst.exists() or dst.read_bytes() != data:
                bad += 1
                print('STALE', dst.relative_to(REPO).as_posix())
        else:
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
    print(f'{len(files)} pictures, {before // 1024} KB PNG -> {after // 1024} KB WebP')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main(sys.argv[1:])
