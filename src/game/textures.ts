import Phaser from 'phaser';
import { PLAZA_H, SLOPE_RISE, SLOPE_RUN, type Feature, type PickupKind, type Slope } from '../core/level';
import { Rng } from '../core/rng';
import { logo, type LogoSize } from './art/logo';
import { gradePix } from './art/daytime';
import { INK, Pix, mix } from './art/pixel';
import { FAKIE_FRAMES, FRAME, GY, OX, POSES, POSE_NAMES, SPIN_FRAMES, drawFakie, drawSkater, drawSpin, type PoseName } from './art/skater';
import { skaterById } from '../core/skaters';
import { CITY_ART, type CityArt } from './art/cities';
import { PICKUP_FRAMES, featureSpriteIn, pickupIcon, shadow, slopeLift, street, streetOnSlope, streetRaised, wheelIcon } from './art/world';
import { plazaDeck, plazaGround, stairLift, standOnStair } from './art/plaza';
import { AH, ART_H, AW, FONT, GROUND, K, STREET_TOP } from './view';

const NYC = CITY_ART.nyc;

export const SPRITE = { frame: FRAME, ox: OX, gy: GY };
export const WALL_H = 96,
  WALL_W = 1920;
/** T-25b: rows of building added under each skyline (see `skyline`), enough that both always reach the bottom of the screen however far the camera climbs. */
export const FAR_BELOW = 120,
  MID_BELOW = 90;
/** T-31: the block behind the street (`backstreet`): tile size, and how many rows its roof lines wander over. Tall enough to reach the bottom of the screen at any camera height. */
export const NEAR_W = 960,
  NEAR_H = 260,
  NEAR_ROOFS = 56;

/** Upload a Pix as a crisp (nearest-neighbour) texture. */
function pixTex(scene: Phaser.Scene, key: string, pix: Pix): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, pix.w, pix.h)!;
  t.getContext().putImageData(new ImageData(pix.toRGBA() as Uint8ClampedArray<ArrayBuffer>, pix.w, pix.h), 0, 0);
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** UI-13: the smooth logo's texture, made at boot from the picture in the page (BootScene). Not there in a tool that never showed the page's image: check before using it. */
export const LOGO_KEY = 'logo-smooth';
/** The pixel logo as a texture (the fallback since UI-13), painted the first time a size is asked for (UI-09). Returns its key. Show it at whole multiples of a pixel. */
export function logoTex(scene: Phaser.Scene, size: LogoSize): string {
  const key = `logo-${size}`;
  pixTex(scene, key, logo(size));
  return key;
}

