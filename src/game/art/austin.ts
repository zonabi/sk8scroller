import { Rng } from '../../core/rng';
import { INK, Pix, bayer, mix } from './pixel';
import type { CityLook, StreetPal, WallSeg } from './world';

/**
 * T-18: Austin's backdrop — warm dusk, a low skyline, limestone and painted walls. Same layers and the same sizes as
 * New York's (`world.ts`: sky · far · mid · the block behind · wall · street), so the game lays them out identically.
 * Everything here is made up: no real building, brand, name or logo. The landmarks are kinds of thing (a domed statehouse,
 * a lattice light tower), drawn loosely.
 */

/** Dusk hangs over everything that stands back from the street. */
const HAZE = 0x6a3458;

export function atxSky(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(31);
  // the warm colours sit high: the wall and the block behind hide the lower half of the sky
  const stops: [number, number][] = [
    [0, 0x33286e],
    [0.14, 0x6a3486],
    [0.28, 0xc04a7a],
    [0.4, 0xf0705a],
    [0.52, 0xff9a48],
    [0.7, 0xffc260],
    [1, 0xffe08a],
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
  for (let i = 0; i < 26; i++) p.set(r.int(0, w), r.int(0, h * 0.12), r.next() < 0.3 ? 0xffffff : 0xc8a8e0); // the first stars
  // a big low sun, banded where it sinks
  const sx = Math.round(w * 0.33),
    sy = Math.round(h * 0.47),
    R = 46;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      if (x * x + y * y > R * R) continue;
      if (y > 8 && (y - 8) % 8 < Math.min(4, 1 + (y - 8) / 10)) continue;
      p.set(sx + x, sy + y, y < -R * 0.35 ? 0xfff8d0 : y < R * 0.15 ? 0xffec9a : 0xffd070);
    }
  // long flat streaks of cloud, lit from under
  for (let i = 0; i < 7; i++) {
    const cx = r.int(0, w),
      cy = r.int(h * 0.1, h * 0.4),
      len = r.int(50, 130);
    for (let x = 0; x < len; x++) {
      const t = Math.sin((Math.PI * x) / len),
        th = Math.max(1, Math.round(t * 3));
      for (let y = 0; y < th; y++) {
        const px = (cx + x) % w;
        if ((px - sx) ** 2 + (cy + y - sy) ** 2 > (R + 3) ** 2)
          p.set(px, cy + y, y === th - 1 ? 0xffb07a : cy < h * 0.2 ? 0x9a4a8e : 0xd8607e);
      }
    }
  }
  // the bats, out at dusk: a ribbon of specks drifting up and across
  for (let i = 0; i < 80; i++) {
    const x = Math.round(w * 0.5 + i * (w * 0.0058) + r.int(-4, 4)),
      y = Math.round(h * 0.2 - i * 0.42 + Math.sin(i / 8) * 12 + r.int(-5, 5));
    p.set(x, y, INK);
    if (i % 2) {
      p.set(x - 1, y - 1, INK);
      p.set(x + 1, y - 1, INK);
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

/** Far: a low haze of rooftops, a handful of glass towers, a domed statehouse and a lattice light tower. */
export function atxFar(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(211),
    r2 = new Rng(1211),
    H = h + below;
  const glass = [0x7a4f92, 0x6c4a8c, 0x86569a];
  // glass towers, each with its own crown
  for (const [fx, top, bw, crown] of [
    [0.06, 44, 24, 0],
    [0.17, 26, 20, 1],
    [0.6, 34, 26, 2],
    [0.71, 18, 22, 1],
    [0.8, 50, 28, 0],
    [0.93, 38, 20, 2],
  ] as const) {
    const x = Math.round(fx * w),
      col = glass[(x >> 3) % glass.length],
      lt = mix(col, 0xffb07a, 0.4);
    p.rect(x, top, bw, H - top, col);
    for (let i = 3; i < bw - 1; i += 4) p.rect(x + i, top + 2, 1, H - top - 2, mix(col, INK, 0.14)); // mullions
    p.rect(x + bw - 2, top, 2, H - top, lt);
    p.rect(x, top, bw, 1, lt); // the side the sun is on
    if (crown === 1) {
      p.rect(x + 4, top - 6, bw - 8, 6, col);
      p.rect(x + (bw >> 1), top - 18, 1, 12, mix(col, INK, 0.2));
      p.rect(x + 4, top - 6, bw - 8, 1, lt);
    } else if (crown === 2)
      for (let i = 0; i < bw; i++) p.rect(x + i, top - Math.round((i * 8) / bw), 1, Math.round((i * 8) / bw) + 1, i > bw - 3 ? lt : col);
    windows(p, x, top, bw, H, h, col, r, r2, 0.2, 5, 7, 2, 3);
  }
  // the statehouse: wings, a drum and a dome with a lantern on top, pale stone going pink in the last light
  {
    const cx = Math.round(w * 0.42),
      st = 0xb07e96,
      lt = mix(st, 0xffc890, 0.45),
      dk = mix(st, INK, 0.22);
    p.rect(cx - 44, 84, 88, H - 84, st);
    p.rect(cx - 44, 84, 88, 2, lt);
    for (let x = cx - 40; x < cx + 40; x += 7) p.rect(x, 90, 2, H - 90, dk); // a colonnade
    p.rect(cx - 24, 66, 48, 20, st);
    p.rect(cx - 24, 66, 48, 1, lt);
    for (let x = cx - 21; x < cx + 22; x += 6) p.rect(x, 70, 2, 14, dk);
    p.rect(cx - 15, 50, 30, 17, st);
    for (let x = cx - 13; x < cx + 14; x += 5) p.rect(x, 53, 2, 12, dk); // the drum
    for (let y = -18; y <= 0; y++)
      for (let x = -15; x <= 15; x++) if ((x * x) / 225 + (y * y) / 324 <= 1) p.set(cx + x, 50 + y, x > 7 ? lt : x < -9 ? dk : st);
    p.rect(cx - 3, 24, 6, 9, st);
    p.rect(cx - 3, 24, 6, 1, lt);
    p.rect(cx - 1, 15, 2, 9, st);
    p.set(cx, 13, lt);
  }
  // the light tower: a thin lattice mast with a ring of lamps at the top
  {
    const cx = Math.round(w * 0.27),
      c = 0x4a3660;
    p.rect(cx, 8, 1, H - 8, c);
    for (let y = 10; y < H; y++) {
      const sp = Math.round((y - 10) * 0.085);
      p.set(cx - sp, y, c);
      p.set(cx + sp, y, c);
      if (y % 14 === 0) p.rect(cx - sp, y, sp * 2 + 1, 1, c);
    }
    p.rect(cx - 7, 7, 15, 1, c);
    for (let i = -3; i <= 3; i++) p.rect(cx + i * 2, 5, 1, 2, 0xdff0ff);
  }
  // the low town in front of them all
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(30, 62)),
      top = h - r.int(46, 72),
      col = mix(r.pick([0x9a6a86, 0x8e5e80, 0xa67688]), HAZE, 0.15);
    p.rect(x, top, bw, H - top, col);
    p.rect(x, top, bw, 1, mix(col, 0xffc890, 0.4));
    p.rect(x + bw - 1, top, 1, H - top, mix(col, 0xffa070, 0.3));
    p.rect(x, top, 1, H - top, mix(col, INK, 0.25));
    windows(p, x, top, bw, H, h, col, r, r2, 0.24, 6, 7, 3, 3);
    x += bw;
  }
  return p;
}

/** A live oak: a wide, low, dark crown on a short forked trunk. */
function oak(p: Pix, cx: number, base: number, rx: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    lt = mix(col, 0xffb060, 0.28);
  p.rect(cx - 1, base - rx, 3, rx, dk);
  p.line(cx, base - rx + 4, cx - rx * 0.6, base - rx - 2, dk);
  p.line(cx + 1, base - rx + 4, cx + rx * 0.6, base - rx - 3, dk);
  for (const [dx, dy, s] of [
    [-0.55, 0, 0.62],
    [0.5, -0.05, 0.66],
    [0, -0.3, 0.8],
    [-0.2, 0.1, 0.5],
    [0.25, 0.12, 0.5],
  ]) {
    const bx = cx + dx * rx,
      by = base - rx * 1.15 + dy * rx,
      rr = rx * s;
    for (let y = Math.floor(-rr * 0.62); y <= rr * 0.5; y++)
      for (let x = Math.floor(-rr); x <= rr; x++)
        if ((x * x) / (rr * rr) + (y * y) / (rr * rr * 0.36) <= 1)
          p.set(
            bx + x,
            by + y,
            y < -rr * 0.3 && x > -rr * 0.2 && bayer(Math.round(bx + x), Math.round(by + y)) < 0.5
              ? lt
              : (Math.round(bx + x) * 5 + Math.round(by + y) * 9) % 11 === 0
                ? dk
                : col,
          );
  }
}
/** One clump of leaves: a flattened blob, lit on its upper right like the oak's, with a few dark flecks. */
function clump(p: Pix, bx: number, by: number, rx: number, ry: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    lt = mix(col, 0xffb060, 0.28);
  for (let y = Math.floor(-ry); y <= ry; y++)
    for (let x = Math.floor(-rx); x <= rx; x++)
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) {
        const px = Math.round(bx + x),
          py = Math.round(by + y);
        p.set(px, py, y < -ry * 0.35 && x > -rx * 0.2 && bayer(px, py) < 0.5 ? lt : (px * 5 + py * 9) % 11 === 0 ? dk : col);
      }
}
/** A pecan: the tall tree of an Austin yard — a straight trunk and a high, full crown, taller than it is wide. */
function pecan(p: Pix, cx: number, base: number, hgt: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    top = base - hgt;
  p.rect(cx - 1, top + 14, 3, hgt - 14, dk);
  p.line(cx, top + 30, cx - 9, top + 20, dk);
  p.line(cx + 1, top + 28, cx + 10, top + 19, dk);
  for (const [dx, dy, rx, ry] of [
    [-9, 24, 10, 7],
    [10, 22, 10, 7],
    [-11, 14, 9, 7],
    [11, 12, 9, 7],
    [0, 18, 12, 9],
    [-4, 6, 10, 7],
    [6, 4, 8, 6],
    [1, -1, 7, 5],
  ])
    clump(p, cx + dx, top + 6 + dy, rx, ry, col);
}
/** A cedar elm: slimmer than the pecan, its crown in loose tiers with the trunk showing between them. */
function cedarElm(p: Pix, cx: number, base: number, hgt: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    top = base - hgt;
  p.rect(cx, top + 8, 2, hgt - 8, dk);
  for (const [dx, dy, rx, ry] of [
    [-6, 32, 9, 5],
    [7, 30, 8, 5],
    [-5, 22, 8, 5],
    [6, 19, 8, 5],
    [-3, 12, 7, 5],
    [4, 8, 6, 4],
    [0, 2, 5, 4],
  ])
    clump(p, cx + dx, top + 4 + dy, rx, ry, col);
}
/** A neighbourhood water tower: a round tank with a low cone of a roof, up on braced legs. */
function waterTower(p: Pix, cx: number, base: number, hgt: number, col: number): void {
  const dk = mix(col, INK, 0.3),
    lt = mix(col, 0xffb060, 0.34),
    top = base - hgt,
    tw = 13,
    th = 16;
  for (const s of [-1, 1]) {
    p.line(cx + s * (tw - 3), top + th + 5, cx + s * (tw + 3), base, dk);
    p.rect(cx + s * 4, top + th + 5, 1, hgt - th - 5, dk);
  }
  for (let y = top + th + 14, k = 0; y < base - 4; y += 14, k++) {
    p.rect(cx - tw - 1, y, 2 * tw + 3, 1, dk);
    p.line(cx - tw + 2, y, cx + tw - 2, y + 13, dk);
    p.line(cx + tw - 2, y, cx - tw + 2, y + 13, dk);
  }
  p.rect(cx - 1, top + th + 5, 2, hgt - th - 5, dk); // the riser pipe
  p.rect(cx - tw, top + 5, 2 * tw + 1, th, col);
  for (let y = 0; y < 5; y++)
    p.rect(cx - Math.round(((tw + 1) * (y + 1)) / 5), top + y, 2 * Math.round(((tw + 1) * (y + 1)) / 5) + 1, 1, y === 0 ? lt : col); // the roof
  for (let y = 0; y < 4; y++) p.rect(cx - tw + y * 2, top + 5 + th + y, 2 * (tw - y * 2) + 1, 1, dk); // the tank's rounded belly
  p.rect(cx + tw - 3, top + 5, 3, th, lt);
  p.rect(cx - tw, top + 5, 2, th, dk); // last light on one side, shade on the other
  p.rect(cx - tw, top + 11, 2 * tw + 1, 1, dk);
  p.rect(cx - tw - 2, top + th + 4, 2 * tw + 5, 1, dk); // a band, and the walkway round it
  p.rect(cx, top - 4, 1, 4, dk);
}
/** A radio mast: a thin lattice needle held by guy wires, a red lamp at the tip and one half-way up. */
function radioMast(p: Pix, cx: number, base: number, hgt: number, col: number): void {
  const dk = mix(col, INK, 0.2),
    top = base - hgt;
  for (const s of [-1, 1]) {
    p.line(cx, top + 10, cx + s * 30, base, mix(col, HAZE, 0.5));
    p.line(cx, top + Math.round(hgt * 0.45), cx + s * 17, base, mix(col, HAZE, 0.5));
  }
  p.rect(cx - 1, top, 1, hgt, dk);
  p.rect(cx + 1, top, 1, hgt, dk);
  for (let y = top + 2; y < base; y += 4) p.set(cx, y + ((y >> 2) & 1), dk);
  for (let y = top + 9; y < base; y += 18) p.rect(cx - 2, y, 5, 1, dk);
  p.rect(cx, top - 6, 1, 6, dk);
  p.rect(cx - 1, top - 8, 3, 2, 0xff5a4a);
  p.set(cx, top - 8, 0xffc0a0);
  p.rect(cx - 2, top + Math.round(hgt * 0.45), 1, 2, 0xff5a4a);
  p.rect(cx + 2, top + Math.round(hgt * 0.45), 1, 2, 0xff5a4a);
}
/** What stands tall over the mid-town roofs, in turn. No palms: they do not belong in Austin (his note, 2026-12-10). */
const TALL = [pecan, waterTower, cedarElm, radioMast];

