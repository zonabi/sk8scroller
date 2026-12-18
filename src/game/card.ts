import Phaser from 'phaser';
import { CFG } from '../core/config';
import { STAGES, STAR_LABELS, type StageDef } from '../core/stage';
import type { CityArt } from './art/cities';
import { Graf, drips, graf } from './ui';
import { AH, AW, IS_PHONE, PAL, V } from './view';

/**
 * The least a title card stays up, ms, however quickly the art behind it was ready (his note, 2026-12-10: "keep it on screen
 * for longer, 3 seconds. and tap to exit like exists" — a tap or a key still leaves sooner); how long it takes to fade into
 * the run; and how long it stays after the phone was turned under it and it was laid out again.
 */
export const CARD_MIN_MS = 3000,
  CARD_FADE_MS = 220,
  CARD_TURN_MS = 900;
/** What the goals sticker is headed (his wording). */
export const CARD_HEAD = "LET'S DO THIS!";
/** How much of the card's own sky stays over the street once the city is painted behind it. */
const BACK_ALPHA = 0.7;

/**
 * What the three stars are for, as the view letters them: whatever the rules say (`STAR_LABELS`), word for word. The card,
 * the results and the menu all ask here. Nothing is mapped: every glyph the rules use today, "×" (U+00D7) and
 * "·" included, is in all three lettering fonts (checked in the font files, and seen on the card and the results).
 * Tools only: a page may set `window.__sk8labels` to three strings to see the lettering cope with labels the rules do not make yet.
 */
export function goalLabels(def: StageDef, total?: number): string[] {
  const fake = (window as unknown as { __sk8labels?: string[] }).__sk8labels;
  return fake ?? STAR_LABELS(def, total);
}
/** Break a line in two near its middle when it is longer than `max` letters (a ' · ' at the break is dropped). */
export function wrap2(t: string, max: number): string {
  if (t.length <= max || t.includes('\n')) return t;
  let at = -1;
  for (let i = 1; i < t.length - 1; i++) if (t[i] === ' ' && (at < 0 || Math.abs(i - t.length / 2) < Math.abs(at - t.length / 2))) at = i;
  return at < 0 ? t : t.slice(0, at).replace(/\s*·\s*$/, '') + '\n' + t.slice(at + 1).replace(/^·\s*/, '');
}
/** A five-pointed star, lit or not, as on the results screen. */
/** T-27f: the crown for a flawless run, `w` wide: gold when earned, the `off` colour when not yet. */
export function crown(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, on: boolean, off: number = PAL.plum): void {
  const h = w * 0.72;
  g.fillStyle(on ? PAL.yellow : off, 1).lineStyle(Math.max(1, w * 0.07), on ? PAL.orange : PAL.ink, 1);
  g.beginPath();
  g.moveTo(cx - w / 2, cy + h / 2);
  g.lineTo(cx - w / 2, cy - h * 0.28);
  g.lineTo(cx - w / 4, cy + h * 0.08);
  g.lineTo(cx, cy - h / 2);
  g.lineTo(cx + w / 4, cy + h * 0.08);
  g.lineTo(cx + w / 2, cy - h * 0.28);
  g.lineTo(cx + w / 2, cy + h / 2);
  g.closePath();
  g.fillPath();
  g.strokePath();
  if (on) g.fillStyle(PAL.magenta, 1).fillCircle(cx, cy + h * 0.2, w * 0.07);
}
export function star(g: Phaser.GameObjects.Graphics, cx: number, cy: number, R: number, on: boolean, off: number = PAL.plum): void {
  g.fillStyle(on ? PAL.yellow : off, 1).lineStyle(R * 0.14, on ? PAL.orange : PAL.ink, 1);
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5,
      rad = k % 2 ? R * 0.42 : R,
      x = cx + Math.cos(a) * rad,
      y = cy + Math.sin(a) * rad;
    if (k) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();
}
/** Where a stage stands in its city: [its number from 1, how many the city has]. Counted from STAGES, whatever it holds. */
export function stageOf(def: StageDef): [number, number] {
  let n = 0,
    of = 0;
  for (const s of STAGES)
    if (s.city === def.city) {
      of++;
      if (s === def) n = of;
    }
  return [n || 1, of || 1];
}

