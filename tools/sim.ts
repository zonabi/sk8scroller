/**
 * Headless balance/fairness report. Usage: npm run sim [-- <runs>]
 * Bot-plays N seeded runs and prints survival + scoring stats. Exits non-zero if
 * the bot can't reliably survive, which means generation or tuning became unfair.
 * The runs are spread over the machine's cores; SIM_JOBS=<n> sets how many (1 = in this process).
 */
import { Sim } from '../src/core/sim';
import { botInput, climberInput, collectorInput, runBot, varietyInput } from '../src/core/bot';
import { STAGES, stageNumber, starCombo } from '../src/core/stage';
import { FLOOR3_H } from '../src/core/level';
import { SKATERS } from '../src/core/skaters';
import { fork } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const runs = Number(process.argv[2] ?? 200);
const MIN_MEDIAN_DISTANCE = 600; // metres-ish (px/10) over a 180s cap
// Every block below is a job: it plays its runs and returns its lines of the report. Jobs share nothing, so they are spread over
// the machine's cores (child processes), and the report is printed in the order the jobs were listed: the same report as one
// after the other, in a fraction of the time. SIM_JOBS=1 plays them in this process.
interface Result {
  lines: string[];
  fail: boolean;
}
const jobs: { weight: number; run: () => Result }[] = [];
let lines: string[] = [],
  fail = false;
const log = (s: string): void => {
  lines.push(s);
};
/** `weight`: roughly how long the job takes next to the others, so the long ones are handed out first. */
const job = (weight: number, body: () => void): void => {
  jobs.push({
    weight,
    run: () => {
      lines = [];
      fail = false;
      body();
      return { lines, fail };
    },
  });
};
for (const course of ['street', 'stacks', 'slopes', 'steps', 'plaza'] as const)
  for (const skater of SKATERS) {
    job(1, () => {
      const dist: number[] = [],
        score: number[] = [];
      let survived = 0;
      for (let seed = 1; seed <= runs; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course });
        runBot(sim);
        dist.push(sim.distance);
        score.push(sim.totalScore);
        if (sim.s.mode !== 'over') survived++;
      }
      dist.sort((a, b) => a - b);
      score.sort((a, b) => a - b);
      const med = (a: number[]) => a[Math.floor(a.length / 2)];
      log(
        `${course.padEnd(6)} ${skater.name.padEnd(5)} median dist ${med(dist)}  p10 dist ${dist[Math.floor(runs / 10)]}  median score ${med(score)}  survived 180s: ${survived}/${runs}`,
      );
      if (med(dist) < MIN_MEDIAN_DISTANCE) fail = true;
    });
  }
// T-29a: the climbing bot must get onto every fire escape it passes, two floors up and three, and still never lose a run.
// This is the check that the apartment lines can be made with every skater's jump.
for (const course of ['street', 'stacks'] as const)
  for (const skater of SKATERS) {
    job(2, () => {
      let alive = 0,
        passed = 0,
        second = 0,
        third = 0;
      for (let seed = 1; seed <= runs; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course });
        const seen = new Set<number>(),
          on2 = new Set<number>(),
          on3 = new Set<number>();
        for (let i = 0; i < 180 * 60 && sim.s.mode !== 'over'; i++) {
          sim.step(climberInput(sim));
          const gr = sim.s.grind;
          if (sim.s.mode === 'grind' && gr?.skin === 'fireescape') (gr.h === FLOOR3_H ? on3 : on2).add(gr.id);
          if (i % 30 === 0) for (const f of sim.level.features) if (f.skin === 'fireescape' && f.x + f.w < sim.s.x) seen.add(f.id);
        }
        if (sim.s.mode !== 'over') alive++;
        for (const id of seen) {
          passed++;
          if (on2.has(id)) second++;
          if (on3.has(id)) third++;
        }
      }
      const made = second + third;
      log(
        `${course.padEnd(6)} ${skater.name.padEnd(5)} climbing: survived ${alive}/${runs}  fire escapes ridden ${made} of ${passed} passed (2nd floor ${second}, 3rd floor ${third})`,
      );
      if (alive < runs * 0.95 || !passed || made < passed * 0.95 || !third) fail = true;
    });
  }

