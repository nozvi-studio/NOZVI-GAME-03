# SKA-W1 Skin Packages + Wave 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every skin becomes one `skins.list` entry + one `public/skins/<id>/` folder (no visible change), then the 10 approved lab skins and capy's `fidget_1` ship on top of that format.

**Architecture:** Part A (`refactor/skin-packages`) moves all per-skin data into the `skins.list` entry parsed by `src/core/skinProfiles.ts`, keeps every exported lookup name and signature (`SKIN_PROFILES`, `SKIN_IDS`, `skinProfile`, `skinPalette`, `skinBody`, `skinEffects`, `skinHalo`, `resolveSkinRigConfig`, `skinRigEntry`, `skinPortraitUrl`) so the 57 dependants found by GitNexus keep compiling, and moves the five skins' files into one folder each. Part B (`feat/ska-wave1`) adds the rules and renderers the new skins need (fidget minimum + `fidget_3`, coloured fx shapes, `patches`, still-image fallback, Characters pager), then imports the skins.

**Tech Stack:** TypeScript (strict), Phaser 3.90, Vite, Vitest + happy-dom, Node scripts in `tools/`.

**Spec:** `docs/superpowers/specs/2026-12-20-ska-port-wave1-design.md` (SKA-W1-R1..R15). Older rules: `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` (SKA).

## Global Constraints