/**
 * The stage title card: shown when a stage is started fresh (from the menu, or NEXT on the results), and the loading screen
 * for its city's art. It says where you are — the city, the stage, which of how many, what it is like — and what the
 * three stars are for, with the ones already earned lit.
 *
 * It only draws. GameScene owns what happens behind it (painting the city a step a frame, building the run) and when it goes:
 * `progress` while the art is painted, `ready` when the street is standing behind the card, `leave` to fade into the run.
 * `layout` builds it for the screen as it is now and can be called again if the window changes shape.
 */
export class StageCard {
  private back: Phaser.GameObjects.Graphics;
  private root: Phaser.GameObjects.Container | null = null;
  private grafs: Graf[] = [];
  private hint: Graf | null = null;
  private bar: Phaser.GameObjects.Graphics | null = null;
  private barAt = { x: 0, y: 0 };
  private p = 0;
  private isReady = false;
  private leaving = false;

  /**
   * `lit`: which of the three stars are already earned here; `best`: the best score here (0 = none yet); `fresh`: the city's
   * art has yet to be painted; `onBack`: the "back" sticker in the corner was tapped (GameScene decides what that means).
   */
  constructor(
    private scene: Phaser.Scene,
    private def: StageDef,
    private city: CityArt,
    private lit: readonly boolean[],
    private best: number,
    /** T-27f: the stage has been skated without a slam */ private crowned: boolean,
    private fresh: boolean,
    private onBack: () => void = () => {},
  ) {
    this.back = scene.add.graphics().setDepth(298);
    this.layout();
  }

  private clear(): void {
    for (const g of this.grafs) g.destroy();
    this.grafs.length = 0;
    this.root?.destroy(true);
    this.root = null;
    this.hint = null;
    this.bar = null;
  }

