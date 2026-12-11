# Marble machine S4 - reveal, sparks, auto-fire, Reduce Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Mystery win becomes a big moment (capsule wobble, pop, skin card with Equip / Nice!, or an "OWNED -> +N coins" card for a duplicate); hits spark; a new skin plays its own fanfare; holding PUSH auto-fires; Reduce Motion skips the flight; the two S3 launch carry-overs are fixed; the synchronous sim is measured under CPU throttling.

**Architecture:** The outcome is still rolled and saved at the press (`session.shoot()`, MM-R13). `marbleScreen.ts` keeps shot coordination (fire, flight, land, repeat). Two new DOM modules carry the new UI state: `pushGesture.ts` (one activation path per PUSH gesture) and `marbleReveal.ts` (the modal reveal). Pure additions: `duplicateShowcase` (view model) and `hitContactPoint` (replay model). The sim stays synchronous behind one `solveShot` function unless Task 3's numbers say otherwise.

**Tech Stack:** TypeScript strict, DOM screens (no Phaser), Matter via `marbleSim.ts`, Vitest + happy-dom with `FakeClock`, Web Audio synth, Node + Chrome DevTools Protocol for the bench (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 S4 (MM-R40..R47) plus MM-R4, R8, R11, R13, R21, R24..R27. Player-facing parts approved by the owner 2026-12-11 (reveal option A; duplicate must show "converted to coins"). Technical choices: lead, after independent Codex + Sonnet reviews (DECISIONS 2026-12-11).

## Global Constraints

- All repository text in English. Requirement IDs (`MM-Rxx`) in every new test name and a one-line comment at each main implementing function.
- No magic numbers: timings / counts in `config/balance.json` `ui.marble` (type + validator in `src/core/balance.ts`); geometry in `src/game/marble/marbleLayout.ts`.
- `replayModel.ts` and `marbleView.ts` stay pure: no DOM, no Phaser, no Matter imports (type-only imports allowed).
- DOM screens never import Phaser.
- Keep each file's existing line endings (`marbleLayout.ts`, `synth.ts` are CRLF; `marbleScreen.ts`, `marble.css`, `balance.json` are LF). Use the Edit tool, never a PowerShell read/write round trip.
- GitNexus first (`node .gitnexus/run.cjs context <symbol>` from the main repo `D:\Working\ASOL\NOZVI\NOZVI-GAME-03`) before grep, for code questions.
- Windows Vitest: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <path>`. While working run only the touched tests (+ `npm run typecheck` when types change); the lead runs the full suite + typecheck before each commit.
- Do not touch `tests/qa/`. If a QA test there breaks, list it in your report.
- Do not commit; the lead reviews and commits each task (`git commit` needs the sandbox bypass on Windows).
- Do not start a dev server or Chrome unless the task says the LEAD runs it.
- Worktree: `D:\Working\ASOL\NOZVI\NOZVI-GAME-03\.claude\worktrees\marble-s2`, branch `feat/marble-s4`.

## Blast radius (GitNexus 2026-12-11)

- `marbleScreen` (registered screen, no code callers): risk LOW outside the screen; most changes live here. Its tests: `tests/game/dom/marbleScreen.test.ts` (48 `click()` / dispatch sites; `click()` in happy-dom has `detail === 0`, i.e. keyboard activation, which stays single-shot, so those tests keep working).
- `planReplay` / `replayAt` upstream: 1 caller (`marbleScreen`), risk LOW. Task 1 changes only `aboveFrame` / visibility in the lane phase.
- `LAUNCH_RANGE` upstream: no code readers except `MARBLE_LAYOUT.launch` (sim); risk LOW for code, HIGH for behaviour (every trajectory changes) -> Task 2 re-measures reachability.
- `shotReaction` upstream: 1 caller (`land` in `marbleScreen`), GitNexus rates HIGH only because three screen flows pass through it; the function itself is unchanged (call moves to the reveal pop).
- `SfxName` / `SFX_TONES`: additive `marbleSkin`; `tests/game/synthSfx.test.ts` checks every tone.
- `MARBLE_ASSETS`: additive keys; `tests/game/marbleAssets.test.ts` checks every listed file exists under `public/marble/`.
- `balance.ui.marble`: additive keys (type ~line 161, validator ~line 373 of `src/core/balance.ts`).
- `RARITY_CLS` (`charactersScreen.ts:21`): moved to `screenParts.ts` as `rarityChipClass`; charactersScreen imports it (behaviour unchanged).

## File map

| File | Change |
|---|---|
| `src/game/marble/replayModel.ts` | T1 lane-phase layer / visibility fix; T8 `hitContactPoint` |
| `src/game/marble/marbleLayout.ts` | T2 `LAUNCH_RANGE.angleMax`; T4 asset keys; T8 `SPARK` size |
| `tests/game/marbleReplay.test.ts`, `tests/game/marbleSim.test.ts` | T1, T2, T8 |
| `tools/qa/marble-sim-bench.mjs` (new), `docs/PLAYTEST.md` | T3 |
| `config/balance.json`, `src/core/balance.ts`, `tests/core/marbleBalance.test.ts` | T4 new `ui.marble` keys |
| `src/game/flow/marbleView.ts`, `tests/game/marbleView.test.ts` | T4 `duplicateShowcase` |
| `src/game/text.ts`, `src/game/audio/synth.ts`, `public/marble/*`, `src/game/marble/marbleAssets.ts` | T4 strings, `marbleSkin`, capsule / spark art |
| `src/game/dom/screens/pushGesture.ts` (new), `tests/game/dom/pushGesture.test.ts` (new) | T5 |
| `src/game/dom/screens/marbleScreen.ts`, `src/game/dom/styles/marble.css`, `tests/game/dom/marbleScreen.test.ts` | T5, T6, T7, T8 |
| `src/game/dom/screens/marbleReveal.ts` (new), `tests/game/dom/marbleReveal.test.ts` (new) | T6 |
| `src/game/dom/screens/screenParts.ts`, `src/game/dom/screens/charactersScreen.ts` | T6 shared `rarityChipClass` |
| `docs/CODEMAP.md`, `CHANGELOG.md`, `docs/STATUS.md` | T9 (lead) |

Order: T1 -> T2 -> T3 (bench after the launch change, since tries drive cost) -> T4 -> T5 -> T6 -> T7 -> T8 -> T9. T3's verdict can insert a Worker task before T5 (see T3 Step 4).

---

### Task 1: Gate occlusion - no marble sliver at the star (MM-R46a)

Use superpowers:systematic-debugging. Root cause before fix.

**Files:**
- Modify: `src/game/marble/replayModel.ts:141-144` (lane phase of `replayAt`), `ReplayFrame` (add `visible`)
- Modify: `src/game/dom/screens/marbleScreen.ts:292-294` (`applyFrame` honours `visible`)
- Test: `tests/game/marbleReplay.test.ts`

**Interfaces:**
- Produces: `ReplayFrame.visible: boolean` (false only while the marble is fully behind the star gate art). Later tasks read `ReplayFrame` unchanged otherwise.

Context: today the lane phase sets `aboveFrame: travelled < plan.visibleLength` (centre distance to the first hidden point, `LANE_HIDDEN_FROM = 34`). Hypothesis H1 (both reviewers): the ball is a disc of radius 14, so for the last 14 px before the switch its rim already overlaps the star while still drawn ABOVE the frame -> a sliver on top of the star. Hypothesis H2 (Codex): after the switch the ball is under the frame, but the frame PNG has transparent pixels within one radius of the hidden tail, so the rim shows through before the gate mouth.

- [ ] **Step 1 (lead): confirm with a capture.** Lead runs the dev preview (`tools/marble-preview`, see its README / CODEMAP entry) or the screen at `?debug=1`, records frames around the handoff (60 fps screen capture or the preview's step mode) and notes which hypothesis shows (sliver ON TOP of the star = H1; sliver seen THROUGH the gate after the switch = H2). Write the finding in the task report. If neither matches, stop and report.

- [ ] **Step 2: write the failing test for H1** (always applies: the switch must happen before the rim reaches the star).

```ts
// tests/game/marbleReplay.test.ts (add)
it('MM-R46 the lane marble goes under the frame before its rim reaches the hidden tail', () => {
  const plan = planReplay(shot, timing, geo); // use the file's existing fixtures (shot / timing / geo)
  // find the first lane time whose travelled distance is within one radius of visibleLength
  for (let ms = timing.laneStartMs; ms < plan.boardStartMs; ms += 1) {
    const f = replayAt(plan, shot, timing, geo, ms);
    const d = Math.hypot(f.marble.x - plan.lane[geo.laneHiddenFrom][0], f.marble.y - plan.lane[geo.laneHiddenFrom][1]);
    if (f.phase === 'lane' && f.aboveFrame) expect(d).toBeGreaterThanOrEqual(geo.marbleRadius);
  }
});
```

If the file has no `shot` / `timing` / `geo` fixtures with those names, build them like `planFor` in `tests/game/dom/marbleScreen.test.ts:25-31`.

- [ ] **Step 3: run it, expect FAIL** (`npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/marbleReplay.test.ts -t "MM-R46"`).

- [ ] **Step 4: implement H1.** In the lane branch of `replayAt`:

```ts
  if (elapsedMs < plan.boardStartMs) {
    const travelled = planDistance(plan, elapsedMs - timing.laneStartMs);
    // MM-R46 switch layers while the whole disc is still before the hidden tail (centre + radius), not at the centre.
    const above = travelled + geo.marbleRadius < plan.visibleLength;
    return { phase: 'lane', marble: pointAtDistance(plan, travelled), aboveFrame: above, visible: true, springCompressed: false, ...none };
  }
```

Add `visible: true` to every other `return` in `replayAt` and `visible: boolean` to `ReplayFrame`.

- [ ] **Step 5 (only if Step 1 showed H2): hide the ball inside the masked tail.** Add a failing test first:

```ts
it('MM-R46 the marble is hidden behind the star until it is within two radii of the gate mouth', () => {
  const plan = planReplay(shot, timing, geo);
  for (let ms = timing.laneStartMs; ms < plan.boardStartMs; ms += 1) {
    const f = replayAt(plan, shot, timing, geo, ms);
    if (f.phase !== 'lane' || f.aboveFrame) continue;
    const mouth = plan.lane[plan.lane.length - 1];
    const toMouth = Math.hypot(f.marble.x - mouth[0], f.marble.y - mouth[1]);
    expect(f.visible).toBe(toMouth <= 2 * geo.marbleRadius);
  }
});
```

Then in the lane branch: `visible: above || plan.laneLength - travelled <= 2 * geo.marbleRadius`. (Distance along the lane approximates the straight distance on the short tail; the test uses the straight distance, so if it fails on the boundary, compute `toMouth` the same way in code from `pointAtDistance` and the last lane point.)

- [ ] **Step 6: honour `visible` in the screen.** `marbleScreen.ts` `applyFrame`: replace `ball.hidden = false;` with `ball.hidden = !f.visible;`.

- [ ] **Step 7: run** `tests/game/marbleReplay.test.ts` and `tests/game/dom/marbleScreen.test.ts`; expect PASS. `npm run typecheck`.

- [ ] **Step 8 (lead): re-capture** the handoff; no sliver. Commit `fix(marble): no marble sliver at the star gate (MM-R46)`.

---

### Task 2: Launch clearance - steep launches stop grazing the arch (MM-R46b)

**Files:**
- Modify: `src/game/marble/marbleLayout.ts:97` (`LAUNCH_RANGE`)
- Modify: `tests/game/marbleSim.test.ts:68-81` (angle test reads `LAUNCH_RANGE`), add an early-wall test

**Interfaces:**
- Consumes / produces: `LAUNCH_RANGE` (same shape, new `angleMax`).

- [ ] **Step 1: write the early-wall measurement test** (fails today if steep launches graze the arch).

```ts
// tests/game/marbleSim.test.ts (add inside the MEC-010 describe)
// MM-R46 no accepted shot touches a wall in its first EARLY_WALL_FRAMES frames (the arch just past the gate).
const EARLY_WALL_FRAMES = 20;
it('MM-R46 accepted shots do not graze the arch right after the gate', () => {
  let grazes = 0;
  for (const slot of [0, 1, 2, 3, 4] as const) {
    for (let seed = 0; seed < 200; seed++) {
      const r = simulateShot(slot, seed);
      if (r.hits.some(h => h.kind === 'wall' && h.frame <= EARLY_WALL_FRAMES)) grazes++;
    }
  }
  statsConsole.log(`MM-R46 early wall grazes=${grazes}/1000`);
  expect(grazes).toBe(0);
}, MEASUREMENT_TIMEOUT_MS);
```

Also change the angle test to read the constants: `expect(angle).toBeGreaterThanOrEqual(LAUNCH_RANGE.angleMin); expect(angle).toBeLessThanOrEqual(LAUNCH_RANGE.angleMax);` (import `LAUNCH_RANGE`).

- [ ] **Step 2: run it at the current range (-170..-145) and record the baseline graze count** in the report. If it is already 0, raise `EARLY_WALL_FRAMES` to 30 and re-run; if still 0, stop and report (the carry-over is not reproduced by wall hits; the lead re-checks visually).

- [ ] **Step 3: narrow the steep end.** Edit `LAUNCH_RANGE.angleMax` in 2.5-degree steps (-147.5, -150, -152.5, -155) until the graze test passes. Keep `angleMin` at -170.

- [ ] **Step 4: re-measure reachability.** Run the whole `tests/game/marbleSim.test.ts` (SEEDS_PER_SLOT seeds per slot, all land, p95 tries <= 200). Report per slot: success, mean, p95, max tries (the test logs them). If any slot fails, back off 2.5 degrees and re-run; if no angle passes both tests, stop and report.

- [ ] **Step 5: update the spec line** MM-R23 "angle -170..-145" in `docs/superpowers/specs/2026-12-10-marble-machine-design.md` to the new range, and the S3 note "p95 tries 18..30, max 62" to the new numbers.

- [ ] **Step 6 (lead):** full suite + typecheck, visual check of 10 shots on `?debug=1`, commit `fix(marble): narrower launch angle so shots clear the arch (MM-R46)`.

---

### Task 3: Sim timing bench under CPU throttling (MM-R47)

**Files:**
- Create: `tools/qa/marble-sim-bench.mjs`
- Modify: `docs/PLAYTEST.md` (new entry at the top), `docs/CODEMAP.md` (tools line) - lead

**Interfaces:**
- Produces: a verdict line in PLAYTEST: `sync kept` or `Worker needed`.

- [ ] **Step 1: write the bench script** (no dependency; Node 18+ global `fetch` / `WebSocket`; pattern from `tools/qa/shot.mjs`).

```js
// tools/qa/marble-sim-bench.mjs - MM-R47 simulateShot timing in headless Chrome under CPU throttling.
// Usage: start `npx vite --port 5182 --strictPort`, then `node tools/qa/marble-sim-bench.mjs --url http://localhost:5182/ --seeds 100`.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const url = arg('url', 'http://localhost:5182/');
const seeds = Number(arg('seeds', '100'));
const rates = String(arg('rates', '1,4,6')).split(',').map(Number);
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p => existsSync(p));
if (!chrome) { console.error('bench: no Chrome found; set CHROME_PATH'); process.exit(1); }
const port = 9800 + Math.floor(Math.random() * 100);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bench-'))}`,
  '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
      if (page) return new WebSocket(page.webSocketDebuggerUrl);
    } catch { /* Chrome not up yet */ }
    await sleep(200);
  }
  throw new Error('bench: no DevTools page');
}
const ws = await connect();
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expr => {
  const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (m.result?.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails));
  return m.result.result.value;
};

