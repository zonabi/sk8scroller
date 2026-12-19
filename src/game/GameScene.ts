import Phaser from 'phaser';
import { botInput, climberInput } from '../core/bot';
import { CFG, recordedTuning } from '../core/config';
import { isGrindable, plazaLap, type Feature, type Pickup, type PickupKind, type Slope } from '../core/level';
import { MAX_LEVEL, levelForXp, unlocksAt, xpForLevel, xpFromRun } from '../core/progression';
import { Recorder, inputsOf, replayable, simFor } from '../core/replay';
import { Sim, comboMult, comboValue, type Input, type SimEvent } from '../core/sim';
import { SKATERS, skaterById, type SkaterDef } from '../core/skaters';
import { STAGES, stageCrown, stageStars } from '../core/stage';
import { TRICKS, TRICK_LIST } from '../core/tricks';
import { LESSONS, Tutorial, type TutorialEvent } from '../core/tutorial';
import { FAKIE_FRAMES, SPIN_FRAMES, type PoseName } from './art/skater';
import { cityArt, type CityArt } from './art/cities';
import { CARD_MIN_MS, CARD_TURN_MS, StageCard, crown, goalLabels, stageOf, star, wrap2 } from './card';
import { PICKUP_COLOR, checkpointFlag, finishGate } from './art/world';
import { sfx } from './audio';
import { tape } from './map';
import { CAM_MAX, World, setupCamera } from './backdrop';
import { InputController } from './input';
import { bindPause, openPause, openTutorialDone } from './pause';
import { bindFlag, downloadLastRun, playback, saveRun } from './recording';
import { loadSave, peekProgress, progressOf, starsGot, writeSave } from './storage';
import {
  PICKUP_KEYS,
  SPRITE,
  WALL_H,
  artTexture,
  cityKey,
  cityReady,
  dropFeatureTexture,
  featureTexture,
  stageTextures,
  hasFakieVersion,
  pickupTextures,
  skaterTex,
  slopeArt,
  laneTexture,
  plazaDecorTexture,
  plazaKey,
  streetHighKey,
  terrainTextures,
  textureSteps,
  warmSkater,
  type SkaterFrame,
} from './textures';
import { PAD_LEFT, PAD_RIGHT } from './pads';
import { DEMO_NOW, DEMO_WATCH, lessonHint, lessonText, lessonsToSkip, tipHint, tipText, type ControlKind } from './tutorialText';
import { Coach, TIPS, coachDue, loadCoach, saveCoach, taught, type CoachStep } from './coach';
import { bootSummary } from './loading';
import { Graf, Num, graf, num, uiPerf, warm, type GrafStyle } from './ui';
import { AH, ART_H, AW, APP_VERSION, GROUND, K, MAX_W, PAL, PLAYER_X, STREET_TOP, V, Z, ux, uy, viewStale } from './view';
import { snapDelta } from './pacing';
import { loadZCap, saveZCap, zCapAfterRun } from './quality';

// for tools (tools/stageshots.mjs): which stages this build has
(window as unknown as { __sk8stages: unknown }).__sk8stages = STAGES;