// T-41: on PLAZA both bots must get down every stair without touching its steps — by the handrail where there is one, by a
// jump from the top where there is not — and never lose a run. This is the check that a stair can be made with every skater's jump.
for (const skater of SKATERS)
  for (const [name, bot] of [
    ['plain', botInput],
    ['climbing', climberInput],
  ] as const) {
    job(2, () => {
      let alive = 0,
        rail = 0,
        jump = 0,
        rolled = 0;
      for (let seed = 1; seed <= runs; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course: 'plaza' });
        let last = -1;
        for (let i = 0; i < 180 * 60 && sim.s.mode !== 'over'; i++) {
          for (const e of sim.step(bot(sim))) if (e.type === 'stairs' || (e.type === 'bail' && e.reason === 'stairs')) rolled++;
          const st = sim.level.stairAhead(sim.s.x);
          if (st && st.x !== last && sim.s.x >= st.x + st.w / 2) {
            last = st.x;
            if (sim.s.mode === 'grind') rail++;
            else if (sim.s.mode === 'air') jump++;
          }
        }
        if (sim.s.mode !== 'over') alive++;
      }
      log(
        `plaza  ${skater.name.padEnd(5)} ${name.padEnd(8)} stairs by the handrail ${rail}  jumped ${jump}  rolled down ${rolled}  survived 180s: ${alive}/${runs}`,
      );
      if (rolled || alive < runs || !rail || !jump) fail = true;
    });
  }
// stages (T-23): the bot must reach the finish line every time, without ever being sent back to a checkpoint.
// T-27b: on the second set it must also never slam on a first stage, and nowhere may every skater slam at the same place
// (that is the layout, not the dice). A stage of the second set runs to about 130 s.
const STAGE_SECS = 240;
for (const stage of STAGES) {
  job(4, () => {
    const where = new Map<number, Set<string>>();
    let slams = 0;
    for (const skater of SKATERS) {
      const secs: number[] = [],
        score: number[] = [];
      let finished = 0,
        clean = 0,
        mine = 0;
      for (let seed = 1; seed <= runs; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
        for (let i = 0; i < STAGE_SECS * 60 && !sim.s.finished; i++)
          for (const e of sim.step(botInput(sim)))
            if (e.type === 'bail' && e.reason === 'obstacle') {
              mine++;
              const at = Math.round(sim.s.x / 150);
              if (!where.has(at)) where.set(at, new Set());
              where.get(at)!.add(skater.name);
            }
        if (sim.s.finished) {
          finished++;
          secs.push(sim.s.t);
          score.push(sim.totalScore);
          if (!sim.s.continues) clean++;
        }
      }
      secs.sort((a, b) => a - b);
      score.sort((a, b) => a - b);
      const med = (a: number[]) => a[Math.floor(a.length / 2)] ?? 0;
      log(
        `${stage.id.padEnd(6)} ${skater.name.padEnd(5)} finished ${finished}/${runs}  no restarts ${clean}/${runs}  obstacle slams ${mine}  median time ${med(secs).toFixed(0)} s  median score ${med(score)}  (2nd star at ${stage.scoreTarget})`,
      );
      slams += mine;
      if (finished < runs || clean < runs * 0.95) fail = true;
    }
    if (stage.acts) {
      const every = [...where.entries()].filter(([, who]) => who.size === SKATERS.length).map(([at]) => at * 150);
      if (stageNumber(stage) === 1 && slams) {
        log(`${stage.id.padEnd(6)} the plain bot ran into something ${slams} times: a first stage must be slam-free for it`);
        fail = true;
      }
      if (every.length) {
        log(`${stage.id.padEnd(6)} every skater's plain bot ran into something near x ${every.join(', ')}: a hotspot`);
        fail = true;
      }
    }
  });
}
// T-18 / T-26: the climbing bot on every stage — it must finish clean too, and between the bots every pick-up must be collected by somebody
// (the climbing bot alone rides over the top of some: a pick-up under a line it climbs is the collecting bot's to get)
for (const stage of STAGES) {
  job(8, () => {
    const got = new Set<number>();
    let total = 0;
    for (const skater of SKATERS) {
      const picked: number[] = [],
        score: number[] = [];
      let finished = 0,
        clean = 0;
      for (let seed = 1; seed <= runs; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
        total = sim.level.pickups.length;
        for (let i = 0; i < STAGE_SECS * 60 && !sim.s.finished; i++)
          for (const e of sim.step(climberInput(sim))) if (e.type === 'pickup') got.add(e.id);
        if (sim.s.finished) {
          finished++;
          picked.push(sim.s.picked);
          score.push(sim.totalScore);
          if (!sim.s.continues) clean++;
        }
        if (seed <= 5) {
          const plain = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
          for (let i = 0; i < STAGE_SECS * 60 && !plain.s.finished; i++)
            for (const e of plain.step(botInput(plain))) if (e.type === 'pickup') got.add(e.id);
        }
      }
      picked.sort((a, b) => a - b);
      score.sort((a, b) => a - b);
      // T-27c: "all pick-ups" is the third star, so each skater must be able to get every one in a single run: the collecting bot does it
      const tries = Math.min(runs, 20);
      let all = 0;
      for (let seed = 1; seed <= tries && total; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
        for (let i = 0; i < STAGE_SECS * 60 && !sim.s.finished; i++)
          for (const e of sim.step(collectorInput(sim))) if (e.type === 'pickup') got.add(e.id);
        if (sim.s.finished && sim.s.picked >= total) all++;
      }
      log(
        `${stage.id.padEnd(6)} ${skater.name.padEnd(5)} climbing: finished ${finished}/${runs}  no restarts ${clean}/${runs}  median score ${score[Math.floor(score.length / 2)] ?? 0}  pick-ups ${picked[0] ?? 0}–${picked[picked.length - 1] ?? 0} of ${total}  ·  collecting: all ${total} in ${all}/${tries} runs`,
      );
      if (finished < runs || clean < runs * 0.95) fail = true;
      if (stage.acts && total && all < tries * 0.5) {
        log(`${stage.id.padEnd(6)} ${skater.name} cannot reliably collect every pick-up in one run`);
        fail = true;
      }
    }
    if (got.size < total) {
      log(`${stage.id.padEnd(6)} pick-ups nobody collected: ${total - got.size} of ${total}`);
      fail = true;
    }
  });
}
// P-28 / T-27d: what a repertoire reaches. The bots above press one trick button, so their multiplier stops at ×2 or ×3; the
// variety bot (the climbing bot doing a different grab each jump and switching stance on the rail) shows what the first star
// asks and what variety pays. A report only: it is a measure, not a fairness check, and nothing here fails the run.
for (const stage of STAGES) {
  job(2, () => {
    const goal = starCombo(stage),
      tries = Math.min(runs, 20);
    for (const skater of SKATERS) {
      const score: number[] = [],
        best: number[] = [];
      let finished = 0,
        clean = 0,
        slams = 0,
        first = 0,
        plainFirst = 0;
      for (let seed = 1; seed <= tries; seed++) {
        const sim = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
        for (let i = 0; i < STAGE_SECS * 60 && !sim.s.finished; i++)
          for (const e of sim.step(varietyInput(sim))) if (e.type === 'bail') slams++;
        if (sim.s.finished) {
          finished++;
          score.push(sim.totalScore);
          best.push(sim.s.bestMult);
          if (!sim.s.continues) clean++;
          if (goal && sim.s.bestMult >= goal) first++;
        }
        const climb = new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: stage.id });
        for (let i = 0; i < STAGE_SECS * 60 && !climb.s.finished; i++) climb.step(climberInput(climb));
        if (climb.s.finished && goal && climb.s.bestMult >= goal) plainFirst++;
      }
      score.sort((a, b) => a - b);
      best.sort((a, b) => a - b);
      log(
        `${stage.id.padEnd(6)} ${skater.name.padEnd(5)} variety: finished ${finished}/${tries}  no restarts ${clean}/${tries}  slams ${slams}  median score ${score[Math.floor(score.length / 2)] ?? 0}  biggest multiplier ×${best[0] ?? 0}–×${best[best.length - 1] ?? 0}${goal ? `  ·  1st star (×${goal} combo): variety ${first}/${tries}, climbing ${plainFirst}/${tries}` : ''}`,
      );
    }
  });
}

