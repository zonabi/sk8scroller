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
}
/** T-32c: the four planter looks from his mock-up (`docs/concept/ledge-planters.png`): A concrete box · B brick with a stone cap · C a tub (laid as a row of short ledges) · D raised bed with a bench. */
export type LedgeLook = 'planter-box' | 'planter-brick' | 'planter-tub' | 'planter-bench';
/** T-26: something to collect. Floats at height `y` above the street at world `x`; `taken` once the skater has touched it. Stages only. */
export type PickupKind = 'balance' | 'air' | 'life';
export interface Pickup { id: number; kind: PickupKind; x: number; y: number; taken: boolean }
export type LedgeStep = 'raised' | 'setback';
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
const apartment = (lv: Level, x: number, tall: boolean | 'tower'): number => {
  lv.add('ledge', x, 150, 16);
  lv.add('rail', x + 100, 240, AWNING_H, undefined, 'awning');
  if (tall) return 340 + ALLEY + (tall === 'tower' ? tower : zigzag)(lv, x + 340 + ALLEY) + 70;
  lv.add('rail', x + 340 + ALLEY, 250, FLOOR2_H, undefined, 'fireescape');
  return 590 + ALLEY + 70;
};
/** T-29: a walk-up with no shop — a handrail by the steps, a rail on the wall above it, then the two balconies. */
const walkUp = (lv: Level, x: number): number => {
  lv.add('rail', x, 200, 40);
  lv.add('rail', x + 150, 200, 72, undefined, 'fence');   // T-29d: the second floor is too far up from a handrail now; this is the step between
  return 350 + ALLEY + zigzag(lv, x + 350 + ALLEY) + 70;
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
    if (this.stage) this.layOutStage(this.stage);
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
