// MM-R40 / MM-R41 the Mystery result of a landed shot as a modal over the screen; the coins of a duplicate wait for it.
import { isSkinId, setActiveSkin } from '../../art/skins';
import { duplicateShowcase } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import { openReveal, type RevealCard, type RevealHandle } from '../screens/skinReveal';
import type { coinPill } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { skinOf, type Mascot } from './mascot';
import type { MarbleCfg } from './marbleDom';
import type { OkShot } from './shotPlayer';

export interface MysteryReveal {
  readonly isOpen: boolean;
  /** `resultText` is written to the status region when the reveal closes, so a screen reader does not spoil it. */
  open(shot: OkShot, resultText: string): void;
  snapOpen(): void;
  dispose(): void;
}

export interface MysteryRevealOpts {
  bridge: UiBridge;
  cfg: MarbleCfg;
  clock: MotionClock;
  screen: HTMLElement;
  /** Inert while the reveal is up. */
  behind: readonly HTMLElement[];
  pockets: readonly HTMLElement[];
  coins: ReturnType<typeof coinPill>;
  mascot: Mascot;
  reduced(): boolean;
  onClosed(resultText: string, srOnly: boolean): void;
}

type CoinHooks = Pick<Parameters<typeof openReveal>[0], 'origin' | 'coinTarget' | 'hudBottom' | 'onCoins'>;

const shownCount = (pill: HTMLElement, fallback: number): number => Number(pill.querySelector('.d4-num')?.textContent ?? fallback);

// Where the reveal starts and ends on the screen, and the coin counter it fills.
function screenHooks({ screen, pockets, coins, clock, bridge }: MysteryRevealOpts, shot: OkShot, card: RevealCard): CoinHooks {
  const { session } = bridge;
  // MM-R64 the counter holds its old value until the coins land (MM-R41 / MM-R43)
  const held = shownCount(coins.el, session.marbleModel().coins);
  // the UI host scales the stage: on-screen px -> layout px
  const scale = (): number => (screen.offsetWidth > 0 ? screen.getBoundingClientRect().width / screen.offsetWidth : 1);
  // a point in screen pixels (the reveal covers the screen); null without layout
  const centre = (n: HTMLElement): { x: number; y: number } | null => {
    const r = n.getBoundingClientRect(), b = screen.getBoundingClientRect(), k = scale();
    return r.width > 0 ? { x: (r.left - b.left + r.width / 2) / k, y: (r.top - b.top + r.height / 2) / k } : null;
  };
  return {
    origin: () => { const p = pockets[shot.slot]; return p ? centre(p) : null; }, // MM-R62
    coinTarget: () => centre(coins.el), // MM-R64
    hudBottom: () => {
      const r = coins.el.getBoundingClientRect(), b = screen.getBoundingClientRect();
      return r.height > 0 ? (r.bottom - b.top) / scale() : null;
    },
    // MM-R64 per landing the counter ticks up and pulses; the final value snaps.
    onCoins: (fraction, snap) => {
      // the count-up starts from what the counter shows now, never from the previous target
      const shownNow = shownCount(coins.el, held);
      const now = session.marbleModel().coins;
      const base = card.kind === 'duplicate' ? held : now;
      const target = snap ? now : Math.min(now, base + Math.round((card.kind === 'duplicate' ? card.amount : 0) * fraction));
      if (snap) {
        coins.snap(target);
        return;
      }
      coins.snap(shownNow);
      coins.set(target, clock);
      coins.el.classList.remove('is-pulse');
      void coins.el.offsetWidth; // restarts the pulse animation
      coins.el.classList.add('is-pulse');
    },
  };
}

function cardFor(shot: OkShot, balance: NonNullable<UiBridge['balance']>): RevealCard | null {
  const r = shot.reward;
  if (r.kind === 'coins') return null;
  const shown = r.kind === 'skin' ? r.skinId : duplicateShowcase(shot.state.ownedSkins, r.rarity, balance.skins, shot.seed);
  const skinId = shown && isSkinId(shown) ? shown : null;
  return r.kind === 'skin' && skinId ? { kind: 'skin', skinId, rarity: r.rarity }
    : { kind: 'duplicate', skinId, rarity: r.rarity, amount: r.kind === 'duplicate' ? r.amount : 0 };
}

export function createMysteryReveal(o: MysteryRevealOpts): MysteryReveal {
  const { bridge, cfg, clock, screen, behind, coins, mascot } = o;
  const { session, synth, t } = bridge;
  const balance = bridge.balance!;
  let handle: RevealHandle | null = null;
  const closed = (card: RevealCard, resultText: string): void => {
    bridge.metaHero?.setContext?.('menu');
    handle = null;
    for (const node of behind) node.inert = false;
    screen.classList.remove('is-revealing');
    coins.el.classList.remove('is-pulse');
    // the coin flight replaced the pocket burst; the counter still ends at the paid total (MM-R41)
    if (card.kind === 'duplicate') coins.set(session.marbleModel().coins, clock);
    // the coin flight and +N already tell a duplicate: keep the line for screen readers only
    o.onClosed(resultText, card.kind === 'duplicate');
  };
  const equip = (card: RevealCard): void => {
    if (card.kind !== 'skin' || !session.equipSkin(card.skinId)) return;
    setActiveSkin(card.skinId);
    mascot.setPortrait(card.skinId); // META3-R48 the live slot follows on close (the reveal holds it until then)
    synth.play('uiTap');
  };
  const open = (shot: OkShot, resultText: string): void => {
    const card = cardFor(shot, balance);
    if (!card) return;
    for (const node of behind) node.inert = true;
    screen.classList.add('is-revealing'); // MM-R62 the coin counter stays readable above the reveal scrim
    const hooks = screenHooks(o, shot, card);
    bridge.metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14 poke and denied ignored; no rig swap mid-reveal
    handle = openReveal({
      host: screen, card, reduced: o.reduced(), clock, t, splitMs: cfg.revealSplitMs, haloSpinMs: cfg.haloSpinMs,
      eggTapShakeMs: cfg.eggTapShakeMs, boomMs: cfg.boomMs, eggIdleBobMs: cfg.eggIdleBobMs, eggTaps: cfg.eggTaps,
      fx: cfg, tune: balance.ui.skinReveal, ...hooks,
      onCue: cue => synth.play(cue),
      onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? card.rarity : id), // META3-R46 / R52, SKV-R4 one sting per tier
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => mascot.bind(skinOf(session.marbleModel().equipped)) }, // META3-R48
      onPop: () => { if (card.kind !== 'skin') synth.play('marbleWin'); }, // META3-R52 a new skin's sting is the reveal's skinGet
      onEquip: () => equip(card),
      onClose: () => closed(card, resultText),
    });
  };
  return {
    get isOpen() { return handle !== null; },
    open,
    snapOpen: () => handle?.snapOpen(),
    dispose: () => {
      handle?.dispose();
      handle = null;
      for (const node of behind) node.inert = false;
    },
  };
}
