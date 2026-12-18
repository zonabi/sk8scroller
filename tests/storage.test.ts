import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../src/core/progression';
import {
  crewBest,
  loadSave,
  migrateSave,
  peekProgress,
  progressOf,
  readSave,
  starCount,
  useSaveStore,
  writeSave,
} from '../src/game/storage';

describe('the save (0.29.0): progress belongs to the skater', () => {
  it('a new player has no progress, the first skater and the first Austin stage', () => {
    const s = migrateSave({});
    expect(s.v).toBe(4);
    expect(s.skaterId).toBe('cruz');
    expect(s.skaters).toEqual({});
    expect([s.course, s.stage]).toEqual(['stage', 'atx1']);
    expect(peekProgress(s)).toEqual({ xp: 0, best: 0, stages: {} });
    expect(s.skaters).toEqual({}); // reading adds nothing
    expect(crewBest(s)).toEqual({ best: 0, id: '' });
  });

  it('a save from before goes to the skater it had picked, under the name they have now', () => {
    const old = {
      v: 2,
      stageSet: 2,
      xp: 1234,
      best: 22305,
      skaterId: 'nova',
      mute: true,
      lefty: true,
      seenHow: true,
      course: 'stage',
      stage: 'nyc2',
      stages: { atx1: { stars: 2, best: 9000, got: [true, false, true] } },
    };
    const s = migrateSave(old);
    expect(s.skaterId).toBe('maria');
    // T-27f: no bails · score · pick-ups become no restarts · pick-ups · score, and the flawless run is a crown (and the first star)
    expect(s.skaters).toEqual({
      maria: { xp: 1234, best: 22305, stages: { atx1: { stars: 2, best: 9000, got: [true, true, false], crown: true } } },
    });
    expect([s.mute, s.lefty, s.seenHow, s.tilt, s.course, s.stage]).toEqual([true, true, true, false, 'stage', 'nyc2']);
    expect('xp' in s || 'best' in s || 'stages' in s).toBe(false);
    expect(crewBest(s)).toEqual({ best: 22305, id: 'maria' });
    expect(starCount(peekProgress(s), ['atx1', 'atx2'])).toBe(2);
    // the other three start fresh
    expect(peekProgress(s, 'cruz').xp).toBe(0);
  });

  it('keeps the level of a save from before the XP curve changed (P-11), and drops stars from an older set of stages', () => {
    const s = migrateSave({ xp: 400, best: 10, skaterId: 'tank', stageSet: 1, stages: { stage1: { stars: 3, best: 5 } } });
    expect(s.skaterId).toBe('shea');
    expect(s.skaters.shea.xp).toBe(xpForLevel(2)); // 400 XP was level 2 on the old curve
    expect(s.skaters.shea.stages).toEqual({});
  });

  it('a save of today comes back as it was, whatever else is in it', () => {
    const now = migrateSave({ v: 2, stageSet: 2, xp: 500, best: 7, skaterId: 'rob', stages: {} });
    progressOf(now, 'cruz').best = 99;
    const again = migrateSave(JSON.parse(JSON.stringify(now)));
    expect(again).toEqual(now);
    expect(crewBest(again)).toEqual({ best: 99, id: 'cruz' });
    const odd = migrateSave({
      v: 3,
      stageSet: 2,
      skaterId: 7,
      course: 'moon',
      stage: 3,
      skaters: { dex: { xp: 'lots', best: -4 }, shea: null },
    });
    expect(odd.skaterId).toBe('cruz');
    expect([odd.course, odd.stage]).toEqual(['stage', 'atx1']);
    // T-41: the PLAZA test course is a course a save can name
    expect(migrateSave({ ...JSON.parse(JSON.stringify(now)), course: 'plaza' }).course).toBe('plaza');
    expect(odd.skaters).toEqual({ rob: { xp: 0, best: 0, stages: {} } });
  });
});