- Read `AGENTS.md` first. All repo text in English. Requirement IDs (`SKA-W1-Rn`) in test names and a one-line comment at the main implementing function.
- GitNexus before any other search (`node .gitnexus/run.cjs query|context|impact ... --repo NOZVI-GAME-03`); workers never run `gitnexus analyze`.
- Pure code (no Phaser, no DOM) in `src/core/` and `src/meta/`; `src/meta` imports only itself.
- No magic numbers: tuning lives in `config/balance.json`.
- Windows Vitest: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <pattern>` while working; full `npm test` then `npm run typecheck` (sequentially) before each commit / merge.
- Dev server only on an explicit port with `--strictPort` (5185 here); never 5173.
- Never edit `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`; no new dependency; no push.
- Saved skin ids are unchanged; no save version bump (SKA-W1-R7).
- One machine with 7.7 GB RAM: never run Chrome QA, fuzz or a second worker at the same time.

## Blast radius (GitNexus impact, 2026-12-20)

| Symbol | Risk | Dependants | How the plan contains it |
|---|---|---|---|
| `parseSkinList` (via `src/game/art/skins.ts` facade) | MEDIUM | 57 files (art, dom screens, render, scenes) | Facade exports keep their names and signatures; only their data source changes (Task A2) |
| `parseBalance` | MEDIUM | 16 files + ~90 test call sites | Signature unchanged; only the `skins` / `ui.snakeRig` shapes change; test fixtures in `tests/support/skins.ts` updated in Task A1 |
| `skinPortraitUrl` | LOW | 6 files | Same signature, new path (Task A3) |
| `resolveSkinRigConfig`, `SnakeRigConfig` | LOW | `snakeRig.ts`, `snakeRigMachine.ts`, `HudScene.ts`, `MetaBgScene.ts`, `tests/game/snakeRigModel.test.ts` | Same name; first parameter becomes the shared rig config type (Task A2) |
| `skinRigEntry`, `SKIN_RIG_REGISTRY`, `rigEntryFor` | LOW | `skinRigLoader.ts`, `snakeRig.ts` | Same API, new paths (Task A3) |
| `skinHalo` | LOW | `charactersScreen.ts` | Reads the entry (Task A2) |

## File map

| File | Part | Responsibility after the change |
|---|---|---|
| `src/core/skinProfiles.ts` | A, B | Skin entry types + the one parser (profile, rig clips, head, body, halo, fx format, tier rules) |
| `src/core/balance.ts` | A | `skins.list` typed as `SkinEntry[]`; `ui.snakeRig` shared-only; eat-prop window per entry |
| `config/balance.json` | A, B | One full entry per skin; shared `ui.snakeRig` |
| `src/game/art/skinAssets.ts` (new) | A | The one helper that builds every skin asset path |
| `src/game/art/skins.ts` | A, B | Facade: lookups derived from the parsed list |
| `src/game/art/snakeRigModel.ts` | A, B | Rig registry from entries, `resolveSkinRigConfig(shared, skin)`, `fidget_3` |
| `src/game/art/snakeRigMachine.ts` | B | `availableFidgets` with up to 3 clips |
| `src/game/render/skinFxModel.ts`, `skinFx.ts` | B | Particles carry shape + colour; draw the wave-1 shapes |
| `src/game/render/snake.ts` | B | `patches` marking |
| `src/game/art/capyTextures.ts`, `src/game/art/heroSvg.ts`, `src/game/dom/heroStage.ts` | B | Still-image heads for `head.kind: "stills"` |
| `src/game/dom/screens/charactersScreen.ts` + CSS | A, B | Halo from entry (A); horizontal pager (B) |
| `tools/skins/import.mjs` (new), `package.json` script `skins:import` | A | Copy a lab skin into its folder, print hashes and an entry skeleton, `--check` |
| `tests/game/skinPackages.test.ts` (new) | A | Package check on disk (SKA-W1-R5) + locale coverage (SKA-W1-R4) |
| `public/skins/<id>/` | A, B | All files of one skin |

---

# Part A - `refactor/skin-packages` (SKA-W1-R1..R7, no visible change)

Branch: `git checkout version/v0.5 && git checkout -b refactor/skin-packages`.

### Task A1: Skin entry parser and balance shape

**Files:**
- Modify: `src/core/skinProfiles.ts`, `src/core/index.ts`, `src/core/balance.ts` (types ~L53-60 `SkinRigOverride`, ~L159 `skins`, ~L196-207 `snakeRig`, ~L287-300 `DEFAULT_RIG_SKIN` / `anyKeysOf`, ~L318-330 `RIG_SKIN_OVERRIDE_SPEC` / `optionalFields`, ~L420 `skins` spec, ~L452-459 `snakeRig` spec, ~L671-679 cross checks), `config/balance.json` (`ui.snakeRig`, `skins.list`), `tests/support/skins.ts`
- Test: `tests/core/skinProfiles.test.ts`, `tests/core/skinAnimBalance.test.ts`, `tests/core/balance.test.ts`

**Interfaces:**
- Produces (exported from `src/core/index.ts`):
```ts
export const RIG_CLIP_FIELDS = ['idleMs', 'eatMs', 'deadMs', 'pokeMs', 'celebrateMs', 'deniedMs'] as const;
export const FIDGET_TIME_FIELDS = ['fidget1Ms', 'fidget2Ms'] as const;           // Part B adds 'fidget3Ms'
export type SkinRigClips = Record<(typeof RIG_CLIP_FIELDS)[number], number> & Partial<Record<(typeof FIDGET_TIME_FIELDS)[number], number>>;
export interface SkinRigSpec { readonly clips: Readonly<SkinRigClips>; readonly eatProp?: Readonly<Partial<RigEatPropBalance>> }
export interface SkinHeadPalette { outline: string; faceTop: string; faceBottom: string; ears: string; muzzle: string; pupil: string; nose: string; blush: string; highlight: string; tongue: string; crown: string; shade: string; innerEar: string; leaf: string | null; leafVein: string | null; stroke: number; innerStroke: number; featureStroke: number }
export type SkinHead = { readonly kind: 'svg'; readonly palette: Readonly<SkinHeadPalette> } | { readonly kind: 'stills' };
export interface SkinBodyArt { body: string; bodyB: string; head: string; belly: string; tip: string; pattern: string; stripe: string; outline: string; outlineStorm: string; wagFreq: number; wagAmpFrac: number; tipBelly: boolean }
export interface SkinEntry extends SkinProfile { readonly rigSpec: SkinRigSpec | null; readonly head: SkinHead; readonly body: Readonly<SkinBodyArt>; readonly halo: string }
export function parseSkinList(v: unknown, path: string): SkinEntry[];   // same name, richer result
```
  `SkinProfile.rig` stays a `boolean` (= `rigSpec !== null`) so existing readers of `p.rig` keep working; the JSON field `rig` is the object or `null`.
- `Balance['skins'] = { list: SkinEntry[]; prices; debugGrant }`; `Balance['ui']['snakeRig'] = { designHeight; metaHeadFrac; metaFeetFrac; deathDimColor; deathDimAlpha; eatProp: RigEatPropBalance }` (exported as `SnakeRigShared`).
- `RigEatPropBalance` moves to (or is re-exported from) `src/core/skinProfiles.ts` so the parser can type `eatProp` without importing `balance.ts` (avoid a cycle).

- [ ] **Step 1: Write the failing tests** in `tests/core/skinProfiles.test.ts` (keep every existing test; update fixtures to the new shape):

```ts
describe('SKA-W1-R1 SKA-W1-R2 skin entries', () => {
  it('SKA-W1-R1 an entry carries rig clips, head, body and halo', () => {
    const [e] = parseSkinList([COMMON_FIXTURE], 'skins.list');
    expect(e!.rig).toBe(true);
    expect(e!.rigSpec!.clips.eatMs).toBe(COMMON_FIXTURE.rig.clips.eatMs);
    expect(e!.head.kind).toBe('stills');
    expect(e!.body.outline).toMatch(/^#[0-9A-F]{6}$/i);
    expect(e!.halo).toBe('var(--d4-surface)');
  });
  it('SKA-W1-R2 rig: null means a static skin', () => {
    expect(parseSkinList([{ ...COMMON_FIXTURE, rig: null }], 'skins.list')[0]!.rig).toBe(false);
  });
  it('SKA-W1-R2 errors name the entry path', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, body: { ...COMMON_FIXTURE.body, pattern: 'red' } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.body\.pattern/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, rig: { clips: { ...COMMON_FIXTURE.rig.clips, eatMs: 0 } } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.rig\.clips\.eatMs/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, head: { kind: 'svg' } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.head\.palette/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, halo: '' }], 'skins.list')).toThrow(/skins\.list\[0\]\.halo/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, extra: 1 }], 'skins.list')).toThrow(/skins\.list\[0\]\.extra unknown field/);
  });
  it('SKA-W1-R2 a fidget time needs a fidget slot: no more times than fidgets', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, rig: { clips: { ...COMMON_FIXTURE.rig.clips, fidget1Ms: 1500 } } }], 'skins.list'))
      .toThrow(/fidget1Ms/);
  });
});
```
  In `tests/core/skinAnimBalance.test.ts` / `tests/core/balance.test.ts` / `tests/game/snakeRigModel.test.ts`, re-point every `j.ui.snakeRig.skins.<id>.X` patch to the entry: `j.skins.list.find(s => s.id === '<id>').rig.clips.X` (helper `entryOf(j, id)` in `tests/support/skins.ts`). Add:
```ts
it('SKA-W1-R1 ui.snakeRig holds only shared rig tuning', () => {
  expect(Object.keys(loadBalance().ui.snakeRig).sort()).toEqual(['deathDimAlpha', 'deathDimColor', 'designHeight', 'eatProp', 'metaFeetFrac', 'metaHeadFrac']);
  expect(() => loadBalance(j => { j.ui.snakeRig.skins = {}; })).toThrow(/ui\.snakeRig\.skins/);
});
it('SKA-W1-R2 the eat-prop window is checked per entry', () => {
  expect(() => loadBalance(j => { entryOf(j, 'tuxedo').rig.clips.eatMs = 100; })).toThrow(/skins\.list\[\d\]\.rig\.eatProp\.(mangoEndMs|burstEndMs)/);
});
```

- [ ] **Step 2: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/core` - expect FAIL (fixture shape, missing fields).

- [ ] **Step 3: Implement.**
  - `tests/support/skins.ts`: fixtures become full entries, e.g.