/** T-23: something standing at a fixed place on a stage — a checkpoint flag or the finish gate, with a crew pal cheering beside it. */
interface Marker {
  wx: number;
  img: Phaser.GameObjects.Image;
  ox: number;
  oy: number;
  pal: Phaser.GameObjects.Image;
  palDx: number;
  palKeys: [string, string];
  passedAt: number;
}
interface FeatSprite {
  f: Feature;
  img: Phaser.GameObjects.Image;
  ox: number;
  oy: number;
  seen: number;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
  size: number;
}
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
/** T-41: how far before a stair the camera starts down to the street at its foot, world px (about a second at speed). */
const STAIR_LOOK = 260;
/** T-41c: how far in from a plaza's ends its scenery keeps, art px (clear of the ramp's top and of the stair). */
const PLAZA_EDGE = 40;
const BAIL_TEXT = { balance: 'LOST IT!', sketchy: 'SKETCHY!', obstacle: 'SLAM!', stairs: 'SLAM!' } as const;
/** T-26: what a pick-up calls out when it is collected. */
const PICKUP_TEXT: Record<PickupKind, string> = { balance: 'STEADY!', air: 'BIG AIR!', life: 'EXTRA LIFE!' };
/** A pick-up floats: art px up and down over one slow cycle (a table, so bobbing costs a lookup). */
const BOB = Int8Array.from({ length: 32 }, (_, i) => Math.round(Math.sin((i / 32) * Math.PI * 2) * 3));
/** The most pick-ups ever drawn at once (a stage has a handful, spread along it). */
const PICKUP_POOL = 6;
// T-35a: the pacing record covers 5 minutes in 10 s windows (the last one takes whatever is left), five numbers a window
const PACE_WINDOWS = 30;
const PACE_FIELDS = 5;
const STREET_H = ART_H - STREET_TOP;
const X_N = ['x0', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'];
const HYPE = [PAL.white, PAL.white, PAL.cyan, PAL.green, PAL.yellow, PAL.orange, PAL.pink];

/** Thin presentation layer: feeds input to the Sim, draws its state, reacts to its events. No rules here. */
/** A ledge set back against the wall (`step: 'setback'`): you roll past in front of it, so it is drawn behind what stands on the street's line. */
const recessed = (f: Feature): boolean => f.kind === 'ledge' && f.step === 'setback';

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
  /** ER-P1: this run is a stage, whose feature textures were painted before it began and are kept (`featureSteps`). */
  private stageArt = false;
  private feats = new Map<number, FeatSprite>();
  /** The same sprites as a list, so a frame can walk them without making an iterator. */
  private featList: FeatSprite[] = [];
  private frame = 0;
  private frameMs = 16.7;
  /** The stretch of street where a rail stands in front of a recessed ledge (`findZone`): the skater is behind that rail there. */
  private zoneFrom = Infinity;
  private zoneTo = -Infinity;
  private zoneAsked = Infinity;
  private zoneDepth = 20;
  private slowMs = 0;
  private runMs = 0;
  // T-35: frame-time record for the run, kept without allocating: a 1 ms histogram (last bucket = 120 ms and over), the worst frame, and the first hitches
  private frameHist = new Uint32Array(121);
  private worstMs = 0;
  private perfFrames = 0;
  private hitches: number[] = [];
  // T-35a: the frame clock as the browser gave it (Phaser hands scenes a 10-frame average), and per 10 s of play how many frames
  // took no step or more than one. Unlike the numbers above these count the run's first second too.
  private rawHist = new Uint32Array(121);
  private rawSum = 0;
  private rawN = 0;
  private rawWorst = 0;
  private rawLate = 0;
  private pace = new Uint16Array(PACE_WINDOWS * PACE_FIELDS);
  private paceMs = 0;
  private paceUsed = 0;
  private paceStill = false;
  private cpu0 = 0;
  private cpuF0 = 0;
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
  private turnAnim = 0;
  private turnTo = false;
  private fakieTag!: Graf;
  private lastCombo = 0;
  private finished = false;
  private rec: Recorder | null = null;
  private seed = 0;
  private replayIn: Generator<Input> | null = null;
  private frozen = false;
  private popN = 0;
  private paused = false;
  /** Tips in a real run for a player who is new to it (UI-11, game/coach.ts). Never with the tutorial, a bot or a replay. */
  private coach: Coach | null = null;
  /** The playable tutorial, when this run is one (started with { tutorial: true }). */
  /** T-24: sprites for sloping and raised street, reused as the ground scrolls by (only on a course with slopes). */
  private slopeImgs: Phaser.GameObjects.Image[] = [];
  private highTiles: Phaser.GameObjects.TileSprite[] = [];
  private wallTiles: Phaser.GameObjects.TileSprite[] = [];
  private wallSlopes: Phaser.GameObjects.Image[] = [];
  /** T-24d: how many of each terrain sprite this frame has placed so far (fields, so placing them needs no closure). */
  private nSlope = 0;
  /** T-41: texture keys of raised street and of a plaza's deck in this city (fields, so a frame builds no string). */
  private highKey = '';
  private deckKey = '';
  private nHigh = 0;
  private nWall = 0;
  /** T-41c: the scenery along a plaza's back (lamp strings, trees): a few sprites, placed each frame like the ground. */
  private decorImgs: Phaser.GameObjects.Image[] = [];
  private decor: { key: string; ox: number; oy: number; unit: number } | null = null;
  private nDecor = 0;
  /** T-41d: the strip along the road that comes and goes (Barcelona's cycle lane), placed each frame like the plaza's scenery. */
  private laneImgs: Phaser.GameObjects.Image[] = [];
  private lane: { key: string; ox: number; oy: number; unit: number } | null = null;
  private nLane = 0;
  /** T-18: the city whose art this run is drawn in. */
  private city!: CityArt;
  /** T-26: the sprites that show pick-ups, the pick-up each one is showing this frame, and the HUD's count of boosts held. */
  private pickImgs: Phaser.GameObjects.Image[] = [];
  private pickAt: (Pickup | null)[] = [];
  private boostIcons: Phaser.GameObjects.Image[] = [];
  private boostNums: Num[] = [];
  /** Stage review (tools/stageshots.mjs): ≥ 0 holds the camera at this height, art px. -1 in play. */
  private camFix = -1;
  /** T-25: how far the camera has climbed, art px (smoothed), and the whole pixels of it everything is drawn with this frame. */
  private camY = 0;
  private cy = 0;
  private dtDraw = 0;
  /** T-23: checkpoint flags and the finish gate, when this run is a stage. */
  private markers: Marker[] = [];
  private tut: Tutorial | null = null;
  private tutKind: ControlKind = 'keys';
  private tutLefty = false;
  private tutTitle!: Graf;
  private tutHow!: Graf;
  private tutStep!: Graf;
  private tutNote: Graf | null = null;
  /**
   * The stage title card, while it is up (game/card.ts). Until it has gone nothing runs: `update` only does the work
   * queued in `prep` (the city's art, then this run's own, one step a frame) and keeps the card's clock.
   */
  private card: StageCard | null = null;
  private prep: (() => void)[] = [];
  private prepN = 0;
  /** ms the card has been up, ms of that when the street stood ready behind it (-1 = not yet), and a tap or key asking to get going. */
  private cardMs = 0;
  private cardT = 0;
  private cardReadyAt = -1;
  private cardSkip = false;
  private cardFrames = 0;
  /** "back" (or ESC) on the card: the menu is on its way and nothing more happens here. */
  private cardBack = false;
  /** ms on the card's clock when the phone was last turned under it (the card then stays CARD_TURN_MS more). */
  private cardTurnAt = -1e9;
  /** For looking at the card (tools): `?card=hold` stops it part-way through the painting, `?card=stay` keeps it up until a tap or a key. */
  private cardMode: string | null = null;
  /** `build()` has run: the world, HUD and controls of this run exist. */
  private built = false;
  private wantTutorial = false;

  constructor() {
    super('game');
  }

  /**
   * `card`: this is a fresh start of whatever SKATE starts (from the menu, or NEXT on the results) — a stage then opens with
   * its title card. A restart of the same run does not pass it.
   */
  create(data?: { tutorial?: boolean; card?: boolean }): void {
    setupCamera(this);
    this.card = null;
    this.built = false;
    this.prep.length = 0;
    this.makeSim(!!data?.tutorial);
    const q = new URLSearchParams(location.search),
      st = this.sim.stage;
    // the title card: for a stage started fresh by a person. A URL that drives the game (the tools, the bot, a replay) gets none unless it asks with ?card
    if (
      data?.card &&
      st &&
      !this.wantTutorial &&
      (q.has('card') || !(q.has('bot') || q.has('replay') || q.has('seed') || q.has('course') || q.has('stage')))
    ) {
      const fresh = !cityReady(this, this.city),
        got = peekProgress(loadSave()).stages[st.id];
      // "back" in its corner, or ESC, is the way out to the menu: the run has not begun, so nothing is recorded and nothing is saved
      const back = (): void => {
        if (!this.card || this.card.going || this.cardBack) return;
        this.cardBack = true;
        this.scene.start('menu');
      };
      this.card = new StageCard(this, st, this.city, starsGot(got), got?.best ?? 0, !!got?.crown, fresh, back);
      this.events.once('shutdown', () => {
        this.card?.destroy();
        this.card = null;
      });
      // behind it, a step a frame: the city's art (already there unless this is the first stage played in it), this skater's frames, the lettering, the hills — then the run itself
      for (const step of textureSteps(this, this.city)) this.prep.push(step[1]);
      this.prep.push(
        () => warmSkater(this, this.skater.id),
        () => this.warmCalls(),
        () => {
          if (this.sim.level.terrain.length) terrainTextures(this, this.sim.level.terrain, this.city, false);
        },
      );
      // ER-P1: every rail, ledge, shop and block the stage has — a building a step, the small things ten at a time
      this.prep.push(...this.featureSteps(), () => this.build());
      this.prepN = this.prep.length;
      this.cardMs = 0;
      this.cardT = performance.now();
      this.cardReadyAt = -1;
      this.cardSkip = false;
      this.cardBack = false;
      this.cardTurnAt = -1e9;
      this.cardFrames = 0;
      this.cardMode = q.get('card');
      // a tap or a key gets going once the street is ready (not the press that brought the card up, nor a key held down)
      // (the "back" sticker hears its tap first, so a tap on it never also starts the run)
      const skip = (): void => {
        if (this.card && !this.cardBack && this.cardReadyAt >= 0 && this.cardMs > 350) this.cardSkip = true;
      };
      this.input.on('pointerdown', skip);
      this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
        if (e.repeat) return;
        if (e.key === 'Escape') back();
        else skip();
      });
      return;
    }
    this.build();
  }

  /**
   * ER-P1: the steps that paint a stage's feature textures before the run (a stage is whole from the start, so nothing is
   * left to paint as it scrolls in). Empty on every other course, which paints as it goes and lets go behind it, as before.
   * Painting is idempotent: a retry of the same stage finds them all there.
   */
  private featureSteps(): (() => void)[] {
    const lv = this.sim.level,
      steps: (() => void)[] = [];
    this.stageArt = !!this.sim.stage;
    if (!this.stageArt) {
      steps.push(() => stageTextures(this, ''));
      return steps;
    }
    let sum = 0;
    for (const f of lv.features) sum += f.x + 3 * f.w + f.h;
    const tag = `${this.city.sfx}:${this.sim.stage!.id}:${lv.features.length}:${Math.round(sum)}`;
    steps.push(() => stageTextures(this, tag));
    let few: Feature[] = [];
    const flush = (): void => {
      if (!few.length) return;
      const batch = few;
      few = [];
      steps.push(() => {
        for (const f of batch) featureTexture(this, f, this.city, true, lv.stairOf(f));
      });
    };
    for (const f of lv.features) {
      if (f.skin === 'awning' || f.skin === 'fireescape') steps.push(() => void featureTexture(this, f, this.city, true));
      else if (few.push(f) >= 10) flush();
    }
    flush();
    return steps;
  }

  /** The run's rules, before anything is drawn: which skater, course and stage, the recorder or the replay. */
  private makeSim(tutorial: boolean): void {
    const save = loadSave(),
      q = new URLSearchParams(location.search);
    this.skater = skaterById(save.skaterId);
    this.bot = q.has('bot');
    this.botClimbs = q.get('bot') === 'climb'; // ?bot=climb: the autoplayer that goes up every line it can (T-29a)
    const seed = q.has('seed') ? Number(q.get('seed')) : (Math.random() * 2 ** 32) >>> 0;
    this.seed = seed;
    this.frozen = false;
    const wantTutorial = (this.wantTutorial = tutorial && !this.bot && !playback);
    this.tut = null;
    this.coach = null;
    this.tutNote = null;
    this.demoT = -1;
    // ?course=stacks picks a course for tools; otherwise it is the one chosen on the menu
    const asked = q.get('course'),
      picked =
        asked === 'stacks' || asked === 'street' || asked === 'stage' || asked === 'slopes' || asked === 'steps' || asked === 'plaza'
          ? asked
          : save.course;
    // which stage, when the course is one: ?stage=atx1 for tools, otherwise the one picked on the menu (an id this build does not know plays the first stage)
    this.sim = new Sim({
      seed,
      skater: this.skater,
      playerLevel: levelForXp(peekProgress(save).xp),
      longRail: q.has('rail'),
      course: wantTutorial ? 'tutorial' : picked,
      stage: q.get('stage') ?? save.stage,
    });
    // every human run is recorded (see core/replay.ts); ?replay=<file> plays one back instead
    this.rec = this.bot || playback || wantTutorial ? null : new Recorder();
    this.replayIn = null;
    if (playback) {
      // play it back under the settings it was recorded with, then restore ours
      const mine = { ...CFG };
      Object.assign(CFG, recordedTuning(playback.cfg));
      this.events.once('shutdown', () => Object.assign(CFG, mine));
      this.skater = skaterById(playback.skaterId);
      // ER-A1: a recording of another ruleset still plays, but not as it was skated (its rules are in the tag v0.30.0)
      if (!replayable(playback)) console.warn('this recording is from another ruleset: what plays here is not the run as it was skated');
      this.sim = simFor(playback);
      this.replayIn = inputsOf(playback);
      // ?at=12.5 jumps straight to that second and holds the frame, for looking at one moment
      const at = Number(q.get('at'));
      if (at > 0) {
        while (this.sim.s.t < at) {
          const n = this.replayIn.next();
          if (n.done) break;
          this.sim.step(n.value);
        }
        this.frozen = true;
      }
    }
    this.acc = 0;
    this.sparks = [];
    this.finished = false;
    this.lives = [];
    this.feats = new Map();
    this.featList = [];
    this.landT = 0;
    this.lastCombo = 0;
    this.markers = [];
    this.pickImgs = [];
    this.pickAt = [];
    this.slopeImgs = [];
    this.highTiles = [];
    this.decorImgs = [];
    this.decor = null;
    this.laneImgs = [];
    this.lane = null;
    this.wallTiles = [];
    this.wallSlopes = [];

    // tools only (T-24d's test): a page may hand the scene a terrain to draw in place of the level's own, before anything is built from it
    const hill = (window as unknown as { __sk8terrain?: Slope[] }).__sk8terrain;
    if (hill) this.sim.level.terrain = hill;
    // the stage's city decides the art; ?city=atx (tools) dresses any course in a city's art
    // …and the stage's hour decides how it is lit (T-40); ?time=night lights any course for a tool
    this.city = cityArt(
      q.get('city') ?? this.sim.stage?.city ?? (this.sim.level.course === 'plaza' ? 'bcn' : undefined), // T-41c: the plaza test course is Barcelona's
      q.get('time') ?? this.sim.stage?.time,
    );
    this.camFix = -1;
  }

  /** Every call-out this run can show, drawn now so that showing one mid-run only swaps a texture. */
  private warmCalls(): void {
    for (const t of TRICK_LIST) {
      warm(this, t.name.toUpperCase(), CALL[t.type]);
      warm(this, `FAKIE ${t.name.toUpperCase()}`, CALL[t.type]);
    }
    for (const t of Object.values(BAIL_TEXT)) warm(this, t, CALL.bail);
    warm(this, 'GO!', CALL.air);
  }

  /** Everything this run draws and listens with: the world, the HUD, the controls. Nothing is made after this. */
  private build(): void {
    const save = loadSave(),
      q = new URLSearchParams(location.search),
      wantTutorial = this.wantTutorial;
    // ER-P1: with no title card to paint behind (a tool, a replay), a stage's features are still painted before the run, not during it
    for (const step of this.featureSteps()) step();
    this.bg = new World(this, this.city);
    this.shadow = this.bg.add(this.add.image(PLAYER_X, GROUND, 'shadow').setAlpha(0.45).setDepth(15));
    warmSkater(this, this.skater.id);
    this.player = this.bg.add(
      this.add
        .image(PLAYER_X, GROUND, skaterTex(this, this.skater.id, 'roll0'))
        .setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1 - BODY) / SPRITE.frame)
        .setDepth(20),
    );
    this.fx = this.bg.add(this.add.graphics().setDepth(30)); // pixel sparks: part of the world
    this.gfx = this.add.graphics().setDepth(50); // balance meter: sharp UI
    this.deck = this.add.graphics().setDepth(95);

    // where each of these sits is set in placeHud(), so the layout can change with the window (T-33)
    this.scoreLabel = graf(this, 0, 0, 'score', { size: 9, fill: PAL.white, angle: -4 });
    this.scoreText = num(
      this,
      0,
      0,
      { font: 'spray', size: 26, fill: [PAL.yellow, PAL.orange], block: PAL.magenta, outlineWidth: 6 },
      0,
      '0123456789',
    );
    // T-26: a life picked up shows as one more wheel, so there are wheels enough for every life this stage can hand out
    const lv = this.sim.level,
      spare = lv.pickups.reduce((n, p) => n + (p.kind === 'life' ? 1 : 0), 0);
    for (let i = 0; i < Math.min(10, Math.max(CFG.lives + spare, lv.pickups.length ? 5 : 0)); i++)
      this.lives.push(this.add.image(0, 0, 'wheel').setDepth(100));
    this.boostIcons = [];
    this.boostNums = [];
    if (lv.pickups.length) {
      pickupTextures(this);
      for (let i = 0; i < PICKUP_POOL; i++) {
        this.pickImgs.push(this.bg.add(this.add.image(0, 0, PICKUP_KEYS.life[0]).setDepth(12).setVisible(false)));
        this.pickAt.push(null);
      }
      for (const k of ['balance', 'air'] as const) {
        this.boostIcons.push(this.add.image(0, 0, PICKUP_KEYS[k][0]).setDepth(100).setVisible(false));
        this.boostNums.push(
          num(this, 0, 0, { font: 'spray', size: 14, fill: PAL.white, block: PAL.ink, outlineWidth: 4 }, 0, 'x0123456789').setVisible(
            false,
          ),
        );
      }
      for (const t of Object.values(PICKUP_TEXT)) warm(this, t, CALL.air);
    }
    this.comboNames = graf(this, 0, 0, '', { size: 11, fill: PAL.white, align: 'center', ephemeral: true }).setOrigin(0.5, 1);
    this.comboTotal = num(
      this,
      0,
      0,
      { font: 'spray', size: 24, fill: PAL.white, block: PAL.ink, angle: -2, outlineWidth: 6 },
      0.5,
      '0123456789x',
    );
    this.frame = 0;
    this.slowMs = 0;
    this.runMs = 0;
    this.zoneTo = -Infinity; // asked afresh on the first frame
    this.zoneAsked = Infinity;
    this.frameHist.fill(0);
    this.worstMs = 0;
    this.perfFrames = 0;
    this.hitches.length = 0;
    this.rawHist.fill(0);
    this.rawSum = this.rawN = this.rawWorst = this.rawLate = 0;
    this.pace.fill(0);
    this.paceMs = 0;
    this.paceUsed = 0;
    this.paceStill = false;
    this.cpu0 = uiPerf.cpuMs;
    this.cpuF0 = uiPerf.frames;
    this.fpsEl = q.has('fps') ? document.getElementById('fps') : null;

    this.warmCalls();
    this.fakieTag = graf(this, 0, 0, 'FAKIE', { font: 'piece', size: 14, fill: [PAL.cyan, PAL.green], block: PAL.ink, angle: -5 });
    this.fakieTag.img.setVisible(false);
    this.markers = [];
    if (this.sim.stage) this.buildStage();
    this.camY = 0;
    this.cy = 0;
    const endless = lv.course === 'slopes',
      // T-41: PLAZA lays its ground as it goes too, but the same shapes at the same places every lap: one lap's worth is all of it
      ter = lv.course === 'plaza' ? plazaLap() : lv.terrain;
    if (endless || ter.length) {
      // the wall stands on the ground, so here it is drawn in strips at the ground's height, not as one band
      this.bg.ownWall = false;
      // T-24d: every slope this level has is drawn now (a stage's terrain is whole from the start); nothing is left for mid-run
      terrainTextures(this, ter, this.city, endless);
      // one sprite per slope that can be on screen at once, and a strip of wall and of raised street for each flat between them.
      // The slopes course has at most a couple in view; a stage's hills are made of short stretches, so count them
      const reach = MAX_W / K + 96;
      let most = 3;
      for (let i = 0; i < ter.length; i++) {
        let n = 1;
        while (i + n < ter.length && ter[i + n].x < ter[i].x + ter[i].w + reach) n++;
        if (n > most) most = n;
      }
      const wallKey = cityKey('wall', this.city),
        highKey = (this.highKey = streetHighKey(this.city));
      this.deckKey = plazaKey(this.city);
      this.decor = ter.some(sl => sl.plaza) ? plazaDecorTexture(this, this.city) : null;
      this.lane = laneTexture(this, this.city);
      if (this.lane)
        for (let i = 0, n = Math.ceil(MAX_W / this.lane.unit) + 2; i < n; i++)
          this.laneImgs.push(this.bg.add(this.add.image(0, 0, this.lane.key).setOrigin(0).setDepth(-0.4).setVisible(false)));
      if (this.decor)
        for (let i = 0, n = Math.ceil(MAX_W / this.decor.unit) + 2; i < n; i++)
          this.decorImgs.push(this.bg.add(this.add.image(0, 0, this.decor.key).setOrigin(0).setDepth(1).setVisible(false)));
      for (let i = 0; i < most + 1; i++) {
        this.wallTiles.push(this.bg.add(this.add.tileSprite(0, 0, MAX_W, WALL_H, wallKey).setOrigin(0).setDepth(-2).setVisible(false)));
        this.highTiles.push(this.bg.add(this.add.tileSprite(0, 0, MAX_W, STREET_H, highKey).setOrigin(0).setDepth(-0.5).setVisible(false)));
      }
      for (let i = 0; i < most; i++) {
        this.wallSlopes.push(this.bg.add(this.add.image(0, 0, wallKey).setOrigin(0).setDepth(-2).setVisible(false)));
        this.slopeImgs.push(this.bg.add(this.add.image(0, 0, highKey).setOrigin(0).setDepth(-0.5).setVisible(false)));
      }
    }

    this.ctl = new InputController(this, () => this.sim.s.mode, save.tilt, save.lefty);
    if (this.card) this.ctl.hidePads(); // behind the title card the touch pads wait for the run (they showed faintly through it): startRun puts them back
    if (wantTutorial) this.startTutorial(save.lefty);
    // UI-11: a person's real run is coached while there is something left to say to them (game/coach.ts); ?coach shows it to a tool
    else if ((!this.bot && !playback && coachDue(loadCoach())) || new URLSearchParams(location.search).has('coach'))
      this.startCoach(save.lefty);
    this.placeHud();
    this.showHeld();
    // pause: the ❙❙ button, P or ESC, and by itself when the page loses focus (never for the bot: tools must not stall)
    this.paused = false;
    const pause = () => this.pauseRun();
    this.input.keyboard?.on('keydown-ESC', pause);
    this.input.keyboard?.on('keydown-P', pause);
    const away = () => {
      if (document.hidden && !this.bot) this.pauseRun();
    };
    document.addEventListener('visibilitychange', away);
    this.events.once('shutdown', () => {
      document.removeEventListener('visibilitychange', away);
      bindPause(null);
    });
    this.input.keyboard?.on('keydown-F', () => {
      if (!this.card) this.rec?.mark();
    });
    // the pause and flag buttons belong to a run that is under way: behind the title card they wait for it to go (startRun)
    this.built = true;
    if (!this.card) this.bindRun();
    this.events.once('shutdown', () => {
      sfx.hush();
      bindFlag(null);
      if (!this.finished && this.rec && this.rec.length > 180) void saveRun(this.snapshot());
      if (!this.stageArt) for (const { f } of this.feats.values()) dropFeatureTexture(this, f, this.city);
    });
    this.input.keyboard?.on('keydown-M', () => {
      const sv = loadSave();
      sv.mute = !sv.mute;
      writeSave(sv);
      sfx.setMuted(sv.mute);
    });
  }

  /** Show the pause and flag buttons and give them this run. */
  private bindRun(): void {
    bindPause(() => this.pauseRun());
    bindFlag(this.rec ? () => this.rec?.mark() : null);
  }

  // ---- the stage title card ---------------------------------------------------
  /**
   * A frame with the title card up. The first two only show it; then one queued step a frame until the run is built and
   * standing behind it; then it waits for its minimum time or a tap, and fades. The sim does not step and nothing is recorded.
   * A hidden page stops the clock, so the run can never start in the background.
   */
  private cardFrame(deltaMs: number): void {
    const c = this.card!;
    if (this.cardBack) return;
    // by the clock, not the engine's frame time (which is smoothed and capped): a slow frame of painting counts in full, a spell in the background does not
    const now = performance.now(),
      dt = now - this.cardT;
    this.cardT = now;
    if (document.hidden) return;
    this.cardMs += Math.min(dt, 1000);
    // the window changed shape (the phone was turned): lay the card, and whatever is built behind it, out again, and give them a moment more to read it
    if (++this.cardFrames % 15 === 0 && viewStale() && !c.going) {
      setupCamera(this);
      if (this.built) {
        this.bg.fit();
        this.placeHud();
        this.ctl.relayout();
        this.ctl.hidePads();
      }
      c.layout();
      this.cardSkip = false;
      this.cardTurnAt = this.cardMs;
    }
    if (this.cardFrames <= 2 || (this.cardMode === 'hold' && this.prep.length === this.prepN - 3)) return;
    if (this.prep.length) {
      this.prep.shift()!();
      c.progress(1 - this.prep.length / this.prepN);
      if (!this.prep.length) {
        this.cardReadyAt = this.cardMs;
        c.ready();
      } else return;
    }
    // the street at the start line, as the run will first show it (the camera settles now, not in the run's first frames)
    this.dtDraw = Math.min(deltaMs, 100) / 1000;
    this.draw();
    if (
      !c.going &&
      (this.cardSkip ||
        (this.cardMode !== 'stay' && this.cardMs >= Math.max(CARD_MIN_MS, this.cardReadyAt + 450, this.cardTurnAt + CARD_TURN_MS)))
    )
      c.leave(() => this.startRun());
  }
  /** The card has gone: this is the run's first moment. */
  private startRun(): void {
    this.card?.destroy();
    this.card = null;
    this.ctl.relayout(); // the touch pads, hidden behind the card, are drawn again (nothing if this screen has none)
    this.ctl.reset();
    this.acc = 0;
    this.bindRun();
    this.popup('GO!', 'air');
  }

  update(_t: number, deltaMs: number): void {
    if (this.card) {
      this.cardFrame(deltaMs);
      return;
    }
    this.frame++;
    // frame pacing stats: drives the ?fps readout and the auto quality step-down
    this.frameMs += (deltaMs - this.frameMs) * 0.05;
    const counted = !document.hidden && deltaMs < 250 && this.sim.s.mode !== 'over';
    if (counted) {
      this.runMs += deltaMs;
      if (deltaMs > 22) this.slowMs += deltaMs;
      // the first second is the scene settling in, not play
      if (this.frame > 60) {
        this.perfFrames++;
        this.frameHist[Math.min(120, Math.round(deltaMs))]++;
        if (deltaMs > this.worstMs) this.worstMs = deltaMs;
        if (deltaMs > 33 && this.hitches.length < 60) this.hitches.push(Math.round(this.sim.s.t * 10) / 10, Math.round(deltaMs));
      }
    }
    if (this.frame % 20 === 0) {
      if (this.fpsEl)
        this.fpsEl.textContent = `${(1000 / this.frameMs).toFixed(0)} fps · ${this.frameMs.toFixed(1)} ms · Z${Z} · ${AW}×${AH} ×${V.s.toFixed(2)} · boot ${uiPerf.bootMs.toFixed(0)} ms`;
      // T-33: the window changed shape (phone turned, browser bar came or went): lay the picture out again, the run carries on
      if (!this.finished && viewStale()) this.relayout();
    }
    if (this.demoT >= 0) {
      this.demoFrame(Math.min(deltaMs, 100) / 1000);
      return;
    }
    // T-35b: a frame that is one step long to within the clock's noise is one step, not 0.99 or 1.01 of one
    this.acc += snapDelta(Math.min(deltaMs, 100) / 1000, CFG.dt, CFG.frameSnapMs);
    this.dtDraw = Math.min(deltaMs, 100) / 1000;
    const phase = this.acc / CFG.dt;
    let steps = 0;
    while (this.acc >= CFG.dt) {
      this.acc -= CFG.dt;
      steps++;
      if (this.frozen) {
        this.acc = 0;
        break;
      }
      let input: Input;
      if (this.replayIn) {
        const n = this.replayIn.next();
        if (n.done) {
          this.frozen = true;
          break;
        }
        input = n.value;
      } else
        input = this.bot
          ? this.botClimbs
            ? climberInput(this.sim)
            : botInput(this.sim)
          : this.rec && !this.finished
            ? this.rec.push(this.ctl.sample())
            : this.ctl.sample(); // the recording ends at the finish line
      const ev = this.sim.step(input);
      for (const e of ev) this.onEvent(e);
      if (this.tut) for (const e of this.tut.step(this.sim, ev)) this.onTutorial(e);
      else if (this.coach) this.coachStep(ev);
      if (this.demoT >= 0) {
        this.acc = 0; // UI-12: the run holds still from this step until the demo has played
        break;
      }
      this.stepSparks();
      if (this.landT > 0) this.landT -= CFG.dt;
      if (this.pushAnim > 0) this.pushAnim -= CFG.dt;
      if (this.turnAnim > 0) this.turnAnim -= CFG.dt;
    }
    if (counted && !this.frozen) this.paceFrame(steps, phase);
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
    if (!this.built) return []; // behind the title card, before the run is built, there is no world to be wrong
    const bad: string[] = [],
      s = this.sim.s,
      camW = s.x - PLAYER_X / K,
      live = new Set(this.sim.level.features);
    const onScreen = (o: {
      x: number;
      y: number;
      displayWidth: number;
      displayHeight: number;
      originX: number;
      originY: number;
    }): boolean => {
      const l = o.x - o.displayWidth * o.originX,
        t = o.y - o.displayHeight * o.originY;
      return l < V.ww && l + o.displayWidth > 0 && t < V.wt + V.wh && t + o.displayHeight > V.wt;
    };
    for (const e of this.feats.values()) {
      if (!e.img.visible || !onScreen(e.img)) continue;
      const want = Math.floor((e.f.x - camW) * K) - e.ox;
      if (!live.has(e.f)) bad.push(`sprite for a ${e.f.kind} that is no longer in the level is on screen at x=${Math.round(e.img.x)}`);
      else if (Math.abs(e.img.x - want) > 1)
        bad.push(`${e.f.kind} #${e.f.id} is drawn at x=${Math.round(e.img.x)} but belongs at x=${want}`);
    }
    for (const m of this.markers)
      for (const o of [m.img, m.pal]) {
        if (!o.visible || !onScreen(o)) continue;
        const want = Math.floor((m.wx - camW) * K);
        if (Math.abs(o.x - want) > 120) bad.push(`stage marker for x=${m.wx} is drawn at x=${Math.round(o.x)} but belongs near x=${want}`);
      }
    // T-26: every pick-up sprite showing must be showing a pick-up that is still there to take, where that pick-up is
    for (let i = 0; i < this.pickImgs.length; i++) {
      const o = this.pickImgs[i],
        p = this.pickAt[i];
      if (!o.visible || !onScreen(o)) continue;
      if (!p || p.taken || !this.sim.level.pickups.includes(p))
        bad.push(`a pick-up sprite is on screen at x=${Math.round(o.x)} with nothing to pick up there`);
      else if (Math.abs(o.x - Math.floor((p.x - camW) * K)) > 1 || Math.abs(o.y - this.pickupY(p)) > 4)
        bad.push(
          `pick-up #${p.id} is drawn at ${Math.round(o.x)},${Math.round(o.y)} but belongs at ${Math.floor((p.x - camW) * K)},${this.pickupY(p)}`,
        );
    }
    // T-24d: ground sprites are placed afresh every frame; one that is showing must be one this frame placed
    for (let i = 0; i < this.slopeImgs.length; i++)
      if ((this.slopeImgs[i].visible || this.wallSlopes[i].visible) && i >= this.nSlope)
        bad.push('a slope sprite nothing placed this frame is showing');
    const feet = GROUND + this.cy - s.y * K;
    if (s.mode !== 'over' && (feet < V.wt - 40 || feet > V.wt + V.wh + 8))
      bad.push(`the skater's feet are off screen (y=${Math.round(feet)})`);
    if (this.cy < 0 || this.cy > CAM_MAX) bad.push(`camera height ${this.cy} is out of range`);
    return bad;
  }

  // ---- slopes (T-24) ---------------------------------------------------------
  /**
   * The street tile underneath always draws street level. On top of it: a sheared tile for each slope on screen, and a
   * raised strip of street for each stretch between a climb and the next drop. Only two heights exist so far.
   */
  private drawTerrain(camW: number): void {
    const lv = this.sim.level,
      ter = lv.terrain,
      sy = STREET_TOP + this.cy;
    let elev = lv.elevBehind,
      from = -1e9,
      open = true,
      pz = ter.length > 0 && !!ter[0].stair; // T-41c: the flat being drawn follows a plaza's ramp, so it is the plaza's deck
    this.nSlope = 0;
    this.nHigh = 0;
    this.nWall = 0;
    this.nDecor = 0;
    this.nLane = 0;
    // T-24d: any run of slopes, of any lengths and gradients, one after another or with flats between: a flat is a strip of
    // wall and (when raised) of street at its height; a slope is its own sheared street and the piece of wall standing on it
    for (let i = 0; i < ter.length; i++) {
      const sl = ter[i];
      if (sl.x > from) this.drawFlat(camW, from, sl.x, elev, pz && elev > 0);
      pz = !!sl.plaza;
      const x = Math.floor((sl.x - camW) * K);
      if (x >= V.ww) {
        open = false;
        break;
      }
      elev = sl.y1;
      from = sl.x + sl.w;
      if (Math.floor((from - camW) * K) <= 0 || this.nSlope >= this.slopeImgs.length) continue;
      const a = slopeArt(this, sl, this.city),
        wall = this.wallSlopes[this.nSlope],
        img = this.slopeImgs[this.nSlope++];
      if (wall.texture.key !== a.wall) wall.setTexture(a.wall);
      if (img.texture.key !== a.street) img.setTexture(a.street);
      wall.setPosition(x, sy - WALL_H - a.hi).setVisible(true);
      img.setPosition(x, sy - a.hi).setVisible(true);
    }
    if (open) this.drawFlat(camW, from, 1e9, elev);
    // T-28: a sprite this frame did not place is hidden, and the world layer leaves hidden things out
    for (let i = this.nSlope; i < this.slopeImgs.length; i++) {
      this.slopeImgs[i].setVisible(false);
      this.wallSlopes[i].setVisible(false);
    }
    for (let i = this.nHigh; i < this.highTiles.length; i++) this.highTiles[i].setVisible(false);
    for (let i = this.nDecor; i < this.decorImgs.length; i++) this.decorImgs[i].setVisible(false);
    for (let i = this.nLane; i < this.laneImgs.length; i++) this.laneImgs[i].setVisible(false);
    for (let i = this.nWall; i < this.wallTiles.length; i++) this.wallTiles[i].setVisible(false);
  }
  /**
   * The wall stands on the ground: along a flat from world x `a` to `b` at height `e` it is a level strip at that height
   * (on a slope, a piece of the same wall cut on the tilt, T-24a), and raised street is the street tile with more road under it.
   */
  private drawFlat(camW: number, a: number, b: number, e: number, plaza = false): void {
    const x0 = Math.max(0, Math.floor((a - camW) * K)),
      x1 = Math.min(V.ww, Math.floor((b - camW) * K));
    if (x1 <= x0) return;
    const up = Math.round(e * K),
      sy = STREET_TOP + this.cy,
      scroll = Math.floor(camW * K) + x0,
      wall = this.wallTiles[this.nWall];
    if (wall) {
      this.nWall++;
      wall
        .setPosition(x0, sy - WALL_H - up)
        .setSize(x1 - x0, WALL_H)
        .setVisible(true);
      wall.tilePositionX = scroll;
    }
    const high = up > 0 ? this.highTiles[this.nHigh] : undefined;
    if (high) {
      this.nHigh++;
      const key = plaza ? this.deckKey : this.highKey;
      if (high.texture.key !== key) high.setTexture(key);
      high
        .setPosition(x0, sy - up)
        .setSize(x1 - x0, STREET_H + up)
        .setVisible(true);
      high.tilePositionX = scroll;
    }
    // T-41d: the road's lane strip, in stretches (two blocks in five, three pictures to a block, on the world's own grid so it
    // never moves), and only where a whole picture lies on level road: under a plaza the road is the street's, on a hill's top it is up there
    const ln = this.lane;
    if (ln) {
      const cam = Math.floor(camW * K),
        lo = Math.max(Math.ceil((Math.max(a, -1e6) * K) / ln.unit), Math.floor(cam / ln.unit)),
        hi = Math.min(Math.floor((Math.min(b, 1e9) * K) / ln.unit) - 1, Math.floor((cam + V.ww) / ln.unit));
      for (let u = lo; u <= hi && this.nLane < this.laneImgs.length; u++) {
        if (u < 0 || (Math.floor(u / 3) * 7 + 3) % 5 > 1) continue;
        this.laneImgs[this.nLane++].setPosition(u * ln.unit - cam - ln.ox, (plaza ? sy : sy - up) + ln.oy).setVisible(true);
      }
    }
    // T-41c: a plaza's scenery stands along its back, whole pictures only, the same distance in from each end
    const dec = this.decor;
    if (plaza && dec && a > -1e8 && b < 1e8) {
      const a0 = Math.round(a * K),
        n = Math.floor((Math.round(b * K) - a0 - 2 * PLAZA_EDGE) / dec.unit),
        first = a0 + ((Math.round(b * K) - a0 - n * dec.unit) >> 1),
        cam = Math.floor(camW * K);
      for (let i = 0; i < n && this.nDecor < this.decorImgs.length; i++) {
        const x = first + i * dec.unit - cam;
        if (x > V.ww || x + dec.unit + 4 < 0) continue;
        this.decorImgs[this.nDecor++].setPosition(x - dec.ox, sy + 3 - up - dec.oy).setVisible(true);
      }
    }
  }

  // ---- pick-ups (T-26) ---------------------------------------------------------
  /** Art y of a pick-up's middle before it bobs. Its height is measured from street level, like the skater's (core/sim.ts `collect`). */
  private pickupY(p: Pickup): number {
    return GROUND + this.cy - Math.round(p.y * K) - 14;
  }
  /** Floating tokens: each bobs on its own beat and twinkles through its frames. One taken, or off screen, has no sprite. */
  private drawPickups(camW: number): void {
    const ps = this.sim.level.pickups,
      imgs = this.pickImgs;
    let n = 0;
    for (let i = 0; i < ps.length && n < imgs.length; i++) {
      const p = ps[i],
        x = Math.floor((p.x - camW) * K);
      if (x > V.ww + 20) break; // pick-ups are sorted by x
      if (x < -20 || p.taken) continue;
      this.pickAt[n] = p;
      imgs[n++]
        .setTexture(PICKUP_KEYS[p.kind][((this.frame >> 3) + p.id) & 3])
        .setPosition(x, this.pickupY(p) + BOB[((this.frame >> 1) + p.id * 7) & 31])
        .setVisible(true);
    }
    for (; n < imgs.length; n++) {
      imgs[n].setVisible(false);
      this.pickAt[n] = null;
    }
  }
  /** The HUD's wheels (one per life, more than three once a life has been picked up) and the boosts held. Called when something changes, not per frame. */
  private showHeld(): void {
    const s = this.sim.s;
    if (!this.tut)
      for (let i = 0; i < this.lives.length; i++) {
        const on = i < s.lives;
        this.lives[i]
          .setVisible(on || i < CFG.lives)
          .setAlpha(on ? 1 : 0.25)
          .setTint(on ? 0xffffff : 0x555577);
      }
    for (let i = 0; i < this.boostIcons.length; i++) {
      const n = i ? s.boosts.air : s.boosts.balance;
      this.boostIcons[i].setVisible(n > 0 && !this.reviewing);
      this.boostNums[i].setVisible(n > 0 && !this.reviewing);
      if (n > 0) this.boostNums[i].setText(n > 9 ? 'x9' : X_N[n]);
    }
    this.placeBoosts();
  }
  /** The boosts sit under the lives, right to left, closing up when only one kind is held. */
  private placeBoosts(): void {
    let x = AW - V.safeR - 34;
    for (let i = this.boostIcons.length - 1; i >= 0; i--) {
      if (!this.boostIcons[i].visible) continue;
      this.boostIcons[i].setPosition(x - 13, 47 + V.safeT);
      this.boostNums[i].setPosition(x, 49 + V.safeT);
      x -= 50;
    }
  }

  // ---- stage review (tools/stageshots.mjs) --------------------------------------
  private reviewing = false;
  /**
   * Hold the picture on one place of the level without playing: the left edge of the screen at world art x `artX`, the camera
   * `camY` art px up, the run frozen, HUD off, the skater a ghost standing on the ground for scale. Only tools call this.
   */
  review(artX: number, camY = 0): void {
    const s = this.sim.s,
      lv = this.sim.level;
    this.frozen = true;
    this.reviewing = true;
    this.camFix = Math.max(0, Math.min(CAM_MAX, Math.round(camY)));
    s.x = (artX + PLAYER_X) / K;
    lv.ensure(s.x + 1500);
    s.y = lv.groundY(s.x);
    s.vy = 0;
    s.mode = 'ground';
    s.grind = null;
    s.airTrick = null;
    s.invuln = 0;
    s.fakie = false;
    this.landT = 0;
    this.turnAnim = 0;
    this.pushAnim = 0;
    this.sparks.length = 0;
    this.player.setAlpha(0.5);
    for (const o of [
      this.scoreLabel.img,
      this.scoreText,
      this.comboNames.img,
      this.comboTotal,
      this.fakieTag.img,
      ...this.lives,
      ...this.boostIcons,
      ...this.boostNums,
    ])
      o.setVisible(false);
    this.ctl.hidePads();
    bindPause(null);
    bindFlag(null);
  }

  // ---- stages (T-23) ---------------------------------------------------------
  /** Flags, the finish gate and the crew: everything is drawn here, before the run, so passing a checkpoint only moves sprites. */
  private buildStage(): void {
    const st = this.sim.stage!,
      pals = SKATERS.filter(k => k.id !== this.skater.id);
    const stand = (wx: number, i: number, art: { key: string; ox: number; oy: number }, palDx: number): void => {
      const pal = pals[i % pals.length],
        palKeys: [string, string] = [skaterTex(this, pal.id, 'cheer0'), skaterTex(this, pal.id, 'cheer1')];
      this.markers.push({
        wx,
        ox: art.ox,
        oy: art.oy,
        palDx,
        palKeys,
        passedAt: -99,
        img: this.bg.add(this.add.image(-200, 0, art.key).setOrigin(0).setDepth(7)),
        // the pal stands back on the sidewalk, by the wall: behind every rail and a shade darker
        pal: this.bg.add(
          this.add
            .image(-200, 0, palKeys[0])
            .setOrigin(SPRITE.ox / SPRITE.frame, (SPRITE.gy + 1) / SPRITE.frame)
            .setDepth(7.5)
            .setTint(0xd4d4e6),
        ),
      });
    };
    st.checkpoints.forEach((wx, i) =>
      stand(
        wx,
        i,
        artTexture(this, `cp-flag-${pals[i % pals.length].id}`, () => checkpointFlag(pals[i % pals.length].colors.hair)),
        64,
      ),
    );
    stand(st.length, st.checkpoints.length, artTexture(this, 'finish-gate', finishGate), 58);
    for (const t of ['CHECKPOINT!', 'BACK TO THE CHECKPOINT', 'BACK TO THE START'])
      warm(this, t, t === 'CHECKPOINT!' ? CALL.air : CALL.grind);
  }
  private drawStage(camW: number): void {
    const s = this.sim.s,
      st = this.sim.stage!;
    for (const m of this.markers) {
      const x = Math.floor((m.wx - camW) * K),
        on = x > -120 && x < V.ww + 120;
      m.img.setVisible(on);
      m.pal.setVisible(on);
      if (!on) continue;
      const gy = GROUND + this.cy - Math.round(this.sim.level.baseY(m.wx) * K); // on a hill, the flag stands on the hill
      m.img.setPosition(x - m.ox, gy - m.oy - 4);
      // the pal watches you come, goes wild as you arrive, and turns to watch you go
      const hyped = (s.x < m.wx && m.wx - s.x < 260) || s.t - m.passedAt < 1.6,
        beat = Math.floor(s.t * (hyped ? 7 : 2.5)) % 2;
      m.pal
        .setTexture(m.palKeys[beat])
        .setFlipX(s.x < m.wx)
        .setPosition(x + m.palDx, gy - 5 - (hyped && beat ? 3 : 0));
    }
    if (this.reviewing) return;
    // how far along: a strip on the road with a pip per checkpoint and a marker for you
    const g = this.gfx,
      x0 = AW / 2 - 110,
      w = 220,
      y = V.gh - 8,
      at = Math.min(1, Math.max(0, s.x / st.length));
    g.fillStyle(PAL.ink, 0.8).fillRoundedRect(x0 - 3, y - 3, w + 6, 8, 4);
    g.fillStyle(PAL.steel, 0.5).fillRect(x0, y, w, 2);
    g.fillStyle(PAL.green, 1).fillRect(x0, y, w * at, 2);
    for (let i = 0; i < st.checkpoints.length; i++)
      g.fillStyle(i <= s.checkpoint ? PAL.green : PAL.white, 1).fillRect(x0 + (w * st.checkpoints[i]) / st.length - 1, y - 2, 2, 6);
    g.fillStyle(PAL.yellow, 1).fillRect(x0 + w - 2, y - 2, 3, 6);
    g.fillStyle(PAL.pink, 1).fillCircle(x0 + w * at, y + 1, 3);
  }

  // ---- tutorial ------------------------------------------------------------
  private static readonly TUT_TITLE: GrafStyle = {
    font: 'piece',
    size: 26,
    fill: [PAL.yellow, PAL.orange],
    block: PAL.ink,
    angle: -2,
    outlineWidth: 6,
    align: 'center',
  };
  private static readonly TUT_HOW: GrafStyle = { size: 12, fill: PAL.white, align: 'center' };
  private static readonly TUT_STEP: GrafStyle = { size: 8, fill: PAL.cyan, align: 'center' };
  /** The balance demo's own line, under the tip (UI-12). */
  private static readonly TUT_NOTE: GrafStyle = { size: 13, fill: PAL.yellow, align: 'center' };
  /** A prompt in two parts ("do this · and this") takes two lines on a screen held upright, where one line had to shrink to fit. Layout only: the words are tutorialText's. */
  private static howLines(how: string, upright: boolean): string {
    return upright ? how.replace(' · ', '\n') : how;
  }
  private startTutorial(lefty: boolean): void {
    this.tutKind = this.ctl.usesPads ? 'pads' : navigator.maxTouchPoints > 0 ? 'zones' : 'keys';
    this.tutLefty = lefty;
    this.tut = new Tutorial(lessonsToSkip(this.tutKind));
    // every prompt is drawn now, so changing lesson mid-run only swaps a texture
    for (const id of LESSONS) {
      const [a, b] = lessonText(id, this.tutKind, lefty);
      warm(this, a, GameScene.TUT_TITLE);
      if (b) {
        warm(this, b, GameScene.TUT_HOW);
        warm(this, GameScene.howLines(b, true), GameScene.TUT_HOW);
      }
    }
    for (let i = 1; i <= this.tut.count; i++) warm(this, `lesson ${i} of ${this.tut.count}`, GameScene.TUT_STEP);
    warm(this, 'NICE!', CALL.air);
    warm(this, 'TRY AGAIN', CALL.grind);
    this.tutStep = graf(this, 0, 0, '', GameScene.TUT_STEP).setOrigin(0.5, 0);
    this.tutTitle = graf(this, 0, 0, '', GameScene.TUT_TITLE).setOrigin(0.5, 0);
    this.tutHow = graf(this, 0, 0, '', GameScene.TUT_HOW).setOrigin(0.5, 0);
    for (const l of this.lives) l.setVisible(false); // nothing costs a life in here
  }
  // ---- coaching in a real run (UI-11) ----------------------------------------
  /** The tips use the tutorial's own lettering and place: one line of title, one of what to press. */
  private startCoach(lefty: boolean): void {
    this.tutKind = this.ctl.usesPads ? 'pads' : navigator.maxTouchPoints > 0 ? 'zones' : 'keys';
    this.tutLefty = lefty;
    this.coach = new Coach(loadCoach());
    // every tip is drawn now, so showing one mid-run only swaps a texture
    for (const id of TIPS) {
      const [a, b] = tipText(id, this.tutKind, lefty);
      warm(this, a, GameScene.TUT_TITLE);
      warm(this, b, GameScene.TUT_HOW);
      warm(this, GameScene.howLines(b, true), GameScene.TUT_HOW);
    }
    warm(this, DEMO_WATCH, GameScene.TUT_NOTE);
    warm(this, DEMO_NOW[this.tutKind], GameScene.TUT_NOTE);
    this.tutNote = graf(this, 0, 0, '', GameScene.TUT_NOTE).setOrigin(0.5, 0);
    this.tutStep = graf(this, 0, 0, '', GameScene.TUT_STEP).setOrigin(0.5, 0);
    this.tutTitle = graf(this, 0, 0, '', GameScene.TUT_TITLE).setOrigin(0.5, 0);
    this.tutHow = graf(this, 0, 0, '', GameScene.TUT_HOW).setOrigin(0.5, 0);
  }
  // ---- the balance demo (UI-12) ----------------------------------------------
  /** Seconds into the demo (-1: none), and where it has put the needle. The sim is not stepped while it plays, so a recording never knows. */
  private demoT = -1;
  private demoB = 0;
  /**
   * The needle's path: [seconds, where it is, the button held to bring it there (-1 left, 1 right, 0 none)]. It drifts to one side
   * and the opposite button brings it back, then the other side, and it ends where the player's own balance really stands.
   */
  // prettier-ignore
  private static readonly DEMO: readonly (readonly [number, number, number])[] = [
    [0, 0, 0], [0.5, 0, 0], [1.3, 0.72, 0], [2.0, 0.05, -1], [2.3, 0, 0], [3.1, -0.72, 0], [3.8, -0.05, 1], [4.1, 0, 0],
  ];
  private static readonly DEMO_LEN = 4.1;
  /** After the demo the run waits this long for a balance button before it rolls on by itself. */
  private static readonly DEMO_WAIT = 3;
  private demoFrame(dt: number): void {
    const D = GameScene.DEMO,
      was = this.demoT;
    this.demoT += dt;
    const t = this.demoT;
    let i = 1;
    while (i < D.length - 1 && D[i][0] < t) i++;
    const a = D[i - 1],
      b = D[i],
      k = Phaser.Math.Clamp((t - a[0]) / (b[0] - a[0]), 0, 1),
      real = this.sim.s.balance;
    // ease in and out of each leg, and settle on the real needle at the end so nothing jumps when the run rolls on
    const e = k * k * (3 - 2 * k),
      to = i === D.length - 1 ? real : b[1];
    this.demoB = a[1] + (to - a[1]) * e;
    const press = t < GameScene.DEMO_LEN ? b[2] : 0;
    this.ctl.hint(press < 0 ? PAD_LEFT : press > 0 ? PAD_RIGHT : -1);
    if (was < GameScene.DEMO_LEN && t >= GameScene.DEMO_LEN) {
      this.tutNote!.setText(DEMO_NOW[this.tutKind]);
      this.fitWidth(this.tutNote!);
    }
    // what is pressed meanwhile is thrown away (a jump must not fire the moment the run rolls on); a balance button ends the wait,
    // and from a second in it ends the demo too, for a player who already knows
    const input = this.ctl.sample();
    if ((t > 1 && input.balance !== 0) || t >= GameScene.DEMO_LEN + GameScene.DEMO_WAIT) {
      this.demoT = -1;
      this.acc = 0;
      this.tutNote!.setText('');
      this.ctl.hint(-1);
    }
    this.draw();
  }

  private readonly coachIn: CoachStep = { t: 0, grinding: false, grindTime: 0, grindStart: false, bail: null };
  private coachStep(ev: SimEvent[]): void {
    const c = this.coach!,
      s = this.sim.s,
      i = this.coachIn;
    i.t = s.t;
    i.grinding = s.mode === 'grind';
    i.grindTime = s.grindTime;
    i.grindStart = false;
    i.bail = null;
    for (const e of ev) {
      if (e.type === 'grindStart') i.grindStart = true;
      else if (e.type === 'bail') i.bail = e.reason;
    }
    const changed = c.step(i);
    if (c.dirty) saveCoach(c.take()); // a handful of times a run: a slam, a tip shown, a rail stayed on
    if (c.demo) {
      c.demo = false;
      this.demoT = 0;
      this.demoB = 0;
      this.tutNote!.setText(DEMO_WATCH);
      this.fitWidth(this.tutNote!);
      sfx.hush(); // the grind's hiss stops with the skater
    }
    if (!changed) return;
    if (c.tip) {
      const [title, how] = tipText(c.tip, this.tutKind, this.tutLefty);
      this.tutTitle.setText(title);
      this.tutHow.setText(GameScene.howLines(how, V.portrait));
      this.fitWidth(this.tutTitle);
      this.fitWidth(this.tutHow);
      this.ctl.hint(tipHint(c.tip));
    } else {
      this.tutTitle.setText('');
      this.tutHow.setText('');
      this.ctl.hint(-1);
    }
  }

  private onTutorial(e: TutorialEvent): void {
    const tut = this.tut!;
    if (e.type === 'lesson') {
      const [title, how] = lessonText(e.id, this.tutKind, this.tutLefty);
      this.tutTitle.setText(title);
      this.tutHow.setText(GameScene.howLines(how, V.portrait));
      this.tutStep.setText(`lesson ${tut.number} of ${tut.count}`);
      this.fitWidth(this.tutTitle);
      this.fitWidth(this.tutHow);
      this.tutTitle.alpha = 1;
      this.tutHow.alpha = 1;
      this.ctl.hint(lessonHint(e.id));
      if (e.retry) this.popup('TRY AGAIN', 'grind');
    } else if (e.type === 'passed') {
      this.popup('NICE!', 'air');
      sfx.play('bank', 2);
      this.tutTitle.alpha = 0.35;
      this.tutHow.alpha = 0.35;
      this.ctl.hint(-1);
    } else {
      const save = loadSave();
      if (!save.seenHow) {
        save.seenHow = true;
        writeSave(save);
      }
      saveCoach(taught(loadCoach())); // every lesson passed: the rail needs no explaining in a run
      this.paused = true;
      sfx.hush();
      this.scene.pause();
      const back = () => {
        this.paused = false;
        this.scene.resume();
      };
      openTutorialDone({
        skate: () => {
          back();
          this.scene.restart({ tutorial: false, card: true });
        },
        again: () => {
          back();
          this.scene.restart({ tutorial: true });
        },
        menu: () => {
          back();
          this.scene.start('menu');
        },
      });
    }
  }

  /** Freeze the run behind the pause sheet. The sim only advances in update(), so a paused scene is a paused game. */
  private pauseRun(): void {
    if (this.paused || this.finished || this.frozen || this.card) return;
    this.paused = true;
    sfx.hush();
    this.scene.pause();
    const back = () => {
      this.paused = false;
      this.acc = 0;
      this.ctl.reset();
      this.scene.resume();
    };
    openPause({
      resume: back,
      restart: () => {
        back();
        this.scene.restart({ tutorial: !!this.tut });
      },
      menu: () => {
        back();
        this.scene.start('menu');
      },
    });
  }

  // ---- events → juice -------------------------------------------------------
  private onEvent(e: SimEvent): void {
    const s = this.sim.s;
    sfx.event(e);
    switch (e.type) {
      case 'grindStart':
      case 'switchUp':
        this.popup((e.fakie ? 'Fakie ' : '') + TRICKS[e.trickId].name, 'grind');
        break;
      case 'airTrickStart':
        this.airTrickTotal = TRICKS[e.trickId].duration;
        break;
      case 'airTrickDone':
        this.popup((e.fakie ? 'Fakie ' : '') + TRICKS[e.trickId].name, 'air');
        break;
      case 'bank':
        this.popup(`+${e.points}`, 'bank');
        // no full-screen flash (it read as a glitch and is unkind to photosensitive players): pop the score instead
        this.scoreText.setScale(1.35);
        this.tweens.add({ targets: this.scoreText, scale: 1, duration: 220, ease: 'Back.easeOut' });
        break;
      case 'land':
        this.landT = 0.12;
        this.burst(6, 0xd8d8e8, 3);
        break;
      case 'turn':
        this.turnAnim = TURN_SECS;
        this.turnTo = e.fakie;
        break;
      case 'push':
        this.pushAnim = 0.36;
        this.burst(5, 0xd8d8e8, 2);
        break;
      case 'bail':
        this.popup(BAIL_TEXT[e.reason], 'bail');
        this.cameras.main.shake(200, 0.01);
        this.burst(14, PAL.pink, 3);
        break;
      case 'stairs': // T-41: bumped down a stair (the rough ride): a jolt and grit, no call-out
        this.cameras.main.shake(140, 0.006);
        this.burst(8, 0xd8d8e8, 3);
        break;
      case 'over':
        this.finish();
        break;
      case 'checkpoint': {
        this.popup('CHECKPOINT!', 'air');
        const m = this.markers[e.index];
        if (m) {
          m.passedAt = s.t;
          for (let i = 0; i < 18; i++)
            this.sparks.push({
              x: PLAYER_X + 6,
              y: GROUND + this.cy - 40,
              vx: Phaser.Math.Between(-90, 130),
              vy: Phaser.Math.Between(-220, -60),
              life: 0.7,
              color: HYPE[2 + (i % 5)],
              size: 3,
            });
        }
        break;
      }
      case 'respawn':
        this.popup(e.index < 0 ? 'BACK TO THE START' : 'BACK TO THE CHECKPOINT', 'grind');
        this.landT = 0;
        break;
      case 'finish': {
        const m = this.markers[this.markers.length - 1];
        if (m) m.passedAt = s.t;
        this.finish();
        break;
      }
      case 'pickup': {
        // a ring of sparks in the token's own colour, from where it floated, and what it was
        const ps = this.sim.level.pickups,
          col = PICKUP_COLOR[e.kind];
        let px = PLAYER_X,
          py = this.player.y;
        for (let i = 0; i < ps.length; i++)
          if (ps[i].id === e.id) {
            px = Math.floor((ps[i].x - (s.x - PLAYER_X / K)) * K);
            py = this.pickupY(ps[i]);
            break;
          }
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2,
            v = i % 2 ? 150 : 90;
          this.sparks.push({
            x: px,
            y: py,
            vx: Math.cos(a) * v + 60,
            vy: Math.sin(a) * v - 60,
            life: 0.5,
            color: i % 4 === 0 ? 0xffffff : col,
            size: i % 2 ? 2 : 3,
          });
        }
        this.popup(PICKUP_TEXT[e.kind], 'air');
        for (let i = 0; i < this.boostIcons.length; i++)
          if ((i ? 'air' : 'balance') === e.kind) {
            this.boostIcons[i].setScale(1.6);
            this.tweens.add({ targets: this.boostIcons[i], scale: 1, duration: 260, ease: 'Back.easeOut' });
          }
        break;
      }
    }
    this.showHeld();
  }

  /** A trick call-out: slaps in like a sticker, then fades. */
  private popup(text: string, kind: keyof typeof CALL): void {
    const t = graf(this, ux(PLAYER_X) + 40, V.gy - 128 - (this.popN++ % 4) * 30, text.toUpperCase(), CALL[kind]).setOrigin(0, 0.5);
    t.angle = Phaser.Math.Between(-9, 5);
    // on a narrow screen a long name is pulled back from the right edge, and shrunk if it still does not fit
    const room = AW - 6 - V.safeR,
      k = Math.min(1, (room - 6 - V.safeL) / t.textWidth);
    if (t.x + t.textWidth * k > room) t.x = room - t.textWidth * k;
    t.setScale(1.7 * k);
    this.tweens.add({ targets: t, scale: k, duration: 130, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: t.y - 22, alpha: 0, delay: 520, duration: 380, onComplete: () => t.destroy() });
  }
  private burst(n: number, color: number, size: number): void {
    for (let i = 0; i < n; i++)
      this.sparks.push({
        x: PLAYER_X,
        y: this.player.y + BODY,
        vx: Phaser.Math.Between(-120, 40),
        vy: Phaser.Math.Between(-110, -10),
        life: 0.4,
        color,
        size,
      });
  }
  private stepSparks(): void {
    const s = this.sim.s;
    if (s.mode === 'grind')
      for (let i = 0; i < 2; i++) {
        this.sparks.push({
          x: PLAYER_X - 6 + Math.random() * 10,
          y: GROUND + this.cy - s.y * K,
          vx: Phaser.Math.Between(-190, -50),
          vy: Phaser.Math.Between(-110, 10),
          life: 0.25 + Math.random() * 0.2,
          color: [0xffffff, PAL.yellow, PAL.orange][i + (Math.random() < 0.5 ? 0 : 1)],
          size: 2,
        });
      }
    for (const p of this.sparks) {
      p.x += p.vx * CFG.dt;
      p.y += p.vy * CFG.dt;
      p.vy += 420 * CFG.dt;
      p.life -= CFG.dt;
    }
    this.sparks = this.sparks.filter(p => p.life > 0);
  }

  // ---- drawing --------------------------------------------------------------
  private pose(): SkaterFrame {
    const s = this.sim.s;
    if (s.mode === 'grind') return s.grindTrick as PoseName;
    if (s.mode === 'bail') return s.bailTimer > CFG.bailTime * 0.45 ? 'bail0' : 'bail1';
    if (s.finished && s.mode === 'ground') return Math.floor(s.t * 5) % 2 ? 'cheer1' : 'cheer0'; // past the line: arms up
    if (s.mode === 'over') return 'bail1';
    if (s.mode === 'air') {
      if (s.airTrick) {
        const id = s.airTrick.id;
        if (id.startsWith('spin')) {
          // turnaround frames: the body actually rotates through side → back → side → front (started fakie = start facing left)
          const p = 1 - s.airTrick.timeLeft / (this.airTrickTotal || 1),
            turns = Number(id.slice(4)) / 360;
          return `spin${(Math.floor(p * turns * SPIN_FRAMES + 0.5) + (s.airTrick.fakie ? SPIN_FRAMES / 2 : 0)) % SPIN_FRAMES}`;
        }
        return (['mute', 'safety', 'stale', 'rocket', 'liukang'] as const).find(n => n === id) ?? 'jump';
      }
      return s.vy > 40 ? 'jump' : 'fall';
    }
    if (this.turnAnim > 0) {
      // pivot through the turnaround frames: half a turn, starting from whichever way we were facing
      const p = 1 - this.turnAnim / TURN_SECS,
        from = this.turnTo ? 0 : SPIN_FRAMES / 2;
      return `spin${(from + Math.round(p * (SPIN_FRAMES / 2))) % SPIN_FRAMES}`;
    }
    if (this.landT > 0) return 'land';
    // rolling fakie has its own frames (crouched, hips back, looking over the shoulder) — not a mirrored forward roll
    if (s.fakie) return `fk${Math.floor(s.t * (this.pushAnim > 0 ? 12 : 5)) % FAKIE_FRAMES}`;
    if (this.pushAnim > 0) return this.pushAnim > 0.24 ? 'roll1' : this.pushAnim > 0.1 ? 'roll2' : 'roll3'; // a real push stride
    return ROLL[Math.floor(s.t * 9) % ROLL.length];
  }

  private draw(): void {
    const s = this.sim.s,
      camW = s.x - PLAYER_X / K,
      g = this.gfx;
    // T-25: the camera climbs with the ground, and part of the way with you once you are well above it. Everything in the
    // world is drawn `cy` px lower; the skylines drop by less (backdrop.ts), which is the parallax.
    // T-25a: the dead zone is measured against this skater's own jump (height goes with air²), so a big-air skater's ordinary jump never moves it
    // T-41: a stair is a drop you have to see the foot of before you leave the top — on a phone's zoomed picture the street
    // below was off the bottom of the screen until after the landing. From STAIR_LOOK before a stair the camera's ground comes
    // down to the street it leads to, so the steps and the landing are in the picture by the time you reach the edge
    const stair = this.sim.level.stairAhead(s.x);
    let ground = this.sim.level.baseY(s.x);
    if (stair && stair.x - s.x < STAIR_LOOK)
      ground = Math.min(ground, stair.y1 + ((ground - stair.y1) * Math.max(0, stair.x - s.x)) / STAIR_LOOK);
    const air = this.sim.skater.air,
      basePx = ground * K,
      above = s.y * K - basePx - CFG.camDeadzone * air * air - Math.max(0, V.gy / V.s - GROUND); // T-34: a taller view has more room above the street before it needs to follow
    // T-33a: on a zoomed-in screen there is less room above the street, so the camera also climbs as far as it takes to keep
    // the skater's head and the balance meter in the picture (at zoom 1 the line above always asks for more than this does)
    // T-33d: at ×1.67 the picture is short enough that this is what holds the skater on a balcony; 12 px more sky over the head there
    const fit = s.y * K + (V.s > 1.5 ? 72 : 60) - (V.gy - 42) / V.s;
    const want = Phaser.Math.Clamp(Math.max(basePx * CFG.camGround + (above > 0 ? above * CFG.camFollow : 0), fit), 0, CAM_MAX);
    this.camY += (want - this.camY) * Math.min(1, CFG.camSpeed * this.dtDraw);
    if (this.camFix >= 0) this.camY = this.camFix;
    const cy = (this.cy = Math.round(this.camY)),
      GROUND_Y = GROUND + cy;
    this.bg.scroll(camW * K, cy);

    // level features: one sprite each, created as they scroll in and released behind us
    for (const f of this.sim.level.features) {
      const x = Math.floor((f.x - camW) * K);
      if (x > V.ww + 20) break; // features are sorted by x
      if (x + f.w * K < -40) continue;
      let e = this.feats.get(f.id);
      if (!e) {
        // the higher of two overlapping decks stands further back: drawn behind the lower one and a shade darker
        const t = featureTexture(this, f, this.city, this.stageArt, this.sim.level.stairOf(f)),
          back = this.decksInFront(f);
        // a recessed ledge stands back against the wall (his note, 2026-12-16: one was drawn over the posts of the rail in
        // front of it): behind every deck on the street's line, in front of the shops, and it puts no deck behind itself
        // a shop is part of the back wall: behind every other deck, and shaded in its own art
        // …and so is an apartment block with its fire escape (T-29), which stands behind the shops
        const shop = f.skin === 'awning' || f.skin === 'fireescape';
        e = {
          f,
          img: this.bg.add(
            this.add
              .image(0, 0, t.key)
              .setOrigin(0)
              .setDepth(
                f.skin === 'fireescape' ? (f.block?.stack && f.block.stack[0] !== f ? 5.5 : 5) : shop ? 6 : recessed(f) ? 6.5 : 10 - back,
              )
              .setTint(shop ? 0xffffff : BACK_TINT[back]),
          ),
          ox: t.ox,
          oy: t.oy,
          seen: 0,
        };
        this.feats.set(f.id, e);
        this.featList.push(e);
      }
      e.seen = this.frame;
      e.img.setPosition(x - e.ox, GROUND_Y - e.oy + 1 - (f.base ? Math.round(f.base * K) : 0));
    }
    // T-28: a sprite that was not placed this frame must not stay where it last was. The world can jump (sent back to a
    // checkpoint, a tutorial lesson laid out afresh), and what was on screen before the jump used to linger for up to half a second.
    for (const e of this.featList) e.img.visible = e.seen === this.frame;
    if (this.frame % 30 === 0)
      for (const [id, e] of this.feats)
        if (e.seen < this.frame) {
          this.bg.remove(e.img);
          if (!this.stageArt) dropFeatureTexture(this, e.f, this.city, this.sim.level.stairOf(e.f));
          this.feats.delete(id);
          this.featList.splice(this.featList.indexOf(e), 1);
        }

    // player
    const feetY = Math.floor(GROUND_Y - s.y * K);
    let rot = 0;
    if (s.airTrick) {
      const tr = TRICKS[s.airTrick.id],
        p = 1 - s.airTrick.timeLeft / (this.airTrickTotal || tr.duration);
      if (tr.id === 'backflip' || tr.id === 'misty') rot = -p * Math.PI * 2;
    } else if (s.mode === 'grind') rot = (this.demoT >= 0 ? this.demoB : s.balance) * 0.3;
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
    this.player
      .setTexture(skaterTex(this, this.skater.id, frame))
      .setRotation(backwards ? -rot : rot)
      .setPosition(PLAYER_X + (flip ? 0 : Math.sin(rot) * BODY), feetY - (flip ? BODY : Math.cos(rot) * BODY));
    this.player.setAlpha(this.reviewing ? 0.5 : s.invuln > 0 && s.mode !== 'bail' && Math.floor(s.t * 14) % 2 ? 0.4 : 1);
    const floor = s.mode === 'grind' ? feetY : GROUND_Y - Math.floor(this.sim.level.groundY(s.x) * K);
    // Where a rail stands in front of a recessed ledge, the skater is behind that rail for the whole of its length: before the
    // ledge, on it and after it, on the street or in the air (his word, 2026-12-18, after two tries that brought the skater
    // forward part way along and read as a pop: "the skater is always behind the rail"). The layer changes only at the rail's
    // ends, where nothing of it crosses the skater. On a deck of the street's line itself (that rail, or one above it) they
    // are on it, in front as ever
    if (s.x > this.zoneTo || s.x < this.zoneAsked) this.findZone(s.x);
    const g0 = s.grind,
      back = s.x >= this.zoneFrom && s.x <= this.zoneTo && (!g0 || recessed(g0));
    this.bg.setDepth(this.player, back ? this.zoneDepth : 20);
    this.bg.setDepth(this.shadow, back ? this.zoneDepth - 0.25 : 15);
    this.shadow.setPosition(PLAYER_X, floor + 2).setScale(Phaser.Math.Clamp(1 - (floor - feetY) / 160, 0.4, 1), 1); // on a rail the shadow sits under the skates (hiding it there never worked, and this is the look that was approved)

    g.clear();
    this.fx.clear();
    for (const p of this.sparks) {
      this.fx.fillStyle(p.color, 1);
      this.fx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
    }
    if (s.mode === 'grind') this.drawBalance(g, uy(feetY) - 60 * V.s - 18, this.demoT >= 0 ? this.demoB : s.balance);
    if (this.markers.length) this.drawStage(camW);
    if (this.slopeImgs.length) this.drawTerrain(camW);
    if (this.pickImgs.length) this.drawPickups(camW);

    this.bg.flush();

    this.scoreText.setText(String(this.sim.totalScore));
    const n = s.combo.length;
    if (n) {
      this.comboTotal.setVisible(true).setText(`${comboValue(s.combo)} x${comboMult(s.combo)}`); // the multiplier the rules will apply (it counts different tricks, not tricks)
      if (n !== this.lastCombo) {
        // names only change when a trick is added — never restamp text per frame
        this.comboNames.setText(
          (n > 4 ? '… + ' : '') +
            s.combo
              .slice(-4)
              .map(c => c.name)
              .join(' + '),
        );
        this.fitWidth(this.comboNames);
        this.comboTotal.setScale(1.5);
        this.tweens.add({ targets: this.comboTotal, scale: 1 + Math.min(n, 8) * 0.03, duration: 160, ease: 'Back.easeOut' });
      }
      this.comboTotal.setTint(HYPE[Math.min(n, HYPE.length - 1)]);
    } else if (this.lastCombo) {
      this.comboNames.setText('');
      this.comboTotal.setVisible(false);
    }
    this.lastCombo = n;
  }

  // ---- layout (T-33) ---------------------------------------------------------
  /** Put the HUD where this screen wants it. Called at the start and whenever the layout changes. */
  private placeHud(): void {
    const l = V.safeL,
      r = AW - V.safeR,
      t = V.safeT,
      d = this.deck;
    d.clear();
    if (V.portrait) {
      d.fillStyle(PAL.ink, 1).fillRect(0, V.gh, AW, V.deck);
      d.fillStyle(PAL.night, 1).fillRoundedRect(6, V.gh + 9, AW - 12, V.deck - 15 - V.safeB, 16);
      d.fillStyle(PAL.magenta, 1)
        .fillRect(0, V.gh, AW, 2)
        .fillStyle(PAL.cyan, 1)
        .fillRect(0, V.gh + 2, AW, 1);
    }
    this.scoreLabel.x = 12 + l;
    this.scoreLabel.y = 5 + t;
    this.scoreText.setPosition(12 + l, 34 + t);
    this.fakieTag.x = 14 + l;
    this.fakieTag.y = 52 + t;
    for (let i = 0; i < this.lives.length; i++) this.lives[i].setPosition(r - 18 - i * (this.lives.length > 6 ? 16 : 20), 20 + t);
    this.placeBoosts();
    this.comboNames.x = AW / 2;
    this.comboNames.y = V.gh - 44;
    this.fitWidth(this.comboNames);
    this.comboTotal.setPosition(AW / 2, V.gh - 24);
    if (this.tut || this.coach) {
      this.tutStep.x = this.tutTitle.x = this.tutHow.x = AW / 2;
      this.tutStep.y = 54 + t;
      this.tutTitle.y = 64 + t;
      this.tutHow.y = 100 + t;
      this.fitWidth(this.tutTitle);
      this.fitWidth(this.tutHow);
      if (this.tutNote) {
        this.tutNote.x = AW / 2;
        this.tutNote.y = 120 + t;
        this.fitWidth(this.tutNote);
      }
    }
  }
  /** Shrink a line of lettering that is wider than the screen (only ever happens on a narrow one). */
  private fitWidth(g: Graf): void {
    g.setScale(Math.min(1, (AW - 16 - V.safeL - V.safeR) / g.textWidth));
  }
  /** The window changed shape mid-run: resize the picture and move the HUD and pads. Nothing about the run changes. */
  private relayout(): void {
    const wasTall = AH > AW;
    setupCamera(this);
    this.bg.fit();
    this.placeHud();
    this.ctl.relayout();
    if (AH > AW !== wasTall && !this.bot) this.pauseRun(); // turned the phone: stop until they have a grip on it again
  }

  /**
   * The next stretch at or after world x where a rail of the street's line stands in front of a recessed ledge: its ends
   * (a skater's half width wider, so the change of layer happens clear of the rail) and the depth just behind its rails.
   * Asked again only when the skater has passed it or been sent back (a respawn).
   */
  private findZone(x: number): void {
    const fs = this.sim.level.features,
      PAD = 14;
    this.zoneAsked = x;
    this.zoneFrom = this.zoneTo = Infinity;
    this.zoneDepth = 20;
    for (const r of fs) {
      if (this.zoneTo !== Infinity && r.x > this.zoneTo) break; // sorted by x: nothing further on joins this stretch
      if (this.zoneTo === Infinity && r.x > x + 1200) break; // none near: ask again further on, not for the whole stage each time
      if (r.x + r.w + PAD < x || !isGrindable(r) || recessed(r) || r.skin === 'awning' || r.skin === 'fireescape') continue;
      let beside = false;
      for (const l of fs) {
        if (l.x > r.x + r.w) break;
        if (recessed(l) && l.x + l.w > r.x) {
          beside = true;
          break;
        }
      }
      if (!beside) continue;
      if (this.zoneTo === Infinity) {
        this.zoneFrom = r.x - PAD;
        this.zoneTo = r.x + r.w + PAD;
      } else this.zoneTo = Math.max(this.zoneTo, r.x + r.w + PAD);
      this.zoneDepth = Math.min(this.zoneDepth, 10 - this.decksInFront(r) - 0.5);
    }
    if (this.zoneTo === Infinity) this.zoneTo = x + 600; // none in what is laid so far: ask again further on (an endless course lays as it goes)
  }

  /** How many lower rails or ledges this one overlaps (0–2): that many decks stand in front of it. */
  private decksInFront(f: Feature): number {
    if (!isGrindable(f)) return 0;
    const top = Math.max(f.h, f.h2 ?? f.h);
    let n = 0;
    for (const o of this.sim.level.features)
      if (o !== f && isGrindable(o) && !recessed(o) && Math.max(o.h, o.h2 ?? o.h) < top - 8 && o.x < f.x + f.w && o.x + o.w > f.x) n++;
    return Math.min(2, n);
  }

  /** Balance meter: a spray-painted bar with a safe zone and a paint-marker needle. */
  private drawBalance(g: Phaser.GameObjects.Graphics, y: number, b: number): void {
    const w = 84,
      px = ux(PLAYER_X),
      x = px - w / 2,
      danger = Math.abs(b) > 0.6;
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
  /** T-35a: one frame of the pacing record (no allocation). `phase` is the time owed to the sim before this frame's steps, in steps. */
  private paceFrame(steps: number, phase: number): void {
    const raw = this.game.loop.rawDelta;
    if (raw > 0 && raw < 250) {
      this.rawHist[Math.min(120, Math.round(raw))]++;
      this.rawSum += raw;
      this.rawN++;
      if (raw > this.rawWorst) this.rawWorst = raw;
      if (raw > 25) this.rawLate++;
    }
    const w = Math.min(PACE_WINDOWS - 1, Math.floor(this.paceMs / 10000)),
      i = w * PACE_FIELDS;
    if (w >= this.paceUsed) {
      this.paceUsed = w + 1;
      // where the accumulator stood as the window opened: near 100 or 200 is the edge where a frame takes 0 or 2 steps
      this.pace[i + 3] = Math.min(999, Math.round(phase * 100));
    }
    if (steps === 0) {
      this.pace[i]++;
      // the picture stood still two frames running: the stutter a fast screen can show (there every other frame has no step)
      if (this.paceStill) this.pace[i + 4]++;
    }
    this.paceStill = steps === 0;
    if (steps > 1) this.pace[i + 1]++;
    if (raw > 25 && raw < 250) this.pace[i + 2]++;
    this.paceMs += Math.min(raw > 0 ? raw : 16.7, 250);
  }
  private perfSummary(): NonNullable<import('../core/replay').Recording['perf']> {
    const n = this.perfFrames || 1,
      h = this.frameHist,
      r1 = (x: number) => Math.round(x * 10) / 10;
    let sum = 0,
      seen = 0,
      p95 = 0;
    for (let ms = 0; ms < h.length; ms++) {
      sum += ms * h[ms];
      if (seen < n * 0.95) {
        seen += h[ms];
        p95 = ms;
      }
    }
    const avg = sum / n,
      f = uiPerf.frames - this.cpuF0;
    return {
      frames: this.perfFrames,
      fps: Math.round(1000 / (avg || 16.7)),
      avgMs: r1(avg),
      p95Ms: p95,
      worstMs: Math.round(this.worstMs),
      slowPct: r1((this.slowMs / (this.runMs || 1)) * 100),
      cpuMs: r1(f ? (uiPerf.cpuMs - this.cpu0) / f : 0),
      view: `${AW}x${AH} x${V.s.toFixed(2)} Z${Z} ${V.portrait ? 'upright' : 'sideways'}`,
      bootMs: Math.round(uiPerf.bootMs),
      boot: bootSummary(),
      hitches: this.hitches.slice(),
      raw: this.rawSummary(),
      pace: Array.from(this.pace.subarray(0, this.paceUsed * PACE_FIELDS)),
      paceFields: PACE_FIELDS,
    };
  }
  private rawSummary(): { frames: number; avgMs: number; p95Ms: number; worstMs: number; late: number } {
    const n = this.rawN || 1;
    let seen = 0,
      p95 = 0;
    for (let ms = 0; this.rawN > 0 && ms < this.rawHist.length && seen < n * 0.95; ms++) {
      seen += this.rawHist[ms];
      p95 = ms;
    }
    return {
      frames: this.rawN,
      avgMs: Math.round((this.rawSum / n) * 100) / 100,
      p95Ms: p95,
      worstMs: Math.round(this.rawWorst),
      late: this.rawLate,
    };
  }
  private snapshot() {
    return this.rec!.finish(
      {
        perf: this.perfSummary(),
        app: APP_VERSION,
        device: `${navigator.userAgent} · ${screen.width}x${screen.height}@${devicePixelRatio} · Z${Z} · ${V.portrait ? 'upright' : 'sideways'} ${AW}x${AH} x${V.s.toFixed(2)}`,
        seed: this.seed,
        skaterId: this.skater.id,
        playerLevel: levelForXp(peekProgress(loadSave(), this.skater.id).xp),
        longRail: new URLSearchParams(location.search).has('rail'),
        course: this.sim.level.course,
        ...(this.sim.stage ? { stage: this.sim.stage.id } : {}),
      },
      this.sim,
    );
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    if (this.coach) {
      // the results are next: no tip over them
      this.tutTitle.setText('');
      this.tutHow.setText('');
      this.tutNote?.setText('');
      this.ctl.hint(-1);
    }
    bindFlag(null);
    bindPause(null);
    this.ctl.hidePads();
    if (this.rec) {
      // snapshot BEFORE xp is added below, so the recorded level is the one the run was played at
      const rec = this.snapshot();
      void saveRun(rec).then(file => {
        if (!this.scene.isActive()) return;
        const note = graf(
          this,
          AW / 2,
          V.gh - 14,
          file
            ? `run recorded${rec.marks.length ? ` · ${rec.marks.length} flag${rec.marks.length > 1 ? 's' : ''}` : ''}`
            : 'tap to save this run to a file',
          { size: 8, fill: PAL.steel, ephemeral: true },
        ).setOrigin(0.5);
        if (!file) note.button(downloadLastRun);
      });
    }
    // what the run earned goes to the skater who skated it (0.29.0): level, best and stage results are each skater's own
    const save = loadSave(),
      mine = progressOf(save, this.skater.id),
      total = this.sim.totalScore,
      before = levelForXp(mine.xp);
    const real = !this.bot && !playback;
    const gained = real ? xpFromRun(total, this.sim.s.t) : 0;
    mine.xp += gained;
    mine.best = Math.max(mine.best, real ? total : 0);
    if (real) writeSave(save);
    const after = levelForXp(mine.xp);
    // couldn't hold 60fps for a good part of a real run → one zoom step lower from the next launch; a few clean runs → back up (quality.ts)
    const cap = loadZCap(),
      frames = uiPerf.frames - this.cpuF0,
      perf = { runMs: this.runMs, slowMs: this.slowMs, z: Z, bot: !real, codeMs: frames ? (uiPerf.cpuMs - this.cpu0) / frames : undefined },
      capNow = zCapAfterRun(cap, perf);
    if (capNow !== cap) saveZCap(capNow);

    const st = this.sim.stage,
      cleared = !!st && this.sim.s.finished;
    // T-34: upright, the results sit in the middle of the game picture and the buttons go down on the deck, under the thumbs
    const oy = V.portrait ? Math.max(0, Math.round((V.gh - 300) / 2)) : 0,
      fit = (g: Graf): Graf => {
        this.fitWidth(g);
        return g;
      };
    this.add.rectangle(0, 0, AW, AH, PAL.ink, 0.72).setOrigin(0).setDepth(90);
    // UI-06: the results are a paper sticker like the menu's sheets — ink on paper, tape on top
    const ink = { fill: PAL.ink, outlineWidth: 0, ephemeral: true } as const,
      soft = { fill: 0x54406a, outlineWidth: 0, ephemeral: true } as const,
      commas = (n: number): string => Math.round(n).toLocaleString('en-US'),
      // UI-10 (his note: "more space and padding around items"): the sheet stands 14 clear of the screen's edges, and what is on it 16 clear of the paper's
      pw = Math.min(AW - V.safeL - V.safeR - 28, 372),
      px = AW / 2 - pw / 2,
      IN = 16;
    const paper = (y: number, h: number, tilt: number): Phaser.GameObjects.Graphics => {
      const g = this.add.graphics().setDepth(95);
      g.fillStyle(PAL.ink, 0.45).fillRoundedRect(px + 3, y + 4, pw, h, 6);
      g.fillStyle(PAL.paper, 1).fillRoundedRect(px, y, pw, h, 6);
      g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(px, y, pw, h, 6);
      tape(g, px + pw * 0.16, y, 40, tilt);
      tape(g, px + pw * 0.84, y, 40, -tilt);
      return g;
    };
    /**
     * Whose run it was and what it did for them: the skater's level, the bar filling from where it stood to where the run left
     * it, the xp earned, and either what the next level unlocks or — on a level-up — what this one just did.
     */
    const xpRow = (g: Phaser.GameObjects.Graphics, y: number): void => {
      const up = after > before,
        full = after >= MAX_LEVEL,
        from = xpForLevel(after),
        to = full ? from : xpForLevel(after + 1),
        part = full ? 1 : (mine.xp - from) / (to - from),
        start = up || full ? 0 : Math.max(0, (mine.xp - gained - from) / (to - from));
      const who = graf(this, px + IN, y, `${this.skater.name}  LVL ${after}`, {
        font: 'spray',
        size: 14,
        fill: up ? 0x18a860 : PAL.magenta,
        outlineWidth: 0,
        ephemeral: true,
      });
      const plus = graf(this, px + pw - IN, y + 2, `+${gained} xp`, { size: 11, ...ink }).setOrigin(1, 0);
      const bx = px + IN + 8 + who.textWidth,
        bw = px + pw - IN - 8 - plus.textWidth - bx,
        by = y + 5;
      g.fillStyle(0xcfc6b0, 1).fillRoundedRect(bx, by, bw, 8, 3);
      const fill = this.add.graphics().setDepth(96),
        bar = { k: start };
      const drawBar = (): void => {
        fill.clear();
        fill.fillStyle(0x18a860, 1).fillRoundedRect(bx, by, Math.max(8, bw * bar.k), 8, 3);
        fill.lineStyle(1, PAL.ink, 1).strokeRoundedRect(bx, by, bw, 8, 3);
      };
      drawBar();
      this.tweens.add({ targets: bar, k: part, duration: 900, delay: 700, ease: 'Cubic.easeOut', onUpdate: drawBar });
      let next = '';
      if (up) {
        const names: string[] = [];
        for (let l = before + 1; l <= after; l++) names.push(...unlocksAt(l).map(t => t.name));
        next = `LEVEL UP!${names.length ? `  new trick${names.length > 1 ? 's' : ''}: ${names.join(' + ')}` : ''}`;
      } else if (full) next = 'top level · every trick unlocked';
      else {
        let what = '';
        for (let l = after + 1; l <= MAX_LEVEL && !what; l++) {
          const names = unlocksAt(l).map(t => t.name);
          if (names.length) what = ` · level ${l} unlocks ${names.join(' + ')}`;
        }
        next = `${commas(to - mine.xp)} xp to level ${after + 1}${what}`;
      }
      const n = graf(this, px + IN, y + 20, next, { size: up ? 11 : 9, ...(up ? { ...ink, fill: 0x18a860 } : soft) });
      n.setScale(Math.min(1, (pw - 2 * IN) / n.textWidth));
      if (up) {
        n.alpha = 0;
        this.tweens.add({ targets: n, alpha: 1, duration: 200, delay: 1500 });
      }
    };
    const score = (x: number, y: number, scale: number, fill: number | [number, number], block?: number) =>
      num(this, x, y, { font: 'spray', size: 26, fill, block, outlineWidth: block === undefined ? 0 : 6 }, 0.5, '0123456789')
        .setText(`${total}`)
        .setScale(scale)
        .setY(y + oy);
    if (cleared) {
      // a stage: what you earned, as three stars
      const secs = Math.round(this.sim.s.t),
        pk = this.sim.level.pickups,
        taken = pk.reduce((n, p) => n + (p.taken ? 1 : 0), 0);
      const r = {
        finished: true,
        score: total,
        bails: this.sim.s.bails,
        continues: this.sim.s.continues,
        seconds: this.sim.s.t,
        pickups: taken,
        pickupsTotal: pk.length,
        mult: this.sim.s.bestMult,
      };
      const stars = stageStars(st, r),
        labels = goalLabels(st);
      const old = mine.stages[st.id],
        had = starsGot(old),
        oldBest = old?.best ?? 0,
        // T-27f: a run without a slam earns the crown, beside the stars
        crowned = stageCrown(r),
        hadCrown = !!old?.crown;
      if (real) {
        // each star stays earned once it has been: the title card and the skater's screen show which ones you have
        const got = stars.map((on, i) => on || had[i]);
        mine.stages[st.id] = { stars: Math.max(old?.stars ?? 0, got.filter(Boolean).length), best: Math.max(oldBest, total), got };
        if (crowned || hadCrown) mine.stages[st.id].crown = true;
        writeSave(save);
      }
      // which stage this was, on its own strip of tape clear of the piece under it
      const [n, of] = stageOf(st),
        name = fit(
          graf(this, AW / 2, 13 + oy, `${st.name}  ·  stage ${n} of ${of}`, {
            font: 'marker',
            size: 14,
            fill: PAL.ink,
            outlineWidth: 0,
            angle: -1.5,
          }).setOrigin(0.5),
        );
      const tw = name.textWidth * name.scale;
      const strip = this.add
        .graphics()
        .setDepth(99)
        .setPosition(AW / 2, 13 + oy)
        .setAngle(-1.5);
      strip
        .fillStyle(PAL.ink, 0.35)
        .fillRect(-tw / 2 - 8, -10, tw + 20, 25)
        .fillStyle(0xf6e7a1, 0.96)
        .fillRect(-tw / 2 - 10, -12, tw + 20, 25);
      fit(
        graf(this, AW / 2, 54 + oy, 'STAGE CLEAR', {
          font: 'piece',
          size: 36,
          fill: [PAL.green, PAL.cyan],
          block: PAL.magenta,
          angle: -3,
          outlineWidth: 8,
        }).setOrigin(0.5),
      );
      const top = 78 + oy,
        g = paper(top, 188, -8);
      // the three stars land one after another, each over what it is for. One already earned on an earlier run and missed on
      // this one stays on the save, and is drawn here as a faint outline of itself so it is not taken for lost
      const gap = (pw - 2 * IN) / 3;
      stars.forEach((on, i) => {
        const cx = AW / 2 + (i - 1) * gap,
          cy = top + 33;
        star(g, cx, cy, 17, false, 0xcfc6b0);
        if (!on && had[i]) g.lineStyle(1.5, PAL.orange, 0.9).strokeCircle(cx, cy, 20);
        if (on) {
          const lit = this.add.graphics().setDepth(97).setPosition(cx, cy).setScale(0).setAngle(-40);
          star(lit, 0, 0, 19, true);
          this.tweens.add({
            targets: lit,
            scale: 1,
            angle: 0,
            duration: 260,
            delay: 350 + i * 280,
            ease: 'Back.easeOut',
            onStart: () => sfx.play('pickup', 1 + i * 0.5),
          });
        }
        const lab = graf(this, cx, cy + 21, wrap2(String(labels[i] ?? '') + (!on && had[i] ? ' (got before)' : ''), 16), {
          size: 10,
          ...(on ? ink : soft),
          align: 'center',
        }).setOrigin(0.5, 0);
        lab.setScale(Math.min(1, (gap - 8) / lab.textWidth));
      });
      g.lineStyle(1, 0xcfc6b0, 1).lineBetween(px + IN, top + 84, px + pw - IN, top + 84);
      if (CFG.starSet) {
        // the crown: a badge on the sheet's top corner — gold as it lands after the stars, a ring where an earlier run earned it, a faint one to say it is there
        const bx = px + pw - 6,
          by0 = top + 4,
          badge = this.add.graphics().setDepth(98).setPosition(bx, by0).setAngle(10);
        badge.fillStyle(PAL.ink, 0.4).fillCircle(1.5, 2, 17);
        badge.fillStyle(crowned ? PAL.magenta : PAL.paper, 1).fillCircle(0, 0, 17);
        badge.lineStyle(1.5, hadCrown && !crowned ? PAL.orange : PAL.ink, 1).strokeCircle(0, 0, 17);
        crown(badge, 0, 0, 20, crowned, 0xcfc6b0);
        if (crowned) {
          badge.setScale(0);
          this.tweens.add({
            targets: badge,
            scale: 1,
            duration: 280,
            delay: 350 + 3 * 280,
            ease: 'Back.easeOut',
            onStart: () => sfx.play('pickup', 2.6),
          });
          const lab = graf(this, bx - 22, by0 - 13, 'FLAWLESS!', {
            font: 'spray',
            size: 12,
            fill: [PAL.yellow, PAL.orange],
            block: PAL.ink,
            angle: -4,
            outlineWidth: 4,
          }).setOrigin(1, 0.5);
          lab.alpha = 0;
          this.tweens.add({ targets: lab, alpha: 1, duration: 160, delay: 350 + 3 * 280 + 200 });
        }
      }
      // the score, and how it stands against this skater's best here
      const sx = px + pw * 0.3;
      score(sx, top + 104 - oy, 1.05, PAL.ink);
      const record = real && total > oldBest && oldBest > 0;
      const under = graf(
        this,
        sx,
        top + 120,
        record ? `new best!  was ${commas(oldBest)}` : oldBest > total ? `your best here: ${commas(oldBest)}` : 'points',
        { size: 10, ...(record ? { ...ink, fill: PAL.magenta } : soft) },
      ).setOrigin(0.5, 0);
      under.setScale(Math.min(1, (pw * 0.56) / under.textWidth));
      // the run in three figures
      const figures: [string, string][] = [
        ['time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`],
        ['slams', `${r.bails}${r.continues ? `  (${r.continues} restart${r.continues === 1 ? '' : 's'})` : ''}`],
        ...(pk.length ? [['pick-ups', `${taken}/${pk.length}`] as [string, string]] : []),
      ];
      const fx = px + pw * 0.62;
      figures.forEach(([lab, val], i) => {
        const y = top + 91 + i * 15;
        graf(this, fx, y, lab, { size: 10, ...soft });
        graf(this, px + pw - IN, y, val, { size: 11, ...ink }).setOrigin(1, 0);
      });
      g.lineStyle(1, 0xcfc6b0, 1).lineBetween(px + IN, top + 140, px + pw - IN, top + 140);
      xpRow(g, top + 148);
    } else {
      fit(
        graf(this, AW / 2, 62 + oy, 'SLAMMED', {
          font: 'piece',
          size: 60,
          fill: [PAL.pink, PAL.orange],
          block: PAL.cyan,
          angle: -4,
          outlineWidth: 10,
        }).setOrigin(0.5),
      );
      score(AW / 2, 124, 1.4, [PAL.yellow, PAL.orange], PAL.magenta);
      fit(
        graf(this, AW / 2, 160 + oy, `best combo ${commas(this.sim.s.bestCombo)}   ·   ${this.sim.distance} m`, {
          size: 12,
          ephemeral: true,
        }).setOrigin(0.5),
      );
      xpRow(paper(184 + oy, 58, -6), 196 + oy);
    }
    this.time.delayedCall(500, () => {
      const by = V.portrait ? V.gh + (V.deck - V.safeB) / 2 : 292;
      // after a stage is cleared, the stage after it is one tap away (the last one has none); a stage named on the URL (tools) stays put
      const next = cleared && real && !new URLSearchParams(location.search).has('stage') ? STAGES[STAGES.indexOf(st) + 1] : undefined;
      if (next) {
        graf(this, AW / 2 - 124, by + 1, 'AGAIN', { font: 'spray', size: 24, fill: PAL.white, block: PAL.plum, angle: -3 })
          .setOrigin(0.5)
          .button(() => this.scene.restart({ tutorial: false }));
        graf(this, AW / 2 + 4, by, 'NEXT!', { font: 'spray', size: 34, fill: [PAL.green, PAL.cyan], block: PAL.plum, angle: -3 })
          .setOrigin(0.5)
          .button(() => {
            const sv = loadSave();
            sv.stage = next.id;
            sv.course = 'stage';
            writeSave(sv);
            this.scene.restart({ tutorial: false, card: true });
          });
        // where NEXT! goes: the stage's name on a scrap under it
        graf(this, AW / 2 + 4, by + 24, next.name, { size: 10, fill: PAL.yellow, ephemeral: true }).setOrigin(0.5);
        graf(this, AW / 2 + 128, by + 2, 'menu', { font: 'piece', size: 24, fill: PAL.white, angle: 3 })
          .setOrigin(0.5)
          .button(() => this.scene.start('menu'));
      } else {
        graf(this, AW / 2 - 90, by, 'AGAIN!', { font: 'spray', size: 34, fill: [PAL.green, PAL.cyan], block: PAL.plum, angle: -3 })
          .setOrigin(0.5)
          .button(() => this.scene.restart({ tutorial: false }));
        graf(this, AW / 2 + 110, by + 2, 'menu', { font: 'piece', size: 26, fill: PAL.white, angle: 3 })
          .setOrigin(0.5)
          .button(() => this.scene.start('menu'));
      }
      this.input.keyboard?.once('keydown-SPACE', () => this.scene.restart({ tutorial: false }));
    });
  }
}
