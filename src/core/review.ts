/**
 * Stage review (his ask, 2026-12-10: look "for anomalies like buildings merging into each other, strange overlaps with walls",
 * and for "good valid rail lines, with some stretch goals"). Everything here reads a laid-out `Level` and plays it with the bots:
 * no browser, no art. `tools/review.ts` prints it; the tests call the checks directly.
 *
 * Three severities: ERROR is a broken layout (the tool exits 1), WARN is something a person should look at, INFO is a number.
 * Every finding carries the world x to go and look at (`?course=stage&stage=<id>` and skate there, or `&bot`).
 */
import { CFG } from './config';
import { botInput, climberInput, collectorInput, varietyInput } from './bot';
import {
  ALLEY,
  BLOCK_EDGE,
  DROP_FROM,
  DROP_HIGH,
  HILL_GRID,
  HILL_MAX,
  HILL_TOP,
  Level,
  PATTERN_SHARE,
  PICKUP_APART,
  STAIR_RAIL_H,
  isGrindable,
  isObstacle,
  railY,
  topY,
  type Course,
  type Feature,
  type Slope,
} from './level';
import { Sim, type Input } from './sim';
import { SKATERS, type SkaterDef } from './skaters';
import { stageNumber, stageStars, type StageDef } from './stage';

export type Severity = 'ERROR' | 'WARN' | 'INFO';
export interface Finding {
  level: Severity;
  check: string;
  x?: number;
  text: string;
}
/** What is being reviewed: a stage, or a stretch of an endless course (then `def` is null and there are no checkpoints). */
export interface Subject {
  name: string;
  def: StageDef | null;
  level: Level;
  length: number;
  checkpoints: readonly number[];
  course: Course;
  seed: number;
}

export const stageSubject = (def: StageDef): Subject => {
  const level = new Sim({ seed: 1, skater: SKATERS[0], playerLevel: 1, course: 'stage', stage: def.id }).level;
  return { name: def.id, def, level, length: def.length, checkpoints: def.checkpoints, course: 'stage', seed: 1 };
};
export const courseSubject = (course: Course, seed: number, length = 20000): Subject => {
  const level = new Level(seed, { course });
  level.ensure(length + 1500);
  level.features = level.features.filter(f => f.x + f.w < length);
  return { name: `${course} #${seed}`, def: null, level, length, checkpoints: [], course, seed };
};

const R = Math.round;
const span = (f: Feature) => `${f.kind}${f.skin ? `(${f.skin})` : ''} #${f.id} at ${R(f.x)}–${R(f.x + f.w)}`;
/** Something with a face you can run into. */
export const hittable = (f: Feature): boolean => isObstacle(f) || (f.kind === 'ledge' && f.step !== 'setback');
/** How high a grindable is above the ground it stands on, at its lower end. */
const lowEnd = (f: Feature): number => Math.min(f.h, f.h2 ?? f.h);
export type Deck = 'street' | 'awning' | '2nd' | '3rd';
/** Which level a grindable is on: street (under 36), awning height (shop awnings, fences, stacked rails), second floor, third floor. */
export const deckOf = (f: Feature): Deck => {
  const h = Math.max(f.h, f.h2 ?? f.h);
  return lowEnd(f) < 36 && h < 60 ? 'street' : h < 100 ? 'awning' : h < 180 ? '2nd' : '3rd';
};

// ---- layout anomalies -------------------------------------------------------------------------------------------

export interface Building {
  x0: number;
  x1: number;
  what: string;
  id: number;
}
/**
 * What each building covers on the wall, world px. Mirrors the art (READ ONLY there: `shopfront()` in src/game/art/world.ts draws a
 * shop exactly as wide as its awning rail, `w + 4` art px with 2 either side; `fireEscape()` draws a block over `Feature.block`,
 * or over the balcony plus BLOCK_EDGE (10.5 world px = 14 art px) either side when the rail has a building to itself).
 */
export function buildings(fs: readonly Feature[]): Building[] {
  const out: Building[] = [],
    seen = new Set<number>();
  for (const f of fs) {
    if (f.skin === 'awning') out.push({ x0: f.x, x1: f.x + f.w, what: 'shop', id: f.id });
    else if (f.skin === 'fireescape' && f.block) {
      if (!seen.has(f.block.id)) {
        seen.add(f.block.id);
        out.push({ x0: f.block.x, x1: f.block.x + f.block.w, what: `${f.block.floors}-storey block`, id: f.block.id });
      }
    } else if (f.skin === 'fireescape') out.push({ x0: f.x - BLOCK_EDGE, x1: f.x + f.w + BLOCK_EDGE, what: 'block', id: f.id });
  }
  return out.sort((a, b) => a.x0 - b.x0);
}
/** The least wall that must show between two buildings: an alley between rails, less the block's own edge. */
export const MIN_ALLEY = ALLEY - BLOCK_EDGE - 0.5;

/** T-37's own arithmetic (`Level.clearLanding`): how far past the end of a rail this high nothing with a face may stand. */
export const landingReach = (h: number): number => {
  const v = (CFG.baseSpeed + CFG.maxSpeedBonus) * 1.1;
  return (
    v *
    (CFG.jumpV / CFG.gravity +
      Math.sqrt((2 * (h + (CFG.jumpV * CFG.jumpV) / (2 * CFG.gravity))) / CFG.gravity) +
      CFG.dropClear * (h >= DROP_HIGH ? CFG.dropHigh : 1))
  );
};

/** T-41: is `f` the rail that runs down beside the stair `s` (its handrail)? */
const isStairRail = (f: Feature, s: Slope): boolean => !!s.stair && f.kind === 'rail' && f.h2 !== undefined && f.x === s.x && f.w === s.w;
const K = 4 / 3; // world units → art pixels (as in game/view.ts)

