import { CFG, type Tuning } from './config';
import { Rng } from './rng';
import type { StageDef } from './stage';
import { bakedFits, unbake } from './baked';
import { BAKED } from './stages';

export type FeatureKind = 'rail' | 'ledge' | 'kicker' | 'cone' | 'barrier';
export interface Feature {
  id: number;
  kind: FeatureKind;
  x: number;
  w: number;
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
  /** T-27a, rails only, a label and nothing more: the low rail along the foot of an apartment block. It is an ordinary rail. */
  foot?: boolean;
}
/** T-32c: the four planter looks from his mock-up (`docs/concept/ledge-planters.png`): A concrete box · B brick with a stone cap · C a tub (laid as a row of short ledges) · D raised bed with a bench. */
export type LedgeLook = 'planter-box' | 'planter-brick' | 'planter-tub' | 'planter-bench';
/** T-26: something to collect. Floats at height `y` above the street at world `x`; `taken` once the skater has touched it. Stages only. */
export type PickupKind = 'balance' | 'air' | 'life';
export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  /** Height above street level (0), not above the ground under it: on raised ground the hill is already counted in. */
  y: number;
  taken: boolean;
  /** What it hangs over, for the review and the art: a third-floor rail, a stair, a second floor, an awning or other high rail, the top of a kicker's arc, a gap between rails. */
  on: PickupSpot;
}
export type PickupSpot = 'floor3' | 'stair' | 'floor2' | 'deck' | 'kicker' | 'gap';
/** T-26: how far above its rail a pick-up floats (head height on a grind), how high the one over a kicker is (only the launch gets there), and how far above the rails the one over a gap is (only a jump gets there). */
export const PICKUP_OVER_RAIL = 34,
  PICKUP_OVER_KICKER = 140,
  PICKUP_OVER_GAP = 80;
/** The skater's body for collecting: this tall from the feet, and `CFG.halfW` either side. */
export const BODY_H = 44;
export type LedgeStep = 'raised' | 'setback';
/** The planter looks a single long step can wear (the tubs are a row of their own). */
const PLANTER_STEPS: readonly LedgeLook[] = ['planter-box', 'planter-brick', 'planter-bench'];
/** T-24: a stretch where the ground itself climbs or drops, from height y0 to y1. Between slopes the ground is flat at the last y1. */
export interface Slope {
  x: number;
  w: number;
  y0: number;
  y1: number;
  /**
   * T-41: this stretch is a stair of that many steps, not a slope: the ground goes down in level treads (`Level.baseY`), the
   * first of them still at the height of the plaza it leaves. It is no hill — it adds no speed and tilts no jump
   * (`Level.slopeAt` is 0 on it) — and rolling on it past that first tread is what `stairSlam` is about (core/sim.ts).
   */
  stair?: number;
  /**
   * T-41c, looks only: this stretch is part of a plaza — the ramp up to one, or its stair. The view draws a plaza as a stone
   * platform standing over a level road, and the flat that follows a ramp marked so as the plaza's deck. The rules never read it.
   */
  plaza?: boolean;
}
/**
 * Every slope is one size for now, and starts on a multiple of its own length: the art is one street tile sheared
 * (192 world px = 256 art px), so the paving and the lane markings line up at both ends.
 */
export const SLOPE_RUN = 192,
  SLOPE_RISE = 30;
export type RailSkin = 'fence' | 'awning' | 'fireescape' | 'lights';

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
export type Course = 'street' | 'stacks' | 'tutorial' | 'stage' | 'slopes' | 'steps' | 'plaza';
/** Courses a player can pick on the menu. */
export const COURSES: readonly { id: Course; name: string; blurb: string }[] = [
  { id: 'street', name: 'STREET', blurb: 'rails, ledges, apartment blocks' },
  { id: 'stacks', name: 'STACKS', blurb: 'rails above rails' },
  { id: 'stage', name: 'STAGE 1', blurb: 'finish line · 2 checkpoints' },
  { id: 'slopes', name: 'SLOPES', blurb: 'test course · hills' },
  { id: 'steps', name: 'STEPS', blurb: 'test course · two ledges' },
  { id: 'plaza', name: 'PLAZA', blurb: 'test course · stairs' },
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
  {
    name: 'cone',
    weight: 3,
    minD: 0,
    make: (lv, x) => {
      lv.add('cone', x, 8, 10);
      return 8;
    },
  },
  {
    name: 'cones',
    weight: 2,
    minD: 0.1,
    make: (lv, x) => {
      const n = lv.rng.int(2, 3);
      for (let i = 0; i < n; i++) lv.add('cone', x + i * 16, 8, 10);
      return n * 16;
    },
  },
  {
    name: 'barrier',
    weight: 2,
    minD: 0.05,
    make: (lv, x) => {
      lv.add('barrier', x, 12, 22);
      return 12;
    },
  },
  {
    name: 'rail',
    weight: 4,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(180, 320);
      lv.add('rail', x, w, lv.rng.int(22, 28));
      return w + 60;
    },
  },
  {
    name: 'downrail',
    weight: 2,
    minD: 0.1,
    make: (lv, x) => {
      const w = lv.rng.int(200, 300);
      lv.add('rail', x, w, 34, 18);
      return w + 60;
    },
  },
  {
    name: 'uprail',
    weight: 1.5,
    minD: 0.2,
    make: (lv, x) => {
      const w = lv.rng.int(200, 300);
      lv.add('rail', x, w, 22, 40);
      return w + 90;
    },
  },
  {
    name: 'rail-over-cones',
    weight: 2,
    minD: 0.15,
    make: (lv, x) => {
      const w = lv.rng.int(240, 320);
      lv.add('rail', x, w, 26);
      for (let cx = x + 50; cx < x + w - 30; cx += 55) lv.add('cone', cx, 8, 10);
      return w + 60;
    },
  },
  {
    name: 'ledge',
    weight: 3,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(130, 220);
      lv.add('ledge', x, w, 16);
      return w + 60;
    },
  },
  {
    name: 'double-rail',
    weight: 1.5,
    minD: 0.3,
    make: (lv, x) => {
      lv.add('rail', x, 200, 24);
      lv.add('rail', x + 290, 220, 28);
      return 570;
    },
  },
  {
    name: 'kicker',
    weight: 2,
    minD: 0,
    make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      return 40 + 260;
    },
  },
  {
    name: 'kicker-to-rail',
    weight: 1.5,
    minD: 0.2,
    make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 40 + 70, 340, 54, 46);
      return 40 + 70 + 340 + 120;
    },
  },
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
 * so a balcony rail was 114 or 174 up, and a shop awning is 64. That puts the awning out of a street jump for everyone but MARIA
 * (the stoop is the way on for the rest).
 * T-29h (his call again: every storey as tall as the ground floor): floors are 102 apart all the way up, so the third-floor rail is
 * at 216 — out of anyone's jump, and reached by the fire escape's own stair instead (see `zigzag`).
 * T-29e: each building stands clear of the next — the rails are ALLEY apart, which leaves a gap of wall between the buildings
 * and makes every step up a jump across an alley.
 * Nothing here is compulsory — the street underneath is clear.
 */
export const AWNING_H = 64,
  FLOOR2_H = 114,
  FLOOR3_H = 216,
  ALLEY = 44;
/** T-37: a rail that ends this high or higher above the ground is a drop you cannot see the street from. */
export const DROP_FROM = 60;
/** T-37b: a rail this high or more is a storey above the high ones (a third-floor balcony is 216): its clear street is `dropHigh` times as long in seconds. */
export const DROP_HIGH = 150;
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
  const W = 400,
    low = lv.add('rail', x, W, FLOOR2_H, undefined, 'fireescape');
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
const footRail = (lv: Level, x: number, w: number): void => {
  lv.add('rail', x, w, FOOT_H).foot = true;
};
const apartment = (lv: Level, x: number, tall: boolean | 'tower'): number => {
  lv.add('ledge', x, 150, 16);
  lv.add('rail', x + 100, 240, AWNING_H, undefined, 'awning');
  const bx = x + 340 + ALLEY;
  if (tall) {
    const len = (tall === 'tower' ? tower : zigzag)(lv, bx);
    if (tall === 'tower') footRail(lv, bx + 60, 260);
    else footRail(lv, bx + 70, 320);
    return 340 + ALLEY + len + 70;
  }
  lv.add('rail', bx, 250, FLOOR2_H, undefined, 'fireescape');
  footRail(lv, bx + 40, 170);
  return 590 + ALLEY + 70;
};
/** T-29: a walk-up with no shop — a handrail by the steps, a rail on the wall above it, then the two balconies. */
const walkUp = (lv: Level, x: number): number => {
  lv.add('rail', x, 200, 40);
  lv.add('rail', x + 150, 200, 72, undefined, 'fence'); // T-29d: the second floor is too far up from a handrail now; this is the step between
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
  {
    name: 'shop',
    weight: 2.5,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(260, 340);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning');
      return w + 120 + 60;
    },
  },
  { name: 'apartment', weight: 2, minD: 0.02, make: (lv, x) => apartment(lv, x, false) },
  { name: 'apartment-tall', weight: 1, minD: 0.06, make: (lv, x) => apartment(lv, x, true) },
  { name: 'walk-up', weight: 0.8, minD: 0.09, make: (lv, x) => walkUp(lv, x) },
];

