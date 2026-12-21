# Language catalogues

I18N-R1, I18N-R4, I18N-R10 and I18N-R11: English (`src/game/i18n/en.ts`) is the source of truth. The nine translated catalogues are AI translations (Sonnet, 2026-12-13) with lead edits and the fixes from an independent back-translation check by a different model (Codex): see [backcheck-2026-12-13.md](backcheck-2026-12-13.md). Length-only flags in that report are left to the visual layout pass.

| Locale | Status | Shield / Mango Rain / Marble machine / Settings / Play |
|---|---|---|
| en | English source | Shield / Mango Rain / Marble machine / Settings / Play |
| es | AI provisional - needs native review | Escudo / Lluvia de mangos / Máquina de canicas / Ajustes / Jugar |
| pt | AI provisional - needs native review | Escudo / Chuva de mangas / Máquina de bolinhas / Ajustes / Jogar |
| fr | AI provisional - needs native review | Bouclier / Pluie de mangues / Machine à billes / Réglages / Jouer |
| de | AI provisional - needs native review | Schild / Mangoregen / Murmelmaschine / Einstellungen / Spielen |
| ja | AI provisional - needs native review | シールド / マンゴーレイン / ビー玉マシン / 設定 / プレイ |
| ko | AI provisional - needs native review | 실드 / 망고 비 / 구슬 머신 / 설정 / 플레이 |
| zh-Hans | AI provisional - needs native review | 护盾 / 芒果雨 / 弹珠机 / 设置 / 开始 |
| id | AI provisional - needs native review | Perisai / Hujan Mangga / Mesin kelereng / Pengaturan / Main |
| vi | AI provisional - needs native review | Khiên / Mưa Xoài / Máy bi / Cài đặt / Chơi |

The terms shown are read from the shipped catalogues. 2026-12-20: one agy review session against this glossary and store conventions, fixes applied after lead triage: [review-2026-12-20.md](review-2026-12-20.md). Native review is still pending for every locale; the independent back-translation check is done (meaning fixes applied).

**SKA-W1 skin names (2026-12-21).** `skin.<id>.name`, `skin.<id>.perk` and `a11y.hero.<id>` for the ten wave-1 skins (duck, frog, panda, fox, pig, hamster, mangocat, axolotl, otter, envcat) exist in all ten catalogues. Vietnamese is written for owner review; es, pt, fr, de, ja, ko, zh-Hans and id are AI-provisional (Sonnet 5.5) and need native review, like the rest of their catalogue. Rare perks name their FX, as capy's does.

## How to add a language

1. Mirror every key in `src/game/i18n/en.ts`, in the same order, in `src/game/i18n/locales/<id>.ts`. Export a `Record<string, string>` catalogue; preserve every `{placeholder}` and never use empty or raw-key values. AI translations start with `// PROVISIONAL: AI translation YYYY-MM-DD, needs native review`.
2. Import and register the catalogue with its locale id and untranslated endonym in `src/game/i18n/locales.ts`. For a new id beyond the current ten, also extend the accepted ids and device-language matching in `src/meta/locales.ts` and `src/game/i18n/detect.ts`, with detection tests.
3. Add its review status and a 3-6 term glossary summary to this table. Arrange independent sample back-translation and native review; record findings before changing the review status.
4. Run `npx vitest run tests/game/i18n --configLoader native --pool threads --maxWorkers 2`, then `npm run typecheck`. Check screens at the spec's viewport sizes, including long labels and script-specific fonts.

The raw-string guard scans `src/game/{dom,hud,juice,scenes,ui,flow}/**/*.ts`, including display wrappers and visible HTML text. Debug exceptions are restricted to the exact ArtPreview scene, the GameScene FPS receiver and the two marked debug-panel labels. Variable indirection is not tracked; reviewers must check strings assigned through variables and new wrapper helpers.