export function layoutFindings(sub: Subject): Finding[] {
  const out: Finding[] = [],
    lv = sub.level,
    fs = lv.features.slice().sort((a, b) => a.x - b.x);
  const err = (check: string, x: number, text: string) => out.push({ level: 'ERROR', check, x: R(x), text });
  // buildings merging, or closer than an alley
  const b = buildings(fs);
  for (let i = 1; i < b.length; i++) {
    const gap = b[i].x0 - b[i - 1].x1;
    if (gap < 0)
      err(
        'buildings',
        b[i].x0,
        `${b[i - 1].what} #${b[i - 1].id} (to ${R(b[i - 1].x1)}) and ${b[i].what} #${b[i].id} (from ${R(b[i].x0)}) overlap by ${R(-gap)}`,
      );
    else if (gap < MIN_ALLEY)
      err(
        'buildings',
        b[i].x0,
        `${b[i - 1].what} #${b[i - 1].id} and ${b[i].what} #${b[i].id} are ${R(gap)} apart: less than an alley (${R(MIN_ALLEY)})`,
      );
  }
  // rails of one block must be inside it
  for (const f of fs)
    if (f.block && !f.block.stack && (f.x < f.block.x - 0.01 || f.x + f.w > f.block.x + f.block.w + 0.01))
      err('buildings', f.x, `${span(f)} sticks out of its block (${R(f.block.x)}–${R(f.block.x + f.block.w)})`);
  // checkpoints and the finish
  for (const f of fs) {
    for (const c of sub.checkpoints)
      if (f.x + f.w >= c - 250 && f.x <= c + 100)
        err('checkpoint', f.x, `${span(f)} stands in the clear street round the checkpoint at ${c} (${c - 250}–${c + 100})`);
    if (sub.def && f.x + f.w >= sub.length - 300)
      err('finish', f.x, `${span(f)} stands in the last 300 before the finish line at ${sub.length}`);
  }
  // T-37: nothing with a face where a high rail lets you down
  if (CFG.dropClear > 0)
    for (const r of fs) {
      const h = r.h2 ?? r.h,
        end = r.x + r.w;
      if (r.kind !== 'rail' || h < DROP_FROM) continue;
      if (fs.some(g => g !== r && isGrindable(g) && g.x < end + 80 && g.x + g.w > end + 1)) continue; // the line carries on: not where you are let down
      const to = end + landingReach(h);
      for (const o of fs)
        if (hittable(o) && o.x >= end && o.x < to - 1)
          err(
            'landing',
            o.x,
            `${span(o)} is ${R(o.x - end)} past the end of ${span(r)} (${R(h)} up): inside its landing, which reaches ${R(to - end)}`,
          );
    }
  // obstacles in each other, or inside a ledge or a kicker
  const solid = fs.filter(f => f.kind !== 'rail');
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length && solid[j].x < solid[i].x + solid[i].w; j++) {
      const a = solid[i],
        c = solid[j];
      err('overlap', c.x, `${span(c)} stands inside ${span(a)}`);
    }
  // the ground: the hills' contract, and nothing standing on a slope or across a change of height
  let y = 0,
    px = -Infinity;
  for (const s of lv.terrain) {
    const grid = sub.def ? HILL_GRID : 1;
    if (s.x % grid || s.w % grid) err('terrain', s.x, `slope at ${s.x} (run ${s.w}) is off the ${grid} px grid`);
    if (!Number.isInteger(s.y0) || !Number.isInteger(s.y1))
      err('terrain', s.x, `slope at ${s.x} has a height that is not a whole number (${s.y0} → ${s.y1})`);
    if (s.stair) {
      // T-41: a stair is not a hill: it may be as steep as it likes, but it goes down to the street in whole steps the art can draw
      const tread = (s.w / s.stair) * K,
        riser = ((s.y0 - s.y1) / s.stair) * K;
      if (s.y1 !== 0 || s.y0 <= 0) err('terrain', s.x, `stair at ${s.x} goes from ${s.y0} to ${s.y1}: a stair comes down to the street`);
      if (!Number.isInteger(tread) || !Number.isInteger(riser) || tread < 8)
        err('terrain', s.x, `stair at ${s.x}: ${s.stair} steps of ${tread.toFixed(2)} × ${riser.toFixed(2)} art px are not whole pixels`);
      // nothing with a face where it lets you down: a jump from its top step, or off its handrail's top or foot
      const railed = fs.some(f => isStairRail(f, s)),
        to = Math.max(
          s.x + s.w / s.stair + landingReach(s.y0),
          railed ? s.x + landingReach(s.y0 + STAIR_RAIL_H) : 0,
          railed ? s.x + s.w + landingReach(STAIR_RAIL_H) : 0,
        );
      if (CFG.dropClear > 0)
        for (const o of fs)
          if (hittable(o) && o.x >= s.x && o.x < to - 1)
            err(
              'landing',
              o.x,
              `${span(o)} is ${R(o.x - s.x - s.w)} past the foot of the stair at ${s.x}: inside its landing, which reaches ${R(to - s.x - s.w)}`,
            );
    } else if (Math.abs(s.y1 - s.y0) / s.w > HILL_MAX + 1e-9)
      err('terrain', s.x, `slope at ${s.x} is steeper than ${HILL_MAX} (${((s.y1 - s.y0) / s.w).toFixed(2)})`);
    if (s.y0 !== y) err('terrain', s.x, `slope at ${s.x} starts at height ${s.y0} but the ground before it is at ${y}`);
    if (s.x < px) err('terrain', s.x, `slope at ${s.x} overlaps the one before it`);
    if (Math.min(s.y0, s.y1) < 0 || Math.max(s.y0, s.y1) > HILL_TOP)
      err('terrain', s.x, `slope at ${s.x} takes the ground outside 0–${HILL_TOP} (${s.y0} → ${s.y1})`);
    for (const c of sub.checkpoints)
      if (s.x + s.w > c - 250 && s.x < c + 100)
        err('terrain', s.x, `slope at ${s.x}–${s.x + s.w} crosses the clear street round the checkpoint at ${c}`);
    if (sub.def && s.x + s.w > sub.length - 300) err('terrain', s.x, `slope at ${s.x}–${s.x + s.w} is in the last 300 before the finish`);
    y = s.y1;
    px = s.x + s.w;
  }
  if (sub.def && y !== 0) err('terrain', sub.length, `the ground is ${y} up at the finish line`);
  for (const f of fs) {
    const base = f.base ?? 0;
    if (lv.terrain.some(s => isStairRail(f, s))) continue; // T-41: a stair's handrail runs down beside it, measured from the street
    for (const s of lv.terrain)
      if (s.x < f.x + f.w && s.x + s.w > f.x) {
        err('terrain', f.x, `${span(f)} stands on the slope at ${s.x}–${s.x + s.w}`);
        break;
      }
    if (Math.abs(lv.baseY(f.x) - base) > 0.01 || Math.abs(lv.baseY(f.x + f.w) - base) > 0.01)
      err('terrain', f.x, `${span(f)} has its foot at ${base} but the ground there is at ${R(lv.baseY(f.x))}–${R(lv.baseY(f.x + f.w))}`);
    if (base > 0 && (f.skin === 'awning' || f.skin === 'fireescape'))
      err('terrain', f.x, `${span(f)} is a building on raised ground (${base} up): the art has none`);
  }
  // rails that visually cross: overlapping in x and within 10 px of each other somewhere, without being a join or one fire escape
  const rails = fs.filter(f => f.kind === 'rail');
  for (let i = 0; i < rails.length; i++)
    for (let j = i + 1; j < rails.length && rails[j].x < rails[i].x + rails[i].w; j++) {
      const a = rails[i],
        c = rails[j],
        x0 = Math.max(a.x, c.x),
        x1 = Math.min(a.x + a.w, c.x + c.w);
      if (x1 - x0 < 1 || (a.block && a.block === c.block) || lv.joined(a) === c || lv.joined(c) === a) continue;
      const d0 = railY(a, x0) - railY(c, x0),
        d1 = railY(a, x1) - railY(c, x1);
      if (d0 * d1 <= 0 || Math.min(Math.abs(d0), Math.abs(d1)) < 10)
        err('rails', x0, `${span(a)} and ${span(c)} cross or run within 10 px of each other`);
    }
  // two rails that read as one: the next starts within 60 px of where the last ends, at the same height, and it is not a join
  for (let i = 0; i < rails.length; i++)
    for (let j = i + 1; j < rails.length && rails[j].x < rails[i].x + rails[i].w + 60; j++) {
      const a = rails[i],
        c = rails[j],
        end = a.x + a.w,
        gap = c.x - end;
      if (gap < 0 || (a.block && a.block === c.block) || lv.joined(a) === c) continue;
      if (Math.abs(railY(a, end) - railY(c, c.x)) < 8)
        out.push({
          level: 'WARN',
          check: 'rails',
          x: R(end),
          text: `${span(a)} and ${span(c)} are ${R(gap)} apart at the same height: they read as one rail (leave 60 or more, or join them)`,
        });
    }
  // a planter that starts well left of the shop it belongs to
  for (const f of fs)
    if (f.kind === 'ledge' && f.look && f.look !== 'planter-tub') {
      const shop = fs.find(g => g.skin === 'awning' && g.x > f.x && g.x < f.x + f.w);
      if (shop && shop.x - f.x > 60)
        out.push({
          level: 'WARN',
          check: 'planter',
          x: R(f.x),
          text: `${span(f)} (${f.look}) starts ${R(shop.x - f.x)} left of its shop at ${R(shop.x)}`,
        });
    }
  // T-27c: pick-ups far enough apart that going for one never costs the next (the third star is all of them)
  if (sub.def?.acts)
    for (let i = 1; i < lv.pickups.length; i++) {
      const a = lv.pickups[i - 1],
        c = lv.pickups[i];
      if (c.x - a.x < PICKUP_APART)
        err(
          'pickup',
          c.x,
          `pick-ups #${a.id} and #${c.id} are ${c.x - a.x} apart (under ${PICKUP_APART}): two lines at one place cannot both be ridden`,
        );
    }
  // pick-ups: clear of everything solid, above the ground, clear of the checkpoints
  for (const p of lv.pickups) {
    if (p.y < lv.baseY(p.x) + 20) err('pickup', p.x, `pick-up #${p.id} (${p.kind}) at ${p.x},${p.y} is in or under the ground`);
    for (const f of fs) {
      if (p.x < f.x - CFG.pickupReach || p.x > f.x + f.w + CFG.pickupReach) continue;
      if (f.kind !== 'rail' && p.y < topY(f) + CFG.pickupReach)
        err('pickup', p.x, `pick-up #${p.id} (${p.kind}) at ${p.x},${p.y} is inside ${span(f)}`);
      if (f.kind === 'rail' && Math.abs(railY(f, p.x) - p.y) < CFG.pickupReach)
        err('pickup', p.x, `pick-up #${p.id} (${p.kind}) at ${p.x},${p.y} sits on ${span(f)}`);
    }
  }
  return out;
}

