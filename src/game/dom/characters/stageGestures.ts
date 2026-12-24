// META3-R28 horizontal swipe on the stage; a tap (small move) is left to the hero poke. The listeners live and die with the two nodes.

export interface StageGestureOpts {
  stage: HTMLElement;
  hero: HTMLElement;
  /** `ui.chars.swipeMinPx`; without it nothing is a swipe. */
  swipeMinPx: number | undefined;
  onSwipe(dir: -1 | 1): void;
  onTap(): void;
}

export function bindStageGestures({ stage, hero, swipeMinPx, onSwipe, onTap }: StageGestureOpts): void {
  let heroDown = false; // META3-R28 the poke fires on pointerup of a real tap, never at the start of a swipe
  let swipeFrom: { x: number; y: number } | null = null;
  hero.addEventListener('pointerdown', () => { heroDown = true; });
  stage.addEventListener('pointerdown', e => { swipeFrom = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointercancel', () => {
    swipeFrom = null;
    heroDown = false;
  });
  stage.addEventListener('pointerup', e => {
    const from = swipeFrom;
    const onHero = heroDown;
    swipeFrom = null;
    heroDown = false;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (swipeMinPx !== undefined && Math.abs(dx) >= swipeMinPx && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    else if (onHero && Math.hypot(dx, dy) < (swipeMinPx ?? Infinity)) onTap();
  });
}
