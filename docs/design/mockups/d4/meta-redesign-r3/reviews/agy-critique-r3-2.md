# Strict UI/UX Re-Review — Meta Redesign r3 (Round 2)

> **Scope:** Post-fix audit of `docs/design/mockups/d4/meta-redesign-r3/` (`meta.css`, `meta.js`) and all 39 non-gallery PNGs in `tmp/qa/meta-r3/` (including all 360px frames and `_dock-a/b-after-*` interactive captures) against `agy-critique-r3-1.md`, owner requirements 1–4, and references (`image.png`, `image copy.png`).

---

## 1. Audit of r3-1 Items

| r3-1 Item | Status | Frame Evidence & Notes |
|---|---|---|
| **Blocker #1** Locked Skins Req 2 + cloud-bleed | **FIXED** | `.info` fully hidden when locked; opaque slate/dark-teal silhouette with zero cloud bleed (`skinsA-locked-a-390.png`, `skinsB-locked-a-360.png`, `skinsB-locked-b-390.png`). |
| **Major #2** Dock PLAY green-on-gold clash | **FIXED** | Active Home slot turns into a crisp green CTA capsule with white play triangle & stroked white `PLAY` (`dock-a-home.png`, `dock-b-home.png`, `_dock-a-after-home.png`). |
| **Major #3** Style B white slabs on dark teal | **FIXED** | Dark teal dock, `.pcard`, `.info`, `.list`, and `.tile` match `aqua-marsh.webp`; Settings keeps soft mist cards in `#0E5560` frames (`dock-b.png`, `home-b-390.png`, `skinsB-equip-b-390.png`, `settings-b-390.png`). |
| **Major #4** Skins hero floats in wireframe box | **PARTLY** | Wireframe box removed & Skins B grounded (`skinsB-equip-a-390.png`), **but** Skins A 390 still hovers ~70px above the pedestal (`skinsA-equip-a-390.png`, `skinsA-locked-b-390.png`) and the new `.beam` has a sharp floating top cut-off. |
| **Major #5** `EQUIPPED` looks pressable | **FIXED** | Flat recessed translucent green badge with no 3D lip (`skinsA-equipped-a-390.png`, `skinsB-equipped-b-390.png`). |
| **Major #6** Skins grid rarity, spacing & 360px size | **FIXED** | 3×2 grid fills width cleanly (~84px tiles on 390, ~73px on 360); Rare Capybara has purple rim + wash (`skinsA-equip-a-360.png`, `skinsB-equip-b-390.png`). |
| **Major #7** Settings framing, icons & `NEW` tags | **FIXED** | Chunky teal outer frames, crisp white `.gh` icons, pink `NEW` tags removed from phone UI (`settings-a-360.png`, `settings-b-390.png`). |
| **Major #8** Home hero size, mango clip & card | **FIXED** | Hero capped with grounded base, mango sparkles unclipped, `.pcard` adds biome thumb + full-width bar (`home-a-360.png`, `home-b-390.png`). |
| **Minor #1** Dock glow vs gesture bar | **FIXED** | `.dock` at `bottom: 20px` cleanly clears `.gest` (`dock-a-home.png`, `home-a-360.png`). |
| **Minor #2** Settings 360 title crowds `AUDIO` | **FIXED** | `.set.compact` at `top: 112px` leaves clean gap (`settings-a-360.png`). |
| **Minor #3** Settings 390 void above dock | **FIXED** | `--rh: 50px`, `gap: 14px`, centered rhythm (`settings-a-390.png`, `settings-b-390.png`). |
| **Minor #4** `PLACEHOLDER BG` near `Lv.11` | **FIXED** | Moved top-right (`home-a-360.png`); see Minor #2 below for 110px dock strip. |
| **Minor #5** Common skin negative trait text | **FIXED** | Omitted on Common skins (`skinsA-equip-a-390.png`, `skinsB-equip-a-390.png`). |
| **Minor #6 & #7** Version string / dock dividers | **SKIPPED** | Skipped on purpose per brief. |
| **Minor #8** Style B unframed screen title | **FIXED** | Dark-teal bevelled title pill matches Style A's wooden banner (`skinsB-equip-b-390.png`, `settings-b-390.png`). |

---

## 2. Remaining & New Issues

### Blocker
None. All four owner requirements now pass.