// ---- rail lines ---------------------------------------------------------------------------------------------------

/** How a skater can get onto a grindable. `special` is what the way there needs beyond a plain jump: a kicker, a push, a stair. */
export interface Entry {
  how: string;
  special: string[];
  /** how many jumps from the street it takes to be standing on it */ steps: number;
}
export interface Reach {
  f: Feature;
  deck: Deck;
  by: Record<string, Entry | null>;
}

const speedAt = (x: number, sk: SkaterDef): number => (CFG.baseSpeed + Math.min(CFG.maxSpeedBonus, x * CFG.speedRamp)) * sk.speed;
/** The sim's own flight and its own catch (`advance`, case 'air'): leave x0,y0 at vy and speed v — do you come down onto `b`? */
function lands(x0: number, y0: number, vy: number, v: number, b: Feature): boolean {
  const dt = CFG.dt,
    lo = b.x + 2,
    hi = b.x + b.w - Math.min(40, b.w / 2);
  let x = x0,
    y = y0,
    prev = y0;
  for (let i = 0; i < 150; i++) {
    x += v * dt;
    vy -= CFG.gravity * dt;
    prev = y;
    y += vy * dt;
    if (x > hi) return false;
    if (vy <= 0 && x >= lo) {
      const ry = railY(b, x);
      if (prev >= ry - 3 && y <= ry) return true;
      if (y < ry - 3) return false;
    }
    if (y < -5) return false;
  }
  return false;
}
/**
 * For every grindable and every skater: can it be got onto, and how. The same physics the climbing bot plans with, tried from
 * every place a jump could start: the street, a kicker's lip, and any grindable already reached (a jump off it, the pop off its
 * end, a drop from it, or rolling straight on where one rail joins the next). A push is tried last: it only adds speed, and a
 * little height off a kicker (P-23).
 */
export function reach(lv: Level, skaters: readonly SkaterDef[] = SKATERS): Reach[] {
  const fs = lv.features.slice().sort((a, b) => a.x - b.x),
    gr = fs.filter(isGrindable),
    kickers = fs.filter(f => f.kind === 'kicker');
  const out: Reach[] = gr.map(f => ({ f, deck: deckOf(f), by: {} }));
  const idx = new Map(gr.map((f, i) => [f, i]));
  for (const sk of skaters) {
    const jv = CFG.jumpV * sk.air,
      got: (Entry | null)[] = gr.map(() => null);
    const better = (i: number, e: Entry) => {
      const cur = got[i];
      if (!cur || e.special.length < cur.special.length || (e.special.length === cur.special.length && e.steps < cur.steps)) {
        got[i] = e;
        return true;
      }
      return false;
    };
    const fromStreet = (b: Feature, push: number): boolean => {
      for (let x0 = b.x - 460; x0 < b.x + b.w; x0 += 8) {
        if (x0 < 0 || lv.kickerAt(x0)) continue;
        const v = speedAt(x0, sk) * push,
          slope = lv.slopeAt(x0);
        if (lands(x0, lv.baseY(x0), jv + v * slope * CFG.slopeJump, v, b)) return true;
      }
      return false;
    };
    for (let i = 0; i < gr.length; i++) {
      const b = gr[i];
      if (fromStreet(b, 1)) better(i, { how: 'street', special: [], steps: 1 });
      else if (fromStreet(b, 1 + CFG.pushBoost)) better(i, { how: 'street, pushing', special: ['push'], steps: 1 });
      for (const k of kickers) {
        if (k.x + k.w < b.x - 600 || k.x > b.x + b.w) continue;
        const x0 = k.x + k.w,
          v = speedAt(x0, sk);
        if (lands(x0, topY(k), CFG.kickerV * sk.air, v, b)) better(i, { how: `kicker #${k.id}`, special: ['kicker'], steps: 1 });
        else if (lands(x0, topY(k), CFG.kickerV * sk.air * (1 + CFG.pushJump), v * (1 + CFG.pushBoost), b))
          better(i, { how: `kicker #${k.id}, pushing`, special: ['kicker', 'push'], steps: 1 });
      }
    }
    for (let pass = 0, changed = true; changed && pass < 8; pass++) {
      changed = false;
      for (let i = 0; i < gr.length; i++) {
        const a = gr[i],
          ea = got[i];
        if (!ea) continue;
        const on = lv.joined(a);
        if (on && isGrindable(on)) {
          const stair = a.h2 !== undefined || on.h2 !== undefined; // a balcony onto its stair, or the stair onto the floor above
          if (
            better(idx.get(on)!, {
              how: `rides on from #${a.id}`,
              special: stair ? Array.from(new Set([...ea.special, 'stair'])) : ea.special,
              steps: ea.steps,
            })
          )
            changed = true;
        }
        for (let j = 0; j < gr.length; j++) {
          const b = gr[j];
          if (b === a || b.x > a.x + a.w + 460 || b.x + b.w < a.x) continue;
          if (
            got[j] &&
            (got[j]!.special.length < ea.special.length || (got[j]!.special.length === ea.special.length && got[j]!.steps <= ea.steps))
          )
            continue;
          // stepping down or rolling off the end costs no jump; a jump is one more
          let free = false,
            jump = false;
          for (let x0 = a.x; x0 <= a.x + a.w && !free; x0 += 8) {
            const v = speedAt(x0, sk);
            free = railY(b, x0) < railY(a, x0) - 4 && lands(x0, railY(a, x0), 0, v, b);
            jump = jump || lands(x0, railY(a, x0), jv, v, b);
          }
          const end = a.x + a.w;
          if (!free) free = lands(end, railY(a, end), CFG.railEndPop, speedAt(end, sk), b);
          if ((free || jump) && better(j, { how: `from #${a.id}`, special: ea.special, steps: ea.steps + (free ? 0 : 1) })) changed = true;
        }
      }
    }
    for (let i = 0; i < gr.length; i++) out[i].by[sk.name] = got[i];
  }
  return out;
}
/**
 * The stage's stretch goals: a high grindable that not everyone can make, or that takes (for all the skaters, or all but one)
 * a kicker, a push or a stair to get onto, or three jumps in a row from the street (stoop, awning, second floor).
 */