```ts
const CLIPS = { idleMs: 3000, eatMs: 900, deadMs: 1400, pokeMs: 500, celebrateMs: 700, deniedMs: 500 };
const BODY = { body: '#FFD84A', bodyB: '#FFE07A', head: '#FFD84A', belly: '#FFF3C4', tip: '#FFF3C4', pattern: '#F2A91F', stripe: '#FFFFFF', outline: '#4A2E1B', outlineStorm: '#FFF3C4', wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true };
export const COMMON_FIXTURE = { id: 'duck', tier: 'common', rig: { clips: CLIPS }, head: { kind: 'stills' }, body: BODY, halo: 'var(--d4-surface)', marking: 'none', fx: {}, sfx: {}, fidgets: 0 };
export const RARE_FIXTURE = { ...COMMON_FIXTURE, id: 'hamster', tier: 'rare', marking: 'spots', fx: { eat: 'star4', trail: 'crumb' }, fidgets: 1, rig: { clips: { ...CLIPS, fidget1Ms: 1500 } } };
export const EPIC_FIXTURE = { ...COMMON_FIXTURE, id: 'koi', tier: 'epic', marking: 'koiPatches', fx: { eat: 'star4', trail: 'ring', death: 'petal', eatPop: 'ring', unlock: 'petal' }, tailTip: { sizeCells: 0.6, swayDeg: 8, swayHz: 1.2, flickDeg: 18, flickMs: 150, droopDeg: 35, droopMs: 300 }, sfx: { eat: 'skinKoiEat', death: 'skinKoiDeath' }, fidgets: 2, rig: { clips: { ...CLIPS, fidget1Ms: 1500, fidget2Ms: 1800 } } };
export const entryOf = (j: any, id: string): any => j.skins.list.find((s: { id: string }) => s.id === id);
```
  - `src/core/skinProfiles.ts`: `PROFILE_KEYS` += `head`, `body`, `halo`; parse `rig` (`null` or object with `clips` + optional `eatProp`; unknown keys fail; clip fields `int+`; fidget time fields optional `int+`, count of present fidget times `<= fidgets`), `head` (`kind` `svg` with every `SkinHeadPalette` key - colours `#RRGGBB`, `leaf`/`leafVein` colour or `null`, strokes `num+` - or `stills` with no other key), `body` (every `SkinBodyArt` key, colours `#RRGGBB`, `wagFreq`/`wagAmpFrac` `num+`, `tipBelly` boolean), `halo` (string matching `^var\(--d4-[a-z-]+\)$`). Return `{ ...profile, rig: rigSpec !== null, rigSpec, head, body, halo }`. One-line comment `// SKA-W1-R1 / SKA-W1-R2 ...` on `parseSkinList`.
  - `src/core/balance.ts`: delete `SkinRigOverride`, `RIG_SKIN_OVERRIDE_SPEC`, `optionalFields`, `anyKeysOf` if now unused, `DEFAULT_RIG_SKIN`; `snakeRig` type/spec without clip fields and `skins`; the cross check becomes:
```ts
// SKA-W1-R2 eat-prop window per skin entry: its own eatMs, shared eatProp merged with the entry's overrides.
b.skins.list.forEach((e, i) => {
  if (e.rigSpec) checkEatPropWindow(e.rigSpec.clips.eatMs, { ...sr.eatProp, ...e.rigSpec.eatProp }, `skins.list[${i}].rig.eatProp`);
});
```
  - `config/balance.json`: `ui.snakeRig` keeps `designHeight, metaHeadFrac, metaFeetFrac, deathDimColor, deathDimAlpha, eatProp`. Each of the five `skins.list` entries gets the full shape, values copied exactly:
    - `rig.clips`: snake = today's top-level `idleMs 2000, eatMs 740, deadMs 1350, pokeMs 500, celebrateMs 670, deniedMs 430`; ginger / tuxedo / pup / capy = today's `ui.snakeRig.skins.<id>` values (they set all six). `rig.eatProp` = today's per-skin `eatProp` override (ginger, tuxedo, pup), absent for snake and capy.
    - `head`: `{ "kind": "svg", "palette": <today's SKIN_PALETTES.<id>> }`.
    - `body`: today's `SKIN_BODY.<id>`.
    - `halo`: today's `SKIN_HALO.<id>`.
    Keep each entry compact (one line per sub-object).

- [ ] **Step 4: Run** the same command - expect PASS for `tests/core`. Typecheck will still fail in `src/game` (fixed in A2); do not commit yet.

### Task A2: Facade lookups read the entry

**Files:**
- Modify: `src/game/art/skins.ts`, `src/game/art/snakeRigModel.ts` (L13-55), `src/game/art/snakeRig.ts` (cfg types L62-117), `src/game/art/snakeRigMachine.ts` (types only), `src/game/scenes/HudScene.ts` (L168, L191), `src/game/scenes/MetaBgScene.ts` (L39, L239), `src/game/dom/screens/charactersScreen.ts` (L14-22), `src/game/art/capyRig.ts` (L40 `CAPY`)
- Test: `tests/game/skins.test.ts`, `tests/game/skinProfiles.test.ts`, `tests/game/snakeRigModel.test.ts`, `tests/game/capyRig.test.ts`, `tests/game/biomePalette.test.ts`

**Interfaces:**
- Consumes: `SkinEntry`, `SnakeRigShared` from Task A1.
- Produces (names unchanged): `SKIN_PROFILES: readonly SkinEntry[]`, `SKIN_IDS`, `skinProfile(id): SkinEntry`, `SKIN_PALETTES: Readonly<Record<string, SkinPalette>>` (derived from `head.kind === 'svg'` entries only), `skinPalette(id)`, `SKIN_BODY: Readonly<Record<string, SkinBodyArt>>` (derived), `skinBody(id)`, `skinEffects(id)`, `skinHalo(id)` (moved into `skins.ts`, re-exported from `charactersScreen.ts` for its current importers), `resolveSkinRigConfig(shared: SnakeRigShared, skin: SkinId): SnakeRigConfig` where `SnakeRigConfig = SnakeRigShared & SkinRigClips` (eatProp merged).

