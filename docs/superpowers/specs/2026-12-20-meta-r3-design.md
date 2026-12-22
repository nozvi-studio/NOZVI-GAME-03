# Meta tabs r3: dock, Skins, Settings (META3-R1..R17)

**Status:** Approved by the owner 2026-12-20. **Milestone:** v0.5. **Branch:** `feat/meta-r3` (prototype in the real game, not merged until the owner approves it on the device).
**Amends:** NAV-R1 (dock layout, labels, centre coin), NAV-R7 (Skin tab inside), NAV-R9 (Settings tab inside), MEC-011-R14..R21 where they describe the Characters grid and footer. Skills tab and Shop (Marble machine) are **out of scope** (owner: "khoan hãy làm màn hình skill").
**References:** visual target = the owner images `docs/design/mockups/d4/meta-redesign/image.png`, `image copy.png` and the live build (the r3 dock and Skins tab). Mockups r3 `docs/design/mockups/d4/meta-redesign-r3/` are a **layout map only** (group order, names, row content): never copy their colours, shading or drawn details (owner 2026-12-21: the mockups looked far worse than the build); external feedback discussion `docs/design/mockups/d4/meta-redesign/reviews/agy-external-feedback-r1.md`.

## Owner decisions (2026-12-20)
- Mockups r3 looked far worse than the live build; the next round is a **prototype in the game** (real DOM, fonts, assets), shown on the dev server / phone.
- **Style B everywhere:** keep the current teal marsh background and palette.
- Dock: direction B (dark teal), but with real depth and shading like the reference (bevel, highlight, drop shadow), 5 equal slots, icon-only, label only on the active slot with clear selected feedback, no oversized centre coin; on Home the Home slot becomes PLAY.
- Dock icons are **regenerated as raster art** (agy generates from the references).
- Skins: Variant B "under" (EQUIP / BUY directly under the preview), avatar-only tiles, owned in colour, locked as silhouette, locked selection = silhouette + BUY only. The list must scale past 6 skins: **4-column grid that scrolls vertically**.
- Settings: r3 Settings approved (grouped panels), including the new rows Show Hints and Contact Us; "Vibration Feedback" merged into Haptics.

## Player-facing rules

### Dock
- **META3-R1 Slots.** Five equal-width slots in order: Shop, Skins, Home, Skills, Settings. No raised centre coin; every slot has the same hit area (>= 56 x 56 px).
- **META3-R2 Icon-only.** Inactive slots show only the icon (raster PNG, ~34 px). Labels stay in the DOM for screen readers (`aria-label`), not visible.
- **META3-R3 Active slot.** The active slot shows a gold rounded capsule behind the icon, the icon lifts ~4 px and scales to 1.1, and its label appears under the icon (fade + 4 px rise, 160 ms; instant with Reduced Motion). The capsule slides between slots (200 ms ease-out).
- **META3-R4 Home / PLAY.** On Home the Home slot is the active slot and shows the PLAY state: green capsule (not gold), white play icon, label from `home.playBig`, soft green glow. Tap = start a run (same action as NAV-R2 PLAY). On any other tab the slot shows the house icon; tap = go Home.
- **META3-R5 Dock look.** Floating rounded card (radius ~24 px, side margin ~10 px, above the gesture area / safe-area inset), dark teal vertical gradient, 1 px light top bevel, inner bottom shade, outer drop shadow, faint dividers between slots. It must read as a polished game bar, at least as finished as the reference bar.
- **META3-R6 Badges.** Shop marble badge and lock (NAV-R5 / R6) and the Skins red dot (NAV-R7) keep their rules; they sit on the icon's top-right corner.
- Unchanged: NAV-R3 shared pill row, NAV-R6 locked-Shop toast, NAV-R10 hidden states, NAV-R11 Results, NAV-R12 Back / Esc, NAV-R14..R16 one persistent DOM layer, no per-frame work.

