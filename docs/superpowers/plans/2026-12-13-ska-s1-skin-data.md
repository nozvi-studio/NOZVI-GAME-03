# SKA S1 - Data-driven skin list - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Also follow `AGENTS.md` in the game repo (it overrides any default in this plan).

**Goal:** The 5 existing skins (`snake`, `ginger`, `pup`, `tuxedo`, `capy`) run from one data list `config/balance.json` `skins.list`, with per-tier validation, an Epic price key, and a marble machine that can never award an Epic skin. No visible change in the game.

**Repo:** `D:\Working\ASOL\NOZVI\NOZVI-GAME-03` (Mango Snake, Phaser 3 + Vite + TypeScript strict + Vitest).

**Branch:** `feat/ska-s1-skin-data`, created from `version/v0.4` AFTER `docs/skin-anim-tiers` is merged into `version/v0.4` (Task 0). On 2026-12-13 `docs/skin-anim-tiers` = `version/v0.4` + 2 docs commits (`b6ad1ad`, `5ba7a28`), so the merge is clean.

**Spec:** `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` (SKA). S1 = section 10 row S1 = SKA-R15..R18 (section 6.4) + the per-skin profile shape of section 7. Read sections 0, 3, 4, 6.4, 7, 9, 10 before starting.

**Architecture:**
- New pure module `src/core/skinProfiles.ts` owns the profile type, the shape parser `parseSkinList` and the tier rules `skinTierProblems` (SKA-R15, R16). `parseBalance` calls it for `skins.list`, so a bad profile fails at boot like every other balance error.
- `src/meta/skins.ts` reads tier and order from `skins.list` (the old `skins.order` and `skins.rare` keys are deleted: one source of truth). `src/meta/marbleMachine.ts` only ever pays out `common` / `rare` skins (SKA-R18).
- `src/game/art/skins.ts` derives `SKIN_IDS` / `SKIN_PROFILES` from the config; `SkinId` becomes `string`; palettes and body colours stay code tables keyed by id, read through cached lookups `skinPalette`, `skinBody`, `skinEffects`. `src/game/art/snakeRigModel.ts` derives `RIGGED_SKINS` and `SKIN_RIG_REGISTRY` from `rig: true` profiles.

**Tech stack:** TypeScript strict, Vitest, JSON config (`resolveJsonModule`), Phaser 3 (untouched logic).

## Lead decisions on the open questions (2026-12-13) - these override the tasks below where they differ

- **Q11 (boundary) - plan defect, fixed:** `docs/ARCHITECTURE.md` says `src/meta/` may import **itself only**
  (enforced by `tests/boundary.test.ts`). `src/meta/skins.ts` must NOT import `SkinTier` from `src/core`. Declare
  its own `export type SkinTier = 'common' | 'rare' | 'epic'` in `src/meta/skins.ts`; `src/core/skinProfiles.ts` keeps
  its own. Add a test (tests may import both) that the two tier lists are identical. Run `tests/boundary.test.ts`
  in every task that touches imports.
- **Q12:** the owner made this spec the next work item and leads it through us ("the external team is us",
  2026-12-13). The lead merges `docs/skin-anim-tiers` into `version/v0.4` and creates the task branch before the
  worker starts; Task 0 steps 1-2 are DONE by the lead. The worker starts at Task 0 step 3 in its worktree.
- **Q2:** snake `"tier": "common"`, default-ness stays an id rule (unchanged behaviour). **Q3/Q4:** `fx.*` values
  are non-empty shape strings in S1; S3/S4 define the real format. **Q5:** enforce the section 5 ladder, not only
  R16's positive rules: Common has none of fx/tailTip/Epic marking/own SFX/fidgets; Rare additionally must NOT have
  `tailTip`, an Epic marking, own SFX, `fx.death`, `fx.eatPop`, `fx.unlock`. **Q6:** fail-fast in `parseBalance`
  (same as every other balance error). **Q7/Q8:** defer `tailTip` defaults and `balance.skinAnim` to S2/S4.
  **Q9:** Epic counts as rare for the body sparkle. **Q10:** extra clips allowed, required clips checked.
  **Q13:** lookup fallbacks are enough for S1.
- **Worktree (AGENTS.md 2b.4):** the worker edits only in `D:\Working\ASOL\NOZVI\NOZVI-GAME-03-ska-s1` (git worktree
  of `feat/ska-s1-skin-data`, `node_modules` is a junction to the main checkout - never run `npm install`). It
  commits on that branch; only the lead merges.

## Global constraints (from AGENTS.md and the spec)

- All files you write are English only. Conventional Commits. No `--no-verify`.
- No magic numbers in code: tuning lives in `config/balance.json` (AGENTS.md section 6). Spec rule constants (tier -> fidget count) are named constants with the SKA id in a comment.
- Requirement ID in every new test name (`SKA-R15 ...`) and a one-line `// SKA-Rxx` comment at each main implementing function (AGENTS.md section 2b.8).
- One task branch: `feat/ska-s1-skin-data`. Merge back to `version/v0.4` with `git merge --no-ff` only after the lead's review (Task 9).
- GitNexus before any other search tool (AGENTS.md section 2c): `context` before editing a symbol, `impact` if a signature changes, `detect_changes` before the final commit. Workers never run `gitnexus analyze` (STATUS "Working rules"); the lead refreshes the index.
- Test scope (AGENTS.md section 6b): while working run only `npx vitest run <path>`; before EVERY commit run `npm test` then `npm run typecheck` (sequentially, both green).
- Windows: if Vitest does not start or times out, add `--configLoader native --pool threads --maxWorkers 2` (STATUS "Known issues"). `tests/core/fairness/fullTable.test.ts` may time out under full-suite load: re-run it alone before treating it as a failure.
- Dev server: `npm run dev -- --port 5182 --strictPort`. Never port 5173.
- `git checkout` / `git commit` may need the sandbox bypass on Windows; if checkout fails to write `.git/HEAD`, run `git symbolic-ref HEAD refs/heads/<branch>`.
- S1 done-when (spec section 10): existing 5 skins run from data; tests green; NO visible change. Capy's profile says `fidgets: 1`, but the rig-clip fidget check for existing skins is skipped until S3 delivers capy `fidget_1`.
- Economy (SKA-R18): `skins.prices.epic = 2000`. Never add `epic` to `marbleMachine.rarityWeights` or `marbleMachine.duplicateCoins`.
- Out of S1 (do not build): the `balance.skinAnim` block (no S1 consumer; first consumer is S2), state machine, rig loader, FX shapes, tail tip, Epic markings drawing, Epic SFX, new skins.

---

## Blast radius (AGENTS.md section 2c, plan step)

GitNexus index: built at `b6ad1ad`, HEAD of the spec branch is `5ba7a28` (docs-only commit), so code results are current; status reports "stale" for that reason only.
GitNexus has no edges for constants and type aliases (`impact` on `SKIN_IDS` returns 0, `SkinId` "not found"), so those rows come from grep (the fallback AGENTS.md 2c 1b allows); function rows come from `impact`.

| Changed symbol | Change | Callers / flows hit (source) | Risk |
|---|---|---|---|
| `SKIN_IDS` (`src/game/art/skins.ts`) | hardcoded tuple -> `readonly string[]` from `skins.list` | grep: `ArtPreviewScene` (URL pick, cycle), `BootScene.preload` (art-preview preload); tests `artIds`, `boardContrast` (pins length 5, still true), `artDom`, `heroStage`, `heroSvg`, `jellyBodyModel`, `jellyBodyRender`, `skins` | LOW (same 5 ids, same order) |
| `SkinId` (type) | union -> `string` | grep: annotations in 20 src files (`capyPose`, `capyRig`, `capyTextures`, `heroSvg`, `snakeRig`, `snakeRigModel`, `bridge`, `heroStage`, `deathCardOverlay`, `charactersScreen`, `marbleReveal`, `marbleScreen`, `uiBridge`, `biomePalette`, `jellyBodyModel`, `ArtPreviewScene`, `BootScene`, `phaserPort`) | MEDIUM (compile-time; `npm run typecheck` is the net) |
| `isSkinId` | type predicate -> `boolean` (a `string is string` predicate would narrow the else branch to `never`) | impact: 6 direct (`setActiveSkin`, `charactersScreen`, `charactersScreen.render`, `marbleScreen`, `marbleScreen.openRevealFor`, `marbleScreen.refreshAfterReset`), d2 `onAction` (Characters, 4 flows), `marbleScreen.land`/`onEquip`, `BootScene.create` | MEDIUM |
| `RIGGED_SKINS`, `RiggedSkinId`, `SKIN_RIG_REGISTRY` (`snakeRigModel.ts`) | derived from `rig: true` profiles; order becomes list order (`pup` before `tuxedo`) | grep: `SnakeRig.preload` loop (asset load order only), `SNAKE_RIG_KEY` / snake entry, `SnakeRig` overlay key lookup, `uiHost` `LIVE_HERO_CLASSES`, `MetaBgScene.initSnakeHeroOverlay` (`loadedSkins`), `MetaBgScene.skinRigs` map, `HudScene.deathSkin`; tests `snakeRig`, `snakeRigModel` (pins order -> updated) | MEDIUM |
| `isRiggedSkin`, `skinRigEntry` | predicate -> `boolean`; reads derived list | impact on `isRiggedSkin`: **CRITICAL**, 7 direct (`skinRigEntry`, `resolveSkinRigConfig`, `shouldUseSkinRig`, `loadoutScreen`, `GameScene.syncHeadMode`, `HudScene.show`, `MetaBgScene.setHeroSlot`), 14 flows (GameScene `create`/`update`/`startRun`/`onComplete`, input `move`/`onKey`, HudScene `create`/`show`/`onResume`/`syncDeathHero`, MetaBgScene `create`, Boot/Game `preload`, `loadoutScreen`) | HIGH by reach, behaviour identical for the 5 ids; covered by `snakeRigModel` tests + Task 8 run check |
| `resolveSkinRigConfig` | unchanged body; `cfg.skins` becomes `Record<string, SkinRigOverride>` | impact: MEDIUM, 5 direct (`SnakeRig` constructor, `HudScene.showDeathHero`, `HudScene.syncDeathHero`, `MetaBgScene.syncHeroTransform`, test) | LOW |
| `SKIN_PALETTES` -> + `skinPalette(id)` | table kept (keyed by string), lookup with fallback | grep: `capyRig.ts:40,181,199`, `heroSvg.ts:73,106`; tests `capyRig`, `skins` | LOW |
| `SKIN_BODY` -> + `skinBody(id)` | table loses `marking` / `rare` (now from profile); cached merged lookup | grep: `biomePalette.boardLook:29`, `jellyBodyModel:213` (per frame), `render/snake.ts:85` (per frame; reads `.rare` at 95, 184 and `.marking` at 140-150); tests `biomePalette`, `jellyBodyModel` | MEDIUM (per-frame path: lookup returns a cached object, no allocation) |
| `SKIN_EFFECTS` -> `skinEffects(id)` | table removed; derived from `fx.eat` / `fx.trail` | grep: `GameScene.ts:130,159,186` (`createSkinFx`); test `skins` | LOW |
| `SKIN_NAMES` (**in `src/core/balance.ts:269`, not `text.ts`**) | deleted | only `SPEC.skins` in `balance.ts`. `src/game/text.ts` has no skin table; names come from i18n keys `skin.<id>.name/perk`, `a11y.hero.<id>` (`charactersScreen:95`, `charactersView:16`, `marbleReveal:101`, `marbleScreen:404`, `heroStage:70,137,319`), unchanged and now covered by a test | LOW |
| `Balance['skins']` + `SPEC.skins` | `order` + `rare` -> `list`; `prices.epic` added | grep: `session.ts:93` (save rules), `session.ts:190` (`skinsModel`), `main.ts:38` (save rules), `meta/save.ts:62` (`sanitizeSkins` on load); test fixtures in `tests/meta/settings.test.ts:38`, `tests/qa/p1-task2-meta.qa.test.ts:63`, `tests/qa/task6-save.qa.test.ts:71,216`, `tests/qa/task8-platform.qa.test.ts:75`, `tests/game/marbleView.test.ts:59`, `tests/core/balance.test.ts:189` | **HIGH** (save load path: a wrong list would drop owned skins on load; guarded by `tests/meta/save*` and `tests/qa/task6-save.qa.test.ts`) |
| `Balance['ui']['snakeRig']['skins']` | fixed 4-key record -> any rigged id, checked against the list | `balance.ts:426,639`; tests `snakeRigModel.test.ts:236-237` (unchanged, still pass) | LOW |
| `skinRarity` / `skinPrice` / `buySkin` / `sanitizeSkins` / `SkinsConfig` (`src/meta/skins.ts`) | tier from `list`; `SkinRarity` gains `epic` | impact on `skinRarity`: **HIGH**, 6 direct (`marbleView.duplicateShowcase`, `unownedOf`, `resolveMystery`, `skinPrice`, `session.skinsModel`, test), flows `Shoot -> SkinRarity` and `DebugOdds -> SkinRarity` (`session.shoot`, `session.debugOdds`), d2 `rollShot`, `forcedShot`, `buySkin`, `marbleScreen.openRevealFor`, d3 `simulateOdds`, `session.buySkin`, `marbleScreen.land` | HIGH (economy); no Epic in S1 data, so no live change |
| `unownedOf` / `resolveMystery` (`src/meta/marbleMachine.ts`) | only `common` / `rare` skins can be won | flows `session.shoot`, `session.debugOdds` (above). Today the debug force "Mystery: new skin" falls back to ANY rarity (`unownedOf(..., null)`), which would award Epic once one exists | HIGH (economy rule), fixed + tested in Task 4 |
| `duplicateShowcase` (`src/game/flow/marbleView.ts`) | `skins.order` -> `skinIds(skins)` | impact via `skinRarity` d1; test `marbleView` | LOW |

