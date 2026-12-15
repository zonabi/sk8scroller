import { describe, expect, it } from 'vitest';
import { xpForLevel } from '../src/core/progression';
import { crewBest, migrateSave, peekProgress, progressOf, starCount } from '../src/game/storage';

describe('the save (0.29.0): progress belongs to the skater', () => {
  it('a new player has no progress, the first skater and the first Austin stage', () => {
    const s = migrateSave({});
    expect(s.v).toBe(3);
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
    expect(s.skaters).toEqual({ maria: { xp: 1234, best: 22305, stages: old.stages } });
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
    expect(odd.skaters).toEqual({ rob: { xp: 0, best: 0, stages: {} } });
  });
});