export const STRETCH_STEPS = 3;
export const isStretch = (r: Reach): boolean => {
  if (r.deck === 'street') return false;
  const e = Object.values(r.by).filter((v): v is Entry => !!v);
  // "for nearly everyone": MARIA jumps a storey nobody else does, and one skater's short cut does not make a line easy
  return (
    e.length > 0 &&
    (e.length < Object.keys(r.by).length || e.filter(v => v.special.length > 0 || v.steps >= STRETCH_STEPS).length >= e.length - 1)
  );
};

export interface Line {
  x0: number;
  x1: number;
  pieces: Feature[];
  top: Deck;
  entry: Record<string, string>;
}
/**
 * The lines: chains of grindables where each next one can be got onto from the one before (by any skater), followed upward
 * where there is a choice. A line starts at a grindable that nothing earlier leads onto.
 */
export function lines(lv: Level, rs: Reach[] = reach(lv)): Line[] {
  const rank: Record<Deck, number> = { street: 0, awning: 1, '2nd': 2, '3rd': 3 };
  const next = new Map<Feature, Feature[]>(),
    led = new Set<Feature>();
  const by = new Map(rs.map(r => [r.f.id, r]));
  for (const r of rs)
    for (const e of Object.values(r.by)) {
      const m = e && /#(\d+)/.exec(e.how);
      if (!m || e!.how.startsWith('kicker')) continue;
      const a = by.get(Number(m[1]))?.f;
      if (!a || r.f.x + r.f.w <= a.x + a.w) continue;
      if (!next.has(a)) next.set(a, []);
      if (!next.get(a)!.includes(r.f)) next.get(a)!.push(r.f);
      led.add(r.f);
    }
  const out: Line[] = [];
  for (const r of rs) {
    if (led.has(r.f)) continue;
    const pieces = [r.f];
    for (let cur = r.f; ;) {
      const opts = next.get(cur);
      if (!opts?.length) break;
      const nx: Feature = opts
        .slice()
        .sort(
          (a, b) => (lv.joined(cur) === b ? -1 : 0) - (lv.joined(cur) === a ? -1 : 0) || rank[deckOf(b)] - rank[deckOf(a)] || a.x - b.x,
        )[0];
      if (pieces.includes(nx)) break;
      pieces.push(nx);
      cur = nx;
    }
    const top = pieces.map(deckOf).sort((a, b) => rank[b] - rank[a])[0],
      entry: Record<string, string> = {};
    for (const [name, e] of Object.entries(r.by)) entry[name] = e ? e.how : 'no way on';
    out.push({ x0: pieces[0].x, x1: Math.max(...pieces.map(p => p.x + p.w)), pieces, top, entry });
  }
  return out;
}

/** Stretches of the course longer than `min` with nothing in `fs` over them, between `from` and `to`. */
function bare(fs: readonly Feature[], from: number, to: number, min: number): [number, number][] {
  const out: [number, number][] = [];
  let at = from;
  for (const f of fs.slice().sort((a, b) => a.x - b.x)) {
    if (f.x - at > min) out.push([at, f.x]);
    at = Math.max(at, f.x + f.w);
  }
  if (to - at > min) out.push([at, to]);
  return out;
}
export const BARE_STREET = 900,
  BARE_ALL = 1400;
export function lineFindings(sub: Subject, rs: Reach[] = reach(sub.level)): Finding[] {
  const out: Finding[] = [],
    lv = sub.level,
    gr = lv.features.filter(isGrindable),
    from = 500,
    to = sub.length - (sub.def ? 420 : 0);
  const b = buildings(lv.features);
  // the clear street round a checkpoint is bare by rule: it does not count against a stretch
  // nor does a hill: the slope is the thing to skate there, and nothing may stand on it
  const cps = sub.checkpoints.map(c => ({ x: c - 250, w: 390 }) as Feature).concat(lv.terrain.map(s => ({ x: s.x, w: s.w }) as Feature));
  for (const [a, z] of bare(gr.filter(f => deckOf(f) === 'street').concat(cps), from, to, BARE_STREET)) {
    const under = b.filter(k => k.x1 > a && k.x0 < z).map(k => `${k.what} at ${R(k.x0)}`);
    out.push({
      level: 'WARN',
      check: 'street line',
      x: R(a),
      text: `${R(z - a)} px with nothing to grind at street level (${R(a)}–${R(z)})${under.length ? `, past ${under.join(', ')}` : ''}`,
    });
  }
  for (const [a, z] of bare(gr.concat(cps), from, to, BARE_ALL))
    out.push({ level: 'WARN', check: 'no line', x: R(a), text: `${R(z - a)} px with nothing to grind at all (${R(a)}–${R(z)})` });
  for (const r of rs) {
    const who = Object.entries(r.by)
      .filter(([, e]) => e)
      .map(([n]) => n);
    if (!who.length)
      out.push({
        level: 'ERROR',
        check: 'reach',
        x: R(r.f.x),
        text: `no skater can get onto ${span(r.f)} (${r.deck}, ${R(lowEnd(r.f))} up)`,
      });
  }
  const stretch = rs.filter(isStretch);
  if (sub.def && stretch.length < 2)
    out.push({
      level: 'WARN',
      check: 'stretch goals',
      text: `only ${stretch.length} stretch line${stretch.length === 1 ? '' : 's'} (a high line not everyone can make, or that takes a kicker, a push, a stair or three jumps in a row): a stage should have at least 2`,
    });
  return out;
}

