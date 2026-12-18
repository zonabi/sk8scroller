import { describe, expect, it } from 'vitest';
import { Coach, GOOD_GRIND, LEARNED, MOST, TIP_SECS, coachDue, freshCoach, parseCoach, taught, type CoachStep } from '../src/game/coach';

const at = (t: number, more: Partial<CoachStep> = {}): CoachStep => ({
  t,
  grinding: false,
  grindTime: 0,
  grindStart: false,
  bail: null,
  ...more,
});
/** A grind from `t` lasting `secs`, ending in a balance fall or not. Returns the time it ended. */
const grind = (c: Coach, t: number, secs: number, fall: boolean): number => {
  c.step(at(t, { grinding: true, grindStart: true }));
  for (let g = 1 / 60; g < secs; g += 1 / 60) c.step(at(t + g, { grinding: true, grindTime: g }));
  c.step(at(t + secs, fall ? { bail: 'balance' } : {}));
  return t + secs;
};

describe('coaching in a run (UI-11)', () => {
  it('shows how to balance when a new player locks on, and keeps it up long enough to read after a fall', () => {
    const c = new Coach(freshCoach());
    expect(c.step(at(1, { grinding: true, grindStart: true }))).toBe(true);
    expect(c.tip).toBe('balance');
    const end = grind(c, 2, 0.9, true); // the new player's grind: 0.9 s and off
    expect(c.tip).toBe('balance');
    c.step(at(end + TIP_SECS - 0.1));
    expect(c.tip).toBe('balance');
    expect(c.step(at(end + TIP_SECS))).toBe(true);
    expect(c.tip).toBeNull();
    expect(c.st.shown.balance).toBe(1); // one showing: a tip still up is not shown again by the next lock-on or by the fall
  });

  it('stops once the player has stayed on three rails', () => {
    const c = new Coach(freshCoach());
    let t = 0;
    for (let i = 0; i < LEARNED; i++) t = grind(c, t + 5, GOOD_GRIND + 0.2, false);
    expect(c.st.good).toBe(LEARNED);
    c.step(at(t + 5, { grinding: true, grindStart: true }));
    expect(c.tip).toBeNull();
    // …and a short grind is not counted
    const d = new Coach(freshCoach());
    grind(d, 0, GOOD_GRIND - 0.3, false);
    expect(d.st.good).toBe(0);
  });

  it('says what a slam was about, a few times, then never again', () => {
    const c = new Coach(freshCoach());
    c.step(at(1, { bail: 'sketchy' }));
    expect(c.tip).toBe('land');
    c.step(at(2, { bail: 'obstacle' }));
    expect(c.tip).toBe('jump');
    let t = 10;
    for (let i = 0; i < 10; i++, t += 10) {
      c.step(at(t, { bail: 'obstacle' }));
      c.step(at(t + 5));
    }
    expect(c.st.shown.jump).toBe(MOST.jump);
    c.step(at(t, { bail: 'obstacle' }));
    expect(c.tip).toBeNull();
  });

  it('has nothing to say to a player who needs none of it', () => {
    expect(coachDue(freshCoach())).toBe(true);
    expect(coachDue(taught(freshCoach()))).toBe(true); // slams still get their tips
    expect(coachDue({ good: LEARNED, shown: { ...MOST } })).toBe(false);
    const c = new Coach(taught(freshCoach()));
    c.step(at(1, { grinding: true, grindStart: true }));
    expect(c.tip).toBeNull();
  });

  it('marks its state for storing only when it changes, and reads back what it stored', () => {
    const c = new Coach(freshCoach());
    c.step(at(1));
    expect(c.dirty).toBe(false);
    c.step(at(2, { bail: 'sketchy' }));
    expect(c.dirty).toBe(true);
    const st = c.take();
    expect(c.dirty).toBe(false);
    expect(parseCoach(JSON.stringify(st))).toEqual(st);
    expect(parseCoach('nonsense')).toEqual(freshCoach());
    expect(parseCoach(null)).toEqual(freshCoach());
  });
});
