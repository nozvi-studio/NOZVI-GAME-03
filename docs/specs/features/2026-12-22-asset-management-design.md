# Asset management - design

**Status:** approved by the owner in chat, 2026-12-22.
**Evidence:** [EXPERIMENTS.md](../../design/resource-loading/EXPERIMENTS.md) (T0-T12), [README.md](../../design/resource-loading/README.md). **Branch:** `perf/resource-loading` -> `version/v0.6`.
**Requirement IDs:** ASSET-R1..R16.

## 1. Goal
One place owns every game asset: when it loads, that it loads and uploads once, how much work a frame may take, and when it is released. The loading screen does the real work for Home inside the owner's 2.5 s minimum.

**Out of scope:** in-run frame rate (TI-02..TI-04, next v0.6 task), the length of the studio intro, the look of the loading screen, adding React (research: no).

## 2. Today
- Boot, MetaBg, Game, the marble preload, the HUD icons, the skin loader and the background loop each start their own loads. Only skins have an owner and eviction.
- Boot loads in-run assets that Home does not need, and not the Home assets it does need.
- Every rig page is uploaded to the GPU twice; 17 textures exist only for a debug page.
- Moving between screens already repeats no game file request and no image upload (T12, default skin). The waste is at start-up, so that is where the change is.

## 3. Approaches
| | Approach | Verdict |
|---|---|---|
| A | Put the trial patches where the slow spots are | Fast, but loading stays spread out and the next screen repeats the problem. Trial T7 shows how: background loading without a shared owner made PLAY take 5 s |
| **B** | **A manifest and one asset store; scenes only ask for a bundle** | **Recommended.** About four small modules, no new dependency |
| C | A third-party asset pipeline or a rewrite | More than this game needs |

## 4. Structure (`src/game/assets/`)
| Module | Does | Phaser? |
|---|---|---|
| `manifest.ts` | Lists the entries of each bundle: key, kind (image, svg, json, rig), URL, size | no |
| `assetStore.ts` | State of each bundle (idle, loading, ready, failed), one shared promise per bundle, priority, owners, release | no |
| `uploadPacer.ts` | Decides how many finished images may be handed to the GPU this frame | no |
| `phaserAssets.ts` | Runs the store on the loader of one persistent scene (`AssetLoaderScene`) | yes |

A scene says `assets.ensure('run')` and gets a promise. It never calls `this.load`.

| Bundle | Content | Loads | Released |
|---|---|---|---|
| loading | background, logo, mango rig | first | the background (6 MB) once Home is shown |
| home | live background, logo rig, equipped skin, props | during the loading screen | kept |
| run | hazard and pickup rigs, HUD icons, skill art, run background | after Home is live, or at once on PLAY | kept (players replay) |
| reveal | ray fans and effects of a skin reveal | after `run`, for every player | browser cache; the three ray fans stay on the GPU |
| marble | machine, egg, coins | after `reveal`, once the machine is unlocked | browser cache; no GPU copy |
| skin | rigs and stills of other skins | on demand, by the existing `SkinRigLoader` rules | its existing LRU |

