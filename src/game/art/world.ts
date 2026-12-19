import { Rng } from '../../core/rng';
import type { Feature, PickupKind } from '../../core/level';
import { INK, Pix, bayer, mix, ramp, type Ramp } from './pixel';

/** Environment + obstacle pixel art. Pure (no DOM) so it can be previewed from Node. */

/** The bright bar of anything you can grind, top row to bottom: the same four rows in every city. */
export const STEEL: [number, number, number, number] = [0xf4f7ff, 0xb8c2d8, 0x8a94ae, 0x565f7a];

/** `below` (T-25b): extra rows under the horizon, all in the horizon's own colour, for when the camera has climbed and the street has dropped away. */
export function sky(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(3);
  const stops: [number, number][] = [
    [0, 0x120a26],
    [0.2, 0x26134c],
    [0.42, 0x54206e],
    [0.62, 0xa82c6c],
    [0.8, 0xee5a3c],
    [0.93, 0xffa64a],
    [1, 0xffd98a],
  ];
  const at = (t: number) => {
    for (let i = 1; i < stops.length; i++)
      if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  };
  const BANDS = 18;
  p.each((x, y) => {
    const f = Math.min(1, y / h) * BANDS,
      b = Math.floor(f);
    return at((b + (f - b > bayer(x, y) ? 1 : 0)) / BANDS);
  });
  for (let i = 0; i < 90; i++) {
    const y = r.int(0, h * 0.4);
    p.set(r.int(0, w), y, r.next() < 0.2 ? 0xffffff : 0x9a8ad0);
  }
  // low sun with scanline cuts
  const sx = w * 0.72,
    sy = h * 0.8,
    R = 44;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      if (x * x + y * y > R * R) continue;
      if (y > 4 && (y - 4) % 9 < Math.min(5, 1 + (y - 4) / 9)) continue;
      p.set(sx + x, sy + y, y < -R * 0.3 ? 0xfff6c8 : y < R * 0.2 ? 0xffe27a : 0xffb347);
    }
  // clouds lit from below
  for (let i = 0; i < 6; i++) {
    const cx = r.int(20, w - 20),
      cy = r.int(h * 0.3, h * 0.66),
      n = r.int(4, 7),
      base = cy + 5;
    for (let j = 0; j < n; j++) {
      const bx = cx + (j - n / 2) * 13 + r.int(-3, 3),
        br = r.int(7, 13);
      for (let y = -br; y <= 0; y++)
        for (let x = -br; x <= br; x++)
          if (x * x + y * y * 1.6 <= br * br) {
            const yy = base + y;
            p.set(bx + x, yy, y > -3 ? 0xff8a6a : y > -6 && bayer(bx + x, yy) > 0.5 ? 0xd0508a : 0x8a2f7e);
          }
    }
  }
  return p;
}

/**
 * `below` (T-25b): every building carries on this many rows further down, so the skyline still reaches the street when the
 * camera has climbed. The top `h` rows are exactly what they were without it (the extra windows have their own dice).
 */
export function skyline(w: number, h: number, seed: number, near: boolean, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(seed),
    r2 = new Rng(seed + 1000);
  const tones = near ? [0x3a2a6e, 0x46317c, 0x30245c] : [0x2a1650, 0x321a5a];
  for (let x = 0; x < w;) {
    const bw = r.int(near ? 44 : 26, near ? 84 : 56),
      bh = r.int(h * 0.35, h * 0.95),
      col = r.pick(tones),
      top = h - bh;
    const right = Math.min(w, x + bw);
    p.rect(x, top, right - x, bh + below, col);
    p.rect(x, top, right - x, near ? 2 : 1, mix(col, 0xff9a8a, 0.35)); // sunlit parapet
    p.rect(right - (near ? 3 : 1), top, near ? 3 : 1, bh + below, mix(col, 0xff7b6b, 0.3)); // sunlit side
    p.rect(x, top, 1, bh + below, mix(col, INK, 0.35));
    const pw = near ? 8 : 5,
      ph = near ? 10 : 7,
      ww = near ? 4 : 2,
      wh = near ? 5 : 3;
    for (let wy = top + 6; wy < h + below - 4; wy += ph)
      for (let wx = x + 4; wx < right - ww - 4; wx += pw) {
        const lit = (wy < h - 4 ? r : r2).next() < (near ? 0.22 : 0.3);
        p.rect(wx, wy, ww, wh, lit ? (r.next() < 0.5 ? 0xffd98a : 0xff9a5a) : mix(col, INK, 0.3));
        if (lit && near) p.rect(wx, wy, ww, 1, 0xfff6c8);
      }
    const deco = r.next();
    if (deco < 0.25) {
      // water tower
      const tx = x + r.int(6, Math.max(7, bw - 16)),
        tc = mix(col, INK, 0.2);
      p.rect(tx, top - 12, 10, 8, tc);
      p.rect(tx + 1, top - 14, 8, 2, tc);
      p.rect(tx + 1, top - 4, 1, 4, tc);
      p.rect(tx + 8, top - 4, 1, 4, tc);
    } else if (deco < 0.45) {
      p.rect(x + r.int(4, bw - 4), top - r.int(8, 18), 1, 18, mix(col, INK, 0.2));
    } else if (deco < 0.6 && near) {
      // billboard
      const bx = x + 6,
        bc = r.pick([0xff3d6e, 0x00d9ff, 0x3dff8f, 0xffd23f]);
      p.rect(bx, top - 18, 30, 14, INK);
      p.rect(bx + 1, top - 17, 28, 12, bc);
      p.rect(bx + 4, top - 14, 14, 3, 0xffffff);
      p.rect(bx + 4, top - 9, 20, 2, mix(bc, INK, 0.4));
      p.rect(bx + 6, top - 4, 2, 4, INK);
      p.rect(bx + 22, top - 4, 2, 4, INK);
    }
    x = right + r.int(0, near ? 10 : 4);
  }
  return p;
}

/**
 * T-31: the block behind the street — the backs of low buildings standing shoulder to shoulder, between the wall and the
 * skylines. It is what you see down an alley, through a fence and over the wall when the camera climbs, where there used to
 * be only distant towers and sky. No gaps in it, on purpose: its whole job is to close the world off behind the street.
 * `roofs` is how many rows at the top the roof lines wander over; below that it is all building, down to the last row.
 */
export function backstreet(w: number, h: number, roofs: number, seed: number): Pix {
  const p = new Pix(w, h),
    r = new Rng(seed),
    haze = 0x241640;
  const tones = [0x4a3050, 0x3e2c52, 0x54343f, 0x3a3358, 0x47303a];
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(54, 118)),
      top = r.int(2, roofs),
      col = mix(r.pick(tones), haze, 0.42),
      dk = mix(col, INK, 0.35),
      lt = mix(col, 0xb07a8a, 0.22);
    p.rect(x, top, bw, h - top, col);
    for (let y = top + 5; y < h; y += 5)
      for (let i = 0; i < bw; i++)
        if ((i + (((y - top) / 5) % 2) * 5) % 10 === 0 || (y % 10 === 0 && bayer(x + i, y) < 0.3)) p.set(x + i, y, dk); // a hint of brick courses
    p.rect(x, top, bw, 2, lt);
    p.rect(x, top + 2, bw, 1, dk); // parapet catching the last light
    p.rect(x, top, 1, h - top, dk);
    p.rect(x + bw - 1, top, 1, h - top, mix(col, 0xff7b6b, 0.18));
    // back windows: small, mostly dark, a few lit
    for (let wy = top + 12; wy < h - 14; wy += 26)
      for (let wx = x + 8; wx + 9 < x + bw - 6; wx += 19) {
        const lit = r.next() < 0.16;
        p.rect(wx - 1, wy - 1, 11, 15, dk);
        p.rect(wx, wy, 9, 13, lit ? 0xd9a24e : 0x1a1430);
        if (lit) p.rect(wx, wy, 9, 4, 0xf0c878);
        else p.rect(wx + 1, wy + 1, 2, 5, 0x34306a);
        p.rect(wx + 4, wy, 1, 13, dk);
        p.rect(wx - 2, wy + 14, 13, 1, lt);
      }
    // something on the roof: a water tank, a stair bulkhead, vents, an aerial
    const k = r.int(0, 4),
      rx = x + r.int(8, Math.max(9, bw - 30));
    if (k === 0 && top > 26) {
      p.rect(rx + 2, top - 6, 2, 6, dk);
      p.rect(rx + 14, top - 6, 2, 6, dk);
      p.rect(rx, top - 22, 18, 16, mix(0x5a3a34, haze, 0.4));
      p.rect(rx, top - 22, 18, 2, lt);
      for (let i = 0; i < 18; i += 4) p.rect(rx + i, top - 20, 1, 14, dk);
      p.rect(rx - 1, top - 25, 20, 3, dk);
      p.rect(rx + 3, top - 28, 12, 3, dk);
    } else if (k === 1 && top > 18) {
      p.rect(rx, top - 14, 22, 14, mix(col, INK, 0.15));
      p.rect(rx, top - 14, 22, 2, lt);
      p.rect(rx + 13, top - 10, 6, 10, dk);
    } else if (k === 2 && top > 8) {
      for (const vx of [0, 10, 20]) {
        p.rect(rx + vx, top - 6, 5, 6, dk);
        p.rect(rx + vx - 1, top - 8, 7, 2, lt);
      }
    } else if (k === 3 && top > 24) {
      p.rect(rx + 6, top - 22, 1, 22, dk);
      p.rect(rx + 2, top - 20, 9, 1, dk);
      p.rect(rx + 4, top - 16, 5, 1, dk);
    }
    x += bw;
  }
  return p;
}

