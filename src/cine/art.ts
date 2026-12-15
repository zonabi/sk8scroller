/**
 * Cutscene-only art: the big close-up pieces the 72px game sprites can't give (portraits, the hero skate),
 * plus set builders that reuse the game's own street art so cutscenes and gameplay are the same place.
 * House style as in art/pixel.ts: 3-tone hue-shifted ramps, light from the upper left, ink outlines, ordered dither.
 */
import type { SkaterDef } from '../core/skaters';
import { INK, Pix, bayer, dim, mix, ramp, type Ramp } from '../game/art/pixel';
import { NYC_LOOK, backstreet, featureSprite, featureSpriteIn, sky, skyline, street, wall, type Shop } from '../game/art/world';
import { text, textC } from './font';
import { once, SH, SW, type Layer } from './engine';

export const WALL_TOP = 201,
  STREET_TOP = 297,
  GROUND = 304;
const STEEL = ramp(0x8a94ae);
const rad = (d: number): number => (d * Math.PI) / 180;

/** Outline a part twice: big art wants a fatter ink line than sprites. */
function part2(p: Pix, draw: (q: Pix) => void): void {
  const t = new Pix(p.w, p.h);
  draw(t);
  t.outline(INK);
  t.outline(INK);
  p.blit(t);
}
/** Polygon with the house ramp: light band on top, shadow band at the bottom, dithered joins. */
function shaded(q: Pix, pts: number[][], r: Ramp, hi = 0.24, lo = 0.74): void {
  let y0 = Infinity,
    y1 = -Infinity;
  for (const pt of pts) {
    y0 = Math.min(y0, pt[1]);
    y1 = Math.max(y1, pt[1]);
  }
  const t = new Pix(q.w, q.h);
  t.poly(pts, r[1]);
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
    for (let x = 0; x < q.w; x++) {
      if (t.get(x, y) === -1) continue;
      const f = (y - y0) / (y1 - y0 || 1),
        n = (bayer(x, y) - 0.5) * 0.14;
      q.set(x, y, f < hi + n ? r[2] : f > lo + n ? r[0] : r[1]);
    }
}

// ---- the hero skate -----------------------------------------------------------------------------------------------
/**
 * Wheel setups an aggressive frame takes. All of them leave the H-block — the grooved grind block between
 * the two middle wheel positions — clear to lock onto a rail.
 */
export type Setup = 'flat' | 'anti' | 'hilo' | 'free';
export const SETUP_NAME: Record<Setup, string> = { flat: 'FLAT', anti: 'ANTI-ROCKER', hilo: 'HI-LO', free: 'FREESTYLE' };
/** Which setup each skater rides. PROPOSAL — see docs/story/BIBLE.md, open question Q-03. */
export const RIDES: Record<string, Setup> = { cruz: 'flat', rob: 'hilo', maria: 'anti', shea: 'free' };

export const SKATE_W = 240,
  SKATE_H = 184,
  SKATE_GROUND = 176;
/** Points of interest on the big skate, for callouts and for parking a rail under the H-block. */
export const SKATE_AT = {
  hblock: [113, 162],
  soul: [200, 123],
  cuff: [30, 66],
  frame: [170, 140],
  buckle: [58, 40],
  wheel: [188, 158],
} as const;

/**
 * Each skater bought a different make of skate (his note, 2026-12-03). The makes are invented — no real brands —
 * and differ in the parts you can tell apart at a glance: cuff height, how the instep closes, the shell's side
 * panel, the toe, the soul plate and the frame.
 */
export interface Make {
  cuff: 'high' | 'low';
  instep: 'laces' | 'strap' | 'both';
  panel: 'plain' | 'vents' | 'band' | 'split';
  toe: 'round' | 'box';
  soul: 'slim' | 'wide';
  frame: 'plain' | 'slots' | 'ribbed';
}
export const MAKES: Record<string, Make> = {
  cruz: { cuff: 'high', instep: 'laces', panel: 'plain', toe: 'round', soul: 'slim', frame: 'plain' }, // the classic all-round boot
  rob: { cuff: 'low', instep: 'strap', panel: 'vents', toe: 'round', soul: 'slim', frame: 'slots' }, // light and fast: low cuff, vents, drilled frame
  maria: { cuff: 'high', instep: 'laces', panel: 'band', toe: 'round', soul: 'slim', frame: 'ribbed' }, // park boot with a loud side band
  shea: { cuff: 'high', instep: 'both', panel: 'split', toe: 'box', soul: 'wide', frame: 'plain' }, // a brick: box toe, huge soul plate, everything strapped down
};

/**
 * Side view of one aggressive skate, toe to the right, ~14× the in-game one.
 * `buckle` 0 = cuff buckle open, 1 = snapped shut. `spin` turns the wheels (radians).
 */
