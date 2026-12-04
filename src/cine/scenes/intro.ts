/**
 * SCENE 00 — INTRO / TITLE SEQUENCE (proof of concept).
 * Storyboard, intent and open notes: docs/story/scenes/00-intro.md. Shot table: `npm run board -- intro`.
 *
 * Structure in four beats, ~31 s at 120 bpm (one bar = 2 s; cuts land on bars or half-bars):
 *   1. THE GOAL      S01        the flyer: there is a comp, and a crown
 *   2. GEAR UP       S02–S03    buckles snap shut
 *   3. ROLL CALL     S04–S07    four cards: face, name, what they ride
 *   4. THE PROMISE   S08–S11    the skate that makes it possible, the crew rolling as one, title
 */
import { SKATERS, type SkaterDef } from '../../core/skaters';
import { INK, Pix, mix } from '../../game/art/pixel';
import { GY, OX, POSES, drawSkater, type PoseName } from '../../game/art/skater';
import { GROUND, PORTRAIT_H, PORTRAIT_W, RIDES, SETUP_NAME, SKATE_AT, WALL_TOP, bigSkate, burst, callout, city, flyer, portrait, leg, rail, railAt, railSeg, skate3At, skate3q, speedCard, LEG_AX, LEG_AY, RAIL_AX, RAIL_AY, SKATE3_LOCK, SKATE3_MID } from '../art';
import { SH, SW, camAt, lerp, once, ramp01, type Cam, type CamKey, type Ctx, type Scene, type Shot, type Sprite } from '../engine';
import { label, tag } from '../font';

// ---- story placeholders (decide these in the story room; see docs/story/BIBLE.md) -----------------------------------
const COMP: [string, string] = ['GLOBAL', 'GRIND'];   // tentative (2026-12-03)
const CREW = 'SK8ATX';                                // tentative (2026-12-03)
const GAME = 'SK8SCROLLER';

// ---- cast ---------------------------------------------------------------------------------------------------------
const [RIO, DEX, NOVA, TANK] = SKATERS;
/** Card colour and the tricks each one shows off. */
const CAST: { sk: SkaterDef; col: number; grind: PoseName; air: PoseName }[] = [
  { sk: RIO, col: 0xff3d6e, grind: 'soul', air: 'mute' },
  { sk: NOVA, col: 0x00c2ee, grind: 'topsoul', air: 'rocket' },
  { sk: DEX, col: 0x3dff8f, grind: 'makio', air: 'safety' },
  { sk: TANK, col: 0xffb000, grind: 'royale', air: 'stale' },
];
const frame = (sk: SkaterDef, pose: PoseName): Pix => once(`sk|${sk.id}|${pose}`, () => drawSkater(sk, POSES[pose]));
const ROLL: PoseName[] = ['roll0', 'roll1', 'roll2', 'roll3'];
const skate = (sk: SkaterDef, buckle: number, spin = 0): Pix => {
  const b = Math.round(buckle * 6), sp = Math.round(spin * 8) % 8;
  return once(`bs|${sk.id}|${b}|${sp}`, () => bigSkate(sk, RIDES[sk.id], b / 6, (sp * Math.PI * 2) / 24));
};
const dot = (c: number, n = 2): Pix => once(`dot|${c}|${n}`, () => { const p = new Pix(n, n); p.rect(0, 0, n, n, c); return p; });
const shadow = (): Pix => once('shadow', () => { const p = new Pix(26, 4); p.disc(13, 2, 13, 2, mix(INK, 0x363650, 0.3)); return p; });
const fract = (x: number): number => x - Math.floor(x);
/** Grind sparks thrown backwards from (x, y). Positions are a pure function of time. */
function sparks(out: Sprite[], x: number, y: number, time: number, n: number, size = 2, reach = 34): void {
  for (let k = 0; k < n; k++) {
    const u = fract(time * 2.6 + k * 0.381), a = 0.5 + fract(k * 0.618) * 1.1;
    out.push({ pix: dot(u < 0.35 ? 0xffffff : u < 0.7 ? 0xffd23f : 0xff7b00, size), x: x - Math.cos(a) * u * reach, y: y + (u * u * 0.9 - u * 0.5) * reach * Math.sin(a) });
  }
}