export type WallSeg = {
  x: number;
  w: number;
  kind: 'brick' | 'shutter' | 'fence' | 'concrete' | 'alley' | 'limestone' | 'mural' | 'stucco';
};
/** The wall right behind the pavement. Returns the segments so graffiti can be placed on solid ones. */
export function wall(w: number, h: number): { pix: Pix; segs: WallSeg[] } {
  const p = new Pix(w, h),
    r = new Rng(23),
    segs: WallSeg[] = [];
  // T-30: the wall is a row of separate buildings — every so often there is an alley between two of them, open to the city behind
  const kinds: WallSeg['kind'][] = ['brick', 'alley', 'shutter', 'brick', 'fence', 'concrete', 'alley', 'brick', 'shutter', 'concrete'];
  for (let x = 0, i = 0; x < w; i++) {
    const kind = kinds[i % kinds.length],
      sw = Math.min(w - x, kind === 'fence' ? 150 : kind === 'shutter' ? 130 : kind === 'alley' ? 76 : r.int(240, 330));
    segs.push({ x, w: sw, kind });
    if (kind === 'brick') {
      const br = [0x5a2f48, 0x6b3850, 0x7a4258, 0x643450];
      for (let y = 0; y < h; y++)
        for (let xx = 0; xx < sw; xx++) {
          const row = Math.floor(y / 7),
            bx = xx + (row % 2 ? 8 : 0),
            col = Math.floor(bx / 16);
          const mortar = y % 7 === 6 || bx % 16 === 15;
          const hsh = ((row * 73856093) ^ (col * 19349663) ^ i) >>> 0;
          p.set(x + xx, y, mortar ? 0x351c34 : y % 7 === 0 ? mix(br[hsh % 4], 0xffa0a0, 0.14) : br[hsh % 4]);
        }
    } else if (kind === 'concrete') {
      for (let y = 0; y < h; y++)
        for (let xx = 0; xx < sw; xx++)
          p.set(
            x + xx,
            y,
            xx % 80 === 0 ? 0x3c3c52 : r.next() < 0.06 ? 0x5a5a72 : y > h - 14 && bayer(xx, y) > (h - y) / 14 ? 0x44445a : 0x4e4e66,
          );
    } else if (kind === 'shutter') {
      for (let y = 0; y < h; y++)
        for (let xx = 0; xx < sw; xx++) {
          const frame = xx < 6 || xx >= sw - 6 || y < 8;
          p.set(
            x + xx,
            y,
            frame ? (xx === 5 || xx === sw - 6 || y === 7 ? 0x2a2a40 : 0x4a4460) : [0x6a7aa0, 0x566488, 0x465274, 0x3a4462][y % 4],
          );
        }
    } else if (kind === 'alley') {
      // nothing but what stands in it: the side of each neighbour running back into shadow, a dumpster, a wire of bulbs overhead
      for (let d = 0; d < 9; d++) {
        const c = mix(0x4a2a44, 0x150c22, d / 8);
        p.rect(x + d, 2 + d, 1, h - 2 - d, c);
        p.rect(x + sw - 1 - d, 2 + d, 1, h - 2 - d, c);
      }
      for (let y = h - 10; y < h; y++)
        for (let xx = 9; xx < sw - 9; xx++) if (bayer(xx, y) < (y - (h - 10)) / 12) p.set(x + xx, y, 0x1a1026); // the ground falling into shadow
      const dx = x + 16,
        dy = h - 26,
        bin = [0x1f4a44, 0x2c665c, 0x3f8a78];
      p.rect(dx, dy, 36, 26, INK);
      p.rect(dx + 1, dy + 5, 34, 20, bin[1]);
      p.rect(dx + 1, dy + 5, 34, 2, bin[2]);
      p.rect(dx + 1, dy + 19, 34, 6, bin[0]);
      p.rect(dx - 1, dy, 38, 5, INK);
      p.rect(dx, dy + 1, 36, 3, bin[0]);
      p.rect(dx, dy + 1, 36, 1, bin[2]); // lid
      for (const rx of [dx + 9, dx + 18, dx + 27]) p.rect(rx, dy + 8, 1, 10, bin[0]); // ribs
      for (let xx = 9; xx < sw - 9; xx++) {
        const sag = Math.round(5 * Math.sin((Math.PI * (xx - 9)) / (sw - 18)));
        p.set(x + xx, 16 + sag, 0x2a1830);
        if (xx % 11 === 3) {
          p.set(x + xx, 17 + sag, 0xffd98a);
          p.set(x + xx, 18 + sag, 0xff9a5a);
        }
      }
    } else {
      // chain-link: see-through
      for (let y = 6; y < h; y++)
        for (let xx = 0; xx < sw; xx++) if ((xx + y) % 8 === 0 || (xx - y + 800) % 8 === 0) p.set(x + xx, y, 0x8088a8);
      p.rect(x, 4, sw, 2, 0xb8c2d8);
      for (let px = 0; px < sw; px += 50) {
        p.rect(x + px, 2, 3, h - 2, 0xb8c2d8);
        p.rect(x + px + 2, 2, 1, h - 2, 0x6a7490);
      }
    }
    if (kind !== 'fence' && kind !== 'alley') {
      p.rect(x, 0, sw, 3, kind === 'shutter' ? 0x4a4460 : 0x8a6a80);
      p.rect(x, 3, sw, 1, 0x2a1830);
      p.rect(x, 0, 1, h, 0x2a1830);
    }
    x += sw;
  }
  return { pix: p, segs };
}

/** The colours of a street tile: pavement, kerb, road, lane paint. One per city (T-18). */
export interface StreetPal {
  line: number;
  slab: number;
  joint: number;
  speck: number;
  lip: number;
  face: number;
  road: number;
  roadLt: number;
  roadDk: number;
  lane: number;
  laneDk: number;
  /** How wide a paving slab is, art px (absent: 40). Under 40 the pavement is small tiles, with a joint along its middle too (Barcelona). */
  tile?: number;
  /** T-41c: the colours of the tiled band along the top of a plaza's face (absent: plain stone). Keep them under the lamp line (art/daytime.ts). */
  band?: number[];
}
export const NYC_STREET: StreetPal = {
  line: 0xd8d8e8,
  slab: 0x9c9cb0,
  joint: 0x6e6e84,
  speck: 0x8a8aa0,
  lip: 0xc0c0d2,
  face: 0x62627a,
  road: 0x363650,
  roadLt: 0x45455e,
  roadDk: 0x2a2a3e,
  lane: 0xe8c84a,
  laneDk: 0xa88a2a,
};

export function street(w: number, h: number, c: StreetPal = NYC_STREET): Pix {
  const p = new Pix(w, h),
    r = new Rng(5);
  p.each((x, y) => {
    if (y === 0) return c.line;
    if (y < 13) return x % (c.tile ?? 40) === 0 || (c.tile && y === 6) ? c.joint : r.next() < 0.05 ? c.speck : c.slab; // pavement slabs
    if (y < 15) return c.lip; // curb lip
    if (y < 20) return c.face; // curb face
    if (y === 20) return INK;
    const n = r.next();
    return n < 0.07 ? c.roadLt : n < 0.12 ? c.roadDk : c.road; // asphalt
  });
  for (let x = 6; x < w; x += 64) {
    p.rect(x, 38, 36, 3, c.lane);
    p.rect(x, 41, 36, 1, c.laneDk);
  }
  return p;
}

/** T-24: the street tile with `rise` more rows of road under it — the street as it looks where the ground is raised by that much. */
export function streetRaised(w: number, h: number, rise: number, c: StreetPal = NYC_STREET): Pix {
  const p = new Pix(w, h + rise),
    s = street(w, h, c),
    r = new Rng(9);
  p.each((x, y) => {
    if (y < h) return s.get(x, y);
    const n = r.next();
    return n < 0.07 ? c.roadLt : n < 0.12 ? c.roadDk : c.road;
  });
  return p;
}
/**
 * T-24d: how many art px the ground is lifted at each column of a slope `w` art px wide that goes from height y0 to y1
 * (world px above street level). The first column is at y0's height and the last at y1's, so a slope meets the flat or the
 * slope either side of it without a step — whatever the gradients (the street art, the wall on it and the game all use this).
 */
export const slopeLift =
  (w: number, y0: number, y1: number) =>
  (x: number): number =>
    Math.round(K * (y0 + ((y1 - y0) * x) / Math.max(1, w - 1)));
/**
 * T-24d: a stretch of street on any slope: `src` (a street tile with road enough under it, `streetRaised`) sheared column by
 * column. `phase` is where along the tile the stretch starts, so paving joints and lane markings carry straight on from
 * the street before it. Row 0 is the pavement's top at the slope's higher end.
 */
export function streetOnSlope(src: Pix, w: number, y0: number, y1: number, phase: number): Pix {
  const p = new Pix(w, src.h),
    lift = slopeLift(w, y0, y1),
    hi = Math.round(K * Math.max(y0, y1));
  for (let x = 0; x < w; x++) {
    const top = hi - lift(x),
      sx = (((phase + x) % src.w) + src.w) % src.w;
    for (let y = top; y < src.h; y++) p.set(x, y, src.get(sx, y - top));
  }
  return p;
}
/**
 * T-24: one street tile on a slope. The whole street is sheared — paving, kerb, road and lane markings climb together —
 * the way the approved slopes concept shows it. `up` climbs to the right. Same size as streetRaised, so the three line up.
 */
export function streetSlope(w: number, h: number, rise: number, up: boolean): Pix {
  const src = streetRaised(w, h, rise),
    p = new Pix(w, h + rise);
  for (let x = 0; x < w; x++) {
    const lift = Math.round((rise * (up ? x : w - 1 - x)) / (w - 1)),
      top = rise - lift;
    for (let y = top; y < h + rise; y++) p.set(x, y, src.get(x, y - top));
  }
  return p;
}

const K = 4 / 3; // world units → art pixels (kept in sync with view.ts)

/** One business an awning can belong to: name on the sign, wall paint, awning stripe, sign lettering. */
export interface Shop {
  name: string;
  paint: number;
  stripe: number;
  neon: number;
}
/**
 * T-18: what a city changes about the things standing on its street. The shapes are the same everywhere; these are the
 * paints. `haze` is the colour things in the back wall's line are knocked back toward, `hazeK` how strongly (1 = New York's night).
 */
