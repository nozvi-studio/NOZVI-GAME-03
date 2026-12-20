# Strict UI/UX Critique — Meta Redesign r3 (Round 1)

> **Scope:** Product-quality and art-direction audit of `docs/design/mockups/d4/meta-redesign-r3/` (`meta.css`, `meta.js`, `index.html`) and all 31 rendered 2x PNG frames in `tmp/qa/meta-r3/` against owner requirements 1–4 and reference art (`image.png`, `image copy.png`). *(Read-only review; GitNexus skipped per brief.)*

---

## 1. Scores per Screen & Style (out of 10)

| Screen | Style A (Bright) | Style B (Teal) | One-Line Reason (with Frame Evidence) |
|---|---|---|---|
| **Dock** | **7.5** | **6.0** | Crisp icons & active-only label (`_dock-after-skills.png`), but PLAY jams a green square inside a gold capsule (`dock-a-home.png`) and Style B keeps a glaring off-white bar on dark teal (`dock-b.png`). |
| **Home** | **6.5** | **6.0** | Wordmark and bright mood work (`home-a-390.png`), but oversized floating head clips the mango at the right edge (`home-a-360.png`), lacks grounding, and the text-only progress card feels sterile (`home-b-390.png`). |
| **Skins A (side)** | **5.5** | **5.0** | Narrow vertical glass box leaves dead air around a hovering head (`skinsA-equip-a-390.png`), locked state breaks Req 2 with a `???` card + translucent cloud-bleed (`skinsA-locked-a-390.png`), and 360px tiles shrink to 46px (`skinsA-equip-b-360.png`). |
| **Skins B (under)** | **6.5** | **6.0** | Stronger centered stage + CTA rhythm (`skinsB-equip-a-390.png`), but still suffers from hard glass-box borders, translucent cloud-bleed silhouette + `???` card (`skinsB-locked-a-390.png`), active-looking `EQUIPPED`, and flat utility tiles (`skinsB-equip-b-390.png`). |
| **Settings** | **7.5** | **6.5** | Clean hierarchy and zero scrollbars (`settings-a-360.png`, `settings-b-390.png`), but lacks the reference's wrap-around teal group frames, header icons vanish dark-on-dark, and hot-pink `NEW` tags distort `Contact Us`. |

---

## 2. Owner Requirement Checklist (1–4)

1. **Dock (5 equal slots, no oversized centre coin, floating rounded card, improved icons, icon-only + active label/feedback, Home becomes PLAY):** **PASS** (with polish issues) — `dock-a.png`, `_dock-after-skills.png`, `_dock-after-home.png` confirm 5 equal `1fr` slots, floating `26px`-radius card, upgraded cartoon SVGs, active-only label on a raised capsule, and Home→PLAY morph.
2. **Skins (EQUIP/BUY beside preview in A / under preview in B; avatar-only list; owned in colour, unowned silhouette + `?`; locked shows ONLY silhouette + BUY):** **FAIL** — Placement and avatar-only list pass (`skinsA-equip-a-390.png`, `skinsB-equip-a-390.png`), **but** tapping a locked skin (`skinsA-locked-a-390.png`, `skinsB-locked-a-360.png`, `skinsB-locked-b-390.png`) still renders a full 3-line info card (`RARE` / `???` / `Unlock to meet this one.` / `Trait: ???`) instead of **only the silhouette + BUY**.
3. **Settings (reference layout: Audio / General / Gameplay / About, sliders, toggles, language dropdown, Show Hints, Contact Us; no scrollbar):** **PASS** — All four groups, controls, and zero scrollbars verified at 360×640 and 390×844 (`settings-a-360.png`, `settings-b-390.png`).
4. **Both styles shown for every screen:** **PASS** — Style A (`-a-`) and Style B (`-b-`) rendered for Dock, Home, Skins A, Skins B, and Settings.

---

## 3. Must-Fix List (Before Owner Sees This)