// ---- pacing -------------------------------------------------------------------------------------------------------

export interface Pacing {
  perK: [number, number, number];
  hazards: [number, number, number];
  load: number;
  minWarn: number;
  minWarnX: number;
  medWarn: number;
}
/** Things with a face, grouped: ones within 45 px of each other are taken in one jump, and a cone under a rail is the rail's business. */
export function hazardGroups(lv: Level): { x0: number; x1: number }[] {
  const fs = lv.features.slice().sort((a, b) => a.x - b.x),
    out: { x0: number; x1: number }[] = [];
  for (const f of fs) {
    if (!hittable(f)) continue;
    if (isObstacle(f) && fs.some(r => r.kind === 'rail' && lowEnd(r) < 60 && r.x <= f.x - 30 && r.x + r.w >= f.x + f.w)) continue;
    const last = out[out.length - 1];
    if (last && f.x - last.x1 <= 45) last.x1 = Math.max(last.x1, f.x + f.w);
    else out.push({ x0: f.x, x1: f.x + f.w });
  }
  return out;
}
export const MIN_WARNING = 0.45;
export function pacing(sub: Subject): { p: Pacing; findings: Finding[] } {
  const lv = sub.level,
    fs = lv.features,
    L = sub.length,
    third = (x: number) => Math.min(2, Math.floor((x / L) * 3));
  const perK: [number, number, number] = [0, 0, 0],
    hz: [number, number, number] = [0, 0, 0],
    findings: Finding[] = [];
  for (const f of fs) perK[third(f.x)] += 3000 / L;
  const groups = hazardGroups(lv);
  for (const g of groups) hz[third(g.x0)] += 3000 / L;
  // warning: from the end of one group to the face of the next, at the fastest anyone rolls there
  const fast = Math.max(...SKATERS.map(s => s.speed)),
    gaps: number[] = [];
  let minWarn = Infinity,
    minWarnX = 0;
  for (let i = 1; i < groups.length; i++) {
    const t = (groups[i].x0 - groups[i - 1].x1) / speedAt(groups[i].x0, { speed: fast } as SkaterDef);
    gaps.push(t);
    if (t < minWarn) {
      minWarn = t;
      minWarnX = groups[i].x0;
    }
    if (t < MIN_WARNING)
      findings.push({
        level: 'WARN',
        check: 'warning',
        x: R(groups[i].x0),
        text: `${t.toFixed(2)} s between the thing ending at ${R(groups[i - 1].x1)} and the one at ${R(groups[i].x0)} at top speed (under ${MIN_WARNING} s)`,
      });
  }
  gaps.sort((a, b) => a - b);
  const decks = fs.filter(f => isGrindable(f) && deckOf(f) !== 'street').length,
    all = fs.filter(hittable).length;
  // load: things to clear (whole groups, plus half for each further thing in or under one) and high lines to read, per 10 seconds of skating
  const secs = L / speedAt(L / 2, SKATERS[0]),
    load = ((groups.length + 0.5 * (all - groups.length) + 0.5 * decks) / secs) * 10;
  if (sub.def && hz[2] + 1e-9 < hz[0])
    findings.push({
      level: 'INFO',
      check: 'difficulty',
      text: `fewer things to clear in the last third (${hz[2].toFixed(1)} per 1000 px) than the first (${hz[0].toFixed(1)})`,
    });
  return {
    p: {
      perK,
      hazards: hz,
      load,
      minWarn: gaps.length ? minWarn : Infinity,
      minWarnX,
      medWarn: gaps.length ? gaps[gaps.length >> 1] : Infinity,
    },
    findings,
  };
}

// ---- the stage by thirds, and its patterns ------------------------------------------------------------------------

/**
 * One third of a stage: how many buildings start in it, the patterns laid in it (name → how many), things to clear, the shortest
 * warning before one of them at top speed, the median clear street between one pattern and the next, how many high grindables,
 * its load (things to clear and high lines per 10 seconds at the speed skated there: `pacing`'s number, for this third), and
 * `rate`, the things to clear alone per 10 seconds: what a third asks of someone who stays on the street.
 */
export interface Third {
  buildings: number;
  pieces: number;
  patterns: Record<string, number>;
  hazards: number;
  minWarn: number;
  spacing: number;
  decks: number;
  load: number;
  rate: number;
}
export function thirds(sub: Subject): [Third, Third, Third] {
  const lv = sub.level,
    L = sub.length,
    third = (x: number) => Math.max(0, Math.min(2, Math.floor((x / L) * 3)));
  const out = [0, 1, 2].map(() => ({
    buildings: 0,
    pieces: 0,
    patterns: {},
    hazards: 0,
    minWarn: Infinity,
    spacing: 0,
    decks: 0,
    load: 0,
    rate: 0,
  })) as [Third, Third, Third];
  for (const b of buildings(lv.features)) out[third(b.x0)].buildings++;
  const gaps: number[][] = [[], [], []];
  lv.pieces.forEach((p, i) => {
    const t = out[third(p.x)];
    t.pieces++;
    t.patterns[p.name] = (t.patterns[p.name] ?? 0) + 1;
    if (i && p.x > lv.pieces[i - 1].end) gaps[third(p.x)].push(p.x - lv.pieces[i - 1].end);
  });
  const groups = hazardGroups(lv),
    fast = Math.max(...SKATERS.map(s => s.speed));
  for (let i = 0; i < groups.length; i++) {
    const t = out[third(groups[i].x0)];
    t.hazards++;
    if (i) t.minWarn = Math.min(t.minWarn, (groups[i].x0 - groups[i - 1].x1) / speedAt(groups[i].x0, { speed: fast } as SkaterDef));
  }
  out.forEach((t, i) => {
    const mine = lv.features.filter(f => third(f.x) === i),
      all = mine.filter(hittable).length;
    t.decks = mine.filter(f => isGrindable(f) && deckOf(f) !== 'street').length;
    t.spacing = gaps[i].sort((a, b) => a - b)[gaps[i].length >> 1] ?? 0;
    const secs = L / 3 / speedAt((L * (2 * i + 1)) / 6, SKATERS[0]);
    t.load = ((t.hazards + 0.5 * Math.max(0, all - t.hazards) + 0.5 * t.decks) / secs) * 10;
    t.rate = (t.hazards / secs) * 10;
  });
  return out;
}
/** How many different patterns a stage should be built from: 8, and 11 on the third stage of a city. */
export const minPatterns = (def: StageDef): number => (stageNumber(def) >= 3 ? 11 : 8);
/**
 * His note after S15 ("not enough variation", "more buildings esp towards the ends"): the same pattern more than twice running,
 * one pattern as more than a fifth of the stage, too few different patterns, and a last third with fewer buildings than the first.
 * The pieces a hill lays on its own step ('step-rail', 'step-kicker') are part of the hill and are not counted.
 */
