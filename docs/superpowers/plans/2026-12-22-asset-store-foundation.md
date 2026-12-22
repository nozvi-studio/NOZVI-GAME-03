# Asset store foundation - plan (step 1 of 7)

> Executed inline in the session that wrote it (TDD); the code is in the listed files, so it is not repeated here.

**Goal:** the asset store, the upload pacer and the Phaser adapter exist, tested, and no screen uses them yet.
**Spec:** `docs/superpowers/specs/2026-12-22-asset-management-design.md` (ASSET-R1..R3, R6, R15).
**Later steps** get their own short plan when they start, because each one is tuned by the phone numbers of the step before.

## Constraints
- `manifest.ts`, `assetStore.ts`, `uploadPacer.ts`: no Phaser, no DOM. No new dependency. Strict TypeScript.
- The pacing override sits on one loader instance, never on Phaser's prototype.
- Behaviour of the game does not change in this step.

## Refinements to the spec's step 1
- Bundle contents enter the manifest together with the screen that starts using them (steps 2-4). Listing them now would duplicate keys that the old loaders still own.
- "Priority on PLAY" is the pacer's `cover(true)`: all bundles share one loader, so what PLAY needs is the unlimited upload rate.

## Tasks
- [x] **1. Upload pacer** - `src/game/assets/uploadPacer.ts`, test `tests/game/assets/uploadPacer.test.ts`.
  `createUploadPacer(nextFrame): UploadPacer` with `push(job)`, `cover(on)`, `waiting`.
- [x] **2. Asset store** - `manifest.ts` (entry types), `assetStore.ts`, test `assetStore.test.ts`.
  `createAssetStore(bundles, backend): AssetStore` with `ensure(id)`, `hold(id)`, `state(id)`, `progress(ids)`.
- [x] **3. Phaser adapter** - `phaserAssets.ts`, test `phaserAssets.test.ts`; `dropPartialRig` extracted from `SkinRigLoader` (blast radius: private method, behaviour kept, its tests stay green).
  `createPhaserAssets(scene, pacer): AssetBackend`.
- [x] **4. Clean-code guard** - `tests/game/assets/loaderGuard.test.ts`: the list of files that still load by themselves may only shrink.
- [ ] **5. Close** - full suite, typecheck, CODEMAP / CHANGELOG / STATUS, commit, reviewer.
