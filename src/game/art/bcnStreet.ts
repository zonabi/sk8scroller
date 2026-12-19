import type { Feature } from '../../core/level';
import { INK, Pix, bayer, mix } from './pixel';
import { CURB, RAIL_UP, STEEL, type BlockClip, type BlockGeom, type BlockSkin, type CityLook, type Sprite } from './world';

/**
 * T-41b: what stands on Barcelona's street that is its own — the apartment block with iron balconies, the tiled bench, the
 * café's table and its menu board. All of it is paint over what the rules already have (a fire escape's rails, a recessed
 * ledge, a cone, a barrier): nothing here changes a size, a height or a grind line, and nothing is stored with a stage.
 *
 * Every paint is chosen under the re-lighting's lamp line (art/daytime.ts: r > 196, g > 128, b < 190, r − b > 56), which
 * `tests/bcnStreet.test.ts` checks pixel by pixel; the only things over it are the ones in `BCN_LAMPS`: lit doors and a lantern.
 */

/** The colours that are meant to stay lit at night: the glass of a lit door or bar, and a lantern. (Hazed like the wall before use.) */
const LIT = [0xf0b85a, 0xf6cc78, 0xe0a04a] as const;
const LANTERN = 0xffe9a8;
/** After the wall's haze, as they land in a sprite: what the lamp-line test allows. */
export const bcnLamps = (look: CityLook): Set<number> => new Set([...LIT.map(c => hazed(c, look)), LANTERN]);

/** A paint brought just under the lamp line, keeping its hue (as `settle` does for the backdrop in barcelona.ts). */
const calm = (c: number): number => {
  const r = (c >> 16) & 255,
    g = (c >> 8) & 255,
    b = c & 255;
  if (!(r > 196 && g > 128 && b < 190 && r - b > 56)) return c;
  const k = 196 / r;
  return (196 << 16) | (Math.round(g * k) << 8) | Math.round(b * k);
};
const hazed = (c: number, look: CityLook): number => mix(c, look.haze, 0.3 * look.hazeK);
const hash = (a: number, b: number): number => {
  let t = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d) >>> 0;
  return (t ^ (t >>> 13)) >>> 0;
};

// ---- the apartment block ------------------------------------------------------------------------------------------------

/** Shutters: one colour a building. */
const SHUTTERS = [0x2f6a5a, 0x34508a, 0x6a4634, 0x4a6a48];
/** The band of glazed tile under the cornice: the wall's own blue, cream and green, and a mustard that is no lamp. */
const BAND = [0x1c7ec0, 0xe8e2d2, 0xc09a44, 0x2a9c8e];
/** A column of openings (a door and its two shutters) is 36 wide; columns stand 58 apart, centred on the building. */
const COL = 58,
  COL_W = 36;
const columns = (W: number): number[] => {
  const n = Math.max(1, Math.floor((W - 24 + COL - COL_W) / COL)),
    left = Math.round((W - (n * COL - (COL - COL_W))) / 2),
    out: number[] = [];
  for (let i = 0; i < n; i++) out.push(left + i * COL);
  return out;
};
const ironOf = (look: CityLook): [number, number, number] => {
  const base = look.iron ?? 0x3a3442;
  return [mix(base, INK, 0.35), base, mix(base, 0x9aa2c4, 0.38)];
};

/**
 * A stucco front: a cornice and a band of tile, tall shuttered doors on every upper floor (each behind its own little iron
 * guard, as every window there has), a string course where each balcony's slab stands, and an arcade at the street — one
 * arch of it a bar with its lights on, wide and tall enough for a skater to roll in.
 */