/** Mid: low stucco blocks with flat roofs; live oaks between them, and pecans, cedar elms, a water tower and a radio mast standing over them. */
export function atxMid(w: number, h: number, below = 0): Pix {
  const p = new Pix(w, h + below),
    r = new Rng(223),
    r2 = new Rng(1223),
    H = h + below,
    tree = 0x3a3a56;
  // trees first: the buildings stand in front of their trunks
  // (the dice are thrown exactly as they were when the tall ones were palms, so every roof behind them is where it was)
  for (let x = r.int(20, 60), tall = 0; x < w - 30; x += r.int(90, 170)) {
    if (r.next() < 0.6) oak(p, x, 76, r.int(20, 30), tree);
    else TALL[tall++ % TALL.length](p, x, 80, r.int(48, 66), tree);
  }
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(50, 96)),
      top = r.int(40, 64),
      col = mix(r.pick([0xb0826e, 0xa06e70, 0xb8906e, 0x8e6078, 0x7e8a8e]), HAZE, 0.22),
      right = x + bw;
    p.rect(x, top, bw, H - top, col);
    p.rect(x, top, bw, 2, mix(col, 0xffc890, 0.42));
    p.rect(right - 3, top, 3, H - top, mix(col, 0xff9a70, 0.3));
    p.rect(x, top, 1, H - top, mix(col, INK, 0.3));
    for (let wy = top + 7; wy < H - 4; wy += 11)
      for (let wx = x + 5; wx < right - 8; wx += 9) {
        const lit = (wy < h - 4 ? r : r2).next() < 0.26;
        p.rect(wx, wy, 4, 6, lit ? (r.next() < 0.5 ? 0xffe9a8 : 0xffb85a) : mix(col, INK, 0.28));
        if (lit) p.rect(wx, wy, 4, 1, 0xfff6d8);
      }
    const deco = r.next();
    if (deco < 0.22 && bw > 40) {
      // a blank hoarding on legs
      const bx = x + 8,
        bc = r.pick([0xf2a65a, 0x58c0b0, 0xf07a8a, 0xf2d060]);
      p.rect(bx, top - 17, 32, 13, INK);
      p.rect(bx + 1, top - 16, 30, 11, mix(bc, HAZE, 0.2));
      p.rect(bx + 4, top - 13, 12, 2, 0xfff6d8);
      p.rect(bx + 4, top - 9, 20, 2, mix(bc, INK, 0.45));
      p.rect(bx + 6, top - 4, 2, 4, INK);
      p.rect(bx + 24, top - 4, 2, 4, INK);
    } else if (deco < 0.42) {
      const tx = x + r.int(6, Math.max(7, bw - 18)),
        tc = mix(col, INK, 0.22);
      p.rect(tx, top - 6, 12, 6, tc);
      p.rect(tx, top - 6, 12, 1, mix(col, 0xffc890, 0.3));
    } // an air-con box
    else if (deco < 0.56 && bw > 50) {
      // lights strung over a roof terrace
      const a = x + 6,
        b = right - 6;
      p.rect(a, top - 14, 1, 14, mix(col, INK, 0.4));
      p.rect(b, top - 14, 1, 14, mix(col, INK, 0.4));
      for (let xx = a; xx <= b; xx++) {
        const sag = Math.round(4 * Math.sin((Math.PI * (xx - a)) / (b - a)));
        p.set(xx, top - 13 + sag, mix(col, INK, 0.4));
        if ((xx - a) % 6 === 3) p.set(xx, top - 12 + sag, 0xfff0b0);
      }
    }
    x = right + (r.next() < 0.3 ? r.int(4, 12) : 0);
  }
  return p;
}

