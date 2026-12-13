# Language catalogues

I18N-R1, I18N-R4, I18N-R10 and I18N-R11: English (`src/game/i18n/en.ts`) is the source of truth. The nine translated catalogues preserve the supplied AI translation inputs verbatim. Translation wording has not been edited in card I3a.

| Locale | Status | Glossary summary |
|---|---|---|
| en | English source | mango; golden mango; energy orb; Marble machine |
| es | AI provisional - needs native review | mango = mango; energy orb = orbe de energ?a; Shield = Escudo; Marble machine = M?quina de canicas |
| pt | AI provisional - needs native review | mango = manga; energy orb = orbe de energia; Shield = Escudo; Marble machine = M?quina de bolinhas |
| fr | AI provisional - needs native review | mango = mangue; energy orb = orbe d'?nergie; Shield = Bouclier; Marble machine = Machine ? billes |
| de | AI provisional - needs native review | mango = Mango; golden mango = Goldmango; energy orb = Energiekugel; Marble machine = Murmelmaschine |
| ja | AI provisional - needs native review | mango = ????; golden mango = ??????; energy orb = ???????; Marble machine = ?????? |
| ko | AI provisional - needs native review | mango = ??; golden mango = ?? ??; energy orb = ??? ??; Marble machine = ?? ?? |
| zh-Hans | AI provisional - needs native review | mango = ??; golden mango = ???; energy orb = ???; Marble machine = ??? |
| id | AI provisional - needs native review | mango = mangga; golden mango = mangga emas; energy orb = bola energi; Marble machine = Mesin kelereng |
| vi | AI provisional - needs native review | mango = xo?i; golden mango = xo?i v?ng; energy orb = c?u n?ng l??ng; Marble machine = M?y bi |

The glossary summaries come from `tmp/i18n/<id>.glossary.md`. They summarize the supplied terminology, rather than certify its quality. Native review and the I18N-R11 independent back-translation sample review remain pending before merge. No such review is claimed by this wiring card.

## How to add a language

1. Mirror every key in `src/game/i18n/en.ts`, in the same order, in `src/game/i18n/locales/<id>.ts`. Export a `Record<string, string>` catalogue; preserve every `{placeholder}` and never use empty or raw-key values. AI translations start with `// PROVISIONAL: AI translation YYYY-MM-DD, needs native review`.
2. Import and register the catalogue with its locale id and untranslated endonym in `src/game/i18n/locales.ts`. For a new id beyond the current ten, also extend the accepted ids and device-language matching in `src/meta/locales.ts` and `src/game/i18n/detect.ts`, with detection tests.
3. Add its review status and a 3?6 term glossary summary to this table. Arrange independent sample back-translation and native review; record findings before changing the review status.
4. Run `npx vitest run tests/game/i18n --configLoader native --pool threads --maxWorkers 2`, then `npm run typecheck`. Check screens at the spec's viewport sizes, including long labels and script-specific fonts.

The raw-string guard scans `src/game/{dom,hud,juice,scenes,ui,flow}/**/*.ts`, including display wrappers and visible HTML text. Debug exceptions are restricted to the exact ArtPreview scene, the GameScene FPS receiver and the two marked debug-panel labels. Variable indirection is not tracked; reviewers must check strings assigned through variables and new wrapper helpers.