function facade(q: BlockClip, g: BlockGeom, look: CityLook): void {
  const { W, BH, floors, sl, sr, far, Y, r, id } = g,
    GF = Math.round((BH - 6) / floors);
  const base = calm(far(look.blocks[id % look.blocks.length])),
    lt = calm(mix(base, 0xf0e6dc, 0.2)),
    dk = mix(base, 0x6a3a4a, 0.2),
    shade = mix(base, INK, 0.32),
    trim = calm(far(look.trim)),
    trimLt = calm(mix(trim, 0xffffff, 0.35)),
    trimDk = mix(trim, 0x6a4a5e, 0.34),
    glass = far(0x1c1a34),
    glint = mix(glass, 0x6a78b0, 0.35),
    iron = ironOf(look).map(far),
    lit = LIT.map(c => hazed(c, look)),
    shut = far(SHUTTERS[(id * 7 + 3) % SHUTTERS.length]),
    shutDk = mix(shut, INK, 0.3),
    shutLt = mix(shut, 0xd8e0e0, 0.22);
  // stucco, flecked, a little damp toward the pavement, on a plinth of stone
  const stone = calm(mix(trim, base, 0.35));
  for (let y = 14; y < BH; y++)
    for (let x = sl; x < sr; x++) {
      const k = (x * 13 + y * 7) % 37;
      let c = k === 0 ? lt : k === 9 ? dk : base;
      if (y > BH - 28 && bayer(x, y) < (y - (BH - 28)) / 64) c = mix(c, 0x8a4a2a, 0.14);
      if (y >= BH - 9)
        c =
          y === BH - 9 || x % 24 === 0
            ? mix(stone, INK, 0.3)
            : y === BH - 8
              ? calm(mix(stone, 0xffffff, 0.25))
              : (x * 11 + y * 17) % 41 === 0
                ? dk
                : stone;
      q.set(x, y, c);
    }
  // quoins up both corners
  for (let y = 14; y < BH - 9; y++) {
    const c = Math.floor(y / 8) % 2 ? lt : calm(mix(base, lt, 0.4));
    q.rect(0, y, y % 8 === 0 ? 4 : 3, 1, y % 8 === 0 ? dk : c);
    q.rect(W - (y % 8 === 0 ? 4 : 3), y, y % 8 === 0 ? 4 : 3, 1, y % 8 === 0 ? dk : c);
  }
  // the cornice, its dentils, and the band of tile under it
  q.rect(-2, 0, W + 4, 1, trimLt);
  q.rect(-2, 1, W + 4, 2, trim);
  q.rect(-2, 3, W + 4, 1, trimDk);
  for (let x = sl; x < sr; x++) {
    q.set(x, 4, x % 6 < 3 ? trim : shade);
    q.set(x, 5, x % 6 < 3 ? trimDk : shade);
    const t = Math.floor(x / 8),
      u = x % 8,
      c = far(BAND[t & 3]);
    q.set(x, 6, shade);
    for (let y = 0; y < 6; y++)
      q.set(
        x,
        7 + y,
        u === 0
          ? mix(c, INK, 0.4)
          : u >= 3 && u <= 4 && y >= 2 && y <= 3
            ? far(BAND[(t + 1) & 3])
            : y === 0
              ? calm(mix(c, 0xffffff, 0.3))
              : c,
      );
    q.set(x, 13, shade);
    if (bayer(x, 14) < 0.5) q.set(x, 14, dk);
  }
  const cols = columns(W);
  // upper floors: a string course at each balcony's slab, and a tall door in every column
  for (let s = 1; s < floors; s++) {
    const deck = Y(GF * s - (CURB - 1)); // the row a balcony's slab starts on
    q.rect(0, deck, W, 1, trimLt);
    q.rect(0, deck + 1, W, 2, trim);
    q.rect(0, deck + 3, W, 1, trimDk);
    for (let x = sl; x < sr; x++) if (bayer(x, deck + 4) < 0.45) q.set(x, deck + 4, dk);
    const DH = 88,
      top = deck - DH;
    for (const x0 of cols) {
      const dice = r.next(),
        on = dice < 0.36,
        closed = dice >= 0.74,
        dx = x0 + 7; // the opening: 22 wide
      // surround and a lintel with a little weight to it
      q.rect(dx - 1, top - 1, 24, DH + 1, trimDk);
      q.rect(dx - 3, top - 4, 28, 2, trim);
      q.rect(dx - 3, top - 4, 28, 1, trimLt);
      q.rect(dx - 2, top - 2, 26, 1, trimDk);
      if (closed) {
        // both leaves shut: louvres from head to foot
        for (let y = 0; y < DH; y++)
          for (let i = 0; i < 22; i++)
            q.set(dx + i, top + y, i === 10 || i === 11 ? shutDk : y % 3 === 2 ? shutDk : i === 0 || i === 12 ? shutLt : shut);
      } else {
        for (let y = 0; y < DH; y++)
          for (let i = 0; i < 22; i++)
            q.set(
              dx + i,
              top + y,
              on ? (bayer(dx + i, top + y) < y / 96 ? lit[2] : (i + y) % 23 < 2 ? lit[1] : lit[0]) : (i + y) % 17 < 2 ? glint : glass,
            );
        q.rect(dx + 10, top, 2, DH, trimDk); // the two leaves
        q.rect(dx, top + 20, 22, 1, trimDk);
        q.rect(dx, top + 58, 22, 1, trimDk);
        // shutters folded back against the wall either side
        for (const sx of [x0, x0 + 30])
          for (let y = 0; y < DH; y++)
            for (let i = 0; i < 6; i++) q.set(sx + i, top + y, i === 0 ? shutLt : y % 3 === 2 || i === 5 ? shutDk : shut);
      }
      // its guard: a low run of dark iron standing on the string course (lower than a balcony's bar, and it does not shine)
      const gt = deck - 10;
      q.rect(dx - 3, gt, 28, 1, iron[2]);
      q.rect(dx - 3, deck - 2, 28, 1, iron[1]);
      for (let x = dx - 3; x < dx + 25; x += 3) q.rect(x, gt + 1, 1, 9, iron[1]);
      q.rect(dx - 3, gt, 1, 10, iron[0]);
      q.rect(dx + 24, gt, 1, 10, iron[0]);
    }
  }
  // the street floor: an arcade. One arch is a bar with its lights on; the others are a shop's shutter down, or a street door
  const R = 17,
    spring = Y(64),
    bar = r.int(0, cols.length - 1),
    foot = BH;
  cols.forEach((x0, i) => {
    const kind = i === bar ? 'bar' : r.next() < 0.5 ? 'door' : 'shop',
      ax = x0 + 1,
      cx = ax + R; // the opening: 34 wide, its head a half circle
    const inside = (x: number, y: number, grow = 0): boolean => {
      if (x < ax - grow || x >= ax + 2 * R + grow || y >= foot) return false;
      if (y >= spring) return true;
      const ddx = x + 0.5 - cx,
        ddy = spring - y - 0.5;
      return ddx * ddx + ddy * ddy <= (R + grow) * (R + grow);
    };
    const wood = far(kind === 'door' ? 0x5a3a30 : 0x3e3a44),
      woodDk = mix(wood, INK, 0.35),
      woodLt = mix(wood, 0xc8b8a8, 0.25),
      metal = far(0x6a7684),
      metalDk = mix(metal, INK, 0.3);
    for (let y = spring - R - 3; y < foot; y++)
      for (let x = ax - 3; x < ax + 2 * R + 3; x++) {
        if (!inside(x, y, 3)) continue;
        if (!inside(x, y)) {
          // the arch's stone: voussoirs round the head, jambs down the sides
          const head = y < spring,
            a = head ? Math.floor(((Math.atan2(spring - y, x + 0.5 - cx) / Math.PI) * 11 + 11) % 11) : Math.floor(y / 9);
          q.set(x, y, inside(x, y, 1) ? trimDk : a % 2 ? trim : mix(trim, trimDk, 0.3));
          continue;
        }
        const u = x - ax,
          v = y - spring; // v < 0: in the head
        let c: number;
        if (kind === 'bar') {
          // lit from inside: glass in a dark frame, a fanlight, and the stools at the counter seen through it
          c = bayer(x, y) < (v + R) / 150 ? lit[2] : (u + v + 400) % 29 < 2 ? lit[1] : lit[0];
          if (u === 16 || u === 17 || v === 0 || v === -1 || (v < 0 && (u === 8 || u === 25))) c = woodDk;
          if (v >= 26 && v < 28 && [5, 6, 7, 8, 9, 21, 22, 23, 24, 25, 26].includes(u) && u !== 26) c = woodDk; // stool seats
          if (v >= 28 && (u === 7 || u === 23)) c = woodDk; // and their legs
          if (v >= 20 && v < 22 && u > 1 && u < 32) c = mix(lit[2], INK, 0.35); // the counter
          if (y >= foot - 2) c = woodDk;
        } else if (kind === 'door') {
          // a street door in two leaves, panelled; a grille in the head
          if (v < 0) c = u === 16 || u === 17 || (u + v + 64) % 6 === 0 || (u - v + 64) % 6 === 0 ? iron[1] : glass;
          else {
            const leaf = u < 17 ? u : u - 17,
              pv = v % 22;
            c =
              v < 2
                ? woodDk
                : leaf === 0 || leaf === 16
                  ? woodDk
                  : leaf >= 3 && leaf <= 13 && pv >= 4 && pv <= 18
                    ? leaf === 3 || pv === 4
                      ? woodDk
                      : wood
                    : woodLt;
            if (u === 14 && v >= 30 && v < 34) c = STEEL[1]; // the handle
          }
        } else {
          // a shop with its shutter down
          c = v < 0 && v > -3 ? metalDk : (y + 1) % 3 === 0 ? metalDk : (u * 5 + y * 3) % 31 === 0 ? mix(metal, 0xffffff, 0.2) : metal;
          if (y >= foot - 3) c = metalDk;
        }
        q.set(x, y, c);
      }
    // a keystone, and shade under the head
    q.rect(cx - 2, spring - R - 5, 4, 5, trim);
    q.rect(cx - 2, spring - R - 5, 4, 1, trimLt);
    q.rect(cx + 1, spring - R - 4, 1, 4, trimDk);
    if (kind === 'bar') {
      // a lantern on the pier beside it
      const lx = ax + 2 * R + 7,
        ly = spring - 8;
      q.rect(lx - 3, ly - 3, 4, 1, iron[1]);
      q.rect(lx, ly - 3, 1, 3, iron[1]);
      q.rect(lx - 1, ly, 3, 5, LANTERN);
      q.rect(lx - 2, ly - 1, 5, 1, iron[0]);
      q.rect(lx - 1, ly + 5, 3, 1, iron[0]);
    }
  });
}

