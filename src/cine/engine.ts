/**
 * Cutscene engine. A scene is DATA: an ordered list of shots, each with a camera track, background layers
 * and sprites. `renderFrame(scene, seconds, out)` paints any moment of it into a 640×360 `Pix`.
 *
 * Pure TypeScript — no Phaser, no DOM, no Math.random, no Date — so the same scene renders in Node
 * (`npm run board`: storyboard sheets) and in the browser (`cine.html`: the animatic player).
 * Everything is a function of time: any frame can be drawn without drawing the ones before it.
 *
 * World coordinates are pixels of the main layer, y down. The default camera {x:320, y:180, z:1}
 * shows a 640×360 layer exactly. Zoom and roll are sampled nearest-neighbour, like a console scaler.
 */
import { INK, Pix } from '../game/art/pixel';

export const SW = 640,
  SH = 360;

export type Ease = 'lin' | 'in' | 'out' | 'io' | 'back' | 'snap' | 'hold';
export const EASE: Record<Ease, (t: number) => number> = {
  lin: t => t,
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  io: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, // overshoots, then settles: slams and pop-ins
  snap: t => 1 - (1 - t) ** 6, // arrives almost at once: whip moves
  hold: () => 0, // stays on the previous key until the next one
};
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
/** 0→1 as t goes a→b, eased. The workhorse for timing anything inside a shot. */
export const ramp01 = (t: number, a: number, b: number, e: Ease = 'out'): number => EASE[e](clamp01((t - a) / (b - a)));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Camera: the world point at screen centre, zoom (1 = 640 px wide), roll in degrees (dutch angle). */
export interface Cam {
  x: number;
  y: number;
  z: number;
  r?: number;
}
/** A camera keyframe at shot-time t (0..1). `ease` shapes the move INTO this key. */
export type CamKey = [t: number, cam: Cam, ease?: Ease];

export interface Layer {
  pix: Pix;
  /** Parallax: 1 moves and zooms with the camera, 0 is nailed to the screen (sky). */
  par: number;
  loop?: boolean; // repeat horizontally
  front?: boolean; // drawn over the sprites
  y?: number; // world y of the layer's top edge (may be negative: headroom for zoom-outs and roll)
}
export interface Sprite {
  pix: Pix;
  x: number;
  y: number; // world position of the anchor
  ax?: number;
  ay?: number; // anchor inside the sprite, in sprite pixels (default: centre)
  scale?: number;
  flip?: boolean;
  /** 'screen' ignores the camera: for HUD-style overlays (x, y are then screen pixels). */
  space?: 'world' | 'screen';
  /**
   * A name for a sprite the player may draw itself, sharper than the film's grid allows (UI-13: the title's logo). When
   * `renderFrame` is handed a list for them, such sprites are put on it and not painted; without one they are painted as any other.
   */
  over?: string;
  /** Solid colour override (silhouettes, shadows). */
  tint?: number;
  /** Turn the sprite about its anchor, degrees clockwise. */
  rot?: number;
  /** Only draw where world x is inside [min, max]: lets one long sprite pass behind one thing and in front of another. */
  clipX?: [number, number];
}
export interface Ctx {
  t: number;
  s: number;
  dur: number;
  time: number;
}

export interface Shot {
  id: string;
  /** Storyboard vocabulary — framing (ELS/WS/MS/CU/ECU/INSERT/CARD) and camera move (static, pan, tilt, push-in, pull-out, track, whip, dutch). */
  type: string;
  move: string;
  dur: number;
  /** What the audience should understand from this shot. One line. */
  note: string;
  sound?: string;
  /** How the shot arrives. */
  in?: 'cut' | 'wipe';
  /** Keyframes, or a function when the camera has to follow something (see the roll-out shot in intro.ts). */
  cam: CamKey[] | ((c: Ctx) => Cam);
  /** Built once per shot and cached. */
  layers: () => Layer[];
  sprites?: (c: Ctx) => Sprite[];
  /** Camera shake amplitude in pixels at this moment. */
  shake?: (c: Ctx) => number;
  letterbox?: boolean;
}
export interface Scene {
  id: string;
  title: string;
  bpm?: number;
  shots: Shot[];
}

