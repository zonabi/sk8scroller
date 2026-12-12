/**
 * Two resolutions on purpose:
 *  - ART: pixel art is authored on a 640×360 grid (16-bit console territory) and shown with crisp pixels.
 *  - The canvas itself is ART × Z device pixels, so text and UI shapes render at full sharpness
 *    instead of being pixelated along with the sprites.
 * Scenes work in ART units; the camera zooms by Z.
 */
import { CFG } from '../core/config';
import { Z_MAX, loadZCap } from './quality';

/** The grid the pixel art is authored on, and the frame the world is positioned in (street at the bottom, row 360). Never changes. */
export const ART_W = 640;
export const ART_H = 360;
/**
 * The size of the screen in art units: what scenes lay their UI out in. 640×360 on a 16:9 screen; wider on a wider
 * one (T-33). These are live values — `layout()` sets them from the window — so read them at use, never
 * copy them into a constant.
 */
export let AW = ART_W;
export let AH = ART_H;
/**
 * T-34: an upright picture is 400 art units across — a little more than the 360 a sideways one is tall, so that one zoom
 * step up (4 canvas px per art px on a ×3 phone) still shows 300 art px of street — and between these heights.
 */
export const PORTRAIT_W = 400,
  PORTRAIT_MIN = 620,
  PORTRAIT_MAX = 900;
/**
 * The widest the picture goes, art units. A phone goes to 3.1:1 (T-33c: sideways in Safari with both its bars showing, the
 * room left for the page is about 852×283 pt); anything else stops at 2.37:1 (`WIDE_W`), because without the phone's zoom a
 * wider view would show the 640-wide skyline tiles twice over. Past these the sides are letterboxed again.
 */
export const MAX_W = 1120,
  WIDE_W = 852;
/** Integer zoom picked once at boot from the device's real pixel size. */
export const Z = (() => {
  const forced = Number(new URLSearchParams(location.search).get('z'));
  if (forced >= 1 && forced <= 4) return Math.floor(forced);
  // the game lowers this itself if a device can't hold 60fps at full sharpness, and raises it again after clean runs (quality.ts)
  const cap = loadZCap()?.z ?? Z_MAX;
  const dpr = window.devicePixelRatio || 1;
  // T-33b: on a phone go by the screen, not the window. Sideways in Safari the toolbar takes about 50 of the 393 px of height,
  // which was enough to drop an iPhone from Z3 to Z2 for the whole session (seen in the recordings of 2026-12-08)
  const phone = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600;
  const w = phone ? screen.width : window.innerWidth,
    h = phone ? screen.height : window.innerHeight;
  const long = Math.max(w, h) * dpr,
    short = Math.min(w, h) * dpr;
  return Math.max(2, Math.min(4, cap, Math.floor(Math.min(long / ART_W, short / ART_H) + 0.15)));
})();
/** World units (core) → art pixels. Must match K in art/world.ts. */
export const K = 4 / 3;
/** Art y of the line the skates roll on (a few px into the pavement, so it reads as depth). */
export const GROUND = 304;
/** Art y where the pavement tile starts. */
export const STREET_TOP = 297;
/** Art x where the skater sits (live, like AW: set by `layout()`). */
export let PLAYER_X = 150;

const Q = new URLSearchParams(location.search);
/**
 * P-13b: a tablet is held by its lower corners, a phone by its sides, so tablets get their own pad position and size.
 * Tablet = the short side of the screen is 600 CSS px or more (phones are about 430 at most, the smallest iPad 744). `?tablet` forces it.
 */
export const IS_TABLET = Math.min(screen.width, screen.height) >= 600 || Q.has('tablet');
/** A phone: a touch screen that is not a tablet. `?phone` forces it, for looking at the phone layout on a desktop. */
export const IS_PHONE = Q.has('phone') || (navigator.maxTouchPoints > 0 && !IS_TABLET);
/** T-34a: a tablet you hold (the test above is also true of any desktop screen). */
export const IS_TOUCH_TABLET = !IS_PHONE && IS_TABLET && (navigator.maxTouchPoints > 0 || Q.has('tablet'));
/** T-34a: an upright tablet is 480 art units across, which keeps lettering the size it is on a tablet held sideways. */
export const TABLET_PORTRAIT_W = 480;

/**
 * T-33: how the picture is laid out on this screen right now.
 *
 * The UI is AW×AH art units. The world (everything that goes through `World.add`) is drawn into its own small texture
 * and shown `s` times bigger: `ww`×`wh` art px of it, starting at art row `wt`. World code keeps working in the fixed
 * art frame (GROUND = 304, PLAYER_X…); only the window onto it moves. `ux` / `uy` turn a world position into a UI one.
 */
export const V = {
  /** World zoom: UI units per art px. Always a whole number of canvas pixels (s × Z), so pixels stay square and even. */
  s: 1,
  /** The part of the world on screen: ww × wh art px, from art row wt. */
  ww: ART_W,
  wh: ART_H,
  wt: 0,
  /** Height of the game picture, UI units (all of AH, except in portrait where the controls sit below it). */
  gh: ART_H,
  /** T-34: a phone held upright — the game picture on top, a deck `deck` art units tall with the pads below it. */
  portrait: false,
  deck: 0,
  /** Where the skating line (GROUND) falls on screen, UI y. */
  gy: 304,
  /** Screen edges to keep lettering and buttons clear of (notch, rounded corners, home bar), UI units. */
  safeL: 0,
  safeR: 0,
  safeT: 0,
  safeB: 0,
  key: '',
};
export type View = typeof V;
/** World art x / y → UI x / y. */
export const ux = (x: number): number => x * V.s;
export const uy = (y: number): number => (y - V.wt) * V.s;

