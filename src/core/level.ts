import { CFG } from './config';
import { Rng } from './rng';
import type { StageDef } from './stage';

export type FeatureKind = 'rail' | 'ledge' | 'kicker' | 'cone' | 'barrier';
export interface Feature {
  id: number; kind: FeatureKind;
  x: number; w: number;
  /** Height above the street. For rails: height at the start. */
  h: number;
  /** Rails only: height at the end (sloped rails). */
  h2?: number;
  /** Rails only, looks only: what the grindable edge belongs to. It skates exactly like a rail. */
  skin?: RailSkin;
  /** T-24: height of the ground this stands on, when that is not street level. `h` and `h2` are measured from it. */
  base?: number;
  /** T-29h: this rail carries straight on from the one that ends where it starts, at the same height: a grind rolls from one onto the other. */
  join?: boolean;
  /**
   * T-29h, looks only: the building this fire escape hangs on, when several rails share one (a zig-zag fire escape).
   * `x` and `w` are the whole building, `floors` its storeys, `id` picks its brick and its windows.
   * `stack` (T-29i): the rails are one above another on the same stretch of wall, not side by side — the list is all of them,
   * and the first one's sprite is the whole building.
   */
  block?: { x: number; w: number; floors: number; id: number; stack?: Feature[] };
  /**
   * T-32, ledges only: two trial versions of a ledge (only the STEPS test course lays them; an ordinary ledge has neither).
   * 'raised' (T-32a) is looks only: the pavement itself stepping up, kerb and all — it skates exactly like any ledge, face included.
   * 'setback' (T-32b) changes a rule: the ledge stands back against the wall and you roll straight past in front of it.
   * It has no face to hit; land on it from above and it grinds like any other.
   */
  step?: LedgeStep;
  /** T-32c, ledges only, looks only: the ledge is dressed as a planter. It skates exactly like any ledge. */
  look?: LedgeLook;
  /** T-27a, rails only, a label and nothing more: the low rail along the foot of an apartment block (`CFG.groundLines`). It is an ordinary rail. */
  foot?: boolean;
}
/** T-32c: the four planter looks from his mock-up (`docs/concept/ledge-planters.png`): A concrete box · B brick with a stone cap · C a tub (laid as a row of short ledges) · D raised bed with a bench. */
export type LedgeLook = 'planter-box' | 'planter-brick' | 'planter-tub' | 'planter-bench';
/** T-26: something to collect. Floats at height `y` above the street at world `x`; `taken` once the skater has touched it. Stages only. */
export type PickupKind = 'balance' | 'air' | 'life';
export interface Pickup {
  id: number; kind: PickupKind; x: number;
  /** Height above street level (0), not above the ground under it: on raised ground the hill is already counted in. */
  y: number; taken: boolean;
  /** What it hangs over, for the review and the art: a third-floor rail, a stair, a second floor, an awning or other high rail, the top of a kicker's arc, a gap between rails. */
  on: PickupSpot;
}
export type PickupSpot = 'floor3' | 'stair' | 'floor2' | 'deck' | 'kicker' | 'gap';
/** T-26: how far above its rail a pick-up floats (head height on a grind), how high the one over a kicker is (only the launch gets there), and how far above the rails the one over a gap is (only a jump gets there). */
export const PICKUP_OVER_RAIL = 34, PICKUP_OVER_KICKER = 140, PICKUP_OVER_GAP = 80;
/** The skater's body for collecting: this tall from the feet, and `CFG.halfW` either side. */
export const BODY_H = 44;
export type LedgeStep = 'raised' | 'setback';
/** The planter looks a single long step can wear (the tubs are a row of their own). */
const PLANTER_STEPS: readonly LedgeLook[] = ['planter-box', 'planter-brick', 'planter-bench'];
/** T-24: a stretch where the ground itself climbs or drops, from height y0 to y1. Between slopes the ground is flat at the last y1. */
export interface Slope { x: number; w: number; y0: number; y1: number }
/**
 * Every slope is one size for now, and starts on a multiple of its own length: the art is one street tile sheared
 * (192 world px = 256 art px), so the paving and the lane markings line up at both ends.
 */
export const SLOPE_RUN = 192, SLOPE_RISE = 30;
export type RailSkin = 'fence' | 'awning' | 'fireescape';

export const isGrindable = (f: Feature): boolean => f.kind === 'rail' || f.kind === 'ledge';
export const isObstacle = (f: Feature): boolean => f.kind === 'cone' || f.kind === 'barrier';
/** Height of a grindable surface at world x. */
export function railY(f: Feature, x: number): number {
  const base = f.base ?? 0;
  if (f.h2 === undefined) return base + f.h;
  const t = Math.min(1, Math.max(0, (x - f.x) / f.w));
  return base + f.h + (f.h2 - f.h) * t;
}
/** Height of the top of an obstacle, ledge or kicker lip above street level. */
export const topY = (f: Feature): number => (f.base ?? 0) + f.h;

/**
 * Which course a level is. 'street' and 'stacks' are endless generated runs with different pattern pools; 'tutorial' starts empty
 * and is laid out lesson by lesson (core/tutorial.ts); 'stage' is finite, with a finish line and checkpoints (core/stage.ts).
 */
export type Course = 'street' | 'stacks' | 'tutorial' | 'stage' | 'slopes' | 'steps';
/** Courses a player can pick on the menu. */
export const COURSES: readonly { id: Course; name: string; blurb: string }[] = [
  { id: 'street', name: 'STREET', blurb: 'rails, ledges, apartment blocks' },
  { id: 'stacks', name: 'STACKS', blurb: 'rails above rails' },
  { id: 'stage', name: 'STAGE 1', blurb: 'finish line · 2 checkpoints' },
  { id: 'slopes', name: 'SLOPES', blurb: 'test course · hills' },
  { id: 'steps', name: 'STEPS', blurb: 'test course · two ledges' },
];

