import { Rng } from '../../core/rng';
import { INK, Pix, bayer, mix } from './pixel';
import { BCN_BLOCK, bcnDress, LANE_UNIT, PLAZA_UNIT, bcnLane, bcnPlaza } from './bcnStreet';
import type { CityLook, StreetPal, WallSeg } from './world';

/**
 * T-41: Barcelona's backdrop — a peach and violet dusk over ochre stucco, terracotta and marble. Same layers and the same
 * sizes as New York's and Austin's (`world.ts`: sky · far · mid · the block behind · wall · street), so the game lays them
 * out identically; painted once, at dusk, and re-lit for its day and its night (`hours` in cities.ts).
 * Everything here is made up: no real building, brand, name or logo. The landmarks are kinds of thing (a hill with a mast,
 * a church of many spires with a crane beside it), drawn loosely.
 */

/** Dusk hangs over everything that stands back from the street. */
const HAZE = 0x7a4a72;
/** The last light, on whatever faces it. */
const GLOW = 0xffc08a;

/**
 * What the hour's re-lighting takes for a lamp (art/daytime.ts `grader`): a warm bright pixel. Sunlit stucco is one too, and
 * would stay bright all night and turn to glass by day — so everything in a backdrop layer that is not a window or a lamp is
 * brought just under that line, keeping its hue.
 */
const LAMPS = new Set([0xffe9a8, 0xffb85a, 0xfff6d8, 0xffd98a, 0xf0c070, 0xffe2a0, 0xfff0b0, 0xffc0a0]);
function settle(p: Pix): Pix {
  p.each((_x, _y, c) => {
    if (c < 0 || LAMPS.has(c)) return c;
    const r = (c >> 16) & 255,
      g = (c >> 8) & 255,
      b = c & 255;
    if (!(r > 196 && g > 128 && b < 190 && r - b > 56)) return c;
    const k = 196 / r;
    return (196 << 16) | (Math.round(g * k) << 8) | Math.round(b * k);
  });
  return p;
}

export function bcnSky(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(37);
  // the warm colours sit high: the wall and the block behind hide the lower half of the sky
  const stops: [number, number][] = [
    [0, 0x2e2a72],
    [0.13, 0x5a3f92],
    [0.26, 0x9a5a9e],
    [0.38, 0xe0708a],
    [0.5, 0xf89070],
    [0.66, 0xffba80],
    [1, 0xffe0b0],
  ];
  const at = (t: number) => {
    for (let i = 1; i < stops.length; i++)
      if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
    return stops[stops.length - 1][1];
  };
  const BANDS = 20;
  p.each((x, y) => {
    const f = Math.min(1, y / h) * BANDS,
      b = Math.floor(f);
    return at((b + (f - b > bayer(x, y) ? 1 : 0)) / BANDS);
  });
  for (let i = 0; i < 34; i++) p.set(r.int(0, w), r.int(0, h * 0.13), r.next() < 0.3 ? 0xffffff : 0xc0a8e8); // the first stars
  // a mackerel sky: shoals of short clouds in rows, pink underneath
  for (let i = 0; i < 5; i++) {
    const cx = r.int(0, w),
      cy = r.int(h * 0.12, h * 0.4),
      rows = r.int(2, 4);
    for (let k = 0; k < rows; k++)
      for (let j = 0; j < 6 - k; j++) {
        const len = r.int(14, 30),
          x0 = cx + j * 34 + k * 17 + r.int(-4, 4),
          y0 = cy + k * 7;
        for (let x = 0; x < len; x++) {
          const th = Math.max(1, Math.round(Math.sin((Math.PI * x) / len) * 2.4));
          for (let y = 0; y < th; y++) p.set((x0 + x) % w, y0 + y, y === th - 1 ? 0xffb090 : y0 < h * 0.22 ? 0x9a5a9e : 0xe87a90);
        }
      }
  }
  // swifts, wheeling in two loose flocks
  for (const [fx, fy] of [
    [0.3, 0.18],
    [0.68, 0.3],
  ])
    for (let i = 0; i < 11; i++) {
      const x = Math.round(w * fx + r.int(-46, 46)),
        y = Math.round(h * fy + r.int(-16, 16));
      p.set(x, y, INK);
      p.set(x - 1, y - 1, INK);
      p.set(x + 1, y - 1, INK);
      if (i % 3 === 0) {
        p.set(x - 2, y - 1, INK);
        p.set(x + 2, y - 1, INK);
      }
    }
  return p;
}

/** Small lit or dark windows down a building. `r2` rolls the dice for the rows added under the horizon (T-25b), like New York's. */
function windows(
  p: Pix,
  x: number,
  top: number,
  w: number,
  bottom: number,
  h: number,
  col: number,
  r: Rng,
  r2: Rng,
  chance: number,
  pw: number,
  ph: number,
  ww: number,
  wh: number,
): void {
  for (let wy = top + 5; wy < bottom - 4; wy += ph)
    for (let wx = x + 3; wx < x + w - ww - 2; wx += pw) {
      const lit = (wy < h - 4 ? r : r2).next() < chance;
      p.rect(wx, wy, ww, wh, lit ? (r.next() < 0.5 ? 0xffe9a8 : 0xffb85a) : mix(col, INK, 0.22));
    }
}

