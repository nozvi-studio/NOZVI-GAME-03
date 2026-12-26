# LOGO-R1 derive the light Home / Loading logo from the owner-approved source (the source stays byte-exact).
# Usage: python tools/art/logoImage.py assets/raw/logo/Logo.png public/ui/logo/logo.webp
import sys
from PIL import Image

LOGO_WEBP_W = 720  # px wide; height follows the source ratio (2:1)
WEBP_QUALITY = 90
WEBP_METHOD = 6


def main(src: str, dst: str) -> None:
    img = Image.open(src).convert('RGBA')
    h = round(img.height * LOGO_WEBP_W / img.width)
    img.resize((LOGO_WEBP_W, h), Image.LANCZOS).save(dst, 'WEBP', quality=WEBP_QUALITY, method=WEBP_METHOD)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