await send('Page.enable');
await send('Page.navigate', { url });
await sleep(3000);
const stats = a => { const s = [...a].sort((x, y) => x - y); const q = p => s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)];
  return { n: s.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[s.length - 1] }; };
const out = [];
for (const rate of rates) {
  await send('Emulation.setCPUThrottlingRate', { rate });
  // Fresh module instance per rate (query string) so the first call is a cold call.
  const r = await evaluate(`(async () => {
    const m = await import('/src/game/marble/marbleSim.ts?bench=${rate}');
    const t0 = performance.now(); m.simulateShot(0, 0); const cold = performance.now() - t0;
    const perSlot = {};
    for (let slot = 0; slot < 5; slot++) {
      const ms = [];
      for (let seed = 1; seed <= ${seeds}; seed++) { const t = performance.now(); m.simulateShot(slot, seed); ms.push(performance.now() - t); }
      perSlot[slot] = ms;
    }
    return { cold, perSlot };
  })()`);
  const all = Object.values(r.perSlot).flat();
  out.push({ rate, coldMs: Math.round(r.cold), warm: stats(all),
    perSlot: Object.fromEntries(Object.entries(r.perSlot).map(([k, v]) => [k, stats(v)])) });
}
console.log(JSON.stringify(out, null, 2));
ws.close(); proc.kill();
```

- [ ] **Step 2: `node --check tools/qa/marble-sim-bench.mjs`** -> no output (syntax OK). The implementer stops here.

- [ ] **Step 3 (lead): run it.** Background `npx vite --port 5182 --strictPort`, then `node tools/qa/marble-sim-bench.mjs --url http://localhost:5182/ --seeds 100`. Stop the dev server by its task id. Never at the same time as the bot, fuzz or Chrome QA.

- [ ] **Step 4 (lead): verdict.** Rule (DECISIONS 2026-12-11): 6x warm p95 <= 50 ms AND 6x warm max <= 100 ms -> `sync kept` (continue with T4). Otherwise `Worker needed`: insert a Worker-solver task before T5 (`src/game/marble/simWorker.ts`, reserve the shot before awaiting, discard stale results, repeats only after settlement) and re-plan T5 / T7 around an async `solveShot`. Write a PLAYTEST entry: date, branch, Chrome version, table rate x {cold, p50, p95, p99, max} + per-slot p95, verdict, "Redmi 12 gate pending (no phone)". Commit `docs(marble): S4 sim timing under CPU throttling (MM-R47)` with the script.

