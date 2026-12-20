## 1. Per-Tab Verdict

### Home — **4/10** (`360x640/home.png`, `390x844/home.png`)
- **Bloated, disembodied hero:** Snake head is ~165×150 px on 360×640 (~46% width) and ~180×165 px on 390×844—a giant floating sticker with no mango prop, no shadow grounding, and no progression context.
- **Hollow vertical rhythm on tall phones:** `390x844/home.png` leaves ~95 px dead space above the head and ~160 px void below it, making the screen feel unfinished.
- **Weak PLAY affordance:** The unlabeled green circle (~100 px) loses clarity vs. the old `PLAY` bar; the blinding white dock out-shouts the dark marsh and steals the focal point from the hero.
- **Zero retention hook:** No current level, biome, or next checkpoint (unlike `sweep-360x640/en/results.png`), giving returning players no goal to tap into.

### Shop / Marble Machine — **3/10** (`shop-idle`, `shop-midflight`, `shop-landed`, `odds` @ 360 & 390; `reveal-360/390`)
- **Microscopic machine:** On `360x640/shop-idle.png` the cabinet is only ~175×260 px (49% width, 41% height). Pegs and the ~8 px marble are barely readable, and the `PUSH` button (~60×26 px) fails the 44 px minimum tap target.
- **Massive dead void:** ~150–160 px of empty swamp sits between `PUSH` and the dock on both sizes (`~230 px` when the dock hides in `shop-midflight.png`).
- **Wrong backdrop & off-centre header:** A neon toy pachinko cabinet floating in a green swamp looks pasted on. The huge ~46 px `(i)` button shoves `MARBLE MACHINE` visibly left of centre.
- **Jarring state/reveal bugs:** `shop-midflight.png` swaps the dark-teal currency pills to legacy gold/white pills mid-shot. `reveal-360.png` / `reveal-390.png` drop an orphaned snake head onto the `Capybara` label and left-align `"Tap anywhere to continue"`.

### Skin — **4/10** (`360x640/skin.png`, `390x844/skin.png`)
- **Active collision on 360×640:** The ~168×145 px snake head physically touches `CHARACTERS` above and crowds `Snake [Default]` below (zero breathing room).
- **Wasted prime thumb zone:** A full-width ~330×52 px disabled grey `✓ EQUIPPED` bar sits right above the dock even though the selected card already shows a green check + `Equipped`.
- **Cramped grid & style break:** Cards (~104×72 px on 360) feel tight; the dark-teal `? Soon` tile breaks the white-card grid, and `Default` uses legacy beige cream instead of Mystic `#E6F7F5`.
- **Vocabulary mismatch:** Dock says `Skin`, header says `CHARACTERS`.

### Skill — **4.5/10** (`360x640/skill.png`, `390x844/skill.png`, context `sweep-360x640/en/loadout.png`)
- **Dock overlap on 360×640:** The raised centre house coin collides with the bottom corners of `Shield` and `Mango Rain`, and clips the helper caption `"These skills go with you when you tap PLAY"` completely off-screen.
- **Orphaned mascot & bloated slots:** A random ~48 px snake head floats top-right next to `LOADOUT` (symmetry break, zero function). Giant ~92 px `SLOT 1/2` circles eat ~125 px of height just to repeat the icons below.
- **No skill descriptions:** Large white cards (~158×136 px) waste space on empty padding while omitting what `Slow-mo` or `Tail Snip` actually does.
- **Vocabulary mismatch:** Dock says `Skill`, header says `LOADOUT`.

### Settings — **5/10** (`360x640/settings.png`, `390x844/settings.png`, `390x844/settings-de.png`)
- **Clipped content & native scrollbar:** On `360x640/settings.png`, `Haptics` is sliced off and 2 toggles are hidden behind an ugly 4 px browser scrollbar. Even on `390x844/settings.png`, `Reduced Motion` is clipped in half!
- **Broken EN vs. DE layout:** `settings-de.png` puts `Sprache` inline so all 6 rows fit with no scroll, while `settings.png` stacks `Language` vertically, breaking the card height.
- **Un-styled controls:** Sliders have tiny ~14 px thumbs (way below 44 px tap target) on thin grey tracks; the `Language` select uses legacy `#EFECE6` cream with a system arrow.
- **Tight localization in dock:** `Optionen` (`settings-de.png`) nearly touches the gold active-pill border (~2 px margin).

