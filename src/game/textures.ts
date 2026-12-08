import Phaser from 'phaser';
import type { Feature } from '../core/level';
import { Rng } from '../core/rng';
import { INK, Pix, mix } from './art/pixel';
import { FAKIE_FRAMES, FRAME, GY, OX, POSES, POSE_NAMES, SPIN_FRAMES, drawFakie, drawSkater, drawSpin, type PoseName } from './art/skater';
import { skaterById } from '../core/skaters';
import { backstreet, featureSprite, shadow, sky, skyline, street, streetRaised, streetSlope, wall, wheelIcon } from './art/world';
import { AH, AW, FONT, GROUND, STREET_TOP } from './view';

export const SPRITE = { frame: FRAME, ox: OX, gy: GY };
export const WALL_H = 96, WALL_W = 1920;
/** T-25b: rows of building added under each skyline (see `skyline`), enough that both always reach the bottom of the screen however far the camera climbs. */
export const FAR_BELOW = 120, MID_BELOW = 90;
/** T-31: the block behind the street (`backstreet`): tile size, and how many rows its roof lines wander over. Tall enough to reach the bottom of the screen at any camera height. */
export const NEAR_W = 960, NEAR_H = 260, NEAR_ROOFS = 56;

/** Upload a Pix as a crisp (nearest-neighbour) texture. */
function pixTex(scene: Phaser.Scene, key: string, pix: Pix): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, pix.w, pix.h)!;
  t.getContext().putImageData(new ImageData(pix.toRGBA() as Uint8ClampedArray<ArrayBuffer>, pix.w, pix.h), 0, 0);
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Rasterise a word in a graffiti font to a hard-edged pixel mask (browser only). */
function wordMask(word: string, font: string, size: number): { w: number; h: number; on: (x: number, y: number) => boolean } {
  const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.font = `${size}px ${font}`;
  const w = Math.ceil(ctx.measureText(word).width) + 8, h = Math.ceil(size * 1.5);
  c.width = w; c.height = h;
  ctx.font = `${size}px ${font}`; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(word, 4, h / 2);
  const d = ctx.getImageData(0, 0, w, h).data;
  return { w, h, on: (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 110 };
}

/** Paint a pixel-art graffiti piece onto the wall: block shadow, ink outline, two-tone fade, shine, drips. */
function piece(p: Pix, x0: number, y0: number, word: string, font: string, size: number, c1: number, c2: number, r: Rng): void {
  const m = wordMask(word, font, size);
  const near = (x: number, y: number, d: number) => { for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (m.on(x + i, y + j)) return true; return false; };
  const block = mix(c2, INK, 0.55);
  for (let y = -2; y < m.h + 4; y++) for (let x = -2; x < m.w + 5; x++) if (near(x - 3, y - 3, 1)) p.set(x0 + x, y0 + y, block);
  for (let y = -2; y < m.h + 2; y++) for (let x = -2; x < m.w + 2; x++) if (near(x, y, 1)) p.set(x0 + x, y0 + y, INK);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!m.on(x, y)) continue;
    const t = y / m.h, shine = !m.on(x, y - 1) || !m.on(x - 1, y);
    p.set(x0 + x, y0 + y, shine && t < 0.6 ? 0xffffff : t + ((x + y) % 2 ? 0.06 : -0.06) > 0.55 ? c2 : c1);
  }
  for (let i = 0; i < m.w / 9; i++) {
    const dx = r.int(2, m.w - 3); let dy = m.h - 1;
    while (dy > 0 && !m.on(dx, dy)) dy--;
    if (dy > m.h * 0.5) for (let k = 2; k < r.int(5, 14); k++) p.set(x0 + dx, y0 + dy + k, c2);
  }
  for (let i = 0; i < m.w / 3; i++) p.set(x0 + r.int(-6, m.w + 6), y0 + r.int(-4, m.h + 4), r.next() < 0.5 ? c1 : c2);
}

/**
 * Boot work, split into labelled steps so the loading screen can show real progress
 * (one step per frame). Each step is safe to run twice.
 */