export interface CityLook {
  haze: number;
  hazeK: number;
  shops: Shop[];
  blocks: number[];
  trim: number;
  ledge: number;
  bricks: number[];
  street: StreetPal;
  /** T-32f: the design cut into the face of a stepped-up pavement (absent: New York's diamond). */
  etch?: 'deco' | 'star' | 'tile';
  /** T-41: what a plain rail's posts and feet are made of (absent: the same steel as its bar). The bar you grind is bright steel in every city. */
  iron?: number;
  /**
   * T-41b: the city's own apartment block, in place of New York's brick and fire escape (absent: New York's). The building's
   * size, its slices and where every bar stands are worked out by `fireEscape` exactly as before; a skin only paints.
   */
  block?: BlockSkin;
  /**
   * T-41b: the city's own dress for a thing on its street (a ledge as a bench, a cone as a café table). Called first for
   * every feature; null leaves it to the painters every city shares. Looks only: the sprite must keep the feature's footprint,
   * its height and its grind line, and may read nothing but the feature itself.
   */
  dress?: (f: Feature, w: number, look: CityLook) => Sprite | null;
  /** T-41c: what dresses a plaza in this city: one picture `plazaUnit` art px long, laid end to end along a plaza's back (absent: a bare plaza). Scenery only. */
  plazaDecor?: (look: CityLook) => Sprite;
  plazaUnit?: number;
  /** T-41d: a strip painted along the road in stretches (Barcelona: a cycle lane's line and humps), `laneUnit` art px long; its `oy` is the row of the street tile its top sits on. Scenery only. */
  lane?: (look: CityLook) => Sprite;
  laneUnit?: number;
}
/** A feature's picture: `ox` art px from its left edge to the feature's x, `oy` rows from its top to the street's line. */
export type Sprite = { pix: Pix; ox: number; oy: number };
/** A block's wall is painted in building px (0 at the building's left edge); only what falls on the slice being drawn lands. */
export interface BlockClip {
  rect(x: number, y: number, w: number, h: number, c: number): void;
  set(x: number, y: number, c: number): void;
}
/** What a block's skin is told about the building: its size in art px, the slice being drawn, its dice, and the haze of the wall's line. */
export interface BlockGeom {
  W: number;
  BH: number;
  floors: number;
  /** The slice, in building px: paint the whole building, or only this much of it — the result is the same. */
  sl: number;
  sr: number;
  /** Picks the building's paint and its windows: the same for every slice of one building. */
  id: number;
  /** The building's own dice, fresh for each slice: draw the same things in the same order whichever slice it is. */
  r: Rng;
  far(c: number): number;
  /** Row of a height measured in art px from the wall's foot. A deck (a balcony's floor) is `CURB` below its storey's line. */
  Y(above: number): number;
}
export interface BlockSkin {
  facade(q: BlockClip, g: BlockGeom, look: CityLook): void;
  /** A balcony from sprite column `a` to `b` whose bar's top row is `bar` (its deck is `RAIL_UP` rows under that). The bright bar is drawn over it afterwards. */
  balcony(q: Pix, a: number, b: number, bar: number, g: BlockGeom, look: CityLook): void;
  /** The stair between two floors: `barAt(x)` is the row of its handrail's top at a column. */
  /** `behind`: it leaves from behind a balcony that runs on past it (a stacked block), not from that balcony's end. */
  stairway(q: Pix, a: number, b: number, barAt: (x: number) => number, g: BlockGeom, look: CityLook, behind: boolean): void;
}

/** 5×7 capitals for shop signs (only the letters the shop names use). */
const SIGN_FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
};
const SHOPS: Shop[] = [
  { name: 'PIZZA', paint: 0x8a3a30, stripe: 0xd62839, neon: 0xffd23f },
  { name: 'TACOS', paint: 0x2f7a62, stripe: 0xff7b00, neon: 0xff3d6e },
  { name: 'DELI', paint: 0x35557f, stripe: 0x2a9d8f, neon: 0xf5f5f5 },
  { name: 'NOODLES', paint: 0x5a4288, stripe: 0xc2255c, neon: 0x00d9ff },
  { name: 'SLICE', paint: 0x7a5a2a, stripe: 0x3d8f3d, neon: 0xffd23f },
];

/** Art px from the foot of the back wall down to the line the skates roll on (view.ts: GROUND − STREET_TOP). */
export const CURB = 7;

/** T-29c/d: how tall a ground floor is, art px — a shop, and the ground floor of an apartment block. The back wall is 96; a skater is 60. */
export const GROUND_FLOOR = 136;
const SHOP_H = GROUND_FLOOR;

/**
 * A shop awning you can grind, with the shop it belongs to: painted front, lit windows, a door, and a sign above.
 * The shop is part of the back wall's line: it stands where the wall stands (not out on the pavement) and is dimmed like it,
 * but since T-29c it is taller than the wall (his call: a storey has to fit a skater; it need not match the wall).
 * The grindable edge is the awning's metal front bar, in exactly the place a plain rail's bar would be, and that height is
 * fixed by the rules (every skater has to reach it from the street). So the awning is drawn the way a real one hangs:
 * the canvas climbs from the front bar back up to the wall, and only a short valance hangs below the bar. That leaves
 * everything under the bar for the door.
 */
function shopfront(f: Feature, w: number, look: CityLook): { pix: Pix; ox: number; oy: number } {
  const H = Math.round(f.h * K) + 4,
    PH = SHOP_H,
    oy = PH + CURB + 1,
    T = oy - H,
    A = 20,
    V = 4; // T: row of the bar · A: how far the canvas climbs above it · V: the valance below it
  const far = (c: number) => mix(c, look.haze, 0.28 * look.hazeK); // as far back as the wall
  const shop = look.shops[f.id % look.shops.length],
    wallC = ramp(far(shop.paint)),
    a = ramp(shop.stripe),
    cream = ramp(0xf2ead8),
    r = new Rng(f.id * 7 + 1);
  const p = new Pix(w + 4, PH),
    L = 2,
    R = w + 2,
    glow = ramp(0xf0b85a),
    frame = far(mix(shop.paint, INK, 0.55));
  p.part(q => {
    // the building front, roof line to the wall's foot
    q.rect(L, 3, w, PH - 3, wallC[1]);
    q.each((x, y, c) => (c === -1 ? -1 : y < 3 ? c : (x * 7 + y * 13) % 23 === 0 ? wallC[0] : (x * 5 + y * 11) % 31 === 0 ? wallC[2] : c)); // weathered paint
    q.rect(L - 1, 0, w + 2, 3, wallC[2]);
    q.rect(L - 1, 2, w + 2, 1, wallC[0]); // cornice
    q.rect(L, 3, 2, PH - 3, wallC[0]);
    q.rect(R - 2, 3, 2, PH - 3, wallC[0]);
    q.rect(L, PH - 4, w, 4, far(mix(shop.paint, INK, 0.5))); // edges, kick plate
    // sign board with the name, centred in the wall above the awning (as big as that space allows)
    const space = T - A,
      S = space >= 34 ? 3 : space >= 26 ? 2 : 0;
    if (S) {
      const name = shop.name,
        tw = name.length * 6 * S - S,
        bh = 7 * S + 8,
        by = Math.max(4, Math.round((space - bh) / 2)),
        bw = Math.min(w - 16, tw + 14 * S),
        bx = L + Math.round((w - bw) / 2);
      q.rect(bx, by, bw, bh, INK);
      q.rect(bx + 1, by + 1, bw - 2, bh - 2, mix(shop.paint, INK, 0.75));
      q.rect(bx + 1, by + 1, bw - 2, 1, mix(shop.neon, INK, 0.5));
      let tx = bx + Math.round((bw - tw) / 2);
      for (const ch of name) {
        const g = SIGN_FONT[ch];
        if (g)
          for (let gy = 0; gy < 7; gy++)
            for (let gx = 0; gx < 5; gx++)
              if (g[gy][gx] === '1') {
                q.rect(tx + gx * S + 1, by + 4 + gy * S + 1, S, S, mix(shop.neon, INK, 0.6));
                q.rect(tx + gx * S, by + 4 + gy * S, S, S, shop.neon);
              }
        tx += 6 * S;
      }
    }
    // windows and a door under the awning. The door's frame starts behind the valance and runs to the pavement.
    const top = T + 6 + V + 3,
      sill = PH - 16;
    const doorW = 28,
      doorX = r.next() < 0.5 ? L + 12 : R - 12 - doorW,
      dTop = T + 6,
      dBot = PH,
      glassTop = top + 1,
      glassH = Math.round((dBot - glassTop) * 0.56);
    q.rect(doorX - 2, dTop, doorW + 4, dBot - dTop, frame);
    q.rect(doorX, dTop + 2, doorW, dBot - dTop - 2, far(mix(shop.paint, INK, 0.35)));
    q.rect(doorX + 3, glassTop, doorW - 6, glassH, glow[0]);
    q.rect(doorX + 3, glassTop, doorW - 6, 1, glow[2]);
    q.rect(doorX + 3, glassTop + glassH + 3, doorW - 6, dBot - glassTop - glassH - 7, far(mix(shop.paint, INK, 0.2))); // lower panel
    q.rect(doorX + doorW - 6, glassTop + glassH - 5, 2, 6, STEEL[0]);
    q.rect(doorX - 2, dBot - 2, doorW + 4, 2, far(mix(shop.paint, INK, 0.7))); // handle, threshold
    const from = doorX < w / 2 ? doorX + doorW + 10 : L + 12,
      to = doorX < w / 2 ? R - 12 : doorX - 10;
    for (let x0 = from; x0 + 30 <= to; x0 += 70) {
      const ww = Math.min(62, to - x0);
      q.rect(x0 - 1, top - 1, ww + 2, sill - top + 2, frame);
      for (let y = top; y < sill; y++)
        for (let x = x0; x < x0 + ww; x++)
          q.set(x, y, bayer(x, y) < ((y - top) / (sill - top)) * 0.8 ? glow[0] : (x - x0 + (y - top)) % 19 < 3 ? glow[2] : glow[1]); // lit from inside, a streak of glare
      q.rect(x0 + (ww >> 1), top, 1, sill - top, frame);
      q.rect(x0 + 4, sill - 8, ww - 8, 2, mix(glow[0], INK, 0.45)); // counter inside
      q.rect(x0 - 2, sill + 1, ww + 4, 2, wallC[2]); // sill
    }
    // shadow the awning throws on the front below it
    for (let x = L; x < R; x++)
      for (let y = T + 6 + V; y < T + 6 + V + 5 && y < PH; y++)
        if (bayer(x, y) < 0.55) q.set(x, y, mix(q.get(x, y) === -1 ? wallC[0] : q.get(x, y), INK, 0.45));
    // the awning: striped canvas climbing from the bar back to the wall (lit along the front, in shade where it meets the wall)
    for (let x = L; x < R; x++) {
      const c = Math.floor((x - L) / 10) % 2 ? cream : a;
      for (let y = 0; y < A; y++)
        q.set(x, T - A + 2 + y, y < 2 ? c[0] : y < 7 && bayer(x, y) < (7 - y) / 7 ? c[0] : y > A - 5 ? c[2] : c[1]);
    }
    q.rect(L, T - A + 1, w, 1, mix(a[0], INK, 0.4)); // where it is fixed to the wall
    for (const x of [L, R - 1]) q.rect(x, T - A + 2, 1, A, mix(a[0], INK, 0.3)); // its two ends
    // a short scalloped valance below the bar
    for (let x = L; x < R; x++) {
      const k = (x - L) % 10,
        c = Math.floor((x - L) / 10) % 2 ? cream : a,
        hem = V + 1 - (k === 0 || k === 9 ? 3 : k === 1 || k === 8 ? 1 : 0);
      for (let y = 0; y < hem; y++) q.set(x, T + 6 + y, y === hem - 1 ? c[0] : c[1]);
    }
    for (let x = L; x < R; x++) for (let i = 0; i < 4; i++) q.set(x, T + 2 + i, STEEL[i]); // the bar you grind
  });
  return { pix: p, ox: 2, oy };
}