Per-skin tables that stay keyed by literal ids (art/text, not tuning; S3 must add entries for new skins, S1 changes nothing): `SKIN_HALO` in `charactersScreen.ts:13`, skin branches in `capyRig.ts:143,171,209` and `heroSvg.ts:85`, `mystic.css` `d4-live-<id>-hero` selectors, i18n catalogues, `public/skins/<id>.webp`, `public/rigs/<id>/`.

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/core/skinProfiles.ts` | create | Profile types, `parseSkinList` (shape), `skinTierProblems` (tier rules) |
| `src/core/index.ts` | modify | Export the new module |
| `src/core/balance.ts` | modify | `skins.list` + `prices.epic`; open `ui.snakeRig.skins`; delete `SKIN_NAMES` |
| `config/balance.json` | modify | `skins.list` for 5 skins, `prices.epic` |
| `src/meta/skins.ts`, `src/meta/index.ts` | modify | Tier/order from list; `skinIds` |
| `src/meta/marbleMachine.ts` | modify | Marble pays only common/rare |
| `src/game/flow/marbleView.ts`, `src/session/session.ts` | modify | `order` -> list |
| `src/game/art/skins.ts` | modify | Ids/profiles from config; lookups |
| `src/game/art/snakeRigModel.ts` | modify | Derived rig registry |
| `src/game/art/capyRig.ts`, `heroSvg.ts`, `render/biomePalette.ts`, `render/jellyBodyModel.ts`, `render/snake.ts`, `scenes/GameScene.ts` | modify | Use lookups |
| `tests/support/skins.ts` | create | Shared profile + `SkinsConfig` fixtures |
| `tests/core/skinProfiles.test.ts` | create | Parser, tier rules, balance wiring (R15, R16, R18) |
| `tests/game/skinProfiles.test.ts` | create | Real config, code-table coverage, rig JSON clips (R15-R17), spec section 9 location |
| existing tests listed per task | modify | Fixtures and pinned values |
| `docs/specs/mechanics/MEC-011-skins.md`, `docs/CODEMAP.md`, `docs/DECISIONS.md`, `CHANGELOG.md`, `docs/STATUS.md` | modify | Task 9 |

---

### Task 0: Branch setup and baseline frames

**Files:** none changed (git only).

- [ ] **Step 1: Confirm the owner approved merging the spec branch.** `docs/STATUS.md` (2026-12-13) says the spec waits for owner review. If you have no explicit go from the lead, stop and ask.

- [ ] **Step 2: Merge the spec into the version branch and branch off**

```bash
cd D:/Working/ASOL/NOZVI/NOZVI-GAME-03
git status --short            # must be clean
git checkout version/v0.4
git merge --no-ff docs/skin-anim-tiers -m "Merge branch 'docs/skin-anim-tiers' into version/v0.4 (SKA spec v2)"
git checkout -b feat/ska-s1-skin-data
node .gitnexus/run.cjs status  # if stale: tell the lead (workers do not run analyze)
```

Expected: merge is a fast docs-only merge (spec, DECISIONS, docs map, CHANGELOG, STATUS lines).

- [ ] **Step 3: Baseline green.** Run `npm test` then `npm run typecheck`. Both must pass before you change code. Record the test count.

- [ ] **Step 4: Baseline frames (for the "no visible change" check in Task 8).** `npm run dev -- --port 5182 --strictPort`, open `http://localhost:5182/?debug=1`. Save screenshots to `tmp/qa/ska-s1/before/` (git-ignored `tmp/`): Home; Characters with each of the 5 skins previewed; a run with `capy` equipped (use the debug `+coins` control, buy capy) showing a few eats (gold sparks + leaf trail, spine dots); a run with `ginger` (tabby) and `pup` (spots); the death card. Stop the server.

---

### Task 1: Skin profile shape parser (SKA-R15)

**Files:**
- Create: `src/core/skinProfiles.ts`
- Create: `tests/support/skins.ts`
- Create: `tests/core/skinProfiles.test.ts`

**Interfaces:**
- Produces: `SKIN_TIERS`, `SkinTier = 'common' | 'rare' | 'epic'`, `SIMPLE_MARKINGS`, `EPIC_MARKINGS`, `SkinMarking`, `SKIN_FX_SLOTS`, `SkinFxSlot`, `SKIN_SFX_SLOTS`, `SkinSfxSlot`, `TAIL_TIP_FIELDS`, `SkinTailTip`, `SkinFidgets = 0 | 1 | 2`, `SkinProfile`, `parseSkinList(v: unknown, path: string): SkinProfile[]` (throws `Error('balance: <path> <msg>')`).
- Produces (tests): `COMMON_FIXTURE`, `RARE_FIXTURE`, `EPIC_FIXTURE` plain objects in `tests/support/skins.ts`.

- [ ] **Step 1: GitNexus check.** `mcp__gitnexus__query` "skin profile tier validation" - confirm no existing module already parses skin profiles (expected: none; `parseBalance` / `namesOf` only).

- [ ] **Step 2: Write the fixtures** - `tests/support/skins.ts`:

```ts
// SKA-R15..R18 shared skin profile fixtures; each one passes its tier rules (SKA-R16).
export const COMMON_FIXTURE = { id: 'duck', tier: 'common', rig: true, marking: 'none', fx: {}, sfx: {}, fidgets: 0 };
export const RARE_FIXTURE = {
  id: 'hamster', tier: 'rare', rig: true, marking: 'spots', fx: { eat: 'star4', trail: 'crumb' }, sfx: {}, fidgets: 1,
};
export const EPIC_FIXTURE = {
  id: 'koi', tier: 'epic', rig: true, marking: 'koiPatches',
  fx: { eat: 'star4', trail: 'ring', death: 'petal', eatPop: 'ring', unlock: 'petal' },
  tailTip: { sizeCells: 0.6, swayDeg: 8, swayHz: 1.2, flickDeg: 18, flickMs: 150, droopDeg: 35, droopMs: 300 },
  sfx: { eat: 'skinKoiEat', death: 'skinKoiDeath' }, fidgets: 2,
};
```

- [ ] **Step 3: Write the failing tests** - `tests/core/skinProfiles.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { parseSkinList } from '../../src/core/skinProfiles';
import { COMMON_FIXTURE, EPIC_FIXTURE, RARE_FIXTURE } from '../support/skins';

const one = (patch: Record<string, unknown>, base: Record<string, unknown> = COMMON_FIXTURE) => () =>
  parseSkinList([{ ...base, ...patch }], 'skins.list');

describe('SKA-R15 skin profile shape', () => {
  it('SKA-R15 parses profiles and keeps list order', () => {
    const list = parseSkinList([COMMON_FIXTURE, RARE_FIXTURE, EPIC_FIXTURE], 'skins.list');
    expect(list.map(p => [p.id, p.tier, p.fidgets])).toEqual([['duck', 'common', 0], ['hamster', 'rare', 1], ['koi', 'epic', 2]]);
    expect(list[0]!.tailTip).toBeUndefined();
    expect(list[2]!.tailTip).toEqual(EPIC_FIXTURE.tailTip);
  });
  it('SKA-R15 rejects an empty list, a bad id and a duplicate id', () => {
    expect(() => parseSkinList([], 'skins.list')).toThrow(/skins\.list must be a non-empty list/);
    expect(one({ id: 'Duck' })).toThrow(/skins\.list\[0\]\.id/);
    expect(one({ id: 'duck-2' })).toThrow(/skins\.list\[0\]\.id/);
    expect(() => parseSkinList([COMMON_FIXTURE, COMMON_FIXTURE], 'skins.list')).toThrow(/skins\.list\[1\]\.id duplicate skin id "duck"/);
  });
  it('SKA-R15 rejects a price field: price comes from the tier', () => {
    expect(one({ price: 300 })).toThrow(/skins\.list\[0\]\.price not allowed: price comes from the tier/);
    expect(one({ colour: '#fff' })).toThrow(/skins\.list\[0\]\.colour unknown field/);
  });
  it('SKA-R15 rejects an unknown tier, marking, fx slot, sfx slot, rig flag and fidget count', () => {
    expect(one({ tier: 'legendary' })).toThrow(/\.tier/);
    expect(one({ marking: 'stripes' })).toThrow(/\.marking/);
    expect(one({ fx: { sparkle: 'star4' } }, RARE_FIXTURE)).toThrow(/\.fx\.sparkle unknown field/);
    expect(one({ fx: { eat: '', trail: 'leaf' } }, RARE_FIXTURE)).toThrow(/\.fx\.eat must be a non-empty string/);
    expect(one({ sfx: { roar: 'x' } })).toThrow(/\.sfx\.roar unknown field/);
    expect(one({ rig: 'yes' })).toThrow(/\.rig must be a boolean/);
    expect(one({ fidgets: 3 })).toThrow(/\.fidgets must be 0, 1 or 2/);
  });
  it('SKA-R15 tailTip is optional; when present all seven fields are positive numbers', () => {
    expect(one({ tailTip: { ...EPIC_FIXTURE.tailTip, swayHz: 0 } }, EPIC_FIXTURE)).toThrow(/\.tailTip\.swayHz must be a positive number/);
    expect(one({ tailTip: { ...EPIC_FIXTURE.tailTip, wiggle: 1 } }, EPIC_FIXTURE)).toThrow(/\.tailTip\.wiggle unknown field/);
    const { droopMs: _drop, ...short } = EPIC_FIXTURE.tailTip;
    expect(one({ tailTip: short }, EPIC_FIXTURE)).toThrow(/\.tailTip\.droopMs/);
  });
});
```

