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
import type { StreetPal } from './world';

const K = 4 / 3; // world units → art pixels (kept in sync with view.ts)
/** Rows of a street tile (`street()` in world.ts): the wall's line, twelve of paving, two of kerb lip, five of kerb face, ink — then road. */
const PAVING = 13,
  LIP = 15;

/**
 * How many art px the ground is lifted at each column of a stair `w` art px wide that goes from height y0 down to y1 (world px)
 * in `steps` steps. Level treads, the first at y0's height: the same steps `Level.baseY` gives the rules, so the picture, the
 * wall standing on it and where the skater is put cannot disagree. (A stair's treads and risers are whole art px: 16 × 8.)
 */
export const stairLift =
  (w: number, y0: number, y1: number, steps: number) =>
  (x: number): number =>
    Math.round(K * (y0 + ((y1 - y0) * Math.min(steps - 1, Math.max(0, Math.floor((x * steps) / w)))) / steps));

/** Rows of a plaza's deck: the paving and the two rows of its coping (`plazaDeck`). Under them is the platform's face. */
const DECK = LIP;
/**
 * T-41c: the face of a plaza's platform at art column `ax` (along the street, so the stone runs on from one piece to the
 * next), `fy` rows under the coping, where the face is `L` rows tall there. Stone in level courses — counted up from the
 * road, so they stay level along a ramp — with the city's tiled band under the coping where there is one (`StreetPal.band`)
 * and the face is tall enough to carry it. Everything repeats every 256 px, like the street tile.
 */
function face(ax: number, fy: number, L: number, c: StreetPal, banded: boolean): number {
  const stone = mix(c.slab, c.face, 0.4),
    joint = mix(c.face, INK, 0.25);
  if (fy === 0) return mix(c.face, INK, 0.45); // the coping's shadow
  if (banded && c.band && L >= 14 && fy <= 6) {
    if (fy === 6) return joint;
    const t = ax >> 2;
    return (ax & 3) === 0 ? mix(c.line, INK, 0.25) : c.band[(t * 7 + ((t * t) >> 3)) % c.band.length];
  }
  const g = L - 1 - fy, // rows above the kerb
    course = Math.floor(g / 10),
    bx = (ax + (course & 1) * 16) & 31;
  if (g % 10 === 9 || bx === 0) return joint;
  if (g % 10 === 8) return mix(stone, c.line, 0.35); // each block's top edge catches the light
  return (ax * 13 + g * 7) % 23 === 0 ? mix(stone, c.face, 0.5) : stone;
}
/**
 * T-41c (his word, 2026-12-18: "I don't really see full plazas like the mockups"): a stretch of plaza ground as the mock-up
 * has it — a stone platform standing over a road that stays level. `deck` is the plaza's own tile (`plazaDeck`), `src` the
 * city's street tile with road enough under it, `lift` how many art px the platform stands above the street at each column
 * (a ramp's `slopeLift`, a stair's `stairLift`, or one height all along for the deck itself), `hi` the most it is. At each
 * column: the deck's paving and coping at the platform's height, its face down to the street's line, and from there the
 * street's own kerb and road, exactly where they are on a level street — so the road, the kerb and the lane markings run
 * straight through under a plaza. `steps`: it is a stair — each step's first column is its riser, in shadow, and the last of
 * each tread its nosing. Row 0 is the deck's top where the platform is highest.
 */
export function plazaGround(
  deck: Pix,
  src: Pix,
  w: number,
  lift: (x: number) => number,
  hi: number,
  phase: number,
  c: StreetPal,
  steps = false,
): Pix {
  const p = new Pix(w, src.h),
    riser = mix(c.slab, c.joint, 0.75);
  for (let x = 0; x < w; x++) {
    const L = lift(x),
      top = hi - L,
      ax = (((phase + x) % src.w) + src.w) % src.w,
      edge = steps && x > 0 && lift(x - 1) !== L,
      nose = steps && x + 1 < w && lift(x + 1) !== L;
    for (let y = top; y < src.h; y++) {
      const r = y - top;
      let col: number;
      if (r < DECK) col = r > 0 && r < PAVING && edge ? riser : r > 0 && r < PAVING && nose ? c.lip : deck.get(ax, r);
      else if (r < DECK + L) col = edge && r < DECK + 9 ? mix(face(ax, r - DECK, L, c, false), INK, 0.3) : face(ax, r - DECK, L, c, !steps);
      else col = src.get(ax, r - L);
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
