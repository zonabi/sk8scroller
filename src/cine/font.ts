/**
 * Bitmap lettering for cutscenes. Pure pixels (no canvas text), so a scene renders the same in Node
 * (storyboard sheets) and in the browser. In the shipped game, titles can be swapped for `graf()` lettering.
 */
import { INK, Pix, bayer, mix } from '../game/art/pixel';

const G: Record<string, string> = {
  A: '01110100011000111111100011000110001',
  B: '11110100011000111110100011000111110',
  C: '01111100001000010000100001000001111',
  D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01111100001000010011100011000101111',
  H: '10001100011000111111100011000110001',
  I: '11111001000010000100001000010011111',
  J: '00111000010000100001000011000101110',
  K: '10001100101010011000101001001010001',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',
  N: '10001110011010110011100011000110001',
  O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011101110001',
  X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100',
  Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110',
  '1': '00100011000010000100001000010001110',
  '2': '01110100010000100010001000100011111',
  '3': '11110000010000101110000010000111110',
  '4': '10010100101001011111000100001000010',
  '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110',
  '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100',
  '!': '00100001000010000100001000000000100',
  '?': '01110100010000100010001000000000100',
  '.': '00000000000000000000000000000000100',
  ',': '00000000000000000000001000010001000',
  "'": '00100001000000000000000000000000000',
  '-': '00000000000000011111000000000000000',
  ':': '00000001000000000000001000000000000',
  '/': '00001000100001000100010000100010000',
  '+': '00000001000010011111001000010000000',
  '>': '10000010000010000010001000100010000',
  '#': '01010010101111101010111110101001010',
  '&': '01100100101010001000101011001001101',
};

export const textW = (s: string, scale = 1): number => [...s].reduce((n, ch) => n + (ch === ' ' ? 4 : 6) * scale, 0) - scale;

/** Plain pixel text with a 1px drop shadow. Returns the x after the last glyph. */
export function text(p: Pix, x: number, y: number, s: string, scale: number, c: number, shadow: number = INK): number {
  for (const ch of s.toUpperCase()) {
    const g = G[ch];
    if (g) {
      if (shadow !== -1)
        for (let i = 0; i < 35; i++)
          if (g[i] === '1') p.rect(x + (i % 5) * scale + 1, y + Math.floor(i / 5) * scale + 1, scale, scale, shadow);
      for (let i = 0; i < 35; i++) if (g[i] === '1') p.rect(x + (i % 5) * scale, y + Math.floor(i / 5) * scale, scale, scale, c);
    }
    x += (ch === ' ' ? 4 : 6) * scale;
  }
  return x;
}
export const textC = (p: Pix, cx: number, y: number, s: string, scale: number, c: number, shadow: number = INK): number =>
  text(p, Math.round(cx - textW(s, scale) / 2), y, s, scale, c, shadow);

const cache = new Map<string, Pix>();
/**
 * Street-art title as its own sprite: sheared block capitals, two-colour dithered fade, fat ink outline,
 * block shadow, letters bouncing off the baseline. Cached, so call it freely from a shot.
 */
export function tag(s: string, scale: number, top: number, bottom: number, shadow: number = INK): Pix {
  const key = `${s}|${scale}|${top}|${bottom}|${shadow}`,
    hit = cache.get(key);
  if (hit) return hit;
  const pad = 3 + scale,
    shear = Math.round(scale * 1.6),
    w = textW(s, scale) + pad * 2 + shear + scale,
    h = 7 * scale + pad * 2 + scale * 2;
  const fill = new Pix(w, h);
  let x = pad,
    n = 0;
  for (const ch of s.toUpperCase()) {
    const g = G[ch],
      bounce = [0, -1, 1, 0, -1][n++ % 5] * Math.max(1, scale >> 2);
    if (g)
      for (let i = 0; i < 35; i++)
        if (g[i] === '1') {
          const r = Math.floor(i / 5),
            sx = x + (i % 5) * scale + Math.round(((6 - r) / 6) * shear),
            sy = pad + r * scale + bounce + scale;
          for (let j = 0; j < scale; j++)
            for (let k = 0; k < scale; k++) {
              const f = (r * scale + j) / (7 * scale);
              fill.set(sx + k, sy + j, f > bayer(sx + k, sy + j) * 0.7 + 0.15 ? bottom : top);
            }
          if (g[i - 5] !== '1') for (let k = 0; k < scale; k++) fill.set(sx + k, sy, mix(top, 0xffffff, 0.65)); // top-edge shine
        }
    x += (ch === ' ' ? 4 : 6) * scale;
  }
  fill.outline(INK);
  if (scale > 2) fill.outline(INK);
  const out = new Pix(w, h),
    off = Math.max(1, scale >> 1);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (fill.get(xx, y) !== -1) out.set(xx + off, y + off, shadow);
  out.blit(fill);
  cache.set(key, out);
  return out;
}

/** A line of plain text as a cached sprite (so it can live in the world and move with the camera). */
export function label(s: string, scale: number, c: number, bg = -1): Pix {
  const key = `L|${s}|${scale}|${c}|${bg}`,
    hit = cache.get(key);
  if (hit) return hit;
  const p = new Pix(textW(s, scale) + 6, 7 * scale + 5);
  if (bg !== -1) {
    p.rect(0, 0, p.w, p.h, bg);
    p.rect(0, 0, p.w, 1, mix(bg, 0xffffff, 0.3));
    p.rect(0, p.h - 1, p.w, 1, INK);
  }
  text(p, 3, 2, s, scale, c, bg === -1 ? INK : mix(bg, INK, 0.6));
  cache.set(key, p);
  return p;
}
