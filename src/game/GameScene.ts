import Phaser from 'phaser';
import { botInput, climberInput } from '../core/bot';
import { CFG, recordedTuning } from '../core/config';
import { SLOPE_RISE, isGrindable, type Feature } from '../core/level';
import { levelForXp, unlocksAt, xpFromRun } from '../core/progression';
import { Recorder, inputsOf, simFor } from '../core/replay';
import { Sim, comboMult, comboValue, type Input, type SimEvent } from '../core/sim';
import { SKATERS, skaterById, type SkaterDef } from '../core/skaters';
import { STAR_LABELS, stageStars } from '../core/stage';
import { TRICKS, TRICK_LIST } from '../core/tricks';
import { LESSONS, Tutorial, type TutorialEvent } from '../core/tutorial';
import { FAKIE_FRAMES, SPIN_FRAMES, type PoseName } from './art/skater';
import { checkpointFlag, finishGate } from './art/world';
import { sfx } from './audio';
import { CAM_MAX, World, setupCamera } from './backdrop';
import { InputController } from './input';
import { bindPause, openPause, openTutorialDone } from './pause';
import { bindFlag, downloadLastRun, playback, saveRun } from './recording';
import { loadSave, writeSave } from './storage';
import { RISE_PX, SPRITE, WALL_H, wallSlopeKey, artTexture, dropFeatureTexture, featureTexture, terrainTextures, hasFakieVersion, skaterTex, warmSkater, type SkaterFrame } from './textures';
import { lessonHint, lessonText, lessonsToSkip, type ControlKind } from './tutorialText';
import { bootSummary } from './loading';
import { Graf, Num, graf, num, uiPerf, warm, type GrafStyle } from './ui';
import { AH, ART_H, AW, APP_VERSION, GROUND, K, MAX_W, PAL, PLAYER_X, STREET_TOP, V, Z, Z_KEY, ux, uy, viewStale } from './view';

/** T-23: something standing at a fixed place on a stage — a checkpoint flag or the finish gate, with a crew pal cheering beside it. */
interface Marker { wx: number; img: Phaser.GameObjects.Image; ox: number; oy: number; pal: Phaser.GameObjects.Image; palDx: number; palKeys: [string, string]; passedAt: number }
interface FeatSprite { f: Feature; img: Phaser.GameObjects.Image; ox: number; oy: number; seen: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: number; size: number }
const TURN_SECS = 0.22;
/** Tint for a deck with 0, 1 or 2 lower decks in front of it. */
const BACK_TINT = [0xffffff, 0xb6b6d0, 0x8c8cac];
const BODY = 28; // art px from feet to the sprite's rotation centre
const ROLL: PoseName[] = ['roll0', 'roll0', 'roll1', 'roll2', 'roll3', 'roll0', 'roll0', 'roll0'];
/** Call-out styles. Fixed set so every trick name can be drawn before the run starts. */
const CALL: Record<'grind' | 'air' | 'bank' | 'bail', GrafStyle> = {
  grind: { font: 'piece', size: 20, fill: [PAL.cyan, PAL.white], block: PAL.ink, outlineWidth: 4.8 },
  air: { font: 'piece', size: 20, fill: [PAL.green, PAL.yellow], block: PAL.ink, outlineWidth: 4.8 },
  bank: { font: 'piece', size: 26, fill: [PAL.yellow, PAL.orange], block: PAL.ink, outlineWidth: 6, ephemeral: true },
  bail: { font: 'piece', size: 28, fill: [PAL.pink, PAL.magenta], block: PAL.ink, outlineWidth: 6.5 },
};
const BAIL_TEXT = { balance: 'LOST IT!', sketchy: 'SKETCHY!', obstacle: 'SLAM!' } as const;
const HYPE = [PAL.white, PAL.white, PAL.cyan, PAL.green, PAL.yellow, PAL.orange, PAL.pink];

/** Thin presentation layer: feeds input to the Sim, draws its state, reacts to its events. No rules here. */
export class GameScene extends Phaser.Scene {
  private sim!: Sim;
  private skater!: SkaterDef;
  private ctl!: InputController;
  private bot = false;
  private botClimbs = false;
  private acc = 0;
  private bg!: World;
  private fx!: Phaser.GameObjects.Graphics;
  private gfx!: Phaser.GameObjects.Graphics;
  /** T-34: the deck under the game on a phone held upright. */
  private deck!: Phaser.GameObjects.Graphics;
  private player!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Image;
  private feats = new Map<number, FeatSprite>();
  /** The same sprites as a list, so a frame can walk them without making an iterator. */
  private featList: FeatSprite[] = [];
  private frame = 0;
  private frameMs = 16.7;
  private slowMs = 0; private runMs = 0;
  // T-35: frame-time record for the run, kept without allocating: a 1 ms histogram (last bucket = 120 ms and over), the worst frame, and the first hitches
  private frameHist = new Uint32Array(121);
  private worstMs = 0; private perfFrames = 0; private hitches: number[] = []; private cpu0 = 0; private cpuF0 = 0;
  private fpsEl: HTMLElement | null = null;
  private scoreLabel!: Graf;
  private scoreText!: Num;
  private comboNames!: Graf;
  private comboTotal!: Num;
  private lives: Phaser.GameObjects.Image[] = [];
  private sparks: Spark[] = [];
  private airTrickTotal = 0;
  private landT = 0;
  private pushAnim = 0;
  private turnAnim = 0; private turnTo = false;
  private fakieTag!: Graf;
  private lastCombo = 0;
  private finished = false;
  private rec: Recorder | null = null;
  private seed = 0;
  private replayIn: Generator<Input> | null = null;
  private frozen = false;
  private popN = 0;
  private paused = false;
  /** The playable tutorial, when this run is one (started with { tutorial: true }). */
  /** T-24: sprites for sloping and raised street, reused as the ground scrolls by (only on a course with slopes). */
  private slopeImgs: Phaser.GameObjects.Image[] = [];
  private highTiles: Phaser.GameObjects.TileSprite[] = [];
  private wallTiles: Phaser.GameObjects.TileSprite[] = [];
  private wallSlopes: Phaser.GameObjects.Image[] = [];
  /** T-25: how far the camera has climbed, art px (smoothed), and the whole pixels of it everything is drawn with this frame. */
  private camY = 0;
  private cy = 0;
  private dtDraw = 0;
  /** T-23: checkpoint flags and the finish gate, when this run is a stage. */
  private markers: Marker[] = [];
  private tut: Tutorial | null = null;
  private tutKind: ControlKind = 'keys';
  private tutLefty = false;
  private tutTitle!: Graf; private tutHow!: Graf; private tutStep!: Graf;

  constructor() { super('game'); }