### Skins tab
- **META3-R7 Layout (top to bottom).** Pill row + title "SKINS"; preview stage (the rig hero on a pedestal with a rarity-coloured halo); identity line (name + rarity chip; for Rare and above one trait line); the action button directly under the identity line; the skin tray, which takes the remaining height above the dock.
- **META3-R8 Action button.** EQUIP (green, primary) for an owned, not equipped skin; BUY <price> (gold, primary) for a locked skin; NEED <n> keeps today's denied behaviour; for the equipped skin a flat recessed "EQUIPPED" badge that does not look pressable. Same height in every state, so nothing below it moves.
- **META3-R9 Tray.** A 4-column grid of square avatar tiles inside a panel that scrolls vertically (touch drag; no visible scrollbar). The tray height is whatever is left; when the content is taller, the last visible row is cut about halfway so the player sees there is more. A small counter "owned / total" sits in the tray header.
- **META3-R10 Tiles.** Avatar only, no name, no price. Owned: full colour. Locked: dark silhouette of the portrait (opaque). Equipped: green check badge. Selected: gold ring. Rarity: Rare and above get a coloured tile rim (Rare purple). Future slots ("Soon"): "?" tile, not selectable. Every tile keeps an `aria-label` with the skin name.
- **META3-R11 Locked selection.** Selecting a locked skin shows only its silhouette in the stage (the rig hero is replaced by the silhouetted portrait), the name is hidden ("???"), the rarity chip may stay, and the BUY button. No trait line.
- **META3-R12 Tall screens.** Fixed: pill row, title, action button, dock. Flexible: the stage grows up to a max (hero <= 220 px). Content-driven: the tray. Extra height goes to the stage first, then to the tray; never into empty gaps.

### Settings tab
- **META3-R13 Groups.** Panels with a header tab and a white icon, in order: AUDIO (Music, Sound Effects sliders with %), GENERAL (Language dropdown, Reduced Motion toggle), GAMEPLAY (Haptics toggle, On-screen D-pad toggle, Show Hints toggle), ABOUT (version, Contact Us button). Style B: light mist cards inside a dark teal frame, matching the finish of the r3 dock and Skins tab (bevel, shading, real fonts and icons) and the owner references; mockup r3 gives the group order only (owner 2026-12-21).
- **META3-R14 No scroll.** The tab fits without scrolling and never shows a scrollbar from 360x640 up. This fixes today's visible vertical scrollbar on the Settings screen (owner report 2026-12-20). If a long language still overflows on a short screen, the list may scroll by touch with the scrollbar hidden.
- **META3-R15 Show Hints.** New saved setting, default on. Off = the in-run finger hint (`fingerShown`, HUD) is never shown. No save version bump: old saves get the default (on) from the settings sanitizer, same pattern as I18N-R5 / AUD-R12. The Pause-opened overlay also gets the Show Hints row at the end of its flat list.
- **META3-R16 Contact Us.** Opens `mailto:support@alpaca-solutions.com` (owner 2026-12-20). The address lives in config, not in code.
- **META3-R17 In-run overlay.** The Settings overlay opened from Pause keeps its current compact layout (NAV-R9 unchanged); only the dock tab gets the grouped layout. Shared controls keep one implementation.

## Assets
- Dock icons: `public/ui/nav/<name>.webp` (shop, skins, home, play, skills, settings), generated by agy from the owner references, transparent background, 128 px WebP (play 256 px), shown at ~34 px. Replaces the SVGs in `src/game/dom/navIcons.ts` for the dock (other screens keep their icons).

## Out of scope
Skills tab, Shop / Marble machine, Home layout (only the dock changes there), Results, the Style A bright look.

## Tests and QA
- Unit (happy-dom): dock slot order, active slot class + visible label only on the active slot, Home -> PLAY state and its action, badges; Skins tile states (owned / locked silhouette / equipped / selected / soon), locked selection hides name and shows BUY, tray scrolls with > 8 skins (fake list); Settings group order, Show Hints default + save migration, finger hint suppressed when off.
- UI interaction test: taps on dock slots and tiles (not only render).
- Visual QA: real-game frames at 360x640, 390x844 and the Redmi 12, compared side by side with the current build and the owner references; agy design critique before the owner sees it.

## Open questions for the owner
None.

