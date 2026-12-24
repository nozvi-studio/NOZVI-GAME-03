# tools/skins

`npm run skins:import -- <id> [--from <labDir>] [--check] [--rig-only] [--as <id>]` (SKA-W1-R6, SKA-W1-R16)

Copies one skin package from the animation lab (default `../rigby-animal-kit/animation-lab`) into `public/skins/<id>/`:

| Lab file | Repo file |
|---|---|
| `public/rigs/<id>/<id>.{json,atlas}` | `<id>.{json,atlas}` (the atlas page line becomes `<id>.webp`) |
| `public/rigs/<id>/<id>.png` | `assets/raw/png/skins/<id>/<id>.png`, the lossless master (ASSET-R14) |
| `public/skins/<id>.webp` | `portrait.webp` |
| `public/rigs/<id>/<id>-head-{idle,eat,dead}.webp` (fallback `qa/ska/rigs/<id>/stills/{idle,eat,dead}.webp`) | `still-{idle,eat,dead}.webp` |

- A missing lab file prints `MISSING`; the rest is still copied. No image conversion happens here: run `python tools/art/shipPng.py skins/<id>` afterwards to make the `<id>.webp` the app ships.
- `--check` copies nothing and prints `SYNCED` / `CHANGED` / `MISSING` per file against the repo copy.
- `--rig-only` copies only the three rig files.
- `--as <id>` imports a lab rig under another id (renames the three files, rewrites the atlas page line); e.g. `ginger_v2 --as ginger --rig-only`.
- Each file prints its sha256; a real import also prints a `skins.list` entry skeleton with the clip lengths from the rig JSON.
- It never writes to the lab, `config/` or the locale catalogues: add the `skins.list` entry and the `skin.<id>.name/perk` strings by hand. `tests/game/skinPackages.test.ts` then checks the package.
- Ginger hash check: `npm run skins:import -- ginger_v2 --as ginger --rig-only --check` (plain `ginger --check` compares against the lab's old ginger rig).

## heads.py (HEAD-R2, HEAD-R3)

`python tools/skins/heads.py [--check]` (needs Pillow) makes `thumb.webp`, `thumb-locked.webp` and `silhouette.webp` of every skin from its `portrait.webp`, and writes the head boxes to `src/game/art/skinHeads.json`. Run it after importing or changing a skin, then add the rig's drawn height to `src/game/art/skinRigHeights.json` (`tests/game/revealRigBounds.test.ts` checks it); `--check` only reports missing files or a stale table.
