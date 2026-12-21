# Meta r3 owner feedback round 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the owner's 2026-12-21 per-screen feedback (META3-R18..R27): smaller currency pills with new icons, aligned titles, cleaner Settings with legal links and a custom language dropdown, horizontal expandable skill cards, smaller Skins button, no "Default" chip, no overlap on the Skins stage.

**Architecture:** DOM meta screens only (`src/game/dom/`), plus one pure helper in `src/game/flow/` if needed. No `src/core` / `src/meta` rule changes (MEC-007-R8 stays; EQUIP reuses `tapCard`). Sizes are CSS tokens; URLs live in `config/about.json`; strings in i18n catalogues.

**Tech Stack:** TypeScript strict, Vite, Vitest + happy-dom, plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-20-meta-r3-design.md` section "Owner feedback round 2" (META3-R18..R27); `docs/specs/mechanics/MEC-007-loadout.md` R7 amendment.

## Global Constraints
- Branch `feat/meta-r3` (main checkout). Do not branch, do not commit; the lead commits.
- Owner verifies by eye on the device: **no frame captures, no agy critique, no dev server** in implementer tasks.
- Never run `gitnexus analyze`. Query code with `node D:/Working/ASOL/NOZVI/NOZVI-GAME-03/.gitnexus/run.cjs context <Symbol>` before editing a symbol; grep only for CSS / i18n / config.
- Windows Vitest: `npx vitest run <path> --configLoader native --pool threads --maxWorkers 2`. Run only the touched tests while working; at the end of the task run `npm run typecheck` and the full `npm test` once (sequentially).
- Repo text in English; player strings go into `src/game/i18n/en.ts` **and** all 9 locale files in `src/game/i18n/locales/` (provisional translations are fine; vi given below). Never round-trip files through PowerShell Get-Content / Set-Content; use the Edit tool. Keep each file's existing line endings.
- No magic numbers in TS: sizes in CSS tokens, URLs in `config/about.json`.
- Requirement ID in each test name and a one-line comment at the main implementing code (`// META3-R21 ...`).
- Reduce Motion: any new animation is skipped under `.reduced-motion` and `prefers-reduced-motion`.
- Touch targets stay >= 44 px (`--hit-min`), using an invisible `::after` hit area where the visual is smaller (pattern: `.d4-settings-noscroll .d4-toggle-btn::after` in `src/game/dom/styles/mystic.css`).
- Report back: files changed, tests added, test + typecheck output tail, anything not done.

---

### Task 1: Smaller pill row and aligned titles (META3-R18)

**Files:**
- Modify: `src/game/dom/styles/nav.css` (tokens at the top: `--nav-pill-h`, `--nav-pill-clear`; `.d4-nav-pill`, `.d4-nav-pill-ico`; the title rules under "NAV-R3 titles sit --nav-title-gap below the pill row", `#ui-root.d4-nav-screen .d4-settings-top`)
- Test: `tests/game/dom/navCss.test.ts` (existing CSS-text tests; follow its pattern)

**Interfaces:**
- Produces: CSS tokens `--nav-pill-h: 28px`, `--nav-pill-ico: 22px`, `--nav-pill-font: 13px`; class names unchanged (`d4-nav-pill`, `d4-nav-pill-ico is-coin|is-mrb`) so Task 5 only swaps the background image.