// ---- S01: the flyer -----------------------------------------------------------------------------------------------
const LIFT = 200, FLYER_X = 150;
const s01: Shot = {
  id: 'S01', type: 'ELS > INSERT', move: 'tilt down, push-in', dur: 3.6, letterbox: true,
  note: 'Night city. We drop from the rooftops to a flyer taped to a wall: there is a comp. That is the goal.',
  sound: 'City hum, distant train. Kick drum starts on the push-in.',
  cam: [
    [0, { x: 320, y: 180, z: 1 }], [0.42, { x: 320, y: 180 + LIFT, z: 1 }, 'io'], [0.55, { x: 320, y: 180 + LIFT, z: 1 }],
    [0.92, { x: FLYER_X + 43, y: WALL_TOP + LIFT + 48, z: 3, r: -3 }, 'io'], [1, { x: FLYER_X + 43, y: WALL_TOP + LIFT + 48, z: 3.1, r: -3 }, 'lin'],
  ],
  layers: () => city(900, LIFT, (p, dy) => p.blit(flyer({ title: COMP, sub: ['STREET COMP', 'THIS SATURDAY', 'ALL CREWS'] }), FLYER_X, WALL_TOP + dy + 2)).layers,
};

// ---- S02–S03: buckles ---------------------------------------------------------------------------------------------
function snap(id: string, n: number, dur: number, note: string): Shot {
  const { sk, col } = CAST[n], sx = 150, sy = 44, S = 1.5;
  const bx = sx + SKATE_AT.buckle[0] * S, by = sy + SKATE_AT.buckle[1] * S, hit = dur > 1 ? 0.5 : 0.35;
  return {
    id, type: 'ECU', move: n ? 'static, punch on the click' : 'slow push-in, punch on the click', dur, note,
    sound: 'CLICK (ratchet) on the beat.',
    cam: [[0, { x: bx + 40, y: by + 30, z: 1.9, r: n % 2 ? 4 : -4 }], [hit, { x: bx + 30, y: by + 26, z: 2.1, r: n % 2 ? 3 : -3 }, 'lin'], [hit + 0.06, { x: bx + 30, y: by + 26, z: 2.5, r: 0 }, 'snap'], [1, { x: bx + 34, y: by + 30, z: 2.3, r: 0 }, 'out']],
    shake: c => (c.t > hit ? 5 * (1 - ramp01(c.t, hit, hit + 0.2)) : 0),
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.62), mix(col, INK, 0.76), n + 3), par: 1, loop: true, y: -120 }],
    sprites: c => {
      const out: Sprite[] = [{ pix: skate(sk, ramp01(c.t, hit - 0.16, hit, 'in')), x: sx, y: sy, ax: 0, ay: 0, scale: S }];
      if (c.t > hit) out.push({ pix: tag('CLICK!', 3, 0xffffff, col), x: bx + 86, y: by - 18 - ramp01(c.t, hit, 1) * 6, scale: lerp(0.4, 1, ramp01(c.t, hit, hit + 0.12, 'back')) });
      return out;
    },
  };
}

// ---- S04–S07: roll call -------------------------------------------------------------------------------------------
function card(id: string, n: number): Shot {
  const { sk, col, grind } = CAST[n], flip = n % 2 === 1;          // alternate sides so the cuts don't feel like a slideshow
  const X = (x: number): number => (flip ? SW - x : x);
  return {
    id, type: 'CARD (MCU)', move: 'slide-in, slow push, slight dutch', dur: 2, in: 'wipe',
    note: `${sk.name} — ${sk.blurb.toLowerCase()}. Face, name, what they ride. One trick so you know their style.`,
    sound: 'Name hit: scratch + crowd "hey!" on beat 1.',
    cam: [[0, { x: 320, y: 180, z: 1.12, r: flip ? -3 : 3 }], [0.12, { x: 320, y: 180, z: 1, r: flip ? -1.5 : 1.5 }, 'snap'], [1, { x: flip ? 312 : 328, y: 178, z: 1.07, r: 0 }, 'lin']],
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.5), mix(col, INK, 0.68), n), par: 1, loop: true, y: -120 }],
    sprites: c => {
      const inP = ramp01(c.t, 0, 0.16, 'back'), inN = ramp01(c.t, 0.06, 0.22, 'back');
      const face = once(`face|${sk.id}`, () => portrait(sk));
      const out: Sprite[] = [
        { pix: face, x: X(lerp(-140, 165, inP)), y: SH + 14, ax: PORTRAIT_W / 2, ay: PORTRAIT_H, scale: 1.75, flip },
        { pix: tag(sk.name, 9, 0xffffff, col), x: X(lerp(SW + 200, 455, inN)), y: 96 },
      ];
      if (c.t > 0.24) out.push({ pix: label(sk.blurb, 2, 0xf5f5f5), x: X(455), y: 152 });
      if (c.t > 0.32) out.push({ pix: label(`RIDES: ${SETUP_NAME[RIDES[sk.id]]}`, 2, INK, col), x: X(455), y: 176 });
      // a taste of how they skate: rolls in, then locks their grind on a rail
      const u = ramp01(c.t, 0.3, 0.62, 'out'), on = c.t > 0.62, railY = 318, px = X(lerp(SW + 60, 462, u));
      out.push({ pix: once('cardrail', () => { const p = new Pix(210, 8); p.rect(0, 0, 210, 2, 0xf4f7ff); p.rect(0, 2, 210, 3, 0xb8c2d8); p.rect(0, 5, 210, 3, 0x565f7a); return p; }), x: X(455), y: railY + 3 });
      out.push({ pix: frame(sk, on ? grind : c.t > 0.5 ? 'jump' : ROLL[Math.floor(c.s * 9) % 4]), x: px, y: railY - (c.t > 0.5 && !on ? 16 : 0), ax: OX, ay: GY, scale: 2, flip });
      if (on) sparks(out, px - (flip ? -10 : 10), railY, c.time, 7, 2, flip ? -30 : 30);
      return out;
    },
  };
}