---

### Task 4: Pure helpers, config, strings, sound, art (MM-R41, R43, R44, R45)

**Files:**
- Modify: `config/balance.json:90` (`ui.marble`), `src/core/balance.ts:161` (type), `:373` (validator); test `tests/core/marbleBalance.test.ts`
- Modify: `src/game/flow/marbleView.ts` (add `duplicateShowcase`); test `tests/game/marbleView.test.ts`
- Modify: `src/game/text.ts:165` (strings)
- Modify: `src/game/audio/synth.ts:3,34` (`marbleSkin`); test `tests/game/synthSfx.test.ts`
- Copy: `docs/design/marble-machine/v1/cut/sprites-agy/{capsule-closed,capsule-open,spark-1,spark-2,spark-3,spark-4,sparkle-white}.png` -> `public/marble/{capsule-closed,capsule-open,spark-1,spark-2,spark-3,spark-4,sparkle}.png`
- Modify: `src/game/marble/marbleLayout.ts` `MARBLE_ASSETS` (+ `SPARK`), test `tests/game/marbleAssets.test.ts` (must pass unchanged)

**Interfaces:**
- Produces: `balance.ui.marble.{holdMs, autoFireGapMs, autoFireGapReducedMs, revealWobbleMs, sparkFrameMs, sparkPool}` (all `number`, `'int+'`).
- Produces: `duplicateShowcase(ownedSkins: readonly string[], rarity: WonRarity, skins: SkinsConfig, seed: number): string | null` in `marbleView.ts`.
- Produces: text keys `marble.reveal.title`, `marble.reveal.equip`, `marble.reveal.nice`, `marble.reveal.owned`, `marble.reveal.converted` (`{n}`), `marble.reveal.allOwned` (`{rarity}`).
- Produces: `SfxName` `'marbleSkin'`.
- Produces: asset keys `capsuleClosed`, `capsuleOpen`, `spark1`..`spark4`, `sparkle`; `SPARK = { size: 56, frames: 4 } as const` in `marbleLayout.ts`.

- [ ] **Step 1: failing tests.**

```ts
// tests/game/marbleView.test.ts (add)
import { duplicateShowcase } from '../../src/game/flow/marbleView';
const SKINS = { order: ['snake', 'ginger', 'capy', 'pup', 'tux'], rare: ['tux'], prices: { common: 100, rare: 300 } };
describe('MM-R41 duplicateShowcase', () => {
  it('MM-R41 picks an owned skin of the rolled rarity, never the default skin', () => {
    const owned = ['snake', 'ginger', 'capy', 'pup'];
    for (let seed = 0; seed < 50; seed++) {
      const id = duplicateShowcase(owned, 'common', SKINS, seed);
      expect(['ginger', 'capy', 'pup']).toContain(id);
    }
  });
  it('MM-R41 is deterministic and ignores the order of ownedSkins', () => {
    const a = duplicateShowcase(['snake', 'pup', 'ginger', 'capy'], 'common', SKINS, 12345);
    const b = duplicateShowcase(['capy', 'ginger', 'snake', 'pup'], 'common', SKINS, 12345);
    expect(a).toBe(b);
  });
  it('MM-R41 uses a stream derived from the seed, not the raw seed', () => {
    // over many seeds the pick must not simply be seed % n
    const owned = ['ginger', 'capy', 'pup'];
    const same = Array.from({ length: 30 }, (_, s) => duplicateShowcase(owned, 'common', SKINS, s) === ['ginger', 'capy', 'pup'][s % 3]);
    expect(same.every(Boolean)).toBe(false);
  });
  it('MM-R41 returns null when no owned skin has that rarity', () => {
    expect(duplicateShowcase(['snake', 'ginger'], 'rare', SKINS, 1)).toBeNull();
  });
});
```

```ts
// tests/core/marbleBalance.test.ts (add)
it('MM-R44 / MM-R42 / MM-R40 ui.marble has positive S4 timings', () => {
  const m = loadBalance().ui.marble;
  for (const k of ['holdMs', 'autoFireGapMs', 'autoFireGapReducedMs', 'revealWobbleMs', 'sparkFrameMs', 'sparkPool'] as const) expect(m[k]).toBeGreaterThan(0);
  expect(m.autoFireGapReducedMs).toBeGreaterThan(m.autoFireGapMs);
});
```

```ts
// tests/game/synthSfx.test.ts (add)
it('MM-R43 the skin fanfare is longer than the coin win', () => {
  const end = (n: 'marbleSkin' | 'marbleWin') => Math.max(...SFX_TONES[n].map(([, dur, , , , delay = 0]) => delay + dur));
  expect(end('marbleSkin')).toBeGreaterThan(end('marbleWin'));
});
```

(Use the import style already at the top of each test file; `loadBalance` comes from `tests/support/balance`.)

- [ ] **Step 2: run, expect FAIL** (missing export / keys / sound).

- [ ] **Step 3: implement.**

`config/balance.json` `ui.marble` - append: `"holdMs": 400, "autoFireGapMs": 250, "autoFireGapReducedMs": 700, "revealWobbleMs": 600, "sparkFrameMs": 40, "sparkPool": 4`. Add the same six keys to the `marble` type (`number`) and validator (`'int+'`) in `src/core/balance.ts`.

`src/game/flow/marbleView.ts`:

```ts
import { rngFrom, seedRng } from '../../core';
import { DEFAULT_SKIN, skinRarity, type SkinsConfig, type WonRarity } from '../../meta';
// MM-R41 salt so the cosmetic pick does not reuse the stream that rolled the shot.
const SHOWCASE_SALT = 0x9e3779b9;
// MM-R41 the owned skin shown on a duplicate card: catalogue order, rolled rarity, never the default skin; null when none.
export function duplicateShowcase(ownedSkins: readonly string[], rarity: WonRarity, skins: SkinsConfig, seed: number): string | null {
  const pool = skins.order.filter(id => id !== DEFAULT_SKIN && skinRarity(skins, id) === rarity && ownedSkins.includes(id));
  if (pool.length === 0) return null;
  return pool[rngFrom(seedRng((seed ^ SHOWCASE_SALT) >>> 0)).int(pool.length)] ?? null;
}
```

Check with GitNexus `context rngFrom` that `Rng` has `int(n)` and that `src/core` / `src/meta` index files export these names; adjust import paths to the existing barrel files (`marbleView.ts` already imports types from `'../../meta'`).

`src/game/text.ts` after line 165:

```ts
  'marble.reveal.title': 'Mystery capsule', 'marble.reveal.equip': 'Equip', 'marble.reveal.nice': 'Nice!', // MEC-010 provisional
  'marble.reveal.owned': 'OWNED', 'marble.reveal.converted': 'Converted to +{n} coins', // MEC-010 provisional
  'marble.reveal.allOwned': 'Every {rarity} skin collected', // MEC-010 provisional
```

`src/game/audio/synth.ts`: add `'marbleSkin'` to `SfxName`; under `marbleWin`:

```ts
  // MM-R43 new-skin fanfare: rising arpeggio with a held top note, longer than marbleWin.
  marbleSkin: [...[523, 659, 784, 1047].map((f, i): Tone => [f, .12, 'triangle', .08, 0, i * .09]), [1319, .32, 'triangle', .08, 0, .36]],
```

Art: copy the seven PNGs (byte copy, e.g. `Copy-Item`), then in `MARBLE_ASSETS` add `capsuleClosed: 'capsule-closed.png', capsuleOpen: 'capsule-open.png', spark1: 'spark-1.png', spark2: 'spark-2.png', spark3: 'spark-3.png', spark4: 'spark-4.png', sparkle: 'sparkle.png',` and below `COIN_BURST`:

```ts
// MM-R42 hit spark sprite size (cabinet px) and frame count.
export const SPARK = { size: 56, frames: 4 } as const;
```

- [ ] **Step 4: run the four test files + `tests/game/marbleAssets.test.ts`; expect PASS. `npm run typecheck`.**

- [ ] **Step 5 (lead): commit** `feat(marble): S4 config, duplicate showcase pick, skin fanfare, reveal and spark art (MM-R41..R45)`.

---

### Task 4b: Launch-seed table (inserted 2026-12-11 after Task 3 failed the rule)

Brief: `.superpowers/sdd/2026-12-11-marble-s4-reveal/task-4b-brief.md` (git-ignored). Result: `src/game/marble/launchTable.ts` + `launchSeed(slot, shotSeed)`; Task 5's `solveShot` calls `simulateShot(slot, launchSeed(slot, shot.seed))`. See DECISIONS 2026-12-11.

---

### Task 5: PUSH gesture and auto-fire (MM-R44, MM-R25)

