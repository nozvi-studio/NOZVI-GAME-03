# Mango Snake - skin collection research and proposal

Status: concepts approved by the owner on 2026-12-13 (section 0). Animation per tier (state machine, fidgets, FX, tail, loading) is specified in [`docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md`](../superpowers/specs/2026-12-13-skin-anim-tiers-design.md) (SKA-R1..R23); where this proposal and that spec differ on animation, the spec wins. Web claims are cited; anything marked (unverified) comes from memory or fan wikis and must be rechecked before it is used for a decision.

## 0. Owner decisions (2026-12-13)
- **All 14 concepts approved** (section 4 table, incl. the 3 Epics and the 2 seasonal options). Batching as proposed: prerequisites (data-driven skin list) -> batch 1 (+7 Common/Rare) -> batch 2 (Epic pipeline: axolotl, otter, koi, sprite) -> batch 3 (dragon + a seasonal set).
- **Epic tier adds a unique tail.** Epic = animated head + **its own tail tip** + **patterned body** + custom death reaction + sound. Rare and below keep the plain tail and same-colour body blocks. Tail ideas: Aqua Koi = swaying fan fin; Firefly Sprite = glowing, blinking bulb; Lunar Dragonlet = pointed tip with gold tufts.
- **Tech rule (lead):** the tail tip is one sprite attached to the last segment (cheap); body patterns come from pre-baked textures / tints, never per-frame Graphics drawing (the jelly body already costs ~37% CPU on the Redmi 12); both are measured at the Redmi 12 gate before the first Epic ships.

## 1. Summary and recommendation

- Successful collection games use a wide, cheap base plus a thin premium top. Crossy Road shipped with 100+ characters (wiki; count varies by source), Brawl Stars prices skins on a five-step ladder. A 5-skin roster is thin; 12 is a credible first target, 16-20 a rich one.
- Rarity is sold by feel, not by shape. Premium cues are animation, particles/trail, death effect and sound, plus bundles (Brawl Stars Legendary skins also include icon, spray and emote). This matches our planned Epic tier.
- Our rig makes Common skins cheap (new palette plus ear/muzzle shapes, size S). Only Epic needs real new work (animated head, death reaction, sound).
- Sets and seasons drive retention: Crossy Road adds a handful of secret characters per update; Subway Surfers makes some characters limited (sources below). We have none of that yet; the parking-lot seasonal set is a good second step.
- Recommendation: ship batch 1 (+7 = 12 skins, mostly Common, mango-themed signature Rare), build the data-driven skin list first, hold Epic until batch 2 so it is built once for 2 skins, and keep Mystery odds unchanged. Keep prices at 300 / 800 / 2000.

## 2. Benchmarks

| Game | Launch skins | Rarity tiers | How earned | Premium cues | Source |
|---|---|---|---|---|---|
| Crossy Road | 100+ at launch (wiki); 145 later incl. 22 secret (wiki mirror) | Common roster plus "secret" characters | 100-coin Prize Machine (random, duplicates possible) or coin/ad; new secrets each update | Themed worlds/sets, unique voxel models | https://www.wikipedia.org/wiki/Crossy_Road ; https://www.pocketgamer.com/articles/065534/r/ |
| Brawl Stars | Skins added over years | Rare 29 gems, Super Rare 79, Epic 149, Mythic 199, Legendary 299 | Gems or Bling | Higher tiers add animation, effects, plus icon/spray/emote | https://mobilematters.gg/brawl-stars/brawl-stars-guide-to-skin-rarities |
| Subway Surfers | Characters plus outfits | No formal ladder; rarity by availability (limited characters) | Coins or keys; limited events | Outfit sets, limited-time characters | https://www.ginx.tv/en/rarest-skins-in-subway-surfers (fan source) |
| Slither.io | ~66 skins (fandom) | None found; earlier share-to-unlock, now free picker | Free, codes, builder, IAP | Custom skin builder; codes unlock cosmetic sets | https://slitherio.fandom.com/wiki/Extra_Skins ; https://www.videogamer.com/guides/slither-io-codes |
| Snake.io | Not verified | (unverified) | (unverified) | Skins, trails and effects, from memory (unverified) | none found |
| Stumble Guys | (unverified) | Common/Rare/Epic/Legendary (unverified) | Coins/gems, pass, events (unverified) | Emotes, animations (unverified) | none found |
| Duolingo-style mascots | n/a | n/a | n/a | Not researched; no skin economy confirmed | n/a |