/** Length of the practice rail: about 10 seconds of grinding at early-run speed. */
export const LONG_RAIL = 2000;

type Pattern = (lv: Level, x: number, d: number) => number; // returns pattern length incl. clearance

/**
 * Pattern library. Each pattern places features starting at x and returns how much
 * room it used. Every pattern must be clearable with a baseline skater — `npm run sim`
 * checks this with the bot. `d` is difficulty 0..1.
 */
const PATTERNS: { name: string; weight: number; minD: number; make: Pattern }[] = [
  { name: 'cone', weight: 3, minD: 0, make: (lv, x) => { lv.add('cone', x, 8, 10); return 8; } },
  { name: 'cones', weight: 2, minD: 0.1, make: (lv, x) => {
      const n = lv.rng.int(2, 3);
      for (let i = 0; i < n; i++) lv.add('cone', x + i * 16, 8, 10);
      return n * 16;
    } },
  { name: 'barrier', weight: 2, minD: 0.05, make: (lv, x) => { lv.add('barrier', x, 12, 22); return 12; } },
  { name: 'rail', weight: 4, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(180, 320);
      lv.add('rail', x, w, lv.rng.int(22, 28));
      return w + 60;
    } },
  { name: 'downrail', weight: 2, minD: 0.1, make: (lv, x) => {
      const w = lv.rng.int(200, 300);
      lv.add('rail', x, w, 34, 18);
      return w + 60;
    } },
  { name: 'uprail', weight: 1.5, minD: 0.2, make: (lv, x) => {
      const w = lv.rng.int(200, 300);
      lv.add('rail', x, w, 22, 40);
      return w + 90;
    } },
  { name: 'rail-over-cones', weight: 2, minD: 0.15, make: (lv, x) => {
      const w = lv.rng.int(240, 320);
      lv.add('rail', x, w, 26);
      for (let cx = x + 50; cx < x + w - 30; cx += 55) lv.add('cone', cx, 8, 10);
      return w + 60;
    } },
  { name: 'ledge', weight: 3, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(130, 220);
      lv.add('ledge', x, w, 16);
      return w + 60;
    } },
  { name: 'double-rail', weight: 1.5, minD: 0.3, make: (lv, x) => {
      lv.add('rail', x, 200, 24);
      lv.add('rail', x + 290, 220, 28);
      return 570;
    } },
  { name: 'kicker', weight: 2, minD: 0, make: (lv, x) => { lv.add('kicker', x, 40, 18); return 40 + 260; } },
  { name: 'kicker-to-rail', weight: 1.5, minD: 0.2, make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 40 + 70, 340, 54, 46);
      return 40 + 70 + 340 + 120;
    } },
];

/**
 * STACKS (T-16): grindables on two and three levels. Rails can be passed through from below and landed on
 * from above, so you climb by jumping from one to the next and come down with ↓ (P-17) or off the end.
 * Upper levels are always rails — a ledge is solid and would be a wall — but a rail can be dressed as the top of a fence
 * or the front edge of a shop awning (`skin`), and upper decks are drawn further back (see GameScene). Nothing up high is compulsory:
 * every pattern can be cleared along the bottom by the bot.
 */
/**
 * T-29: an apartment block. A stoop to hop onto, the awning of the shop on its ground floor, then fire-escape balconies
 * on the second and third floors: each is a jump up from the one before, and you can drop back down from any of them.
 * T-29d (his call: storeys a skater fits in, and it may change the lines): a ground floor is 102 tall and every floor above it 60,
 * so a balcony rail was 114 or 174 up, and a shop awning is 64. That puts the awning out of a street jump for everyone but NOVA
 * (the stoop is the way on for the rest).
 * T-29h (his call again: every storey as tall as the ground floor): floors are 102 apart all the way up, so the third-floor rail is
 * at 216 — out of anyone's jump, and reached by the fire escape's own stair instead (see `zigzag`).
 * T-29e: each building stands clear of the next — the rails are ALLEY apart, which leaves a gap of wall between the buildings
 * and makes every step up a jump across an alley.
 * Nothing here is compulsory — the street underneath is clear.
 */
export const AWNING_H = 64, FLOOR2_H = 114, FLOOR3_H = 216, ALLEY = 44;
/** T-37: a rail that ends this high or higher above the ground is a drop you cannot see the street from. */
export const DROP_FROM = 60;
/** How far a block of flats stands out past its fire escape at each end, world px. */
export const BLOCK_EDGE = 10.5;
/**
 * T-29h: a three-storey block with a zig-zag fire escape — a second-floor balcony, the stair up from it, and the third-floor
 * balcony the stair arrives at. The three are one line: the stair's handrail is a rail that climbs a whole storey, and each
 * piece carries on from the last (`join`), so a grind that starts on the second floor rides up to the third with no jump.
 * That is how every skater gets up there now that a storey (102) is far more than anyone jumps. Returns its length.
 */
const zigzag = (lv: Level, x: number): number => {
  const low = lv.add('rail', x, 150, FLOOR2_H, undefined, 'fireescape');
  const stair = lv.add('rail', x + 150, 136, FLOOR2_H, FLOOR3_H, 'fireescape');
  const high = lv.add('rail', x + 286, 230, FLOOR3_H, undefined, 'fireescape');
  stair.join = high.join = true;
  low.block = stair.block = high.block = { x: x - BLOCK_EDGE, w: 516 + 2 * BLOCK_EDGE, floors: 3, id: low.id };
  return 516;
};
/**
 * T-29i: the other three-storey block — a fire escape as they are really built: a balcony on each floor, one right above
 * the other, and the stair between them running diagonally across the wall. All three are rails. The stair's handrail
 * leaves the lower balcony's rail at the same height and climbs to the upper one, but it does not carry you up by itself:
 * stay on the balcony and you ride under it; hop, and you land on the handrail and grind up to the third floor
 * (the handrail does carry on into the top balcony). Jump off the handrail on the way and the top balcony is in reach too.
 * Returns its length.
 */