/** Far: a wooded hill with a mast and a little fort on its shoulder, a church of many spires with a crane beside it, a pair of plain towers, and the low town in front. */
export function bcnFar(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(311),
    r2 = new Rng(1311),
    H = h + below;
  // the hill: a long back that climbs to a flat top and drops to the sea
  {
    const x0 = Math.round(w * 0.52),
      x1 = Math.round(w * 0.99),
      col = 0x6a5a8c,
      dk = mix(col, INK, 0.22),
      lt = mix(col, GLOW, 0.4);
    const topAt = (x: number): number => {
      const t = (x - x0) / (x1 - x0),
        k = t < 0.52 ? Math.sin((t / 0.52) * (Math.PI / 2)) : t < 0.66 ? 1 : Math.cos(((t - 0.66) / 0.34) * (Math.PI / 2));
      return Math.round(104 - 58 * Math.pow(k, 1.3));
    };
    for (let x = x0; x < x1; x++) {
      const top = topAt(x);
      for (let y = top; y < H; y++)
        p.set(
          x,
          y,
          y === top ? lt : (x * 7 + y * 13) % 17 === 0 ? dk : y < top + 5 && bayer(x, y) < 0.3 ? lt : (x * 3 + y * 5) % 23 === 0 ? lt : col,
        );
    }
    // houses up its side: a few pale specks
    for (let i = 0; i < 26; i++) {
      const x = r.int(x0 + 20, x1 - 30),
        y = topAt(x) + r.int(10, 44);
      p.rect(x, y, r.int(2, 4), 2, mix(0xe8c8a8, HAZE, 0.3));
    }
    // the fort on its shoulder
    const fx = Math.round(x0 + (x1 - x0) * 0.36),
      fy = topAt(fx + 12),
      st = mix(0xc8a090, HAZE, 0.3);
    p.rect(fx, fy - 6, 26, 8, st);
    p.rect(fx, fy - 6, 26, 1, mix(st, GLOW, 0.5));
    p.rect(fx + 19, fy - 12, 6, 6, st);
    p.rect(fx + 19, fy - 12, 6, 1, mix(st, GLOW, 0.5));
    p.rect(fx + 22, fy - 18, 1, 6, dk);
    // the mast: a needle with a ring of decks half-way up, a red lamp on top
    const mx = Math.round(x0 + (x1 - x0) * 0.6),
      my = topAt(mx),
      mc = 0x4a3a66;
    p.rect(mx, my - 44, 1, 44, mc);
    p.rect(mx - 1, my - 26, 3, 26, mc);
    p.rect(mx - 4, my - 30, 9, 2, mc);
    p.rect(mx - 3, my - 27, 7, 1, mc);
    p.rect(mx - 2, my - 34, 5, 1, mc);
    p.line(mx - 1, my - 26, mx - 5, my, mc);
    p.line(mx + 1, my - 26, mx + 5, my, mc);
    p.rect(mx - 1, my - 46, 3, 2, 0xff5a4a);
    p.set(mx, my - 46, 0xffc0a0);
  }
  // the towers by the shore: two plain slabs, one glass, one stone
  for (const [fx, top, bw, col] of [
    [0.4, 46, 15, 0x7a5a96],
    [0.445, 54, 17, 0x8a6490],
  ] as const) {
    const x = Math.round(fx * w),
      lt = mix(col, GLOW, 0.42);
    p.rect(x, top, bw, H - top, col);
    p.rect(x + bw - 2, top, 2, H - top, lt);
    p.rect(x, top, bw, 1, lt);
    p.rect(x, top, 1, H - top, mix(col, INK, 0.25));
    windows(p, x, top, bw, H, h, col, r, r2, 0.22, 4, 6, 2, 3);
  }
  // the church: a long nave, and spires that taper to a bud — still being built, so a crane stands over it
  {
    const cx = Math.round(w * 0.2),
      st = 0xa87a92,
      lt = mix(st, GLOW, 0.5),
      dk = mix(st, INK, 0.26),
      gold = 0xe8c060;
    const crane = mix(0xd8a040, HAZE, 0.3);
    p.rect(cx + 50, 16, 2, H - 16, crane);
    for (let y = 20; y < H; y += 6) p.line(cx + 50, y, cx + 51, y + 5, mix(crane, INK, 0.3));
    p.rect(cx + 18, 16, 68, 2, crane);
    p.line(cx + 51, 7, cx + 85, 16, crane);
    p.line(cx + 51, 7, cx + 20, 16, crane);
    p.rect(cx + 50, 7, 2, 9, crane);
    p.rect(cx + 18, 18, 7, 4, mix(crane, INK, 0.35)); // the counterweight
    p.rect(cx + 74, 18, 1, 22, mix(crane, INK, 0.35)); // the hook's cable
    p.rect(cx - 50, 92, 96, H - 92, st);
    p.rect(cx - 50, 92, 96, 1, lt);
    for (let x = cx - 46; x < cx + 44; x += 8) {
      p.rect(x, 98, 3, 12, dk);
      p.set(x + 1, 97, dk);
    }
    p.poly(
      [
        [cx - 14, 92],
        [cx, 70],
        [cx + 14, 92],
      ],
      st,
    );
    p.line(cx, 70, cx + 14, 92, lt);
    for (const [dx, top, bw] of [
      [-38, 46, 10],
      [-21, 28, 11],
      [21, 22, 11],
      [38, 40, 10],
      [-6, 54, 7],
      [7, 50, 7],
    ]) {
      const sx = cx + dx;
      for (let y = top; y < 104; y++) {
        const half = Math.min(bw / 2, 1 + (y - top) * 0.075),
          a = Math.round(sx - half),
          b = Math.round(sx + half);
        p.rect(a, y, b - a + 1, 1, st);
        p.set(b, y, lt);
        p.set(a, y, dk);
        if (y > top + 12 && (y - top) % 9 < 4 && half > 2) p.set(sx, y, dk); // the slots a spire is pierced with
      }
      p.rect(sx - 1, top - 3, 3, 3, gold);
      p.set(sx, top - 4, gold);
      p.set(sx + 1, top - 3, 0xfff0b0);
    }
  }
  // the low town in front of them all
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(30, 62)),
      top = h - r.int(40, 62),
      col = mix(r.pick([0xb88a8e, 0xa87a8a, 0xc4988e, 0xb4849a]), HAZE, 0.15);
    p.rect(x, top, bw, H - top, col);
    p.rect(x, top, bw, 1, mix(col, GLOW, 0.45));
    if (r.next() < 0.4) p.rect(x, top + 1, bw, 1, mix(0xb85a4a, HAZE, 0.25)); // a tiled eave
    p.rect(x + bw - 1, top, 1, H - top, mix(col, 0xffa070, 0.3));
    p.rect(x, top, 1, H - top, mix(col, INK, 0.25));
    windows(p, x, top, bw, H, h, col, r, r2, 0.24, 6, 7, 3, 3);
    x += bw;
  }
  return settle(p);
}