/** Sprite for a level feature. `oy` = pixels from the sprite top to the ground line. */
/** T-29: what an apartment block can be built of. */
const BLOCKS = [0x8a4a3c, 0x6e5a4a, 0x5c5f78, 0x7a3f4a, 0x57605a];
/** Fire-escape rails sit 16 art px above their deck, and a deck sits CURB below its floor line. */
export const RAIL_UP = 16;
/** How far a block stands out past its fire escape at each end, art px (BLOCK_EDGE in level.ts, × K). */
const BLOCK_M = 14;

/**
 * T-29: a fire escape you can grind, with the stretch of apartment block it hangs on.
 * Like a shop, the block stands in the back wall's line and is dimmed like it. Every storey is GROUND_FLOOR tall (T-29h: the
 * floors above used to be shorter than the ground floor). The grindable bar is bright and in exactly the place a plain
 * rail's bar would be.
 *
 * T-29h: several rails can share one building (`f.block`: a zig-zag fire escape — balcony, stair, balcony). Each rail's
 * sprite is then its own slice of that building, cut at the rail's ends, and the slices meet exactly: everything about the
 * building (brick, windows, door) is laid out from the building's own left edge and its own dice, whichever slice is drawn.
 * A rail with `h2` is the stair: its handrail is the bar, climbing from one floor's balcony to the next.
 */
function fireEscape(f: Feature, w: number, look: CityLook): { pix: Pix; ox: number; oy: number } {
  const GF = GROUND_FLOOR,
    A = (x: number) => Math.round(x * K);
  const hp = A(f.h),
    hp2 = A(f.h2 ?? f.h),
    solo = !f.block,
    stack = f.block?.stack;
  if (stack && stack[0] !== f) {
    // T-29i: one of the upper rails of a stacked fire escape. The building and all its ironwork are the first rail's sprite;
    // this one is only the bright bar, laid over it, so that what you can grind is what shines
    const top = Math.max(hp, hp2),
      p = new Pix(w, top - Math.min(hp, hp2) + 4);
    for (let x = 0; x < w; x++) {
      const b = top - Math.round(hp + (hp2 - hp) * (x / w));
      for (let i = 0; i < 4; i++) p.set(x, b + i, STEEL[i]);
    }
    return { pix: p, ox: 0, oy: top + 2 };
  }
  const floors = f.block?.floors ?? Math.max(2, Math.round((Math.max(hp, hp2) - RAIL_UP + CURB) / GF) + 1);
  // the whole building, and the slice of it this sprite is, in art px along the street
  const bx = f.block ? A(f.block.x) : A(f.x) - BLOCK_M,
    W = f.block ? A(f.block.x + f.block.w) - bx : w + 2 * BLOCK_M;
  const end = A(f.x + f.w) - bx; // not A(f.x) + w: the next slice starts at A(its x), and the two must not round a pixel apart
  const first = A(f.x) - bx <= BLOCK_M + 1,
    last = W - end <= BLOCK_M + 1;
  // slice in building px; `off` turns building x into sprite x. A cut edge gets no margin, so no outline is drawn down the join
  const sl = first ? 0 : A(f.x) - bx,
    sr = last ? W : end,
    padL = first ? 2 : 0,
    off = sl - padL;
  const BH = GF * floors + 6,
    p = new Pix(sr - sl + padL + (last ? 2 : 0), BH),
    r = new Rng((f.block?.id ?? f.id) * 13 + 5);
  const far = (c: number) => mix(c, look.haze, 0.3 * look.hazeK);
  const body = ramp(far(look.blocks[(f.block?.id ?? f.id) % look.blocks.length])),
    trim = ramp(far(look.trim)),
    glow = ramp(far(0xf0b85a)),
    dark = far(0x1c1a34),
    iron = ramp(far(0x4a5068));
  const Y = (above: number) => BH - above; // row of a height measured from the wall's foot
  const skin = look.block,
    geom: BlockGeom = { W, BH, floors, sl, sr, id: f.block?.id ?? f.id, r, far, Y };
  p.part(q0 => {
    // draw in building coordinates; only what falls on this slice lands
    const q = {
      rect: (x: number, y: number, ww: number, hh: number, c: number) => {
        const a = Math.max(x, sl),
          b = Math.min(x + ww, sr);
        if (b > a) q0.rect(a - off, y, b - a, hh, c);
      },
      set: (x: number, y: number, c: number) => {
        if (x >= sl && x < sr) q0.set(x - off, y, c);
      },
    };
    if (skin) return skin.facade(q, geom, look);
    // the block: brick, a cornice, a band at every floor
    for (let y = 6; y < BH; y++)
      for (let x = sl; x < sr; x++)
        q0.set(
          x - off,
          y,
          y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 6) % 12 === 0 ? body[0] : (x * 7 + y * 13) % 29 === 0 ? body[2] : body[1],
        );
    q.rect(-2, 0, W + 4, 4, trim[1]);
    q.rect(-2, 0, W + 4, 1, trim[2]);
    q.rect(-1, 4, W + 2, 2, trim[0]);
    for (let x = 2; x < W - 2; x += 8) q.rect(x, 6, 4, 2, trim[0]);
    q.rect(0, 6, 2, BH - 6, body[0]);
    q.rect(W - 2, 6, 2, BH - 6, body[0]);
    for (let s = 1; s < floors; s++) q.rect(0, Y(GF * s) - 1, W, 2, trim[0]);
    // windows on every upper floor: tall ones a person climbs out of, some lit, some dark, a sill under each
    for (let s = 1; s < floors; s++) {
      const WH = 62,
        top = Y(GF * s + 98);
      for (let x = 12; x + 22 < W - 8; x += 46) {
        const lit = r.next() < 0.45;
        q.rect(x - 1, top - 1, 24, WH + 2, body[0]);
        for (let y = 0; y < WH; y++)
          for (let i = 0; i < 22; i++)
            q.set(
              x + i,
              top + y,
              lit ? (bayer(x + i, top + y) < y / 70 ? glow[0] : glow[1]) : (i + y) % 17 < 2 ? mix(dark, 0x6a78b0, 0.35) : dark,
            );
        q.rect(x + 10, top, 2, WH, body[0]);
        q.rect(x, top + 30, 22, 1, body[0]);
        q.rect(x - 3, top + WH + 1, 28, 2, trim[1]);
      }
    }
    // ground floor: a front door up two steps, and windows with bars
    const doorX = 8 + r.int(0, Math.max(1, W - 60)),
      gy = Y(0);
    q.rect(doorX - 2, gy - 90, 30, 90, trim[0]);
    q.rect(doorX, gy - 88, 26, 80, far(0x3a2a2e));
    q.rect(doorX + 2, gy - 86, 22, 12, glow[1]);
    q.rect(doorX + 12, gy - 86, 2, 12, trim[0]);
    q.rect(doorX, gy - 73, 26, 2, trim[0]); // transom
    q.rect(doorX + 4, gy - 66, 18, 24, glow[0]);
    q.rect(doorX + 4, gy - 66, 18, 1, glow[2]); // glass in the door
    q.rect(doorX + 4, gy - 38, 18, 26, far(0x4a3438));
    q.rect(doorX + 20, gy - 42, 2, 4, STEEL[1]); // lower panel, handle
    q.rect(doorX - 6, gy - 4, 38, 4, trim[1]);
    q.rect(doorX - 3, gy - 8, 32, 4, trim[2]);
    for (let x = 12; x + 22 < W - 8; x += 46) {
      if (x + 26 > doorX - 8 && x < doorX + 34) continue;
      const top = gy - 88,
        WH = 48;
      q.rect(x - 1, top - 1, 24, WH + 2, body[0]);
      for (let y = 0; y < WH; y++) for (let i = 0; i < 22; i++) q.set(x + i, top + y, i % 5 === 0 ? iron[0] : dark);
      q.rect(x - 3, top + WH + 1, 28, 2, trim[1]);
    }
  });
  // the ironwork, over the brick, in sprite px. `rowOf(h)` is the row of a rail's top at a height in art px above the street
  const X = (wx: number) => A(wx) - bx - off,
    rowOf = (h: number) => BH + CURB - Math.round(h) - 1;
  const balcony = (q: Pix, a: number, b: number, bar: number, ladder: boolean) => {
    if (skin) return skin.balcony(q, a, b, bar, geom, look);
    const deck = bar + RAIL_UP;
    q.rect(a - 2, deck, b - a + 4, 3, iron[1]);
    q.rect(a - 2, deck, b - a + 4, 1, iron[2]);
    for (let x = a; x < b; x += 3) q.set(x, deck + 3, iron[0]); // slats, seen from below
    for (let x = a + 4; x < b - 2; x += 58) {
      q.line(x, deck + 3, x + 9, deck + 12, iron[0]);
      q.line(x + 1, deck + 3, x + 10, deck + 12, iron[1]);
    } // brackets back to the wall
    for (let x = a; x <= b - 1; x += 7) q.rect(Math.min(x, b - 1), bar + 3, 1, deck - bar - 3, iron[1]);
    q.rect(a, bar + 9, b - a, 1, iron[1]); // mid rail
    for (const x of [a, b - 3]) q.rect(x, bar + 2, 3, deck - bar - 1, iron[2]); // end posts
    if (ladder) {
      // a ladder, pulled up clear of the street
      const lx = b - 22,
        foot = Math.min(BH - 30, deck + 60);
      q.rect(lx, deck + 2, 1, foot - deck - 2, iron[2]);
      q.rect(lx + 8, deck + 2, 1, foot - deck - 2, iron[2]);
      for (let y = deck + 6; y < foot; y += 5) q.rect(lx + 1, y, 7, 1, iron[1]);
    }
  };
  /** A stair from one floor's balcony to the next: a stringer with its treads, balusters up to the handrail. `until`: stop at this row (a stair hauled up short of the street). */
  const stairway = (q: Pix, a: number, b: number, barAt: (x: number) => number, until = BH) => {
    if (skin) return skin.stairway(q, a, b, barAt, geom, look, !!stack);
    for (let x = a; x < b; x++) {
      const t = barAt(x),
        d = t + RAIL_UP;
      if (d + 3 > until) continue;
      q.rect(x, d, 1, 3, iron[1]);
      q.set(x, d, iron[2]); // stringer
      if ((x - a) % 9 === 0) {
        q.rect(x, d + 3, 7, 1, iron[0]);
        q.rect(x, d + 1, 6, 2, iron[2]);
      } // treads
      if ((x - a) % 7 === 0) q.rect(x, t + 3, 1, d - t - 3, iron[1]); // balusters
      q.set(x, t + 9, iron[1]);
      q.rect(x, t, 1, 2, iron[2]); // mid rail, handrail
    }
  };
  const bright = (a: number, b: number, barAt: (x: number) => number) =>
    p.part(q => {
      for (let x = a; x < b; x++) {
        const t = barAt(x);
        for (let i = 0; i < 4; i++) q.set(x, t + i, STEEL[i]);
      }
    });
  const slope = (g: Feature) => {
    const a = X(g.x),
      b = X(g.x + g.w),
      h0 = A(g.h),
      h1 = A(g.h2 ?? g.h);
    return { a, b, at: (x: number) => rowOf(h0 + (h1 - h0) * Math.min(1, Math.max(0, (x - a) / (b - a)))) };
  };
  const x0 = X(f.x),
    me = slope(f);
  if (stack) {
    // T-29i: every floor's balcony, one above the other, and the stairs between them. Back to front: the upper balcony, the stair
    // up to it, the lower balcony — and under that a second stair, the one down to the street, hauled up out of reach
    p.part(q => {
      const flats = stack.filter(g => g.h2 === undefined).sort((u, v) => v.h - u.h),
        stairs = stack.filter(g => g.h2 !== undefined);
      // (a city's own block has no stair down to the street: its ground floor is its own)
      for (const g of skin ? [] : stairs) {
        const st = slope(g),
          drop = GROUND_FLOOR;
        stairway(q, st.a, st.b, x => st.at(x) + drop, BH - 58);
      }
      for (const g of flats) {
        const fl = slope(g);
        balcony(q, fl.a, fl.b, fl.at(fl.a), false);
        for (const st of stairs)
          if (g.h === Math.max(st.h, st.h2!)) {
            const sl2 = slope(st);
            stairway(q, sl2.a, sl2.b, sl2.at);
          }
      }
    });
    bright(me.a, me.b, me.at);
  } else if (f.h2 === undefined) {
    p.part(q => balcony(q, me.a, me.b, me.at(me.a), solo));
    bright(me.a, me.b, me.at);
  } else {
    p.part(q => {
      stairway(q, me.a, me.b, me.at);
      for (let x = me.a + 10; !skin && x < me.b - 12; x += 52) {
        const d = me.at(x) + RAIL_UP;
        q.line(x, d + 3, x + 9, d + 12, iron[0]);
      }
    });
    bright(me.a, me.b, me.at);
  }
  return { pix: p, ox: x0, oy: BH + CURB + 1 };
}

