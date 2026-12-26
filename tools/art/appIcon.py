# ICON-R1..R3 export the approved app icon (assets/raw/icons/app/icon-master.png, 1024 px) to Android, Google Play and the web page.
# Usage (repo root): python tools/art/appIcon.py [preview.png]
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

RAW, RES, WEB = Path("assets/raw/icons/app"), Path("android/app/src/main/res"), Path("public/icon")
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
LAYER_DP, VISIBLE_DP = 108, 72  # Android adaptive icon: layer size, and the part a launcher shows at rest
ART_DP = 66                     # the picture fills Android's safe zone, so no launcher mask cuts a face
FEATHER = 20                    # master px over which the picture fades into the plain teal around it
LEGACY_CORNER = 0.2             # corner radius of the square icon before Android 8, share of its width

master = Image.open(RAW / "icon-master.png").convert("RGB")
N = master.width


def mask(n, shape):
    """Anti-aliased alpha mask, n px wide."""
    m = Image.new("L", (n * 4, n * 4), 0)
    d, box = ImageDraw.Draw(m), (0, 0, n * 4 - 1, n * 4 - 1)
    d.ellipse(box, fill=255) if shape == "round" else d.rounded_rectangle(box, n * 4 * LEGACY_CORNER, fill=255)
    return m.resize((n, n), Image.LANCZOS)


def edge_colour():
    """Median colour of the picture's border: the teal that surrounds it on Android."""
    px = [master.getpixel(p) for i in range(N) for p in ((i, 0), (i, N - 1), (0, i), (N - 1, i))]
    return tuple(sorted(c[k] for c in px)[len(px) // 2] for k in range(3))


def adaptive_layer(teal):
    side = round(N * LAYER_DP / ART_DP)
    layer, fade = Image.new("RGB", (side, side), teal), Image.new("L", (N, N), 0)
    fade.paste(255, (FEATHER, FEATHER, N - FEATHER, N - FEATHER))
    at = (side - N) // 2
    layer.paste(master, (at, at), fade.filter(ImageFilter.GaussianBlur(FEATHER / 2)))
    return layer


def save(im, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, **({"quality": 90, "method": 6} if path.suffix == ".webp" else {"optimize": True}))
    print(path.as_posix(), im.size, path.stat().st_size)


teal = edge_colour()
layer = adaptive_layer(teal)
for name, k in DENSITIES.items():
    n = round(48 * k)
    for file, shape in (("ic_launcher", "square"), ("ic_launcher_round", "round")):
        im = master.resize((n, n), Image.LANCZOS)
        im.putalpha(mask(n, shape))
        save(im, RES / f"mipmap-{name}/{file}.png")
    f = round(LAYER_DP * k)
    save(layer.resize((f, f), Image.LANCZOS), RES / f"mipmap-{name}/ic_launcher_foreground.png")
xml = RES / "values/ic_launcher_background.xml"
xml.write_text(re.sub(r"#[0-9A-Fa-f]{6}", "#%02X%02X%02X" % teal, xml.read_text("utf8")), "utf8", newline="\n")
save(master.resize((512, 512), Image.LANCZOS), RAW / "play-store-512.png")
save(master.resize((192, 192), Image.LANCZOS), WEB / "icon-192.webp")  # public/ ships WebP only (ASSET-R14)

if len(sys.argv) > 1:  # what a launcher shows: round and square mask, then real home-screen sizes
    c, half = layer.width // 2, round(layer.width * VISIBLE_DP / LAYER_DP / 2)
    shown = layer.crop((c - half, c - half, c + half, c + half))
    sheet, x = Image.new("RGB", (1330, 430), "#eeeeee"), 15
    for n, shape in ((400, "round"), (400, "square"), (192, "round"), (144, "round"), (96, "round")):
        sheet.paste(shown.resize((n, n), Image.LANCZOS), (x, 15), mask(n, shape))
        x += n + 12
    sheet.save(sys.argv[1])