**Files:**
- Create: `src/game/dom/screens/pushGesture.ts`, `tests/game/dom/pushGesture.test.ts`
- Modify: `src/game/dom/screens/marbleScreen.ts` (click handler ~L363 becomes `fire()`; attach the gesture; repeat timer; stop conditions), `src/game/dom/styles/marble.css` (`.mm-push` touch rules)
- Test: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: `balance.ui.marble.holdMs`, `autoFireGapMs` (Task 4).
- Produces: `attachPushGesture(button: HTMLElement, opts: PushGestureOpts): PushGesture`; in the screen, `fire(): void`, `stopAuto(): void`, `scheduleRepeat(gapMs: number): void`, `solveShot(shot: OkShot): ShotResult | null`. Task 6 calls `gesture.cancel()` + `stopAuto()` when a reveal opens; Task 7 passes the reduced gap.

- [ ] **Step 1: failing gesture tests.**

```ts
// tests/game/dom/pushGesture.test.ts
// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { attachPushGesture } from '../../../src/game/dom/screens/pushGesture';
import { FakeClock } from './fakeClock';

const HOLD = 400;
function setup() {
  const button = document.createElement('button');
  document.body.appendChild(button);
  const clock = new FakeClock();
  const onTap = vi.fn(), onHold = vi.fn(), onRelease = vi.fn();
  const g = attachPushGesture(button, { clock, holdMs: HOLD, onTap, onHold, onRelease });
  const ptr = (type: string, id = 1, extra: PointerEventInit = {}) =>
    button.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: true, bubbles: true, cancelable: true, ...extra }));
  return { button, clock, onTap, onHold, onRelease, g, ptr };
}

describe('MM-R44 PUSH gesture', () => {
  it('MM-R44 a quick press fires one tap on pointerup and no hold', () => {
    const { ptr, clock, onTap, onHold } = setup();
    ptr('pointerdown'); clock.advance(HOLD - 1); ptr('pointerup');
    expect(onTap).toHaveBeenCalledTimes(1); expect(onHold).not.toHaveBeenCalled();
  });
  it('MM-R44 staying down past holdMs fires onHold once and no tap on release', () => {
    const { ptr, clock, onTap, onHold, onRelease, g } = setup();
    ptr('pointerdown'); clock.advance(HOLD);
    expect(onHold).toHaveBeenCalledTimes(1); expect(g.held).toBe(true);
    ptr('pointerup');
    expect(onTap).not.toHaveBeenCalled(); expect(onRelease).toHaveBeenCalledTimes(1); expect(g.held).toBe(false);
  });
  it('MM-R44 the click after a pointer gesture does not fire again; a keyboard click (detail 0) fires once', () => {
    const { ptr, button, onTap } = setup();
    ptr('pointerdown'); ptr('pointerup');
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(1);
    button.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(2);
  });
  it('MM-R44 pointercancel and lostpointercapture stop without a tap', () => {
    for (const ev of ['pointercancel', 'lostpointercapture']) {
      const { ptr, clock, onTap, onHold, onRelease } = setup();
      ptr('pointerdown'); ptr(ev); clock.advance(HOLD * 2);
      expect(onTap).not.toHaveBeenCalled(); expect(onHold).not.toHaveBeenCalled(); expect(onRelease).toHaveBeenCalledTimes(1);
    }
  });
  it('MM-R44 a second pointer is ignored while one is tracked', () => {
    const { ptr, onTap } = setup();
    ptr('pointerdown', 1); ptr('pointerdown', 2); ptr('pointerup', 2); ptr('pointerup', 1);
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('MM-R44 cancel() ends a hold and dispose() removes the listeners and the timer', () => {
    const { ptr, clock, onHold, onRelease, g } = setup();
    ptr('pointerdown'); clock.advance(HOLD); g.cancel();
    expect(g.held).toBe(false); expect(onRelease).toHaveBeenCalledTimes(1);
    ptr('pointerdown'); g.dispose(); clock.advance(HOLD);
    expect(onHold).toHaveBeenCalledTimes(1); expect(clock.pending()).toBe(0);
  });
  it('MM-R44 contextmenu on PUSH is suppressed', () => {
    const { button } = setup();
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    button.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});
```

If happy-dom's `PointerEvent` drops `isPrimary`, report it; do not weaken the primary-pointer check in code - instead treat `e.isPrimary === false` as "not primary" (undefined passes).

- [ ] **Step 2: run, expect FAIL** (module missing).

- [ ] **Step 3: implement `pushGesture.ts`.**

```ts
// MM-R44 one activation path per PUSH gesture: tap on pointerup, hold at holdMs, click only for keyboard / assistive activation.
import type { MotionClock } from '../clock';

export interface PushGestureOpts { clock: MotionClock; holdMs: number; onTap(): void; onHold(): void; onRelease(): void }
export interface PushGesture { readonly held: boolean; cancel(): void; dispose(): void }

export function attachPushGesture(button: HTMLElement, o: PushGestureOpts): PushGesture {
  let state: 'idle' | 'armed' | 'held' = 'idle';
  let pointerId: number | null = null;
  let holdTimer: number | null = null;
  let bounds: DOMRect | null = null;
  const clearHold = (): void => { if (holdTimer !== null) o.clock.clearTimeout(holdTimer); holdTimer = null; };
  // A zero rect (happy-dom, hidden layout) counts as inside.
  const inside = (e: PointerEvent): boolean => !bounds || (bounds.width === 0 && bounds.height === 0)
    || (e.clientX >= bounds.left && e.clientX <= bounds.right && e.clientY >= bounds.top && e.clientY <= bounds.bottom);
  const end = (tap: boolean): void => {
    const was = state;
    clearHold();
    if (pointerId !== null) { try { if (button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId); } catch { /* capture is best effort */ } }
    state = 'idle'; pointerId = null; bounds = null;
    if (was === 'armed' && tap) o.onTap();
    if (was !== 'idle') o.onRelease();
  };
  const down = (e: PointerEvent): void => {
    if (e.isPrimary === false || state !== 'idle' || e.button > 0) return;
    pointerId = e.pointerId; bounds = button.getBoundingClientRect(); state = 'armed';
    try { button.setPointerCapture?.(e.pointerId); } catch { /* capture is best effort */ }
    holdTimer = o.clock.setTimeout(() => { holdTimer = null; if (state === 'armed') { state = 'held'; o.onHold(); } }, o.holdMs);
  };
  const up = (e: PointerEvent): void => { if (e.pointerId === pointerId) end(inside(e)); };
  const move = (e: PointerEvent): void => { if (e.pointerId === pointerId && !inside(e)) end(false); };
  const lost = (e: PointerEvent): void => { if (e.pointerId === pointerId) end(false); };
  const click = (e: MouseEvent): void => { if (e.detail === 0 && state === 'idle') o.onTap(); };
  const menu = (e: Event): void => e.preventDefault();
  const listeners: [string, EventListener][] = [
    ['pointerdown', down as EventListener], ['pointerup', up as EventListener], ['pointermove', move as EventListener],
    ['pointercancel', lost as EventListener], ['lostpointercapture', lost as EventListener], ['click', click as EventListener],
    ['contextmenu', menu],
  ];
  for (const [type, fn] of listeners) button.addEventListener(type, fn);
  return {
    get held() { return state === 'held'; },
    cancel: () => end(false),
    dispose: () => { clearHold(); state = 'idle'; pointerId = null; for (const [type, fn] of listeners) button.removeEventListener(type, fn); },
  };
}
```

- [ ] **Step 4: run the gesture tests; expect PASS.**

- [ ] **Step 5: failing screen tests** (add to `tests/game/dom/marbleScreen.test.ts`; `LAND_MS` and `mount` exist there).

```ts
const ptr = (el: HTMLElement | null, type: string) =>
  el?.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
describe('MM-R44 auto-fire', () => {
  it('MM-R44 holding PUSH fires, then fires again after each landing while held', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    const start = session.marbleModel().marbles;
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs);
    expect(session.marbleModel().marbles).toBe(start - 1);
    clock.advance(LAND_MS + m.autoFireGapMs);
    expect(session.marbleModel().marbles).toBe(start - 2);
    ptr(q(root, 'marble-push'), 'pointerup');
    clock.advance((LAND_MS + m.autoFireGapMs) * 2);
    expect(session.marbleModel().marbles).toBe(start - 2);
  });
  it('MM-R44 a quick tap fires exactly one shot (pointerup plus its click)', () => {
    const { root, session } = mount({ marbles: 1 });
    const start = session.marbleModel().marbles;
    const push = q(root, 'marble-push');
    ptr(push, 'pointerdown'); ptr(push, 'pointerup');
    push?.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(session.marbleModel().marbles).toBe(start - 1);
  });
  it('MM-R44 opening the odds sheet or hiding the tab stops auto-fire', () => {
    for (const stop of ['odds', 'hidden'] as const) {
      const { root, session, clock, balance } = mount({ marbles: 1 });
      const m = balance.ui.marble;
      ptr(q(root, 'marble-push'), 'pointerdown');
      clock.advance(m.holdMs);
      const afterFirst = session.marbleModel().marbles;
      if (stop === 'odds') { clock.advance(LAND_MS); q(root, 'marble-info')?.click(); }
      else { Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }); document.dispatchEvent(new Event('visibilitychange'));
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }
      clock.advance((LAND_MS + m.autoFireGapMs) * 3);
      expect(session.marbleModel().marbles).toBe(afterFirst);
    }
  });
  it('MM-R44 auto-fire stops at 0 marbles without a deny toast', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    // leave exactly 2 marbles
    while (session.marbleModel().marbles > 2) session.shoot();
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs + (LAND_MS + m.autoFireGapMs) * 4);
    expect(session.marbleModel().marbles).toBe(0);
    expect(q(root, 'marble-toast')?.textContent).toBe('');
  });
  it('MM-R44 dispose during a hold leaves no timers', () => {
    const { root, clock, cleanup, balance } = mount({ marbles: 1 });
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(balance.ui.marble.holdMs + 100);
    cleanup();
    expect(clock.pending()).toBe(0);
  });
});
```

