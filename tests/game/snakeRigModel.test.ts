import { describe, expect, it } from 'vitest';
import {
  FIDGET_CLIPS,
  RIGGED_SKINS,
  SKIN_RIG_REGISTRY,
  SNAKE_RIG_ANIMS,
  animDurationMs,
  createSnakeRigState,
  evalEatProps,
  headingRotationRad,
  isFidgetClip,
  isRiggedSkin,
  playSnakeRig,
  resolveSkinRigConfig,
  rigEntryFor,
  rigWorldPoint,
  shouldUseSkinRig,
  shouldUseSnakeRig,
  skinRigEntry,
  stepSnakeRig,
} from '../../src/game/art/snakeRigModel';
import { loadBalance } from '../support/balance';
import { entryOf } from '../support/skins';
import { SKIN_PROFILES, skinProfile, type SkinId } from '../../src/game/art/skins';
import { readRepoText } from './dom/readText';
import {
  CLIP_PRIORITY, availableFidgets, createSnakeRigMachine, pickFidget, requestRigClip, requestSnakeRig, resetRigMachine,
  rollFidgetTarget, stepRigMachine, type SnakeRigMachineEnv,
} from '../../src/game/art/snakeRigMachine';
import type { SnakeRigClip } from '../../src/game/art/snakeRigModel';

const balance = loadBalance();
const cfg = resolveSkinRigConfig(balance.ui.snakeRig, 'snake');