- [ ] **Step 4: Run to see it fail**

Run: `npx vitest run tests/core/skinProfiles.test.ts`
Expected: FAIL, "Failed to resolve import ../../src/core/skinProfiles".

- [ ] **Step 5: Implement** - `src/core/skinProfiles.ts`:

```ts
// SKA-R15..R16 skin profiles: the skin list is data (config/balance.json skins.list). Pure: no Phaser, no DOM.
export const SKIN_TIERS = ['common', 'rare', 'epic'] as const;
export type SkinTier = (typeof SKIN_TIERS)[number];
/** Spec section 8.4 simple markings (one fill per marked bead); allowed for every tier. */
export const SIMPLE_MARKINGS = ['none', 'tabby', 'spots', 'spineDots'] as const;
/** SKA-R22 Epic markings: names accepted from S1, drawn from S4. */
export const EPIC_MARKINGS = ['koiPatches', 'glowDots', 'goldScales'] as const;
export type SkinMarking = (typeof SIMPLE_MARKINGS)[number] | (typeof EPIC_MARKINGS)[number];
export const SKIN_FX_SLOTS = ['eat', 'trail', 'death', 'eatPop', 'unlock'] as const;
export type SkinFxSlot = (typeof SKIN_FX_SLOTS)[number];
export const SKIN_SFX_SLOTS = ['eat', 'death'] as const;
export type SkinSfxSlot = (typeof SKIN_SFX_SLOTS)[number];
export const TAIL_TIP_FIELDS = ['sizeCells', 'swayDeg', 'swayHz', 'flickDeg', 'flickMs', 'droopDeg', 'droopMs'] as const;
export type SkinTailTip = Record<(typeof TAIL_TIP_FIELDS)[number], number>;
export const SKIN_FIDGET_COUNTS = [0, 1, 2] as const;
export type SkinFidgets = (typeof SKIN_FIDGET_COUNTS)[number];

export interface SkinProfile {
  readonly id: string;
  readonly tier: SkinTier;
  readonly rig: boolean;
  readonly marking: SkinMarking;
  readonly fx: Readonly<Partial<Record<SkinFxSlot, string>>>;
  readonly tailTip?: Readonly<SkinTailTip>;
  readonly sfx: Readonly<Partial<Record<SkinSfxSlot, string>>>;
  readonly fidgets: SkinFidgets;
}

const PROFILE_KEYS = ['id', 'tier', 'rig', 'marking', 'fx', 'tailTip', 'sfx', 'fidgets'] as const;
/** SKA-R15 ids appear in asset paths (public/rigs/<id>/) and i18n keys (skin.<id>.name): lowercase letters and digits. */
const SKIN_ID_PATTERN = /^[a-z][a-z0-9]*$/;

function fail(path: string, msg: string): never { throw new Error(`balance: ${path} ${msg}`); }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const isMarking = (v: unknown): v is SkinMarking => oneOf(SIMPLE_MARKINGS, v) || oneOf(EPIC_MARKINGS, v);
const isFidgets = (v: unknown): v is SkinFidgets => (SKIN_FIDGET_COUNTS as readonly unknown[]).includes(v);

function stringSlots<K extends string>(v: unknown, slots: readonly K[], path: string): Partial<Record<K, string>> {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [k, x] of Object.entries(v)) {
    if (!oneOf(slots, k)) fail(`${path}.${k}`, `unknown field (allowed: ${slots.join(' | ')})`);
    if (typeof x !== 'string' || x.length === 0) fail(`${path}.${k}`, 'must be a non-empty string');
  }
  return v as Partial<Record<K, string>>;
}

function parseTailTip(v: unknown, path: string): SkinTailTip {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const k of Object.keys(v)) if (!oneOf(TAIL_TIP_FIELDS, k)) fail(`${path}.${k}`, 'unknown field');
  for (const k of TAIL_TIP_FIELDS) {
    const x = v[k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) fail(`${path}.${k}`, 'must be a positive number');
  }
  return v as SkinTailTip;
}

/** SKA-R15 validate the shape of config skins.list; ids unique; no price field (price comes from the tier). */
export function parseSkinList(v: unknown, path: string): SkinProfile[] {
  if (!Array.isArray(v) || v.length === 0) fail(path, 'must be a non-empty list of skin profiles');
  const seen = new Set<string>();
  return v.map((raw: unknown, i: number): SkinProfile => {
    const at = `${path}[${i}]`;
    if (!isObj(raw)) fail(at, 'must be an object');
    for (const k of Object.keys(raw)) {
      if (!oneOf(PROFILE_KEYS, k)) fail(`${at}.${k}`, k === 'price' ? 'not allowed: price comes from the tier (skins.prices)' : 'unknown field');
    }
    const { id, tier, rig, marking, fidgets } = raw;
    if (typeof id !== 'string' || !SKIN_ID_PATTERN.test(id)) fail(`${at}.id`, 'must be a lowercase id (a-z, 0-9, starting with a letter)');
    if (seen.has(id)) fail(`${at}.id`, `duplicate skin id "${id}"`);
    seen.add(id);
    if (!oneOf(SKIN_TIERS, tier)) fail(`${at}.tier`, `must be ${SKIN_TIERS.join(' | ')}`);
    if (typeof rig !== 'boolean') fail(`${at}.rig`, 'must be a boolean');
    if (!isMarking(marking)) fail(`${at}.marking`, `must be ${[...SIMPLE_MARKINGS, ...EPIC_MARKINGS].join(' | ')}`);
    if (!isFidgets(fidgets)) fail(`${at}.fidgets`, 'must be 0, 1 or 2');
    return {
      id, tier, rig, marking, fidgets,
      fx: stringSlots(raw.fx, SKIN_FX_SLOTS, `${at}.fx`),
      sfx: stringSlots(raw.sfx, SKIN_SFX_SLOTS, `${at}.sfx`),
      ...(raw.tailTip === undefined ? {} : { tailTip: parseTailTip(raw.tailTip, `${at}.tailTip`) }),
    };
  });
}
```

Add to `src/core/index.ts` (after the `parseBalance` export line):

```ts
export { SKIN_TIERS, SIMPLE_MARKINGS, EPIC_MARKINGS, SKIN_FX_SLOTS, SKIN_SFX_SLOTS, TAIL_TIP_FIELDS, parseSkinList } from './skinProfiles';
export type { SkinTier, SkinMarking, SkinFxSlot, SkinSfxSlot, SkinTailTip, SkinFidgets, SkinProfile } from './skinProfiles';
```

- [ ] **Step 6: Run to see it pass**

Run: `npx vitest run tests/core/skinProfiles.test.ts` then `npm run typecheck`
Expected: PASS (5 tests); typecheck clean.

- [ ] **Step 7: Commit** (run `npm test` then `npm run typecheck` first; both green)

```bash
git add src/core/skinProfiles.ts src/core/index.ts tests/support/skins.ts tests/core/skinProfiles.test.ts
git commit -m "feat(skins): skin profile shape parser for skins.list (SKA-R15)"
```

---

### Task 2: Tier rules (SKA-R16)

**Files:**
- Modify: `src/core/skinProfiles.ts`
- Modify: `src/core/index.ts`
- Test: `tests/core/skinProfiles.test.ts`

**Interfaces:**
- Consumes: `SkinProfile`, `parseSkinList` (Task 1).
- Produces: `TIER_FIDGETS: Readonly<Record<SkinTier, SkinFidgets>>`, `skinTierProblems(p: SkinProfile): string[]` (empty = valid). `parseSkinList` now throws `balance: skins.list[i] (<id>, SKA-R16) <problems>` on a tier violation.

- [ ] **Step 1: Write the failing tests** - append to `tests/core/skinProfiles.test.ts` (extend the import line to `import { parseSkinList, skinTierProblems, type SkinProfile } from '../../src/core/skinProfiles';`):

```ts
const P = (raw: Record<string, unknown>): SkinProfile => parseSkinList([raw], 'skins.list')[0]!;
const problems = (base: Record<string, unknown>, patch: Record<string, unknown>): string[] =>
  skinTierProblems({ ...(base as unknown as SkinProfile), ...(patch as Partial<SkinProfile>) });

describe('SKA-R16 tier rules', () => {
  it('SKA-R16 a Common skin has no fx, tail tip, Epic marking, own sfx or fidgets', () => {
    expect(skinTierProblems(P(COMMON_FIXTURE))).toEqual([]);
    expect(problems(COMMON_FIXTURE, { fx: { eat: 'star4' } })).toEqual(['common skins have no fx']);
    expect(problems(COMMON_FIXTURE, { tailTip: EPIC_FIXTURE.tailTip })).toEqual(['common skins have no tailTip']);
    expect(problems(COMMON_FIXTURE, { marking: 'goldScales' })).toEqual(['common skins have no Epic marking']);
    expect(problems(COMMON_FIXTURE, { sfx: { eat: 'skinDuckEat' } })).toEqual(['common skins have no own sfx']);
    expect(problems(COMMON_FIXTURE, { fidgets: 1 })).toEqual(['fidgets must be 0 for tier common']);
  });
  it('SKA-R16 a Rare skin has fx.eat, fx.trail and exactly 1 fidget', () => {
    expect(skinTierProblems(P(RARE_FIXTURE))).toEqual([]);
    expect(problems(RARE_FIXTURE, { fx: { eat: 'star4' } })).toEqual(['rare skins need fx.trail']);
    expect(problems(RARE_FIXTURE, { fx: {}, fidgets: 2 })).toEqual(['fidgets must be 1 for tier rare', 'rare skins need fx.eat', 'rare skins need fx.trail']);
  });
  it('SKA-R16 an Epic skin has all five fx, a tail tip, an Epic marking, both sfx and exactly 2 fidgets', () => {
    expect(skinTierProblems(P(EPIC_FIXTURE))).toEqual([]);
    expect(problems(EPIC_FIXTURE, { fx: { eat: 'star4', trail: 'ring' } }))
      .toEqual(['epic skins need fx.death', 'epic skins need fx.eatPop', 'epic skins need fx.unlock']);
    expect(problems(EPIC_FIXTURE, { tailTip: undefined, marking: 'spots', sfx: { eat: 'skinKoiEat' }, fidgets: 1 }))
      .toEqual(['fidgets must be 2 for tier epic', 'epic skins need tailTip', 'epic skins need an Epic marking', 'epic skins need sfx.death']);
  });
  it('SKA-R16 parseSkinList rejects a profile that breaks its tier rules', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, fidgets: 1 }], 'skins.list'))
      .toThrow('balance: skins.list[0] (duck, SKA-R16) fidgets must be 0 for tier common');
  });
});
```

- [ ] **Step 2: Run to see it fail**

Run: `npx vitest run tests/core/skinProfiles.test.ts`
Expected: FAIL, "skinTierProblems is not a function" (or not exported).

- [ ] **Step 3: Implement** - in `src/core/skinProfiles.ts` add after `SkinProfile`:

