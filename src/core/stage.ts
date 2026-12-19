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
export type City = 'nyc' | 'atx' | 'bcn';
export interface StageDef {
  id: string;
  name: string;
  /** Which city's streets these are. */
  city: City;
  /** T-40: the hour the stage is skated at — a city's three stages run day, dusk, night. Looks only, like the city: the rules never read it (absent: dusk). */
  time?: 'day' | 'dusk' | 'night';
  /** Seed the layout was generated from (the same for every attempt, so it can be learned). A shipped stage is baked from it (core/stages). */
  layoutSeed: number;
  /** World x of the finish line. About 170 world px are skated per second early on. */
  length: number;
  /** World x of each checkpoint, in order. */
  checkpoints: number[];
  /** Spacing difficulty at the start line (default 0) and at the finish; the acts say how it rises between. */
  minD?: number;
  maxD: number;
  /** Score for the second star: the climbing bot's median × 1.25 (`npm run retarget`). */
  scoreTarget: number;
  /** One line for the stage picker. */
  blurb?: string;
  /** T-26: how many pick-ups the stage has. */
  pickups?: number;
  /** T-27b: the stage as a run of acts, each with its own patterns, spacing and hills (`Level.layOutActs`). */
  acts: readonly Act[];
  /** T-27b: the patterns the stage ends on, in order, laid end to end just before the finish line's clear street. */
  finale?: readonly string[];
  /** T-27b: how high this stage's raised stretches may be, world px (each from 24, 36, 48, 60). Default 36 and 48. */
  hillTops?: readonly number[];
  /** T-41c: the share of this stage's raised stretches that are plazas (48 up, a stair down). Absent: none, and no dice thrown for it. */
  plazas?: number;
  /** T-27d, a measure for the reports and no longer a star: the combo multiplier worth reaching here. Default: 3 + the stage's number in its city. */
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

type Pool = readonly (readonly [name: string, weight: number])[];
/**
 * The stages (the second set, T-27b; the first set and its layout code went with the ruleset epoch, ER-A1 — it is in the tag v0.30.0), built from his notes after playing all six (S15, 2026-12-10): "too easy", "not enough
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
 * in core/review.ts; a test holds it there, `npm run retarget` rewrites it). `pickups` is exact on this set: the third star names the number.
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
 * Barcelona (T-41, step 1 of docs/cities/barcelona.md): the ledge city, on today's rules — no plaza and no stair yet. Long
 * marble ledges, ledges under and beside rails, kickers on to ledges and rails that step up and down like a stair; shops and
 * balcony blocks toward the ends as everywhere. Its hills are few and low on stage 1 (the plaça is flat), stand in for the
 * raised plazas on stage 2, and thin out again on stage 3, which is the Eixample's blocks.
 */
// prettier-ignore
const BCN1_ACTS: readonly Act[] = [
  { to: 0.14, d: 0.05, gap: 30, hills: 0.25, pool: [['long-ledge', 3], ['ledge', 3], ['kicker-to-ledge', 2], ['rail', 1.5], ['kicker', 2], ['cone', 2], ['store', 2.5]] },
  { to: 0.4, d: 0.15, gap: 25, hills: 0.25, pool: [['long-ledge', 2.5], ['ledge', 2], ['kicker-to-ledge', 2.5], ['ledge-to-rail', 2], ['ledge-under-rail', 2], ['ledge-rail-above', 2], ['steps-up', 1.5], ['cone', 2], ['barrier', 1.5], ['store', 2.5], ['shop-tubs', 1], ['kicker', 1.5], ['long-rail', 1], ['double-decker', 1.5]] },
  { to: 0.68, d: 0.25, gap: 20, hills: 0.25, pool: [['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['ledge-rail-above', 2.5], ['ledge-under-rail', 2], ['steps-up', 2], ['steps-down', 1.5], ['s-line', 1.5], ['cones', 2], ['barrier', 2], ['store', 2], ['shop-tubs', 1], ['apartment', 2.5], ['long-ledge', 1.5], ['kicker-over-barrier', 1.5]] },
  { to: 1, d: 0.35, gap: 15, hills: 0.2, pool: [['long-ledge', 1.5], ['ledge-rail-above', 2], ['steps-down', 2], ['steps-up', 1.5], ['cones', 3], ['barrier', 3], ['kicker-over-barrier', 2], ['ledge-to-rail', 1.5], ['store', 3], ['ledge-under-rail', 2], ['apartment', 3], ['apartment-tall', 2.5], ['row-houses', 2], ['kicker-to-high-rail', 1.5], ['triple-decker', 1.5]] },
];
// prettier-ignore
const BCN2_ACTS: readonly Act[] = [
  { to: 0.12, d: 0.2, gap: 25, hills: 0.85, pool: [['long-ledge', 3], ['ledge', 2], ['kicker-to-ledge', 2.5], ['ledge-to-rail', 2], ['rail', 1.5], ['kicker', 2], ['cone', 2], ['store', 3], ['downrail', 1.5]] },
  { to: 0.38, d: 0.35, gap: 20, hills: 0.85, pool: [['long-ledge', 2], ['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['ledge-rail-above', 2], ['ledge-under-rail', 2], ['steps-up', 2], ['steps-down', 1.5], ['downrail', 1.5], ['uprail', 1.5], ['cones', 2], ['barrier', 2], ['store', 2.5], ['shop-tubs', 1], ['apartment', 2], ['kicker-over-barrier', 1.5], ['double-decker', 1.5]] },
  { to: 0.66, d: 0.55, gap: 10, hills: 0.85, pool: [['kicker-over-barrier', 2], ['ledge-rail-above', 2], ['steps-down', 2.5], ['steps-up', 2], ['triple-decker', 2], ['rail-over-cones', 2], ['cones', 2.5], ['barrier', 2.5], ['s-line', 1.5], ['long-ledge', 1.5], ['ledge-to-rail', 1.5], ['store', 1.5], ['ledge-under-rail', 1.5], ['apartment', 1.5], ['apartment-tall', 1.2], ['kicker-to-high-rail', 1.5]] },
  { to: 1, d: 0.7, gap: 5, hills: 0.6, pool: [['cones', 4], ['barrier', 4], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['kicker-over-barrier', 2], ['triple-decker', 2], ['steps-down', 2], ['steps-up', 1.5], ['ledge-rail-above', 1.5], ['kicker-to-high-rail', 1.5], ['store', 3], ['ledge-under-rail', 2], ['apartment', 2.5], ['apartment-tall', 2.5], ['apartment-tower', 2.5], ['row-houses', 2.5]] },
];
// no rows of tubs on Barcelona 3, as on Austin 3 (at its speeds a jump over the first tub comes down between two of them)
// prettier-ignore
const BCN3_ACTS: readonly Act[] = [
  { to: 0.1, d: 0.4, gap: 15, hills: 0.3, pool: [['long-ledge', 3], ['ledge', 2], ['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['rail', 1.5], ['kicker', 2], ['cone', 2], ['cones', 1.5], ['store', 3], ['barrier', 1]] },
  { to: 0.36, d: 0.6, gap: 10, hills: 0.3, pool: [['cones', 3], ['barrier', 3], ['kicker-to-ledge', 2], ['ledge-to-rail', 2], ['ledge-rail-above', 2], ['ledge-under-rail', 2], ['kicker-over-barrier', 2], ['steps-up', 2], ['steps-down', 1.5], ['rail-over-cones', 1.5], ['double-decker', 1.5], ['long-ledge', 1.5], ['store', 3], ['apartment', 2.5], ['apartment-tower', 1], ['kicker-to-high-rail', 1.5]] },
  { to: 0.66, d: 0.8, gap: 5, hills: 0.3, pool: [['cones', 3.5], ['barrier', 3.5], ['rail-over-cones', 2], ['rail-over-barriers', 2], ['rail-over-cones-high', 1.5], ['triple-decker', 2.5], ['steps-down', 2], ['steps-up', 1.5], ['kicker-over-barrier', 2], ['ledge-rail-above', 2], ['long-ledge', 1.5], ['ledge-to-rail', 1.5], ['store', 1.5], ['ledge-under-rail', 1.5], ['apartment', 1.5], ['apartment-tall', 1.2], ['apartment-tower', 1], ['kicker-to-high-rail', 1.5]] },
  { to: 1, d: 1, gap: 0, hills: 0.2, pool: [['cones', 5], ['barrier', 5], ['rail-over-barriers', 2.5], ['rail-over-cones', 2], ['rail-over-cones-high', 2], ['triple-decker', 2.5], ['kicker-over-barrier', 2], ['steps-down', 2], ['steps-up', 1.5], ['ledge-rail-above', 1.5], ['kicker-to-high-rail', 1.5], ['store', 3], ['ledge-under-rail', 2], ['apartment', 2], ['apartment-tall', 2.5], ['apartment-tower', 3], ['row-houses', 3]] },
];
// prettier-ignore
export const STAGES: readonly StageDef[] = [
  { id: 'stage1', name: 'NEW YORK 1', city: 'nyc', time: 'day', layoutSeed: 98, length: 14500, checkpoints: [4800, 9600], minD: 0, maxD: 0.35, scoreTarget: 22500, acts: NYC1_ACTS, finale: ['double-decker', 'apartment-tall'], pickups: 6, blurb: 'shops · stacked rails · fire-escape finale' },
  { id: 'nyc2', name: 'NEW YORK 2', city: 'nyc', time: 'dusk', layoutSeed: 67, length: 19500, checkpoints: [4900, 9800, 14700], minD: 0.15, maxD: 0.7, scoreTarget: 26000, acts: NYC2_ACTS, finale: ['steps-up', 'apartment', 'cones', 'apartment-tower'], pickups: 7, blurb: 'three-storey blocks · rails over cones' },
  { id: 'nyc3', name: 'NEW YORK 3', city: 'nyc', time: 'night', layoutSeed: 257, length: 25500, checkpoints: [5100, 10200, 15300, 20400], minD: 0.35, maxD: 1, scoreTarget: 34500, acts: NYC3_ACTS, finale: ['triple-decker', 'row-houses', 'barrier', 'apartment-tower', 'kicker-to-high-rail'], pickups: 8, blurb: 'three decks · barriers under rails · tight' },
  { id: 'atx1', name: 'AUSTIN 1', city: 'atx', time: 'day', layoutSeed: 213, length: 14500, checkpoints: [4800, 9600], minD: 0, maxD: 0.35, scoreTarget: 17500, acts: ATX1_ACTS, finale: ['triple-decker', 'apartment-tower'], hillTops: [24, 36], pickups: 6, blurb: 'long ledges · low hills · a triple line' },
  { id: 'atx2', name: 'AUSTIN 2', city: 'atx', time: 'dusk', layoutSeed: 805, length: 19500, checkpoints: [4900, 9800, 14700], minD: 0.15, maxD: 0.7, scoreTarget: 23000, acts: ATX2_ACTS, finale: ['ledge-rail-above', 'cones', 'apartment-tall', 'kicker-to-high-rail'], hillTops: [24, 36, 48], pickups: 7, blurb: 'rolling hills · planters · fire escapes' },
  { id: 'atx3', name: 'AUSTIN 3', city: 'atx', time: 'night', layoutSeed: 22, length: 25500, checkpoints: [5100, 10200, 15300, 20400], minD: 0.35, maxD: 1, scoreTarget: 29000, acts: ATX3_ACTS, finale: ['kicker-over-barrier', 'row-houses', 'barrier', 'apartment-tower', 'kicker-to-high-rail'], hillTops: [36, 48, 60], pickups: 8, blurb: 'big hills · towers · barriers · tight' },
  { id: 'bcn1', name: 'BARCELONA 1', city: 'bcn', time: 'day', layoutSeed: 212, length: 14500, checkpoints: [4800, 9600], minD: 0, maxD: 0.35, scoreTarget: 21000, acts: BCN1_ACTS, finale: ['ledge-rail-above', 'apartment-tall'], hillTops: [24, 36], pickups: 6, blurb: 'marble ledges · kickers · a balcony block' },
  { id: 'bcn2', name: 'BARCELONA 2', city: 'bcn', time: 'dusk', layoutSeed: 1101, length: 19500, checkpoints: [4900, 9800, 14700], minD: 0.15, maxD: 0.7, scoreTarget: 29000, acts: BCN2_ACTS, finale: ['steps-down', 'cones', 'apartment-tower', 'ledge-rail-above'], hillTops: [24, 36, 48], plazas: 1, pickups: 7, blurb: 'plazas · stairs and handrails · cafés' },
  { id: 'bcn3', name: 'BARCELONA 3', city: 'bcn', time: 'night', layoutSeed: 2835, length: 25500, checkpoints: [5100, 10200, 15300, 20400], minD: 0.35, maxD: 1, scoreTarget: 31000, acts: BCN3_ACTS, finale: ['ledge-under-rail', 'row-houses', 'barrier', 'apartment-tower', 'kicker-to-high-rail'], hillTops: [24, 36, 48], plazas: 0.6, pickups: 8, blurb: 'balcony blocks · plazas and stairs · tight' },
];
/** The stages, as a function (kept for the callers that had to ask which set was in play before the ruleset epoch). */
export const stages = (): readonly StageDef[] => STAGES;
/** The cities, in the order they open. */
export const CITIES: readonly { id: City; name: string }[] = [
  { id: 'nyc', name: 'NEW YORK' },
  { id: 'atx', name: 'AUSTIN' },
  { id: 'bcn', name: 'BARCELONA' },
];
/** A city's stages, in order. */
export const stagesOf = (city: City): StageDef[] => STAGES.filter(s => s.city === city);
/** A stage's number within its city, from 1. */
export const stageNumber = (def: StageDef): number => stagesOf(def.city).findIndex(s => s.id === def.id) + 1;
export const stageById = (id: string | undefined): StageDef => STAGES.find(s => s.id === id) ?? STAGES[0];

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
/** How many pick-ups the stage has for the stars' purposes (0 on a stage with none: the third star is then "no restarts"). */
const pickupsOf = (def: StageDef, total?: number): number => Math.max(0, total ?? def.pickups ?? 5);
/** T-27c / T-27d: how many pick-ups the third star asks for on this stage — `starPickupsNeed` (5), or all of them on a stage with fewer, or when that knob is 0. */
export const starPickups = (def: StageDef, total?: number, cfg: Tuning = CFG): number => {
  const all = pickupsOf(def, total);
  return cfg.starPickupsNeed > 0 ? Math.min(all, cfg.starPickupsNeed) : all;
};
/**
 * T-27d: the combo multiplier worth reaching on this stage (×4, ×5, ×6 by its number in its city, or `multGoal`).
 * It was the first star for a day; since T-27e the first star is a flawless run, and this is only what the bot reports measure.
 */
export const starCombo = (def: StageDef): number => def.multGoal ?? 3 + Math.max(1, stageNumber(def));
/**
 * The three stars, each only for a run that reaches the finish. Since T-27f (his pick 2026-12-18, "Ladder": the flawless
 * first star was earned on 2 of 37 runs while the third was nearly free, so the order read backwards) they climb:
 *  1. no restarts: never out of lives;
 *  2. collect five pick-ups, or all of them on a stage with fewer (on a stage with none: three bails or fewer);
 *  3. beat the score target.
 * A run without a single bail is no longer a star: it earns the crown beside them (`stageCrown`).
 * With `starSet` 0 they are what they were: no bails · the score · the pick-ups.
 */
export const stageStars = (def: StageDef, r: StageResult, cfg: Tuning = CFG): [boolean, boolean, boolean] => {
  const need = starPickups(def, r.pickupsTotal, cfg);
  if (cfg.starSet)
    return [
      r.finished && r.continues === 0,
      r.finished && (need ? (r.pickups ?? 0) >= need : r.bails <= 3),
      r.finished && r.score >= def.scoreTarget,
    ];
  return [
    r.finished && r.bails === 0,
    r.finished && r.score >= def.scoreTarget,
    r.finished && (need ? (r.pickups ?? 0) >= need : r.continues === 0),
  ];
};
/** T-27f: the crown, beside the stars — the whole stage without a bail (his "flawless run", the first star until then). Always false with `starSet` 0, where that is a star. */
export const stageCrown = (r: StageResult, cfg: Tuning = CFG): boolean => !!cfg.starSet && r.finished && r.bails === 0;
/** What the crown is for, as the view prints it. */
export const CROWN_LABEL = 'flawless: no slams';
/** What each star is for, as the view prints it. `total`: the stage's real pick-up count when a level is at hand (otherwise the stage's own number). */
export const STAR_LABELS = (def: StageDef, total?: number, cfg: Tuning = CFG): [string, string, string] => {
  const all = pickupsOf(def, total),
    need = starPickups(def, total, cfg);
  if (cfg.starSet)
    return [
      'no restarts',
      need ? (need < all ? `${need} pick-ups` : `all ${all} pick-ups`) : '3 slams or fewer',
      `${def.scoreTarget} points`,
    ];
  return ['no bails', `${def.scoreTarget} points`, need ? (need < all ? `${need} pick-ups` : `all ${all} pick-ups`) : 'no restarts'];
};
