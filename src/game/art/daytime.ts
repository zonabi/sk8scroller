import { Rng } from '../../core/rng';
import { Pix, bayer, mix } from './pixel';

/**
 * Time of day (T-40, his call 2026-12-18: "let's incorporate the time of day into the existing cities and all new ones").
 * A city is painted once, at dusk; its day and its night are that art re-lit, under a sky painted for the hour:
 *  - the sky is its own picture per time (`timeSky`): a gradient, and stars, a moon, a sun or clouds;
 *  - everything else the city paints (skylines, the block behind, the wall with its pieces, the street, every rail, ledge,
 *    shop and block) goes through one colour grade (`grader`), so the whole street changes hour together.
 * Lit windows and lamps are the one thing a grade cannot leave alone: by night they are kept bright, by day they turn to glass.
 * Pure painting, like the rest of art/: no Phaser, no DOM. Looks only; the rules never know the hour.
 */
export type DayTime = 'day' | 'dusk' | 'night';
export const DAY_TIMES: readonly DayTime[] = ['day', 'dusk', 'night'];

export interface Grade {
  /** How much of a colour's own hue is taken out first (0–1): dusk's cast has to go before daylight can come in. */
  desat: number;
  /** Then each channel is multiplied and lifted. */
  gain: [number, number, number];
  lift: [number, number, number];
  /**
   * Warm bright pixels in the backdrop (lit windows): 'keep' them as they are, or turn them to 'glass' (a window by day).
   * On the street's own layers they are always kept: there they are lane paint, signs and spray, not lamps.
   */
  lights: 'keep' | 'glass';
}
export interface SkyAt {
  stops: [number, number][];
  stars?: number;
  /** [x as a share of the width, y as a share of the height, radius, colour] */
  sun?: [number, number, number, number];
  moon?: [number, number, number];
  clouds?: number;
  /** The colour at the foot of the sky (what shows under it on a tall screen) and the title card's three sky colours. */
  horizon: number;
  card: [number, number, number];
}

const GLASS = 0xa8cce8;
/** A colour as painted at dusk → the same thing at another hour. -1 (see-through) stays -1. */
export function grader(g: Grade, lights: Grade['lights'] = g.lights): (c: number) => number {
  const memo = new Map<number, number>();
  return c => {
    if (c < 0) return c;
    let out = memo.get(c);
    if (out !== undefined) return out;
    const r = (c >> 16) & 255,
      gr = (c >> 8) & 255,
      b = c & 255;
    if (r > 196 && gr > 128 && b < 190 && r - b > 56) out = lights === 'glass' ? GLASS : c;
    else {
      const l = 0.3 * r + 0.59 * gr + 0.11 * b,
        ch = (v: number, i: number) => Math.max(0, Math.min(250, Math.round((v + (l - v) * g.desat) * g.gain[i] + g.lift[i])));
      out = (ch(r, 0) << 16) | (ch(gr, 1) << 8) | ch(b, 2);
    }
    memo.set(c, out);
    return out;
  };
}
/** Re-light a picture in place and hand it back. */
export function gradePix(p: Pix, f: (c: number) => number): Pix {
  const d = p.d;
  for (let i = 0; i < d.length; i++) if (d[i] >= 0) d[i] = f(d[i]);
  return p;
}

/** The sky for an hour: banded and dithered like the cities' own, `below` rows of its last colour under it. */
export function timeSky(s: SkyAt, w: number, h: number, below = 0, seed = 7): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(seed),
    at = (t: number): number => {
      for (let i = 1; i < s.stops.length; i++)
        if (t <= s.stops[i][0]) return mix(s.stops[i - 1][1], s.stops[i][1], (t - s.stops[i - 1][0]) / (s.stops[i][0] - s.stops[i - 1][0]));
      return s.stops[s.stops.length - 1][1];
    },
    BANDS = 20;
  p.each((x, y) => {
    const f = Math.min(1, y / h) * BANDS,
      b = Math.floor(f);
    return at((b + (f - b > bayer(x, y) ? 1 : 0)) / BANDS);
  });
  for (let i = 0; i < (s.stars ?? 0); i++) {
    const x = r.int(0, w),
      y = r.int(0, h * 0.55),
      k = r.next();
    p.set(x, y, k < 0.18 ? 0xffffff : k < 0.6 ? 0xb8b0e8 : 0x6a62a8);
    if (k < 0.05) {
      p.set(x + 1, y, 0x8a84c8);
      p.set(x, y + 1, 0x8a84c8);
    }
  }
  if (s.moon) {
    const [mx, my, mr] = [Math.round(s.moon[0] * w), Math.round(s.moon[1] * h), s.moon[2]];
    for (let y = -mr; y <= mr; y++)
      for (let x = -mr; x <= mr; x++) {
        const d = x * x + y * y;
        // a waxing moon: a disc with a bite out of its left side
        if (d <= mr * mr && (x + mr * 0.45) * (x + mr * 0.45) + (y + mr * 0.1) * (y + mr * 0.1) > mr * mr * 0.82)
          p.set(mx + x, my + y, d > (mr - 1.5) * (mr - 1.5) ? 0xd8d4c0 : 0xf6f2dc);
      }
  }
  if (s.sun) {
    const [sx, sy, sr, col] = [Math.round(s.sun[0] * w), Math.round(s.sun[1] * h), s.sun[2], s.sun[3]];
    for (let y = -sr - 6; y <= sr + 6; y++)
      for (let x = -sr - 6; x <= sr + 6; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d <= sr) p.set(sx + x, sy + y, col);
        else if (d <= sr + 6 && bayer(sx + x, sy + y) < 1 - (d - sr) / 6) p.set(sx + x, sy + y, mix(p.get(sx + x, sy + y), col, 0.45));
      }
  }
  for (let i = 0; i < (s.clouds ?? 0); i++) {
    const cx = r.int(0, w),
      cy = r.int(h * 0.08, h * 0.5),
      n = r.int(3, 5);
    for (let k = 0; k < n; k++) {
      const ox = cx + k * r.int(9, 15),
        rx = r.int(11, 20),
        ry = r.int(4, 7);
      for (let y = -ry; y <= ry; y++)
        for (let x = -rx; x <= rx; x++)
          if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) {
            const px = (((ox + x) % w) + w) % w,
              py = cy + y;
            p.set(px, py, y > ry * 0.35 ? mix(p.get(px, py), 0xffffff, 0.55) : 0xffffff);
          }
    }
  }
  return p;
}