/**
 * The block behind the street: the backs of painted stucco buildings shoulder to shoulder, no gaps (it closes the world off
 * behind the wall, like New York's). Square shuttered windows, flat roofs with terraces, an oak's crown over a low one.
 */
export function atxNear(w: number, h: number, roofs: number, seed: number): Pix {
  const p = new Pix(w, h),
    r = new Rng(seed);
  const tones = [0xc8805e, 0xd8b88c, 0x58a0a0, 0xd08a98, 0xdcbc68, 0xb8a890, 0xa86a5a];
  const lots: [number, number, number][] = [];
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, r.int(58, 124));
    lots.push([x, bw, r.int(4, roofs)]);
    x += bw;
  }
  // an oak's crown showing over the lowest roofs
  for (const [x, bw, top] of lots)
    if (top > roofs * 0.62 && bw > 70 && x + bw < w - 30 && x > 30) oak(p, x + (bw >> 1), top + 22, 26, mix(0x3e6a4e, HAZE, 0.35));
  for (const [x, bw, top] of lots) {
    const col = mix(r.pick(tones), HAZE, 0.36),
      dk = mix(col, INK, 0.3),
      lt = mix(col, 0xffd0a0, 0.3);
    p.rect(x, top, bw, h - top, col);
    for (let y = top + 3; y < h; y++)
      for (let i = 0; i < bw; i++) {
        const k = ((x + i) * 13 + y * 7) % 37;
        if (k === 0) p.set(x + i, y, lt);
        else if (k === 9) p.set(x + i, y, dk);
      } // stucco
    p.rect(x, top, bw, 2, lt);
    p.rect(x, top + 2, bw, 1, dk);
    p.rect(x, top, 1, h - top, dk);
    p.rect(x + bw - 1, top, 1, h - top, mix(col, 0xff9a70, 0.22));
    for (let wy = top + 12; wy < h - 14; wy += 27)
      for (let wx = x + 9; wx + 10 < x + bw - 6; wx += 22) {
        const lit = r.next() < 0.2,
          sh = mix(r.pick([0x3a7a7a, 0x8a4a3a, 0x4a5a8a]), HAZE, 0.3);
        p.rect(wx - 1, wy - 1, 12, 14, dk);
        p.rect(wx, wy, 10, 12, lit ? 0xf0c070 : 0x2a2040);
        if (lit) p.rect(wx, wy, 10, 3, 0xffe2a0);
        else p.rect(wx + 1, wy + 1, 2, 4, 0x4a3a6a);
        p.rect(wx - 4, wy - 1, 3, 14, sh);
        p.rect(wx + 11, wy - 1, 3, 14, sh);
        p.rect(wx - 2, wy + 13, 14, 1, lt); // shutters folded back, a sill
      }
    const k = r.int(0, 4),
      rx = x + r.int(8, Math.max(9, bw - 32));
    if (k === 0 && top > 20) {
      // a terrace: posts and a string of bulbs
      const a = x + 5,
        b = x + bw - 6;
      p.rect(a, top - 16, 1, 16, dk);
      p.rect(b, top - 16, 1, 16, dk);
      for (let xx = a; xx <= b; xx++) {
        const sag = Math.round(5 * Math.sin((Math.PI * (xx - a)) / (b - a)));
        p.set(xx, top - 15 + sag, dk);
        if ((xx - a) % 7 === 3) {
          p.set(xx, top - 14 + sag, 0xfff0b0);
          p.set(xx, top - 13 + sag, 0xffb85a);
        }
      }
    } else if (k === 1 && top > 12) {
      p.rect(rx, top - 9, 16, 9, mix(col, INK, 0.2));
      p.rect(rx, top - 9, 16, 1, lt);
      for (let i = 2; i < 16; i += 3) p.rect(rx + i, top - 7, 1, 6, dk);
    } // air-con
    else if (k === 2 && top > 24) {
      p.rect(rx + 3, top - 8, 2, 8, dk);
      p.rect(rx + 15, top - 8, 2, 8, dk);
      p.rect(rx, top - 22, 20, 14, mix(0x8a8a9a, HAZE, 0.4));
      p.rect(rx, top - 22, 20, 2, lt);
      p.rect(rx - 1, top - 24, 22, 2, dk);
    } // a water tank
    else if (k === 3 && top > 26) {
      p.rect(rx + 7, top - 26, 1, 26, dk);
      p.rect(rx + 3, top - 24, 9, 1, dk);
      p.rect(rx + 5, top - 20, 5, 1, dk);
    } // an aerial
  }
  return p;
}

