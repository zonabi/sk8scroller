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
import { AH, AW, PAL, V } from './view';

const KEY = 'intro-frame';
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
    this.add.image(AW / 2, AH / 2, KEY).setDisplaySize(SW * k, SH * k);
    // UI-13: the title's logo is drawn over the film at the screen's own sharpness, where and as big as the film's sprite says
    this.filmK = k;
    this.logoPic = this.textures.exists(LOGO_KEY) ? this.add.image(0, 0, LOGO_KEY).setVisible(false) : null;
    this.paint(0);

    // skip: small and out of the way, but a thumb-sized target
    const skip = graf(this, AW - 10 - V.safeR, AH - 7 - V.safeB, 'skip >>', { size: 11, fill: PAL.white, outlineWidth: 3 }).setOrigin(1, 1);
    skip.alpha = 0.75;
    // a browser plays no sound before the first tap or key of a visit, so the first launch starts silent: say how to get it
    this.soundHint = null;
    if (!sfx.audible && !sfx.isMuted) {
      const hint = graf(this, 10 + V.safeL, AH - 7 - V.safeB, 'tap for sound', { size: 11, fill: PAL.white, outlineWidth: 3 }).setOrigin(
        0,
        1,
      );
      hint.alpha = 0.75;
      this.soundHint = hint;
    }
    const leave = (): void => this.leave();
    this.add
      .zone(AW - 120 - V.safeR, AH - 48 - V.safeB, 120 + V.safeR, 48 + V.safeB)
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