```ts
/** SKA-R16 fidget clips per tier (spec section 5): Common 0, Rare 1, Epic 2. */
export const TIER_FIDGETS: Readonly<Record<SkinTier, SkinFidgets>> = { common: 0, rare: 1, epic: 2 };
const RARE_FX: readonly SkinFxSlot[] = ['eat', 'trail'];

/** SKA-R16 per-tier profile rules; returns every broken rule, empty when the profile is valid. */
export function skinTierProblems(p: SkinProfile): string[] {
  const out: string[] = [];
  const epicMarking = oneOf(EPIC_MARKINGS, p.marking);
  if (p.fidgets !== TIER_FIDGETS[p.tier]) out.push(`fidgets must be ${TIER_FIDGETS[p.tier]} for tier ${p.tier}`);
  if (p.tier === 'common') {
    if (Object.keys(p.fx).length > 0) out.push('common skins have no fx');
    if (p.tailTip !== undefined) out.push('common skins have no tailTip');
    if (epicMarking) out.push('common skins have no Epic marking');
    if (Object.keys(p.sfx).length > 0) out.push('common skins have no own sfx');
  } else if (p.tier === 'rare') {
    for (const s of RARE_FX) if (p.fx[s] === undefined) out.push(`rare skins need fx.${s}`);
  } else {
    for (const s of SKIN_FX_SLOTS) if (p.fx[s] === undefined) out.push(`epic skins need fx.${s}`);
    if (p.tailTip === undefined) out.push('epic skins need tailTip');
    if (!epicMarking) out.push('epic skins need an Epic marking');
    for (const s of SKIN_SFX_SLOTS) if (p.sfx[s] === undefined) out.push(`epic skins need sfx.${s}`);
  }
  return out;
}
```

`fail`, `isObj`, `oneOf` are declared below `SkinProfile` in Task 1; move `skinTierProblems` below them (function declarations are hoisted, but `oneOf` is a `const`, so place `skinTierProblems` after `oneOf`). Then in `parseSkinList` replace the `return { ... };` with:

```ts
    const profile: SkinProfile = {
      id, tier, rig, marking, fidgets,
      fx: stringSlots(raw.fx, SKIN_FX_SLOTS, `${at}.fx`),
      sfx: stringSlots(raw.sfx, SKIN_SFX_SLOTS, `${at}.sfx`),
      ...(raw.tailTip === undefined ? {} : { tailTip: parseTailTip(raw.tailTip, `${at}.tailTip`) }),
    };
    const broken = skinTierProblems(profile);
    if (broken.length > 0) fail(at, `(${id}, SKA-R16) ${broken.join('; ')}`);
    return profile;
```

Add `TIER_FIDGETS, skinTierProblems` to the value export line in `src/core/index.ts`.

- [ ] **Step 4: Run to see it pass**

Run: `npx vitest run tests/core/skinProfiles.test.ts` then `npm run typecheck`
Expected: PASS (9 tests).

- [ ] **Step 5: Commit** (full `npm test` + `npm run typecheck` first)

```bash
git add src/core/skinProfiles.ts src/core/index.ts tests/core/skinProfiles.test.ts
git commit -m "feat(skins): per-tier skin profile rules (SKA-R16)"
```

---

### Task 3: `skins.list` in the balance + meta catalogue reads it (SKA-R15, R18 price key)

One task because removing `skins.order` / `skins.rare` breaks the meta and session callers at compile time; they must change in the same commit.

**Files:**
- Modify: `config/balance.json` (`skins` block)
- Modify: `src/core/balance.ts:1-5` (import), `:155` (type), `:188` (type), `:268-270` (`SKIN_NAMES`, helper), `:395` (`SPEC.skins`), `:426` (`SPEC.ui.snakeRig.skins`), `:639-642` (cross-check loop)
- Modify: `src/meta/skins.ts` (whole file), `src/meta/index.ts:15`, `src/meta/marbleMachine.ts:2,44-45`
- Modify: `src/game/flow/marbleView.ts:3,42`, `src/session/session.ts:190`
- Modify: `tests/support/skins.ts` (add `SkinsConfig` fixtures)
- Modify fixtures: `tests/meta/settings.test.ts:38`, `tests/qa/p1-task2-meta.qa.test.ts:63`, `tests/qa/task6-save.qa.test.ts:71,216`, `tests/qa/task8-platform.qa.test.ts:75`, `tests/game/marbleView.test.ts:59`, `tests/core/balance.test.ts:188-191`, `tests/game/skins.test.ts:26`
- Test: `tests/core/skinProfiles.test.ts`, `tests/meta/skins.test.ts`

**Interfaces:**
- Consumes: `parseSkinList`, `SkinProfile`, `SkinTier` (Tasks 1-2).
- Produces: `Balance['skins'] = { list: SkinProfile[]; prices: { common: number; rare: number; epic: number }; debugGrant: number }`; `Balance['ui']['snakeRig']['skins']: Record<string, SkinRigOverride>`; meta `SkinsConfig = { list: readonly { readonly id: string; readonly tier: SkinTier }[]; prices: Readonly<Record<SkinTier, number>> }`; `SkinRarity = 'default' | SkinTier`; `skinIds(cfg: SkinsConfig): string[]` (exported from `src/meta`). Tests: `skinsFixture(order, tiers?, prices?)`, `SHIPPED_SKINS`.

- [ ] **Step 1: GitNexus.** `mcp__gitnexus__context` on `skinRarity`, `buySkin`, `sanitizeSkins`, `unownedOf`, `duplicateShowcase`, and `session.ts` `skinsModel`; `impact` on `skinRarity` (expect the HIGH result in the Blast radius table; if it now lists more callers, stop and report).

- [ ] **Step 2: Write the failing tests.**

Append to `tests/core/skinProfiles.test.ts` (add `import { loadBalance } from '../support/balance';`):

```ts
describe('SKA-R15 SKA-R18 skins.list in the balance', () => {
  it('SKA-R15 parseBalance reads skins.list: the five shipped skins in shop order with their tiers', () => {
    const list = loadBalance().skins.list;
    expect(list.map(p => [p.id, p.tier, p.rig, p.marking, p.fidgets])).toEqual([
      ['snake', 'common', true, 'none', 0], ['ginger', 'common', true, 'tabby', 0], ['pup', 'common', true, 'spots', 0],
      ['tuxedo', 'common', true, 'none', 0], ['capy', 'rare', true, 'spineDots', 1],
    ]);
    expect(list.find(p => p.id === 'capy')!.fx).toEqual({ eat: 'star4', trail: 'leaf' });
  });
  it('SKA-R15 parseBalance rejects a bad profile, a duplicate id and a price field in skins.list', () => {
    expect(() => loadBalance(j => { j.skins.list[1].tier = 'legendary'; })).toThrow(/skins\.list\[1\]\.tier/);
    expect(() => loadBalance(j => { j.skins.list.push({ ...j.skins.list[1] }); })).toThrow(/duplicate skin id "ginger"/);
    expect(() => loadBalance(j => { j.skins.list[1].price = 300; })).toThrow(/price comes from the tier/);
    expect(() => loadBalance(j => { j.skins.list[4].fidgets = 0; })).toThrow(/capy, SKA-R16/);
  });
  it('SKA-R15 ui.snakeRig.skins overrides only listed skins with rig: true', () => {
    expect(() => loadBalance(j => { j.ui.snakeRig.skins.dragon = {}; })).toThrow(/ui\.snakeRig\.skins\.dragon must be a skin in skins\.list with rig: true/);
    expect(() => loadBalance(j => { delete j.ui.snakeRig.skins.pup; })).not.toThrow();
  });
  it('SKA-R18 skins.prices has epic 2000; marble rarity weights and duplicate coins stay common and rare only', () => {
    const b = loadBalance();
    expect(b.skins.prices).toEqual({ common: 300, rare: 800, epic: 2000 });
    expect(Object.keys(b.marbleMachine.rarityWeights).sort()).toEqual(['common', 'rare']);
    expect(Object.keys(b.marbleMachine.duplicateCoins).sort()).toEqual(['common', 'rare']);
    expect(() => loadBalance(j => { delete j.skins.prices.epic; })).toThrow(/skins\.prices\.epic/);
  });
});
```

Append to `tests/meta/skins.test.ts` (inside the `describe`; add `import { EPIC_FIXTURE } from '../support/skins';`):

```ts
  it('SKA-R15 rarity and price come from the tier in skins.list (epic 2000)', () => {
    const withKoi = loadBalance(j => { j.skins.list.push(EPIC_FIXTURE); }).skins;
    expect(skinRarity(withKoi, 'koi')).toBe('epic'); expect(skinPrice(withKoi, 'koi')).toBe(2000);
    expect(buySkin(st(1999), 'koi', withKoi)).toEqual({ ok: false, reason: 'coins' });
    expect(buySkin(st(2000), 'koi', withKoi)).toEqual({ ok: true, state: { coins: 0, ownedSkins: ['snake', 'koi'], equippedSkin: 'koi' } });
  });
```

- [ ] **Step 3: Run to see them fail**

Run: `npx vitest run tests/core/skinProfiles.test.ts tests/meta/skins.test.ts`
Expected: FAIL - `loadBalance().skins.list` is undefined (`Cannot read properties of undefined (reading 'map')`), prices has no `epic`.

- [ ] **Step 4: Config** - in `config/balance.json` replace the whole `"skins": { "order": ..., "rare": ..., "prices": ..., "debugGrant": 500 }` object with:

```json
"skins": {
  "list": [
    { "id": "snake",  "tier": "common", "rig": true, "marking": "none",      "fx": {}, "sfx": {}, "fidgets": 0 },
    { "id": "ginger", "tier": "common", "rig": true, "marking": "tabby",     "fx": {}, "sfx": {}, "fidgets": 0 },
    { "id": "pup",    "tier": "common", "rig": true, "marking": "spots",     "fx": {}, "sfx": {}, "fidgets": 0 },
    { "id": "tuxedo", "tier": "common", "rig": true, "marking": "none",      "fx": {}, "sfx": {}, "fidgets": 0 },
    { "id": "capy",   "tier": "rare",   "rig": true, "marking": "spineDots", "fx": { "eat": "star4", "trail": "leaf" }, "sfx": {}, "fidgets": 1 }
  ],
  "prices": { "common": 300, "rare": 800, "epic": 2000 },
  "debugGrant": 500
},
```

(`snake` is listed as `common`: it follows Common rules; `skinRarity` still reports it as `default` with price 0 by id, MEC-011-R2. See open question 2.) Keep the JSON formatting style of the surrounding file (check with `git diff`).

- [ ] **Step 5: `src/core/balance.ts`**

Top imports (after line 4):

```ts
import { parseSkinList, type SkinProfile } from './skinProfiles';
```

Line 155:

```ts
  /** SKA-R15 skin profiles (shop order) and SKA-R18 price per tier. */
  skins: { list: SkinProfile[]; prices: { common: number; rare: number; epic: number }; debugGrant: number };
```

Line 188:

```ts
      /** SKA-R15 keyed by a skins.list id with rig: true (checked in parseBalance). */
      skins: Record<string, SkinRigOverride>;
```

Lines 268-270: delete the `SKIN_NAMES` line. After the `recordOf` line add:

```ts
// SKA-R15 a record keyed by skin id; the ids are checked against skins.list after the structural pass.
const anyKeysOf = (item: Check): Check => (v, path) => {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [k, x] of Object.entries(v)) check(x, item, `${path}.${k}`);
};
```

Line 395:

```ts
  skins: { list: (v, path) => { parseSkinList(v, path); }, prices: { common: 'int+', rare: 'int+', epic: 'int+' }, debugGrant: 'int+' },
```

Line 426:

```ts
      skins: anyKeysOf(optionalFields(RIG_SKIN_OVERRIDE_SPEC)),
```

Lines 639-642 (the `for (const skin of ['ginger', 'tuxedo', 'pup', 'capy'] as const)` loop) become:

```ts
  // SKA-R15 per-skin rig overrides exist only for listed skins with rig: true.
  const rigged = new Set(b.skins.list.filter(p => p.rig).map(p => p.id));
  for (const [skin, ov] of Object.entries(sr.skins)) {
    if (!rigged.has(skin)) fail(`ui.snakeRig.skins.${skin}`, 'must be a skin in skins.list with rig: true');
    checkEatPropWindow(ov.eatMs ?? sr.eatMs, { ...sr.eatProp, ...ov.eatProp }, `ui.snakeRig.skins.${skin}.eatProp`);
  }
```

If `recordOf` or `namesOf` now has no remaining use (`grep -n "recordOf(\|namesOf(" src/core/balance.ts`), delete it; `namesOf` is still used by `loadout.order`.

- [ ] **Step 6: `src/meta/skins.ts`** - replace lines 1-27 (header, types, `skinRarity`, `skinPrice`, `buySkin`) and `sanitizeSkins`:

```ts
// MEC-011 skins: catalogue from the balance, ownership, coins, equip. Pure: no Phaser, no storage.
import type { SkinTier } from '../core';
export type SkinRarity = 'default' | SkinTier;
/** SKA-R15 the catalogue is balance skins.list (id + tier, shop order); price comes from the tier (skins.prices). */
export interface SkinsConfig {
  list: readonly { readonly id: string; readonly tier: SkinTier }[];
  prices: Readonly<Record<SkinTier, number>>;
}
export interface SkinState { coins: number; ownedSkins: string[]; equippedSkin: string }
export type BuyResult = { ok: true; state: SkinState } | { ok: false; reason: 'owned' | 'coins' | 'unknown' };

export const DEFAULT_SKIN = 'snake';
// MEC-011-R5 each call owns its array.
export const defaultSkinState = (): SkinState => ({ coins: 0, ownedSkins: [DEFAULT_SKIN], equippedSkin: DEFAULT_SKIN });

/** SKA-R15 skin ids in shop order (skins.list order). */
export const skinIds = (cfg: SkinsConfig): string[] => cfg.list.map(s => s.id);

// MEC-011-R2 / SKA-R15 the default skin is free; every other skin has the tier its skins.list profile gives.
export function skinRarity(cfg: SkinsConfig, id: string): SkinRarity {
  if (id === DEFAULT_SKIN) return 'default';
  return cfg.list.find(s => s.id === id)?.tier ?? 'common';
}
export function skinPrice(cfg: SkinsConfig, id: string): number {
  const r = skinRarity(cfg, id);
  return r === 'default' ? 0 : cfg.prices[r];
}

// MEC-011-R6 buy: known, not owned, enough coins; pays, owns and equips in one step.
export function buySkin(state: SkinState, id: string, cfg: SkinsConfig): BuyResult {
  if (!cfg.list.some(s => s.id === id)) return { ok: false, reason: 'unknown' };
  if (state.ownedSkins.includes(id)) return { ok: false, reason: 'owned' };
  const price = skinPrice(cfg, id);
  if (state.coins < price) return { ok: false, reason: 'coins' };
  return { ok: true, state: { coins: state.coins - price, ownedSkins: [...state.ownedSkins, id], equippedSkin: id } };
}
```

`equipSkin` and `addCoins` unchanged. In `sanitizeSkins` change `const owned = cfg.order.filter(` to `const owned = skinIds(cfg).filter(` and the comment to `// MEC-011-R12 load-time repair; owned skins keep the skins.list order with the default first.`

(This is the first type import from `src/core` into `src/meta`; both are pure layers and the import is type-only. See open question 11.)

`src/meta/index.ts:15`: add `skinIds` to the value export list.

`src/meta/marbleMachine.ts:2`: `import { DEFAULT_SKIN, skinIds, skinRarity } from './skins';` and line 45: replace `skins.order.filter(` with `skinIds(skins).filter(` (no other change in this task).

`src/game/flow/marbleView.ts:3`: add `skinIds` to the `'../../meta'` import; line 42: `const pool = skinIds(skins).filter(id => id !== DEFAULT_SKIN && skinRarity(skins, id) === rarity && ownedSkins.includes(id));`

`src/session/session.ts:190`: `skins: b.skins.list.map(({ id }) => ({ id, rarity: skinRarity(b.skins, id), price: skinPrice(b.skins, id), owned: data.ownedSkins.includes(id) })) };`

- [ ] **Step 7: Test fixtures.** Append to `tests/support/skins.ts`:

```ts
import type { SkinTier } from '../../src/core/skinProfiles';
import type { SkinsConfig } from '../../src/meta';

/** SKA-R15 a SkinsConfig in the given order; ids not named in tiers are common. */
export const skinsFixture = (
  order: readonly string[], tiers: Readonly<Record<string, SkinTier>> = {},
  prices: SkinsConfig['prices'] = { common: 300, rare: 800, epic: 2000 },
): SkinsConfig => ({ list: order.map(id => ({ id, tier: tiers[id] ?? 'common' })), prices });
/** The shipped catalogue (config/balance.json skins) as a SkinsConfig. */
export const SHIPPED_SKINS: SkinsConfig = skinsFixture(['snake', 'ginger', 'pup', 'tuxedo', 'capy'], { capy: 'rare' });
```

(Move the two `import type` lines to the top of the file.) Then replace, exactly:
- In `tests/meta/settings.test.ts:38`, `tests/qa/p1-task2-meta.qa.test.ts:63`, `tests/qa/task6-save.qa.test.ts:71` and `:216`, `tests/qa/task8-platform.qa.test.ts:75`: the text `skins: { order: ['snake', 'ginger', 'pup', 'tuxedo', 'capy'], rare: ['capy'], prices: { common: 300, rare: 800 } }` -> `skins: SHIPPED_SKINS`, and add `import { SHIPPED_SKINS } from '../support/skins';` to each file.
- `tests/game/marbleView.test.ts:59`: `const SHOWCASE_SKINS = skinsFixture(['snake', 'ginger', 'capy', 'pup', 'tux'], { tux: 'rare' }, { common: 100, rare: 300, epic: 1000 });` plus `import { skinsFixture } from '../support/skins';`
- `tests/core/balance.test.ts:188-191`: rename the test to `'MEC-011-R2 SKA-R15 parseBalance rejects an unknown skin tier and a zero price'` and replace `j.skins.order.push('dragon')` with `j.skins.list[1].tier = 'legendary'`.
- `tests/game/skins.test.ts:26`: `expect([...SKIN_IDS]).toEqual(parseBalance(json).skins.list.map(p => p.id));`

- [ ] **Step 8: Run the touched tests**

Run: `npx vitest run tests/core/skinProfiles.test.ts tests/meta tests/core/balance.test.ts tests/core/marbleBalance.test.ts tests/game/marbleView.test.ts tests/game/skins.test.ts tests/game/snakeRigModel.test.ts tests/session tests/qa/p1-task2-meta.qa.test.ts tests/qa/task6-save.qa.test.ts tests/qa/task8-platform.qa.test.ts`
Expected: PASS.

- [ ] **Step 9: Typecheck and sweep.** `npm run typecheck`. Every remaining error must be a reader of `skins.order` / `skins.rare` / `prices` without `epic` or a 4-key `snakeRig.skins` record; fix each the same way as Step 6/7 (list instead of order, `skinsFixture` / `SHIPPED_SKINS` in tests). Then `grep -rn "skins\.order\|skins\.rare\|rare: \['" src tests` must return nothing.

- [ ] **Step 10: Commit** (full `npm test` + `npm run typecheck`)

```bash
git add config/balance.json src/core/balance.ts src/meta src/game/flow/marbleView.ts src/session/session.ts tests
git commit -m "feat(skins): skins.list profiles replace skins.order/rare; epic price key (SKA-R15, SKA-R18)"
```

---

### Task 4: The marble machine never awards an Epic skin (SKA-R18)

**Files:**
- Modify: `src/meta/marbleMachine.ts:43-45` (`unownedOf`)
- Test: `tests/meta/marbleMachine.test.ts`

**Interfaces:**
- Consumes: `skinIds`, `skinRarity` (Task 3), `EPIC_FIXTURE` (Task 1).
- Produces: unchanged signatures; `unownedOf` never returns an id whose tier is not `common` / `rare`.

- [ ] **Step 1: GitNexus.** `mcp__gitnexus__context` on `unownedOf` and `resolveMystery` (callers: `rollShot`, `forcedShot`; flows `session.shoot`, `session.debugOdds`).

- [ ] **Step 2: Write the tests** - append to `tests/meta/marbleMachine.test.ts` (add `import { EPIC_FIXTURE } from '../support/skins';`):

```ts
describe('SKA-R18 Epic skins are shop-only', () => {
  const epicSkins = loadBalance(j => { j.skins.list.push(EPIC_FIXTURE); }).skins;
  const allButEpic = ['snake', 'ginger', 'pup', 'tuxedo', 'capy'];
  it('SKA-R18 a Mystery with every common and rare skin owned pays duplicate coins, never the Epic skin', () => {
    const common = rollShot(st(10, cfg.pityLimit - 1, allButEpic), cfg, epicSkins, fixed(0));
    expect(common).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common } });
    const rare = rollShot(st(10, cfg.pityLimit - 1, allButEpic), cfg, epicSkins, fixed(cfg.rarityWeights.common));
    expect(rare).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'rare', amount: cfg.duplicateCoins.rare } });
  });
  it('SKA-R18 the debug force "Mystery: new skin" never falls back to an Epic skin', () => {
    const r = forcedShot(st(10, 0, allButEpic), cfg, epicSkins, { kind: 'mystery', outcome: 'skin' }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, reward: { kind: 'duplicate' } });
    expect(r.ok && r.state.ownedSkins).not.toContain('koi');
  });
  it('SKA-R18 2000 live rolls from a fresh save never award the Epic skin', () => {
    let s = st(2000, 0, ['snake']); const rng = live(11);
    for (let i = 0; i < 2000; i++) {
      const r = rollShot(s, cfg, epicSkins, rng);
      if (!r.ok) break;
      if (r.reward.kind === 'skin') expect(r.reward.skinId).not.toBe('koi');
      s = r.state;
    }
    expect(s.ownedSkins).not.toContain('koi');
  });
});
```

- [ ] **Step 3: Run to see the right failure**

Run: `npx vitest run tests/meta/marbleMachine.test.ts -t "SKA-R18"`
Expected: the "debug force" test FAILS (reward is `{ kind: 'skin', skinId: 'koi' }` because `unownedOf(..., null)` accepts any tier). The other two already PASS after Task 3 (tier filter excludes `epic` when a rarity is rolled); they stay as regression guards.

- [ ] **Step 4: Implement** - `src/meta/marbleMachine.ts`, replace the `unownedOf` const:

```ts
// SKA-R18 the marble machine pays out only these tiers; Epic skins are shop-only (odds and duplicate value: later owner scope).
const MARBLE_TIERS: readonly string[] = ['common', 'rare'] satisfies readonly WonRarity[];
const unownedOf = (state: MarbleState, skins: SkinsConfig, rarity: WonRarity | null): string[] =>
  skinIds(skins).filter(id => {
    const tier = skinRarity(skins, id);
    return id !== DEFAULT_SKIN && MARBLE_TIERS.includes(tier) && (rarity === null || tier === rarity) && !state.ownedSkins.includes(id);
  });
```