/**
 * A balcony: a stone slab on scrolled corbels, and a run of wrought iron — thin bars, a rail under the top and one over the
 * slab, a row of knots between. The wall and its doors show through it. Its top bar is the game's bright one, drawn over.
 */
function balcony(q: Pix, a: number, b: number, bar: number, g: BlockGeom, look: CityLook): void {
  const deck = bar + RAIL_UP,
    iron = ironOf(look).map(g.far),
    trim = g.far(look.trim),
    trimLt = mix(trim, 0xffffff, 0.35),
    trimDk = mix(trim, 0x6a4a5e, 0.34),
    under = mix(trim, INK, 0.5);
  // slab
  q.rect(a - 3, deck, b - a + 6, 1, trimLt);
  q.rect(a - 3, deck + 1, b - a + 6, 2, trim);
  q.rect(a - 3, deck + 3, b - a + 6, 1, trimDk);
  q.rect(a - 1, deck + 4, b - a + 2, 1, under);
  // corbels
  const n = Math.max(2, Math.round((b - a) / 58) + 1);
  for (let i = 0; i < n; i++) {
    const x = Math.round(a + 2 + ((b - a - 9) * i) / (n - 1));
    q.rect(x, deck + 4, 5, 2, trim);
    q.rect(x, deck + 6, 4, 2, trim);
    q.rect(x, deck + 8, 2, 2, trimDk);
    q.rect(x + 4, deck + 4, 1, 2, trimDk);
    q.rect(x + 3, deck + 6, 1, 2, trimDk);
  }
  // the ironwork
  for (let x = a + 1; x < b - 1; x += 3) {
    q.rect(x, bar + 4, 1, deck - bar - 4, iron[1]);
    if ((((x - a - 1) / 3) | 0) % 2 === 0) {
      q.set(x + 1, bar + 9, iron[2]);
      q.set(x + 2, bar + 10, iron[2]);
      q.set(x + 1, bar + 11, iron[2]);
    } // a knot between every other pair
  }
  q.rect(a, bar + 6, b - a, 1, iron[1]);
  q.rect(a, deck - 2, b - a, 1, iron[1]);
  q.rect(a, bar + 4, b - a, 1, iron[0]); // the shade under the bar: what keeps it off a pale wall
  for (const x of [a, b - 2]) {
    q.rect(x, bar + 2, 2, deck - bar - 2, iron[0]);
    q.rect(x, bar + 2, 1, deck - bar - 2, iron[2]);
  }
}