/** New York: the look the game has always had. */
export const NYC_LOOK: CityLook = {
  haze: 0x1e1238,
  hazeK: 1,
  shops: SHOPS,
  blocks: BLOCKS,
  trim: 0xb8a890,
  ledge: 0x9a9ab0,
  bricks: [0x8a3a30, 0x7a4258, 0x6e5a4a, 0x35557f],
  street: NYC_STREET,
};

// ---- planters (T-32c) -------------------------------------------------------
const LEAF = ramp(0x2f8f4e),
  LEAF2 = ramp(0x25705a),
  LEAF3 = ramp(0x6aa84a),
  SOIL = ramp(0x5a3a2e),
  FLOWERS = [0xff3d6e, 0xffd23f, 0xf5f5f5];
function bush(q: Pix, cx: number, base: number, rx: number, ry: number, g: Ramp, flower = -1): void {
  q.disc(cx, base - ry, rx, ry, g);
  for (let y = base - 2 * ry; y < base; y++)
    for (let x = cx - rx; x < cx + rx; x++) {
      const c = q.get(x, y);
      if (c === g[1] && (x * 7 + y * 5) % 9 === 0) q.set(x, y, g[0]);
      else if (c === g[1] && (x * 3 + y * 11) % 13 === 0) q.set(x, y, g[2]);
    }
  if (flower !== -1)
    for (let i = 0; i < rx; i++) {
      const fx = cx - rx + 2 + ((i * 7) % Math.max(1, 2 * rx - 4)),
        fy = base - 2 - ((i * 5) % Math.max(1, 2 * ry - 4));
      if (q.get(fx, fy) !== -1) {
        q.set(fx, fy, flower);
        q.set(fx + 1, fy, mix(flower, 0xffffff, 0.4));
      }
    }
}
function grass(q: Pix, cx: number, base: number, h: number, g: Ramp): void {
  for (let i = -3; i <= 3; i++) {
    const hh = h - Math.abs(i) * 2 - ((i * 5 + cx) & 1) * 2;
    q.line(cx + i, base, cx + i * 2 + (i < 0 ? -1 : 1), base - hh, i % 2 ? g[1] : g[2]);
  }
  q.line(cx, base, cx, base - h, g[2]);
  q.rect(cx - 3, base - 1, 7, 1, g[0]);
}
function sapling(q: Pix, cx: number, base: number, h: number): void {
  const bark = ramp(0x6b4a3a);
  q.rect(cx - 1, base - h, 2, h, bark[1]);
  q.rect(cx - 1, base - h, 1, h, bark[2]);
  q.line(cx, base - h + 4, cx + 4, base - h - 2, bark[1]);
  q.line(cx - 1, base - h + 7, cx - 5, base - h + 1, bark[1]);
  bush(q, cx - 5, base - h + 5, 7, 6, LEAF2);
  bush(q, cx + 6, base - h + 4, 7, 6, LEAF2);
  bush(q, cx, base - h - 1, 9, 7, LEAF);
}
/** Rows of art above a planter's edge that its plants may grow into. */
const PLANT_ROOM = 40;
/**
 * T-32c: a ledge dressed as a planter — his four mock-ups (`docs/concept/ledge-planters.png`). Looks only: the footprint and
 * the height are the ledge's, and the grind line is the same four bright steel rows every ledge's coping has, drawn last and
 * over everything, so no leaf ever covers it. The plants stand behind that line (the skater is drawn in front of them).
 *
 * Set back (`step: 'setback'`, his note of 2026-12-10: "make the planters recessed and not a blocking obstacle"): the same
 * planter standing at the wall's foot, not out on the skating line — it stops where the pavement starts, so the whole
 * pavement runs clear in front of it; it is hazed like the wall, the shops and the plain set-back ledge, its outline is
 * softer than the ink of things that stand in your way, and it throws a little shade on the slabs at its foot. Only the
 * grind line is as bright, and exactly where, it would be on any ledge. A tub also loses its feet and tapers to its base.
 */