## Owner feedback round 2 (2026-12-21, approved in chat) - META3-R18..R27
The owner checks these on the device by eye (no frame captures, no agy critique for the layout; the new currency icons are an asset the owner approves first). The Skills tab is now **in scope** for this round only (R23..R24). Amends MEC-007-R7 (card tap) for the Loadout screen.

- **META3-R18 Smaller pill row.** The shared coin / marble pills are smaller: pill height 28 px (was 34), icon 22 px (was 28), number 13 px. Every dock-screen title (Skins, Skills, Settings, Shop) follows the pill row: each title sits the same `--nav-title-gap` below the pill bottom, so all titles rise together. The Settings title uses the same rule as the others (no fixed `--nav-pill-clear` row).
- **META3-R19 Currency icons.** The coin and marble icons in the pills are raster art in the dock-icon style (soft 3D, outline, highlight): a gold coin with a mango embossed on its face; a glass marble that matches the Marble machine marble, drawn cleaner. Files `public/ui/currency/coin.webp` and `marble.webp` (128 px, transparent), generated by agy, approved by the owner before they ship. Other coin glyphs (Skins BUY coin, Marble screen chips) may move to the same art in the same task.
- **META3-R20 Settings frames.** The group frames lose their soft outer drop shadow (the blurred halo looked rough); they keep the 2 px hard lip below and the inner bevel.
- **META3-R21 Legal links.** The ABOUT group shows two links, Privacy Policy and Terms of Service, opening `https://dev.nozvi.pages.dev/privacy-policy/` and `https://dev.nozvi.pages.dev/term-of-service/` in a new tab. URLs live in `config/about.json` (`privacyUrl`, `termsUrl`), labels in i18n. Settings tab only (the Pause overlay keeps META3-R17).
- **META3-R22 Language dropdown.** The Language control is a custom dropdown styled like the Settings cards (mist face, teal outline, chevron; the open list is a rounded card with the current language marked), not the browser default `<select>`. One implementation for the tab and the Pause overlay. Keyboard: Enter / Space opens, arrows move, Enter picks, Escape closes; an outside tap closes. Behaviour on change is unchanged (I18N-R6).
- **META3-R23 Skill cards.** The 4 skill cards become full-width horizontal cards: skill art on the left, then name and cost (or "Unlocks at Lx" when locked), an empty flexible middle (reserved for future skill-level bars, nothing drawn now), and on the right an **EQUIP** button; while the skill sits in a slot the button is replaced by a disabled **IN USE** label (no remove: MEC-007-R8 slots stay full, owner 2026-12-21). Locked cards have no button. Tapping the card outside the button expands it to show the skill description (`skill.<id>.desc`, numbers from balance); one card is expanded at a time; tapping it again collapses it. EQUIP does what a card tap did before (`tapCard`: into the active slot, swap if in the other slot; amends MEC-007-R7 for this screen only in what triggers it). Tapping a slot still selects it, and the active slot stays highlighted so the player sees where EQUIP will go.
- **META3-R24 Skills header.** The slot row stays but is smaller; the snake portrait in the header and the note line ("These skills go with you on your next run") are removed.
- **META3-R25 Skins button.** EQUIP / BUY / EQUIPPED are smaller (44 px high, not full width).
- **META3-R26 No "Default" chip.** The rarity chip is hidden for the `default` rarity (Common / Rare chips stay).
- **META3-R27 Stage overlap.** The snake head on the Skins stage must not be covered by any other element (root cause first).

Parked (GDD Parking lot): skill levels with level bars on the card and an Upgrade button.

