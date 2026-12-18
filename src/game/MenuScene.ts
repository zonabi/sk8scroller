import Phaser from 'phaser';
import { COURSES } from '../core/level';
import { MAX_LEVEL, levelForXp, unlocksAt, xpForLevel } from '../core/progression';
import { SKATERS } from '../core/skaters';
import { STAGES, stageById } from '../core/stage';
import { TRICK_LIST, levelOf } from '../core/tricks';
import { cityArt } from './art/cities';
import { logoSize } from './art/logo';
import { sfx } from './audio';
import { World, setupCamera } from './backdrop';
import { crown, star, wrap2 } from './card';
import { showFullscreenButton } from './fullscreen';
import { howToIsDue, openHowTo } from './howto';
import { bootMark, firstDraw, loading } from './loading';
import { PLACES, mapSpot, paintWorld, tape } from './map';
import { openSettings } from './pause';
import { allPicks, citiesWithStages, type Pick } from './stages';
import { crewBest, loadSave, peekProgress, starCount, starsGot, writeSave, type Save } from './storage';
import { LOGO_KEY, SPRITE, logoTex, skaterTex } from './textures';
import { Graf, graf, uiPerf, type GrafStyle } from './ui';
import { AH, AW, IS_PHONE, PAL, V, viewStale } from './view';

/**
 * The menu is two screens made of the same pieces (0.29.0, his notes of 2026-12-15):
 *  - `crew`: the four name tags in a row, SKATE! and HOW TO PLAY. Nothing else.
 * Both have the same top bar (UI-09, RETRO SK8): the logo top left, the crew's best score beside it, settings and the intro
 * top right. Nothing in the bar moves between the two screens.
 *  - `skater`: the picked skater's tag slides aside (left when the screen is wide, top left when it is tall), the other three
 *    tuck behind it fanned out so they can still be tapped, and the room that opens up shows what this skater has earned
 *    and the map: a city, then one of its stages; the endless and test courses are the map's SKATE LAB.
 * Level, best score and stars belong to the skater (storage.ts), so everything on the second screen is redrawn when the
 * skater changes. Where the menu was left is remembered for the session: after a run you are back on your skater's screen.
 */
type Mode = 'crew' | 'skater';
let lastMode: Mode = 'crew';
/** The place on the map that holds the endless and test courses. */
const LAB = 'lab';
const commas = (n: number): string => Math.round(n).toLocaleString('en-US');
const TILT = [-4, 3, -2, 4];
/** A name tag's width, art units at scale 1. */
const CW_ = 122;

/** Lettering and shapes that are thrown away and made again together (the skater's sheet, the stage tickets). */
class Bundle {
  readonly c: Phaser.GameObjects.Container;
  private grafs: Graf[] = [];
  constructor(
    private scene: Phaser.Scene,
    depth: number,
  ) {
    this.c = scene.add.container(0, 0).setDepth(depth);
  }
  text(x: number, y: number, t: string, s: GrafStyle, into: Phaser.GameObjects.Container = this.c): Graf {
    const g = graf(this.scene, x, y, t, s);
    this.grafs.push(g);
    into.add(g.parts);
    return g;
  }
  clear(): void {
    for (const g of this.grafs) g.destroy();
    this.grafs.length = 0;
    this.c.removeAll(true);
  }
}

export class MenuScene extends Phaser.Scene {
  private save!: Save;
  private bg!: World;
  private frames = 0;
  /** SKATE! breathes: `pulse` runs 0 → 1 → 0, on top of the size (`k`) it has on the screen that is showing. */
  private beat = { pulse: 0, k: 1 };
  private play: Graf | null = null;
  constructor() {
    super('menu');
  }
  /** For tools: open a skater's screen (the saved skater's by default) without the slide. Set in `create`. */
  showSkater: (id?: string) => void = () => {};
  /** For tools: which screen is up, and where the things to tap are, in art units (`card:<id>`, `pin:<place>`, `chip:<n>`, `back`, `skate`, `how`). */
  screen: Mode = 'crew';
  readonly spots: Record<string, [number, number]> = {};