/**
 * T-18 / T-32c: patterns only the newer stages draw from (a stage names its patterns: `StageDef.pool`).
 * Austin's are long and low (CITIES.md: "long, low, fast lines; kickers into long ledges"); the row of tubs is his planter C.
 */
export const TUB_W = 40,
  TUB_GAP = 30,
  KICK_RAIL_H = 84;
/** T-32d: the most shops on a stage that get tub planters, how far past the end of the shop's step the first tub stands, and where the ids of tubs added after the layout start (clear of every id the layout hands out, so none of those changes). */
export const TUB_GROUPS = 3,
  TUB_AFTER = 30,
  TUB_ID0 = 9000;
/** T-32d: dresses a short ledge as a tub planter set back against the wall — `kind: 'ledge', step: 'setback', look: 'planter-tub'`: no face to hit, still grindable. */
const tub = (f: Feature): Feature => {
  f.step = 'setback';
  f.look = 'planter-tub';
  return f;
};
/** T-41e: how high a plaza's string of lights hangs (the line you grind), and the pattern's name. A plain jump reaches it. */
export const LIGHTS_H = 34;
const LIGHTS = 'light-string';
const STAGE_EXTRA: typeof PATTERNS = [
  // T-41e (his word, 2026-12-18: "grind rails on the string light ... that would be so cool"): a string of lights between lamp
  // poles, hung low enough to jump onto. A rail in the rules; the first thing on every plaza of a stage (`layOutActs`), in no pool.
  {
    name: LIGHTS,
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(7, 9) * 48;
      lv.add('rail', x, w, LIGHTS_H, undefined, 'lights');
      return w + 60;
    },
  },
  // T-32c: a shop whose front step is a row of planter tubs: short ledges with gaps, hopped or ground one by one. The pop off the end
  // of one carries onto the next at any rolling speed (TUB_GAP is set from that). With planters off it is the plain long step.
  {
    name: 'shop-tubs',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const n = lv.rng.int(3, 4),
        row = n * TUB_W + (n - 1) * TUB_GAP,
        aw = Math.max(300, row + 60);
      // T-32d: on the second set the row is one or two tubs, set back (nothing to hit); the dice and the shop are the same
      if (lv.cfg.planterTubs && lv.stage) for (let i = 0; i < n - 2; i++) tub(lv.add('ledge', x + i * (TUB_W + TUB_GAP), TUB_W, 16));
      else for (let i = 0; i < n; i++) lv.add('ledge', x + i * (TUB_W + TUB_GAP), TUB_W, 16).look = 'planter-tub';
      lv.add('rail', x + 40, aw, AWNING_H, undefined, 'awning');
      return 40 + aw + 60;
    },
  },
  {
    name: 'long-ledge',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(300, 420);
      lv.add('ledge', x, w, 16);
      return w + 60;
    },
  },
  {
    name: 'long-rail',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(380, 520);
      lv.add('rail', x, w, lv.rng.int(22, 28));
      return w + 60;
    },
  },
  // the launch always clears the ledge's face, cut short or not (the face is 55 past the lip)
  {
    name: 'kicker-to-ledge',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(280, 360);
      lv.add('kicker', x, 40, 18);
      lv.add('ledge', x + 95, w, 16);
      return 95 + w + 60;
    },
  },
  // a rail only the launch reaches: 84 up is out of anyone's jump from the street, and under every skater's kicker arc
  {
    name: 'kicker-to-high-rail',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 100, 300, KICK_RAIL_H);
      return 400 + 90;
    },
  },
  {
    name: 'ledge-to-rail',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      lv.add('ledge', x, 220, 16);
      lv.add('rail', x + 310, 240, 26);
      return 550 + 60;
    },
  },
];

/**
 * T-27b: patterns only the second set of stages draws from (`StageDef.acts`), added after his first play of all six
 * ("not enough variation", "more buildings", "course rail lines"). Never in STREET or STACKS, whose layouts must not change.
 * Each is cleared along the bottom by the plain bot (`npm run sim`), and nothing up high is compulsory.
 */
export const ROW_GAP = 64;
const STAGE_V2: typeof PATTERNS = [
  // a shop whose front step starts with the shopfront, not well to the left of it (the first set's 'shop' leads by 80, and a planter there read as stray)
  {
    name: 'store',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(240, 320);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 40, w + 60, AWNING_H, undefined, 'awning');
      return 40 + w + 60 + 60;
    },
  },
  // three low rails that step in height, a hop apart: the gaps are wide enough to read as gaps, and a pick-up can hang over one
  {
    name: 'gap-rails',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      lv.add('rail', x, 170, 24);
      lv.add('rail', x + 266, 170, 32);
      lv.add('rail', x + 532, 200, 24);
      return 732 + 60;
    },
  },
  // a kicker over a barrier onto a ledge: the launch clears the barrier (10 past the lip) and the ledge's face (55 past it) at any rolling speed, cut short or not
  {
    name: 'kicker-over-barrier',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(300, 380);
      lv.add('kicker', x, 40, 18);
      lv.add('barrier', x + 50, 12, 22);
      lv.add('ledge', x + 95, w, 16);
      return 95 + w + 60;
    },
  },
  // a ledge with a rail above it, set off to the right: up from the ledge, or straight on along it
  {
    name: 'ledge-rail-above',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(240, 300);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 150, w + 60, 48);
      return 150 + w + 60 + 60;
    },
  },
  // a low S: down, up, down, a hop between each
  {
    name: 's-line',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      lv.add('rail', x, 200, 36, 20);
      lv.add('rail', x + 270, 200, 20, 36);
      lv.add('rail', x + 540, 200, 36, 20);
      return 740 + 60;
    },
  },
  // a rail over two barriers: stay on it. Stepping off early means jumping the second one
  {
    name: 'rail-over-barriers',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(320, 380);
      lv.add('rail', x, w, 32);
      lv.add('barrier', x + 110, 12, 22);
      lv.add('barrier', x + w - 110, 12, 22);
      return w + 60;
    },
  },
  // a row of houses: a shop with its stoop, then two second-floor balconies a hop apart, and one long rail along the foot of both
  {
    name: 'row-houses',
    weight: 1,
    minD: 0,
    make: (lv, x) => {
      lv.add('ledge', x, 150, 16);
      lv.add('rail', x + 100, 240, AWNING_H, undefined, 'awning');
      const bx = x + 340 + ALLEY;
      lv.add('rail', bx, 250, FLOOR2_H, undefined, 'fireescape');
      lv.add('rail', bx + 250 + ROW_GAP, 250, FLOOR2_H, undefined, 'fireescape');
      footRail(lv, bx + 40, 250 + ROW_GAP + 250 - 80);
      return 340 + ALLEY + 250 + ROW_GAP + 250 + 70;
    },
  },
];

