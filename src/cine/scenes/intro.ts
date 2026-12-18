/**
 * SCENE 00 — INTRO / TITLE SEQUENCE (proof of concept).
 * Storyboard, intent and open notes: docs/story/scenes/00-intro.md. Shot table: `npm run board -- intro`.
 *
 * Structure in four beats, ~36 s at 120 bpm (one bar = 2 s; cuts land on bars or half-bars):
 *   1. THE GOAL      S01        the flyer: there is a comp, and a crown
 *   2. GEAR UP       S02–S03    buckles snap shut
 *   3. ROLL CALL     S04–S07    four cards: face, name, what they ride
 *   4. THE PROMISE   S08–S11    the skate that makes it possible, the crew rolling as one, title
 */
import { SKATERS, type SkaterDef } from '../../core/skaters';
import { INK, Pix, mix } from '../../game/art/pixel';
import type { Shop } from '../../game/art/world';
import { FAKIE_FRAMES, GY, OX, POSES, SPIN_FRAMES, drawFakie, drawSkater, drawSpin, type Pose, type PoseName } from '../../game/art/skater';
import {
  AWNING_UP,
  BACK_LANE,
  GROUND,
  PLANTER_UP,
  PORTRAIT_H,
  PORTRAIT_W,
  RIDES,
  SETUP_NAME,
  SKATE_AT,
  WALL_TOP,
  bigSkate,
  burst,
  city,
  flyer,
  portrait,
  leg,
  rail,
  railAt,
  railSeg,
  skate3At,
  skate3q,
  speedCard,
  prop,
  stand,
  type Prop,
  LEG_AX,
  LEG_AY,
  RAIL_AX,
  RAIL_AY,
  SKATE3_LOCK,
  SKATE3_MID,
} from '../art';
import { SH, SW, camAt, lerp, once, ramp01, type Cam, type CamKey, type Ctx, type Scene, type Shot, type Sprite } from '../engine';
import { label, tag } from '../font';
import { logo } from '../../game/art/logo';

// ---- story placeholders (decide these in the story room; see docs/story/BIBLE.md) -----------------------------------
const COMP: [string, string] = ['GLOBAL', 'GRIND']; // tentative (2026-12-03)
const CREW = 'SK8ATX'; // tentative (2026-12-03)

// ---- cast ---------------------------------------------------------------------------------------------------------
const [CRUZ, ROB, MARIA, SHEA] = SKATERS;
/** Card colour and the tricks each one shows off. */
// prettier-ignore
const CAST: { sk: SkaterDef; col: number; grind: PoseName; air: PoseName }[] = [
  { sk: CRUZ, col: 0xff3d6e, grind: 'soul', air: 'mute' },
  { sk: MARIA, col: 0x00c2ee, grind: 'topsoul', air: 'rocket' },
  { sk: ROB, col: 0x3dff8f, grind: 'makio', air: 'safety' },
  { sk: SHEA, col: 0xffb000, grind: 'royale', air: 'stale' },
];
const frame = (sk: SkaterDef, pose: PoseName): Pix => once(`sk|${sk.id}|${pose}`, () => drawSkater(sk, POSES[pose]));
const ROLL: PoseName[] = ['roll0', 'roll1', 'roll2', 'roll3'];
const skate = (sk: SkaterDef, buckle: number, spin = 0): Pix => {
  const b = Math.round(buckle * 6),
    sp = Math.round(spin * 8) % 8;
  return once(`bs|${sk.id}|${b}|${sp}`, () => bigSkate(sk, RIDES[sk.id], b / 6, (sp * Math.PI * 2) / 24));
};
const dot = (c: number, n = 2): Pix =>
  once(`dot|${c}|${n}`, () => {
    const p = new Pix(n, n);
    p.rect(0, 0, n, n, c);
    return p;
  });
const shadow = (): Pix =>
  once('shadow', () => {
    const p = new Pix(26, 4);
    p.disc(13, 2, 13, 2, mix(INK, 0x363650, 0.3));
    return p;
  });
const fract = (x: number): number => x - Math.floor(x);
/** Grind sparks thrown backwards from (x, y). Positions are a pure function of time. */
function sparks(out: Sprite[], x: number, y: number, time: number, n: number, size = 2, reach = 34): void {
  for (let k = 0; k < n; k++) {
    const u = fract(time * 2.6 + k * 0.381),
      a = 0.5 + fract(k * 0.618) * 1.1;
    out.push({
      pix: dot(u < 0.35 ? 0xffffff : u < 0.7 ? 0xffd23f : 0xff7b00, size),
      x: x - Math.cos(a) * u * reach,
      y: y + (u * u * 0.9 - u * 0.5) * reach * Math.sin(a),
    });
  }
}

// ---- S01: the flyer -----------------------------------------------------------------------------------------------
const LIFT = 200,
  FLYER_X = 150,
  SHOP1 = { x: 392, w: 230 };