Note: a Mystery result opens nothing yet in this task (Task 6); if a seed hits Mystery during these tests it just lands. `session.shoot()` in the 0-marbles test may roll Mystery; that is fine.

- [ ] **Step 6: run, expect FAIL.**

- [ ] **Step 7: implement in `marbleScreen.ts`.**
  1. Move the body of `push.addEventListener('click', () => { ... })` (L363-397) into `const fire = (): void => { ... }` unchanged except: the guard becomes `if (disposed || oddsBackdrop || flight) return;`, and the two simulate lines become `const sim = solveShot(shot);` with

  ```ts
  // MM-R47 the one place the screen asks for a trajectory (synchronous until the Redmi 12 gate says otherwise).
  const solveShot = (shot: OkShot): ShotResult | null => {
    try {
      return shot.slot >= 0 && shot.slot < MARBLE_LAYOUT.slots.count ? simulateShot(shot.slot as PrizeSlot, shot.seed) : null;
    } catch { return null; }
  };
  ```
  2. Repeat timer + gesture (declare `let repeatTimer: number | null = null;` with the other timers):

  ```ts
  const stopAuto = (): void => { if (repeatTimer !== null) clock.clearTimeout(repeatTimer); repeatTimer = null; };
  // MM-R44 / MM-R25 next held shot only after the previous landing, never while a modal is open.
  const scheduleRepeat = (gapMs: number): void => {
    stopAuto();
    if (disposed || !gesture.held || oddsBackdrop) return;
    if (session.marbleModel().marbles < balance.marbleMachine.shotCost) { gesture.cancel(); return; }
    repeatTimer = clock.setTimeout(() => { repeatTimer = null; if (gesture.held) fire(); }, gapMs);
  };
  const gesture = attachPushGesture(push, { clock, holdMs: cfg.holdMs, onTap: fire, onHold: fire, onRelease: stopAuto });
  ```

  `gesture` is used by `scheduleRepeat` and `fire` closures; declare it with `let gesture: PushGesture` before `fire` and assign after, or order the code so both closures are created before any event can run (event handlers run later, so a `const` after the closures is fine).
  3. At the end of `land()` add `scheduleRepeat(cfg.autoFireGapMs);`.
  4. Stop conditions: in the info click handler before opening the sheet `gesture.cancel(); stopAuto();`; in `onVisibility`, at the top: `if (doc.visibilityState === 'hidden') { gesture.cancel(); stopAuto(); }` (keep the existing flight logic); add `const win = doc.defaultView; const onBlur = (): void => { gesture.cancel(); stopAuto(); }; win?.addEventListener('blur', onBlur);`.
  5. Dispose: `stopAuto(); gesture.dispose(); win?.removeEventListener('blur', onBlur);`.
  6. A hold with 0 marbles calls `fire()`, which shows the deny toast (MM-R4); the "auto-fire stops at 0" path never calls `fire()` (scheduleRepeat cancels first), so no toast.
  7. CSS `.mm-push`: add `touch-action: manipulation; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none;`.

- [ ] **Step 8: run `tests/game/dom/pushGesture.test.ts` and `tests/game/dom/marbleScreen.test.ts`; expect PASS** (the existing `click()` tests still pass: happy-dom `click()` has `detail 0`). `npm run typecheck`.

- [ ] **Step 9 (lead):** full suite + typecheck; commit `feat(marble): hold PUSH to auto-fire, one activation path per gesture (MM-R44)`.

---

### Task 6: Mystery reveal - capsule, skin card, duplicate card (MM-R40, R41, R43)

**Files:**
- Create: `src/game/dom/screens/marbleReveal.ts`, `tests/game/dom/marbleReveal.test.ts`
- Modify: `src/game/dom/screens/screenParts.ts` (export `rarityChipClass`), `src/game/dom/screens/charactersScreen.ts:21-25,183` (use it)
- Modify: `src/game/dom/screens/marbleScreen.ts` (`land()`, `updatePush`, info guard, visibility, dispose), `src/game/dom/styles/marble.css`
- Test: `tests/game/dom/marbleScreen.test.ts` (replace the old `MM-R8 a duplicate reward also bursts` test)

**Interfaces:**
- Consumes: `duplicateShowcase`, text keys, `marbleSkin`, assets `capsuleClosed` / `capsuleOpen` / `sparkle`, `ui.marble.revealWobbleMs` (Task 4); `gesture.cancel()`, `stopAuto()` (Task 5).
- Produces:

```ts
export type RevealCard =
  | { kind: 'skin'; skinId: SkinId; rarity: WonRarity }
  | { kind: 'duplicate'; skinId: SkinId | null; rarity: WonRarity; amount: number };
export interface RevealOpts {
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; wobbleMs: number;
  onPop(): void; onEquip(): void; onClose(): void;
}
export interface RevealHandle { snapOpen(): void; dispose(): void }
export function openReveal(o: RevealOpts): RevealHandle;
export function rarityChipClass(rarity: string): string; // screenParts.ts
```

- [ ] **Step 1: failing reveal tests.**

```ts
// tests/game/dom/marbleReveal.test.ts
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openReveal, type RevealCard } from '../../../src/game/dom/screens/marbleReveal';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const WOBBLE = 600;
afterEach(() => document.body.replaceChildren());
function open(card: RevealCard, reduced = false) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onPop = vi.fn(), onEquip = vi.fn(), onClose = vi.fn();
  const h = openReveal({ host, card, reduced, clock, t, wobbleMs: WOBBLE, onPop, onEquip, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  return { host, clock, onPop, onEquip, onClose, h, q };
}
const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
const dup: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'common', amount: 25 };

describe('MM-R40 reveal', () => {
  it('MM-R40 is a labelled modal dialog; the capsule wobbles, then pops once and shows the card', () => {
    const { q, clock, onPop } = open(skin);
    const dlg = q('marble-reveal');
    expect(dlg?.getAttribute('role')).toBe('dialog');
    expect(dlg?.getAttribute('aria-modal')).toBe('true');
    expect(dlg?.getAttribute('aria-label')).toBe(t('marble.reveal.title'));
    expect((q('marble-reveal-capsule') as HTMLImageElement).src).toMatch(/capsule-closed\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    clock.advance(WOBBLE);
    expect((q('marble-reveal-capsule') as HTMLImageElement).src).toMatch(/capsule-open\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 the skin card shows name, rarity chip, Equip and Nice!', () => {
    const { q, clock } = open(skin);
    clock.advance(WOBBLE);
    expect(q('marble-reveal-name')?.textContent).toBe(t('skin.ginger.name'));
    expect(q('marble-reveal-rarity')?.textContent).toBe(t('rarity.common'));
    expect(q('marble-reveal-equip')).not.toBeNull();
    expect(q('marble-reveal-nice')).not.toBeNull();
  });
  it('MM-R40 Equip calls onEquip then closes; Nice! and Escape close', () => {
    const a = open(skin); a.clock.advance(WOBBLE); a.q('marble-reveal-equip')?.click();
    expect(a.onEquip).toHaveBeenCalledTimes(1); expect(a.onClose).toHaveBeenCalledTimes(1); expect(a.q('marble-reveal')).toBeNull();
    const b = open(skin); b.clock.advance(WOBBLE); b.q('marble-reveal-nice')?.click();
    expect(b.onEquip).not.toHaveBeenCalled(); expect(b.onClose).toHaveBeenCalledTimes(1);
    const c = open(skin); c.clock.advance(WOBBLE);
    c.q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(c.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 Tab cycles between the two buttons', () => {
    const { q, clock } = open(skin); clock.advance(WOBBLE);
    const equip = q('marble-reveal-equip')!, nice = q('marble-reveal-nice')!;
    expect(document.activeElement).toBe(equip);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(nice);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(equip);
  });
  it('MM-R41 the duplicate card shows OWNED and the converted coins, only Nice!', () => {
    const { q, clock } = open(dup); clock.advance(WOBBLE);
    expect(q('marble-reveal-owned')?.textContent).toBe(t('marble.reveal.owned'));
    expect(q('marble-reveal-converted')?.textContent).toBe(t('marble.reveal.converted', { n: 25 }));
    expect(q('marble-reveal-equip')).toBeNull();
    expect(q('marble-reveal-card')?.classList.contains('is-owned')).toBe(true);
  });
  it('MM-R41 a duplicate with no showcase skin shows the all-owned line and no portrait', () => {
    const { q, clock } = open({ kind: 'duplicate', skinId: null, rarity: 'rare', amount: 100 }); clock.advance(WOBBLE);
    expect(q('marble-reveal-portrait')).toBeNull();
    expect(q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.allOwned', { rarity: t('rarity.rare') }));
  });
  it('MM-R45 reduced: no wobble, the card is shown at once and onPop runs once', () => {
    const { q, onPop } = open(skin, true);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(q('marble-reveal-capsule')?.classList.contains('is-wobble')).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R26 snapOpen shows the card without onPop; dispose leaves no timers', () => {
    const { q, clock, onPop, h } = open(skin);
    h.snapOpen();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(WOBBLE * 2);
    expect(onPop).not.toHaveBeenCalled();
    h.dispose();
    expect(clock.pending()).toBe(0);
    expect(q('marble-reveal')).toBeNull();
  });
});
```