/** The stair from one balcony up to the next, on the wall: an iron string with its treads, thin bars up to the handrail. */
function stairway(q: Pix, a: number, b: number, barAt: (x: number) => number, g: BlockGeom, look: CityLook, behind: boolean): void {
  const iron = ironOf(look).map(g.far),
    trim = g.far(look.trim),
    trimDk = mix(trim, 0x6a4a5e, 0.34);
  // nothing of it hangs below the deck it starts from — and where that balcony runs on in front of it (a stacked block),
  // nothing of its string and treads shows through that balcony's ironwork either
  const foot = Math.max(barAt(a), barAt(b - 1)) + (behind ? 0 : RAIL_UP);
  for (let x = a; x < b; x++) {
    const t = barAt(x),
      d = t + RAIL_UP;
    if (d + 6 <= foot) {
      q.rect(x, d, 1, 3, iron[1]);
      q.set(x, d, iron[2]);
      q.set(x, d + 3, iron[0]); // the string
      if ((x - a) % 8 === 0) {
        q.rect(x, d + 4, 6, 1, trim);
        q.rect(x, d + 5, 6, 1, trimDk);
      } // treads, end on
    }
    if ((x - a) % 4 === 0) q.rect(x, t + 4, 1, Math.min(d, foot + (behind ? RAIL_UP : 0)) - t - 4, iron[1]);
    q.set(x, t + 7, iron[1]);
    q.set(x, t + 4, iron[0]);
    q.rect(x, t, 1, 2, iron[2]);
  }
  // a strut back to the wall under its middle (its ends stand on the balconies)
  for (const x of [Math.round((a + b) / 2)]) {
    const d = barAt(x) + RAIL_UP;
    q.line(x, d + 4, x + 7, d + 11, iron[0]);
    q.line(x + 1, d + 4, x + 8, d + 11, iron[1]);
  }
}

