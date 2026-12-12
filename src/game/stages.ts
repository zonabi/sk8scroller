import { COURSES } from '../core/level';
import { STAGES, stageById, type StageDef } from '../core/stage';
import { cityArt } from './art/cities';
import { goalLabels } from './card';
import { actionOf, openPanel } from './panels';
import { starsGot, type Save } from './storage';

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
/** Everything the course sticker can show, in the order the C key steps through it: the endless courses, every stage, the test courses. */
export function allPicks(): Pick[] {
  const out: Pick[] = [];
  for (const c of COURSES) {
    if (c.id === 'stage') for (const s of STAGES) out.push({ course: 'stage', stage: s.id });
    else out.push({ course: c.id as Save['course'], stage: '' });
  }
  return out;
}
/** The two lines on the course sticker. */
export function pickLabel(save: Save): string {
  if (save.course !== 'stage') {
    const d = COURSES.find(x => x.id === save.course) ?? COURSES[0];
    return `${d.name}\n${d.blurb}`;
  }
  const st = stageById(save.stage);
  return `${st.name}\nfinish line · ${save.stages[st.id]?.stars ?? 0} of 3 stars`;
}

const esc = (s: string): string => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
const stars = (n: number): string => `<span class="stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;

/**
 * The course sheet (T-18): every city as a postcard with its stages as big rows — name, what it is, stars earned, best score —
 * and the endless and test courses under them. One tap picks and closes. `onClose` gets the pick, or nothing if the sheet
 * was closed without one. Every stage is open for now: when stars start to unlock places, a locked row is drawn here.
 */
export function openCoursePicker(save: Save, onClose: (pick?: Pick) => void): void {
  const close = (pick?: Pick) => {
    p.close();
    onClose(pick);
  };
  const p = openPanel('courses', e => {
    if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      close();
    }
  });
  const cur = save.course === 'stage' ? stageById(save.stage).id : '';
  const stageRow = (s: StageDef, i: number): string => {
    const got = save.stages[s.id],
      lit = starsGot(got),
      blurb = (s as { blurb?: string }).blurb ?? `finish line · ${s.checkpoints.length} checkpoint${s.checkpoints.length === 1 ? '' : 's'}`;
    // what each star is for, lit when earned: each label keeps to one line and the three wrap as the row's width allows, whatever they say
    const goals = goalLabels(s)
      .map((l, k) => `<u class="${lit[k] ? 'on' : ''}">★ ${esc(String(l))}</u>`)
      .join('');
    return `<button class="stage${s.id === cur ? ' on' : ''}" data-a="stage:${esc(s.id)}"><em>${i + 1}</em><span><b><i>${esc(s.name)}</i>${stars(got?.stars ?? 0)}</b><small>${esc(blurb)}${got?.best ? ` · best ${got.best}` : ''}</small><small class="goals">${goals}</small></span></button>`;
  };
  const cities = citiesWithStages()
    .map(
      c =>
        `<section class="city city-${esc(c.id)}"><h3>${esc(c.name)}<small>${c.stages.reduce((n, s) => n + (save.stages[s.id]?.stars ?? 0), 0)} / ${c.stages.length * 3} ★</small></h3>${c.stages.map(stageRow).join('')}</section>`,
    )
    .join('');
  const others = COURSES.filter(c => c.id !== 'stage')
    .map(
      c =>
        `<button class="course${save.course === c.id ? ' on' : ''}" data-a="course:${esc(c.id)}"><b>${esc(c.name)}</b><small>${esc(c.blurb)}</small></button>`,
    )
    .join('');
  p.root.innerHTML = `<div class="box"><header><h2>PICK A COURSE</h2><button data-a="close" class="x">back</button></header>
    <div class="cities">${cities}</div><h4>FREE SKATE AND TEST COURSES</h4><div class="others">${others}</div></div>`;
  p.root.addEventListener('click', e => {
    const a = actionOf(e);
    if (!a) return;
    if (a === 'close') close();
    else if (a.startsWith('stage:')) close({ course: 'stage', stage: a.slice(6) });
    else if (a.startsWith('course:')) close({ course: a.slice(7) as Save['course'], stage: save.stage });
  });
}