export function bigSkate(sk: SkaterDef, setup: Setup, buckle = 1, spin = 0, only: 'all' | 'gear' | 'boot' = 'all'): Pix {
  const p = new Pix(SKATE_W, SKATE_H),
    C = sk.colors,
    G = SKATE_GROUND,
    M = MAKES[sk.id] ?? MAKES.cruz;
  const boot = ramp(C.skate),
    wheel = ramp(C.wheel),
    accent = ramp(C.hair),
    frame = ramp(0x4a4a5c),
    block = ramp(0x74748c),
    liner = ramp(mix(C.skate, 0xf5f5f5, 0.75));
  const plate = ramp(mix(C.skate, INK, 0.45));
  const WX = [38, 80, 146, 188];
  // anti-rocker: the inner grind wheels are about 70% of the outer ones (his number)
  const radius = (i: number): number => (setup === 'anti' ? (i === 1 || i === 2 ? 13 : 18) : setup === 'hilo' ? (i < 2 ? 20 : 15) : 18);
  const axleY = (i: number): number => (setup === 'anti' ? G - 18 : G - radius(i));
  const wide = M.soul === 'wide';

  const gear = only !== 'boot';
  // frame: one long plate hanging from the soul plate
  if (gear)
    part2(p, q => {
      shaded(
        q,
        [
          [14, 128],
          [212, 128],
          [207, 146],
          [198, 153],
          [28, 153],
          [19, 146],
        ],
        frame,
        0.25,
        0.7,
      );
      if (setup === 'free')
        shaded(
          q,
          [
            [58, 140],
            [168, 140],
            [168, 166],
            [58, 166],
          ],
          frame,
          0.2,
          0.7,
        );
    });
  if (gear && M.frame === 'slots')
    for (const x of [52, 62, 160, 170]) {
      p.rect(x, 133, 5, 7, INK);
      p.rect(x + 1, 134, 3, 5, frame[0]);
    }
  if (gear && M.frame === 'ribbed') for (let x = 22; x < 208; x += 7) if (x < 94 || x > 132) p.rect(x, 131, 1, 12, frame[0]);
  // H-block: replaceable grind block between the middle wheels, with the groove a rail locks into
  if (gear)
    part2(p, q => {
      const x0 = setup === 'free' ? 62 : 99,
        x1 = setup === 'free' ? 164 : 127;
      shaded(
        q,
        [
          [x0, 136],
          [x1, 136],
          [x1 + 1, 167],
          [x0 - 1, 167],
        ],
        block,
        0.22,
        0.66,
      );
      const t = new Pix(q.w, q.h);
      t.disc(113, 172, 11, 10, 1); // the groove bite
      q.each((x, y, c) => (c !== -1 && t.get(x, y) !== -1 ? -1 : c));
      q.rect(x0 + 3, 140, x1 - x0 - 6, 1, block[0]);
    });
  // wheels, in front of the frame so the setup reads at a glance
  for (let i = 0; gear && i < 4; i++) {
    if (setup === 'free' && (i === 1 || i === 2)) continue;
    const r = radius(i),
      cx = WX[i],
      cy = axleY(i),
      grind = setup === 'anti' && (i === 1 || i === 2);
    part2(p, q => {
      q.disc(cx, cy, r, r, grind ? ramp(0xd8d8e4) : wheel);
      q.disc(cx, cy, r * 0.5, r * 0.5, grind ? ramp(0x9c9cb0) : frame);
      for (let k = 0; k < 3; k++) {
        const a = spin + (k * Math.PI * 2) / 3;
        q.disc(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74, 1.6, 1.6, grind ? 0x9c9cb0 : wheel[0]);
      }
      q.disc(cx, cy, 3, 3, STEEL);
      q.disc(cx, cy, 1.2, 1.2, INK);
    });
  }
  if (only === 'gear') return p;
  // soul plate: the wide flat sole you grind on
  part2(p, q => {
    if (wide) {
      shaded(
        q,
        [
          [0, 114],
          [226, 114],
          [234, 122],
          [228, 132],
          [0, 132],
        ],
        plate,
        0.3,
        0.72,
      );
      shaded(
        q,
        [
          [0, 104],
          [16, 104],
          [18, 114],
          [0, 114],
        ],
        plate,
        0.3,
        0.8,
      );
    } else
      shaded(
        q,
        [
          [4, 117],
          [222, 117],
          [228, 123],
          [223, 130],
          [4, 130],
        ],
        plate,
        0.3,
        0.72,
      );
  });
  if (wide) for (let x = 10; x < 222; x += 14) p.rect(x, 126, 6, 2, plate[0]); // grip grooves
  // lower shell + toe cap
  part2(p, q => {
    shaded(
      q,
      [
        [14, 118],
        [9, 96],
        [16, 72],
        [42, 64],
        [88, 70],
        [122, 85],
        [172, 92],
        [206, 98],
        [217, 108],
        [216, 118],
      ],
      boot,
    );
    const cap: Ramp = [boot[1], boot[2], mix(boot[2], 0xffffff, 0.5)];
    if (M.toe === 'box')
      shaded(
        q,
        [
          [158, 88],
          [208, 92],
          [219, 100],
          [219, 118],
          [160, 118],
        ],
        cap,
        0.3,
        0.8,
      );
    else
      shaded(
        q,
        [
          [172, 93],
          [206, 99],
          [217, 108],
          [216, 118],
          [178, 118],
        ],
        cap,
        0.3,
        0.8,
      );
    if (M.panel === 'split') {
      for (let x = 12; x < 160; x++)
        for (let y = 100; y < 118; y++) if (q.get(x, y) !== -1) q.set(x, y, y === 100 ? boot[2] : mix(boot[0], INK, 0.25));
    }
    if (M.panel === 'band') {
      const t = new Pix(q.w, q.h);
      t.poly(
        [
          [20, 118],
          [44, 118],
          [112, 78],
          [96, 72],
        ],
        1,
      );
      q.each((x, y, c) => (c !== -1 && t.get(x, y) !== -1 ? (bayer(x, y) > 0.2 ? accent[1] : accent[2]) : c));
    }
    if (M.panel === 'vents')
      for (let i = 0; i < 12; i++)
        q.rect(30 + (i % 4) * 9 + (Math.floor(i / 4) % 2) * 4, 82 + Math.floor(i / 4) * 7, 3, 3, mix(boot[0], INK, 0.55)); // perforated side: a grid of holes
    const laceTo = M.instep === 'both' ? 3 : 5;
    if (M.instep !== 'strap')
      for (let i = 0; i < laceTo; i++) {
        const lx = (M.instep === 'both' ? 122 : 96) + i * 13,
          ly = (M.instep === 'both' ? 82.8 : 76) + i * 3.4;
        q.line(lx, ly, lx + 9, ly - 6, accent[1]);
        q.line(lx, ly + 1, lx + 9, ly - 5, accent[0]);
      }
    if (M.panel !== 'split') q.rect(22, 106, 150, 2, boot[0]);
  });
  // 45° instep strap with its own small buckle
  if (M.instep !== 'laces')
    part2(p, q => {
      shaded(
        q,
        [
          [58, 104],
          [70, 110],
          [124, 78],
          [114, 70],
        ],
        accent,
        0.3,
        0.7,
      );
      q.capsule(96, 86, 114, 75, 4, 3.5, STEEL);
    });
  // liner and tongue peeking out of the cuff
  const low = M.cuff === 'low' ? 13 : 0;
  part2(p, q => {
    shaded(
      q,
      [
        [17, 22 + low],
        [70, 14 + low],
        [67, 3 + low],
        [21, 8 + low],
      ],
      liner,
      0.4,
      0.8,
    );
    shaded(
      q,
      [
        [70, 14 + low],
        [92, 22 + low],
        [97, 52],
        [84, 62],
        [78, 30 + low * 0.5],
      ],
      dim(liner, 0.12),
      0.3,
      0.8,
    );
  });
  // cuff, hinge rivet
  part2(p, q => {
    shaded(
      q,
      [
        [12, 82],
        [7, 42 + low * 0.4],
        [13, 18 + low],
        [72, 11 + low],
        [80, 30 + low * 0.5],
        [85, 60],
        [70, 79],
        [40, 86],
      ],
      boot,
      0.2,
      0.78,
    );
    q.disc(47, 76, 5, 5, STEEL);
    q.disc(47, 76, 2, 2, INK);
    if (M.panel === 'band') q.rect(16, 62, 62, 3, accent[1]);
    if (M.panel === 'vents') for (let i = 0; i < 3; i++) q.rect(22 + i * 9, 60, 5, 2, mix(boot[0], INK, 0.55));
  });
  // ratchet strap + buckle lever
  part2(p, q => {
    shaded(
      q,
      [
        [6, 40],
        [84, 32],
        [86, 43],
        [7, 51],
      ],
      accent,
      0.3,
      0.7,
    );
    for (let x = 12; x < 52; x += 5) q.line(x, 43 - x * 0.1, x, 48 - x * 0.1, accent[0]);
  });
  part2(p, q => {
    const a = rad(-(188 + (62 - 188) * (1 - buckle))),
      hx = 60,
      hy = 40,
      L = 34; // open: up and forward; shut: flat along the strap
    q.capsule(hx, hy, hx + Math.cos(a) * L, hy + Math.sin(a) * L, 5, 4, STEEL);
    q.disc(hx, hy, 4, 4, ramp(0x565f7a));
  });
  return p;
}