export function patternFindings(sub: Subject): Finding[] {
  const out: Finding[] = [],
    ps = sub.level.pieces.filter(p => !p.name.startsWith('step-'));
  if (!sub.def || !ps.length) return out;
  for (let i = 2; i < ps.length; i++)
    if (ps[i].name === ps[i - 1].name && ps[i].name === ps[i - 2].name && (i < 3 || ps[i - 3].name !== ps[i].name))
      out.push({
        level: 'WARN',
        check: 'repetition',
        x: R(ps[i - 2].x),
        text: `'${ps[i].name}' more than twice in a row from ${R(ps[i - 2].x)}`,
      });
  const n: Record<string, number> = {};
  for (const p of ps) n[p.name] = (n[p.name] ?? 0) + 1;
  for (const [name, k] of Object.entries(n))
    if (k / ps.length > PATTERN_SHARE + 1e-9)
      out.push({
        level: 'WARN',
        check: 'repetition',
        text: `'${name}' is ${k} of the stage's ${ps.length} pieces (${Math.round((k / ps.length) * 100)}%): more than a fifth`,
      });
  const kinds = Object.keys(n).length,
    need = minPatterns(sub.def);
  if (kinds < need)
    out.push({
      level: 'WARN',
      check: 'variety',
      text: `built from ${kinds} different patterns: a stage ${stageNumber(sub.def)} should have at least ${need}`,
    });
  const t = thirds(sub);
  if (t[2].buildings < t[0].buildings)
    out.push({
      level: 'WARN',
      check: 'buildings',
      text: `the last third has fewer buildings (${t[2].buildings}) than the first (${t[0].buildings})`,
    });
  // "hardest in the last third": more to clear per 10 seconds there than in either third before it, and more load
  if (sub.def.acts && !(t[2].rate > t[0].rate && t[2].rate >= t[1].rate && t[2].load > t[1].load && t[1].load > t[0].load))
    out.push({
      level: 'WARN',
      check: 'difficulty',
      text: `difficulty does not rise by thirds: things to clear per 10 s ${t.map(x => x.rate.toFixed(1)).join(' · ')}, load ${t.map(x => x.load.toFixed(1)).join(' · ')}`,
    });
  return out;
}

// ---- bot play -----------------------------------------------------------------------------------------------------

/** 'variety' (P-28): the climbing bot with a repertoire (`varietyInput`). It is a measure of what variety pays and of the first star, not a fairness check: its slams are reported, never findings. */
export type Bot = 'plain' | 'climber' | 'collector' | 'variety';
const DECKS: readonly Deck[] = ['street', 'awning', '2nd', '3rd'];
/**
 * One bot run. `combos`: every banked combo's points; `sizes` and `mults` (P-28): how many tricks each had and what it was
 * multiplied by; `mult`: the biggest multiplier banked (what the first star reads); `stars` (T-27d): the three stars the run
 * earned (a stage only); `grinds`: grinds started, by the level of the rail or ledge.
 */
export interface BotRun {
  bot: Bot;
  skater: string;
  seed: number;
  finished: boolean;
  restarts: number;
  seconds: number;
  score: number;
  bails: { x: number; reason: string }[];
  picked: number[];
  combos: number[];
  sizes?: number[];
  mults?: number[];
  mult?: number;
  stars?: [boolean, boolean, boolean];
  grinds: Record<Deck, number>;
}
const PLAYERS: Record<Bot, (s: Sim) => Input> = {
  plain: botInput,
  climber: climberInput,
  collector: collectorInput,
  variety: varietyInput,
};
export function botRun(sub: Subject, bot: Bot, skater: SkaterDef, seed: number, maxSeconds = 300): BotRun {
  const sim = sub.def
    ? new Sim({ seed, skater, playerLevel: 1, course: 'stage', stage: sub.def.id })
    : new Sim({ seed: sub.seed, skater, playerLevel: 1, course: sub.course });
  const play = PLAYERS[bot],
    bails: BotRun['bails'] = [],
    picked: number[] = [],
    combos: number[] = [],
    sizes: number[] = [],
    mults: number[] = [],
    grinds: Record<Deck, number> = { street: 0, awning: 0, '2nd': 0, '3rd': 0 };
  for (let i = 0; i < maxSeconds * 60 && !sim.s.finished && sim.s.mode !== 'over' && (sub.def || sim.s.x < sub.length); i++) {
    for (const e of sim.step(play(sim))) {
      if (e.type === 'bail') bails.push({ x: R(sim.s.x), reason: e.reason });
      else if (e.type === 'pickup') picked.push(e.id);
      else if (e.type === 'bank') {
        combos.push(e.points);
        sizes.push(e.count);
        mults.push(e.mult);
      } else if (e.type === 'grindStart' && sim.s.grind) grinds[deckOf(sim.s.grind)]++;
    }
  }
  const stars = sub.def
    ? stageStars(sub.def, {
        finished: sim.s.finished,
        score: sim.totalScore,
        bails: sim.s.bails,
        continues: sim.s.continues,
        seconds: sim.s.t,
        pickups: sim.s.picked,
        pickupsTotal: sim.level.pickups.length,
        mult: sim.s.bestMult,
      })
    : undefined;
  return {
    bot,
    skater: skater.name,
    seed,
    finished: sub.def ? sim.s.finished : sim.s.mode !== 'over',
    restarts: sim.s.continues,
    seconds: sim.s.t,
    score: sim.totalScore,
    bails,
    picked,
    combos,
    sizes,
    mults,
    mult: sim.s.bestMult,
    stars,
    grinds,
  };
}
/**
 * What one bot's runs add up to (the numbers S15 was read by hand for): median score and time, points a second, how much of a
 * score is its biggest combo and its biggest three (medians across the runs), grinds per run by level, slams, and in how many
 * runs every pick-up was collected. Since P-28 / T-27d also: tricks per banked combo and the multiplier it was given (means over
 * every combo), the biggest multiplier of a run (median, least and most across the runs), and how many runs earned each star.
 */
