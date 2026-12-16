/**
 * Stage statistics from human recordings: what players actually score, bail on and collect, stage by stage. Usage:
 *   npm run stagestats                    every stage run in runs/ that this ruleset can replay
 *   npm run stagestats -- atx1            one stage, with a line per run
 *   npm run stagestats -- --dir <dir>     another folder (tests/golden-runs: the bot runs are left out unless --bots)
 *   npm run stagestats -- --who fb7r1s    one tester's browser (the collector's `who`)
 *   npm run stagestats -- --since 2026-12-14
 * Read-only: it replays each recording under the tuning it was played with and counts. Nothing here sets a star or a target
 * (that is `npm run retarget`); it is the evidence to set them from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { inputsOf, replayable, simFor, type Recording } from '../src/core/replay';
import { withTuning } from '../src/core/config';
import { STAGES, stageStars, starPickups, type StageDef } from '../src/core/stage';

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const dir = path.resolve(opt('--dir') ?? 'runs'),
  who = opt('--who'),
  since = opt('--since'),
  bots = args.includes('--bots'),
  only = args.find((a, i) => !a.startsWith('--') && !['--dir', '--who', '--since'].includes(args[i - 1] ?? ''));

interface Run {
  file: string;
  rec: Recording;
  finished: boolean;
  seconds: number;
  score: number;
  stars: [boolean, boolean, boolean];
  bails: { reason: string; x: number; t: number }[];
  continues: number;
  bestMult: number;
  biggestBank: number;
  banks: number;
  tricks: Set<string>;
  grabsHeld: number;
  grabSeconds: number;
  heldIntoGround: number;
  pickups: number;
  pickupsTotal: number;
  grinds: number;
}

function play(file: string, rec: Recording, def: StageDef): Run {
  return withTuning(rec.cfg, () => {
    const sim = simFor(rec),
      s = sim.s;
    const r: Run = {
      file,
      rec,
      finished: false,
      seconds: 0,
      score: 0,
      stars: [false, false, false],
      bails: [],
      continues: 0,
      bestMult: 0,
      biggestBank: 0,
      banks: 0,
      tricks: new Set(),
      grabsHeld: 0,
      grabSeconds: 0,
      heldIntoGround: 0,
      pickups: 0,
      pickupsTotal: sim.level.pickups.length,
      grinds: 0,
    };
    for (const input of inputsOf(rec)) {
      const holding = !!s.airTrick?.holding;
      for (const e of sim.step(input)) {
        if (e.type === 'bail') {
          r.bails.push({ reason: e.reason, x: Math.round(s.x), t: s.t });
          if (e.reason === 'sketchy' && holding) r.heldIntoGround++;
        } else if (e.type === 'bank') {
          r.banks++;
          r.biggestBank = Math.max(r.biggestBank, e.points);
        } else if (e.type === 'airTrickDone') {
          r.tricks.add((e.fakie ? 'fakie-' : '') + e.trickId);
          if (e.held) {
            r.grabsHeld++;
            r.grabSeconds += e.held;
          }
        } else if (e.type === 'grindStart' || e.type === 'switchUp') {
          r.tricks.add((e.fakie ? 'fakie-' : '') + e.trickId);
          if (e.type === 'grindStart') r.grinds++;
        } else if (e.type === 'finish') r.finished = true;
      }
    }
    r.seconds = s.t;
    r.score = Math.round(s.score);
    r.continues = s.continues;
    r.bestMult = s.bestMult;
    r.pickups = s.picked;
    r.stars = stageStars(def, {
      finished: r.finished,
      score: r.score,
      bails: s.bails,
      continues: s.continues,
      seconds: s.t,
      pickups: s.picked,
      pickupsTotal: r.pickupsTotal,
      mult: s.bestMult,
    });
    return r;
  });
}

const median = (v: number[]): number => {
  if (!v.length) return 0;
  const a = [...v].sort((x, y) => x - y),
    m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
const pct = (n: number, of: number): string => (of ? `${Math.round((n / of) * 100)}%` : '-');
const pad = (v: string | number, n: number): string => String(v).padStart(n);

if (!fs.existsSync(dir)) {
  console.log(`no folder ${dir}`);
  process.exit(0);
}
let foreign = 0,
  other = 0;
const byStage = new Map<string, Run[]>();
for (const f of fs
  .readdirSync(dir)
  .filter(f => f.endsWith('.json'))
  .sort()) {
  const rec: Recording = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  if (rec.course !== 'stage' || !rec.stage) {
    other++;
    continue;
  }
  if (!bots && f.startsWith('bot-')) continue;
  if (who && rec.who !== who) continue;
  if (since && rec.at < since) continue;
  if (only && rec.stage !== only) continue;
  if (!replayable(rec)) {
    foreign++;
    continue;
  }
  const def = STAGES.find(s => s.id === rec.stage);
  if (!def) continue;
  (byStage.get(def.id) ?? byStage.set(def.id, []).get(def.id)!).push(play(f, rec, def));
}

const total = [...byStage.values()].reduce((n, v) => n + v.length, 0);
console.log(
  `${total} stage run${total === 1 ? '' : 's'} from ${path.relative('.', dir) || '.'}` +
    (foreign ? ` · ${foreign} of another ruleset left out (they replay on v0.30.0)` : '') +
    (other ? ` · ${other} not on a stage` : ''),
);
if (!total) process.exit(0);

console.log(
  `\n${'stage'.padEnd(11)} runs  fin  2nd star   score min / median / max   median÷target  ≥target  bails/run  restarts  best ×  median ×  pick-ups    ★1  ★2  ★3`,
);
for (const def of STAGES) {
  const runs = byStage.get(def.id);
  if (!runs) continue;
  const fin = runs.filter(r => r.finished),
    sc = fin.map(r => r.score),
    med = median(sc),
    need = starPickups(def, runs[0].pickupsTotal);
  console.log(
    `${def.name.padEnd(11)} ${pad(runs.length, 4)} ${pad(fin.length, 4)} ${pad(def.scoreTarget, 9)}   ${pad(sc.length ? Math.min(...sc) : '-', 6)} / ${pad(Math.round(med), 6)} / ${pad(sc.length ? Math.max(...sc) : '-', 6)}   ${pad(med ? (med / def.scoreTarget).toFixed(2) + '×' : '-', 13)}  ${pad(pct(fin.filter(r => r.score >= def.scoreTarget).length, fin.length), 7)}  ${pad((runs.reduce((n, r) => n + r.bails.length, 0) / runs.length).toFixed(1), 9)}  ${pad(
      runs.reduce((n, r) => n + r.continues, 0),
      8,
    )}  ${pad('×' + Math.max(...runs.map(r => r.bestMult)), 6)}  ${pad('×' + median(runs.map(r => r.bestMult)), 8)}  ${pad(`${median(runs.map(r => r.pickups))} of ${runs[0].pickupsTotal} (${need})`, 10)}  ${[0, 1, 2].map(k => pad(pct(runs.filter(r => r.stars[k]).length, runs.length), 4)).join('')}`,
  );
}
console.log('pick-ups: median collected of the stage’s count (what the third star asks). ★: share of runs that earned each star.');

const all = [...byStage.values()].flat();
const cause: Record<string, number> = {};
for (const r of all) for (const b of r.bails) cause[b.reason] = (cause[b.reason] ?? 0) + 1;
const minutes = all.reduce((n, r) => n + r.seconds, 0) / 60,
  nb = all.reduce((n, r) => n + r.bails.length, 0);
console.log(
  `\nbails: ${nb} in ${minutes.toFixed(1)} min (${(nb / minutes).toFixed(1)} a minute) — ${
    Object.entries(cause)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ') || 'none'
  }`,
);
const grabs = all.reduce((n, r) => n + r.grabsHeld, 0),
  gsec = all.reduce((n, r) => n + r.grabSeconds, 0);
console.log(
  `held grabs: ${grabs} (${(grabs / all.length).toFixed(1)} a run), ${grabs ? (gsec / grabs).toFixed(2) : 0} s each on average · landed still holding: ${all.reduce((n, r) => n + r.heldIntoGround, 0)}`,
);
const share = all.filter(r => r.score > 0).map(r => r.biggestBank / r.score);
console.log(
  `combos: the biggest one is ${Math.round(median(share) * 100)}% of a run's score at the median (most: ${Math.round(Math.max(0, ...share) * 100)}%) · different tricks in a run: median ${median(all.map(r => r.tricks.size))}`,
);

// where the bails gather: the same 150 px of a stage in two or more runs
console.log('\nbail spots (two or more bails within 150 px, any run):');
let spots = 0;
for (const def of STAGES) {
  const runs = byStage.get(def.id);
  if (!runs) continue;
  const bs = runs.flatMap(r => r.bails).sort((a, b) => a.x - b.x);
  for (let i = 0; i < bs.length;) {
    let j = i + 1;
    while (j < bs.length && bs[j].x - bs[i].x <= 150) j++;
    if (j - i >= 2) {
      spots++;
      const kinds: Record<string, number> = {};
      for (const b of bs.slice(i, j)) kinds[b.reason] = (kinds[b.reason] ?? 0) + 1;
      console.log(
        `  ${def.name.padEnd(11)} x ${pad(bs[i].x, 5)}–${pad(bs[j - 1].x, 5)}  ${j - i} bails in ${runs.length} runs (${Object.entries(
          kinds,
        )
          .map(([k, v]) => `${k} ${v}`)
          .join(', ')})`,
      );
    }
    i = j;
  }
}
if (!spots) console.log('  none');

if (only) {
  console.log(`\n${only}, run by run:`);
  for (const r of byStage.get(only) ?? [])
    console.log(
      `  ${r.file.slice(0, 19)}  ${r.rec.skaterId.padEnd(6)} ${r.rec.who ?? ''}  ${pad(r.seconds.toFixed(0), 4)} s  ${pad(r.score, 6)} pts  ×${r.bestMult}  ${r.stars.map(s => (s ? '★' : '·')).join('')}  bails ${r.bails.map(b => `${b.reason[0]}@${b.x}`).join(' ') || '-'}  pick-ups ${r.pickups}/${r.pickupsTotal}  grabs held ${r.grabsHeld}${r.finished ? '' : '  (not finished)'}`,
    );
}