- [ ] **Step 1: Write failing tests** in `tests/game/dom/navCss.test.ts`: `META3-R18 pill tokens` asserts nav.css contains `--nav-pill-h: 28px`, `--nav-pill-ico: 22px`, `.d4-nav-pill-ico` uses `var(--nav-pill-ico)` for width and height, and the pill font uses `var(--nav-pill-font)`. `META3-R18 settings title follows the pill row` asserts the `.d4-settings-top` dock rule no longer uses `--nav-pill-clear` and instead uses `calc(var(--nav-pill-bottom) + var(--nav-title-gap)` like `.d4-loadout-header`.
- [ ] **Step 2: Run** `npx vitest run tests/game/dom/navCss.test.ts --configLoader native --pool threads --maxWorkers 2` → the new tests FAIL.
- [ ] **Step 3: Implement.** Tokens: `--nav-pill-h: 28px; --nav-pill-ico: 22px; --nav-pill-font: 13px;`. `.d4-nav-pill`: `gap: 5px; padding: 0 10px 0 3px; font: 900 var(--nav-pill-font) var(--font-ui);`. `.d4-nav-pill-ico { width: var(--nav-pill-ico); height: var(--nav-pill-ico); }`. Settings: replace `#ui-root.d4-nav-screen .d4-settings-top { min-height: var(--nav-pill-clear); }` with a rule that gives the Settings title the same gap as the other titles: `#ui-root.d4-nav-screen .d4-settings-top { min-height: 0; height: 0; }` plus `#ui-root.d4-nav-screen .d4-settings.d4-mystic > .d4-settings-title { margin-top: max(0px, calc(var(--nav-pill-bottom) + var(--nav-title-gap) - max(14px, var(--safe-top, 0px)))); }` (14 px = the Settings screen top padding in `mystic.css` `.d4-settings.d4-mystic`). Check the flex `gap` of `.d4-settings.d4-mystic` (`--set-screen-gap`, 6 px) is accounted for so the title-to-pill gap equals `--nav-title-gap` (subtract it in the calc if the empty `.d4-settings-top` still takes a gap slot). Remove `--nav-pill-clear` if nothing else uses it (grep). The Skins / Skills / Shop title rules already derive from `--nav-pill-bottom`, so they rise automatically: verify by reading them, do not change their formulas.
- [ ] **Step 4: Run** the navCss tests → PASS; also run `tests/game/dom/settingsScreen.test.ts tests/game/dom/navDock.test.ts`.
- [ ] **Step 5: Report** (no commit).

### Task 2: Settings - frames, legal links, custom language dropdown (META3-R20..R22)

**Files:**
- Create: `src/game/dom/screens/langPicker.ts` (custom dropdown, pure DOM)
- Modify: `src/game/dom/screens/settingsScreen.ts` (language row, ABOUT group)
- Modify: `src/game/flow/settingsView.ts` (about group rows: add `'legal'`)
- Modify: `config/about.json` (add `privacyUrl`, `termsUrl`)
- Modify: `src/game/dom/styles/mystic.css` (`.d4-settings-group` box-shadow; new `.d4-lang*` and `.d4-settings-legal*` rules next to the META3-R13 block near line 1445)
- Modify: `src/game/i18n/en.ts` + 9 locales: `settings.privacy`, `settings.terms`
- Test: `tests/game/dom/settingsScreen.test.ts`, `tests/game/settingsView.test.ts`, new `tests/game/dom/langPicker.test.ts`

**Interfaces:**
- Produces: `createLangPicker(opts: { id: string; qa: string; label: string; options: { id: string; endonym: string }[]; value: string; onChange(id: string): void }): { el: HTMLElement; button: HTMLButtonElement; set(value: string): void; dispose(): void }`.
- `SettingsGroupRow` gains `'legal'`; about group rows become `['legal', 'version', 'contact']`.

