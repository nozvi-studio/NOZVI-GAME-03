import { describe, expect, it } from 'vitest';
import html from '../../../index.html?raw';
import main from '../../../src/game/main.ts?raw';
import { TOKENS } from '../../../src/game/uiTokens';

describe('D4-P1-R1 / R6 / D4-P3-R3 index.html and main.ts wiring', () => {
  it('FONT-R1 every self-hosted @font-face has one fixed weight (a 700-900 range face made Chrome on MIUI fall back to the system font)', () => {
    const faces = [...html.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(m => m[1]!);
    expect(faces.length).toBeGreaterThan(0);
    for (const f of faces) expect(f, f).toMatch(/font-weight:\s*\d{3}\s*;/);
    // Each Nunito subset covers 700, 800 and 900 so every UI weight resolves to a bundled file.
    for (const file of ['nunito-vietnamese-700-900', 'nunito-latin-ext-700-900']) {
      const weights = faces.filter(f => f.includes(file)).map(f => f.match(/font-weight:\s*(\d{3})/)![1]).sort();
      expect(weights, file).toEqual(['700', '800', '900']);
    }
  });

  it('D4-P1-R1 #ui-root is a direct sibling after #game; FRAME-R2 page background is the dark band', () => {
    const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1] ?? '';
    const gameIdx = body.indexOf('<div id="game"></div>');
    const uiIdx = body.indexOf('<div id="ui-root"');
    expect(gameIdx).toBeGreaterThanOrEqual(0);
    expect(uiIdx).toBeGreaterThan(gameIdx);
    expect(html).toContain('background: #083D42');
    expect(TOKENS.surface.marshDeep.toUpperCase()).toBe('#083D42');
  });

  it('TI-40 TI-42 the page is dark behind every menu and as tall as the screen', () => {
    expect(main).toContain('setBandLock(on, TOKENS.surface.marshDeep)');
    expect(html).toMatch(/#game canvas \{[^}]*display: block/); // an inline canvas leaves 4 px of line height below it
  });

  it('D4-P1-R6 / D4-P3-R3 amended (LOAD-R2) main.ts first frame is the dark band, imports D4 CSS, disables Phaser audio, and wires unlock/stageSync/uiHost', async () => {
    expect(main).toContain('backgroundColor: TOKENS.surface.marshDeep');
    expect(main).toContain("import './dom/styles/tokens.css'");
    expect(main).toContain("import './dom/styles/components.css'");
    expect(main).toContain("import './dom/styles/motion.css'");
    expect(main).toContain("import './dom/styles/screens.css'");
    expect(main).toContain("import './dom/styles/overlays.css'");
    expect(main).toContain('noAudio: true');
    expect(main).toContain('installAudioUnlock(');
    expect(main).toContain('startStageSync(');
    expect(main).toContain('createUiHost(');
  });
});
