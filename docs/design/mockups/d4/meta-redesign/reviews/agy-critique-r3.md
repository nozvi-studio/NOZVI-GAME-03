## 1. r2 Must-Fix Audit (Items 1–6)

1. **[Blocker] Shop 5 prize pockets + `PUSH` label — FIXED.** `shop-360.png`, `shop-390.png`: all 5 pockets render real game icons (coin, coin, capsule, coin stack, coin) at `POCKET_RECTS`; `#6B4400` pill on the yellow dome carries bold `PUSH` + `1×` marble pip (`17px` / `12px`).
2. **[Blocker] `background-brief.md` safe-area math + zone diagram — FIXED.** All `%` coordinates in [background-brief.md](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/background-brief.md) and [background-zones.svg](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/background-zones.svg) match measured DOM rects to `0.1%`, `17.95%` (140 px) 16:9 top-crop is documented, rim glow is centred at `y 25%` (`17–33%`), side strips narrowed to outer `6%`, and the zone diagram is attached. (One minor px typo in prose — see §3.)
3. **[Major] 390×844 Shop forehead — FIXED.** `shop-390.png`: cabinet raised to `bottom: 138px` (`coinTop + 44px`) with floor shelf at `162px`; pill-to-crown gap drops from `145px` to `105px` (`48px` base-to-dock).
4. **[Major] Skins 22 px grid jump — FIXED.** `skins-equipped-*`, `skins-equip-*`, `skins-buy-*` (360 & 390): `.foot` locks at `46px` height across all 3 states; hero, name row, and 3×2 grid stay pixel-locked with zero vertical shift, and the owned `EQUIP` state is verified.
5. **[Major] Dock coin/gesture collision & `PLAY` label — FIXED.** All 18 frames: `v1` removed; `slim` dock (`90px` bar) places the `80px` coin at `bottom: 14px` (`10px` with shadow) cleanly above the `4px` gesture bar (`bottom: 4..8px`, `2px` clear). Home green coin carries a crisp stroked `PLAY` label (`13px`).
6. **[Major] Home (b) card & 390 hero — FIXED.** `home-360.png`, `home-390.png`: `.pcard` grows to `58px` with single-line `"Next: L20"` above the `8px` bar (zero cramping); hero scales to `140px` on 390×844.

---

## 2. Per-Tab Score (vs. r2) & Remaining Issues

- **Home — 9/10** *(r2: 7.5)*: Balanced hierarchy, clean card, strong `PLAY` coin.
  - *[Minor]* `home-390.png`: ~175 px open green above/below hero (acceptable calm title screen). `home-vi-360.png` leaves card copy + `PLAY` in English (mockup only).
- **Shop — 8.5/10** *(r2: 6)*: Pockets, `PUSH 1×`, and tall-screen framing all land.
  - *[Minor]* `shop-390.png`: CSS placeholder still draws the old `12%` side pillars (`meta.css:154`), showing vertical seams above the crown shoulders; `PLACEHOLDER BG` tag clips the top-left cabinet ear by ~2 px (placeholder-only).
- **Reveal — 9.5/10** *(r2: 8.5)*: `reveal-360.png`, `reveal-390.png` — `5px` backdrop blur separates the halo and `Capybara` cleanly from the cabinet behind the `0.82` scrim. No remaining issues.
- **Skins — 9/10** *(r2: 8)*: Zero jump across all 3 states; calm House coin lets `EQUIP` and `BUY 300` lead.
  - *[Minor]* `skins-equip-360.png`, `skins-buy-360.png`: CTA bottom shadow sits ~11 px above the raised House coin (snug, no collision).
- **Skills — 9/10** *(r2: 8)*: Clear, balance-accurate 2-line copy (`4s`, `3s`, `5s`, `6s`), and `zone.ctr` fixes the 390 bottom void.
  - *[Minor]* `skills-390.png`: `200px` cards leave ~52 px blank white space between the `72px` icon and the skill name.
- **Settings — 9/10** *(r2: 8.5)*: Distinct music-note icon for `Music`, zero scroll, clean German fit.
  - *[Minor]* `settings-390.png`: top-aligned card leaves ~290 px open marsh below `v0.4` (vertical centring like Skills would balance tall phones better). Keep a `44px` live touch hit-box on the `28px` slider thumbs.

---

## 3. Background Brief & Zone Diagram Audit

**Verdict: READY for an illustrator / image generator.**
Every `%` value in [background-brief.md](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/background-brief.md) and [background-zones.svg](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/background-zones.svg) checks out against the rendered frames (`1080×2340` `cover`, bottom-centre):
- **360×640** (`360×780`, top `140px = 17.95%` cropped): pills `19.5–23.8%`, cabinet `x 6.0–94.0% / y 25.4–86.9%`, floor `83.8%`, dock `88.5–100%`, coin `87.9–98.2%` — **exact**.
- **390×844** (`390×845`, top `1px = 0.12%` cropped): pills `1.5–5.6%`, cabinet `x 3.1–96.9% / y 18.0–83.7%`, floor `80.8%`, dock `89.3–100%`, coin `88.9–98.3%` — **exact**.

Two non-blocking cleanups before handoff:
- *[Minor]* §3 ("Above the crown") states `y 5.6-18.0% (152 px at full width, between the pill row and the crown)` — **`152 px` is wrong** (that is `y 0–18.0%`). The actual pill-to-crown gap on 390×844 is **`105 px`** (`290 px` on the `1080×2340` canvas).
- *[Minor]* `background-zones.svg`: on the 390 panel, `"cropped top 0.1% (1 px on screen)"` at `y="3.3"` clips above the top border; on the 360 panel, `"rim glow (y 17-33%)"` (`y=120`) sits slightly tight against `"cabinet ..."` (`y=128.8`).

---

## 4. Localisation Frames (`de`, `vi`)

- **`settings-de-360.png`:** All 5 rows (`Musik`, `Soundeffekte`, `Sprache`/`Deutsch`, `Haptik`, `Weniger Bewegung`) and header (`OPTIONEN`) fit on single lines with zero overflow. Dock `Optionen` now has ~4 px breathing room inside the active gold pill (fixed from r1's 2 px squeeze).
- **`home-vi-360.png`:** All 4 Vietnamese dock labels (`Cửa hàng`, `Skin`, `Kỹ năng`, `Cài đặt`) fit cleanly on one line at 360 px (`Cửa hàng` has ~4 px margin each side). In the live build, verify German `SPIELEN` (7 chars) fits inside the `80px` green coin without dropping below readable size.
- **Singular/plural mismatch (EN vs. DE/VI):** EN uses plural `Skins`/`Skills` (matching headers), while `de` uses singular `Skin`/`Skill` and `vi` uses `Skin`/`Kỹ năng`. Vietnamese has no plural inflection (`Skin`/`Kỹ năng` is natural and should stay), whereas German uses `Skins`/`Skills` as standard loanword plurals (+1 char, plenty of slot room) — align `de` to `Skins`/`Skills` in implementation so dock and headers match.

---

## 5. Overall Verdict

**READY FOR OWNER.** All 6 r2 must-fix items are resolved, average tab score rose from **7.6** to **9.0**, and **0 Blocker / 0 Major** issues remain. (Optional 2-minute cleanup before sending the brief out: fix `152 px` → `105 px` in `background-brief.md` §3 and nudge the `y="3.3"` label in `background-zones.svg`.)