const tower = (lv: Level, x: number): number => {
  const W = 400, low = lv.add('rail', x, W, FLOOR2_H, undefined, 'fireescape');
  const high = lv.add('rail', x, W, FLOOR3_H, undefined, 'fireescape');
  const stair = lv.add('rail', x + 90, 136, FLOOR2_H, FLOOR3_H, 'fireescape');
  high.join = true;
  low.block = stair.block = high.block = { x: x - BLOCK_EDGE, w: W + 2 * BLOCK_EDGE, floors: 3, id: low.id, stack: [low, stair, high] };
  return W;
};
/**
 * T-27a (his note: "on the tall buildings, if you miss the rails there is not much on the ground level to grind"): a low rail
 * along the foot of a block's fire-escape wall. A rail, so it has no face to hit and T-37 has nothing to say about it; it starts
 * past the alley, so the stoop and the awning are still the way up; and it is laid after the block's own rails, so their ids
 * and the block's are what they were. Changes no pattern's length.
 */
export const FOOT_H = 24;
const footRail = (lv: Level, x: number, w: number): void => { if (CFG.groundLines) lv.add('rail', x, w, FOOT_H).foot = true; };
const apartment = (lv: Level, x: number, tall: boolean | 'tower'): number => {
  lv.add('ledge', x, 150, 16);
  lv.add('rail', x + 100, 240, AWNING_H, undefined, 'awning');
  const bx = x + 340 + ALLEY;
  if (tall) {
    const len = (tall === 'tower' ? tower : zigzag)(lv, bx);
    if (tall === 'tower') footRail(lv, bx + 60, 260); else footRail(lv, bx + 70, 320);
    return 340 + ALLEY + len + 70;
  }
  lv.add('rail', bx, 250, FLOOR2_H, undefined, 'fireescape');
  footRail(lv, bx + 40, 170);
  return 590 + ALLEY + 70;
};
/** T-29: a walk-up with no shop — a handrail by the steps, a rail on the wall above it, then the two balconies. */
const walkUp = (lv: Level, x: number): number => {
  lv.add('rail', x, 200, 40);
  lv.add('rail', x + 150, 200, 72, undefined, 'fence');   // T-29d: the second floor is too far up from a handrail now; this is the step between
  const len = zigzag(lv, x + 350 + ALLEY);
  footRail(lv, x + 350 + ALLEY + 70, 320);
  return 350 + ALLEY + len + 70;
};
const T29: typeof PATTERNS = [
  { name: 'apartment', weight: 2.5, minD: 0.1, make: (lv, x) => apartment(lv, x, false) },
  { name: 'apartment-tall', weight: 1.2, minD: 0.2, make: (lv, x) => apartment(lv, x, true) },
  { name: 'apartment-tower', weight: 1.2, minD: 0.2, make: (lv, x) => apartment(lv, x, 'tower') },
  { name: 'walk-up', weight: 1.5, minD: 0.2, make: (lv, x) => walkUp(lv, x) },
];

/**
 * T-23b (his note: STAGE 1 "is too simple… should have some buildings"): the buildings a stage mixes into the street patterns.
 * A shop with its front step and awning from the very start, a two-storey block soon after, and the three-storey block with
 * the stair you grind up once the stage is under way. All optional lines: the street under them is clear.
 */
const STAGE_BLOCKS: typeof PATTERNS = [
  { name: 'shop', weight: 2.5, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(260, 340);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning');
      return w + 120 + 60;
    } },
  { name: 'apartment', weight: 2, minD: 0.02, make: (lv, x) => apartment(lv, x, false) },
  { name: 'apartment-tall', weight: 1, minD: 0.06, make: (lv, x) => apartment(lv, x, true) },
  { name: 'walk-up', weight: 0.8, minD: 0.09, make: (lv, x) => walkUp(lv, x) },
];

/**
 * T-18 / T-32c: patterns only the newer stages draw from (a stage names its patterns: `StageDef.pool`).
 * Austin's are long and low (CITIES.md: "long, low, fast lines; kickers into long ledges"); the row of tubs is his planter C.
 */
export const TUB_W = 40, TUB_GAP = 30, KICK_RAIL_H = 84;
const STAGE_EXTRA: typeof PATTERNS = [
  // T-32c: a shop whose front step is a row of planter tubs: short ledges with gaps, hopped or ground one by one. The pop off the end
  // of one carries onto the next at any rolling speed (TUB_GAP is set from that). With planters off it is the plain long step.
  { name: 'shop-tubs', weight: 1, minD: 0, make: (lv, x) => {
      const n = lv.rng.int(3, 4), row = n * TUB_W + (n - 1) * TUB_GAP, aw = Math.max(300, row + 60);
      if (CFG.planters) for (let i = 0; i < n; i++) lv.add('ledge', x + i * (TUB_W + TUB_GAP), TUB_W, 16).look = 'planter-tub';
      else lv.add('ledge', x, row, 16);
      lv.add('rail', x + 40, aw, AWNING_H, undefined, 'awning');
      return 40 + aw + 60;
    } },
  { name: 'long-ledge', weight: 1, minD: 0, make: (lv, x) => { const w = lv.rng.int(300, 420); lv.add('ledge', x, w, 16); return w + 60; } },
  { name: 'long-rail', weight: 1, minD: 0, make: (lv, x) => { const w = lv.rng.int(380, 520); lv.add('rail', x, w, lv.rng.int(22, 28)); return w + 60; } },
  // the launch always clears the ledge's face, cut short or not (the face is 55 past the lip)
  { name: 'kicker-to-ledge', weight: 1, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(280, 360);
      lv.add('kicker', x, 40, 18);
      lv.add('ledge', x + 95, w, 16);
      return 95 + w + 60;
    } },
  // a rail only the launch reaches: 84 up is out of anyone's jump from the street, and under every skater's kicker arc
  { name: 'kicker-to-high-rail', weight: 1, minD: 0, make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 100, 300, KICK_RAIL_H);
      return 400 + 90;
    } },
  { name: 'ledge-to-rail', weight: 1, minD: 0, make: (lv, x) => {
      lv.add('ledge', x, 220, 16);
      lv.add('rail', x + 310, 240, 26);
      return 550 + 60;
    } },
];

