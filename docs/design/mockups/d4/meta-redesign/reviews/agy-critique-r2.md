## 1. Per-Tab Verdict (vs. r1)

### Home — **7.5/10** (Option b; Option a: **5.5/10**) *(r1: 4/10)*
- **Targets:** Wordmark `210px`/`196px` **MET**; hero `124px`/`112px` + mango + grounded shadow **MET**; progress card `calc(100%-48px)` × `54px` **MET** (`bottom: coinTop+14px`, 6px tighter than `+20px` target); `PLAY` micro-label **MISSED** (still unlabeled triangle).
- **Remaining problems:**
  - `home-b-*-{360,390}.png`: `.pcard .cp` (`92px` wide) cramps `"Next checkpoint"` + `"→ L20"` + `8px` bar into 3 stacked lines inside `54px` height (~4px top/bottom clearance).
  - `home-b-slim-390.png`: Fixed `112px` hero looks tiny in the `554px` gap between wordmark (`y=132`) and card (`y=686`) — ~220px empty green above and below.

### Shop / Marble Machine — **6/10** *(r1: 3/10)*
- **Targets:** `(i)` moved to pill row (`34px`) **MET**; title removed **MET**; pills locked **MET**; width `336px` on 360 **MISSED** (`306px` on `v1`, `319px` on `slim` — height-capped); width `366px` on 390 **MET** (`Hm=555px`); `PUSH ≥ 120×46px` **MET** on size (`122–146px` wide), **MISSED** on usability (no label).
- **Remaining problems:**
  - `shop-*-{360,390}.png`: **All 5 prize pockets are blank beige boxes** (`pockets` in `meta.js` is never rendered into the DOM).
  - `shop-*-{360,390}.png`: **Yellow star dome has no `"PUSH"` text or marble cost** — unreadable as a 1-marble drop action.
  - `shop-slim-390.png` (`top=191px`) / `shop-v1-390.png` (`top=170px`): **145px / 124px of empty purple forehead** above the crown.

### Skins — **8/10** *(r1: 4/10)*
- **Targets:** Renamed `SKINS` **MET**; hero `112px`/`132px` with zero title collision **MET**; `#E6F7F5` badge **MET**; 3×2 grid `12px` margins/`8px` gap **MET**; dead `✓ EQUIPPED` bar removed **MET**.
- **Remaining problems:**
  - `skins-equipped-*-*` vs `skins-buy-*-*`: **22px vertical grid jump** when toggling selection (`eqlabel` is `24px`, `cta.buy` is `46px`, and `.skhero` flexes to absorb the delta).
  - Missing `EQUIP` (owned, non-equipped) frame for visual sign-off.

### Skills — **8/10** *(r1: 4.5/10)*
- **Targets:** Renamed `SKILLS` **MET**; floating snake & helper sentence removed **MET**; `64px` `ACTIVE SLOTS` tray + `46px` chips **MET**; 1-line effect text + mana pill + `≥16px` dock clearance **MET** (`101–122px` clear on 360).
- **Remaining problems:**
  - `skills-*-{360,390}.png`: `"Halves tail, wall 3 s"` is cryptic (no verb for what the wall does); space before `s` (`4 s`, `3 s`) looks clinical vs. `4s`.
  - `skills-*-390.png`: Cards end around `y=480px`, leaving **~260px of empty swamp** above the dock.

### Settings — **8.5/10** *(r1: 5/10)*
- **Targets:** Zero scroll on 360 & 390 **MET**; inline `Language` in `#E6F7F5` **MET**; `54px`/`48px` rows + `28px` thumbs + `#58CC02` fill **MET** (ensure `44px` live touch hit-box).
- **Remaining problems:**
  - `settings-*-{360,390}.png`: `Music` and `Sound effects` share the **exact same speaker icon** (needs a music note for `Music`).
  - No localized (e.g., German `Optionen`) frame to verify dock pill margins.

---

## 2. Dock: `v1` vs `slim` & Plural Labels
- **Winner: `slim` on all 5 tabs.**
  - **Shop:** Recovers `21px` on 360×640 (`Wm 306→319px`), drops the duplicate `46` badge, and calms the House coin so `PUSH` owns the hierarchy.
  - **Skins:** In `skins-buy-v1-360.png`, the neon-green House coin out-shouts `BUY 300`; `slim` makes `BUY 300` the clear #1 CTA.
  - **Skills & Settings:** Removes the screaming green home button from utility screens; adds breathing room on 360.
  - **Home:** Cleaner proportions and no bottom-edge clipping.