---

## 2. Cross-Tab System Problems
- **Naming drift:** Dock labels (`Shop`, `Skin`, `Skill`) disagree with page titles (`MARBLE MACHINE`, `CHARACTERS`, `LOADOUT`).
- **Inconsistent top bar & title Y:** Top-right is empty on Home/Skin/Settings, holds a floating snake on Skill, and holds a giant `(i)` beside the title on Shop. Title baselines drift ~10 px across tabs.
- **Currency pill break:** Shared dark-teal pills suddenly revert to legacy solid-gold/white pills on `shop-midflight` and `reveal`.
- **Single wallpaper fatigue:** All 5 tabs share identical Aqua Marsh foliage, killing spatial orientation—especially hurting the Shop arcade vibe.
- **Surface token leakage:** Legacy D4 warm cream (`#EFECE6`) leaks into Settings `Language`, Skin `Default`, and `pause.png` checkpoint pills, clashing with `#FFFFFF` / `#E6F7F5`.
- **Overweight dock:** The ~90 px white bar + ~100 px raised green coin dominates every screen, causing 360×640 collisions and making the non-Home **House** coin scream "PRIMARY CTA!" louder than `PUSH` or `BUY`.

---

## 3. Concrete Redesign Direction

### Shared Frame Grid (360×640 / 390×844)
- **Top bar (`top: 12px` + safe-area, `h: 34px`):** Coins + Marbles pills left (never swap styles mid-shot/reveal); optional single `34px` utility button right (e.g. `(i)` on Shop).
- **Title (`top: 54px`, `h: 30px`, `24px` Lilita One):** Centered, matching dock vocabulary.
- **Content safe zone:** `top: 92px` to `dockTop - 16px` (~456 px free on 360×640, ~660 px on 390×844 after dock trim), `16px` side margins.

### Home — Two Options
- **(a) Hero only, smaller:** Wordmark `w: 210px` (`top: 64px`); snake hero max `124px` (~27% of free height) with a `36px` glowing mango prop + grounded shadow centered in the light pool.
- **(b) Hero + compact progress card:** Wordmark `w: 196px` (`top: 56px`); hero `112px` + mango prop in upper-mid light pool; compact single-row card (`w: calc(100% - 48px)`, `h: 54px`, `bottom: dockTop + 20px`) showing `Level 11 · Mint Frost` + mini checkpoint bar (`→ L20`).
- **Recommendation: Option (b).** Option (a) still leaves a ~160 px void on 390×844 and gives zero reason to start a run; (b) balances tall screens, previews the next checkpoint hook, and connects directly to `PLAY`.

### Shop / Marble Machine
- **Layout:** Move `(i)` to top-right of the pill row (`34px` circle); **remove** `MARBLE MACHINE` text title (the cabinet is self-evident). Machine fills width minus `24px` total margins (`w: 336px` on 360, `366px` on 390), `top: pill-row bottom + 12px` (~58 px), extending to `dockTop - 12px` (`h: ~470px` on 360, max `580px` on 390). Enlarge `PUSH` to `≥ 120×46px`. Float `+10 coins` toast over the lower apron (no reserved dead zone below). Keep cabinet Y and dark-teal pills locked during midflight. Remove the floating snake from `reveal` and center `"Tap anywhere to continue"`.
- **Arcade Background Brief (for illustrator / image-gen):**
  - **Palette (from style guide Indigo Plaza / Berry Jelly):** Vertical gradient `#1E1B4B` (top) → `#110E33` (bottom); radial stage spotlight behind cabinet (`50% x, 48% y`, 72% width) in `#5B217A` fading to `#3B1254`; subtle warm rim glow `#FFD43B` (15% opacity) behind the cabinet crown; floor shelf at bottom in `#090418`.
  - **Composition & depth (3 flat-vector planes, no noise/outlines):** (1) Gradient + stage spotlight; (2) Soft geometric arcade booth pillars / scalloped awning silhouettes framing only the outer 12% left/right edges in `#240938` / `#2B2873` (central 75% completely calm); (3) Sparse golden bokeh dots (`#FFE66D`) and 2–3 tiny cyan sparks (`#00E5FF`) in the dark side margins. Cabinet sits grounded on the `#090418` floor shelf directly behind the dock.