- [ ] **Step 1: Failing tests.**
  - `settingsView.test.ts`: `META3-R21 about group lists legal first` → `settingsView(...).groups.find(g => g.id === 'about')!.rows` equals `['legal', 'version', 'contact']`.
  - `settingsScreen.test.ts` (tab mode): `META3-R21 legal links` → two anchors `[data-qa="settings-privacy"]` / `[data-qa="settings-terms"]` with `href` equal to `about.privacyUrl` / `about.termsUrl` (import `config/about.json`), `target="_blank"`, `rel` containing `noopener`; labels from `t('settings.privacy')` / `t('settings.terms')`. Pause overlay mode has neither link.
  - `langPicker.test.ts`: `META3-R22` cases: renders a button (`aria-haspopup="listbox"`, `aria-expanded="false"`) showing the endonym of `value`; click opens a `role="listbox"` with one `role="option"` per option and `aria-selected="true"` on the current one; clicking an option calls `onChange(id)` once, closes, updates the button text; clicking the current option closes without `onChange`; Escape closes and returns focus to the button; ArrowDown / ArrowUp move `aria-activedescendant`, Enter picks; a `pointerdown` outside closes; `dispose()` removes the document listeners (open, dispose, then outside pointerdown throws nothing and `onChange` is not called).
  - `settingsScreen.test.ts`: update the existing language tests that drive `select.value` + `change` to open the picker and click the option instead; keep their assertions (save, locale switch, overlay defers the locale). `data-qa="settings-language"` moves to the picker button.
- [ ] **Step 2: Run** those three test files → new tests FAIL.
- [ ] **Step 3: Implement.**
  - `about.json`: `{ "version": "0.5.0", "supportEmail": "support@alpaca-solutions.com", "privacyUrl": "https://dev.nozvi.pages.dev/privacy-policy/", "termsUrl": "https://dev.nozvi.pages.dev/term-of-service/" }`.
  - `settingsView.ts`: add `'legal'` to the `SettingsGroupRow` union and the about rows.
  - `settingsScreen.ts` group loop: `id === 'legal'` → a `div.d4-settings-legal` holding two `a.d4-settings-legal-link` (`target="_blank"`, `rel="noopener noreferrer"`, data-qa above, label text + a small external-link chevron `›`). The ABOUT body currently is one flex row (`[data-qa="settings-group-about"] .d4-settings-group-body` rule): change it to a column: legal row on top (two links side by side, each half width, 36 px visual / 44 px hit via `::after`), a separator, then the existing version + Contact Us row.
  - `langPicker.ts`: button `.d4-lang-btn` (endonym + chevron SVG) and a list `ul.d4-lang-list[role=listbox]` appended inside `.d4-lang` (position relative). The list opens below the button, or above when `getBoundingClientRect` shows less room below than its height (class `is-up`); `max-height: min(50vh, 300px)` with internal scroll. Options are `li[role=option]` with `lang` set; the current one gets a check mark. Document `pointerdown` listener only while open. Each option is >= 44 px high.
  - `settingsScreen.ts` `language()`: replace the `<select>` with `createLangPicker`, same `onChange` body as the old `change` handler (save, return if overlay, setLocale, refreshNav, renderTitle, rebuild, then focus `[data-qa="settings-language"]`). The `<label for>` becomes a `span` with `id` and the button gets `aria-labelledby`. Keep the overlay hint (`aria-describedby`).
  - CSS (`mystic.css`): `.d4-settings-group` box-shadow drops `0 6px 14px rgba(2, 22, 26, .45)` (keep the two insets and `0 2px 0 var(--set-frame-drop)`) - META3-R20. `.d4-lang-btn`: mist face `var(--set-mist)` / white top, `1.5px solid` teal outline (`var(--set-frame-mid)`), radius 12 px, `min-height: var(--set-ctl-h, 36px)`, font 800 14px `var(--font-ui)`, `color: var(--ui-text-dark)`, chevron rotates 180deg while open (`aria-expanded="true"`). `.d4-lang-list`: card `background: #fff; border: 2px solid var(--set-frame-mid); border-radius: 14px; box-shadow: 0 2px 0 var(--set-frame-drop);` (hard lip, no blur, matching R20), `z-index` above the other groups, options separated by `var(--set-sep)`, the active option tinted `rgba(88, 204, 2, .14)`. The pause sheet (`.d4-mystic-sheet`) uses the same classes. Remove the now-unused `.d4-settings-select` rules only if nothing else uses them (grep).
  - i18n keys `settings.privacy` / `settings.terms`: en `Privacy Policy` / `Terms of Service`; vi `Chính sách bảo mật` / `Điều khoản dịch vụ`; other locales provisional translations (keep them short: they sit half width at 360 px). Run `tests/game/i18n` to keep the key-parity tests green.
