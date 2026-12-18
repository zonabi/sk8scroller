/**
 * ER-A1: seed the golden runs of a ruleset. Bot-plays a spread of runs — every course, every stage, every skater, every bot —
 * through the same recorder the game uses, and writes them to tests/golden-runs/ as `bot-…json`.
 * `npm run replay -- --verify` (part of `npm run check`) then holds every later change to them: a rule that moves one of these
 * runs without a switch of its own fails the check.
 *
 *   npm run golden             what is there, and whether each still replays exactly (writes nothing)
 *   npm run golden -- --write  write the bot runs afresh (only at the start of a ruleset: see the header of core/config.ts)
 *   npm run golden -- --add <tag>  when a change on trial moves the stages or the rules: play the stage runs again under today's
 *                              defaults and keep them beside the others as `bot-…-<tag>.json` (the others carry the tuning from
 *                              before the change, so they go on checking that its switch turns it off)
 *   npm run golden -- --stage <id>  a stage laid out afresh (re-baked on purpose): its bot runs are played again over the old ones
 *
 * Human runs belong here too: copy a recording of this ruleset from runs/ in, once it is worth keeping.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { botInput, climberInput, collectorInput, varietyInput } from '../src/core/bot';
import { RULESET, tuningOf } from '../src/core/config';
import type { Course } from '../src/core/level';
import { Recorder, analyse, type Recording } from '../src/core/replay';
import { Sim, type Input } from '../src/core/sim';
import { SKATERS } from '../src/core/skaters';
import { STAGES } from '../src/core/stage';

const dir = fileURLToPath(new URL('../tests/golden-runs', import.meta.url));
const app: string = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')).version;
const BOTS = { plain: botInput, climber: climberInput, collector: collectorInput, variety: varietyInput } as const;
type Bot = keyof typeof BOTS;
interface Plan {
  course: Course;
  stage?: string;
  bot: Bot;
  skater: number;
  seed: number;
  level: number;
  secs: number;
}
const plans: Plan[] = [];
// the endless and test courses: 60 s each, the skaters and player levels turn about
(['street', 'stacks', 'slopes', 'steps', 'plaza'] as const).forEach((course, i) => {
  plans.push({ course, bot: 'plain', skater: i % 4, seed: 11 + i, level: 1, secs: 60 });
  plans.push({ course, bot: course === 'steps' ? 'plain' : 'climber', skater: (i + 2) % 4, seed: 31 + i, level: 8, secs: 60 });
  plans.push({ course, bot: 'variety', skater: (i + 1) % 4, seed: 51 + i, level: 5, secs: 60 });
});
// every stage to its finish line, by the bots that climb, collect and vary their tricks
STAGES.forEach((def, i) => {
  (['climber', 'collector', 'variety'] as const).forEach((bot, k) =>
    plans.push({ course: 'stage', stage: def.id, bot, skater: (i + k) % 4, seed: 71 + i * 3 + k, level: [1, 5, 8][k], secs: 240 }),
  );
});

const addAt = process.argv.indexOf('--add'),
  tag = addAt >= 0 ? process.argv[addAt + 1] : '';
if (addAt >= 0 && !/^[a-z0-9]+$/.test(tag ?? '')) throw new Error('--add needs a tag: letters and digits, e.g. --add t32e');
const name = (p: Plan) => `bot-${p.stage ?? p.course}-${SKATERS[p.skater].id}-${p.bot}-${p.seed}${tag ? `-${tag}` : ''}.json`;
function play(p: Plan): Recording {
  const sim = new Sim({ seed: p.seed, skater: SKATERS[p.skater], playerLevel: p.level, course: p.course, stage: p.stage, cfg: tuningOf() });
  const rec = new Recorder(),
    bot: (s: Sim) => Input = BOTS[p.bot];
  for (let i = 0; i < p.secs * 60 && sim.s.mode !== 'over' && !sim.s.finished; i++) sim.step(rec.push({ ...bot(sim) }));
  const out = rec.finish(
    {
      app,
      device: `bot: ${p.bot}`,
      seed: p.seed,
      skaterId: SKATERS[p.skater].id,
      playerLevel: p.level,
      longRail: false,
      course: p.course,
      stage: p.stage,
    },
    sim,
  );
  return { ...out, at: `ruleset ${RULESET}`, cfg: { ...tuningOf() } };
}

// `--course <c>`: play and add that course's runs only, leaving every other golden run as it is (a new test course, T-41)
const onlyAt = process.argv.indexOf('--course'),
  only = onlyAt >= 0 ? process.argv[onlyAt + 1] : '';
// `--stage <id>`: play that stage's bot runs again over the ones there, for a stage that has been laid out afresh (T-41c)
const stAt = process.argv.indexOf('--stage'),
  one = stAt >= 0 ? process.argv[stAt + 1] : '';
if (process.argv.includes('--write') || tag || only || one) {
  fs.mkdirSync(dir, { recursive: true });
  if (!tag && !only && !one)
    for (const f of fs.readdirSync(dir)) if (f.startsWith('bot-') && f.endsWith('.json')) fs.unlinkSync(path.join(dir, f));
  let bytes = 0;
  const todo = one
    ? plans.filter(p => p.stage === one)
    : only
      ? plans.filter(p => !p.stage && p.course === only)
      : tag
        ? plans.filter(p => p.stage)
        : plans;
  for (const p of todo) {
    const rec = play(p),
      text = JSON.stringify(rec);
    if (!analyse(rec).exact) throw new Error(`${name(p)} does not replay exactly: the recorder and the sim disagree`);
    fs.writeFileSync(path.join(dir, name(p)), text);
    bytes += text.length;
    const r = rec.result;
    console.log(
      `${name(p).padEnd(44)}${String(Math.round(r.steps / 60)).padStart(4)} s ${String(r.score).padStart(7)} pts  ${r.finished ? 'finished' : r.over ? 'out of lives' : 'cut'}`,
    );
  }
  console.log(`\nwrote ${todo.length} bot runs (${Math.round(bytes / 1024)} KB) to tests/golden-runs`);
} else {
  const files = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter(f => f.endsWith('.json'))
        .sort()
    : [];
  let bad = 0;
  for (const f of files) {
    const rec: Recording = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')),
      a = analyse(rec);
    if (!a.exact) bad++;
    console.log(`${f.padEnd(56)}${a.exact ? 'exact' : a.foreign ? 'ANOTHER RULESET' : 'DOES NOT MATCH'}`);
  }
  console.log(
    `\n${files.length} golden runs (${files.filter(f => f.startsWith('bot-')).length} bot, ${files.filter(f => !f.startsWith('bot-')).length} human), ${bad} not exact`,
  );
  process.exit(bad ? 1 : 0);
}