/** Rasterise a word in a graffiti font to a hard-edged pixel mask (browser only). */
function wordMask(word: string, font: string, size: number): { w: number; h: number; on: (x: number, y: number) => boolean } {
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.font = `${size}px ${font}`;
  const w = Math.ceil(ctx.measureText(word).width) + 8,
    h = Math.ceil(size * 1.5);
  c.width = w;
  c.height = h;
  ctx.font = `${size}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(word, 4, h / 2);
  const d = ctx.getImageData(0, 0, w, h).data;
  return { w, h, on: (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 110 };
}

/** Paint a pixel-art graffiti piece onto the wall: block shadow, ink outline, two-tone fade, shine, drips. */
function piece(p: Pix, x0: number, y0: number, word: string, font: string, size: number, c1: number, c2: number, r: Rng): void {
  const m = wordMask(word, font, size);
  const near = (x: number, y: number, d: number) => {
    for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (m.on(x + i, y + j)) return true;
    return false;
  };
  const block = mix(c2, INK, 0.55);
  for (let y = -2; y < m.h + 4; y++) for (let x = -2; x < m.w + 5; x++) if (near(x - 3, y - 3, 1)) p.set(x0 + x, y0 + y, block);
  for (let y = -2; y < m.h + 2; y++) for (let x = -2; x < m.w + 2; x++) if (near(x, y, 1)) p.set(x0 + x, y0 + y, INK);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!m.on(x, y)) continue;
      const t = y / m.h,
        shine = !m.on(x, y - 1) || !m.on(x - 1, y);
      p.set(x0 + x, y0 + y, shine && t < 0.6 ? 0xffffff : t + ((x + y) % 2 ? 0.06 : -0.06) > 0.55 ? c2 : c1);
    }
  for (let i = 0; i < m.w / 9; i++) {
    const dx = r.int(2, m.w - 3);
    let dy = m.h - 1;
    while (dy > 0 && !m.on(dx, dy)) dy--;
    if (dy > m.h * 0.5) for (let k = 2; k < r.int(5, 14); k++) p.set(x0 + dx, y0 + dy + k, c2);
  }
  for (let i = 0; i < m.w / 3; i++) p.set(x0 + r.int(-6, m.w + 6), y0 + r.int(-4, m.h + 4), r.next() < 0.5 ? c1 : c2);
}

/**
 * Boot work, split into labelled steps so the loading screen can show real progress
 * (one step per frame). Each step is safe to run twice.
 */
/**
 * T-18: a city's texture key. New York's are the bare names the game has always used ('sky', 'wall', …); another city's
 * carry its suffix ('sky-atx'). Made once per name and city, so asking costs no string per frame.
 */
const CITY_KEYS = new Map<string, string>();
export function cityKey(name: string, city: CityArt = NYC): string {
  if (!city.sfx) return name;
  const id = name + city.sfx;
  let k = CITY_KEYS.get(id);
  if (!k) CITY_KEYS.set(id, (k = id));
  return k;
}
/**
 * A city's backdrop, split into labelled steps so a loading screen can show real progress (one step per frame). Each step
 * is safe to run twice. New York's run at boot (BootScene); another city's the first time a stage there is started,
 * behind that stage's title card (GameScene.cardFrame, game/card.ts), never during a run. A run started without a card
 * (the tools, the bot) paints whatever is missing in one go as its world is built (`makeTextures`), still before it starts.
 */
export function textureSteps(scene: Phaser.Scene, city: CityArt = NYC): [label: string, run: () => void][] {
  const has = (k: string) => scene.textures.exists(cityKey(k, city)),
    // T-40: at an hour other than dusk, everything but the sky (which is painted for the hour) is the dusk art re-lit
    lit = (p: Pix): Pix => (city.relight ? gradePix(p, city.relight) : p),
    far = (p: Pix): Pix => (city.relightFar ? gradePix(p, city.relightFar) : p),
    put = (k: string, p: Pix) => pixTex(scene, cityKey(k, city), p);
  return [
    [
      'mixing the sky',
      () => {
        if (!has('sky')) put('sky', city.sky(AW, GROUND, AH - GROUND));
      },
    ],
    [
      'raising the skyline',
      () => {
        if (!has('city-far')) {
          put('city-far', far(city.far(AW, 150, FAR_BELOW)));
          put('city-mid', far(city.mid(AW, 190, MID_BELOW)));
        }
      },
    ],
    [
      'building the block behind',
      () => {
        if (!has('city-near')) put('city-near', far(city.near(NEAR_W, NEAR_H, NEAR_ROOFS)));
      },
    ],
    [
      'pouring concrete',
      () => {
        if (!has('street')) put('street', lit(street(256, AH - STREET_TOP, city.look.street)));
        if (!scene.textures.exists('wheel')) {
          pixTex(scene, 'wheel', wheelIcon());
          pixTex(scene, 'shadow', shadow());
        }
      },
    ],
    [
      'tagging the wall',
      () => {
        if (!has('wall')) put('wall', wallOf(city));
      },
    ],
  ];
}
/** Runs any of a city's steps that haven't run yet. */
export function makeTextures(scene: Phaser.Scene, city: CityArt = NYC): void {
  for (const [, run] of textureSteps(scene, city)) run();
}
/** Is this city's backdrop painted yet? */
export const cityReady = (scene: Phaser.Scene, city: CityArt): boolean =>
  scene.textures.exists(cityKey('wall', city)) && scene.textures.exists(cityKey('sky', city));

/** Each city's wall tile as painted, kept so slopes can cut tilted pieces of it (T-24a). */
const wallArt = new Map<string, Pix>();
function wallOf(city: CityArt): Pix {
  // keyed by city and hour: the pieces are sprayed on the wall as painted, then the whole wall is re-lit with them
  const k = city.id + (city.time ?? '');
  let p = wallArt.get(k);
  if (!p) {
    p = graffitiWall(city);
    wallArt.set(k, city.relight ? gradePix(p, city.relight) : p);
  }
  return p;
}
function graffitiWall(city: CityArt): Pix {
  const { pix, segs } = city.wall(WALL_W, WALL_H),
    r = new Rng(77);
  const { words, every, knock } = city.tags;
  const cans: [number, number][] = [
    [0xff3d6e, 0xffd23f],
    [0x00d9ff, 0x7b2ff7],
    [0x3dff8f, 0x00a0c8],
    [0xffd23f, 0xff7b00],
    [0xf5f5f5, 0x00d9ff],
    [0xff7b00, 0xc2255c],
  ];
  let wi = 0,
    n = 0;
  for (const s of segs) {
    if (s.kind === 'fence' || s.kind === 'alley' || s.kind === 'mural' || s.x + 250 > WALL_W) continue; // keep pieces off the tile seam
    if (n++ % every) continue;
    const [c1, c2] = cans[wi % cans.length],
      big = s.kind !== 'shutter' && s.kind !== 'stucco';
    piece(pix, s.x + r.int(14, 30), r.int(12, 22), words[wi % words.length], big ? FONT.spray : FONT.piece, big ? 46 : 36, c1, c2, r);
    if (big && s.w > 260)
      piece(
        pix,
        s.x + s.w - r.int(80, 100),
        r.int(40, 56),
        words[(wi + 5) % words.length].toLowerCase(),
        FONT.marker,
        16,
        0xf5f5f5,
        0xf5f5f5,
        r,
      );
    wi++;
  }
  // knock the wall back so the play layer pops
  pix.each((_x, y, c) => (c === -1 ? -1 : mix(c, knock[0], knock[1] + (y / WALL_H) * knock[2])));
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
    pixTex(
      scene,
      key,
      frame.startsWith('spin')
        ? drawSpin(sk, (Number(frame.slice(4)) * 360) / SPIN_FRAMES)
        : frame.startsWith('fk')
          ? drawFakie(sk, Number(frame.slice(2)))
          : frame.startsWith('fg-')
            ? drawSkater(sk, POSES[frame.slice(3) as PoseName], true)
            : drawSkater(sk, POSES[frame as PoseName]),
    );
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

// ---- ground that climbs and drops (T-24, T-24d) ---------------------------------
/** The tallest the ground gets, art px (60 world px): how much road the raised street tile carries under it. */
export const GROUND_MAX_PX = 80;
/** Rows of a street tile at street level. Fixed, whatever shape the screen is: nothing below row 360 of the world is ever shown. */
const STREET_H = ART_H - STREET_TOP;
/** What draws one slope: its sheared street and the piece of wall standing on it, the art px its high end is raised by, and its width. */
export interface SlopeArt {
  street: string;
  wall: string;
  hi: number;
  w: number;
}
const slopeArts = new WeakMap<Slope, SlopeArt>(),
  streetDeep = new Map<string, Pix>(),
  streetPlain = new Map<string, Pix>();
/** Texture key of the raised street tile (the street with road enough under it for any height the ground reaches). */
export const streetHighKey = (city: CityArt = NYC): string => cityKey('street-high', city);
function deepStreet(scene: Phaser.Scene, city: CityArt): Pix {
  const k = city.id + (city.time ?? '');
  let p = streetDeep.get(k);
  if (!p) {
    p = streetRaised(256, STREET_H, GROUND_MAX_PX, city.look.street);
    // T-41: a copy as painted, for the plaza's painters — they work in the city's own paints and are re-lit afterwards
    const plain = new Pix(p.w, p.h);
    plain.d.set(p.d);
    streetPlain.set(k, plain);
    streetDeep.set(k, city.relight ? gradePix(p, city.relight) : p);
  }
  if (!scene.textures.exists(streetHighKey(city))) pixTex(scene, streetHighKey(city), p);
  return p;
}
/** T-41: texture key of a plaza's deck — the raised street tile with the plaza's paving (`plazaDeck`). Made by `terrainTextures` when the ground has a stair. */
export const plazaKey = (city: CityArt = NYC): string => cityKey('plaza-deck', city);
const lit = (p: Pix, city: CityArt): Pix => (city.relight ? gradePix(p, city.relight) : p);
const deckPlain = new Map<string, Pix>();
/** T-41c: the plaza's deck tile in the city's own paints (not yet re-lit), for the painters that build on it. */
function plazaDeckOf(city: CityArt): Pix {
  const k = city.id + (city.time ?? '');
  let p = deckPlain.get(k);
  if (!p) deckPlain.set(k, (p = plazaDeck(streetPlain.get(k)!, city.look.street)));
  return p;
}
/**
 * The art for one slope, of any length and gradient (T-24d). The street is the street tile sheared column by column, cut from
 * where the slope starts along the tile, so joints and lane markings run straight through every bend; the wall is the piece
 * of the wall tile that stands there, sheared the same way. Both come from `slopeLift`, as does where the game puts the
 * skater, so the three cannot disagree. Built the first time a slope is asked for — which `terrainTextures` does for every
 * slope a level already has, before the run starts.
 */
export function slopeArt(scene: Phaser.Scene, sl: Slope, city: CityArt = NYC): SlopeArt {
  let a = slopeArts.get(sl);
  if (a && scene.textures.exists(a.street) && scene.textures.exists(a.wall)) return a;
  const w = Math.round(sl.w * K),
    x0 = Math.round(sl.x * K),
    hi = Math.round(K * Math.max(sl.y0, sl.y1)),
    lo = Math.round(K * Math.min(sl.y0, sl.y1));
  const shape = `${w}-${sl.y0}-${sl.y1}${sl.stair ? `-s${sl.stair}` : ''}${sl.plaza ? '-p' : ''}`,
    ph = ((x0 % 256) + 256) % 256,
    wph = ((x0 % WALL_W) + WALL_W) % WALL_W;
  a = { street: `slope${city.sfx}-${ph}-${shape}`, wall: `wall-slope${city.sfx}-${wph}-${shape}`, hi, w };
  // T-41c: a plaza's ramp and its stair are a stone platform over a level road (`plazaGround`); a hill is the whole street sheared
  if (!scene.textures.exists(a.street)) {
    const deep = deepStreet(scene, city);
    pixTex(
      scene,
      a.street,
      sl.plaza
        ? lit(
            plazaGround(
              plazaDeckOf(city),
              streetPlain.get(city.id + (city.time ?? ''))!,
              w,
              sl.stair ? stairLift(w, sl.y0, sl.y1, sl.stair) : slopeLift(w, sl.y0, sl.y1),
              hi,
              ph,
              city.look.street,
              !!sl.stair,
            ),
            city,
          )
        : streetOnSlope(deep, w, sl.y0, sl.y1, ph),
    );
  }
  if (!scene.textures.exists(a.wall)) {
    // the wall comes down a stair on the slant, as it does a hill (his note, 2026-12-18: stepped, it had "a weird edge");
    // the steps stand at or above that line all the way, so the wall's foot is always behind them
    const art = wallOf(city),
      lift = slopeLift(w, sl.y0, sl.y1),
      p = new Pix(w, WALL_H + hi - lo);
    for (let x = 0; x < w; x++) {
      const top = hi - lift(x),
        sx = (wph + x) % WALL_W;
      for (let y = 0; y < WALL_H; y++) p.set(x, top + y, art.get(sx, y));
    }
    pixTex(scene, a.wall, p);
  }
  slopeArts.set(sl, a);
  return a;
}
/**
 * Everything a level's ground needs, made before the run: the raised street tile and the art of every slope the level has
 * now (a stage's whole terrain is laid out when it is built). `endless`: the slopes test course lays its slopes as it goes,
 * but they are all one ramp, up or down, on multiples of its own length — so every piece of wall one can ever stand on
 * (WALL_W / gcd(WALL_W, 256) of them, each way) is made now too, and nothing is left to draw mid-run (T-24a).
 */
export function terrainTextures(scene: Phaser.Scene, terrain: readonly Slope[], city: CityArt = NYC, endless = false): void {
  deepStreet(scene, city);
  // T-41c: a plaza's deck, PLAZA_H up: the platform's whole height in one tile (deck, face, kerb, level road)
  if (terrain.some(sl => sl.plaza) && !scene.textures.exists(plazaKey(city))) {
    const up = Math.round(PLAZA_H * K);
    pixTex(
      scene,
      plazaKey(city),
      lit(
        plazaGround(plazaDeckOf(city), streetPlain.get(city.id + (city.time ?? ''))!, 256, () => up, up, 0, city.look.street),
        city,
      ),
    );
  }
  for (const sl of terrain) slopeArt(scene, sl, city);
  if (endless)
    for (let x = 0, n = 0; n < WALL_W / gcd(WALL_W, 256); n++, x += SLOPE_RUN)
      for (const up of [true, false]) slopeArt(scene, { x, w: SLOPE_RUN, y0: up ? 0 : SLOPE_RISE, y1: up ? SLOPE_RISE : 0 }, city);
}
/** T-41c: the picture that dresses a plaza in this city (`CityLook.plazaDecor`), re-lit for the hour; null where a city has none. */
export function plazaDecorTexture(scene: Phaser.Scene, city: CityArt = NYC): { key: string; ox: number; oy: number; unit: number } | null {
  const look = city.look;
  if (!look.plazaDecor || !look.plazaUnit) return null;
  const key = cityKey('plaza-decor', city);
  let m = plazaDecors.get(key);
  if (!m || !scene.textures.exists(key)) {
    const s = look.plazaDecor(look);
    pixTex(scene, key, lit(s.pix, city));
    plazaDecors.set(key, (m = { key, ox: s.ox, oy: s.oy, unit: look.plazaUnit }));
  }
  return m;
}
/** T-41d: the strip a city paints along its road in stretches (`CityLook.lane`), re-lit for the hour; null where a city has none. */
export function laneTexture(scene: Phaser.Scene, city: CityArt = NYC): { key: string; ox: number; oy: number; unit: number } | null {
  const look = city.look;
  if (!look.lane || !look.laneUnit) return null;
  const key = cityKey('road-lane', city);
  let m = plazaDecors.get(key);
  if (!m || !scene.textures.exists(key)) {
    const s = look.lane(look);
    pixTex(scene, key, lit(s.pix, city));
    plazaDecors.set(key, (m = { key, ox: s.ox, oy: s.oy, unit: look.laneUnit }));
  }
  return m;
}
const plazaDecors = new Map<string, { key: string; ox: number; oy: number; unit: number }>();
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

// ---- pick-ups (T-26) ----------------------------------------------------------
const PICKUP_KINDS: PickupKind[] = ['balance', 'air', 'life'];
/** Texture keys of a pick-up's twinkle frames, by kind. Fixed strings: nothing is built per frame. */
export const PICKUP_KEYS: Record<PickupKind, string[]> = { balance: [], air: [], life: [] };
for (const k of PICKUP_KINDS) for (let i = 0; i < PICKUP_FRAMES; i++) PICKUP_KEYS[k].push(`pickup-${k}-${i}`);
/** Draw every pick-up frame (12 small sprites, about a millisecond). Call before a run that has pick-ups. */
export function pickupTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(PICKUP_KEYS.life[0])) return;
  for (const k of PICKUP_KINDS) for (let i = 0; i < PICKUP_FRAMES; i++) pixTex(scene, PICKUP_KEYS[k][i], pickupIcon(k, i));
}

const artCache = new Map<string, { ox: number; oy: number }>();
/** A one-off piece of world art (finish gate, checkpoint flag), drawn the first time it is asked for. */
export function artTexture(
  scene: Phaser.Scene,
  key: string,
  make: () => { pix: Pix; ox: number; oy: number },
): { key: string; ox: number; oy: number } {
  if (!scene.textures.exists(key) || !artCache.has(key)) {
    const s = make();
    pixTex(scene, key, s.pix);
    artCache.set(key, { ox: s.ox, oy: s.oy });
  }
  const a = artCache.get(key)!;
  return { key, ox: a.ox, oy: a.oy };
}

const featCache = new Map<string, { ox: number; oy: number }>();
/**
 * A feature's texture key. Cones and barriers are one sprite each. On a stage (`shared`, ER-P1) a plain rail or a fence is
 * keyed by its shape, not its id, so rails of one shape share a texture: their painters read nothing else. Everything else
 * (ledges, kickers, shops, blocks) varies with its id or its place and keeps a texture of its own.
 */
function featureKey(f: Feature, city: CityArt, shared: boolean, stair?: Slope): string {
  if (f.kind === 'cone' || f.kind === 'barrier') return `feat${city.sfx}-${f.kind}-0`;
  if (stair) return `feat${city.sfx}-handrail-${Math.round(f.w * K)}-${Math.round(f.h * K)}-${stair.stair}`; // T-41: every handrail of one shape is one picture
  if (shared && f.kind === 'rail' && (!f.skin || ((f.skin === 'fence' || f.skin === 'lights') && f.h2 === undefined)))
    return `feat${city.sfx}-rail-s-${f.skin ?? ''}-${Math.round(f.w * K)}-${Math.round(f.h * K)}-${f.h2 === undefined ? '' : Math.round(f.h2 * K)}`;
  return `feat${city.sfx}-${f.kind}-${f.id}`;
}
/**
 * Builds the sprite for one level feature the first time it is asked for. Returns its texture key and anchor.
 * `shared`: the level is a stage, whose textures are painted before the run and kept until the scene ends (see `featureKey`).
 */
export function featureTexture(
  scene: Phaser.Scene,
  f: Feature,
  city: CityArt = NYC,
  shared = false,
  stair?: Slope,
): { key: string; ox: number; oy: number } {
  const key = featureKey(f, city, shared, stair);
  let a = featCache.get(key);
  if (!scene.textures.exists(key) || !a) {
    const s = featureSpriteIn(f, city.look);
    // T-41: a stair's handrail is the rail art with its posts stood on the steps
    if (stair) s.pix = standOnStair(s.pix, s.ox, s.oy, stairLift(Math.round(stair.w * K), stair.y0, stair.y1, stair.stair!));
    pixTex(scene, key, city.relight ? gradePix(s.pix, city.relight) : s.pix);
    if (shared) stageKeys.add(key);
    featCache.set(key, (a = { ox: s.ox, oy: s.oy }));
  }
  return { key, ox: a.ox, oy: a.oy };
}
const stageKeys = new Set<string>();
let stageTag = '';
/**
 * ER-P1: a stage's feature textures are painted before the run and kept — through the run (you can be sent back to a
 * checkpoint) and through a retry of the same stage. Call this before painting any: `tag` names the stage and its layout
 * ('' for a course that is not a stage), and when it is not the one the kept textures belong to, they are let go first.
 */
export function stageTextures(scene: Phaser.Scene, tag: string): void {
  if (tag === stageTag) return;
  for (const key of stageKeys) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    featCache.delete(key);
  }
  stageKeys.clear();
  stageTag = tag;
}
/** Lets a feature's texture go once it is behind us. Endless courses only: a stage's textures are shared and stay. */
export function dropFeatureTexture(scene: Phaser.Scene, f: Feature, city: CityArt = NYC, stair?: Slope): void {
  if (f.kind === 'cone' || f.kind === 'barrier' || stair) return; // a handrail's picture is shared by every stair: kept
  const key = featureKey(f, city, false);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  featCache.delete(key);
}
