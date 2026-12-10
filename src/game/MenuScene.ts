import Phaser from 'phaser';
import { MAX_LEVEL, levelForXp, xpForLevel } from '../core/progression';
import { SKATERS } from '../core/skaters';
import { stageById } from '../core/stage';
import { cityArt, type CityArt } from './art/cities';
import { sfx } from './audio';
import { World, setupCamera } from './backdrop';
import { showFullscreenButton } from './fullscreen';
import { howToIsDue, openHowTo } from './howto';
import { bootMark, firstDraw, loading } from './loading';
import { openSettings } from './pause';
import { loadSave, writeSave, type Save } from './storage';
import { allPicks, openCoursePicker, pickLabel, type Pick } from './stages';
import { SPRITE, cityReady, skaterTex, textureSteps } from './textures';
import { openTuningPanel, tuningCount } from './tuning';
import { drips, graf, uiPerf } from './ui';
import { AH, AW, IS_PHONE, PAL, V, viewStale } from './view';

export class MenuScene extends Phaser.Scene {
  private save!: Save;
  private bg!: World;
  private frames = 0;
  /** T-18: a city being painted before its first stage starts: the steps still to run (one a frame), and what to do after the last. */
  private painting: (() => void)[] | null = null;
  private painted: (() => void) | null = null;
  constructor() { super('menu'); }

