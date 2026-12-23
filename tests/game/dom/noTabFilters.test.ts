// TI-15 HEAD-R4 a CSS filter that is on when a dock tab opens costs a slow switch on weak phones: these screens draw such looks into their pictures.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (f: string): string => readFileSync(`src/game/dom/styles/${f}.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const filtered = (text: string): string[] =>
  [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => /(?:^|[;\s])(?:-webkit-)?(?:backdrop-)?filter:\s*(?!none)/.test(m[2]!)).map(m => m[1]!.trim());

describe('TI-15 no filter on a tab at rest', () => {
  it('Shop: only a lit pocket, the debug sheet and the reveal keep one', () => {
    const allowed = /\.is-lit$|\.mm-debug|\.mm-reveal|\.mm-rv-/;
    expect(filtered(css('marble')).filter(s => !allowed.test(s))).toEqual([]);
  });
  it('Skills: none', () => expect(filtered(css('mystic')).filter(s => /skill/.test(s))).toEqual([]));
  it('the ready-made pictures exist', () => {
    for (const f of ['marble/frame-shadow.webp', 'marble/push-ready.webp', 'marble/push-pressed-ready.webp', 'marble/push-disabled.webp', ...['slowmo', 'tailSnip', 'shield', 'mangoRain'].map(s => `skills/${s}-locked.webp`)]) expect([f, existsSync(`public/${f}`)]).toEqual([f, true]);
  });
});