// ---- the rail shot: everything seen from a slight angle -----------------------------------------------------------
/**
 * Perspective for the H-block shot (S08). The rail runs away from the camera toward a vanishing point up and to
 * the right. `railAt(d)` gives a point on its centre line at depth d (0 = where the near skate locks on, bigger =
 * further away) relative to that lock point, and the size of things there (1 at d = 0).
 */
const VX = 300,
  VY = -70,
  VL = Math.hypot(VX, VY),
  DX = VX / VL,
  DY = VY / VL,
  RAIL_R = 12;
export const railAt = (d: number): [x: number, y: number, s: number] => {
  const k = 1 - 1 / (1 + d);
  return [VX * k, VY * k, 1 / (1 + d)];
};
export const RAIL_AX = 380,
  RAIL_AY = 190;
/** A length of the rail between two depths, as a sprite anchored on the lock point. `posts` adds its legs; `cap` its cut end. */
export function railSeg(d0: number, d1: number, opts: { posts?: boolean; cap?: boolean } = {}): Pix {
  return once(`rail|${d0}|${d1}|${opts.posts}|${opts.cap}`, () => {
    const p = new Pix(780, 470),
      r = ramp(0xb8c2d8),
      post = ramp(0x8a94ae),
      DROP = 150;
    const at = (d: number): [number, number, number] => {
      const [x, y, s] = railAt(d);
      return [RAIL_AX + x, RAIL_AY + y, s];
    };
    if (opts.posts)
      part2(p, q => {
        for (const d of [6.5, 4.2, 2.6, 1.6, 0.9, 0.3, -0.22])
          if (d >= d0 && d <= d1) {
            const [x, y, s] = at(d);
            q.capsule(x, y, x, y + DROP * s, 3.6 * s + 0.5, 3.6 * s + 0.5, post);
            q.rect(x - 8 * s, y + DROP * s, 16 * s + 1, 3 * s + 1, post[0]);
          }
      });
    part2(p, q => {
      const N = 60;
      for (let i = 0; i < N; i++) {
        const [x0, y0, s0] = at(d0 + ((d1 - d0) * i) / N),
          [x1, y1, s1] = at(d0 + ((d1 - d0) * (i + 1)) / N);
        q.capsule(x0, y0, x1, y1, RAIL_R * s0, RAIL_R * s1, r);
      }
    });
    if (opts.cap)
      part2(p, q => {
        const [x, y, s] = at(d0);
        q.disc(x, y, RAIL_R * s * 0.8, RAIL_R * s, [r[0], r[1], r[2]]);
        q.disc(x, y, RAIL_R * s * 0.42, RAIL_R * s * 0.55, [mix(r[0], INK, 0.5), mix(r[0], INK, 0.35), r[0]]);
      });
    return p;
  });
}