export function textureSteps(scene: Phaser.Scene): [label: string, run: () => void][] {
  const has = (k: string) => scene.textures.exists(k);
  return [
    ['mixing the sky', () => { if (!has('sky')) pixTex(scene, 'sky', sky(AW, GROUND, AH - GROUND)); }],
    ['raising the skyline', () => { if (!has('city-far')) { pixTex(scene, 'city-far', skyline(AW, 150, 11, false, FAR_BELOW)); pixTex(scene, 'city-mid', skyline(AW, 190, 29, true, MID_BELOW)); } }],
    ['building the block behind', () => { if (!has('city-near')) pixTex(scene, 'city-near', backstreet(NEAR_W, NEAR_H, NEAR_ROOFS, 47)); }],
    ['pouring concrete', () => { if (!has('street')) { pixTex(scene, 'street', street(256, AH - STREET_TOP)); pixTex(scene, 'wheel', wheelIcon()); pixTex(scene, 'shadow', shadow()); } }],
    ['tagging the wall', () => { if (!has('wall')) pixTex(scene, 'wall', wallArt = graffitiWall()); }],
  ];
}
/** Runs any boot steps that haven't run yet. */
export function makeTextures(scene: Phaser.Scene): void { for (const [, run] of textureSteps(scene)) run(); }

/** The wall tile as painted at boot, kept so slopes can cut tilted pieces of it (T-24a). */
let wallArt: Pix | null = null;
function graffitiWall(): Pix {
  const { pix, segs } = wall(WALL_W, WALL_H), r = new Rng(77);
  const words = ['SOUL', 'GRIND', 'ROLL', 'FLOW', 'BLADE', 'MAKIO', 'SK8', 'ROYALE', 'STEEZ', 'LOCK IN'];
  const cans: [number, number][] = [[0xff3d6e, 0xffd23f], [0x00d9ff, 0x7b2ff7], [0x3dff8f, 0x00a0c8], [0xffd23f, 0xff7b00], [0xf5f5f5, 0x00d9ff], [0xff7b00, 0xc2255c]];
  let wi = 0;
  for (const s of segs) {
    if (s.kind === 'fence' || s.kind === 'alley' || s.x + 250 > WALL_W) continue;   // keep pieces off the tile seam
    const [c1, c2] = cans[wi % cans.length], big = s.kind !== 'shutter';
    piece(pix, s.x + r.int(14, 30), r.int(12, 22), words[wi % words.length], big ? FONT.spray : FONT.piece, big ? 46 : 36, c1, c2, r);
    if (big && s.w > 260) piece(pix, s.x + s.w - r.int(80, 100), r.int(40, 56), words[(wi + 5) % words.length].toLowerCase(), FONT.marker, 16, 0xf5f5f5, 0xf5f5f5, r);
    wi++;
  }
  // knock the wall back so the play layer pops
  pix.each((_x, y, c) => c === -1 ? -1 : mix(c, 0x1e1238, 0.3 + (y / WALL_H) * 0.12));
  return pix;
}

export type SkaterFrame = PoseName | `spin${number}` | `fk${number}` | `fg-${string}`;
/**
 * `fg-<pose>` is the fakie version of a pose: same body, head turned to look toward travel (the game
 * mirrors it when drawing). Every pose has one except rolling (fakie rolling has its own `fk` frames) and bails.
 */
export const hasFakieVersion = (n: string): boolean => n in POSES && !n.startsWith('roll') && !n.startsWith('bail');
/** Texture key for one skater frame, drawn the first time it is asked for. */
export function skaterTex(scene: Phaser.Scene, id: string, frame: SkaterFrame): string {
  const key = `sk-${id}-${frame}`;
  if (!scene.textures.exists(key)) {
    const sk = skaterById(id);
    pixTex(scene, key, frame.startsWith('spin') ? drawSpin(sk, (Number(frame.slice(4)) * 360) / SPIN_FRAMES)
      : frame.startsWith('fk') ? drawFakie(sk, Number(frame.slice(2)))
      : frame.startsWith('fg-') ? drawSkater(sk, POSES[frame.slice(3) as PoseName], true)
      : drawSkater(sk, POSES[frame as PoseName]));
  }
  return key;
}
/** Draw every frame of one skater up front so nothing is generated mid-run. */
export function warmSkater(scene: Phaser.Scene, id: string): void {
  for (const n of POSE_NAMES) skaterTex(scene, id, n);
  for (let i = 0; i < SPIN_FRAMES; i++) skaterTex(scene, id, `spin${i}`);
  for (let i = 0; i < FAKIE_FRAMES; i++) skaterTex(scene, id, `fk${i}`);
  for (const n of POSE_NAMES) if (hasFakieVersion(n)) skaterTex(scene, id, `fg-${n}`);
}

