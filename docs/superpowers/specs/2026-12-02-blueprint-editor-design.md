# Blueprint editor — design (S3 tool)

- Status: Approved by the owner in chat 2026-12-02 (approach 1, stamp palette). Rule IDs: `BPE-R1..R9`.
- Context: S2 (`docs/superpowers/specs/2026-12-01-biome-blueprints-design.md`, BP-R1..R14) ships placeholder blueprints in `config/terrain.json`. S3 designs biomes 1-3. Editing the `rows` strings by hand is slow and error-prone, so S3 starts with a small dev-only editor.
- Owner decisions: (1) both the lead and the owner use the editor: the lead drafts biomes 1-3 with it, the owner adjusts them; (2) obstacles are placed with **stamps** (preset pieces), not free-hand painting, plus single-cell edits; (3) the editor runs on the Vite dev server and saves straight into `config/terrain.json`.

## 1. Goal
Let the owner open a page, pick a biome, place rock/fence/ice/mud pieces stage by stage, see each level of the biome exactly as the game will build it, see every design-check failure on the grid, save, and play the level on a phone a few seconds later.

## 2. Requirements
- **BPE-R1 Page.** `tools/blueprint-editor/index.html` served by the Vite dev server at `/tools/blueprint-editor/`. Desktop-first (mouse + keyboard); not part of the production build (Vite builds only the root `index.html`). No new dependency.
- **BPE-R2 Model.** The editor loads `config/terrain.json` and `config/balance.json` through the same parsers as the game (`parseBalance`, `parseBlueprints` from `src/core`). A biome is edited as a `size x size` grid (`board.sizeByBiome`), each cell empty or `{ kind: R|F|I|M, stage: 1..5 }`. Serialising back gives the exact BP-R1 `rows` format (`..` or `<kind><stage>`, one space between cells); a load → save round trip of an untouched biome is byte-identical in `rows`.
- **BPE-R3 Stamps.** A palette of preset pieces, each a set of cell offsets with one kind:
  - Rock `R`: 1 cell, 2x1, 2x2, L (3 cells).
  - Fence `F`: line 2, line 3, line 4, L (3 cells).
  - Ice `I`: 2x2, 2x3.
  - Mud `M`: 2x2, 3x2.
  - Plus **Single** (one cell of the chosen kind) and **Eraser** (clears one cell).
  `R` rotates the selected stamp by 90°. A click places every cell of the stamp with the **current stage** (1-5); cells already holding a tile are overwritten. Stamps are data in one table (`stamps.ts`), so new pieces are one line each.
- **BPE-R4 Ghost.** Hovering shows the stamp outline before placing; the ghost is red when any of its cells is off the grid or on the outer ring (BP-R13), and such a click places nothing.
- **BPE-R5 Stage and level preview.** Top bar: biome 1-6, current stage 1-5. A level slider 1-5 shows the layout of that level of the biome (tiles with `stage ≤ level`, BP-R3); tiles of the shown level's own stage are outlined. The snake start cells and the start lane (BP-R12) are tinted on the grid.
- **BPE-R6 Live checks.** After every edit the editor runs the BP-R7/R10..R14 checks for all five levels of the biome and lists the failures (level, rule, text). Cells named by a failure are highlighted red when that level is shown. This needs `checkBlueprintIssues(bp, b)` in `src/core/blueprint.ts`, returning `{ level, rule, cells: {x, y}[], text }[]`; the existing `checkBlueprint` becomes a thin string formatter over it (messages unchanged, so S2 tests keep passing).
- **BPE-R7 Save.** **Save** is enabled only when every biome in the file passes its checks (a broken `terrain.json` stops the game from booting). It POSTs the whole `{ blueprints }` object to a dev-only Vite middleware (`apply: 'serve'`) that re-validates the JSON shape and writes `config/terrain.json` with the repo formatting (one blueprint per line block, `rows` one string per line). Biome `name` is editable in the top bar.
- **BPE-R8 Play.** **Play L<n>** opens the game in a new tab at `/?debug=1&level=<first level of the biome + shown level − 1>`; the page shows the LAN URL so the owner can open the same link on the phone.
- **BPE-R9 Safety.** Unsaved changes are kept in `localStorage` per biome and a reload asks whether to restore them; leaving the page with unsaved changes asks for confirmation.

## 3. Architecture
- `src/core/blueprint.ts` — add `checkBlueprintIssues` (pure, tested); `checkBlueprint` formats it.
- `tools/blueprint-editor/model.ts` — pure: `gridFromBlueprint`, `rowsFromGrid`, `placeStamp`, `erase`, `layoutAt(grid, level)`, round trip.
- `tools/blueprint-editor/stamps.ts` — pure stamp table + `rotate`.
- `tools/blueprint-editor/editor.ts` + `index.html` + `editor.css` — DOM view (CSS grid of cells, palette, top bar, issues panel); no Phaser.
- `tools/blueprint-editor/savePlugin.ts` — Vite dev middleware `POST /__blueprints`; registered in `vite.config.ts`.
- Tests: `tests/tools/blueprintEditor.test.ts` (model, stamps, rotation, ghost rule, round trip on the shipped file), `tests/core/blueprint.test.ts` (issues carry level + cells), save plugin formatting test (pure formatter).

## 4. Drafts for biomes 1-3 (after the editor)
The lead drafts biomes 1-3 with the editor as starting points for the owner, inside BP-R14 budgets, growing over stages 1-5: biome 1 small rock pieces only (learn to steer around), biome 2 fences that start to shape lanes, biome 3 ice patches with rock edges (BP-R7 ice ring rule). The owner adjusts them in the editor and reviews on device (S2 §9 stop point after S3).

## 5. Out of scope
Dynamic families at fixed positions (S4), biomes 4-6 content (S5), undo history beyond the per-biome restore (BPE-R9), touch editing on the phone, art previews of the rigs inside the editor.

## 6. Verification
Unit tests above; typecheck; manual: load the shipped file, place/rotate/erase, see a BP-R11 corridor error highlighted, save, reload the game at the biome's level and see the layout; `npm run build` output contains no editor files.