/** ER-D3: a save as each version of the game wrote it, and what today's game makes of it. */
const FIXTURES: { name: string; stored: Record<string, unknown>; skater: string; level: number; best: number; stars: number }[] = [
  // 0.9: before the XP curve changed (no `v`), one XP and best for everyone, no stages
  {
    name: 'v1 (to 0.10)',
    stored: { xp: 400, best: 5200, skaterId: 'rio', tilt: false, mute: true, seenHow: true },
    skater: 'cruz',
    level: 2,
    best: 5200,
    stars: 0,
  },
  // 0.26–0.28: v2, stage results on set 2, the crew's old names
  {
    name: 'v2 (0.11–0.28)',
    stored: {
      v: 2,
      stageSet: 2,
      xp: xpForLevel(4) + 10,
      best: 81000,
      skaterId: 'nova',
      course: 'stage',
      stage: 'nyc2',
      lefty: true,
      stages: { stage1: { stars: 2, best: 30000, got: [true, true, false] }, atx1: { stars: 3, best: 40000 } },
    },
    skater: 'maria',
    level: 4,
    best: 81000,
    stars: 5,
  },
  // 0.25: v2 on the first stage set — its stars are for streets that are gone
  {
    name: 'v2, stage set 1 (0.25)',
    stored: { v: 2, stageSet: 1, xp: xpForLevel(3), best: 900, skaterId: 'dex', stages: { stage1: { stars: 3, best: 900 } } },
    skater: 'rob',
    level: 3,
    best: 900,
    stars: 0,
  },
  // 0.29: v3, progress per skater
  {
    name: 'v3 (0.29)',
    stored: {
      v: 3,
      stageSet: 2,
      skaterId: 'shea',
      course: 'street',
      stage: 'atx1',
      skaters: {
        shea: { xp: xpForLevel(5), best: 12, stages: { nyc3: { stars: 1, best: 12, got: [false, true, false] } } },
        cruz: { xp: 3, best: 99, stages: {} },
      },
    },
    skater: 'shea',
    level: 5,
    best: 12,
    stars: 1,
  },
];
describe('the save through the versions (ER-D3)', () => {
  for (const f of FIXTURES)
    it(`${f.name}: the level, best and stars earned are still there`, () => {
      const s = migrateSave(JSON.parse(JSON.stringify(f.stored)));
      expect(s.skaterId).toBe(f.skater);
      const p = peekProgress(s);
      expect(p.xp).toBeGreaterThanOrEqual(xpForLevel(f.level));
      expect(p.xp).toBeLessThan(xpForLevel(f.level + 1));
      expect(p.best).toBe(f.best);
      expect(starCount(p, ['stage1', 'nyc2', 'nyc3', 'atx1', 'atx2', 'atx3'])).toBe(f.stars);
      // and it is stable: today's save read again is itself
      expect(migrateSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    });
  it('a stage result is read field by field: nothing malformed reaches the menu', () => {
    const s = migrateSave({
      v: 3,
      stageSet: 2,
      skaterId: 'cruz',
      skaters: {
        cruz: {
          xp: 1,
          best: 1,
          stages: {
            a: { stars: 9, best: -3 },
            b: 'three',
            c: null,
            d: { stars: 1, best: 50, got: [1, 0, 'yes'] },
            e: { stars: 2.7, best: '9', got: [true] },
          },
        },
      },
    });
    expect(s.skaters.cruz.stages).toEqual({
      a: { stars: 3, best: 0 },
      d: { stars: 2, best: 50, got: [true, true, false], crown: true }, // a v3 save: its stars move to the ladder's places
      e: { stars: 2, best: 0 },
    });
    // a v4 save is read as it stands, and its crown only when it is plainly there
    const v4 = migrateSave({
      v: 4,
      stageSet: 2,
      skaters: { cruz: { stages: { a: { got: [true, false, true], crown: 1 }, b: { got: [false, true, false], crown: true } } } },
    });
    expect(v4.skaters.cruz.stages).toEqual({
      a: { stars: 2, best: 0, got: [true, false, true] },
      b: { stars: 1, best: 0, got: [false, true, false], crown: true },
    });
    expect(migrateSave({ v: 3, stageSet: 2, skaters: { cruz: { stages: [1, 2] } } }).skaters.cruz.stages).toEqual({});
  });
  it('what cannot be read, or is about to be rewritten in a new shape, is put aside first', () => {
    expect(readSave(null)).toEqual({ save: migrateSave({}) });
    expect(readSave('{"v":2,"xp":5').keep).toEqual({ suffix: '.bad', text: '{"v":2,"xp":5' });
    expect(readSave('[1]').keep?.suffix).toBe('.bad');
    expect(readSave('"hello"').save).toEqual(migrateSave({}));
    const v2 = JSON.stringify(FIXTURES[1].stored);
    expect(readSave(v2).keep).toEqual({ suffix: '.v2', text: v2 });
    expect(readSave(JSON.stringify(FIXTURES[0].stored)).keep?.suffix).toBe('.v1');
    expect(readSave(JSON.stringify(migrateSave(FIXTURES[1].stored))).keep).toBeUndefined();
  });
  it('the save goes through whatever store it is given (the iOS build hands in its own), and a store that throws costs nothing', () => {
    const kept = new Map<string, string>();
    useSaveStore({ get: k => kept.get(k) ?? null, set: (k, v) => void kept.set(k, v) });
    try {
      const KEY = 'sk8scroller.save.v1',
        v2 = JSON.stringify(FIXTURES[1].stored);
      kept.set(KEY, v2);
      const s = loadSave();
      expect(s.skaterId).toBe('maria');
      expect(kept.get(KEY + '.v2')).toBe(v2);
      progressOf(s).best = 123456;
      writeSave(s);
      expect(peekProgress(loadSave()).best).toBe(123456);
      expect(kept.get(KEY + '.v2')).toBe(v2); // the copy put aside is never overwritten
      kept.set(KEY, 'not json');
      expect(loadSave()).toEqual(migrateSave({}));
      expect(kept.get(KEY + '.bad')).toBe('not json');
      useSaveStore({
        get: () => {
          throw new Error('no storage');
        },
        set: () => {
          throw new Error('no storage');
        },
      });
      expect(loadSave()).toEqual(migrateSave({}));
      writeSave(s);
    } finally {
      useSaveStore(null);
    }
  });
});