### Blocker
1. **Skins locked state violates Req 2 & clouds bleed through silhouette** (`skinsA-locked-a-390.png`, `skinsB-locked-a-360.png`, `skinsB-locked-a-390.png`):
   - **Fix:** Hide `.info` completely when `locked === true` so only the silhouette stage (optional compact rarity pill `RARE` pinned top-center of stage) + `BUY 800` button appear. Change `.stage.lock img` from `filter: brightness(0); opacity: .6` to an **opaque** silhouette (`opacity: 1; filter: brightness(0) invert(22%) sepia(18%) saturate(520%) hue-rotate(140deg)` on Style A, `#092A2F` solid dark-teal on Style B) so sky clouds never show through the character's head.

### Major
2. **Dock PLAY state clashes green-on-gold** (`dock-a-home.png`, `home-a-390.png`, `home-b-390.png`):
   - A small `34px` green square icon inside a bright yellow capsule with dark-brown `PLAY` text reads as "selected tab with a green sticker," not a game's #1 PLAY CTA.
   - **Fix:** When `.slot.home.on` is active, switch `.dock .cap b` to **green CTA styling** (`background: linear-gradient(#8AF21E, #5AC800); border-color: #164400; box-shadow: 0 0 14px rgba(138,242,30,.55), 0 3px 0 #398A00`), render a clean white play triangle (no nested green box), and set `.slot.home.on .lbl` to `#FFFFFF` with `-webkit-text-stroke: 2px #164400`.
3. **Style B retains bright white slabs over dark teal marsh** (`dock-b.png`, `home-b-390.png`, `skinsB-equip-b-390.png`, `settings-b-390.png`):
   - `#E6F7F5` dock, `.pcard`, `.info`, and `.list` scream "utility app" against `aqua-marsh.webp` and clash with the dark translucent currency pills (`rgba(7,44,49,.78)`).
   - **Fix:** For `.sb`, switch `--dock` to `linear-gradient(#104D54, #083036)` with `--dock-line: rgba(92,234,226,.32)`, `--panel` to `rgba(9,52,58,.86)` with `#EAF7F5` text (`--panel-line: rgba(92,234,226,.28)`), and `--tile` to `rgba(6,38,43,.85)` (keep Settings cards soft warm mist `#EAF6F4` wrapped in `#0D4A52` outer frames).
4. **Skins hero floats ungrounded inside a wireframe glass box** (`skinsA-equip-a-390.png`, `skinsB-equip-a-390.png`):
   - `.stage` draws a `1.5px` rectangular border cutting across the sky/hills, and `bottom: 15%` leaves `40–60px` of empty air between the character's chin and the flat saucer pedestal (worst in Skins A's tall skinny column).
   - **Fix:** Remove `.stage` outer border/box-shadow (`background: transparent; border: none; box-shadow: none`). Add a soft vertical light beam (`radial-gradient` / `linear-gradient` behind hero), lower hero image to `bottom: 11%` so it sits *on* the pedestal with a grounded contact shadow (`ellipse` at `bottom: 10%`), and thicken `.ped` into a 3D stone/magic plinth (`height: 22%`, `box-shadow: 0 6px 0 var(--rcd)`).
5. **Skins `EQUIPPED` button looks identical to pressable `EQUIP` CTA** (`skinsA-equipped-a-390.png`, `skinsB-equipped-a-390.png`):
   - Using `.btn.green` with `3px` outline and `4px` 3D lip makes an inactive state look tappable.
   - **Fix:** Add `.btn.equipped`: flat recessed badge (`height: 44px; background: rgba(88,204,2,.18); border: 2px solid #49A800; box-shadow: none; color: #2B6E00; -webkit-text-stroke: 0; pointer-events: none`).
6. **Skins avatar grid lacks rarity framing, wastes side space on 390, and breaks touch size on 360** (`skinsA-equip-a-360.png`, `skinsB-equip-a-390.png`):
   - `.list.g3` (`repeat(3, 72px)`) leaves `~54px` dead horizontal padding on each side; `.list.g6` shrinks tiles to `46×46px` (below 48px touch target); Rare Capybara tile looks identical to Common tiles.
   - **Fix:** Use `grid-template-columns: repeat(3, 1fr); max-width: 288px; margin: 10px auto 0` (tiles `~80px` on 390, `2×3` `~62px` on 360 instead of `1×6` 46px). Add rarity top/border tint (`--rcd` border + soft rarity radial wash inside tile) so Rare Capybara visibly outranks Common skins.
