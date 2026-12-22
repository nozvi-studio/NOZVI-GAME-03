import type { CauseKey, IntroKey, UnlockKey } from '../../core';

export const TEXT = {
  title: 'Mango & Snake', header: 'Mango & Snake', hard: 'hard', score: 'score', best: 'best',
  start: 'Fill the bar with mangoes to level up. Each level brings new obstacles.',
  play: 'Play', resume: 'Resume', playAgain: 'Play again', paused: 'Paused',
  // pinned by P0 design §7.5; not shown by the D2 pause overlay
  pausedText: 'You get a short countdown when you resume.',
  landsSoon: 'Lands soon', groundRising: 'Ground rising', mangoRotting: 'Mango rotting',
  over: 'Game over', won: 'You filled the board!', wonWhy: 'No room left for mangoes.',
} as const;

export const CAUSE_TEXT: Record<CauseKey, string> = {
  wall: 'You hit the edge of the board.', self: 'You bit your own tail.',
  rotten: 'You hit a rock left by a rotten mango.', rock: 'A falling rock got you.',
  fence: 'You ran into a fence.', maze: 'You ran into a hedge.', ground: 'The ground rose in front of you.',
  snipWall: 'You hit your discarded tail.',
  terrain: 'You ran into the terrain.', // MEC-019 provisional
  coconut: 'Hit by a coconut.', // OQ-B6 provisional
  gate: 'Crushed by a gate.', // OQ-B6 provisional
  spike: 'Spiked.', // OQ-B6 provisional
  cat: 'Ran into the cat.', // OQ-B6 provisional
  chicken: 'Ran into the chicken.', // OQ-B6 provisional
  bomb: 'Caught in the blast.', // OQ-B6 provisional
  shrink: 'You hit the closed edge.', // MEC-018 §8
};
export const UNLOCK_NAMES: Record<IntroKey, string> = { rock: 'rocks', rottenRock: 'rotten rocks', fence: 'fences', terrain: 'rising ground', maze: 'hedge mazes', mud: 'mud', ice: 'ice',
  coconut: 'rolling coconuts', // OQ-B6 provisional
  spike: 'spikes', // OQ-B6 provisional
  gate: 'gates', // OQ-B6 provisional
  npc: 'cats and chickens', // OQ-B6 provisional
  bird: 'mango-thief birds', // OQ-B6 provisional
  bomb: 'timed bombs', // OQ-B6 provisional
  shrink: 'the shrinking board', // MEC-018 §8
};
export const INCOMING: Record<UnlockKey, string> = { fence: 'Fence incoming', maze: 'Maze incoming', terrain: 'The ground is shaking' };