  create(data?: { tutorial?: boolean }): void {
    setupCamera(this);
    const save = loadSave(), q = new URLSearchParams(location.search);
    this.skater = skaterById(save.skaterId);
    this.bot = q.has('bot');
    this.botClimbs = q.get('bot') === 'climb';   // ?bot=climb: the autoplayer that goes up every line it can (T-29a)
    const seed = q.has('seed') ? Number(q.get('seed')) : (Math.random() * 2 ** 32) >>> 0;
    this.seed = seed; this.frozen = false;
    const wantTutorial = !!data?.tutorial && !this.bot && !playback;
    this.tut = null;
    // ?course=stacks picks a course for tools; otherwise it is the one chosen on the menu
    const asked = q.get('course'), picked = asked === 'stacks' || asked === 'street' || asked === 'stage' || asked === 'slopes' || asked === 'steps' ? asked : save.course;
    this.sim = new Sim({ seed, skater: this.skater, playerLevel: levelForXp(save.xp), longRail: q.has('rail'), course: wantTutorial ? 'tutorial' : picked });
    // every human run is recorded (see core/replay.ts); ?replay=<file> plays one back instead
    this.rec = this.bot || playback || wantTutorial ? null : new Recorder();
    this.replayIn = null;
    if (playback) {
      // play it back under the settings it was recorded with, then restore ours
      const mine = { ...CFG };
      Object.assign(CFG, recordedTuning(playback.cfg));
      this.events.once('shutdown', () => Object.assign(CFG, mine));
      this.skater = skaterById(playback.skaterId); this.sim = simFor(playback); this.replayIn = inputsOf(playback);
      // ?at=12.5 jumps straight to that second and holds the frame, for looking at one moment
      const at = Number(q.get('at'));
      if (at > 0) { while (this.sim.s.t < at) { const n = this.replayIn.next(); if (n.done) break; this.sim.step(n.value); } this.frozen = true; }
    }
    this.acc = 0; this.sparks = []; this.finished = false; this.lives = []; this.feats = new Map(); this.featList = []; this.landT = 0; this.lastCombo = 0;

    this.bg = new World(this);
    this.shadow = this.bg.add(this.add.image(PLAYER_X, GROUND, 'shadow').setAlpha(0.45).setDepth(15));
    warmSkater(this, this.skater.id);
    this.player = this.bg.add(this.add.image(PLAYER_X, GROUND, skaterTex(this, this.skater.id, 'roll0'))
      .setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1 - BODY) / SPRITE.frame).setDepth(20));
    this.fx = this.bg.add(this.add.graphics().setDepth(30));   // pixel sparks: part of the world
    this.gfx = this.add.graphics().setDepth(50);                // balance meter: sharp UI
    this.deck = this.add.graphics().setDepth(95);

    // where each of these sits is set in placeHud(), so the layout can change with the window (T-33)
    this.scoreLabel = graf(this, 0, 0, 'score', { size: 9, fill: PAL.white, angle: -4 });
    this.scoreText = num(this, 0, 0, { font: 'spray', size: 26, fill: [PAL.yellow, PAL.orange], block: PAL.magenta, outlineWidth: 6 }, 0, '0123456789');
    for (let i = 0; i < CFG.lives; i++) this.lives.push(this.add.image(0, 0, 'wheel').setDepth(100));
    this.comboNames = graf(this, 0, 0, '', { size: 11, fill: PAL.white, align: 'center', ephemeral: true }).setOrigin(0.5, 1);
    this.comboTotal = num(this, 0, 0, { font: 'spray', size: 24, fill: PAL.white, block: PAL.ink, angle: -2, outlineWidth: 6 }, 0.5, '0123456789x');
    this.frame = 0; this.slowMs = 0; this.runMs = 0;
    this.frameHist.fill(0); this.worstMs = 0; this.perfFrames = 0; this.hitches.length = 0; this.cpu0 = uiPerf.cpuMs; this.cpuF0 = uiPerf.frames;
    this.fpsEl = q.has('fps') ? document.getElementById('fps') : null;

    for (const t of TRICK_LIST) { warm(this, t.name.toUpperCase(), CALL[t.type]); warm(this, `FAKIE ${t.name.toUpperCase()}`, CALL[t.type]); }
    this.fakieTag = graf(this, 0, 0, 'FAKIE', { font: 'piece', size: 14, fill: [PAL.cyan, PAL.green], block: PAL.ink, angle: -5 });
    this.fakieTag.img.setVisible(false);
    for (const t of Object.values(BAIL_TEXT)) warm(this, t, CALL.bail);
    this.markers = [];
    if (this.sim.stage) this.buildStage();
    this.slopeImgs = []; this.highTiles = []; this.wallTiles = []; this.wallSlopes = []; this.camY = 0; this.cy = 0;
    if (this.sim.level.course === 'slopes') {
      // the wall stands on the ground, so here it is drawn in strips at the ground's height, not as one band
      this.bg.ownWall = false;
      for (let i = 0; i < 4; i++) this.wallTiles.push(this.bg.add(this.add.tileSprite(0, 0, MAX_W, WALL_H, 'wall').setOrigin(0).setDepth(-2).setPosition(-4000, 0)));
      terrainTextures(this);
      // at most a couple of slopes and raised stretches are ever on screen at once
      for (let i = 0; i < 3; i++) {
        this.wallSlopes.push(this.bg.add(this.add.image(0, 0, wallSlopeKey(0, true)).setOrigin(0).setDepth(-2).setPosition(-4000, 0)));
        this.slopeImgs.push(this.bg.add(this.add.image(0, STREET_TOP - RISE_PX, 'slope-up').setOrigin(0).setDepth(-0.5).setPosition(-4000, 0)));
        this.highTiles.push(this.bg.add(this.add.tileSprite(0, STREET_TOP - RISE_PX, MAX_W, ART_H - STREET_TOP + RISE_PX, 'street-high').setOrigin(0).setDepth(-0.5).setPosition(-4000, 0)));
      }
    }

    this.ctl = new InputController(this, () => this.sim.s.mode, save.tilt, save.lefty);
    if (wantTutorial) this.startTutorial(save.lefty);
    this.placeHud();
    // pause: the ❙❙ button, P or ESC, and by itself when the page loses focus (never for the bot: tools must not stall)
    this.paused = false;
    const pause = () => this.pauseRun();
    this.input.keyboard?.on('keydown-ESC', pause); this.input.keyboard?.on('keydown-P', pause);
    bindPause(pause);
    const away = () => { if (document.hidden && !this.bot) this.pauseRun(); };
    document.addEventListener('visibilitychange', away);
    this.events.once('shutdown', () => { document.removeEventListener('visibilitychange', away); bindPause(null); });
    this.input.keyboard?.on('keydown-F', () => this.rec?.mark());
    bindFlag(this.rec ? () => this.rec?.mark() : null);
    this.events.once('shutdown', () => { sfx.hush(); bindFlag(null); if (!this.finished && this.rec && this.rec.length > 180) void saveRun(this.snapshot()); for (const { f } of this.feats.values()) dropFeatureTexture(this, f); });
    this.input.keyboard?.on('keydown-M', () => { const sv = loadSave(); sv.mute = !sv.mute; writeSave(sv); sfx.setMuted(sv.mute); });
  }

  update(_t: number, deltaMs: number): void {
    this.frame++;
    // frame pacing stats: drives the ?fps readout and the auto quality step-down
    this.frameMs += (deltaMs - this.frameMs) * 0.05;
    if (!document.hidden && deltaMs < 250 && this.sim.s.mode !== 'over') {
      this.runMs += deltaMs; if (deltaMs > 22) this.slowMs += deltaMs;
      // the first second is the scene settling in, not play
      if (this.frame > 60) {
        this.perfFrames++; this.frameHist[Math.min(120, Math.round(deltaMs))]++;
        if (deltaMs > this.worstMs) this.worstMs = deltaMs;
        if (deltaMs > 33 && this.hitches.length < 60) this.hitches.push(Math.round(this.sim.s.t * 10) / 10, Math.round(deltaMs));
      }
    }
    if (this.frame % 20 === 0) {
      if (this.fpsEl) this.fpsEl.textContent = `${(1000 / this.frameMs).toFixed(0)} fps · ${this.frameMs.toFixed(1)} ms · Z${Z} · ${AW}×${AH} ×${V.s.toFixed(2)} · boot ${uiPerf.bootMs.toFixed(0)} ms`;
      // T-33: the window changed shape (phone turned, browser bar came or went): lay the picture out again, the run carries on
      if (!this.finished && viewStale()) this.relayout();
    }
    this.acc += Math.min(deltaMs, 100) / 1000;
    this.dtDraw = Math.min(deltaMs, 100) / 1000;
    while (this.acc >= CFG.dt) {
      this.acc -= CFG.dt;
      if (this.frozen) { this.acc = 0; break; }
      let input: Input;
      if (this.replayIn) { const n = this.replayIn.next(); if (n.done) { this.frozen = true; break; } input = n.value; }
      else input = this.bot ? (this.botClimbs ? climberInput(this.sim) : botInput(this.sim)) : this.rec && !this.finished ? this.rec.push(this.ctl.sample()) : this.ctl.sample();   // the recording ends at the finish line
      const ev = this.sim.step(input);
      for (const e of ev) this.onEvent(e);
      if (this.tut) for (const e of this.tut.step(this.sim, ev)) this.onTutorial(e);
      this.stepSparks();
      if (this.landT > 0) this.landT -= CFG.dt;
      if (this.pushAnim > 0) this.pushAnim -= CFG.dt;
      if (this.turnAnim > 0) this.turnAnim -= CFG.dt;
    }
    const s = this.sim.s;
    sfx.frame(s.finished ? 'over' : s.mode, s.speed, s.grind ? (s.grind.kind as 'rail' | 'ledge') : null, s.balance);
    this.draw();
  }

  // ---- QA (T-28) ----------------------------------------------------------
  /**
   * What is wrong with the picture right now, in words (empty = nothing). Called by tools/qa.mjs after every frame of its
   * scenarios, never by the game. It knows where every world sprite ought to be and reports any that is drawn somewhere
   * else: a sprite left on screen after the thing it shows has gone is the bug this exists to catch.
   */
  audit(): string[] {
    const bad: string[] = [], s = this.sim.s, camW = s.x - PLAYER_X / K, live = new Set(this.sim.level.features);
    const onScreen = (o: { x: number; y: number; displayWidth: number; displayHeight: number; originX: number; originY: number }): boolean => {
      const l = o.x - o.displayWidth * o.originX, t = o.y - o.displayHeight * o.originY;
      return l < V.ww && l + o.displayWidth > 0 && t < V.wt + V.wh && t + o.displayHeight > V.wt;
    };
    for (const e of this.feats.values()) {
      if (!e.img.visible || !onScreen(e.img)) continue;
      const want = Math.floor((e.f.x - camW) * K) - e.ox;
      if (!live.has(e.f)) bad.push(`sprite for a ${e.f.kind} that is no longer in the level is on screen at x=${Math.round(e.img.x)}`);
      else if (Math.abs(e.img.x - want) > 1) bad.push(`${e.f.kind} #${e.f.id} is drawn at x=${Math.round(e.img.x)} but belongs at x=${want}`);
    }
    for (const m of this.markers) for (const o of [m.img, m.pal]) {
      if (!o.visible || !onScreen(o)) continue;
      const want = Math.floor((m.wx - camW) * K);
      if (Math.abs(o.x - want) > 120) bad.push(`stage marker for x=${m.wx} is drawn at x=${Math.round(o.x)} but belongs near x=${want}`);
    }
    const feet = GROUND + this.cy - s.y * K;
    if (s.mode !== 'over' && (feet < V.wt - 40 || feet > V.wt + V.wh + 8)) bad.push(`the skater's feet are off screen (y=${Math.round(feet)})`);
    if (this.cy < 0 || this.cy > CAM_MAX) bad.push(`camera height ${this.cy} is out of range`);
    return bad;
  }

  // ---- slopes (T-24) ---------------------------------------------------------
  /**
   * The street tile underneath always draws street level. On top of it: a sheared tile for each slope on screen, and a
   * raised strip of street for each stretch between a climb and the next drop. Only two heights exist so far.
   */
  private drawTerrain(camW: number): void {
    const lv = this.sim.level, scroll = Math.floor(camW * K), sy = STREET_TOP + this.cy;
    let si = 0, hi = 0, wi = 0, high = lv.elevBehind > 0, from = -1e9;
    const span = (t: Phaser.GameObjects.TileSprite | undefined, a: number, b: number, y: number, h: number): void => {
      const x0 = Math.max(0, Math.floor((a - camW) * K)), x1 = Math.min(V.ww, Math.floor((b - camW) * K));
      if (x1 <= x0 || !t) return;
      t.setPosition(x0, y).setSize(x1 - x0, h);
      t.tilePositionX = scroll + x0;
    };
    // the wall stands on the ground: level along a flat, and on a slope a piece of the same wall cut on the tilt (T-24a),
    // so its top and its foot climb with the pavement and the paint on it carries straight through
    const flat = (a: number, b: number, up: boolean): void => {
      if (Math.floor((b - camW) * K) <= 0 || Math.floor((a - camW) * K) >= V.ww) return;
      span(this.wallTiles[wi++], a, b, sy - WALL_H - (up ? RISE_PX : 0), WALL_H);
      if (up) span(this.highTiles[hi++], a, b, sy - RISE_PX, ART_H - STREET_TOP + RISE_PX);
    };
    for (const sl of lv.terrain) {
      const x = Math.floor((sl.x - camW) * K);
      if (x > V.ww) break;
      const climb = sl.y1 > sl.y0;
      flat(from, sl.x, high);
      if (x + 256 > 0 && si < this.slopeImgs.length) {
        this.wallSlopes[si].setTexture(wallSlopeKey(Math.round(sl.x * K), climb)).setPosition(x, sy - WALL_H - RISE_PX);
        this.slopeImgs[si++].setTexture(climb ? 'slope-up' : 'slope-down').setPosition(x, sy - RISE_PX);
      }
      high = climb; from = sl.x + sl.w;
    }
    flat(from, 1e9, high);
    for (let i = si; i < this.wallSlopes.length; i++) this.wallSlopes[i].setPosition(-4000, 0);
    // the world layer draws everything it holds, visible or not: park the spares off screen
    for (; si < this.slopeImgs.length; si++) this.slopeImgs[si].setPosition(-4000, 0);
    for (; hi < this.highTiles.length; hi++) this.highTiles[hi].setPosition(-4000, 0);
    for (; wi < this.wallTiles.length; wi++) this.wallTiles[wi].setPosition(-4000, 0);
  }

  // ---- stages (T-23) ---------------------------------------------------------
  /** Flags, the finish gate and the crew: everything is drawn here, before the run, so passing a checkpoint only moves sprites. */
  private buildStage(): void {
    const st = this.sim.stage!, pals = SKATERS.filter(k => k.id !== this.skater.id);
    const stand = (wx: number, i: number, art: { key: string; ox: number; oy: number }, palDx: number): void => {
      const pal = pals[i % pals.length], palKeys: [string, string] = [skaterTex(this, pal.id, 'cheer0'), skaterTex(this, pal.id, 'cheer1')];
      this.markers.push({
        wx, ox: art.ox, oy: art.oy, palDx, palKeys, passedAt: -99,
        img: this.bg.add(this.add.image(-200, 0, art.key).setOrigin(0).setDepth(7)),
        // the pal stands back on the sidewalk, by the wall: behind every rail and a shade darker
        pal: this.bg.add(this.add.image(-200, 0, palKeys[0]).setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1) / SPRITE.frame).setDepth(7.5).setTint(0xd4d4e6)),
      });
    };
    st.checkpoints.forEach((wx, i) => stand(wx, i, artTexture(this, `cp-flag-${pals[i % pals.length].id}`, () => checkpointFlag(pals[i % pals.length].colors.hair)), 64));
    stand(st.length, st.checkpoints.length, artTexture(this, 'finish-gate', finishGate), 58);
    for (const t of ['CHECKPOINT!', 'BACK TO THE CHECKPOINT', 'BACK TO THE START']) warm(this, t, t === 'CHECKPOINT!' ? CALL.air : CALL.grind);
  }
  private drawStage(camW: number): void {
    const s = this.sim.s, st = this.sim.stage!;
    for (const m of this.markers) {
      const x = Math.floor((m.wx - camW) * K), on = x > -120 && x < V.ww + 120;
      m.img.setVisible(on); m.pal.setVisible(on);
      if (!on) continue;
      m.img.setPosition(x - m.ox, GROUND + this.cy - m.oy - 4);
      // the pal watches you come, goes wild as you arrive, and turns to watch you go
      const hyped = (s.x < m.wx && m.wx - s.x < 260) || s.t - m.passedAt < 1.6, beat = Math.floor(s.t * (hyped ? 7 : 2.5)) % 2;
      m.pal.setTexture(m.palKeys[beat]).setFlipX(s.x < m.wx).setPosition(x + m.palDx, GROUND + this.cy - 5 - (hyped && beat ? 3 : 0));
    }
    // how far along: a strip on the road with a pip per checkpoint and a marker for you
    const g = this.gfx, x0 = AW / 2 - 110, w = 220, y = V.gh - 8, at = Math.min(1, Math.max(0, s.x / st.length));
    g.fillStyle(PAL.ink, 0.8).fillRoundedRect(x0 - 3, y - 3, w + 6, 8, 4);
    g.fillStyle(PAL.steel, 0.5).fillRect(x0, y, w, 2);
    g.fillStyle(PAL.green, 1).fillRect(x0, y, w * at, 2);
    for (let i = 0; i < st.checkpoints.length; i++) g.fillStyle(i <= s.checkpoint ? PAL.green : PAL.white, 1).fillRect(x0 + (w * st.checkpoints[i]) / st.length - 1, y - 2, 2, 6);
    g.fillStyle(PAL.yellow, 1).fillRect(x0 + w - 2, y - 2, 3, 6);
    g.fillStyle(PAL.pink, 1).fillCircle(x0 + w * at, y + 1, 3);
  }

  // ---- tutorial ------------------------------------------------------------
  private static readonly TUT_TITLE: GrafStyle = { font: 'piece', size: 26, fill: [PAL.yellow, PAL.orange], block: PAL.ink, angle: -2, outlineWidth: 6, align: 'center' };
  private static readonly TUT_HOW: GrafStyle = { size: 12, fill: PAL.white, align: 'center' };
  private static readonly TUT_STEP: GrafStyle = { size: 8, fill: PAL.cyan, align: 'center' };
  private startTutorial(lefty: boolean): void {
    this.tutKind = this.ctl.usesPads ? 'pads' : navigator.maxTouchPoints > 0 ? 'zones' : 'keys';
    this.tutLefty = lefty;
    this.tut = new Tutorial(lessonsToSkip(this.tutKind));
    // every prompt is drawn now, so changing lesson mid-run only swaps a texture
    for (const id of LESSONS) { const [a, b] = lessonText(id, this.tutKind, lefty); warm(this, a, GameScene.TUT_TITLE); if (b) warm(this, b, GameScene.TUT_HOW); }
    for (let i = 1; i <= this.tut.count; i++) warm(this, `lesson ${i} of ${this.tut.count}`, GameScene.TUT_STEP);
    warm(this, 'NICE!', CALL.air); warm(this, 'TRY AGAIN', CALL.grind);
    this.tutStep = graf(this, 0, 0, '', GameScene.TUT_STEP).setOrigin(0.5, 0);
    this.tutTitle = graf(this, 0, 0, '', GameScene.TUT_TITLE).setOrigin(0.5, 0);
    this.tutHow = graf(this, 0, 0, '', GameScene.TUT_HOW).setOrigin(0.5, 0);
    for (const l of this.lives) l.setVisible(false);      // nothing costs a life in here
  }
  private onTutorial(e: TutorialEvent): void {
    const tut = this.tut!;
    if (e.type === 'lesson') {
      const [title, how] = lessonText(e.id, this.tutKind, this.tutLefty);
      this.tutTitle.setText(title); this.tutHow.setText(how); this.tutStep.setText(`lesson ${tut.number} of ${tut.count}`);
      this.fitWidth(this.tutTitle); this.fitWidth(this.tutHow);
      this.tutTitle.alpha = 1; this.tutHow.alpha = 1;
      this.ctl.hint(lessonHint(e.id));
      if (e.retry) this.popup('TRY AGAIN', 'grind');
    } else if (e.type === 'passed') {
      this.popup('NICE!', 'air'); sfx.play('bank', 2);
      this.tutTitle.alpha = 0.35; this.tutHow.alpha = 0.35; this.ctl.hint(-1);
    } else {
      const save = loadSave(); if (!save.seenHow) { save.seenHow = true; writeSave(save); }
      this.paused = true; sfx.hush(); this.scene.pause();
      const back = () => { this.paused = false; this.scene.resume(); };
      openTutorialDone({ skate: () => { back(); this.scene.restart({ tutorial: false }); }, again: () => { back(); this.scene.restart({ tutorial: true }); }, menu: () => { back(); this.scene.start('menu'); } });
    }
  }

  /** Freeze the run behind the pause sheet. The sim only advances in update(), so a paused scene is a paused game. */
  private pauseRun(): void {
    if (this.paused || this.finished || this.frozen) return;
    this.paused = true; sfx.hush(); this.scene.pause();
    const back = () => { this.paused = false; this.acc = 0; this.ctl.reset(); this.scene.resume(); };
    openPause({ resume: back, restart: () => { back(); this.scene.restart({ tutorial: !!this.tut }); }, menu: () => { back(); this.scene.start('menu'); } });
  }

  // ---- events → juice -------------------------------------------------------
  private onEvent(e: SimEvent): void {
    const s = this.sim.s;
    sfx.event(e);
    switch (e.type) {
      case 'grindStart': case 'switchUp': this.popup((e.fakie ? 'Fakie ' : '') + TRICKS[e.trickId].name, 'grind'); break;
      case 'airTrickStart': this.airTrickTotal = TRICKS[e.trickId].duration; break;
      case 'airTrickDone': this.popup((e.fakie ? 'Fakie ' : '') + TRICKS[e.trickId].name, 'air'); break;
      case 'bank': this.popup(`+${e.points}`, 'bank');
        // no full-screen flash (it read as a glitch and is unkind to photosensitive players): pop the score instead
        this.scoreText.setScale(1.35); this.tweens.add({ targets: this.scoreText, scale: 1, duration: 220, ease: 'Back.easeOut' });
        break;
      case 'land': this.landT = 0.12; this.burst(6, 0xd8d8e8, 3); break;
      case 'turn': this.turnAnim = TURN_SECS; this.turnTo = e.fakie; break;
      case 'push': this.pushAnim = 0.36; this.burst(5, 0xd8d8e8, 2); break;
      case 'bail':
        this.popup(BAIL_TEXT[e.reason], 'bail');
        this.cameras.main.shake(200, 0.01); this.burst(14, PAL.pink, 3);
        break;
      case 'over': this.finish(); break;
      case 'checkpoint': {
        this.popup('CHECKPOINT!', 'air');
        const m = this.markers[e.index];
        if (m) { m.passedAt = s.t; for (let i = 0; i < 18; i++) this.sparks.push({ x: PLAYER_X + 6, y: GROUND + this.cy - 40, vx: Phaser.Math.Between(-90, 130), vy: Phaser.Math.Between(-220, -60), life: 0.7, color: HYPE[2 + (i % 5)], size: 3 }); }
        break;
      }
      case 'respawn': this.popup(e.index < 0 ? 'BACK TO THE START' : 'BACK TO THE CHECKPOINT', 'grind'); this.landT = 0; break;
      case 'finish': { const m = this.markers[this.markers.length - 1]; if (m) m.passedAt = s.t; this.finish(); break; }
    }
    this.lives.forEach((img, i) => img.setAlpha(i < s.lives ? 1 : 0.25).setTint(i < s.lives ? 0xffffff : 0x555577));
  }

  /** A trick call-out: slaps in like a sticker, then fades. */
  private popup(text: string, kind: keyof typeof CALL): void {
    const t = graf(this, ux(PLAYER_X) + 40, V.gy - 128 - (this.popN++ % 4) * 30, text.toUpperCase(), CALL[kind]).setOrigin(0, 0.5);
    t.angle = Phaser.Math.Between(-9, 5);
    // on a narrow screen a long name is pulled back from the right edge, and shrunk if it still does not fit
    const room = AW - 6 - V.safeR, k = Math.min(1, (room - 6 - V.safeL) / t.textWidth);
    if (t.x + t.textWidth * k > room) t.x = room - t.textWidth * k;
    t.setScale(1.7 * k);
    this.tweens.add({ targets: t, scale: k, duration: 130, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: t.y - 22, alpha: 0, delay: 520, duration: 380, onComplete: () => t.destroy() });
  }
  private burst(n: number, color: number, size: number): void {
    for (let i = 0; i < n; i++) this.sparks.push({ x: PLAYER_X, y: this.player.y + BODY, vx: Phaser.Math.Between(-120, 40), vy: Phaser.Math.Between(-110, -10), life: 0.4, color, size });
  }
  private stepSparks(): void {
    const s = this.sim.s;
    if (s.mode === 'grind') for (let i = 0; i < 2; i++) {
      this.sparks.push({ x: PLAYER_X - 6 + Math.random() * 10, y: GROUND + this.cy - s.y * K, vx: Phaser.Math.Between(-190, -50), vy: Phaser.Math.Between(-110, 10), life: 0.25 + Math.random() * 0.2, color: [0xffffff, PAL.yellow, PAL.orange][i + (Math.random() < 0.5 ? 0 : 1)], size: 2 });
    }
    for (const p of this.sparks) { p.x += p.vx * CFG.dt; p.y += p.vy * CFG.dt; p.vy += 420 * CFG.dt; p.life -= CFG.dt; }
    this.sparks = this.sparks.filter(p => p.life > 0);
  }

  // ---- drawing --------------------------------------------------------------
  private pose(): SkaterFrame {
    const s = this.sim.s;
    if (s.mode === 'grind') return s.grindTrick as PoseName;
    if (s.mode === 'bail') return s.bailTimer > CFG.bailTime * 0.45 ? 'bail0' : 'bail1';
    if (s.finished && s.mode === 'ground') return Math.floor(s.t * 5) % 2 ? 'cheer1' : 'cheer0';   // past the line: arms up
    if (s.mode === 'over') return 'bail1';
    if (s.mode === 'air') {
      if (s.airTrick) {
        const id = s.airTrick.id;
        if (id.startsWith('spin')) {
          // turnaround frames: the body actually rotates through side → back → side → front (started fakie = start facing left)
          const p = 1 - s.airTrick.timeLeft / (this.airTrickTotal || 1), turns = Number(id.slice(4)) / 360;
          return `spin${(Math.floor(p * turns * SPIN_FRAMES + 0.5) + (s.airTrick.fakie ? SPIN_FRAMES / 2 : 0)) % SPIN_FRAMES}`;
        }
        return (['mute', 'safety', 'stale', 'rocket', 'liukang'] as const).find(n => n === id) ?? 'jump';
      }
      return s.vy > 40 ? 'jump' : 'fall';
    }
    if (this.turnAnim > 0) {
      // pivot through the turnaround frames: half a turn, starting from whichever way we were facing
      const p = 1 - this.turnAnim / TURN_SECS, from = this.turnTo ? 0 : SPIN_FRAMES / 2;
      return `spin${(from + Math.round(p * (SPIN_FRAMES / 2))) % SPIN_FRAMES}`;
    }
    if (this.landT > 0) return 'land';
    // rolling fakie has its own frames (crouched, hips back, looking over the shoulder) — not a mirrored forward roll
    if (s.fakie) return `fk${Math.floor(s.t * (this.pushAnim > 0 ? 12 : 5)) % FAKIE_FRAMES}`;
    if (this.pushAnim > 0) return this.pushAnim > 0.24 ? 'roll1' : this.pushAnim > 0.1 ? 'roll2' : 'roll3';   // a real push stride
    return ROLL[Math.floor(s.t * 9) % ROLL.length];
  }

  private draw(): void {
    const s = this.sim.s, camW = s.x - PLAYER_X / K, g = this.gfx;
    // T-25: the camera climbs with the ground, and part of the way with you once you are well above it. Everything in the
    // world is drawn `cy` px lower; the skylines drop by less (backdrop.ts), which is the parallax.
    // T-25a: the dead zone is measured against this skater's own jump (height goes with air²), so a big-air skater's ordinary jump never moves it
    const air = this.sim.skater.air, basePx = this.sim.level.baseY(s.x) * K, above = s.y * K - basePx - CFG.camDeadzone * air * air - Math.max(0, V.gy / V.s - GROUND);   // T-34: a taller view has more room above the street before it needs to follow
    // T-33a: on a zoomed-in screen there is less room above the street, so the camera also climbs as far as it takes to keep
    // the skater's head and the balance meter in the picture (at zoom 1 the line above always asks for more than this does)
    // T-33d: at ×1.67 the picture is short enough that this is what holds the skater on a balcony; 12 px more sky over the head there
    const fit = s.y * K + (V.s > 1.5 ? 72 : 60) - (V.gy - 42) / V.s;
    const want = Phaser.Math.Clamp(Math.max(basePx * CFG.camGround + (above > 0 ? above * CFG.camFollow : 0), fit), 0, CAM_MAX);
    this.camY += (want - this.camY) * Math.min(1, CFG.camSpeed * this.dtDraw);
    const cy = this.cy = Math.round(this.camY), GROUND_Y = GROUND + cy;
    this.bg.scroll(camW * K, cy);

    // level features: one sprite each, created as they scroll in and released behind us
    for (const f of this.sim.level.features) {
      const x = Math.floor((f.x - camW) * K);
      if (x > V.ww + 20) break;                     // features are sorted by x
      if (x + f.w * K < -40) continue;
      let e = this.feats.get(f.id);
      if (!e) {
        // the higher of two overlapping decks stands further back: drawn behind the lower one and a shade darker
        const t = featureTexture(this, f), back = this.decksInFront(f);
        // a shop is part of the back wall: behind every other deck, and shaded in its own art
        // …and so is an apartment block with its fire escape (T-29), which stands behind the shops
        const shop = f.skin === 'awning' || f.skin === 'fireescape';
        e = { f, img: this.bg.add(this.add.image(0, 0, t.key).setOrigin(0).setDepth(f.skin === 'fireescape' ? (f.block?.stack && f.block.stack[0] !== f ? 5.5 : 5) : shop ? 6 : 10 - back).setTint(shop ? 0xffffff : BACK_TINT[back])), ox: t.ox, oy: t.oy, seen: 0 }; this.feats.set(f.id, e); this.featList.push(e);
      }
      e.seen = this.frame;
      e.img.setPosition(x - e.ox, GROUND_Y - e.oy + 1 - (f.base ? Math.round((f.base * RISE_PX) / SLOPE_RISE) : 0));
    }
    // T-28: a sprite that was not placed this frame must not stay where it last was. The world can jump (sent back to a
    // checkpoint, a tutorial lesson laid out afresh), and what was on screen before the jump used to linger for up to half a second.
    for (const e of this.featList) e.img.visible = e.seen === this.frame;
    if (this.frame % 30 === 0) for (const [id, e] of this.feats) if (e.seen < this.frame) { this.bg.remove(e.img); dropFeatureTexture(this, e.f); this.feats.delete(id); this.featList.splice(this.featList.indexOf(e), 1); }

    // player
    const feetY = Math.floor(GROUND_Y - s.y * K);
    let rot = 0;
    if (s.airTrick) {
      const tr = TRICKS[s.airTrick.id], p = 1 - s.airTrick.timeLeft / (this.airTrickTotal || tr.duration);
      if (tr.id === 'backflip' || tr.id === 'misty') rot = -p * Math.PI * 2;
    } else if (s.mode === 'grind') rot = s.balance * 0.3;
    else if (s.mode === 'air') rot = Phaser.Math.Clamp(-s.vy / 2600, -0.12, 0.16);
    const flip = !!s.airTrick && rot !== 0;
    // lean pivots at the feet; flips pivot at the body centre
    let frame = this.pose();
    // fakie = the same sprites mirrored: facing left while still travelling right. Turnaround frames carry their own facing.
    const backwards = s.mode === 'grind' ? s.grindFakie : s.airTrick ? s.airTrick.fakie : s.fakie;
    // …with the head turned to look where you're going, for every pose that has a fakie version (grinds, air, landing)
    if (backwards && hasFakieVersion(frame)) frame = `fg-${frame}`;
    this.player.setFlipX(backwards && !frame.startsWith('spin') && !frame.startsWith('fk'));
    this.fakieTag.img.setVisible(s.fakie && s.mode !== 'bail' && s.mode !== 'over');
    this.player.setTexture(skaterTex(this, this.skater.id, frame)).setRotation(backwards ? -rot : rot)
      .setPosition(PLAYER_X + (flip ? 0 : Math.sin(rot) * BODY), feetY - (flip ? BODY : Math.cos(rot) * BODY));
    this.player.setAlpha(s.invuln > 0 && s.mode !== 'bail' && Math.floor(s.t * 14) % 2 ? 0.4 : 1);
    const floor = s.mode === 'grind' ? feetY : GROUND_Y - Math.floor(this.sim.level.groundY(s.x) * K);
    this.shadow.setPosition(PLAYER_X, floor + 2).setScale(Phaser.Math.Clamp(1 - (floor - feetY) / 160, 0.4, 1), 1);   // on a rail the shadow sits under the skates (hiding it there never worked, and this is the look that was approved)

    g.clear(); this.fx.clear();
    for (const p of this.sparks) { this.fx.fillStyle(p.color, 1); this.fx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size); }
    if (s.mode === 'grind') this.drawBalance(g, uy(feetY) - 60 * V.s - 18, s.balance);
    if (this.markers.length) this.drawStage(camW);
    if (this.slopeImgs.length) this.drawTerrain(camW);

    this.bg.flush();

    this.scoreText.setText(String(this.sim.totalScore));
    const n = s.combo.length;
    if (n) {
      this.comboTotal.setVisible(true).setText(`${comboValue(s.combo)} x${comboMult(n)}`);
      if (n !== this.lastCombo) {
        // names only change when a trick is added — never restamp text per frame
        this.comboNames.setText((n > 4 ? '… + ' : '') + s.combo.slice(-4).map(c => c.name).join(' + '));
        this.fitWidth(this.comboNames);
        this.comboTotal.setScale(1.5);
        this.tweens.add({ targets: this.comboTotal, scale: 1 + Math.min(n, 8) * 0.03, duration: 160, ease: 'Back.easeOut' });
      }
      this.comboTotal.setTint(HYPE[Math.min(n, HYPE.length - 1)]);
    } else if (this.lastCombo) { this.comboNames.setText(''); this.comboTotal.setVisible(false); }
    this.lastCombo = n;
  }

  // ---- layout (T-33) ---------------------------------------------------------
  /** Put the HUD where this screen wants it. Called at the start and whenever the layout changes. */
  private placeHud(): void {
    const l = V.safeL, r = AW - V.safeR, t = V.safeT, d = this.deck;
    d.clear();
    if (V.portrait) {
      d.fillStyle(PAL.ink, 1).fillRect(0, V.gh, AW, V.deck);
      d.fillStyle(PAL.night, 1).fillRoundedRect(6, V.gh + 9, AW - 12, V.deck - 15 - V.safeB, 16);
      d.fillStyle(PAL.magenta, 1).fillRect(0, V.gh, AW, 2).fillStyle(PAL.cyan, 1).fillRect(0, V.gh + 2, AW, 1);
    }
    this.scoreLabel.x = 12 + l; this.scoreLabel.y = 5 + t;
    this.scoreText.setPosition(12 + l, 34 + t);
    this.fakieTag.x = 14 + l; this.fakieTag.y = 52 + t;
    this.lives.forEach((img, i) => img.setPosition(r - 18 - i * 20, 20 + t));
    this.comboNames.x = AW / 2; this.comboNames.y = V.gh - 44; this.fitWidth(this.comboNames);
    this.comboTotal.setPosition(AW / 2, V.gh - 24);
    if (this.tut) {
      this.tutStep.x = this.tutTitle.x = this.tutHow.x = AW / 2;
      this.tutStep.y = 54 + t; this.tutTitle.y = 64 + t; this.tutHow.y = 100 + t;
      this.fitWidth(this.tutTitle); this.fitWidth(this.tutHow);
    }
  }
  /** Shrink a line of lettering that is wider than the screen (only ever happens on a narrow one). */
  private fitWidth(g: Graf): void { g.setScale(Math.min(1, (AW - 16 - V.safeL - V.safeR) / g.textWidth)); }
  /** The window changed shape mid-run: resize the picture and move the HUD and pads. Nothing about the run changes. */
  private relayout(): void {
    const wasTall = AH > AW;
    setupCamera(this);
    this.bg.fit(); this.placeHud(); this.ctl.relayout();
    if ((AH > AW) !== wasTall && !this.bot) this.pauseRun();   // turned the phone: stop until they have a grip on it again
  }

  /** How many lower rails or ledges this one overlaps (0–2): that many decks stand in front of it. */
  private decksInFront(f: Feature): number {
    if (!isGrindable(f)) return 0;
    const top = Math.max(f.h, f.h2 ?? f.h);
    let n = 0;
    for (const o of this.sim.level.features) if (o !== f && isGrindable(o) && Math.max(o.h, o.h2 ?? o.h) < top - 8 && o.x < f.x + f.w && o.x + o.w > f.x) n++;
    return Math.min(2, n);
  }

  /** Balance meter: a spray-painted bar with a safe zone and a paint-marker needle. */
  private drawBalance(g: Phaser.GameObjects.Graphics, y: number, b: number): void {
    const w = 84, px = ux(PLAYER_X), x = px - w / 2, danger = Math.abs(b) > 0.6;
    g.fillStyle(PAL.ink, 1).fillRoundedRect(x - 3, y - 3, w + 6, 13, 6.5);
    g.fillStyle(PAL.pink, 1).fillRoundedRect(x, y, w, 7, 3.5);
    g.fillStyle(PAL.yellow, 1).fillRect(x + w * 0.2, y, w * 0.6, 7);
    g.fillStyle(PAL.green, 1).fillRect(x + w * 0.35, y, w * 0.3, 7);
    const nx = px + b * (w / 2 - 2);
    g.fillStyle(PAL.ink, 1).fillTriangle(nx - 7, y - 9, nx + 7, y - 9, nx, y + 6);
    g.fillStyle(danger ? PAL.pink : PAL.white, 1).fillTriangle(nx - 4.5, y - 7.5, nx + 4.5, y - 7.5, nx, y + 3);
  }

  // ---- end of run -----------------------------------------------------------
  /** T-35: the run's frame times, summed up for the recording. */
  private perfSummary(): NonNullable<import('../core/replay').Recording['perf']> {
    const n = this.perfFrames || 1, h = this.frameHist, r1 = (x: number) => Math.round(x * 10) / 10;
    let sum = 0, seen = 0, p95 = 0;
    for (let ms = 0; ms < h.length; ms++) { sum += ms * h[ms]; if (seen < n * 0.95) { seen += h[ms]; p95 = ms; } }
    const avg = sum / n, f = uiPerf.frames - this.cpuF0;
    return {
      frames: this.perfFrames, fps: Math.round(1000 / (avg || 16.7)), avgMs: r1(avg), p95Ms: p95, worstMs: Math.round(this.worstMs),
      slowPct: r1((this.slowMs / (this.runMs || 1)) * 100), cpuMs: r1(f ? (uiPerf.cpuMs - this.cpu0) / f : 0),
      view: `${AW}x${AH} x${V.s.toFixed(2)} Z${Z} ${V.portrait ? 'upright' : 'sideways'}`,
      bootMs: Math.round(uiPerf.bootMs), boot: bootSummary(), hitches: this.hitches.slice(),
    };
  }
  private snapshot() {
    return this.rec!.finish({ perf: this.perfSummary(), app: APP_VERSION, device: `${navigator.userAgent} · ${screen.width}x${screen.height}@${devicePixelRatio} · Z${Z} · ${V.portrait ? 'upright' : 'sideways'} ${AW}x${AH} x${V.s.toFixed(2)}`, seed: this.seed, skaterId: this.skater.id, playerLevel: levelForXp(loadSave().xp), longRail: new URLSearchParams(location.search).has('rail'), course: this.sim.level.course, ...(this.sim.stage ? { stage: this.sim.stage.id } : {}) }, this.sim);
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    bindFlag(null); bindPause(null); this.ctl.hidePads();
    if (this.rec) {
      // snapshot BEFORE xp is added below, so the recorded level is the one the run was played at
      const rec = this.snapshot();
      void saveRun(rec).then(file => {
        if (!this.scene.isActive()) return;
        const note = graf(this, AW / 2, V.gh - 14, file ? `run recorded${rec.marks.length ? ` · ${rec.marks.length} flag${rec.marks.length > 1 ? 's' : ''}` : ''}` : 'tap to save this run to a file', { size: 8, fill: PAL.steel, ephemeral: true }).setOrigin(0.5);
        if (!file) note.button(downloadLastRun);
      });
    }
    const save = loadSave(), total = this.sim.totalScore, before = levelForXp(save.xp);
    const real = !this.bot && !playback;
    const gained = real ? xpFromRun(total, this.sim.s.t) : 0;
    save.xp += gained; save.best = Math.max(save.best, real ? total : 0);
    writeSave(save);
    const after = levelForXp(save.xp);
    // couldn't hold 60fps for a good part of a real run → render one zoom step lower from the next launch
    if (!this.bot && this.runMs > 8000 && this.slowMs / this.runMs > 0.3 && Z > 2) localStorage.setItem(Z_KEY, String(Z - 1));

    const st = this.sim.stage, cleared = !!st && this.sim.s.finished;
    // T-34: upright, the results sit in the middle of the game picture and the buttons go down on the deck, under the thumbs
    const oy = V.portrait ? Math.max(0, Math.round((V.gh - 290) / 2)) : 0, fit = (g: Graf): Graf => { this.fitWidth(g); return g; };
    this.add.rectangle(0, 0, AW, AH, PAL.ink, 0.72).setOrigin(0).setDepth(90);
    const levelUp = (y: number): void => {
      if (after <= before) return;
      const names: string[] = [];
      for (let l = before + 1; l <= after; l++) names.push(...unlocksAt(l).map(t => t.name));
      fit(graf(this, AW / 2, y + oy, `LEVEL ${after}!` + (names.length ? `  new: ${names.join(', ')}` : ''), { font: 'piece', size: 20, fill: [PAL.green, PAL.cyan], angle: 2, ephemeral: true }).setOrigin(0.5));
    };
    const score = (y: number, scale: number) => num(this, AW / 2, y, { font: 'spray', size: 26, fill: [PAL.yellow, PAL.orange], block: PAL.magenta, outlineWidth: 6 }, 0.5, '0123456789').setText(`${total}`).setScale(scale).setY(y + oy);
    if (cleared) {
      // a stage: what you earned, as three stars
      const r = { finished: true, score: total, bails: this.sim.s.bails, continues: this.sim.s.continues, seconds: this.sim.s.t };
      const stars = stageStars(st, r), labels = STAR_LABELS(st), count = stars.filter(Boolean).length;
      if (real) { const old = save.stages[st.id]; save.stages[st.id] = { stars: Math.max(old?.stars ?? 0, count), best: Math.max(old?.best ?? 0, total) }; writeSave(save); }
      fit(graf(this, AW / 2, 44 + oy, 'STAGE CLEAR', { font: 'piece', size: 46, fill: [PAL.green, PAL.cyan], block: PAL.magenta, angle: -3, outlineWidth: 9 }).setOrigin(0.5));
      const g = this.add.graphics().setDepth(95);
      stars.forEach((on, i) => {
        const cx = AW / 2 + (i - 1) * 92, cy = 104 + oy, pts: number[] = [];
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rad = k % 2 ? 7.5 : 18; pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
        g.fillStyle(PAL.ink, 1).fillCircle(cx + 2, cy + 3, 21);
        g.fillStyle(on ? PAL.yellow : PAL.plum, 1).lineStyle(2.5, on ? PAL.orange : PAL.ink, 1);
        g.beginPath(); g.moveTo(pts[0], pts[1]); for (let k = 2; k < 20; k += 2) g.lineTo(pts[k], pts[k + 1]); g.closePath(); g.fillPath(); g.strokePath();
        graf(this, cx, cy + 27, labels[i], { size: 8, fill: on ? PAL.white : PAL.steel, ephemeral: true }).setOrigin(0.5);
      });
      score(164, 1.15);
      const secs = Math.round(r.seconds);
      fit(graf(this, AW / 2, 200 + oy, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}   ·   ${r.bails} slam${r.bails === 1 ? '' : 's'}   ·   ${r.continues} restart${r.continues === 1 ? '' : 's'}   ·   +${gained} xp`, { size: 11, ephemeral: true }).setOrigin(0.5));
      levelUp(226);
    } else {
      fit(graf(this, AW / 2, 62 + oy, 'SLAMMED', { font: 'piece', size: 60, fill: [PAL.pink, PAL.orange], block: PAL.cyan, angle: -4, outlineWidth: 10 }).setOrigin(0.5));
      score(128, 1.45);
      fit(graf(this, AW / 2, 176 + oy, `best combo ${this.sim.s.bestCombo}   ·   ${this.sim.distance} m   ·   +${gained} xp`, { size: 12, ephemeral: true }).setOrigin(0.5));
      levelUp(208);
    }
    this.time.delayedCall(500, () => {
      const by = V.portrait ? V.gh + (V.deck - V.safeB) / 2 : 266;
      graf(this, AW / 2 - 90, by, 'AGAIN!', { font: 'spray', size: 34, fill: [PAL.green, PAL.cyan], block: PAL.plum, angle: -3 }).setOrigin(0.5).button(() => this.scene.restart({ tutorial: false }));
      graf(this, AW / 2 + 110, by + 2, 'menu', { font: 'piece', size: 26, fill: PAL.white, angle: 3 }).setOrigin(0.5).button(() => this.scene.start('menu'));
      this.input.keyboard?.once('keydown-SPACE', () => this.scene.restart({ tutorial: false }));
    });
  }
}