// ---- S08: the skate -----------------------------------------------------------------------------------------------
const s08: Shot = (() => {
  const sk = NOVA, col = 0x7b2ff7, S = 1.25, OX8 = 246, OY8 = 288, LOCK = 0.16, D0 = 0.5, STANCE = 0.5;
  /** How far up the rail the near skate is: it lands at D0 and slides toward us to 0. */
  const depth = (t: number): number => (t < LOCK ? D0 : lerp(D0, 0, ramp01(t, LOCK, 0.62, 'out')));
  /** Screen position and size of whatever is locked on the rail at depth d. */
  const on = (d: number): [number, number, number] => { const [x, y, s] = railAt(d); return [OX8 + x * S, OY8 + y * S, S * s]; };
  /** A point of the side-view skate, for the skate locked at depth d. */
  const pt = (d: number, x: number, y: number, off = 0): [number, number] => { const [px, py, sc] = on(d), q = skate3At(x, y, off); return [px + (q[0] - SKATE3_LOCK[0]) * sc, py + (q[1] - SKATE3_LOCK[1]) * sc]; };
  const co = [callout('H-BLOCK', -70, 44, 0xffd23f), callout('SOUL PLATE', 60, -70, 0x3dff8f), callout('CUFF', -70, -24, 0x00d9ff), callout('GRIND WHEELS', 70, 34, 0xff3d6e)];
  const REL: CamKey[] = [[0, { x: 0, y: -34, z: 2.4, r: -8 }], [LOCK, { x: 0, y: -8, z: 2.8, r: -5 }, 'in'], [0.4, { x: 10, y: -14, z: 2.2, r: -3 }, 'out'], [1, { x: 10, y: -14, z: 2.2, r: -3 }]];
  return {
    id: 'S08', type: 'ECU > CU', move: 'three-quarter view down the rail; tracks the slide toward camera; pull-out', dur: 3.8, in: 'wipe',
    note: 'The hero prop. Two feet drop onto a rail and LOCK on their H-blocks, then grind down it toward us. Pull out to name the parts.',
    sound: 'Metal CLANK on the lock, grind hiss rising as it comes toward us, cut to silence on the callouts.',
    cam: (c: Ctx): Cam => {
      const k = camAt(REL, c.t), [px, py] = on(depth(c.t)), w = ramp01(c.t, 0.42, 0.66, 'io');
      return { x: lerp(px + k.x, 330, w), y: lerp(py + k.y, 178, w), z: lerp(k.z, 1, w), r: lerp(k.r ?? 0, 0, w) };
    },
    shake: c => (c.t > LOCK ? 7 * (1 - ramp01(c.t, LOCK, LOCK + 0.14)) : 0) + (c.t > LOCK && c.t < 0.62 ? 0.8 : 0),
    layers: () => [{ pix: speedCard(SW, SH + 240, mix(col, INK, 0.72), mix(col, INK, 0.84), 9), par: 1, loop: true, y: -120 }],
    sprites: c => {
      const d = depth(c.t), drop = (1 - ramp01(c.t, 0, LOCK, 'in')) * -150, sliding = c.t > LOCK && c.t < 0.62;
      const out: Sprite[] = [{ pix: railSeg(-0.07, 14, { posts: true }), x: OX8, y: OY8, ax: RAIL_AX, ay: RAIL_AY, scale: S }];
      // far foot first (further up the rail, smaller and dimmer), then the near one
      for (const far of [true, false]) {
        const dd = d + (far ? STANCE : 0), [px, py, sc] = on(dd), cuff = pt(dd, 46, 18, SKATE3_MID);
        out.push({ pix: skate3q(sk, RIDES[sk.id], far), x: px, y: py + drop, ax: SKATE3_LOCK[0], ay: SKATE3_LOCK[1], scale: sc });
        out.push({ pix: leg(sk, far), x: cuff[0], y: cuff[1] + drop, ax: LEG_AX, ay: LEG_AY, scale: sc });
        // the length of rail just in front of this skate passes in front of its far wheels
        out.push({ pix: railSeg(-0.07, 0.03), x: px, y: py, ax: RAIL_AX, ay: RAIL_AY, scale: sc });
        if (sliding) { sparks(out, px + 10 * sc, py - 2, c.time + (far ? 0.3 : 0), far ? 8 : 14, far ? 2 : 3, -70 * sc); sparks(out, px + 6 * sc, py + 4, c.time + 0.5, 6, 2, -40 * sc); }
      }
      out.push({ pix: railSeg(-0.07, -0.069, { cap: true }), x: OX8, y: OY8, ax: RAIL_AX, ay: RAIL_AY, scale: S });   // the rail's cut end
      const pts = [pt(0, 113, 150, 13), pt(0, 206, 123), pt(0, 30, 66), pt(0, 146, 164, 13)];
      co.forEach((k, i) => { if (c.t > 0.66 + i * 0.07) out.push({ pix: k.pix, x: pts[i][0], y: pts[i][1], ax: k.ax, ay: k.ay }); });
      return out;
    },
  };
})();