function planter(f: Feature, w: number, look: CityLook): { pix: Pix; ox: number; oy: number } {
  const sb = f.step === 'setback',
    FULL = Math.round(f.h * K),
    LH = sb ? Math.max(6, FULL - CURB - 1) : FULL; // LH: rows of the planter's front that show
  const p = new Pix(w + 4, PLANT_ROOM + LH + (sb ? 4 : 3)),
    x0 = 2,
    E = PLANT_ROOM + 1,
    G = E + LH,
    n = f.id;
  /** Set back: knock a finished part back into the wall's haze (`k` of the way: the box more than what grows in it). */
  const haze = (q: Pix, k = 0.28): void => {
    if (sb) q.each((_x, _y, c) => (c === -1 ? -1 : mix(c, look.haze, k * look.hazeK)));
  };
  const line = sb ? mix(INK, look.haze, 0.3 * look.hazeK) : INK;
  // its shade on the first slabs of the pavement, falling a little to the right (the light is from the upper left)
  if (sb)
    for (let y = G; y < G + 3; y++)
      for (let x = x0 + (y - G); x < x0 + w + 2; x++)
        if (y === G || bayer(x, y) < (y === G + 1 ? 0.6 : 0.25)) p.set(x, y, mix(look.street.slab, INK, 0.45));
  const edge = (q: Pix, x: number, ww: number) => {
    for (let i = 0; i < 4; i++) q.rect(x, E + i, ww, 1, STEEL[i]);
  };
  /** Soil seen over the front edge, with the box's back rim behind it. */
  const bed = (q: Pix, x: number, ww: number, rim: number, y = E) => {
    q.rect(x, y - 4, ww, 1, rim);
    q.rect(x, y - 3, ww, 3, SOIL[1]);
    for (let i = 0; i < ww; i++) {
      if ((i * 7) % 5 === 0) q.set(x + i, y - 2, SOIL[0]);
      if ((i * 3) % 11 === 0) q.set(x + i, y - 3, SOIL[2]);
    }
  };
  if (f.look === 'planter-brick') {
    // B: a low brick wall with a pale stone cap (the cap is what you grind), small trees and grasses in it
    const paint = look.bricks[n % look.bricks.length],
      br = [paint, mix(paint, 0xffb090, 0.18), mix(paint, INK, 0.18), mix(paint, 0xffffff, 0.08)],
      mortar = mix(paint, INK, 0.6),
      stone = ramp(0xd6cdbd);
    p.part(q => {
      bed(q, x0 + 2, w - 4, stone[0]);
      for (let y = E + 5; y < G; y++)
        for (let x = x0; x < x0 + w; x++) {
          const row = Math.floor((y - E - 5) / 4),
            bx = x - x0 + (row % 2 ? 5 : 0),
            col = Math.floor(bx / 10),
            hsh = ((row * 73856093) ^ (col * 19349663) ^ n) >>> 0;
          const c = (y - E - 5) % 4 === 3 || bx % 10 === 9 ? mortar : br[hsh % 4];
          q.set(x, y, y >= G - 4 && bayer(x, y) < 0.5 ? mix(c, INK, 0.3) : x >= x0 + w - 2 ? mix(c, INK, 0.3) : c);
        }
      q.rect(x0, E + 5, w, 1, mix(paint, INK, 0.7)); // the cap's shadow on the brick
      q.rect(x0, E, w, 5, stone[1]);
      q.rect(x0, E + 4, w, 1, stone[0]);
      for (let x = x0 + 43; x < x0 + w - 10; x += 44) q.rect(x, E + 1, 1, 4, stone[0]); // the cap's joints
      haze(q);
    }, line);
    p.part(q => {
      const k = Math.max(1, Math.round(w / 120));
      for (let i = 0; i < k; i++) sapling(q, Math.round(x0 + (w * (i + 0.5)) / k), E - 2, 20);
      for (let x = x0 + 12, i = n; x < x0 + w - 8; x += 17, i++) {
        if (Math.abs(((x - x0) % (w / k)) - w / k / 2) < 12) continue;
        grass(q, x, E - 2, 11 + (i % 3) * 3, i % 2 ? LEAF3 : LEAF);
      }
      haze(q, 0.18);
    }, line);
    edge(p, x0, w);
    p.rect(x0, E, w, 1, 0xfffaf0);
  } else if (f.look === 'planter-tub') {
    // C: one clay tub standing on the pavement on its feet (a row of them is a row of short ledges)
    const clay = ramp([0xc8643a, 0xb8553a, 0xc87a3a][n % 3]);
    p.part(q => {
      bed(q, x0 + 2, w - 4, clay[0]);
      // set back, it stands on the wall's foot (no feet, no daylight) and draws in toward its base, as a tub does
      const bot = sb ? G : G - 2;
      for (let y = E + 4; y < bot; y++) {
        const inset = sb ? 2 + Math.round(((y - E - 4) * 4) / Math.max(1, bot - E - 5)) : 2;
        for (let x = x0 + inset; x < x0 + w - inset; x++) {
          const t = (x - x0 - inset) / (w - 2 * inset);
          q.set(
            x,
            y,
            t < 0.1
              ? clay[2]
              : t > 0.86
                ? clay[0]
                : t > 0.6 && bayer(x, y) < (t - 0.6) * 2.4
                  ? clay[0]
                  : y >= bot - (sb ? 3 : 5) && bayer(x, y) < 0.5
                    ? clay[0]
                    : clay[1],
          );
        }
      }
      q.rect(x0 + 2, E + 4, w - 4, 1, mix(clay[0], INK, 0.4)); // shadow under the rim
      if (!sb) {
        q.rect(x0 + 8, E + 9, w - 16, 1, clay[0]);
        q.rect(x0 + 8, E + 10, w - 16, 1, clay[2]); // a pressed band
        q.rect(x0 + 5, G - 2, 6, 2, mix(clay[0], INK, 0.5));
        q.rect(x0 + w - 11, G - 2, 6, 2, mix(clay[0], INK, 0.5)); // feet: daylight under it
      } else if (LH >= 12) {
        q.rect(x0 + 7, E + 7, w - 14, 1, clay[0]);
        q.rect(x0 + 7, E + 8, w - 14, 1, clay[2]);
      }
      haze(q);
      edge(q, x0, w);
    }, line);
    p.part(q => {
      const cx = x0 + (w >> 1),
        s = Math.min(1, w / 50);
      if (n % 2) {
        bush(q, cx - Math.round(9 * s), E - 2, Math.round(8 * s), 5, LEAF2, FLOWERS[1]);
        bush(q, cx + Math.round(9 * s), E - 2, Math.round(8 * s), 5, LEAF2, FLOWERS[0]);
        bush(q, cx, E - 3, Math.round(10 * s), 7, LEAF, FLOWERS[2]);
      } else {
        q.rect(cx - 1, E - 9, 2, 8, ramp(0x6b4a3a)[1]);
        bush(q, cx, E - 7, Math.round(11 * s), 10, LEAF);
        bush(q, cx - Math.round(13 * s), E - 2, 6, 3, LEAF3);
        bush(q, cx + Math.round(13 * s), E - 2, 6, 3, LEAF3);
      }
      haze(q, 0.18);
    }, line);
    edge(p, x0, w);
  } else if (f.look === 'planter-bench') {
    // D: a slatted bench along the front of a raised bed. The seat's front edge is the grind line; the bed's wall stands behind and above it
    const wood = ramp(0xc98a3a),
      back = ramp(mix(look.ledge, look.haze, 0.16 * look.hazeK)),
      BACK = 11;
    p.part(q => {
      q.rect(x0 + 4, E - BACK - 4, w - 8, 1, back[0]);
      q.rect(x0 + 4, E - BACK - 3, w - 8, 3, SOIL[1]);
      q.rect(x0 + 2, E - BACK, w - 4, BACK + LH, back[1]);
      q.rect(x0 + 2, E - BACK, w - 4, 2, back[2]);
      for (let y = E - BACK + 2; y < E - 3; y++)
        for (let x = x0 + 2; x < x0 + w - 2; x++) if (bayer(x, y) < (y - (E - BACK)) / 14) q.set(x, y, back[0]); // the seat's shade climbing the wall
      for (let x = x0 + 60; x < x0 + w - 20; x += 60) q.rect(x, E - BACK + 2, 1, BACK - 5, back[0]);
      q.rect(x0 + 2, E + 4, w - 4, LH - 4, mix(back[0], INK, 0.55)); // under the seat: shadow…
      for (let y = E + 14; y < G; y++)
        for (let x = x0 + 2; x < x0 + w - 2; x++) if (bayer(x, y) < (y - E - 13) / 10) q.set(x, y, mix(back[0], INK, 0.25));
      for (let x = x0 + 6; x <= x0 + w - 10; x += Math.max(24, Math.round((w - 16) / Math.max(1, Math.round(w / 64))))) {
        q.rect(x, E + 4, 4, LH - 4, STEEL[2]);
        q.rect(x, E + 4, 1, LH - 4, STEEL[1]);
        q.rect(x + 3, E + 4, 1, LH - 4, STEEL[3]);
        q.rect(x - 2, G - 2, 8, 2, STEEL[3]);
      } // …and the steel legs
      q.rect(x0, E - 3, w, 3, wood[2]);
      q.rect(x0, E - 2, w, 1, wood[1]); // the seat's slats from above
      for (const y of [E + 5, E + 10]) {
        q.rect(x0, y, w, 4, wood[1]);
        q.rect(x0, y, w, 1, wood[2]);
        q.rect(x0, y + 3, w, 1, wood[0]);
        for (let x = x0; x < x0 + w; x++) if ((x * 5 + y * 3) % 17 === 0) q.set(x, y + 1 + ((x >> 2) & 1), wood[0]);
      }
      q.rect(x0, E + 4, w, 1, mix(wood[0], INK, 0.45));
      q.rect(x0, E + 9, w, 1, mix(wood[0], INK, 0.55));
      for (let x = x0 + 80; x < x0 + w - 20; x += 80) q.rect(x, E - 3, 1, Math.min(17, LH + 3), mix(wood[0], INK, 0.4)); // where two boards butt
      if (sb) q.each((_x, y, c) => (y >= G ? -1 : c)); // set back and low: the second slat may not hang below the wall's foot
      haze(q);
      edge(q, x0, w);
    }, line);
    p.part(q => {
      for (let x = x0 + 14, i = n; x < x0 + w - 10; x += 19, i++) {
        if (i % 5 === 2) grass(q, x, E - BACK - 2, 10, LEAF3);
        else bush(q, x, E - BACK - 2, 10, 4 + (i % 2), i % 2 ? LEAF : LEAF2, i % 3 === 0 ? FLOWERS[0] : -1);
      }
      haze(q, 0.18);
    }, line);
    p.rect(x0, E - 3, w, 1, sb ? mix(wood[2], look.haze, 0.28 * look.hazeK) : wood[2]);
    edge(p, x0, w);
  } else {
    // A: a poured concrete box with a steel angle iron along its front edge, low bushes and flowers on top
    const conc = ramp(look.ledge);
    p.part(q => {
      bed(q, x0 + 2, w - 4, conc[0]);
      q.rect(x0, E, w, LH, conc[1]);
      for (let y = E + 4; y < G; y++)
        for (let x = x0; x < x0 + w; x++) {
          const t = (y - E - 4) / (LH - 4);
          q.set(
            x,
            y,
            y >= G - 3
              ? conc[0]
              : bayer(x, y) < t * 0.7 - 0.15
                ? conc[0]
                : (x * 13 + y * 7) % 37 === 0
                  ? conc[2]
                  : (x * 5 + y * 17) % 41 === 0
                    ? conc[0]
                    : conc[1],
          );
        }
      q.rect(x0, E + 4, w, 1, mix(conc[0], INK, 0.35)); // shadow under the angle iron
      for (let x = x0 + 58; x < x0 + w - 20; x += 58) q.rect(x, E + 5, 1, LH - 5, mix(conc[0], INK, 0.2)); // pour joints
      q.rect(x0, E + 5, 2, LH - 5, conc[2]);
      q.rect(x0 + w - 2, E + 5, 2, LH - 5, conc[0]);
      if (!sb || LH >= 14)
        for (let x = x0 + 29; x < x0 + w - 8; x += 58) {
          q.rect(x, G - 7, 3, 2, INK);
          q.rect(x + 1, G - 5, 1, 4, mix(conc[0], 0x3a5a4a, 0.5));
        } // weep holes and their stains
      haze(q);
    }, line);
    p.part(q => {
      for (let x = x0 + 14, i = n; x < x0 + w - 10; x += 21, i++) {
        if (i % 4 === 3) grass(q, x, E - 2, 9, LEAF3);
        else bush(q, x, E - 2, 9 + (i % 3), 4 + (i % 2), i % 2 ? LEAF2 : LEAF, FLOWERS[i % 3]);
      }
      haze(q, 0.18);
    }, line);
    edge(p, x0, w);
    for (let x = x0 + 10; x < x0 + w - 4; x += 29) p.set(x, E + 2, STEEL[3]); // the angle iron's fixings
  }
  return { pix: p, ox: x0, oy: PLANT_ROOM + FULL + 1 };
}

// ---- pick-ups (T-26) ----------------------------------------------------------
/** A pick-up's sprite is this many art px square, and twinkles through this many frames. */
export const PICKUP_SIZE = 28,
  PICKUP_FRAMES = 4;
export const PICKUP_COLOR: Record<PickupKind, number> = { balance: 0x00d9ff, air: 0xffd23f, life: 0xff3d6e };
/**
 * T-26: something good to collect, floating over the street. Nothing like an obstacle: a round token in a ring of light
 * (obstacles are orange, square and stand on the ground), with a twinkle that moves from frame to frame.
 * balance: the balance meter itself, needle dead centre · air: a wheel with wings · life: a heart with a wheel's hub.
 */