/** A palm: a leaning trunk and a crown of drooping fronds. */
function palm(p: Pix, cx: number, base: number, hgt: number, col: number, lean = 3): void {
  const dk = mix(col, INK, 0.3),
    lt = mix(col, GLOW, 0.3),
    tx = cx + lean,
    ty = base - hgt;
  for (let y = 0; y < hgt; y++) {
    const x = Math.round(cx + lean * Math.pow(y / hgt, 2));
    p.rect(x, base - y, 2, 1, y % 4 === 0 ? col : dk);
  }
  for (const [dx, dy, droop] of [
    [-15, -3, 9],
    [-11, -9, 5],
    [-4, -12, 2],
    [5, -12, 2],
    [12, -8, 5],
    [16, -2, 9],
    [-9, 1, 10],
    [10, 2, 10],
  ]) {
    const n = Math.max(Math.abs(dx), 8);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = Math.round(tx + dx * t),
        y = Math.round(ty + dy * Math.sin(t * Math.PI * 0.6) * 1.2 + droop * t * t);
      p.set(x, y, dy < -8 && t > 0.3 ? lt : col);
      p.set(x, y + 1, dk);
    }
  }
  p.rect(tx - 1, ty - 1, 4, 3, dk);
}
/** A cypress: a tall dark flame of a tree. */
function cypress(p: Pix, cx: number, base: number, hgt: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    lt = mix(col, GLOW, 0.26);
  for (let y = 0; y < hgt; y++) {
    const t = y / hgt,
      half = Math.max(0, Math.round(4.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) + 0.4));
    for (let x = -half; x <= half; x++) {
      const px = cx + x,
        py = base - hgt + y;
      p.set(px, py, x >= half - 1 && half > 1 ? lt : (px * 5 + py * 9) % 7 === 0 ? dk : col);
    }
  }
  p.rect(cx, base - 4, 1, 4, dk);
}

/** Mid: apartment blocks with a cut corner, shuttered windows over little balconies, terracotta cornices; palms and cypresses in the gaps. */
export function bcnMid(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(331),
    r2 = new Rng(1331),
    H = h + below,
    tree = 0x3e4460;
  // trees first: the blocks stand in front of their trunks
  for (let x = r.int(20, 60), k = 0; x < w - 30; x += r.int(96, 176), k++) {
    if (k % 3 === 2) for (let i = 0; i < 3; i++) cypress(p, x + i * 11, 84, r.int(40, 58), tree);
    else palm(p, x, 84, r.int(48, 66), tree, k % 2 ? 4 : -3);
  }
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(56, 98)),
      top = r.int(52, 82),
      col = mix(r.pick([0xd8a47a, 0xe0b68e, 0xc8886e, 0xd49888, 0xc8a698, 0xb89a8e]), HAZE, 0.22),
      dk = mix(col, INK, 0.3),
      right = x + bw,
      CH = 9; // the cut corner: a narrow face that catches the last light
    p.rect(x, top, bw, H - top, col);
    p.rect(right - CH, top, CH, H - top, mix(col, 0xffa878, 0.34));
    p.rect(right - CH, top, 1, H - top, mix(col, INK, 0.16));
    p.rect(x, top, 1, H - top, dk);
    // cornice: a pale lip, a course of terracotta under it
    p.rect(x - 1, top - 1, bw + 2, 2, mix(col, GLOW, 0.5));
    p.rect(x, top + 1, bw, 2, mix(0xb8543a, HAZE, 0.25));
    p.rect(x, top + 3, bw, 1, dk);
    for (let wy = top + 9; wy < H - 4; wy += 14) {
      for (let wx = x + 6; wx < right - CH - 8; wx += 12) {
        const lit = (wy < h - 4 ? r : r2).next() < 0.26,
          sh = mix((wx + wy) % 3 ? 0x3e7a6a : 0x4a5e8a, HAZE, 0.3);
        p.rect(wx, wy, 4, 8, lit ? (r.next() < 0.5 ? 0xffe9a8 : 0xffb85a) : mix(col, INK, 0.34));
        if (lit) p.rect(wx, wy, 4, 1, 0xfff6d8);
        p.rect(wx - 1, wy, 1, 8, sh);
        p.rect(wx + 4, wy, 1, 8, sh); // shutters folded back
        p.rect(wx - 2, wy + 8, 8, 1, dk);
        p.set(wx - 2, wy + 6, dk);
        p.set(wx + 5, wy + 6, dk);
        p.set(wx - 2, wy + 7, dk);
        p.set(wx + 5, wy + 7, dk); // a balcony: its floor and the ends of its rail
      }
      // one window on the cut corner
      const cl = (wy < h - 4 ? r : r2).next() < 0.3;
      p.rect(right - CH + 3, wy, 3, 8, cl ? 0xffd98a : mix(col, INK, 0.3));
    }
    const deco = r.next();
    if (deco < 0.2 && bw > 40) {
      // a water tank on legs
      const tx = x + r.int(6, Math.max(7, bw - 22)),
        tc = mix(0x9a8a9a, HAZE, 0.3);
      p.rect(tx, top - 13, 12, 9, tc);
      p.rect(tx + 1, top - 15, 10, 2, tc);
      p.rect(tx, top - 13, 12, 1, mix(tc, GLOW, 0.4));
      p.rect(tx + 1, top - 4, 1, 3, dk);
      p.rect(tx + 10, top - 4, 1, 3, dk);
    } else if (deco < 0.38) {
      const ax = x + r.int(5, Math.max(6, bw - 8));
      p.rect(ax, top - 16, 1, 15, dk);
      p.rect(ax - 3, top - 14, 7, 1, dk);
      p.rect(ax - 2, top - 11, 5, 1, dk); // an aerial
    } else if (deco < 0.56 && bw > 50) {
      // washing strung across the roof
      const a = x + 6,
        b = right - CH - 4;
      p.rect(a, top - 12, 1, 11, dk);
      p.rect(b, top - 12, 1, 11, dk);
      for (let xx = a; xx <= b; xx++) {
        const sag = Math.round(2 * Math.sin((Math.PI * (xx - a)) / (b - a)));
        p.set(xx, top - 11 + sag, dk);
        if ((xx - a) % 7 === 3 && xx < b - 3)
          p.rect(xx, top - 10 + sag, 3, 4, mix([0xf2ead8, 0xd86a5a, 0x6a9ac8, 0xe8c460][((xx - a) / 7) & 3], HAZE, 0.25));
      }
    } else if (deco < 0.72 && bw > 44) {
      // a room on the roof, its window lit
      const hx = x + r.int(4, Math.max(5, bw - 30));
      p.rect(hx, top - 12, 20, 11, mix(col, INK, 0.12));
      p.rect(hx - 1, top - 13, 22, 2, mix(0xb8543a, HAZE, 0.25));
      p.rect(hx + 12, top - 9, 4, 5, 0xffd98a);
    }
    x = right + (r.next() < 0.34 ? r.int(5, 14) : 0);
  }
  return settle(p);
}