- [ ] **Step 4: Run** the three files plus `tests/game/i18n` and `tests/game/dom/audioFlow.test.ts` → PASS.
- [ ] **Step 5: Report.**

### Task 3: Skins - smaller button, no Default chip, stage overlap (META3-R25..R27)

**Files:**
- Modify: `src/game/dom/screens/charactersScreen.ts` (rarity chip around line 202), `src/game/dom/styles/nav.css` (`--nav-cta-h`, the `.d4-chars-footer .d4-cta` dock rule), `src/game/dom/styles/mystic.css` / `screens.css` (`.d4-chars-footer .d4-cta`, `.d4-chars-buy-coin`)
- Test: `tests/game/dom/charactersScreen.test.ts`, `tests/game/dom/navCss.test.ts`

- [ ] **Step 1: Failing tests.** `META3-R26 default skin has no rarity chip` (select the default skin: `[data-qa="chars-rarity"]` is hidden (`hidden` attribute) ; a common skin shows it with `t('rarity.common')`). `META3-R25 compact CTA` (CSS text: `--nav-cta-h: 44px` and the footer CTA rule sets `max-width: var(--nav-cta-w)` with `--nav-cta-w: 220px` and centres it).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `rarityEl.hidden = v.rarity === 'default'` in the render function (keep text update). CSS: `--nav-cta-h: 44px; --nav-cta-w: 220px;`; footer CTA `width: 100%; max-width: var(--nav-cta-w); margin-inline: auto; font-size: 18px;` and the coin glyph 18 px. Check `.d4-chars-footer` is a flex / grid that lets the button centre.
- [ ] **Step 4: Stage overlap - systematic debugging (superpowers:systematic-debugging), root cause before fix.** The owner sees the snake head on the Skins stage covered by "the table" (most likely the pedestal / identity / footer DOM drawn over the head, or the head slot rect clipped). Facts: the live rig is drawn on the Phaser canvas *under* the DOM (MetaBgScene `heroCam`, placed from the DOM slot rect via `metaHeroPlacement` in `src/game/art/snakeRigModel.ts`); anything DOM over the slot covers it. Steps: read `charactersScreen.ts` stage build (`d4-chars-stage`, `d4-chars-halo`, `d4-chars-hero-wrap`) and the CSS for `.d4-chars-stage`, `.d4-chars-halo`, `.d4-chars-identity`, `.d4-chars-footer` (grep `d4-chars-` in `src/game/dom/styles/`); compute, for 360x640 and 390x844 (`#ui-root` 360 px logical width), whether the hero slot rect overlaps the identity row / footer / any opaque background (the CTA got smaller in this task, which changes the layout, so test after Step 3). Use `node .gitnexus/run.cjs context metaHeroPlacement` to read how the rig size relates to the slot (`balance.ui.snakeRig` meta scale: a rig taller than its slot spills under the next DOM block). Write the root cause in the report. Fix at the cause (slot size / rig meta scale / stacking), not by hiding elements; add a test that pins it (e.g. the CSS rule or the placement maths in `tests/game/snakeRigMeta.test.ts`). If it cannot be found without a real browser, stop and report your top hypotheses with evidence; the lead will instrument Chrome.
- [ ] **Step 5: Run** charactersScreen, navCss, snakeRigMeta, metaSnakeHero tests → PASS. Report.

### Task 4: Skills tab - horizontal expandable cards (META3-R23..R24)