export function pickupIcon(kind: PickupKind, frame: number): Pix {
  const S = PICKUP_SIZE,
    c = S / 2,
    p = new Pix(S, S),
    col = PICKUP_COLOR[kind],
    r = ramp(col),
    halo = mix(col, 0xffffff, 0.35);
  // the ring of light: two dotted rings that swap places every frame, so it shimmers without anything being redrawn mid-run
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d > 11 && d < 13.6 && (x + y + frame) % 2 === 0 && (d < 12.4 || (x * 3 + y * 5 + frame) % 3 === 0))
        p.set(x, y, d < 12.4 ? halo : col);
    }
  p.part(q => {
    if (kind === 'balance') {
      q.disc(c, c, 9, 9, r);
      q.disc(c, c + 0.5, 6.5, 6.5, 0x14284a);
      // the meter: pink ends, yellow, green middle — and the needle sitting in the green
      for (let i = -5; i <= 5; i++) q.rect(c + i, c + 1, 1, 3, Math.abs(i) <= 1 ? 0x3dff8f : Math.abs(i) <= 3 ? 0xffd23f : 0xff3d6e);
      q.rect(c - 2, c - 4, 5, 1, 0xf5f5f5);
      q.rect(c - 1, c - 3, 3, 1, 0xf5f5f5);
      q.rect(c, c - 2, 1, 3, 0xf5f5f5);
    } else if (kind === 'air') {
      // wings first, the wheel over their roots
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const len = 8 - i * 2,
            y = c - 5 + i * 3;
          for (let k = 0; k < len; k++)
            q.rect(c + s * (5 + k) - (s < 0 ? 0 : 1), y - Math.round(k * 0.45), 1, 2, k > len - 3 ? 0xd8e4ff : 0xf5f5f5);
        }
      q.disc(c, c + 1, 6.5, 6.5, r);
      q.disc(c, c + 1, 2.6, 2.6, ramp(0x8a94ae));
      q.set(c, c + 1, INK);
    } else {
      q.disc(c - 4, c - 2.5, 4.6, 4.6, r);
      q.disc(c + 4, c - 2.5, 4.6, 4.6, r);
      q.poly(
        [
          [c - 8.4, c - 0.5],
          [c + 8.4, c - 0.5],
          [c, c + 9],
        ],
        r[1],
      );
      for (let y = c; y < c + 9; y++) for (let x = c; x < c + 9; x++) if (q.get(x, y) === r[1] && x - c + (y - c) > 6) q.set(x, y, r[0]); // the shaded flank
      q.rect(c - 6, c - 5, 2, 2, r[2]);
      q.disc(c, c - 0.5, 3, 3, ramp(0xffd23f));
      q.disc(c, c - 0.5, 1.2, 1.2, ramp(0x8a94ae));
    }
  });
  // the twinkle: a four-point glint that jumps round the token
  const [tx, ty] = [
    [21, 6],
    [7, 8],
    [22, 20],
    [6, 21],
  ][frame % 4];
  p.rect(tx - 2, ty, 5, 1, 0xffffff);
  p.rect(tx, ty - 2, 1, 5, 0xffffff);
  return p;
}

/** The designs cut into the face of a stepped-up pavement (T-32f): one per city, eleven columns wide. */
const ETCH: Record<'deco' | 'star' | 'tile', string[]> = {
  // New York: a diamond inside a diamond, as on a deco spandrel
  deco: [
    '.....#.....',
    '....#.#....',
    '...#...#...',
    '..#..#..#..',
    '.#..#.#..#.',
    '#..#...#..#',
    '.#..#.#..#.',
    '..#..#..#..',
    '...#...#...',
    '....#.#....',
    '.....#.....',
  ],
  // Austin: the lone star
  star: [
    '.....#.....',
    '....###....',
    '....###....',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
    '..#######..',
    '..###.###..',
    '.##.....##.',
  ],
  // Barcelona: a paving tile, four petals round a boss
  tile: [
    '....###....',
    '...#...#...',
    '...#...#...',
    '.##.#.#.##.',
    '#...###...#',
    '#..##.##..#',
    '#...###...#',
    '.##.#.#.##.',
    '...#...#...',
    '...#...#...',
    '....###....',
  ],
};
/**
 * T-32f (his note, 2026-12-15: the blocking ledge was "just a concrete slab"): a design etched into the face of a stepped-up
 * pavement — a cut line under the kerb and one above the road, and the city's motif in the middle of every slab's width, with
 * a short rule either side. Cut, not painted: each mark is the face a shade darker with a lit edge under it (light from the
 * upper left), so it reads as stone and stays quiet. `top` is the face's first row, `rows` how many it has; `x0` keeps the
 * motifs in step with the pavement's joints along the street.
 */
function etchFace(p: Pix, x0: number, top: number, rows: number, face: number, kind: 'deco' | 'star' | 'tile'): void {
  const cut = mix(face, INK, 0.34),
    lit = mix(face, 0xffffff, 0.16),
    m = ETCH[kind],
    mw = m[0].length;
  if (rows < m.length + 6) return;
  const mark = (x: number, y: number): void => {
    if (x < 1 || x >= p.w - 1) return; // the ends keep a plain pixel, so the block's own corner still reads
    p.set(x, y, cut);
    if (p.get(x, y + 1) === face) p.set(x, y + 1, lit);
  };
  const y1 = top + 2,
    y2 = top + rows - 4,
    my = top + Math.round((rows - m.length) / 2) - 1;
  for (let x = 0; x < p.w; x++) {
    mark(x, y1);
    mark(x, y2);
    const u = (((x0 + x - 20) % 40) + 40) % 40, // 0 at the middle of a slab
      d = u > 20 ? u - 40 : u;
    if (x - d < 16 || x - d > p.w - 17) continue; // a motif that would run off an end is left out whole
    if (Math.abs(d) <= (mw - 1) / 2) {
      const col = d + (mw - 1) / 2;
      for (let r = 0; r < m.length; r++) if (m[r][col] === '#') mark(x, my + r);
    } else if (Math.abs(d) >= 8 && Math.abs(d) <= 14) mark(x, my + Math.floor(m.length / 2));
  }
}

