import { describe, expect, it } from 'vitest';
import { perfBar, type Recording } from '../src/core/replay';

/** A recording with only what the bar reads. `pace` windows are [no step, two or more, over 25 ms, phase, two still in a row]. */
const rec = (perf: Partial<NonNullable<Recording['perf']>> | null): Recording =>
  ({
    perf: perf && {
      frames: 4400,
      fps: 59,
      avgMs: 17,
      p95Ms: 17,
      worstMs: 20,
      slowPct: 0.2,
      cpuMs: 1.5,
      view: '640x360 x1.00 Z4 sideways',
      bootMs: 800,
      boot: '',
      hitches: [],
      raw: { frames: 4460, avgMs: 16.68, p95Ms: 17, worstMs: 20, late: 3 },
      pace: [1, 1, 3, 50, 0],
      paceFields: 5,
      ...perf,
    },
  }) as Recording;

describe('the bar for smoothness (CLAUDE.md, Performance)', () => {
  it('passes a clean 60 Hz run', () => {
    const b = perfBar(rec({}));
    expect(b.verdict).toBe('pass');
    expect(b.why).toEqual([]);
  });
  it('fails on stutter at a steady frame rate: more uneven frames than late ones (the Mac before T-35b)', () => {
    const b = perfBar(rec({ pace: [300, 337, 3, 50, 0] }));
    expect(b.uneven).toBe(false);
    expect(b.verdict).toBe('fail');
  });
  it('fails each of the other three on its own', () => {
    expect(perfBar(rec({ slowPct: 1.3 })).slow).toBe(false);
    expect(perfBar(rec({ cpuMs: 3.1 })).code).toBe(false);
    expect(perfBar(rec({ raw: { frames: 4460, avgMs: 16.9, p95Ms: 17, worstMs: 20, late: 3 } })).clock).toBe(false);
  });
  it('allows the clock 0.05 ms either side of the beat, on a 60 Hz and on a 120 Hz screen', () => {
    expect(perfBar(rec({ raw: { frames: 4460, avgMs: 16.72, p95Ms: 17, worstMs: 20, late: 3 } })).clock).toBe(true);
    expect(perfBar(rec({ raw: { frames: 9000, avgMs: 8.34, p95Ms: 9, worstMs: 12, late: 0 }, pace: [4000, 0, 0, 50, 0] })).verdict).toBe(
      'pass',
    );
  });
  it('names a run the device held to 30 as held, not failed (Low Power Mode, 2026-12-15)', () => {
    const b = perfBar(rec({ fps: 23, slowPct: 100, cpuMs: 2.4, raw: { frames: 2300, avgMs: 43, p95Ms: 50, worstMs: 80, late: 2300 } }));
    expect(b.held).toBe(true);
    expect(b.verdict).toBe('held');
  });
  it('a slow run with our code over budget is ours, not the device', () => {
    expect(perfBar(rec({ fps: 25, slowPct: 90, cpuMs: 9 })).verdict).toBe('fail');
  });
  it('says partial for a recording from before the frame clock, and no data for one with no measurements', () => {
    expect(perfBar(rec({ raw: undefined, pace: undefined })).verdict).toBe('partial');
    expect(perfBar(rec(null)).verdict).toBe('no data');
  });
});