const even = (n: number): number => Math.round(n / 2) * 2;
const clampN = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** The nearest zoom that puts a whole number of canvas pixels on each art pixel, never below 1. */
const snap = (t: number): number => Math.max(Z, Math.round(t * Z)) / Z;
let probe: HTMLElement | null = null;
const M = { ...V, aw: ART_W, ah: ART_H, px: 150 };
/** Work the layout out for the window as it is now, without applying it. */
function measure(): typeof M {
  const el = document.getElementById('game'),
    w = el?.clientWidth || window.innerWidth,
    h = el?.clientHeight || window.innerHeight || 1;
  M.portrait = !!CFG.portrait && (IS_PHONE || IS_TOUCH_TABLET) && h > w;
  if (M.portrait) {
    // T-34: as tall as the screen; the game gets what the deck leaves
    M.aw = IS_PHONE ? PORTRAIT_W : TABLET_PORTRAIT_W;
    M.ah = IS_PHONE ? clampN(even((M.aw * h) / w), PORTRAIT_MIN, PORTRAIT_MAX) : clampN(even((M.aw * h) / w), 560, 780);
    // a phone's deck is a share of the screen; a tablet's is just tall enough for its pads in the bottom corners, the game gets the rest
    M.deck = IS_PHONE ? Math.round(M.ah * CFG.portraitDeck) : Math.round(CFG.padSizeTablet * 2.52 + CFG.padInsetTablet + 36);
    M.gh = M.ah - M.deck;
    M.s = snap(CFG.portraitZoom);
    M.gy = M.gh - 44;
    M.px = Math.round((M.aw / M.s) * CFG.playerAtPortrait);
  } else {
    M.ah = ART_H;
    M.s = IS_PHONE ? snap(CFG.viewZoom) : 1;
    M.aw = CFG.viewFill ? clampN(even((ART_H * w) / h), ART_W, M.s > 1 ? MAX_W : WIDE_W) : ART_W;
    // T-33d: zoomed in this far the picture is only about 216 art px tall, so the street sits a little lower on the screen to leave more sky for jumps
    M.deck = 0;
    M.gh = M.ah;
    M.gy = M.s > 1.5 ? GROUND + 16 : GROUND;
    M.px = IS_PHONE ? Math.round((M.aw / M.s) * CFG.playerAt) : 150;
  }
  M.ww = Math.ceil(M.aw / M.s);
  M.wh = Math.ceil(M.gh / M.s);
  M.wt = GROUND - Math.round(M.gy / M.s);
  // the notch and rounded corners: CSS knows them (env(safe-area-inset-*)); turn them into art units, less any letterbox bar that already covers them
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe),
    css = Math.min(w / M.aw, h / M.ah),
    barX = (w - M.aw * css) / 2,
    barY = (h - M.ah * css) / 2;
  const inset = (v: string, bar: number): number => Math.max(0, Math.round(((parseFloat(v) || 0) - bar) / css));
  M.safeL = inset(cs.paddingLeft, barX);
  M.safeR = inset(cs.paddingRight, barX);
  M.safeT = inset(cs.paddingTop, barY);
  M.safeB = inset(cs.paddingBottom, barY);
  M.key = `${M.portrait ? 'p' : 'l'}${M.aw}x${M.ah}/${M.gh}@${M.s}:${M.px}:${M.safeL},${M.safeR},${M.safeT},${M.safeB}`;
  return M;
}
/** Has the window (or a layout knob) changed since `layout()` last ran? Cheap enough to ask a few times a second. */
export const viewStale = (): boolean => measure().key !== V.key;
/** Lay the picture out for the window as it is now. Returns true if anything changed. */
export function layout(): boolean {
  const m = measure();
  // upright without T-34: the page asks for the phone to be turned (index.html, #rotate)
  document.body.classList.toggle('no-portrait', !(CFG.portrait && (IS_PHONE || IS_TOUCH_TABLET)));
  if (m.key === V.key) return false;
  AW = m.aw;
  AH = m.ah;
  PLAYER_X = m.px;
  V.portrait = m.portrait;
  V.deck = m.deck;
  V.s = m.s;
  V.ww = m.ww;
  V.wh = m.wh;
  V.wt = m.wt;
  V.gh = m.gh;
  V.gy = m.gy;
  V.safeL = m.safeL;
  V.safeR = m.safeR;
  V.safeT = m.safeT;
  V.safeB = m.safeB;
  V.key = m.key;
  return true;
}

/** Spray-can palette for UI and accents. */
export const PAL = {
  ink: 0x1a1026,
  night: 0x26134c,
  plum: 0x54206e,
  magenta: 0xc2255c,
  orange: 0xff7b00,
  yellow: 0xffd23f,
  pink: 0xff3d6e,
  cyan: 0x00d9ff,
  green: 0x3dff8f,
  white: 0xf5f5f5,
  paper: 0xf2ead8,
  steel: 0xb8c2d8,
} as const;
/** Shown in recordings so a run can be tied to the build that made it. */
export const APP_VERSION: string = import.meta.env.VITE_APP_VERSION ?? 'dev';
export const hex = (n: number): string => '#' + n.toString(16).padStart(6, '0');

export const FONT = {
  /** Big graffiti lettering: titles, score, callouts. */
  piece: '"Sedgwick Ave Display"',
  /** Marker handstyle: labels and body text. */
  marker: '"Permanent Marker"',
  /** Stencil-spray capitals: buttons and wall pieces. */
  spray: '"Rubik Spray Paint"',
  /** Plain sans, only for printed things like the name-tag header. */
  plain: '"Arial Black", Arial, sans-serif',
} as const;
