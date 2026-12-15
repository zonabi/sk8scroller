import { legacyLevelForXp, xpForLevel } from '../core/progression';

export interface Save {
  /** 2 = XP on the P-11 curve */ v: number;
  /** which set of stage layouts `stages` was earned on (T-27b): stars and bests from an older set are dropped, the streets are not the same */ stageSet?: number;
  xp: number;
  best: number;
  skaterId: string;
  tilt: boolean;
  mute: boolean;
  /** the how-to-play card has been shown once */ seenHow: boolean;
  /** P-13: swap the touch pads (tricks left, movement right) */ lefty: boolean;
  /** which course SKATE starts */ course: 'street' | 'stacks' | 'stage' | 'slopes' | 'steps';
  /** which stage the course 'stage' plays: an id from core/stage.ts STAGES (one this build does not know plays the first) */ stage: string;
  /** T-23: best result per stage id */ stages: Record<string, StageBest>;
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
  v: 2,
  xp: 0,
  best: 0,
  skaterId: 'cruz',
  tilt: false,
  mute: false,
  seenHow: false,
  lefty: false,
  // what SKATE plays for a new player: the first Austin stage (his call, 2026-12-13). The endless courses are on the course sheet
  course: 'stage',
  stage: 'atx1',
  stages: {},
};

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    // P-11 changed what XP is worth: an older save keeps the level it had reached, at the start of that level
    if (raw.v !== 2 && typeof raw.xp === 'number') raw.xp = xpForLevel(legacyLevelForXp(raw.xp));
    // a save from before stages could be picked has no `stage`, and one edited by hand might have anything: fall back to the default
    const sameSet = raw.stageSet === STAGE_SET;
    return {
      ...DEFAULT,
      ...raw,
      stage: typeof raw.stage === 'string' ? raw.stage : DEFAULT.stage,
      stages: sameSet && raw.stages && typeof raw.stages === 'object' ? raw.stages : {},
      stageSet: STAGE_SET,
      v: 2,
    };
  } catch {
    return { ...DEFAULT };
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
