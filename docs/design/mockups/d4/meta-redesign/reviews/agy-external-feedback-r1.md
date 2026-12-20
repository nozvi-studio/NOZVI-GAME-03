# External Feedback Debate & r3 Design System Proposal

> **Scope:** Objective critique of external feedback on meta-tabs mockup r2 (`tmp/qa/meta-r2-feedback/*.png`, 360×640 and 390×844 CSS at 2× DPR), audited against `meta.css`, `meta.js`, `config/balance.json`, and `2026-11-06-capy-character-design.md`.
> **Honest self-audit on r3 (`agy-critique-r3.md`):** Calling r2 "READY FOR OWNER" at 9.0/10 was a mistake. r3 audited mechanical QA fixes (zero clipping, zero grid jump, i18n fit) while missing commercial-game art direction, card hierarchy, Skins rarity/staging, Skills swap affordance, and dock luminance competition.

---

## 1. Verdict: "Gamified App vs. Commercial Casual Game"

**AGREE — primarily on Skins, Skills, Settings, and the shared white dock.** Home (`home-360.png`) and Shop (`shop-360.png`) already read like a casual game, but tapping into the meta tabs drops the player into a flat, bright-white utility app. Three strongest pieces of evidence from the frames:

1. **SaaS-style white tiles with zero collectible framing** (`skins-equipped-360.png`, `skills-360.png`, `skills-390.png`): Pure `#FFFFFF` cards with uniform `#0A3E44` copy (`Owned`, `300`) and identical borders strip away game fantasy. Rare Capybara (`config/balance.json`: `tier: "rare"`, `halo: --d4-purple-tint`, `fx: leaf/star4`) looks visually identical to Common Ginger.
2. **Ungrounded hero floating in dead air** (`skins-buy-390.png`, `skins-equip-390.png`): A `132 px` disembodied head floats inside `~370 px` of empty teal gradient with only a faint drop shadow and a plain `Common` pill — no stage pedestal, no rarity halo, no body/FX preview to make the player *want* the skin.
3. **Pure-white utility dock dominating every screen** (`shop-360.png`, `skins-buy-360.png`, `skills-360.png`): The `90 px` `#FFFFFF -> #E6F7F5` bar is the brightest surface on screen, and its protruding `80 px` white House disc sits `11 px` below `EQUIP` / `BUY 300`, stealing focus from the actual primary CTA and breaking arcade immersion on Shop.

---

## 2. Point-by-Point Debate

