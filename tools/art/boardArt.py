#!/usr/bin/env python3
"""BOARD-ART-R10, R12: pack the pictures of the board pieces into one atlas.

Usage: python tools/art/boardArt.py [--check]          then: python tools/art/shipPng.py board
       python tools/art/boardArt.py --cut <magenta.png> <frame>   cut a drawing on #FF00FF into a master first
Reads  assets/raw/board/<frame>.png     square masters; a sprite fills about 88 % of its square, 96 px = one cell in the atlas
Writes assets/raw/png/board/board.png and public/board/board.json
--check writes nothing; it fails when the files are stale or a frame is hard to see on a floor it stands on (BOARD-ART-R8).
"""
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
SRC, ATLAS, TABLE = REPO / 'assets/raw/board', REPO / 'assets/raw/png/board/board.png', REPO / 'public/board/board.json'
CELL, PAD, COLUMNS, MASTER = 96, 2, 8, 384
# Biomes a frame stands in. Frames that lie on another sprite (face) or only add motion (trail) are not listed.
BIOMES = {'spike_flat': (4, 6), 'spike_warn': (4, 6), 'spike_up': (4, 6), 'gate_open': (4, 5), 'gate_warn': (4, 5), 'gate_closed': (4, 5),
          'coconut_shell': (4,), 'lane_warn': (4,), 'lane_rest': (4,),
          'ice_a': (3, 6), 'ice_b': (3, 6), 'ice_warn': (3, 6),
          'jelly_body': (5, 6), 'jelly_blink': (5, 6), 'pot_body': (5,), 'pot_lid': (5,), 'route_warn': (5, 6), 'route_rest': (5, 6),
          'hedge_warn': (6,), 'hedge_block': (6,), 'hedge_face': (6,), 'ring_warn': (6,), 'ring_edge': (6,), 'ring_block': (6,),
          'bomb_warn': (6,), 'bomb_body': (6,), 'bomb_hot': (6,), 'bomb_area': (6,), 'bomb_area_hot': (6,), 'blast_core': (6,), 'blast_arm': (6,),
          'snip_wall': (1, 2, 3, 4, 5, 6)}
NOT_ON_FLOOR = {'coconut_face', 'coconut_blink', 'coconut_trail', 'ice_arrow',  # the arrow lies on ice or on any floor ahead of it
                'jelly_pupil', 'jelly_lid', 'pot_eyes',
                'bomb_calm', 'bomb_panic', 'bomb_spark', 'digit_1', 'digit_2', 'digit_3'}  # on the bomb
MIN_CONTRAST, MIN_SHARE = 3.0, 0.25  # at least a quarter of the sprite stands out 3:1 from both floor colours


def cut(src, frame):
    """Magenta key with the background colour taken back out of soft edges. The square is kept, so the states of a piece stay aligned."""
    a = np.asarray(Image.open(src).convert('RGB')).astype(float)
    bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)]), 0)
    key = np.clip((np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) / (min(bg[0], bg[2]) - bg[1]), 0, 1)
    alpha, k = np.clip((1 - key - .12) / .76, 0, 1), np.clip(key, 0, .97)[..., None]
    im = Image.fromarray(np.dstack([np.clip((a - k * bg) / (1 - k), 0, 255), alpha * 255]).astype('uint8'), 'RGBA')
    side = max(im.size)
    square = Image.new('RGBA', (side, side))
    square.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    SRC.mkdir(parents=True, exist_ok=True)
    square.resize((MASTER, MASTER), Image.LANCZOS).save(SRC / f'{frame}.png', optimize=True)


def luminance(rgb):
    c = np.asarray(rgb, float) / 255
    return np.where(c <= .03928, c / 12.92, ((c + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]


def floors():
    block = re.search(r'd4run: \{.*?\n    cells: \[(.*?)\n    \]', (REPO / 'src/game/uiTokens.ts').read_text(encoding='utf-8'), re.S).group(1)
    pairs = re.findall(r"'#(\w{6})', '#(\w{6})'", block)
    assert len(pairs) == 6, 'uiTokens.ts: expected the floor colours of six biomes'
    return [[tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in pair] for pair in pairs]


def hard_to_see(images):
    bad, all_floors = [], floors()
    for name, im in images.items():
        if name in NOT_ON_FLOOR:
            continue
        a = np.asarray(im)
        lum = luminance(a[a[..., 3] > 200][:, :3])
        for biome in BIOMES[name]:  # a new frame must say where it stands
            f = luminance(all_floors[biome - 1])[:, None]
            share = ((np.maximum(lum, f) + .05) / (np.minimum(lum, f) + .05) >= MIN_CONTRAST).all(0).mean()
            if share < MIN_SHARE:
                bad.append(f'{name} on biome {biome}: only {share:.0%} stands out')
    return bad


def main(args):
    if args[:1] == ['--cut']:
        return cut(args[1], args[2])
    check, step = '--check' in args, CELL + PAD
    images = {f.stem: Image.open(f).convert('RGBA').resize((CELL, CELL), Image.LANCZOS) for f in sorted(SRC.glob('*.png'))}
    if not images:
        sys.exit('no master found')
    atlas = Image.new('RGBA', (COLUMNS * step, -(-len(images) // COLUMNS) * step))
    table = {}
    for i, (name, im) in enumerate(images.items()):
        x, y = i % COLUMNS * step + PAD // 2, i // COLUMNS * step + PAD // 2
        atlas.paste(im, (x, y))
        table[name] = {'x': x, 'y': y, 'w': CELL, 'h': CELL}
    out = io.BytesIO()
    atlas.save(out, 'PNG', optimize=True)
    text = json.dumps(table, separators=(',', ':')) + '\n'
    bad = hard_to_see(images)
    if check:
        same = ATLAS.exists() and np.array_equal(np.asarray(Image.open(ATLAS).convert('RGBA')), np.asarray(atlas))
        if not same or not TABLE.exists() or TABLE.read_text(encoding='utf-8') != text:
            bad.append('the atlas is stale: run tools/art/boardArt.py')
    else:
        for f in (ATLAS, TABLE):
            f.parent.mkdir(parents=True, exist_ok=True)
        ATLAS.write_bytes(out.getvalue())
        TABLE.write_text(text, encoding='utf-8', newline='\n')
    print(f'{len(images)} frames, atlas {atlas.width} x {atlas.height}')
    for b in bad:
        print('BAD', b)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main(sys.argv[1:])
