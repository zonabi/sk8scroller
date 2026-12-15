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
import { CFG, type Tuning } from './config';

/** The cities stages are set in (T-18). Decides the art; the rules never read it. */
export type City = 'nyc' | 'atx';
export interface StageDef {
  id: string;
  name: string;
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
  /** Score for the second star. On the second set it follows the scoring in force (see `v2`): read it at use, do not copy it. */
  scoreTarget: number;
  /** The second set's target under the scoring from before P-28 (`CFG.comboDistinct` 0). */
  scoreTargetWas?: number;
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
  /**
   * T-27b, the second set: the stage as a run of acts, each with its own patterns, spacing and hills (`Level.layOutActs`).
   * A stage with acts ignores `pool`, `gap` and `hills`; `minD` is still where the spacing starts and `maxD` where it ends.
   */
  acts?: readonly Act[];
  /** T-27b: the patterns the stage ends on, in order, laid end to end just before the finish line's clear street. */
  finale?: readonly string[];
  /** T-27b: how high this stage's raised stretches may be, world px (each from 24, 36, 48, 60). Default 36 and 48. */
  hillTops?: readonly number[];
  /** T-27d: the first star's goal — bank a combo multiplied by at least this (`CFG.starCombo`). Default: 3 + the stage's number in its city (×4, ×5, ×6). */
  multGoal?: number;
}
/**
 * T-27b: one act of a stage. `to` is where it ends (0..1 of the stage's length); `pool` its patterns as [name, weight];
 * `d` the spacing difficulty reached at its end (it rises evenly through the act from the act before's: 0 = roomy, 1 = the
 * least room the endless courses ever leave); `gap` extra clear street after every pattern; `hills` the chance, after a
 * pattern on level street, that the ground climbs or rolls next.
 */
export interface Act {
  to: number;
  d: number;
  gap: number;
  pool: Pool;
  hills?: number;
}

type Pool = readonly (readonly [name: string, weight: number, from?: number])[];
/** New York 2: the street with STACKS' stepped rails mixed in, and both three-storey blocks once it is under way. */
// prettier-ignore
const NYC2: Pool = [
  ['cone', 3], ['cones', 2, 0.1], ['barrier', 2], ['rail', 3], ['downrail', 2], ['uprail', 1.5, 0.1], ['rail-over-cones', 2, 0.1], ['ledge', 2],
  ['double-rail', 1.5, 0.2], ['kicker', 2], ['kicker-to-rail', 1, 0.4],
  ['shop', 2], ['apartment', 2], ['apartment-tall', 1.2, 0.25], ['apartment-tower', 1.2, 0.3], ['walk-up', 1, 0.3],
  ['double-decker', 2.5], ['steps-up', 2, 0.15], ['steps-down', 2, 0.2],
];
/** New York 3: the hardest pool — three decks, rails over cones, towers, a kicker onto a high rail — and the least room between. */
// prettier-ignore
const NYC3: Pool = [
  ['cone', 3], ['cones', 4], ['barrier', 4], ['rail', 2.5], ['downrail', 2], ['uprail', 2], ['rail-over-cones', 2.5], ['ledge', 2],
  ['double-rail', 2], ['kicker', 1.5], ['kicker-to-rail', 2],
  ['shop', 1.5], ['apartment', 1.5], ['apartment-tall', 1.5, 0.1], ['apartment-tower', 2, 0.1], ['walk-up', 1.5, 0.15],
  ['double-decker', 2], ['steps-up', 2], ['steps-down', 2], ['rail-over-cones-high', 2, 0.1], ['triple-decker', 2, 0.2],
];
/** Austin 1 (CITIES.md: "Flow. Long, low, fast lines; kickers into long ledges"): long ledges and rails, shops with planters, low hills. No tall buildings. */
const ATX1: Pool = [
  ['long-ledge', 3],
  ['long-rail', 2.5],
  ['ledge', 2],
  ['rail', 2],
  ['downrail', 1.5, 0.1],
  ['kicker', 2],
  ['kicker-to-ledge', 2, 0.15],
  ['ledge-to-rail', 1.5, 0.2],
  ['cone', 2.5],
  ['cones', 1, 0.3],
  ['barrier', 1.5, 0.15],
  ['shop', 3],
  ['shop-tubs', 2.5],
  ['kicker-to-high-rail', 2, 0.25],
];
/** Austin 2: the same flow with two-storey blocks, rails over cones and a kicker onto a high rail. */
// prettier-ignore
const ATX2: Pool = [
  ['long-ledge', 3], ['long-rail', 2.5], ['ledge', 1.5], ['rail', 2], ['downrail', 1.5], ['uprail', 1.5], ['kicker', 1.5], ['kicker-to-ledge', 2], ['ledge-to-rail', 2],
  ['double-rail', 1.5, 0.1], ['rail-over-cones', 1.5, 0.1], ['kicker-to-rail', 1.5, 0.3], ['double-decker', 1.5, 0.15],
  ['cone', 2.5], ['cones', 2], ['barrier', 2], ['shop', 2], ['shop-tubs', 2], ['apartment', 2, 0.1], ['kicker-to-high-rail', 1.5, 0.2],
];
/** Austin 3: steeper odds of a hill, three-storey blocks, stepped rails, and the least room between. */
// prettier-ignore
const ATX3: Pool = [
  ['long-ledge', 2.5], ['long-rail', 2.5], ['ledge', 1.5], ['rail', 1.5], ['downrail', 2], ['uprail', 2], ['kicker', 1.5], ['kicker-to-ledge', 2], ['ledge-to-rail', 2],
  ['double-rail', 2], ['rail-over-cones', 2], ['kicker-to-rail', 2], ['double-decker', 1.5], ['steps-down', 1.5, 0.1], ['rail-over-cones-high', 1.5, 0.15],
  ['cone', 3], ['cones', 3.5], ['barrier', 3.5], ['shop', 1.5], ['shop-tubs', 2], ['apartment', 1.5], ['apartment-tall', 1.2, 0.15], ['apartment-tower', 1.2, 0.2], ['kicker-to-high-rail', 1.5],
];