| # | Feedback Point | Verdict | Evidence & Reason (Frames) | Concrete Proposal (360 CSS base) |
|---|---|---|---|---|
| **1a** | **Skins: preview too small; gap lacks intent** | **AGREE** | `skins-equipped-360.png` (`112 px` head), `skins-equip-390.png` (`132 px` head in `~370 px` `.skhero` void with `~75 px` dead gap above grid). Doesn't sell the skin. | Grow hero portrait to `148 px` (360) / `176 px` (390 max) on a grounded **pedestal disc + rarity radial halo** (`skins.list[].halo`). Anchor grid + CTA to bottom; let hero stage fill remaining height as a framed showcase. |
| **1b** | **Skins: cards look like app tiles; no rarity language** | **AGREE** | `skins-equipped-360.png`: all 5 skins sit on flat `#FFFFFF` tiles (`80 px`/`100 px`); `capy` (`rare`, `800` coins) is indistinguishable from `common` (`300`). | Switch tiles to dark-teal wells (`rgba(7,44,49,.68)`) with **rarity top rim + subtle tint**: Default/Common `#6BA8A9`, Rare `#A855F7` (matches `ribbon-rare.png`), Epic `#FFC800`. Portrait `52 px`; rarity pill uses matching fill. |
| **1c** | **Skins: selected vs. equipped weak** | **AGREE** | `skins-equip-360.png`: cyan neon glow on Ginger (`Owned`) screams "active" louder than Snake's `20 px` green check (`Equipped`). | **Selected (previewing):** `2.5 px` `#FFC800` gold frame + `scale(1.03)`. **Equipped:** persistent green `#58CC02` bottom micro-bar (`EQUIPPED`) + top-right green check. Remove cyan from selection completely. |
| **1d** | **Skins: character personality missing (Capy "Deadpan Zen")** | **PARTLY** | Fact-check: owner replaced "Deadpan Zen" on 2026-11-06 (`2026-11-06-capy-character-design.md` §2) with Figma warm smile + blush. Still, `skins-*-360.png` shows zero skin traits/FX. | Do **not** revert Capy's face to deadpan. Show personality via live idle/fidget pose on the stage + a compact 1-line trait/FX tag under the name on Rare+ skins (e.g., `Leaf trail · Star eat` from `balance.json`). |
| **2a** | **Skills: cards too large; icons small & weak** | **AGREE** | `skills-390.png`: `200 px` cards leave `~52 px` blank white void between icon and title; `skills-360.png`: `54 px` icon floats unframed in top-left corner. | Lock card height to **content-driven `124 px`** (max `132 px` on 390). Put `52 px` icon inside a `60 px` element-tinted medallion with radial glow; enforce **1-line** description (owner ruling). |
| **2b** | **Skills: active slots weak; unclear how to swap** | **AGREE** | `skills-360.png`: `.tray` (`64 px`) shoves two `46 px` chips to the right; no signifier explains what happens when tapping `Tail Snip` with 2/2 slots full. | Promote **Active Loadout** to an `84 px` top header with two centered `56 px` medallions labeled `SLOT 1` / `SLOT 2` + skill name. Add bottom-right card badge (`SLOT 1`/`2` in green, or `SWAP` pill on unequipped). Tapping an unequipped card pulses both slots in gold (`Tap a slot to replace`). |
| **2c** | **Skills: cyan overloaded** | **AGREE** | `skills-360.png` uses cyan for: equipped border (`#18E8FF`), mana bolt, Skills dock icon, Shop badge dot (`#14B8E8`), pill/tray borders, and 2 skill icons. | Assign cyan **one meaning only: Energy/Mana**. Equipped skill border -> Green `#58CC02` (or Gold slot accent); Shop dot -> Red `#FF4D5E`; pill borders -> neutral `rgba(255,255,255,.18)`. |
| **3a** | **Settings: keep structure; thinner outline; group gap; version footer** | **AGREE** | `settings-360.png` / `settings-390.png`: `3 px` outline + `5 px` hard shadow equals CTA weight; 5 rows share uniform dividers; `v0.4` floats mid-screen on 390 (`290 px` void below). | Keep all 5 controls & i18n layout. Reduce panel outline to `1.5 px rgba(10,62,68,.45)` + soft shadow; split into 2 cards (`Audio`: Music/SFX; `Preferences`: Language/Haptics/Reduced Motion) with `10 px` gap; pin `v0.4` to bottom of `.zone` at `55%` alpha. |
| **3b** | **Settings: fewer glowing particles behind panel** | **PARTLY** | Fireflies are baked into `public/bg/aqua-marsh.webp`, not DOM nodes (`settings-360.png` shows bright yellow dots behind title/edges). | Do not commission new BG art. Add a subtle `rgba(7,34,38,.30)` calm scrim over the marsh on utility tabs (Settings, Skills) to mute fireflies and raise foreground clarity. |
| **4a** | **Dock: too bright/large; centre Home too heavy on sub-tabs** | **AGREE** | `shop-360.png`, `skins-buy-360.png`: `90 px` white dock clashes with dark arcade; `80 px` white House disc competes directly with `EQUIP` / `BUY 300` (`11 px` gap). | Recolour dock to **deep teal** (`#0E4A50 -> #083238`), `72 px` bar + safe-area bottom. Keep raised `76 px` green `PLAY` coin **only on Home**; on all other tabs, collapse centre into a **standard flush `Home` tab** (same height/weight as the other 4). |
| **4b** | **Dock: separate Navigation vs. Primary Action** | **PARTLY** | True on Skins (`EQUIP`/`BUY`) and Shop (`PUSH`), where the white House disc fights the CTA. Settings and Skills have no bottom CTA. | Collapsing the centre disc on non-Home tabs solves the conflict while honoring the owner's Home (b) ruling (`PLAY` on centre coin). *(See §3 for optional challenge on Home.)* |
| **4c** | **Dock: icons only, remove text** | **DISAGREE** | `home-360.png`, `skills-360.png`: crown (`Skins`) and bolt (`Skills`) are ambiguous without labels. EN/DE/VI labels already fit cleanly at `360 px`. | **Keep 1-word labels** (`Nunito 800 10.5 px`, muted `rgba(230,247,245,.68)` inactive, `#FFFFFF` active). Drop chunky `Lilita One` from dock labels to cut visual noise without losing clarity. |
| **5** | **Missing visual hierarchy (everything outlined & shadowed)** | **AGREE** | `meta.css`: `.scard`, `.tile`, `.card`, `.dock .tab.on`, `.bdg`, `.tgl`, and `.cta` all use `2–3 px` dark borders + `3–5 px` hard drop shadows. | Enforce strict **3-tier system** (§4). Keep cartoon outlines on Tier 1 CTAs & art; demote cards/containers to thin borders (`1–1.5 px`) and soft or zero shadows. |
| **6** | **Responsive: stop stretching gaps/cards on tall screens** | **AGREE** | `skills-390.png` inflates cards `148 -> 200 px`; `skins-*-390.png` inflates tiles `80 -> 100 px` + huge hero gap; `settings-390.png` leaves `290 px` empty marsh. | Adopt the 5-zone model (§4): Fixed bars/CTAs, Flexible hero/machine stage, Content-driven cards (`124–132 px` skills, `84–88 px` skins), Safe-area insets, Max-size caps. |