- [ ] **Step 1: Write the failing tests** (add; keep the old ones re-pointed):
```ts
it('SKA-W1-R2 lookups are derived from the skins.list entries', () => {
  for (const e of SKIN_PROFILES) {
    expect(skinBody(e.id)).toMatchObject(e.body);
    expect(skinHalo(e.id)).toBe(e.halo);
    if (e.head.kind === 'svg') expect(skinPalette(e.id)).toEqual(e.head.palette);
  }
  expect(skinHalo('constructor')).toBe(skinProfile('snake').halo);
});
it('SKA-W1-R2 resolveSkinRigConfig merges shared tuning with the skin clips', () => {
  const b = loadBalance();
  const ginger = resolveSkinRigConfig(b.ui.snakeRig, 'ginger');
  expect(ginger.eatMs).toBe(900); expect(ginger.eatProp.mouthOffsetY).toBe(64); expect(ginger.designHeight).toBe(200);
  expect(resolveSkinRigConfig(b.ui.snakeRig, 'snake').eatMs).toBe(740);
  expect(resolveSkinRigConfig(b.ui.snakeRig, 'nope').eatMs).toBe(740); // unknown -> default skin
});
```
  The existing value assertions (`SKIN_PALETTES.capy.outline === '#7A4A26'`, `boardLook` colours from `SKIN_BODY`, ginger / tuxedo / pup / capy timings) must stay green unchanged: they prove "no visible change".

- [ ] **Step 2: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/skins tests/game/skinProfiles tests/game/snakeRigModel tests/game/capyRig tests/game/biomePalette` - expect FAIL.

- [ ] **Step 3: Implement.**
  - `skins.ts`: delete the literal `SKIN_PALETTES` / `SKIN_BODY` tables; build them once from `SKIN_PROFILES` (`Object.fromEntries`). Keep `SkinPalette` as an alias of `SkinHeadPalette`. Add `skinHalo` with the same fallback rule as today.
  - `snakeRigModel.ts`: `RIGGED_SKINS` from `p.rig`; `resolveSkinRigConfig(shared, skin)` = `{ ...shared, ...entry.rigSpec.clips, eatProp: { ...shared.eatProp, ...entry.rigSpec.eatProp } }`, entry = `skinProfile(skin)` if rigged, else the default skin's entry; one-line `// SKA-W1-R2` comment. `SnakeRigConfig` type as in Interfaces; the scenes pass `this.balance.ui.snakeRig` as today. `MetaBgScene.rigCfg` becomes `SnakeRigShared | null`.
  - `charactersScreen.ts`: remove `SKIN_HALO`; `export { skinHalo } from '../../art/skins';`.

- [ ] **Step 4: Run** the Step 2 command, then `npm run typecheck` - expect PASS. Then full `npm test` and `npm run typecheck`.

- [ ] **Step 5: Commit** (A1 + A2 together, they only compile together):
```bash
git add -A src/core src/game config/balance.json tests
git commit -m "refactor(skins): one skins.list entry per skin (SKA-W1-R1, R2)"
```

### Task A3: One asset folder per skin

**Files:**
- Create: `src/game/art/skinAssets.ts`
- Move: `public/rigs/{snake,ginger,tuxedo,pup,capy}/*` -> `public/skins/<id>/`; `public/skins/<id>.webp` -> `public/skins/<id>/portrait.webp` (use `git mv`)
- Modify: `src/game/art/snakeRigModel.ts` (`rigEntryFor`), `src/game/dom/heroStage.ts` (`skinPortraitUrl`), `docs/design/mockups/d4/results-minimal.html`, `docs/design/marble-machine/v2/reveal-proto.html` (old paths)
- Test: `tests/game/skinAssets.test.ts` (new), `tests/game/snakeRigModel.test.ts` (L199-200), `tests/game/dom/heroStage.test.ts` (L125-126), `tests/game/dom/homeScreen.test.ts`, `tests/game/skinProfiles.test.ts` (L15), `tests/game/snakeRigModel.test.ts` (L319)

**Interfaces:**
- Produces:
```ts
// SKA-W1-R3 the one place that knows where a skin's files live: public/skins/<id>/<file>.
export type SkinFile = 'rigJson' | 'rigAtlas' | 'portrait' | 'stillIdle' | 'stillEat' | 'stillDead';
export function skinAssetPath(id: string, file: SkinFile): string;   // relative to the site root, no leading slash: 'skins/ginger/ginger.json'
export const skinAssetUrl = (id: string, file: SkinFile): string => '/' + skinAssetPath(id, file);  // for DOM <img src>
```
  File names: `<id>.json`, `<id>.atlas`, `portrait.webp`, `still-idle.webp`, `still-eat.webp`, `still-dead.webp` (the atlas references `<id>.png` itself).