  create(): void {
    setupCamera(this);
    showFullscreenButton(true);
    // if the player starts before the menu's second frame, the loading screen must still go away
    this.events.once('shutdown', () => { showFullscreenButton(false); loading.done(); });
    this.save = loadSave();
    this.frames = 0; this.painting = null; this.painted = null;
    this.bg = new World(this);
    bootMark('world');
    this.add.rectangle(0, 0, AW, AH, PAL.ink, 0.45).setOrigin(0);

    // T-34: upright, the same pieces are stacked down the screen: title, skaters two by two, SKATE, course, how to play.
    // `sp` spreads them over whatever height there is beyond the shortest upright screen.
    const tall = V.portrait, cx = AW / 2, top = V.safeT;
    // T-38 (his note: on a phone, either way up, the menu's text is too small): a phone gets bigger name tags with bigger
    // lettering on them, a bigger course sticker and HOW TO PLAY, and bigger links. Upright the tags grow into whatever height
    // the screen has; sideways the title shrinks to make room and SKATE, the course and HOW TO PLAY share one row at the bottom.
    const big = IS_PHONE, wide = big && !tall;
    const room = AH - V.safeT - V.safeB, sp = tall && !big ? room - 660 : 0;
    const cardK = !big ? (tall ? 0.9 : 1) : tall ? Math.max(0.9, Math.min(1.45, (room - 356) / 264)) : 1.28;
    const onK = big ? 1.06 : 1.12, uiK = big ? 1.35 : 1;
    const titleY = wide ? 36 : tall ? top + (big ? 130 : 118 + sp * 0.08) : 44;
    const rowsTop = top + 186, rowH = 132 * cardK + 10;
    const cardAt = (i: number): [number, number] => tall
      ? (big ? [cx + (i % 2 ? 1 : -1) * (61 * cardK + 6), rowsTop + 66 * cardK + Math.floor(i / 2) * rowH] : [cx + (i % 2 ? 90 : -90), top + 248 + sp * 0.2 + Math.floor(i / 2) * (132 + sp * 0.1)])
      : wide ? [cx + (i - 1.5) * (122 * cardK + 14), 166] : [cx - 222 + i * 148, 170];
    const under = rowsTop + 2 * rowH, slack = tall && big ? Math.max(0, room - (under - top) - 150) : 0;
    const skateY = wide ? 306 : tall ? (big ? under + 30 + slack * 0.3 : top + 478 + sp * 0.45) : 268;
    const courseX = wide ? cx + Math.min(250, AW / 2 - 118 - V.safeR) : tall ? cx : cx + 196, courseY = wide ? 306 : tall ? (big ? under + 86 + slack * 0.6 : top + 556 + sp * 0.6) : 268;
    const howX = wide ? cx - Math.min(250, AW / 2 - 100 - V.safeL) : cx, howY = wide ? 308 : tall ? (big ? under + 132 + slack * 0.85 : top + 612 + sp * 0.72) : 322;

    // the piece
    const title = graf(this, cx, titleY, 'SK8SCROLLER', { font: 'piece', size: 54, fill: [PAL.yellow, PAL.pink], block: PAL.cyan, angle: -3, outlineWidth: 9 }).setOrigin(0.5);
    const tk = Math.min(wide ? 0.72 : 1, (AW - 12) / title.textWidth);
    title.setScale(tk);
    drips(this, cx - 150 * tk, titleY + 26 * tk, 300 * tk, PAL.pink, 4);
    graf(this, cx + (tall ? 96 : 120) * (wide ? 0.72 : 1), titleY + (wide ? 24 : tall ? 30 : 36), 'grind the city', { size: 13, fill: PAL.white, angle: -6 }).setOrigin(0.5);

    const lvl = levelForXp(this.save.xp);
    const next = lvl < MAX_LEVEL ? `${this.save.xp}/${xpForLevel(lvl + 1)} xp` : 'max';
    graf(this, 10 + V.safeL, 6 + V.safeT, `LVL ${lvl}`, { font: 'spray', size: 15, fill: [PAL.green, PAL.cyan] });
    graf(this, 12 + V.safeL, 28 + V.safeT, next, { size: big ? 12 : 9 });
    graf(this, AW - 10 - V.safeR, 6 + V.safeT, `BEST ${this.save.best}`, { font: 'spray', size: 15, fill: [PAL.yellow, PAL.orange] }).setOrigin(1, 0);

    // skaters as name-tag stickers
    const cards: Phaser.GameObjects.Container[] = [];
    const select = (id: string) => {
      if (id !== this.save.skaterId) sfx.play('tap');
      this.save.skaterId = id; writeSave(this.save);
      cards.forEach((c, i) => {
        const on = SKATERS[i].id === id;
        this.tweens.add({ targets: c, scale: (on ? onK : 0.94) * cardK, angle: on ? 0 : [-4, 3, -2, 4][i], y: cardAt(i)[1] - (on ? 8 : 0), duration: 140, ease: 'Back.easeOut' });
        c.setDepth(on ? 60 : 50);
      });
    };
    SKATERS.forEach((sk, i) => {
      const c = this.add.container(...cardAt(i)), w = 122, h = 132;
      const g = this.add.graphics();
      g.fillStyle(PAL.ink, 0.5).fillRoundedRect(-w / 2 + 3, -h / 2 + 4, w, h, 7);
      g.fillStyle(PAL.paper, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 7);
      g.fillStyle(0xd62839, 1).fillRoundedRect(-w / 2, -h / 2, w, 30, { tl: 7, tr: 7, bl: 0, br: 0 });
      g.fillStyle(0xd62839, 1).fillRoundedRect(-w / 2, h / 2 - 9, w, 9, { tl: 0, tr: 0, bl: 7, br: 7 });
      g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 7);
      const hello = graf(this, 0, -h / 2 + 1, 'HELLO', { font: 'plain', size: 13, outlineWidth: 0 }).setOrigin(0.5, 0);
      const my = graf(this, 0, -h / 2 + 15, 'my name is', { font: 'plain', size: 6, outlineWidth: 0 }).setOrigin(0.5, 0);
      const name = graf(this, -w / 2 + 8, -h / 2 + 30, sk.name, { font: 'marker', size: 21, fill: PAL.ink, outlineWidth: 0, angle: -4 });
      const spr = this.add.image(34, 50, skaterTex(this, sk.id, 'roll0')).setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1) / SPRITE.frame);
      const blurb = graf(this, -w / 2 + 8, -h / 2 + (big ? 59 : 62), sk.blurb.replace(', ', ',\n'), { size: big ? 9 : 8, fill: 0x3a3a52, outlineWidth: 0 });
      c.add([g, ...hello.parts, ...my.parts, ...name.parts, ...blurb.parts, spr]);
      ([['spd', sk.speed, PAL.pink], ['air', sk.air, 0x0090c8], ['bal', sk.balance, 0x18a860]] as const).forEach(([lab, v, col], j) => {
        const y = (big ? 27 : 22) + j * 11;
        c.add(graf(this, -w / 2 + 8, y - (big ? 7 : 6), lab, { size: big ? 9 : 7, fill: PAL.ink, outlineWidth: 0 }).parts);
        const bar = this.add.graphics();
        bar.fillStyle(0xcfc6b0, 1).fillRoundedRect(-w / 2 + (big ? 32 : 28), y, 44, big ? 5 : 4, 2);
        bar.fillStyle(col, 1).fillRoundedRect(-w / 2 + (big ? 32 : 28), y, Math.max(6, (v - 0.72) * 72), big ? 5 : 4, 2);
        c.add(bar);
      });
      c.setSize(w, h).setInteractive({ useHandCursor: true }).on('pointerdown', () => select(sk.id));
      c.setAngle([-4, 3, -2, 4][i]);
      cards.push(c);
    });
    select(this.save.skaterId);

    const play = graf(this, cx, skateY, 'SKATE!', { font: 'spray', size: 40, fill: [PAL.green, PAL.cyan], block: PAL.plum, angle: -2 }).setOrigin(0.5);
    this.tweens.add({ targets: play, scale: 1.07, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });
    const go = (tutorial = false) => {
      sfx.play('go');
      // T-18: a city other than New York is painted the first time one of its stages is started — here, under a line saying so, never during the run
      const q = new URLSearchParams(location.search), onStage = !tutorial && (q.get('course') ?? this.save.course) === 'stage';
      const city = cityArt(onStage ? stageById(q.get('stage') ?? this.save.stage).city : undefined);
      if (cityReady(this, city)) this.scene.start('game', { tutorial });
      else this.paintCity(city, () => this.scene.start('game', { tutorial }));
    };
    // the controls card: opened from the menu, and once by itself before the very first run
    const how = (first: boolean) => {
      sfx.play('tap'); this.input.enabled = false; if (this.input.keyboard) this.input.keyboard.enabled = false;
      openHowTo(choice => {
        this.input.enabled = true; if (this.input.keyboard) this.input.keyboard.enabled = true;
        if (!this.save.seenHow) { this.save.seenHow = true; writeSave(this.save); }
        if (choice === 'tutorial') go(true); else if (first) go();
      }, { first, tutorial: true });
    };
    const start = () => { if (howToIsDue(this.save.seenHow)) how(true); else go(); };
    play.button(start);
    this.input.keyboard?.on('keydown-SPACE', () => start());
    this.input.keyboard?.on('keydown-H', () => how(false));

    // which course: a sticker beside SKATE. Tap it for the course sheet — the cities with their stages, and the endless and test courses (T-18)
    // a stage shows the stars earned on it so far
    const courseStyle = { size: big ? 12 : 9, fill: PAL.ink, outlineWidth: 0, align: 'center', angle: 2 } as const;
    const cy = courseY;
    const sticker = this.add.graphics().setDepth(99).setPosition(courseX, cy).setAngle(2).setScale(uiK);
    sticker.fillStyle(PAL.ink, 0.35).fillRoundedRect(-74, -16, 152, 38, 5);
    sticker.fillStyle(PAL.cyan, 1).fillRoundedRect(-76, -19, 152, 38, 5);
    sticker.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(-76, -19, 152, 38, 5);
    graf(this, courseX, cy - 27 * uiK, 'course — tap to pick', { size: big ? 10 : 7, fill: PAL.white, outlineWidth: 2, angle: 2 }).setOrigin(0.5);
    const course = graf(this, courseX, cy, pickLabel(this.save), courseStyle).setOrigin(0.5);
    const fitCourse = () => course.setScale(Math.min(1, 144 * uiK / course.textWidth));
    fitCourse();
    const choose = (p: Pick) => { this.save.course = p.course; if (p.course === 'stage') this.save.stage = p.stage; writeSave(this.save); course.setText(pickLabel(this.save)); fitCourse(); };
    const pickCourse = () => {
      sfx.play('tap'); this.input.enabled = false; if (this.input.keyboard) this.input.keyboard.enabled = false;
      openCoursePicker(this.save, p => { this.input.enabled = true; if (this.input.keyboard) this.input.keyboard.enabled = true; if (p) { choose(p); sfx.play('tap'); } });
    };
    // on a keyboard C steps through them all in order, without the sheet
    const flip = () => { const all = allPicks(), at = all.findIndex(p => p.course === this.save.course && (p.course !== 'stage' || p.stage === stageById(this.save.stage).id)); choose(all[(at + 1) % all.length]); sfx.play('tap'); };
    sticker.setInteractive(new Phaser.Geom.Rectangle(-80, -24, 160, 48), Phaser.Geom.Rectangle.Contains).on('pointerdown', pickCourse);
    this.input.keyboard?.on('keydown-C', flip);

    // how to play, on a strip of tape
    const tip = graf(this, howX, howY, 'HOW TO PLAY', { font: 'marker', size: big ? 19 : 15, fill: PAL.ink, outlineWidth: 0, angle: -1.5 }).setOrigin(0.5);
    const tapeG = this.add.graphics().setDepth(99).setPosition(howX, howY).setAngle(-1.5);
    const th = big ? 32 : 26;
    tapeG.fillStyle(PAL.ink, 0.35).fillRect(-tip.textWidth / 2 - 7, -th / 2 + 2, tip.textWidth + 18, th);
    tapeG.fillStyle(0xf6e7a1, 0.95).fillRect(-tip.textWidth / 2 - 9, -th / 2, tip.textWidth + 18, th);
    tapeG.setInteractive(new Phaser.Geom.Rectangle(-tip.textWidth / 2 - 14, -18, tip.textWidth + 28, 36), Phaser.Geom.Rectangle.Contains).on('pointerdown', () => how(false));
    tip.button(() => how(false));
    if (!tall && !big) graf(this, cx, 348, 'controls, tips and the tutorial · on a keyboard: H · C changes course · M mutes', { size: 7, fill: PAL.white, outlineWidth: 2 }).setOrigin(0.5);

    this.input.keyboard?.on('keydown-M', () => { this.save.mute = !this.save.mute; writeSave(this.save); sfx.setMuted(this.save.mute); sfx.play('tap'); });

    // settings (sound, left-handed pads, tilt, reset progress) and the developer tuning panel
    const sheet = (open: (done: () => void) => void) => {
      sfx.play('tap'); this.input.enabled = false; if (this.input.keyboard) this.input.keyboard.enabled = false;
      open(() => { this.input.enabled = true; if (this.input.keyboard) this.input.keyboard.enabled = true; });
    };
    graf(this, AW - 10 - V.safeR, 30 + V.safeT, 'settings', { size: big ? 15 : 11, fill: PAL.cyan }).setOrigin(1, 0)
      .button(() => sheet(done => openSettings(reset => { done(); this.save = loadSave(); if (reset) this.scene.restart(); })));
    const tune = graf(this, AW - 10 - V.safeR, (big ? 54 : 48) + V.safeT, '', { size: big ? 13 : 9, fill: PAL.green }).setOrigin(1, 0);
    const showTune = () => tune.setText(tuningCount() ? `tuning: ${tuningCount()} changed` : 'tuning');
    showTune();
    tune.button(() => sheet(done => openTuningPanel(() => { done(); showTune(); })));
    // watch the opening again
    graf(this, AW - 10 - V.safeR, (big ? 76 : 64) + V.safeT, 'intro', { size: big ? 13 : 9, fill: PAL.pink }).setOrigin(1, 0).button(() => { sfx.play('tap'); this.scene.start('intro'); });
  }

  /** Paint a city's backdrop a step a frame, with a line on screen saying so, then carry on. Input is off meanwhile. */
  private paintCity(city: CityArt, then: () => void): void {
    if (this.painting) return;
    this.input.enabled = false; if (this.input.keyboard) this.input.keyboard.enabled = false;
    this.add.rectangle(0, 0, AW, AH, PAL.ink, 0.8).setOrigin(0).setDepth(200);
    const line = graf(this, AW / 2, V.gh / 2, `PAINTING ${city.name}…`, { font: 'spray', size: 30, fill: [PAL.yellow, PAL.orange], block: PAL.magenta, angle: -3, outlineWidth: 6 }).setOrigin(0.5).setDepth(201);
    line.setScale(Math.min(1, (AW - 24) / line.textWidth));
    // two empty frames first, so the line is on screen before the first step holds the frame
    this.painting = [() => {}, () => {}, ...textureSteps(this, city).map(s => s[1])]; this.painted = then;
  }

  update(t: number): void {
    if (this.painting) {
      const step = this.painting.shift();
      if (step) step();
      else { const then = this.painted; this.painting = null; this.painted = null; this.input.enabled = true; if (this.input.keyboard) this.input.keyboard.enabled = true; then?.(); return; }
    }
    if (this.frames === 0) bootMark('menu');
    this.bg.scroll(t * 0.03);
    this.bg.flush();
    if (++this.frames === 2) firstDraw(uiPerf);
    // T-33: the window changed shape, or a layout knob was moved in the tuning panel: build the menu again for it (not under an open sheet)
    if (this.frames % 30 === 0 && viewStale() && !document.querySelector('.panel, #tune')) this.scene.restart();
  }
}