---

## 3. Where the External Feedback Is Wrong or Risky

1. **Icon-only bottom navigation hurts discoverability and throws away solved i18n.**
   In casual mobile games, a **crown** often means Leaderboard/VIP and a **lightning bolt** means Energy/Stamina. Removing labels forces first-time players to guess where Skins and Skills live. Top-grossing benchmarks (Royal Match, Brawl Stars, Clash Royale) all keep compact `10–11 px` labels under dock icons. Since r2 already verified EN, DE (`Optionen`), and VI (`Cửa hàng`, `Kỹ năng`) at `360 px`, the fix is **quieter typography** (`Nunito 800 10.5 px`, `68%` opacity inactive), not deleting labels.
2. **Flattening all outlines would clash with Mango & Snake's cartoon identity.**
   The game's characters (`capy-character-design.md` §1) and marble machine (`shop-360.png`) use bold cartoon linework. Stripping outlines everywhere turns the UI into generic Material Design. Keep crisp `2.5–3 px` dark-tinted outlines on **Tier 1 CTAs and hero/display art**, while thinning Tier 2 cards to `1.5 px` and Tier 3 chrome to `0–1 px`.
3. **"Separate Navigation from Primary Action" does not mean every tab needs a primary CTA.**
   Settings (instant toggles/sliders) and Skills (direct slot assignment) work best without a redundant bottom button. **Flagged challenge to owner ruling (optional):** On Home, keeping `PLAY` inside the centre dock coin mixes nav + primary action. Collapsing the centre coin into a flat Home tab on sub-screens removes 90% of the friction without breaking Home (b); however, if r3 wants maximum commercial polish, moving `PLAY` to a wide `52 px` green button above a uniform 5-tab dark dock (Royal Match pattern) is even cleaner — worth a 10-second owner decision before r3 starts.
4. **Capybara "Deadpan Zen" is an obsolete reference.**
   Per `2026-11-06-capy-character-design.md` §2, the owner explicitly replaced deadpan with the warm Figma smile + blush. Do not redraw Capy's face; express personality through stage idle/fidget motion and Rare FX callouts (`Leaf trail · Star eat`).
5. **Settings particles are baked into `aqua-marsh.webp`.**
   Don't block r3 on background repainting; a `30%` dark-teal scrim on utility tabs solves visual noise immediately.

---

## 4. Proposed Design System (r3 Compact Spec)

### 4.1 Three-Tier Visual Hierarchy

| Tier | Applies To | Surface / Fill | Outline | Radius | Shadow | Typography |
|---|---|---|---|---|---|---|
| **T1 · Primary** | `PLAY`, `EQUIP`, `BUY 300`, `PUSH 1×` | Saturated 2-stop gradient (Green `#8AF21E->#5AC800` or Gold `#FFE45E->#FFC800`) | `3 px` dark-tinted (`#164400` / `#8A4E00`) | `16 px` (`50%` on Home coin) | Hard 3D lip `0 4px 0` (`#398A00` / `#B86E00`) | `Lilita One 22–24 px`, white + `1.5 px` stroke (or `#5A3600` on gold) |
| **T2 · Secondary** | Skin tiles, Skill cards, Active slots, Active nav tab, Settings rows/controls | Dark translucent `#0B3D43` (`78%`) on dark tabs, or soft mist `#F2FAF9` for Settings cards | `1.5 px` subtle (`rgba(255,255,255,.16)` or rarity tint) | `14 px` | Soft ambient `0 3px 10px rgba(4,24,28,.28)` (no hard lip) | `Nunito 900 14–15 px` (`#FFFFFF` on dark / `#0D3B42` on light) |
| **T3 · Tertiary** | Settings outer card, currency pills, rarity pills, `Owned`/descriptions, inactive nav, `v0.4` | Transparent or `rgba(7,44,49,.55)` | `0–1 px` hairline (`rgba(255,255,255,.14)`) | `10–12 px` | **None** | `Nunito 700/800 10.5–12 px`, `60–75%` opacity (`#9FC9C6` / `#5A8286`) |