/**
 * The stages, in the order they are played: three to a city, rising in difficulty (his call, 2026-12-10: New York first, Austin second).
 * 'stage1' is New York 1 and keeps its id (saves and recordings carry it) and its first layout rules. Seeds are picked by
 * searching, as `blockSeed` was (DECISIONS, 2026-12-10); score targets sit about a fifth above the plain bot's median.
 * This is the FIRST set (`CFG.stageSet` 1), as he first played it (S15). It is kept exactly as it was: recordings made on it replay on it.
 */
// prettier-ignore
export const STAGES_V1: readonly StageDef[] = [
  { id: 'stage1', name: 'NEW YORK 1', city: 'nyc', layoutSeed: 1983, blockSeed: 1772, length: 12000, checkpoints: [4000, 8000], maxD: 0.14, gap: 40, scoreTarget: 17500, blurb: 'shops and a first fire escape' },
  { id: 'nyc2', name: 'NEW YORK 2', city: 'nyc', layoutSeed: 231, length: 16000, checkpoints: [4000, 8000, 12000], minD: 0.1, maxD: 0.4, gap: 25, scoreTarget: 34500, pool: NYC2, pickups: 6, blurb: 'stacked rails · three-storey blocks' },
  { id: 'nyc3', name: 'NEW YORK 3', city: 'nyc', layoutSeed: 86, length: 21000, checkpoints: [5200, 10500, 15800], minD: 0.3, maxD: 0.8, gap: 10, scoreTarget: 47000, pool: NYC3, pickups: 7, blurb: 'towers · three decks · tight' },
  { id: 'atx1', name: 'AUSTIN 1', city: 'atx', layoutSeed: 242, length: 12000, checkpoints: [4000, 8000], minD: 0, maxD: 0.2, gap: 15, scoreTarget: 10500, pool: ATX1, hills: 0.35, pickups: 5, blurb: 'long ledges · low hills' },
  { id: 'atx2', name: 'AUSTIN 2', city: 'atx', layoutSeed: 637, length: 16000, checkpoints: [4000, 8000, 12000], minD: 0.1, maxD: 0.45, gap: 10, scoreTarget: 17500, pool: ATX2, hills: 0.5, pickups: 6, blurb: 'hills with a step · planters' },
  { id: 'atx3', name: 'AUSTIN 3', city: 'atx', layoutSeed: 499, length: 21000, checkpoints: [5200, 10500, 15800], minD: 0.3, maxD: 0.8, gap: 0, scoreTarget: 33000, pool: ATX3, hills: 0.5, pickups: 7, blurb: 'steep hills · blocks · tight' },
];
/**
 * The SECOND set (`CFG.stageSet` 2, T-27b), built from his notes after playing all six (S15, 2026-12-10): "too easy", "not enough
 * variation", "longer courses, more variation, more buildings esp towards the ends", Austin 1 "a third rail line near the end".
 * Same ids, names and cities. Each stage is four acts and a finale (`Level.layOutActs`):
 *  - an easy opening (10–15 s), then pools that add stacked rails, things under rails and tighter spacing act by act, so the
 *    last third is the hardest; the reference for "feels good" is the last third of the first set's New York 3 (`d` 0.63–0.8,
 *    no extra gap), which is where a stage 2 now ends and where a stage 3 is by its middle;
 *  - buildings weighted to the last act, and a finale that is always a multi-level section;
 *  - Austin has apartment blocks and three-storey fire escapes on the flats between its hills, and Austin 1's last third has
 *    three levels to ride at once ('triple-decker', and the stacked fire escape with a rail along its foot).
 * Seeds are picked by search and checked by `npm run review` (0 ERROR, no street-level gap over 900 px, every skater can collect
 * every pick-up in one run). `scoreTarget` is the second star: the climbing bot's median × 1.25 to the nearest 500 (`secondStar`
 * in core/review.ts; a test holds it there, for the scoring before P-28 and the scoring since). `pickups` is exact on this set: the third star names the number.
 */