// P3a-R10 provisional death lines (owner string batch OQ-D1); one or more per cause, <= 40 chars. The fence line is the DeathD2 mockup copy.
export const DEATH_LINES: Record<CauseKey, readonly string[]> = {
  wall: ['Nice try. The edge won.', 'That wall was always there.'],
  self: ['You ate your own tail. Rude.', 'Tail first, regret second.'],
  rotten: ['That mango fought back.', 'Rotten luck. Literally.'],
  rock: ['A rock dropped in. Uninvited.', 'Rock, meet head.'],
  fence: ['Face-first into a fence.', 'Fences: 1. You: 0.'],
  maze: ['Lost in the hedge.', 'The hedge keeps its secrets.'],
  ground: ['The ground had other plans.', 'Hills happen. Watch your step.'],
  snipWall: ['You cut it. You hit it.', 'Your own snip bit back.'],
  terrain: ['The map does not move. You did.', 'That wall was on the map.'], // MEC-019 provisional
  coconut: ['Bonked by a coconut.', 'Coconut incoming. Too late.'],
  gate: ['The gate said no.', 'Closed just in time. Not yours.'],
  spike: ['Spikes: pointy and rude.', 'Ouch. Spikes up.'],
  cat: ['The cat is not impressed.', 'Cat 1, snake 0.'],
  chicken: ['Cluck. You lost.', 'The chicken stood its ground.'],
  bomb: ['Boom. You stood in the cross.', 'Did not dodge the blast.'],
  shrink: ['The edge closed in on you.', 'Squeezed by the shrinking board.'],
};
// P1 keyed strings: MEC-003/006/007/008 §8 plus cause.* (MEC-003-R20 quit, clear).
export const TEXT_TABLE: Readonly<Record<string, string>> = {
  'banner.levelUp': 'Level {n}', 'banner.terrain': 'Map: {name}', // MEC-019 provisional
  'banner.freshStart': 'Fresh start!',
  'banner.biome.1': 'Aqua Marsh', 'banner.biome.2': 'Berry Jelly', 'banner.biome.3': 'Mint Frost',
  'banner.biome.4': 'Sunny Pop', 'banner.biome.5': 'Indigo Plaza', 'banner.biome.6': 'Cosmic Fruit',
  'banner.new.rock': 'Rocks unlocked', 'banner.new.rottenRock': 'Rotten mangoes turn to rock!',
  'banner.new.fence': 'Fences unlocked', 'banner.new.terrain': 'Rising ground unlocked', 'banner.new.maze': 'Hedge mazes unlocked',
  'banner.new.mud': 'Mud! You slow down while your head is in it.',
  'death.context.mud': 'You were slowed by mud.',
  'banner.new.ice': "Ice! You slide straight until you're off it.",
  'death.context.ice': 'You were sliding on ice.',
  'skill.slowmo.name': 'Slow-mo', 'skill.tailSnip.name': 'Tail Snip', 'skill.shield.name': 'Shield', 'skill.mangoRain.name': 'Mango Rain',
  'skill.reject.energy': 'Need {cost} energy', 'skill.reject.active': 'Already on!',
  'skill.reject.noTarget': 'Too short to snip',
  'tip.orb.first': 'Energy orb! Fuel for skills',
  'death.snipWall': CAUSE_TEXT.snipWall,
  'death.title': 'GAME OVER',
  'banner.new.coconut': 'Rolling coconuts! Watch the lanes', // OQ-B6 provisional
  'banner.new.gate': 'Gates open and close', // OQ-B6 provisional
  'banner.new.spike': 'Spikes pop up on the beat', // OQ-B6 provisional
  'banner.new.npc': 'Cats and chickens on patrol', // OQ-B6 provisional
  'banner.new.bird': 'A bird wants your mango!', // OQ-B6 provisional
  'banner.new.bomb': 'Bombs! Stay out of the cross', // OQ-B6 provisional
  'banner.new.shrink': 'The board shrinks! The edge closes for a while.', // MEC-018 §8
  'death.coconut': CAUSE_TEXT.coconut, 'death.gate': CAUSE_TEXT.gate, 'death.spike': CAUSE_TEXT.spike, // OQ-B6 provisional
  'death.cat': CAUSE_TEXT.cat, 'death.chicken': CAUSE_TEXT.chicken, 'death.bomb': CAUSE_TEXT.bomb, // OQ-B6 provisional
  'death.shrink': CAUSE_TEXT.shrink, // MEC-018 §8
  'banner.challenge.5': 'Challenge: Rock rain!', 'banner.challenge.10': 'Challenge: Fence field!', // OQ-C2 provisional
  'banner.challenge.15': 'Challenge: Thin ice!', 'banner.challenge.20': 'Challenge: Avalanche!',
  'banner.challenge.25': 'Challenge: Pet chaos!', 'banner.challenge.30': 'Challenge: Final storm!',
  'hud.challenge': '★', // OQ-C2 provisional
  'toast.mangoStolen': 'The bird took your mango!', // OQ-B6 provisional
  'loadout.title': 'Pick 2 skills', 'loadout.go': 'Go!', 'loadout.back': 'Back',
  'loadout.emptySlot': '-', 'loadout.slot1': 'Slot 1', 'loadout.slot2': 'Slot 2', 'loadout.locked': 'Reach L{level}',
  'tip.skillUnlocked.next': '{skill} unlocked! Pick it before your next run',
  'tip.slotUnlocked': 'Second skill slot unlocked!',
  'home.playCheckpoint': 'Play from checkpoint L{level}', 'home.playL1': 'Play from L1', 'home.play': 'Play',
  'home.carry': 'Start energy: {e}',
  'home.exportLog': 'Export log', 'home.exportDone': 'Log copied',
  'banner.checkpoint': 'Next run starts at L{level}!',
  'tip.checkpoint': 'Checkpoints are permanent. Your saved energy comes with you.',
  'hud.wait.touch': 'Swipe to steer!', 'hud.wait.keys': 'Press an arrow to go!', // UIFIX-R3 provisional
  'hud.nextCheckpoint': 'Next checkpoint at L{level}', 'hud.nextCheckpointClear': 'Next checkpoint: clear L{level}',
  'hud.ramp': 'Warming up {n}', 'hud.chipShort': 'L{level}',
  'results.best': 'Best {best}', 'results.newBest': 'New best!', 'results.carryLabel': 'Energy saved',
  'results.won': 'You cleared every level!', 'pause.quit': 'Quit run',
  'playAgain': TEXT.playAgain, 'resume': TEXT.resume, 'paused': TEXT.paused,
  'skill.ready': 'Ready', 'loadout.picked': 'Slot {n}',
  ...Object.fromEntries(Object.entries(CAUSE_TEXT).map(([k, v]) => [`cause.${k}`, v])),
  'cause.quit': 'Quit', 'cause.clear': 'You cleared level 30!',
  'loadout.titleOne': 'Pick a skill', 'loadout.unlocksAt': 'Unlocks at L{level}',
  'skill.slowmo.desc': 'Slower snake {s} s · timers keep real time',
  'skill.tailSnip.desc': 'Cut back half · rock wall for {s} s',
  'skill.shield.desc': 'Breaks the next obstacle you hit · lasts {s} s', // provisional
  'skill.mangoRain.desc': '{min} to {max} extra mangoes over {s} s', // provisional
  'home.best': 'Best {n}', 'home.playBig': 'PLAY', 'home.loadoutOne': 'Pick 1 skill', 'home.loadoutTwo': 'Pick 2 skills', // D3-R11 provisional
  'home.startAt': 'Start at L{level}', 'home.startL1': 'Start from L1', 'home.startEnergy': 'Start energy {e}',
  'home.bubble.ready': 'Ready for L{level}!', 'home.bubble.first': "Let's eat!",
  'home.status.next': 'Next checkpoint at L{level}', 'home.status.nextClear': 'Next checkpoint: clear L{level}',
  'home.status.startsAt': 'Starts at L{level}',
  'home.settings': 'Settings',
  'settings.title': 'Settings', 'settings.on': 'On', 'settings.off': 'Off',
  'settings.music': 'Music', 'settings.sfx': 'Sound effects', 'settings.percent': '{n}%',
  'settings.sound': 'Sound', 'settings.sound.sub': 'Music and effects',
  'settings.haptics': 'Haptics', 'settings.haptics.sub': 'Buzz when you eat or crash',
  // I18N-R9 Keep D-pad together when the Settings label wraps.
  'settings.dpad': 'On-screen D‑pad', 'settings.dpad.sub': 'Show arrows between the skill buttons',
  'settings.motion': 'Reduced motion', 'settings.motion.sub': 'No shaking, softer flashes',
  'settings.hints': 'Show Hints', 'settings.hints.sub': 'Show the finger guide at the start of a run',
  'settings.group.audio': 'AUDIO', 'settings.group.general': 'GENERAL', 'settings.group.gameplay': 'GAMEPLAY', 'settings.group.about': 'ABOUT',
  'settings.version': 'Version {v}', 'settings.contact': 'Contact Us', 'settings.privacy': 'Privacy Policy', 'settings.terms': 'Terms of Service',
  'settings.autosave': 'Changes save automatically',
  'results.scoreLabel': 'SCORE', 'results.levelLabel': 'LEVEL', 'results.eatenLabel': 'EATEN', 'results.biomeLabel': 'BIOME',
  'results.biomeOf': '{b}/{n}', 'results.nextCp': 'L{level}', 'results.nextCpClear': 'Clear L{level}', 'results.gameOver': 'GAME OVER',
  'results.youWin': 'YOU WIN!', // provisional
  'results.firstRunTip': 'Fill the bar with mangoes to level up. Each level brings new obstacles.',
  'results.nextRunAt': 'Next run starts at L{level}!', 'results.home': 'Home',
  'results.d4.victory': 'VICTORY!', 'results.d4.newBest': 'NEW BEST!', 'results.d4.gameOver': 'GAME OVER',
  'results.d4.newRecord': 'New record!', 'results.skills': 'Skills',
  // RES-V5-R3/R4 Results v0.5 card tiles and checkpoint progress.
  'results.mangoesLabel': 'MANGOES', 'results.cpNext': 'Next checkpoint', 'results.cpUnlocked': 'Checkpoint unlocked! L{level}',
  'results.allClear': 'All {n} levels cleared!', 'results.cpProgress': 'L{level} / L{next}',
  'countdown.go': 'GO!', 'death.tapContinue': 'Tap to continue',
  'death.again': 'Play again', 'death.continue': 'Continue', 'death.results': 'Result', // GAMEOVER-R3..R5
  'logo.mango': 'MANGO', 'logo.snake': 'SNAKE', 'home.prev': '◀', 'home.next': '▶',
  'boot.loading': 'Loading… {n}%',
  // P3b-2 HUD and overlay strings (provisional, owner-question batch)
  'hud.levelTitle': 'Level {n}', 'hud.quotaMax': 'Max',
  'pause.subtitle': 'Level {n} · {biome}', 'pause.settings': 'Settings',
  'countdown.checkpoint': 'Starting at L{level}', 'countdown.ramp': 'Speed ramps up over {n} mangoes',
  'banner.shrinks': 'Your snake shrinks to {n} segments', 'banner.biomeLabel': 'BIOME {n}',
  'banner.checkpointSaved': 'Checkpoint saved', 'banner.skillNew': 'New skill: {skill}',
  'banner.biomeTagline.1': 'Rocks drop from the trees.', 'banner.biomeTagline.2': 'Fences and mud. Mind the rows.',
  'banner.biomeTagline.3': 'Ice is slippery. Plan your turns.', 'banner.biomeTagline.4': 'Coconuts roll and spikes pop.',
  'banner.biomeTagline.5': 'Cats, chickens and bombs!', 'banner.biomeTagline.6': 'Everything at once. Good luck!',
  'characters.title': 'CHARACTERS', 'characters.equipped': 'Equipped', 'characters.owned': 'Owned', 'characters.equip': 'EQUIP', // MEC-011 provisional
  'characters.buy': 'BUY {n}', 'characters.need': 'Need {n} more', 'characters.soon': 'Soon', 'characters.count': '{owned}/{total}', 'characters.unknown': '???', // MEC-011 provisional + META3-R9 / R11
  'characters.newSkin': 'NEW SKIN!', // META3-R40 skin unlock banner
  'characters.prev': 'Previous character', 'characters.next': 'Next character', // META3-R29 provisional
  'characters.shelf': 'TAP TO PREVIEW · {n}/{total} OWNED', 'characters.debugCoins': '+{n}', 'characters.debugUnlock': 'Unlock all', 'home.characters': 'Characters', // MEC-011 provisional
  'home.marble': 'Marble machine', 'marble.title': 'Marble machine', 'marble.push': 'PUSH', // MEC-010 provisional
  'marble.noMarbles': 'No marbles - play a run', 'marble.odds.title': 'Odds', 'marble.odds.close': 'Close', // MEC-010 provisional
  'marble.odds.coins': '{n} coins', 'marble.odds.mystery': 'Mystery skin', // MEC-010 provisional
  'marble.odds.rarity': 'Mystery skin rarity: Common {common}% · Rare {rare}%', // MEC-010 provisional
  'marble.odds.pity': 'A skin is guaranteed within {n} marbles.', // MEC-010 provisional
  'marble.result.coins': '+{n} coins', 'marble.result.skin': 'New skin: {name}', 'marble.result.duplicate': 'Duplicate skin: +{n} coins', // MEC-010 provisional
  'marble.reveal.title': 'Mystery capsule', 'marble.reveal.equip': 'Equip', // MEC-010 provisional
  'marble.reveal.owned': 'OWNED', 'marble.reveal.continue': 'Tap anywhere to continue', 'marble.reveal.equipped': 'Equipped', 'marble.reveal.plus': '+{n}', // MEC-010 provisional
  'marble.reveal.allOwned': 'Every {rarity} skin collected', // MEC-010 provisional
  'skin.snake.name': 'Snake', 'skin.snake.perk': 'The classic. Eyes follow the food.', // MEC-011 provisional
  'skin.ginger.name': 'Ginger Cat', 'skin.ginger.perk': 'Orange cat energy. One brain cell.', // MEC-011 provisional
  'skin.pup.name': 'Pup', 'skin.pup.perk': 'Good boy. Will chase every mango.', // MEC-011 provisional
  'skin.tuxedo.name': 'Tuxedo Cat', 'skin.tuxedo.perk': 'Dressed for dinner. Dinner is mango.', // MEC-011 provisional
  'skin.capy.name': 'Capybara', 'skin.capy.perk': 'Sparkle bite · Leaf trail', // MEC-011 provisional
  'skin.duck.name': 'Duck', 'skin.duck.perk': 'Waddles in. Eats everything.', // SKA-W1-R4 provisional
  'skin.frog.name': 'Frog', 'skin.frog.perk': 'Tongue on standby. Mangoes beware.', // SKA-W1-R4 provisional
  'skin.panda.name': 'Panda', 'skin.panda.perk': 'Black, white and always snacking.', // SKA-W1-R4 provisional
  'skin.fox.name': 'Fox', 'skin.fox.perk': 'Quick, clever, mango-minded.', // SKA-W1-R4 provisional
  'skin.pig.name': 'Pig', 'skin.pig.perk': 'Snout first into every snack.', // SKA-W1-R4 provisional
  'skin.hamster.name': 'Hamster', 'skin.hamster.perk': 'Sparkle bite · Crumb trail', // SKA-W1-R4 provisional
  'skin.mangocat.name': 'Mango-cat', 'skin.mangocat.perk': 'Mango sparkle · Leaf trail', // SKA-W1-R4 provisional
  'skin.axolotl.name': 'Axolotl', 'skin.axolotl.perk': 'Sparkle bite · Bubble trail', // SKA-W1-R4 provisional
  'skin.otter.name': 'Otter', 'skin.otter.perk': 'Sparkle bite · Water-drop trail', // SKA-W1-R4 provisional
  'skin.envcat.name': 'Red Envelope Cat', 'skin.envcat.perk': 'Coin sparkle · Coin trail', // SKA-W1-R4 provisional
  'rarity.default': 'Default', 'rarity.common': 'Common', 'rarity.rare': '★ Rare', // MEC-011 provisional
  'skill.pill.timed': '{skill} · {s} s left', 'skill.pill.wall': '{skill} · rock wall for {s} s',
  // HUD-TOP-R8 provisional: short top-bar messages (<= 20 chars worst case).
  'bar.levelUp': 'Level {n}!', 'bar.shrinks': 'Shrunk to {n}', 'bar.checkpoint': 'Next run: L{level}',
  'bar.challenge.5': 'Rock rain!', 'bar.challenge.10': 'Fence field!', 'bar.challenge.15': 'Thin ice!',
  'bar.challenge.20': 'Avalanche!', 'bar.challenge.25': 'Pet chaos!', 'bar.challenge.30': 'Final storm!',
  'bar.incoming.fence': 'Fence incoming', 'bar.incoming.maze': 'Maze incoming', 'bar.incoming.terrain': 'Ground shaking!',
  'bar.tip.orb': 'Orb = skill fuel!', 'bar.tip.doubleTap': 'Double-tap = skill', 'bar.tip.slotNew': '2nd skill slot!',
  'bar.tip.stolen': 'Bird stole a mango!', 'bar.tip.skillNext': 'New skill next run', 'bar.tip.checkpoint': 'Energy carries over',
  'bar.skillNew': '{skill} unlocked!', 'bar.terrain': 'Map: {name}',
  'bar.reject.energy': 'Need {cost} energy', 'bar.reject.active': 'Already on!', 'bar.reject.noTarget': 'Too short to snip',
  'bar.new.rock': 'Rocks incoming', 'bar.new.rottenRock': 'Rotten = rock!', 'bar.new.fence': 'Fences ahead',
  'bar.new.terrain': 'Rising ground', 'bar.new.maze': 'Hedge mazes', 'bar.new.mud': 'Mud slows you',
  'bar.new.ice': 'Ice slides you', 'bar.new.coconut': 'Coconuts roll!', 'bar.new.gate': 'Gates open/close',
  'bar.new.spike': 'Spikes pop up!', 'bar.new.npc': 'Pets on patrol', 'bar.new.bird': 'Bird wants mango!',
  'bar.new.bomb': 'Bombs! Avoid +', 'bar.new.shrink': 'Board shrinks!',
};

