import type Phaser from 'phaser';
import { CFG } from '../core/config';
import { AH, AW, FONT, IS_TABLET, PAL, V, Z, hex } from './view';
export { IS_TABLET };

/**
 * P-13 on-screen button pads (touch layout 1): two faint four-button diamonds that mirror the keyboard.
 *   Left pad  = the arrow keys: ↑ jump · ← turn round / lean left · → push / lean right · ↓ drop off a rail
 *   Right pad = W A S D:        the four trick directions, lettered X (up) · A (right) · B (down) · Y (left)
 * Everything about where they sit and how they look is a tuning knob (touchLayout, padAlpha, padY, padSize,
 * padInset, and padYTablet / padSizeTablet / padInsetTablet / padAlphaTablet for tablets), so a variation is a slider move on the phone, not a code change.
 *
 * Left-handed players can swap the two (settings); "left" and "right" pad below mean the default arrangement.
 *
 * Buttons are numbered side × 4 + direction, direction being 0 up · 1 right · 2 down · 3 left.
 */
export const PAD_UP = 0,
  PAD_RIGHT = 1,
  PAD_DOWN = 2,
  PAD_LEFT = 3;
const OX = [0, 1, 0, -1],
  OY = [-1, 0, 1, 0];
/** P-13d: what the trick pad's buttons are called, in direction order (up, right, down, left). The how-to card and the tutorial use the same names. */
export const TRICK_LETTERS = ['X', 'A', 'B', 'Y'] as const;

/** Pads are drawn and used on touch screens (or with ?pads, for looking at them on a desktop). */
export function padsActive(): boolean {
  return CFG.touchLayout === 1 && (navigator.maxTouchPoints > 0 || new URLSearchParams(location.search).has('pads'));
}

/** Left-handed: the movement pad sits on the right and the trick pad on the left. Set per run from the save. */
let lefty = false;
export const setPadsLefty = (on: boolean): void => {
  lefty = on;
};
export const padsLefty = (): boolean => lefty;

const G = { size: 0, d: 0, reach: 0, lx: 0, rx: 0, y: 0 };
/** Pad geometry in art units, read from the live tuning. */
function geom(): typeof G {
  if (V.portrait) {
    // T-34: on the deck under the game, one pad in each half
    // T-34b: on a tablet the buttons stand a little further apart and the pads a little further in; where the pads' centres sit up the screen is as it was
    const size = IS_TABLET ? CFG.padSizeTablet : CFG.padSizePortrait,
      d = size * (IS_TABLET ? CFG.padSpreadTabletUp : 0.76),
      half = d + size / 2;
    G.size = size;
    G.d = d;
    G.reach = half + size * 0.3;
    if (IS_TABLET) {
      // T-34a: a tablet is held by its lower corners upright too: tablet-size pads, tucked into the deck's bottom corners
      G.lx = Math.max(CFG.padInsetTablet, V.safeL + 6) + half + 8 + CFG.padInTabletUp;
      G.rx = AW - G.lx;
      G.y = AH - V.safeB - CFG.padInsetTablet - (size * 0.76 + size / 2) - 10;
      return G;
    }
    G.lx = Math.max(half + 4, AW * 0.25);
    G.rx = AW - G.lx;
    G.y = V.gh + (V.deck - V.safeB) / 2 + 2;
    return G;
  }
  const size = IS_TABLET ? CFG.padSizeTablet : CFG.padSize,
    inset = IS_TABLET ? CFG.padInsetTablet : CFG.padInset,
    d = size * 0.76,
    half = d + size / 2;
  G.size = size;
  G.d = d;
  G.reach = half + size * 0.3; // a thumb that lands a little outside a button still counts
  // the gap is from the edge of the screen, or from the notch / rounded corner where there is one (T-33)
  G.lx = Math.max(inset, V.safeL + 6) + half;
  G.rx = AW - Math.max(inset, V.safeR + 6) - half;
  G.y = Math.max(half + 2, Math.min(AH - half - 2, AH * (IS_TABLET ? CFG.padYTablet : CFG.padY)));
  return G;
}

/** Which button is at this art-space point: 0–3 left pad, 4–7 right pad, -1 none. Picks by direction from the pad's centre, so there are no dead gaps between buttons. */
export function padHit(x: number, y: number): number {
  const g = geom(),
    right = x >= AW / 2,
    side = right !== lefty ? 1 : 0; // side: 0 = movement pad, 1 = trick pad
  const dx = x - (right ? g.rx : g.lx),
    dy = y - g.y,
    r = Math.hypot(dx, dy);
  if (r > g.reach || r < g.size * 0.12) return -1;
  return side * 4 + (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? PAD_RIGHT : PAD_LEFT) : dy > 0 ? PAD_DOWN : PAD_UP);
}

/**
 * P-14: a touch that lands between two buttons presses both, like a thumb laid across two keys.
 * Given the same point as padHit, returns the second button (the neighbour on the other axis) when the
 * point is within CFG.padChordDeg of the diagonal between them, else -1.
 */