/**
 * The block behind the street: the backs of low stucco houses shoulder to shoulder, no gaps (it closes the world off behind
 * the wall, like New York's). Tall shuttered windows over iron balconies, tiled eaves, and on the roofs washing lines,
 * water tanks and the crowns of palms.
 */
export function bcnNear(w: number, h: number, roofs: number, seed: number): Pix {
  const p = new Pix(w, h),
    r = new Rng(seed);
  const tones = [0xd89c6c, 0xe4be8e, 0xc8785e, 0xd8969c, 0xe0ae6c, 0xc4a88e, 0xb86a58];
  const lots: [number, number, number][] = [];
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(58, 124));
    lots.push([x, bw, r.int(4, roofs)]);
    x += bw;
  }
  // a palm's crown showing over the lowest roofs
  for (const [x, bw, top] of lots)
    if (top > roofs * 0.6 && bw > 66 && x + bw < w - 30 && x > 30) palm(p, x + (bw >> 1), top + 18, 30, mix(0x3e6a52, HAZE, 0.35), 3);
  for (const [x, bw, top] of lots) {
    const col = mix(r.pick(tones), HAZE, 0.34),
      dk = mix(col, INK, 0.3),
      lt = mix(col, 0xffd0a0, 0.3),
      tile = mix(0xb8503a, HAZE, 0.3);
    p.rect(x, top, bw, h - top, col);
    for (let y = top + 3; y < h; y++)
      for (let i = 0; i < bw; i++) {
        const k = ((x + i) * 13 + y * 7) % 37;
        if (k === 0) p.set(x + i, y, lt);
        else if (k === 9) p.set(x + i, y, dk);
      } // stucco
    if (r.next() < 0.5) {
      // a tiled eave: rows of half-round tiles
      for (let y = 0; y < 5; y++)
        for (let i = -1; i <= bw; i++)
          p.set(x + i, top + y, (i + (y >> 1) * 2) % 4 === 0 ? mix(tile, INK, 0.35) : y === 0 ? mix(tile, GLOW, 0.35) : tile);
      p.rect(x, top + 5, bw, 1, dk);
    } else {
      p.rect(x, top, bw, 2, lt);
      p.rect(x, top + 2, bw, 1, dk);
    }
    p.rect(x, top, 1, h - top, dk);
    p.rect(x + bw - 1, top, 1, h - top, mix(col, 0xff9a70, 0.22));
    for (let wy = top + 14; wy < h - 20; wy += 31)
      for (let wx = x + 10; wx + 10 < x + bw - 8; wx += 24) {
        const lit = r.next() < 0.2,
          sh = mix(r.pick([0x3a7a6a, 0x4a5a8a, 0x7a4a3a]), HAZE, 0.3);
        p.rect(wx - 1, wy - 1, 12, 18, dk);
        p.rect(wx, wy, 10, 16, lit ? 0xf0c070 : 0x2c2244);
        if (lit) p.rect(wx, wy, 10, 3, 0xffe2a0);
        else p.rect(wx + 1, wy + 1, 2, 5, 0x4a3a6a);
        p.rect(wx + 5, wy, 1, 16, dk);
        p.rect(wx - 4, wy - 1, 3, 18, sh);
        p.rect(wx + 11, wy - 1, 3, 18, sh);
        for (let k = 0; k < 16; k += 3) {
          p.set(wx - 4, wy + k, mix(sh, INK, 0.3));
          p.set(wx + 11, wy + k, mix(sh, INK, 0.3));
        } // louvred shutters, folded back
        // the balcony: a stone lip, iron bars, a rail
        p.rect(wx - 6, wy + 17, 22, 2, lt);
        p.rect(wx - 6, wy + 19, 22, 1, dk);
        p.rect(wx - 6, wy + 9, 22, 1, 0x2e2638);
        for (let k = -6; k < 16; k += 3) p.rect(wx + k, wy + 10, 1, 7, 0x2e2638);
      }
    const k = r.int(0, 4),
      rx = x + r.int(8, Math.max(9, bw - 32));
    if (k === 0 && top > 20) {
      // a line of washing, post to post
      const a = x + 5,
        b = x + bw - 6;
      p.rect(a, top - 17, 1, 17, dk);
      p.rect(b, top - 17, 1, 17, dk);
      for (let xx = a; xx <= b; xx++) {
        const sag = Math.round(4 * Math.sin((Math.PI * (xx - a)) / (b - a)));
        p.set(xx, top - 16 + sag, dk);
        const j = Math.floor((xx - a) / 11);
        if ((xx - a) % 11 === 3 && xx < b - 8) {
          const c = mix([0xf2ead8, 0xd85a4a, 0x5a8ac8, 0xe8c050, 0xf2ead8][j % 5], HAZE, 0.22),
            cw = 5 + (j % 3),
            ch = 6 + ((j * 5) % 4);
          p.rect(xx, top - 15 + sag, cw, ch, c);
          p.rect(xx, top - 15 + sag + ch - 1, cw, 1, mix(c, INK, 0.25));
          p.rect(xx + cw - 1, top - 15 + sag, 1, ch, mix(c, INK, 0.15));
        }
      }
    } else if (k === 1 && top > 26) {
      // a water tank: a drum on a frame
      p.rect(rx + 3, top - 8, 2, 8, dk);
      p.rect(rx + 15, top - 8, 2, 8, dk);
      p.line(rx + 4, top - 8, rx + 15, top - 1, dk);
      p.rect(rx, top - 22, 20, 14, mix(0x9a8e9e, HAZE, 0.35));
      p.rect(rx + 16, top - 22, 4, 14, mix(0xc8b8b8, GLOW, 0.3));
      p.rect(rx, top - 16, 20, 1, dk);
      p.rect(rx + 1, top - 24, 18, 2, mix(0x9a8e9e, HAZE, 0.35));
      p.rect(rx + 3, top - 25, 14, 1, lt);
    } else if (k === 2 && top > 26) {
      p.rect(rx + 7, top - 26, 1, 26, dk);
      p.rect(rx + 3, top - 24, 9, 1, dk);
      p.rect(rx + 5, top - 20, 5, 1, dk);
    } // an aerial
    else if (k === 3 && top > 18) {
      // the stair's hut, a door in it
      p.rect(rx, top - 16, 22, 16, mix(col, INK, 0.1));
      p.rect(rx - 1, top - 18, 24, 3, tile);
      p.rect(rx - 1, top - 18, 24, 1, mix(tile, GLOW, 0.35));
      p.rect(rx + 13, top - 11, 6, 11, 0x2c2244);
      p.rect(rx + 3, top - 10, 5, 5, r.next() < 0.5 ? 0xf0c070 : 0x2c2244);
    }
  }
  return settle(p);
}

