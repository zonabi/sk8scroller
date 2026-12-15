/**
 * Stage review: layout anomalies, rail lines, pacing and bot play, from the rules alone (no browser).
 * Usage:  npx tsx tools/review.ts [stageId … | --all] [--set 1] [--course street --seeds 20] [--runs 3] [--lines] [--info]
 *   --all            every stage (the default when nothing is named)
 *   --set <n>        which set of stages: 2 (the default, `CFG.stageSet`) or 1, the stages as first laid out, under the star and scoring rules they had
 *   --course <c>     an endless course instead (street, stacks, slopes, steps): the first 20,000 px of seeds 1…N (--seeds, default 5)
 *   --runs <n>       run seeds per skater and bot (default 3)
 *   --lines          list every line, not just the ones that leave the street
 *   --info           print INFO findings too
 * Exits 1 if anything is an ERROR. The checks themselves are in src/core/review.ts.
 */
import { STAGES, STAR_LABELS } from '../src/core/stage';
import { CFG, setTuning } from '../src/core/config';
import {
  courseSubject,
  hills,
  isStretch,
  review,
  risingFindings,
  secondStar,
  stageSubject,
  type Finding,
  type Review,
} from '../src/core/review';
import type { Course } from '../src/core/level';

const argv = process.argv.slice(2),
  flag = (n: string) => argv.includes(`--${n}`);
const opt = (n: string): string | undefined => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const named = argv.filter((a, i) => !a.startsWith('--') && !['--course', '--seeds', '--runs', '--set'].includes(argv[i - 1]));
// the first set is reviewed as it was played: its own star rules, and the scoring its second-star targets were set against
if (opt('set') === '1')
  setTuning({
    stageSet: 1,
    starPickups: 0,
    starFlawless: 0,
    starCombo: 0,
    starPickupsNeed: 0,
    comboDistinct: 0,
    comboGrace: 0.9,
    fakieBonus: 0.25,
    grabHold: 0,
    planterTubs: 0,
  });
const runs = Array.from({ length: Number(opt('runs') ?? 3) }, (_, i) => i + 1);
const course = opt('course') as Course | undefined;

const unknown = named.filter(n => !STAGES.some(s => s.id === n));
if (unknown.length) {
  console.error(`no such stage: ${unknown.join(', ')} (stages: ${STAGES.map(s => s.id).join(', ')})`);
  process.exit(2);
}
const subjects = course
  ? Array.from({ length: Number(opt('seeds') ?? 5) }, (_, i) => courseSubject(course, i + 1))
  : (named.length ? STAGES.filter(s => named.includes(s.id)) : STAGES).map(stageSubject);
const reviews: Review[] = subjects.map(s => review(s, { seeds: runs }));
const rising = risingFindings(reviews);

const n = (rv: Review, l: Finding['level']) => rv.findings.filter(f => f.level === l).length;
const pad = (s: string | number, w: number) => String(s).padEnd(w);
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(x < 10 ? 2 : 0) : '–');
console.log(
  `STAGE REVIEW — ${reviews.length} ${course ? `stretches of ${course}` : `stages of set ${CFG.stageSet}`}, bots: plain, climber, collector and variety × 4 skaters × ${runs.length} run seeds\n`,
);
const W = [9, 7, 5, 9, 6, 6, 5, 9, 8, 6, 9, 9, 13, 13, 12, 5, 5];
console.log(
  [
    'subject',
    'length',
    'cps',
    'pieces',
    'kinds',
    'bldg',
    'hill',
    'pick-ups',
    'stretch',
    'load',
    'min warn',
    'bot time',
    'plain pts/s',
    'climb pts/s',
    '2nd star',
    'ERR',
    'WARN',
  ]
    .map((h, i) => pad(h, W[i]))
    .join(''),
);
for (const rv of reviews) {
  const d = rv.sub.def,
    st = rv.play?.stats,
    ps = rv.sub.level.pieces.filter(p => !p.name.startsWith('step-'));
  console.log(
    [
      rv.sub.name,
      rv.sub.length,
      rv.sub.checkpoints.length,
      ps.length || '–',
      ps.length ? new Set(ps.map(p => p.name)).size : '–',
      rv.thirds.map(t => t.buildings).join('·'),
      rv.counts.hills,
      rv.counts.pickups,
      rv.counts.stretch,
      rv.pacing.load.toFixed(1),
      `${f1(rv.pacing.minWarn)} s`,
      st ? `${st.plain.medSeconds.toFixed(0)} s` : '–',
      st ? `${st.plain.medScore} ${st.plain.perSecond.toFixed(0)}` : '–',
      st ? `${st.climber.medScore} ${st.climber.perSecond.toFixed(0)}` : '–',
      d ? d.scoreTarget : '–',
      n(rv, 'ERROR'),
      n(rv, 'WARN'),
    ]
      .map((c, i) => pad(c, W[i]))
      .join(''),
  );
}
for (const f of rising) console.log(`\n${f.level}  ${f.check}: ${f.text}`);