export interface BotStats {
  runs: number;
  finished: number;
  restarts: number;
  slams: number;
  medScore: number;
  minScore: number;
  maxScore: number;
  medSeconds: number;
  perSecond: number;
  top1: number;
  top3: number;
  grinds: Record<Deck, number>;
  allPickups: number;
  comboSize: number;
  comboMult: number;
  bestMult: number;
  minBestMult: number;
  maxBestMult: number;
  stars: [number, number, number];
}
const median = (a: number[]): number => a.slice().sort((x, y) => x - y)[a.length >> 1] ?? 0;
export function botStats(runs: readonly BotRun[], pickups: number): BotStats {
  const sc = runs.map(r => r.score),
    share = (r: BotRun, k: number) =>
      r.score > 0
        ? r.combos
            .slice()
            .sort((a, b) => b - a)
            .slice(0, k)
            .reduce((n, v) => n + v, 0) / r.score
        : 0;
  const grinds = { street: 0, awning: 0, '2nd': 0, '3rd': 0 } as Record<Deck, number>,
    best = runs.map(r => r.mult ?? 0),
    mean = (a: number[]): number => (a.length ? a.reduce((n, v) => n + v, 0) / a.length : 0);
  for (const d of DECKS) grinds[d] = runs.reduce((n, r) => n + r.grinds[d], 0) / Math.max(1, runs.length);
  return {
    runs: runs.length,
    finished: runs.filter(r => r.finished).length,
    restarts: runs.reduce((n, r) => n + r.restarts, 0),
    slams: runs.reduce((n, r) => n + r.bails.length, 0),
    medScore: median(sc),
    minScore: Math.min(...sc),
    maxScore: Math.max(...sc),
    medSeconds: median(runs.map(r => r.seconds)),
    perSecond: median(runs.map(r => r.score / Math.max(1, r.seconds))),
    top1: median(runs.map(r => share(r, 1))),
    top3: median(runs.map(r => share(r, 3))),
    grinds,
    allPickups: runs.filter(r => pickups > 0 && r.picked.length >= pickups).length,
    comboSize: mean(runs.flatMap(r => r.sizes ?? [])),
    comboMult: mean(runs.flatMap(r => r.mults ?? [])),
    bestMult: median(best),
    minBestMult: best.length ? Math.min(...best) : 0,
    maxBestMult: best.length ? Math.max(...best) : 0,
    stars: [0, 1, 2].map(k => runs.filter(r => r.stars?.[k]).length) as [number, number, number],
  };
}
/** T-27c: the second star of the second set — a quarter above the climbing bot's median score, to the nearest 500 (his call, 2026-12-10). */
export const secondStar = (climberMedian: number): number => Math.round((climberMedian * 1.25) / 500) * 500;
export interface Play {
  runs: BotRun[];
  findings: Finding[];
  medScore: number;
  medSeconds: number;
  collected: Record<number, string[]>;
  stats: Record<Bot, BotStats>;
}
export function botPlay(sub: Subject, seeds: readonly number[] = [1, 2, 3]): Play {
  const runs: BotRun[] = [],
    findings: Finding[] = [],
    set2 = !!sub.def?.acts,
    first = !!sub.def && stageNumber(sub.def) === 1;
  const bots: readonly Bot[] = sub.level.pickups.length ? ['plain', 'climber', 'collector', 'variety'] : ['plain', 'climber', 'variety'];
  for (const bot of bots) for (const sk of SKATERS) for (const seed of seeds) runs.push(botRun(sub, bot, sk, seed));
  for (const bot of bots) {
    if (bot === 'variety') continue; // a measure, not a check (see `Bot`)
    const mine = runs.filter(r => r.bot === bot),
      unfinished = mine.filter(r => !r.finished),
      sent = mine.filter(r => r.restarts > 0);
    if (unfinished.length)
      findings.push({
        level: bot === 'collector' ? 'WARN' : 'ERROR',
        check: 'bot',
        text: `the ${bot} bot did not ${sub.def ? 'finish' : 'survive'} ${unfinished.length} of ${mine.length} runs (${unfinished
          .slice(0, 4)
          .map(r => `${r.skater} seed ${r.seed}`)
          .join(', ')})`,
      });
    if (sent.length)
      findings.push({
        level: bot === 'plain' ? 'ERROR' : 'WARN',
        check: 'bot',
        text: `the ${bot} bot was sent back to a checkpoint in ${sent.length} of ${mine.length} runs (${sent
          .slice(0, 4)
          .map(r => `${r.skater} seed ${r.seed}`)
          .join(', ')})`,
      });
    if (bot === 'collector') continue;
    // hotspots: bails within 150 px of each other. On the second set the plain bot may slam now and then on stages 2 and 3,
    // but never on a first stage, and never every skater at one place: that is the layout, not the dice
    const all = mine.flatMap(r => r.bails.map(b => ({ ...b, who: r.skater }))).sort((a, b) => a.x - b.x);
    for (let i = 0; i < all.length;) {
      let j = i;
      while (j + 1 < all.length && all[j + 1].x - all[i].x <= 150) j++;
      const n = j - i + 1,
        why = Array.from(new Set(all.slice(i, j + 1).map(b => b.reason))).join('/'),
        names = Array.from(new Set(all.slice(i, j + 1).map(b => b.who))),
        who = names.join(' ');
      const unfair = set2 && bot === 'plain' && (first || names.length === SKATERS.length);
      if (unfair)
        findings.push({
          level: 'ERROR',
          check: 'hotspot',
          x: all[i].x,
          text: `the plain bot slammed ${n} time${n > 1 ? 's' : ''} at ${all[i].x}–${all[j].x} (${why}; ${who}) in ${mine.length} runs: ${first ? 'a first stage must be slam-free for it' : 'every skater at one place is the layout'}`,
        });
      else if (n >= 2)
        findings.push({
          level: 'WARN',
          check: 'hotspot',
          x: all[i].x,
          text: `the ${bot} bot slammed ${n} times at ${all[i].x}–${all[j].x} (${why}; ${who}) in ${mine.length} runs`,
        });
      else
        findings.push({ level: 'INFO', check: 'bail', x: all[i].x, text: `the ${bot} bot slammed once at ${all[i].x} (${why}; ${who})` });
      i = j + 1;
    }
  }
  // pick-ups: each must be collected by somebody
  const collected: Record<number, string[]> = {};
  for (const p of sub.level.pickups) collected[p.id] = [];
  for (const r of runs)
    if (r.bot !== 'variety')
      for (const id of r.picked) {
        const tag = `${r.skater}${r.bot === 'climber' ? '↑' : r.bot === 'collector' ? '★' : ''}`;
        if (!collected[id].includes(tag)) collected[id].push(tag);
      }
  for (const p of sub.level.pickups)
    if (!collected[p.id].length)
      findings.push({
        level: 'ERROR',
        check: 'pickup',
        x: p.x,
        text: `no bot on any skater collected pick-up #${p.id} (${p.kind}, ${p.on}) at ${p.x},${p.y}`,
      });
  // T-27c: "all pick-ups" is a star, so every skater must be able to get all of them in one run: the collecting bot has to have done it
  const total = sub.level.pickups.length;
  if (total)
    for (const sk of SKATERS) {
      const mine = runs.filter(r => r.bot === 'collector' && r.skater === sk.name),
        best = Math.max(...mine.map(r => r.picked.length));
      if (best < total) {
        const missed = sub.level.pickups.filter(p => !mine.some(r => r.picked.includes(p.id))).map(p => `#${p.id} at ${p.x}`);
        findings.push({
          level: set2 ? 'ERROR' : 'WARN',
          check: 'all pick-ups',
          text: `${sk.name} never collected every pick-up in one run (best ${best} of ${total} in ${mine.length} runs${missed.length ? `; never got ${missed.join(', ')}` : ''})`,
        });
      }
    }
  const stats = {} as Record<Bot, BotStats>;
  for (const bot of ['plain', 'climber', 'collector', 'variety'] as const)
    stats[bot] = botStats(
      runs.filter(r => r.bot === bot),
      total,
    );
  const plain = runs.filter(r => r.bot === 'plain' && r.finished);
  return { runs, findings, medScore: median(plain.map(r => r.score)), medSeconds: median(plain.map(r => r.seconds)), collected, stats };
}