  layout(): void {
    this.clear();
    const sc = this.scene,
      def = this.def,
      c = this.city.card,
      tall = AH > AW;
    const l = V.safeL + 10,
      r = AW - V.safeR - 10,
      top = V.safeT,
      bot = AH - V.safeB,
      w = r - l,
      cx = (l + r) / 2;

    // the city's own sky, top to bottom, in bands (UI, not pixel art: it sits over the world and fades back once the street is painted)
    const b = this.back,
      N = 60;
    b.clear();
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1),
        k = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45;
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(t < 0.55 ? c.sky[0] : c.sky[1]),
        Phaser.Display.Color.ValueToColor(t < 0.55 ? c.sky[1] : c.sky[2]),
        100,
        Math.round(k * 100),
      );
      const y0 = Math.floor((i * AH) / N);
      b.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 1).fillRect(0, y0, AW, Math.floor(((i + 1) * AH) / N) - y0); // edge to edge, no overlap: an overlap shows as a line once the sky is see-through
    }
    if (!this.leaving) b.setAlpha(this.isReady ? BACK_ALPHA : 1);

    const root = (this.root = sc.add.container(0, 0).setDepth(300));
    const put = (g: Graf): Graf => {
      this.grafs.push(g);
      root.add(g.parts);
      return g;
    };
    // the goals sticker is 250 × 170 before its own scale: bigger on a phone, and as wide as an upright screen allows
    const SW = 250,
      SH = 170,
      sk = tall ? Math.min(1.3, w / 262) : IS_PHONE ? 1.1 : 1;
    let colW: number, tx: number, ty: number, sx: number, sy: number;
    if (tall) {
      colW = w;
      tx = sx = cx;
      ty = top + Math.max(8, (bot - top - (236 + SH * sk + 100)) * 0.4);
      sy = ty + 240 + (SH * sk) / 2;
    } else {
      colW = Math.min(360, w - SW * sk - 34);
      const x0 = cx - (colW + 30 + SW * sk) / 2;
      tx = x0 + colW / 2;
      sx = x0 + colW + 30 + (SW * sk) / 2;
      ty = top + Math.max(4, (bot - 44 - top - 222) / 2);
      sy = top + (bot - 40 - top) / 2 - (this.best ? 10 : 0);
    }

    // a strip of tape, like a postcard's caption
    const cap = graf(sc, tx, ty + 24, `greetings from ${this.city.name}`, {
      font: 'marker',
      size: 14,
      fill: PAL.ink,
      outlineWidth: 0,
      angle: -3,
    }).setOrigin(0.5);
    const tape = sc.add
      .graphics()
      .setPosition(tx, ty + 24)
      .setAngle(-3);
    tape.fillStyle(PAL.ink, 0.35).fillRect(-cap.textWidth / 2 - 8, -11, cap.textWidth + 20, 26);
    tape.fillStyle(0xf6e7a1, 0.96).fillRect(-cap.textWidth / 2 - 10, -13, cap.textWidth + 20, 26);
    root.add(tape);
    put(cap);

    // the stage's name, as the piece
    const title = graf(sc, tx, ty + 88, def.name, {
      font: 'piece',
      size: 60,
      fill: c.title,
      block: c.block,
      angle: -3,
      outlineWidth: 10,
    }).setOrigin(0.5);
    const tk = Math.min(1, colW / title.textWidth);
    title.setScale(tk);
    root.add(
      drips(sc, tx - title.textWidth * tk * 0.42, ty + 88 + 26 * tk, title.textWidth * tk * 0.84, c.title[1], (def.layoutSeed % 7) + 2),
    );
    put(title);
    const [n, of] = stageOf(def);
    put(
      graf(sc, tx, ty + 150, `STAGE ${n} OF ${of}`, {
        font: 'spray',
        size: 22,
        fill: PAL.white,
        block: PAL.plum,
        angle: -1,
        outlineWidth: 5,
      }).setOrigin(0.5),
    );
    const blurb = def.blurb ?? `finish line · ${def.checkpoints.length} checkpoint${def.checkpoints.length === 1 ? '' : 's'}`;
    const bl = put(
      graf(sc, tx, ty + 178, wrap2(blurb, 32), { size: 15, fill: PAL.white, outlineWidth: 4, align: 'center' }).setOrigin(0.5, 0),
    );
    bl.setScale(Math.min(1, colW / bl.textWidth));

    // what the three stars are for, on a sticker: the ones already earned here are lit
    const st = sc.add.container(sx, sy).setScale(sk).setAngle(2),
      g = sc.add.graphics();
    g.fillStyle(PAL.ink, 0.5).fillRoundedRect(-SW / 2 + 3, -SH / 2 + 4, SW, SH, 8);
    g.fillStyle(PAL.paper, 1).fillRoundedRect(-SW / 2, -SH / 2, SW, SH, 8);
    g.fillStyle(PAL.ink, 1).fillRoundedRect(-SW / 2, -SH / 2, SW, 32, { tl: 8, tr: 8, bl: 0, br: 0 });
    g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(-SW / 2, -SH / 2, SW, SH, 8);
    st.add(g);
    const head = graf(sc, 0, -SH / 2 + 16, CARD_HEAD, {
      font: 'spray',
      size: 18,
      fill: [PAL.yellow, PAL.orange],
      outlineWidth: 0,
    }).setOrigin(0.5);
    head.setScale(Math.min(1, (SW - 24) / head.textWidth));
    this.grafs.push(head);
    st.add(head.parts);
    // the crown for a flawless run sits in the sticker's head, lit once it is earned (a faint one says it is there to be had)
    if (CFG.starSet) crown(g, SW / 2 - 22, -SH / 2 + 16, 20, this.crowned, 0x4a4460);
    const labels = goalLabels(def);
    for (let i = 0; i < 3; i++) {
      const y = -SH / 2 + 56 + i * 42,
        on = !!this.lit[i],
        room = SW - 62;
      g.fillStyle(PAL.ink, 1).fillCircle(-SW / 2 + 28, y + 1.5, 15.5);
      star(g, -SW / 2 + 27, y, 13, on, 0x8a8298);
      const lab = graf(sc, -SW / 2 + 50, y, wrap2(String(labels[i] ?? ''), 18), {
        font: 'marker',
        size: 18,
        fill: on ? PAL.ink : 0x4a4460,
        outlineWidth: 0,
      }).setOrigin(0, 0.5);
      lab.setScale(Math.min(1, room / lab.textWidth));
      this.grafs.push(lab);
      st.add(lab.parts);
    }
    root.add(st);
    if (this.best > 0)
      put(
        graf(sc, sx, sy + (SH * sk) / 2 + 20, `best ${this.best}`, {
          font: 'spray',
          size: 17,
          fill: [PAL.yellow, PAL.orange],
          block: PAL.ink,
          angle: -2,
          outlineWidth: 5,
          ephemeral: true,
        }).setOrigin(0.5),
      );

    // the foot of the card: how far the painting has got, then how to get going
    this.bar = sc.add.graphics();
    root.add(this.bar);
    this.barAt.x = cx;
    this.barAt.y = bot - 12;
    this.hint = put(graf(sc, cx, bot - 28, '', { size: IS_PHONE ? 14 : 12, fill: PAL.white, outlineWidth: 4 }).setOrigin(0.5));
    this.foot();

    // the way out: a scrap of tape in the top corner, back to the menu (ESC does the same). Its tap area is a thumb's width, not the lettering's
    const bk = graf(sc, 0, 0, 'back', { font: 'marker', size: IS_PHONE ? 15 : 13, fill: PAL.ink, outlineWidth: 0 }).setOrigin(0.5);
    const bw = bk.textWidth + 22,
      bh = IS_PHONE ? 28 : 24,
      bx = l + bw / 2 - 2,
      by = top + bh / 2 + 7;
    const bt = sc.add.graphics().setPosition(bx, by).setAngle(-4);
    bt.fillStyle(PAL.ink, 0.35)
      .fillRect(-bw / 2 + 2, -bh / 2 + 2, bw, bh)
      .fillStyle(PAL.paper, 0.96)
      .fillRect(-bw / 2, -bh / 2, bw, bh);
    bt.fillStyle(PAL.ink, 1).fillTriangle(-bw / 2 + 5, 0, -bw / 2 + 11, -5, -bw / 2 + 11, 5);
    bk.x = bx + 5;
    bk.y = by;
    bk.angle = -4;
    root.add(bt);
    put(bk);
    const zone = sc.add.zone(bx, by, Math.max(bw + 16, 64), Math.max(bh + 16, 44)).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => {
      if (!this.leaving) this.onBack();
    });
    root.add(zone);
    if (this.leaving) root.setAlpha(0);
  }

  private foot(): void {
    const b = this.bar,
      h = this.hint;
    if (!b || !h) return;
    b.clear();
    if (this.isReady) {
      h.setText(navigator.maxTouchPoints > 0 ? 'tap to skate' : 'press a key to skate');
      return;
    }
    if (!this.fresh) return;
    h.setText(`painting ${this.city.name}…`);
    const w = 180,
      x = this.barAt.x - w / 2,
      y = this.barAt.y;
    b.fillStyle(PAL.ink, 1).fillRoundedRect(x - 3, y - 3, w + 6, 12, 6);
    b.fillStyle(PAL.green, 1).fillRoundedRect(x, y, Math.max(6, w * this.p), 6, 3);
  }
  /** How far the work behind the card has got, 0..1. Shown only when a city is being painted for the first time. */
  progress(p: number): void {
    this.p = p;
    if (this.fresh && !this.isReady) this.foot();
  }
  /** The street is standing behind the card: let it show through, and say how to get going. */
  ready(): void {
    if (this.isReady) return;
    this.isReady = true;
    this.foot();
    this.scene.tweens.add({ targets: this.back, alpha: BACK_ALPHA, duration: 320 });
  }
  /** Fade away, then call `then` (once). */
  leave(then: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.tweens.killTweensOf(this.back);
    this.scene.tweens.add({
      targets: this.root ? [this.back, this.root] : [this.back],
      alpha: 0,
      duration: CARD_FADE_MS,
      onComplete: then,
    });
  }
  get going(): boolean {
    return this.leaving;
  }
  destroy(): void {
    this.clear();
    this.back.destroy();
  }
}