/**
 * The hero skate turned slightly toward the camera to match the rail (his note, 2026-12-03: "skate needs to also
 * turn slightly to look right"). Built from the side view in two moves, the way a 16-bit game would fake it:
 *  1. perspective — the toe is nearer than the heel, so it is drawn bigger and lower;
 *  2. thickness — each part is swept back along the rail's direction, darker, so the boot, the frame and the wheels
 *     get a far side and a toe face. The boot is wide, the frame narrow and centred under it.
 * `pt(x, y)` maps a point of the side view (e.g. SKATE_AT) onto the result; `lock` is where the rail's centre goes.
 */
const Q_MX = 12,
  Q_MY = 44,
  Q_SX = 0.9,
  Q_DROP = 0.075,
  Q_BOOT = 20,
  Q_GEAR = 9,
  Q_INSET = 6;
export const SKATE3_W = 290,
  SKATE3_H = 262;
const q3 = (x: number, y: number, off = 0): [number, number] => {
  const s = 0.93 + (0.14 * x) / SKATE_W;
  return [Q_MX + x * Q_SX + DX * off, Q_MY + SKATE_GROUND + x * Q_DROP - (SKATE_GROUND - y) * s + DY * off];
};
/** `off` is how far back through the skate the point sits (0 = the near face, SKATE3_MID = the boot's centre line). */
export const skate3At = (x: number, y: number, off = 0): [number, number] => q3(x, y, off);
export const SKATE3_MID = Q_BOOT / 2;
/** Centre of the groove, halfway through the frame's thickness: put the rail's centre line here. */
export const SKATE3_LOCK: [number, number] = q3(113, 174, Q_INSET + Q_GEAR / 2);
export function skate3q(sk: SkaterDef, setup: Setup, far = false): Pix {
  return once(`s3|${sk.id}|${setup}|${far}`, () => {
    const out = new Pix(SKATE3_W, SKATE3_H);
    // paint one layer of a part at a depth offset; `shade` > 0 darkens it (the swept sides)
    // On the swept layers ink outlines would smear into a black slab, so they take the part's side colour instead.
    const lay = (src: Pix, off: number, shade: number, side = -1): void => {
      const ox = DX * off,
        oy = DY * off;
      for (let Y = 0; Y < SKATE3_H; Y++)
        for (let X = 0; X < SKATE3_W; X++) {
          const u = (X - ox - Q_MX) / Q_SX;
          if (u < 0 || u >= SKATE_W) continue;
          const s = 0.93 + (0.14 * u) / SKATE_W,
            v = SKATE_GROUND - (Q_MY + SKATE_GROUND + u * Q_DROP - (Y - oy)) / s;
          const c = src.get(Math.floor(u), Math.floor(v));
          if (c !== -1) out.set(X, Y, side !== -1 && c === INK ? side : shade ? mix(c, INK, shade) : c);
        }
    };
    const sweep = (src: Pix, near: number, depth: number, side: number): void => {
      lay(src, near + depth, 0.34); // the far face, with its own ink line
      for (let k = depth - 1; k >= 1; k--) lay(src, near + k, 0.2 + (0.12 * k) / depth, side);
      lay(src, near, 0);
    };
    // dark lines along the edges that run back through the skate, so the far side reads as a shape, not a slab
    const edges = (pts: number[][], near: number, depth: number): void => {
      for (const [x, y] of pts) {
        const a = q3(x, y, near),
          b = q3(x, y, near + depth);
        out.line(a[0], a[1], b[0], b[1], INK);
      }
    };
    sweep(bigSkate(sk, setup, 1, 0, 'gear'), Q_INSET, Q_GEAR, mix(0x4a4a5c, INK, 0.35));
    edges(
      [
        [212, 128],
        [207, 146],
        [198, 153],
      ],
      Q_INSET,
      Q_GEAR,
    );
    sweep(bigSkate(sk, setup, 1, 0, 'boot'), 0, Q_BOOT, mix(sk.colors.skate, INK, 0.38));
    edges(
      [
        [217, 108],
        [206, 98],
        [228, 123],
        [223, 130],
        [172, 92],
        [122, 85],
        [92, 22],
        [72, 11],
        [13, 18],
        [86, 43],
      ],
      0,
      Q_BOOT,
    );
    lay(bigSkate(sk, setup, 1, 0, 'boot'), 0, 0); // the near face again, over the ends of those lines
    out.outline(INK);
    if (far) out.each((_x, _y, c) => (c === -1 ? -1 : mix(c, 0x26134c, 0.28)));
    return out;
  });
}
/**
 * A baggy trouser leg dropping into the skate's cuff, tall enough to always run out of frame. The skater is crouched
 * on the grind (his note): knees pushed apart, so each calf bows — `bend` < 0 leans the leg to the left as it goes
 * up (the near leg), > 0 to the right (the far leg). Anchor: bottom centre of the hem.
 */
