// Stand-in for dom/bootCover.ts: records the order, and Home counts as painted at once. No game import (see fakeAssets.ts).
let steps: string[] = [];
export const bootCoverSteps = (into: string[]): void => { steps = into; };
export const fakeBootCover = {
  createBootCover: () => ({
    show: () => { steps.push('cover'); },
    release: (_painted: unknown, done: () => void) => { steps.push('dissolve'); done(); },
  }),
  firstPaintOf: () => Promise.resolve(),
};