// ---- S09: the roll-out --------------------------------------------------------------------------------------------
const W9 = 2900, RA = 1150, RB = 1760, RH = 30, GAP = 64, V = 250, X0 = 250, DUR9 = 8, JUMP_AT = 7.3;
const leadX = (s: number): number => X0 + V * s;
const CAM9: CamKey[] = [
  [0, { x: 6, y: GROUND - 36, z: 2.6, r: -5 }], [0.16, { x: -6, y: GROUND - 40, z: 2.3, r: -2 }, 'lin'],
  [0.36, { x: -70, y: 180, z: 1, r: 0 }, 'io'], [0.5, { x: -86, y: 180, z: 1, r: 0 }, 'lin'],
  [0.66, { x: -100, y: 232, z: 1.75, r: 6 }, 'io'], [0.8, { x: -84, y: 214, z: 1.4, r: -3 }, 'io'],
  [0.93, { x: -40, y: 180, z: 1, r: 0 }, 'io'], [1, { x: 10, y: 196, z: 1.25, r: -4 }, 'in'],
];
const s09: Shot = {
  id: 'S09', type: 'CU > WS > MS > WS', move: 'tracking; pull-out to reveal the crew; dutch push-in on the grind; pull-out; punch on the jump', dur: DUR9, in: 'wipe',
  note: 'Tight on one skater. Pull out: four of them, rolling as one. They take the same rail one after another, then launch together.',
  sound: 'Full beat drops on the pull-out. Wheel rumble, four grind hisses stacking up, silence in the air.',
  cam: (c: Ctx): Cam => { const k = camAt(CAM9, c.t); return { ...k, x: Math.min(W9 - 330, k.x + leadX(c.s)) }; },
  layers: () => city(W9, 0, p => {
    rail(p, RA, RB - RA, RH);
    p.blit(flyer({ title: COMP, sub: ['STREET COMP', 'THIS SATURDAY', 'ALL CREWS'] }), 780, WALL_TOP + 2);
  }).layers,
  sprites: c => {
    const out: Sprite[] = [];
    for (let i = CAST.length - 1; i >= 0; i--) {
      const { sk, grind, air } = CAST[i], x = leadX(c.s) - i * GAP;
      let h = 0, pose: PoseName = ROLL[(Math.floor(c.s * 9) + i) % 4];
      if (x > RA - 70 && x <= RA) { const u = (x - (RA - 70)) / 70; h = RH * u + 22 * Math.sin(Math.PI * u); pose = 'jump'; }
      else if (x > RA && x <= RB) { h = RH; pose = grind; }
      else if (x > RB && x <= RB + 110) { const u = (x - RB) / 110; h = RH * (1 - u) + 40 * Math.sin(Math.PI * u); pose = u < 0.75 ? air : 'fall'; }
      else if (x > RB + 110 && x <= RB + 140) pose = 'land';
      if (c.s > JUMP_AT) { const u = (c.s - JUMP_AT) / 1.4; h = 64 * Math.sin(Math.PI * u) * (1 + i * 0.08); pose = u < 0.2 ? 'jump' : air; }
      out.push({ pix: shadow(), x, y: GROUND + 2 });
      out.push({ pix: frame(sk, pose), x, y: GROUND - h, ax: OX, ay: GY });
      if (pose === grind) sparks(out, x - 8, GROUND - RH, c.time + i * 0.3, 6, 2, 26);
    }
    return out;
  },
};