/** The tiles of the band along the wall, and of the mosaic panels. */
const TILES = [0x1c7ec0, 0xf4eedc, 0xe8c060, 0x2a9c8e];
const SHARDS = [0x1c7ec0, 0xffc83a, 0xe46e50, 0x2a9c8e, 0xf4eedc, 0x6a4c93, 0xe8a03a];
// the stucco's colours stay under what the re-lighting takes for a lamp (see `settle`), wall and all: red no higher than 204
const OCHRE = 0xcc9a54;

/** The stucco of one stretch of wall: flecked, a little stained toward its foot, on a course of stone blocks. */
function stucco(p: Pix, x: number, sw: number, h: number, col: number): void {
  const dk = mix(col, 0x8a4a2a, 0.26),
    lt = mix(col, 0xc8c0a0, 0.3),
    stone = 0xc8b494;
  for (let y = 0; y < h; y++)
    for (let xx = 0; xx < sw; xx++) {
      const k = ((x + xx) * 13 + y * 7) % 37;
      let c = k === 0 ? lt : k === 9 ? dk : col;
      if (y > h - 30 && bayer(x + xx, y) < (y - (h - 30)) / 70) c = mix(c, 0x8a4a2a, 0.14); // damp rising from the pavement
      if (y >= h - 13) {
        // the plinth: stone blocks
        const joint = y === h - 13 || (x + xx) % 26 === 0;
        c = joint
          ? mix(stone, INK, 0.32)
          : y === h - 12
            ? mix(stone, 0xffffff, 0.3)
            : ((x + xx) * 11 + y * 17) % 41 === 0
              ? mix(stone, 0x8a6a4a, 0.3)
              : stone;
      }
      p.set(x + xx, y, c);
    }
}
/** The top of the wall: a pale coping and a band of glazed tiles under it, each with a boss in the next colour along. */
function tileBand(p: Pix, x: number, sw: number): void {
  p.rect(x, 0, sw, 3, 0xf4e6c4);
  p.rect(x, 3, sw, 1, 0x7a5a4a);
  for (let xx = 0; xx < sw; xx++) {
    const gx = x + xx,
      t = Math.floor(gx / 8),
      u = gx % 8,
      c = TILES[t & 3];
    for (let y = 0; y < 7; y++) {
      const boss = u >= 3 && u <= 4 && y >= 2 && y <= 4,
        corner = (u === 0 || u === 7) && (y === 0 || y === 6);
      p.set(
        gx,
        4 + y,
        u === 0 ? mix(c, INK, 0.4) : boss ? TILES[(t + 1) & 3] : corner ? mix(c, INK, 0.2) : y === 0 ? mix(c, 0xffffff, 0.35) : c,
      );
    }
  }
  p.rect(x, 11, sw, 1, 0x7a5a4a);
  p.rect(x, 12, sw, 1, mix(OCHRE, INK, 0.25));
}