export const LEG_AX = 150,
  LEG_AY = 292;
export function leg(sk: SkaterDef, bend: number, far = false): Pix {
  return once(`leg|${sk.id}|${bend}|${far}`, () => {
    const p = new Pix(300, 300),
      r = ramp(sk.colors.pants);
    // centre line: leaves the boot nearly upright, then bows over toward the knee
    const at = (t: number): [number, number, number] => [LEG_AX + 4 + bend * (t * t * 0.75 + t * 0.25), LEG_AY - 22 - t * 290, 40 + t * 12];
    part2(p, q => {
      for (let i = 0; i < 24; i++) {
        const a = at(i / 24),
          b = at((i + 1) / 24);
        q.capsule(a[0], a[1], b[0], b[1], a[2], b[2], r);
      }
      q.disc(LEG_AX + 4, LEG_AY - 14, 44, 15, [r[0], r[1], r[1]]); // the hem bunching over the boot
      for (let i = 0; i < 5; i++) {
        const a = at(0.12 + i * 0.1),
          b = at(0.2 + i * 0.1),
          k = (i % 2 ? 1 : -1) * 16;
        q.line(a[0] + k, a[1], b[0] + k * 0.3 - Math.sign(bend) * 10, b[1], r[0]);
      } // folds on the inside of the bend
    });
    if (far) p.each((_x, _y, c) => (c === -1 ? -1 : mix(c, 0x26134c, 0.28)));
    return p;
  });
}

// ---- portraits ----------------------------------------------------------------------------------------------------
export const PORTRAIT_W = 160,
  PORTRAIT_H = 176;
