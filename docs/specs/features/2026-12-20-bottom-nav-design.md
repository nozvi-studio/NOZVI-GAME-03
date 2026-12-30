# Bottom navigation dock (NAV-R1..R16)

**Status:** Approved by the owner 2026-12-20 (direction A v1, mockups `docs/design/mockups/d4/home-bottom-nav.html` and `docs/design/mockups/d4/nav-tabs/index.html`). **Milestone:** v0.5. **Supersedes:** the owner ruling 2026-11-23 "Home = PLAY only" and the GDD 10.3 screen flow (DECISIONS 2026-12-20 "Bottom navigation approved"); MEC-009-R6 (Home star button) is amended.

## Goal / Context
Menu screens are reached today through round buttons that differ per screen (Home top-right, Results top bar) and every screen has its own Back button. The owner approved one persistent bottom dock so the four meta areas (Shop, Skin, Skill, Settings) are one tap from each other and PLAY lives in the centre. This spec fixes the player-facing rules, which screens show the dock, and the technical shape. It reuses the existing screens; no screen is redesigned except for dropped Back / PLAY / currency chips.

## Owner decisions
- 2026-12-20: direction A v1 (arcade dock with a raised centre coin). Rejected: A v2, B (floating pill), C (tab bar + big PLAY on Home).
- 2026-12-20: Shop is shown **locked** before the first run ends (not hidden, not always open).
- 2026-12-20: Results is unchanged and hides the dock.
- 2026-12-20: Loadout reached from Results keeps its own PLAY; the Skill tab has none.
- 2026-12-20 (lead): the dock is one persistent DOM layer owned by `UiHost`.

## Player-facing rules
> **Amended by META3 (2026-12-21, `docs/specs/features/2026-12-20-meta-r3-design.md`):** NAV-R1 / R2 (five equal icon-only raster slots, label only on the active slot, no centre coin; the Home slot becomes PLAY on Home), NAV-R7 (Skins tab: action under the preview, 4-column scrolling tray) and NAV-R9 (grouped Settings tab; the Pause overlay is unchanged).

