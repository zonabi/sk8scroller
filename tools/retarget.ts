/**
 * ER-A2: work the second-star targets out again, so nobody edits the numbers by hand.
 * A stage's second star is the climbing bot's median score × 1.25 to the nearest 500 (`secondStar`, core/review.ts), played on
 * the stage as the game plays it (the baked layout). It moves when a scoring or physics rule changes, or when a stage is baked again.
 *
 *   npm run retarget             the target each stage has and the one it should have (exit 1 if any is stale)
 *   npm run retarget -- --write  rewrite the stale ones in src/core/stage.ts and in the test that lists them
 *
 * Only `scoreTarget` moves. `scoreTargetWas` is the target under the scoring from before P-28 and belongs to old recordings.
 * A new target changes what a saved second star was earned against: say so in DECISIONS when it ships.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { botPlay, secondStar, stageSubject } from '../src/core/review';
import { stages } from '../src/core/stage';

const write = process.argv.includes('--write');
const file = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const before = stages().map(d => d.scoreTarget);
const rows = stages().map(def => {
  const c = botPlay(stageSubject(def), [1, 2, 3]).stats.climber;
  return { def, median: c.medScore, want: secondStar(c.medScore) };
});
for (const r of rows)
  console.log(
    `${r.def.id.padEnd(8)}climbing bot median ${String(r.median).padStart(6)} → ${String(r.want).padStart(6)}   has ${String(r.def.scoreTarget).padStart(6)}${r.want === r.def.scoreTarget ? '' : '   STALE'}`,
  );
const stale = rows.filter(r => r.want !== r.def.scoreTarget);
if (!stale.length) console.log('\nevery target is current');
else if (!write) {
  console.log(`\n${stale.length} stale (add --write to rewrite them)`);
  process.exit(1);
} else {
  const path = file('../src/core/stage.ts');
  let src = fs.readFileSync(path, 'utf8');
  for (const r of stale) {
    // the second set's row for this stage: `v2({ id: '<id>', … scoreTarget: N, scoreTargetWas: …`
    const re = new RegExp(`(v2\\(\\{ id: '${r.def.id}',[^\\n]*? scoreTarget: )\\d+(, scoreTargetWas:)`);
    if (!re.test(src)) throw new Error(`could not find ${r.def.id}'s target in stage.ts`);
    src = src.replace(re, `$1${r.want}$2`);
  }
  fs.writeFileSync(path, src);
  const tpath = file('../tests/stages.test.ts'),
    test = fs.readFileSync(tpath, 'utf8'),
    was = `toEqual([${before.join(', ')}])`,
    now = `toEqual([${rows.map(r => r.want).join(', ')}])`;
  if (test.includes(was)) fs.writeFileSync(tpath, test.replace(was, now));
  else console.log(`note: tests/stages.test.ts does not list ${was}: update its expectation by hand`);
  console.log(`\nrewrote ${stale.map(r => `${r.def.id} ${r.def.scoreTarget} → ${r.want}`).join(', ')}`);
}