const NONE: typeof PATTERNS = [];
const STACK_PATTERNS: typeof PATTERNS = [
  // a low ledge with a rail running above it and on past its end
  { name: 'ledge-under-rail', weight: 4, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(260, 340);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning');   // always a shop: the ledge is its front step
      return w + 120 + 60;
    } },
  // two rails, the upper starting later and ending later
  { name: 'double-decker', weight: 4, minD: 0, make: (lv, x) => {
      const w = lv.rng.int(320, 420);
      lv.add('rail', x, w, 24);
      lv.add('rail', x + 130, w, 50, undefined, lv.skin('fence', undefined));
      return w + 130 + 60;
    } },
  // three rails stepping up: hop from each to the next
  { name: 'steps-up', weight: 3, minD: 0.05, make: (lv, x) => {
      lv.add('rail', x, 230, 22);
      lv.add('rail', x + 180, 230, 40);
      lv.add('rail', x + 360, 260, 58);
      return 620 + 90;
    } },
  // a kicker onto the top of three rails stepping down: ride each off its end, or drop early
  { name: 'steps-down', weight: 3, minD: 0.05, make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 110, 220, 60);
      lv.add('rail', x + 290, 220, 42);
      lv.add('rail', x + 470, 240, 24);
      return 710 + 70;
    } },
  // high rail over a line of cones: stay up, or drop and thread them
  { name: 'rail-over-cones-high', weight: 2, minD: 0.15, make: (lv, x) => {
      const w = lv.rng.int(300, 380);
      lv.add('rail', x, w, 40);
      for (let cx = x + 70; cx < x + w - 40; cx += 75) lv.add('cone', cx, 8, 10);
      return w + 60;
    } },
  // three decks at once
  { name: 'triple-decker', weight: 1.5, minD: 0.3, make: (lv, x) => {
      lv.add('ledge', x, 380, 16);
      lv.add('rail', x + 90, 340, 42, undefined, 'fence');
      lv.add('rail', x + 200, 320, 68);   // too high for an awning
      return 520 + 70;
    } },
  // breathers from the street course
  { name: 'cone', weight: 2, minD: 0, make: (lv, x) => { lv.add('cone', x, 8, 10); return 8; } },
  { name: 'rail', weight: 2, minD: 0, make: (lv, x) => { const w = lv.rng.int(180, 300); lv.add('rail', x, w, lv.rng.int(22, 28)); return w + 60; } },
  { name: 'kicker', weight: 1.5, minD: 0, make: (lv, x) => { lv.add('kicker', x, 40, 18); return 40 + 260; } },
  { name: 'barrier', weight: 1, minD: 0.1, make: (lv, x) => { lv.add('barrier', x, 12, 22); return 12; } },
];

/**
 * T-32: STEPS, a test course for the ledge people roll into. In his recordings every one of the 10 ledges hit without a
 * jump was the front step of a shop (10 of 44 met; plain ledges: 0 of 20), so the course is shops with a step, the two
 * trial ledges turn about — raised pavement (T-32a), then the one you roll past (T-32b) — and each once more with no shop,
 * with a rail and a cone between to keep it moving. A fixed order, not the dice: he is comparing the two, so he should
 * meet them equally often. Sizes are those of STACKS' ledge-under-rail and STREET's ledge.
 */
const shopStep = (step: LedgeStep): Pattern => (lv, x) => {
  const w = lv.rng.int(260, 340);
  lv.add('ledge', x, w, 16).step = step;
  lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning');
  return w + 120 + 60;
};
const bareStep = (step: LedgeStep): Pattern => (lv, x) => {
  const w = lv.rng.int(130, 220);
  lv.add('ledge', x, w, 16).step = step;
  return w + 60;
};
const STEPS_ORDER: Pattern[] = [
  shopStep('raised'), shopStep('setback'),
  (lv, x) => { const w = lv.rng.int(180, 300); lv.add('rail', x, w, lv.rng.int(22, 28)); return w + 60; },
  bareStep('raised'), bareStep('setback'),
  (lv, x) => { lv.add('cone', x, 8, 10); return 8; },
];

/** Every pattern a stage can name in its pool. Where two courses share a name ('rail', 'cone' …) they are the same pattern. */
const NAMED: Record<string, (typeof PATTERNS)[number]> = {};
for (const p of [...STAGE_EXTRA, ...T29, ...STAGE_BLOCKS, ...STACK_PATTERNS, ...PATTERNS]) NAMED[p.name] = p;
export const PATTERN_NAMES: readonly string[] = Object.keys(NAMED);
/** Patterns that are buildings: they stand at street level only, never on a hill's raised ground (the art has no raised shop or block). */
const BUILDINGS = new Set(['shop', 'shop-tubs', 'ledge-under-rail', 'apartment', 'apartment-tall', 'apartment-tower', 'walk-up']);

/**
 * T-24d (his note on the mock-up: "the hills shouldn't be symmetrical, let one side go longer to look more organic"): hills made
 * of straight stretches end to end. Each entry is [run, rise] in world px. Runs are multiples of HILL_GRID (48 world px = 64 art px,
 * the art's slope tile), rises whole numbers, and no stretch is steeper than HILL_MAX. A hill's way up and its way down are
 * never the same length.
 */