export const BCN_BLOCK: BlockSkin = { facade, balcony, stairway };

// ---- the tiled bench ----------------------------------------------------------------------------------------------------

/** Broken tile: the wall's blues and greens, a red, a violet, cream, and a mustard and an orange that are no lamps. */
const SHARDS = [0x1c7ec0, 0xc4a23c, 0xd4604a, 0x2a9c8e, 0xe8e2d2, 0x6a4c93, 0xc47a34, 0x3aa0d8, 0xe8e2d2];
const GROUT = 0xd8d0c4;
/** Rows above the grind line that the bench's back may roll into. */
const BENCH_ROOM = 8;
/**
 * Which ledges are the tiled bench: a recessed one (`step: 'setback'` — it stands at the wall, where a bench stands, and the
 * pavement runs clear in front of it), not already a planter, and then about every other one, by its id. Decided here, when
 * it is drawn: the stage's data says nothing about it.
 */
export const isBench = (f: Feature): boolean => f.kind === 'ledge' && f.step === 'setback' && !f.look && hash(f.id, 68) % 2 === 0;

/** One row of broken tile at column `x`, row `y` of a field: pieces 2–4 wide in rows of 2, a line of grout between. */
function shard(x: number, y: number, seed: number): number {
  const band = Math.floor(y / 3);
  if (y % 3 === 2) return -1;
  const sh = hash(band, seed) % 5,
    cell = Math.floor((x + sh) / 4),
    u = (x + sh) % 4,
    hh = hash(cell * 31 + band, seed + 7),
    wide = hh % 3 === 0; // some pieces run on into the next
  if (u === 3 && !wide) return -1;
  return SHARDS[(wide && u === 3 ? hash((cell + 1) * 31 + band, seed + 7) : hh) % SHARDS.length];
}
/**
 * The mosaic bench: a recessed ledge of the same footprint and height, faced in broken tile, with a back that rolls 2 to 7
 * px above the seat. The seat's edge is the grind line — the same four bright rows, on the same rows, as every ledge has —
 * and it is straight: only the back rolls, behind it (the skater is drawn in front), so the height you land on is the height you see.
 */