const NONE: typeof PATTERNS = [];
const STACK_PATTERNS: typeof PATTERNS = [
  // a low ledge with a rail running above it and on past its end
  {
    name: 'ledge-under-rail',
    weight: 4,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(260, 340);
      lv.add('ledge', x, w, 16);
      lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning'); // always a shop: the ledge is its front step
      return w + 120 + 60;
    },
  },
  // two rails, the upper starting later and ending later
  {
    name: 'double-decker',
    weight: 4,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(320, 420);
      lv.add('rail', x, w, 24);
      lv.add('rail', x + 130, w, 50, undefined, lv.skin('fence', undefined));
      return w + 130 + 60;
    },
  },
  // three rails stepping up: hop from each to the next
  {
    name: 'steps-up',
    weight: 3,
    minD: 0.05,
    make: (lv, x) => {
      lv.add('rail', x, 230, 22);
      lv.add('rail', x + 180, 230, 40);
      lv.add('rail', x + 360, 260, 58);
      return 620 + 90;
    },
  },
  // a kicker onto the top of three rails stepping down: ride each off its end, or drop early
  {
    name: 'steps-down',
    weight: 3,
    minD: 0.05,
    make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      lv.add('rail', x + 110, 220, 60);
      lv.add('rail', x + 290, 220, 42);
      lv.add('rail', x + 470, 240, 24);
      return 710 + 70;
    },
  },
  // high rail over a line of cones: stay up, or drop and thread them
  {
    name: 'rail-over-cones-high',
    weight: 2,
    minD: 0.15,
    make: (lv, x) => {
      const w = lv.rng.int(300, 380);
      lv.add('rail', x, w, 40);
      for (let cx = x + 70; cx < x + w - 40; cx += 75) lv.add('cone', cx, 8, 10);
      return w + 60;
    },
  },
  // three decks at once
  {
    name: 'triple-decker',
    weight: 1.5,
    minD: 0.3,
    make: (lv, x) => {
      lv.add('ledge', x, 380, 16);
      lv.add('rail', x + 90, 340, 42, undefined, 'fence');
      lv.add('rail', x + 200, 320, 68); // too high for an awning
      return 520 + 70;
    },
  },
  // breathers from the street course
  {
    name: 'cone',
    weight: 2,
    minD: 0,
    make: (lv, x) => {
      lv.add('cone', x, 8, 10);
      return 8;
    },
  },
  {
    name: 'rail',
    weight: 2,
    minD: 0,
    make: (lv, x) => {
      const w = lv.rng.int(180, 300);
      lv.add('rail', x, w, lv.rng.int(22, 28));
      return w + 60;
    },
  },
  {
    name: 'kicker',
    weight: 1.5,
    minD: 0,
    make: (lv, x) => {
      lv.add('kicker', x, 40, 18);
      return 40 + 260;
    },
  },
  {
    name: 'barrier',
    weight: 1,
    minD: 0.1,
    make: (lv, x) => {
      lv.add('barrier', x, 12, 22);
      return 12;
    },
  },
];

/**
 * T-32: STEPS, a test course for the ledge people roll into. In his recordings every one of the 10 ledges hit without a
 * jump was the front step of a shop (10 of 44 met; plain ledges: 0 of 20), so the course is shops with a step, the two
 * trial ledges turn about — raised pavement (T-32a), then the one you roll past (T-32b) — and each once more with no shop,
 * with a rail and a cone between to keep it moving. A fixed order, not the dice: he is comparing the two, so he should
 * meet them equally often. Sizes are those of STACKS' ledge-under-rail and STREET's ledge.
 */
const shopStep =
  (step: LedgeStep): Pattern =>
  (lv, x) => {
    const w = lv.rng.int(260, 340);
    lv.add('ledge', x, w, 16).step = step;
    lv.add('rail', x + 80, w + 40, AWNING_H, undefined, 'awning');
    return w + 120 + 60;
  };
const bareStep =
  (step: LedgeStep): Pattern =>
  (lv, x) => {
    const w = lv.rng.int(130, 220);
    lv.add('ledge', x, w, 16).step = step;
    return w + 60;
  };
const STEPS_ORDER: Pattern[] = [
  shopStep('raised'),
  shopStep('setback'),
  (lv, x) => {
    const w = lv.rng.int(180, 300);
    lv.add('rail', x, w, lv.rng.int(22, 28));
    return w + 60;
  },
  bareStep('raised'),
  bareStep('setback'),
  (lv, x) => {
    lv.add('cone', x, 8, 10);
    return 8;
  },
];

/**
 * T-41: PLAZA, a test course for Barcelona's one new mechanic (docs/cities/barcelona.md, TERRAIN.md pieces 2 and 3): the
 * pavement climbs a ramp of the kind Austin's hills have, runs level as a plaza with ledges and rails of its own, and ends
 * in a stair back down to the street. Three ways down a stair: grind its handrail, jump the set from the top, or roll down
 * it — which is a slam, or with `stairSlam` at 0 a rough ride (core/sim.ts).
 *
 * The numbers. A plaza is PLAZA_H up (48: the tallest ground the two-bend ramps in HILL2_UP were drawn for, under HILL_TOP).
 * A stair is STAIR_RUN long in STAIR_STEPS steps: treads of 12 and risers of 6 world px, which are 16 and 8 art px, so the
 * art's steps are whole pixels. 96 is what the slowest skater at starting speed clears with a held jump from the top
 * (0.83 s in the air × 142 px/s = 118) and a tapped one does not. A handrail is two rails that are one line (`join`): a level
 * lead-in STAIR_LEAD long along the plaza's edge, STAIR_RAIL_H above it — long enough that a jump timed for its start
 * lands on it at any speed — and the rail down, parallel to the steps and the same height above their noses, ending
 * STAIR_RAIL_H above the street at the foot of the stair.
 */
export const PLAZA_H = 48,
  STAIR_RUN = 96,
  STAIR_STEPS = 8,
  STAIR_RAIL_H = 26,
  STAIR_LEAD = 144,
  /** T-41c: the share of a stage's stairs that have a handrail (the rest must be jumped). */
  STAIR_RAILED = 0.6;
/**
 * The course is three plazas in a fixed order, round and round — no dice, so every seed is the same street and he meets each
 * case equally often (as STEPS does for its two ledges): a ledge and a stair with a handrail · a rail, a ledge and a stair
 * with NO rail (it must be jumped) · a ledge, a rail and a stair with a handrail and a cone past its landing.
 * Each takes PLAZA_SPAN of street: 2880 world px is 3840 art px, a whole number of wall tiles (1920) and of street tiles
 * (256), so every ramp and stair meets the same piece of wall and paving each time round and the view can paint all of
 * them before the run. `up` is the ramp, `len` the plaza from the ramp's top to the stair, `rail` whether the stair has a
 * handrail, `on` what stands on the plaza (x from its start) and `after` what stands on the street (x from the stair's foot).
 */
export const PLAZA_SPAN = 2880,
  PLAZA_START = 480,
  PLAZA_RAMP_AT = 240;
type PlazaThing = readonly [kind: FeatureKind, x: number, w: number, h: number];
interface PlazaDef {
  up: readonly Seg[];
  len: number;
  rail: boolean;
  on: readonly PlazaThing[];
  after: readonly PlazaThing[];
}
// prettier-ignore
const PLAZA_ORDER: readonly PlazaDef[] = [
  { up: [[192, 20], [96, 28]], len: 960, rail: true,
    on: [['ledge', 160, 200, 16]],
    after: [['rail', 500, 260, 24], ['cone', 1020, 8, 10]] },
  { up: [[96, 28], [192, 20]], len: 1056, rail: false,
    on: [['rail', 170, 260, 24], ['ledge', 620, 160, 16]],
    after: [['ledge', 480, 180, 16]] },
  { up: [[192, 20], [96, 28]], len: 1152, rail: true,
    on: [['ledge', 150, 180, 16], ['rail', 520, 240, 24]],
    after: [['cone', 200, 8, 10], ['rail', 640, 200, 24]] },
];
/**
 * The ground of the PLAZA course's first lap, for the view: the same shapes come round at the same places along the wall
 * and the paving every lap (see PLAZA_SPAN), so painting these paints every ramp and stair the course will ever lay.
 */
export function plazaLap(): Slope[] {
  const out: Slope[] = [];
  PLAZA_ORDER.forEach((d, i) => {
    let x = PLAZA_START + i * PLAZA_SPAN + PLAZA_RAMP_AT,
      y = 0;
    for (const [w, dy] of d.up) {
      out.push({ x, w, y0: y, y1: y + dy, plaza: true });
      x += w;
      y += dy;
    }
    out.push({ x: x + d.len, w: STAIR_RUN, y0: y, y1: 0, stair: STAIR_STEPS, plaza: true });
  });
  return out;
}

