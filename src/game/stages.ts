import { COURSES } from '../core/level';
import { STAGES, type StageDef } from '../core/stage';
import { cityArt } from './art/cities';
import type { Save } from './storage';

/** What SKATE starts: an endless or test course, or one stage. */
export interface Pick {
  course: Save['course'];
  stage: string;
}

/** The cities that have stages, in the order their first stage appears in STAGES, each with its stages in order. Whatever STAGES holds: nothing here counts them. */
export function citiesWithStages(): { id: string; name: string; stages: StageDef[] }[] {
  const out: { id: string; name: string; stages: StageDef[] }[] = [];
  for (const s of STAGES) {
    let c = out.find(x => x.id === s.city);
    if (!c) out.push((c = { id: s.city, name: cityArt(s.city).name, stages: [] }));
    c.stages.push(s);
  }
  return out;
}
/** Everything SKATE can start, in the order the C key steps through it on the menu: the endless courses, every stage, the test courses. */
export function allPicks(): Pick[] {
  const out: Pick[] = [];
  for (const c of COURSES) {
    if (c.id === 'stage') for (const s of STAGES) out.push({ course: 'stage', stage: s.id });
    else out.push({ course: c.id as Save['course'], stage: '' });
  }
  return out;
}