function bench(f: Feature, w: number, look: CityLook): Sprite {
  const h = Math.round(f.h * (4 / 3)),
    H = h - CURB - 1,
    T = BENCH_ROOM,
    p = new Pix(w + 2, T + H + 2),
    far = (c: number): number => mix(c, look.haze, 0.28 * look.hazeK),
    grout = far(GROUT),
    cap = far(0xe8e2d2),
    phase = (hash(f.id, 3) % 628) / 100,
    rise = (x: number): number => Math.max(0, Math.min(x + 1, w - x + 1, 2 + Math.round(2.5 * (1 + Math.sin(x / 9 + phase)))));
  p.part(q => {
    for (let x = 1; x <= w; x++) {
      const up = rise(x - 1);
      // the back, its tiles following its roll
      for (let k = 0; k < up; k++) {
        const y = T - up + 1 + k,
          c = k === 0 ? cap : shard(x, k + 2, f.id + 90);
        q.set(x, y, c === -1 ? grout : calm(far(k === 1 && c !== cap ? mix(c, 0xffffff, 0.18) : c)));
      }
      for (let i = 0; i < 4; i++) q.set(x, T + 1 + i, STEEL[i]); // the seat's edge: the coping
      for (let y = T + 5; y <= T + H; y++) {
        const c = shard(x, y - T - 5 + 1, f.id),
          col = c === -1 ? grout : far(c);
        q.set(x, y, y > T + H - 2 ? mix(col, INK, 0.3) : y === T + 5 ? mix(col, INK, 0.22) : col); // shade under the seat, and at its foot
      }
    }
  });
  return { pix: p, ox: 1, oy: h + 1 + T };
}

// ---- the café -----------------------------------------------------------------------------------------------------------

/**
 * A cone, as the café draws it: a low round table on an iron foot, a cup and a bottle left on it. The same canvas, anchor and
 * footprint as the cone, its top where the cone's hitbox ends (13 px up), and only the bottle above that, as the cone's tip is.
 * Every cone in the city is this one picture (the game keeps one texture for cones), so a cluster is a row of tables.
 */
function cafeTable(w: number, look: CityLook): Sprite {
  const p = new Pix(17, 20),
    red = 0xb8303c,
    iron = ironOf(look);
  p.part(q => {
    q.rect(2, 5, 13, 1, mix(red, 0xf0d0d0, 0.45));
    q.rect(2, 6, 13, 1, red);
    q.rect(3, 7, 11, 1, mix(red, INK, 0.4));
    q.rect(2, 5, 2, 1, mix(red, 0xffffff, 0.7));
    q.rect(8, 8, 2, 8, iron[1]);
    q.rect(8, 8, 1, 8, iron[2]);
    q.rect(6, 16, 6, 1, iron[1]);
    q.rect(4, 17, 10, 1, iron[1]);
    q.rect(4, 17, 4, 1, iron[2]);
    q.rect(3, 18, 3, 1, iron[0]);
    q.rect(12, 18, 3, 1, iron[0]);
    q.rect(8, 18, 2, 1, iron[0]);
    // a cup on its saucer, a bottle
    q.rect(4, 3, 3, 2, 0xe8e2d2);
    q.set(6, 3, 0xc8c0b4);
    q.rect(11, 1, 2, 4, 0x2f7a52);
    q.set(11, 1, 0x58a878);
    q.rect(11, 3, 2, 1, 0xe8e2d2);
  });
  return { pix: p, ox: 8 - Math.round(w / 2), oy: 19 };
}