Takeaways: (1) breadth early, because randomness plus duplicates needs a big pool; (2) price steps roughly x2-3 per tier; (3) premium = more than a recolour; (4) fresh additions on a cadence keep the collection alive.

## 3. Proposed collection plan

| Milestone | Total | Default | Common | Rare | Epic |
|---|---|---|---|---|---|
| Today | 5 | 1 | 3 | 1 | 0 |
| After batch 1 | 12 | 1 | 8 | 3 | 0 |
| After batch 2 | 16 | 1 | 8 | 5 | 2 |
| After batch 3 | 19-20 | 1 | 8 | 7 | 3 |

- Price ladder (coins): Common 300, Rare 800, Epic 2000 (existing numbers, ratio about 2.7x / 2.5x). Seasonal skins: Rare price, available for the season, then stay buyable or move to Mystery only (owner decision).
- Mystery odds (no change proposed, Common 70% / Rare 25%): when pools grow, the chance of any one specific skin falls (8 Commons share 70%), duplicate rolls become rarer, and "coin refund on duplicate" fires less. Epic is not in Mystery today; if it enters later it needs its own odds line. Mystery with the 5th Rare means each Rare is about 5% per roll.

## 4. Skin concepts

Cost: S = palette + shapes on existing layers; M = extra layer (bill, patches, gills); L = animation/sound/new death reaction.

| id | Name | Theme | Rarity | Palette (fill / shade / outline / accent) | Head features on the rig | Body blocks | Extras | Biome fit / contrast risk | Cost |
|---|---|---|---|---|---|---|---|---|---|
| duck | Duck | Duckling | Common | #FFD84A / #F2A91F / #4A2E1B / #FF8A1F | Flat orange bill as muzzle extra, tuft | Yellow, orange feet | none | Yellow on sand/desert biome: medium risk | M |
| frog | Frog | Tree frog | Common | #6CCB4F / #3F9A3A / #4A2E1B / #FFE9A8 | Eye bumps as ear layer, wide mouth | Green, pale belly | none | Green on marsh/grass: HIGH risk, needs contrast check | M |
| panda | Panda | Panda | Common | #F5F5F0 / #2B2B2B / #4A2E1B / #2B2B2B | Black eye patches, round ears | White with black feet | none | Good on all but snow/white: low risk | M |
| fox | Fox | Red fox | Common | #F28A3C / #FFF1DC / #4A2E1B / #C75A1C | Pointed ears, white cheeks | Orange, white belly | none | Orange on autumn/clay: medium | S |
| pig | Pig | Piglet | Common | #FFB3C1 / #F58AA0 / #4A2E1B / #E5607A | Round snout muzzle, tiny ears | Pink | none | Pink: low risk | S |
| hamster | Hamster | Hamster | Rare | #F6D9A8 / #E8B26A / #4A2E1B / #FF9BA8 | Puffed cheeks, tiny ears | Cream with tan back | Sparkle + seed-crumb trail | Cream on sand: medium | S |
| axolotl | Axolotl | Axolotl | Rare | #FFA6C9 / #FF6FA3 / #4A2E1B / #7FD6E8 | Three gill fronds per side as ears | Pink | Sparkle + bubble trail | Pink on water biomes: low | M |
| otter | Otter | Otter | Rare | #8A5A3A / #D9B48A / #4A2E1B / #5EC8F2 | Small ears, whisker muzzle | Brown with cream belly | Sparkle + water-drop trail | Brown on mud/wood: medium | S |
| mangocat | Mango-cat | Mango + cat | Rare | #FFB347 / #F26B1D / #4A2E1B / #5BAA3C | Cat ears, small leaf on head | Mango-orange | Sparkle + leaf trail | Orange on desert: medium | S |
| koi | Aqua Koi | Marsh koi (Epic) | Epic | #FF7A3D / #FFFFFF / #4A2E1B / #E5384B | Fin ears, whiskers; head ripples (animated: whiskers sway, scale glint) | Orange/white patched blocks | Water ring trail | Orange on water: low | L |
| sprite | Firefly Sprite | Marsh spirit (Epic) | Epic | #3B2E6B / #7B5CD6 / #1E1233 / #FFF27A | Glowing antennae, bulb cheeks; head pulses with light | Dark violet, glowing dots | Glow trail | Dark head on dark biome: HIGH risk (needs light rim) | L |
| dragon | Lunar Dragonlet | Dragon (Epic, seasonal option) | Epic | #E5384B / #FFC93C / #4A2E1B / #FFD84A | Horns, whisker tendrils; head puffs smoke | Red with gold scale blocks | Gold sparkle trail | Red on red biomes: medium | L |
| envcat | Red Envelope Cat | Lunar New Year | Rare (seasonal) | #E5384B / #FFD84A / #4A2E1B / #FFD84A | Cat ears with gold tassels | Red | Gold coin sparkle | Red: medium | S |
| pumpkin | Pumpkin Pup | Halloween | Rare (seasonal) | #F28A3C / #6B3FA0 / #2B1B3A / #9BE35A | Pup ears with witch-hat, stitched grin | Orange with purple stripes | Spark + bat trail | Orange: medium | S |