**Files:**
- Modify: `src/game/dom/screens/loadoutScreen.ts`, `src/game/dom/styles/mystic.css` (grep `d4-loadout` / `d4-skill` rules), `src/game/dom/styles/nav.css` (remove `.d4-loadout.is-tab .d4-nav-note`)
- Modify: `src/game/i18n/en.ts` + 9 locales: add `loadout.equip`, `loadout.inUse`; delete `nav.skillNote` from all catalogues
- Test: `tests/game/dom/` loadout screen tests (find them: `grep -rl "loadout-card-" tests/game/dom`), `tests/game/i18n/noRawStrings.test.ts`

**Interfaces:**
- Consumes: `tapCard`, `tapSlot` (`src/game/flow/loadoutEdit.ts`), `loadoutView` (`SkillCardView.desc`, `.slot`, `.locked`, `.unlockLevel`, `.cost`).
- Produces: DOM `[data-qa="loadout-card-<id>"]` (the card, `aria-expanded`), `[data-qa="loadout-equip-<id>"]` (button, only when unlocked and not in a slot), `[data-qa="loadout-inuse-<id>"]` (label, when in a slot), `[data-qa="loadout-desc-<id>"]` (description region).

- [ ] **Step 1: Failing tests** (happy-dom, real clicks):
  - `META3-R23 tapping a card expands its description only`: click card body → `aria-expanded="true"`, desc text equals `t(desc.key, desc.vars)`; selection unchanged (`session.loadoutModel().selection` / the slot images unchanged).
  - `META3-R23 one card expanded at a time`: expand A then B → A collapses; click B again → collapses.
  - `META3-R23 EQUIP follows tapCard`: with slot 0 active and the skill not in a slot, click `loadout-equip-<id>` → slot 0 holds it, `confirmLoadout` called in tab mode, the card now shows `loadout-inuse-<id>` and no equip button; the click does not toggle expansion (`stopPropagation`).
  - `META3-R23 in-use label is not a button` (no `button` element inside `loadout-inuse-<id>`).
  - `META3-R23 locked card`: no equip button, shows `t('loadout.unlocksAt', { level })`; expanding it shows the same unlock text instead of a description.
  - `META3-R24 header`: no `.d4-loadout-hero-wrap`, no `[data-qa="loadout-note"]`, `metaHero.setSlot` never called by this screen; slot row still has `slotCount` slot buttons.
  - Update / delete old tests that relied on clicking a card to pick it or on the hero / note.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
  - Header: drop the hero branch (and its imports `isRiggedSkin`, `activeSkin`, `createHeroStage`, `HeroStage`, and the `metaHero.setSlot` calls in mount / dispose); header = lead slot + title + `el('span', 'd4-loadout-spacer')`. Drop `note`.
  - Card (one `div.d4-skill-row` per card, `role="group"`): inner `button.d4-skill-row-main` (the expand toggle, `aria-expanded`, `aria-controls` the desc id) containing medallion (`d4-skill-medallion` + tone + art + lock badge as today), `span.d4-skill-row-text` (name + cost pill or unlock pill as today), `span.d4-skill-row-gap` (empty, `flex: 1`, reserved for future level bars - comment `// META3-R23 reserved for skill-level bars (GDD Parking lot)`); then the action at the right: `button.d4-skill-equip` (text `t('loadout.equip')`) when `!c.locked && c.slot === null`, `span.d4-skill-inuse` (`t('loadout.inUse')`) when `c.slot !== null`, nothing when locked. Below, `div.d4-skill-desc` (`id`, `hidden` unless expanded). Keep `expanded: SkillId | null` in the screen closure and re-render as today. Equip click: same body as the old card click (`tapCard`, denied shake + `nope` if unchanged, `confirmLoadout` in tab mode, `uiTap`, `render()`).
  - Do not nest a button inside a button: the row is a `div`, main and equip are sibling buttons.
  - CSS: cards full width, min-height 64 px, radius 18 px, same surface / outline / lip tokens the 2x2 cards use today (reuse their colours; only the layout changes); medallion 48 px; equip button pill 36 px visual / 44 px hit (`::after`), green CTA tone; in-use label muted teal; selected cards keep the current selected border; description `font: 800 13px var(--font-ui)`, padding 0 14px 12px, expand animates `grid-template-rows 0fr -> 1fr` 160 ms (none under reduced motion). Slot row: scale the slot buttons to ~80% (slot orb and tag sizes via tokens `--slot-orb`, `--slot-h`). Delete the `.d4-loadout-grid` 2x2 rules that no longer apply and the `.d4-nav-note` rule in nav.css.
  - i18n: en `loadout.equip: 'EQUIP'`, `loadout.inUse: 'IN USE'`; vi `TRANG BỊ` / `ĐANG DÙNG`; other locales provisional, short (<= 10 chars where possible). Remove `nav.skillNote` everywhere.