/** Every pattern a stage can name in its pool. Where two courses share a name ('rail', 'cone' …) they are the same pattern. */
const NAMED: Record<string, (typeof PATTERNS)[number]> = {};
for (const p of [...STAGE_V2, ...STAGE_EXTRA, ...T29, ...STAGE_BLOCKS, ...STACK_PATTERNS, ...PATTERNS]) NAMED[p.name] = p;
export const PATTERN_NAMES: readonly string[] = Object.keys(NAMED);
/** Patterns that are buildings: they stand at street level only, never on a hill's raised ground (the art has no raised shop or block). */
const BUILDINGS = new Set([
  'shop',
  'shop-tubs',
  'ledge-under-rail',
  'apartment',
  'apartment-tall',
  'apartment-tower',
  'walk-up',
  'store',
  'row-houses',
]);
/** Whether a pattern is a building (a shop, a block of flats). */
export const isBuilding = (name: string): boolean => BUILDINGS.has(name);
/** A grindable at street level: something to ride without climbing (the review's 'street' deck). */
export const isStreetLine = (f: Feature): boolean => isGrindable(f) && Math.min(f.h, f.h2 ?? f.h) < 36 && Math.max(f.h, f.h2 ?? f.h) < 60;
/** T-27b: one pattern as it was laid on a stage: its name, where it starts and where its last feature ends. `finale`: part of the stage's closing section. */
export interface Piece {
  name: string;
  x: number;
  end: number;
  finale?: boolean;
}

/**
 * T-24d (his note on the mock-up: "the hills shouldn't be symmetrical, let one side go longer to look more organic"): hills made
 * of straight stretches end to end. Each entry is [run, rise] in world px. Runs are multiples of HILL_GRID (48 world px = 64 art px,
 * the art's slope tile), rises whole numbers, and no stretch is steeper than HILL_MAX. A hill's way up and its way down are
 * never the same length.
 */
export const HILL_GRID = 48,
  HILL_MAX = 0.3,
  HILL_TOP = 60;
type Seg = readonly [number, number];
/** Up to a raised stretch 36 or 48 high: gentle then steep, or steep then gentle (mock-up B). */
// prettier-ignore
const HILL_UP: Record<number, readonly (readonly Seg[])[]> = {
  36: [[[144, 12], [96, 24]], [[96, 26], [192, 10]]],
  48: [[[192, 20], [96, 28]], [[96, 28], [192, 20]]],
};
/** Back down from it in two bends. */
// prettier-ignore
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
// prettier-ignore
const HILL_ROLL: readonly (readonly [readonly Seg[], number, readonly Seg[]])[] = [
  [[[96, 10], [96, 24]], 96, [[144, -22], [192, -12]]],
  [[[192, 12], [144, 24]], 144, [[96, -26], [96, -10]]],
  [[[144, 14], [96, 26]], 96, [[96, -24], [240, -16]]],
];
const runOf = (segs: readonly Seg[]): number => segs.reduce((n, s) => n + s[0], 0);
/**
 * T-27b: the second set's hills — the same three shapes from his mock-up, in more sizes (the first set's seeds drew hills 34–48 high
 * that all came down by the step). Raised stretches 24, 36, 48 or 60 high; for any height the ways up and the ways down never have
 * the same run, so no hill is symmetrical. Same contract with the art: runs on HILL_GRID, whole heights, no steeper than HILL_MAX,
 * never above HILL_TOP.
 */
// prettier-ignore
const HILL2_UP: Record<number, readonly (readonly Seg[])[]> = {
  24: [[[96, 8], [96, 16]], [[48, 13], [144, 11]]],
  36: HILL_UP[36],
  48: HILL_UP[48],
  60: [[[192, 22], [144, 38]], [[144, 40], [192, 20]]],
};
// prettier-ignore
const HILL2_DOWN: Record<number, readonly (readonly Seg[])[]> = {
  24: [[[48, -14], [192, -10]], [[144, -8], [96, -16]]],
  36: HILL_DOWN[36],
  48: HILL_DOWN[48],
  60: [[[144, -36], [288, -24]], [[288, -24], [144, -36]]],
};
const HILL2_STEP: Record<number, readonly [Seg, number, Seg]> = {
  24: [[96, -14], 240, [144, -10]],
  36: HILL_STEP[36],
  48: HILL_STEP[48],
  60: [[144, -34], 336, [288, -26]],
};
// prettier-ignore
const HILL2_ROLL: readonly (readonly [readonly Seg[], number, readonly Seg[]])[] = [
  ...HILL_ROLL,
  [[[144, 10], [144, 32]], 192, [[96, -28], [144, -14]]],
  [[[96, 24], [48, 12]], 144, [[240, -18], [144, -18]]],
  [[[48, 12], [96, 10]], 96, [[48, -4], [192, -18]]],
];
/**
 * T-27b: clear street between two patterns of a stage's finale, from the end of one's last feature to the start of the next:
 * a full jump at top speed (the least the endless courses ever leave). Before a building it is FINALE_STOOP: room for the
 * fastest skater to come down off the pattern before — or off a jump over a barrier — and still hop onto the front of the
 * stoop. With less, the finale's upper lines were out of ROB's reach at top speed.
 */
const FINALE_GAP = 210,
  FINALE_STOOP = 380;
/** T-27b: the longest the second set leaves the street with nothing to grind at street level (the review warns at 900). */
const BARE_MAX = 860;
/** T-27b: no pattern is more than this share of a stage's pieces, and never the same one twice running. */
export const PATTERN_SHARE = 0.2;
/** T-27c: pick-ups stand at least this far apart, so going for one never costs the next (two on different levels at one x would make the third star impossible). */
export const PICKUP_APART = 600;

export class Level {
  features: Feature[] = [];
  /** T-26: the stage's pick-ups, in order of x (empty on every endless course). */
  pickups: Pickup[] = [];
  /** T-27b: the patterns a stage was laid from, in order (empty on every endless course). For the review; no rule reads it. */
  pieces: Piece[] = [];
  /** T-24: where the ground climbs and drops, in order. Empty on every course but 'slopes'. */
  terrain: Slope[] = [];
  /** Ground height behind the first slope still listed (slopes far behind are dropped, like features). */
  elevBehind = 0;
  /** Ground height where the next pattern will be laid. */
  private elev = 0;
  private sinceSlope = 0;
  /** T-32: how many patterns the STEPS course has laid (it goes round a fixed order). */
  private stepsLaid = 0;
  /** T-41: how many plazas the PLAZA course has laid (it goes round a fixed order too). */
  private plazasLaid = 0;
  /** T-37: world x up to which the street is kept clear of things you can hit, because a high rail ends just before it. */
  private clearTo = 0;
  /** The layout's dice. (Swapped for dice of its own while a stage's finale is laid, so the finale is the same whatever came before it.) */
  rng: Rng;
  private genX = 500; // empty runway at the start
  private nextId = 1;
  /** Practice aid: world x at which to drop one very long flat rail (0 = none). */
  private longRailAt: number;
  readonly course: Course;
  /** The stage being skated, when the course is 'stage'. */
  readonly stage: StageDef | null;
  /** ER-A2: this stage came from stored data (`core/stages`), not from the generator. */
  baked = false;
  /** `generate`: lay a stage out from its patterns even when a baked layout exists (the bake tool, and the tests of the generator). */
  /** ER-A3: the tuning this level is laid out and played under: the sim's (the live `CFG` when a level is made on its own). */
  readonly cfg: Tuning;
  constructor(seed: number, opts: { longRailAt?: number; course?: Course; stage?: StageDef; generate?: boolean; cfg?: Tuning } = {}) {
    this.cfg = opts.cfg ?? CFG;
    this.rng = new Rng(seed);
    this.longRailAt = opts.longRailAt ?? 0;
    this.course = opts.course ?? 'street';
    this.stage = this.course === 'stage' ? (opts.stage ?? null) : null;
    if (this.stage) {
      // ER-A2: an approved stage is stored, not laid out again — unless nothing baked fits what is being asked for
      const baked = opts.generate ? undefined : BAKED[this.stage.id];
      if (baked && bakedFits(baked, seed, this.cfg)) {
        Object.assign(this, unbake(baked));
        this.baked = true;
        return;
      }
      this.layOutActs(this.stage, seed);
      this.layPickups2(this.stage, seed);
      this.layTubs();
      this.layLedges(this.stage);
    }
  }