- [ ] **Step 2: run, expect FAIL.**

- [ ] **Step 3: shared rarity class.** Move `RARITY_CLS` from `charactersScreen.ts:21-25` to `screenParts.ts`:

```ts
// MEC-011 rarity chip classes shared by the Characters screen and the marble reveal.
const RARITY_CLS: Record<string, string> = { default: 'd4-chip', common: 'd4-chip d4-chip--sky', rare: 'd4-chip d4-chip--purple' };
export const rarityChipClass = (rarity: string): string => RARITY_CLS[rarity] ?? 'd4-chip';
```

and in `charactersScreen.ts` replace `RARITY_CLS[v.rarity] ?? 'd4-chip'` with `rarityChipClass(v.rarity)`. Run `tests/game/dom/charactersScreen.test.ts` (or the file GitNexus `context charactersScreen` lists) - must pass unchanged.

- [ ] **Step 4: implement `marbleReveal.ts`.**

```ts
// MM-R40 / MM-R41 Mystery reveal: frosted modal, capsule wobble and pop, then the skin or duplicate card. No Phaser.
import type { SkinId } from '../../art/skins';
import type { WonRarity } from '../../../meta';
import { marbleAsset } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { skinPortraitUrl } from '../heroStage';
import { icon } from '../icons';
import { scrim } from '../overlays/overlayParts';
import type { UiBridge } from '../uiBridge';
import { el, rarityChipClass } from './screenParts';

export type RevealCard =
  | { kind: 'skin'; skinId: SkinId; rarity: WonRarity }
  | { kind: 'duplicate'; skinId: SkinId | null; rarity: WonRarity; amount: number };
export interface RevealOpts {
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; wobbleMs: number;
  onPop(): void; onEquip(): void; onClose(): void;
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

export function openReveal(o: RevealOpts): RevealHandle {
  const { card, t } = o;
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal');
  Object.assign(overlay.dataset, { qa: 'marble-reveal' });
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('marble.reveal.title'));
  overlay.tabIndex = -1;
  const capsule = el('img', 'mm-reveal-capsule', { src: marbleAsset('capsuleClosed'), alt: '', draggable: 'false', 'data-qa': 'marble-reveal-capsule' });
  const sparkle = el('img', 'mm-reveal-sparkle', { src: marbleAsset('sparkle'), alt: '', draggable: 'false', 'aria-hidden': 'true' });
  sparkle.hidden = true;
  const box = el('div', `mm-reveal-card is-${card.rarity}`, { 'data-qa': 'marble-reveal-card' });
  box.hidden = true;
  if (card.skinId) box.appendChild(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
  const name = el('h2', 'mm-reveal-name', { 'data-qa': 'marble-reveal-name' });
  name.textContent = card.skinId ? t(`skin.${card.skinId}.name`) : t('marble.reveal.allOwned', { rarity: t(`rarity.${card.rarity}`) });
  const chip = el('span', rarityChipClass(card.rarity), { 'data-qa': 'marble-reveal-rarity' });
  chip.textContent = t(`rarity.${card.rarity}`);
  box.append(name, chip);
  const buttons: HTMLButtonElement[] = [];
  const button = (qa: string, label: string, cls: string, act: () => void): void => {
    const b = el('button', `d4-btn ${cls}`, { type: 'button', 'data-qa': qa });
    b.textContent = label;
    b.addEventListener('click', act);
    buttons.push(b);
  };
  if (card.kind === 'duplicate') {
    box.classList.add('is-owned');
    const stamp = el('span', 'mm-reveal-owned', { 'data-qa': 'marble-reveal-owned' });
    stamp.textContent = t('marble.reveal.owned');
    const converted = el('p', 'mm-reveal-converted');
    converted.innerHTML = icon('coin', { size: 20 });
    const label = el('span', '', { 'data-qa': 'marble-reveal-converted' });
    label.textContent = t('marble.reveal.converted', { n: card.amount });
    converted.appendChild(label);
    box.append(stamp, converted);
  } else {
    button('marble-reveal-equip', t('marble.reveal.equip'), 'd4-btn--green', () => { o.onEquip(); close(); });
  }
  button('marble-reveal-nice', t('marble.reveal.nice'), 'd4-btn--gold', () => close());
  const actions = el('div', 'mm-reveal-actions');
  actions.append(...buttons);
  box.appendChild(actions);
  overlay.append(capsule, sparkle, box);
  o.host.appendChild(overlay);

  let popTimer: number | null = null;
  let closed = false;
  const showOpen = (): void => {
    if (popTimer !== null) o.clock.clearTimeout(popTimer);
    popTimer = null;
    capsule.classList.remove('is-wobble');
    capsule.src = marbleAsset('capsuleOpen');
    sparkle.hidden = false;
    box.hidden = false;
    buttons[0]?.focus();
  };
  const dispose = (): void => {
    if (popTimer !== null) o.clock.clearTimeout(popTimer);
    popTimer = null;
    overlay.remove();
  };
  // MM-R40 closing removes the dialog and hands control back to the screen exactly once.
  const close = (): void => {
    if (closed) return;
    closed = true;
    dispose();
    o.onClose();
  };
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (box.hidden || buttons.length === 0) { overlay.focus(); return; }
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + 1) % buttons.length]?.focus();
    }
  });
  if (o.reduced) { showOpen(); o.onPop(); }
  else {
    capsule.classList.add('is-wobble');
    capsule.style.setProperty('--mm-wobble-ms', `${o.wobbleMs}ms`);
    overlay.focus();
    popTimer = o.clock.setTimeout(() => { popTimer = null; showOpen(); o.onPop(); }, o.wobbleMs);
  }
  return { snapOpen: () => { if (!closed && box.hidden) showOpen(); }, dispose };
}
```

Check with GitNexus `context icon` that `icon('coin', { size })` is the signature (it is used that way in `screenParts.ts:51`). If `el`'s attrs typing rejects `src` on `img`, follow how `marbleScreen.ts:29` builds images.

- [ ] **Step 5: CSS** in `marble.css` (LF):

```css
/* MM-R40 reveal: frosted modal, wobbling capsule, card with rarity border. */
.mm-reveal { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; z-index: 40; }
.mm-reveal-capsule { width: min(46vw, 220px); }
.mm-reveal-capsule.is-wobble { animation: mm-wobble calc(var(--mm-wobble-ms, 600ms) / 3) ease-in-out 3; }
@keyframes mm-wobble { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-9deg) scale(1.04); } 75% { transform: rotate(9deg) scale(1.04); } }
.mm-reveal-sparkle { position: absolute; width: min(70vw, 340px); pointer-events: none; animation: mm-sparkle 420ms ease-out forwards; }
@keyframes mm-sparkle { from { opacity: 1; transform: scale(.6); } to { opacity: 0; transform: scale(1.3); } }
.mm-reveal-card { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 20px; border-radius: 20px; border: 4px solid var(--d4-sky, #5ec8f2); background: var(--d4-cream, #fff8e8); min-width: min(72vw, 300px); }
.mm-reveal-card.is-rare { border-color: var(--d4-purple, #9b6bff); }
.mm-reveal-portrait { width: 120px; height: 120px; object-fit: contain; }
.mm-reveal-card.is-owned .mm-reveal-portrait { filter: grayscale(.7) opacity(.6); }
.mm-reveal-owned { font-family: 'Lilita One', sans-serif; letter-spacing: .08em; transform: rotate(-8deg); padding: 2px 10px; border: 3px solid currentColor; border-radius: 8px; color: var(--d4-red, #e2504c); }
.mm-reveal-converted { display: flex; align-items: center; gap: 6px; font-weight: 800; margin: 0; }
.mm-reveal-actions { display: flex; gap: 10px; }
.reduced-motion .mm-reveal-sparkle { animation: none; opacity: 0; }
```

Use the CSS variables that already exist in the D4 theme (grep `--d4-` in `src/game/dom/styles/`); the fallbacks above are only defaults.

- [ ] **Step 6: run reveal tests; expect PASS.**

- [ ] **Step 7: failing screen-integration tests** (in `marbleScreen.test.ts`; replace `MM-R8 a duplicate reward also bursts`):

