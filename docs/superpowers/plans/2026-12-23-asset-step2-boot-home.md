# Asset management step 2: Boot and Home - plan

> Executed inline (TDD) by the session that wrote it.

**Goal:** the loading screen loads Home through the asset store, paced, and Home opens live in its first frame.
**Spec:** `docs/superpowers/specs/2026-12-22-asset-management-design.md` (ASSET-R1, R4, R5, R7, R12; the `loading` release rule).

## Decisions
- `run` still loads inside the loading screen in this step, through the store. Step 3 moves it out together with the PLAY gate; moving it earlier would make PLAY slower in between (trial T7).
- `RigLoaderScene` is active from the game's first frame, so its loader can serve the store. It starts serving skins when Boot asks (`serveSkins`), after Home's files are in: `SkinRigLoader` then adopts the equipped rig instead of loading it, so a rig has one requester.
- The loading screen's mango picture and the game's mango prop are the same file and now the same key.
- The game chunk is preloaded with a `modulepreload` tag added at build time; `boot.ts` does not change.

## Blast radius (GitNexus)
`preloadHudIcons`: 1 caller (Boot), low. `preloadSkins`: Boot, `ensureSkinTextures`, low. `SkinRigLoader`: rules unchanged; only the moment of `attach` moves. `MetaBgScene.preload` / `create`: Home, Characters, Marble reveal.

## Tasks
- [ ] 1. `bundles.ts` (contents of `loading`, `home`, `run`) and `gameAssets.ts` (install / look up the store), tests: files exist, sizes match, no key or URL twice, names match the background's own data.
- [ ] 2. `metaBgSwitch.ts` taken out of `main.ts`, with the ready-inside-start case (ASSET-R7).
- [ ] 3. `RigLoaderScene`, `BootScene`, `MetaBgScene`, `ArtPreviewScene` on the store; the old preloads they used are deleted; LEGACY list shorter.
- [ ] 4. `modulepreload` at build time.
- [ ] 5. Full suite, desktop check with screenshots, phone before / after, log, commit, review.