  create(): void {
    setupCamera(this);
    showFullscreenButton(true);
    // if the player starts before the menu's second frame, the loading screen must still go away
    this.events.once('shutdown', () => {
      showFullscreenButton(false);
      loading.done();
    });
    this.save = loadSave();
    this.frames = 0;
    this.bg = new World(this);
    bootMark('world');
    this.add.rectangle(0, 0, AW, AH, PAL.ink, 0.45).setOrigin(0);

    // ---------- where everything goes, on each of the two screens ----------
    // T-34: upright, the pieces are stacked down the screen. T-38: a phone gets bigger tags and lettering.
    const tall = V.portrait,
      big = IS_PHONE,
      wide = big && !tall,
      cx = AW / 2,
      top = V.safeT,
      L = V.safeL,
      R = V.safeR,
      room = AH - V.safeT - V.safeB;
    const fs = (n: number): number => (big ? Math.round(n * 1.25) : n);
    // UI-08 (his note, 2026-12-15): the small lettering — links, labels, figures' captions — was too small on a phone either way up
    const fl = (n: number): number => (big ? Math.round(n * 1.6) : n);
    const sp = tall && !big ? room - 660 : 0;
    // the size of a tag on the crew screen. All four are the same size (his note, 2026-12-16: "no need for one card to be bigger
    // anymore"), with room between them and to the screen's edges: upright the pair is fitted to the width as well as the height
    const cardK = !big
      ? tall
        ? 0.9
        : 0.94
      : tall
        ? Math.max(0.9, Math.min(1.36, (room - 350) / 264, (AW - 2 * 24 - 18) / (2 * CW_)))
        : 1.18;
    const EDGE = tall ? 16 : 20; // the skater's screen: clear of the screen's edge by this much (plus the notch)
    const CW = CW_,
      CH = 132;
    // UI-09: the logo, top left on both screens. One logo pixel is one art unit (Z canvas pixels: a whole number), and each
    // layout has the size drawn for it: 72 upright, 56 on a phone held sideways, 64 on a desktop or a tablet sideways.
    const logoN = tall ? 72 : wide ? 56 : 64,
      [logoW, logoH] = logoSize(logoN),
      logoX = L + (tall ? 13 : wide ? 11 : 12),
      logoY = top + (tall ? 12 : wide ? 7 : 9),
      barX = logoX + logoW + (tall ? 9 : wide ? 8 : 15); // where the best score starts, beside the logo

    // the crew screen
    const rowsTop = top + 186,
      rowH = CH * cardK + 18,
      under = rowsTop + 2 * rowH,
      slack = tall && big ? Math.max(0, room - (under - top) - 110) : 0;
    const crew = {
      card: (i: number): [number, number] =>
        tall
          ? big
            ? [cx + (i % 2 ? 1 : -1) * (61 * cardK + 9), rowsTop + 66 * cardK + Math.floor(i / 2) * rowH]
            : [cx + (i % 2 ? 90 : -90), top + 248 + sp * 0.2 + Math.floor(i / 2) * (CH + sp * 0.1)]
          : wide
            ? [cx + (i - 1.5) * (CW * cardK + 30), 182]
            : [cx + (i - 1.5) * 150, 190],
      // sideways, HOW TO PLAY is to the left of SKATE! (his note) and the pair is centred; upright it is under it
      skate: (tall ? [cx, big ? under + 34 + slack * 0.4 : top + 486 + sp * 0.5, 1] : [cx + (wide ? 84 : 70), wide ? 308 : 300, 1]) as [
        number,
        number,
        number,
      ],
      how: (tall ? [cx, big ? under + 92 + slack * 0.75 : top + 552 + sp * 0.68] : [cx - (wide ? 146 : 120), wide ? 310 : 302]) as [
        number,
        number,
      ],
    };

    // the skater's screen
    const pk = tall ? (big ? 1 : 1.05) : big ? 1.16 : 1.12, // the picked tag
      fk = pk * 0.93, // the three behind it
      fanX = [26, 49, 70].map(v => v * pk),
      fanY = [3, 9, 17].map(v => v * pk),
      fanA = [6, 12, 18];
    // the picked tag sits under the logo
    const pTop = logoY + logoH + (tall ? 8 : 7),
      pX = EDGE - 2 + L + 61 * pk,
      pY = pTop + 66 * pk,
      fanRight = pX + fanX[2] + 82 * fk; // right edge of the last tag in the fan, turned
    const sheet = tall
      ? { x: fanRight + 10, y: pTop, w: AW - EDGE - R - (fanRight + 10), h: AW - EDGE - R - (fanRight + 10) < 190 ? CH * pk + 14 : 98 }
      : {
          x: EDGE - 2 + L,
          y: pY + 66 * pk + 12,
          w: fanRight - (EDGE - 2) - L,
          h: Math.min(big ? 112 : 94, AH - (wide ? 10 : 12) - V.safeB - (pY + 66 * pk + 12)),
        };
    const mapX = tall ? EDGE + L : fanRight + 22,
      mapW = AW - EDGE - R - mapX,
      chipH = big ? 58 : 46,
      labelH = (big ? 20 : 14) + 4;
    let mapY: number, mapH: number, skateY: number, howY: number;
    if (tall) {
      // whatever height is left over is shared out between the pieces, so a tall phone is not top-heavy
      const y0 = pTop + CH * pk + 26,
        fixed = labelH + chipH + 10 + 56 + 44,
        want = Math.min(mapW * 0.5, 210),
        spare = Math.max(0, AH - V.safeB - 8 - y0 - fixed - want);
      mapH = Math.max(110, Math.min(want, AH - V.safeB - 8 - y0 - fixed));
      mapY = y0 + spare * 0.15;
      skateY = mapY + mapH + labelH + chipH + 10 + 34 + spare * 0.4;
      howY = skateY + 50 + spare * 0.2;
    } else {
      mapY = top + (wide ? 54 : 34);
      skateY = AH - 38 - V.safeB * 0.5;
      howY = skateY + 2;
      mapH = skateY - 36 - chipH - labelH - 8 - mapY;
    }
    const chipY = mapY + mapH + labelH + 6;
    const skaterScreen = {
      skate: (tall ? [cx, skateY, 0.9] : [mapX + mapW / 2 + 80, skateY, 0.82]) as [number, number, number],
      how: (tall ? [cx, howY] : [mapX + mapW / 2 - 104, howY]) as [number, number],
    };

    // ---------- the pieces ----------
    // UI-13: the smooth logo, at the size and place the pixel one had (which it falls back to if the page's picture is missing)
    if (this.textures.exists(LOGO_KEY)) this.add.image(logoX, logoY, LOGO_KEY).setOrigin(0).setDisplaySize(logoW, logoH).setDepth(100);
    else this.add.image(logoX, logoY, logoTex(this, logoN)).setOrigin(0).setDepth(100);

    // the top bar: the crew's best score and whose it is beside the logo, settings and the intro at the right
    const sheetOpen = (open: (done: () => void) => void) => {
      sfx.play('tap');
      this.input.enabled = false;
      if (this.input.keyboard) this.input.keyboard.enabled = false;
      open(() => {
        this.input.enabled = true;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
      });
    };
    // upright there is no room for the two side by side: settings sits above the intro
    const introG = graf(this, AW - 10 - R, top + (tall ? 9 + fl(11) + (big ? 10 : 8) : 8), 'intro', { size: fl(11), fill: PAL.pink })
      .setOrigin(1, 0)
      .button(() => {
        // watch the opening again
        sfx.play('tap');
        this.scene.start('intro');
      });
    const setG = graf(this, AW - 10 - R - (tall ? 0 : introG.textWidth + (big ? 14 : 9)), top + (tall ? 9 : 8), 'settings', {
      size: fl(11),
      fill: PAL.cyan,
    }).setOrigin(1, 0);
    this.spots.settings = [setG.x - 8, setG.y + 5];
    setG.button(() =>
      sheetOpen(done =>
        openSettings(reset => {
          done();
          this.save = loadSave();
          // progress wiped, or a layout knob moved in the tuning panel under it: build the menu again
          if (reset || viewStale()) this.scene.restart();
        }),
      ),
    );
    const top1 = crewBest(this.save);
    graf(this, barX, logoY - 1, `BEST ${commas(top1.best)}`, {
      font: 'spray',
      size: big ? 20 : 15,
      fill: [PAL.yellow, PAL.orange],
    });
    const heldY = logoY + (big ? 26 : 20);
    const held = top1.id
      ? graf(this, barX + 1, heldY, `held by ${SKATERS.find(s => s.id === top1.id)?.name ?? ''}`, { size: fl(9), fill: PAL.white })
      : null;

    // skaters as name-tag stickers. Each carries its own best score; the crew's best wears the number one
    const cards: Phaser.GameObjects.Container[] = [];
    const sprites: Phaser.GameObjects.Image[] = [];
    SKATERS.forEach((sk, i) => {
      const c = this.add.container(...crew.card(i)),
        w = CW,
        h = CH,
        mine = peekProgress(this.save, sk.id);
      const g = this.add.graphics();
      g.fillStyle(PAL.ink, 0.5).fillRoundedRect(-w / 2 + 3, -h / 2 + 4, w, h, 7);
      g.fillStyle(PAL.paper, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 7);
      // UI-08 (his note): no HELLO / my name is — the bar carries the skater's name and style. UI-09: in the skater's own colour, not red
      const HEAD = 44,
        FOOT = big ? 19 : 16;
      g.fillStyle(sk.colors.tag, 1).fillRoundedRect(-w / 2, -h / 2, w, HEAD, { tl: 7, tr: 7, bl: 0, br: 0 });
      g.fillStyle(sk.colors.tagLine, 1).fillRect(-w / 2 + 1, -h / 2 + HEAD - 2, w - 2, 2);
      g.fillStyle(sk.colors.tag, 1).fillRoundedRect(-w / 2, h / 2 - FOOT, w, FOOT, { tl: 0, tr: 0, bl: 7, br: 7 });
      g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 7);
      const name = graf(this, -w / 2 + 8, -h / 2 + 1, sk.name, { font: 'marker', size: 22, fill: PAL.white, outlineWidth: 0, angle: -3 });
      name.setScale(Math.min(1, 84 / name.textWidth));
      const blurb = graf(this, -w / 2 + 8, -h / 2 + 28, sk.blurb, { size: big ? 10 : 9, fill: 0xfff1a8, outlineWidth: 0 });
      blurb.setScale(Math.min(1, (w - 16) / blurb.textWidth));
      const spr = this.add
        .image(33, h / 2 - FOOT - 4, skaterTex(this, sk.id, 'roll0'))
        .setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1) / SPRITE.frame);
      sprites.push(spr);
      const best = graf(this, 0, h / 2 - FOOT / 2, mine.best ? `best ${commas(mine.best)}` : 'no score yet', {
        size: big ? 13 : 10,
        fill: PAL.white,
        outlineWidth: 0,
        ephemeral: true,
      }).setOrigin(0.5);
      best.setScale(Math.min(1, (w - 12) / best.textWidth));
      c.add([g, ...name.parts, ...blurb.parts, spr, ...best.parts]);
      (
        [
          ['spd', sk.speed, PAL.pink],
          ['air', sk.air, 0x0090c8],
          ['bal', sk.balance, 0x18a860],
        ] as const
      ).forEach(([lab, v, col], j) => {
        const y = -h / 2 + HEAD + (big ? 15 : 16) + j * (big ? 17 : 16),
          bx = -w / 2 + (big ? 36 : 30),
          bh = big ? 6 : 5;
        c.add(graf(this, -w / 2 + 8, y - (big ? 9 : 7), lab, { size: big ? 12 : 9, fill: PAL.ink, outlineWidth: 0 }).parts);
        const bar = this.add.graphics();
        bar.fillStyle(0xcfc6b0, 1).fillRoundedRect(bx, y, 40, bh, 2);
        bar.fillStyle(col, 1).fillRoundedRect(bx, y, Math.max(6, (v - 0.72) * 66), bh, 2);
        c.add(bar);
      });
      if (top1.id === sk.id) {
        // the number one, on a star stuck over the tag's corner
        const medal = this.add.graphics();
        medal.fillStyle(PAL.ink, 0.4).fillCircle(w / 2 - 9, -h / 2 + 6, 15);
        star(medal, w / 2 - 10, -h / 2 + 4, 16, true);
        const one = graf(this, w / 2 - 10, -h / 2 + 5, '#1', {
          font: 'marker',
          size: 10,
          fill: PAL.ink,
          outlineWidth: 0,
          angle: 10,
        }).setOrigin(0.5);
        c.add([medal, ...one.parts]);
      }
      c.setSize(w, h)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => pick(sk.id));
      c.setAngle(TILT[i]);
      cards.push(c);
    });
    // the picked skater rolls on the spot on their own screen
    const ROLL = ['roll0', 'roll1', 'roll2', 'roll3'] as const;
    let rollAt = 0;
    this.time.addEvent({
      delay: 130,
      loop: true,
      callback: () => {
        const i = SKATERS.findIndex(s => s.id === this.save.skaterId);
        rollAt = (rollAt + 1) % 4;
        for (let k = 0; k < sprites.length; k++)
          sprites[k].setTexture(skaterTex(this, SKATERS[k].id, mode === 'skater' && k === i ? ROLL[rollAt] : 'roll0'));
      },
    });

    const play = graf(this, crew.skate[0], crew.skate[1], 'SKATE!', {
      font: 'spray',
      size: 40,
      fill: [PAL.green, PAL.cyan],
      block: PAL.plum,
      angle: -2,
    }).setOrigin(0.5);
    const beat = (this.beat = { pulse: 0, k: 1 });
    this.play = play;
    this.tweens.add({ targets: beat, pulse: 1, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });

    // how to play, on a strip of tape
    const howC = this.add.container(crew.how[0], crew.how[1]).setDepth(100).setAngle(-1.5);
    const tip = graf(this, 0, 0, 'HOW TO PLAY', { font: 'marker', size: big ? 19 : 15, fill: PAL.ink, outlineWidth: 0 }).setOrigin(0.5);
    const tapeG = this.add.graphics();
    const th = big ? 32 : 26,
      tw = tip.textWidth;
    tapeG.fillStyle(PAL.ink, 0.35).fillRect(-tw / 2 - 7, -th / 2 + 2, tw + 18, th);
    tapeG.fillStyle(0xf6e7a1, 0.95).fillRect(-tw / 2 - 9, -th / 2, tw + 18, th);
    howC.add([tapeG, ...tip.parts]);
    howC
      .setSize(tw + 28, 38)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => how(false));

    // back to the row of four, from a skater's screen
    // under "held by"; on a phone held sideways there is no room under it (the number one's star reaches up there), so beside it
    const back = graf(
      this,
      barX + 1 + (wide && held ? held.textWidth + 10 : 0),
      wide ? heldY - 2 : heldY + fl(9) + (big ? 12 : 11),
      '< crew',
      { size: fl(11), fill: PAL.white },
    ).button(() => setMode('crew', true));

    // ---------- the skater's sheet: what this skater has earned ----------
    const stats = new Bundle(this, 70);
    const allStages = (): string[] => STAGES.map(s => s.id);
    const drawSheet = (): void => {
      stats.clear();
      const sk = SKATERS.find(s => s.id === this.save.skaterId) ?? SKATERS[0],
        mine = peekProgress(this.save, sk.id),
        lvl = levelForXp(mine.xp),
        { w, h } = sheet;
      const g = this.add.graphics();
      stats.c.add(g);
      g.fillStyle(PAL.ink, 0.45).fillRoundedRect(3, 4, w, h, 6);
      g.fillStyle(PAL.paper, 1).fillRoundedRect(0, 0, w, h, 6);
      g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(0, 0, w, h, 6);
      tape(g, w * 0.5, 0, 46, -3);
      const ink = { fill: PAL.ink, outlineWidth: 0 } as const,
        soft = { fill: 0x54406a, outlineWidth: 0 } as const,
        pad = 9;
      // level, and how far along to the next one
      const lv = stats.text(pad, 8, `LVL ${lvl}`, { font: 'spray', size: 19, fill: PAL.magenta, outlineWidth: 0 });
      const full = lvl >= MAX_LEVEL,
        from = xpForLevel(lvl),
        to = full ? from : xpForLevel(lvl + 1),
        part = full ? 1 : (mine.xp - from) / (to - from);
      const bx = pad + lv.textWidth + 6,
        bw = w - pad - bx,
        by = 15;
      g.fillStyle(0xcfc6b0, 1).fillRoundedRect(bx, by, bw, 7, 3);
      g.fillStyle(0x18a860, 1).fillRoundedRect(bx, by, Math.max(7, bw * part), 7, 3);
      g.lineStyle(1, PAL.ink, 1).strokeRoundedRect(bx, by, bw, 7, 3);
      stats
        .text(w - pad, by + 9, full ? 'top level' : `${commas(to - mine.xp)} xp to level ${lvl + 1}`, {
          size: fl(8),
          ...soft,
          ephemeral: true,
        })
        .setOrigin(1, 0);
      // three figures: tricks unlocked, best score, stars
      const have = TRICK_LIST.filter(t => levelOf(t) <= lvl).length,
        ids = allStages();
      const cells: [string, string][] = [
        ['tricks', `${have}/${TRICK_LIST.length}`],
        ['best', mine.best ? commas(mine.best) : '-'],
        ['stars', `${starCount(mine, ids)}/${ids.length * 3}`],
      ];
      const stacked = w < 190,
        cy0 = stacked ? (big ? 46 : 44) : big ? 44 : 40,
        row = fs(13) + (big ? 6 : 4),
        vs = big ? 20 : 14, // a figure
        ls = fl(8); // its caption
      cells.forEach(([lab, val], i) => {
        if (stacked) {
          const y = cy0 + i * row;
          stats.text(pad, y, lab, { size: fl(8), ...soft });
          const v = stats.text(w - pad, y - 3, val, { size: big ? 17 : 12, ...ink, ephemeral: true }).setOrigin(1, 0);
          v.setScale(Math.min(1, (w - pad * 2 - 52) / v.textWidth));
        } else {
          const cw = (w - pad * 2) / 3,
            x = pad + cw * i + cw / 2;
          const v = stats.text(x, cy0, val, { size: vs, ...ink, ephemeral: true }).setOrigin(0.5, 0);
          v.setScale(Math.min(1, (cw - 4) / v.textWidth));
          stats.text(x, cy0 + vs + 3, lab, { size: ls, ...soft }).setOrigin(0.5, 0);
          if (i) g.lineStyle(1, 0xcfc6b0, 1).lineBetween(pad + cw * i, cy0 + 2, pad + cw * i, cy0 + vs + ls + 5);
        }
      });
      // what the next level brings
      let next = '';
      for (let l = lvl + 1; l <= MAX_LEVEL && !next; l++) {
        const names = unlocksAt(l).map(t => t.name);
        if (names.length) next = `level ${l} unlocks ${names.join(' + ')}`;
      }
      const ny = stacked ? cy0 + 3 * row + 2 : cy0 + vs + ls + 9;
      if (ny + fl(8) + 2 <= h) {
        const n = stats.text(pad, ny, stacked ? wrap2(next || 'every trick unlocked', 22) : next || 'every trick unlocked', {
          size: big ? 11 : 8,
          ...soft,
        });
        n.setScale(Math.min(1, (w - pad * 2) / n.textWidth));
      }
    };

    // ---------- the map: a city, then a stage ----------
    const cities = citiesWithStages();
    let place: string = this.save.course === 'stage' ? stageById(this.save.stage).city : LAB;
    const mapC = this.add.container(mapX, mapY).setDepth(70);
    const mapG = this.add.graphics();
    paintWorld(mapG, mapW, mapH);
    tape(mapG, 22, 3, 40, -24);
    tape(mapG, mapW - 22, 3, 40, 24);
    mapC.add(mapG);
    // the tour's route: a dotted line through the cities in order, the ones still to come included
    const spots = PLACES.map(p => mapSpot(p.lon, p.lat, mapW, mapH));
    mapG.fillStyle(PAL.ink, 0.55);
    for (let i = 1; i < spots.length; i++) {
      const [ax, ay] = spots[i - 1],
        [bx, by] = spots[i],
        n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 6));
      for (let k = 1; k < n; k++)
        mapG.fillCircle(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n - Math.sin((k / n) * Math.PI) * 5, 0.9);
    }
    const pins = new Bundle(this, 71);
    mapC.add(pins.c);
    const labSpot: [number, number] = [mapW * 0.1 + 8, mapH * 0.84];
    const drawPins = (): void => {
      pins.clear();
      const g = this.add.graphics();
      pins.c.add(g);
      // a name on a label beside its pin (or over it), and one generous target over the two
      const tag = (x: number, y: number, side: 'l' | 'r' | 'u', text: string, on: boolean, tap: () => void): void => {
        const t = pins.text(0, 0, text, { size: fl(9), fill: PAL.ink, outlineWidth: 0 }).setOrigin(0, 0.5),
          tw = t.textWidth,
          th = fl(9) + 7,
          x0 = Math.max(3, Math.min(mapW - tw - 11, side === 'l' ? x - 13 - tw - 8 : side === 'r' ? x + 13 : x - 8)),
          ty = side === 'u' ? y - 13 - th / 2 : y;
        g.fillStyle(PAL.ink, 0.4).fillRoundedRect(x0 + 2, ty - th / 2 + 2, tw + 8, th, 3);
        g.fillStyle(on ? PAL.green : PAL.white, 1).fillRoundedRect(x0, ty - th / 2, tw + 8, th, 3);
        g.lineStyle(1.25, PAL.ink, 1).strokeRoundedRect(x0, ty - th / 2, tw + 8, th, 3);
        t.x = x0 + 4;
        t.y = ty;
        const zx = Math.min(x - 14, x0 - 2),
          zw = Math.max(x + 14, x0 + tw + 10) - zx,
          zy = Math.min(y - 15, ty - th / 2 - 4),
          zh = Math.max(y + 15, ty + th / 2 + 4) - zy;
        pins.c.add(
          this.add
            .zone(zx + zw / 2, zy + zh / 2, zw, zh)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', tap),
        );
      };
      PLACES.forEach((p, i) => {
        const [x, y] = spots[i],
          city = cities.find(c => c.id === p.id);
        if (!city) {
          // planned, not built: a small open dot and its name
          g.fillStyle(PAL.paper, 1).fillCircle(x, y, 3.5);
          g.lineStyle(1.25, PAL.ink, 1).strokeCircle(x, y, 3.5);
          // kept inside the map: a name that would run off its edge is pushed back in
          const soon = pins
              .text(0, y + (p.drop ?? 0) * mapH, `${p.name} soon`, { size: big ? 11 : 7, fill: 0x3a3a52, outlineWidth: 0 })
              .setOrigin(0, 0.5),
            sw = soon.textWidth;
          soon.x = Math.max(3, Math.min(mapW - sw - 3, p.side === 'l' ? x - 7 - sw : x + 7));
          return;
        }
        const on = place === city.id,
          art = cityArt(city.id);
        if (on) g.fillStyle(PAL.green, 1).fillCircle(x, y, 12.5);
        g.fillStyle(PAL.ink, 1).fillCircle(x, y, on ? 10 : 9);
        g.fillStyle(art.card.sky[2], 1).fillCircle(x, y, on ? 8 : 7);
        g.fillStyle(PAL.white, 1).fillCircle(x - 2, y - 2, 2.2);
        tag(x, y, p.side, art.name, on, () => setPlace(city.id));
        this.spots[`pin:${city.id}`] = [mapX + x, mapY + y];
      });
      // the lab: the endless streets and the test courses, off the map's corner under a cone
      const [lx, ly] = labSpot,
        on = place === LAB;
      if (on) g.fillStyle(PAL.green, 1).fillCircle(lx, ly, 12.5);
      g.fillStyle(PAL.ink, 1).fillTriangle(lx - 8, ly + 8, lx + 8, ly + 8, lx, ly - 10);
      g.fillStyle(PAL.orange, 1).fillTriangle(lx - 5.5, ly + 6.5, lx + 5.5, ly + 6.5, lx, ly - 6.5);
      g.fillStyle(PAL.white, 1).fillRect(lx - 3, ly - 1, 6, 2.5);
      tag(lx, ly, 'r', 'SKATE LAB', on, () => setPlace(LAB));
      this.spots[`pin:${LAB}`] = [mapX + lx, mapY + ly];
    };

    // the stages of the picked city (or the lab's courses) as tickets under the map
    const chips = new Bundle(this, 70);
    const drawChips = (pop: number | false = false): void => {
      chips.clear();
      const mine = peekProgress(this.save),
        city = cities.find(c => c.id === place);
      const art = city ? cityArt(city.id) : null;
      const head = chips.text(mapX + 2, mapY + mapH + 4, art ? art.name : 'SKATE LAB', {
        font: 'spray',
        size: big ? 18 : 13,
        fill: art ? [art.card.title[0], art.card.title[1]] : [PAL.yellow, PAL.orange],
      });
      let hx = mapX + 8 + head.textWidth;
      if (city) {
        // this skater's stars in this city
        const ids = city.stages.map(s => s.id),
          hg = this.add.graphics(),
          n = chips.text(hx + 12, mapY + mapH + 5, `${starCount(mine, ids)}/${ids.length * 3}`, {
            size: fl(10),
            fill: PAL.yellow,
            ephemeral: true,
          });
        chips.c.add(hg);
        star(hg, hx + 5, mapY + mapH + 5 + fl(10) * 0.72, big ? 7 : 5.5, true);
        hx += 20 + n.textWidth;
      }
      const hint = chips.text(hx + (big ? 4 : 0), mapY + mapH + (big ? 6 : 7), city ? 'pick a stage' : 'endless streets and test courses', {
        size: fl(8),
        fill: PAL.white,
      });
      hint.setScale(Math.min(1, (mapX + mapW - hint.x) / hint.textWidth));
      const items: { pick: Pick; on: boolean }[] = city
        ? city.stages.map(s => ({
            pick: { course: 'stage' as const, stage: s.id },
            on: this.save.course === 'stage' && stageById(this.save.stage).id === s.id,
          }))
        : COURSES.filter(c => c.id !== 'stage').map(c => ({
            pick: { course: c.id as Save['course'], stage: this.save.stage },
            on: this.save.course === c.id,
          }));
      const gap = 6,
        cw = (mapW - gap * (items.length - 1)) / items.length;
      items.forEach((it, i) => {
        const c = this.add.container(mapX + i * (cw + gap) + cw / 2, chipY + chipH / 2).setAngle(i % 2 ? 0.8 : -0.8);
        this.spots[`chip:${i + 1}`] = [c.x, c.y];
        chips.c.add(c);
        const g = this.add.graphics();
        c.add(g);
        g.fillStyle(PAL.ink, 0.45).fillRoundedRect(-cw / 2 + 2.5, -chipH / 2 + 3.5, cw, chipH, 5);
        g.fillStyle(it.on ? PAL.green : PAL.paper, 1).fillRoundedRect(-cw / 2, -chipH / 2, cw, chipH, 5);
        g.lineStyle(it.on ? 2.5 : 1.5, it.on ? PAL.white : PAL.ink, 1).strokeRoundedRect(-cw / 2, -chipH / 2, cw, chipH, 5);
        if (it.on) g.lineStyle(1, PAL.ink, 1).strokeRoundedRect(-cw / 2 - 1.5, -chipH / 2 - 1.5, cw + 3, chipH + 3, 6);
        if (it.pick.course === 'stage') {
          const st = stageById(it.pick.stage),
            got = mine.stages[st.id],
            lit = starsGot(got);
          const n = chips
            .text(-cw / 2 + 8, 0, `${i + 1}`, { font: 'spray', size: fs(24), fill: PAL.magenta, outlineWidth: 0 }, c)
            .setOrigin(0, 0.5);
          const sx = -cw / 2 + 12 + n.textWidth,
            sr = Math.min(big ? 9 : 8, (cw - (sx + cw / 2) - 8) / 6.6);
          for (let k = 0; k < 3; k++) star(g, sx + sr + k * sr * 2.2, -chipH / 2 + 9 + sr, sr, lit[k], 0xcfc6b0);
          if (got?.crown) crown(g, cw / 2 - 2, -chipH / 2 + 1, big ? 15 : 13, true); // T-27f: skated flawless — a crown on the ticket's corner
          const b = chips
            .text(
              sx,
              chipH / 2 - 7,
              got?.best ? `best ${commas(got.best)}` : 'not skated yet',
              {
                size: fl(8),
                fill: it.on ? PAL.ink : 0x54406a,
                outlineWidth: 0,
                ephemeral: true,
              },
              c,
            )
            .setOrigin(0, 1);
          b.setScale(Math.min(1, (cw / 2 - sx - 4) / b.textWidth));
        } else {
          const d = COURSES.find(x => x.id === it.pick.course)!;
          const n = chips.text(0, -chipH / 2 + 6, d.name, { size: fs(12), fill: PAL.ink, outlineWidth: 0 }, c).setOrigin(0.5, 0);
          n.setScale(Math.min(1, (cw - 8) / n.textWidth));
          const b = chips
            .text(
              0,
              chipH / 2 - 5,
              wrap2(d.blurb.replace('test course · ', 'test: '), 15),
              {
                size: big ? 10 : 7,
                fill: it.on ? PAL.ink : 0x54406a,
                outlineWidth: 0,
                align: 'center',
              },
              c,
            )
            .setOrigin(0.5, 1);
          b.setScale(Math.min(1, (cw - 8) / b.textWidth));
        }
        c.setSize(cw, chipH)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => choose(it.pick, true));
        if (pop !== false) {
          c.setScale(0.6).setAlpha(0);
          this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 170, delay: pop + 40 * i, ease: 'Back.easeOut' });
        }
      });
    };
    const setPlace = (id: string): void => {
      if (id === place) return;
      place = id;
      sfx.play('tap');
      drawPins();
      drawChips(0);
    };
    const choose = (p: Pick, sound = false): void => {
      this.save.course = p.course;
      if (p.course === 'stage') this.save.stage = p.stage;
      writeSave(this.save);
      place = p.course === 'stage' ? stageById(p.stage).city : LAB;
      if (sound) sfx.play('tap');
      drawPins();
      drawChips();
    };

    // ---------- the two screens, and the move between them ----------
    let mode: Mode = (this.screen = lastMode);
    this.spots.back = [back.x + 16, back.y + 8];
    const second = [stats.c, mapC, chips.c]; // what only the skater's screen shows
    const place2 = (o: { x: number; y: number }, x: number, y: number, anim: boolean, more: object = {}, delay = 0): void => {
      this.tweens.killTweensOf(o);
      if (anim) this.tweens.add({ targets: o, x, y, ...more, duration: 360, delay, ease: 'Cubic.easeOut' });
      else Object.assign(o, { x, y, ...more });
    };
    /** The tags: a row with the picked one lifted, or the picked one aside with the others fanned out behind it. */
    const placeCards = (anim: boolean): void => {
      const at = SKATERS.findIndex(k => k.id === this.save.skaterId);
      let behind = 0;
      cards.forEach((c, i) => {
        const on = i === at;
        if (mode === 'crew') {
          const [x, y] = crew.card(i);
          this.spots[`card:${SKATERS[i].id}`] = [x, y];
          place2(c, x, y - (on ? 8 : 0), anim, { scale: cardK, angle: on ? 0 : TILT[i] }, anim ? 30 * i : 0);
          c.setDepth(on ? 60 : 50);
        } else if (on) {
          place2(c, pX, pY, anim, { scale: pk, angle: -2 });
          c.setDepth(60);
          this.spots[`card:${SKATERS[i].id}`] = [pX, pY];
        } else {
          const k = behind++;
          place2(c, pX + fanX[k], pY + fanY[k], anim, { scale: fk, angle: fanA[k] }, anim ? 60 + 50 * k : 0);
          c.setDepth(55 - k);
          // the strip of it that shows past the tag in front
          const a = (fanA[k] * Math.PI) / 180;
          this.spots[`card:${SKATERS[i].id}`] = [pX + fanX[k] + Math.cos(a) * 54 * fk, pY + fanY[k] + Math.sin(a) * 54 * fk];
        }
      });
    };
    const arrange = (anim: boolean): void => {
      const s = mode === 'skater',
        to = s ? skaterScreen : crew;
      placeCards(anim);
      place2(play, to.skate[0], to.skate[1], anim);
      this.spots.skate = [to.skate[0], to.skate[1]];
      this.spots.how = [to.how[0], to.how[1]];
      this.tweens.killTweensOf(beat);
      this.tweens.add({ targets: beat, pulse: 1, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });
      if (anim) this.tweens.add({ targets: beat, k: to.skate[2], duration: 300 });
      else beat.k = to.skate[2];
      place2(howC, to.how[0], to.how[1], anim);
      // the sheet comes in from the side the tag went to, the map from the other, the tickets once the map is there
      this.tweens.killTweensOf(second);
      this.tweens.killTweensOf(back.img);
      if (s && anim) {
        stats.c.setPosition(sheet.x - (tall ? 0 : 40), sheet.y - (tall ? 16 : 0)).setAlpha(0);
        mapC.setPosition(mapX + 60, mapY).setAlpha(0);
        chips.c.setAlpha(0);
        this.tweens.add({ targets: stats.c, x: sheet.x, y: sheet.y, alpha: 1, duration: 300, delay: 200, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: mapC, x: mapX, alpha: 1, duration: 340, delay: 160, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: chips.c, alpha: 1, duration: 140, delay: 340 });
        this.tweens.add({ targets: back.img, alpha: 1, duration: 200, delay: 260 });
      } else if (s) {
        stats.c.setPosition(sheet.x, sheet.y).setAlpha(1);
        mapC.setPosition(mapX, mapY).setAlpha(1);
        chips.c.setAlpha(1);
        back.alpha = 1;
      } else if (anim) {
        this.tweens.add({ targets: second, alpha: 0, duration: 160 });
        this.tweens.add({ targets: back.img, alpha: 0, duration: 120 });
      } else {
        for (const o of second) o.setAlpha(0);
        back.alpha = 0;
      }
      // the way back cannot be tapped while it is not shown
      back.img.input!.enabled = s;
    };
    const setMode = (m: Mode, anim: boolean): void => {
      if (m === mode && anim) return;
      const was = mode;
      mode = lastMode = this.screen = m;
      if (m === 'skater') {
        drawSheet();
        drawPins();
        drawChips(anim ? 380 : false);
      } else if (was === 'skater' && anim) {
        // what the skater's screen showed is thrown away once it has faded
        this.time.delayedCall(170, () => {
          if (mode === 'crew') for (const b of [stats, pins, chips]) b.clear();
        });
      }
      if (anim) sfx.play('tap');
      arrange(anim);
    };
    /** Tap a tag: on the crew screen it opens that skater's screen; on a skater's screen it swaps to the tapped one. */
    const pick = (id: string): void => {
      const same = id === this.save.skaterId;
      if (!same) {
        this.save.skaterId = id;
        writeSave(this.save);
      }
      if (mode === 'crew') setMode('skater', true);
      else if (!same) {
        sfx.play('tap');
        drawSheet();
        drawPins();
        drawChips();
        placeCards(true);
        stats.c.setScale(0.96);
        this.tweens.add({ targets: stats.c, scale: 1, duration: 160, ease: 'Back.easeOut' });
      }
    };
    /** Arrow keys: the next skater along, on either screen. */
    const step = (d: number): void => {
      const at = SKATERS.findIndex(k => k.id === this.save.skaterId),
        id = SKATERS[(at + d + SKATERS.length) % SKATERS.length].id;
      if (mode === 'skater') pick(id);
      else {
        this.save.skaterId = id;
        writeSave(this.save);
        sfx.play('tap');
        placeCards(true);
      }
    };
    this.showSkater = (id?: string) => {
      if (id) this.save.skaterId = id;
      mode = this.screen = 'crew';
      setMode('skater', false);
    };
    if (mode === 'skater') {
      mode = this.screen = 'crew';
      setMode('skater', false);
    } else arrange(false);

    // ---------- starting a run ----------
    // a stage opens with its title card, which is also where its city is painted the first time (GameScene, game/card.ts)
    const go = (tutorial = false) => {
      sfx.play('go');
      this.scene.start('game', { tutorial, card: !tutorial });
    };
    // the controls card: opened from the menu, and once by itself before the very first run
    const how = (first: boolean) => {
      sfx.play('tap');
      this.input.enabled = false;
      if (this.input.keyboard) this.input.keyboard.enabled = false;
      openHowTo(
        choice => {
          this.input.enabled = true;
          if (this.input.keyboard) this.input.keyboard.enabled = true;
          if (!this.save.seenHow) {
            this.save.seenHow = true;
            writeSave(this.save);
          }
          if (choice === 'tutorial') go(true);
          else if (first) go();
        },
        { first, tutorial: true },
      );
    };
    const start = () => {
      if (howToIsDue(this.save.seenHow)) how(true);
      else go();
    };
    play.button(start);
    // keyboard: SPACE skates, ENTER opens the skater's screen (and skates from it), arrows change skater, C steps through
    // every stage and course, ESC goes back to the crew, H is how to play, M mutes
    const kb = this.input.keyboard;
    kb?.on('keydown-SPACE', () => start());
    kb?.on('keydown-ENTER', () => (mode === 'crew' ? setMode('skater', true) : start()));
    kb?.on('keydown-LEFT', () => step(-1));
    kb?.on('keydown-RIGHT', () => step(1));
    kb?.on('keydown-ESC', () => setMode('crew', true));
    kb?.on('keydown-H', () => how(false));
    kb?.on('keydown-C', () => {
      const all = allPicks(),
        at = all.findIndex(p => p.course === this.save.course && (p.course !== 'stage' || p.stage === stageById(this.save.stage).id));
      if (mode === 'crew') setMode('skater', true);
      choose(all[(at + 1) % all.length], true);
    });
    kb?.on('keydown-M', () => {
      this.save.mute = !this.save.mute;
      writeSave(this.save);
      sfx.setMuted(this.save.mute);
      sfx.play('tap');
    });
  }

  update(t: number): void {
    if (this.frames === 0) bootMark('menu');
    this.bg.scroll(t * 0.03);
    this.bg.flush();
    this.play?.setScale(this.beat.k * (1 + 0.07 * this.beat.pulse));
    if (++this.frames === 2) firstDraw(uiPerf);
    // T-33: the window changed shape, or a layout knob was moved in the tuning panel: build the menu again for it (not under an open sheet)
    if (this.frames % 30 === 0 && viewStale() && !document.querySelector('.panel, #tune')) this.scene.restart();
  }
}