/** The chalk on the board, 12 × 17: a cup, and lines of writing. */
const CHALK = [
  '............',
  '..##.##.##..',
  '............',
  '...r....r...',
  '..rrrrrrrr..',
  '..rrrrrrrr.r',
  '..rrrrrrrrr.',
  '...rrrrrr...',
  '.rrrrrrrrrr.',
  '............',
  '.####.###...',
  '............',
  '.##.#####.y.',
  '............',
  '.###.##...y.',
  '............',
  '.#####.##.y.',
];
/**
 * A barrier, as the café draws it: its menu board, an A-frame of wood with a chalked slate. The barricade's canvas, anchor
 * and footprint (16 px wide in a 24 px picture), and exactly as tall as the hitbox: nothing stands above it.
 */
function menuBoard(f: Feature, w: number): Sprite {
  const h = Math.round(f.h * (4 / 3)),
    p = new Pix(24, h + 8),
    top = 7,
    foot = h + 6,
    wood = 0xa8703a,
    woodLt = 0xc4925a,
    woodDk = 0x6e4428,
    slate = 0x2c3a34,
    chalk: Record<string, number> = { '#': 0xe8e4d8, r: 0xd4606a, y: 0xc4b060 };
  p.part(q => {
    // the far leg of the frame, leaning back
    q.rect(19, top + 4, 2, foot - top - 4, woodDk);
    q.rect(4, top, 16, foot - top - 3, wood);
    q.rect(4, top, 16, 1, woodLt);
    q.rect(4, top, 1, foot - top - 3, woodLt);
    q.rect(19, top + 1, 1, foot - top - 4, woodDk);
    q.rect(4, foot - 4, 16, 1, woodDk);
    q.rect(6, top + 2, 12, foot - top - 8, slate);
    for (let y = 0; y < CHALK.length && top + 3 + y < foot - 6; y++)
      for (let x = 0; x < 12; x++) {
        const c = chalk[CHALK[y][x]];
        if (c !== undefined) q.set(6 + x, top + 3 + y, c);
      }
    q.rect(4, foot - 3, 2, 3, wood);
    q.rect(4, foot - 3, 1, 3, woodLt);
    q.rect(18, foot - 3, 2, 3, wood);
    q.rect(11, top - 1, 2, 1, STEEL[2]); // the hinge
  });
  return { pix: p, ox: 12 - Math.round(w / 2), oy: h + 7 };
}

/** Barcelona's own dress for what stands on its street (`CityLook.dress`). Null: drawn as in any city. */
export function bcnDress(f: Feature, w: number, look: CityLook): Sprite | null {
  if (isBench(f)) return bench(f, w, look);
  if (f.kind === 'cone') return cafeTable(w, look);
  if (f.kind === 'barrier') return menuBoard(f, w);
  return null;
}

/** T-41c: how far apart a plaza's lamp poles stand, art px (240 world px): one `bcnPlaza` picture is one such stretch. */
export const PLAZA_UNIT = 320;
/**
 * T-41c: what dresses a plaza, as the stage 2 mock-up has it: a string of bulbs sagging from one iron pole to the next, and
 * an orange tree in a terracotta tub between them. Scenery only — it stands at the back of the plaza, against the wall,
 * behind everything that can be skated — and the game lays as many of these end to end as a plaza is long (the poles at
 * the two ends of the picture are the same pole as the next picture's). The bulbs are the one thing here over the lamp
 * line, on purpose: they stay lit at night. The oranges are kept under it.
 */