export function padChord(x: number, y: number): number {
  if (CFG.padChordDeg <= 0) return -1;
  const g = geom(),
    right = x >= AW / 2,
    side = right !== lefty ? 1 : 0;
  const dx = x - (right ? g.rx : g.lx),
    dy = y - g.y,
    r = Math.hypot(dx, dy);
  if (r > g.reach || r < g.d * 0.5) return -1; // the middle of the pad is nearer to no button than to two
  const off = Math.abs((Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI - 45);
  if (off > CFG.padChordDeg) return -1;
  return side * 4 + (Math.abs(dx) > Math.abs(dy) ? (dy > 0 ? PAD_DOWN : PAD_UP) : dx > 0 ? PAD_RIGHT : PAD_LEFT);
}

/** P-13e: a colour for each trick button, in direction order (X up · A right · B down · Y left). */
const TRICK_COLORS = [PAL.cyan, PAL.pink, PAL.yellow, PAL.green] as const;
const rgba = (n: number, a: number): string => `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
/** One pad drawn once to a canvas at full canvas resolution (cached per size), like the lettering. */
function padTexture(scene: Phaser.Scene, side: number, g: typeof G): string {
  const tint = side === 1 && !!CFG.padColors;
  const key = `pad-${side}-${g.size}-${Math.round(g.d * 10)}-${tint ? 'c' : 'y'}`; // one texture per pad, size, spread and colouring
  if (scene.textures.exists(key)) return key;
  const half = g.d + g.size / 2 + 2,
    c = document.createElement('canvas');
  c.width = c.height = Math.ceil(half * 2 * Z);
  const x = c.getContext('2d')!,
    r = g.size / 2 - 1,
    a = g.size * 0.2;
  x.scale(Z, Z);
  x.translate(half, half);
  for (let dir = 0; dir < 4; dir++) {
    const bx = OX[dir] * g.d,
      by = OY[dir] * g.d;
    x.beginPath();
    x.arc(bx, by, r, 0, Math.PI * 2);
    const col = tint ? TRICK_COLORS[dir] : side ? PAL.yellow : PAL.white;
    x.fillStyle = 'rgba(26,16,38,0.5)';
    x.fill();
    if (tint) {
      x.fillStyle = rgba(col, 0.16);
      x.fill();
    } // a wash of its colour over the dark disc: enough to tell the four apart, not enough to shout
    x.lineWidth = tint ? 2 : 1.5;
    x.strokeStyle = hex(col);
    x.stroke();
    if (side) {
      // P-13d: the trick pad is lettered like a console pad's face buttons (X top, A right, B bottom, Y left), not arrowed like the other one
      x.fillStyle = hex(col);
      x.font = `900 ${(g.size * 0.44).toFixed(1)}px ${FONT.plain}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(TRICK_LETTERS[dir], bx, by + g.size * 0.03);
      continue;
    }
    x.save();
    x.translate(bx, by);
    x.rotate((dir * Math.PI) / 2); // an arrowhead pointing the button's way
    x.beginPath();
    x.moveTo(0, -a);
    x.lineTo(a, a * 0.7);
    x.lineTo(-a, a * 0.7);
    x.closePath();
    x.fillStyle = hex(side ? PAL.yellow : PAL.white);
    x.fill();
    x.restore();
  }
  scene.textures.addCanvas(key, c);
  return key;
}
function glowTexture(scene: Phaser.Scene, g: typeof G): string {
  const key = `pad-glow-${g.size}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(g.size * Z);
  const x = c.getContext('2d')!;
  x.beginPath();
  x.arc(c.width / 2, c.width / 2, (g.size / 2 - 1) * Z, 0, Math.PI * 2);
  x.fillStyle = '#fff';
  x.fill();
  scene.textures.addCanvas(key, c);
  return key;
}

/** The pads on screen: two static sprites plus a glow per button that shows while it is held. */
export class PadView {
  private base: Phaser.GameObjects.Image[] = [];
  private glow: Phaser.GameObjects.Image[] = [];
  private tip: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene) {
    const g = geom(),
      a = V.portrait ? 0.9 : IS_TABLET ? CFG.padAlphaTablet : CFG.padAlpha,
      glow = glowTexture(scene, g);
    for (let side = 0; side < 2; side++) {
      const cx = (side === 1) !== lefty ? g.rx : g.lx;
      this.base.push(
        scene.add
          .image(cx, g.y, padTexture(scene, side, g))
          .setScale(1 / Z)
          .setAlpha(a)
          .setDepth(96),
      );
      for (let dir = 0; dir < 4; dir++) {
        const gl = scene.add
          .image(cx + OX[dir] * g.d, g.y + OY[dir] * g.d, glow)
          .setScale(1 / Z)
          .setAlpha(Math.min(0.85, a * 1.5 + 0.1))
          .setDepth(96)
          .setVisible(false);
        if (side === 1 && CFG.padColors) gl.setTint(TRICK_COLORS[dir]);
        this.glow.push(gl);
      }
    }
    // tutorial hint: one green ring that pulses on the button to press
    this.tip = scene.add
      .image(0, 0, glow)
      .setScale(1 / Z)
      .setTint(PAL.green)
      .setAlpha(0.55)
      .setDepth(96)
      .setVisible(false);
    scene.tweens.add({ targets: this.tip, alpha: 0.15, yoyo: true, repeat: -1, duration: 420 });
  }
  /** Light up one button (-1 = none). */
  hint(btn: number): void {
    const g = this.glow[btn];
    this.tip.setVisible(!!g);
    if (g) this.tip.setPosition(g.x, g.y);
  }
  press(btn: number, on: boolean): void {
    this.glow[btn]?.setVisible(on);
  }
  destroy(): void {
    this.tip.scene.tweens.killTweensOf(this.tip);
    this.tip.destroy();
    for (const i of this.base) i.destroy();
    for (const i of this.glow) i.destroy();
  }
  hide(): void {
    this.tip.setVisible(false);
    for (const i of this.base) i.setVisible(false);
    for (const i of this.glow) i.setVisible(false);
  }
}
