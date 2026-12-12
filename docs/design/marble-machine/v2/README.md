# Marble Machine Art Options (v2)

All sprites are RGBA PNGs with transparent backgrounds (corners alpha `0`), centered subjects, no external drop shadows, and no edge clipping. Each mystery egg option's four frames (`whole`, `cracked`, `top`, `bottom`) share identical canvas size (`512x640`) and egg coordinates for seamless stacking and split animations.

## Mystery Eggs (`512x640` RGBA)

- **Option A — Royal Star Capsule Egg**: Glossy golden-mango upper shell and purple/cream lower shell with a cream band and raised 5-point gold star emblem matching the cabinet capsule.
  - `egg-A-whole.png` (`512x640`) — Whole intact egg.
  - `egg-A-cracked.png` (`512x640`) — Zigzag crack across the upper midsection with warm golden light and sparkles leaking out.
  - `egg-A-top.png` (`512x640`) — Upper cracked shell half aligned to `egg-A-whole.png`.
  - `egg-A-bottom.png` (`512x640`) — Lower cracked shell half with hollow 3D inner rim, aligned to `egg-A-whole.png`.

- **Option B — Pastel Speckled Dino Egg**: Creamy-ivory and mint-aqua cartoon egg speckled with glossy coral-orange, sunny-yellow, and sky-blue spots.
  - `egg-B-whole.png` (`512x640`) — Whole intact egg.
  - `egg-B-cracked.png` (`512x640`) — Midline zigzag crack with golden light and sparkles leaking out.
  - `egg-B-top.png` (`512x640`) — Upper cracked shell half aligned to `egg-B-whole.png`.
  - `egg-B-bottom.png` (`512x640`) — Lower cracked shell half with hollow 3D inner rim, aligned to `egg-B-whole.png`.

- **Option C — Glossy Rainbow Jewel Egg**: Iridescent pastel-rainbow egg trimmed with golden filigree, faceted diamond inlays, and a central ruby-pink heart gem.
  - `egg-C-whole.png` (`512x640`) — Whole intact egg.
  - `egg-C-cracked.png` (`512x640`) — Zigzag crack above the heart centerpiece with golden light and sparkles leaking out.
  - `egg-C-top.png` (`512x640`) — Upper cracked shell half aligned to `egg-C-whole.png`.
  - `egg-C-bottom.png` (`512x640`) — Lower cracked shell half with hollow 3D inner rim, aligned to `egg-C-whole.png`.

## Reward Halo Rings (`512x512` RGBA, transparent center, rotationally symmetric)

- `halo-A.png` (`512x512`) — **Golden Sunburst Rays**: 12-fold symmetric alternating long and short warm golden-cream light beams radiating from a luminous ring.
- `halo-B.png` (`512x512`) — **Starlight Sparkle Ring**: 8-fold symmetric ring of chunky 4-point cartoon sparkles, glossy gold orbs, and outer sky-blue stars on a soft gold-cyan aura.
- `halo-C.png` (`512x512`) — **Prismatic Crown Ring**: 12-fold symmetric scalloped iridescent glow petals with radial highlights and orbiting gold mini-stars and pearl dots.

## Curved Metal Rail Obstacles (`360x120` RGBA, horizontal ~70° downward-opening arc)

- `rail-A.png` (`360x120`) — **Chrome & Gold Cap Rail**: Smooth curved chrome bar with thick steel-navy outline and glossy golden-yellow rounded end caps.
- `rail-B.png` (`360x120`) — **Beveled Chrome & Blue Cap Rail**: Curved beveled chrome rail with golden collar rings and glossy sky-blue riveted end caps matching the cabinet panels.

## Mystery Egg Reveal VFX & 3-Stage Cracks (`egg-A3` Pack)

All reveal sprites match the owner-approved `egg-A2-*` style (RGBA, transparent background, corners alpha `0`, zero edge clipping). All three crack stages stack pixel-perfect over `egg-A2-whole.png` (`512x640`) and follow the exact zigzag break line of `egg-A2-top.png` / `egg-A2-bottom.png`.

- `egg-A3-crack1.png` (`512x640`) — Tap 1: short thin hairline crack on the gold dome with a faint warm inner glow.
- `egg-A3-crack2.png` (`512x640`) — Tap 2: full zigzag crack across the gold top with brighter leaking golden light, 3 small 4-point sparkles, and warm light motes.
- `egg-A3-crack3.png` (`512x640`) — Tap 3: spiderwebbing cracks around the break line, 5 lifting glossy shell chips, and strong golden-white light rays bursting out.
- `boom-burst.png` (`512x512`) — Cartoon explosion flash with pure white core, golden starburst rays, chunky 4-point sparkles, and 5-point star confetti.
- `twinkle-1.png` (`128x128`) — Halo sparkle variant 1: thin, elongated 4-point gold-white cartoon sparkle with soft glow.
- `twinkle-2.png` (`128x128`) — Halo sparkle variant 2: plump, round, soft-tipped 4-point gold-white cartoon sparkle with soft glow.
- `egg-A3-sheet.png` (`2548x612`) — Dark-background contact sheet previewing `egg-A2-whole`, `crack1–3`, `boom-burst`, and `twinkle-1/2`.
