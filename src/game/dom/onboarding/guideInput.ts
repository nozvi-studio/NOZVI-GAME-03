// ONB-R16 the input filter of the guide: who reacts is decided by the element itself, never by where it lies. No Phaser.

export interface GuideInputOpts {
  root: HTMLElement;
  /** The node may be pressed or take Enter / Space now. */
  allowed(node: EventTarget | null): boolean;
  /** A drag or a wheel on the node may scroll. */
  scrollable(node: EventTarget | null): boolean;
  /** The focus stops of Tab, in order. */
  stops(): HTMLElement[];
  onEscape(): void;
}

type Kind = 'pointer' | 'mouse' | 'touch';
type Phase = 'down' | 'up' | 'click';
const EVENTS: Readonly<Record<string, readonly [Kind, Phase]>> = {
  pointerdown: ['pointer', 'down'], pointerup: ['pointer', 'up'], mousedown: ['mouse', 'down'], mouseup: ['mouse', 'up'],
  touchstart: ['touch', 'down'], touchend: ['touch', 'up'], click: ['mouse', 'click'], dblclick: ['mouse', 'click'],
};
const SCROLLS = ['touchmove', 'wheel'];
const CAPTURE: AddEventListenerOptions = { capture: true, passive: false };

const refuse = (e: Event): void => {
  e.stopImmediatePropagation();
  e.preventDefault();
};

const idOf = (e: Event, kind: Kind): number => {
  if (kind === 'pointer') return (e as PointerEvent).pointerId;
  if (kind === 'mouse') return (e as MouseEvent).button;
  return (e as TouchEvent).changedTouches?.[0]?.identifier ?? 0;
};

/** ONB-R16 capture listeners on the root (presses, scrolls) and on the window (keys). Returns their removal. */
export function attachGuideInput(o: GuideInputOpts): () => void {
  // whether each press was let through: its release follows the press, not the light of that moment
  const presses: Record<Kind, Map<number, boolean>> = { pointer: new Map(), mouse: new Map(), touch: new Map() };
  let refused = false; // the last press began on something refused: its click is refused too

  const onPress = (e: Event): void => {
    const [kind, phase] = EVENTS[e.type]!;
    if (phase === 'click') {
      // detail 0: a click from the keyboard or from code, which no press preceded
      if (!o.allowed(e.target) || (refused && (e as MouseEvent).detail > 0)) refuse(e);
      return;
    }
    const id = idOf(e, kind);
    if (phase === 'down') {
      const ok = o.allowed(e.target);
      presses[kind].set(id, ok);
      refused = !ok;
      if (!ok) refuse(e);
      return;
    }
    const through = presses[kind].get(id);
    presses[kind].delete(id);
    if (!(through ?? o.allowed(e.target))) refuse(e);
  };

  const onScroll = (e: Event): void => {
    if (!o.scrollable(e.target)) refuse(e);
  };

  const cycle = (back: boolean): void => {
    const stops = o.stops();
    if (stops.length === 0) return;
    const at = stops.indexOf(o.root.ownerDocument.activeElement as HTMLElement);
    const next = at < 0 ? (back ? stops.length - 1 : 0) : (at + (back ? -1 : 1) + stops.length) % stops.length;
    stops[next]!.focus({ preventScroll: true });
  };

  // ONB-R16 the window is reached before the document listeners of UiHost and Home
  const onKey = (e: KeyboardEvent): void => {
    if ((e.key === 'Enter' || e.key === ' ') && o.allowed(o.root.ownerDocument.activeElement)) return;
    refuse(e);
    if (e.key === 'Escape') o.onEscape();
    else if (e.key === 'Tab') cycle(e.shiftKey);
  };

  const view = o.root.ownerDocument.defaultView!;
  for (const type of Object.keys(EVENTS)) o.root.addEventListener(type, onPress, CAPTURE);
  for (const type of SCROLLS) o.root.addEventListener(type, onScroll, CAPTURE);
  view.addEventListener('keydown', onKey, true);
  return () => {
    for (const type of Object.keys(EVENTS)) o.root.removeEventListener(type, onPress, CAPTURE);
    for (const type of SCROLLS) o.root.removeEventListener(type, onScroll, CAPTURE);
    view.removeEventListener('keydown', onKey, true);
  };
}