  /**
   * T-27b: a stage of the second set (`StageDef.acts`), built after his first play of all six ("too easy", "not enough variation",
   * "more buildings esp towards the ends"). The stage is a run of acts, each with its own patterns, spacing and hills, so what
   * is asked rises through it; then a finale, a fixed run of patterns that ends just before the finish line's clear street.
   * The same rules of the road as the first set (clear street round every checkpoint and before the finish, T-37 after every
   * pattern, patterns on flat ground only, buildings only at street level), and four more:
   *  - never the same pattern twice running, and none more than PATTERN_SHARE of the stage;
   *  - never more than BARE_MAX of street with nothing to grind at street level: a pattern that would leave that is not laid
   *    there, and a plain rail goes in if nothing else will do;
   *  - a hill is only started where all of it fits before the next checkpoint and the finale;
   *  - the finale is measured first and laid on dice of its own, so it always fits and is the same whatever came before.
   * A candidate pattern is laid, checked and taken back out if it does not fit, so one draw can try the whole pool.
   */
  private layOutActs(st: StageDef, seed: number): void {
    const acts = st.acts!,
      L = st.length,
      tops = st.hillTops ?? [36, 48];
    const zone = (a: number, b: number) => st.checkpoints.find(c => b >= c - 252 && a < c + 140);
    const ends = (n0: number): number => {
      let e = 0;
      for (let i = n0; i < this.features.length; i++) e = Math.max(e, this.features[i].x + this.features[i].w);
      return e;
    };
    const main = this.rng,
      fin = (st.finale ?? []).map(n => NAMED[n]),
      finDice = (seed ^ 0xf1a1e5) >>> 0;
    const finale = (x: number): number => {
      this.rng = new Rng(finDice);
      let end = x;
      fin.forEach((p, i) => {
        const n0 = this.features.length;
        let a = i ? end + (BUILDINGS.has(p.name) ? FINALE_STOOP : FINALE_GAP) : x;
        p.make(this, a, 1);
        a += this.clearLanding(n0);
        this.dress2(n0);
        end = ends(n0);
        this.pieces.push({ name: p.name, x: a, end, finale: true });
      });
      this.rng = main;
      return end;
    };
    // measure the finale somewhere out of the way, then take it out again
    let finaleAt = L - 450,
      face = Infinity,
      finCover = 0;
    if (fin.length) {
      const n0 = this.features.length,
        id0 = this.nextId,
        far = 1e6;
      const span = finale(far) - far;
      finCover = Infinity;
      for (let i = n0; i < this.features.length; i++) {
        const f = this.features[i];
        if (isObstacle(f) || f.kind === 'ledge') face = Math.min(face, f.x - far);
        if (isStreetLine(f)) finCover = Math.min(finCover, f.x - far);
      }
      this.features.length = n0;
      this.nextId = id0;
      this.clearTo = 0;
      this.pieces.length = 0;
      finaleAt = Math.floor(L - 450 - span);
    }
    // what the last pattern before the finale leaves clear before it
    const lead = (fin.length && BUILDINGS.has(fin[0].name) ? FINALE_STOOP : FINALE_GAP) - 60; // on top of the last pattern's own run-out
    const count = new Map<string, number>();
    for (const p of fin) count.set(p.name, (count.get(p.name) ?? 0) + 1);
    let laid = fin.length,
      last = '',
      bare = 500,
      onTop = 0,
      stay = 1,
      plaza = false, // T-41c: the raised stretch being laid is a plaza, and its way down is a stair
      lastEnd = 0;
    const put = (name: string, at: number, n0: number): void => {
      const end = ends(n0);
      lastEnd = Math.max(lastEnd, end);
      this.pieces.push({ name, x: at, end });
      count.set(name, (count.get(name) ?? 0) + 1);
      laid++;
      last = name;
      for (let i = n0; i < this.features.length; i++) {
        const f = this.features[i];
        if (isStreetLine(f)) bare = Math.max(bare, f.x + f.w);
      }
      this.sinceSlope++;
      onTop++;
    };
    // a plain rail as long as the room allows: the last resort when nothing in the pool fits or covers the street
    const filler = (to: number): boolean => {
      const w = Math.min(300, Math.floor(to - this.genX));
      if (w < 110) return false;
      const n0 = this.features.length;
      this.add('rail', this.genX, w, 24);
      put('rail', this.genX, n0);
      this.genX += w + 60 + 170;
      return true;
    };
    for (let guard = 0; guard < 4000 && this.genX + 220 < finaleAt; guard++) {
      const frac = this.genX / L;
      let ai = acts.findIndex(a => frac < a.to);
      if (ai < 0) ai = acts.length - 1;
      const act = acts[ai],
        from = ai ? acts[ai - 1].to : 0,
        d0 = ai ? acts[ai - 1].d : (st.minD ?? 0);
      const d = d0 + (act.d - d0) * Math.min(1, (frac - from) / Math.max(1e-6, act.to - from));
      const hills = act.hills ?? 0;
      // hills: down again once the raised stretch has had its patterns, or when the finale is near
      if (plaza && this.elev > 0 && (!hills || onTop >= stay || this.genX > finaleAt - 1500)) {
        // T-41c: a plaza ends in a stair — with a handrail (a level lead-in along the plaza's edge, clear of the last pattern) or bare
        const rail = this.rng.next() < STAIR_RAILED,
          sx = Math.ceil(Math.max(this.genX - 100, rail ? lastEnd + 48 + STAIR_LEAD : 0) / HILL_GRID) * HILL_GRID,
          a = sx - (rail ? STAIR_LEAD : 0),
          hit = zone(a - 60, sx + STAIR_RUN + 60);
        if (hit === undefined && sx + STAIR_RUN + 260 < finaleAt) {
          this.genX = this.stair(sx, rail) + 240;
          this.pieces.push({ name: rail ? 'stair-rail' : 'stair-gap', x: a, end: sx + STAIR_RUN });
          plaza = false;
          bare = Math.max(bare, this.genX - 240);
          this.sinceSlope = 0;
          continue;
        }
        if (hit === undefined) break;
        if (hit - 250 - bare > BARE_MAX) filler(hit - 250 - 20);
        this.genX = Math.max(this.genX, hit + 140);
        bare = Math.max(bare, hit + 140);
        continue;
      }
      if (this.elev > 0 && (!hills || onTop >= stay || this.genX > finaleAt - 1500)) {
        const top = this.elev,
          step = HILL2_STEP[top],
          plain = this.rng.pick(HILL2_DOWN[top]),
          wantStep = this.rng.next() < 0.5,
          what = this.rng.next() < 0.5;
        const sx = Math.ceil((this.genX - 100) / HILL_GRID) * HILL_GRID;
        const fits = (len: number) => zone(sx - 60, sx + len + 60) === undefined && sx + len + 260 < finaleAt;
        if (wantStep && fits(step[0][0] + step[1] + step[2][0])) {
          const fx = this.slopes(sx, [step[0]]),
            n0 = this.features.length;
          // the step's own spot: a rail to land on from the first drop, or a kicker out over the second
          if (what) this.add('rail', fx + 72, step[1] - 144, 24);
          else this.add('kicker', fx + step[1] - 158, 40, 18);
          this.pieces.push({ name: what ? 'step-rail' : 'step-kicker', x: this.features[n0].x, end: ends(n0) });
          this.genX = this.slopes(fx + step[1], [step[2]]) + 260;
        } else if (fits(runOf(plain))) this.genX = this.slopes(sx, plain) + 240;
        else {
          // no room for the way down before the checkpoint: the raised stretch runs through it
          const hit = zone(sx - 60, sx + runOf(plain) + 60);
          if (hit === undefined) break;
          if (hit - 250 - bare > BARE_MAX) filler(hit - 250 - 20);
          this.genX = Math.max(this.genX, hit + 140);
          bare = Math.max(bare, hit + 140);
          continue;
        }
        bare = Math.max(bare, this.genX - 240);
        this.sinceSlope = 0;
        continue;
      }
      if (hills && this.elev === 0 && this.sinceSlope >= 1 && this.rng.next() < hills) {
        const sx = Math.ceil((this.genX - 100) / HILL_GRID) * HILL_GRID,
          kind = this.rng.next(),
          roll0 = this.rng.pick(tops),
          up0 = this.rng.pick(HILL2_UP[roll0]),
          roll = this.rng.pick(HILL2_ROLL),
          want = this.rng.int(1, 3),
          // T-41c: on a stage with plazas, this share of its raised stretches are plazas (always PLAZA_H up); no dice otherwise
          pz = st.plazas !== undefined && this.rng.next() < st.plazas,
          top = pz ? PLAZA_H : roll0,
          up = pz ? this.rng.pick(HILL2_UP[PLAZA_H]) : up0;
        const next = st.checkpoints.find(c => c - 250 > sx),
          limit = Math.min(next !== undefined ? next - 310 : Infinity, finaleAt - 300);
        const step = HILL2_STEP[top],
          down = Math.max(step[0][0] + step[1] + step[2][0], ...HILL2_DOWN[top].map(runOf)) + 280;
        const room = limit - sx - runOf(up) - 110 - down; // what is left for patterns on top once the way up and the longest way down are counted
        const rollRun = runOf(roll[0]) + roll[1] + runOf(roll[2]);
        if ((pz || kind >= 0.35) && room >= 650 && zone(sx - 60, sx + runOf(up) + 60) === undefined) {
          this.genX = this.slopes(sx, up, pz) + 110;
          plaza = pz;
          bare = Math.max(bare, this.genX - 110);
          this.sinceSlope = 0;
          onTop = 0;
          stay = Math.max(1, Math.min(pz ? Math.max(3, want) : want, Math.floor(room / 750)));
          continue;
        }
        if (sx + rollRun + 240 < limit && zone(sx - 60, sx + rollRun + 60) === undefined) {
          this.genX = this.slopes(this.slopes(sx, roll[0]) + roll[1], roll[2]) + 240;
          bare = Math.max(bare, this.genX - 240);
          this.sinceSlope = 0;
          continue;
        }
      }
      // a pattern: drawn by weight from those the act offers, the next one tried if it does not fit here
      const variety = (name: string): boolean =>
        name !== last && (count.get(name) ?? 0) + 1 <= Math.max(2, PATTERN_SHARE * 0.95 * (laid + 1));
      const offer = act.pool
        .map(([name, weight]) => ({ p: NAMED[name], weight }))
        .filter(
          c => !(this.elev > 0 && BUILDINGS.has(c.p.name)) && !(fin.length && this.genX > finaleAt - 1600 && c.p.name === fin[0].name),
        );
      let open = offer.filter(c => variety(c.p.name));
      if (!open.length) open = offer.filter(c => c.p.name !== last);
      // T-41e: a plaza opens with its string of lights (the act's own patterns follow, and take its place if it does not fit)
      if (plaza && this.elev > 0 && onTop === 0 && st.plazas !== undefined) open = [{ p: NAMED[LIGHTS], weight: 1 }, ...open];
      const forced = open.length && open[0].p.name === LIGHTS;
      let done = false,
        blocked: number | undefined;
      while (open.length && !done) {
        let r = this.rng.next() * open.reduce((n, c) => n + c.weight, 0),
          k = 0;
        if (forced && open[0].p.name === LIGHTS) r = 0; // the lights are tried first, whatever the dice say
        for (; k < open.length - 1; k++) {
          r -= open[k].weight;
          if (r <= 0) break;
        }
        const p = open.splice(k, 1)[0].p,
          n0 = this.features.length,
          id0 = this.nextId,
          clear0 = this.clearTo;
        let at = this.genX;
        const len = p.make(this, at, d);
        at += this.clearLanding(n0);
        const end = ends(n0),
          hit = zone(at, end),
          gapAfter = act.gap + this.rng.range(230 - 50 * d, 330 - 80 * d);
        let cover = Infinity;
        for (let i = n0; i < this.features.length; i++) if (isStreetLine(this.features[i])) cover = Math.min(cover, this.features[i].x);
        // a pattern with nothing to grind at street level: the next cover is whatever comes after it — the next pattern, or the finale if no other pattern will fit before it
        const after = at + len + gapAfter,
          nextCover = after + 110 + lead + 60 > finaleAt ? finaleAt + finCover : after + 60;
        const tooBare = (cover === Infinity ? nextCover : cover) - bare > BARE_MAX;
        if (hit !== undefined || tooBare || at + len + lead > finaleAt || this.clearTo > finaleAt + face) {
          if (hit !== undefined) blocked = hit;
          this.features.length = n0;
          this.nextId = id0;
          this.clearTo = clear0;
          continue;
        }
        this.dress2(n0);
        put(p.name, at, n0);
        this.genX = at + len + gapAfter;
        done = true;
      }
      if (done) continue;
      // nothing the act offers fits here. On a raised stretch that means the way down comes first
      if (this.elev > 0 && onTop < stay) {
        stay = onTop;
        continue;
      }
      const wall = blocked !== undefined ? blocked - 250 - 20 : finaleAt - lead - 60;
      if (wall + (blocked !== undefined ? 0 : finCover) - bare > BARE_MAX - 200 && filler(wall)) continue;
      if (blocked === undefined) break; // only the finale is left
      this.genX = blocked + 140;
      bare = Math.max(bare, blocked + 140);
    }
    // never go into the finale, or to the finish line, up a hill
    let fx = finaleAt; // every pattern before it was only laid if it ends its full lead short of here
    if (this.elev > 0) {
      const sx = Math.ceil(this.genX / HILL_GRID) * HILL_GRID;
      fx = Math.max(
        fx,
        (plaza
          ? this.stair(Math.ceil(Math.max(sx, lastEnd + 48 + STAIR_LEAD) / HILL_GRID) * HILL_GRID, true)
          : this.slopes(sx, HILL2_DOWN[this.elev][0])) + 240,
      );
    }
    if (fin.length) {
      const n0 = this.features.length,
        np = this.pieces.length;
      // it has to end clear of the finish line: if a hill or a late landing pushed it back too far, it is left out (the tests and the review say so)
      if (finale(fx) > L - 420) {
        this.features.length = n0;
        this.pieces.length = np;
      }
    }
    this.features.sort((a, b) => a.x - b.x);
  }
  /**
   * T-27b, looks only: on the second set a shop's step is dressed as a planter only when it starts with its shopfront (within 45 px
   * of the awning's start). A stoop that leads its shop by 100 stays a plain step: a planter there looked like it belonged to nothing.
   */
  private dress2(n0: number): void {
    for (let i = n0; i < this.features.length; i++) {
      const f = this.features[i];
      if (f.kind !== 'ledge' || f.step || f.look) continue;
      let shop = false;
      for (let j = n0; j < this.features.length; j++) {
        const g = this.features[j];
        if (g.skin === 'awning' && g.x >= f.x && g.x <= f.x + 45) shop = true;
      }
      if (!shop) continue;
      const pick = (Math.imul(f.id, 0x9e3779b1) >>> 16) % 6;
      if (pick < 3) f.look = PLANTER_STEPS[pick];
    }
  }

