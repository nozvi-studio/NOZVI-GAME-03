// ONB-R16 what the parts of the guide take and give. Types only.
import type { Synth } from '../../audio/synth';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';

/** One light with its words. */
export interface LightSpec {
  /** Asked again every frame, so it may be drawn anew or not be there yet. Only it reacts, and only once the light stands. */
  target(): HTMLElement | null;
  /** `round`: a circle of `size` px around its middle; `pill`: its box with `size` px more on every side. */
  shape: 'round' | 'pill';
  size: number;
  text: string;
  /** A small picture before the text. */
  picture?: string;
  /** From the call until the light starts to close, and how long it takes. */
  delayMs: number;
  narrowMs: number;
}

export interface GuideLayerOpts {
  /** The element that holds the screens and the dock: the layer is its last child, and nothing else in it reacts. */
  root: HTMLElement;
  clock: MotionClock;
  t: UiBridge['t'];
  synth: Pick<Synth, 'play'>;
  /** What the sheet of "Skip" says the player keeps or still has to do. */
  skipNote: string;
  /** The player confirmed the skip. The owner disposes the layer. */
  onSkip(): void;
}

export interface GuideLayer {
  /** ONB-R16 dims the screen and lights one element. Replaces what was shown. */
  light(spec: LightSpec): void;
  /** Dims the screen and puts `node` in its middle; only the node and "Skip" react. */
  show(node: HTMLElement): void;
  /** Nothing is shown and "Skip" is gone, but only elements matching `allowed` react. */
  wait(allowed: string): void;
  /** Safe to call twice. */
  dispose(): void;
}

export interface PagesOpts {
  t: UiBridge['t'];
  synth: Pick<Synth, 'play'>;
  /** "Got it" on the second page. */
  onDone(): void;
}

/** ONB-R17 the two pages about the double tap. */
export interface Pages {
  readonly el: HTMLElement;
  /** Focus on the button of the page; call it once the element is on the page. */
  focus(): void;
}