## Characters carousel trial (2026-12-21, owner) - META3-R28..R31
Owner approved Settings, Skills and Home after round 2, but found the Characters layout not right. Of three layout directions (`tmp/qa/chars-r2/agy-layout-review.md`; lead recommended A, a capped stage + horizontal card + 3-column grid) the owner chose to **try** C, a swipe carousel, on the trial branch `feat/chars-carousel`.
- **META3-R28 Swipe stage.** A horizontal swipe on the stage selects the next / previous skin in tile order (no wrap; the soon tile is never selected); threshold `ui.chars.swipeMinPx`; a tap on the hero still pokes, a swipe never does. ArrowLeft / ArrowRight do the same.
- **META3-R29 Arrow buttons.** Two small round arrows (36 px visual, >= 44 px hit) sit on the tray frame's edges (see R32). **Amended (owner 2026-12-21): they page the list, they do not step the selection.** Next / prev scroll the strip by one page (visible width minus one column, snapped to whole columns; smooth, instant under Reduce Motion); the selection, stage and rig do not change. Disabled (`aria-disabled`) at the scroll ends, recomputed on scroll. Stage swipe and ArrowLeft / ArrowRight still select the previous / next skin.
- **META3-R30 Layout.** Name + rarity chip, a reserved trait line and the compact 44 px action button sit directly on the background (owner: no framed card, it looked cramped); the collection is one horizontal scroll-snap row that centres the selected tile.
- **META3-R31 Locked / soon look.** Locked silhouette with a soft teal rim glow; locked action in dark teal with the coin image; the soon tile is a solid card with "Soon".

## Characters tray redesign (2026-12-21, owner mock `docs/design/mockups/image.png`) - META3-R32..R35
- **META3-R32 Tray frame.** The two-row tray sits inside one rounded frame; the rows are close together (only the gap the selection marker needs). The prev / next round arrows sit ON the frame's left and right edges, vertically centred between the rows (half over the frame border). The middle band is removed.
- **META3-R33 Tier borders.** Every tile's border shows its tier: Common green, Rare purple, Epic gold (tokens, also on locked silhouettes). No stars are drawn (owner: border colour only).
- **META3-R34 Selection marker.** The selected tile is marked by a small downward arrow just above it; its tier border stays (the old thick gold selection border is removed, because gold now means Epic). The equipped check badge stays.
- **META3-R35 Counter.** The owned / total counter sits small in the tray's top-right corner, not on its own row.

## Characters stage follow-ups (2026-12-21, owner) - META3-R36..R38
- **META3-R36 No trait line.** The rare-skin perk line under the name is removed (element, reserved height, CSS); the layout does not move when switching skins. Perk strings stay in i18n.
- **META3-R37 Double tap equips.** A double tap (two taps on the same tile within `ui.doubleTap.windowMs` / `tapMaxMovePx`) or a double click on an OWNED tile selects and equips it through the EQUIP path; on a locked tile it only selects (no purchase). A single tap stays select-only.
- **META3-R38 Bigger head over the pedestal.** The hero is larger (max 220 -> 264 px, stage padding 28 -> 16 px). The pedestal top edge rises `ui.snakeRig.metaPedestalOverlapFrac` of the slot above the rig feet line so the head covers its corner. While a rig is live (canvas, under the DOM) the DOM pedestal is hidden and MetaBgScene draws it on the hero camera behind the rig (size from `metaPedestalWidthFrac` / `metaPedestalHeightFrac`, tint = the stage `--halo`, requested via the slot `readPedestalTint`; Home asks for none). Without a live rig the DOM pedestal stays and the portrait / silhouette paints above it.

## Skin unlock moment (2026-12-22, owner) - META3-R40
- **META3-R40 Unlock moment.** Buying a skin on the Characters screen plays a ~1.2 s celebration (tap anywhere skips it): the screen dims behind the stage; rotating light rays behind the hero tinted by tier (Common green, Rare purple, Epic gold, the META3-R33 tokens); the hero pops (scale up then settle) with a shockwave ring and chips, reusing the marble reveal VFX (`screens/eggFx.ts`); a "NEW SKIN!" banner (i18n) above the name; the unlock sound (synth `unlock`, later `character-unlock.wav`). Reduce Motion: no rays, pop, shockwave or chips - only the banner and the sound. The debug unlock-all never plays it. The old tiny confetti burst is replaced. Timings live in balance (`ui.unlockFx`).