/** T-24: art px the ground is raised by on a slope's high side, and the three textures that draw raised and sloping street. */
export const RISE_PX = 40;
export function terrainTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('street-high')) return;
  const h = AH - STREET_TOP;
  pixTex(scene, 'street-high', streetRaised(256, h, RISE_PX));
  pixTex(scene, 'slope-up', streetSlope(256, h, RISE_PX, true));
  pixTex(scene, 'slope-down', streetSlope(256, h, RISE_PX, false));
  // T-24a: the wall climbs with the slope. A slope always starts on a multiple of 256 art px and the wall tile is
  // WALL_W wide, so only WALL_W / gcd(WALL_W, 256) different pieces of wall can ever stand on one: make them all now.
  const art = wallArt ?? (wallArt = graffitiWall());
  for (let phase = 0, n = 0; n < WALL_SLOPES; n++, phase = (phase + 256) % WALL_W) for (const up of [true, false]) {
    const p = new Pix(256, WALL_H + RISE_PX);
    for (let x = 0; x < 256; x++) {
      const top = RISE_PX - Math.round((RISE_PX * (up ? x : 255 - x)) / 255), sx = (phase + x) % WALL_W;
      for (let y = 0; y < WALL_H; y++) p.set(x, top + y, art.get(sx, y));
    }
    pixTex(scene, wallSlopeKey(phase, up), p);
  }
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const WALL_SLOPES = WALL_W / gcd(WALL_W, 256);
const WALL_SLOPE_KEYS = new Map<number, string>();
/** Texture key of the piece of wall that stands on a slope starting at art x `artX` (a multiple of 256). Keys are made once: no strings per frame. */
export function wallSlopeKey(artX: number, up: boolean): string {
  const id = (((artX % WALL_W) + WALL_W) % WALL_W) * 2 + (up ? 1 : 0);
  let k = WALL_SLOPE_KEYS.get(id);
  if (!k) WALL_SLOPE_KEYS.set(id, k = `wall-slope-${id}`);
  return k;
}

const artCache = new Map<string, { ox: number; oy: number }>();
/** A one-off piece of world art (finish gate, checkpoint flag), drawn the first time it is asked for. */
export function artTexture(scene: Phaser.Scene, key: string, make: () => { pix: Pix; ox: number; oy: number }): { key: string; ox: number; oy: number } {
  if (!scene.textures.exists(key) || !artCache.has(key)) { const s = make(); pixTex(scene, key, s.pix); artCache.set(key, { ox: s.ox, oy: s.oy }); }
  const a = artCache.get(key)!;
  return { key, ox: a.ox, oy: a.oy };
}

const featCache = new Map<number, { ox: number; oy: number }>();
/** Lazily builds the sprite for one level feature. Returns its texture key and anchor. */
export function featureTexture(scene: Phaser.Scene, f: Feature): { key: string; ox: number; oy: number } {
  const key = `feat-${f.kind}-${f.kind === 'cone' || f.kind === 'barrier' ? 0 : f.id}`;
  if (!scene.textures.exists(key)) { const s = featureSprite(f); pixTex(scene, key, s.pix); featCache.set(f.id, s); if (f.kind === 'cone' || f.kind === 'barrier') featCache.set(f.kind === 'cone' ? -1 : -2, s); }
  const a = featCache.get(f.kind === 'cone' ? -1 : f.kind === 'barrier' ? -2 : f.id)!;
  return { key, ox: a.ox, oy: a.oy };
}
export function dropFeatureTexture(scene: Phaser.Scene, f: Feature): void {
  if (f.kind === 'cone' || f.kind === 'barrier') return;
  const key = `feat-${f.kind}-${f.id}`;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  featCache.delete(f.id);
}