describe('ANIM-SNAKE balance config and state machine', () => {
  it('ANIM-SNAKE-R1 balance.ui.snakeRig validates all 6 clip durations and eatProp bounds', () => {
    expect(cfg.designHeight).toBe(200);
    expect(animDurationMs('idle', cfg)).toBe(2000);
    expect(animDurationMs('eat', cfg)).toBe(740);
    expect(animDurationMs('dead', cfg)).toBe(1350);
    expect(animDurationMs('poke', cfg)).toBe(500);
    expect(animDurationMs('celebrate', cfg)).toBe(670);
    expect(animDurationMs('denied', cfg)).toBe(430);
    expect(SNAKE_RIG_ANIMS).toHaveLength(6);

    expect(() => loadBalance(j => { entryOf(j, 'snake').rig.clips.eatMs = 0; })).toThrow(/skins\.list\[0\]\.rig\.clips\.eatMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.mangoPullStartMs = 140; })).toThrow(/mangoPullStartMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.mangoFadeStartMs = 140; })).toThrow(/mangoFadeStartMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.mangoEndMs = 800; })).toThrow(/mangoEndMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.burstStartMs = 380; })).toThrow(/burstStartMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.burstEndMs = 800; })).toThrow(/burstEndMs/);
    expect(() => loadBalance(j => { j.ui.snakeRig.eatProp.burstPeakFrac = 1; })).toThrow(/burstPeakFrac/);
  });

  it('ANIM-SNAKE-R2 idle loops seamlessly modulo idleMs and celebrate supports optional looping', () => {
    let st = createSnakeRigState();
    expect(st).toEqual({ anim: 'idle', timeMs: 0, loop: true });

    const r1 = stepSnakeRig(st, 1500, cfg);
    expect(r1.switched).toBe(false);
    expect(r1.state).toEqual({ anim: 'idle', timeMs: 1500, loop: true });

    const r2 = stepSnakeRig(r1.state, 750, cfg);
    expect(r2.switched).toBe(false);
    expect(r2.state).toEqual({ anim: 'idle', timeMs: 250, loop: true });

    const celebLoop = playSnakeRig('celebrate', { loop: true });
    expect(celebLoop.loop).toBe(true);
    const r3 = stepSnakeRig(celebLoop, 700, cfg);
    expect(r3.switched).toBe(false);
    expect(r3.state).toEqual({ anim: 'celebrate', timeMs: 30, loop: true });
  });

  it('ANIM-SNAKE-R3 one-shots (eat, poke, celebrate, denied) return to idle at t=0 on completion', () => {
    for (const anim of ['eat', 'poke', 'celebrate', 'denied'] as const) {
      const dur = animDurationMs(anim, cfg);
      const start = playSnakeRig(anim);
      expect(start).toEqual({ anim, timeMs: 0, loop: false });

      const mid = stepSnakeRig(start, dur - 10, cfg);
      expect(mid.switched).toBe(false);
      expect(mid.state.anim).toBe(anim);
      expect(mid.state.timeMs).toBe(dur - 10);

      const end = stepSnakeRig(mid.state, 10, cfg);
      expect(end.switched).toBe(true);
      expect(end.state).toEqual({ anim: 'idle', timeMs: 0, loop: true });
    }
  });

  it('ANIM-SNAKE-R3 ignores negative or non-finite dtMs safely', () => {
    const start = playSnakeRig('eat');
    expect(stepSnakeRig(start, -50, cfg)).toEqual({ state: start, switched: false, idleLoops: 0 });
    expect(stepSnakeRig(start, Number.NaN, cfg)).toEqual({ state: start, switched: false, idleLoops: 0 });
  });

  it('ANIM-SNAKE-R4 dead holds strictly on its last frame and never auto-returns to idle', () => {
    const start = playSnakeRig('dead');
    expect(start).toEqual({ anim: 'dead', timeMs: 0, loop: false });

    const mid = stepSnakeRig(start, 900, cfg);
    expect(mid.switched).toBe(false);
    expect(mid.state).toEqual({ anim: 'dead', timeMs: 900, loop: false });

    const end = stepSnakeRig(mid.state, 2000, cfg);
    expect(end.switched).toBe(false);
    expect(end.state).toEqual({ anim: 'dead', timeMs: cfg.deadMs, loop: false });

    const hold = stepSnakeRig(end.state, 500, cfg);
    expect(hold.switched).toBe(false);
    expect(hold.state).toEqual({ anim: 'dead', timeMs: cfg.deadMs, loop: false });
  });

  it('ANIM-SNAKE-R5 eat syncs mango hover/pull/fade and golden eat_burst windows accurately', () => {
    const headPx = 48;
    const scale = headPx / cfg.designHeight;

    // Hidden outside eat
    expect(evalEatProps(createSnakeRigState(), cfg, headPx, 200, 200).mango.visible).toBe(false);
    expect(evalEatProps(createSnakeRigState(), cfg, headPx, 200, 200).burst.visible).toBe(false);
    expect(evalEatProps(playSnakeRig('dead'), cfg, headPx, 200, 200).mango.visible).toBe(false);

    // At t = 0: mango hovering in front of mouth, burst not started
    const at0 = evalEatProps({ anim: 'eat', timeMs: 0, loop: false }, cfg, headPx, 200, 200);
    expect(at0.mango.visible).toBe(true);
    expect(at0.mango.alpha).toBeCloseTo(1);
    expect(at0.mango.localY).toBeCloseTo((-54 + 28) * scale);
    expect(at0.mango.rotationRad).toBeCloseTo(-0.12);
    expect(at0.mango.scale).toBeCloseTo((headPx * 0.42) / 200);
    expect(at0.burst.visible).toBe(false);

    // At t = 100ms: mango pulling in, burst active
    const at100 = evalEatProps({ anim: 'eat', timeMs: 100, loop: false }, cfg, headPx, 200, 200);
    expect(at100.mango.visible).toBe(true);
    expect(at100.mango.scale).toBeLessThan(at0.mango.scale);
    expect(at100.mango.localY).toBeLessThan(at0.mango.localY);
    expect(at100.burst.visible).toBe(true);
    expect(at100.burst.localY).toBeCloseTo(-54 * scale);
    expect(at100.burst.alpha).toBeCloseTo(1);

    // At t = 140ms: mango gone, burst still popping
    const at140 = evalEatProps({ anim: 'eat', timeMs: 140, loop: false }, cfg, headPx, 200, 200);
    expect(at140.mango.visible).toBe(false);
    expect(at140.burst.visible).toBe(true);

    // At t = 381ms: both hidden while tongue licks lips
    const at381 = evalEatProps({ anim: 'eat', timeMs: 381, loop: false }, cfg, headPx, 200, 200);
    expect(at381.mango.visible).toBe(false);
    expect(at381.burst.visible).toBe(false);
  });

  it('ANIM-SNAKE-R6 headingRotationRad and rigWorldPoint pivot the feet-origin rig around head centre', () => {
    expect(headingRotationRad(0, -1)).toBeCloseTo(0);
    expect(headingRotationRad(1, 0)).toBeCloseTo(Math.PI / 2);
    expect(headingRotationRad(0, 1)).toBeCloseTo(Math.PI);
    expect(headingRotationRad(-1, 0)).toBeCloseTo(-Math.PI / 2);
    expect(headingRotationRad(0, 0)).toBe(0);

    // Head centre at (100, 200), headPx = 48 -> halfH = 24
    const up = rigWorldPoint(100, 200, 48, headingRotationRad(0, -1), 0);
    expect(up.x).toBeCloseTo(100);
    expect(up.y).toBeCloseTo(224);

    const right = rigWorldPoint(100, 200, 48, headingRotationRad(1, 0), 0);
    expect(right.x).toBeCloseTo(76);
    expect(right.y).toBeCloseTo(200);

    const down = rigWorldPoint(100, 200, 48, headingRotationRad(0, 1), 0);
    expect(down.x).toBeCloseTo(100);
    expect(down.y).toBeCloseTo(176);

    const left = rigWorldPoint(100, 200, 48, headingRotationRad(-1, 0), 0);
    expect(left.x).toBeCloseTo(124);
    expect(left.y).toBeCloseTo(200);

    // localY = -headPx/2 always lands back on head centre at any angle
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const centre = rigWorldPoint(100, 200, 48, headingRotationRad(dx, dy), -24);
      expect(centre.x).toBeCloseTo(100);
      expect(centre.y).toBeCloseTo(200);
    }
  });

  it('ANIM-SNAKE-R7 fallback activates Rigby2D only for rigged skins on WebGL without Reduce Motion when loaded', () => {
    expect(shouldUseSnakeRig({ isWebGL: true, reduced: false, skin: 'snake', rigLoaded: true })).toBe(true);
    expect(shouldUseSnakeRig({ isWebGL: false, reduced: false, skin: 'snake', rigLoaded: true })).toBe(false);
    expect(shouldUseSnakeRig({ isWebGL: true, reduced: true, skin: 'snake', rigLoaded: true })).toBe(false);
    expect(shouldUseSnakeRig({ isWebGL: true, reduced: false, skin: 'capy', rigLoaded: true })).toBe(true);
    expect(shouldUseSnakeRig({ isWebGL: true, reduced: false, skin: 'dragon' as SkinId, rigLoaded: true })).toBe(false);
    expect(shouldUseSnakeRig({ isWebGL: true, reduced: false, skin: 'snake', rigLoaded: false })).toBe(false);
  });

  it('ANIM-CAT-R1 ANIM-PUP-R1 ANIM-CAPY-R1 registry lists all 15 skins with rig/<skin> keys and skins/<skin> URLs', () => {
    expect(RIGGED_SKINS).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy', 'duck', 'frog', 'panda', 'fox', 'pig', 'hamster', 'mangocat', 'axolotl', 'otter', 'envcat']);
    for (const skin of ['snake', 'ginger', 'pup', 'tuxedo', 'capy', 'duck', 'frog', 'panda', 'fox', 'pig', 'hamster', 'mangocat', 'axolotl', 'otter', 'envcat']) {
      expect(isRiggedSkin(skin)).toBe(true);
      expect(SKIN_RIG_REGISTRY[skin]).toEqual({
        skin,
        key: `rig/${skin}`,
        skeleton: `skins/${skin}/${skin}.json`,
        atlas: `skins/${skin}/${skin}.atlas`,
      });
      expect(skinRigEntry(skin)).toEqual(SKIN_RIG_REGISTRY[skin]);
    }
    expect(isRiggedSkin('dragon' as SkinId)).toBe(false);
    expect(skinRigEntry('dragon' as SkinId)).toBeNull();
  });
  it('SKA-R15 RIGGED_SKINS and SKIN_RIG_REGISTRY are derived from skins.list rig: true', () => {
    expect(RIGGED_SKINS).toEqual(SKIN_PROFILES.filter(p => p.rig).map(p => p.id));
    expect(Object.keys(SKIN_RIG_REGISTRY)).toEqual([...RIGGED_SKINS]);
    expect(rigEntryFor('koi')).toEqual({ skin: 'koi', key: 'rig/koi', skeleton: 'skins/koi/koi.json', atlas: 'skins/koi/koi.atlas' });
    expect(isRiggedSkin('dragon')).toBe(false);
    expect(skinRigEntry('dragon')).toBeNull();
    expect(skinRigEntry('constructor')).toBeNull();
  });

  it('ANIM-PUP-R2 ANIM-CAPY-R2 pup and capy resolve their own clip durations from balance', () => {
    const pup = resolveSkinRigConfig(cfg, 'pup');
    expect(SNAKE_RIG_ANIMS.map(a => animDurationMs(a, pup))).toEqual([3400, 1000, 1500, 720, 900, 700]);
    expect(pup.eatProp.mangoOffsetY).toBe(30);
    const capy = resolveSkinRigConfig(cfg, 'capy');
    expect(SNAKE_RIG_ANIMS.map(a => animDurationMs(a, capy))).toEqual([3800, 1300, 1600, 640, 1000, 600]);
    expect(capy.eatProp.mouthOffsetY).toBe(cfg.eatProp.mouthOffsetY);
  });

  it('ANIM-CAT-R2 resolveSkinRigConfig merges per-skin durations and eatProp overrides from balance and validates overrides', () => {
    const gingerCfg = resolveSkinRigConfig(cfg, 'ginger');
    expect(animDurationMs('idle', gingerCfg)).toBe(4200); // SKA-W1-R16 ginger_v2 clip lengths
    expect(animDurationMs('eat', gingerCfg)).toBe(1000);
    expect(animDurationMs('dead', gingerCfg)).toBe(1400);
    expect(animDurationMs('poke', gingerCfg)).toBe(600);
    expect(animDurationMs('celebrate', gingerCfg)).toBe(900);
    expect(animDurationMs('denied', gingerCfg)).toBe(660);
    expect(gingerCfg.eatProp.mouthOffsetY).toBe(64);
    expect(gingerCfg.eatProp.mangoWidthFrac).toBeCloseTo(0.40);
    expect(gingerCfg.eatProp.burstWidthFrac).toBeCloseTo(0.60);
    expect(gingerCfg.eatProp.mangoOffsetY).toBe(cfg.eatProp.mangoOffsetY);

    const tuxedoCfg = resolveSkinRigConfig(cfg, 'tuxedo');
    expect(animDurationMs('idle', tuxedoCfg)).toBe(4200);
    expect(animDurationMs('eat', tuxedoCfg)).toBe(1200);
    expect(animDurationMs('dead', tuxedoCfg)).toBe(1800);
    expect(animDurationMs('poke', tuxedoCfg)).toBe(800);
    expect(animDurationMs('celebrate', tuxedoCfg)).toBe(1050);
    expect(animDurationMs('denied', tuxedoCfg)).toBe(800);
    expect(tuxedoCfg.eatProp.mouthOffsetY).toBe(56);
    expect(tuxedoCfg.eatProp.mangoWidthFrac).toBeCloseTo(0.40);
    expect(tuxedoCfg.eatProp.burstWidthFrac).toBeCloseTo(0.60);

    const snakeCfg = resolveSkinRigConfig(cfg, 'snake');
    expect(snakeCfg.idleMs).toBe(cfg.idleMs);
    expect(snakeCfg.eatProp.mouthOffsetY).toBe(54);

    expect(() => loadBalance(j => { entryOf(j, 'ginger').rig.clips.eatMs = 0; })).toThrow(/skins\.list\[1\]\.rig\.clips\.eatMs/);
    expect(() => loadBalance(j => { entryOf(j, 'tuxedo').rig.clips.eatMs = 100; })).toThrow(/skins\.list\[3\]\.rig\.eatProp\.(mangoEndMs|burstEndMs)/);
  });

  it('ANIM-CAT-R3 shouldUseSkinRig enables ginger and tuxedo when loaded, and rejects pup, capy, reduced motion, and non-WebGL', () => {
    for (const skin of ['snake', 'ginger', 'tuxedo'] as const) {
      expect(shouldUseSkinRig({ isWebGL: true, reduced: false, skin, rigLoaded: true })).toBe(true);
      expect(shouldUseSkinRig({ isWebGL: false, reduced: false, skin, rigLoaded: true })).toBe(false);
      expect(shouldUseSkinRig({ isWebGL: true, reduced: true, skin, rigLoaded: true })).toBe(false);
      expect(shouldUseSkinRig({ isWebGL: true, reduced: false, skin, rigLoaded: false })).toBe(false);
    }
    expect(shouldUseSkinRig({ isWebGL: true, reduced: false, skin: 'dragon' as SkinId, rigLoaded: true })).toBe(false);
    expect(shouldUseSkinRig({ isWebGL: true, reduced: false, skin: 'capy', rigLoaded: true })).toBe(true);
  });
});