  /**
   * T-32d (his note, 2026-12-10: "keep some planters in the stages … just put one or two, not three. make the planters recessed
   * and not a blocking obstacle"). Second set only, `CFG.planterTubs`. Up to `TUB_GROUPS` shops a stage ('store': a step that
   * starts with its shopfront, awning 40 in and 60 longer) get one tub or a pair just past the end of the step, under the
   * awning's tail: short ledges (`TUB_W`, a `TUB_GAP` apart, so the pop off the step's end carries onto them) set back against
   * the wall. Nothing to hit: you roll past in front, or land on one and grind it.
   * Laid last of all, after the pick-ups, from the features alone: no dice, no id from the layout's own run, nothing moved —
   * with the switch at 0 the stage is exactly what it was. One or two is the ledge's id's choice. A spot that is not clear
   * level street (something else stands there, or the ground slopes) is left out.
   */
  private layTubs(): void {
    if (!this.cfg.planterTubs) return;
    const fs = this.features,
      add: Feature[] = [];
    let groups = 0;
    for (const f of fs) {
      if (groups >= TUB_GROUPS) break;
      if (
        f.kind !== 'ledge' ||
        f.step ||
        !fs.some(g => g.skin === 'awning' && Math.abs(g.x - (f.x + 40)) < 0.5 && Math.abs(g.w - (f.w + 60)) < 0.5)
      )
        continue;
      const n = 1 + ((Math.imul(f.id, 0x9e3779b1) >>> 20) & 1),
        x0 = f.x + f.w + TUB_AFTER,
        x1 = x0 + n * TUB_W + (n - 1) * TUB_GAP;
      if (this.baseY(x0 - 20) !== this.baseY(f.x) || this.baseY(x1 + 20) !== this.baseY(f.x)) continue;
      if (fs.some(g => g !== f && g.x < x1 + 20 && g.x + g.w > x0 - 20 && Math.min(g.h, g.h2 ?? g.h) < 50)) continue;
      for (let i = 0; i < n; i++) {
        const t = tub({ id: TUB_ID0 + add.length, kind: 'ledge', x: x0 + i * (TUB_W + TUB_GAP), w: TUB_W, h: f.h, h2: undefined });
        if (f.base) t.base = f.base;
        add.push(t);
      }
      groups++;
    }
    if (add.length) {
      fs.push(...add);
      fs.sort((a, b) => a.x - b.x);
    }
  }

