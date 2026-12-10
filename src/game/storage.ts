import { legacyLevelForXp, xpForLevel } from '../core/progression';

export interface Save { /** 2 = XP on the P-11 curve */ v: number; xp: number; best: number; skaterId: string; tilt: boolean; mute: boolean; /** the how-to-play card has been shown once */ seenHow: boolean; /** P-13: swap the touch pads (tricks left, movement right) */ lefty: boolean; /** which course SKATE starts */ course: 'street' | 'stacks' | 'stage' | 'slopes' | 'steps'; /** which stage the course 'stage' plays: an id from core/stage.ts STAGES (one this build does not know plays the first) */ stage: string; /** T-23: best result per stage id */ stages: Record<string, { stars: number; best: number }> }
const KEY = 'sk8scroller.save.v1';
const DEFAULT: Save = { v: 2, xp: 0, best: 0, skaterId: 'rio', tilt: false, mute: false, seenHow: false, lefty: false, course: 'street', stage: 'stage1', stages: {} };

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    // P-11 changed what XP is worth: an older save keeps the level it had reached, at the start of that level
    if (raw.v !== 2 && typeof raw.xp === 'number') raw.xp = xpForLevel(legacyLevelForXp(raw.xp));
    // a save from before stages could be picked has no `stage`, and one edited by hand might have anything: fall back to the first
    return { ...DEFAULT, ...raw, stage: typeof raw.stage === 'string' ? raw.stage : DEFAULT.stage, stages: raw.stages && typeof raw.stages === 'object' ? raw.stages : {}, v: 2 };
  } catch { return { ...DEFAULT }; }
}
export function writeSave(s: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode etc. */ }
}