7. **Settings loses reference framing, dark-on-dark tab icons, and magenta `NEW` badges inside UI** (`settings-a-360.png`, `settings-b-390.png`):
   - **Fix:** Wrap each `.grp` in a chunky `4px` `#1F6F78` (`.sa`) / `#0E5560` (`.sb`) outer frame (`border-radius: 18px; padding: 4px; background: var(--head)`) matching `image copy.png`. Make all `.gh svg` icons pure `#FFFFFF` (`2px` stroke) for contrast. Remove `.new` magenta dashed boxes from inside the phone frame (especially inside `Contact Us`, where it bloats the button width); document `Show Hints` / `Contact Us` in the gallery caption only.
8. **Home hero oversized, clips mango, and progress card is sterile** (`home-a-360.png`, `home-a-390.png`, `home-b-360.png`):
   - **Fix:** Cap `.hbox` to `max-height: 210px` (360) / `250px` (390) with grounded grass/shadow base and move `.mango` inward (`right: 2%; bottom: 6%; width: 24%`) so sparkles never clip. Upgrade `.pcard` with a `42×42px` rounded biome thumbnail on the left and a cleaner full-width progress bar + `%` readout matching `image.png`.

### Minor (capped at 8)
1. **Dock capsule glow collides with iOS gesture bar** (`dock-a-home.png`, `home-a-360.png`): raise `.dock` to `bottom: 20px` and keep `.gest` at `bottom: -14px` so the `14px` glow clears the home indicator by `≥6px`.
2. **Settings 360px title leaf crowds `AUDIO` tab** (`settings-a-360.png`): shift `.set.compact` from `top: 104px` to `top: 112px` and tighten `.gb` row padding by `2px`.
3. **Settings 390px leaves ~180px void above dock** (`settings-a-390.png`, `settings-b-390.png`): vertically center `.set` lightly or bump row height to `50px` and group gap to `14px`.
4. **Style A `PLACEHOLDER BG` tag sits close to `Lv.11` pill** (`home-a-360.png`): move `.bgtag` to `top: 4px; right: 8px; left: auto` or outside the phone bezel in the gallery cell header.
5. **Skins info card says `Classic look, no extra effect` in muted text** (`skinsB-equip-a-390.png`): reads like a negative disclaimer; omit the trait line on Common skins and show it only on Rare+ skins (`Leaf trail · Star eat`) to make Rare feel special.
6. **Settings `Version 0.5.0` vs reference `0.3.0` / shipped `v0.4`**: align with current milestone version string before owner sign-off.
7. **Dock inactive icons have zero hover/press depth**: add subtle `1px` vertical dividers or faint recessed wells (`rgba(10,62,68,.06)`) to anchor the 5 equal slots visually.
8. **Style B lacks a framed screen title** (`skinsB-equip-b-390.png`, `settings-b-390.png`): add a dark-teal bevelled ribbon/stone header so Style B competes fairly with Style A's wooden banner.

---

## 4. Recommendations

- **Recommended Skins Variant: Variant B ("under")** — On 360–390px mobile portrait screens, Variant A's side-by-side split crushes the character stage into a narrow vertical tunnel (`~185px`) and forces cramped 3-line text wrapping (`skinsA-equip-a-360.png`). Variant B gives the character a generous centered hero stage, places `EQUIP`/`BUY` directly in the natural thumb zone above the avatar picker, and stays balanced when `.info` is hidden for locked skins (Req 2).
- **Recommended Style: Style A (Bright)** — Even with a CSS placeholder background, Style A's warm `#FFF6E3` cream cards, wooden leaf banners, and warm-brown ink immediately read like a top-grossing casual game (`image.png` / `image copy.png`). Style B currently reads like a dark-mode utility app because bright `#E6F7F5` slabs fight the dark marsh; it only becomes competitive after applying Major #3 (dark-teal dock & panels).

---

## 5. Verdict

**NEEDS A FIX ROUND** — 1 Blocker (Req 2 violation + translucent cloud-bleed silhouette on locked Skins) and 7 Majors remain across Dock, Home, Skins, and Settings. Do not send to the owner until Blocker #1 and Majors #2–#8 are resolved and re-captured.