const FAIL =
  'FAIL: bot median distance below threshold, a stage a bot cannot finish cleanly, a slam hotspot on a stage, a pick-up no bot collects (or a skater who cannot collect them all in one run), or fire escapes the climbing bot cannot reach — level gen or tuning is unfair.';
const finish = (failed: boolean): void => {
  if (failed) {
    console.error(FAIL);
    process.exit(1);
  }
};

if (process.send) {
  // a worker: play the job asked for, send its lines back
  process.on('message', (i: number) => {
    process.send!({ i, ...jobs[i].run() });
  });
} else {
  const want = Number(process.env.SIM_JOBS) || os.availableParallelism();
  const workers = Math.max(1, Math.min(want, jobs.length));
  if (workers === 1) {
    let failed = false;
    for (const j of jobs) {
      const r = j.run();
      for (const l of r.lines) console.log(l);
      failed ||= r.fail;
    }
    finish(failed);
  } else {
    const queue = jobs.map((_, i) => i).sort((a, b) => jobs[b].weight - jobs[a].weight || a - b);
    const done: (Result | undefined)[] = jobs.map(() => undefined);
    let printed = 0,
      left = jobs.length,
      failed = false;
    const kids = Array.from({ length: workers }, () =>
      fork(fileURLToPath(import.meta.url), [String(runs)], { execArgv: process.execArgv }),
    );
    const stop = (): void => {
      for (const k of kids) k.kill();
    };
    for (const kid of kids) {
      const next = (): void => {
        const i = queue.shift();
        if (i !== undefined) kid.send(i);
      };
      kid.on('message', (m: Result & { i: number }) => {
        done[m.i] = m;
        failed ||= m.fail;
        left--;
        for (let r = done[printed]; r; r = done[++printed]) for (const l of r.lines) console.log(l);
        if (left) next();
        else {
          stop();
          finish(failed);
        }
      });
      // a worker that dies takes the report with it: say so, do not print half a report and pass
      kid.on('exit', code => {
        if (left) {
          stop();
          console.error(`sim: a worker stopped early (exit ${code})`);
          process.exit(1);
        }
      });
      next();
    }
  }
}