// I18N-R1 English is the source catalogue, including the legacy text API.
export const en: Record<string, string> = {
  ...TEXT_TABLE,
  ...Object.fromEntries(Object.entries(TEXT).map(([key, value]) => [`text.${key}`, value])),
  ...Object.fromEntries(Object.entries(UNLOCK_NAMES).map(([key, value]) => [`unlock.${key}`, value])),
  ...Object.fromEntries(Object.entries(INCOMING).map(([key, value]) => [`incoming.${key}`, value])),
  ...Object.fromEntries(Object.entries(DEATH_LINES).flatMap(([cause, lines]) =>
    lines.map((value, index) => [`deathLine.${cause}.${index}`, value]))),
  'settings.language': 'Language', 'settings.language.afterRun': 'Applies after this run',
  'legacy.level': 'Level {level}', 'legacy.maxLevel': 'Max level',
  'legacy.progress': '{progress}/{need} mangoes',
  'legacy.levelBanner': '{level}: {detail}', 'legacy.unlocked': '{name} unlocked',
  'legacy.faster': 'a bit faster',
  'legacy.deathMessage': '{cause} Score {score}, level {level}.',
  'legacy.newBest': 'New best score!', 'legacy.best': 'Best score {best}',
  // I18N-R2 Complete UI messages keep their original English and accept values as params.
  'hud.levelAbbr': 'LV', 'hud.scoreThousands': '{n}k', 'hud.skillSeconds': '{n}s',
  'hud.levelChallenge': 'Level {n} ★',
  'skill.loadoutTitle': 'LOADOUT',
  'results.carryValue': 'Energy saved: {n}',
  'results.headlineContext': '{cause} {context}',
  'a11y.loadoutSlotSkill': 'Slot {n}: {skill}',
  // These accessible hero labels previously displayed the skin ids verbatim.
  'a11y.hero.snake': 'snake', 'a11y.hero.ginger': 'ginger', 'a11y.hero.pup': 'pup',
  'a11y.hero.tuxedo': 'tuxedo', 'a11y.hero.capy': 'capy',
  'a11y.hero.duck': 'duck',
  'a11y.hero.frog': 'frog',
  'a11y.hero.panda': 'panda',
  'a11y.hero.fox': 'fox',
  'a11y.hero.pig': 'pig',
  'a11y.hero.hamster': 'hamster',
  'a11y.hero.mangocat': 'mango-cat',
  'a11y.hero.axolotl': 'axolotl',
  'a11y.hero.otter': 'otter',
  'a11y.hero.envcat': 'red envelope cat',
  'biome.terrain.b1': 'Twin Stones', 'biome.terrain.b2': 'Field Corner',
  'biome.terrain.b3': 'Ice Channel', 'biome.terrain.b4': 'Avalanche Steps',
  'biome.terrain.b5': 'Backyard Pens', 'biome.terrain.b6': 'Final Garden',
  // F4 marble merge: preserve English copy while translations are pending.
  "home.marbleAria": "Marble machine, {n} marbles",
  "home.marbleAria.one": "Marble machine, 1 marble",
  "nav.shop": "Shop",
  "nav.skin": "Skins",
  "nav.skill": "Skills",
  "nav.settings": "Settings",
  "nav.home": "Home",
  "nav.shopLocked": "Play 1 run to unlock",
  "nav.shopAria": "Shop, {n} marbles",
  "nav.shopAria.one": "Shop, 1 marble",
  "nav.marblesAria": "{n} marbles",
  "nav.marblesAria.one": "1 marble",
  "loadout.equip": "EQUIP",
  "loadout.inUse": "IN USE",
  "results.marbles": "+{n} marbles",
  "results.marbles.one": "+1 marble",
  "results.marbleBtn": "Marble machine \u00b7 {n}",
  "marble.reveal.tapHint": "Tap the egg!",
  "marble.debug.title": "Debug",
  "marble.debug.open": "Open debug sheet",
  "marble.debug.addMarbles": "Add debug marbles",
  "marble.debug.forceNext": "Force next shot",
  "marble.debug.pocket": "Pocket {n}",
  "marble.debug.skin": "Mystery: new skin",
  "marble.debug.duplicate": "Mystery: duplicate",
  "marble.debug.roll": "Roll x{n}",
  "marble.debug.column.pocket": "Pocket",
  "marble.debug.column.expected": "Expected",
  "marble.debug.column.observed": "Observed",
  "marble.debug.mystery": "Mystery: {skin} skin / {duplicate} duplicate (common {common}, rare {rare})",
  "marble.debug.pity": "Pity fired: {n}",
  "marble.debug.resetSkins": "Reset skins",
  "marble.debug.clearPity": "Clear pity",
  "marble.debug.save": "Save",
  "results.marblesLabel": "MARBLES",
  "results.nextLabel": "NEXT",
  "results.machine": "Machine",
  "results.toast.checkpoint": "Checkpoint unlocked: L{level}",
};