```ts
describe('MM-R40 / MM-R41 reveal on the screen', () => {
  const skinReward = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
  const dupReward = { kind: 'duplicate', rarity: 'common', amount: 25 };
  const openCard = (ctx: ReturnType<typeof landWith>) => ctx.clock.advance(ctx.balance.ui.marble.revealWobbleMs);
  it('MM-R40 a skin landing opens the reveal, plays marbleSkin at the pop and blocks PUSH until closed', () => {
    const ctx = landWith(skinReward);
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull();
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    const before = ctx.session.marbleModel().marbles;
    q(ctx.root, 'marble-push')?.click();
    expect(ctx.session.marbleModel().marbles).toBe(before);
    openCard(ctx);
    expect(ctx.synth.play).toHaveBeenCalledWith('marbleSkin');
    expect(ctx.play).toHaveBeenCalledWith('celebrate');
    q(ctx.root, 'marble-reveal-nice')?.click();
    expect(q(ctx.root, 'marble-reveal')).toBeNull();
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });
  it('MM-R40 Equip equips the skin and moves the mascot slot to it', () => {
    const ctx = landWith(skinReward);
    openCard(ctx);
    vi.spyOn(ctx.session, 'equipSkin').mockReturnValue(true);
    q(ctx.root, 'marble-reveal-equip')?.click();
    expect(ctx.session.equipSkin).toHaveBeenCalledWith('ginger');
    expect(ctx.setSlot).toHaveBeenLastCalledWith(expect.objectContaining({ skin: 'ginger' }));
  });
  it('MM-R41 a duplicate defers the coin chip and the burst until the card closes', () => {
    const ctx = landWith(dupReward);
    const chip = () => q(ctx.root, 'marble-coins')?.textContent;
    const shown = chip();
    openCard(ctx);
    expect(ctx.burst()).toBeNull();
    expect(chip()).toBe(shown);
    expect(ctx.synth.play).not.toHaveBeenCalledWith('marbleSkin');
    q(ctx.root, 'marble-reveal-nice')?.click();
    expect(ctx.burst()).not.toBeNull();
  });
  it('MM-R40 the odds sheet cannot open during a reveal', () => {
    const ctx = landWith(skinReward);
    q(ctx.root, 'marble-info')?.click();
    expect(q(ctx.root, 'marble-odds-sheet')).toBeNull();
  });
  it('MM-R40 leaving with the reveal open removes it and leaves no timers', () => {
    const ctx = landWith(skinReward);
    ctx.cleanup();
    expect(ctx.clock.pending()).toBe(0);
    expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
  });
});
```

`landWith` stops advancing as soon as the result text is set; make sure the screen still sets `result.textContent` at landing for Mystery rewards (it does today), so `landWith` stops right after the landing. Also update `landWith`'s duplicate fixture elsewhere in the file to the real shape `{ kind: 'duplicate', rarity, amount }` (no `skinId`).

- [ ] **Step 8: run, expect FAIL.**

- [ ] **Step 9: integrate in `marbleScreen.ts`.**
  1. State: `let reveal: RevealHandle | null = null;`.
  2. `updatePush`: `const busy = flight !== null || reveal !== null;` -> `const state = busy ? 'pressed' : pushState(model, pressed);` and `aria-disabled` = `state === 'disabled' || busy`.
  3. `fire()` guard: `if (disposed || oddsBackdrop || flight || reveal) return;`. Info click guard: `if (disposed || oddsBackdrop || reveal) return;`.
  4. `land(shot)` from `const reward = shot.reward;` on:

  ```ts
    const reward = shot.reward;
    result.textContent = reward.kind === 'skin'
      ? t('marble.result.skin', { name: t(`skin.${reward.skinId}.name`) })
      : t(reward.kind === 'duplicate' ? 'marble.result.duplicate' : 'marble.result.coins', { n: reward.amount });
    if (reward.kind === 'coins') {
      synth.play('marbleWin');
      coins.set(model.coins, clock);
      playBurst(shot.slot);
      react(shotReaction(reward, model.marbles));
      scheduleRepeat(cfg.autoFireGapMs);
      return;
    }
    openRevealFor(shot); // MM-R40 / MM-R41 a Mystery result waits for the card
  ```

  and remove the earlier unconditional `synth.play('marbleWin')` / `coins.set(...)` lines from `land()` (keep the pocket light). Move `updatePush()` after `openRevealFor` is decided: call `updatePush()` at the very end of `land()` and inside `openRevealFor` after setting `reveal`.
  5. `openRevealFor`:

  ```ts
  // MM-R40 / MM-R41 the committed Mystery result as a modal; auto-fire stops; coins / burst wait for a duplicate's close.
  const openRevealFor = (shot: OkShot): void => {
    gesture.cancel(); stopAuto();
    if (oddsBackdrop) closeOdds();
    const r = shot.reward;
    if (r.kind === 'coins') return;
    const shown = r.kind === 'skin' ? r.skinId : duplicateShowcase(shot.state.ownedSkins, r.rarity, balance.skins, shot.seed);
    const skinId = shown && isSkinId(shown) ? shown : null;
    const card: RevealCard = r.kind === 'skin' && skinId ? { kind: 'skin', skinId, rarity: r.rarity }
      : { kind: 'duplicate', skinId, rarity: r.rarity, amount: r.kind === 'duplicate' ? r.amount : 0 };
    top.inert = true; stage.inert = true;
    reveal = openReveal({
      host: screen, card, reduced: reduced(), clock, t, wobbleMs: cfg.revealWobbleMs,
      onPop: () => { synth.play(card.kind === 'skin' ? 'marbleSkin' : 'marbleWin'); react('celebrate'); },
      onEquip: () => {
        if (card.kind !== 'skin' || !session.equipSkin(card.skinId)) return;
        setActiveSkin(card.skinId);
        hero.setSkin(card.skinId);
        bridge.metaHero?.setSlot({ skin: card.skinId, readRect: () => slot.getBoundingClientRect() });
        synth.play('uiTap');
      },
      onClose: () => {
        reveal = null;
        top.inert = false; stage.inert = false;
        if (card.kind === 'duplicate') { coins.set(session.marbleModel().coins, clock); playBurst(shot.slot); }
        model = session.marbleModel();
        updatePush();
        push.focus();
      },
    });
    updatePush();
  };
  ```

  Use `balance.skins` only if that is the `SkinsConfig` key (GitNexus `context loadBalance` / `src/core/balance.ts`); otherwise use the key the session passes to `rollShot`. Import `setActiveSkin` from `../../art/skins`, `duplicateShowcase` from `../../flow/marbleView`, `openReveal` / `RevealCard` / `RevealHandle` from `./marbleReveal`. If a skin reward's id fails `isSkinId`, it falls back to the generic duplicate-style card (no portrait) - acceptable, it never happens with the shipped catalogue.
  6. `onVisibility` visible branch: after `land(flight.shot);` add `reveal?.snapOpen();`. Also when `!flight` and visible: `reveal?.snapOpen();` (move the `if (!flight) return;` below that).
  7. Dispose: `reveal?.dispose(); reveal = null;` before `screen.remove()`.
  8. The `MM-R8 a skin landing shows no burst` test stays valid.

- [ ] **Step 10: run `marbleReveal`, `marbleScreen`, `charactersScreen` tests; expect PASS. `npm run typecheck`.**

- [ ] **Step 11 (lead):** full suite + typecheck; visual check of a forced skin and duplicate landing; commit `feat(marble): Mystery reveal with skin card, duplicate card and fanfare (MM-R40, R41, R43)`.

---

### Task 7: Reduce Motion settlement (MM-R45, MM-R24)

**Files:**
- Modify: `src/game/dom/screens/marbleScreen.ts` (`fire()`, `land()` repeat gap)
- Test: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: `solveShot`, `scheduleRepeat(gapMs)` (Task 5), `ui.marble.autoFireGapReducedMs` (Task 4).

- [ ] **Step 1: failing tests.**

```ts
describe('MM-R45 Reduce Motion', () => {
  it('MM-R45 a reduced shot never simulates and lands at once with the pocket light', () => {
    const ctx = mount({ marbles: 1 });
    ctx.root.classList.add('reduced-motion');
    vi.mocked(simulateShot).mockClear();
    q(ctx.root, 'marble-push')?.click();
    expect(simulateShot).not.toHaveBeenCalled();
    expect(ctx.root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    expect((q(ctx.root, 'marble-ball') as HTMLElement).hidden).toBe(true);
  });
  it('MM-R45 auto-fire under Reduce Motion uses the longer gap', () => {
    const ctx = mount({ marbles: 1 });
    ctx.root.classList.add('reduced-motion');
    const m = ctx.balance.ui.marble;
    const start = ctx.session.marbleModel().marbles;
    q(ctx.root, 'marble-push')?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, bubbles: true }));
    ctx.clock.advance(m.holdMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 1);
    ctx.clock.advance(m.autoFireGapMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 1);
    ctx.clock.advance(m.autoFireGapReducedMs - m.autoFireGapMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 2);
  });
});
```