/** The mural colours: flat blocks of paint, the way a whole wall gets given to one painter. */
const MURALS: number[][] = [
  [0x2a9d8f, 0xe9c46a, 0xf4a261, 0xe76f51],
  [0x6a4c93, 0x1982c4, 0x8ac926],
  [0xef476f, 0xffd166, 0x06a4a0],
  [0x264653, 0xe9c46a, 0xe76f51],
];

/** The wall behind the pavement: limestone blocks, painted stucco, whole-wall murals, a cedar fence, an alley with lights strung across. */
export function atxWall(w: number, h: number): { pix: Pix; segs: WallSeg[] } {
  const p = new Pix(w, h),
    r = new Rng(41),
    segs: WallSeg[] = [];
  const kinds: WallSeg['kind'][] = [
    'limestone',
    'mural',
    'alley',
    'stucco',
    'limestone',
    'fence',
    'mural',
    'stucco',
    'alley',
    'limestone',
    'mural',
    'stucco',
  ];
  const stone = 0xe2d2b2,
    paints = [0xe8a48c, 0x62b4aa, 0xe6c46a, 0xd88aa0];
  let murals = 0,
    stuccos = 0;
  for (let x = 0, i = 0; x < w; i++) {
    const kind = kinds[i % kinds.length],
      sw = Math.min(
        w - x,
        kind === 'fence' ? 150 : kind === 'mural' ? 176 : kind === 'alley' ? 76 : kind === 'stucco' ? r.int(150, 210) : r.int(230, 300),
      );
    segs.push({ x, w: sw, kind });
    if (kind === 'limestone' || kind === 'mural') {
      // limestone: long blocks in courses, joints a shade darker, flecks of fossil and rust
      for (let y = 0; y < h; y++)
        for (let xx = 0; xx < sw; xx++) {
          const row = Math.floor(y / 12),
            bx = xx + (row % 2 ? 16 : 0),
            joint = y % 12 === 11 || bx % 32 === 31,
            hsh = ((row * 73856093) ^ (Math.floor(bx / 32) * 19349663) ^ i) >>> 0;
          const base = mix(stone, hsh % 3 === 0 ? 0xc8b490 : hsh % 3 === 1 ? 0xf0e4c8 : stone, 0.35);
          p.set(
            x + xx,
            y,
            joint
              ? mix(stone, INK, 0.3)
              : y % 12 === 0
                ? mix(base, 0xffffff, 0.25)
                : ((x + xx) * 11 + y * 17) % 43 === 0
                  ? mix(base, 0x8a6a4a, 0.3)
                  : base,
          );
        }
    }
    if (kind === 'mural') {
      // a painted panel, edge to edge of its own frame: blocks of colour and one big simple picture
      const cols = MURALS[murals % MURALS.length],
        mx = x + 10,
        mw = sw - 20,
        my = 12,
        mh = 66,
        n = murals++;
      for (let k = 0; k < cols.length; k++) {
        const a = mx + Math.round((mw * k) / cols.length),
          b = mx + Math.round((mw * (k + 1)) / cols.length);
        for (let yy = 0; yy < mh; yy++)
          for (let xx = a; xx < b; xx++)
            p.set(
              xx,
              my + yy,
              bayer(xx, yy) < 0.12
                ? mix(cols[k], 0xffffff, 0.18)
                : yy > mh - 10 && bayer(xx, yy) < (yy - mh + 10) / 14
                  ? mix(cols[k], INK, 0.25)
                  : cols[k],
            );
      }
      if (n % 4 === 0)
        for (let k = 0; k < 5; k++) {
          const cx = mx + Math.round((mw * (k + 0.5)) / 5),
            cy = my + 26;
          p.rect(cx - 1, cy + 8, 2, 24, 0x2a6a3a);
          p.rect(cx + 1, cy + 18, 5, 2, 0x2a6a3a);
          for (let a = 0; a < 8; a++) p.disc(cx + Math.cos(a * 0.785) * 8, cy + Math.sin(a * 0.785) * 8, 3.2, 3.2, 0xffca3a);
          p.disc(cx, cy, 5, 5, 0x7a4a2a);
        } // sunflowers
      else if (n % 4 === 1) {
        for (const [cx, hh] of [
          [0.2, 40],
          [0.5, 52],
          [0.8, 34],
        ]) {
          const c0 = mx + Math.round(mw * cx),
            g = 0x2e8a5a;
          p.rect(c0 - 4, my + mh - hh, 8, hh, g);
          p.disc(c0, my + mh - hh, 4, 4, g);
          p.rect(c0 - 14, my + mh - hh * 0.6, 10, 5, g);
          p.rect(c0 - 14, my + mh - hh * 0.6 - 10, 5, 12, g);
          p.rect(c0 + 4, my + mh - hh * 0.45, 10, 5, g);
          p.rect(c0 + 9, my + mh - hh * 0.45 - 12, 5, 14, g);
          p.rect(c0 - 1, my + mh - hh, 1, hh, 0x8ad09a);
        }
      } // cactus
      else if (n % 4 === 2) {
        const cx = mx + (mw >> 1),
          cy = my + mh;
        for (let a = 0; a < 11; a++) {
          const an = Math.PI + (a * Math.PI) / 10;
          p.poly(
            [
              [cx + Math.cos(an - 0.07) * 22, cy + Math.sin(an - 0.07) * 22],
              [cx + Math.cos(an) * 60, cy + Math.sin(an) * 60],
              [cx + Math.cos(an + 0.07) * 22, cy + Math.sin(an + 0.07) * 22],
            ],
            0xfff0c0,
          );
        }
        for (let yy = -20; yy < 0; yy++) for (let xx = -20; xx <= 20; xx++) if (xx * xx + yy * yy <= 400) p.set(cx + xx, cy + yy, 0xfff0c0);
      } // a rising sun
      else {
        for (let k = 0; k < 3; k++) {
          const base = my + mh - 8 - k * 14;
          for (let xx = mx; xx < mx + mw; xx++) {
            const yy = base + Math.round(Math.sin((xx - mx) / 17 + k * 2) * 6);
            p.rect(xx, yy, 1, 3, 0xfff0c0);
          }
        }
        p.disc(mx + mw * 0.72, my + 16, 8, 8, 0xfff0c0);
      } // rolling hills, a moon
      p.rect(mx - 2, my - 2, mw + 4, 2, 0x3a2a3a);
      p.rect(mx - 2, my + mh, mw + 4, 2, 0x3a2a3a);
      p.rect(mx - 2, my, 2, mh, 0x3a2a3a);
      p.rect(mx + mw, my, 2, mh, 0x3a2a3a);
    } else if (kind === 'stucco') {
      const col = paints[stuccos++ % paints.length],
        dk = mix(col, INK, 0.28),
        lt = mix(col, 0xffffff, 0.3);
      for (let y = 0; y < h; y++)
        for (let xx = 0; xx < sw; xx++) {
          const k = ((x + xx) * 13 + y * 7) % 37;
          p.set(x + xx, y, y > h - 12 ? mix(col, INK, 0.2 + (bayer(xx, y) < 0.4 ? 0.1 : 0)) : k === 0 ? lt : k === 9 ? dk : col);
        }
      // a deep-set window with a tiled surround and a little iron grille
      const wx = x + Math.round(sw / 2) - 16,
        wy = 30;
      p.rect(wx - 4, wy - 4, 40, 38, 0xf2ead8);
      for (let k = 0; k < 40; k += 4) {
        p.rect(wx - 4 + k, wy - 4, 2, 2, 0x2a7ab0);
        p.rect(wx - 2 + k, wy + 32, 2, 2, 0x2a7ab0);
      }
      p.rect(wx, wy, 32, 30, 0x3a2a4a);
      p.rect(wx + 1, wy + 1, 30, 10, 0xf0c070);
      p.rect(wx + 1, wy + 11, 30, 18, 0xd89a4e);
      for (let k = 4; k < 32; k += 6) p.rect(wx + k, wy, 1, 30, 0x2a2030);
      p.rect(wx, wy + 14, 32, 1, 0x2a2030);
      p.rect(wx - 6, wy + 34, 44, 3, lt);
      p.rect(wx - 6, wy + 37, 44, 1, dk);
    } else if (kind === 'fence') {
      // a cedar fence, boards side by side, with the tops of whatever grows behind it
      for (let xx = 4; xx < sw - 4; xx += 26)
        for (let k = 0; k < 3; k++) p.disc(x + xx + k * 7, 8 + (k % 2) * 3, 9, 7, [0x2f7a4e, 0x25705a, 0x3a8a56][(xx + k) % 3]);
      for (let y = 10; y < h; y++)
        for (let xx = 0; xx < sw; xx++) {
          const b = xx % 9,
            board = Math.floor(xx / 9),
            wc = [0xb8743e, 0xa8683a, 0xc48248][board % 3];
          p.set(
            x + xx,
            y - (board % 2),
            b === 8 ? mix(wc, INK, 0.5) : b === 0 ? mix(wc, 0xffe0a0, 0.3) : (xx * 3 + y * 11) % 29 === 0 ? mix(wc, INK, 0.25) : wc,
          );
        }
      p.rect(x, 26, sw, 3, 0x8a5a30);
      p.rect(x, 70, sw, 3, 0x8a5a30);
      p.rect(x, h - 1, sw, 1, 0x8a5a30);
    } else if (kind === 'alley') {
      // an alley: each neighbour's side running back into shade, stacked crates, bulbs strung across
      for (let d = 0; d < 9; d++) {
        const c = mix(0xa88a72, 0x2a1830, d / 8);
        p.rect(x + d, 2 + d, 1, h - 2 - d, c);
        p.rect(x + sw - 1 - d, 2 + d, 1, h - 2 - d, c);
      }
      for (let y = h - 10; y < h; y++)
        for (let xx = 9; xx < sw - 9; xx++) if (bayer(xx, y) < (y - (h - 10)) / 12) p.set(x + xx, y, 0x2a1830);
      const cx0 = x + 14,
        crate = [0x8a5a30, 0xb8743e, 0xd89a58];
      for (const [dx, dy] of [
        [0, 0],
        [22, 0],
        [10, -18],
      ]) {
        const bx = cx0 + dx,
          by = h - 19 + dy;
        p.rect(bx, by, 20, 18, INK);
        p.rect(bx + 1, by + 1, 18, 16, crate[1]);
        for (let k = 0; k < 3; k++) {
          p.rect(bx + 1, by + 1 + k * 6, 18, 1, crate[2]);
          p.rect(bx + 1, by + 5 + k * 6, 18, 1, crate[0]);
        }
        p.rect(bx + 1, by + 1, 2, 16, crate[0]);
        p.rect(bx + 17, by + 1, 2, 16, crate[0]);
      }
      for (let xx = 9; xx < sw - 9; xx++) {
        const sag = Math.round(6 * Math.sin((Math.PI * (xx - 9)) / (sw - 18)));
        p.set(x + xx, 14 + sag, 0x3a2a3a);
        if (xx % 9 === 3) {
          p.set(x + xx, 15 + sag, 0xfff0b0);
          p.set(x + xx, 16 + sag, 0xffb85a);
        }
      }
    }
    if (kind !== 'fence' && kind !== 'alley') {
      p.rect(x, 0, sw, 3, kind === 'stucco' ? 0xf2ead8 : 0xf0e4c8);
      p.rect(x, 3, sw, 1, 0x6a5a5a);
      p.rect(x, 0, 1, h, 0x6a5a5a);
      // a string of bulbs along the top of the wall, post to post
      for (let xx = 4; xx < sw - 4; xx++) {
        const span = 58,
          t = ((xx - 4) % span) / span,
          sag = Math.round(4 * Math.sin(Math.PI * t));
        if (kind === 'mural' && xx > 8 && xx < sw - 8 && 6 + sag >= 10) continue;
        p.set(x + xx, 6 + sag, 0x4a3a4a);
        if ((xx - 4) % 8 === 4) {
          p.set(x + xx, 7 + sag, 0xfff0b0);
          p.set(x + xx, 8 + sag, 0xffb85a);
        }
      }
    }
    x += sw;
  }
  return { pix: p, segs };
}

