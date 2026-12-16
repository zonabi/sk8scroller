import { describe, expect, it } from 'vitest';
import { BAR, BEAT, cuesOf, hz, introScore } from '../src/cine/score';

// the intro's shots as they stood at revision 8 (35.9 s): the score reads only ids and lengths
const SHOTS = [
  ['S01', 4.6],
  ['S02', 1.4],
  ['S03a', 0.5],
  ['S03b', 0.5],
  ['S03c', 0.5],
  ['S04', 2],
  ['S05', 2],
  ['S06', 2],
  ['S07', 2],
  ['S08', 2.4],
  ['S09', 13],
  ['S10', 1.8],
  ['S11', 3.2],
].map(([id, dur]) => ({ id: id as string, dur: dur as number }));

describe("the intro's score (src/cine/score.ts)", () => {
  const cues = cuesOf(SHOTS),
    ev = introScore(cues),
    at = (v: string, t: number): boolean => ev.some(e => e.v === v && Math.abs(e.t - t) < 0.002);
  it('is in time order and inside the film', () => {
    expect(ev.length).toBeGreaterThan(200);
    for (let i = 1; i < ev.length; i++) expect(ev[i].t).toBeGreaterThanOrEqual(ev[i - 1].t);
    expect(ev[0].t).toBeGreaterThanOrEqual(0);
    expect(ev[ev.length - 1].t).toBeLessThan(cues.total);
  });
  it('puts a ratchet where each buckle shot punches in, and a scratch into each name card', () => {
    expect(at('click', 4.6 + 1.4 * 0.5)).toBe(true);
    for (const t of [6, 6.5, 7]) expect(at('click', t + 0.5 * 0.35)).toBe(true);
    for (const t of [7.5, 9.5, 11.5, 13.5]) {
      expect(at('scratch', t - 0.11)).toBe(true);
      expect(at('kick', t)).toBe(true);
    }
  });
  it('drops the beat out for the rail and brings it in on the pull-out, two beats into the street', () => {
    const drums = ev.filter(e => (e.v === 'kick' || e.v === 'hat') && e.t > 15.6 && e.t < 17.9 - BEAT);
    expect(drums).toEqual([]);
    expect(at('clank', 15.5 + 2.4 * 0.25)).toBe(true);
    expect(at('crash', 17.9 + BEAT * 2)).toBe(true);
    expect(at('kick', 17.9 + BEAT * 2 + BAR)).toBe(true);
  });
  it('leaves the air silent: no drum in the last half second before the freeze, then the held chord', () => {
    expect(ev.filter(e => ['kick', 'snare', 'hat', 'ohat'].includes(e.v) && e.t > 30.4 && e.t < 30.9)).toEqual([]);
    expect(ev.filter(e => e.v === 'keys' && Math.abs(e.t - 30.9) < 0.002).length).toBe(4);
  });
  it('follows a retime: a longer first shot moves everything after it', () => {
    const later = introScore(cuesOf(SHOTS.map(s => (s.id === 'S01' ? { ...s, dur: s.dur + 1 } : s))));
    expect(later.some(e => e.v === 'clank' && Math.abs(e.t - (16.5 + 0.6)) < 0.002)).toBe(true);
  });
  it('knows its notes', () => {
    expect(hz('A4')).toBeCloseTo(440);
    expect(hz('A1')).toBeCloseTo(55);
    expect(hz('C4')).toBeCloseTo(261.63, 1);
  });
});
