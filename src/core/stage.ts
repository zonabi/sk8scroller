/**
 * Finite stages (T-23): a fixed layout with a finish line and checkpoints, instead of an endless run.
 * A stage is data. The layout comes from `layoutSeed` (the same for every attempt, so it can be learned);
 * the run's own seed still drives the dice that are not layout (balance wobble).
 *
 * Rules, all in core/sim.ts:
 *  - a bail costs a life, as everywhere;
 *  - passing a checkpoint gives lives back (CFG.checkpointLives) and remembers the banked score;
 *  - running out of lives puts you back at the last checkpoint (or the start) with full lives and the score you
 *    had when you passed it — a stage can always be finished, the stars are the challenge;
 *  - crossing the finish line banks the combo in hand and ends the stage.
 */
/** The cities stages are set in (T-18). Decides the art; the rules never read it. */
export type City = 'nyc' | 'atx';
export interface StageDef {
  id: string; name: string;
  /** Which city's streets these are. */
  city: City;
  /** Seed for the layout only. */
  layoutSeed: number;
  /** T-23b: the seed for the layout with buildings in it (CFG.stageBlocks), picked for a good spread of them. */
  blockSeed?: number;
  /** World x of the finish line. About 170 world px are skated per second early on. */
  length: number;
  /** World x of each checkpoint, in order. */
  checkpoints: number[];
  /** Pattern difficulty rises from 0 at the start to this at the finish (the endless courses reach 1). */
  maxD: number;
  /** Extra clear street after every pattern, world px, on top of the endless courses' spacing. */
  gap: number;
  /** Score for the second star. */
  scoreTarget: number;
}

/** The first stage: built on the street course's art and patterns, easier than the endless street. */
export const STAGES: readonly StageDef[] = [
  { id: 'stage1', name: 'STAGE 1', city: 'nyc', layoutSeed: 1983, blockSeed: 1772, length: 12000, checkpoints: [4000, 8000], maxD: 0.14, gap: 40, scoreTarget: 15000 },
];
export const stageById = (id: string | undefined): StageDef => STAGES.find(s => s.id === id) ?? STAGES[0];

export interface StageResult { finished: boolean; score: number; bails: number; continues: number; seconds: number }
/** The three stars: reach the finish · beat the score target · get there without being sent back to a checkpoint. */
export const stageStars = (def: StageDef, r: StageResult): [boolean, boolean, boolean] =>
  [r.finished, r.finished && r.score >= def.scoreTarget, r.finished && r.continues === 0];
export const STAR_LABELS = (def: StageDef): [string, string, string] => ['finish', `${def.scoreTarget} points`, 'no restarts'];