- [ ] **Step 4: Run** the loadout tests, `tests/game/i18n`, `tests/game/dom/navCss.test.ts` → PASS; then `npm run typecheck`, full `npm test`.
- [ ] **Step 5: Report.**

### Task 5: Currency icons (META3-R19) - lead + agy, owner approval gate

**Files:**
- Create: `tmp/icons-gen/cur-coin.png`, `cur-marble.png` (512 px RGBA, not committed), `public/ui/currency/coin.webp`, `marble.webp`, `tools/art/currencyIcons.py` (export, same as `tools/art/navIcons.py`)
- Modify: `src/game/dom/styles/nav.css` (`.d4-nav-pill-ico.is-coin` / `.is-mrb` backgrounds), optionally `mystic.css` `.d4-chars-buy-coin`
- Test: `tests/game/dom/navCss.test.ts` (`META3-R19` asserts both pill icons use `/ui/currency/*.webp`), a file-exists check like the nav icon test (`grep -rn "ui/nav" tests/game/dom`)

- [ ] **Step 1:** Lead briefs agy (Neon medium, image generation): two icons in the exact style of `public/ui/nav/*.webp` (show them as references): gold coin, mango embossed on the face, thick dark outline, top-left highlight, transparent background, centred, no text; glass marble matching `public/marble/marble.png`, cleaner. 512 px PNG into `tmp/icons-gen/`.
- [ ] **Step 2:** Lead shows the two PNG paths to the owner for approval (this is the only visual the owner sees before it ships); regenerate on feedback.
- [ ] **Step 3:** Export with `python tools/art/currencyIcons.py tmp/icons-gen public/ui/currency` (128 px WebP q90), wire the CSS (`background: url(/ui/currency/coin.webp) center / contain no-repeat; border: 0;`), test, report.

### Task 6: Docs, verification, commit (lead)
- [ ] CHANGELOG `[Unreleased]` lines (META3-R18..R27), CODEMAP (`langPicker.ts`, `public/ui/currency/`, `tools/art/currencyIcons.py`), DECISIONS (EQUIP without remove keeps MEC-007-R8; legal URLs in about.json), STATUS.
- [ ] `npm run typecheck` then `npm test`; `detect_changes` vs this plan; Sonnet review of the diff; commit per task with Conventional Commits.
- [ ] Hand to the owner for the device check (dev server `npx vite --host --port 5181 --strictPort`).

## Blast radius
- `navDock.ts` pill markup unchanged; only CSS tokens change -> every dock screen title position (Skins, Skills, Settings, Shop) shifts up by 6 px; Marble screen `.mm-currencies` uses `--nav-pill-h` (shot-time chips shrink with it - acceptable, same row).
- `settingsScreen.ts` `language()` is shared by the tab and the Pause overlay (META3-R17): both get the picker. `settingsView` groups change -> `tests/game/settingsView.test.ts`.
- `loadoutScreen.ts` serves both the Skills tab and the Results -> Loadout flow (`fromResults`): both get the new cards; `tapCard` / MEC-007 core rules untouched.
- `charactersScreen.ts` render + CSS only; stage fix may touch `balance.ui.snakeRig` meta scale (affects the Home hero too - check `metaSnakeHero.test.ts`).