- **NAV-R1 Dock layout.** Five slots, in order: Shop, Skin, centre coin, Skill, Settings. Labels "Shop", "Skin", "Skill", "Settings"; the centre coin has no label. Icons as in the approved mockup (cart, crown, bolt in a cyan chip, gear; raised centre coin 92 px). The active tab has the gold highlight. Dock height 96 px, padding `10 8 22` (design px). Bottom padding = `max(22px, OS bottom inset)` (22 px = the mockup's gesture clearance; the OS inset is `env(safe-area-inset-bottom)` in design px, `viewport-fit=cover`), so the dock never sits under a system gesture bar. The SAFE-R1 comfort margin is for screens only. Every dock screen keeps 14 px above the centre coin's outer ring.
- **NAV-R2 Centre coin.** On Home it is the green PLAY: it starts a run with the saved loadout (same action as today's `home-play`, `bridge.startRun`). On every other dock tab it shows a house; a tap goes to Home (`bridge.goHome`).
- **NAV-R3 Shared currency row.** One pill row (coins + marbles) at top-left on every dock tab (Home included). It replaces the per-screen currency chips on those screens.
- **NAV-R4 Home.** The three top-right round buttons (Characters crown, Settings gear, Marble star) and the big PLAY bar are removed; their roles move to the dock. A debug-only export button may stay, `?debug=1` only.
- **NAV-R5 Shop tab.** Opens today's Marble machine, without a Back button and without the mascot corner (so the cabinet clears the dock). Badge = marble count (`99+` above 99, hidden at 0); the accessible label includes the count (as `home.marbleAria`).
- **NAV-R6 Shop lock.** Before `marbleUnlocked` (first run end, MEC-009-R5) the Shop tab is shown greyed with a lock icon; a tap shows the toast `nav.shopLocked` ("Play 1 run to unlock") and does not navigate. After the unlock it works normally. `?debug=1` unlocks it as today.
- **NAV-R7 Skin tab.** Today's Characters screen unchanged inside, no Back button. A red dot sits on the tab when a skin is affordable (same rule as today's `home-chars-dot`). The EQUIPPED / BUY control sits above the dock. The paged shelf (SKA-W1-R15) lands later in SKA-W1 Part B.
- **NAV-R8 Skill tab.** Today's Loadout screen without its PLAY and Back, plus the note `nav.skillNote` ("These skills go with you on your next run"; the dock's centre PLAY coin has no text, so the copy must not name a PLAY button). The choice is saved and used by the next PLAY from Home.
- **NAV-R9 Settings tab.** Today's Settings card without Back. The in-run Settings overlay opened from Pause is unchanged and shows no dock.
- **NAV-R10 Dock hidden.** The dock is hidden during a run (GameScene / HUD), Pause, the countdown, the Game Over card, Results, and while the Marble machine is shooting or revealing (from PUSH until the reveal is dismissed).
- **NAV-R11 Results unchanged.** Results keeps PLAY AGAIN, Home, Skills, Characters, Settings and Marble buttons (RES-V5); the dock is hidden. Results -> Characters / Settings / Marble / Home land on the dock tab screens with the dock visible (same screens). Results -> Skills opens Loadout in "from Results" mode: it keeps its PLAY (save loadout, start run) and its Back button; Back keeps today's target (`bridge.goHome()`, see `loadoutScreen.ts` `loadout-back`), not Results; no dock in that mode.
- **NAV-R12 Back / Esc.** On a non-Home dock tab Back / Esc goes to Home. On Home it does nothing (no exit). Existing Esc rules for overlays and the in-run Settings overlay are unchanged.
- **NAV-R13 Unchanged flows.** First-run order, loading and the studio intro are unchanged.

## Visibility matrix
| Screen | Dock shown | Active tab | Centre coin |
|---|---|---|---|
| Home | yes | none (PLAY coin is the Home state) | PLAY (green) |
| Home (gift card or its egg open, ECO-R31) | no | - | - |
| Marble (idle) | yes | Shop | house |
| Marble (shooting / revealing) | no | - | - |
| Characters | yes | Skin | house |
| Loadout, tab mode | yes | Skill | house |
| Loadout, from Results | no | - | - (own PLAY / Back) |
| Settings (full screen) | yes | Settings | house |
| Results | no | - | - |
| In run, Pause, countdown, Game Over card, in-run Settings overlay | no | - | - |

Shop tab state: locked (greyed + lock, toast on tap) while `marbleUnlocked` is false and `?debug=1` is off; otherwise normal.

## Technical design
- **NAV-R14 Persistent layer.** The dock is one DOM layer owned by `UiHost` (`src/game/dom/uiHost.ts`), mounted once at boot, outside the per-screen mount / unmount; tab switches never re-mount it (TI-15: a screen switch already costs a 100-180 ms frame on the Redmi 12; the dock adds none). Stable QA hooks: `nav-shop`, `nav-skin`, `nav-centre`, `nav-skill`, `nav-settings`.
- **NAV-R15 Model and wiring.**
  - Pure model `src/game/flow/navModel.ts` (no DOM / Phaser; same place and pattern as `resultsView.ts`). Input: `(screen, loadoutMode, save flags, debug)`. Output: `visible`, `activeTab`, `centre` (`play` | `home`), `shopLocked`, `shopBadge` (text or none), `skinDot`.
  - Each `ScreenId` (`uiBridge.ts`: home | characters | loadout | results | settings | marble) maps to a dock config per the matrix; Loadout has two modes (`tab`, `fromResults`); the Marble screen reports shooting / revealing so the dock hides.
  - Tab taps call the existing bridge navigation (`goHome`, `goCharacters`, `goLoadout`, `goSettings`, `goMarble`, `startRun`); the Phaser scene shims (`HomeScene`, `CharactersScene`, `SettingsScene`, `LoadoutScene`, `MarbleScene`, `ResultsScene`) stay.
  - Screens get bottom padding = dock height + safe area so content (EQUIPPED / BUY, the marble cabinet) is never under the dock.
