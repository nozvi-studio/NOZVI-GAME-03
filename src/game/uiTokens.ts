// P3-0-R1 D2 design tokens (UI-MOCKUPS §3, PaletteD2). Pure: no Phaser.
export const TOKENS = {
  surface: { marshDeep: '#083D42', card: '#FFFCF6', white: '#FFFFFF', stone: '#E3DCD2' },
  text: { primary: '#5A3B3B', soft: '#8A6A6A', slate: '#3F4D5E' },
  green: { face: '#79D391', deep: '#4A9A63', line: '#3E7A52' },
  accent: { orange: '#F4A157', orangeDeep: '#DB8238', butter: '#F8D468', gold: '#FFC845' },
  sky: { energy: '#3CC6DA' },
  snake: { body: '#6F93F5', belly: '#E4ECFF' },
  title: { strokePx: 9, shadowY: 6 },
  screen: { w: 390 },
  // LOAD-R4 / R7 loading screen v2 bar and label (mockup docs/design/mockups/load/loading-screen.html); band = surface.marshDeep.
  loading: { track: '#0A343B', border: '#FFFFFF', shadow: '#073238', fill: ['#FFE45E', '#FFC800', '#F59F00'], gloss: 'rgba(255,255,255,0.45)', stripe: 'rgba(255,255,255,0.16)', label: '#FFFFFF', labelShadow: '#0A3E44' },
  hud: {
    skillOffIcon: '#9DB1C2', skillActiveIcon: '#2E7F93', glow: '#FFE98A', glowAlpha: 0.85,
    ring: '#3CC6DA', slowTint: '#8CC8F0', slowTintAlpha: 0.2, slowBoardAlpha: 0.22,
  },
  // D3-R1/R4 "Juicy" visual language (spec 2026-11-10-ui-d3-juicy-design.md §4). Mock px for shape numbers.
  d3: {
    results: { energyIcon: '#22B8E6', nextIcon: '#F5A400' }, // Results board colours of the bolt and the next-checkpoint flag
    bg: { stops: ['#7FD8FF', '#3FB2F2', '#1F86D8'], centerY: 0.38, rayAlpha: 0.13, dimRays: 0.5, rayDeg: 9,
      rayCenterY: 0.46, rx: 1.2, ry: 0.7, midStop: 0.45 },
    ink: '#145A9C', inkDeep: '#0F4578', board: { frameShadow: '#000000',
      mango: { body: '#FFAB1A', leaf: '#3FC23D', shine: '#FFFFFF', halo: '#FFFFFF' },
      rock: { body: '#9FB0C0', shade: '#7D8FA3', hi: '#FFFFFF' },
      warn: { fill: '#FF5A5A', bang: '#C81E1E' },
      wood: { rail: '#E3AC6D', post: '#CF9150' },
      mud: { fill: '#B8956A', puddle: '#8F6F43' },
      ice: { fill: '#9ED8F2', shine: '#B8E5F7' },
      stone: { top: '#EDEFF4', front: '#A9B0C0', warnFill: '#D3D7E0', warnDash: '#FF9A1F', chevron: '#B35F00' },
      hedge: { fill: '#4FBF7A', glow: '#7CF2D4' },
      lane: { fill: '#FFD45E', coconut: '#7B4A22', coconutHi: '#A8713C' },
      cat: { body: '#9A9A9A', ear: '#6F6F6F' },
      chicken: { body: '#FFFFFF', beak: '#F08A1C' },
      shadow: '#1C1C1C',
      gate: { post: '#8B603D', bar: '#5A3A22', warn: '#D18B2F' },
      spike: { fill: '#707A85', warn: '#D1572F' },
      bomb: { body: '#161616', blast: '#D1352F', digit: '#FFFFFF', warn: '#7A7A7A' },
      shrink: { wall: '#3A1010', hatch: '#8A2020', arrow: '#D1352F' } }, text: '#173B63', white: '#FFFFFF',
    tip: '#48688A', // D3-R18 first-run tip ink
    logo: { mango: '#FFD93B', mangoLine: '#8A4500' },
    tone: {
      primary: { face: ['#8DF06A', '#3FC23D', '#2EA634'], line: '#17661F', lip: '#114F18', text: '#FFFFFF', outlined: true },
      secondary: { face: ['#FFF6D6', '#FFE08A', '#FFE08A'], line: '#A86A10', lip: '#7D4D08', text: '#6B3F05', outlined: false },
      danger: { face: ['#FF8A8A', '#F04B4B', '#F04B4B'], line: '#9C1F3F', lip: '#7A1430', text: '#FFFFFF', outlined: true },
      light: { face: ['#FFFFFF', '#E6F1FA', '#E6F1FA'], line: '#145A9C', lip: '#0F4578', text: '#173B63', outlined: false },
      skillA: { face: ['#B48CFF', '#7A47E6', '#7A47E6'], line: '#3B1F7A', lip: '#2A1459', text: '#FFFFFF', outlined: true },
      skillB: { face: ['#FFC457', '#FF8A1F', '#FF8A1F'], line: '#8A4A12', lip: '#6E390B', text: '#FFFFFF', outlined: true },
      off: { face: ['#E9F1F7', '#C9D6E2', '#C9D6E2'], line: '#6F8499', lip: '#566B80', text: '#3F5266', outlined: false },
      ribbon: { face: ['#FF5A7A', '#FF5A7A', '#FF5A7A'], line: '#9C1F3F', lip: '#0F4578', text: '#FFFFFF', outlined: true },
      track: { face: ['#0F4578', '#0F4578', '#0F4578'], line: '#0B3560', lip: '#0B3560', text: '#FFFFFF', outlined: true },
      mango: { face: ['#FFE36B', '#FFAB1A', '#FFAB1A'], line: '#8A4500', lip: '#8A4500', text: '#FFFFFF', outlined: true },
      energy: { face: ['#8FF0FF', '#22B8E6', '#22B8E6'], line: '#0B5E7A', lip: '#0B5E7A', text: '#FFFFFF', outlined: true },
    },
    shape: { line: 3, lineBig: 4, lip: 4, lipSkill: 6, lipBig: 8, pressedLip: 1, glossTop: 0.55, glossBottom: 0.08, glossFrac: 0.36,
      pressedGloss: 0.5, radiusBig: 28, radiusPanel: 22, iconStroke: 2.6 },
    snake: { body: '#6F7DFF', head: '#7F8CFF', belly: '#CFD6FF', stripe: '#FFFFFF', blush: '#FF8FB1', tongue: '#FF5A7A', eye: '#1C1447' },
    outline: { snake: '#2B2F9E', mango: '#8A4500', rock: '#4A5563', warn: '#C81E1E' },
    outlineStorm: { snake: '#7CF2D4', mango: '#FFF3C4', rock: '#E5EDF5', warn: '#FFD4D4' },
    skinFx: { spark: '#FFE36B', leaf: '#6FBF4A', leafEdge: '#2F7A2A' }, // MEC-011-R22/R23 rare skin particles
    biomes: [
      { bg: ['#7FD8FF', '#3FB2F2', '#1F86D8'], frame: '#1D6B2A', cells: ['#A6E25A', '#93D648'] },
      { bg: ['#8FE8D8', '#3CC4B4', '#1C9A8E'], frame: '#7A6A1C', cells: ['#E3E07A', '#D2D062'] },
      { bg: ['#B9C8FF', '#7F92F0', '#5565D6'], frame: '#2C5D8F', cells: ['#D6F1FF', '#BFE6FA'] },
      { bg: ['#FFD9A0', '#F5A65B', '#DB7A35'], frame: '#6B4A2B', cells: ['#E9D3A6', '#D9BF8A'] },
      { bg: ['#A8E6A0', '#5CC46A', '#2F9E4E'], frame: '#9C4A2A', cells: ['#F6C9A0', '#EDB583'] },
      { bg: ['#6A5ACD', '#41358F', '#241C5C'], frame: '#15103A', cells: ['#4A3F86', '#41377A'] },
    ],
  },
  danger: { text: '#B3261E', line: '#E0A39B' }, // UIFIX-R12/R14 soft red: short-of-energy cost, Quit run
  // Mystic Art Direction in-run Phaser tokens (6 deep-rich biomes, >= 3.9:1 contrast on 6x5x11 matrix).
  d4run: {
    bg: [
      ['#0A4D53', '#083D42'], // Biome 1: Aqua Marsh
      ['#3B1254', '#240938'], // Biome 2: Berry Jelly
      ['#0B3B5B', '#07273E'], // Biome 3: Mint Frost
      ['#6E2E10', '#4A1D08'], // Biome 4: Sunny Pop
      ['#1E1B4B', '#110E33'], // Biome 5: Indigo Plaza
      ['#13092B', '#090418'], // Biome 6: Cosmic Fruit (Storm)
    ],
    cells: [
      ['#0D6F65', '#128177'], // Biome 1: Aqua Marsh checker
      ['#602184', '#702899'], // Biome 2: Berry Jelly checker
      ['#126A8F', '#197BA4'], // Biome 3: Mint Frost checker
      ['#9B4612', '#A14B16'], // Biome 4: Sunny Pop checker
      ['#33308E', '#3C39A3'], // Biome 5: Indigo Plaza checker
      ['#2C185F', '#381F78'], // Biome 6: Cosmic Fruit checker (luminance <= 0.03)
    ],
    frame: ['#2FB59A', '#E23BB6', '#6FE3FF', '#FFB83D', '#8B6BFF', '#C65CFF'],
    hud: {
      surface: '#FFFFFF',
      ink: '#0D3B42',
      border: '#0A3E44',
      lip: '#072C31',
      innerLip: '#B8DCDA',
      mango: '#FFD43B',
      track: '#0A3E44',
      trackBorder: '#FFFFFF',
      labelLight: '#FFFFFF',
      labelStorm: '#FFFFFF',
    },
    // RUN-LOOK-R4 the HUD family (mockup run-look/hud.html); gradients run from top to bottom.
    family: {
      outline: '#0a3a3c', lip: '#052a2e', shine: '#ffffff', sparkle: '#fffbe0',
      rim: ['#8dfff0', '#2fe0cf', '#0d9a92'], gold: ['#fff2a0', '#ffc934', '#e88a10'],
      glass: ['#0a4a4c', '#0b6f69'], disc: ['#12918a', '#085252'], cream: ['#fffdf2', '#ffe2a6'], bars: ['#fffaf0', '#ffdf9e'],
      lit: ['#8ffbe9', '#25c4b8', '#0d8d88'], glow: '#7df6ff', lock: ['#8fe3d2', '#d9fff5'], trail: '#8ffcff',
    },
    // HUD-TOP-R1..R6 merged level/progress bar colours (mockup hud-energy-steer.html Direction A).
    bar: {
      goldInk: '#4A2500', scrim: '#07242A', cyanTint: '#DDFBFF', cyanInk: '#072C31', mintTint: '#DFF7E8', mintInk: '#0B4A2A', warnTint: '#FFE6D9', warnInk: '#7A1E00',
      capChallenge: '#FFC800',
      track: '#0A343B', border: '#FFFFFF', capTint: '#E6F7F5', capMuted: '#2D5D63', capDivider: '#0A3E44',
      fillTop: '#FFE45E', fillMid: '#FFC800', fillBot: '#F59F00',
      challengeBorder: '#FFE45E', challengeOutline: '#7A3E00',
      msgGoldLip: '#C87800', msgGoldBorder: '#FFF6C4', msgCyanLip: '#7ADCF0', msgCyanBorder: '#18E8FF',
    },
    skill: {
      slotA: '#18D2F5',
      slotALip: '#0086AD',
      slotB: '#B062FF',
      slotBLip: '#6D28D9',
      off: '#103F46',
      offLip: '#051D21',
      offIcon: '#9EC2C6',
      tileOffTop: '#103F46',
      tileOffBot: '#0A2E34',
      tileOffBorder: '#2A6770',
      tileOffShadow: '#051D21',
      tileReadyTop: '#2799A8',
      tileReadyBot: '#146675',
      tileReadyBorder: '#18E8FF',
      tileReadyShadow: '#053A4A',
      tileActiveTop: '#1F889B',
      tileActiveBot: '#0F5363',
      tileActiveBorder: '#072C31',
      tileActiveShadow: '#05262B',
      lockedTop: '#082F35',
      lockedBot: '#0C3B42',
      lockedBorder: '#1E5A62',
      lockedIcon: '#83BFC3',
      lockedText: '#BCE8E5',
      costOffBg: '#072429',
      costOffBorder: '#5D9AA1',
      costOffText: '#DDFBFF',
      costReadyBg: '#DDFBFF',
      costReadyBorder: '#0A7EA8',
      costReadyText: '#072C31',
      timerBg: '#072C31',
      timerGold: '#FFE45E',
      iconDimTint: '#B0C4C8',
      byId: {
        slowmo: { face: '#18D2F5', lip: '#0086AD', rim: '#085A78' },
        tailSnip: { face: '#B062FF', lip: '#6D28D9', rim: '#4A148C' },
        shield: { face: '#2E8BFF', lip: '#1455C0', rim: '#0B357A' },
        mangoRain: { face: '#FF9F1C', lip: '#C25E00', rim: '#7A3800' },
      },
    },
    energy: {
      fill: '#00E5FF',
      track: '#0A3E44',
      trackBorder: '#FFFFFF',
      railBg: '#07282D',
      railTopBorder: '#1C666E',
      railBotBorder: '#04191C',
      fillDimTop: '#4ABFD4',
      fillDimBot: '#238FA8',
      fillReadyTop: '#7FF4FF',
      fillReady: '#18E8FF',
      fillReadyBot: '#0EA5D6',
      coreTop: '#0D4B54',
      coreBot: '#072C31',
      coreShadow: '#04191C',
      coreChargedShadow: '#05495C',
      coreBorderZero: '#215E66',
      coreBorderCharged: '#18E8FF',
      coreText: '#DDFBFF',
      coreTextZero: '#B8DCDA',
      boltZero: '#6EC8D4',
    },
    steer: {
      trackBg: '#062025',
      trackBorder: '#1E646C',
      chevron: '#7CE8F5',
      trail: '#18E8FF',
      textShadow: '#052226',
    },
  },
} as const;
export type D3Tone = keyof typeof TOKENS.d3.tone;
export const FONT_UI = 'Nunito, system-ui, sans-serif';
export const FONT_TITLE = '"Lilita One", Nunito, system-ui, sans-serif';
export function toInt(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) throw new Error(`uiTokens: bad colour ${hex}`);
  return parseInt(hex.slice(1), 16);
}