// Revision 6 (his note, 2026-12-14: "make it a shop or store front, with the crew standing there too, planters"): the tilt lands on a
// corner of the game's street — a shop under its awning, planters at its foot — with the crew gathered at the flyer; then the push-in.
const STAND: Pose = { hip: [0, 30], lean: 2, footF: [4, 0], footB: [-5, 0], handF: [6, 30], handB: [-6, 30] };
const POINT: Pose = { hip: [0, 30], lean: 6, footF: [5, 0], footB: [-5, 0], handF: [15, 45], handB: [-7, 30] }; // "look at this"
const RISE: Pose = { hip: [-1, 26], lean: 16, footF: [5, 0], footB: [-5, 0], handF: [9, 27], handB: [-8, 30] }; // halfway up from the buckle
/** The shop on the corner: the studio's own name on the sign (his note, 2026-12-14). */
const ZEMOG: Shop = { name: 'ZEMOG COMICS', paint: 0x3a2f7a, stripe: 0xffd23f, neon: 0x3dff8f };
const FOLDED: Pose = { hip: [-1, 30], lean: -3, footF: [6, 0], footB: [-4, 0], handF: [4, 37], handB: [-3, 36] }; // arms crossed, weight back
const still = (sk: SkaterDef, key: string, pose: Pose): Pix => once(`st|${sk.id}|${key}`, () => drawSkater(sk, pose));
const s01: Shot = {
  id: 'S01',
  type: 'ELS > WS > INSERT',
  move: 'tilt down, hold on the corner, push-in',
  dur: 4.6,
  letterbox: true,
  note: 'Night city. We drop from the rooftops to a street corner: a shop, planters, and the crew gathered at a flyer taped to the wall. One rolls up, one points. Push in: there is a comp. That is the goal.',
  sound: 'City hum, distant train. Wheels rolling up and a stop. Kick drum starts on the push-in.',
  cam: [
    [0, { x: 320, y: 180, z: 1 }],
    [0.36, { x: 320, y: 180 + LIFT, z: 1 }, 'io'],
    [0.64, { x: 312, y: 184 + LIFT, z: 1.06 }, 'lin'],
    [0.94, { x: FLYER_X + 43, y: WALL_TOP + LIFT + 48, z: 3, r: -3 }, 'io'],
    [1, { x: FLYER_X + 43, y: WALL_TOP + LIFT + 48, z: 3.1, r: -3 }, 'lin'],
  ],
  layers: () =>
    city(900, LIFT, (p, dy) => {
      p.blit(flyer({ title: COMP, sub: ['STREET COMP', 'THIS SATURDAY', 'ALL CREWS'] }), FLYER_X, WALL_TOP + dy + 2);
      stand(p, prop('rail', SHOP1.w, AWNING_UP, { id: 1, skin: 'awning', shop: ZEMOG }), SHOP1.x, 0, dy);
      stand(p, prop('ledge', 130, PLANTER_UP, { id: 2, look: 'planter-box' }), SHOP1.x + 22, BACK_LANE, dy);
      stand(p, prop('ledge', 53, PLANTER_UP, { id: 1, look: 'planter-tub' }), SHOP1.x + 170, BACK_LANE, dy);
      stand(p, prop('ledge', 110, PLANTER_UP, { id: 3, look: 'planter-bench' }), 18, BACK_LANE, dy);
    }).layers,
  sprites: c => {
    const G = GROUND + LIFT,
      out: Sprite[] = [];
    const put = (pix: Pix, x: number, lane: number): void => {
      out.push({ pix: shadow(), x, y: G + lane + 2 }, { pix, x, y: G + lane, ax: OX, ay: GY, flip: true });
    };
    // CRUZ rolls up from the right and stops with the others; MARIA points the flyer out as he gets there
    const u = ramp01(c.t, 0.3, 0.6, 'out'),
      rx = lerp(720, 352, u);
    put(still(SHEA, 'folded', FOLDED), 306, -1);
    // ROB is down at the planter doing up a buckle (the next shot), then stands up with the others (his note, 2026-12-14)
    const up = ramp01(c.t, 0.5, 0.58, 'lin');
    put(up <= 0 ? frame(ROB, 'land') : up < 1 ? still(ROB, 'rise', RISE) : still(ROB, 'stand', STAND), 400, -2);
    put(still(MARIA, c.t > 0.5 ? 'point' : 'stand', c.t > 0.5 ? POINT : STAND), 262, 1);
    put(u < 1 ? frame(CRUZ, ROLL[Math.floor(c.s * 9 * (1 - u * 0.6)) % 4]) : still(CRUZ, 'stand', STAND), rx, 3);
    return out;
  },
};

// ---- S02–S03: buckles ---------------------------------------------------------------------------------------------
function snap(id: string, n: number, dur: number, note: string): Shot {
  const { sk, col } = CAST[n],
    sx = 150,
    sy = 44,
    S = 1.5;
  const bx = sx + SKATE_AT.buckle[0] * S,
    by = sy + SKATE_AT.buckle[1] * S,
    hit = dur > 1 ? 0.5 : 0.35;
  return {
    id,
    type: 'ECU',
    move: n ? 'static, punch on the click' : 'slow push-in, punch on the click',
    dur,
    note,
    sound: 'CLICK (ratchet) on the beat.',
    // framed a little higher and wider than before so the leg coming down into the boot is in the picture
    cam: [
      [0, { x: bx + 40, y: by + 2, z: 1.6, r: n % 2 ? 4 : -4 }],
      [hit, { x: bx + 30, y: by, z: 1.75, r: n % 2 ? 3 : -3 }, 'lin'],
      [hit + 0.06, { x: bx + 30, y: by + 4, z: 2.05, r: 0 }, 'snap'],
      [1, { x: bx + 34, y: by + 6, z: 1.9, r: 0 }, 'out'],
    ],
    shake: c => (c.t > hit ? 5 * (1 - ramp01(c.t, hit, hit + 0.2)) : 0),
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.62), mix(col, INK, 0.76), n + 3), par: 1, loop: true, y: -120 }],
    sprites: c => {
      // somebody is wearing it (his note, 2026-12-14): the trouser leg from the rail shot drops into the cuff, behind the boot so the buckle stays clear
      const out: Sprite[] = [
        { pix: leg(sk, n % 2 ? 26 : -26), x: sx + 47 * S, y: sy + 30 * S, ax: LEG_AX, ay: LEG_AY, scale: S },
        { pix: skate(sk, ramp01(c.t, hit - 0.16, hit, 'in')), x: sx, y: sy, ax: 0, ay: 0, scale: S },
      ];
      if (c.t > hit)
        out.push({
          pix: tag('CLICK!', 3, 0xffffff, col),
          x: bx + 86,
          y: by - 18 - ramp01(c.t, hit, 1) * 6,
          scale: lerp(0.4, 1, ramp01(c.t, hit, hit + 0.12, 'back')),
        });
      return out;
    },
  };
}

