/**
 * Seed search for a stage whose layout is being changed (T-41c): lays the stage out from each seed with the generator and
 * prints the ones the review has least to say about.   npx tsx tools/seedsearch.ts bcn2 --from 1 --to 400 [--plazas 1] [--full 5]
 * Quick pass: layout, lines, pacing, patterns (no bots). `--full N` then plays the bots on the best N. Writes nothing.
 */
import { isBench } from '../src/game/art/bcnStreet';
import { buildings, review, stageSubject, thirds } from '../src/core/review';
import { STAGES } from '../src/core/stage';

const argv = process.argv.slice(2),
  opt = (n: string) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const def = STAGES.find(s => s.id === argv[0]) as { -readonly [K in keyof (typeof STAGES)[number]]: (typeof STAGES)[number][K] };
if (!def) throw new Error(`no such stage: ${argv[0]}`);
const own = def.layoutSeed;
// the stage before it in its city: this one has to ask more (the review's 'difficulty' check, and the tests' last-third load)
const before = STAGES[STAGES.indexOf(def) - 1],
  prev =
    before?.city === def.city
      ? { load: review(stageSubject(before), { play: false }).pacing.load, last: thirds(stageSubject(before))[2].load }
      : null;
if (opt('plazas') !== undefined) def.plazas = Number(opt('plazas'));
const rows: {
  ok: boolean;
  load: number;
  pload: number;
  seed: number;
  err: number;
  warn: number;
  stairs: number;
  railed: number;
  hills: number;
  text: string[];
}[] = [];
for (let seed = Number(opt('from') ?? 1); seed <= Number(opt('to') ?? 300); seed++) {
  if (seed === own) continue; // its own seed would read the baked layout
  def.layoutSeed = seed;
  const rv = review(stageSubject(def), { play: false }),
    stairs = rv.sub.level.terrain.filter(s => s.stair),
    railed = stairs.filter(s => rv.sub.level.features.some(f => f.kind === 'rail' && f.x === s.x && f.w === s.w && f.h2 !== undefined));
  // what tests/stages.test.ts and tests/bcnStreet.test.ts hold every stage to
  const lv = rv.sub.level,
    t = thirds(rv.sub),
    all = buildings(lv.features).length,
    back = lv.features.filter(f => f.kind === 'ledge' && f.step === 'setback' && !f.look),
    benches = back.filter(isBench).length,
    opening = new Set(def.acts![0].pool.map(p => p[0]));
  const ok =
    (!prev || (rv.pacing.load > prev.load + 0.02 && t[2].load > prev.last)) &&
    all >= 8 &&
    t[2].buildings >= 3 &&
    t[2].buildings >= t[0].buildings + t[1].buildings &&
    t[2].rate > t[0].rate &&
    t[2].rate >= t[1].rate &&
    t[1].load > t[0].load &&
    t[2].load > t[1].load &&
    (def.city !== 'bcn' || (benches >= 2 && benches < back.length)) &&
    lv.pieces.every(p => p.x >= 1800 || p.name.startsWith('step-') || opening.has(p.name));
  rows.push({
    ok,
    load: t[2].load,
    pload: rv.pacing.load,
    seed,
    err: rv.findings.filter(f => f.level === 'ERROR').length,
    warn: rv.findings.filter(f => f.level === 'WARN').length,
    stairs: stairs.length,
    railed: railed.length,
    hills: rv.counts.hills,
    text: rv.findings.filter(f => f.level !== 'INFO').map(f => `${f.level} ${f.check}: ${f.text}`),
  });
}
const mixed = (r: (typeof rows)[number]) => (r.railed > 0 && r.railed < r.stairs ? 1 : 0);
rows.sort((a, b) => Number(b.ok) - Number(a.ok) || a.err - b.err || a.warn - b.warn || mixed(b) - mixed(a) || b.stairs - a.stairs);
for (const r of rows.slice(0, Number(opt('show') ?? 15)))
  console.log(
    `seed ${r.seed}: ${r.ok ? 'tests ok' : 'TESTS NO'} · load ${r.pload.toFixed(2)}, last third ${r.load.toFixed(2)} · ${r.err} ERR ${r.warn} WARN · ${r.stairs} stairs (${r.railed} railed) · ${r.hills} hills`,
  );
for (const r of rows.slice(0, Number(opt('full') ?? 0))) {
  def.layoutSeed = r.seed;
  const rv = review(stageSubject(def), { seeds: [1, 2, 3] });
  console.log(
    `\nseed ${r.seed}, with the bots: ${rv.findings.filter(f => f.level === 'ERROR').length} ERR ${rv.findings.filter(f => f.level === 'WARN').length} WARN`,
  );
  for (const f of rv.findings.filter(f => f.level !== 'INFO')) console.log(`  ${f.level} ${f.check}: ${f.text}`);
}