export const duration = (sc: Scene): number => sc.shots.reduce((n, s) => n + s.dur, 0);
export function shotAt(sc: Scene, time: number): { shot: Shot; index: number; start: number } {
  let start = 0;
  for (let i = 0; i < sc.shots.length; i++) {
    if (time < start + sc.shots[i].dur || i === sc.shots.length - 1) return { shot: sc.shots[i], index: i, start };
    start += sc.shots[i].dur;
  }
  throw new Error('empty scene');
}

export function camAt(keys: CamKey[], t: number): Cam {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1],
        [t1, b, e] = keys[i],
        u = EASE[e ?? 'io']((t - t0) / (t1 - t0 || 1));
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), r: lerp(a.r ?? 0, b.r ?? 0, u) };
    }
  return keys[keys.length - 1][1];
}

const layerCache = new WeakMap<Shot, Layer[]>();
const layersOf = (s: Shot): Layer[] => {
  let l = layerCache.get(s);
  if (!l) layerCache.set(s, (l = s.layers()));
  return l;
};

function drawLayer(out: Pix, L: Layer, cam: Cam): void {
  const z = 1 + (cam.z - 1) * L.par,
    cx = SW / 2 + (cam.x - SW / 2) * L.par,
    cy = SH / 2 + (cam.y - SH / 2) * L.par - (L.y ?? 0);
  const a = ((cam.r ?? 0) * L.par * Math.PI) / 180,
    co = Math.cos(a) / z,
    si = Math.sin(a) / z;
  const src = L.pix.d,
    w = L.pix.w,
    h = L.pix.h,
    dst = out.d,
    loop = !!L.loop;
  if (si === 0) {
    // no roll: each screen row reads one layer row, so whole rows can be skipped or walked without a y test
    const x0 = cx + (0.5 - SW / 2) * co;
    for (let sy = 0; sy < SH; sy++) {
      const y = Math.floor(cy + (sy + 0.5 - SH / 2) * co);
      if (y < 0 || y >= h) continue;
      const row = y * w;
      let wx = x0;
      for (let sx = 0, i = sy * SW; sx < SW; sx++, i++, wx += co) {
        let x = Math.floor(wx);
        if (loop) {
          x %= w;
          if (x < 0) x += w;
        } else if (x < 0 || x >= w) continue;
        const c = src[row + x];
        if (c !== -1) dst[i] = c;
      }
    }
    return;
  }
  for (let sy = 0; sy < SH; sy++) {
    const dy = sy + 0.5 - SH / 2;
    let wx = cx + (0.5 - SW / 2) * co - dy * si,
      wy = cy + (0.5 - SW / 2) * si + dy * co;
    for (let sx = 0, i = sy * SW; sx < SW; sx++, i++, wx += co, wy += si) {
      const y = Math.floor(wy);
      if (y < 0 || y >= h) continue;
      let x = Math.floor(wx);
      if (loop) x = ((x % w) + w) % w;
      else if (x < 0 || x >= w) continue;
      const c = src[y * w + x];
      if (c !== -1) dst[i] = c;
    }
  }
}

function drawSprite(out: Pix, S: Sprite, cam: Cam): void {
  const sc = S.scale ?? 1,
    ax = S.ax ?? S.pix.w / 2,
    ay = S.ay ?? S.pix.h / 2,
    w = S.pix.w,
    h = S.pix.h,
    src = S.pix.d,
    dst = out.d;
  const screen = S.space === 'screen',
    z = screen ? 1 : cam.z,
    a = screen ? 0 : ((cam.r ?? 0) * Math.PI) / 180;
  const co = Math.cos(a),
    si = Math.sin(a),
    ccx = screen ? SW / 2 : cam.x,
    ccy = screen ? SH / 2 : cam.y;
  const ra = ((S.rot ?? 0) * Math.PI) / 180,
    rc = Math.cos(ra),
    rs = Math.sin(ra);
  const c0 = S.clipX ? S.clipX[0] : -Infinity,
    c1 = S.clipX ? S.clipX[1] : Infinity;
  // screen bounds of the sprite's four corners
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (let k = 0; k < 4; k++) {
    const lx = ((k & 1 ? w : 0) - ax) * sc,
      ly = ((k & 2 ? h : 0) - ay) * sc;
    const wx = S.x + lx * rc - ly * rs - ccx,
      wy = S.y + lx * rs + ly * rc - ccy;
    const px = (wx * co + wy * si) * z + SW / 2,
      py = (-wx * si + wy * co) * z + SH / 2;
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
  }
  const xa = Math.max(0, Math.floor(x0)),
    xb = Math.min(SW - 1, Math.ceil(x1)),
    ya = Math.max(0, Math.floor(y0)),
    yb = Math.min(SH - 1, Math.ceil(y1));
  for (let sy = ya; sy <= yb; sy++)
    for (let sx = xa; sx <= xb; sx++) {
      const dx = (sx + 0.5 - SW / 2) / z,
        dy = (sy + 0.5 - SH / 2) / z;
      const wx = ccx + dx * co - dy * si,
        wy = ccy + dx * si + dy * co;
      if (wx < c0 || wx > c1) continue;
      const ox = wx - S.x,
        oy = wy - S.y;
      let u = Math.floor((ox * rc + oy * rs) / sc + ax);
      const v = Math.floor((-ox * rs + oy * rc) / sc + ay);
      if (u < 0 || u >= w || v < 0 || v >= h) continue;
      if (S.flip) u = w - 1 - u;
      const c = src[v * w + u];
      if (c !== -1) dst[sy * SW + sx] = S.tint ?? c;
    }
}