// ---- S04–S07: roll call -------------------------------------------------------------------------------------------
function card(id: string, n: number): Shot {
  const { sk, col, grind } = CAST[n],
    flip = n % 2 === 1; // alternate sides so the cuts don't feel like a slideshow
  const X = (x: number): number => (flip ? SW - x : x);
  return {
    id,
    type: 'CARD (MCU)',
    move: 'slide-in, slow push, slight dutch',
    dur: 2,
    in: 'wipe',
    note: `${sk.name} — ${sk.blurb.toLowerCase()}. Face, name, what they ride. One trick so you know their style.`,
    sound: 'Name hit: scratch + crowd "hey!" on beat 1.',
    cam: [
      [0, { x: 320, y: 180, z: 1.12, r: flip ? -3 : 3 }],
      [0.12, { x: 320, y: 180, z: 1, r: flip ? -1.5 : 1.5 }, 'snap'],
      [1, { x: flip ? 312 : 328, y: 178, z: 1.07, r: 0 }, 'lin'],
    ],
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.5), mix(col, INK, 0.68), n), par: 1, loop: true, y: -120 }],
    sprites: c => {
      const inP = ramp01(c.t, 0, 0.16, 'back'),
        inN = ramp01(c.t, 0.06, 0.22, 'back');
      const face = once(`face|${sk.id}`, () => portrait(sk));
      const out: Sprite[] = [
        { pix: face, x: X(lerp(-140, 165, inP)), y: SH + 14, ax: PORTRAIT_W / 2, ay: PORTRAIT_H, scale: 1.75, flip },
        { pix: tag(sk.name, 9, 0xffffff, col), x: X(lerp(SW + 200, 455, inN)), y: 96 },
      ];
      if (c.t > 0.24) out.push({ pix: label(sk.blurb, 2, 0xf5f5f5), x: X(455), y: 152 });
      if (c.t > 0.32) out.push({ pix: label(`RIDES: ${SETUP_NAME[RIDES[sk.id]]}`, 2, INK, col), x: X(455), y: 176 });
      // a taste of how they skate: rolls in, then locks their grind on a rail
      const u = ramp01(c.t, 0.3, 0.62, 'out'),
        on = c.t > 0.62,
        railY = 318,
        px = X(lerp(SW + 60, 462, u));
      out.push({
        pix: once('cardrail', () => {
          const p = new Pix(210, 8);
          p.rect(0, 0, 210, 2, 0xf4f7ff);
          p.rect(0, 2, 210, 3, 0xb8c2d8);
          p.rect(0, 5, 210, 3, 0x565f7a);
          return p;
        }),
        x: X(455),
        y: railY + 3,
      });
      out.push({
        pix: frame(sk, on ? grind : c.t > 0.5 ? 'jump' : ROLL[Math.floor(c.s * 9) % 4]),
        x: px,
        y: railY - (c.t > 0.5 && !on ? 16 : 0),
        ax: OX,
        ay: GY,
        scale: 2,
        flip,
      });
      if (on) sparks(out, px - (flip ? -10 : 10), railY, c.time, 7, 2, flip ? -30 : 30);
      return out;
    },
  };
}

// ---- S08: the skate -----------------------------------------------------------------------------------------------
const s08: Shot = (() => {
  const sk = MARIA,
    col = 0x7b2ff7,
    S = 1.25,
    OX8 = 246,
    OY8 = 288,
    LOCK = 0.25,
    D0 = 0.55,
    STANCE = 0.5;
  /** How far up the rail the near skate is: it lands at D0 and is still sliding toward us when we cut away. */
  const depth = (t: number): number => (t < LOCK ? D0 : lerp(D0, 0, ramp01(t, LOCK, 1.12, 'out')));
  /** Screen position and size of whatever is locked on the rail at depth d. */
  const on = (d: number): [number, number, number] => {
    const [x, y, s] = railAt(d);
    return [OX8 + x * S, OY8 + y * S, S * s];
  };
  // tracks the near foot; starts to pull back near the end, and we cut on that move
  // hits tight on the lock, then eases back just far enough to see both boots and the bend of the legs; we cut on that move
  const REL: CamKey[] = [
    [0, { x: 0, y: -34, z: 2.3, r: -8 }],
    [LOCK, { x: 0, y: -10, z: 2.7, r: -5 }, 'in'],
    [0.6, { x: 34, y: -98, z: 1.3, r: -3 }, 'io'],
    [1, { x: 50, y: -112, z: 1.15, r: -1 }, 'lin'],
  ];
  const railPix = (): Pix => railSeg(-0.5, 14, { posts: true });
  return {
    id: 'S08',
    type: 'ECU > MCU',
    move: 'three-quarter view down the rail; tight on the lock, eases back to both boots while tracking the slide; cut',
    dur: 2.4,
    in: 'wipe',
    note: 'The hero prop. Two feet drop onto a rail and LOCK on their H-blocks, knees out, then grind down it toward us.',
    sound: 'Metal CLANK on the lock, grind hiss rising as it comes toward us.',
    cam: (c: Ctx): Cam => {
      const k = camAt(REL, c.t),
        [px, py] = on(depth(c.t));
      return { ...k, x: px + k.x, y: py + k.y };
    },
    shake: c => (c.t > LOCK ? 7 * (1 - ramp01(c.t, LOCK, LOCK + 0.2)) : 0) + (c.t > LOCK ? 0.8 : 0),
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.72), mix(col, INK, 0.84), 9), par: 1, loop: true, y: -120 }],
    sprites: c => {
      const d = depth(c.t),
        drop = (1 - ramp01(c.t, 0, LOCK, 'in')) * -150,
        sliding = c.t > LOCK;
      const LIFT = 7; // skate pixels: sits the H-block on top of the rail instead of sunk into it (his note, rev 4)
      const rail = (clipX?: [number, number]): Sprite => ({ pix: railPix(), x: OX8, y: OY8, ax: RAIL_AX, ay: RAIL_AY, scale: S, clipX });
      // The rail is one sprite drawn three times: all of it behind everything, then the part nearer than each
      // skate over that skate — so it runs from the distance, through both grooves, and on past the camera.
      const out: Sprite[] = [rail()];
      for (const far of [true, false]) {
        const dd = d + (far ? STANCE : 0),
          [px, py, sc] = on(dd);
        // crouched: knees apart, so the near skate rolls one way and the far one the other, with a little grind wobble
        const rot = (far ? 5 : -7) + (sliding ? Math.sin(c.time * 23 + (far ? 2 : 0)) * 1.2 : 0),
          ra = (rot * Math.PI) / 180;
        const q = skate3At(46, 18, SKATE3_MID),
          lx = (q[0] - SKATE3_LOCK[0]) * sc,
          ly = (q[1] - SKATE3_LOCK[1]) * sc;
        out.push({
          pix: skate3q(sk, RIDES[sk.id], far),
          x: px,
          y: py + drop - LIFT * sc,
          ax: SKATE3_LOCK[0],
          ay: SKATE3_LOCK[1],
          scale: sc,
          rot,
        });
        out.push({
          pix: leg(sk, far ? 95 : -95, far),
          x: px + lx * Math.cos(ra) - ly * Math.sin(ra),
          y: py + drop - LIFT * sc + lx * Math.sin(ra) + ly * Math.cos(ra),
          ax: LEG_AX,
          ay: LEG_AY,
          scale: sc,
          rot: rot * 0.6,
        });
        out.push(rail([-1e6, px]));
        if (sliding) {
          sparks(out, px + 10 * sc, py - 2, c.time + (far ? 0.3 : 0), far ? 8 : 14, far ? 2 : 3, -70 * sc);
          sparks(out, px + 6 * sc, py + 4, c.time + 0.5, 6, 2, -40 * sc);
        }
      }
      return out;
    },
  };
})();

