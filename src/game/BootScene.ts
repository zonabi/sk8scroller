import Phaser from 'phaser';
import { SKATERS } from '../core/skaters';
import { introSteps, introWanted } from './IntroScene';
import { bootMark, loading } from './loading';
import { LOGO_KEY, skaterTex, textureSteps } from './textures';

/** Generates the art one step per frame so the loading screen keeps moving and shows real progress. */
export class BootScene extends Phaser.Scene {
  private steps: [string, () => void][] = [];
  private i = 0;
  constructor() {
    super('boot');
  }
  create(): void {
    // UI-13: the smooth logo is the picture already in the page (the loading screen's): the game's texture is made from it.
    // If the page's image is not there to be had, the menu and the intro fall back to the pixel logo (art/logo.ts)
    const pic = document.querySelector<HTMLImageElement>('#loading .logo');
    if (pic && pic.complete && pic.naturalWidth > 0 && !this.textures.exists(LOGO_KEY)) this.textures.addImage(LOGO_KEY, pic);
    this.steps = [
      ...textureSteps(this),
      [
        'lacing skates',
        () => {
          for (const s of SKATERS) skaterTex(this, s.id, 'roll0');
        },
      ],
      ...(introWanted() ? introSteps() : []),
    ];
    this.i = 0;
    bootMark('engine');
    loading.stage(this.steps[0][0], 0.2);
  }
  update(): void {
    // ?hold freezes on the loading screen so it can be looked at / styled
    if (this.i === 2 && new URLSearchParams(location.search).has('hold')) return;
    if (this.i >= this.steps.length) {
      this.scene.start(introWanted() ? 'intro' : 'menu');
      return;
    }
    const label = this.steps[this.i][0];
    this.steps[this.i][1]();
    bootMark(label.split(' ').pop()!);
    this.i++;
    // label shows the step that runs on the NEXT frame, so it is on screen while that work happens
    loading.stage(this.steps[this.i]?.[0] ?? 'dropping in', 0.2 + (0.8 * this.i) / this.steps.length);
  }
}
