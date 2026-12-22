# tools/skins

`npm run skins:import -- <id> [--from <labDir>] [--check] [--rig-only] [--as <id>]` (SKA-W1-R6, SKA-W1-R16)

Copies one skin package from the animation lab (default `../rigby-animal-kit/animation-lab`) into `public/skins/<id>/`:

| Lab file | Repo file |
|---|---|
| `public/rigs/<id>/<id>.{json,atlas,png}` | `<id>.{json,atlas,png}` |
| `public/skins/<id>.webp` | `portrait.webp` |
| `public/rigs/<id>/<id>-head-{idle,eat,dead}.webp` (fallback `qa/ska/rigs/<id>/stills/{idle,eat,dead}.webp`) | `still-{idle,eat,dead}.webp` |

- A missing lab file prints `MISSING`; the rest is still copied. No image conversion happens here.
- `--check` copies nothing and prints `SYNCED` / `CHANGED` / `MISSING` per file against the repo copy.
- `--rig-only` copies only the three rig files.
- `--as <id>` imports a lab rig under another id (renames the three files, rewrites the atlas page line); e.g. `ginger_v2 --as ginger --rig-only`.
- Each file prints its sha256; a real import also prints a `skins.list` entry skeleton with the clip lengths from the rig JSON.
- It never writes to the lab, `config/` or the locale catalogues: add the `skins.list` entry and the `skin.<id>.name/perk` strings by hand. `tests/game/skinPackages.test.ts` then checks the package.
- Ginger hash check: `npm run skins:import -- ginger_v2 --as ginger --rig-only --check` (plain `ginger --check` compares against the lab's old ginger rig).
