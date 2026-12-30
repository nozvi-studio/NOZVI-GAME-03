// Economy v2 simulation (ECO-R1..R16): how many days a player needs for the skins. Research model, not game code.
// Run: node tools/economy/simulate.mjs [players per row, default 1200]
// It repeats the agreed rules by itself; once src/meta has them, this script should call that code instead.
// Not modelled: "?" shards (they start when everything is owned) and which skin a player likes.
const PLAYERS = Number(process.argv[2] ?? 1200);
const RULES = {
  mangoesPerMarble: 2, welcomeMarbles: 15, welcomePity: 25, pityLimit: 40,
  mysteryChance: 0.05, coins25Chance: 0.35, // the other 60 % pay 10 coins
  eggWeights: [60, 30, 10], // green, purple, gold
  need: [1, 80, 200], pack: 10, commonPrice: 800, packPrice: [0, 600, 1200], greenCoins: 160,
  giftMarbles: 3, giftCoins: 30, giftDays: 7,
};
// Assumed players, no measurement behind them: mean mangoes per run, runs on a day played, chance to play on a day.
const PEOPLE = [['light', 15, 1, 4 / 7], ['weak', 15, 4, 1], ['average', 34, 6, 1], ['strong', 73, 8, 1]];
const MAX_DAYS = 1500;

function random(seed) { // mulberry32
  let a = seed;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/** Mangoes of one run: gamma distribution, shape 3. */
const mangoes = (r, mean) => Math.max(1, Math.round(-(Math.log(1 - r()) + Math.log(1 - r()) + Math.log(1 - r())) * mean / 3));
const quantile = (list, q) => [...list].sort((x, y) => x - y)[Math.floor(list.length * q)];

function play([, mean, runsPerDay, dayChance], counts, seed) {
  const roll = random(1000003 * seed), life = random(77 + seed * 9176);
  const skins = counts.map(n => Array(n).fill(0));
  const weights = RULES.eggWeights.map((w, tier) => counts[tier] ? w : 0); // ECO-R4
  const weightSum = weights.reduce((a, b) => a + b, 0), total = counts.reduce((a, b) => a + b, 0);
  let coins = 0, marbles = RULES.welcomeMarbles, pity = RULES.welcomePity, carry = 0, gift = 0;
  let day = 0, run = 0, owned = 0, lastNew = 0, longestWait = 0;
  const at = {};
  const open = tier => skins[tier].flatMap((n, i) => n < RULES.need[tier] ? [i] : []);

  const note = () => {
    const have = counts.map((n, tier) => n - open(tier).length), sum = have[0] + have[1] + have[2];
    if (sum > owned) { if (!at.firstEpic) longestWait = Math.max(longestWait, run - lastNew); owned = sum; lastNew = run; }
    if (sum) at.firstRun ??= run;
    if (have[0] === counts[0]) at.commons ??= day;
    if (have[1]) at.firstRare ??= day;
    if (have[1] === counts[1]) at.rares ??= day;
    if (have[2]) at.firstEpic ??= day;
    if (sum === total) at.all ??= day;
  };
  const addPack = tier => { // ECO-R9: the skin with the most shards
    const list = open(tier);
    skins[tier][list.reduce((a, b) => skins[tier][b] > skins[tier][a] ? b : a)] += RULES.pack;
    note();
  };
  const openEgg = (colour, weekly) => { // ECO-R5, R16
    if (colour === 0 && open(0).length) { const list = open(0); skins[0][list[Math.floor(roll() * list.length)]] = 1; note(); return; }
    if (colour === 0 && !weekly) { coins += RULES.greenCoins; return; }
    const tier = colour < 2 && open(1).length ? 1 : open(2).length ? 2 : open(1).length ? 1 : null;
    if (tier !== null) addPack(tier);
  };
  const colourOf = x => x < weights[0] ? 0 : x < weights[0] + weights[1] ? 1 : 2;
  const spend = left => {
    while (marbles >= 1) {
      marbles--;
      const x = roll();
      if (pity >= RULES.pityLimit - 1 || x < RULES.mysteryChance) { pity = 0; openEgg(owned === 0 ? 0 : colourOf(roll() * weightSum), false); } // ECO-R3
      else { pity++; coins += x < RULES.mysteryChance + RULES.coins25Chance ? 25 : 10; }
    }
    for (;;) { // the cheapest thing first: Commons, then one pack of each kind a day (ECO-R11, R12)
      if (open(0).length) { if (coins < RULES.commonPrice) return; coins -= RULES.commonPrice; skins[0][open(0)[0]] = 1; note(); continue; }
      const tier = open(1).length ? 1 : open(2).length ? 2 : 0;
      if (!tier || left[tier] < 1 || coins < RULES.packPrice[tier]) return;
      coins -= RULES.packPrice[tier]; left[tier]--; addPack(tier);
    }
  };

  while (!at.all && day < MAX_DAYS) {
    day++;
    if (life() >= dayChance) continue;
    const left = [0, 1, 1];
    for (let i = 0; i < runsPerDay; i++) {
      run++;
      carry += mangoes(life, mean);
      marbles += Math.floor(carry / RULES.mangoesPerMarble); carry %= RULES.mangoesPerMarble;
      if (i === 0) { // ECO-R14: with the first finished run of the day
        gift = gift % RULES.giftDays + 1;
        if (gift === RULES.giftDays) openEgg(0, true); else { marbles += RULES.giftMarbles; coins += RULES.giftCoins; }
      }
      spend(left);
    }
  }
  return { ...at, longestWait, coins };
}

for (const [title, counts] of [['No Epic yet: 8 Common, 6 Rare', [8, 6, 0]], ['With 3 Epics: 8 Common, 6 Rare, 3 Epic', [8, 6, 3]]]) {
  console.log(`\n${title} (median of ${PLAYERS} players; d = day)`);
  for (const person of PEOPLE) {
    const rows = Array.from({ length: PLAYERS }, (_, i) => play(person, counts, i + 1));
    const m = (key, q = 0.5) => quantile(rows.map(r => r[key] ?? MAX_DAYS), q);
    console.log(`  ${person[0].padEnd(8)} first skin run ${m('firstRun')} (p90 ${m('firstRun', 0.9)}) | Commons d${m('commons')} | first Rare d${m('firstRare')} | Rares d${m('rares')}`
      + `${counts[2] ? ` | first Epic d${m('firstEpic')}` : ''} | all d${m('all')} (${m('all', 0.1)}-${m('all', 0.9)}) | longest wait ${m('longestWait')} runs | coins left ${m('coins')}`);
  }
}