// ---- S09: the roll-out --------------------------------------------------------------------------------------------
/**
 * Revision 5 (his notes, 2026-12-10): the four no longer roll as one block, and the shot is 5 s longer so they can play on the
 * street the game has now before the rail they all take and the jump (both as approved).
 * Revision 6 (his notes on the video, 2026-12-14): "still the same exact speed and same exact distance" — so the gaps are uneven
 * from the first frame and never stop changing (40 to 250 px, where revision 5 moved between 58 and 70), each rides at their own
 * depth on the pavement, and the wide part of the shot is held closer so it can be seen. The cones and the weave are gone.
 * CRUZ turns fakie late, a second before the rail, and STAYS fakie: hops on backwards, grinds it fakie, leaves it fakie.
 * More of the stage furniture, and it is ridden: a low rail (CRUZ), a brick planter (ROB), a kicker onto a shop awning (MARIA),
 * a concrete planter (SHEA), with a bench planter and tubs along the wall.
 *
 * How it is built. `leadX(s)` is where the front of the pack would be at a steady roll; the camera follows that, as before.
 * A skater is `leadX − slot`: SLOT is how far behind the front each one is, keyed in seconds and eased between keys, so a
 * change of place is a change of pace with no jump in it. LANE is how far up (−) or down (+) the pavement they are from the
 * skating line, keyed along the street (their own x) because it is the street's furniture they steer round. LINES are the
 * things each one rides, as stretches of street: take-off, lock on, pop off, land.
 */
const ADD9 = 5,
  SHIFT9 = 250 * ADD9; // seconds added in revision 5, and how far that moves the rail
const W9 = 2900 + SHIFT9,
  RA = 1150 + SHIFT9,
  RB = 1760 + SHIFT9,
  RH = 30,
  GAP = 64,
  V = 250,
  X0 = 250,
  DUR9 = 8 + ADD9,
  JUMP_AT = 7.3 + ADD9;