  /**
   * T-32e (his note, 2026-12-15: "on our main city stages, replace all the current ledges with a mix of the new designs — some
   * recessed and some blocking"). Stages only, `cfg.stageLedges`. Every ledge a stage has becomes one of the two designs
   * tried on the STEPS course: *recessed* (`step: 'setback'`, T-32b — it stands back against the wall, you roll past in front
   * of it, and it still grinds if you land on it) or *blocking* (`step: 'raised'`, T-32a — the pavement itself stepped up,
   * kerb and all; it skates exactly as the ledge it replaces did, face included).
   *  - Where each goes follows the stage's own shape, which is harder toward the end: in the first third they are recessed, in
   *    the last third blocking, and through the middle they turn about (which comes first is the stage's seed's choice). Half
   *    and half everywhere took the faces out of the last third, and the review said so: things to clear no longer rose.
   *  - A ledge on raised ground is always recessed: the stepped pavement is painted from the street's own slabs, at street level.
   *  - A step already dressed as a planter (box, brick, bench) keeps its plants: it is a recessed planter, or stays the blocking one it was.
   *  - The tubs are recessed already and are left alone.
   * Laid last, from the features alone: no dice, nothing moved, no id changed — only `step` is set, and only the recessed half
   * changes a rule (no face to hit). With the switch at 0 the stage is exactly what it was.
   */
  private layLedges(st: StageDef): void {
    if (!this.cfg.stageLedges) return;
    let turn = (st.layoutSeed & 1) === 1;
    for (const f of this.features) {
      if (f.kind !== 'ledge' || f.step) continue;
      const at = f.x / st.length;
      let recessed = at < 1 / 3;
      if (at >= 1 / 3 && at < 2 / 3) {
        recessed = turn;
        turn = !turn;
      }
      if (f.base || recessed) f.step = 'setback';
      else if (!f.look) f.step = 'raised';
    }
  }

  /** T-24d: lays straight stretches end to end from `x` and returns where they end. `elev` follows. */
  private slopes(x: number, segs: readonly Seg[], plaza = false): number {
    for (const [w, dy] of segs) {
      this.terrain.push(plaza ? { x, w, y0: this.elev, y1: this.elev + dy, plaza } : { x, w, y0: this.elev, y1: this.elev + dy });
      this.elev += dy;
      x += w;
    }
    return x;
  }

  /**
   * T-32c, looks only: about half the shop front steps laid since `n0` are dressed as planters — box, brick or bench (the tubs
   * are a pattern of their own). Chosen from the ledge's id, never the dice, and nothing but `look` is touched, so a layout is the
   * same with the switch on or off.
   */
  private dress(n0: number): void {
    if (this.course !== 'street' && this.course !== 'stacks' && this.course !== 'stage') return;
    for (let i = n0; i < this.features.length; i++) {
      const f = this.features[i];
      if (f.kind !== 'ledge' || f.step || f.look) continue;
      let shop = false;
      for (let j = n0; j < this.features.length; j++) {
        const g = this.features[j];
        if (g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w) shop = true;
      }
      if (!shop) continue;
      const pick = (Math.imul(f.id, 0x9e3779b1) >>> 16) % 6;
      if (pick < 3) f.look = PLANTER_STEPS[pick];
    }
  }