### 4.2 Colour Role Map (Cyan = ONE Meaning)

- **Green (`#58CC02` / `#5AC800`):** Play, Equip, Equipped status, positive toggle ON, progress fill.
- **Gold (`#FFC800`):** Currency/Purchase (`BUY`, coins, `PUSH`), active selection ring (Skins), active dock tab highlight, slot number badge (`1`/`2`).
- **Cyan (`#18E8FF` / `#14B8E8`):** **Energy / Mana ONLY** (mana bolt, skill energy cost, Skills bolt icon). Removed from borders, selection, and notification dots.
- **Purple (`#A855F7`):** Rare tier accent (Capybara tile rim, hero halo, rarity pill, reveal ribbon).
- **Red (`#FF4D5E`):** All actionable notification dots (Shop & Skins).

### 4.3 Slim Dark Dock Spec

- **Bar:** `height: 72px` + `padding-bottom: max(10px, env(safe-area-inset-bottom))`; `background: linear-gradient(#0E4A50, #083238)`; `border-top: 2px solid rgba(92,234,226,.22)`; `border-radius: 20px 20px 0 0`.
- **Tabs (5 equal `1fr` columns on sub-tabs; `1fr 1fr 86px 1fr 1fr` on Home):** Icon `26 px` + label `Nunito 800 10.5 px`. Inactive: `70%` opacity, no box. Active: subtle warm pill `rgba(255,200,0,.16)` + `1.5 px solid #FFC800` + `#FFE45E` label (no hard 3D shadow).
- **Centre slot:** On **Home**, `76×76 px` raised green `PLAY` coin (`bottom: 12 px`, clears `4 px` gesture bar by `4 px`). On **Shop / Skins / Skills / Settings**, collapses to a flush `Home` icon+label tab — zero protrusion, zero competition with `EQUIP` / `BUY` / `PUSH`.

### 4.4 Responsive Zone Rules (360×640 -> 390×844 / Redmi 12 360×800)

- **Fixed (never scale with height):** Top currency bar (`36 px`), Title (`28 px`), Dock (`72 px + safe-bottom`), Footer CTA (`48 px`), typography & icons.
- **Flexible (absorbs extra height):** Home & Skins hero stage (pedestal + halo scales smoothly), Shop cabinet vertical centering.
- **Content-driven (height locked, never stretched):** Skin tiles (`84 px` at 360, `88 px` max at 390), Skill cards (`124 px` at 360, `132 px` max at 390), Settings rows (`52 px` slider, `48 px` toggle). Extra tall-screen height becomes calm outer margin with version pinned to bottom.
- **Safe area & Max size:** `top: max(12px, safe-top)`; `bottom: max(10px, safe-bottom)`; content `max-width: 420 px`; hero portrait `max: 176 px`.

---

## 5. Ranked r3 Mockup Plan

1. **Shared Foundation (Dock + 3-Tier Tokens + Cyan Cleanup)** — *Do first; lifts all 5 tabs at once.* Implement dark slim dock, flush non-Home centre tab, T1/T2/T3 CSS tokens, and single-meaning cyan.
2. **Skins (Priority 1 rework)** — *Biggest commercial-feel gap.* Grounded pedestal + rarity halo stage (`148–176 px`), dark rarity-rimmed tiles (`84–88 px`), gold selection vs. green `EQUIPPED` bar, Rare trait line (`Leaf trail · Star eat`).
3. **Skills (Priority 2 rework)** — *Biggest UX gap.* Prominent `84 px` centered 2-slot Active Loadout header, compact `124–132 px` cards with `60 px` element medallions + 1-line copy, explicit swap state (`SWAP` pill + pulsing target slots).
4. **Settings (Light polish)** — *Already 8/10.* Add `30%` marsh scrim, thin `1.5 px` card border, split into 2 visual groups (`10 px` gap), pin `v0.4` to bottom footer. Keep all 5 rows, sliders, toggles, and i18n untouched.
5. **Keep Untouched:** **Home** (layout, wordmark, hero, single progress card — only inherits new dark dock & slightly larger `156 px` hero on 390), **Shop** (cabinet, 5 pockets, `PUSH 1×`, tall-screen elevation — only inherits dark dock & removes `12%` placeholder seam), and **Egg Reveal** (already 9.5/10, no dock).