// ---- the whole review ---------------------------------------------------------------------------------------------

export interface Review {
  sub: Subject;
  findings: Finding[];
  reach: Reach[];
  lines: Line[];
  pacing: Pacing;
  play: Play | null;
  thirds: [Third, Third, Third];
  counts: {
    features: number;
    buildings: number;
    hills: number;
    slopes: number;
    pickups: number;
    stretch: number;
    pickupsOnStretch: number;
  };
}
/**
 * The shapes from his mock-up (`docs/concept/slopes-bends.png`): 'ramp' is B, up in two angles to a raised stretch that holds
 * patterns and back down in two bends; 'roll' is C, a hump with a flat crest and nothing on it; 'step' is D, a descent in two
 * drops with a flat step between that holds a rail or a kicker.
 */
export type HillShape = 'ramp' | 'roll' | 'step';
export interface Hill {
  x0: number;
  x1: number;
  up: number;
  down: number;
  top: number;
  shape: HillShape;
}
/** How many hills the ground has: runs of slope from level street back to level street. */
export function hills(lv: Level): Hill[] {
  const out: Hill[] = [];
  let cur: Hill | null = null,
    drops: { x: number; w: number }[] = [];
  for (const s of lv.terrain) {
    if (!cur) {
      cur = { x0: s.x, x1: s.x, up: 0, down: 0, top: 0, shape: 'roll' };
      drops = [];
    }
    if (s.y1 > s.y0) cur.up += s.w;
    else {
      cur.down += s.w;
      drops.push(s);
    }
    cur.top = Math.max(cur.top, s.y0, s.y1);
    cur.x1 = s.x + s.w;
    if (s.y1 === 0) {
      const h = cur;
      // a flat between two drops with something standing on it is the step; anything else standing on the hill makes it a ramp
      const on = lv.features.filter(f => f.x >= h.x0 && f.x + f.w <= h.x1),
        stepped = drops.some(
          (d, i) =>
            i > 0 && d.x > drops[i - 1].x + drops[i - 1].w && on.some(f => f.x >= drops[i - 1].x + drops[i - 1].w && f.x + f.w <= d.x),
        );
      h.shape = stepped ? 'step' : on.length ? 'ramp' : 'roll';
      out.push(h);
      cur = null;
    }
  }
  if (cur) out.push(cur);
  return out;
}
export function review(sub: Subject, opts: { play?: boolean; seeds?: readonly number[] } = {}): Review {
  const lv = sub.level,
    rs = reach(lv),
    ls = lines(lv, rs),
    pc = pacing(sub),
    play = opts.play === false ? null : botPlay(sub, opts.seeds);
  const findings = [...layoutFindings(sub), ...lineFindings(sub, rs), ...pc.findings, ...patternFindings(sub), ...(play?.findings ?? [])];
  for (const h of hills(lv))
    if (sub.def && h.up === h.down)
      findings.push({
        level: 'WARN',
        check: 'terrain',
        x: h.x0,
        text: `the hill at ${h.x0}–${h.x1} is symmetrical (${h.up} up, ${h.down} down): one side should run longer`,
      });
  const stretch = rs.filter(isStretch);
  // a pick-up is on a stretch line when the rail it hangs over is one
  const onStretch = lv.pickups.filter(p =>
    stretch.some(r => p.x >= r.f.x && p.x <= r.f.x + r.f.w && Math.abs(p.y - railY(r.f, p.x)) < 60),
  ).length;
  const rank: Record<Severity, number> = { ERROR: 0, WARN: 1, INFO: 2 };
  findings.sort((a, b) => rank[a.level] - rank[b.level] || (a.x ?? 0) - (b.x ?? 0));
  return {
    sub,
    findings,
    reach: rs,
    lines: ls,
    pacing: pc.p,
    play,
    thirds: thirds(sub),
    counts: {
      features: lv.features.length,
      buildings: buildings(lv.features).length,
      hills: hills(lv).length,
      slopes: lv.terrain.length,
      pickups: lv.pickups.length,
      stretch: stretch.length,
      pickupsOnStretch: onStretch,
    },
  };
}
/** Across a city's stages, in order: each should ask more than the one before. */
export function risingFindings(rs: readonly Review[]): Finding[] {
  const out: Finding[] = [];
  // the cities against each other (S15: Austin paid about half of what New York did): the climbing bot's points a second on the
  // same stage number should be within a quarter of each other
  for (const a of rs)
    for (const b of rs) {
      if (
        !a.sub.def ||
        !b.sub.def ||
        !a.play ||
        !b.play ||
        a.sub.def.city === b.sub.def.city ||
        stageNumber(a.sub.def) !== stageNumber(b.sub.def)
      )
        continue;
      const x = a.play.stats.climber.perSecond,
        y = b.play.stats.climber.perSecond;
      if (y < x * 0.75)
        out.push({
          level: 'WARN',
          check: 'scores',
          text: `${b.sub.name} pays the climbing bot ${y.toFixed(0)} points a second against ${x.toFixed(0)} on ${a.sub.name}: more than a quarter less`,
        });
    }
  for (let i = 1; i < rs.length; i++) {
    const a = rs[i - 1],
      b = rs[i];
    if (!a.sub.def || !b.sub.def || a.sub.def.city !== b.sub.def.city) continue;
    if (b.pacing.load <= a.pacing.load)
      out.push({
        level: 'WARN',
        check: 'difficulty',
        text: `${b.sub.name} asks no more than ${a.sub.name}: load ${b.pacing.load.toFixed(1)} against ${a.pacing.load.toFixed(1)} (things to clear and high lines per 10 s)`,
      });
    // and it should pay more: both bots' median scores rise through a city (his note: "Austin 2 less than Austin 1")
    if (a.play && b.play)
      for (const bot of ['plain', 'climber'] as const) {
        const x = a.play.stats[bot].medScore,
          y = b.play.stats[bot].medScore;
        if (y <= x)
          out.push({
            level: 'WARN',
            check: 'scores',
            text: `the ${bot} bot scores no more on ${b.sub.name} (${y}) than on ${a.sub.name} (${x})`,
          });
      }
  }
  return out;
}