### Skin
- Rename to `SKINS`. Shrink hero preview to max `112px` on 360 (`132px` on 390, ≤26% free height) with `12px` gap below title and `8px` above `Snake [Default]` (restyle badge to `#E6F7F5`).
- Keep 3×2 grid (`12px` side margins, `8px` gap, `h: ~168px`). **Remove** the full-width disabled `✓ EQUIPPED` bar—show a `46px` green `EQUIP` / gold `BUY 300` CTA only when a non-equipped skin is selected, and a slim `24px` `"Equipped"` label otherwise.

### Skill
- Rename to `SKILLS`. **Remove** top-right snake head and the bottom helper sentence.
- Replace the two giant `92px` circles with a compact `ACTIVE SLOTS` tray (`h: 64px`, two `46px` slot chips side-by-side in a translucent `#072C31` pill).
- Tighten 2×2 cards (`h: 112px` on 360, `126px` on 390) with a 1-line effect summary (`"Slows time 4s"`) and mana pill top-right, ensuring `≥ 16px` clearance above the raised dock coin.

### Settings
- **Eliminate scrolling completely** on both 360×640 and 390×844.
- Force `Language` inline (label left, `#E6F7F5` dropdown right, like `settings-de.png`). Compress slider rows to `54px` with chunky `28px` thumbs (`44px` hit target) and `#58CC02` fill; toggle rows to `48px`. Total card height ~345 px fits 360×640 with ~100 px to spare and zero scrollbars.

---

## 4. Dock Changes
- **Trim height & protrusion:** Reduce white bar from ~88 px to `76px` and centre coin from ~100 px to `78px` (protruding max `14px` instead of `24px`)—recovers ~20 px vertically on 360×640.
- **De-emphasize centre coin off-Home:** Keep bright green glow strictly for `PLAY` on Home (add crisp `PLAY` micro-label or bolder play mark). On Shop/Skin/Skill/Settings, switch the House coin to a calm white/teal outline (`#E6F7F5` fill, `#0A3E44` icon) so it stops competing with `PUSH` and `BUY`.
- **Fix badge/label polish:** Allow `11px` + `2px` horizontal padding inside the active gold pill so `Optionen` breathes; drop the duplicate `46` marble count badge from the Shop icon (already top-left) in favour of a small dot when a pull is affordable.

---

## 5. Top 10 Fixes Ranked by Player Impact
1. **Scale up Marble Machine + dedicated arcade backdrop** (fills width - 24 px, `≥ 46px` `PUSH`, drops swamp & `(i)` title offset).
2. **Trim dock height/protrusion & calm the non-Home House coin** (fixes collisions and CTA hierarchy across all 5 tabs).
3. **Fix Skill 360×640 dock collision + add 1-line skill descriptions** (compact slot tray, remove floating snake).
4. **Eliminate Settings scrolling & fix EN `Language` stacking** (inline dropdown, chunky 44 px slider hit targets, no native scrollbar).
5. **Resize Home hero (`≤ 120px`) + add compact Level/Checkpoint card** (fixes giant head + 390×844 void + adds retention hook).
6. **Shrink Skin hero (`≤ 112px`) & drop dead `✓ EQUIPPED` bar** (eliminates title overlap on 360×640).
7. **Unify currency pills across all states** (kill the legacy gold/white swap in `shop-midflight` and `reveal`).
8. **Align dock & header vocabulary** (`SHOP`/`SKINS`/`SKILLS`/`SETTINGS`) and lock a single top-bar/title Y grid.
9. **Clean up `reveal` screen** (remove orphaned bottom-right snake overlapping skin name; center continue prompt).
10. **Purge legacy D4 cream (`#EFECE6`)** from Settings dropdown, Skin `Default` badge, and Pause checkpoint pill in favour of `#E6F7F5`.
