import Phaser from 'phaser';
import { SH, SW, duration, renderFrame, shotAt, warmShot, type Sprite } from '../cine/engine';
import { cuesOf, introScore } from '../cine/score';
import { intro, streetMoves } from '../cine/scenes/intro';
import { Pix } from './art/pixel';
import { sfx } from './audio';
import { setupCamera } from './backdrop';
import { firstDraw } from './loading';
import { LOGO_KEY } from './textures';
import { graf, uiPerf } from './ui';
import { AH, AW, IS_PHONE, PAL, V } from './view';

const KEY = 'intro-frame';
const BAND = 'intro-band';
/** The cutscene is painted in software (src/cine), so it runs at a film-like 30 pictures a second, not 60. */
const STEP = 1 / 30;
const TOTAL = duration(intro);
/** The intro's sound, in the film's time (src/cine/score.ts): scheduled a little ahead of the picture as it plays. */
const SCORE = introScore(cuesOf(intro.shots), streetMoves());

/** The intro's score rendered offline, for the film tool (`npm run score`). `only`: just these voices, to measure a layer by itself. */
export const introWav = (only?: readonly string[]): ReturnType<typeof sfx.scoreWav> =>
  sfx.scoreWav(only ? SCORE.filter(e => only.includes(e.v)) : SCORE, TOTAL + 1.2);

/**
 * Does the opening play on this launch? Every normal launch, yes. Not when the URL is driving the game
 * (`?bot`, `?seed`, `?replay` — the screenshot, perf and replay tools all land straight on the menu), and not
 * with `?nointro`. `?intro` forces it.
 */
export function introWanted(): boolean {
  const q = new URLSearchParams(location.search);
  if (q.has('intro')) return true;
  return !(q.has('nointro') || q.has('bot') || q.has('seed') || q.has('replay'));
}
/** Boot work for the opening: only its first shot. Later shots are built one ahead while it plays. */
export function introSteps(): [string, () => void][] {
  return [['rolling film', () => warmShot(intro.shots[0])]];
}

/** Plays the intro cutscene, then hands over to the menu. Skippable at any moment by tap or key. */
export class IntroScene extends Phaser.Scene {
  private pix = new Pix(SW, SH);
  private readonly over: Sprite[] = [];
  private logoPic: Phaser.GameObjects.Image | null = null;
  /** UI-14: the logo over an upright screen's film, in the band above it (hidden while the film's own title logo is up). */
  private topLogo: Phaser.GameObjects.Image | null = null;
  private filmK = 1;
  private tex!: Phaser.Textures.CanvasTexture;
  private img!: ImageData;
  private px!: Uint32Array;
  private time_ = 0;
  private drawn = -1;
  private warmed = 0;
  private frames = 0;
  private leaving = false;
  private soundHint: { alpha: number } | null = null;
  constructor() {
    super('intro');
  }