// prettier-ignore
const NYC1_ACTS: readonly Act[] = [
  { to: 0.14, d: 0.05, gap: 40, pool: [['rail', 3], ['ledge', 3], ['cone', 2], ['kicker', 2], ['store', 2], ['long-rail', 1.5]] },
  { to: 0.4, d: 0.15, gap: 35, pool: [['rail', 2], ['ledge', 2], ['cone', 2], ['barrier', 1.5], ['downrail', 2], ['kicker', 1.5], ['double-decker', 2], ['kicker-to-rail', 1.5], ['store', 2], ['apartment', 1.5], ['gap-rails', 1.5], ['cones', 1]] },
  { to: 0.68, d: 0.25, gap: 30, pool: [['rail', 1.5], ['cones', 2], ['barrier', 2], ['uprail', 1.5], ['downrail', 1.5], ['rail-over-cones', 2], ['steps-up', 2], ['ledge-rail-above', 2], ['s-line', 1.5], ['kicker-to-rail', 1.5], ['store', 2], ['apartment', 2], ['apartment-tall', 1.5], ['kicker', 1]] },
  { to: 1, d: 0.35, gap: 25, pool: [['cones', 3], ['barrier', 3], ['rail-over-cones', 2], ['kicker-over-barrier', 2], ['steps-down', 2], ['double-decker', 1.5], ['gap-rails', 1.5], ['store', 3], ['apartment', 3], ['apartment-tall', 2.5], ['row-houses', 2.5], ['walk-up', 1.5], ['triple-decker', 1.5]] },
];
// prettier-ignore
const NYC2_ACTS: readonly Act[] = [
  { to: 0.12, d: 0.2, gap: 30, pool: [['rail', 3], ['ledge', 2], ['cone', 2], ['kicker', 2], ['store', 2], ['downrail', 2], ['double-decker', 2]] },
  { to: 0.38, d: 0.35, gap: 25, pool: [['cones', 2], ['barrier', 2], ['rail', 1.5], ['uprail', 1.5], ['rail-over-cones', 2], ['gap-rails', 2], ['steps-up', 2], ['kicker-to-rail', 1.5], ['store', 2], ['apartment', 1.5], ['ledge-rail-above', 2], ['s-line', 1.5], ['kicker', 1]] },
  { to: 0.66, d: 0.55, gap: 15, pool: [['cones', 2.5], ['barrier', 2.5], ['rail-over-cones', 2], ['rail-over-cones-high', 2], ['steps-down', 2], ['steps-up', 1.5], ['triple-decker', 1.5], ['kicker-over-barrier', 2], ['double-decker', 1.5], ['s-line', 1.5], ['store', 1], ['apartment', 1.2], ['apartment-tall', 1], ['apartment-tower', 1], ['downrail', 1]] },
  { to: 1, d: 0.7, gap: 10, pool: [['cones', 4], ['barrier', 4], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['rail-over-cones-high', 2], ['triple-decker', 2], ['kicker-over-barrier', 1.5], ['gap-rails', 1.5], ['steps-down', 1.5], ['store', 2.5], ['apartment', 2.5], ['apartment-tall', 2], ['apartment-tower', 2.5], ['row-houses', 2.5], ['walk-up', 2], ['kicker-to-rail', 1]] },
];
// prettier-ignore
const NYC3_ACTS: readonly Act[] = [
  { to: 0.1, d: 0.4, gap: 20, pool: [['rail', 3], ['ledge', 2], ['cone', 2], ['cones', 1.5], ['kicker', 2], ['store', 2], ['downrail', 2], ['double-decker', 2], ['barrier', 1]] },
  { to: 0.36, d: 0.6, gap: 10, pool: [['cones', 3], ['barrier', 3], ['rail-over-cones', 2.5], ['uprail', 1.5], ['gap-rails', 2], ['steps-up', 2], ['steps-down', 2], ['kicker-to-rail', 1.5], ['kicker-over-barrier', 2], ['ledge-rail-above', 1.5], ['s-line', 1.5], ['store', 2], ['apartment', 1.5], ['apartment-tower', 1], ['rail-over-cones-high', 1.5]] },
  { to: 0.66, d: 0.8, gap: 5, pool: [['cones', 3.5], ['barrier', 3.5], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['rail-over-cones-high', 2], ['triple-decker', 2], ['steps-down', 2], ['steps-up', 1.5], ['kicker-over-barrier', 2], ['s-line', 1.5], ['double-decker', 1.5], ['store', 1], ['apartment', 1.2], ['apartment-tall', 1], ['apartment-tower', 1.2], ['walk-up', 1], ['kicker-to-rail', 1.5]] },
  { to: 1, d: 1, gap: 0, pool: [['cones', 5], ['barrier', 5], ['rail-over-barriers', 2.5], ['rail-over-cones', 2], ['rail-over-cones-high', 2.5], ['triple-decker', 2.5], ['kicker-over-barrier', 2], ['gap-rails', 1.5], ['steps-down', 2], ['store', 2.5], ['apartment', 2], ['apartment-tall', 2.5], ['apartment-tower', 3], ['row-houses', 3], ['walk-up', 2.5], ['kicker-to-rail', 1.5]] },
];
// prettier-ignore
const ATX1_ACTS: readonly Act[] = [
  { to: 0.14, d: 0.05, gap: 30, hills: 0.5, pool: [['long-ledge', 3], ['long-rail', 3], ['ledge', 2], ['rail', 2], ['kicker', 2], ['cone', 2], ['store', 2.5]] },
  { to: 0.4, d: 0.15, gap: 25, hills: 0.5, pool: [['long-ledge', 2], ['long-rail', 2], ['kicker-to-ledge', 2.5], ['ledge-to-rail', 2], ['downrail', 1.5], ['cone', 2], ['barrier', 1.5], ['store', 2.5], ['shop-tubs', 1], ['kicker', 1.5], ['gap-rails', 1.5], ['double-decker', 2], ['ledge-rail-above', 1.5]] },
  { to: 0.68, d: 0.25, gap: 20, hills: 0.5, pool: [['long-rail', 1.5], ['kicker-to-ledge', 2], ['ledge-to-rail', 1.5], ['kicker-to-high-rail', 2], ['s-line', 2], ['ledge-rail-above', 2], ['cones', 2], ['barrier', 2], ['store', 2], ['shop-tubs', 1], ['apartment', 2.5], ['double-decker', 2], ['steps-up', 1.5], ['kicker-over-barrier', 1.5]] },
  { to: 1, d: 0.35, gap: 15, hills: 0.3, pool: [['kicker-to-high-rail', 2], ['kicker-over-barrier', 2], ['triple-decker', 2.5], ['double-decker', 1.5], ['cones', 3], ['barrier', 3], ['rail-over-cones', 1.5], ['long-ledge', 1.5], ['store', 3], ['apartment', 3], ['apartment-tall', 2.5], ['row-houses', 2], ['gap-rails', 1.5], ['steps-down', 1.5]] },
];
// prettier-ignore
const ATX2_ACTS: readonly Act[] = [
  { to: 0.12, d: 0.2, gap: 25, hills: 0.6, pool: [['long-ledge', 3], ['long-rail', 2.5], ['ledge', 2], ['rail', 2], ['kicker', 2], ['cone', 2], ['store', 3], ['downrail', 1.5], ['kicker-to-ledge', 2]] },
  { to: 0.38, d: 0.35, gap: 20, hills: 0.6, pool: [['long-ledge', 2], ['long-rail', 2], ['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['uprail', 1.5], ['cones', 2], ['barrier', 2], ['gap-rails', 2], ['s-line', 1.5], ['double-decker', 2], ['store', 2.5], ['shop-tubs', 1], ['apartment', 2], ['kicker-to-high-rail', 1.5], ['rail-over-cones', 1.5], ['steps-up', 1.5]] },
  { to: 0.66, d: 0.55, gap: 10, hills: 0.6, pool: [['kicker-to-high-rail', 2], ['kicker-over-barrier', 2], ['rail-over-cones', 2], ['ledge-rail-above', 2], ['steps-down', 2], ['triple-decker', 2], ['cones', 2.5], ['barrier', 2.5], ['s-line', 1.5], ['long-rail', 1.5], ['store', 1.5], ['apartment', 1.5], ['apartment-tall', 1.2], ['kicker-to-rail', 1.5], ['double-decker', 1.5]] },
  { to: 1, d: 0.7, gap: 5, hills: 0.35, pool: [['cones', 4], ['barrier', 4], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['kicker-over-barrier', 1.5], ['triple-decker', 2], ['steps-down', 1.5], ['kicker-to-high-rail', 1.5], ['gap-rails', 1.5], ['store', 3], ['apartment', 2.5], ['apartment-tall', 2.5], ['apartment-tower', 2.5], ['row-houses', 2.5], ['steps-up', 1.5]] },
];
// no rows of tubs on Austin 3: at its speeds a jump over the first tub comes down between two of them too often (the plain bot's only slams)
// prettier-ignore
const ATX3_ACTS: readonly Act[] = [
  { to: 0.1, d: 0.4, gap: 15, hills: 0.6, pool: [['long-ledge', 3], ['long-rail', 2.5], ['rail', 2], ['kicker', 2], ['cone', 2], ['cones', 1.5], ['store', 3], ['kicker-to-ledge', 2], ['downrail', 2], ['barrier', 1]] },
  { to: 0.36, d: 0.6, gap: 10, hills: 0.6, pool: [['cones', 3], ['barrier', 3], ['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['rail-over-cones', 2], ['gap-rails', 2], ['s-line', 1.5], ['double-decker', 2], ['kicker-over-barrier', 2], ['kicker-to-high-rail', 1.5], ['uprail', 1.5], ['store', 3], ['apartment', 2.5], ['apartment-tower', 1], ['long-rail', 1.5], ['steps-up', 1.5]] },
  { to: 0.66, d: 0.8, gap: 5, hills: 0.5, pool: [['cones', 3.5], ['barrier', 3.5], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['rail-over-cones-high', 1.5], ['triple-decker', 2.5], ['steps-down', 2], ['kicker-over-barrier', 2], ['kicker-to-high-rail', 1.5], ['ledge-rail-above', 1.5], ['s-line', 1.5], ['long-ledge', 1.5], ['store', 1.5], ['apartment', 1.5], ['apartment-tall', 1.2], ['apartment-tower', 1], ['kicker-to-rail', 1.5], ['double-decker', 1.5]] },
  { to: 1, d: 1, gap: 0, hills: 0.3, pool: [['cones', 5], ['barrier', 5], ['rail-over-barriers', 2.5], ['rail-over-cones', 2], ['rail-over-cones-high', 2], ['triple-decker', 2.5], ['kicker-over-barrier', 2], ['steps-down', 2], ['gap-rails', 1.5], ['kicker-to-high-rail', 1.5], ['store', 3], ['apartment', 2], ['apartment-tall', 2.5], ['apartment-tower', 3], ['row-houses', 3], ['steps-up', 1.5]] },
];
/**
 * P-28 changed what a combo is multiplied by, and with it every score: the second-star targets of this set were worked out
 * again the same way (the climbing bot's median × 1.25) under the new scoring. `scoreTargetWas` is the target from before, and
 * `scoreTarget` reads as that one whenever `CFG.comboDistinct` is off — so a recording made before P-28, replayed under its
 * own tuning, is judged against the target it was played for.
 */
const NOW = new Map<string, number>();
const v2 = (d: StageDef & { scoreTargetWas: number }): StageDef => {
  const now = d.scoreTarget,
    was = d.scoreTargetWas;
  NOW.set(d.id, now);
  return Object.defineProperty(d, 'scoreTarget', { enumerable: true, get: () => (CFG.comboDistinct ? now : was) });
};
/** ER-A3: a stage's second-star score under a given tuning (`def.scoreTarget` is this for the live values). */
export const scoreTargetOf = (def: StageDef, cfg: Tuning = CFG): number =>
  def.scoreTargetWas === undefined ? def.scoreTarget : cfg.comboDistinct ? NOW.get(def.id)! : def.scoreTargetWas;
// prettier-ignore
export const STAGES_V2: readonly StageDef[] = [
  v2({ id: 'stage1', name: 'NEW YORK 1', city: 'nyc', layoutSeed: 98, length: 14500, checkpoints: [4800, 9600], minD: 0, maxD: 0.35, gap: 25, scoreTarget: 22500, scoreTargetWas: 47500, acts: NYC1_ACTS, finale: ['double-decker', 'apartment-tall'], pickups: 6, blurb: 'shops · stacked rails · fire-escape finale' }),
  v2({ id: 'nyc2', name: 'NEW YORK 2', city: 'nyc', layoutSeed: 67, length: 19500, checkpoints: [4900, 9800, 14700], minD: 0.15, maxD: 0.7, gap: 10, scoreTarget: 26000, scoreTargetWas: 64000, acts: NYC2_ACTS, finale: ['steps-up', 'apartment', 'cones', 'apartment-tower'], pickups: 7, blurb: 'three-storey blocks · rails over cones' }),
  v2({ id: 'nyc3', name: 'NEW YORK 3', city: 'nyc', layoutSeed: 257, length: 25500, checkpoints: [5100, 10200, 15300, 20400], minD: 0.35, maxD: 1, gap: 0, scoreTarget: 34500, scoreTargetWas: 82500, acts: NYC3_ACTS, finale: ['triple-decker', 'row-houses', 'barrier', 'apartment-tower', 'kicker-to-high-rail'], pickups: 8, blurb: 'three decks · barriers under rails · tight' }),
  v2({ id: 'atx1', name: 'AUSTIN 1', city: 'atx', layoutSeed: 213, length: 14500, checkpoints: [4800, 9600], minD: 0, maxD: 0.35, gap: 15, scoreTarget: 17500, scoreTargetWas: 37000, acts: ATX1_ACTS, finale: ['triple-decker', 'apartment-tower'], hillTops: [24, 36], pickups: 6, blurb: 'long ledges · low hills · a triple line' }),
  v2({ id: 'atx2', name: 'AUSTIN 2', city: 'atx', layoutSeed: 805, length: 19500, checkpoints: [4900, 9800, 14700], minD: 0.15, maxD: 0.7, gap: 5, scoreTarget: 23000, scoreTargetWas: 52000, acts: ATX2_ACTS, finale: ['ledge-rail-above', 'cones', 'apartment-tall', 'kicker-to-high-rail'], hillTops: [24, 36, 48], pickups: 7, blurb: 'rolling hills · planters · fire escapes' }),
  v2({ id: 'atx3', name: 'AUSTIN 3', city: 'atx', layoutSeed: 22, length: 25500, checkpoints: [5100, 10200, 15300, 20400], minD: 0.35, maxD: 1, gap: 0, scoreTarget: 29000, scoreTargetWas: 74000, acts: ATX3_ACTS, finale: ['kicker-over-barrier', 'row-houses', 'barrier', 'apartment-tower', 'kicker-to-high-rail'], hillTops: [36, 48, 60], pickups: 8, blurb: 'big hills · towers · barriers · tight' }),
];
/** The stages being played: the second set, or the first under `CFG.stageSet` 1 (which is what recordings from before it carry). */
export const stages = (cfg: Tuning = CFG): readonly StageDef[] => (cfg.stageSet >= 2 ? STAGES_V2 : STAGES_V1);
/**
 * The stages in play, as a list. It follows `CFG.stageSet` every time it is read (so a recording replayed under its own tuning
 * sees its own stages): index it, loop over it, `map` it — but do not copy it into a constant of your own.
 */
export const STAGES: readonly StageDef[] = new Proxy(STAGES_V1 as StageDef[], { get: (_t, key) => Reflect.get(stages(), key) });
/** The cities, in the order they open. */
export const CITIES: readonly { id: City; name: string }[] = [
  { id: 'nyc', name: 'NEW YORK' },
  { id: 'atx', name: 'AUSTIN' },
];
/** A city's stages, in order. */
export const stagesOf = (city: City, cfg: Tuning = CFG): StageDef[] => stages(cfg).filter(s => s.city === city);
/** A stage's number within its city, from 1. */
export const stageNumber = (def: StageDef, cfg: Tuning = CFG): number => stagesOf(def.city, cfg).findIndex(s => s.id === def.id) + 1;
export const stageById = (id: string | undefined, cfg: Tuning = CFG): StageDef => stages(cfg).find(s => s.id === id) ?? stages(cfg)[0];

/**
 * What the results screen hands to `stageStars`.
 * `pickups` / `pickupsTotal` (T-26): how many were collected, of how many the stage has. Since T-27c the third star reads them:
 * pass both (`sim.s.picked`, `sim.level.pickups.length`). Without `pickupsTotal` the stage's own count (`StageDef.pickups`) is assumed.
 * `mult` (T-27d): the biggest multiplier a banked combo was given this run (`sim.s.bestMult`). The first star reads it; absent counts as 0.
 */
export interface StageResult {
  finished: boolean;
  score: number;
  bails: number;
  continues: number;
  seconds: number;
  pickups?: number;
  pickupsTotal?: number;
  mult?: number;
}
/** How many pick-ups the stage has for the stars' purposes, or 0 when the third star is still "no restarts" (`starPickups` off, pick-ups off, or a stage with none). */
const pickupsOf = (def: StageDef, total?: number, cfg: Tuning = CFG): number =>
  cfg.starPickups && cfg.pickups ? Math.max(0, total ?? def.pickups ?? 5) : 0;
/**
 * T-27c / T-27d: how many pick-ups the third star asks for on this stage — `CFG.starPickupsNeed` (5), or all of them on a stage
 * with fewer, or when that knob is 0 (as it was at first) — or 0 when the third star is still "no restarts".
 */
export const starPickups = (def: StageDef, total?: number, cfg: Tuning = CFG): number => {
  const all = pickupsOf(def, total, cfg);
  return cfg.starPickupsNeed > 0 ? Math.min(all, cfg.starPickupsNeed) : all;
};
/** T-27d: the multiplier the first star asks a banked combo to reach on this stage (×4, ×5, ×6 by its number in its city, or `multGoal`), or 0 when the first star is still "finish" (`CFG.starCombo` off). */
export const starCombo = (def: StageDef, cfg: Tuning = CFG): number =>
  cfg.starCombo ? (def.multGoal ?? 3 + Math.max(1, stageNumber(def, cfg))) : 0;
/**
 * The three stars, each only for a run that reaches the finish:
 *  1. bank a combo multiplied by the stage's goal or more (T-27d; before it: just reach the finish);
 *  2. beat the score target;
 *  3. collect five pick-ups, or all of them on a stage with fewer (T-27d; T-27c: every one; before that, and on a stage with
 *     none: get there without being sent back to a checkpoint).
 */
export const stageStars = (def: StageDef, r: StageResult, cfg: Tuning = CFG): [boolean, boolean, boolean] => {
  const need = starPickups(def, r.pickupsTotal, cfg),
    goal = starCombo(def, cfg),
    target = scoreTargetOf(def, cfg);
  // T-27e (his pick, 2026-12-11): the first star is a flawless run — the finish with no bails at all. It takes the combo goal's place.
  if (cfg.starFlawless)
    return [
      r.finished && r.bails === 0,
      r.finished && r.score >= target,
      r.finished && (need ? (r.pickups ?? 0) >= need : r.continues === 0),
    ];
  return [
    r.finished && (!goal || (r.mult ?? 0) >= goal),
    r.finished && r.score >= target,
    r.finished && (need ? (r.pickups ?? 0) >= need : r.continues === 0),
  ];
};
/** What each star is for, as the view prints it. `total`: the stage's real pick-up count when a level is at hand (otherwise the stage's own number). */
export const STAR_LABELS = (def: StageDef, total?: number): [string, string, string] => {
  const all = pickupsOf(def, total),
    need = starPickups(def, total),
    goal = starCombo(def);
  return [
    CFG.starFlawless ? 'no bails' : goal ? `×${goal} combo` : 'finish',
    `${def.scoreTarget} points`,
    need ? (need < all ? `${need} pick-ups` : `all ${all} pick-ups`) : 'no restarts',
  ];
};