  /**
   * T-27c: the second set's pick-ups. The third star is now "all of them", so on top of the first set's rules (the same spots,
   * the extra life on the hardest, the rest spread along the stage):
   *  - a stage gets exactly the number it asks for, as long as it has the spots: a stretch with none borrows from the rest;
   *  - they stand at least PICKUP_APART apart and never two on one pattern, so going for one never costs another;
   *  - the kinds of spot are mixed: each further one of a kind counts for less when the next is chosen.
   * That every skater can collect all of them in one run is not argued here: the collecting bot does it (`collectorInput`,
   * checked by the tests, `npm run sim` and the review).
   */
  private layPickups2(st: StageDef, seed: number): void {
    const want = st.pickups ?? 6;
    if (want <= 0) return;
    type Spot = { x: number; y: number; hard: number; on: PickupSpot; piece: number };
    const spots: Spot[] = [],
      fs = this.features,
      pieces = this.pieces;
    const pieceOf = (x: number): number => {
      let k = -1;
      for (let i = 0; i < pieces.length; i++) if (pieces[i].x <= x + 1) k = i;
      return k;
    };
    const spot = (x: number, y: number, hard: number, on: PickupSpot, of: number) => spots.push({ x, y, hard, on, piece: pieceOf(of) });
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i],
        base = f.base ?? 0;
      if (f.kind === 'kicker') spot(f.x + f.w + 85, base + PICKUP_OVER_KICKER, 1, 'kicker', f.x);
      if (f.kind !== 'rail') continue;
      if (f.h2 !== undefined && f.skin === 'fireescape')
        spot(f.x + f.w * 0.5, railY(f, f.x + f.w * 0.5) + PICKUP_OVER_RAIL, 4, 'stair', f.x);
      else if (f.h2 === undefined && f.h >= 58)
        spot(
          f.x + f.w * 0.65,
          base + f.h + PICKUP_OVER_RAIL,
          f.h >= 200 ? 5 : f.h >= 100 ? 3 : 2,
          f.h >= 200 ? 'floor3' : f.h >= 100 ? 'floor2' : 'deck',
          f.x,
        );
      if (f.h2 === undefined && f.h < 40)
        for (let j = i + 1; j < fs.length && fs[j].x < f.x + f.w + 140; j++) {
          const g = fs[j],
            gap = g.x - (f.x + f.w);
          if (isGrindable(g) && g.h2 === undefined && g.h < 40 && (g.base ?? 0) === base && gap >= 60)
            spot(f.x + f.w + gap * 0.6, base + Math.max(f.h, g.h) + PICKUP_OVER_GAP, 2.5, 'gap', f.x);
        }
    }
    const free = (p: Spot) => {
      for (const f of fs) {
        if (p.x < f.x - 20 || p.x > f.x + f.w + 20) continue;
        if (f.kind === 'rail') {
          const d = p.y - railY(f, p.x);
          if (Math.abs(d) < 24) return false;
        } else if (p.y < topY(f) + 30) return false;
      }
      return p.x > 1200 && p.x < st.length - 300 && p.y > this.baseY(p.x) + 30;
    };
    const ok = spots.filter(free).sort((a, b) => a.x - b.x),
      rng = new Rng((seed ^ 0x51c4d) >>> 0),
      taken: Spot[] = [],
      out: { s: Spot; kind: PickupKind }[] = [];
    const clear = (p: Spot) => taken.every(q => Math.abs(q.x - p.x) >= PICKUP_APART && q.piece !== p.piece);
    const same = (p: Spot) => taken.filter(q => q.on === p.on).length;
    let life: Spot | null = null;
    for (const p of ok) if (!life || p.hard >= life.hard) life = p;
    if (life) {
      taken.push(life);
      out.push({ s: life, kind: 'life' });
    }
    let turn = rng.next() < 0.5 ? 0 : 1;
    const n = want - 1,
      from = 1200,
      span = (st.length - 300 - from) / Math.max(1, n);
    const best = (a: number, b: number): Spot | null => {
      let pick: Spot | null = null,
        top = -Infinity;
      for (const p of ok) {
        if (p.x < a || p.x >= b || !clear(p)) continue;
        const score = p.hard - 0.9 * same(p) + rng.next() * 0.9;
        if (score > top) {
          pick = p;
          top = score;
        }
      }
      return pick;
    };
    const take = (p: Spot) => {
      taken.push(p);
      out.push({ s: p, kind: turn++ % 2 ? 'air' : 'balance' });
    };
    for (let k = 0; k < n; k++) {
      const p = best(from + k * span, from + (k + 1) * span);
      if (p) take(p);
    }
    while (out.length < want) {
      const p = best(-Infinity, Infinity);
      if (!p) break;
      take(p);
    }
    out.sort((a, b) => a.s.x - b.s.x);
    this.pickups = out.map((o, i) => ({ id: i + 1, kind: o.kind, x: Math.round(o.s.x), y: Math.round(o.s.y), taken: false, on: o.s.on }));
  }

  /**
   * T-41: a stair from the ground's height here down to the street, starting at `x`, with or without a handrail. Returns
   * where it ends. The street past it is kept clear (T-37's rule, and its switch) of anything with a face to hit for as far
   * as anyone can come down: a full jump from the top step, a jump off the top of the handrail, or one off its foot — each
   * at top speed, plus `dropClear` seconds to see the street. `clearLanding` then moves whatever is laid next out of it.
   */
  stair(x: number, rail: boolean): number {
    const top = this.elev,
      end = x + STAIR_RUN,
      v = (this.cfg.baseSpeed + this.cfg.maxSpeedBonus) * 1.1,
      up = (this.cfg.jumpV * this.cfg.jumpV) / (2 * this.cfg.gravity);
    // seconds from a jump at height `h` over the street to the street, and that long again to react
    const reach = (from: number, h: number): number =>
      from + v * (this.cfg.jumpV / this.cfg.gravity + Math.sqrt((2 * (h + up)) / this.cfg.gravity) + this.cfg.dropClear);
    if (rail) this.add('rail', x - STAIR_LEAD, STAIR_LEAD, STAIR_RAIL_H);
    this.terrain.push({ x, w: STAIR_RUN, y0: top, y1: 0, stair: STAIR_STEPS, plaza: true });
    this.elev = 0;
    let clear = reach(x + STAIR_RUN / STAIR_STEPS, top);
    if (rail) {
      // the rail down is measured from the street, like the stair it runs beside: it starts where the lead-in ends
      this.add('rail', x, STAIR_RUN, top + STAIR_RAIL_H, STAIR_RAIL_H).join = true;
      clear = Math.max(clear, reach(x, top + STAIR_RAIL_H), reach(end, STAIR_RAIL_H));
    }
    if (this.cfg.dropClear > 0) this.clearTo = Math.max(this.clearTo, clear);
    return end;
  }
  /** T-41: the next plaza of the PLAZA course — ramp, plaza, stair and the street after it — in the fixed order (`PLAZA_ORDER`). */
  private layPlaza(): void {
    const d = PLAZA_ORDER[this.plazasLaid % PLAZA_ORDER.length],
      from = PLAZA_START + this.plazasLaid++ * PLAZA_SPAN;
    const lay = (things: readonly PlazaThing[], x0: number): void => {
      for (const [kind, x, w, h] of things) {
        const n0 = this.features.length;
        this.add(kind, x0 + x, w, h);
        this.clearLanding(n0);
      }
    };
    const x0 = this.slopes(from + PLAZA_RAMP_AT, d.up, true);
    lay(d.on, x0);
    lay(d.after, this.stair(x0 + d.len, d.rail));
    this.genX = from + PLAZA_SPAN;
    this.features.sort((a, b) => a.x - b.x);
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
    if (this.cfg.dropClear <= 0) return 0;
    const fresh = this.features.slice(n0);
    let first = Infinity;
    for (const f of fresh) if ((isObstacle(f) || (f.kind === 'ledge' && f.step !== 'setback')) && f.x < first) first = f.x;
    const move = first < this.clearTo ? Math.ceil(this.clearTo - first) : 0;
    if (move) {
      const blocks = new Set<NonNullable<Feature['block']>>();
      for (const f of fresh) {
        f.x += move;
        if (f.block) blocks.add(f.block);
      }
      for (const b of blocks) b.x += move;
    }
    // where this pattern's own high rails let you down
    const v = (this.cfg.baseSpeed + this.cfg.maxSpeedBonus) * 1.1;
    for (const f of fresh) {
      const h = f.h2 ?? f.h;
      if (f.kind !== 'rail' || h < DROP_FROM) continue;
      const air =
        this.cfg.jumpV / this.cfg.gravity +
        Math.sqrt((2 * (h + (this.cfg.jumpV * this.cfg.jumpV) / (2 * this.cfg.gravity))) / this.cfg.gravity);
      this.clearTo = Math.max(this.clearTo, f.x + f.w + v * (air + this.cfg.dropClear * (h >= DROP_HIGH ? this.cfg.dropHigh : 1)));
    }
    return move;
  }

  add(kind: FeatureKind, x: number, w: number, h: number, h2?: number, skin?: RailSkin): Feature {
    const f: Feature = { id: this.nextId++, kind, x, w, h, h2 };
    if (skin) f.skin = skin;
    if (this.elev) f.base = this.elev; // laid on raised ground
    this.features.push(f);
    return f;
  }

  /** Generate features up to world x and drop ones far behind `behindX`. */
  ensure(x: number, behindX = -Infinity): void {
    if (this.stage) return;
    while (this.course !== 'tutorial' && this.genX < x) {
      if (this.longRailAt && this.genX >= this.longRailAt) {
        this.add('rail', this.genX, LONG_RAIL, 24);
        this.genX += LONG_RAIL + 320;
        this.longRailAt = 0;
        continue;
      }
      // T-24: the slopes test course is the street course with the ground going up to a raised stretch and back down.
      // Patterns sit on the flats, on whichever level the ground is at; a slope has clear street either side.
      if (this.course === 'slopes' && this.sinceSlope >= 2 && this.rng.next() < 0.55) {
        const sx = Math.ceil(this.genX / SLOPE_RUN) * SLOPE_RUN,
          to = this.elev ? 0 : SLOPE_RISE;
        this.terrain.push({ x: sx, w: SLOPE_RUN, y0: this.elev, y1: to });
        this.elev = to;
        this.sinceSlope = 0;
        this.genX = sx + SLOPE_RUN + (to ? 110 : 220); // more room at the bottom of a drop: you arrive faster
        continue;
      }
      if (this.course === 'plaza') {
        this.layPlaza();
        continue;
      }
      if (this.course === 'steps') {
        const n0 = this.features.length,
          len = STEPS_ORDER[this.stepsLaid++ % STEPS_ORDER.length](this, this.genX, 0);
        this.genX += this.clearLanding(n0) + len + this.rng.range(230, 330);
        this.features.sort((a, b) => a.x - b.x);
        continue;
      }
      this.sinceSlope++;
      const d = Math.min(this.course === 'slopes' ? 0.3 : 1, this.genX / 15000);
      // T-29: apartment blocks join the street and stacks pools (behind a switch, so earlier recordings keep their layouts)
      const blocks = this.course === 'street' || this.course === 'stacks' ? T29 : NONE;
      const pool = (this.course === 'stacks' ? STACK_PATTERNS : PATTERNS).concat(blocks).filter(p => p.minD <= d);
      let r = this.rng.next() * pool.reduce((s, p) => s + p.weight, 0);
      let p = pool[0];
      for (const c of pool) {
        r -= c.weight;
        if (r <= 0) {
          p = c;
          break;
        }
      }
      const n0 = this.features.length,
        len = p.make(this, this.genX, d);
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
    const end = f.x + f.w,
      y = railY(f, end);
    for (const g of this.features)
      if (g !== f && g.join && g.kind === 'rail' && g.x - 0.5 <= end && end < g.x + g.w && Math.abs(railY(g, end) - y) < 0.5) return g;
    return null;
  }
  skin(...from: (RailSkin | undefined)[]): RailSkin | undefined {
    return from[this.nextId % from.length];
  }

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
      if (x < s.x + s.w)
        return s.stair
          ? s.y0 + ((s.y1 - s.y0) * Math.floor(((x - s.x) * s.stair) / s.w)) / s.stair // T-41: level treads, the first at the top's height
          : s.y0 + ((s.y1 - s.y0) * (x - s.x)) / s.w;
      y = s.y1;
    }
    return y;
  }
  /** T-24: how steeply the ground climbs at x (rise over run; negative = downhill, 0 on the flat). */
  slopeAt(x: number): number {
    for (const s of this.terrain) {
      if (x < s.x) break;
      if (x < s.x + s.w) return s.stair ? 0 : (s.y1 - s.y0) / s.w; // T-41: a stair's treads are level
    }
    return 0;
  }
  /** T-41: is x on a stair, past its top tread (which is still the plaza's own height: the place a jump leaves from)? */
  onStair(x: number): boolean {
    for (const s of this.terrain) {
      if (x < s.x) break;
      if (s.stair && x < s.x + s.w) return x - s.x >= s.w / s.stair;
    }
    return false;
  }
  /** T-41: the stair `f` is the handrail of — the rail that runs down beside it, from its top to its foot — if it is one. */
  stairOf(f: Feature): Slope | undefined {
    if (f.kind !== 'rail' || f.h2 === undefined) return undefined;
    for (const s of this.terrain) if (s.stair && s.x === f.x && s.w === f.w) return s;
    return undefined;
  }
  /** T-41: the first stair that is not yet behind x (for the bots, and the review). */
  stairAhead(x: number): Slope | null {
    for (const s of this.terrain) if (s.stair && s.x + s.w > x) return s;
    return null;
  }
  /** Rideable ground height at x (kicker ramps rise above the ground they stand on). */
  groundY(x: number): number {
    const k = this.kickerAt(x),
      base = this.terrain.length || this.elevBehind ? this.baseY(x) : 0;
    return k ? base + (k.h * (x - k.x)) / k.w : base;
  }
}
