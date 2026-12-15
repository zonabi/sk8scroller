import { legacyLevelForXp, xpForLevel } from '../core/progression';
import { skaterIdNow } from '../core/skaters';

/**
 * What one skater has earned (0.29.0, his call 2026-12-15: "the level should be tied to the skater chosen. their points and
 * stats are specific to them"). Level, best score and every stage's stars and best belong to the skater who skated them.
 */
export interface SkaterProgress {
  xp: number;
  best: number;
  /** T-23: best result per stage id */ stages: Record<string, StageBest>;
}
export interface Save {
  /** 3 = progress kept per skater (2 = one XP and best for everyone, on the P-11 curve) */ v: number;
  /** which set of stage layouts the stage results were earned on (T-27b): stars and bests from an older set are dropped, the streets are not the same */ stageSet?: number;
  /** progress per skater id; a skater with no entry has none yet (read it with `progressOf`) */ skaters: Record<string, SkaterProgress>;
  skaterId: string;
  tilt: boolean;
  mute: boolean;
  /** the how-to-play card has been shown once */ seenHow: boolean;
  /** P-13: swap the touch pads (tricks left, movement right) */ lefty: boolean;
  /** which course SKATE starts */ course: 'street' | 'stacks' | 'stage' | 'slopes' | 'steps';
  /** which stage the course 'stage' plays: an id from core/stage.ts STAGES (one this build does not know plays the first) */ stage: string;
}
/** `stars`: how many of the three are earned; `got`: which ones (kept since the title card began to show them; older saves have only the count). */
export interface StageBest {
  stars: number;
  best: number;
  got?: boolean[];
}
const KEY = 'sk8scroller.save.v1';
/** The stage layouts stars are kept for. Raise it when the stages are laid out afresh. */
const STAGE_SET = 2;
const DEFAULT: Save = {
  v: 3,
  skaters: {},
  skaterId: 'cruz',
  tilt: false,
  mute: false,
  seenHow: false,
  lefty: false,
  // what SKATE plays for a new player: the first Austin stage (his call, 2026-12-13). The endless courses are on the skater's screen
  course: 'stage',
  stage: 'atx1',
};

const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
/**
 * Whatever was stored, as today's save. Pure, so it is tested (tests/storage.test.ts).
 * - before v2 (P-11): XP was worth something else; the level reached is kept, at its start.
 * - before v3: one XP, best and set of stage results for everyone. They go to the skater the save had picked, who is
 *   almost always the one who earned them; the other three start fresh.
 * - skater ids from before the crew was renamed (rio, dex, nova, tank) are carried over.
 * - stage results from an older stage set are dropped: the streets are not the same.
 */
export function migrateSave(raw: Record<string, unknown>): Save {
  const sameSet = raw.stageSet === STAGE_SET;
  const stagesOf = (v: unknown): Record<string, StageBest> =>
    sameSet && v && typeof v === 'object' ? (v as Record<string, StageBest>) : {};
  const skaterId = skaterIdNow(typeof raw.skaterId === 'string' ? raw.skaterId : DEFAULT.skaterId);
  const skaters: Record<string, SkaterProgress> = {};
  if (raw.v === 3 && raw.skaters && typeof raw.skaters === 'object') {
    for (const [id, p] of Object.entries(raw.skaters as Record<string, Partial<SkaterProgress> | null>))
      if (p && typeof p === 'object') skaters[skaterIdNow(id)] = { xp: num(p.xp), best: num(p.best), stages: stagesOf(p.stages) };
  } else {
    const xp = raw.v === 2 ? num(raw.xp) : xpForLevel(legacyLevelForXp(num(raw.xp)));
    const stages = stagesOf(raw.stages);
    if (xp || num(raw.best) || Object.keys(stages).length) skaters[skaterId] = { xp, best: num(raw.best), stages };
  }
  return {
    ...DEFAULT,
    tilt: !!raw.tilt,
    mute: !!raw.mute,
    seenHow: !!raw.seenHow,
    lefty: !!raw.lefty,
    course: (['street', 'stacks', 'stage', 'slopes', 'steps'] as const).find(c => c === raw.course) ?? DEFAULT.course,
    // a save from before stages could be picked has no `stage`, and one edited by hand might have anything: fall back to the default
    stage: typeof raw.stage === 'string' ? raw.stage : DEFAULT.stage,
    skaterId,
    skaters,
    stageSet: STAGE_SET,
    v: 3,
  };
}
/** A skater's progress, made (empty) on first use so it can be written to. Default: the skater the save has picked. */
export function progressOf(save: Save, id: string = save.skaterId): SkaterProgress {
  return (save.skaters[id] ??= { xp: 0, best: 0, stages: {} });
}
/** The same for reading only: nothing is added to the save. */
export const peekProgress = (save: Save, id: string = save.skaterId): SkaterProgress => save.skaters[id] ?? { xp: 0, best: 0, stages: {} };
/** The crew's best score and whose it is ('' when nobody has one). */
export function crewBest(save: Save): { best: number; id: string } {
  let best = 0,
    id = '';
  for (const [k, p] of Object.entries(save.skaters))
    if (p.best > best) {
      best = p.best;
      id = k;
    }
  return { best, id };
}
/** Stars a skater holds over a list of stage ids. */
export const starCount = (p: SkaterProgress, ids: readonly string[]): number => ids.reduce((n, id) => n + (p.stages[id]?.stars ?? 0), 0);

export function loadSave(): Save {
  try {
    return migrateSave(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>);
  } catch {
    return migrateSave({});
  }
}
export function writeSave(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode etc. */
  }
}

/** Which of a stage's three stars are earned. A save from before `got` was kept only has the count: those are shown as the first so many. */
export const starsGot = (b: StageBest | undefined): [boolean, boolean, boolean] =>
  b?.got && b.got.length === 3 ? [!!b.got[0], !!b.got[1], !!b.got[2]] : [(b?.stars ?? 0) > 0, (b?.stars ?? 0) > 1, (b?.stars ?? 0) > 2];
