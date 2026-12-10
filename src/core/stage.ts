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
  /** One line for the stage picker. */
  blurb?: string;
  /**
   * T-18: the patterns this stage is built from, each [name, weight, from]: a name from `PATTERN_NAMES` (core/level.ts), how
   * often it is drawn, and how far into the stage (0..1) it starts to appear (default: from the start).
   * Absent on STAGE 1 (New York 1), which keeps its first layout rules: street patterns plus `STAGE_BLOCKS`.
   */
  pool?: readonly (readonly [name: string, weight: number, from?: number])[];
  /** Pattern difficulty at the start line (default 0); it rises to `maxD` at the finish. */
  minD?: number;
  /** T-24d: how hilly, 0..1 — the chance, after a pattern on level street, that the ground climbs or rolls next (`CFG.stageHills`). Absent = flat. */
  hills?: number;
  /** T-26: how many pick-ups to lay, fewer if the stage has too few hard lines for them (default 5; `CFG.pickups`). */
  pickups?: number;
}

type Pool = NonNullable<StageDef['pool']>;
/** New York 2: the street with STACKS' stepped rails mixed in, and both three-storey blocks once it is under way. */
const NYC2: Pool = [
  ['cone', 3], ['cones', 2, 0.1], ['barrier', 2], ['rail', 3], ['downrail', 2], ['uprail', 1.5, 0.1], ['rail-over-cones', 2, 0.1], ['ledge', 2],
  ['double-rail', 1.5, 0.2], ['kicker', 2], ['kicker-to-rail', 1, 0.4],
  ['shop', 2], ['apartment', 2], ['apartment-tall', 1.2, 0.25], ['apartment-tower', 1.2, 0.3], ['walk-up', 1, 0.3],
  ['double-decker', 2.5], ['steps-up', 2, 0.15], ['steps-down', 2, 0.2],
];
/** New York 3: the hardest pool — three decks, rails over cones, towers, a kicker onto a high rail — and the least room between. */
const NYC3: Pool = [
  ['cone', 3], ['cones', 4], ['barrier', 4], ['rail', 2.5], ['downrail', 2], ['uprail', 2], ['rail-over-cones', 2.5], ['ledge', 2],
  ['double-rail', 2], ['kicker', 1.5], ['kicker-to-rail', 2],
  ['shop', 1.5], ['apartment', 1.5], ['apartment-tall', 1.5, 0.1], ['apartment-tower', 2, 0.1], ['walk-up', 1.5, 0.15],
  ['double-decker', 2], ['steps-up', 2], ['steps-down', 2], ['rail-over-cones-high', 2, 0.1], ['triple-decker', 2, 0.2],
];
/** Austin 1 (CITIES.md: "Flow. Long, low, fast lines; kickers into long ledges"): long ledges and rails, shops with planters, low hills. No tall buildings. */
const ATX1: Pool = [
  ['long-ledge', 3], ['long-rail', 2.5], ['ledge', 2], ['rail', 2], ['downrail', 1.5, 0.1], ['kicker', 2], ['kicker-to-ledge', 2, 0.15], ['ledge-to-rail', 1.5, 0.2],
  ['cone', 2.5], ['cones', 1, 0.3], ['barrier', 1.5, 0.15], ['shop', 3], ['shop-tubs', 2.5], ['kicker-to-high-rail', 2, 0.25],
];
/** Austin 2: the same flow with two-storey blocks, rails over cones and a kicker onto a high rail. */
const ATX2: Pool = [
  ['long-ledge', 3], ['long-rail', 2.5], ['ledge', 1.5], ['rail', 2], ['downrail', 1.5], ['uprail', 1.5], ['kicker', 1.5], ['kicker-to-ledge', 2], ['ledge-to-rail', 2],
  ['double-rail', 1.5, 0.1], ['rail-over-cones', 1.5, 0.1], ['kicker-to-rail', 1.5, 0.3], ['double-decker', 1.5, 0.15],
  ['cone', 2.5], ['cones', 2], ['barrier', 2], ['shop', 2], ['shop-tubs', 2], ['apartment', 2, 0.1], ['kicker-to-high-rail', 1.5, 0.2],
];
/** Austin 3: steeper odds of a hill, three-storey blocks, stepped rails, and the least room between. */
const ATX3: Pool = [
  ['long-ledge', 2.5], ['long-rail', 2.5], ['ledge', 1.5], ['rail', 1.5], ['downrail', 2], ['uprail', 2], ['kicker', 1.5], ['kicker-to-ledge', 2], ['ledge-to-rail', 2],
  ['double-rail', 2], ['rail-over-cones', 2], ['kicker-to-rail', 2], ['double-decker', 1.5], ['steps-down', 1.5, 0.1], ['rail-over-cones-high', 1.5, 0.15],
  ['cone', 3], ['cones', 3.5], ['barrier', 3.5], ['shop', 1.5], ['shop-tubs', 2], ['apartment', 1.5], ['apartment-tall', 1.2, 0.15], ['apartment-tower', 1.2, 0.2], ['kicker-to-high-rail', 1.5],
];