### Major
1. **Skins A 390 hero still hovers ~70px above pedestal + harsh `.beam` trapezoid on all Skins frames** (`skinsA-equip-a-390.png`, `skinsA-locked-a-390.png`, `skinsB-equip-a-390.png`, `skinsB-equip-b-390.png`):
   - **Cause:** `.stage img` uses `object-fit: contain` (default `center center`), so in Skins A's tall narrow column the square portrait centers vertically far above the saucer. Separately, `.stage .beam` uses a hard `clip-path: polygon(...)` whose straight top edge stops abruptly in mid-air.
   - **Fix:** Add `object-position: center bottom; bottom: 12%;` to `.stage img`. Feather `.stage .beam` with `filter: blur(14px)` and `background: linear-gradient(transparent 0%, rgba(255,255,255,.32) 24%, transparent 100%)` (or a soft vertical `radial-gradient`) so top and side edges dissolve smoothly.

### Minor (5 of 6 max)
1. **Locked Skins B 390 silhouette jumps in scale vs owned skins** (`skinsB-locked-a-390.png` vs `skinsB-equip-a-390.png`): hiding `.info` lets `.stage` grow taller, inflating the silhouette ~35%. **Fix:** Cap `.stage img` to `max-height: 210px` so character scale stays steady when tapping owned vs locked tiles.
2. **`PLACEHOLDER BG` overlaps `Settings` capsule on 110px dock strip** (`dock-a-settings.png`): moving `.bgtag` top-right collides with slot 5 on short dock-only crops. **Fix:** Hide `.bgtag` when `.ph` height ≤ 120px or anchor it `left: 8px` on dock strips.
3. **Style B selected tile uses stark cream fill** (`skinsB-locked-b-390.png`, `skinsB-equip-b-390.png`): `.sb .tile.sel { background: #FFF8D6 }` pops nicely for selection but clashes slightly with the dark-teal tray. **Fix:** Use `background: rgba(255, 224, 102, .22)` with the existing gold border/glow (and keep `.sb .tile.sel.lock img` lightened so the silhouette stays legible).
4. **Style B Home biome thumbnail uses bright 3-band placeholder CSS** (`home-b-360.png`, `home-b-390.png`): looks flat next to `aqua-marsh.webp`. **Fix:** Set `.sb .pcard .thumb` to `background: url(../../../../../public/bg/aqua-marsh.webp) center / cover`.
5. **Untested 360px frame + stale r3-1 dock captures in `tmp/qa/meta-r3/`**: `skinsB-equip-a/b-360` is not registered in `meta.js` (vertical budget leaves only ~126px for `.stage` on 640px height—worth capturing to confirm fit), and 3 stale r3-1 files (`_dock-before.png`, `_dock-after-home.png`, `_dock-after-skills.png`) remain alongside `_dock-a/b-after-*`. **Fix:** Register `skinsB-equip-a/b-360` and delete the 3 stale `_dock-*.png` files.

---

## 3. Scores per Screen & Style (r3-1 → r3-2, out of 10)

| Screen | Style A (Bright) | Style B (Teal) | Notes |
|---|---|---|---|
| **Dock** | 7.5 → **9.0** | 6.0 → **9.0** | Green PLAY CTA, glowing Style B icons, clean gesture clearance. |
| **Home** | 6.5 → **8.5** | 6.0 → **8.5** | Grounded hero, unclipped mango, real progress card; Style B now cohesive. |
| **Skins A (side)** | 5.5 → **7.0** | 5.0 → **7.0** | Req 2 & grid fixed; still held back by 390 hover gap & hard `.beam`. |
| **Skins B (under)** | 6.5 → **8.5** | 6.0 → **8.5** | Best layout; grounded stage & clean `EQUIPPED`, needs soft `.beam`. |
| **Settings** | 7.5 → **9.0** | 6.5 → **9.0** | Reference teal frames, white icons, zero scrollbars at 360 & 390. |

---

## 4. Verdict

**NEEDS ONE QUICK POLISH (NOT READY FOR OWNER YET)** — Zero Blockers remain and 12 of 13 targeted r3-1 items are cleanly fixed (Dock, Home, and Settings are owner-ready in both styles). One **Major** remains on Skins (`Major #1`: Skins A 390 hero still hovers ~70px above the pedestal and `.beam` has a sharp floating trapezoid edge across all Skins frames). Apply that 2-line CSS fix, re-render the Skins frames (plus `skinsB-equip-*-360`), and this is **READY FOR OWNER**.