- [ ] **Step 5: Run**

Run: `npx vitest run tests/meta/marbleMachine.test.ts tests/game/marbleView.test.ts tests/qa/marble-s5-payout.qa.test.ts`
Expected: PASS (all existing marble tests unchanged).

- [ ] **Step 6: Commit** (full `npm test` + `npm run typecheck`)

```bash
git add src/meta/marbleMachine.ts tests/meta/marbleMachine.test.ts
git commit -m "fix(marble): the Mystery never awards an Epic skin, debug force included (SKA-R18)"
```

---

### Task 5: Game art reads the skin list; lookups by string id (SKA-R15)

**Files:**
- Modify: `src/game/art/skins.ts` (whole file)
- Modify: `src/game/art/capyRig.ts:3,181,199`, `src/game/art/heroSvg.ts:3,73,106`, `src/game/render/biomePalette.ts:1,29`, `src/game/render/jellyBodyModel.ts:2,213`, `src/game/render/snake.ts:4,85`, `src/game/scenes/GameScene.ts:10,130,159,186`
- Test: `tests/game/skins.test.ts` (new test + lines 7, 45-48), `tests/game/jellyBodyModel.test.ts` (lines 3, 33, 41-47)

**Interfaces:**
- Consumes: `parseSkinList`, `SkinProfile`, `SkinMarking` from `src/core`.
- Produces (`src/game/art/skins.ts`): `SKIN_PROFILES: readonly SkinProfile[]`, `SKIN_IDS: readonly string[]`, `type SkinId = string`, `isSkinId(id: string): boolean`, `skinProfile(id: SkinId): SkinProfile`, `SKIN_PALETTES: Readonly<Record<string, SkinPalette>>`, `skinPalette(id): SkinPalette`, `SkinBodyArt = Omit<SkinBodySpec, 'marking' | 'rare'>`, `SKIN_BODY: Readonly<Record<string, SkinBodyArt>>`, `skinBody(id): SkinBodySpec` (cached object), `skinEffects(id): { eat: boolean; trail: boolean }` (cached), `activeSkin`, `setActiveSkin` unchanged. `SKIN_EFFECTS` is removed.

- [ ] **Step 1: GitNexus.** `mcp__gitnexus__context` on `drawSnake` (`render/snake.ts`), `boardLook`, the jelly body builder in `jellyBodyModel.ts` (the function containing line 213), `GameScene.create`; `impact` on `isSkinId` (expect MEDIUM, 6 direct).

- [ ] **Step 2: Write the failing test** - in `tests/game/skins.test.ts` change line 7 to
`import { SKIN_BODY, SKIN_IDS, SKIN_PALETTES, SKIN_PROFILES, activeSkin, isSkinId, setActiveSkin, skinBody, skinEffects, skinPalette, skinProfile } from '../../src/game/art/skins';`
and add inside `describe('ART-003 skins', ...)`:

```ts
  it('SKA-R15 skin ids and profiles come from config skins.list', () => {
    expect(SKIN_PROFILES).toEqual(parseBalance(structuredClone(json)).skins.list);
    expect([...SKIN_IDS]).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy']);
    expect(isSkinId('capy')).toBe(true); expect(isSkinId('dragon')).toBe(false);
    expect(skinProfile('capy').fidgets).toBe(1);
    expect(skinProfile('dragon').id).toBe('snake');
  });
  it('SKA-R15 palettes, body and effects are lookups by string id; unknown ids fall back to snake', () => {
    expect(skinPalette('ginger')).toBe(SKIN_PALETTES.ginger);
    expect(skinPalette('dragon')).toBe(SKIN_PALETTES.snake);
    expect(skinBody('capy')).toMatchObject({ ...SKIN_BODY.capy, marking: 'spineDots', rare: true });
    expect(skinBody('ginger')).toMatchObject({ marking: 'tabby', rare: false });
    expect(skinBody('dragon')).toBe(skinBody('snake'));
    expect(skinBody('pup')).toBe(skinBody('pup')); // cached: no allocation per frame
    expect(skinEffects('dragon')).toEqual({ eat: false, trail: false });
  });
```

Replace the old R25 test body (lines 45-48):

```ts
  it('MEC-011-R25 SKA-R15 only the rare skin has effects (from its fx profile)', () => {
    expect(skinEffects('capy')).toEqual({ eat: true, trail: true });
    for (const skin of ['snake', 'ginger', 'pup', 'tuxedo']) expect(skinEffects(skin)).toEqual({ eat: false, trail: false });
  });
```

In `tests/game/jellyBodyModel.test.ts`: line 3 `import { SKIN_IDS, skinBody } from '../../src/game/art/skins';`, line 33 `const spec = skinBody(id);`, lines 41-47 replace every `SKIN_BODY.<id>.` with `skinBody('<id>').` (e.g. `expect(skinBody('ginger').marking).toBe('tabby');`).

- [ ] **Step 3: Run to see it fail**

Run: `npx vitest run tests/game/skins.test.ts tests/game/jellyBodyModel.test.ts`
Expected: FAIL, `SKIN_PROFILES` / `skinBody` / `skinEffects` are not exported.

- [ ] **Step 4: Implement `src/game/art/skins.ts`.** New file content, in this order:

```ts
// ART-003 skin layer: ids and palettes. A skin changes shapes and colours, never the ART-001 anchors. Pure, no Phaser.
import balanceJson from '../../../config/balance.json';
import { parseSkinList, type SkinMarking, type SkinProfile } from '../../core';
export type { SkinMarking } from '../../core';

// SKA-R15 the skin list is data: ids, tiers and profiles come from config/balance.json skins.list (validated at import).
export const SKIN_PROFILES: readonly SkinProfile[] = parseSkinList(balanceJson.skins.list, 'skins.list');
export const SKIN_IDS: readonly string[] = SKIN_PROFILES.map(p => p.id);
/** SKA-R15 a skin id is any id listed in skins.list (no hardcoded union). */
export type SkinId = string;
/** ART-003 / MEC-011-R5 the default skin; every lookup falls back to it. */
const FALLBACK_SKIN: SkinId = 'snake';
export const isSkinId = (id: string): boolean => SKIN_IDS.includes(id);
const PROFILE_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, p]));
/** SKA-R15 the profile of a listed skin; unknown ids get the default skin's profile. */
export const skinProfile = (id: SkinId): SkinProfile => PROFILE_BY_ID.get(id) ?? PROFILE_BY_ID.get(FALLBACK_SKIN)!;
```

Then keep the `SkinPalette` interface and the five palette literals exactly as today (current lines 6-51); change only the declaration line 18 to `export const SKIN_PALETTES: Readonly<Record<string, SkinPalette>> = {`. After the closing `};` add:

```ts
/** SKA-R15 head palette lookup by id (art data stays in code, keyed by id). */
export const skinPalette = (id: SkinId): SkinPalette => SKIN_PALETTES[id] ?? SKIN_PALETTES[FALLBACK_SKIN]!;
```

Delete the old `export type SkinMarking = ...` line (now re-exported from core). Keep `interface SkinBodySpec` unchanged (it still has `marking` and `rare`), then:

```ts
/** BODY-JELLY-R2 body art per skin; marking and the rare flag come from the skins.list profile (SKA-R15). */
export type SkinBodyArt = Omit<SkinBodySpec, 'marking' | 'rare'>;

// MEC-011-R4 / BODY-JELLY-R2 in-run D3 jelly body colours and per-skin traits (from jelly-d3-all-skins.html).
export const SKIN_BODY: Readonly<Record<string, SkinBodyArt>> = {
  snake: {
    body: '#5468D4', bodyB: '#6378E6', head: '#7F95F0', belly: '#A6B6F7', tip: '#C3CEFA',
    pattern: '#3446A8', stripe: '#FFFFFF', outline: '#2B3A8F', outlineStorm: '#C3CEFA',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true,
  },
  ginger: {
    body: '#F6A04D', bodyB: '#F8AB5E', head: '#FFB866', belly: '#FFE2BF', tip: '#FFF4E3',
    pattern: '#C46818', stripe: '#FFFFFF', outline: '#7A3E12', outlineStorm: '#FFE2BF',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true,
  },
  pup: {
    body: '#E9C48F', bodyB: '#F0CFA0', head: '#F4D9AE', belly: '#FFF3DC', tip: '#A86D3E',
    pattern: '#A86D3E', stripe: '#FFFFFF', outline: '#6B4423', outlineStorm: '#FFF3DC',
    wagFreq: 14.5, wagAmpFrac: 0.139, tipBelly: true,
  },
  tuxedo: {
    body: '#4A5266', bodyB: '#535C73', head: '#59627A', belly: '#8B95AE', tip: '#FFFFFF',
    pattern: '#2F3647', stripe: '#FFFFFF', outline: '#1B1F2A', outlineStorm: '#E8ECF5',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: false,
  },
  capy: {
    body: '#C79A6B', bodyB: '#D4A879', head: '#D9AE80', belly: '#F1DCC0', tip: '#F1DCC0',
    pattern: '#FFE66D', stripe: '#FFFFFF', outline: '#4A2E1B', outlineStorm: '#F1DCC0',
    wagFreq: 7.0, wagAmpFrac: 0.111, tipBelly: true,
  },
};

// SKA-R15 merged body spec per listed skin, built once (drawn every frame: no allocation per call).
const BODY_BY_ID = new Map<SkinId, SkinBodySpec>(SKIN_PROFILES.map(p => [p.id, {
  ...(SKIN_BODY[p.id] ?? SKIN_BODY[FALLBACK_SKIN]!), marking: p.marking, rare: p.tier !== 'common',
}]));
/** SKA-R15 body spec lookup by id: art colours + profile marking / rare flag; unknown ids fall back to snake. */
export const skinBody = (id: SkinId): SkinBodySpec => BODY_BY_ID.get(id) ?? BODY_BY_ID.get(FALLBACK_SKIN)!;

// MEC-011-R25 / SKA-R15 presentation effect flags derive from the profile fx (Common skins have none).
const EFFECTS_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, { eat: p.fx.eat !== undefined, trail: p.fx.trail !== undefined }]));
export const skinEffects = (id: SkinId): { eat: boolean; trail: boolean } => EFFECTS_BY_ID.get(id) ?? EFFECTS_BY_ID.get(FALLBACK_SKIN)!;

let current: SkinId = FALLBACK_SKIN;
// ART-003 the one place that says which skin is drawn; set from the save at boot and when the player equips (MEC-011-R9).
export const activeSkin = (): SkinId => current;
export function setActiveSkin(id: string): void { current = isSkinId(id) ? id : FALLBACK_SKIN; }
```

(The removed `marking` / `rare` values are now in `config/balance.json`: snake none, ginger tabby, pup spots, tuxedo none, capy spineDots + rare. Double-check against `git show HEAD:src/game/art/skins.ts` that no colour changed.)

