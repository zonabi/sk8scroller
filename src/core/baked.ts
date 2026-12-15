/**
 * ER-A2: baked stages. A stage that has been approved is stored as data — every rail, ledge, hill and pick-up where the
 * generator put it on the day it was baked — and the game loads that instead of laying the stage out again from pattern code.
 * So a pattern can be changed, or a new one added, without moving a stage people have learned, its pick-ups or its stars.
 *
 * The generator is not retired: it is how a stage is authored (`npm run bake` runs it and writes the data), it is what the
 * endless and test courses play, and it is what a stage falls back to whenever no baked layout fits — an unbaked stage, a
 * layout switch flipped in the tuning panel, or a recording from before the bake (`CFG.stageBaked` 0).
 */
import { CFG, type Tuning } from './config';
import type { Feature, Level, Piece, Pickup, Slope } from './level';

/**
 * The switches that decide WHAT a stage is made of. A baked layout is only used while they are what they were when it was
 * baked: flip one (planters off, the first stage set) and the stage is generated, as it always was.
 * Physics (gravity, jump, speed) is not here on purpose, though the generator reads it for landing room (T-37): a shipped
 * stage stays put when a feel number moves. The bots and the review then say whether it still plays; `npm run bake` re-lays it.
 */
export const LAYOUT_KNOBS = ['stageSet', 'stageBlocks', 'stageHills', 'planters', 'planterTubs', 'pickups', 'groundLines'] as const;
export type LayoutKnobs = Record<(typeof LAYOUT_KNOBS)[number], number>;
export const layoutKnobs = (cfg: Tuning = CFG): LayoutKnobs => {
  const k = {} as LayoutKnobs;
  for (const key of LAYOUT_KNOBS) k[key] = cfg[key];
  return k;
};

/** A feature as stored: itself, minus what cannot be written down (the building it shares is an index into `blocks`). */
export type BakedFeature = Omit<Feature, 'block'> & { block?: number };
/** A building several rails hang on; `stack` lists the ids of its rails when they are one above another. */
export interface BakedBlock {
  x: number;
  w: number;
  floors: number;
  id: number;
  stack?: number[];
}
export interface BakedStage {
  /** The stage's id, and the seed its layout came from (what the sim hands the level). */
  id: string;
  seed: number;
  /** The app version that baked it: for people, no rule reads it. */
  version: string;
  knobs: LayoutKnobs;
  features: BakedFeature[];
  blocks: BakedBlock[];
  terrain: Slope[];
  pickups: Omit<Pickup, 'taken'>[];
  pieces: Piece[];
}

/** Write a laid-out stage down. The level must be fresh: nothing collected, nothing trimmed. */
export function bake(level: Level, seed: number, version: string): BakedStage {
  if (!level.stage) throw new Error('only a stage can be baked');
  const blocks: NonNullable<Feature['block']>[] = [];
  const features = level.features.map(f => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(f)) if (v !== undefined && k !== 'block') out[k] = v;
    if (f.block) {
      let i = blocks.indexOf(f.block);
      if (i < 0) i = blocks.push(f.block) - 1;
      out.block = i;
    }
    return out as unknown as BakedFeature;
  });
  return {
    id: level.stage.id,
    seed,
    version,
    knobs: layoutKnobs(level.cfg),
    features,
    blocks: blocks.map(b => {
      const o: BakedBlock = { x: b.x, w: b.w, floors: b.floors, id: b.id };
      if (b.stack) o.stack = b.stack.map(f => f.id);
      return o;
    }),
    terrain: level.terrain.map(s => ({ ...s })),
    pickups: level.pickups.map(p => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, on: p.on })),
    pieces: level.pieces.map(p => ({ ...p })),
  };
}

/** A baked stage as the level holds it: fresh objects every time (a run marks pick-ups taken), buildings shared again. */
export function unbake(b: BakedStage): { features: Feature[]; terrain: Slope[]; pickups: Pickup[]; pieces: Piece[] } {
  const blocks = b.blocks.map(k => ({ x: k.x, w: k.w, floors: k.floors, id: k.id }) as NonNullable<Feature['block']>);
  const features = b.features.map(f => {
    const { block, ...rest } = f;
    const g = { ...rest } as Feature;
    if (block !== undefined) g.block = blocks[block];
    return g;
  });
  b.blocks.forEach((k, i) => {
    if (k.stack) blocks[i].stack = k.stack.map(id => features.find(f => f.id === id)!);
  });
  return {
    features,
    terrain: b.terrain.map(s => ({ ...s })),
    pickups: b.pickups.map(p => ({ ...p, taken: false })),
    pieces: b.pieces.map(p => ({ ...p })),
  };
}

/** Does this baked layout fit the tuning in force? */
export const bakedFits = (b: BakedStage, seed: number, cfg: Tuning = CFG): boolean =>
  !!cfg.stageBaked && b.seed === seed && LAYOUT_KNOBS.every(k => b.knobs[k] === cfg[k]);