export const HILL_GRID = 48, HILL_MAX = 0.3, HILL_TOP = 60;
type Seg = readonly [number, number];
/** Up to a raised stretch 36 or 48 high: gentle then steep, or steep then gentle (mock-up B). */
const HILL_UP: Record<number, readonly (readonly Seg[])[]> = {
  36: [[[144, 12], [96, 24]], [[96, 26], [192, 10]]],
  48: [[[192, 20], [96, 28]], [[96, 28], [192, 20]]],
};
/** Back down from it in two bends. */
const HILL_DOWN: Record<number, readonly (readonly Seg[])[]> = {
  36: [[[96, -22], [240, -14]], [[192, -12], [144, -24]]],
  48: [[[96, -26], [288, -22]], [[240, -20], [144, -28]]],
};
/** Back down in two drops with a flat step between that holds a rail or a kicker (mock-up D): [first drop, step, second drop]. */
const HILL_STEP: Record<number, readonly [Seg, number, Seg]> = {
  36: [[144, -22], 288, [192, -14]],
  48: [[96, -24], 288, [240, -24]],
};
/** A hump with a flat crest and nothing on it (mock-up C): [the way up, crest, the way down]. */
const HILL_ROLL: readonly (readonly [readonly Seg[], number, readonly Seg[]])[] = [
  [[[96, 10], [96, 24]], 96, [[144, -22], [192, -12]]],
  [[[192, 12], [144, 24]], 144, [[96, -26], [96, -10]]],
  [[[144, 14], [96, 26]], 96, [[96, -24], [240, -16]]],
];
const runOf = (segs: readonly Seg[]): number => segs.reduce((n, s) => n + s[0], 0);

export class Level {
  features: Feature[] = [];
  /** T-26: the stage's pick-ups, in order of x (empty on every endless course). */
  pickups: Pickup[] = [];
  /** T-24: where the ground climbs and drops, in order. Empty on every course but 'slopes'. */
  terrain: Slope[] = [];
  /** Ground height behind the first slope still listed (slopes far behind are dropped, like features). */
  elevBehind = 0;
  /** Ground height where the next pattern will be laid. */
  private elev = 0;
  private sinceSlope = 0;
  /** T-32: how many patterns the STEPS course has laid (it goes round a fixed order). */
  private stepsLaid = 0;
  /** T-37: world x up to which the street is kept clear of things you can hit, because a high rail ends just before it. */
  private clearTo = 0;
  readonly rng: Rng;
  private genX = 500; // empty runway at the start
  private nextId = 1;
  /** Practice aid: world x at which to drop one very long flat rail (0 = none). */
  private longRailAt: number;
  readonly course: Course;
  /** The stage being skated, when the course is 'stage'. */
  readonly stage: StageDef | null;
  constructor(seed: number, opts: { longRailAt?: number; course?: Course; stage?: StageDef } = {}) {
    this.rng = new Rng(seed); this.longRailAt = opts.longRailAt ?? 0; this.course = opts.course ?? 'street';
    this.stage = this.course === 'stage' ? opts.stage ?? null : null;
    if (this.stage) {
      if (this.stage.pool) this.layOutPool(this.stage); else this.layOutStage(this.stage);
      if (CFG.pickups) this.layPickups(this.stage, seed);
    }
  }

  /**
   * A stage is laid out whole, once, and never trimmed: you can be sent back to a checkpoint. Street patterns, gentler than
   * the endless course (difficulty tops out at `maxD`, more room between patterns), with clear street around every
   * checkpoint and before the finish line.
   */
  private layOutStage(st: StageDef): void {
    const LONGEST = 400;   // no street pattern available at stage difficulty is longer than this
    const blocks = CFG.stageBlocks ? STAGE_BLOCKS : NONE;
    while (this.genX < st.length - 500) {
      const cp = st.checkpoints.find(c => this.genX + LONGEST > c - 60 && this.genX < c + 140);
      if (cp !== undefined) { this.genX = cp + 140; continue; }
      const d = st.maxD * (this.genX / st.length);
      const pool = PATTERNS.concat(blocks).filter(p => p.minD <= d);
      let r = this.rng.next() * pool.reduce((s, p) => s + p.weight, 0);
      let p = pool[0];
      for (const c of pool) { r -= c.weight; if (r <= 0) { p = c; break; } }
      const n0 = this.features.length;
      let at = this.genX;
      const len = p.make(this, at, d);
      at += this.clearLanding(n0);
      this.dress(n0);
      if (at + len > st.length - 420) { this.features.length = n0; break; }   // would crowd the finish line
      // a building, or a pattern moved along by T-37, can be long enough to reach the clear street round a checkpoint: lay it after the checkpoint instead
      // (the street is kept clear from 250 before a checkpoint — where you are put back, T-23a — to 140 past it)
      let end = at; for (let i = n0; i < this.features.length; i++) end = Math.max(end, this.features[i].x + this.features[i].w);
      const hit = at === this.genX && !blocks.length ? undefined : st.checkpoints.find(c => end > c - 250 && at < c + 140);
      if (hit !== undefined) { this.features.length = n0; this.genX = hit + 140; continue; }
      this.genX = at + len + st.gap + this.rng.range(230 - 50 * d, 330 - 80 * d);
    }
    this.features.sort((a, b) => a.x - b.x);
  }

