import { describe, expect, it } from 'vitest';
import json from '../../config/balance.json';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import { capyDie, capyEat, capyPose, createCapyAnim } from '../../src/game/art/capyPose';

const cfg = parseGameBalance(structuredClone(json)).ui.capy;
const rnd = (): number => 0; // blink gap = blinkMinGapMs

describe('ART-001 capy pose', () => {
  it('ART-001 balance has ui.capy timings', () => {
    expect(cfg.eatOpenMs).toBeGreaterThan(0);
    expect(cfg.blinkMaxGapMs).toBeGreaterThanOrEqual(cfg.blinkMinGapMs);
  });

  it('ART-001 idle breathes and blinks on schedule', () => {
    let st = createCapyAnim(0, cfg, rnd);
    expect(st.nextBlinkAt).toBe(cfg.blinkMinGapMs);
    const a = capyPose(st, cfg.breathPeriodMs / 4, cfg, rnd);
    expect(a.pose.expression).toBe('idle');
    expect(a.pose.scaleY).toBeCloseTo(1 + cfg.breathAmp);
    const b = capyPose(st, cfg.blinkMinGapMs + 1, cfg, rnd);
    expect(b.pose.expression).toBe('idle_blink');
    st = b.state;
    const c = capyPose(st, cfg.blinkMinGapMs + cfg.blinkMs + 1, cfg, rnd);
    expect(c.pose.expression).toBe('idle');
    expect(c.state.nextBlinkAt).toBe(cfg.blinkMinGapMs + cfg.blinkMs + 1 + cfg.blinkMinGapMs);
  });

  it('ART-001 eat plays open, chew, then idle', () => {
    const st = capyEat(createCapyAnim(0, cfg, rnd), 100);
    const open = capyPose(st, 101, cfg, rnd).pose;
    expect(open.expression).toBe('eat_open');
    expect(open.scaleX).toBe(cfg.gulpScaleX);
    expect(capyPose(st, 100 + cfg.eatOpenMs + 1, cfg, rnd).pose.expression).toBe('eat_chew');
    const done = capyPose(st, 100 + cfg.eatOpenMs + cfg.eatChewMs + 1, cfg, rnd);
    expect(done.state.mode).toBe('idle');
  });

  it('ART-001 dead droops and ignores eat', () => {
    const st = capyDie(createCapyAnim(0, cfg, rnd), 0);
    expect(capyEat(st, 10)).toBe(st);
    const end = capyPose(st, cfg.deadDroopMs * 2, cfg, rnd).pose;
    expect(end).toMatchObject({ expression: 'dead', rotationDeg: -cfg.deadRotDeg, dy: cfg.deadDropPx });
  });

});

describe('ART-003 snake tongue pose', () => {
  const sn = (now = 0) => createCapyAnim(now, cfg, rnd, 'snake');
  const gapMs = cfg.tongueMinGapMs; // rnd = 0

  it('ART-003 snake idle flicks the tongue on schedule, then reschedules', () => {
    const st = sn();
    expect(st.nextTongueAt).toBe(gapMs);
    expect(capyPose(st, gapMs - 1, cfg, rnd).pose.expression).toBe('idle');
    const on = capyPose(st, gapMs + 1, cfg, rnd);
    expect(on.pose.expression).toBe('idle_tongue');
    const done = capyPose(on.state, gapMs + cfg.tongueMs + 1, cfg, rnd);
    expect(done.pose.expression).toBe('idle');
    expect(done.state.nextTongueAt).toBe(gapMs + cfg.tongueMs + 1 + gapMs);
  });

  it('ART-003 snake shows eat_tongue right after the chew ends, once', () => {
    const t = 100 + cfg.eatOpenMs + cfg.eatChewMs + 1;
    const st = capyEat(sn(), 100);
    const a = capyPose(st, t, cfg, rnd);
    expect(a.state.mode).toBe('idle');
    expect(a.pose.expression).toBe('eat_tongue');
    expect(capyPose(a.state, t + cfg.tongueMs - 1, cfg, rnd).pose.expression).toBe('eat_tongue');
    expect(capyPose(a.state, t + cfg.tongueMs + 1, cfg, rnd).pose.expression).toBe('idle');
  });

  it('ART-003 snake dead hangs the tongue', () => {
    const st = capyDie(sn(), 0);
    expect(capyPose(st, 10, cfg, rnd).pose.expression).toBe('dead_tongue');
  });

  it('ART-003 capy skin never shows a tongue', () => {
    const st = createCapyAnim(0, cfg, rnd, 'capy');
    expect(capyPose(st, gapMs + 1, cfg, rnd).pose.expression).toBe('idle');
    expect(capyPose(capyDie(st, 0), 1, cfg, rnd).pose.expression).toBe('dead');
  });

  it('ART-003 snake keeps breath', () => {
    expect(capyPose(sn(), cfg.breathPeriodMs / 4, cfg, rnd).pose.scaleY).toBeCloseTo(1 + cfg.breathAmp);
  });
});