(If the first held shot happens to roll Mystery, the reveal blocks the repeat; mock `session.shoot` with `landWith`'s pattern to force coins: `{ kind: 'coins', amount: 10 }` for both shots.)

- [ ] **Step 2: run, expect FAIL.**

- [ ] **Step 3: implement.** In `fire()` after the shot is accepted: `const reducedShot = reduced(); lastReduced = reducedShot;` (declare `let lastReduced = false;`), then `const sim = reducedShot ? null : solveShot(shot);` (the existing `if (!sim?.ok) { ball.hidden = true; land(shot); return; }` is the immediate path). In `land()`, the coins branch uses `scheduleRepeat(lastReduced ? cfg.autoFireGapReducedMs : cfg.autoFireGapMs);`. The reveal already reads `reduced()`.

- [ ] **Step 4: run marbleScreen tests; PASS. Lead commits** `feat(marble): Reduce Motion skips the flight and slows auto-fire (MM-R45)`.

---

### Task 8: Hit sparks (MM-R42, MM-R21)

**Files:**
- Modify: `src/game/marble/replayModel.ts` (add `hitContactPoint`), test `tests/game/marbleReplay.test.ts`
- Modify: `src/game/dom/screens/marbleScreen.ts` (spark pool in `tick`, hide on `land`), `src/game/dom/styles/marble.css`
- Test: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: `SPARK`, assets `spark1..4` (Task 4), `ui.marble.sparkFrameMs`, `sparkPool`.
- Produces: `hitContactPoint(hit: Hit, frames: readonly Point[], bodies: { pegs: readonly LayoutPoint[]; pegRadius: number; bumpers: readonly { center: LayoutPoint; radius: number }[] }): Point | null`.

- [ ] **Step 1: failing pure test.**

```ts
// tests/game/marbleReplay.test.ts (add)
import { hitContactPoint } from '../../src/game/marble/replayModel';
describe('MM-R42 hitContactPoint', () => {
  const bodies = { pegs: [[100, 100]] as const, pegRadius: 12, bumpers: [{ center: [300, 300] as const, radius: 56 }] };
  it('MM-R42 is on the body edge, toward the marble', () => {
    const p = hitContactPoint({ frame: 1, kind: 'peg', id: 0 }, [{ x: 0, y: 0 }, { x: 140, y: 100 }], bodies)!;
    expect(p.x).toBeCloseTo(112); expect(p.y).toBeCloseTo(100);
    const b = hitContactPoint({ frame: 0, kind: 'bumper', id: 0 }, [{ x: 300, y: 200 }], bodies)!;
    expect(b.x).toBeCloseTo(300); expect(b.y).toBeCloseTo(244);
  });
  it('MM-R42 walls, unknown ids and missing frames give null', () => {
    expect(hitContactPoint({ frame: 0, kind: 'wall', id: 0 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
    expect(hitContactPoint({ frame: 0, kind: 'peg', id: 9 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
    expect(hitContactPoint({ frame: 5, kind: 'peg', id: 0 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
  });
});
```

- [ ] **Step 2: run, FAIL. Step 3: implement** in `replayModel.ts`:

```ts
// MM-R42 spark position: from the hit body's centre toward the marble at the hit frame, at the body radius.
export function hitContactPoint(hit: Hit, frames: readonly Point[],
  bodies: { pegs: readonly LayoutPoint[]; pegRadius: number; bumpers: readonly { center: LayoutPoint; radius: number }[] }): Point | null {
  const m = frames[hit.frame];
  if (!m || hit.kind === 'wall') return null;
  const body = hit.kind === 'peg' ? (bodies.pegs[hit.id] ? { c: bodies.pegs[hit.id], r: bodies.pegRadius } : null)
    : (bodies.bumpers[hit.id] ? { c: bodies.bumpers[hit.id].center, r: bodies.bumpers[hit.id].radius } : null);
  if (!body) return null;
  const dx = m.x - body.c[0], dy = m.y - body.c[1], d = Math.hypot(dx, dy) || 1;
  return { x: body.c[0] + (dx / d) * body.r, y: body.c[1] + (dy / d) * body.r };
}
```

Run, PASS.

- [ ] **Step 4: failing screen test.**

```ts
describe('MM-R42 sparks', () => {
  it('MM-R42 hits show sparks from a pool of ui.marble.sparkPool, frames 1..4, then hide', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    const sparks = () => Array.from(root.querySelectorAll<HTMLImageElement>('[data-qa="marble-spark"]'));
    expect(sparks()).toHaveLength(balance.ui.marble.sparkPool);
    expect(sparks().every(s => s.hidden)).toBe(true);
    // fakeShot has a bumper hit at frame 2 and two peg hits at frame 3
    for (let i = 0; i < 80 && sparks().every(s => s.hidden); i++) { clock.advance(16); clock.frame(); }
    expect(sparks().some(s => !s.hidden && /spark-1\.png$/.test(s.src))).toBe(true);
    clock.advance(LAND_MS); clock.frame();
    expect(sparks().every(s => s.hidden)).toBe(true);
  });
});
```

Check how existing replay tests in the file drive rAF frames (`clock.advance` may already run frames; if `FakeClock.advance` calls `frame()`, drop the explicit `clock.frame()` calls).

- [ ] **Step 5: run, FAIL. Step 6: implement** in `marbleScreen.ts`:

```ts
  // MM-R42 spark pool: pre-created images moved by transform only; the oldest is recycled.
  const sparkSize = SPARK.size;
  const sparks = Array.from({ length: cfg.sparkPool }, () => {
    const img = image('spark1', 'mm-layer mm-spark');
    img.dataset.qa = 'marble-spark';
    place(img, 0, 0, sparkSize, sparkSize);
    img.hidden = true;
    machine.appendChild(img);
    return { img, startMs: -Infinity };
  });
  let nextSpark = 0;
  const SPARK_FRAMES = ['spark1', 'spark2', 'spark3', 'spark4'] as const;
  const spawnSpark = (p: { x: number; y: number }, atMs: number): void => {
    const s = sparks[nextSpark];
    nextSpark = (nextSpark + 1) % sparks.length;
    if (!s) return;
    s.startMs = atMs;
    s.img.style.transform = `translate(${((p.x - sparkSize / 2) / sparkSize) * 100}%, ${((p.y - sparkSize / 2) / sparkSize) * 100}%)`;
  };
  const drawSparks = (elapsed: number): void => {
    for (const s of sparks) {
      const i = Math.floor((elapsed - s.startMs) / cfg.sparkFrameMs);
      const on = i >= 0 && i < SPARK.frames;
      s.img.hidden = !on;
      if (on) setSrc(s.img, SPARK_FRAMES[i]!);
    }
  };
  const hideSparks = (): void => { for (const s of sparks) { s.startMs = -Infinity; s.img.hidden = true; } };
  const sparkBodies = { pegs: PEG_POSITIONS, pegRadius: MARBLE_LAYOUT.pegs.radius, bumpers: BUMPERS };
```

In `tick()` inside the `hitsBetween` loop add, before the sounds: `const p = hitContactPoint(hit, f.sim.frames, sparkBodies); if (p) spawnSpark(p, f.plan.boardStartMs + hit.frame * timing.timestepMs);`, and after `applyFrame(...)`: `drawSparks(elapsed);`. In `land()` call `hideSparks();`. CSS: `.mm-spark { pointer-events: none; z-index: 6; }` (same layer as the lane marble; check the S3 z stack in `marble.css` and pick the value that draws above pegs and bumpers). Import `SPARK` from `marbleLayout` and `hitContactPoint` from `replayModel`.

- [ ] **Step 7: run marbleScreen + marbleReplay tests; PASS. typecheck. Lead commits** `feat(marble): pooled hit sparks (MM-R42)`.

---

### Task 9: Docs, QA gate, owner gate (lead)

- [ ] `docs/CODEMAP.md`: add `src/game/dom/screens/pushGesture.ts` (PUSH gesture, MM-R44), `src/game/dom/screens/marbleReveal.ts` (Mystery reveal, MM-R40/R41), `tools/qa/marble-sim-bench.mjs` (MM-R47 bench).
- [ ] `CHANGELOG.md` `[Unreleased]`: one line per task commit (lead adds with each commit).
- [ ] `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 S4: "Built 2026-12-xx" note with the bench verdict and the final launch range.
- [ ] Full suite + typecheck sequentially; `detect_changes` vs this plan's file map (one line in the verify report).
- [ ] Opus final review of the branch (requesting-code-review).
- [ ] agy visual QA (Neon medium): screenshots at 540x960 and 540x1200 plus a motion capture of: a coin shot with sparks, a forced skin reveal (wobble -> card -> Equip), a forced duplicate reveal (OWNED -> close -> burst + chip count-up), hold auto-fire for 3 shots, Reduce Motion shot. Debug hooks: `?debug=1`; forcing a reward is not possible from the UI, so agy uses a pity-limit run (`+50` marbles, hold PUSH until pity forces Mystery) or the lead provides a `?debug=1&marbleForce=<slot>` hook only if needed (out of scope unless agy is blocked).
- [ ] Owner look (end user), then merge `--no-ff` into `version/v0.4`. Redmi 12 gate stays open in STATUS until the phone is available.
- [ ] STATUS rewrite; background `node .gitnexus/run.cjs analyze --index-only --workers 2` after the merge.