- [ ] **Step 5: Callers.**
- `capyRig.ts:3` -> `import { SKIN_PALETTES, skinPalette, type SkinId, type SkinPalette } from './skins';` ; line 181 `const P = skinPalette(skin), x = EXPRESSIONS[e], m = ART.muzzle, o = P.outline;` ; line 199 `const P = skinPalette(skin);` (line 40 `CAPY = SKIN_PALETTES.capy` stays).
- `heroSvg.ts:3` -> `import { skinPalette, type SkinId } from './skins';` ; lines 73 and 106 `const P = skinPalette(skin);`
- `biomePalette.ts:1` -> `import { skinBody, activeSkin, type SkinId } from '../art/skins';` ; line 29 `..., s = skinBody(skin);`
- `jellyBodyModel.ts:2` -> `import { skinBody, type SkinId } from '../art/skins';` ; line 213 `const skinSpec = skinBody(skin);`
- `snake.ts:4` -> `import { skinBody } from '../art/skins';` ; line 85 `const skinSpec = skinBody(skinId);`
- `GameScene.ts:10` -> `import { activeSkin, skinEffects } from '../art/skins';` ; lines 130, 159, 186 replace `SKIN_EFFECTS[activeSkin()]` with `skinEffects(activeSkin())`.

- [ ] **Step 6: Run**

Run: `npx vitest run tests/game/skins.test.ts tests/game/jellyBodyModel.test.ts tests/game/jellyBodyRender.test.ts tests/game/biomePalette.test.ts tests/game/boardContrast.test.ts tests/game/capyRig.test.ts tests/game/heroSvg.test.ts tests/game/skinFxModel.test.ts`
Expected: PASS (`boardContrast` still sees 5 ids).

- [ ] **Step 7: Typecheck.** `npm run typecheck`. Expected fallout and the fix for each: (a) a `Record<SkinId, ...>` literal - fine as is; (b) code that relied on `isSkinId` narrowing a non-string to `SkinId` - the argument is already `string`, drop any cast; (c) an import of `SKIN_EFFECTS` - use `skinEffects(id)`. Do not reintroduce a literal union of ids.

- [ ] **Step 8: Commit** (full `npm test` + `npm run typecheck`)

```bash
git add src/game/art/skins.ts src/game/art/capyRig.ts src/game/art/heroSvg.ts src/game/render src/game/scenes/GameScene.ts tests/game/skins.test.ts tests/game/jellyBodyModel.test.ts
git commit -m "feat(skins): skin ids and profiles from skins.list; palette/body/effects lookups by id (SKA-R15)"
```

---

### Task 6: Rig registry derived from `rig: true` (SKA-R15)

**Files:**
- Modify: `src/game/art/snakeRigModel.ts:3,9-37`
- Test: `tests/game/snakeRigModel.test.ts:183-195` + new test

**Interfaces:**
- Consumes: `SKIN_PROFILES`, `SkinId` (Task 5).
- Produces: `RIGGED_SKINS: readonly string[]` (skins.list order), `type RiggedSkinId = string`, `rigEntryFor(id: string): SkinRigEntry`, `SKIN_RIG_REGISTRY: Readonly<Record<string, SkinRigEntry>>`, `isRiggedSkin(skin: SkinId): boolean`, `skinRigEntry(skin: SkinId): SkinRigEntry | null`.

- [ ] **Step 1: GitNexus.** `mcp__gitnexus__impact` on `isRiggedSkin` (expect CRITICAL, 7 direct, 14 flows as in the Blast radius; if the set differs, stop and report) and `context` on `SnakeRig.preload`, `MetaBgScene.initSnakeHeroOverlay`.

- [ ] **Step 2: Write the failing test** - in `tests/game/snakeRigModel.test.ts`, add `rigEntryFor` to the `snakeRigModel` import and `import { SKIN_PROFILES } from '../../src/game/art/skins';`. Change line 184 to `expect(RIGGED_SKINS).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy']);` and line 185 to `for (const skin of ['snake', 'ginger', 'pup', 'tuxedo', 'capy']) {`. Add:

```ts
  it('SKA-R15 RIGGED_SKINS and SKIN_RIG_REGISTRY are derived from skins.list rig: true', () => {
    expect(RIGGED_SKINS).toEqual(SKIN_PROFILES.filter(p => p.rig).map(p => p.id));
    expect(Object.keys(SKIN_RIG_REGISTRY)).toEqual([...RIGGED_SKINS]);
    expect(rigEntryFor('koi')).toEqual({ skin: 'koi', key: 'rig/koi', skeleton: 'rigs/koi/koi.json', atlas: 'rigs/koi/koi.atlas' });
    expect(isRiggedSkin('dragon')).toBe(false);
    expect(skinRigEntry('dragon')).toBeNull();
  });
```

- [ ] **Step 3: Run to see it fail**

Run: `npx vitest run tests/game/snakeRigModel.test.ts`
Expected: FAIL - order `tuxedo`/`pup` differs and `rigEntryFor` is not exported.

- [ ] **Step 4: Implement** - in `snakeRigModel.ts` line 3 becomes `import { SKIN_PROFILES, type SkinId } from './skins';` and lines 9-37 become:

```ts
/** ANIM-CAT-R1 / SKA-R15 skins backed by an animated Rigby2D head rig: every skins.list profile with rig: true, in list order. */
export const RIGGED_SKINS: readonly string[] = SKIN_PROFILES.filter(p => p.rig).map(p => p.id);
export type RiggedSkinId = string;

export interface SkinRigEntry {
  readonly skin: RiggedSkinId;
  readonly key: string;
  readonly skeleton: string;
  readonly atlas: string;
}

/** SKA-R15 rig assets follow the delivery contract public/rigs/<id>/<id>.json|.atlas (spec 8.1). */
export function rigEntryFor(id: string): SkinRigEntry {
  return { skin: id, key: `rig/${id}`, skeleton: `rigs/${id}/${id}.json`, atlas: `rigs/${id}/${id}.atlas` };
}

/** ANIM-CAT-R1 / SKA-R15 per-skin Rigby2D cache keys and asset URLs, derived from the list. */
export const SKIN_RIG_REGISTRY: Readonly<Record<string, SkinRigEntry>> =
  Object.fromEntries(RIGGED_SKINS.map(id => [id, rigEntryFor(id)]));

/** ANIM-CAT-R1 true when a skin has a registered Rigby2D rig. */
export function isRiggedSkin(skin: SkinId): boolean {
  return RIGGED_SKINS.includes(skin);
}

/** ANIM-CAT-R1 look up the Rigby2D asset entry for a skin, or null for static skins. */
export function skinRigEntry(skin: SkinId): SkinRigEntry | null {
  return SKIN_RIG_REGISTRY[skin] ?? null;
}
```

`resolveSkinRigConfig` and the rest of the file stay unchanged.

- [ ] **Step 5: Run**

Run: `npx vitest run tests/game/snakeRigModel.test.ts tests/game/snakeRig.test.ts tests/game/snakeRigMeta.test.ts tests/game/dom/metaSnakeHero.test.ts tests/game/phaserPort.test.ts tests/game/boot.test.ts` then `npm run typecheck`
Expected: PASS. Typecheck fallout is limited to places that narrowed with `isRiggedSkin` into `RiggedSkinId` (now both `string`): no change needed beyond removing casts, if any.

- [ ] **Step 6: Commit** (full `npm test` + `npm run typecheck`)

```bash
git add src/game/art/snakeRigModel.ts tests/game/snakeRigModel.test.ts
git commit -m "feat(skins): rig registry derived from skins.list rig: true (SKA-R15)"
```

---

### Task 7: Real-config guards - coverage, rig clips, no `hurt` (SKA-R15, R16, R17)

**Files:**
- Create: `tests/game/skinProfiles.test.ts` (location named in spec section 9)

**Interfaces:**
- Consumes: `skinTierProblems` (Task 2), `SKIN_PROFILES`, `SKIN_PALETTES`, `SKIN_BODY` (Task 5), `SNAKE_RIG_ANIMS`, `RIGGED_SKINS` (Task 6), `en` from `src/game/i18n/en.ts`, `readRepoText` from `tests/game/dom/readText.ts`.

These are guard tests on data delivered in Tasks 3-6, so they pass on first run. Step 3 proves they bite.

- [ ] **Step 1: Write the tests** - `tests/game/skinProfiles.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import json from '../../config/balance.json';
import { parseBalance } from '../../src/core';
import { skinTierProblems } from '../../src/core/skinProfiles';
import { SKIN_BODY, SKIN_PALETTES, SKIN_PROFILES } from '../../src/game/art/skins';
import { RIGGED_SKINS, SNAKE_RIG_ANIMS } from '../../src/game/art/snakeRigModel';
import { en } from '../../src/game/i18n/en';
import { readRepoText } from './dom/readText';

/** SKA-R16 / spec section 10 S1: capy's fidget_1 arrives in S3; until then its rig JSON is checked for the base clips only. Remove 'capy' in S3. */
const FIDGET_CLIPS_PENDING_S3: ReadonlySet<string> = new Set(['capy']);
const fidgetClips = (n: number): string[] => Array.from({ length: n }, (_, i) => `fidget_${i + 1}`);
const rigClips = async (id: string): Promise<string[]> => {
  const rig = JSON.parse(await readRepoText(`public/rigs/${id}/${id}.json`)) as { animations?: Record<string, unknown> };
  return Object.keys(rig.animations ?? {});
};
const sorted = (xs: Iterable<string>): string[] => [...xs].sort();

describe('SKA S1 skin profiles on the shipped config', () => {
  const list = parseBalance(structuredClone(json)).skins.list;

  it('SKA-R16 every shipped profile meets its tier rules', () => {
    for (const p of list) expect([p.id, skinTierProblems(p)]).toEqual([p.id, []]);
  });
  it('SKA-R15 S1 ships the five existing skins from data; capy is Rare with 1 fidget', () => {
    expect(list.map(p => p.id)).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy']);
    expect(list.filter(p => p.tier !== 'common').map(p => [p.id, p.tier, p.fidgets])).toEqual([['capy', 'rare', 1]]);
    expect(SKIN_PROFILES).toEqual(list);
  });
  it('SKA-R15 every listed id has a head palette, body art and English name, perk and hero label', () => {
    const keys = new Set(Object.keys(en));
    for (const { id } of list) {
      expect([id, SKIN_PALETTES[id] !== undefined, SKIN_BODY[id] !== undefined]).toEqual([id, true, true]);
      for (const key of [`skin.${id}.name`, `skin.${id}.perk`, `a11y.hero.${id}`]) expect([key, keys.has(key)]).toEqual([key, true]);
    }
  });
  it('SKA-R15 the code tables hold no id that is missing from skins.list', () => {
    const ids = sorted(list.map(p => p.id));
    expect(sorted(Object.keys(SKIN_PALETTES))).toEqual(ids);
    expect(sorted(Object.keys(SKIN_BODY))).toEqual(ids);
  });
  it('SKA-R16 every rigged skin JSON has the 6 base clips plus its fidgets (capy fidget pending S3)', async () => {
    expect(RIGGED_SKINS.length).toBeGreaterThan(0);
    for (const p of list.filter(q => q.rig)) {
      const clips = await rigClips(p.id);
      const need = [...SNAKE_RIG_ANIMS, ...(FIDGET_CLIPS_PENDING_S3.has(p.id) ? [] : fidgetClips(p.fidgets))];
      expect([p.id, need.filter(c => !clips.includes(c))]).toEqual([p.id, []]);
    }
  });
  it('SKA-R17 no clip is named hurt: not in SNAKE_RIG_ANIMS and not in any rig JSON', async () => {
    expect(SNAKE_RIG_ANIMS).toEqual(['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied']);
    for (const id of RIGGED_SKINS) expect([id, (await rigClips(id)).includes('hurt')]).toEqual([id, false]);
  });
});
```

- [ ] **Step 2: Run**

