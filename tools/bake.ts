/**
 * ER-A2: bake stages. The generator is the authoring tool; this writes what it lays out to `src/core/stages/set<N>.ts`,
 * which is what the game plays from then on.
 *
 *   npm run bake                 what would change, stage by stage (writes nothing; exit 0)
 *   npm run bake -- --write      bake every stage that has no baked layout yet (a new stage)
 *   npm run bake -- atx2 --write re-bake the stages named, replacing what is stored (a deliberate change to a shipped stage)
 *   npm run bake -- --all --write   re-bake all of them
 *
 * A stage whose stored layout differs from what the generator gives today is reported as "drifted": that is the point of
 * baking (a pattern changed, the stage did not), not an error. Re-bake one only when the stage itself is meant to change —
 * then `npm run retarget -- --write` for its second star, and `npm run review -- <id>`.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CFG, withTuning } from '../src/core/config';
import { bake, type BakedStage } from '../src/core/baked';
import { BAKED } from '../src/core/stages';
import { Level } from '../src/core/level';
import { stages } from '../src/core/stage';

const args = process.argv.slice(2),
  write = args.includes('--write'),
  all = args.includes('--all'),
  named = args.filter(a => !a.startsWith('--'));
const version: string = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')).version;
const set = CFG.stageSet,
  stored = BAKED[set] ?? {};
for (const id of named) if (!stages().some(d => d.id === id)) throw new Error(`no stage '${id}' in set ${set}`);

const same = (a: BakedStage, b: BakedStage): boolean => JSON.stringify({ ...a, version: '' }) === JSON.stringify({ ...b, version: '' });
const out: Record<string, BakedStage> = {};
let changed = 0;
for (const def of stages()) {
  const seed = (CFG.stageBlocks && def.blockSeed) || def.layoutSeed;
  // generated under the defaults, whatever is in force here
  const fresh = withTuning({ ...CFG }, () => bake(new Level(seed, { course: 'stage', stage: def, generate: true }), seed, version));
  const old = stored[def.id];
  const state = !old ? 'not baked' : same(old, fresh) ? 'as generated' : 'drifted from the generator';
  const take = !old ? write : (all || named.includes(def.id)) && !same(old, fresh);
  out[def.id] = take || !old ? fresh : old;
  if (take && write) changed++;
  const n = (b: BakedStage) => `${b.features.length} features, ${b.terrain.length} slopes, ${b.pickups.length} pick-ups`;
  console.log(
    `${def.id.padEnd(8)}${state.padEnd(28)}${old ? `stored (${old.version}): ${n(old)}` : ''}${
      state === 'drifted from the generator' || !old ? `${old ? ' · ' : ''}generator today: ${n(fresh)}` : ''
    }${take && write ? '  → BAKED' : ''}`,
  );
}
if (write && changed) {
  const row = (v: unknown) => JSON.stringify(v);
  const stage = (b: BakedStage) =>
    [
      `  ${row(b.id)}: {`,
      `    id: ${row(b.id)}, seed: ${b.seed}, version: ${row(b.version)},`,
      `    knobs: ${row(b.knobs)},`,
      `    features: [\n${b.features.map(f => `      ${row(f)},`).join('\n')}\n    ],`,
      `    blocks: [\n${b.blocks.map(f => `      ${row(f)},`).join('\n')}\n    ],`,
      `    terrain: [\n${b.terrain.map(f => `      ${row(f)},`).join('\n')}\n    ],`,
      `    pickups: [\n${b.pickups.map(f => `      ${row(f)},`).join('\n')}\n    ],`,
      `    pieces: [\n${b.pieces.map(f => `      ${row(f)},`).join('\n')}\n    ],`,
      `  },`,
    ].join('\n');
  const text = `// Written by \`npm run bake\` (tools/bake.ts, ER-A2). Do not edit by hand: change the stage's definition or its patterns and bake it again.
// Each stage as the generator laid it out on the day it was approved. The game plays these; pattern code can move on without them.
import type { BakedStage } from '../baked';

export const BAKED_SET${set}: Readonly<Record<string, BakedStage>> = {
${Object.values(out).map(stage).join('\n')}
};
`;
  fs.writeFileSync(fileURLToPath(new URL(`../src/core/stages/set${set}.ts`, import.meta.url)), text);
  console.log(`\nwrote src/core/stages/set${set}.ts (${changed} stage${changed === 1 ? '' : 's'} baked)`);
} else if (write) console.log('\nnothing to bake');
else console.log('\nnothing written (add --write)');