- [ ] **Step 1: Write the failing test** `tests/game/skinAssets.test.ts`:
```ts
it('SKA-W1-R3 every skin file path is under public/skins/<id>/', () => {
  expect(skinAssetPath('ginger', 'rigJson')).toBe('skins/ginger/ginger.json');
  expect(skinAssetPath('ginger', 'rigAtlas')).toBe('skins/ginger/ginger.atlas');
  expect(skinAssetUrl('capy', 'portrait')).toBe('/skins/capy/portrait.webp');
  expect(skinAssetPath('duck', 'stillEat')).toBe('skins/duck/still-eat.webp');
  expect(rigEntryFor('pup')).toMatchObject({ skeleton: 'skins/pup/pup.json', atlas: 'skins/pup/pup.atlas' });
  expect(skinPortraitUrl('tuxedo')).toBe('/skins/tuxedo/portrait.webp');
});
it('SKA-W1-R3 no source file builds a skin path by hand', async () => {
  const HAND_BUILT = /['"`]\/?(rigs\/\$\{|skins\/\$\{)|['"`]\/skins\/['"`]\s*\+/;
  const files = (await listRepoFiles('src')).filter(f => f.endsWith('.ts') && f !== 'src/game/art/skinAssets.ts');
  const texts = await Promise.all(files.map(f => readRepoText(f)));
  expect(files.filter((_, i) => HAND_BUILT.test(texts[i]!))).toEqual([]);
});
```
  (Use the existing repo-file helpers in `tests/support`; if `listRepoFiles` / `listRepoDirs` / `repoFileExists` do not exist, add them next to `readRepoText` with `node:fs`.)
  Update the asserted paths in the listed existing tests.

- [ ] **Step 2: Run** the new and updated tests - expect FAIL.

- [ ] **Step 3: Implement** the helper, point `rigEntryFor` and `skinPortraitUrl` at it, `git mv` the files, fix the two HTML mockups' paths. Hazard / pickup rigs stay in `public/rigs/`.

- [ ] **Step 4: Run** the tests, full `npm test`, `npm run typecheck`; then `npx vite --port 5185 --strictPort` and load Home, Characters (all 5 skins), one run with capy, the death card and the marble reveal; the Network panel shows no 404 and the console no error. Stop the server.

- [ ] **Step 5: Commit** `refactor(skins): one asset folder per skin (SKA-W1-R3)`.

### Task A4: Package check, locale coverage, import command

**Files:**
- Create: `tests/game/skinPackages.test.ts`, `tools/skins/import.mjs`, `tools/skins/README.md`
- Modify: `package.json` (script `"skins:import": "node tools/skins/import.mjs"`), `docs/CODEMAP.md`

**Interfaces:**
- Consumes: `SKIN_PROFILES`, `skinAssetPath`, locale catalogues `src/game/i18n/en.ts` + `src/game/i18n/locales/{de,es,fr,id,ja,ko,pt,vi,zh-Hans}.ts`.
- Produces: CLI `npm run skins:import -- <id> [--from <labDir>] [--check]`.

- [ ] **Step 1: Write the failing test** `tests/game/skinPackages.test.ts`:
```ts
// SKA-W1-R5 every skins.list entry is a complete package on disk; SKA-W1-R4 every locale names it.
const BASE_CLIPS = ['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied'] as const;
const CLIP_TIME = { idle: 'idleMs', eat: 'eatMs', dead: 'deadMs', poke: 'pokeMs', celebrate: 'celebrateMs', denied: 'deniedMs', fidget_1: 'fidget1Ms', fidget_2: 'fidget2Ms' } as const;
for (const e of SKIN_PROFILES) describe(`SKA-W1-R5 package ${e.id}`, () => {
  it('has a portrait', () => expect(repoFileExists(`public/${skinAssetPath(e.id, 'portrait')}`)).toBe(true));
  it.runIf(e.head.kind === 'stills')('has the three stills', () => {
    for (const f of ['stillIdle', 'stillEat', 'stillDead'] as const) expect(repoFileExists(`public/${skinAssetPath(e.id, f)}`)).toBe(true);
  });
  it.runIf(e.rig)('rig JSON has the base clips, the fidgets, no hurt, and the configured clip lengths', async () => {
    const json = JSON.parse(await readRepoText(`public/${skinAssetPath(e.id, 'rigJson')}`)) as { animations: Record<string, unknown> };
    const names = Object.keys(json.animations);
    for (const c of BASE_CLIPS) expect(names).toContain(c);
    expect(names).not.toContain('hurt');                                   // SKA-R17
    for (const [clip, field] of Object.entries(CLIP_TIME)) {
      const ms = (e.rigSpec!.clips as Record<string, number | undefined>)[field];
      if (ms !== undefined) expect([e.id, clip, ms]).toEqual([e.id, clip, clipLengthMs(json, clip)]);
    }
  });
  it.runIf(e.rig)('atlas is one 1024x1024 page', async () => {
    const atlas = await readRepoText(`public/${skinAssetPath(e.id, 'rigAtlas')}`);
    expect(atlas.match(/^size:\s*1024\s*,\s*1024$/gm)?.length).toBe(1);
  });
  it('SKA-W1-R4 is named in every locale', () => {
    for (const [lang, cat] of Object.entries(ALL_LOCALES)) expect([lang, cat[`skin.${e.id}.name`] && cat[`skin.${e.id}.perk`] ? 'ok' : 'missing']).toEqual([lang, 'ok']);
  });
});
it('SKA-W1-R5 every folder in public/skins has a skins.list entry', () => {
  expect(listRepoDirs('public/skins').sort()).toEqual([...SKIN_IDS].sort());
});
```
  `clipLengthMs(json, clip)` = `Math.round(1000 * max time over every timeline key of animations[clip])` (Spine 4.2 JSON: walk `bones.*.*[]`, `slots.*.*[]`, `ik`, `transform`, `path`, `attachments`, `drawOrder`, `events` arrays and take the largest `time`). Put it in `tests/support/rigJson.ts` and reuse it in `tools/skins/import.mjs` (copy the function; tools may not import from tests).
  **Existing data may not match the JSON lengths exactly.** If a shipped skin's configured time differs from its JSON length, do not change the config silently: list the differences in the task report; the lead decides (the lab is the source, but today's in-game timing is what the owner approved). Capy's `fidgets: 1` stays without `fidget1Ms` in Part A (old rig has no `fidget_1`; the clip check above only checks configured times).

- [ ] **Step 2: Run** it - expect the locale and folder parts to pass, the clip-length part to show any mismatches; record them.

- [ ] **Step 3: Implement** `tools/skins/import.mjs` (Node 20, no dependency): resolve `--from` (default `../rigby-animal-kit/animation-lab`); copy lab `public/rigs/<id>/<id>.{json,atlas,png}` -> `public/skins/<id>/`, lab `public/skins/<id>.webp` -> `portrait.webp`, and lab `qa/ska/rigs/<id>/stills/{idle,eat,dead}.webp` -> `still-{idle,eat,dead}.webp`. No image conversion (no dependency): a missing file is reported as `MISSING` and the rest is still copied (Task B6 makes the lab export WebP stills); `--rig-only` copies only the three rig files (capy); `--as <id>` imports a lab rig under another id, renaming the three files and rewriting the atlas page line to `<id>.png` (SKA-W1-R16: `ginger_v2 --as ginger --rig-only`). Print a sha256 per file and an entry skeleton `{ "id": "<id>", "rig": { "clips": { ...lengths from the JSON } }, "head": { "kind": "stills" }, ... }`. `--check` copies nothing and prints `SYNCED` / `CHANGED` / `MISSING` per file. Never touches `config/` or locales. Document it in `tools/skins/README.md` and `docs/CODEMAP.md`.

- [ ] **Step 4:** `npm run skins:import -- capy --check` prints `CHANGED` for the capy rig (the lab has `fidget_1`) and `SYNCED` for its portrait; `npm run skins:import -- ginger --check` prints `SYNCED`. Full `npm test` + `npm run typecheck`.

- [ ] **Step 5: Commit** `feat(tools): skin package check and skins:import (SKA-W1-R4..R6)`.

### Task A5: Part A verification and merge (lead)

- [ ] `node .gitnexus/run.cjs detect_changes --repo NOZVI-GAME-03` scope = files in the file map only.
- [ ] Before / after frames at 360x640 (served over http, no `?debug=1`): Home, Characters with each of the 5 skins, a run with snake and capy at L1, the death card. Pixel-compare; any difference is a bug.
- [ ] Save compatibility (SKA-W1-R7): load a v0.5 save with owned `capy` + equipped `pup` - same state after load.
- [ ] CHANGELOG line, CODEMAP (new `skinAssets.ts`, `tools/skins/`), STATUS; `git checkout version/v0.5 && git merge --no-ff refactor/skin-packages`.

---

# Part B - `feat/ska-wave1` (SKA-W1-R8..R15 + content)

Branch from the merged `version/v0.5`: `git checkout -b feat/ska-wave1`.

### Task B1: Fidget minimum rule and `fidget_3` (SKA-W1-R8, R9)

**Files:** `src/core/skinProfiles.ts` (`SKIN_FIDGET_COUNTS`, `TIER_FIDGETS`, `skinTierProblems`, `FIDGET_TIME_FIELDS`), `src/game/art/snakeRigModel.ts` (`FIDGET_CLIPS`, `animDurationMs`), `src/game/art/snakeRigMachine.ts` (priority table L15), `tests/game/skinPackages.test.ts` (`CLIP_TIME` += `fidget_3: 'fidget3Ms'`).
**Tests:** `tests/core/skinProfiles.test.ts`, `tests/game/snakeRigFidget.test.ts`

**Interfaces:** `SKIN_FIDGET_COUNTS = [0, 1, 2, 3]`; `TIER_MIN_FIDGETS = { common: 0, rare: 1, epic: 2 }`, `MAX_FIDGETS = 3`; `FIDGET_CLIPS = ['fidget_1', 'fidget_2', 'fidget_3']`; `FIDGET_TIME_FIELDS` += `'fidget3Ms'`.

- [ ] **Step 1: Failing tests:**
```ts
it('SKA-W1-R8 tier sets a minimum: common exactly 0, rare >= 1, epic >= 2, all <= 3', () => {
  expect(skinTierProblems(P({ ...RARE_FIXTURE, fidgets: 3, rig: { clips: { ...RARE_FIXTURE.rig.clips, fidget2Ms: 1, fidget3Ms: 1 } } }))).toEqual([]);
  expect(skinTierProblems(P({ ...RARE_FIXTURE, fidgets: 0, rig: { clips: COMMON_FIXTURE.rig.clips } }))).toContain('fidgets must be at least 1 for tier rare');
  expect(skinTierProblems(P({ ...COMMON_FIXTURE, fidgets: 1, rig: { clips: { ...COMMON_FIXTURE.rig.clips, fidget1Ms: 1 } } }))).toContain('fidgets must be 0 for tier common');
  expect(() => P({ ...EPIC_FIXTURE, fidgets: 4 })).toThrow(/fidgets must be 0, 1, 2 or 3/);
});
it('SKA-W1-R9 with three fidgets the next one is random and never repeats the last', () => {
  const all = ['fidget_1', 'fidget_2', 'fidget_3'] as const;
  for (let i = 0; i < 50; i++) expect(pickFidget(all, 'fidget_2', Math.random)).not.toBe('fidget_2');
  expect(availableFidgets(3, ['idle', 'fidget_1', 'fidget_2', 'fidget_3'], { ...cfg, fidget1Ms: 1, fidget2Ms: 1, fidget3Ms: 1 })).toEqual(all);
});
```
- [ ] **Step 2:** run - FAIL. **Step 3:** implement (rule text `fidgets must be at least N for tier X`, keep `fidgets must be 0 for tier common`). **Step 4:** run - PASS. **Step 5:** commit `feat(skins): fidget minimum per tier and fidget_3 (SKA-W1-R8, R9)`.

**Part A final-review follow-ups (apply in this task):**
- After the capy `fidget_1` clip lands, tighten the parser to require `fidget<k>Ms` for exactly k = 1..fidgets (spec SKA-W1-R2 "exactly"; today it only rejects more times than fidgets), remove `FIDGET_CLIPS_PENDING_S3` in `tests/game/skinProfiles.test.ts`, add `fidget_3` to `CLIP_TIME` in `tests/game/skinPackages.test.ts` and to the clip map in `tools/skins/import.mjs`, and fix the `skinPackages` test title.

### Task B2: Coloured fx slots and the wave-1 shapes (SKA-W1-R10, R11)

**Files:** `src/core/skinProfiles.ts` (fx value parse), `src/game/art/skins.ts` (`skinEffects` returns shape + colour), `src/game/render/skinFxModel.ts`, `src/game/render/skinFx.ts`, `src/game/scenes/GameScene.ts` (only where `createSkinFx` is called).
**Tests:** `tests/core/skinProfiles.test.ts`, `tests/game/skinFxModel.test.ts`, `tests/game/skinFx.test.ts` (new, fake Graphics recording calls)

**Interfaces:**
```ts
export const FX_SHAPES = ['star4', 'leaf', 'crumb', 'bubble', 'drop', 'ring', 'glowDot', 'coin', 'spark', 'bat', 'petal'] as const;
export type FxShape = (typeof FX_SHAPES)[number];
export interface SkinFxSpec { readonly shape: FxShape; readonly colour: number | null }   // null = today's token colours
// SkinProfile.fx: Partial<Record<SkinFxSlot, SkinFxSpec>>
// skinEffects(id): { eat: SkinFxSpec | null; trail: SkinFxSpec | null }
// createSkinFx(cfg, fx: { eat: SkinFxSpec | null; trail: SkinFxSpec | null }, reduced, countScale?)
// Particle: { ...; shape: FxShape; colour: number | null }  (replaces kind)
```
- [ ] **Step 1: Failing tests:**
```ts
it('SKA-W1-R10 fx slot is "<shape>" or "<shape>:#RRGGBB"', () => {
  expect(P({ ...RARE_FIXTURE, fx: { eat: 'star4:#FF9BA8', trail: 'crumb' } }).fx).toEqual({ eat: { shape: 'star4', colour: 0xFF9BA8 }, trail: { shape: 'crumb', colour: null } });
  expect(() => P({ ...RARE_FIXTURE, fx: { eat: 'heart', trail: 'crumb' } })).toThrow(/fx\.eat unknown shape "heart"/);
  expect(() => P({ ...RARE_FIXTURE, fx: { eat: 'star4:#FF9', trail: 'crumb' } })).toThrow(/fx\.eat colour must be #RRGGBB/);
});
it('SKA-W1-R11 eat burst and trail particles carry the slot shape and colour', () => {
  const s = createSkinFx(cfg, { eat: { shape: 'coin', colour: 0xFFD84A }, trail: { shape: 'bubble', colour: 0x7FD6E8 } }, false);
  skinFxEat(s, 0, { x: 1, y: 1 }, rnd); skinFxTrail(s, 0, { x: 2, y: 2 }, true, rnd);
  expect(new Set(s.live.map(p => `${p.shape}:${p.colour}`))).toEqual(new Set([`coin:${0xFFD84A}`, `bubble:${0x7FD6E8}`]));
});
it('SKA-W1-R11 each wave-1 shape draws at most 3 fills per particle; undrawn shapes draw as star4', () => {
  const limit = (shape: string): number => (shape === 'star4' || shape === 'ring' ? 4 : 3);   // star4 keeps today's 4 triangles
  for (const shape of ['star4', 'leaf', 'crumb', 'bubble', 'drop', 'coin', 'ring'] as const) {
    const g = fakeGraphics(); drawSkinFx(g as never, [particle(shape)], 0, 32);
    expect([shape, g.fillCalls > 0 && g.fillCalls <= limit(shape)]).toEqual([shape, true]);
  }
  const ring = fakeGraphics(), star = fakeGraphics();
  drawSkinFx(ring as never, [particle('ring')], 0, 32); drawSkinFx(star as never, [particle('star4')], 0, 32);
  expect(ring.calls).toEqual(star.calls);
});
```
  (`star4` keeps today's 4 triangles - unchanged look; `ring` falls back to `star4` in wave 1.) Capy's existing tests (`skinAnimFallback`, `skinFxModel`) stay green: capy is `star4` / `leaf` with `colour: null` = today's token colours.
- [ ] **Step 2:** run - FAIL. **Step 3:** implement shapes in `drawSkinFx`: `crumb` = `fillRoundedRect` size r; `bubble` = `lineStyle` circle outline + small highlight `fillCircle` (1 fill); `drop` = `fillCircle` + `fillTriangle` top; `coin` = `fillCircle` colour + `fillCircle` darker inner (colour x 0.75 per channel); alpha fades with age as today. Each shape function gets the `// SKA-W1-R11` comment. **Step 4:** PASS. **Step 5:** commit `feat(skins): coloured fx slots and crumb/bubble/drop/coin shapes (SKA-W1-R10, R11)`.

### Task B3: `patches` marking (SKA-W1-R12)

**Files:** `src/core/skinProfiles.ts` (`SIMPLE_MARKINGS` += `'patches'`), `src/game/render/snake.ts` (marking pass L140-155), `config/balance.json` `ui.jellyBody` (new keys `patchRxFrac`, `patchRyFrac`, `patchOffsetScale`, `patchAlpha`), `src/core/balance.ts` (`JellyBodyBalance` + spec).
**Tests:** `tests/game/snakeRender.test.ts` (or the existing marking test file found via GitNexus `query "jelly body marking pass"`)

- [ ] **Step 1: Failing test:** a 6-bead snake with marking `patches` issues exactly one extra `fillEllipse` on beads 1, 3, 5 in `body.pattern` colour and none on even beads.
- [ ] **Step 2-4:** implement next to `spots` (`else if (skinSpec.marking === 'patches' && bd.b % 2 === 1)`), values from the new balance keys (start: `patchRxFrac 0.16, patchRyFrac 0.12, patchOffsetScale 0.2, patchAlpha 0.85`). **Step 5:** commit `feat(skins): patches body marking (SKA-W1-R12)`.

### Task B4: Still-image heads (SKA-W1-R13, R14)

**Files:** `src/game/art/capyTextures.ts` (`preloadSkins`, `ensureSkinTextures`), `src/game/art/capyRig.ts` (`skinExpressions`), `src/game/art/heroSvg.ts` + `src/game/dom/heroStage.ts` (the DOM hero builds `<image>` for stills skins), new pure `src/game/art/skinStills.ts`.
**Tests:** `tests/game/skinStills.test.ts` (new), `tests/game/dom/heroStage.test.ts`, `tests/game/capyTextures.test.ts` (fake loader)

**Interfaces:**
```ts
// SKA-W1-R13 the still that stands in for an expression of a stills-head skin.
export type StillFile = 'stillIdle' | 'stillEat' | 'stillDead';
export function stillFor(e: CapyExpression): StillFile;  // eat_open, eat_chew, win, happy -> stillEat; dead, hurt -> stillDead; else stillIdle
export function stillUrls(id: string): readonly { file: StillFile; url: string }[];
```
Locate every static-head consumer first: `node .gitnexus/run.cjs context headKey --repo NOZVI-GAME-03` and `context bodyKey`, `context headLayersSvg`; list them in the task report.

- [ ] **Step 1: Failing tests:** `stillFor` mapping table (all 15 expressions); `preloadSkins(fakeLoader, ['duck'])` loads `load.image(headKey('duck', e, size), '/skins/duck/still-*.webp')` for every expression of `CAPY_EXPRESSIONS` and size, and `load.svg` for `'ginger'` as before; on a fake `loaderror` for `still-eat` the key is re-queued with `still-idle`, then with `portrait.webp`, and `console.error` is never called (SKA-W1-R14); the DOM hero for `duck` under Reduce Motion renders an `<img>`/`<image>` whose `src` switches to `still-dead` on the death reaction.
- [ ] **Step 2-4:** implement. Body poses (`bodySvg`) for stills skins use the jelly body from `skinBody` with the still head on top - follow whatever `heroSvg` does today for the SVG head, swapping the head group for an `<image>` sized to the same 48 x 48 box. **Step 5:** commit `feat(skins): rig-render still heads for new skins (SKA-W1-R13, R14)`.

**Part A final-review follow-ups (apply in this task):**
- `tests/game/skinProfiles.test.ts` (~L34, L40) assumes every id has an SVG palette: restrict those checks to `head.kind === 'svg'` and make sure no stills skin reaches `skinPalette` / `headLayersSvg`.

### Task B5: Characters pager (SKA-W1-R15)

**Files:** `src/game/dom/screens/charactersScreen.ts` (grid L97-146), `src/game/flow/charactersView.ts` (pure page model), the screen CSS (find with GitNexus `query "d4-chars-grid css"`), locales (`characters.pagePrev`, `characters.pageNext`, `characters.pageDot` aria labels, 10 languages).
**Tests:** `tests/game/flow/charactersView.test.ts`, `tests/game/dom/charactersScreen.test.ts` (happy-dom)

**Interfaces:**
```ts
// SKA-W1-R15 pure pager model: 6 tiles per page, the soon tile last.
// Tiles per page and the swipe threshold come from balance ui.characters { tilesPerPage: 6, swipePx: 40 } (new keys).
export function pageCount(tileCount: number, perPage: number): number;
export function pageOf(index: number, perPage: number): number;
```
- [ ] **Step 1: Failing tests:** `pageCount(16, 6) === 3`, `pageOf(13, 6) === 2`; DOM: with 15 skins the screen shows 3 dots, opens on the equipped skin's page (equip `envcat` -> page 2 of 0..2), next arrow / prev arrow / dot tap change the page and update `aria-current`, a horizontal `pointerdown`+`pointermove`(-80 px)+`pointerup` goes to the next page, a vertical drag does not, arrows are disabled at the ends, no element has `overflow-y: auto`.
- [ ] **Step 2-4:** implement: a track holding one 3x2 grid per page, `transform: translateX(-page*100%)` with the motion token duration (none under Reduce Motion); arrows as `d4-icon-btn` on both sides; dots below. Swipe threshold from balance (`ui.characters.swipePx`, start 40). **Step 5:** commit `feat(characters): paged skin shelf (SKA-W1-R15)`.

### Task B6: Lab stills (lead, lab repo, one render job at a time)

- [ ] For `frog, panda, fox, pig, axolotl, otter, envcat` run the lab still script (`qa/ska/rigs/<id>/stills/build_stills.py` where present, else `render_sheet.py --still`, RIG-PLAYBOOK S10) - one at a time, RAM.
- [ ] Export all 10 skins' stills as 512 px transparent WebP `still-idle.webp`, `still-eat.webp`, `still-dead.webp` next to the PNGs in `qa/ska/rigs/<id>/stills/`. Open each set and check: idle t=0, eat widest mouth, dead last frame, nothing clipped.

### Task B7: Import the skins

**Files:** `public/skins/<id>/` for `duck, frog, panda, fox, pig, hamster, mangocat, axolotl, otter, envcat` and `capy` (rig only), `config/balance.json` `skins.list`, the 10 locale files, `docs/i18n/README.md`.

- [ ] **Step 1:** `npm run skins:import -- <id>` for each id (capy: `--rig-only`, keep its SVG head and portrait); `npm run skins:import -- ginger_v2 --as ginger --rig-only` (SKA-W1-R16) and update ginger's `rig.clips` from the printed lengths. Save the printed hashes for the RIG-HANDOFF log.
- [ ] **Step 2:** add 10 entries in shop order after capy with the spec section 2 values (`marking`, `fx` with colours, `fidgets`: axolotl 3, other Rare 1, Common 0), `rig.clips` from the printed skeleton, `rig.eatProp` from the lab study Copy JSON (`animation-lab/src/studies/<id>Rig/study.ts`; omit when it equals the shared default), `head: { "kind": "stills" }`, `body` from skins-research section 4 (body = fill, bodyB = fill lightened ~8 %, head = fill, belly = lighter concept tone, tip = belly, pattern = shade or accent, stripe `#FFFFFF`, outline = concept outline, outlineStorm = belly, wagFreq 9.5, wagAmpFrac 0.111, tipBelly true), `halo` one of the existing `var(--d4-*-tint)` tokens closest to the fill. Capy: `fidget1Ms` = its JSON `fidget_1` length.
- [ ] **Step 3:** `skin.<id>.name` / `skin.<id>.perk` in all 10 locales (names from skins-research section 4: Duck, Frog, Panda, Fox, Pig, Hamster, Mango-cat, Axolotl, Otter, Red Envelope Cat; perk lines in the style of the existing ones; Rare perks name their FX, e.g. capy's "Sparkle bite · Leaf trail"). Vietnamese for owner review; the 9 others marked AI-provisional in `docs/i18n/README.md`.
- [ ] **Step 4:** `tests/game/skinPackages.test.ts` all green (now strict for every entry incl. capy `fidget_1`); full `npm test` + `npm run typecheck`. Add: `it('SKA-W1 the shop lists 15 skins and the marble machine never awards an Epic', ...)` using the real balance.
- [ ] **Step 5:** commit `feat(skins): wave 1 lab skins + capy fidget_1 (SKA-W1)`.

### Task B8: Verification, review, merge (lead)

- [ ] `detect_changes` vs this plan; independent code review (Sonnet subagent) with `impact` on the diff.
- [ ] Visual review (independent, design-literate) on real frames served over http, no `?debug=1`, 360x640 and 360x780: the 3 Characters pages; each new skin's meta hero (and capy `fidget_1`, axolotl's 3 fidgets); each new skin in a run at L1 (head, body colours, marking, Rare FX); Reduce Motion stills for 2 skins. Fix findings, max 2 rounds.
- [ ] Redmi 12 (adb + CDP): Characters swipe; a run with hamster at L15 - fps not below capy at L15 (PLAYTEST entry).
- [ ] Owner review; then `git checkout version/v0.5 && git merge --no-ff feat/ska-wave1`.
- [ ] Docs: MEC-011 skin list, CODEMAP, CHANGELOG, STATUS; lab `RIG-HANDOFF.md` sections 2, 3, 5 + `rig_sync_status.py` path `public/skins/<id>/` (lab repo, commit when the owner says).
- [ ] Background index refresh: `node .gitnexus/run.cjs analyze --index-only --workers 2`.