/** Sprite for a level feature as New York draws it (the tools' entry point; the game asks `featureSpriteIn` for its city's). */
export const featureSprite = (f: Feature): { pix: Pix; ox: number; oy: number } => featureSpriteIn(f, NYC_LOOK);
/** Sprite for a level feature in a city's paints. `oy` = pixels from the sprite top to the ground line. */
export function featureSpriteIn(f: Feature, look: CityLook): { pix: Pix; ox: number; oy: number } {
  const w = Math.round(f.w * K),
    own = look.dress?.(f, w, look);
  if (own) return own;
  if (f.kind === 'ledge' && f.look) return planter(f, w, look);
  if (f.kind === 'rail' && f.skin === 'fireescape') return fireEscape(f, w, look);
  if (f.kind === 'rail' && f.skin === 'fence' && f.h2 === undefined) {
    // chain-link fence: you grind the top bar. Posts and mesh run down to the street.
    const H = Math.round(f.h * K) + 4,
      p = new Pix(w + 4, H + 2),
      mesh = mix(STEEL[2], INK, 0.25);
    p.part(q => {
      for (let y = 5; y < H - 3; y++) for (let x = 3; x < w + 1; x++) if ((x + y) % 6 === 0 || (x - y + 6000) % 6 === 0) q.set(x, y, mesh);
      for (let x = 2; x < w + 2; x++) {
        q.set(x, H - 4, STEEL[2]);
        q.set(x, H - 3, STEEL[3]);
      }
      for (let x = 2; x <= w; x += 48) {
        const px = Math.min(x, w - 1);
        q.rect(px, 4, 1, H - 4, STEEL[1]);
        q.rect(px + 1, 4, 1, H - 4, STEEL[2]);
        q.rect(px + 2, 4, 1, H - 4, STEEL[3]);
        q.rect(px - 1, H - 2, 5, 2, STEEL[3]);
      }
      q.rect(w - 1, 4, 1, H - 4, STEEL[1]);
      q.rect(w, 4, 1, H - 4, STEEL[2]);
      q.rect(w + 1, 4, 1, H - 4, STEEL[3]);
      for (let x = 2; x < w + 2; x++) for (let i = 0; i < 4; i++) q.set(x, 2 + i, STEEL[i]);
    });
    return { pix: p, ox: 2, oy: H };
  }
  if (f.kind === 'rail' && f.skin === 'lights' && f.h2 === undefined) {
    // T-41e: a string of lights between lamp poles. You grind the cable; the bulbs hang under it. The bulbs are over the
    // re-lighting's lamp line on purpose (art/daytime.ts): at night they are what lights the plaza.
    const H = Math.round(f.h * K) + 4,
      p = new Pix(w + 4, H + 2),
      iron = look.iron === undefined ? STEEL : [STEEL[0], ...ramp(look.iron).reverse()],
      BULB = 0xffe9a8,
      n = Math.max(1, Math.round(w / 150));
    p.part(q => {
      // the poles: one at each end and every 150 or so between, with a finial above the cable and a foot on the ground
      for (let i = 0; i <= n; i++) {
        const px = Math.min(w - 1, Math.round((i * (w - 1)) / n)) + 1;
        q.rect(px, 0, 1, H, iron[1]);
        q.rect(px + 1, 0, 1, H, iron[2]);
        q.rect(px + 2, 0, 1, H, iron[3]);
        q.rect(px - 1, H - 2, 5, 2, iron[3]);
        q.rect(px, 0, 3, 1, iron[1]);
      }
      // the cable: the line you grind, the same four rows as any rail's bar
      for (let x = 2; x < w + 2; x++)
        for (let i = 0; i < 4; i++) q.set(x, 2 + i, i === 0 ? STEEL[1] : i === 3 ? INK : mix(INK, 0x4a4a5a, 0.5));
    });
    // the bulbs, a socket and a drop of light each, every 12 px clear of the poles
    for (let x = 9; x < w - 5; x += 12) {
      p.rect(x, 6, 2, 1, INK);
      p.rect(x - 1, 7, 4, 4, INK);
      p.rect(x, 7, 2, 3, BULB);
      p.set(x, 7, 0xffffff);
    }
    return { pix: p, ox: 2, oy: H };
  }
  if (f.kind === 'rail' && f.skin === 'awning' && f.h2 === undefined) return shopfront(f, w, look);
  if (f.kind === 'rail') {
    const h1 = Math.round(f.h * K),
      h2 = Math.round((f.h2 ?? f.h) * K),
      H = Math.max(h1, h2) + 4;
    const p = new Pix(w + 4, H + 2),
      yAt = (x: number) => H - (h1 + ((h2 - h1) * x) / w),
      iron = look.iron === undefined ? null : ramp(look.iron),
      POST = iron ? [STEEL[0], iron[2], iron[1], iron[0]] : STEEL;
    p.part(q => {
      for (let x = 2; x < w + 2; x += 1) {
        const post = (x - 6) % 60 === 0 || x === w - 4;
        if (post && x > 2) {
          for (let y = Math.round(yAt(x)) + 2; y < H; y++) {
            q.set(x, y, POST[1]);
            q.set(x + 1, y, POST[2]);
            q.set(x + 2, y, POST[3]);
          }
          q.rect(x - 2, H - 2, 7, 2, POST[3]);
        }
      }
      for (let x = 2; x < w + 2; x++) {
        const y = Math.round(yAt(x - 2));
        for (let i = 0; i < 4; i++) q.set(x, y + i - 2, STEEL[i]);
      }
    });
    return { pix: p, ox: 2, oy: H };
  }
  if (f.kind === 'ledge' && f.step === 'raised') {
    // T-32a: the pavement itself, stepped up. The same rows as the street tile (`street()`: wall line, 12 of slabs, kerb, ink)
    // lifted by the ledge's height, and the kerb's face carried on down to the road — so nothing outlines it, nothing
    // shadows it, and there is no pavement left in front of it to roll along. The kerb's lip is the coping you grind.
    const h = Math.round(f.h * K),
      p = new Pix(w, h + 21),
      r = new Rng(f.id),
      x0 = Math.round(f.x * K),
      st = look.street;
    p.each((x, y) => {
      if (y === 0) return st.line;
      if (y < 13) return (x0 + x) % (st.tile ?? 40) === 0 || (st.tile && y === 6) ? st.joint : r.next() < 0.05 ? st.speck : st.slab;
      if (y < 16) return STEEL[y - 13];
      if (y < h + 20) return st.face;
      return INK;
    });
    etchFace(p, x0, 16, h + 4, st.face, look.etch ?? 'deco');
    return { pix: p, ox: 0, oy: h + CURB + 1 };
  }
  if (f.kind === 'ledge' && f.step === 'setback') {
    // T-32b: a low ledge standing back against the wall — its foot is the wall's foot, and it is dimmed like the wall —
    // with the whole pavement clear in front of it. Its coping is where any ledge's coping is, and stays bright.
    const h = Math.round(f.h * K),
      H = h - CURB - 1,
      p = new Pix(w + 2, H + 2),
      c = ramp(mix(look.ledge, look.haze, 0.28 * look.hazeK)),
      r = new Rng(f.id);
    p.part(q => {
      q.rect(1, 1, w, H, c[1]);
      q.each((x, y, col) => (col === -1 ? -1 : y > H - 2 ? c[0] : r.next() < 0.08 ? c[0] : r.next() < 0.05 ? c[2] : col));
      for (let x = 1; x <= w; x++) {
        q.set(x, 1, STEEL[0]);
        q.set(x, 2, STEEL[1]);
        q.set(x, 3, STEEL[2]);
        q.set(x, 4, STEEL[3]);
      } // coping
      for (let x = 49; x < w; x += 48) q.rect(x, 5, 1, H - 4, c[0]);
    });
    return { pix: p, ox: 1, oy: h + 1 };
  }
  if (f.kind === 'ledge') {
    const h = Math.round(f.h * K),
      p = new Pix(w + 2, h + 2),
      c = ramp(look.ledge),
      r = new Rng(f.id);
    p.part(q => {
      q.rect(1, 1, w, h, c[1]);
      q.each((x, y, col) => (col === -1 ? -1 : y > h - 5 ? c[0] : r.next() < 0.08 ? c[0] : r.next() < 0.05 ? c[2] : col));
      for (let x = 1; x <= w; x++) {
        q.set(x, 1, STEEL[0]);
        q.set(x, 2, STEEL[1]);
        q.set(x, 3, STEEL[2]);
        q.set(x, 4, STEEL[3]);
      } // coping
      for (let x = 49; x < w; x += 48) q.rect(x, 5, 1, h - 4, c[0]);
      q.rect(1, 5, 2, h - 4, c[2]);
      const tx = r.int(8, Math.max(9, w - 30)),
        tc = r.pick([0xff3d6e, 0x00d9ff, 0x3dff8f, 0xffd23f]);
      q.rect(tx, 9, 9, 2, tc);
      q.rect(tx + 2, 11, 2, 5, tc);
      q.rect(tx + 11, 8, 5, 6, tc);
      q.rect(tx + 13, 10, 1, 2, c[1]); // little tag
    });
    return { pix: p, ox: 1, oy: h + 1 };
  }
  if (f.kind === 'kicker') {
    const h = Math.round(f.h * K),
      p = new Pix(w + 4, h + 4),
      wood = ramp(0xc98a3a);
    p.part(q => {
      q.poly(
        [
          [1, h + 2],
          [w + 1, h + 2],
          [w + 1, 2],
        ],
        wood[1],
      );
      q.each((x, y, col) => (col === -1 ? -1 : (x + y * 2) % 11 === 0 ? wood[0] : col)); // grain
      for (let x = 1; x <= w + 1; x++) {
        const y = Math.round(h + 2 - ((x - 1) * h) / w);
        q.set(x, y, wood[2]);
        q.set(x, y - 1, 0xffe0a0);
      }
      q.rect(w - 1, 2, 3, h, wood[0]);
      q.rect(w + 1, 2, 1, h, mix(wood[0], INK, 0.4));
      q.line(Math.round(w * 0.45), h + 1, w - 1, Math.round(h * 0.5), wood[0]);
      q.rect(1, h, 5, 2, STEEL[1]);
    });
    return { pix: p, ox: 1, oy: h + 2 };
  }
  if (f.kind === 'cone') {
    const p = new Pix(17, 20),
      o = ramp(0xff6a1a);
    p.part(q => {
      for (let y = 0; y < 15; y++) {
        const hw = 1 + (y * 4.4) / 15;
        for (let x = -hw; x <= hw; x++) q.set(8 + x, 2 + y, x < -hw * 0.3 ? o[2] : x > hw * 0.45 ? o[0] : o[1]);
      }
      for (const y of [6, 7, 11, 12]) {
        const hw = 1 + (y * 4.4) / 15;
        for (let x = -hw; x <= hw; x++) q.set(8 + x, 2 + y, x > hw * 0.45 ? 0xc0c0d2 : 0xffffff);
      }
      q.rect(1, 17, 15, 2, o[0]);
      q.rect(1, 17, 15, 1, o[1]);
    });
    return { pix: p, ox: 8 - Math.round(w / 2), oy: 19 };
  }
  // barrier: striped construction barricade with a warning light
  const h = Math.round(f.h * K),
    p = new Pix(24, h + 8);
  p.part(q => {
    const b = h + 6;
    q.rect(4, 9, 2, b - 9, STEEL[2]);
    q.rect(18, 9, 2, b - 9, STEEL[2]);
    q.rect(2, b - 2, 6, 2, STEEL[3]);
    q.rect(16, b - 2, 6, 2, STEEL[3]);
    for (const by of [8, 19])
      for (let y = 0; y < 7; y++) for (let x = 1; x < 23; x++) q.set(x, by + y, Math.floor((x + y) / 4) % 2 ? 0xff6a1a : 0xffffff);
    q.rect(1, 14, 22, 1, 0xc0c0d2);
    q.rect(1, 25, 22, 1, 0xc0c0d2);
    q.rect(10, 2, 5, 6, 0xffd23f);
    q.rect(11, 3, 2, 2, 0xfff6c8);
    q.rect(10, 7, 5, 1, 0xa88a2a);
  });
  return { pix: p, ox: 12 - Math.round(w / 2), oy: h + 7 };
}

/** T-23: the finish gate — two posts with a chequered banner between them, and a chequered strip on the pavement under it. The line is the middle. */
export function finishGate(): { pix: Pix; ox: number; oy: number } {
  const W = 84,
    H = 150,
    p = new Pix(W + 4, H + 5),
    gold = ramp(0xffd23f);
  p.part(q => {
    for (const x of [3, W - 3]) {
      q.rect(x, 8, 1, H - 8, STEEL[1]);
      q.rect(x + 1, 8, 1, H - 8, STEEL[2]);
      q.rect(x + 2, 8, 1, H - 8, STEEL[3]);
      q.rect(x - 2, H - 2, 7, 2, STEEL[3]);
      q.disc(x + 1, 6, 3, 3, gold);
    }
    for (let y = 0; y < 20; y++)
      for (let x = 6; x < W - 3; x++)
        q.set(x, 14 + y, (Math.floor((x - 6) / 5) + Math.floor(y / 5)) % 2 ? 0x2b2d42 : y < 2 ? 0xffffff : 0xe8e8f4);
    q.rect(6, 12, W - 9, 2, 0xff3d6e);
    q.rect(6, 34, W - 9, 2, 0xc2255c);
    for (let x = 12; x < W - 6; x += 12)
      q.poly(
        [
          [x, 36],
          [x + 6, 36],
          [x + 3, 42],
        ],
        [0xffd23f, 0x00d9ff, 0x3dff8f][(x / 12) % 3],
      ); // bunting under the banner
  });
  // painted on the pavement, so no outline
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 12; x++) p.set(W / 2 - 4 + x, H - 2 + y, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 0x2b2d42 : 0xf5f5f5);
  return { pix: p, ox: W / 2 + 2, oy: H };
}
/** T-23: a checkpoint's pennant on a pole, in the colour of the crew pal who is standing by it. */
export function checkpointFlag(color: number): { pix: Pix; ox: number; oy: number } {
  const H = 70,
    p = new Pix(34, H + 2),
    c = ramp(color);
  p.part(q => {
    q.rect(3, 4, 1, H - 4, STEEL[1]);
    q.rect(4, 4, 1, H - 4, STEEL[3]);
    q.rect(1, H - 2, 6, 2, STEEL[3]);
    q.disc(3.5, 3, 2, 2, ramp(0xffd23f));
    q.poly(
      [
        [5, 6],
        [30, 14],
        [5, 22],
      ],
      c[1],
    );
    q.poly(
      [
        [5, 6],
        [30, 14],
        [5, 10],
      ],
      c[2],
    );
    q.poly(
      [
        [5, 18],
        [30, 14],
        [5, 22],
      ],
      c[0],
    );
    q.rect(5, 12, 9, 4, 0xf5f5f5);
  });
  return { pix: p, ox: 3, oy: H };
}

export function wheelIcon(): Pix {
  const p = new Pix(16, 16);
  p.part(q => {
    q.disc(8, 8, 6.5, 6.5, ramp(0xffd23f));
    q.disc(8, 8, 2.6, 2.6, ramp(0x8a94ae));
    q.set(8, 8, INK);
  });
  return p;
}
export function shadow(): Pix {
  const p = new Pix(34, 7);
  p.each((x, y) => {
    const nx = (x - 16.5) / 17,
      ny = (y - 3) / 3.5,
      d = nx * nx + ny * ny;
    return d < 0.55 || (d < 1 && bayer(x, y) > 0.5) ? INK : -1;
  });
  return p;
}
