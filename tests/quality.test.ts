import { describe, expect, it } from 'vitest';
import { HELD_RUNS, Z_MAX, cleanRunsNeeded, deviceHeld, parseZCap, zCapAfterRun, type RunPerf, type ZCap } from '../src/game/quality';

const run = (z: number, slowShare: number, more: Partial<RunPerf> = {}): RunPerf => ({
  runMs: 60000,
  slowMs: 60000 * slowShare,
  z,
  bot: false,
  ...more,
});
/** Play `n` runs with the same slow share at whatever Z the cap allows (as a reload between runs would). */
const play = (cap: ZCap | null, n: number, slowShare: number, deviceZ = Z_MAX): ZCap | null => {
  for (let i = 0; i < n; i++) cap = zCapAfterRun(cap, run(Math.min(deviceZ, cap?.z ?? Z_MAX), slowShare));
  return cap;
};

describe('picture sharpness cap (ER-P4)', () => {
  it('steps down one level after a slow run, and never below 2', () => {
    expect(zCapAfterRun(null, run(4, 0.5))).toEqual({ z: 3, clean: 0, fails: 1 });
    expect(zCapAfterRun({ z: 3, clean: 2, fails: 1 }, run(3, 0.5))).toEqual({ z: 2, clean: 0, fails: 2 });
    const floor: ZCap = { z: 2, clean: 0, fails: 2 };
    expect(zCapAfterRun(floor, run(2, 0.9))).toBe(floor);
  });

  it('ignores bot runs and runs too short to judge', () => {
    expect(zCapAfterRun(null, run(4, 0.9, { bot: true }))).toBeNull();
    expect(zCapAfterRun(null, { runMs: 5000, slowMs: 5000, z: 4, bot: false })).toBeNull();
    const cap: ZCap = { z: 3, clean: 2, fails: 1 };
    expect(zCapAfterRun(cap, run(3, 0, { bot: true }))).toBe(cap);
  });

  it('climbs back after three clean runs: one bad run is not for ever', () => {
    let cap = zCapAfterRun(null, run(4, 0.5));
    cap = play(cap, 2, 0.01);
    expect(cap).toEqual({ z: 3, clean: 2, fails: 1 });
    cap = play(cap, 1, 0.01);
    expect(cap).toEqual({ z: 4, clean: 0, fails: 1 });
    // back at full sharpness and holding it: nothing more changes
    expect(play(cap, 10, 0.01)).toEqual({ z: 4, clean: 0, fails: 1 });
  });

  it('a run that is neither slow nor clean breaks the streak without stepping down', () => {
    expect(zCapAfterRun({ z: 3, clean: 2, fails: 1 }, run(3, 0.15))).toEqual({ z: 3, clean: 0, fails: 1 });
  });

  it('a device that keeps failing waits twice as long each time, so it settles', () => {
    expect([1, 2, 3, 4, 5, 9].map(cleanRunsNeeded)).toEqual([3, 6, 12, 24, 24, 24]);
    // a device that is clean at Z3 and slow at Z4
    const weak = (cap: ZCap | null): ZCap | null => zCapAfterRun(cap, run(cap?.z ?? Z_MAX, (cap?.z ?? Z_MAX) >= 4 ? 0.5 : 0));
    let cap: ZCap | null = null,
      slowRuns = 0;
    for (let i = 0; i < 100; i++) {
      if ((cap?.z ?? Z_MAX) >= 4) slowRuns++;
      cap = weak(cap);
    }
    // tries at runs 1, 5, 12, 25, 50, 75, 100: seven slow runs in a hundred, where stepping straight back up would be one in four
    expect(slowRuns).toBe(7);
    expect(cap!.fails).toBe(7);
  });

  it('only a run drawn at the cap counts toward raising it', () => {
    // the screen itself only supports Z2: clean runs there say nothing about Z3
    expect(play({ z: 3, clean: 0, fails: 1 }, 5, 0, 2)).toEqual({ z: 3, clean: 0, fails: 1 });
  });

  it('reads what the first version stored (a bare number) and rejects rubbish', () => {
    expect(parseZCap('3')).toEqual({ z: 3, clean: 0, fails: 1 });
    expect(parseZCap('2')).toEqual({ z: 2, clean: 0, fails: 1 });
    expect(parseZCap('4')).toBeNull();
    expect(parseZCap('9')).toBeNull();
    expect(parseZCap(null)).toBeNull();
    expect(parseZCap('{oops')).toBeNull();
    expect(parseZCap('{"z":7}')).toBeNull();
    expect(parseZCap(JSON.stringify({ z: 3, clean: 2, fails: 1 }))).toEqual({ z: 3, clean: 2, fails: 1 });
    expect(parseZCap('{"z":3}')).toEqual({ z: 3, clean: 0, fails: 0 });
  });

  // ER-P4a: his iPhone in Low Power Mode, 2026-12-16 — 23–25 fps for whole runs, 100% slow, our code 2.1–2.7 ms
  const held = (z: number): RunPerf => run(z, 1, { codeMs: 2.4 });
  it('a run the device held back (every frame slow, our code inside budget) is not evidence about the picture', () => {
    expect(deviceHeld(held(3))).toBe(true);
    expect(deviceHeld(run(3, 1, { codeMs: 4.2 }))).toBe(false); // our own code is the cause: that is not the device's state
    expect(deviceHeld(run(3, 0.6, { codeMs: 2 }))).toBe(false); // some frames on time: too slow for this sharpness
    expect(deviceHeld(run(3, 1))).toBe(false); // nothing measured: as before
    // no step down, and no step-down counted
    expect(zCapAfterRun(null, held(3))).toEqual({ z: Z_MAX, clean: 0, fails: 0, held: 1 });
    // the clean runs already counted are kept, and the next clean one finishes the climb
    const cap = zCapAfterRun({ z: 2, clean: 2, fails: 1 }, held(2));
    expect(cap).toEqual({ z: 2, clean: 2, fails: 1, held: 1 });
    expect(zCapAfterRun(cap, run(2, 0.01, { codeMs: 1.5 }))).toEqual({ z: 3, clean: 0, fails: 1 });
  });

  it('a device held run after run is stepped down once, without counting it as a failure', () => {
    let cap: ZCap | null = null;
    for (let i = 0; i < HELD_RUNS - 1; i++) cap = zCapAfterRun(cap, held(3));
    expect(cap).toEqual({ z: Z_MAX, clean: 0, fails: 0, held: HELD_RUNS - 1 });
    cap = zCapAfterRun(cap, held(3));
    expect(cap).toEqual({ z: 2, clean: 0, fails: 0 });
    expect(cleanRunsNeeded(cap!.fails)).toBe(3);
    // one ordinary run between them ends the streak
    let c2: ZCap | null = null;
    for (let i = 0; i < HELD_RUNS - 1; i++) c2 = zCapAfterRun(c2, held(3));
    c2 = zCapAfterRun(c2, run(3, 0.01, { codeMs: 1.5 }));
    expect(c2).toEqual({ z: Z_MAX, clean: 0, fails: 0 });
    expect(zCapAfterRun(c2, held(3))).toEqual({ z: Z_MAX, clean: 0, fails: 0, held: 1 });
  });

  it('the streak survives being stored', () => {
    expect(parseZCap(JSON.stringify({ z: 3, clean: 1, fails: 1, held: 2 }))).toEqual({ z: 3, clean: 1, fails: 1, held: 2 });
    expect(parseZCap(JSON.stringify({ z: 3, clean: 1, fails: 1 }))).toEqual({ z: 3, clean: 1, fails: 1 });
  });
});