/**
 * The stages, in the order they are played: three to a city, rising in difficulty (his call, 2026-12-10: New York first, Austin second).
 * 'stage1' is New York 1 and keeps its id (saves and recordings carry it) and its first layout rules. Seeds are picked by
 * searching, as `blockSeed` was (DECISIONS, 2026-12-10); score targets sit about a fifth above the plain bot's median.
 */
export const STAGES: readonly StageDef[] = [
  { id: 'stage1', name: 'NEW YORK 1', city: 'nyc', layoutSeed: 1983, blockSeed: 1772, length: 12000, checkpoints: [4000, 8000], maxD: 0.14, gap: 40, scoreTarget: 17500, blurb: 'shops and a first fire escape' },
  { id: 'nyc2', name: 'NEW YORK 2', city: 'nyc', layoutSeed: 231, length: 16000, checkpoints: [4000, 8000, 12000], minD: 0.1, maxD: 0.4, gap: 25, scoreTarget: 34500, pool: NYC2, pickups: 6, blurb: 'stacked rails · three-storey blocks' },
  { id: 'nyc3', name: 'NEW YORK 3', city: 'nyc', layoutSeed: 86, length: 21000, checkpoints: [5200, 10500, 15800], minD: 0.3, maxD: 0.8, gap: 10, scoreTarget: 47000, pool: NYC3, pickups: 7, blurb: 'towers · three decks · tight' },
  { id: 'atx1', name: 'AUSTIN 1', city: 'atx', layoutSeed: 242, length: 12000, checkpoints: [4000, 8000], minD: 0, maxD: 0.2, gap: 15, scoreTarget: 10500, pool: ATX1, hills: 0.35, pickups: 5, blurb: 'long ledges · low hills' },
  { id: 'atx2', name: 'AUSTIN 2', city: 'atx', layoutSeed: 637, length: 16000, checkpoints: [4000, 8000, 12000], minD: 0.1, maxD: 0.45, gap: 10, scoreTarget: 17500, pool: ATX2, hills: 0.5, pickups: 6, blurb: 'hills with a step · planters' },
  { id: 'atx3', name: 'AUSTIN 3', city: 'atx', layoutSeed: 499, length: 21000, checkpoints: [5200, 10500, 15800], minD: 0.3, maxD: 0.8, gap: 0, scoreTarget: 33000, pool: ATX3, hills: 0.5, pickups: 7, blurb: 'steep hills · blocks · tight' },
];
/** The cities, in the order they open. */
export const CITIES: readonly { id: City; name: string }[] = [{ id: 'nyc', name: 'NEW YORK' }, { id: 'atx', name: 'AUSTIN' }];
/** A city's stages, in order. */
export const stagesOf = (city: City): StageDef[] => STAGES.filter(s => s.city === city);
/** A stage's number within its city, from 1. */
export const stageNumber = (def: StageDef): number => stagesOf(def.city).indexOf(def) + 1;
export const stageById = (id: string | undefined): StageDef => STAGES.find(s => s.id === id) ?? STAGES[0];

/** `pickups` / `pickupsTotal` (T-26): how many were collected, of how many the stage has. They do not count toward the stars. */
export interface StageResult { finished: boolean; score: number; bails: number; continues: number; seconds: number; pickups?: number; pickupsTotal?: number }
/** The three stars: reach the finish · beat the score target · get there without being sent back to a checkpoint. */
export const stageStars = (def: StageDef, r: StageResult): [boolean, boolean, boolean] =>
  [r.finished, r.finished && r.score >= def.scoreTarget, r.finished && r.continues === 0];
export const STAR_LABELS = (def: StageDef): [string, string, string] => ['finish', `${def.scoreTarget} points`, 'no restarts'];