/** Bust for character cards: three-quarter view looking right, big readable features, the look from SkaterDef. */
export function portrait(sk: SkaterDef): Pix {
  const p = new Pix(PORTRAIT_W, PORTRAIT_H),
    C = sk.colors,
    look = sk.look.head;
  const skin0 = ramp(C.skin),
    skin: Ramp = [mix(C.skin, skin0[0], 0.6), C.skin, mix(C.skin, skin0[2], 0.6)];
  const hair = ramp(C.hair),
    top = ramp(C.top);
  if (look === 'puffs')
    part2(p, q => {
      q.disc(36, 44, 26, 26, hair);
      q.disc(112, 30, 22, 22, dim(hair, 0.15));
    });
  if (look === 'mohawk')
    part2(p, q => {
      for (let i = 0; i < 6; i++) {
        const bx = 110 - i * 13,
          by = 46 + Math.abs(i - 2) * 2.5;
        shaded(
          q,
          [
            [bx - 9, by + 8],
            [bx + 9, by + 8],
            [bx - 4, by - 30 + (i % 2) * 6],
          ],
          i % 2 ? hair : [hair[1], hair[2], hair[2]],
        );
      }
    });
  // shoulders, neck
  part2(p, q => {
    q.capsule(30, 166, 130, 166, 34, 34, top);
    for (let x = 0; x < p.w; x++) for (let y = 160; y < 166; y++) if (q.get(x, y) !== -1) q.set(x, y, C.hair);
    shaded(
      q,
      [
        [54, 132],
        [78, 146],
        [102, 132],
        [102, 139],
        [78, 154],
        [54, 139],
      ],
      [top[0], top[0], top[1]],
    );
  });
  part2(p, q => {
    q.capsule(76, 108, 76, 132, 17, 18, [skin[0], skin[0], skin[1]]);
  });
  // head: skull + jaw
  part2(p, q => {
    q.disc(78, 74, 37, 39, skin);
    q.disc(84, 96, 27, 23, skin);
    shaded(
      q,
      [
        [110, 82],
        [120, 93],
        [109, 97],
      ],
      [skin[1], skin[2], skin[2]],
    ); // nose
    q.disc(44, 84, 7, 9, [skin[0], skin[0], skin[1]]); // ear
  });
  if (look === 'mohawk')
    for (let y = 44; y < 84; y++)
      for (let x = 44; x < 74; x++)
        if (p.get(x, y) !== INK && p.get(x, y) !== -1 && bayer(x, y) > 0.72 && y < 78 - (x - 44) * 0.4) p.set(x, y, skin[0]); // shaved sides
  // eyes: near eye big, far eye narrow; brows set low for attitude
  p.rect(72, 72, 16, 11, 0xffffff);
  p.rect(81, 72, 7, 11, INK);
  p.rect(82, 73, 2, 3, 0xffffff);
  p.rect(72, 83, 16, 1, skin[0]);
  p.rect(99, 72, 10, 11, 0xffffff);
  p.rect(104, 72, 5, 11, INK);
  p.rect(105, 73, 2, 3, 0xffffff);
  p.rect(99, 83, 10, 1, skin[0]);
  p.poly(
    [
      [68, 64],
      [91, 67],
      [91, 71],
      [68, 68],
    ],
    INK,
  );
  p.poly(
    [
      [97, 67],
      [112, 64],
      [112, 68],
      [97, 71],
    ],
    INK,
  );
  p.rect(108, 96, 6, 1, skin[0]);
  p.poly(
    [
      [88, 106],
      [108, 104],
      [112, 100],
      [113, 102],
      [109, 107],
      [88, 109],
    ],
    mix(skin[0], INK, 0.65),
  ); // smirk
  p.rect(92, 113, 12, 1, skin[0]);
  // headwear
  if (look === 'beanie') {
    part2(p, q => {
      const t = new Pix(q.w, q.h);
      t.disc(77, 54, 41, 36, hair);
      for (let y = 0; y < 60; y++)
        for (let x = 0; x < q.w; x++) {
          const c = t.get(x, y);
          if (c !== -1) q.set(x, y, c);
        }
      shaded(
        q,
        [
          [35, 54],
          [119, 50],
          [121, 66],
          [36, 70],
        ],
        [hair[0], hair[0], hair[1]],
        0.15,
        0.6,
      );
      for (let x = 40; x < 120; x += 6) q.line(x, 56, x, 68, mix(hair[0], INK, 0.35));
      q.disc(72, 16, 10, 10, hair);
    });
  } else if (look === 'cap') {
    part2(p, q => {
      const t = new Pix(q.w, q.h);
      t.disc(77, 54, 40, 33, hair);
      for (let y = 0; y < 62; y++)
        for (let x = 0; x < q.w; x++) {
          const c = t.get(x, y);
          if (c !== -1) q.set(x, y, c);
        }
      shaded(
        q,
        [
          [40, 56],
          [8, 66],
          [8, 74],
          [42, 68],
        ],
        [hair[0], hair[0], hair[1]],
      ); // brim, worn backwards
      q.disc(94, 58, 9, 6, skin[1]); // the gap above the strap
      q.rect(84, 60, 22, 3, hair[0]);
    });
    p.poly(
      [
        [96, 62],
        [116, 60],
        [112, 68],
        [100, 66],
      ],
      mix(C.skin, INK, 0.62),
    ); // fringe
  } else if (look === 'puffs') {
    part2(p, q => {
      const t = new Pix(q.w, q.h);
      t.disc(76, 50, 37, 24, hair);
      for (let y = 0; y < 56; y++)
        for (let x = 0; x < q.w; x++) {
          const c = t.get(x, y);
          if (c !== -1 && y < 56 - (x > 78 ? (x - 78) * 0.12 : 0)) q.set(x, y, c);
        }
    });
  }
  return p;
}

