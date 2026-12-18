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
  /** 4 = stars are the ladder and a crown (T-27f); 3 = progress kept per skater (2 = one XP and best for everyone, on the P-11 curve) */ v: number;
  /** which set of stage layouts the stage results were earned on (T-27b): stars and bests from an older set are dropped, the streets are not the same */ stageSet?: number;
  /** progress per skater id; a skater with no entry has none yet (read it with `progressOf`) */ skaters: Record<string, SkaterProgress>;
  skaterId: string;
  tilt: boolean;
  mute: boolean;
  /** the how-to-play card has been shown once */ seenHow: boolean;
  /** P-13: swap the touch pads (tricks left, movement right) */ lefty: boolean;
  /** which course SKATE starts */ course: 'street' | 'stacks' | 'stage' | 'slopes' | 'steps' | 'plaza';
  /** which stage the course 'stage' plays: an id from core/stage.ts STAGES (one this build does not know plays the first) */ stage: string;
}
/** `stars`: how many of the three are earned; `got`: which ones (kept since the title card began to show them; older saves have only the count). */
export interface StageBest {
  stars: number;
  best: number;
  got?: boolean[];
  /** T-27f: the stage has been skated without a bail. */
  crown?: boolean;
}
const KEY = 'sk8scroller.save.v1';
/** The stage layouts stars are kept for. Raise it when the stages are laid out afresh. */
const STAGE_SET = 2;
const DEFAULT: Save = {
  v: 4,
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
 * - before v4 (T-27f) the stars were no bails · the score · the pick-ups. Now they are no restarts · the pick-ups · the score,
 *   and no bails is the crown: each star earned moves to where its goal now sits, and a flawless run already made keeps its
 *   crown and counts as the first star too (no bails is no restarts).
 */
export function migrateSave(raw: Record<string, unknown>): Save {
  const sameSet = raw.stageSet === STAGE_SET,
    ladder = raw.v === 4;
  // ER-D3: every stage result is read field by field — whatever else was stored under it (a string, a negative, four stars) never reaches the menu
  const stagesOf = (v: unknown): Record<string, StageBest> => {
    const out: Record<string, StageBest> = {};
    if (!sameSet || !v || typeof v !== 'object' || Array.isArray(v)) return out;
    for (const [id, b] of Object.entries(v as Record<string, Partial<StageBest> | null>)) {
      if (!b || typeof b !== 'object') continue;
      const best: StageBest = { stars: Math.min(3, Math.floor(num(b.stars))), best: num(b.best) };
      if (Array.isArray(b.got) && b.got.length === 3) {
        const g = b.got.map(g => !!g);
        best.got = ladder ? g : [g[0], g[2], g[1]];
        best.stars = best.got.filter(Boolean).length; // which stars says how many, never the other way round
        if (ladder ? b.crown === true : g[0]) best.crown = true;
      }
      out[id] = best;
    }
    return out;
  };
  const skaterId = skaterIdNow(typeof raw.skaterId === 'string' ? raw.skaterId : DEFAULT.skaterId);
  const skaters: Record<string, SkaterProgress> = {};
  if ((raw.v === 3 || raw.v === 4) && raw.skaters && typeof raw.skaters === 'object') {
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
    course: (['street', 'stacks', 'stage', 'slopes', 'steps', 'plaza'] as const).find(c => c === raw.course) ?? DEFAULT.course,
    // a save from before stages could be picked has no `stage`, and one edited by hand might have anything: fall back to the default
    stage: typeof raw.stage === 'string' ? raw.stage : DEFAULT.stage,
    skaterId,
    skaters,
    stageSet: STAGE_SET,
    v: 4,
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

/**
 * ER-D3: where the save is kept. The browser's localStorage today; the iOS build can hand in native preferences
 * (`useSaveStore`), which iOS does not evict the way it can a web view's storage. Both calls may throw: the callers cope.
 */
export interface SaveStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
const browserStore: SaveStore = {
  get: key => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
};
let store: SaveStore = browserStore;
export function useSaveStore(s: SaveStore | null): void {
  store = s ?? browserStore;
}
/**
 * What `loadSave` does with what it found, pure so it is tested: the save to use, and what to put aside first.
 * A blob that cannot be read, or one in an older shape that is about to be rewritten, is kept beside the save
 * (`<key>.bad`, `<key>.v<n>`) — so a fault here, or in a migration, costs nobody their progress for good.
 */
export function readSave(text: string | null): { save: Save; keep?: { suffix: string; text: string } } {
  if (text === null) return { save: migrateSave({}) };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { save: migrateSave({}), keep: { suffix: '.bad', text } };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { save: migrateSave({}), keep: { suffix: '.bad', text } };
  const r = raw as Record<string, unknown>,
    save = migrateSave(r);
  const older = r.v !== save.v || r.stageSet !== save.stageSet;
  return older ? { save, keep: { suffix: `.v${typeof r.v === 'number' ? r.v : 1}`, text } } : { save };
}
export function loadSave(): Save {
  try {
    const { save, keep } = readSave(store.get(KEY));
    if (keep) {
      try {
        if (store.get(KEY + keep.suffix) === null) store.set(KEY + keep.suffix, keep.text); // the first one put aside is the one worth having
      } catch {
        /* no room, private mode */
      }
    }
    return save;
  } catch {
    return migrateSave({});
  }
}
export function writeSave(s: Save): void {
  try {
    store.set(KEY, JSON.stringify(s));
  } catch {
    /* private mode etc. */
  }
}

/** Which of a stage's three stars are earned. A save from before `got` was kept only has the count: those are shown as the first so many. */
export const starsGot = (b: StageBest | undefined): [boolean, boolean, boolean] =>
  b?.got && b.got.length === 3 ? [!!b.got[0], !!b.got[1], !!b.got[2]] : [(b?.stars ?? 0) > 0, (b?.stars ?? 0) > 1, (b?.stars ?? 0) > 2];
