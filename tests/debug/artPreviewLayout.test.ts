import { expect, it } from 'vitest';
import { HEIGHT, setHeight, VIEW, WIDTH } from '../../src/game/layout';
import { PREVIEW, previewRects, type Rect } from '../../src/debug/art/artPreviewLayout';

const overlap = (a: Rect, b: Rect): boolean => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

it('UIFIX-R11 no widget overlaps the live capy box', () => {
  const { widgets, live } = previewRects();
  for (const w of widgets) expect(overlap(w, live), w.name).toBe(false);
});
it('UIFIX-R11 widgets do not overlap each other and stay on the canvas', () => {
  const { widgets } = previewRects();
  widgets.forEach((a, i) => {
    expect(a.x0).toBeGreaterThanOrEqual(0); expect(a.x1).toBeLessThanOrEqual(WIDTH);
    expect(a.y0).toBeGreaterThanOrEqual(PREVIEW.liveTop); expect(a.y1).toBeLessThanOrEqual(HEIGHT);
    widgets.slice(i + 1).forEach(b => expect(overlap(a, b), `${a.name} vs ${b.name}`).toBe(false));
  });
});
it('UIFIX-R11 the live capy keeps its ART-001 size and position', () => {
  expect(PREVIEW.bigSize).toBe(256); expect(PREVIEW.liveY).toBe(828);
});

it.each([960, 1170])('D3-R7 art preview boxes stay inside the canvas at HEIGHT %i', h => {
  setHeight(h);
  const r = previewRects();
  for (const b of [...r.widgets, r.live]) {
    expect(b.x0).toBeGreaterThanOrEqual(0); expect(b.x1).toBeLessThanOrEqual(WIDTH);
    expect(b.y1).toBeLessThanOrEqual(HEIGHT);
  }
  setHeight(VIEW.minH);
});
