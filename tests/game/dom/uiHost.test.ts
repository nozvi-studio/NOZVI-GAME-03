// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createUiHost } from '../../../src/game/dom/uiHost';
import type { LoopHooks } from '../../../src/game/dom/uiBridge';

const domSources = import.meta.glob('../../../src/game/dom/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function makeHooks(): LoopHooks {
  return {
    sleep: vi.fn(),
    wake: vi.fn(),
    inputEnabled: vi.fn(),
    keyboardCapture: vi.fn(),
    canvasVisible: vi.fn(),
  };
}

describe('D4-P1-R6 uiHost', () => {
  it('D4-P1-R6 mount renders into #ui-root with data-qa and pointer events enabled', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const host = createUiHost(root, makeHooks());
    const tok = host.mount({
      id: 'home',
      kind: 'screen',
      render: el => { el.textContent = 'hello'; },
    });
    const node = root.querySelector('[data-qa="ui-home"]');
    expect(node?.textContent).toBe('hello');
    expect(node?.hasAttribute('data-ui-active')).toBe(true);
    expect(host.activeId()).toBe('home');
    host.close(tok);
    host.dispose();
    root.remove();
  });

  it('D4-P1-R6 close with a stale token does nothing', () => {
    const root = document.createElement('div');
    const host = createUiHost(root, makeHooks());
    const tokA = host.mount({ id: 'a', kind: 'screen', render: () => {} });
    host.mount({ id: 'b', kind: 'screen', render: () => {} });
    expect(host.close(tokA)).toBe(false);
    expect(host.activeId()).toBe('b');
    host.dispose();
  });

  it('D4-P1-R6 screen mount sleeps the loop and hides the canvas; close wakes it', () => {
    const root = document.createElement('div');
    const hooks = makeHooks();
    const bandLock = vi.fn();
    const host = createUiHost(root, hooks, { bandLock });
    const tok = host.mount({ id: 'home', kind: 'screen', render: () => {} });
    expect(hooks.sleep).toHaveBeenCalledTimes(1);
    expect(hooks.canvasVisible).toHaveBeenCalledWith(false);
    expect(bandLock).toHaveBeenCalledWith(true);
    expect(host.close(tok)).toBe(true);
    expect(hooks.canvasVisible).toHaveBeenCalledWith(true);
    expect(hooks.wake).toHaveBeenCalledTimes(1);
    expect(bandLock).toHaveBeenCalledWith(false);
    host.dispose();
  });

  it('D4-P1-R6 modal mount disables Phaser input and keyboard capture; close restores them', () => {
    const root = document.createElement('div');
    const hooks = makeHooks();
    const host = createUiHost(root, hooks);
    const tok = host.mount({ id: 'pause', kind: 'modal', render: () => {} });
    expect(hooks.inputEnabled).toHaveBeenCalledWith(false);
    expect(hooks.keyboardCapture).toHaveBeenCalledWith(false);
    expect(host.isModalOpen()).toBe(true);
    host.close(tok);
    expect(hooks.inputEnabled).toHaveBeenCalledWith(true);
    expect(hooks.keyboardCapture).toHaveBeenCalledWith(true);
    expect(host.isModalOpen()).toBe(false);
    host.dispose();
  });

  it('D4-P1-R6 Escape calls onEscape only when a view is open', () => {
    const root = document.createElement('div');
    const host = createUiHost(root, makeHooks());
    const onEscape = vi.fn();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onEscape).not.toHaveBeenCalled();
    const tok = host.mount({ id: 'chars', kind: 'screen', render: () => {}, onEscape });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onEscape).toHaveBeenCalledTimes(1);
    host.close(tok);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onEscape).toHaveBeenCalledTimes(1);
    host.dispose();
  });

  it('D4-P1-R6 reduced-motion class follows reduceMotion()', () => {
    const root = document.createElement('div');
    let reduced = true;
    const host = createUiHost(root, makeHooks(), { reduceMotion: () => reduced });
    expect(root.classList.contains('reduced-motion')).toBe(true);
    reduced = false;
    host.syncReducedMotion();
    expect(root.classList.contains('reduced-motion')).toBe(false);
    host.dispose();
  });

  it('D4-P1-R6 replacing a view runs the previous cleanup and dispose removes listeners', () => {
    const root = document.createElement('div');
    const cleanup = vi.fn();
    const onEscape = vi.fn();
    const host = createUiHost(root, makeHooks());
    host.mount({ id: 'a', kind: 'screen', render: () => cleanup, onEscape });
    host.mount({ id: 'b', kind: 'screen', render: () => {} });
    expect(cleanup).toHaveBeenCalledTimes(1);
    host.dispose();
    expect(root.querySelectorAll('[data-ui-active], .d4-countdown-layer')).toHaveLength(0);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onEscape).not.toHaveBeenCalled();
  });

  it('META-BG-R1/R5 live meta background keeps canvas visible & awake and toggles cleanly on reduced motion', () => {
    const root = document.createElement('div');
    let reduced = false;
    const setMetaBg = vi.fn((active: boolean) => active);
    const hooks: LoopHooks = { ...makeHooks(), setMetaBg };
    const host = createUiHost(root, hooks, { reduceMotion: () => reduced });
    const tok = host.mount({ id: 'home', kind: 'screen', render: () => {} });

    expect(setMetaBg).toHaveBeenCalledWith(true);
    expect(root.classList.contains('d4-live-bg')).toBe(true);
    expect(hooks.canvasVisible).toHaveBeenLastCalledWith(true);
    expect(hooks.wake).toHaveBeenCalledTimes(1);
    expect(hooks.sleep).not.toHaveBeenCalled();

    reduced = true;
    host.syncReducedMotion();
    expect(setMetaBg).toHaveBeenLastCalledWith(false);
    expect(root.classList.contains('d4-live-bg')).toBe(false);
    expect(hooks.sleep).toHaveBeenCalledTimes(1);
    expect(hooks.canvasVisible).toHaveBeenLastCalledWith(false);

    reduced = false;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-bg')).toBe(true);
    expect(hooks.canvasVisible).toHaveBeenLastCalledWith(true);

    host.close(tok);
    expect(setMetaBg).toHaveBeenLastCalledWith(false);
    expect(root.classList.contains('d4-live-bg')).toBe(false);
    host.dispose();
  });

  it('SKA-R13 uiHost hides only the portraits listed by liveHeroSkins and follows onLiveHeroChange', () => {
    let live: string[] = [];
    let notify = (): void => {};
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, liveHeroSkins: () => live,
      onLiveHeroChange: fn => { notify = fn; return () => { notify = () => {}; }; },
    }, { reduceMotion: () => false });
    host.mount({ id: 'chars', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-bg')).toBe(true);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);   // static portrait visible while nothing is live
    live = ['ginger']; notify();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(true);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);
    live = []; notify();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(false);
    host.dispose();
  });

  it('SKA-R13 a live-hero change fired synchronously inside render() during mount still hides that portrait', () => {
    let live: string[] = [];
    let notify = (): void => {};
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, liveHeroSkins: () => live,
      onLiveHeroChange: fn => { notify = fn; return () => { notify = () => {}; }; },
    }, { reduceMotion: () => false });
    // MetaBgScene.setHeroSlot runs inside the screen's render and emits META_HERO_LIVE_EVENT synchronously.
    host.mount({ id: 'chars', kind: 'screen', render: () => { live = ['snake']; notify(); } });
    expect(root.classList.contains('d4-live-snake-hero')).toBe(true);
    host.mount({ id: 'home', kind: 'screen', render: () => { live = ['ginger']; notify(); } });
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(true);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);
    host.dispose();
  });

  it('SKA-W1-R13 a live NEW skin marks its hero is-rig-live and the root d4-live-any-hero; other heroes and a cleared set do not', () => {
    let live: string[] = ['mangocat'];
    let notify = (): void => {};
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, liveHeroSkins: () => live,
      onLiveHeroChange: fn => { notify = fn; return () => { notify = () => {}; }; },
    }, { reduceMotion: () => false });
    host.mount({
      id: 'chars', kind: 'screen',
      render: el => { el.innerHTML = '<div class="d4-hero" data-qa="hero-mangocat"></div><div class="d4-hero" data-qa="hero-duck"></div>'; },
    });
    const cat = root.querySelector('[data-qa="hero-mangocat"]')!;
    const duck = root.querySelector('[data-qa="hero-duck"]')!;
    expect(cat.classList.contains('is-rig-live')).toBe(true);
    expect(duck.classList.contains('is-rig-live')).toBe(false);
    expect(root.classList.contains('d4-live-any-hero')).toBe(true);
    live = ['duck']; notify();
    expect(cat.classList.contains('is-rig-live')).toBe(false);
    expect(duck.classList.contains('is-rig-live')).toBe(true);
    live = []; notify();
    expect(duck.classList.contains('is-rig-live')).toBe(false);
    expect(root.classList.contains('d4-live-any-hero')).toBe(false);
    host.dispose();
  });

  it('SKA-W1-R13 mystic.css hides portraits and halo data-driven: no per-skin hero-<id> / d4-live-<id>-hero selector remains', async () => {
    const css = (await import('node:fs')).readFileSync('src/game/dom/styles/mystic.css', 'utf8');
    expect(css).not.toMatch(/data-qa="hero-[a-z]+"/);
    expect(css).not.toMatch(/d4-live-(?!any-)[a-z]+-hero/);
  });

  it('LOGO-R5 uiHost hides the static logo only while isLogoLive and the live background is on', () => {
    let logoLive = false;
    let notify = (): void => {};
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, liveHeroSkins: () => [],
      isLogoLive: () => logoLive, onLogoLiveChange: fn => { notify = fn; return () => { notify = () => {}; }; },
    }, { reduceMotion: () => false });
    host.mount({ id: 'home', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-logo')).toBe(false); // static image visible while the rig is not live
    logoLive = true; notify();
    expect(root.classList.contains('d4-live-logo')).toBe(true);
    logoLive = false; notify();
    expect(root.classList.contains('d4-live-logo')).toBe(false);
    logoLive = true; notify();
    host.mount({ id: 'home', kind: 'screen', render: () => { logoLive = false; } });
    expect(root.classList.contains('d4-live-logo')).toBe(false); // a screen that left it not live re-applies on mount
    host.dispose();
  });

  it('LOGO-R5 reduced motion or no live background: the static logo stays visible', () => {
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, isLogoLive: () => true, onLogoLiveChange: () => () => {},
    }, { reduceMotion: () => true });
    host.mount({ id: 'home', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-logo')).toBe(false);
    host.dispose();
  });

  it('D4-P1-R6 src/game/dom never imports phaser', () => {
    const entries = Object.entries(domSources);
    expect(entries.length).toBeGreaterThan(0);
    for (const [f, src] of entries) {
      expect(src, f).not.toMatch(/from\s+['"]phaser['"]/);
    }
  });
});
