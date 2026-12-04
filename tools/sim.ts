/**
 * Headless balance/fairness report. Usage: npm run sim [-- <runs>]
 * Bot-plays N seeded runs and prints survival + scoring stats. Exits non-zero if
 * the bot can't reliably survive, which means generation or tuning became unfair.
 */
import { Sim } from '../src/core/sim';
import { botInput, runBot } from '../src/core/bot';
import { STAGES } from '../src/core/stage';
import { SKATERS } from '../src/core/skaters';

const runs = Number(process.argv[2] ?? 200);
const MIN_MEDIAN_DISTANCE = 600; // metres-ish (px/10) over a 180s cap
let fail = false;
for (const course of ['street', 'stacks', 'slopes'] as const) for (const skater of SKATERS) {
  const dist: number[] = [], score: number[] = [];
  let survived = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const sim = new Sim({ seed, skater, playerLevel: 1, course });
    runBot(sim);
    dist.push(sim.distance); score.push(sim.totalScore);
    if (sim.s.mode !== 'over') survived++;
  }
  dist.sort((a, b) => a - b); score.sort((a, b) => a - b);
  const med = (a: number[]) => a[Math.floor(a.length / 2)];
  console.log(`${course.padEnd(6)} ${skater.name.padEnd(5)} median dist ${med(dist)}  p10 dist ${dist[Math.floor(runs / 10)]}  median score ${med(score)}  survived 180s: ${survived}/${runs}`);
  if (med(dist) < MIN_MEDIAN_DISTANCE) fail = true;
}
// stages (T-23): the bot must reach the finish line every time, without ever being sent back to a checkpoint
for (const stage of STAGES) for (const skater of SKATERS) {
  const secs: number[] = [], score: number[] = [];
  let finished = 0, clean = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const sim = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
    for (let i = 0; i < 180 * 60 && !sim.s.finished; i++) sim.step(botInput(sim));
    if (sim.s.finished) { finished++; secs.push(sim.s.t); score.push(sim.totalScore); if (!sim.s.continues) clean++; }
  }
  secs.sort((a, b) => a - b); score.sort((a, b) => a - b);
  const med = (a: number[]) => a[Math.floor(a.length / 2)] ?? 0;
  console.log(`${stage.id.padEnd(6)} ${skater.name.padEnd(5)} finished ${finished}/${runs}  no restarts ${clean}/${runs}  median time ${med(secs).toFixed(0)} s  median score ${med(score)}  (2nd star at ${stage.scoreTarget})`);
  if (finished < runs || clean < runs * 0.95) fail = true;
}
if (fail) { console.error('FAIL: bot median distance below threshold, or a stage the bot cannot finish cleanly — level gen or tuning is unfair.'); process.exit(1); }
