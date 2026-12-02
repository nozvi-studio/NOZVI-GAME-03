# Blueprint Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a dev-only page that edits `config/terrain.json` biome blueprints with stamps, previews each level, shows BP check failures on the grid, saves and links to the game.

**Architecture:** pure model/stamp modules in `tools/blueprint-editor/` reuse `src/core/blueprint.ts` checks; a DOM page served by the Vite dev server; a dev-only Vite middleware writes the file.

**Tech Stack:** TypeScript (strict), Vite dev server middleware, Vitest. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-02-blueprint-editor-design.md` (BPE-R1..R9)

## Global Constraints
- No new npm dependency; no Phaser in the editor.
- `config/terrain.json` format stays BP-R1 exactly (`..` or `<kind><stage>`, one space between cells); round trip of the shipped file is byte-identical (LF).
- Save is dev-only (`apply: 'serve'`); `npm run build` must not contain editor files.
- Requirement ID in test names (`BPE-R<n>`).

---

### Task 1: Structured check issues (BPE-R6)
**Files:** Modify `src/core/blueprint.ts`, `src/core/index.ts`; Test `tests/core/blueprint.test.ts`.
**Produces:** `export interface BlueprintIssue { level: number; variant: Mirror; rule: string; cells: { x: number; y: number }[]; text: string }`, `export function checkBlueprintIssues(bp: Blueprint, b: Balance): BlueprintIssue[]`, `export function startLane(b: Balance, n: number): { x: number; y: number }[]`; `checkBlueprint` returns `` `b${biome} L${level}${variant ? ' v' + variant : ''}: ${text} (${rule})` `` per issue (unchanged strings).
- [ ] Test: a blueprint with a 1-wide corridor yields a `BP-R11` issue with `level` and the corridor cell in `cells`; a tile on the outer ring yields `BP-R13` with that cell; `checkBlueprint` strings equal the formatted issues.
- [ ] Run: `npx vitest run --configLoader native tests/core/blueprint -t BPE-R6` → FAIL; implement; → PASS (plus all existing blueprint tests).

### Task 2: Stamps + grid model + file format (BPE-R2/R3/R4/R5)
**Files:** Create `tools/blueprint-editor/stamps.ts`, `tools/blueprint-editor/model.ts`; Test `tests/tools/blueprintEditor.test.ts`.
**Produces:** `STAMPS: Stamp[]` (`{ id, label, kind, cells: [x, y][] }`), `rotate(cells)`; `Grid = { size; cells: (EditorCell | null)[] }`, `gridFromRows(rows, size)`, `rowsFromGrid(g)`, `stampAt(cells, x, y)`, `canPlace(g, cells)`, `place(g, cells, kind, stage)`, `eraseAt(g, x, y)`, `blueprintOf(biome, name, g)`, `RawBlueprint = { biome; name; rows }`, `rawFromJson(json)`, `formatTerrain(list)`.
- [ ] Tests: stamp table covers the spec pieces; `rotate` 4 times = identity, keeps cells at x,y ≥ 0; `canPlace` false on/over the outer ring; `place` writes kind + stage and overwrites; `eraseAt` clears; `rowsFromGrid(gridFromRows(rows))` equals rows; `formatTerrain(rawFromJson(shipped))` equals the shipped file (LF-normalised); `rawFromJson` rejects a missing array / non-string row.
- [ ] Run → FAIL; implement; → PASS.

### Task 3: Dev save middleware (BPE-R7/R8)
**Files:** Create `tools/blueprint-editor/savePlugin.ts`; Modify `vite.config.ts`.
**Produces:** `blueprintEditorPlugin(): Plugin` — `POST /__blueprints` (body `{ blueprints: RawBlueprint[] }` → `rawFromJson` → `formatTerrain` → write `config/terrain.json`), `GET /__lan` (LAN IPv4 list). `apply: 'serve'`.
- [ ] Covered by Task 2 format tests (the plugin only glues them); verify manually with the dev server.

### Task 4: Editor page (BPE-R1/R3..R9)
**Files:** Create `tools/blueprint-editor/index.html`, `editor.ts`, `editor.css`.
- [ ] Top bar (biome, name, stage 1-5, level 1-5, Save, Play), palette (stamps + Single + Eraser, `R` rotate, keys 1-5 stage, right-click erase), grid with ghost (red when `!canPlace`), start lane tint, faint future stages, issues panel (click = show that level), red cells for the shown level, drafts in `localStorage` with restore prompt, `beforeunload` guard.
- [ ] Manual check on the dev server; `npm run typecheck`; `npm run build` has no editor files.

### Task 5: Docs + drafts
- [ ] CODEMAP row for `tools/blueprint-editor/`, CHANGELOG, STATUS. Then draft biomes 1-3 in the editor (separate commit, owner reviews on device).