// ---- backdrops ----------------------------------------------------------------------------------------------------
/** Diagonal speed-line card: the 16-bit way to make a still frame feel fast. */
export function speedCard(w: number, h: number, c1: number, c2: number, seed = 1): Pix {
  const p = new Pix(w, h);
  p.each((x, y) => {
    const d = x * 0.5 + y,
      band = Math.floor(d / 22),
      f = (d / 22) % 1;
    const h1 = ((band * 2654435761) ^ (seed * 97)) >>> 0;
    const dark = h1 % 5 < 2;
    return f > 0.82 && bayer(x, y) > 0.4 ? mix(c1, 0xffffff, 0.18) : dark ? (bayer(x, y) > 0.35 ? c2 : c1) : c1;
  });
  return p;
}
/** Rays from a point: freeze-frame burst. Stripes only — never a full-screen flash. */
export function burst(w: number, h: number, cx: number, cy: number, c1: number, c2: number): Pix {
  const p = new Pix(w, h);
  p.each((x, y) => {
    const a = Math.atan2(y - cy, x - cx),
      d = Math.hypot(x - cx, y - cy),
      k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 36);
    return k % 2 ? (d < 120 && bayer(x, y) > d / 120 ? c2 : c1) : c2;
  });
  return p;
}
/** Repeat a strip downward with a solid fill, so a skyline can be seen from above its roofs. */
function tall(src: Pix, extra: number, fill: number): Pix {
  const p = new Pix(src.w, src.h + extra);
  p.blit(src);
  p.rect(0, src.h, src.w, extra, fill);
  return p;
}

/** A flyer taped to the wall. The goal of the whole story on one piece of paper. */
export function flyer(lines: { title: [string, string]; sub: string[] }): Pix {
  const w = 86,
    h = 92,
    p = new Pix(w + 4, h + 4);
  p.rect(3, 3, w, h, mix(INK, 0x351c34, 0.5));
  p.rect(0, 0, w, h, 0xf2ead8);
  p.rect(0, 0, w, 1, 0xffffff);
  p.rect(0, h - 1, w, 1, 0xc8bca0);
  p.rect(w - 1, 0, 1, h, 0xc8bca0);
  p.rect(0, 0, w, 31, 0xc2255c);
  for (let x = 0; x < w; x++) for (let y = 27; y < 31; y++) if (bayer(x, y) > (31 - y) / 5) p.set(x, y, 0xf2ead8);
  for (const tx of [0, w - 9]) p.rect(tx, 0, 9, 3, 0xd8d0a8); // tape
  textC(p, w / 2, 4, lines.title[0], 2, 0xffd23f, INK);
  textC(p, w / 2, 16, lines.title[1], 2, 0xffd23f, INK);
  // globe on a rail: the comp travels
  const cx = w / 2,
    cy = 43;
  p.part(q => {
    q.disc(cx, cy, 10, 10, ramp(0x00a8e0));
  });
  for (const [gx, gy, gw, gh] of [
    [-6, -6, 5, 4],
    [-2, -3, 6, 6],
    [3, 2, 4, 4],
    [-7, 2, 3, 3],
  ])
    p.rect(cx + gx, cy + gy, gw, gh, 0x3dff8f);
  p.rect(cx - 16, cy + 11, 32, 2, INK);
  p.rect(cx - 16, cy + 10, 32, 1, 0xb8c2d8);
  lines.sub.forEach((s, i) => textC(p, w / 2, 58 + i * 10, s, 1, i === 0 ? 0xc2255c : INK, -1));
  return p;
}

/**
 * The game's middle background layer (T-31, `city-near` in the game): the opaque row of low buildings between the wall
 * and the two skylines. Same painter, size and seed as the game's New York (`backstreet`, `NEAR_W`×`NEAR_H`, `NEAR_ROOFS`,
 * seed 47 in `game/textures.ts` and `game/art/cities.ts` — copied as numbers because those files pull in Phaser), so it
 * is the same block and it tiles the same way.
 */
const BLOCK_W = 960,
  BLOCK_H = 260,
  BLOCK_ROOFS = 56;
export const cityBlock = (): Pix => once('city-block', () => backstreet(BLOCK_W, BLOCK_H, BLOCK_ROOFS, 47));
/**
 * Where it stands and how much of the camera it follows. Top edge as in `backdrop.ts` (`NEAR_TOP`): its lowest roofs
 * just clear the wall's top. Its share is the game's 0.75 of the camera's climb (`NEAR_Y`), which here sits between the
 * near skyline (0.55) and the wall (1) for pans and zooms too.
 */
export const BLOCK_PAR = 0.75,
  BLOCK_TOP = WALL_TOP - BLOCK_ROOFS - 6;

export interface City {
  layers: Layer[];
  width: number;
  /** world y added to every street constant */ dy: number;
  flyerAt?: [number, number];
}
/**
 * The game's night street as cutscene layers. `width` is how far the camera can travel; `lift` adds sky above
 * so the camera can start over the rooftops and tilt down. `dress` paints extras onto the street layer.
 */