  /**
   * T-18: a stage that names its own patterns (`StageDef.pool`) — every stage after the first. The same rules as `layOutStage`
   * (clear street from 250 before each checkpoint to 140 past it, and before the finish; T-37 after every pattern), with
   * difficulty running from `minD` to `maxD`, and, where the stage asks for them (`hills`, Austin), the ground climbing and
   * dropping between patterns (T-24d). Patterns stand on flat ground only; buildings only at street level.
   */
  private layOutPool(st: StageDef): void {
    const pool = st.pool!.map(([name, weight, from]) => ({ p: NAMED[name], weight, from: from ?? 0 }));
    const d0 = st.minD ?? 0, hills = CFG.stageHills ? st.hills ?? 0 : 0;
    const zone = (a: number, b: number) => st.checkpoints.find(c => b > c - 250 && a < c + 140);
    let onTop = 0, stay = 1;   // patterns laid on the raised stretch, and how many it gets
    while (this.genX < st.length - 500) {
      const frac = this.genX / st.length, d = d0 + (st.maxD - d0) * frac;
      if (hills) {
        if (this.elev > 0 && (onTop >= stay || this.genX > st.length - 1900)) { this.hillDown(zone); continue; }
        if (this.elev === 0 && this.sinceSlope >= 1 && this.genX < st.length - 2800 && this.rng.next() < hills) {
          if (this.rng.next() < 0.4) this.hillRoll(zone);
          else if (this.hillUp(zone)) { onTop = 0; stay = this.rng.int(1, 2); }
          continue;
        }
      }
      const open = pool.filter(c => c.from <= frac && !(this.elev > 0 && BUILDINGS.has(c.p.name)));   // `from` is the stage's own word on when: a pattern's minD is for the endless courses
      let r = this.rng.next() * open.reduce((n, c) => n + c.weight, 0);
      let p = open[0].p;
      for (const c of open) { r -= c.weight; if (r <= 0) { p = c.p; break; } }
      const n0 = this.features.length;
      let at = this.genX;
      const len = p.make(this, at, d);
      at += this.clearLanding(n0);
      this.dress(n0);
      if (at + len > st.length - 420) { this.features.length = n0; break; }   // would crowd the finish line
      let end = at; for (let i = n0; i < this.features.length; i++) end = Math.max(end, this.features[i].x + this.features[i].w);
      const hit = zone(at, end);
      if (hit !== undefined) { this.features.length = n0; this.genX = hit + 140; continue; }
      this.sinceSlope++; onTop++;
      this.genX = at + len + st.gap + this.rng.range(230 - 50 * d, 330 - 80 * d);
    }
    // never leave the finish line up a hill
    if (this.elev > 0) { const sx = Math.ceil(this.genX / HILL_GRID) * HILL_GRID; this.slopes(sx, HILL_DOWN[this.elev][0]); }
    this.features.sort((a, b) => a.x - b.x);
  }
  /** T-24d: lays straight stretches end to end from `x` and returns where they end. `elev` follows. */
  private slopes(x: number, segs: readonly Seg[]): number {
    for (const [w, dy] of segs) { this.terrain.push({ x, w, y0: this.elev, y1: this.elev + dy }); this.elev += dy; x += w; }
    return x;
  }
  /** Where the next hill can start: on the art's grid, and not across a checkpoint's clear street (then it waits until after it). */
  private hillAt(len: number, zone: (a: number, b: number) => number | undefined): number | null {
    // a slope has no face: it can start nearer the last pattern than another pattern would (genX already has a full gap in it)
    const sx = Math.ceil((this.genX - 100) / HILL_GRID) * HILL_GRID, hit = zone(sx - 60, sx + len + 60);
    if (hit !== undefined) { this.genX = hit + 320; return null; }   // far enough past it that the next try starts clear of it
    return sx;
  }
  private hillUp(zone: (a: number, b: number) => number | undefined): boolean {
    const top = this.rng.next() < 0.5 ? 36 : 48, segs = this.rng.pick(HILL_UP[top]), sx = this.hillAt(runOf(segs), zone);
    if (sx === null) return false;
    this.genX = this.slopes(sx, segs) + 110; this.sinceSlope = 0;
    return true;
  }
  private hillDown(zone: (a: number, b: number) => number | undefined): void {
    const top = this.elev, step = this.rng.next() < 0.45, plain = this.rng.pick(HILL_DOWN[top]), what = this.rng.next() < 0.5;
    if (step) {
      const [a, flat, b] = HILL_STEP[top], sx = this.hillAt(a[0] + flat + b[0], zone);
      if (sx === null) return;
      const fx = this.slopes(sx, [a]);
      // the step's own spot: a rail to land on from the first drop, or a kicker out over the second
      if (what) this.add('rail', fx + 120, 144, 24); else this.add('kicker', fx + 130, 40, 18);
      this.genX = this.slopes(fx + flat, [b]) + 260;
    } else {
      const sx = this.hillAt(runOf(plain), zone);
      if (sx === null) return;
      this.genX = this.slopes(sx, plain) + 240;
    }
    this.sinceSlope = 0;
  }
  private hillRoll(zone: (a: number, b: number) => number | undefined): void {
    const [up, crest, down] = this.rng.pick(HILL_ROLL), sx = this.hillAt(runOf(up) + crest + runOf(down), zone);
    if (sx === null) return;
    this.genX = this.slopes(this.slopes(sx, up) + crest, down) + 240; this.sinceSlope = 0;
  }

  /**
   * T-32c, looks only: about half the shop front steps laid since `n0` are dressed as planters — box, brick or bench (the tubs
   * are a pattern of their own). Chosen from the ledge's id, never the dice, and nothing but `look` is touched, so a layout is the
   * same with the switch on or off.
   */
  private dress(n0: number): void {
    if (!CFG.planters || (this.course !== 'street' && this.course !== 'stacks' && this.course !== 'stage')) return;
    for (let i = n0; i < this.features.length; i++) {
      const f = this.features[i];
      if (f.kind !== 'ledge' || f.step || f.look) continue;
      let shop = false;
      for (let j = n0; j < this.features.length; j++) { const g = this.features[j]; if (g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w) shop = true; }
      if (!shop) continue;
      const pick = (Math.imul(f.id, 0x9e3779b1) >>> 16) % 6;
      if (pick < 3) f.look = PLANTER_STEPS[pick];
    }
  }

