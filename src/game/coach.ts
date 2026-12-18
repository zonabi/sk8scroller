/**
 * Coaching in a real run (UI-11, 0.36.0): the three things a new player gets wrong, said at the moment they go wrong.
 *
 * Why: the first tester who was new to the game (2026-12-16, an iPhone, AUSTIN 1) took 213 s and 26 slams to finish, 24 of
 * them before the first checkpoint: fell off rails in 0.8–1.8 s, half the time without touching the balance buttons and
 * twice holding one down, started tricks too late to land them, rolled into barriers. The how-to card says all of it and
 * the tutorial teaches it; a new player can skip both, and this one plainly had. After that stretch: 2 slams in the rest
 * of the stage (S18 in docs/PLAYTEST.md).
 *
 * So a run shows a tip when the player meets the thing: how to balance each time they lock on to a rail (until they have
 * stayed on three), and after a slam what caused it (a few times each, then never again). Looks only: nothing here reaches
 * the rules, a recording does not know about it, and a bot or a replay never sees one.
 *
 * The policy is plain functions and one small class (tested in tests/coach.test.ts); only loadCoach / saveCoach touch the browser.
 */
export type TipId = 'balance' | 'land' | 'jump';
export const TIPS: readonly TipId[] = ['balance', 'land', 'jump'];
export const COACH_KEY = 'sk8scroller.coach';

export interface CoachState {
  /** Rails stayed on for GOOD_GRIND seconds or more, up to LEARNED. */
  good: number;
  /** How many times each tip has been shown. */
  shown: Record<TipId, number>;
  /** How many times the run has been held still to show the balance meter working (DEMOS at most). Absent before 0.37.0: none. */
  demos?: number;
}
/** A grind this long (the tutorial's own balance lesson asks the same) shows the player can stay on. */
export const GOOD_GRIND = 1.5;
/** That many of them and the balance tip is not shown again. */
export const LEARNED = 3;
/** A tip is not shown more often than this, learned or not: it must never become furniture. */
export const MOST: Record<TipId, number> = { balance: 12, land: 4, jump: 3 };
/**
 * The balance demo (UI-12, his idea): the first time a new player lands on a rail the run holds still and the meter is shown
 * working — the needle drifting, the button that brings it back. Once more on the rail after their first fall off one, if they
 * have not yet stayed on any; never after that.
 */
export const DEMOS = 2;
/** Seconds a tip stays up once shown, so that it can be read: a new player's grind lasts under a second. */
export const TIP_SECS = 3.2;

export const freshCoach = (): CoachState => ({ good: 0, shown: { balance: 0, land: 0, jump: 0 } });
/** The player finished the tutorial: they have been taught balance, and shown they can do it. */
export const taught = (st: CoachState): CoachState => ({ ...st, good: LEARNED });

const count = (v: unknown): number => Math.max(0, Math.floor(Number(v) || 0));
export function parseCoach(raw: string | null): CoachState {
  if (!raw) return freshCoach();
  try {
    const v = JSON.parse(raw) as { good?: unknown; shown?: Partial<Record<TipId, unknown>> } | null;
    if (!v || typeof v !== 'object') return freshCoach();
    const st: CoachState = {
      good: count(v.good),
      shown: { balance: count(v.shown?.balance), land: count(v.shown?.land), jump: count(v.shown?.jump) },
    };
    const demos = count((v as { demos?: unknown }).demos);
    if (demos) st.demos = demos;
    return st;
  } catch {
    return freshCoach();
  }
}
const wants = (st: CoachState, id: TipId): boolean => st.shown[id] < MOST[id] && (id !== 'balance' || st.good < LEARNED);
/** Is there anything left to say to this player? When not, a run does not build the coach at all. */
export const coachDue = (st: CoachState): boolean => TIPS.some(id => wants(st, id));

/** What the coach needs of a sim step: the clock, whether the skater is on a rail and for how long, and the step's slam if any. */
export interface CoachStep {
  t: number;
  grinding: boolean;
  grindTime: number;
  grindStart: boolean;
  bail: 'obstacle' | 'balance' | 'sketchy' | 'stairs' | null;
}

export class Coach {
  /** The tip on screen, if any. */
  tip: TipId | null = null;
  /** True when `st` changed since it was last taken with `take()`: the caller stores it. */
  dirty = false;
  /** Set by a step on which the balance demo should start; the caller holds the run still, plays it and clears this. */
  demo = false;
  private until = 0;
  private counted = false;
  private fell = false;
  constructor(public st: CoachState) {}

  private show(id: TipId, t: number): void {
    if (!wants(this.st, id)) return;
    // the same tip still up is the same showing: a rail hopped on to again a second later is not a new one
    if (this.tip !== id) {
      this.st = { ...this.st, shown: { ...this.st.shown, [id]: this.st.shown[id] + 1 } };
      this.dirty = true;
    }
    this.tip = id;
    this.until = t + TIP_SECS;
  }

  /** Call once after every sim step. Returns true when the tip on screen changed. */
  step(e: CoachStep): boolean {
    const was = this.tip;
    if (this.tip && e.t >= this.until) this.tip = null;
    if (e.grindStart) {
      this.counted = false;
      this.show('balance', e.t);
      const demos = this.st.demos ?? 0;
      if (wants(this.st, 'balance') && this.st.good === 0 && demos < DEMOS && (demos === 0 || this.fell)) {
        this.st = { ...this.st, demos: demos + 1 };
        this.dirty = true;
        this.demo = true;
        this.fell = false;
      }
    }
    if (e.grinding) {
      if (this.tip === 'balance') this.until = Math.max(this.until, e.t + 0.6); // up for as long as they are on the rail
      if (!this.counted && e.grindTime >= GOOD_GRIND) {
        this.counted = true;
        if (this.st.good < LEARNED) {
          this.st = { ...this.st, good: this.st.good + 1 };
          this.dirty = true;
        }
      }
    }
    // what a slam was about. Falling off a rail leaves (or puts) the balance tip up: that is when there is time to read it
    if (e.bail === 'balance') {
      this.fell = true;
      this.show('balance', e.t);
    } else if (e.bail === 'sketchy') this.show('land', e.t);
    else if (e.bail === 'obstacle' || e.bail === 'stairs') this.show('jump', e.t); // T-41: a stair rolled down is one to jump
    return this.tip !== was;
  }
  take(): CoachState {
    this.dirty = false;
    return this.st;
  }
}

export function loadCoach(): CoachState {
  try {
    return parseCoach(localStorage.getItem(COACH_KEY));
  } catch {
    return freshCoach();
  }
}
export function saveCoach(st: CoachState): void {
  try {
    localStorage.setItem(COACH_KEY, JSON.stringify(st));
  } catch {
    /* private mode */
  }
}