## Shared skin reveal (2026-12-22, owner) - META3-R41..R45 (replaces META3-R40)
Owner: the buy effect was "far too weak - make it like the egg opening", and the egg reveal itself has faults (lead reproduced them in Chrome at 393x873).
- **META3-R41 One reveal for every new skin.** The marble egg reveal (`screens/marbleReveal.ts` + `eggFx.ts`) becomes a shared skin-reveal used by the Marble machine AND by buying a skin on the Characters screen. Buying starts the reveal at the egg's boom (no egg, no landing, no taps): silhouette -> boom (flash, shockwave, rays, chips) -> colour burst with the name, tier chip and the action button (the skin is already bought and equipped, so the button reads EQUIPPED / continue). The META3-R40 unlock layer is removed.
- **META3-R42 No mascot in the reveal.** The snake mascot (and its bright hole in the dim) never shows during any reveal (amends MM-R63 / MM-R65: no mascot celebrations).
- **META3-R43 Light follows the egg.** The glow, halo and rays are anchored to the egg's current position every frame (during the landing arc too) and to the revealed head afterwards; nothing glows at a fixed screen centre while the egg is elsewhere. Once the revealed skin's rig is live, the glow, halo and rays are canvas layers centred on the head box (META3-R48); the RARE ribbon stays horizontally centred while it enters (only its art scales / slides).
- **META3-R44 Layout.** "Tap anywhere to continue" is centred; name, tier chip, action button and hint are one centred column under the head; the coin counter is shown above the dim only for a duplicate (coin arc), not for a new skin.
- **META3-R45 Head.** The revealed head is the skin's portrait, fitted to the reveal box by its own bounds (no oversize for tall-eared skins), identical for old and new skins.

## Skin reveal polish (2026-12-22, owner) - META3-R46..R52
- **META3-R46 Buy build-up.** Buying a skin first shows only the skin's silhouette; it shakes slowly, then faster and faster (accelerating build-up, ~1.2-1.6 s, balance `ui.marble` / reveal keys), then BOOM: the skin is revealed in colour. The egg flow keeps its tap build-up. Pacing (owner 2026-12-22): a short pause between every effect (`ui.skinReveal`): on buy the dim is there at once, `introPauseMs`, the silhouette fades in, `shakePauseMs`, the accelerating shake (`buildUpMs`), BOOM, `boomPauseMs`, colour + name, `namePauseMs`, button + hint, `performDelayMs`, fidget. The egg flow uses the same pauses after its BOOM.
- **META3-R47 Endless halo.** The halo / rays behind the revealed head rotate continuously at a steady speed until the reveal closes (no spin-then-stop). Reduce Motion: static. Look and size stay as approved (the only change is the endless rotation). Halo, rays, glow, portrait and live rig share one centre: the head box. With a live rig they are drawn on the canvas behind it (META3-R48), otherwise by the DOM; never both.
- **META3-R48 Live performance.** After the colour burst settles and a short pause (balance key), the revealed skin performs its `fidget_1` on the live rig (any rig fidget available; none -> `idle`). The live rig is drawn on the canvas under the DOM, so while it is live the DOM overlay keeps only foreground UI (ribbon, name, button, hint, particles / chips / shockwave): the DOM dim, blur, halo, ray fans and portrait are removed, and MetaBgScene draws the full-screen dim (`backdropColor` / `backdropAlpha`, no blur), the halo and the spinning rays behind the rig. The meta hero slot contain-fits the rig's own bounds into the box the portrait's art fills (`boxFrac` of the head box), so portrait -> rig keeps its size in both flows. Not loaded yet / Reduce Motion / no WebGL: the DOM dim, halo and portrait stay (no performance).
- **META3-R49 Layout.** Name only under the head (the tier chip is removed); then the action button; then the hint.
- **META3-R50 Button style.** The reveal's Equip / Equipped button uses the game's shared CTA style (the same component and tone family as the Characters EQUIP / BUY button). Size: compact, 44 px high, 140..176 px wide, 0 24 px padding, 17 px type.
- **META3-R51 Blinking hint.** "Tap anywhere to continue" blinks (gentle opacity pulse; static under Reduce Motion).
- **META3-R52 Sound slots.** The reveal fires two named sound cues at the boom / reveal: `skinGet` (the get-a-skin sting) and the skin's own voice (`skinVoice:<id>`); until the files exist they map to the current synth `unlock` cue and silence respectively, so adding the files later needs no code change in the reveal.