export function city(width: number, lift = 0, dress?: (p: Pix, dy: number) => void): City {
  const H = SH + lift,
    main = new Pix(width, H);
  const w = wall(width, STREET_TOP - WALL_TOP);
  main.blit(w.pix, 0, WALL_TOP + lift);
  main.blit(street(width, SH - STREET_TOP), 0, STREET_TOP + lift);
  dress?.(main, lift);
  // the sky and skylines are the same in every street shot: paint them once
  const far = once('city-far', () => tall(skyline(640, 130, 11, false), 400, 0x2a1650)),
    near = once('city-near', () => tall(skyline(900, 150, 29, true), 400, 0x30245c));
  return {
    width,
    dy: lift,
    layers: [
      { pix: once('city-sky', () => sky(SW, 240)), par: 0 },
      { pix: far, par: 0.3, loop: true, y: 75 + lift * 0.3 },
      { pix: near, par: 0.55, loop: true, y: 62 + lift * 0.55 },
      { pix: cityBlock(), par: BLOCK_PAR, loop: true, y: BLOCK_TOP + lift * BLOCK_PAR },
      { pix: main, par: 1 },
    ],
  };
}
/** Put a game rail on a street layer: x and width in art pixels, height in pixels above the ground line. */
export function rail(p: Pix, x: number, w: number, h: number, dy = 0): void {
  const f = featureSprite({ id: 0, kind: 'rail', x: 0, w: w * 0.75, h: h * 0.75 });
  p.blit(f.pix, x - f.ox, GROUND + dy - f.oy);
}

/**
 * Street furniture from the game, for dressing a street shot (S09's roll-out): the same painters and the same sizes the levels
 * use, so the cutscene shows the street the player skates. Sizes are art pixels; the game's features are in world units (×0.75).
 * `prop()` is the sprite itself, with `ox`/`oy` from its left edge and top down to the line it stands on.
 */
export type Prop = { pix: Pix; ox: number; oy: number };
type PropLook = 'planter-box' | 'planter-brick' | 'planter-tub' | 'planter-bench';
export function prop(
  kind: 'rail' | 'ledge' | 'kicker' | 'cone',
  w: number,
  h: number,
  opts: {
    id?: number;
    skin?: 'awning';
    look?: PropLook;
    /** a shop of the story's own (name on the sign, colours) in place of one of the game's */ shop?: Shop;
  } = {},
): Prop {
  return onceProp(`${kind}|${w}|${h}|${opts.id}|${opts.skin}|${opts.look}|${opts.shop?.name}`, () => {
    const f = { id: opts.id ?? 0, kind, x: 0, w: w * 0.75, h: h * 0.75, skin: opts.skin };
    // a planter look the game does not (or no longer) paint falls back to the plain ledge rather than stopping the film
    if (opts.look)
      try {
        return featureSprite({ ...f, look: opts.look });
      } catch {
        /* plain ledge below */
      }
    return opts.shop ? featureSpriteIn(f, { ...NYC_LOOK, shops: [opts.shop] }) : featureSprite(f);
  });
}
const props = new Map<string, Prop>();
const onceProp = (key: string, make: () => Prop): Prop => {
  let p = props.get(key);
  if (!p) props.set(key, (p = make()));
  return p;
};
/** Stand a prop on a street layer with its left edge at x. `lane` moves its foot up (−) or down (+) the pavement from the skating line. */
export function stand(p: Pix, f: Prop, x: number, lane = 0, dy = 0): void {
  p.blit(f.pix, x - f.ox, GROUND + dy + lane - f.oy);
}
/** How high an awning's bar is above the skating line (the game's `AWNING_H`, 64 world units), and a planter's edge (16). */
export const AWNING_UP = 85,
  PLANTER_UP = 21;
/** Where a planter stands in a cutscene: back against the shop, two rows out from the wall's foot — the pavement in front stays open. */
export const BACK_LANE = -5;

/** Pointer line + caption plate for anatomy callouts, as one sprite anchored on the pointed-at spot. */
export function callout(s: string, dx: number, dy: number, c: number): { pix: Pix; ax: number; ay: number } {
  const tw = s.length * 12 + 8,
    w = Math.abs(dx) + tw + 6,
    h = Math.abs(dy) + 24;
  const ax = dx < 0 ? w - 3 : 3,
    ay = dy < 0 ? h - 3 : 3;
  const pix = once(`co|${s}|${dx}|${dy}|${c}`, () => {
    const p = new Pix(w, h),
      ex = ax + dx,
      ey = ay + dy;
    p.part(q => {
      q.line(ax, ay, ex, ey, c);
      q.line(ax, ay + 1, ex, ey + 1, c);
      q.disc(ax, ay, 2.5, 2.5, c);
    });
    const px = dx < 0 ? ex - tw + 2 : ex - 2,
      py = dy < 0 ? ey - 10 : ey - 9;
    p.part(q => {
      q.rect(px, py, tw, 20, c);
    });
    text(p, px + 4, py + 3, s, 2, INK, -1);
    return p;
  });
  return { pix, ax, ay };
}
