/**
 * CONCEPT ART ONLY — nothing here is used by the game.
 * Two review sheets, painted with the game's own art (street tile, back wall, shop front, rail, skater sprites):
 *   docs/concept/slopes-bends.png    slopes with more than one angle ("have a few bends — show me this as mockup first")
 *   docs/concept/ledge-planters.png  the shop's front step redrawn as planters ("show me a mockup of the planter options")
 * Usage: npm run mockups   (or: npx tsx tools/mockups.ts)
 */
import fs from 'node:fs';
import { SKATERS } from '../src/core/skaters';
import type { Feature } from '../src/core/level';
import { INK, Pix, bayer, mix, ramp, type Ramp } from '../src/game/art/pixel';
import { GY, OX, POSES, drawSkater } from '../src/game/art/skater';
import { backstreet, featureSprite, sky, skyline, street, streetRaised, wall } from '../src/game/art/world';
import { writePng } from './sprites';

const W = 640,
  H = 360,
  WALL_H = 96,
  STREET_TOP = 297,
  GROUND = 304,
  K = 4 / 3;
const STEEL = [0xf4f7ff, 0xb8c2d8, 0x8a94ae, 0x565f7a];
const YELLOW = 0xffd23f,
  PINK = 0xff3d6e,
  WHITE = 0xf5f5f5,
  CYAN = 0x00d9ff,
  PAPER = 0x1c1230;