- **Shared dock bug:** In **every** `v1` frame, the bottom of the green coin is **clipped flat** by the viewport edge; in both `v1` and `slim`, the coin cuts across the `112×4px` `.gesture` bar at `bottom: 5px` like whiskers.
- **Plural labels (`Skins` / `Skills`): YES.** Matches page headers 1:1, follows mobile game standards, and fits cleanly at 360px.

---

## 3. Home: (a) vs (b)
- **Pick: Option (b) (Hero + progress card).**
- `home-a-slim-390.png` still looks unfinished (~240px void above and below the head, zero retention hook). `home-b-slim-360.png` and `home-b-slim-390.png` anchor the lower half right above `PLAY` and give returning players a concrete goal (`LV 11 · Mint Frost · → L20`). Fix the cramped right column in `.pcard` and scale the hero up to `~140px` on 390×844.

---

## 4. Shop Composition & `background-brief.md` Audit
- **Scale & placement:** `360×640` (`slim`) feels punchy (`319×484px`). On `390×844` (`slim`), bottom-anchoring at `coinTop+8` (`98px`) leaves **145px of dead wall** above the crown (`y=46..191px`). Raise the cabinet on tall screens (~35–45px higher, balanced `~100px` top / `~140px` bottom) and extend the floor shelf/counter up to meet its base.
- **Pills & `(i)`:** Clean, aligned, high-contrast on dark indigo.
- **Background brief verdict: NOT READY FOR AN ILLUSTRATOR — 3 math/layout errors:**
  1. **Wrong safe areas for 390×844:** Brief claims cabinet is `y 8–80%`. Actual `slim` cabinet on 390×844 is **`y 22.6–88.4%`** (`191–746px`).
  2. **Ignores 16:9 top-crop:** `1080×2340` with `cover` anchored bottom-centre crops the **top 18%** (`140px`) on `360×640`. The `y 14%` rim glow disappears on 360 and sits **73px above the crown** on 390.
  3. **Side booths are hidden:** Brief puts booths/windows in the **outer 12%**, but the `366px` cabinet covers `x 3.1–96.9%`, hiding 75% of that zone. Also missing a wireframe overlay showing exact cabinet/pill/dock rects and floor-shelf alignment (`14%` floor floats `10px` below the `v1` cabinet base).

---

## 5. Reveal Verdict
- **8.5/10 — Strong.** Mascot gone, `Capybara` + `RARE!` centered, dark-teal pills preserved, `"Tap anywhere to continue"` centered (`reveal-360.png`, `reveal-390.png`). Minor polish: add `4–6px` blur to the backdrop behind the `0.82` scrim so the sharp cabinet frame doesn't compete with the halo.

---

## 6. Must-Fix Before Owner Review (Blocker / Major)
1. **[Blocker] Render the 5 prize pockets & label `PUSH` (`shop-*-{360,390}.png`)** — Wire `pockets` into the Shop template in `meta.js`, add bold `"PUSH"` text (and a small `1×` marble pip) onto the yellow button.
2. **[Blocker] Fix `background-brief.md` safe-area math** — Correct cabinet zone to `y 22–88%` (390) / `y 9–85%` (360), document the 18% top-crop on 16:9, move rim glow to `y 24%` (tied to crown), narrow visible side-margin art to outer `4–6%` (or note it only shows on wider screens), and attach a simple zone diagram.
3. **[Major] Fix 390×844 Shop forehead (`shop-slim-390.png`)** — Vertically balance the cabinet (`bottom: coinTop + 44px` on tall screens, floor shelf rising to `bottom + 24px`) so top gap drops from `145px` to `~100px`.
4. **[Major] Eliminate Skins 22px grid jump (`skins-equipped-*` vs `skins-buy-*`)** — Wrap `.eqlabel` and `.cta` in a fixed `46px` footer container so the 3×2 grid never shifts when tapping tiles.
5. **[Major] Fix dock coin/gesture collision & label `PLAY` (all tabs)** — Drop `v1` (or fix its bottom clipping), raise `slim` coin clear of `.gesture` (or give `.dock` real bottom safe-area below the coin), and add a crisp `PLAY` micro-label on Home's green coin.
6. **[Major] Polish Home (b) card & 390 hero (`home-b-*-*`)** — Shorten right-column label to `"Next: L20"` on one line above the bar (or `h: 58px`), and scale hero to `140px` on 390×844.

---

## 7. Overall Verdict
**NEEDS ANOTHER ROUND.** The redesign is a huge leap over r1 (average score jumped from ~4.1 to ~7.6), and `slim` dock + Home (b) + Settings + Reveal are nearly ship-ready—but showing blank Shop prize pockets, an unlabeled `PUSH` dome, and broken safe-area math in `background-brief.md` will waste the owner's time and produce misaligned art. Fix items 1–6 above, then hand it to the owner.