  /**
   * T-26: a stage's pick-ups, placed by rule once everything else stands (his call: "placed on the harder lines") — so they
   * never move a feature, and the layout's dice are not touched (which kind goes where comes from dice of their own).
   * Spots: head-high over a third-floor rail, a fire-escape stair, a second floor, an awning or other high deck (ride the line
   * and you have it); at the top of a kicker's arc, higher than any jump (take the launch); and over a gap between two low rails,
   * higher than rolling off the end gets you (jump it). One extra life, on the hardest line there is; the rest are spread along
   * the stage, the hardest spot of each stretch, balance and air turn about.
   */
  private layPickups(st: StageDef, seed: number): void {
    const want = st.pickups ?? 5;
    if (want <= 0) return;
    type Spot = { x: number; y: number; hard: number; on: PickupSpot };
    const spots: Spot[] = [], fs = this.features;
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i], base = f.base ?? 0;
      if (f.kind === 'kicker') spots.push({ x: f.x + f.w + 85, y: base + PICKUP_OVER_KICKER, hard: 1, on: 'kicker' });
      if (f.kind !== 'rail') continue;
      if (f.h2 !== undefined && f.skin === 'fireescape') spots.push({ x: f.x + f.w * 0.5, y: railY(f, f.x + f.w * 0.5) + PICKUP_OVER_RAIL, hard: 4, on: 'stair' });
      else if (f.h2 === undefined && f.h >= 58) spots.push({ x: f.x + f.w * 0.65, y: base + f.h + PICKUP_OVER_RAIL, hard: f.h >= 200 ? 5 : f.h >= 100 ? 3 : 2, on: f.h >= 200 ? 'floor3' : f.h >= 100 ? 'floor2' : 'deck' });
      // a gap to the next low grindable along
      if (f.h2 === undefined && f.h < 40) for (let j = i + 1; j < fs.length && fs[j].x < f.x + f.w + 140; j++) {
        const g = fs[j], gap = g.x - (f.x + f.w);
        if (isGrindable(g) && g.h2 === undefined && g.h < 40 && (g.base ?? 0) === base && gap >= 60) spots.push({ x: f.x + f.w + gap * 0.6, y: base + Math.max(f.h, g.h) + PICKUP_OVER_GAP, hard: 2.5, on: 'gap' });
      }
    }
    // nothing else may pass close by: another rail within 24 of it, or anything solid under it within reach
    const free = (p: Spot) => {
      for (const f of fs) {
        if (p.x < f.x - 20 || p.x > f.x + f.w + 20) continue;
        if (f.kind === 'rail') { const d = p.y - railY(f, p.x); if (Math.abs(d) < 24) return false; }
        else if (p.y < topY(f) + 30) return false;
      }
      return p.x > 1200 && p.x < st.length - 300 && p.y > this.baseY(p.x) + 30;
    };
    const ok = spots.filter(free).sort((a, b) => a.x - b.x), rng = new Rng((seed ^ 0x51c4d) >>> 0), taken: Spot[] = [], out: { s: Spot; kind: PickupKind }[] = [];
    const far = (p: Spot) => taken.every(q => Math.abs(q.x - p.x) > 500);
    // the extra life: the hardest spot, the last of them if there are several
    let life: Spot | null = null;
    for (const p of ok) if (!life || p.hard >= life.hard) life = p;
    if (life) { taken.push(life); out.push({ s: life, kind: 'life' }); }
    let turn = rng.next() < 0.5 ? 0 : 1;
    const n = want - 1, from = 1200, span = (st.length - 300 - from) / Math.max(1, n);
    for (let k = 0; k < n; k++) {
      let best: Spot | null = null, bestScore = -1;
      for (const p of ok) {
        if (p.x < from + k * span || p.x >= from + (k + 1) * span || !far(p)) continue;
        const score = p.hard + rng.next() * 0.9;
        if (score > bestScore) { best = p; bestScore = score; }
      }
      if (!best) continue;
      taken.push(best); out.push({ s: best, kind: turn++ % 2 ? 'air' : 'balance' });
    }
    out.sort((a, b) => a.s.x - b.s.x);
    this.pickups = out.map((o, i) => ({ id: i + 1, kind: o.kind, x: Math.round(o.s.x), y: Math.round(o.s.y), taken: false, on: o.s.on }));
  }

  /**
   * T-37 (his note: "don't put cones or obstacles right after a big jump off a building, you cannot see the ground quick enough").
   * Called after a pattern has been laid, with the number of features there were before it. If the pattern before ended with a
   * high rail, the street stays clear of anything with a face to hit (cone, barrier, ledge) for as far as a skater can come down
   * from that rail — dropping off it, riding off its end, or jumping off its end at full speed — plus `CFG.dropClear` seconds to
   * see the ground and react. A pattern that would put one there is moved along whole; nothing else about it changes and the
   * dice are not touched, so with the switch at 0 every layout is exactly as before. Returns how far the pattern was moved.
   */
  private clearLanding(n0: number): number {
    if (CFG.dropClear <= 0) return 0;
    const fresh = this.features.slice(n0);
    let first = Infinity;
    for (const f of fresh) if ((isObstacle(f) || (f.kind === 'ledge' && f.step !== 'setback')) && f.x < first) first = f.x;
    const move = first < this.clearTo ? Math.ceil(this.clearTo - first) : 0;
    if (move) {
      const blocks = new Set<NonNullable<Feature['block']>>();
      for (const f of fresh) { f.x += move; if (f.block) blocks.add(f.block); }
      for (const b of blocks) b.x += move;
    }
    // where this pattern's own high rails let you down
    const v = (CFG.baseSpeed + CFG.maxSpeedBonus) * 1.1;
    for (const f of fresh) {
      const h = f.h2 ?? f.h;
      if (f.kind !== 'rail' || h < DROP_FROM) continue;
      const air = CFG.jumpV / CFG.gravity + Math.sqrt((2 * (h + (CFG.jumpV * CFG.jumpV) / (2 * CFG.gravity))) / CFG.gravity);
      this.clearTo = Math.max(this.clearTo, f.x + f.w + v * (air + CFG.dropClear));
    }
    return move;
  }

  add(kind: FeatureKind, x: number, w: number, h: number, h2?: number, skin?: RailSkin): Feature {
    const f: Feature = { id: this.nextId++, kind, x, w, h, h2 };
    if (skin) f.skin = skin;
    if (this.elev) f.base = this.elev;   // laid on raised ground
    this.features.push(f);
    return f;
  }

  /** Generate features up to world x and drop ones far behind `behindX`. */
  ensure(x: number, behindX = -Infinity): void {
    if (this.stage) return;
    while (this.course !== 'tutorial' && this.genX < x) {
      if (this.longRailAt && this.genX >= this.longRailAt) {
        this.add('rail', this.genX, LONG_RAIL, 24);
        this.genX += LONG_RAIL + 320; this.longRailAt = 0;
        continue;
      }
      // T-24: the slopes test course is the street course with the ground going up to a raised stretch and back down.
      // Patterns sit on the flats, on whichever level the ground is at; a slope has clear street either side.
      if (this.course === 'slopes' && this.sinceSlope >= 2 && this.rng.next() < 0.55) {
        const sx = Math.ceil(this.genX / SLOPE_RUN) * SLOPE_RUN, to = this.elev ? 0 : SLOPE_RISE;
        this.terrain.push({ x: sx, w: SLOPE_RUN, y0: this.elev, y1: to });
        this.elev = to; this.sinceSlope = 0;
        this.genX = sx + SLOPE_RUN + (to ? 110 : 220);   // more room at the bottom of a drop: you arrive faster
        continue;
      }
      if (this.course === 'steps') {
        const n0 = this.features.length, len = STEPS_ORDER[this.stepsLaid++ % STEPS_ORDER.length](this, this.genX, 0);
        this.genX += this.clearLanding(n0) + len + this.rng.range(230, 330);
        this.features.sort((a, b) => a.x - b.x);
        continue;
      }
      this.sinceSlope++;
      const d = Math.min(this.course === 'slopes' ? 0.3 : 1, this.genX / 15000);
      // T-29: apartment blocks join the street and stacks pools (behind a switch, so earlier recordings keep their layouts)
      const blocks = CFG.apartments && (this.course === 'street' || this.course === 'stacks') ? T29 : NONE;
      const pool = (this.course === 'stacks' ? STACK_PATTERNS : PATTERNS).concat(blocks).filter(p => p.minD <= d);
      let r = this.rng.next() * pool.reduce((s, p) => s + p.weight, 0);
      let p = pool[0];
      for (const c of pool) { r -= c.weight; if (r <= 0) { p = c; break; } }
      const n0 = this.features.length, len = p.make(this, this.genX, d);
      this.dress(n0);
      // breathing room shrinks as difficulty rises, but never below a full jump arc at top speed
      this.genX += this.clearLanding(n0) + len + this.rng.range(230 - 50 * d, 330 - 80 * d);
      this.features.sort((a, b) => a.x - b.x);
    }
    if (behindX > -Infinity) {
      while (this.features.length && this.features[0].x + this.features[0].w < behindX - 600) this.features.shift();
      while (this.terrain.length && this.terrain[0].x + this.terrain[0].w < behindX - 600) this.elevBehind = this.terrain.shift()!.y1;
    }
  }

  /** A look for the next upper-deck rail. Chosen from the feature count, not the dice, so adding looks never changes a level's layout. */
  /** T-29h: the rail that carries straight on from `f` (see `Feature.join`), if there is one. */
  joined(f: Feature): Feature | null {
    const end = f.x + f.w, y = railY(f, end);
    for (const g of this.features) if (g !== f && g.join && g.kind === 'rail' && g.x - 0.5 <= end && end < g.x + g.w && Math.abs(railY(g, end) - y) < 0.5) return g;
    return null;
  }
  skin(...from: (RailSkin | undefined)[]): RailSkin | undefined { return from[this.nextId % from.length]; }

  near(x: number, range = 40): Feature[] {
    return this.features.filter(f => f.x + f.w > x - range && f.x < x + range);
  }
  kickerAt(x: number): Feature | null {
    for (const f of this.features) if (f.kind === 'kicker' && x >= f.x && x < f.x + f.w) return f;
    return null;
  }
  /** T-24: height of the ground itself at x, before anything standing on it. */
  baseY(x: number): number {
    let y = this.elevBehind;
    for (const s of this.terrain) {
      if (x < s.x) break;
      if (x < s.x + s.w) return s.y0 + ((s.y1 - s.y0) * (x - s.x)) / s.w;
      y = s.y1;
    }
    return y;
  }
  /** T-24: how steeply the ground climbs at x (rise over run; negative = downhill, 0 on the flat). */
  slopeAt(x: number): number {
    for (const s of this.terrain) { if (x < s.x) break; if (x < s.x + s.w) return (s.y1 - s.y0) / s.w; }
    return 0;
  }
  /** Rideable ground height at x (kicker ramps rise above the ground they stand on). */
  groundY(x: number): number {
    const k = this.kickerAt(x), base = this.terrain.length || this.elevBehind ? this.baseY(x) : 0;
    return k ? base + (k.h * (x - k.x)) / k.w : base;
  }
}