Run: `npx vitest run tests/game/skinProfiles.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 3: Prove the guards bite (do not commit these edits).**
  - Change `FIDGET_CLIPS_PENDING_S3` to `new Set<string>()` -> the R16 rig test FAILS with `['capy', ['fidget_1']]`. Restore.
  - In `config/balance.json` change capy `"fidgets": 1` to `0` -> the whole file FAILS at import with `capy, SKA-R16`. Restore.
  - `git diff --stat` shows only the new test file.

- [ ] **Step 4: Commit** (full `npm test` + `npm run typecheck`)

```bash
git add tests/game/skinProfiles.test.ts
git commit -m "test(skins): shipped skin profiles, code-table coverage, rig clip lists, no hurt clip (SKA-R15..R17)"
```

---

### Task 8: No visible change + scope check

**Files:** none (verification only; screenshots in git-ignored `tmp/qa/ska-s1/after/`).

- [ ] **Step 1: Full suite.** `npm test` then `npm run typecheck`. Both green. Test count = baseline (Task 0) + new tests.

- [ ] **Step 2: Production build.** `npm run build`. Expected: success, no new warnings about `balance.json`.

- [ ] **Step 3: Frames.** `npm run dev -- --port 5182 --strictPort`, open `http://localhost:5182/?debug=1`, open DevTools console. Repeat every frame from Task 0 Step 4 into `tmp/qa/ska-s1/after/`. Check: console has no errors or warnings; Characters shows 5 tokens in the same order with the same prices (snake Default, ginger/pup/tuxedo 300, capy 800, Rare chip); each preview plays the rig idle and reacts to a tap; a capy run shows gold sparks on eat, the leaf trail and spine dots; ginger tabby, pup spots; death card plays `dead`. Compare before/after side by side; any difference is a bug.

- [ ] **Step 4: Save compatibility.** With a save made on `version/v0.4` that owns `ginger` and `capy` and equips `capy` (make it in Task 0, or reuse the dev browser profile), reload on this branch: owned set, equipped skin and coins are unchanged.

- [ ] **Step 5: Art preview.** `http://localhost:5182/?artPreview=1` (BootScene `isArtPreview`; check the exact query in `src/game/scenes/BootScene.ts` if this does not open) cycles all 5 skins as before.

- [ ] **Step 6: GitNexus scope check.** Run `mcp__gitnexus__detect_changes` (compare against `version/v0.4`). Every changed symbol must appear in the Blast radius table; write one line for the verify report: "detect_changes: N symbols, all in plan" or list the extras and why.

- [ ] **Step 7: Independent visual review** (spec section 9 DoD): hand the before/after folders to the lead for a reviewer that did not write the code. Do not merge before it passes.

---

### Task 9: Docs, memory, hand-off

**Files:**
- Modify: `docs/specs/mechanics/MEC-011-skins.md`, `docs/CODEMAP.md`, `docs/DECISIONS.md`, `CHANGELOG.md`, `docs/STATUS.md`

- [ ] **Step 1: MEC-011** (spec section 0: "MEC-011 receives the final rules when each slice is implemented").
  - R1: rarity list becomes `default`, `common`, `rare`, `epic`.
  - R2 becomes: "Each skin's profile (id, tier, rig, marking, fx, sfx, fidgets) lives in `config/balance.json` `skins.list` in shop order; prices per tier in `skins.prices` (`common` 300, `rare` 800, `epic` 2000), never per skin; names and perk lines live in the i18n catalogues. No number in code." Code column: `src/core/skinProfiles.ts` (`parseSkinList`, `skinTierProblems`), `src/core/balance.ts` (`SPEC.skins`), `src/meta/skins.ts` (`skinRarity`, `skinPrice`, `skinIds`), `tests/core/skinProfiles.test.ts`, `tests/meta/skins.test.ts`.
  - R12: "balance order" -> "`skins.list` order".
  - R25: "Effect flags derive from the profile `fx` (`skinEffects(id)`: `eat` / `trail` are true when `fx.eat` / `fx.trail` is set). Common and default skins have neither." Code: `src/game/art/skins.ts` (`skinEffects`).
  - New section after section 2, `## 2b. Skin data and tiers (SKA S1)`, a table with rows SKA-R15 (list is data, ids/registry derived, lookups by string id), SKA-R16 (tier rules; enforced by `parseBalance`; rig JSON clip check, capy fidget pending S3), SKA-R17 (no `hurt` clip), SKA-R18 (epic price key; marble pays common/rare only, debug force included) - each row copying the rule text from the SKA spec 6.4 and listing code + tests from this plan.
  - Section 3: replace the `skins` line with `` `skins`: `{ list: [ {id, tier, rig, marking, fx, sfx, fidgets, tailTip?} x5 ], prices: { common: 300, rare: 800, epic: 2000 }, debugGrant: 500 }` ``.
  - Section 4: "Epic skins" -> "Epic skins in the marble machine (SKA-R18: shop-only)".
  - Status line: add "SKA S1 implemented (`feat/ska-s1-skin-data`)".

- [ ] **Step 2: CODEMAP.**
  - Add a row: `` | `src/core/skinProfiles.ts` | SKA-R15/R16 skin profiles: `SkinProfile`, tiers, markings, `parseSkinList` (shape of `config/balance.json` `skins.list`), `skinTierProblems` (per-tier rules); used by `parseBalance` and `src/game/art/skins.ts`. Tests: `tests/core/skinProfiles.test.ts`, `tests/game/skinProfiles.test.ts`. | ``
  - Balance config row (line 14): append "; `skins.list` skin profiles validated by `parseSkinList` (SKA-R15/R16)".
  - `src/game/art/snakeRig*.ts` row (line 35): "`RIGGED_SKINS`" -> "`RIGGED_SKINS` / `SKIN_RIG_REGISTRY` derived from `skins.list` `rig: true` (SKA-R15)".
  - `src/meta/` row (line 70): add `skinIds` to the skins.ts list and "marble pays common/rare only (SKA-R18)" to marbleMachine.ts.

- [ ] **Step 3: DECISIONS** - append one entry dated the implementation day, topic "SKA S1 skin data", with: snake listed as `tier: common` (Common rules) while `skinRarity` keeps `default` by id; tier rules enforced at `parseBalance` (boot fails on a bad profile) as well as tested; `fx` values are FX id strings (`star4`, `leaf`) until S3 defines R19 FX ids; `balance.skinAnim` deferred to S2 (no S1 consumer); `SkinId` kept as a `string` alias to avoid touching 20 files; `RIGGED_SKINS` order now follows the list; Epic counts as `rare` for `SkinBodySpec.rare` (tip sparkle, pop colour).

- [ ] **Step 4: CHANGELOG** under `## [Unreleased]` (top):

```
- feat(skins): SKA S1 - the skin list is data (`skins.list` profiles: tier, rig, marking, fx, sfx, fidgets) with per-tier validation; ids, rig registry, palettes/body/effects lookups derived from it; `skins.prices.epic` 2000; the marble machine never awards an Epic skin (debug force included). No visible change (SKA-R15..R18).
```

- [ ] **Step 5: STATUS** (keep <= 60 lines): Skins item in "Now" -> "SKA S1 done on `feat/ska-s1-skin-data` (data-driven list, tiers, epic price key), waiting for review/merge; next S2 (state machine, fallbacks, rig loader)". Add one "Last session summary" line.

- [ ] **Step 6: Final gate and commit.** `npm test` then `npm run typecheck` (both green), then:

```bash
git add docs/specs/mechanics/MEC-011-skins.md docs/CODEMAP.md docs/DECISIONS.md CHANGELOG.md docs/STATUS.md
git commit -m "docs(skins): MEC-011 gets SKA-R15..R18; CODEMAP, DECISIONS, CHANGELOG, STATUS for SKA S1"
```

- [ ] **Step 7: Hand-off.** Report to the lead: branch, commit list, test counts before/after, `detect_changes` line, frame folders. The lead merges (`git checkout version/v0.4 && git merge --no-ff feat/ska-s1-skin-data`) after review, then refreshes GitNexus in the background (`node .gitnexus/run.cjs analyze --index-only --workers 2`). Workers do not push or merge.

---

## Self-review

- Spec coverage: R15 (Tasks 1, 3, 5, 6, 7), R16 (Tasks 2, 3, 7; capy rig fidget check deferred per section 10), R17 (Task 7), R18 (Tasks 3, 4). Section 7 per-skin `tailTip` shape (Task 1); the rest of section 7 has no S1 consumer (deferred, open question 8). Section 9 DoD items: tests, typecheck, no console errors, MEC-011, CODEMAP, CHANGELOG, independent visual review (Tasks 8-9).
- Names used across tasks: `parseSkinList`, `skinTierProblems`, `TIER_FIDGETS`, `SkinProfile`, `SkinTier`, `skinIds`, `skinsFixture`, `SHIPPED_SKINS`, `EPIC_FIXTURE`, `SKIN_PROFILES`, `skinProfile`, `skinPalette`, `skinBody`, `skinEffects`, `rigEntryFor` - each defined once, in the task listed under "Produces".

## Open questions / spec ambiguities (not resolved by guessing)

1. The brief names `SKIN_NAMES` in `src/game/text.ts`; it is in `src/core/balance.ts:269` (validation list). `text.ts` has no skin table (names are i18n keys). The plan deletes the balance one.
2. Snake's tier value: spec section 4 says "default (Common rules)". The plan writes `"tier": "common"` and keeps `default` as an id rule in `skinRarity` (unchanged behaviour). Alternative: a `default` tier in the schema.
3. What an `fx.*` value is: R15 says "FX ids", R19 defines an FX id as `{ shape, colour, count, ... }` with defaults in `balance.juice.skinFx`, section 4 gives shape + colour. S1 stores plain strings (`star4`, `leaf`) and validates only non-empty; S3 must define the real format.
4. `fx.eatPop` and `fx.unlock`: R20 describes them as behaviours (ring, burst at the hero), not shapes. What value goes in them?
5. R16 lists only positive rules for Rare. Should Rare also forbid `tailTip`, an Epic marking, own SFX and `fx.death` / `eatPop` / `unlock` (the ladder in section 5 implies it)? The plan enforces R16 literally.
6. Tier rules are enforced in `parseBalance` (a bad profile stops boot) as well as in tests; R16 only says "validation tests". Confirm fail-fast at boot is wanted.
7. Section 7 gives a default `tailTip` `{ 0.6, 8, 1.2, 18, 150, 35, 300 }` but R16 requires `tailTip` on every Epic profile. Where do the defaults live (a `skinAnim.tailTip` block, or only as authoring guidance)? Not needed until S4.
8. `balance.skinAnim` (section 7): none of its keys has an S1 consumer, so the plan defers the block to S2 (YAGNI). Confirm, since the brief says "config shape (section 7) as far as S1 needs it".
9. Does Epic count as `rare` for `SkinBodySpec.rare` (Rare tip sparkle, `RARE_POP_COLOR`)? The plan says yes (`tier !== 'common'`), invisible in S1.
10. R16 rig check: capy's JSON has extra clips (`leaf_poke`, `leaf_annoyed`, `sniffle`). The plan allows extra clips and checks only required ones.
11. `src/meta/skins.ts` gets its first import from `src/core` (type-only `SkinTier`). Both are pure layers; confirm this direction is allowed by `docs/ARCHITECTURE.md` (not opened, budget).
12. The spec branch merge (Task 0) needs the owner's go: STATUS (2026-12-13) still says "waiting for owner spec review".
13. R16's "missing optional asset at runtime falls back to base behaviour without a crash or console error" has no S1 asset path (no optional assets exist yet); covered only by the lookup fallbacks to `snake`. Real coverage belongs to S2-S4.