/**
 * The wall behind the pavement: an ochre arcade, stretches of plain and painted stucco, a mosaic panel, a passage through
 * to a courtyard — all under one band of tile. The arches are lit from inside, which is what the night stage is lit by.
 * The kinds it reports are the ones the game already knows, for what they mean to the pieces sprayed on afterwards
 * (`graffitiWall`): 'mural' is a stretch nothing is sprayed on (the arcade, the mosaic), 'stucco' takes a small piece,
 * 'limestone' (here: a long plain stretch of stucco) a big one.
 */
export function bcnWall(w: number, h: number): { pix: Pix; segs: WallSeg[] } {
  const p = new Pix(w, h),
    r = new Rng(43),
    segs: WallSeg[] = [];
  type Kind = 'arcade' | 'plain' | 'painted' | 'mosaic' | 'passage';
  const order: Kind[] = [
    'arcade',
    'plain',
    'passage',
    'painted',
    'arcade',
    'mosaic',
    'plain',
    'painted',
    'passage',
    'arcade',
    'plain',
    'painted',
  ];
  const AS: Record<Kind, WallSeg['kind']> = { arcade: 'mural', plain: 'limestone', painted: 'stucco', mosaic: 'mural', passage: 'alley' };
  const paints = [0xcca46c, 0xc88a72, 0xccb480, 0xc89a86];
  let painted = 0,
    mosaics = 0;
  for (let x = 0, i = 0; x < w; i++) {
    const kind = order[i % order.length],
      sw = Math.min(
        w - x,
        kind === 'arcade'
          ? i % 8 === 0
            ? 312
            : 208
          : kind === 'mosaic'
            ? 176
            : kind === 'passage'
              ? 76
              : kind === 'painted'
                ? r.int(150, 210)
                : r.int(230, 300),
      );
    segs.push({ x, w: sw, kind: AS[kind] });
    if (kind === 'passage') {
      // a passage through to a courtyard: each neighbour's side running back into shade, an orange tree in a pot, washing overhead
      for (let d = 0; d < 9; d++) {
        const c = mix(0xb88a62, 0x2c1a34, d / 8);
        p.rect(x + d, 2 + d, 1, h - 2 - d, c);
        p.rect(x + sw - 1 - d, 2 + d, 1, h - 2 - d, c);
      }
      for (let y = h - 10; y < h; y++)
        for (let xx = 9; xx < sw - 9; xx++) if (bayer(xx, y) < (y - (h - 10)) / 12) p.set(x + xx, y, 0x2c1a34);
      const cx = x + 26,
        pot = 0xc8643c;
      p.rect(cx - 9, h - 18, 18, 18, INK);
      p.rect(cx - 8, h - 17, 16, 16, pot);
      p.rect(cx - 9, h - 19, 18, 3, mix(pot, 0xffffff, 0.25));
      p.rect(cx - 8, h - 5, 16, 4, mix(pot, INK, 0.3));
      p.rect(cx - 1, h - 36, 2, 18, 0x5a3a2a);
      p.disc(cx, h - 44, 13, 11, 0x2f7a4a);
      p.disc(cx - 4, h - 47, 7, 6, 0x3e8e56);
      for (const [dx, dy] of [
        [-6, -42],
        [4, -47],
        [7, -39],
        [-1, -36],
        [-9, -48],
      ]) {
        p.rect(cx + dx, h + dy, 2, 2, 0xff9a2a);
        p.set(cx + dx, h + dy, 0xffd070);
      }
      for (let xx = 9; xx < sw - 9; xx++) {
        const sag = Math.round(5 * Math.sin((Math.PI * (xx - 9)) / (sw - 18)));
        p.set(x + xx, 13 + sag, 0x3a2a3a);
        if (xx % 12 === 4 && xx < sw - 18)
          p.rect(x + xx, 14 + sag, 7, 8 + (xx % 5), [0xf2ead8, 0xd85a4a, 0x5a8ac8, 0xe8c050][(xx >> 2) & 3]);
      }
      x += sw;
      continue;
    }
    const col = kind === 'painted' ? paints[painted++ % paints.length] : OCHRE;
    stucco(p, x, sw, h, col);
    tileBand(p, x, sw);
    p.rect(x, 0, 1, h, 0x7a5a4a);
    if (kind === 'arcade') {
      // bays of 104: a pier, an arch on stone imposts, a pier. Inside: shade, and a doorway with the lamp on
      const stone = 0xf0d8a8,
        shade = 0x4a2c34;
      for (let bx = x; bx + 104 <= x + sw; bx += 104) {
        const cx = bx + 52,
          spring = 50,
          RX = 33,
          RY = 26;
        for (let y = spring - RY - 5; y < h; y++)
          for (let xx = -RX - 5; xx <= RX + 5; xx++) {
            const inside = y >= spring ? Math.abs(xx) <= RX : (xx * xx) / (RX * RX) + ((y - spring) * (y - spring)) / (RY * RY) <= 1,
              ring =
                y >= spring
                  ? Math.abs(xx) <= RX + 4
                  : (xx * xx) / ((RX + 4) * (RX + 4)) + ((y - spring) * (y - spring)) / ((RY + 4) * (RY + 4)) <= 1;
            if (inside) {
              const deep = Math.min(1, (spring + 24 - y) / 60);
              p.set(cx + xx, y, bayer(cx + xx, y) < deep * 0.7 ? mix(shade, INK, 0.45) : shade);
            } else if (ring && y < h - 13) {
              // the arch's stones, a joint every few
              const a = y >= spring ? y : Math.round(Math.atan2(spring - y, xx) * 14);
              p.set(cx + xx, y, a % 7 === 0 ? mix(stone, INK, 0.3) : xx < 0 ? mix(stone, 0xffffff, 0.2) : stone);
            }
          }
        for (const s of [-1, 1]) p.rect(cx + s * (RX + 2) - 4, spring - 1, 8, 3, mix(stone, 0xffffff, 0.35)); // imposts
        for (const s of [-1, 1]) p.rect(cx + s * (RX + 2) - 4, spring + 2, 8, 1, mix(stone, INK, 0.3));
        // the doorway at the back, and the light it throws on the floor
        const dx = cx - 9 + (((bx / 104) | 0) % 2 ? 8 : -8);
        p.rect(dx - 1, 54, 20, h - 54, mix(shade, INK, 0.5));
        p.rect(dx, 55, 18, h - 55, 0xffc060);
        p.rect(dx, 55, 18, 3, 0xffe9a8);
        p.rect(dx + 8, 55, 1, h - 55, 0xd88a3a);
        p.rect(dx, 72, 18, 1, 0xd88a3a);
        for (let y = h - 8; y < h; y++)
          for (let xx = -8; xx < 26; xx++) if (bayer(dx + xx, y) < 0.3 && (xx < 0 || xx >= 18)) p.set(dx + xx, y, 0xb8703a);
        // a lantern hung from the crown
        p.rect(cx, spring - RY, 1, 7, INK);
        p.rect(cx - 2, spring - RY + 7, 5, 6, INK);
        p.rect(cx - 1, spring - RY + 8, 3, 4, 0xffe9a8);
        // a medallion of tile on the pier between two arches
        if (bx > x) {
          p.rect(bx - 5, 22, 10, 10, 0x7a5a4a);
          for (let yy = 0; yy < 8; yy++)
            for (let xx = 0; xx < 8; xx++) p.set(bx - 4 + xx, 23 + yy, TILES[((xx >> 2) + (yy >> 2) * 3 + (bx >> 3)) & 3]);
        }
      }
    } else if (kind === 'mosaic') {
      // a panel of broken tile, set in a frame: shards of every colour, pale grout between, and one big simple picture in white
      const mx = x + 12,
        mw = sw - 24,
        my = 18,
        mh = 60,
        n = mosaics++;
      for (let yy = 0; yy < mh; yy++)
        for (let xx = 0; xx < mw; xx++) {
          const gx = mx + xx,
            gy = my + yy,
            cell = ((gx + (((gy / 5) | 0) % 2) * 3) / 6) | 0,
            hsh = ((cell * 73856093) ^ (((gy / 5) | 0) * 19349663) ^ (n * 83492791)) >>> 0,
            grout = gy % 5 === 0 || (gx + (((gy / 5) | 0) % 2) * 3) % 6 === 0 || (gx * 3 + gy * 7) % 23 === 0;
          p.set(
            gx,
            gy,
            grout ? 0xd8d0c0 : hsh % 9 === 0 ? mix(SHARDS[hsh % SHARDS.length], 0xffffff, 0.3) : SHARDS[(hsh >> 3) % SHARDS.length],
          );
        }
      if (n % 2 === 0) {
        // a sun over waves
        p.disc(mx + mw * 0.7, my + 20, 12, 12, 0xfff4d0);
        for (let a = 0; a < 10; a++)
          p.line(
            mx + mw * 0.7 + Math.cos(a * 0.628) * 15,
            my + 20 + Math.sin(a * 0.628) * 15,
            mx + mw * 0.7 + Math.cos(a * 0.628) * 20,
            my + 20 + Math.sin(a * 0.628) * 20,
            0xfff4d0,
          );
        for (let k = 0; k < 2; k++)
          for (let xx = 0; xx < mw; xx++) p.rect(mx + xx, my + mh - 10 - k * 11 + Math.round(Math.sin(xx / 9 + k * 2) * 3), 1, 2, 0xfff4d0);
      } else {
        // a lizard, more or less: a long S of a body with four feet
        for (let t = 0; t < 110; t++) {
          const bx = mx + 20 + t,
            by = my + 30 + Math.round(Math.sin(t / 14) * 11),
            th = t < 14 ? 3 + t / 5 : t > 84 ? Math.max(1, (110 - t) / 6) : 5;
          p.rect(bx, by - Math.round(th / 2), 1, Math.round(th), 0xfff4d0);
          if (t === 30 || t === 70) {
            p.line(bx, by, bx - 5, by + 12, 0xfff4d0);
            p.line(bx, by, bx + 6, by - 12, 0xfff4d0);
          }
        }
        p.rect(mx + 22, my + 28, 2, 2, INK);
      }
      p.rect(mx - 2, my - 2, mw + 4, 2, 0x6a4a3a);
      p.rect(mx - 2, my + mh, mw + 4, 2, 0x6a4a3a);
      p.rect(mx - 2, my, 2, mh, 0x6a4a3a);
      p.rect(mx + mw, my, 2, mh, 0x6a4a3a);
    } else if (kind === 'painted') {
      // a tall window behind louvred shutters, a little iron balcony of flowers under it
      const wx = x + Math.round(sw / 2) - 14,
        wy = 24,
        sh = [0x3a7a6a, 0x4a5e8a, 0x7a4a3a][painted % 3];
      p.rect(wx - 5, wy - 5, 38, 46, 0xf4e6c4);
      p.rect(wx - 5, wy - 5, 38, 1, 0xffffff);
      p.rect(wx - 2, wy - 2, 32, 40, 0x3a2a3a);
      for (const s of [0, 15]) {
        p.rect(wx + s, wy, 13, 36, sh);
        for (let yy = 2; yy < 36; yy += 3) p.rect(wx + s + 1, wy + yy, 11, 1, mix(sh, INK, 0.35));
        p.rect(wx + s, wy, 1, 36, mix(sh, 0xffffff, 0.25));
      }
      p.rect(wx - 10, wy + 40, 48, 3, 0xf4e6c4);
      p.rect(wx - 10, wy + 43, 48, 1, 0x7a5a4a);
      p.rect(wx - 10, wy + 28, 48, 1, 0x2e2638);
      for (let k = -10; k < 38; k += 4) p.rect(wx + k, wy + 29, 1, 11, 0x2e2638);
      for (let k = -7; k < 36; k += 6) {
        p.disc(wx + k, wy + 27, 3, 2.5, 0x2f7a4a);
        p.set(wx + k, wy + 25, [0xe63946, 0xffd23f, 0xf5f5f5][(((k + 7) / 6) % 3) | 0]);
      }
    } else {
      // a long plain stretch: a downpipe, a wall lamp, and a string of bulbs under the tiles
      p.rect(x + sw - 14, 13, 3, h - 26, 0x7a6a62);
      p.rect(x + sw - 14, 13, 1, h - 26, 0xa8988c);
      for (let y = 30; y < h - 14; y += 26) p.rect(x + sw - 15, y, 5, 2, 0x5a4a46);
      p.rect(x + 12, 26, 2, 5, 0x2e2638);
      p.rect(x + 9, 31, 8, 8, 0x2e2638);
      p.rect(x + 10, 32, 6, 6, 0xffe9a8);
    }
    if (kind === 'plain' || kind === 'painted')
      for (let xx = 4; xx < sw - 4; xx++) {
        const span = 58,
          t = ((xx - 4) % span) / span,
          sag = Math.round(4 * Math.sin(Math.PI * t));
        p.set(x + xx, 14 + sag, 0x4a3a4a);
        if ((xx - 4) % 8 === 4) {
          p.set(x + xx, 15 + sag, 0xfff0b0);
          p.set(x + xx, 16 + sag, [0xffb85a, 0xff6a5a, 0x6ac8e8, 0x8ae08a][((xx - 4) >> 3) & 3]);
        }
      }
    x += sw;
  }
  return { pix: p, segs };
}