describe('SKA-R1 SKA-R6 SKA-R7 clip set and clock', () => {
  it('SKA-R1 fidget clips are fidget_1, fidget_2 and fidget_3; no clip is named hurt (SKA-R17)', () => {
    expect(FIDGET_CLIPS).toEqual(['fidget_1', 'fidget_2', 'fidget_3']);
    expect([...SNAKE_RIG_ANIMS, ...FIDGET_CLIPS]).not.toContain('hurt');
    expect(isFidgetClip('fidget_2')).toBe(true);
    expect(isFidgetClip('idle')).toBe(false);
  });
  it('SKA-R1 fidget durations come from the skins.list entry rig.clips; none configured means 0', () => {
    const clips = skinProfile('capy').rigSpec!.clips as { fidget1Ms?: number };
    const shipped = clips.fidget1Ms;
    expect(shipped).toBe(2200); // SKA-W1 capy's new rig
    expect(animDurationMs('fidget_1', resolveSkinRigConfig(balance.ui.snakeRig, 'capy'))).toBe(2200);
    clips.fidget1Ms = 1800;
    try {
      const capy = resolveSkinRigConfig(balance.ui.snakeRig, 'capy');
      expect(animDurationMs('fidget_1', capy)).toBe(1800);
      expect(animDurationMs('fidget_2', capy)).toBe(0);
    } finally { clips.fidget1Ms = shipped; }
    expect(animDurationMs('fidget_2', resolveSkinRigConfig(balance.ui.snakeRig, 'snake'))).toBe(0);
    expect(animDurationMs('fidget_1', cfg)).toBe(0);
  });
  it('SKA-R6 a fidget is a one-shot that returns to idle at t = 0', () => {
    const c = { ...cfg, fidget1Ms: 1000 };
    const s = playSnakeRig('fidget_1');
    expect(s.loop).toBe(false);
    expect(stepSnakeRig(s, 999, c).state.anim).toBe('fidget_1');
    expect(stepSnakeRig(s, 1000, c)).toEqual({ state: createSnakeRigState(), switched: true, idleLoops: 0 });
  });
  it('SKA-R7 stepSnakeRig counts completed idle loops, and only idle loops', () => {
    const idle = createSnakeRigState();
    expect(stepSnakeRig(idle, cfg.idleMs - 1, cfg).idleLoops).toBe(0);
    expect(stepSnakeRig(idle, cfg.idleMs, cfg).idleLoops).toBe(1);
    expect(stepSnakeRig(idle, cfg.idleMs * 2 + 5, cfg)).toMatchObject({ idleLoops: 2, state: { anim: 'idle', timeMs: 5 } });
    expect(stepSnakeRig(playSnakeRig('celebrate', { loop: true }), cfg.celebrateMs * 3, cfg).idleLoops).toBe(0);
  });
});