// ---- S10: freeze ---------------------------------------------------------------------------------------------------
const s10: Shot = {
  id: 'S10', type: 'WS (freeze-frame)', move: 'static, punch-in settle', dur: 1.8,
  note: 'Freeze at the top of the jump: all four mid-trick, each a different grab. Their name slams in: this is the crew.',
  sound: 'Music cuts to one held chord. Record-scratch stab.',
  cam: [[0, { x: 320, y: 180, z: 1.3 }], [0.14, { x: 320, y: 180, z: 1 }, 'back'], [1, { x: 320, y: 176, z: 1.05 }, 'lin']],
  layers: () => [{ pix: burst(SW, SH, 320, 210, 0x54206e, 0x26134c), par: 1 }],
  sprites: c => {
    const out: Sprite[] = CAST.map(({ sk, air }, i) => ({
      pix: frame(sk, air), x: 110 + i * 140, y: [250, 204, 224, 266][i] - c.t * 6, ax: OX, ay: GY,
      scale: 3 * ramp01(c.t, i * 0.04, 0.12 + i * 0.04, 'back'),
    })).filter(s => s.scale > 0.05);
    // the crew's name lands under them
    if (c.t > 0.3) out.push({ pix: tag(CREW, 6, 0xffffff, 0x3dff8f), x: SW / 2, y: 316, scale: lerp(2.2, 1, ramp01(c.t, 0.3, 0.42, 'back')), space: 'screen' });
    return out;
  },
};

// ---- S11: title ----------------------------------------------------------------------------------------------------
const s11: Shot = {
  id: 'S11', type: 'TITLE over WS', move: 'slow track right', dur: 3.2, in: 'wipe',
  note: 'Title slams in over the street. The crew rolls through underneath. Hand-off to the menu.',
  sound: 'Beat back in for one bar, ends on a hit. Menu loop takes over.',
  cam: [[0, { x: 320, y: 180, z: 1 }], [1, { x: 420, y: 180, z: 1 }, 'lin']],
  layers: () => city(1400).layers,
  sprites: c => {
    const out: Sprite[] = [];
    CAST.forEach(({ sk }, i) => { const x = 60 + c.s * 190 - i * 58; out.push({ pix: shadow(), x, y: GROUND + 2 }, { pix: frame(sk, ROLL[(Math.floor(c.s * 9) + i) % 4]), x, y: GROUND, ax: OX, ay: GY }); });
    const slam = ramp01(c.t, 0.04, 0.16, 'back');
    out.push({ pix: tag(GAME, 8, 0xffd23f, 0xff3d6e), x: SW / 2, y: 104, scale: lerp(2.6, 1, slam), space: 'screen' });
    if (c.t > 0.3) out.push({ pix: label(`WIN THE ${COMP.join(' ')}`, 2, 0xf5f5f5), x: SW / 2, y: 158, space: 'screen' });
    if (c.t > 0.45 && Math.floor(c.s * 3) % 2 === 0) out.push({ pix: label('TAP TO ROLL', 2, INK, 0x3dff8f), x: SW / 2, y: 184, space: 'screen' });
    return out;
  },
};

export const intro: Scene = {
  id: 'intro', title: 'Intro / title sequence', bpm: 120,
  shots: [
    s01,
    snap('S02', 0, 1.4, 'A buckle snaps shut. Somebody is getting ready.'),
    snap('S03a', 1, 0.5, 'Another.'), snap('S03b', 2, 0.5, 'Another.'), snap('S03c', 3, 0.5, 'Four skaters. Different skates, same click.'),
    card('S04', 0), card('S05', 1), card('S06', 2), card('S07', 3),
    s08, s09, s10, s11,
  ],
};