// ---- lettering (5×7, as in tools/cities.ts, with the digits and punctuation captions need) -------------------------
// prettier-ignore
const FONT: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01111100001000010000100001000001111', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01111100001000010011100011000101111', H: '10001100011000111111100011000110001',
  I: '11111001000010000100001000010011111', J: '00111000010000100001000011000101110', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111', '3': '11110000010000101110000010000111110',
  '4': '10010100101001011111000100001000010', '5': '11111100001111000001000011000101110', '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010001001100',
  '-': '00000000000000011111000000000000000', '—': '00000000000000011111000000000000000', '·': '00000000000000000100000000000000000',
  '.': '00000000000000000000000000010000100', ',': '00000000000000000000001000010001000', ':': '00000001000010000000001000010000000',
  '/': '00001000010001000100010001000010000', '%': '11001110100001000100010000101110011', '(': '00010001000100001000010000010000010',
  ')': '01000001000001000010000100010001000', '+': '00000001000010011111001000010000000', '=': '00000000001111100000111110000000000',
  "'": '00100001000100000000000000000000000', '!': '00100001000010000100001000000000100', '?': '01110100010000100010001000000000100',
};
function text(p: Pix, x: number, y: number, s: string, scale: number, c: number, shadow: number = INK): number {
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch];
    if (g)
      for (let i = 0; i < 35; i++)
        if (g[i] === '1') p.rect(x + (i % 5) * scale + 1, y + Math.floor(i / 5) * scale + 1, scale, scale, shadow);
    if (g) for (let i = 0; i < 35; i++) if (g[i] === '1') p.rect(x + (i % 5) * scale, y + Math.floor(i / 5) * scale, scale, scale, c);
    x += (ch === ' ' ? 4 : 6) * scale;
  }
  return x;
}
const textW = (s: string, scale: number) => [...s].reduce((n, ch) => n + (ch === ' ' ? 4 : 6) * scale, 0) - scale;
/** Break a caption into lines no wider than `max` art px. */
function wrap(s: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (textW(t, 1) > max && line) {
      out.push(line);
      line = word;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// ---- the game's backdrop, painted once (the same calls game/textures.ts makes; the wall without its graffiti, which needs a canvas) ----
const SKY = sky(W, GROUND, H - GROUND),
  FAR = skyline(W, 150, 11, false, 120),
  MID = skyline(W, 190, 29, true, 90),
  NEAR = backstreet(960, 260, 56, 47);
const WALL = wall(1920, WALL_H).pix;
WALL.each((_x, y, c) => (c === -1 ? -1 : mix(c, 0x1e1238, 0.3 + (y / WALL_H) * 0.12))); // knocked back, as in the game
const STREET_H = H - STREET_TOP,
  STREET = streetRaised(256, STREET_H, 80); // the street tile, with road enough under it for raised ground
void street;

/** Sky, skylines and the block behind, then the wall and the street standing on `lift(x)` (art px the ground is raised at column x). */
function world(lift: (x: number) => number, wallPhase: number, nearPhase = 0): Pix {
  const p = new Pix(W, H);
  p.blit(SKY);
  p.blit(FAR, 0, STREET_TOP - WALL_H - 110);
  p.blit(MID, 0, STREET_TOP - WALL_H - 120);
  for (let y = 0; y < NEAR.h; y++)
    for (let x = 0; x < W; x++) {
      const c = NEAR.get((x + nearPhase) % NEAR.w, y);
      if (c !== -1) p.set(x, 139 + y, c);
    }
  for (let x = 0; x < W; x++) {
    const top = STREET_TOP - lift(x);
    for (let y = 0; y < WALL_H; y++) {
      const c = WALL.get((x + wallPhase) % WALL.w, y);
      if (c !== -1) p.set(x, top - WALL_H + y, c);
    }
    for (let y = top; y < H; y++) p.set(x, y, STREET.get(x % 256, y - top));
  }
  return p;
}
/** A skater with the feet at (x, feetY). `slope` (rise per px, climbing to the right) leans the sprite so both skates stay on a tilted ground. */
function skater(p: Pix, who: number, pose: keyof typeof POSES, x: number, feetY: number, slope = 0): void {
  const s = drawSkater(SKATERS[who], POSES[pose]);
  for (let sy = 0; sy < s.h; sy++)
    for (let sx = 0; sx < s.w; sx++) {
      const c = s.get(sx, sy);
      if (c !== -1) p.set(x - OX + sx, feetY - GY + sy - Math.round(slope * (sx - OX)), c);
    }
}
/** A soft dithered shadow on whatever is already painted. */
function shade(p: Pix, x: number, y: number, w: number, h: number, t = 0.45, dens = 0.5): void {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (bayer(x + i, y + j) < dens) {
        const c = p.get(x + i, y + j);
        if (c !== -1) p.set(x + i, y + j, mix(c, INK, t));
      }
}
function feature(p: Pix, f: Partial<Feature>, artX: number, groundY: number): void {
  const s = featureSprite({ id: 1, x: 0, ...f } as Feature);
  p.blit(s.pix, artX - s.ox, groundY - s.oy);
}
/** A note on the picture, on a dark plate so it reads over any wall. */
function plate(p: Pix, x: number, y: number, s: string, c: number): void {
  p.rect(x - 3, y - 2, textW(s, 1) + 7, 11, INK);
  text(p, x, y, s, 1, c);
}
function bar(p: Pix, title: string, sub: string): void {
  p.rect(0, 0, W, 24, mix(INK, 0x000000, 0.2));
  p.rect(0, 24, W, 1, INK);
  const x = text(p, 8, 5, title, 2, YELLOW);
  text(p, x + 8, 10, sub, 1, WHITE);
  text(p, W - textW('CONCEPT', 1) - 8, 10, 'CONCEPT', 1, PINK);
}
/** Four panels two by two, a title over them and a caption under each, written at 2×. */
function sheet(file: string, title: string, panels: { pix: Pix; caption: string }[]): void {
  const M = 8,
    TITLE = 30,
    CAP = 24,
    cw = W + M,
    ch = H + CAP + M;
  const s = new Pix(M + cw * 2, TITLE + ch * 2);
  s.rect(0, 0, s.w, s.h, PAPER);
  s.rect(0, 0, s.w, TITLE - 6, mix(INK, 0x000000, 0.3));
  text(s, M, 5, title, 2, YELLOW);
  panels.forEach((pn, i) => {
    const x = M + (i % 2) * cw,
      y = TITLE + Math.floor(i / 2) * ch;
    s.rect(x - 1, y - 1, W + 2, H + 2, INK);
    s.blit(pn.pix, x, y);
    wrap(pn.caption, W - 4)
      .slice(0, 2)
      .forEach((line, n) => text(s, x + 2, y + H + 4 + n * 10, line, 1, 0xd8d4e8, 0x0c0816));
  });
  writePng(file, s, 2, PAPER);
  console.log(`${file}  ${s.w * 2}×${s.h * 2}`);
}

// =====================================================================================================================
// Sheet 1 — slopes with bends
// =====================================================================================================================
/** A ground profile in world px: [x, height] corners, straight between them (the game shears flat street tiles, so no curves). */
type Profile = [x: number, h: number][];
const heightAt = (pr: Profile, wx: number): number => {
  if (wx <= pr[0][0]) return pr[0][1];
  for (let i = 1; i < pr.length; i++)
    if (wx <= pr[i][0]) return pr[i - 1][1] + ((pr[i][1] - pr[i - 1][1]) * (wx - pr[i - 1][0])) / (pr[i][0] - pr[i - 1][0]);
  return pr[pr.length - 1][1];
};
const gradeAt = (pr: Profile, wx: number): number => {
  for (let i = 1; i < pr.length; i++) if (wx <= pr[i][0]) return (pr[i][1] - pr[i - 1][1]) / (pr[i][0] - pr[i - 1][0]);
  return 0;
};

interface Rider {
  at: number;
  who: number;
  pose: keyof typeof POSES;
}
function slopePanel(
  title: string,
  sub: string,
  pr: Profile,
  bends: number[],
  riders: Rider[],
  wallPhase: number,
  extra?: (p: Pix, feet: (wx: number) => number) => void,
): Pix {
  const lift = (ax: number) => Math.round(heightAt(pr, ax / K) * K),
    feet = (wx: number) => GROUND - Math.round(heightAt(pr, wx) * K);
  const p = world(lift, wallPhase, wallPhase);
  // each stretch's gradient, lettered on the road under it
  for (let i = 1; i < pr.length; i++) {
    const [x0, h0] = pr[i - 1],
      [x1, h1] = pr[i],
      run = x1 - x0,
      rise = h1 - h0;
    if (run < 40) continue;
    const s = rise === 0 ? 'FLAT' : `${rise > 0 ? 'UP' : 'DOWN'} ${Math.round((Math.abs(rise) / run) * 100)}%`,
      mid = (x0 + x1) / 2;
    text(p, Math.round(mid * K - textW(s, 1) / 2), feet(mid) + 20, s, 1, rise === 0 ? 0xb8b8cc : rise > 0 ? 0xffa64a : 0x3dff8f);
  }
  // a marker over every bend
  for (const wx of bends) {
    const x = Math.round(wx * K),
      y = feet(wx) - 84;
    for (let i = 0; i < 6; i++) {
      p.rect(x - 6 + i, y + i, 13 - i * 2, 1, INK);
    }
    for (let i = 0; i < 5; i++) p.rect(x - 4 + i, y + 1 + i, 9 - i * 2, 1, YELLOW);
    for (let yy = y + 9; yy < feet(wx) - 9; yy += 4) p.rect(x, yy, 1, 2, YELLOW);
    plate(p, x - Math.floor(textW('BEND', 1) / 2), y - 11, 'BEND', YELLOW);
  }
  extra?.(p, feet);
  for (const r of riders) {
    shade(p, Math.round(r.at * K) - 11, feet(r.at) + 1, 24, 2, 0.5, 0.6);
    skater(p, r.who, r.pose, Math.round(r.at * K), feet(r.at), gradeAt(pr, r.at));
  }
  bar(p, title, sub);
  return p;
}

// prettier-ignore
const SLOPES = [
  { pix: slopePanel('A TODAY', 'ONE RAMP, ONE ANGLE', [[0, 0], [120, 0], [312, 30], [480, 30]], [], [{ at: 216, who: 0, pose: 'roll1' }], 1240),
    caption: 'RISE/RUN IN WORLD PX: 30/192 (16%). EVERY SLOPE IN THE GAME IS THIS ONE RAMP, UP OR DOWN. NO BENDS.' },
  { pix: slopePanel('B TWO ANGLES', 'GENTLE, THEN STEEP · AND ITS MIRROR', [[0, 0], [24, 0], [120, 10], [216, 30], [264, 30], [360, 10], [456, 0], [480, 0]], [120, 360],
      [{ at: 172, who: 1, pose: 'roll2' }, { at: 404, who: 2, pose: 'roll0' }], 1400),
    caption: 'UP: 10/96 (10%) THEN 20/96 (21%). DOWN, MIRRORED: 20/96 THEN 10/96. SAME 30 RISE OVER 192 RUN AS TODAY, WITH ONE BEND EACH WAY.' },
  { pix: slopePanel('C ROLLING HILL', 'A HUMP WITH 4 BENDS', [[0, 0], [40, 0], [120, 8], [208, 30], [272, 30], [360, 8], [440, 0], [480, 0]], [120, 208, 272, 360],
      [{ at: 166, who: 3, pose: 'roll1' }, { at: 400, who: 0, pose: 'roll3' }], 1520),
    caption: 'UP 8/80 (10%), UP 22/88 (25%), FLAT CREST 64, DOWN 22/88 (25%), DOWN 8/80 (10%). 30 HIGH, 400 LONG. 4 BENDS.' },
  { pix: slopePanel('D LONG DESCENT', 'TWO DROPS WITH A FLAT LANDING BETWEEN', [[0, 48], [72, 48], [168, 24], [280, 24], [376, 0], [480, 0]], [168, 280],
      [{ at: 122, who: 2, pose: 'roll2' }, { at: 328, who: 1, pose: 'roll0' }], 1300, (p, feet) => {
        const rx = 186, rw = 76, rh = 22;
        feature(p, { kind: 'rail', w: rw, h: rh }, Math.round(rx * K), feet(224));
        skater(p, 3, 'soul', Math.round((rx + 44) * K), feet(224) - Math.round(rh * K) - 2);
        const s = 'RAIL OR KICKER HERE'; plate(p, Math.round(224 * K - textW(s, 1) / 2), feet(224) - 112, s, CYAN);
      }),
    caption: 'DOWN 24/96 (25%), FLAT STEP 112 (ROOM FOR A RAIL OR A KICKER), DOWN 24/96 (25%). TOTAL DROP 48. 2 BENDS.' },
];
fs.mkdirSync('docs/concept', { recursive: true });
sheet('docs/concept/slopes-bends.png', 'SLOPES WITH BENDS — CONCEPT, NOT IN THE GAME', SLOPES);

// =====================================================================================================================
// Sheet 2 — planter ledges
// =====================================================================================================================
const LEDGE_H = Math.round(16 * K),
  EDGE = GROUND - LEDGE_H; // a ledge is 16 world px tall: its grind line, art y
const LEAF = ramp(0x2f8f4e),
  LEAF2 = ramp(0x25705a),
  LEAF3 = ramp(0x6aa84a),
  SOIL = ramp(0x5a3a2e),
  CONC = ramp(0x9a9ab0);
type Planter = (p: Pix, x0: number, w: number, paint: number) => void;

/** The bright edge you grind: the four steel rows every rail, ledge coping and awning bar in the game has. */
const edge = (q: Pix, x: number, w: number, y = EDGE) => {
  for (let i = 0; i < 4; i++) q.rect(x, y + i, w, 1, STEEL[i]);
};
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
function tree(q: Pix, cx: number, base: number, h: number): void {
  const bark = ramp(0x6b4a3a);
  q.rect(cx - 1, base - h, 2, h, bark[1]);
  q.rect(cx - 1, base - h, 1, h, bark[2]);
  q.line(cx, base - h + 4, cx + 4, base - h - 2, bark[1]);
  q.line(cx - 1, base - h + 7, cx - 5, base - h + 1, bark[1]);
  bush(q, cx - 5, base - h + 5, 7, 6, LEAF2);
  bush(q, cx + 6, base - h + 4, 7, 6, LEAF2);
  bush(q, cx, base - h - 1, 9, 7, LEAF);
}
/** Soil seen over the front edge, with the box's back rim behind it. */
const bed = (q: Pix, x: number, w: number, rim: number) => {
  q.rect(x, EDGE - 4, w, 1, rim);
  q.rect(x, EDGE - 3, w, 3, SOIL[1]);
  for (let i = 0; i < w; i++) {
    if ((i * 7) % 5 === 0) q.set(x + i, EDGE - 2, SOIL[0]);
    if ((i * 3) % 11 === 0) q.set(x + i, EDGE - 3, SOIL[2]);
  }
};

const concreteBox: Planter = (p, x0, w) => {
  p.part(q => {
    bed(q, x0 + 2, w - 4, CONC[0]);
    q.rect(x0, EDGE, w, LEDGE_H, CONC[1]);
    for (let y = EDGE + 4; y < GROUND; y++)
      for (let x = x0; x < x0 + w; x++) {
        const t = (y - EDGE - 4) / (LEDGE_H - 4);
        q.set(
          x,
          y,
          y >= GROUND - 3
            ? CONC[0]
            : bayer(x, y) < t * 0.7 - 0.15
              ? CONC[0]
              : (x * 13 + y * 7) % 37 === 0
                ? CONC[2]
                : (x * 5 + y * 17) % 41 === 0
                  ? CONC[0]
                  : CONC[1],
        );
      }
    q.rect(x0, EDGE + 4, w, 1, mix(CONC[0], INK, 0.35)); // shadow under the angle iron
    for (let x = x0 + 58; x < x0 + w - 20; x += 58) q.rect(x, EDGE + 5, 1, LEDGE_H - 5, mix(CONC[0], INK, 0.2)); // pour joints
    q.rect(x0, EDGE + 5, 2, LEDGE_H - 5, CONC[2]);
    q.rect(x0 + w - 2, EDGE + 5, 2, LEDGE_H - 5, CONC[0]);
    for (let x = x0 + 29; x < x0 + w - 8; x += 58) {
      q.rect(x, GROUND - 7, 3, 2, INK);
      q.rect(x + 1, GROUND - 5, 1, 4, mix(CONC[0], 0x3a5a4a, 0.5));
    } // weep holes and their stains
  });
  p.part(q => {
    for (let x = x0 + 14, i = 0; x < x0 + w - 10; x += 21, i++) {
      if (i % 4 === 3) grass(q, x, EDGE - 2, 9, LEAF3);
      else bush(q, x, EDGE - 2, 9 + (i % 3), 4 + (i % 2), i % 2 ? LEAF2 : LEAF, [PINK, YELLOW, WHITE][i % 3]);
    }
  });
  edge(p, x0, w);
  for (let x = x0 + 10; x < x0 + w - 4; x += 29) p.set(x, EDGE + 2, STEEL[3]); // the angle iron's fixings
};

const brickPlanter: Planter = (p, x0, w, paint) => {
  const br = [paint, mix(paint, 0xffb090, 0.18), mix(paint, INK, 0.18), mix(paint, 0xffffff, 0.08)],
    mortar = mix(paint, INK, 0.6),
    stone = ramp(0xd6cdbd);
  p.part(q => {
    bed(q, x0 + 2, w - 4, stone[0]);
    for (let y = EDGE + 5; y < GROUND; y++)
      for (let x = x0; x < x0 + w; x++) {
        const row = Math.floor((y - EDGE - 5) / 4),
          bx = x - x0 + (row % 2 ? 5 : 0),
          col = Math.floor(bx / 10),
          hsh = ((row * 73856093) ^ (col * 19349663)) >>> 0;
        const c = (y - EDGE - 5) % 4 === 3 || bx % 10 === 9 ? mortar : br[hsh % 4];
        q.set(x, y, y >= GROUND - 4 && bayer(x, y) < 0.5 ? mix(c, INK, 0.3) : x >= x0 + w - 2 ? mix(c, INK, 0.3) : c);
      }
    q.rect(x0, EDGE + 5, w, 1, mix(paint, INK, 0.7)); // the cap's shadow on the brick
    // the stone cap: a pale slab a pixel proud of the brick at each end, jointed
    q.rect(x0 - 1, EDGE, w + 2, 5, stone[1]);
    q.rect(x0 - 1, EDGE, w + 2, 1, 0xfffaf0);
    q.rect(x0 - 1, EDGE + 1, w + 2, 1, stone[2]);
    q.rect(x0 - 1, EDGE + 4, w + 2, 1, stone[0]);
    for (let x = x0 + 43; x < x0 + w - 10; x += 44) q.rect(x, EDGE + 1, 1, 4, stone[0]);
  });
  p.part(q => {
    const n = Math.max(2, Math.round(w / 120));
    for (let i = 0; i < n; i++) tree(q, Math.round(x0 + (w * (i + 0.5)) / n), EDGE - 2, 20);
    for (let x = x0 + 12, i = 0; x < x0 + w - 8; x += 17, i++) {
      if (Math.abs(((x - x0) % (w / n)) - w / n / 2) < 12) continue;
      grass(q, x, EDGE - 2, 11 + (i % 3) * 3, i % 2 ? LEAF3 : LEAF);
    }
  });
  p.rect(x0 - 1, EDGE, w + 2, 1, 0xfffaf0);
  p.rect(x0 - 1, EDGE + 1, w + 2, 1, stone[2]);
};

const tubs: Planter = (p, x0, w) => {
  const N = 4,
    tw = 50,
    gap = (w - N * tw) / (N - 1),
    clay = ramp(0xc8643a);
  for (let i = 0; i < N; i++) {
    const x = Math.round(x0 + i * (tw + gap));
    shade(p, x + 3, GROUND, tw + 2, 3);
    p.part(q => {
      bed(q, x + 2, tw - 4, clay[0]);
      q.rect(x + 2, EDGE + 4, tw - 4, LEDGE_H - 6, clay[1]);
      for (let yy = EDGE + 4; yy < GROUND - 2; yy++)
        for (let xx = x + 2; xx < x + tw - 2; xx++) {
          const t = (xx - x - 2) / (tw - 4);
          q.set(
            xx,
            yy,
            t < 0.1
              ? clay[2]
              : t > 0.86
                ? clay[0]
                : t > 0.6 && bayer(xx, yy) < (t - 0.6) * 2.4
                  ? clay[0]
                  : yy >= GROUND - 5 && bayer(xx, yy) < 0.5
                    ? clay[0]
                    : clay[1],
          );
        }
      q.rect(x + 2, EDGE + 4, tw - 4, 1, mix(clay[0], INK, 0.4)); // shadow under the rim
      q.rect(x + 8, EDGE + 9, tw - 16, 1, clay[0]);
      q.rect(x + 8, EDGE + 10, tw - 16, 1, clay[2]); // a pressed band
      q.rect(x + 5, GROUND - 2, 6, 2, mix(clay[0], INK, 0.5));
      q.rect(x + tw - 11, GROUND - 2, 6, 2, mix(clay[0], INK, 0.5)); // feet: it stands on the pavement, daylight under it
      edge(q, x, tw);
    });
    p.part(q => {
      if (i % 2) {
        bush(q, x + tw / 2 - 9, EDGE - 2, 8, 5, LEAF2, YELLOW);
        bush(q, x + tw / 2 + 9, EDGE - 2, 8, 5, LEAF2, PINK);
        bush(q, x + tw / 2, EDGE - 3, 10, 7, LEAF, WHITE);
      } else {
        q.rect(x + tw / 2 - 1, EDGE - 9, 2, 8, ramp(0x6b4a3a)[1]);
        bush(q, x + tw / 2, EDGE - 7, 11, 10, LEAF);
        bush(q, x + tw / 2 - 13, EDGE - 2, 6, 3, LEAF3);
        bush(q, x + tw / 2 + 13, EDGE - 2, 6, 3, LEAF3);
      }
    });
    edge(p, x, tw);
  }
};

const benchBed: Planter = (p, x0, w) => {
  const wood = ramp(0xc98a3a),
    back = ramp(mix(0x9a9ab0, 0x1e1238, 0.16)),
    BACK = 11; // the bed's wall stands BACK px higher than the seat, behind it
  p.part(q => {
    // the raised bed behind: concrete, set back, with its soil
    q.rect(x0 + 4, EDGE - BACK - 4, w - 8, 1, back[0]);
    q.rect(x0 + 4, EDGE - BACK - 3, w - 8, 3, SOIL[1]);
    q.rect(x0 + 2, EDGE - BACK, w - 4, BACK + LEDGE_H, back[1]);
    q.rect(x0 + 2, EDGE - BACK, w - 4, 2, back[2]);
    for (let y = EDGE - BACK + 2; y < EDGE - 3; y++)
      for (let x = x0 + 2; x < x0 + w - 2; x++) if (bayer(x, y) < (y - (EDGE - BACK)) / 14) q.set(x, y, back[0]); // the seat's shade climbing the wall
    for (let x = x0 + 60; x < x0 + w - 20; x += 60) q.rect(x, EDGE - BACK + 2, 1, BACK - 5, back[0]);
    // under the seat: shadow, and the steel legs
    q.rect(x0 + 2, EDGE + 4, w - 4, LEDGE_H - 4, mix(back[0], INK, 0.55));
    for (let y = EDGE + 14; y < GROUND; y++)
      for (let x = x0 + 2; x < x0 + w - 2; x++) if (bayer(x, y) < (y - EDGE - 13) / 10) q.set(x, y, mix(back[0], INK, 0.25));
    for (let x = x0 + 6; x <= x0 + w - 10; x += Math.round((w - 16) / Math.max(1, Math.round(w / 64)))) {
      q.rect(x, EDGE + 4, 4, LEDGE_H - 4, STEEL[2]);
      q.rect(x, EDGE + 4, 1, LEDGE_H - 4, STEEL[1]);
      q.rect(x + 3, EDGE + 4, 1, LEDGE_H - 4, STEEL[3]);
      q.rect(x - 2, GROUND - 2, 8, 2, STEEL[3]);
    }
    // the seat: slats seen from above, then the slatted front under the bright edge
    q.rect(x0, EDGE - 3, w, 3, wood[2]);
    q.rect(x0, EDGE - 2, w, 1, wood[1]);
    for (const y of [EDGE + 5, EDGE + 10]) {
      q.rect(x0, y, w, 4, wood[1]);
      q.rect(x0, y, w, 1, wood[2]);
      q.rect(x0, y + 3, w, 1, wood[0]);
      for (let x = x0; x < x0 + w; x++) if ((x * 5 + y * 3) % 17 === 0) q.set(x, y + 1 + ((x >> 2) & 1), wood[0]);
    }
    q.rect(x0, EDGE + 4, w, 1, mix(wood[0], INK, 0.45));
    q.rect(x0, EDGE + 9, w, 1, mix(wood[0], INK, 0.55));
    for (let x = x0 + 80; x < x0 + w - 20; x += 80) q.rect(x, EDGE - 3, 1, 17, mix(wood[0], INK, 0.4)); // where two boards butt
    edge(q, x0, w);
  });
  p.part(q => {
    for (let x = x0 + 14, i = 0; x < x0 + w - 10; x += 19, i++) {
      if (i % 5 === 2) grass(q, x, EDGE - BACK - 2, 10, LEAF3);
      else bush(q, x, EDGE - BACK - 2, 10, 4 + (i % 2), i % 2 ? LEAF : LEAF2, i % 3 === 0 ? PINK : -1);
    }
  });
  p.rect(x0, EDGE - 3, w, 1, wood[2]);
  edge(p, x0, w);
};

/** One shop with its front step redrawn as a planter. `grind`: put the skater on the edge instead of rolling up to it. */
function planterScene(shopId: number, wallPhase: number, plant: Planter, grindAt?: number): { pix: Pix; x0: number; w: number } {
  const p = world(() => 0, wallPhase, wallPhase),
    LW = 260,
    x0 = 126,
    w = Math.round(LW * K),
    shop = { id: shopId, kind: 'rail', w: LW + 40, h: 64, skin: 'awning' } as Partial<Feature>;
  feature(p, shop, x0 + Math.round(80 * K), GROUND);
  shade(p, x0 + 3, GROUND, w + 2, 3);
  plant(p, x0, w, [0x8a3a30, 0x2f7a62, 0x35557f, 0x5a4288, 0x7a5a2a][shopId % 5]);
  if (grindAt === undefined) {
    for (let i = 0; i < 4; i++) p.rect(8 + i * 3, GROUND - 22 - i * 9, 12 - i * 2, 1, WHITE); // speed lines
    shade(p, 49, GROUND + 1, 24, 2, 0.5, 0.6);
    skater(p, shopId % 4, 'roll1', 60, GROUND);
  } else skater(p, shopId % 4, 'soul', grindAt, EDGE);
  return { pix: p, x0, w };
}
function planterPanel(title: string, sub: string, shopId: number, wallPhase: number, plant: Planter, grindOff: number): Pix {
  const main = planterScene(shopId, wallPhase, plant),
    gx = main.x0 + grindOff,
    grind = planterScene(shopId, wallPhase, plant, gx).pix,
    p = main.pix;
  // the inset: the same scene with the skater on the edge, cut out round him
  const IW = 148,
    IH = 102,
    ix = 8,
    iy = 32,
    sx = gx - Math.round(IW / 2),
    sy = EDGE - 76;
  p.rect(ix - 2, iy - 2, IW + 4, IH + 4, INK);
  p.rect(ix - 1, iy - 1, IW + 2, IH + 2, YELLOW);
  for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) p.set(ix + x, iy + y, grind.get(sx + x, sy + y));
  p.rect(ix, iy, textW('GRINDING THE EDGE', 1) + 7, 11, INK);
  text(p, ix + 3, iy + 2, 'GRINDING THE EDGE', 1, YELLOW);
  bar(p, title, sub);
  return p;
}
const PLANTERS = [
  {
    pix: planterPanel('A CONCRETE PLANTER BOX', 'STEEL ANGLE-IRON EDGE', 2, 1233, concreteBox, 150),
    caption:
      "READS AS 'JUMP THIS': A SOLID POURED BLOCK WITH GREENERY ON TOP, PLAINLY NOT PART OF THE SHOP FRONT. GRINDABLE END TO END ON THE STEEL ANGLE.",
  },
  {
    pix: planterPanel('B BRICK PLANTER, STONE CAP', 'CAP IS THE GRIND EDGE', 0, 1250, brickPlanter, 140),
    caption:
      "READS AS 'JUMP THIS': A LOW BRICK WALL WITH TREES IN IT STANDS OUT IN FRONT OF THE SHOP. GRINDABLE END TO END ALONG THE PALE STONE CAP.",
  },
  {
    pix: planterPanel('C ROW OF PLANTER TUBS', 'GAPS BETWEEN', 1, 420, tubs, 124),
    caption:
      "READS AS 'JUMP THIS': SEPARATE OBJECTS ON THE PAVEMENT, THE STRONGEST OBSTACLE READ OF THE FOUR. GRINDABLE ONLY ACROSS EACH TUB, NOT END TO END.",
  },
  {
    pix: planterPanel('D RAISED BED WITH A BENCH', 'BENCH EDGE IS THE GRIND LINE', 4, 460, benchBed, 150),
    caption:
      "READS AS 'JUMP THIS': A BENCH IS STREET FURNITURE, A KNOWN SKATE SPOT, AND STANDS CLEAR OF THE SHOP. GRINDABLE END TO END ALONG THE SEAT'S FRONT EDGE.",
  },
];
sheet('docs/concept/ledge-planters.png', 'PLANTER LEDGES — CONCEPT, NOT IN THE GAME', PLANTERS);