Epic details (all three use animation of the head layers only, so anchors stay fixed):
- Aqua Koi: head idle ripples; eat triggers a splash; death reaction: dissolves into drifting petals; sound: soft water plop on eat, bell on death.
- Firefly Sprite: head glows, pulse speeds up when eating; death reaction: light scatters into fireflies and fades; sound: chime on eat, descending twinkle on death.
- Lunar Dragonlet: head puffs a smoke ring on idle; death reaction: firework burst; sound: drum tap on eat, gong on death.

Release batches
- Batch 1 (+7 -> 12): duck, frog, panda, fox, pig, hamster, mangocat. All S/M cost, no new systems.
- Batch 2 (+4 -> 16): axolotl, otter, koi, sprite. Requires the Epic pipeline (animated head, death reaction, sound).
- Batch 3 (+3-4 -> 19-20): dragon plus the seasonal set. Seasonal set option: Lunar New Year (envcat, dragon) or Halloween (pumpkin) for limited-time sale; this is a parking-lot idea, needs owner approval before scheduling.

## 5. Signature, world-themed skins (identity)

- Mango-cat (Rare): the game's own fruit plus a cat; leaf trail already exists, so cost is minimal. Best candidate for the store hero.
- Aqua Koi (Epic): ties to "Mystic Aqua Marsh" water motif; premium water-ripple trail.
- Firefly Sprite (Epic): the marsh at dusk; glow works as the Epic "wow" and as a marketing screenshot.
- Optional: Mango Pit (Common), a brown seed with a sprout; reuse the leaf extra.

## 6. Engineering prerequisites before batch 1

- config/balance.json `skins`: confirm order/rare/price are the only per-skin data; add an epic flag/tier when batch 2 starts.
- src/core/balance.ts `ui.capy.skins`: currently a hardcoded union of 4 ids; generalise to string keys derived from the `skins` config so new ids need no type edit.
- src/game/art/skins.ts: make palette, `SKIN_BODY`, `SKIN_EFFECTS` a data-driven registry (one entry per skin) and keep ids in a single list.
- src/game/text.ts `SKIN_NAMES`: derive from the registry or add a test that every id has a name.
- Tests that pin 5 ids (balance and skin tests, ART-003 per-skin tests): replace fixed counts with "every configured id has palette, body, name, price".
- Characters shelf: "?" Soon tile and the n/total counter must come from the data; add paging/scroll if more than 9 skins (3x3 grid assumed; verify in the scene).
- Marble Mystery duplicate logic: verify pool draw and duplicate-to-coins work for any pool size and any rarity count.
- Contrast test: extend to every new skin against all 6 biome boards (frog, sprite, duck are highest risk).
- Epic (batch 2): animated head, death reaction and sound hook per skin; plan a separate spec (MEC-011 extension).
- Docs: update CODEMAP and ART-003 when files are added.

## 7. Open questions for the owner

1. Is 12 skins after batch 1 the right first target, or should batch 1 and 2 ship together?
2. Should Epic enter the Mystery pool (and at what odds), or be coins-only at 2000?
3. Keep 300 / 800 / 2000, or add a cheaper tier (for example 150) to give early buyers a purchase within the first few runs?
4. Seasonal skins: limited-time (leave the shop after the event) or permanent after first season? Is the Lunar New Year or Halloween set preferred, and does it ship in v1?
5. Are the Mango-cat and Mango Pit identity skins acceptable as store heroes, and may we add the web-researched animals (otter, koi, sprite) outside the GDD list?
6. Should duplicate refunds scale by rarity (Epic higher) as pools grow?
