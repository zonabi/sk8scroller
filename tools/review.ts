/**
 * Stage review: layout anomalies, rail lines, pacing and bot play, from the rules alone (no browser).
 * Usage:  npx tsx tools/review.ts [stageId … | --all] [--course street --seeds 20] [--runs 3] [--lines] [--info]
 *   --all            every stage (the default when nothing is named)
 *   --course <c>     an endless course instead (street, stacks, slopes, steps): the first 20,000 px of seeds 1…N (--seeds, default 5)
 *   --runs <n>       run seeds per skater and bot (default 3)
 *   --lines          list every line, not just the ones that leave the street
 *   --info           print INFO findings too
 * Exits 1 if anything is an ERROR. The checks themselves are in src/core/review.ts.
 */
import { STAGES } from '../src/core/stage';
import { courseSubject, isStretch, review, risingFindings, stageSubject, type Finding, type Review } from '../src/core/review';
import type { Course } from '../src/core/level';

const argv = process.argv.slice(2), flag = (n: string) => argv.includes(`--${n}`);
const opt = (n: string): string | undefined => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const named = argv.filter((a, i) => !a.startsWith('--') && !['--course', '--seeds', '--runs'].includes(argv[i - 1]));
const runs = Array.from({ length: Number(opt('runs') ?? 3) }, (_, i) => i + 1);
const course = opt('course') as Course | undefined;

const unknown = named.filter(n => !STAGES.some(s => s.id === n));
if (unknown.length) { console.error(`no such stage: ${unknown.join(', ')} (stages: ${STAGES.map(s => s.id).join(', ')})`); process.exit(2); }
const subjects = course
  ? Array.from({ length: Number(opt('seeds') ?? 5) }, (_, i) => courseSubject(course, i + 1))
  : (named.length ? STAGES.filter(s => named.includes(s.id)) : STAGES).map(stageSubject);
const reviews: Review[] = subjects.map(s => review(s, { seeds: runs }));
const rising = risingFindings(reviews);

const n = (rv: Review, l: Finding['level']) => rv.findings.filter(f => f.level === l).length;
const pad = (s: string | number, w: number) => String(s).padEnd(w);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(x < 10 ? 2 : 0) : '–');
console.log(`STAGE REVIEW — ${reviews.length} ${course ? `stretches of ${course}` : 'stages'}, bots: plain and climber × 4 skaters × ${runs.length} run seeds\n`);
const W = [11, 8, 6, 6, 7, 6, 10, 9, 6, 10, 10, 11, 13, 5, 5];
console.log(['subject', 'length', 'feat', 'bldg', 'hills', 'pick', 'lines', 'stretch', 'load', 'min warn', 'bot time', 'bot score', '2nd star', 'ERR', 'WARN'].map((h, i) => pad(h, W[i])).join(''));
for (const rv of reviews) {
  const d = rv.sub.def, up = rv.lines.filter(l => l.top !== 'street').length;
  console.log([rv.sub.name, rv.sub.length, rv.counts.features, rv.counts.buildings, rv.counts.hills, rv.counts.pickups, `${rv.lines.length}/${up} up`, rv.counts.stretch, rv.pacing.load.toFixed(1), `${f1(rv.pacing.minWarn)} s`,
    rv.play ? `${rv.play.medSeconds.toFixed(0)} s` : '–', rv.play?.medScore ?? '–', d ? `${d.scoreTarget}${rv.play?.medScore ? ` +${Math.round((d.scoreTarget / rv.play.medScore - 1) * 100)}%` : ''}` : '–', n(rv, 'ERROR'), n(rv, 'WARN')].map((c, i) => pad(c, W[i])).join(''));
}
for (const f of rising) console.log(`\n${f.level}  ${f.check}: ${f.text}`);

