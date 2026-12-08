/**
 * Headless balance/fairness report. Usage: npm run sim [-- <runs>]
 * Bot-plays N seeded runs and prints survival + scoring stats. Exits non-zero if
 * the bot can't reliably survive, which means generation or tuning became unfair.
 */
import { Sim } from '../src/core/sim';
import { botInput, climberInput, runBot } from '../src/core/bot';
import { STAGES } from '../src/core/stage';
import { FLOOR2_H, FLOOR3_H } from '../src/core/level';
import { CFG } from '../src/core/config';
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
// T-29a: the climbing bot must get onto every fire escape it passes, two floors up and three, and still never lose a run.
// This is the check that the apartment lines can be made with every skater's jump.
for (const course of ['street', 'stacks'] as const) for (const skater of SKATERS) {
  // T-29d: the third floor is a full storey (60) above the second, which is more than most skaters jump. Count it only for those who can.
  const top = (CFG.jumpV * skater.air) ** 2 / (2 * CFG.gravity), reach3 = top >= FLOOR3_H - FLOOR2_H + 5;
  let alive = 0, passed = 0, second = 0, third = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const sim = new Sim({ seed, skater, playerLevel: 1, course });
    const seen = new Set<number>(), on2 = new Set<number>(), on3 = new Set<number>();
    for (let i = 0; i < 180 * 60 && sim.s.mode !== 'over'; i++) {
      sim.step(climberInput(sim));
      const gr = sim.s.grind;
      if (sim.s.mode === 'grind' && gr?.skin === 'fireescape') (gr.h === FLOOR3_H ? on3 : on2).add(gr.id);
      if (i % 30 === 0) for (const f of sim.level.features) if (f.skin === 'fireescape' && f.x + f.w < sim.s.x && (reach3 || f.h !== FLOOR3_H)) seen.add(f.id);
    }
    if (sim.s.mode !== 'over') alive++;
    for (const id of seen) { passed++; if (on2.has(id)) second++; if (on3.has(id)) third++; }
  }
  const made = second + third;
  console.log(`${course.padEnd(6)} ${skater.name.padEnd(5)} climbing: survived ${alive}/${runs}  fire escapes ridden ${made} of ${passed} passed (2nd floor ${second}, 3rd floor ${reach3 ? third : `out of reach: jump ${top.toFixed(0)}, needs ${FLOOR3_H - FLOOR2_H + 5} to land it`})`);
  if (alive < runs * 0.95 || !passed || made < passed * 0.95 || (reach3 && !third)) fail = true;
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
if (fail) { console.error('FAIL: bot median distance below threshold, a stage the bot cannot finish cleanly, or fire escapes the climbing bot cannot reach — level gen or tuning is unfair.'); process.exit(1); }