for (const rv of reviews) {
  const lv = rv.sub.level,
    d = rv.sub.def;
  console.log(`\n── ${rv.sub.name}${d ? ` · ${d.name} · checkpoints ${d.checkpoints.join(', ')}` : ''} ${'─'.repeat(40)}`);
  const shown = rv.findings.filter(f => f.level !== 'INFO' || flag('info'));
  for (const f of shown)
    console.log(`  ${pad(f.level, 6)}${pad(f.check, 14)}${f.x !== undefined ? pad(`x ${f.x}`, 9) : pad('', 9)}${f.text}`);
  if (!shown.length) console.log('  no findings');
  // lines
  const by = (deck: string) => rv.reach.filter(r => r.deck === deck).length;
  console.log(
    `  LINES   ${rv.lines.length} lines · grindables by level: street ${by('street')}, awning ${by('awning')}, 2nd floor ${by('2nd')}, 3rd floor ${by('3rd')}`,
  );
  for (const l of rv.lines.filter(l => flag('lines') || l.top !== 'street')) {
    const way = Object.entries(l.entry),
      same = way.every(([, h]) => h === way[0][1]);
    console.log(
      `    ${pad(`x ${Math.round(l.x0)}–${Math.round(l.x1)}`, 16)}${pad(`${Math.round(l.x1 - l.x0)} long`, 10)}${pad(`${l.pieces.length} piece${l.pieces.length > 1 ? 's' : ''}`, 9)}up to ${pad(l.top, 7)} on: ${same ? `everyone, ${way[0][1]}` : way.map(([k, h]) => `${k} ${h}`).join(' · ')}`,
    );
  }
  const stretch = rv.reach.filter(isStretch);
  if (stretch.length) {
    console.log(
      `  STRETCH ${stretch.length} high grindables not everyone can make, or that take a kicker, a push, a stair or three jumps in a row (${rv.counts.pickupsOnStretch} of ${rv.counts.pickups} pick-ups hang over one):`,
    );
    for (const r of stretch) {
      const who = Object.entries(r.by)
        .filter(([, e]) => e)
        .map(([k, e]) => `${k} (${e!.special.length ? e!.special.join('+') : `${e!.steps} jumps`})`);
      console.log(`    x ${pad(Math.round(r.f.x), 7)}${pad(r.deck, 7)}#${pad(r.f.id, 5)}${who.length ? who.join(' · ') : 'NOBODY'}`);
    }
  }
  // pacing
  const p = rv.pacing;
  console.log(
    `  PACING  features per 1000 px by third ${p.perK.map(v => v.toFixed(1)).join(' · ')} · things to clear ${p.hazards.map(v => v.toFixed(1)).join(' · ')} · warning: shortest ${f1(p.minWarn)} s${Number.isFinite(p.minWarn) ? ` (x ${Math.round(p.minWarnX)})` : ''}, median ${f1(p.medWarn)} s · load ${p.load.toFixed(1)}`,
  );
  const hl = hills(lv);
  if (hl.length)
    console.log(`  HILLS   ${hl.length}: ${hl.map(h => `${h.shape} ${h.top} high at ${h.x0} (up ${h.up}, down ${h.down})`).join(' · ')}`);
  // by thirds: where the buildings are, what each third is built from, and the least warning in it
  if (lv.pieces.length)
    rv.thirds.forEach((t, i) =>
      console.log(
        `  THIRD ${i + 1} buildings ${pad(t.buildings, 3)}things to clear ${pad(t.hazards, 3)}(${t.rate.toFixed(1)} per 10 s)  high rails ${pad(t.decks, 3)}load ${pad(t.load.toFixed(1), 5)}shortest warning ${pad(`${f1(t.minWarn)} s`, 8)}between pieces ${pad(Math.round(t.spacing), 5)}${t.pieces} pieces: ${Object.entries(
          t.patterns,
        )
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => (v > 1 ? `${k} ×${v}` : k))
          .join(', ')}`,
      ),
    );
  const fin = lv.pieces.filter(q => q.finale);
  if (d?.finale)
    console.log(
      `  FINALE  ${fin.length === d.finale.length ? fin.map(q => `${q.name} at ${Math.round(q.x)}`).join(' → ') + ` (ends ${Math.round(d.length - fin[fin.length - 1].end)} before the line)` : `MISSING: asked for ${d.finale.join(' → ')}, laid ${fin.length}`}`,
    );
  // bots
  if (rv.play) {
    for (const bot of ['plain', 'climber', 'collector', 'variety'] as const) {
      const mine = rv.play.runs.filter(r => r.bot === bot),
        st = rv.play.stats[bot];
      if (!mine.length) continue;
      const why: Record<string, number> = {};
      for (const r of mine) for (const b of r.bails) why[b.reason] = (why[b.reason] ?? 0) + 1;
      console.log(
        `  BOT     ${pad(bot, 10)}${d ? 'finished' : 'survived'} ${st.finished}/${st.runs} · restarts ${st.restarts} · slams ${st.slams}${
          st.slams
            ? ` (${Object.entries(why)
                .map(([k, v]) => `${k} ${v}`)
                .join(', ')})`
            : ''
        } · score ${st.minScore}–${st.maxScore}, median ${st.medScore} · ${st.medSeconds.toFixed(0)} s · ${st.perSecond.toFixed(0)} pts/s · top combo ${(st.top1 * 100).toFixed(0)}% of the score, top three ${(st.top3 * 100).toFixed(0)}%`,
      );
      console.log(
        `          ${pad('', 10)}grinds a run: street ${st.grinds.street.toFixed(1)}, awning ${st.grinds.awning.toFixed(1)}, 2nd floor ${st.grinds['2nd'].toFixed(1)}, 3rd floor ${st.grinds['3rd'].toFixed(1)} · pick-ups ${Math.min(...mine.map(r => r.picked.length))}–${Math.max(...mine.map(r => r.picked.length))} of ${lv.pickups.length}, all of them in ${st.allPickups}/${st.runs} runs`,
      );
      // P-28: the multiplier as it was applied (different tricks, capped), not the trick count. P-25: no bot holds a grab, so held grabs add nothing to any of these scores
      console.log(
        `          ${pad('', 10)}combos: ${st.comboSize.toFixed(1)} tricks each, multiplied ×${st.comboMult.toFixed(2)} on average (${CFG.comboDistinct ? 'different tricks' : 'every trick'}, cap ${CFG.comboMultCap || 'none'}) · biggest multiplier of a run ×${st.minBestMult}–×${st.maxBestMult}, median ×${st.bestMult}${d ? ` · stars earned: ${st.stars.map((k, i) => `${i + 1}st ${k}/${st.runs}`.replace('2st', '2nd').replace('3st', '3rd')).join(', ')}` : ''}`,
      );
    }
    if (d) {
      const c = rv.play.stats.climber,
        want = secondStar(c.medScore);
      console.log(
        `  STARS   1st: ${STAR_LABELS(d, lv.pickups.length)[0]} · 2nd: ${d.scoreTarget}${d.acts ? ` (climbing bot's median ${c.medScore} × 1.25 → ${want}${want === d.scoreTarget ? '' : ' — THE TABLE IS STALE'}; its best run ${c.maxScore} is ${Math.round((1 - c.maxScore / d.scoreTarget) * 100)}% short)` : ''} · 3rd: ${STAR_LABELS(d, lv.pickups.length)[2]}`,
      );
      // T-27d: how many bot runs earned each star (the plain, climbing and collecting bots know two or three tricks; the variety bot is the one that says what a repertoire reaches)
      const lab = STAR_LABELS(d, lv.pickups.length),
        share = (bot: 'plain' | 'climber' | 'collector' | 'variety') => {
          const st = rv.play!.stats[bot];
          return st.runs ? `${bot} ${st.stars.map(k => `${Math.round((100 * k) / st.runs)}%`).join(' · ')}` : '';
        };
      console.log(
        `  STARS   earned, share of runs (1st "${lab[0]}" · 2nd "${lab[1]}" · 3rd "${lab[2]}"): ${(['plain', 'climber', 'collector', 'variety'] as const).map(share).filter(Boolean).join('  |  ')}`,
      );
    }
    for (const pk of lv.pickups)
      console.log(
        `  PICK-UP #${pk.id} ${pad(pk.kind, 8)}x ${pad(pk.x, 7)}y ${pad(pk.y, 5)}${pad(pk.on, 8)}collected by: ${rv.play.collected[pk.id].join(' ') || 'NOBODY'}   (↑ = the climbing bot, ★ = the collecting bot)`,
      );
  }
}
const errors = reviews.reduce((k, rv) => k + n(rv, 'ERROR'), 0) + rising.filter(f => f.level === 'ERROR').length;
const warns = reviews.reduce((k, rv) => k + n(rv, 'WARN'), 0) + rising.filter(f => f.level === 'WARN').length;
console.log(`\n${errors} ERROR${errors === 1 ? '' : 'S'}, ${warns} WARN${warns === 1 ? '' : 'S'}`);
process.exit(errors ? 1 : 0);