for (const rv of reviews) {
  const lv = rv.sub.level, d = rv.sub.def;
  console.log(`\n── ${rv.sub.name}${d ? ` · ${d.name} · checkpoints ${d.checkpoints.join(', ')}` : ''} ${'─'.repeat(40)}`);
  const shown = rv.findings.filter(f => f.level !== 'INFO' || flag('info'));
  for (const f of shown) console.log(`  ${pad(f.level, 6)}${pad(f.check, 14)}${f.x !== undefined ? pad(`x ${f.x}`, 9) : pad('', 9)}${f.text}`);
  if (!shown.length) console.log('  no findings');
  // lines
  const by = (deck: string) => rv.reach.filter(r => r.deck === deck).length;
  console.log(`  LINES   ${rv.lines.length} lines · grindables by level: street ${by('street')}, awning ${by('awning')}, 2nd floor ${by('2nd')}, 3rd floor ${by('3rd')}`);
  for (const l of rv.lines.filter(l => flag('lines') || l.top !== 'street')) {
    const way = Object.entries(l.entry), same = way.every(([, h]) => h === way[0][1]);
    console.log(`    ${pad(`x ${Math.round(l.x0)}–${Math.round(l.x1)}`, 16)}${pad(`${Math.round(l.x1 - l.x0)} long`, 10)}${pad(`${l.pieces.length} piece${l.pieces.length > 1 ? 's' : ''}`, 9)}up to ${pad(l.top, 7)} on: ${same ? `everyone, ${way[0][1]}` : way.map(([k, h]) => `${k} ${h}`).join(' · ')}`);
  }
  const stretch = rv.reach.filter(isStretch);
  if (stretch.length) {
    console.log(`  STRETCH ${stretch.length} high grindables not everyone can make, or that take a kicker, a push, a stair or three jumps in a row (${rv.counts.pickupsOnStretch} of ${rv.counts.pickups} pick-ups hang over one):`);
    for (const r of stretch) {
      const who = Object.entries(r.by).filter(([, e]) => e).map(([k, e]) => `${k} (${e!.special.length ? e!.special.join('+') : `${e!.steps} jumps`})`);
      console.log(`    x ${pad(Math.round(r.f.x), 7)}${pad(r.deck, 7)}#${pad(r.f.id, 5)}${who.length ? who.join(' · ') : 'NOBODY'}`);
    }
  }
  // pacing
  const p = rv.pacing;
  console.log(`  PACING  features per 1000 px by third ${p.perK.map(v => v.toFixed(1)).join(' · ')} · things to clear ${p.hazards.map(v => v.toFixed(1)).join(' · ')} · warning: shortest ${f1(p.minWarn)} s${Number.isFinite(p.minWarn) ? ` (x ${Math.round(p.minWarnX)})` : ''}, median ${f1(p.medWarn)} s · load ${p.load.toFixed(1)}`);
  // bots
  if (rv.play) {
    for (const bot of ['plain', 'climber'] as const) {
      const mine = rv.play.runs.filter(r => r.bot === bot), sc = mine.map(r => r.score).sort((a, b) => a - b), bails = mine.reduce((k, r) => k + r.bails.length, 0);
      const why: Record<string, number> = {}; for (const r of mine) for (const b of r.bails) why[b.reason] = (why[b.reason] ?? 0) + 1;
      console.log(`  BOT     ${pad(bot, 8)}${d ? 'finished' : 'survived'} ${mine.filter(r => r.finished).length}/${mine.length} · restarts ${mine.reduce((k, r) => k + r.restarts, 0)} · slams ${bails}${bails ? ` (${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''} · score ${sc[0]}–${sc[sc.length - 1]}, median ${sc[sc.length >> 1]}${d ? ` · 2nd star ${d.scoreTarget}: ${mine.filter(r => r.score >= d.scoreTarget).length}/${mine.length} runs` : ''} · pick-ups ${Math.min(...mine.map(r => r.picked.length))}–${Math.max(...mine.map(r => r.picked.length))} of ${lv.pickups.length}`);
    }
    for (const pk of lv.pickups) console.log(`  PICK-UP #${pk.id} ${pad(pk.kind, 8)}x ${pad(pk.x, 7)}y ${pad(pk.y, 5)}${pad(pk.on, 8)}collected by: ${rv.play.collected[pk.id].join(' ') || 'NOBODY'}   (↑ = the climbing bot)`);
  }
}
const errors = reviews.reduce((k, rv) => k + n(rv, 'ERROR'), 0) + rising.filter(f => f.level === 'ERROR').length;
const warns = reviews.reduce((k, rv) => k + n(rv, 'WARN'), 0) + rising.filter(f => f.level === 'WARN').length;
console.log(`\n${errors} ERROR${errors === 1 ? '' : 'S'}, ${warns} WARN${warns === 1 ? '' : 'S'}`);
process.exit(errors ? 1 : 0);