/** ART-004 ANIM-PUP-R2 clip length tolerance between balance and the exported skeleton JSON. */
const CLIP_MATCH_TOLERANCE_MS = 1;
const MS_PER_SEC = 1000;
/** Spine-style clip length: the latest keyframe `time` (seconds) on any timeline of the clip. */
function clipLengthMs(clip: unknown): number {
  let max = 0;
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    const t = (v as { time?: unknown }).time;
    if (typeof t === 'number') max = Math.max(max, t);
    Object.values(v).forEach(walk);
  };
  walk(clip);
  return max * MS_PER_SEC;
}

describe('SKA-R1 SKA-R7 configured clip durations match the rig JSON (lead decision D3)', () => {
  it('SKA-R1 SKA-R7 every configured base clip and fidget duration of each rigged skin equals its JSON clip length within 1 ms', async () => {
    for (const id of RIGGED_SKINS) {
      const rig = JSON.parse(await readRepoText(`public/skins/${id}/${id}.json`)) as { animations?: Record<string, unknown> };
      const skinCfg = resolveSkinRigConfig(cfg, id);
      for (const clip of [...SNAKE_RIG_ANIMS, ...FIDGET_CLIPS]) {
        const configured = animDurationMs(clip, skinCfg);
        if (configured <= 0) continue; // a fidget without a duration key never plays
        const json = rig.animations?.[clip];
        expect([id, clip, json !== undefined]).toEqual([id, clip, true]);
        expect([id, clip, Math.abs(clipLengthMs(json) - configured) <= CLIP_MATCH_TOLERANCE_MS]).toEqual([id, clip, true]);
      }
    }
  });
});