export function bcnPlaza(look: CityLook): Sprite {
  const W = PLAZA_UNIT + 3,
    H = 84,
    p = new Pix(W, H),
    iron = ironOf(look),
    wire = mix(INK, 0x8a8a9a, 0.3);
  // the string first, so the poles and the tree's crown stand in front of it
  for (let x = 2; x <= PLAZA_UNIT; x++) {
    const t = (x - 1) / PLAZA_UNIT,
      y = Math.round(5 + Math.sin(t * Math.PI) * 13);
    p.set(x, y, wire);
    if (x % 16 === 8) {
      p.rect(x - 1, y + 1, 3, 4, INK);
      p.rect(x, y + 1, 1, 1, wire);
      p.rect(x - 1, y + 2, 2, 2, LANTERN);
      p.set(x, y + 3, 0xf6cc78);
    }
  }
  for (const x of [0, PLAZA_UNIT])
    p.part(q => {
      q.rect(x, 3, 3, H - 4, iron[1]);
      q.rect(x, 3, 1, H - 4, iron[2]);
      q.rect(x - 1 < 0 ? 0 : x - 1, H - 3, x - 1 < 0 || x + 4 > W ? 3 : 5, 2, iron[0]);
      q.rect(x, 2, 3, 2, iron[2]);
    });
  // the tree: a tub, a thin trunk, a round crown with fruit
  const cx = PLAZA_UNIT >> 1,
    tub = [0x7a3a2c, 0xb05a3a, 0xc47a52],
    leaf = [0x1f5a3c, 0x2f7f4e, 0x58a868];
  p.part(q => {
    q.rect(cx - 1, H - 36, 3, 24, 0x5a3a2a);
    q.rect(cx - 1, H - 36, 1, 24, 0x7a543a);
  });
  p.part(q => {
    q.rect(cx - 7, H - 13, 15, 12, tub[1]);
    q.rect(cx - 7, H - 13, 15, 2, tub[2]);
    q.rect(cx - 7, H - 4, 15, 3, tub[0]);
    q.rect(cx + 5, H - 11, 3, 10, tub[0]);
  });
  p.part(q => {
    q.disc(cx, H - 46, 15, 13, leaf[1]);
    q.disc(cx - 4, H - 50, 8, 6, leaf[2]);
    q.disc(cx + 5, H - 41, 8, 6, leaf[0]);
    for (const [dx, dy] of [
      [-8, -3],
      [4, -8],
      [9, 1],
      [-2, 5],
      [-10, 4],
      [1, -1],
      [6, 7],
    ]) {
      q.rect(cx + dx, H - 46 + dy, 2, 2, 0xc47a20);
      q.set(cx + dx, H - 46 + dy, 0xc4a04a);
    }
  });
  return { pix: p, ox: 1, oy: H - 1 };
}

/** T-41d: one picture of `bcnLane` is this long, art px; the game lays whole ones, on the world's own grid. */
export const LANE_UNIT = 320;
/**
 * T-41d (his word and his two photographs, 2026-12-18: the "Rollie Pollie pill shaped lane dividers" of Barcelona's cycle
 * lanes): a stretch of cycle lane along the road, just off the kerb — a white line with a row of low black humps on it,
 * each banded in white. Scenery on the road, seen side on; nothing here can be touched. `oy` is the road row the white
 * line's top lies on, counted from the street tile's top.
 */
export function bcnLane(): Sprite {
  const H = 11,
    L = 24,
    p = new Pix(LANE_UNIT, H),
    line = 0xe4e4dc,
    hump = [0x16161e, 0x2c2c38, 0x4a4a58];
  p.rect(0, H - 2, LANE_UNIT, 2, line);
  p.rect(0, H - 1, LANE_UNIT, 1, mix(line, INK, 0.3));
  for (let x = 8; x + L <= LANE_UNIT; x += 40)
    p.part(q => {
      // a hump: a flattened dome, 24 long and 9 tall, lit from the upper left, with white bands that lean back as it curves
      for (let i = 0; i < L; i++) {
        const t = (i - (L - 1) / 2) / (L / 2),
          h = Math.max(1, Math.round(9 * Math.sqrt(1 - t * t)));
        for (let j = 0; j < h; j++) {
          const band = (i + (j >> 1)) % 6 < 2 && i > 1 && i < L - 2 && j > 0;
          q.set(
            x + i,
            H - 2 - j,
            band ? (j > 4 ? 0xf2f2ea : 0xc4c4c0) : j === h - 1 && i < L * 0.6 ? hump[2] : i > L - 6 || j === 0 ? hump[0] : hump[1],
          );
        }
      }
    });
  return { pix: p, ox: 0, oy: 31 - (H - 2) };
}