const leadX = (s: number): number => X0 + V * s;
type Key9 = [at: number, v: number];
/** Value of a keyed track, eased in and out between keys (no speed at a key, so nothing pops). */
function track(keys: Key9[], at: number): number {
  if (at <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (at <= keys[i][0]) {
      const u = (at - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
      return lerp(keys[i - 1][1], keys[i][1], u * u * (3 - 2 * u));
    }
  return keys[keys.length - 1][1];
}
/** Something ridden: jump from x0 (at height h0) to lock on at x1, grind at height h to x2, pop off and land at x3. `ramp`: a kicker ridden up first. */
interface Line9 {
  x0: number;
  x1: number;
  x2: number;
  x3: number;
  h: number;
  h0?: number;
  up: number;
  down: number;
  grind?: PoseName;
  air?: PoseName;
  /** it has a top you stand over (a planter, an awning): no shadow reaches the street from it */ solid?: boolean;
}
/** The rail all four take, exactly as approved: same hop on, same pop off, each their own grind and grab. */
const RAIL9: Line9 = { x0: RA - 70, x1: RA, x2: RB, x3: RB + 110, h: RH, up: 22, down: 40 };
// the street's furniture, in art pixels along the street
const BENCH9 = { x: 884, w: 110 },
  LOW9 = { x: 1010, w: 150, h: 19 },
  BRICK9 = { x: 1250, w: 130, lane: -3 },
  TUBS9A = [1440, 1502],
  KICK9 = { x: 1610, w: 53, h: 24 };
const SHOP_B9 = { x: 1690, w: 400 },
  BOX9 = { x: 1740, w: 260 },
  SHOP_A9 = { x: 2122, w: 200 },
  TUBS9 = [2150, 2243];
const FAKIE9 = { from: 1900, turn: 72 }; // CRUZ: where the turn to fakie starts and how much street it takes; he does not turn back
interface Part9 {
  slot: Key9[];
  sway: [amp: number, secs: number];
  lane: Key9[];
  lines: Line9[];
  jump: [late: number, high: number];
}
/** In CAST order: CRUZ, MARIA, ROB, SHEA. On the rail the order is CRUZ, ROB, MARIA, SHEA, and the gaps keep moving there too (his note, 2026-12-14: "vary more, throughout the whole scene, including the end"): never closer than about 40. */
// prettier-ignore
const PARTS9: Part9[] = [
  { // CRUZ, all-rounder: pumps ahead for the low rail, coasts while the others catch up, turns fakie past the taco shop and takes the big rail backwards
    slot: [[0, 0], [2, 0], [3.4, -30], [5, 12], [6.5, 40], [8.2, -6], [9.6, -22], [11, 6], [12.2, -12], [13, -4]], sway: [6, 3.1],
    lane: [[900, 0], [1220, 0], [1330, 3], [2200, 3], [2290, 0]],
    lines: [{ x0: LOW9.x - 50, x1: LOW9.x, x2: LOW9.x + LOW9.w, x3: LOW9.x + LOW9.w + 60, h: LOW9.h, up: 16, down: 16, grind: 'soul', air: 'jump' }, RAIL9],
    jump: [0, 1],
  },
  { // MARIA, big air: right on CRUZ's heels at first, eases off and lets ROB by, then sprints at the kicker that throws her up onto the shop's awning
    slot: [[0, 52], [2.2, 64], [4, 128], [5.3, 96], [6.6, 66], [8.2, 118], [9.4, 146], [10.6, 104], [11.8, 132], [13, 112]], sway: [7, 2.3],
    lane: [[900, 1], [1480, 1], [1590, 0]],
    lines: [{ x0: KICK9.x + KICK9.w, x1: SHOP_B9.x + 70, x2: SHOP_B9.x + 350, x3: SHOP_B9.x + 500, h: AWNING_UP, h0: KICK9.h, up: 14, down: 30, grind: 'mizou', air: 'liukang', solid: true }, RAIL9],
    jump: [0.12, 1.3],
  },
  { // ROB, the fast one: starts well back, winds up, swings out past MARIA, cuts in to grind the brick planter, then drifts and closes again
    slot: [[0, 150], [1.6, 156], [3.6, 60], [4.8, 44], [6, 74], [7.4, 104], [8.6, 70], [10, 26], [11.2, 58], [12.3, 40], [13, 52]], sway: [5, 2.9],
    lane: [[700, 5], [1150, 5], [1215, BRICK9.lane], [1400, BRICK9.lane], [1500, 4], [2180, 4], [2290, 0]],
    lines: [{ x0: BRICK9.x - 50, x1: BRICK9.x, x2: BRICK9.x + BRICK9.w, x3: BRICK9.x + BRICK9.w + 56, h: PLANTER_UP, up: 14, down: 14, grind: 'fishbrain', air: 'jump', solid: true }, RAIL9],
    jump: [-0.1, 0.94],
  },
  { // SHEA, locked-in grinds: drops a long way back taking it easy, then puts his head down, catches them and takes the whole planter under MARIA's awning
    slot: [[0, 205], [2.5, 218], [4, 262], [5.6, 196], [7.2, 180], [8.6, 178], [9.8, 214], [11, 176], [12.2, 200], [13, 186]], sway: [5, 3.7],
    lane: [[900, 2], [1560, 2], [1670, BACK_LANE], [2062, BACK_LANE], [2132, 0]],
    lines: [{ x0: BOX9.x - 50, x1: BOX9.x, x2: BOX9.x + BOX9.w, x3: BOX9.x + BOX9.w + 56, h: PLANTER_UP, up: 12, down: 12, grind: 'frontside', air: 'jump', solid: true }, RAIL9],
    jump: [0.22, 1.14],
  },
];
/** How far behind the front of the pack skater i is at second s. The sway (a few pixels, each to their own slow beat) only starts once the camera has left the close-up. */
const slot9 = (i: number, s: number): number => {
  const P = PARTS9[i],
    w = (s * Math.PI * 2) / P.sway[1] + i * 1.7;
  // nobody holds a pace exactly: two slow beats on top of the keyed gaps, from the pull-out on; smaller on the rail, where the keys do the work
  return (
    track(P.slot, s) +
    P.sway[0] * (Math.sin(w) + 0.5 * Math.sin(w * 2.3 + i)) * ramp01(s, 1.6, 3.2, 'io') * (1 - 0.6 * ramp01(s, 7.8, 8.8, 'io'))
  );
};
/**
 * What the four do on the street that can be heard, with the second of the shot it happens: read off the same tracks the
 * picture is drawn from (`leadX`, `slot9`, each one's LINES and the jump), so the sound cannot drift from what is seen.
 * `who` is the place in CAST. `hop`: leaves the ground for something; `lock`: lands on it and grinds for `len` seconds
 * (`rail`: steel, otherwise a planter's edge or an awning's bar); `land`: back on the street; `kick`: up the kicker;
 * `turn`: CRUZ to fakie; `jump`: the launch off the rail at the end (nobody lands in the shot).
 */
export interface StreetMove {
  s: number;
  who: number;
  kind: 'hop' | 'lock' | 'land' | 'kick' | 'turn' | 'jump';
  len?: number;
  rail?: boolean;
}
export function streetMoves(): StreetMove[] {
  const out: StreetMove[] = [],
    STEP = 1 / 240,
    xOf = (i: number, s: number): number => leadX(s) - slot9(i, s);
  PARTS9.forEach((P, i) => {
    const leave = JUMP_AT + P.jump[0]; // from here on they are in the air off the rail
    /** The second skater i passes x, or -1 if not before the jump. */
    const when = (x: number): number => {
      for (let s = STEP; s < leave; s += STEP) if (xOf(i, s - STEP) <= x && xOf(i, s) > x) return s;
      return -1;
    };
    for (const L of P.lines) {
      const [t0, t1, t2, t3] = [L.x0, L.x1, L.x2, L.x3].map(when);
      if (t0 >= 0) out.push({ s: t0, who: i, kind: 'hop' });
      if (t1 >= 0) out.push({ s: t1, who: i, kind: 'lock', len: (t2 >= 0 ? t2 : leave) - t1, rail: L === RAIL9 || L.h === LOW9.h });
      if (t2 >= 0) out.push({ s: t2, who: i, kind: 'hop' });
      if (t3 >= 0) out.push({ s: t3, who: i, kind: 'land' });
    }
    if (i === 1) {
      const k = when(KICK9.x);
      if (k >= 0) out.push({ s: k, who: i, kind: 'kick' });
    }
    if (i === 0) {
      const t = when(FAKIE9.from);
      if (t >= 0) out.push({ s: t, who: i, kind: 'turn' });
    }
    if (leave < DUR9) out.push({ s: leave, who: i, kind: 'jump' });
  });
  return out.sort((a, b) => a.s - b.s);
}
const fk = (sk: SkaterDef, n: number): Pix => once(`fk|${sk.id}|${n}`, () => drawFakie(sk, n));
/** A pose done fakie: the game's own fakie version (head turned toward travel), to be drawn mirrored. */
const ffr = (sk: SkaterDef, pose: PoseName): Pix => once(`fg|${sk.id}|${pose}`, () => drawSkater(sk, POSES[pose], true));
const spin = (sk: SkaterDef, n: number): Pix =>
  once(`spin|${sk.id}|${n % SPIN_FRAMES}`, () => drawSpin(sk, ((n % SPIN_FRAMES) * 360) / SPIN_FRAMES));
const at9 = (f: Prop, x: number, lane = 0): Sprite => ({ pix: f.pix, x, y: GROUND + lane, ax: f.ox, ay: f.oy });
const SEC9 = (s: number): number => s / DUR9;
// The opening (close-up, pull-out) and the ending (push-in on the grind, pull-out, punch on the jump) are the approved moves at
// their old moments, the ending 5 s later; between them the camera stays wide so the street and all four can be read.
// prettier-ignore
const CAM9: CamKey[] = [
  [0, { x: 6, y: GROUND - 36, z: 2.6, r: -5 }], [SEC9(1.28), { x: -6, y: GROUND - 40, z: 2.3, r: -2 }, 'lin'],
  [SEC9(2.88), { x: -78, y: 196, z: 1.2, r: 0 }, 'io'], [SEC9(4 + ADD9), { x: -92, y: 196, z: 1.2, r: 0 }, 'lin'],
  [SEC9(5.28 + ADD9), { x: -100, y: 232, z: 1.75, r: 6 }, 'io'], [SEC9(6.4 + ADD9), { x: -84, y: 214, z: 1.4, r: -3 }, 'io'],
  [SEC9(7.44 + ADD9), { x: -40, y: 180, z: 1, r: 0 }, 'io'], [1, { x: 10, y: 196, z: 1.25, r: -4 }, 'in'],
];
const s09: Shot = {
  id: 'S09',
  type: 'CU > WS > MS > WS',
  move: 'tracking; pull-out to reveal the crew; follows them down the street; dutch push-in on the grind; pull-out; punch on the jump',
  dur: DUR9,
  in: 'wipe',
  note: 'Tight on one skater. Pull out: four of them, strung out, each at their own pace and never the same distance apart. ROB speeds past MARIA, SHEA drops back and catches up, and they play down the street — a low rail, a brick planter, a kicker up to a shop awning, a long planter — then CRUZ turns fakie and they take the same rail one after another, CRUZ backwards, and launch together.',
  sound:
    'Full beat drops on the pull-out. Wheel rumble, short grind hisses as each takes a line, four stacking up on the rail, silence in the air.',
  cam: (c: Ctx): Cam => {
    const k = camAt(CAM9, c.t);
    return { ...k, x: Math.min(W9 - 330, k.x + leadX(c.s)) };
  },
  layers: () =>
    city(W9, 0, p => {
      rail(p, RA, RB - RA, RH);
      p.blit(flyer({ title: COMP, sub: ['STREET COMP', 'THIS SATURDAY', 'ALL CREWS'] }), 780, WALL_TOP + 2);
      // two of the game's shops in the wall's line, and its planters at their feet: nobody goes behind these, so they are part of the street
      stand(p, prop('ledge', BENCH9.w, PLANTER_UP, { id: 3, look: 'planter-bench' }), BENCH9.x, BACK_LANE);
      stand(p, prop('ledge', BRICK9.w, PLANTER_UP, { id: 1, look: 'planter-brick' }), BRICK9.x, BRICK9.lane);
      TUBS9A.forEach((x, k) => stand(p, prop('ledge', 53, PLANTER_UP, { id: k + 4, look: 'planter-tub' }), x, BACK_LANE));
      stand(p, prop('rail', SHOP_A9.w, AWNING_UP, { id: 3, skin: 'awning' }), SHOP_A9.x);
      TUBS9.forEach((x, k) => stand(p, prop('ledge', 53, PLANTER_UP, { id: k, look: 'planter-tub' }), x, BACK_LANE));
      stand(p, prop('rail', SHOP_B9.w, AWNING_UP, { id: 1, skin: 'awning' }), SHOP_B9.x);
      stand(p, prop('ledge', BOX9.w, PLANTER_UP, { id: 2, look: 'planter-box' }), BOX9.x, BACK_LANE);
    }).layers,
  sprites: c => {
    const out: Sprite[] = [],
      lead = leadX(c.s);
    // things on the skating line that somebody passes behind: drawn in depth order with the skaters (the rail's `at`: 0 = the line itself)
    const items: { at: number; draw: () => void }[] = [];
    const near = (x: number, w: number): boolean => x + w > lead - 900 && x < lead + 700;
    if (near(LOW9.x, LOW9.w)) items.push({ at: 0, draw: () => out.push(at9(prop('rail', LOW9.w, LOW9.h), LOW9.x)) });
    if (near(KICK9.x, KICK9.w)) items.push({ at: 0, draw: () => out.push(at9(prop('kicker', KICK9.w, KICK9.h), KICK9.x)) });
    for (let i = CAST.length - 1; i >= 0; i--) {
      const { sk, grind, air } = CAST[i],
        P = PARTS9[i],
        gap = slot9(i, c.s),
        x = lead - gap,
        lane = track(P.lane, x);
      let h = 0,
        rot = 0,
        sparkY = -1,
        over = false,
        pn: PoseName | null = null,
        turning: Pix | null = null;
      // CRUZ turns fakie with the game's own turn frames and stays that way: its fakie roll, and every pose after it done fakie (never a plain mirror)
      const back = i === 0 && x > FAKIE9.from + FAKIE9.turn;
      if (i === 0 && x > FAKIE9.from && !back) turning = spin(sk, Math.round(((x - FAKIE9.from) / FAKIE9.turn) * (SPIN_FRAMES / 2)));
      if (i === 1 && x > KICK9.x && x <= KICK9.x + KICK9.w) {
        h = (KICK9.h * (x - KICK9.x)) / KICK9.w;
        rot = -18;
        pn = 'roll0';
        over = true;
      } // up the kicker
      for (const L of P.lines) {
        if (x <= L.x0 || x > L.x3 + 30) continue;
        const g = L.grind ?? grind,
          a = L.air ?? air;
        if (x <= L.x1) {
          const u = (x - L.x0) / (L.x1 - L.x0);
          h = lerp(L.h0 ?? 0, L.h, u) + L.up * Math.sin(Math.PI * u);
          pn = 'jump';
        } else if (x <= L.x2) {
          h = L.h;
          pn = g;
          sparkY = GROUND + lane - L.h;
          over = !!L.solid;
        } else if (x <= L.x3) {
          const u = (x - L.x2) / (L.x3 - L.x2);
          h = L.h * (1 - u) + L.down * Math.sin(Math.PI * u);
          pn = u < 0.75 ? a : 'fall';
        } else pn = 'land';
      }
      // the jump: together, but not as one — a frame or two early or late, a few pixels higher or lower
      const js = c.s - JUMP_AT - P.jump[0];
      if (js > 0) {
        const u = js / 1.4;
        h = 64 * Math.sin(Math.PI * u) * P.jump[1];
        pn = u < 0.2 ? 'jump' : air;
      }
      // the stride keeps time with the street going by, so whoever is making up ground is also skating harder
      const pix = pn
          ? back
            ? ffr(sk, pn)
            : frame(sk, pn)
          : (turning ??
            (back
              ? fk(sk, Math.floor(c.s * 5) % FAKIE_FRAMES)
              : frame(sk, ROLL[(Math.floor(c.s * 9 + ((i * GAP - gap) * 9) / V) + i) % 4]))),
        flip = back && pn !== null;
      // the shadow on the street shrinks as they leave it and is gone high up; over a planter or an awning there is none to see (his note, 2026-12-14)
      if (!over && h < 76) out.push({ pix: shadow(), x, y: GROUND + lane + 2, scale: Math.max(0.35, 1 - h / 100) });
      items.push({
        at: lane + (h > 0 ? 0.5 : 0.25),
        draw: () => {
          out.push({ pix, x, y: GROUND + lane - h, ax: flip ? 71 - OX : OX, ay: GY, rot, flip });
          if (sparkY !== -1) sparks(out, x - 8, sparkY, c.time + i * 0.3, 6, 2, 26);
        },
      });
    }
    // further up the pavement first; at the same depth, the order they were listed in (the back of the pack first, as before)
    items
      .map((it, n) => ({ it, n }))
      .sort((p, q) => p.it.at - q.it.at || p.n - q.n)
      .forEach(e => e.it.draw());
    return out;
  },
};

// ---- S10: freeze ---------------------------------------------------------------------------------------------------
const s10: Shot = {
  id: 'S10',
  type: 'WS (freeze-frame)',
  move: 'static, punch-in settle',
  dur: 1.8,
  note: 'Freeze at the top of the jump: all four mid-trick, each a different grab, CRUZ fakie. Their name slams in: this is the crew.',
  sound: 'Music cuts to one held chord. Record-scratch stab.',
  cam: [
    [0, { x: 320, y: 180, z: 1.3 }],
    [0.14, { x: 320, y: 180, z: 1 }, 'back'],
    [1, { x: 320, y: 176, z: 1.05 }, 'lin'],
  ],
  layers: () => [{ pix: burst(SW, SH, 320, 210, 0x54206e, 0x26134c), par: 1 }],
  sprites: c => {
    const out: Sprite[] = CAST.map(({ sk, air }, i) => ({
      // CRUZ left the rail fakie, so he is fakie in the freeze too (his answer, 2026-12-14)
      pix: i === 0 ? ffr(sk, air) : frame(sk, air),
      flip: i === 0,
      x: 110 + i * 140,
      y: [250, 204, 224, 266][i] - c.t * 6,
      ax: i === 0 ? 71 - OX : OX,
      ay: GY,
      scale: 3 * ramp01(c.t, i * 0.04, 0.12 + i * 0.04, 'back'),
    })).filter(s => s.scale > 0.05);
    // the crew's name lands under them
    if (c.t > 0.3)
      out.push({
        pix: tag(CREW, 6, 0xffffff, 0x3dff8f),
        x: SW / 2,
        y: 316,
        scale: lerp(2.2, 1, ramp01(c.t, 0.3, 0.42, 'back')),
        space: 'screen',
      });
    return out;
  },
};

// ---- S11: title ----------------------------------------------------------------------------------------------------
/**
 * Revision 8 (his notes, 2026-12-14): "they're still equidistant — make them vary" and "the background should be more interesting".
 * So each crosses at their own speed (165 to 235 px/s: ROB comes from the back and passes two of them), and the street is the
 * game's: two shops, planters, a low rail. SHEA takes the bench planter, MARIA pops a grab, ROB grinds the rail, CRUZ just rolls.
 */
const BENCH11 = { x: 190, w: 110 },
  RAIL11 = { x: 430, w: 150, h: 19 };
interface Part11 {
  x0: number;
  v: number;
  lane: Key9[];
  line?: Line9;
  hop?: [at: number, secs: number, high: number];
}
/** In CAST order: CRUZ, MARIA, ROB, SHEA. */
// prettier-ignore
const PARTS11: Part11[] = [
  { x0: 120, v: 175, lane: [[0, 3]] },
  { x0: 60, v: 165, lane: [[0, 2]], hop: [1.45, 0.95, 46] },
  { x0: -40, v: 235, lane: [[0, 0]], line: { x0: RAIL11.x - 50, x1: RAIL11.x, x2: RAIL11.x + RAIL11.w, x3: RAIL11.x + RAIL11.w + 60, h: RAIL11.h, up: 16, down: 16, grind: 'makio', air: 'jump' } },
  { x0: -150, v: 205, lane: [[310, BACK_LANE], [400, 1]], line: { x0: BENCH11.x - 50, x1: BENCH11.x, x2: BENCH11.x + BENCH11.w, x3: BENCH11.x + BENCH11.w + 56, h: PLANTER_UP, up: 12, down: 12, grind: 'frontside', air: 'jump', solid: true } },
];
const s11: Shot = {
  id: 'S11',
  type: 'TITLE over WS',
  move: 'slow track right',
  dur: 3.2,
  in: 'wipe',
  note: 'The RETRO SK8 logo slams in over the street. The crew rolls through underneath, each at their own speed — one on a planter, one on a rail, one in the air, one passing. Hand-off to the menu.',
  sound: 'Beat back in for one bar, ends on a hit. Menu loop takes over.',
  cam: [
    [0, { x: 320, y: 180, z: 1 }],
    [1, { x: 420, y: 180, z: 1 }, 'lin'],
  ],
  layers: () =>
    city(1400, 0, p => {
      stand(p, prop('ledge', BENCH11.w, PLANTER_UP, { id: 3, look: 'planter-bench' }), BENCH11.x, BACK_LANE);
      // the shops stand either side of the middle of the frame, so their signs stay clear of the title's two lines
      stand(p, prop('rail', 200, AWNING_UP, { id: 3, skin: 'awning' }), -30);
      [-6, 100].forEach((x, k) => stand(p, prop('ledge', 53, PLANTER_UP, { id: k, look: 'planter-tub' }), x, BACK_LANE));
      p.blit(flyer({ title: COMP, sub: ['STREET COMP', 'THIS SATURDAY', 'ALL CREWS'] }), 330, WALL_TOP + 2);
      stand(p, prop('rail', 300, AWNING_UP, { id: 1, skin: 'awning' }), 600);
      stand(p, prop('ledge', 200, PLANTER_UP, { id: 2, look: 'planter-box' }), 624, BACK_LANE);
    }).layers,
  sprites: c => {
    const out: Sprite[] = [],
      items: { at: number; draw: () => void }[] = [{ at: 0, draw: () => out.push(at9(prop('rail', RAIL11.w, RAIL11.h), RAIL11.x)) }];
    CAST.forEach(({ sk, grind, air }, i) => {
      const P = PARTS11[i],
        x = P.x0 + P.v * c.s,
        lane = track(P.lane, x),
        L = P.line;
      let h = 0,
        over = false,
        spark = false,
        pn: PoseName | null = null;
      if (L && x > L.x0 && x <= L.x3 + 30) {
        if (x <= L.x1) {
          const u = (x - L.x0) / (L.x1 - L.x0);
          h = L.h * u + L.up * Math.sin(Math.PI * u);
          pn = 'jump';
        } else if (x <= L.x2) {
          h = L.h;
          pn = L.grind ?? grind;
          spark = true;
          over = !!L.solid;
        } else if (x <= L.x3) {
          const u = (x - L.x2) / (L.x3 - L.x2);
          h = L.h * (1 - u) + L.down * Math.sin(Math.PI * u);
          pn = u < 0.75 ? (L.air ?? air) : 'fall';
        } else pn = 'land';
      }
      if (P.hop) {
        const u = (c.s - P.hop[0]) / P.hop[1];
        if (u > 0 && u < 1) {
          h = P.hop[2] * Math.sin(Math.PI * u);
          pn = u < 0.18 ? 'jump' : u > 0.85 ? 'fall' : air;
        }
      }
      const pix = frame(sk, pn ?? ROLL[(Math.floor((c.s * 9 * P.v) / 190) + i) % 4]);
      if (!over && h < 76) out.push({ pix: shadow(), x, y: GROUND + lane + 2, scale: Math.max(0.35, 1 - h / 100) });
      items.push({
        at: lane + 0.25,
        draw: () => {
          out.push({ pix, x, y: GROUND + lane - h, ax: OX, ay: GY });
          if (spark) sparks(out, x - 8, GROUND + lane - h, c.time + i * 0.3, 6, 2, 26);
        },
      });
    });
    items
      .map((it, n) => ({ it, n }))
      .sort((p, q) => p.it.at - q.it.at || p.n - q.n)
      .forEach(e => e.it.draw());
    const slam = ramp01(c.t, 0.04, 0.16, 'back');
    // UI-09: the title is the logo, centred, slammed on like the name it replaced; the line under it is gone (his note)
    // (2026-12-16, his note: "shrink logo a bit more on title screen": the 72 in place of the 96)
    // UI-13: in the game the logo is the smooth picture, laid over the film by IntroScene where this sprite says (`over`); a tool that films or boards the scene paints this pixel one
    out.push({ pix: logo(72), x: SW / 2, y: 52, scale: lerp(2.6, 1, slam), space: 'screen', over: 'logo' });
    if (c.t > 0.45 && Math.floor(c.s * 3) % 2 === 0)
      out.push({ pix: label('TAP TO ROLL', 2, INK, 0x3dff8f), x: SW / 2, y: 184, space: 'screen' });
    return out;
  },
};

export const intro: Scene = {
  id: 'intro',
  title: 'Intro / title sequence',
  bpm: 120,
  shots: [
    s01,
    snap('S02', 0, 1.4, 'A buckle snaps shut. Somebody is getting ready.'),
    snap('S03a', 1, 0.5, 'Another.'),
    snap('S03b', 2, 0.5, 'Another.'),
    snap('S03c', 3, 0.5, 'Four skaters. Different skates, same click.'),
    card('S04', 0),
    card('S05', 1),
    card('S06', 2),
    card('S07', 3),
    s08,
    s09,
    s10,
    s11,
  ],
};