export const ATX_STREET: StreetPal = {
  line: 0xece0c8,
  slab: 0xcfc4ac,
  joint: 0x9a8e7c,
  speck: 0xbcb098,
  lip: 0xe2d8c2,
  face: 0x8c8076,
  road: 0x4a4654,
  roadLt: 0x5a5664,
  roadDk: 0x3c3846,
  lane: 0xf0d060,
  laneDk: 0xb0903a,
};

export const ATX_LOOK: CityLook = {
  etch: 'star',
  haze: HAZE,
  hazeK: 0.55,
  shops: [
    { name: 'TACOS', paint: 0x2aa89a, stripe: 0xff7b00, neon: 0xffd23f },
    { name: 'BBQ', paint: 0xb8503a, stripe: 0x3a3a4a, neon: 0xf5f5f5 },
    { name: 'COFFEE', paint: 0xd8a04a, stripe: 0x8a4a2a, neon: 0xfff0c8 },
    { name: 'RECORDS', paint: 0x7a5aa8, stripe: 0xe76f51, neon: 0x3dff8f },
    { name: 'BOOTS', paint: 0xd87a8c, stripe: 0x2a9d8f, neon: 0xffd23f },
  ],
  blocks: [0xc88a6a, 0xd8c0a0, 0x6aa0a0, 0xc87a8a, 0xb8a070],
  trim: 0xf0e4c8,
  ledge: 0xd8c8a8,
  bricks: [0xb8503a, 0xc8a070, 0x8a5a4a],
  street: ATX_STREET,
};