/** Deterministic wobble for camera shake (no randomness: the same time always shakes the same way). */
const wob = (t: number, k: number): number => Math.sin(t * 91.7 + k * 13.1) * 0.6 + Math.sin(t * 57.3 + k * 7.7) * 0.4;

function renderShot(shot: Shot, s: number, time: number, out: Pix): void {
  const c: Ctx = { t: clamp01(s / shot.dur), s, dur: shot.dur, time };
  let cam = typeof shot.cam === 'function' ? shot.cam(c) : camAt(shot.cam, c.t);
  const amp = shot.shake?.(c) ?? 0;
  if (amp) cam = { ...cam, x: cam.x + wob(time, 1) * amp, y: cam.y + wob(time, 2) * amp };
  out.d.fill(INK);
  const layers = layersOf(shot),
    sprites = shot.sprites?.(c) ?? [];
  for (const L of layers) if (!L.front) drawLayer(out, L, cam);
  for (const S of sprites) if (S.space !== 'screen') drawSprite(out, S, cam);
  for (const L of layers) if (L.front) drawLayer(out, L, cam);
  if (shot.letterbox) {
    out.rect(0, 0, SW, 26, INK);
    out.rect(0, SH - 26, SW, 26, INK);
  }
  for (const S of sprites)
    if (S.space === 'screen') {
      if (S.over && overSink) overSink.push(S);
      else drawSprite(out, S, cam);
    }
}
/** Where `renderFrame` collects the sprites its caller draws itself (`Sprite.over`), for the length of one call. */
let overSink: Sprite[] | null = null;

const WIPE = 0.22;
let scratch: Pix | undefined;
/** Paint the scene at `time` seconds into `out` (must be SW×SH). */
export function renderFrame(sc: Scene, time: number, out: Pix, over?: Sprite[]): void {
  const { shot, index, start } = shotAt(sc, time),
    s = time - start;
  if (over) over.length = 0;
  overSink = over ?? null;
  renderShot(shot, s, time, out);
  overSink = null; // the shot being wiped away below is painted whole
  // diagonal ink wipe: the previous shot's last frame is pushed off to the left
  if (shot.in === 'wipe' && index > 0 && s < WIPE) {
    const prev = sc.shots[index - 1];
    scratch ??= new Pix(SW, SH);
    renderShot(prev, prev.dur, start, scratch);
    const edge = EASE.io(s / WIPE) * (SW + 200) - 100;
    for (let y = 0; y < SH; y++) {
      const ex = SW - edge + (y - SH / 2) * 0.35;
      for (let x = 0; x < SW; x++) {
        if (x < ex - 10) out.d[y * SW + x] = scratch.d[y * SW + x];
        else if (x < ex) out.d[y * SW + x] = INK;
      }
    }
  }
}

/** Build a shot's layers now (they are cached), so the first frame of the shot costs nothing extra. For loading screens. */
export const warmShot = (s: Shot): void => {
  layersOf(s);
};

/** Sprite cache keyed by string: build expensive art once, reuse it every frame. */
const memo = new Map<string, Pix>();
export function once(key: string, make: () => Pix): Pix {
  let p = memo.get(key);
  if (!p) memo.set(key, (p = make()));
  return p;
}