/** Pale stone, laid in small tiles; a dark road. */
export const BCN_STREET: StreetPal = {
  line: 0xf6eedc,
  slab: 0xe6dcc8,
  joint: 0xb8aa92,
  speck: 0xd6cab4,
  lip: 0xf2ead8,
  face: 0xb0a290,
  road: 0x54505e,
  roadLt: 0x64606e,
  roadDk: 0x44404e,
  lane: 0xf0d060,
  laneDk: 0xb0903a,
  tile: 20,
  band: [0x2a8a86, 0x2a5a9a, 0xb88a40, 0xf0e8d8, 0xc05a3a, 0x2a8a86, 0xf0e8d8],
};

export const BCN_LOOK: CityLook = {
  etch: 'tile',
  haze: HAZE,
  hazeK: 0.5,
  // red and cream awnings on every front; the names are in the sign font's letters
  shops: [
    { name: 'TAPAS', paint: 0xc8923e, stripe: 0xd62839, neon: 0xfff0c8 },
    { name: 'FORN', paint: 0xc0643c, stripe: 0xb8283a, neon: 0xffd23f },
    { name: 'KIOSC', paint: 0x3e8a86, stripe: 0xe04a3a, neon: 0xffd23f },
    { name: 'GELAT', paint: 0xd890a0, stripe: 0xc8303e, neon: 0xf5f5f5 },
    { name: 'BODEGA', paint: 0x6a84a8, stripe: 0xd63a4a, neon: 0xfff0c8 },
  ],
  blocks: [0xc4946c, 0xd8c4a4, 0xc0826a, 0xd09ca0, 0xb8a484],
  trim: 0xf4e8d0,
  ledge: 0xe4e0ea, // marble
  bricks: [0xc8603a, 0x2a7ab0, 0xe8c060],
  street: BCN_STREET,
  iron: 0x3a3442,
  // T-41b: its own apartment block (stucco, shutters, iron balconies), and the bench, café table and menu board (art/bcnStreet.ts)
  block: BCN_BLOCK,
  plazaDecor: bcnPlaza,
  plazaUnit: PLAZA_UNIT,
  lane: bcnLane,
  laneUnit: LANE_UNIT,
  dress: bcnDress,
};
