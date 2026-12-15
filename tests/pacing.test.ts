import { describe, expect, it } from 'vitest';
import { snapDelta } from '../src/game/pacing';

const DT = 1 / 60;

/**
 * The game's loop as GameScene runs it, fed by a browser's frame clock: timestamps (rounded to `clockMs` when the browser
 * does that), the engine's 10-frame average, then the accumulator from 0. Returns how many frames took no step or two.
 */
function uneven(
  hz: number,
  clockMs: number,
  tolMs: number,
  late: number[] = [],
  t0 = 137.3,
): { zero: number; many: number; steps: number } {
  const hist = Array<number>(10).fill(1000 / hz);
  let seed = 7919,
    t = t0,
    prev = Math.round(t),
    acc = 0,
    zero = 0,
    many = 0,
    steps = 0;
  // two seconds of frames first (the menu, the title card), then the run starts and sets the accumulator to 0, as startRun does
  for (let i = -120; i < 60 * 60; i++) {
    if (i === 0) acc = zero = many = steps = 0;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    // a real frame lands within a few hundredths of a millisecond of its beat, not on it
    t += 1000 / hz + (late.includes(i) ? 1000 / hz : 0) + (seed / 4294967296 - 0.5) * 0.05;
    const stamp = clockMs ? Math.round(t / clockMs) * clockMs : t;
    hist[(i + 120) % 10] = stamp - prev;
    prev = stamp;
    const smoothed = hist.reduce((a, b) => a + b) / 10;
    acc += snapDelta(smoothed / 1000, DT, tolMs);
    let n = 0;
    while (acc >= DT) {
      acc -= DT;
      n++;
    }
    steps += n;
    if (n === 0) zero++;
    else if (n > 1) many++;
  }
  return { zero, many, steps };
}

describe('frame pacing (T-35b)', () => {
  it('snaps a frame near a whole step, half a step or two steps, and leaves the rest alone', () => {
    expect(snapDelta(0.0166, DT, 1)).toBe(DT);
    expect(snapDelta(0.0167, DT, 1)).toBe(DT);
    expect(snapDelta(0.0083, DT, 1)).toBe(DT / 2);
    expect(snapDelta(0.0334, DT, 1)).toBe(DT * 2);
    expect(snapDelta(0.0183, DT, 1)).toBe(0.0183); // ten frames after one late frame: the lost time is still handed on
    expect(snapDelta(1 / 75, DT, 1)).toBe(1 / 75);
    expect(snapDelta(1 / 144, DT, 1)).toBe(1 / 144);
    expect(snapDelta(0.0166, DT, 0)).toBe(0.0166); // off
  });
  it('a 60 Hz screen with a whole-millisecond clock stutters without it and not with it', () => {
    // how bad it is depends on where in a millisecond the run happens to start: from nothing to eight a second
    let worst = 0,
      rough = 0;
    for (let k = 0; k < 20; k++) {
      const t0 = 100 + k * 0.959,
        before = uneven(60, 1, 0, [], t0),
        after = uneven(60, 1, 1, [], t0);
      worst = Math.max(worst, before.zero + before.many);
      if (before.zero + before.many > 60) rough++;
      expect(after.zero + after.many, `start ${k}`).toBe(0);
      expect(after.steps).toBe(3600);
    }
    expect(worst).toBeGreaterThan(400); // his Mac in Safari: 637 in 73 s
    expect(rough).toBeGreaterThan(5);
  });
  it('holds on screens a hair off 60 Hz, with a fine clock or a coarse one', () => {
    for (const hz of [59.94, 59.98, 60.02])
      for (const clock of [0, 1]) {
        const r = uneven(hz, clock, 1);
        expect(r.zero + r.many, `${hz} Hz, clock ${clock}`).toBe(0);
      }
  });
  it('a 120 Hz screen steps on every other frame, never twice', () => {
    const r = uneven(120, 0, 1);
    expect(r.many).toBe(0);
    expect(r.zero).toBe(1800);
    expect(r.steps).toBe(1800);
  });
  it('still catches up after late frames: no step is lost', () => {
    const r = uneven(60, 1, 1, [500, 1700, 1701]);
    expect(r.steps).toBeGreaterThanOrEqual(3602);
    expect(r.steps).toBeLessThanOrEqual(3603);
    expect(r.many).toBeLessThanOrEqual(3);
  });
});