describe('SKA-R2..R5 SKA-R8 request rules', () => {
  const at = (anim: SnakeRigClip, t = 100) => ({ ...playSnakeRig(anim), timeMs: t });

  it('SKA-R3 priority order dead > celebrate > eat > poke = denied > fidget > idle', () => {
    const order = ['dead', 'celebrate', 'eat', 'poke', 'fidget_1', 'idle'] as const;
    for (let i = 1; i < order.length; i++) expect(CLIP_PRIORITY[order[i - 1]!]).toBeGreaterThan(CLIP_PRIORITY[order[i]!]);
    expect(CLIP_PRIORITY.poke).toBe(CLIP_PRIORITY.denied);
    expect(CLIP_PRIORITY.fidget_1).toBe(CLIP_PRIORITY.fidget_2);
  });
  it('SKA-R3 an equal or higher request interrupts at t = 0; a lower one during a one-shot is dropped, never queued', () => {
    const eat = at('eat');
    expect(requestSnakeRig(eat, 'celebrate', 'menu')).toEqual(playSnakeRig('celebrate'));
    expect(requestSnakeRig(eat, 'poke', 'menu')).toBe(eat);
    expect(requestSnakeRig(at('poke'), 'denied', 'menu')).toEqual(playSnakeRig('denied'));
    expect(requestSnakeRig(at('fidget_1'), 'poke', 'menu')).toEqual(playSnakeRig('poke')); // SKA-R7 any other request cuts a fidget
    expect(requestSnakeRig(at('fidget_1'), 'idle', 'menu').anim).toBe('fidget_1');
    expect(stepSnakeRig(requestSnakeRig(eat, 'poke', 'menu'), cfg.eatMs, cfg).state.anim).toBe('idle'); // nothing queued
  });
  it('SKA-R3 SKA-R4 dead interrupts celebrate; nothing but reset leaves dead', () => {
    const dead = requestSnakeRig(at('celebrate'), 'dead', 'menu');
    expect(dead).toEqual(playSnakeRig('dead'));
    const held = { ...dead, timeMs: cfg.deadMs };
    for (const a of ['celebrate', 'eat', 'poke', 'denied', 'idle', 'fidget_1'] as const) expect(requestSnakeRig(held, a, 'menu')).toBe(held);
    expect(requestSnakeRig(held, 'dead', 'run')).toEqual(playSnakeRig('dead')); // decision D2: R5 restart applies to dead too
  });
  it('SKA-R5 the clip already playing restarts at t = 0 (eat keeps the mango prop in sync)', () => {
    expect(requestSnakeRig(at('eat', 500), 'eat', 'run')).toEqual(playSnakeRig('eat'));
    expect(requestSnakeRig(at('idle', 500), 'idle', 'menu')).toEqual(createSnakeRigState());
  });
  it('SKA-R2 run never starts a fidget; reveal ignores poke and denied; menu allows both', () => {
    const idle = createSnakeRigState();
    expect(requestSnakeRig(idle, 'fidget_1', 'run')).toBe(idle);
    expect(requestSnakeRig(idle, 'poke', 'reveal')).toBe(idle);
    expect(requestSnakeRig(idle, 'denied', 'reveal')).toBe(idle);
    expect(requestSnakeRig(idle, 'celebrate', 'reveal').anim).toBe('celebrate');
    expect(requestSnakeRig(idle, 'fidget_1', 'menu').anim).toBe('fidget_1');
    expect(requestSnakeRig(idle, 'poke', 'menu').anim).toBe('poke');
  });
  it('SKA-R2 SKA-R7 fidgets start only in context menu: reveal drops them too', () => {
    const idle = createSnakeRigState();
    expect(requestSnakeRig(idle, 'fidget_1', 'reveal')).toBe(idle);
    expect(requestSnakeRig(idle, 'fidget_2', 'reveal')).toBe(idle);
  });
  it('SKA-R16 requestRigClip ignores a fidget the rig does not have', () => {
    const env: SnakeRigMachineEnv = { context: 'menu', fidgets: ['fidget_1'], cadence: null, rand: () => 0 };
    const m = createSnakeRigMachine(env);
    expect(requestRigClip(m, 'fidget_2', env)).toEqual({ machine: m, started: false });
    expect(requestRigClip(m, 'fidget_1', env).started).toBe(true);
    expect(requestRigClip(m, 'fidget_1', { ...env, fidgets: [] })).toEqual({ machine: m, started: false });
  });
  it('SKA-R8 the Rare double celebrate under reveal: the second call restarts the clip', () => {
    const first = requestSnakeRig(createSnakeRigState(), 'celebrate', 'reveal');
    const mid = stepSnakeRig(first, cfg.celebrateMs / 2, cfg).state;
    expect(mid.anim).toBe('celebrate');
    expect(requestSnakeRig(mid, 'celebrate', 'reveal')).toEqual(playSnakeRig('celebrate'));
  });
});