## 5. Rules
- **ASSET-R1** Every asset URL is in the manifest or in `skinAssets.ts`; no scene or screen starts a load itself.
- **ASSET-R2** Asking for a bundle that is loading or ready never starts a second load; all callers share one promise.
- **ASSET-R3** A failed file is retried by Phaser (2 times, as today). If it still fails the bundle finishes as "ready with gaps" and today's fallbacks apply (static logo, portrait, drawn hazards). A failure never blocks the game; a later request tries the missing files again.
- **ASSET-R4** The loading bar shows progress by file size over `loading` + `home`, never goes backwards and never runs ahead of the real load. The 2.5 s minimum (LOAD-R10) stays.
- **ASSET-R5** The game chunk is downloaded and compiled during the studio intro, not executed.
- **ASSET-R6** While something is animating, at most one image per frame is finished and uploaded, one inline drawing per frame is prepared, and files are downloaded one at a time (`ui.assets.parallelVisible`). When a cover hides the screen (the PLAY veil) there is no limit.
- **ASSET-R7** Home opens with its live layer in the first frame. When every asset is already loaded, `MetaBgScene` is ready inside `scene.start()`; the UI must handle that case (trial T1).
- **ASSET-R8** PLAY waits for `run` behind the existing veil, before the run starts, so Game and HUD are both created with their textures (trial T7). The veil's 4 s limit still applies: after it the run starts with fallbacks.
- **ASSET-R9** `run` starts as soon as Home's files are in, inside what is left of the 2.5 s; the loading screen does not wait for it and it goes on behind Home. (Changed by measurement, T16-T18: a delay after Home made PLAY slow and Home stutter.)
- **ASSET-R10** Rigby2D uses the texture Phaser uploaded. One owner deletes it: eviction must not delete it twice or while it is in use.
- **ASSET-R11** The marble art no longer loads with Home.
- **ASSET-R12** Textures that only the debug art preview uses load in that page only.
- **ASSET-R13** Sound effects load in groups: common ones at the first tap, skin voices and the rest later. Today the first tap fetches all 36 files and both music tracks. The gain is **not measured yet**; it is measured before and after.
- **ASSET-R14** Lighter files: art as WebP, effects as AAC. The source art stays byte-exact (LOGO rule, `skins:import --check`); the lighter copies are produced by a script or at build time. The owner reviews the art before it ships.
- **ASSET-R15** Numbers live in `balance.json`; the store, the manifest and the pacer have no Phaser imports.
- **ASSET-R16** Web and APK use the same code and the same bundles.

## 6. Tests that keep it clean
- Store: ten callers, one load; release only after the last owner; failure and retry; priority change on PLAY.
- Pacer: one image per frame when visible, no limit when covered.
- Guards: every manifest file exists; no key or URL twice; no `load.image`, `load.svg` or `rigby(` outside `src/game/assets/`.
- Home is live in the first frame when everything is cached. PLAY during a load: no missing texture, no "key already in use".
- Phone: the before / after scripts, each time with a real screenshot.

## 7. Order of work (each step is merged and measured on its own)
1. Manifest, store, pacer and the adapter, with tests; nothing uses them yet.
2. Boot and Home (R4, R5, R7, R12).
3. PLAY and the run bundle (R8, R9).
4. Marble (R11), then a single rig upload (R10) and the release rules.
5. Home is built and drawn behind the loading screen, so it opens without an empty screen or a freeze (T21, T22).
6. Lighter files (R14), after the owner's art review.
7. Remove the old loading code and the dead exports; update CODEMAP and ARCHITECTURE; write the lessons into `POST-PROJECT-IMPROVEMENTS.md`.

Sound groups (R13) moved out of this list (owner, 2026-12-23): they are built with the sounds still owed and the menu music that starts by itself.

## 8. Done when
Redmi 12, Chrome, new player, files over USB, median of 3 runs, unless stated.

| | Today | Trial | Target |
|---|---|---|---|
| Intro tap to Home complete | 8.5 s | 5.5 s | 6 s or less |
| Same, 4G, marble unlocked | 20.6 s | 7.4 s | 8 s or less |
| Longest freeze in the loading screen | 1.1 s | 0.19 s | 0.25 s or less |
| Longest freeze when Home opens | 0.26 s | 0.12 s (0.40 s with `gate`) | 0.26 s or less |
| PLAY at once to the run | 1.29 s | 1.55 s | 1.55 s or less |
| Image uploads repeated when changing screens | 0 | 0 | 0 |

Inside the Android app on the Redmi 12 (T13):

| | Today | Trial | Target |
|---|---|---|---|
| Intro tap to Home complete | 6.5 s | 5.1 s | 5.3 s or less |
| Longest freeze in the loading screen | 0.84 s | 0.13 s | 0.25 s or less |
| Longest freeze when Home opens | 0.19 s | 0.30 s | 0.20 s or less |
| PLAY at once to the run | 0.82 s | 0.94 s | 0.94 s or less |

Also: the Xiaomi 11T Pro is not slower than today, memory settles over 15 rounds, all tests pass.

## 9. Risks
- **Wide change:** GitNexus rates `SkinRigLoader` critical (25 dependents, 5 flows). Its rules stay; only the way it downloads changes, in its own step.
- **Phaser internals:** pacing overrides one loader method. It is set on our single loader instance, not on Phaser's prototype, and a test fails if a Phaser update changes the method.
- **Vendored Rigby2D:** R10 changes the local patch; screenshots of every rig are compared.
- **Not known yet:** about 1.5 s of browser work before the loading screen on the Redmi 12.
