#!/usr/bin/env python3
"""TI-15 Pictures of button and icon states with their colour change and shadow drawn in, so the screens need no CSS filter.

Usage: python tools/art/stateImages.py     (the source pictures are never changed)
docs/design/marble-machine/v1/cut/push-button.png, push-button-pressed.png -> public/marble/push-ready.webp, push-pressed-ready.webp, push-disabled.webp (PUSH_MARGIN px of room for the shadow)
public/marble/frame.webp                 -> frame-shadow.webp (only its shadow, small; FRAME_MARGIN of the frame's width around it)
public/skills/<id>.webp                  -> <id>-locked.webp
Also prints the locked / disabled colours used in mystic.css and marble.css.
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / 'public'
PUSH_ART = ROOT / 'docs/design/marble-machine/v1/cut'  # sources stay out of public/: everything there ships in the app
PUSH_MARGIN = 16      # px of the 258 x 158 source; .mm-push-image in marble.css is larger by the same share
PUSH_PX = 158 / 60    # source px per CSS px at the usual size
GOLD_OUTLINE = (122, 62, 0)
FRAME_CSS_W, FRAME_SHADOW_W, FRAME_MARGIN = 306, 306, 0.08  # .mm-frame-shadow in marble.css uses the same margin


def saturate_matrix(s, brightness=1.0):
    """CSS saturate(s) then brightness(b), as an RGB matrix."""
    rows = [(.213 + .787 * s, .715 - .715 * s, .072 - .072 * s),
            (.213 - .213 * s, .715 + .285 * s, .072 - .072 * s),
            (.213 - .213 * s, .715 - .715 * s, .072 + .928 * s)]
    return [[v * brightness for v in r] for r in rows]


def tint(im, m):
    rgb = im.convert('RGB').convert('RGB', [v for r in m for v in (*r, 0)])
    rgb.putalpha(im.getchannel('A'))
    return rgb


def colour(hexa, m):
    c = [int(hexa[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{max(0, min(255, round(sum(a * b for a, b in zip(r, c))))):02X}' for r in m)


def push(source, target, down_css, dim=None):
    im = tint(Image.open(PUSH_ART / source).convert('RGBA'), saturate_matrix(1.15))
    if dim:
        im = tint(im, dim)
    size = (im.width + 2 * PUSH_MARGIN, im.height + 2 * PUSH_MARGIN)
    art, alpha = Image.new('RGBA', size, (0, 0, 0, 0)), Image.new('L', size, 0)
    art.paste(im, (PUSH_MARGIN, PUSH_MARGIN))
    alpha.paste(im.getchannel('A'), (PUSH_MARGIN, PUSH_MARGIN + round(down_css * PUSH_PX)))
    shadow = Image.new('RGBA', size, GOLD_OUTLINE + (0,))
    shadow.putalpha(alpha.filter(ImageFilter.GaussianBlur(PUSH_PX)))  # drop-shadow blur 2px = deviation 1px
    Image.alpha_composite(shadow, art).save(PUBLIC / 'marble' / target, quality=90, method=6)


def frame_shadow():
    """drop-shadow(0 6px 8px rgb(2 26 29 / 35%)) of the cabinet, one picture pixel per CSS px: a blur needs no more."""
    a = Image.open(PUBLIC / 'marble' / 'frame.webp').convert('RGBA').getchannel('A')
    w, h = FRAME_SHADOW_W, round(FRAME_SHADOW_W * a.height / a.width)
    m = round(w * FRAME_MARGIN)
    alpha = Image.new('L', (w + 2 * m, h + 2 * m), 0)
    alpha.paste(a.resize((w, h), Image.LANCZOS), (m, m + round(6 * w / FRAME_CSS_W)))
    out = Image.new('RGBA', alpha.size, (2, 26, 29, 0))
    out.putalpha(alpha.filter(ImageFilter.GaussianBlur(4 * w / FRAME_CSS_W)).point(lambda v: round(v * .35)))
    out.save(PUBLIC / 'marble' / 'frame-shadow.webp', quality=80, method=6)
    print('frame shadow', out.size)


def main():
    frame_shadow()
    disabled, locked = saturate_matrix(.45, .82), saturate_matrix(.45, .85)
    push('push-button.png', 'push-ready.webp', 3)
    push('push-button-pressed.png', 'push-pressed-ready.webp', 3)
    push('push-button.png', 'push-disabled.webp', 2, disabled)
    for name in ('slowmo', 'tailSnip', 'shield', 'mangoRain'):
        tint(Image.open(PUBLIC / 'skills' / f'{name}.webp').convert('RGBA'), locked).save(PUBLIC / 'skills' / f'{name}-locked.webp', quality=90, method=6)
    print('PUSH label disabled:', colour('#7A3E00', disabled), colour('#FFFFFF', disabled))
    for name, a, b in (('slowmo', '#165E78', '#092F42'), ('snip', '#4E1F82', '#240B42'), ('shield', '#164C8F', '#09264E'), ('rain', '#7A4300', '#3E1F00')):
        print(name, colour(a, locked), colour(b, locked))
    print('medallion border', colour('#0A3E44', locked))


if __name__ == '__main__':
    main()