describe('SKA-R7 SKA-R16 fidget cadence (fake clip list)', () => {
  const cadence = { minIdleLoops: 2, maxIdleLoops: 4 };
  const c = { ...cfg, fidget1Ms: 1000, fidget2Ms: 1000 };
  const menu = (fidgets: SnakeRigMachineEnv['fidgets'], loops = 2): SnakeRigMachineEnv =>
    ({ context: 'menu', fidgets, cadence: { minIdleLoops: loops, maxIdleLoops: loops }, rand: () => 0 });

  it('SKA-R7 the target is a random whole number of idle loops in [min, max]', () => {
    expect(rollFidgetTarget(cadence, () => 0)).toBe(2);
    expect(rollFidgetTarget(cadence, () => 0.5)).toBe(3);
    expect(rollFidgetTarget(cadence, () => 0.999999)).toBe(4);
    expect(rollFidgetTarget({ minIdleLoops: 3, maxIdleLoops: 3 }, () => 0.7)).toBe(3);
  });
  it('SKA-R7 with 2 fidgets never the same one twice in a row; with 1 always that one; with 0 none', () => {
    expect(pickFidget(['fidget_1', 'fidget_2'], 'fidget_1', () => 0)).toBe('fidget_2');
    expect(pickFidget(['fidget_1', 'fidget_2'], 'fidget_2', () => 0.99)).toBe('fidget_1');
    expect(pickFidget(['fidget_1'], 'fidget_1', () => 0.5)).toBe('fidget_1');
    expect(pickFidget([], null, () => 0)).toBeNull();
  });
  it('SKA-W1-R9 with three fidgets the next one is random and never repeats the last', () => {
    const all = ['fidget_1', 'fidget_2', 'fidget_3'] as const;
    for (let i = 0; i < 50; i++) expect(pickFidget(all, 'fidget_2', Math.random)).not.toBe('fidget_2');
    expect(availableFidgets(3, ['idle', 'fidget_1', 'fidget_2', 'fidget_3'], { ...cfg, fidget1Ms: 1, fidget2Ms: 1, fidget3Ms: 1 })).toEqual(all);
  });
  it('SKA-R1 SKA-R16 available fidgets = profile count, clip in the skeleton, duration configured; a missing clip is inert', () => {
    const clips = [...SNAKE_RIG_ANIMS, 'fidget_1', 'fidget_2'];
    expect(availableFidgets(2, clips, c)).toEqual(['fidget_1', 'fidget_2']);
    expect(availableFidgets(1, clips, c)).toEqual(['fidget_1']);
    expect(availableFidgets(0, clips, c)).toEqual([]);
    expect(availableFidgets(2, [...SNAKE_RIG_ANIMS, 'fidget_2'], c)).toEqual(['fidget_2']);
    expect(availableFidgets(1, [...SNAKE_RIG_ANIMS], c)).toEqual([]);   // capy today: profile 1, no fidget_1 clip until S3
    expect(availableFidgets(1, clips, cfg)).toEqual([]);                 // clip present but no duration configured
  });
  it('SKA-R7 after the target idle loops one fidget plays, returns to idle, and the count restarts; 2 fidgets alternate', () => {
    const env = menu(['fidget_1', 'fidget_2']);
    let m = createSnakeRigMachine(env);
    const played: string[] = [];
    const cycle = cfg.idleMs * 2 + c.fidget1Ms!;
    for (let t = 0; t < cycle * 3; t += 50) {
      const r = stepRigMachine(m, 50, c, env);
      m = r.machine;
      if (r.switched && m.clip.anim !== 'idle') played.push(m.clip.anim);
    }
    expect(played).toEqual(['fidget_1', 'fidget_2', 'fidget_1']);
  });
  it('SKA-R7 fidgets only in context menu, only while idle plays; any other clip restarts the count (decision D1)', () => {
    const env = menu(['fidget_1']);
    let m = createSnakeRigMachine(env);
    m = stepRigMachine(m, cfg.idleMs, c, env).machine;
    expect(m.fidget?.loops).toBe(1);
    m = requestRigClip(m, 'poke', env).machine;
    expect(m.fidget?.loops).toBe(0);
    m = stepRigMachine(m, cfg.pokeMs, c, env).machine;   // poke ends -> idle t = 0
    m = stepRigMachine(m, cfg.idleMs, c, env).machine;   // one loop since the poke: no fidget yet
    expect(m.clip.anim).toBe('idle');
    const run = { ...env, context: 'run' as const };
    let r = createSnakeRigMachine(run);
    for (let i = 0; i < 10; i++) r = stepRigMachine(r, cfg.idleMs, c, run).machine;
    expect(r.clip.anim).toBe('idle');
    const none: SnakeRigMachineEnv = { context: 'menu', fidgets: [], cadence: null, rand: () => 0 };
    let n = createSnakeRigMachine(none);
    for (let i = 0; i < 10; i++) n = stepRigMachine(n, cfg.idleMs, c, none).machine;
    expect(n.clip.anim).toBe('idle');
    expect(n.fidget).toBeNull();
  });
  it('SKA-R4 resetRigMachine leaves dead for idle t = 0 and keeps the last fidget for the no-repeat rule', () => {
    const env = menu(['fidget_1', 'fidget_2']);
    let m = createSnakeRigMachine(env);
    m = { ...m, fidget: { loops: 1, target: 2, last: 'fidget_2' } };
    m = requestRigClip(m, 'dead', env).machine;
    expect(requestRigClip(m, 'celebrate', env).started).toBe(false);
    const back = resetRigMachine(m, env);
    expect(back.clip).toEqual(createSnakeRigState());
    expect(back.fidget).toMatchObject({ loops: 0, last: 'fidget_2' });
  });
});