  create(): void {
    setupCamera(this);
    this.time_ = 0;
    this.drawn = -1;
    this.warmed = 0;
    this.frames = 0;
    this.leaving = false;
    this.tex = this.textures.exists(KEY)
      ? (this.textures.get(KEY) as Phaser.Textures.CanvasTexture)
      : this.textures.createCanvas(KEY, SW, SH)!;
    this.tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.img = this.tex.getContext().createImageData(SW, SH);
    this.px = new Uint32Array(this.img.data.buffer);
    // the film is 16:9: as large as fits, centred (T-33: the screen may be wider, or taller, than that)
    const k = Math.min(AW / SW, AH / SH);
    // UI-14 (his note from the phone, 2026-12-18): upright, the film is a strip across the middle. The bands above and below it are
    // not left black: a street-art pattern fills them, a taped edge runs along the film, and the logo stands in the top band
    const filmH = SH * k,
      bandH = (AH - filmH) / 2;
    this.topLogo = null;
    if (bandH >= 48) {
      if (!this.textures.exists(BAND)) {
        const c = this.textures.createCanvas(BAND, 48, 48)!,
          g = c.getContext(),
          hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
        g.fillStyle = hex(PAL.ink);
        g.fillRect(0, 0, 48, 48);
        // slanted stripes, then a scatter of spray dots and one small star to a tile
        g.fillStyle = hex(PAL.night);
        for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if ((x + y) % 24 < 9) g.fillRect(x, y, 1, 1);
        g.fillStyle = '#3a2470';
        for (const [x, y] of [
          [5, 9],
          [30, 4],
          [41, 27],
          [17, 33],
          [9, 44],
          [34, 40],
        ])
          g.fillRect(x, y, 2, 2);
        g.fillStyle = hex(PAL.pink);
        g.globalAlpha = 0.5;
        for (const [x, y, w, h] of [
          [22, 18, 1, 5],
          [20, 20, 5, 1],
          [21, 19, 3, 3],
        ])
          g.fillRect(x, y, w, h);
        g.globalAlpha = 1;
        c.refresh();
        c.setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
      for (const y of [0, AH - bandH]) this.add.tileSprite(0, y, AW, Math.ceil(bandH), BAND).setOrigin(0).setDepth(-2);
      // the film's edges: a line of tape in the game's pink above, its cyan below
      this.add
        .rectangle(0, bandH - 3, AW, 3, PAL.pink)
        .setOrigin(0)
        .setDepth(-1);
      this.add
        .rectangle(0, AH - bandH, AW, 3, PAL.cyan)
        .setOrigin(0)
        .setDepth(-1);
      if (this.textures.exists(LOGO_KEY)) {
        const src = this.textures.get(LOGO_KEY).getSourceImage(),
          room = bandH - V.safeT - 3,
          h = Math.min(room * 0.72, 150);
        if (h >= 40)
          this.topLogo = this.add
            .image(AW / 2, V.safeT + room / 2, LOGO_KEY)
            .setDisplaySize((h * src.width) / src.height, h)
            .setDepth(5);
      }
    }
    this.add.image(AW / 2, AH / 2, KEY).setDisplaySize(SW * k, SH * k);
    // UI-13: the title's logo is drawn over the film at the screen's own sharpness, where and as big as the film's sprite says
    this.filmK = k;
    this.logoPic = this.textures.exists(LOGO_KEY) ? this.add.image(0, 0, LOGO_KEY).setVisible(false) : null;
    this.paint(0);

    // skip: small and out of the way, but a thumb-sized target
    // (UI-14: the lettering was too small to read on a phone: 11 everywhere before, now 20 on a phone and 14 elsewhere, and brighter)
    const say = IS_PHONE ? 20 : 14,
      edge = IS_PHONE ? 14 : 10,
      foot = AH - (IS_PHONE ? 12 : 7) - V.safeB;
    const skip = graf(this, AW - edge - V.safeR, foot, 'skip >>', { size: say, fill: PAL.white, outlineWidth: 3 }).setOrigin(1, 1);
    skip.alpha = 0.9;
    // a browser plays no sound before the first tap or key of a visit, so the first launch starts silent: say how to get it
    this.soundHint = null;
    if (!sfx.audible && !sfx.isMuted) {
      const hint = graf(this, edge + V.safeL, foot, 'tap for sound', { size: say, fill: PAL.white, outlineWidth: 3 }).setOrigin(0, 1);
      hint.alpha = 0.9;
      this.soundHint = hint;
    }
    const leave = (): void => this.leave();
    this.add
      .zone(AW - 170 - V.safeR, AH - 72 - V.safeB, 170 + V.safeR, 72 + V.safeB)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', leave);
    for (const k of ['ESC', 'ENTER', 'SPACE']) this.input.keyboard?.on(`keydown-${k}`, leave);
    // the title card says TAP TO ROLL: from there on, a tap anywhere goes to the menu
    const last = TOTAL - intro.shots[intro.shots.length - 1].dur;
    this.input.on('pointerdown', () => {
      if (this.time_ >= last) this.leave(true);
    });
  }

  /** `ended`: the film ran out, as against being skipped — then its last hit is left to ring into the menu. */
  private leave(ended = false): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx.scoreStop(ended);
    this.scene.start('menu');
  }

  private paint(t: number): void {
    renderFrame(intro, t, this.pix, this.logoPic ? this.over : undefined);
    if (this.logoPic) {
      const S = this.over.length ? this.over[this.over.length - 1] : null;
      this.logoPic.setVisible(!!S);
      this.topLogo?.setVisible(!S); // one logo at a time: the band's steps aside for the title's
      if (S) {
        const k = this.filmK * (S.scale ?? 1);
        this.logoPic
          .setPosition(AW / 2 + (S.x - SW / 2) * this.filmK, AH / 2 + (S.y - SH / 2) * this.filmK)
          .setDisplaySize(S.pix.w * k, S.pix.h * k);
      }
    }
    const d = this.pix.d,
      px = this.px;
    for (let i = 0; i < d.length; i++) {
      const c = d[i];
      px[i] = 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
    }
    this.tex.getContext().putImageData(this.img, 0, 0);
    this.tex.refresh();
    this.drawn = t;
  }

  update(_t: number, dt: number): void {
    if (++this.frames === 2) firstDraw(uiPerf);
    if (this.leaving) return;
    // the first frames after boot can be long: don't let them eat the opening shot
    this.time_ += this.frames < 3 ? 0 : Math.min(0.1, dt / 1000);
    if (this.time_ >= TOTAL) {
      this.leave(true);
      return;
    }
    sfx.scorePump(SCORE, this.time_);
    if (this.soundHint && sfx.audible) {
      this.soundHint.alpha = 0;
      this.soundHint = null;
    }
    if (this.time_ - this.drawn >= STEP - 0.002) {
      this.paint(this.time_);
      return;
    }
    // on the in-between frames, build the next shot's backdrop ahead of its cut (once the current shot has settled)
    const cur = shotAt(intro, this.time_);
    if (cur.index + 1 > this.warmed && cur.index + 1 < intro.shots.length && this.time_ - cur.start > cur.shot.dur * 0.6) {
      this.warmed = cur.index + 1;
      warmShot(intro.shots[this.warmed]);
    }
  }
}
