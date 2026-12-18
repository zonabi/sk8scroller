/**
 * T-41: the art of a plaza and its stair, in any city's street paints. Pure painters, like the rest of `art/`: the game
 * (`textures.ts`) decides where they go.
 *
 * A plaza in the rules is raised ground (`Level.terrain`), so in the picture it is the street's own pavement lifted, with
 * a paving of its own so that it reads as a square and not as a hill top. A stair is the pavement going down in steps while
 * the road beside it slopes — the concept he approved on 2026-12-04 ("the new road stairs look right",
 * `docs/concept/terrain-stairs.png`): eight small steps with a concrete front, lane markings running down the slope.
 */
import { INK, Pix, mix } from './pixel';
import { slopeLift, type StreetPal } from './world';

const K = 4 / 3; // world units → art pixels (kept in sync with view.ts)
/** Rows of a street tile (`street()` in world.ts): the wall's line, twelve of paving, two of kerb lip, five of kerb face, ink — then road. */
const PAVING = 13,
  LIP = 15,
  ROAD = 21;

/**
 * How many art px the ground is lifted at each column of a stair `w` art px wide that goes from height y0 down to y1 (world px)
 * in `steps` steps. Level treads, the first at y0's height: the same steps `Level.baseY` gives the rules, so the picture, the
 * wall standing on it and where the skater is put cannot disagree. (A stair's treads and risers are whole art px: 16 × 8.)
 */
export const stairLift =
  (w: number, y0: number, y1: number, steps: number) =>
  (x: number): number =>
    Math.round(K * (y0 + ((y1 - y0) * Math.min(steps - 1, Math.max(0, Math.floor((x * steps) / w)))) / steps));

/**
 * A stair's stretch of street. `src` is the city's street tile with road enough under it (`streetRaised`), `phase` where along
 * that tile the stair starts, so the paving joints and the lane markings carry on from the plaza before it. The pavement comes
 * down a step at a time; the road comes down beside it on the slope (sheared like any hill's, `slopeLift`); and between the two
 * the kerb's face is the stair's concrete front, taller under the higher steps. Each step's first column is in shadow — the
 * riser above it — and the face is scored there, so the set reads as steps and not as a ramp with a pattern on it.
 * Row 0 is the pavement's top at the stair's top.
 */
export function streetOnStair(src: Pix, w: number, y0: number, y1: number, steps: number, phase: number, c: StreetPal): Pix {
  const p = new Pix(w, src.h),
    step = stairLift(w, y0, y1, steps),
    road = slopeLift(w, y0, y1),
    hi = Math.round(K * Math.max(y0, y1)),
    faceDk = mix(c.face, INK, 0.4),
    riser = mix(c.slab, c.joint, 0.75);
  for (let x = 0; x < w; x++) {
    const top = hi - step(x),
      rt = hi - road(x) + ROAD, // where the road's first row is on the slope
      sx = (((phase + x) % src.w) + src.w) % src.w,
      edge = x > 0 && step(x - 1) !== step(x), // the first column of a step below the top one
      nose = x + 1 < w && step(x + 1) !== step(x); // the last column of a tread: its nosing catches the light
    for (let y = top; y < src.h; y++) {
      const r = y - top;
      let col: number;
      if (r < PAVING) col = r === 0 ? src.get(sx, 0) : edge ? riser : nose ? c.lip : src.get(sx, r);
      else if (r < LIP) col = c.lip;
      else if (y < rt - 1) col = edge ? faceDk : c.face;
      else if (y === rt - 1) col = INK;
      else col = src.get(sx, y - rt + ROAD);
      p.set(x, y, col);
    }
  }
  return p;
}

/**
 * The plaza's deck: the street tile with the pavement repaved in square flags of two tones, a joint round each, and the kerb's
 * lip brightened into a coping — the same paints as the city's street (`c`), so a plaza belongs to its city without a
 * painter of its own. Everything under the kerb is the tile's own road. The flags are 16 art px, which divides the tile (256).
 */
export function plazaDeck(src: Pix, c: StreetPal): Pix {
  const p = new Pix(src.w, src.h),
    FLAG = 16,
    pale = mix(c.slab, c.line, 0.4),
    dark = mix(c.slab, c.joint, 0.3);
  p.each((x, y) => {
    if (y === 0 || y >= LIP) return src.get(x, y);
    if (y >= PAVING) return y === PAVING ? c.line : c.lip;
    if (x % FLAG === 0 || y === 6) return c.joint;
    const flag = (Math.floor(x / FLAG) + (y < 6 ? 0 : 1)) & 1,
      speck = src.get(x, y) === c.speck;
    return speck ? c.speck : flag ? pale : dark;
  });
  return p;
}

/**
 * Stands a rail's sprite on a stair. The rail art (`featureSpriteIn`) draws a sloped rail with posts down to its foot line,
 * which for a handrail is the street at the bottom of the steps; here every post is cut off at the tread it stands on and
 * given its foot plate there. `ox` is the sprite's own left margin (the rail starts at column `ox`), `oy` its rows down to
 * the foot line, `lift` the stair's (`stairLift`). The bar is never touched: it runs a rail's height above the steps.
 */
export function standOnStair(pix: Pix, ox: number, oy: number, lift: (x: number) => number): Pix {
  const p = new Pix(pix.w, pix.h),
    foot = oy - 1,
    w = pix.w - 2 * ox;
  const at = (x: number): number => foot - lift(Math.min(w - 1, Math.max(0, x - ox)));
  for (let x = 0; x < pix.w; x++) for (let y = 0; y <= Math.min(pix.h - 1, at(x)); y++) p.set(x, y, pix.get(x, y));
  // foot plates: a post is a run of painted columns just above the sprite's own plates (its last two rows of paint)
  for (let x = 1; x < pix.w; x++) {
    if (pix.get(x, foot - 3) === -1 || pix.get(x - 1, foot - 3) !== -1) continue;
    let n = 1;
    while (pix.get(x + n, foot - 3) !== -1) n++;
    const y = at(x + (n >> 1)),
      plate = pix.get(x + (n >> 1), foot);
    if (y >= foot || plate === -1) continue; // already standing on the street
    for (let i = -1; i <= n; i++)
      if (at(x + i) === y) {
        p.set(x + i, y - 1, plate);
        p.set(x + i, y, plate);
      }
  }
  return p;
}