- **NAV-R16 Budget and accessibility.** The dock is static DOM: no per-frame JS, no animation except tap feedback, which respects Reduce Motion. Home, Characters and Marble idle stay >= 84 fps on the Redmi 12 (baseline: `docs/TECH-ISSUES.md`, PLAYTEST 2026-12-19); a tab switch adds no frame longer than today's screen-switch frame. Tabs are buttons with accessible labels; the centre coin's label is `nav.play` on Home and `nav.home` elsewhere. The dock background must read against the page band; the band colour issue TI-40 (cream vs `#083D42`) is related and out of scope unless trivial.

## Data / i18n
- No save change: reads `marbleUnlocked`, `marbles` and the existing skin-affordable rule.
- New keys: `nav.shop`, `nav.skin`, `nav.skill`, `nav.settings`, `nav.home`, `nav.play` (may reuse `home.playBig`), `nav.shopLocked`, `nav.shopAria` (+ `.one`, following `home.marbleAria`), `nav.skillNote`. All 10 locales (en, de, es, fr, id, ja, ko, pt, vi, zh-Hans); vi is reviewed by the owner later, the others are AI-provisional (I18N-R4).
- Keys that may become unused (deleted in the plan only if nothing else uses them): `home.characters`, `home.settings`, `home.marble*` aria keys, `home.playBig` (if not reused), `*.back` for Characters / Marble / Settings. Loadout `loadout.back` stays (from Results mode).

## Affected modules (blast radius)
- `src/game/dom/uiHost.ts`, `uiBridge.ts`, `bridge.ts` (go* / open / close / onEscape), new `src/game/flow/navModel.ts`.
- Screens: `homeScreen.ts` (remove `home-characters`, `home-settings`, `home-marble`, `home-play` bar), `charactersScreen.ts` (`chars-back`), `marbleScreen.ts` (`marble-back`, mascot corner, shooting state), `settingsScreen.ts` (`settings-back`; overlay mode untouched), `loadoutScreen.ts` (`loadout-back`, PLAY; two modes), `resultsScreen.ts` (Skills opens the from-Results mode only).
- Styles: `mystic.css` (safe-bottom padding sites ~lines 318, 379, 550, 743, 1085), `marble.css` (~line 7), `src/game/ui/safeArea.ts`.
- i18n: `en.ts` and the nine locale files.
- Tests: `tests/game/dom/*` screen tests that click removed hooks; `tools/qa` recipes that click `home-characters`, `home-marble`, `home-play` move to the dock hooks.
- Docs: GDD 3, 3b, 10.3; MEC-009-R6; README map; CODEMAP (new module).

## Testing & acceptance
- Unit tests (`navModel`): every row of the visibility matrix; Shop lock, badge (0 hidden, 1..99, 99+) and skin dot rules; centre state; debug unlock.
- happy-dom interaction tests: each tab tap calls the right navigation; locked Shop shows the toast and does not navigate; centre PLAY on Home starts a run; the house returns Home; Esc rules (tab -> Home, Home -> nothing); the dock node is mounted once and is the same element across tab switches.
- Real-frame capture at 360x640 and 390x844 without `?debug=1`: Home, each tab, locked Shop, Results (no dock), in-run (no dock).
- An independent visual review against the approved mockup before the owner sees it.
- Redmi 12 fps check on Home and on a tab switch.
- Full `npm test` and `npm run typecheck` before merge.

## Out of scope
Results redesign; Shop beyond the Marble machine; the SKA-W1 pager; TI-40 band colour; in-run HUD; new art beyond the mockup icons.

## Open items
None.
