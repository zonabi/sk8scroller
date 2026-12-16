/**
 * The intro's sound, as data: every hit, note and noise with the second it happens, in the film's own time. Pure like the rest
 * of src/cine — no WebAudio here. `src/game/music.ts` turns each event into sound; the game schedules them half a second
 * ahead of the picture (so sound follows the film's clock, a skip or a slow frame included) and `npm run score` renders
 * them all at once for a review video.
 *
 * Revision 2 (his notes on the first, 2026-12-15: "too funky, too slow, not enough boom-bap energy… MF DOOM style, heavy on
 * MPC pad smashing, punchier"). The first is kept on the branch `intro-sound-v1`. What changed:
 *  - One beat from the first name card to the end, not a half-time nod and then a groove: 90 a minute, which is what the
 *    picture is cut to — a card is 2.0 s, three beats, so the four cards are exactly three bars and each cut lands on a beat.
 *  - A chopped loop, not a played one: a dusty minor chord hit like a sample on a pad — held, cut dead, stuttered on the
 *    sixteenths, thrown up a third — over a plain sub bass. No electric piano, no horn answers.
 *  - Drums played hard and loose: sixteenths swung at 64%, the snare a hair late with a clap on it, ghost kicks, flams into
 *    the bar; and the whole kit pushed through a drive (music.ts) so it hits like an MPC rather than a drum machine.
 * The shape: hum and wheels (S01); the loop muffled, as if through a wall, opening up over the buckles (S01–S03); the beat
 * smashes in on the first card (S04–S07), a scratch on every cut; it stops dead for the rail — clank, the grind climbing — and
 * a pad roll brings it back for the street (S09), four bars and then nothing for the jump; one hit for the freeze (S10); the
 * beat back for the title, ending on a hit (S11).
 * The shots' lengths are read from the scene, so a retimed shot moves its sound; the cues inside a shot are named below.
 */
export type Voice =
  | 'kick'
  | 'snare'
  | 'rim'
  | 'hat'
  | 'ohat'
  | 'bass'
  | 'keys'
  | 'brass'
  | 'chop'
  | 'vibe'
  | 'scratch'
  | 'click'
  | 'clank'
  | 'hiss'
  | 'crash'
  | 'crackle'
  | 'hum'
  | 'roll'
  | 'hop'
  | 'land'
  | 'grind'
  | 'wheels';
export interface ScoreEvent {
  /** Seconds into the scene. */
  t: number;
  v: Voice;
  /** Pitch in Hz, for the voices that have one. */
  f?: number;
  /** Length in seconds, for the voices that are held. */
  d?: number;
  /** Loudness, 1 = the voice's own level. */
  g?: number;
  /** How bright, for the chopped loop: its low-pass in Hz (absent: open). */
  cut?: number;
}

// notes, by name: equal temperament from A4 = 440
const NOTE: Record<string, number> = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
export const hz = (name: string): number => {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return m ? 440 * 2 ** ((NOTE[m[1]] + (Number(m[2]) - 4) * 12) / 12) : 440;
};
// the loop: C minor, dusty and a little wrong — Cm9, A♭maj7, Fm9, G7♭9. One chord a bar, hit as chops.
const CHORD: Record<string, { root: string; notes: string[] }> = {
  Cm9: { root: 'C2', notes: ['D#3', 'G3', 'A#3', 'D4'] },
  Abmaj7: { root: 'G#1', notes: ['D#3', 'G3', 'C4', 'D#4'] },
  Fm9: { root: 'F1', notes: ['D#3', 'G#3', 'C4', 'G4'] },
  G7: { root: 'G1', notes: ['F3', 'G#3', 'B3', 'D4'] },
};
const LOOP = ['Cm9', 'Abmaj7', 'Fm9', 'G7'];

/** Where the cues are, from the scene's own shot lengths (so the score follows a retime). */
export interface Cues {
  /** Start of each shot by id. */
  at: Record<string, number>;
  total: number;
}
export function cuesOf(shots: readonly { id: string; dur: number }[]): Cues {
  const at: Record<string, number> = {};
  let t = 0;
  for (const s of shots) {
    at[s.id] = t;
    t += s.dur;
  }
  return { at, total: t };
}

/**
 * Something a skater does on the street (S09) that can be heard, `s` seconds into that shot. The scene works these out from
 * the tracks its picture is drawn from (`streetMoves` in scenes/intro.ts); the score only places a sound on each.
 */
export interface StreetMove {
  s: number;
  who: number;
  kind: 'hop' | 'lock' | 'land' | 'kick' | 'turn' | 'jump';
  len?: number;
  rail?: boolean;
}

export const BPM = 90,
  BEAT = 60 / BPM,
  BAR = BEAT * 4;
/** Swing: how late the off sixteenths fall, as a share of an eighth (0.5 = straight). Heavy: the MPC at 64%. */
const SWING = 0.64;
/** The snare sits behind the beat by this much, seconds: played, not programmed. */
const LATE = 0.014;

export function introScore(c: Cues, street: readonly StreetMove[] = []): ScoreEvent[] {
  const ev: ScoreEvent[] = [],
    add = (t: number, v: Voice, o: Omit<ScoreEvent, 't' | 'v'> = {}): void => {
      if (t >= 0 && t < c.total) ev.push({ t, v, ...o });
    };
  const S = c.at;
  /** The second of sixteenth `step` (0–15, and beyond into the next bar) of a bar starting at `bar`, swung. */
  const s16 = (bar: number, step: number): number => bar + Math.floor(step / 2) * (BEAT / 2) + (step % 2 ? (BEAT / 2) * SWING : 0);
  /** A chop: the chord hit like a sample on a pad, for `d` seconds and then cut dead. `up`: thrown up that many semitones. */
  const chop = (t: number, name: string, d: number, g = 1, up = 0, cut?: number): void => {
    for (const n of CHORD[name].notes) add(t, 'chop', { f: hz(n) * 2 ** (up / 12), d, g, cut });
  };
  /** One bar of the loop's chops and bass at `t`. `cut`: muffled to that many Hz. `fill`: the busier way of hitting it. */
  const loop = (t: number, name: string, fill: boolean, cut?: number, g = 1): void => {
    const root = hz(CHORD[name].root);
    chop(s16(t, 0), name, BEAT * 1.35, g, 0, cut); // the hit, held and cut
    chop(s16(t, 6), name, BEAT * 0.22, g * 0.85, 0, cut); // the pad again, twice, short
    chop(s16(t, 7), name, BEAT * 0.3, g * 0.9, 0, cut);
    chop(s16(t, 10), name, BEAT * 0.7, g, 0, cut);
    chop(s16(t, 13), name, BEAT * 0.3, g * 0.8, 3, cut); // the same slice a third up
    if (fill) {
      chop(s16(t, 14), name, BEAT * 0.2, g * 0.8, 3, cut);
      chop(s16(t, 15), name, BEAT * 0.2, g * 0.9, 0, cut);
    }
    add(s16(t, 0), 'bass', { f: root, d: BEAT * 0.9, g });
    add(s16(t, 7), 'bass', { f: root, d: BEAT * 0.35, g: g * 0.9 });
    add(s16(t, 10), 'bass', { f: root, d: BEAT * 0.8, g });
    if (fill) add(s16(t, 14), 'bass', { f: root * 1.5, d: BEAT * 0.3, g: g * 0.8 });
  };
  /** One bar of drums at `t`, hit hard. `fill`: a busier last half. `soft`: kick and hats only (the loop still behind the wall). */
  const drums = (t: number, fill: boolean, soft = false): void => {
    if (soft) {
      add(s16(t, 0), 'kick', { g: 0.75 });
      add(s16(t, 10), 'kick', { g: 0.6 });
      for (let st = 0; st < 16; st += 4) add(s16(t, st + 2), 'hat', { g: 0.5 });
      return;
    }
    // kick: 1, a ghost on the "e", the "a" of 2, the "and" of 3 — and a double into the next bar when it fills
    add(s16(t, 0), 'kick', { g: 1 });
    add(s16(t, 3), 'kick', { g: 0.55 });
    add(s16(t, 7), 'kick', { g: 0.95 });
    add(s16(t, 10), 'kick', { g: 1 });
    if (fill) add(s16(t, 15), 'kick', { g: 0.8 });
    // snare on 2 and 4, behind the beat, a clap on top; a ghost before 4
    for (const st of [4, 12]) {
      add(s16(t, st) + LATE, 'snare', { g: 1 });
      add(s16(t, st) + LATE + 0.008, 'rim', { g: 0.5 });
    }
    add(s16(t, 11), 'snare', { g: 0.3 });
    if (fill) {
      add(s16(t, 13), 'snare', { g: 0.45 });
      add(s16(t, 14), 'snare', { g: 0.6 });
    }
    // hats: every sixteenth, swung, the offs quiet and uneven, one left open
    const VEL = [0.95, 0.35, 0.7, 0.45, 0.9, 0.3, 0.75, 0.5, 0.95, 0.35, 0.7, 0.4, 0.9, 0.3, 0, 0.5];
    for (let st = 0; st < 16; st++) if (VEL[st]) add(s16(t, st), 'hat', { g: VEL[st] });
    add(s16(t, 14), 'ohat', { g: 0.8 });
  };
  /** Pads smashed into a downbeat at `t`: snare sixteenths getting louder, and the chop stuttering under them. */
  const roll = (t: number, name: string, steps: number): void => {
    for (let k = steps; k >= 1; k--) {
      const at = t - (k * BEAT) / 4;
      add(at, 'snare', { g: 0.45 + (0.5 * (steps - k)) / steps });
      if (k % 2 === 0 || k === 1) chop(at, name, BEAT * 0.18, 0.8, k === 1 ? 3 : 0);
    }
  };

  // ---- the room: vinyl dust under everything, the city under the first shot ----
  add(0, 'crackle', { d: c.total - 0.05, g: 1 });
  add(0, 'hum', { d: S.S02 + 0.3, g: 1 });
  // S01: CRUZ rolls up and stops (0.30–0.60 of the shot)
  const d1 = S.S02 - S.S01;
  add(S.S01 + d1 * 0.3, 'roll', { d: d1 * 0.3 });
  add(S.S01 + d1 * 0.6, 'rim', { g: 0.7 });

  // ---- the beat's grid for the first half runs back from the first card: S04 is a downbeat ----
  // from the push-in (0.64 of S01) the loop is there but muffled, as if through the shop's wall, and opens up bar by bar
  const first = S.S04;
  let pre = 0;
  while (first - (pre + 1) * BAR >= S.S01 + d1 * 0.45) pre++;
  for (let b = pre; b >= 1; b--) {
    const t = first - b * BAR,
      open = 380 * 2.4 ** (pre - b); // 380 Hz, then brighter each bar
    loop(t, LOOP[(4 - (b % 4)) % 4], false, open, 0.45 + 0.15 * (pre - b));
    drums(t, false, true);
  }
  // S02–S03: a ratchet on each buckle, where the picture punches in
  for (const [id, hit] of [
    ['S02', 0.5],
    ['S03a', 0.35],
    ['S03b', 0.35],
    ['S03c', 0.35],
  ] as const) {
    const len = (id === 'S03c' ? S.S04 : id === 'S03b' ? S.S03c : id === 'S03a' ? S.S03b : S.S03a) - S[id];
    add(S[id] + len * hit, 'click', { g: 1.2 });
  }
  roll(first, LOOP[3], 4);

  // ---- S04–S07: the roll call. The beat smashes in; a scratch into every card and a crash on the first ----
  const bars1 = Math.max(1, Math.round((S.S08 - first) / BAR));
  add(first, 'crash', {});
  for (let b = 0; b < bars1; b++) {
    loop(first + b * BAR, LOOP[b % 4], b === bars1 - 1);
    drums(first + b * BAR, b === bars1 - 1);
  }
  for (const id of ['S04', 'S05', 'S06', 'S07']) {
    add(S[id] - 0.1, 'scratch', { g: id === 'S04' ? 0.8 : 1 });
    add(S[id], 'vibe', { f: hz(id === 'S04' || id === 'S06' ? 'G5' : 'D#5'), d: 0.5, g: 0.8 }); // a bell on the name
  }

  // ---- S08: it stops dead. Clank on the lock (0.25 of the shot), the grind climbing toward us ----
  const d8 = S.S09 - S.S08;
  add(S.S08, 'kick', { g: 1.1 });
  chop(S.S08, 'Cm9', 0.12, 1);
  add(S.S08 + d8 * 0.25, 'clank', { g: 1.2 });
  add(S.S08 + d8 * 0.25, 'hiss', { d: d8 * 0.75 + BEAT * 0.4, g: 1 });

  // ---- S09: the street. The grid is set so the freeze (S10) falls on a beat: bars are counted back from it ----
  // the last bar before the freeze is three beats of nothing but air, so the beat's last full bar ends a bar's three beats before S10
  const stop = S.S10 - BEAT * 3, // drums out here: silence in the air
    bars2 = Math.max(1, Math.floor((stop - S.S09 - BEAT * 0.4) / BAR)),
    drop = stop - bars2 * BAR; // just after the wipe in
  roll(drop, LOOP[3], 3);
  add(drop, 'crash', {});
  for (let b = 0; b < bars2; b++) {
    const t = drop + b * BAR,
      name = LOOP[b % 4],
      last = b === bars2 - 1;
    loop(t, name, b % 2 === 1 || last);
    drums(t, b % 2 === 1 || last);
    // a bell lick over the turn of every second bar: the top of the chord, falling
    if (b % 2 === 1) {
      const ns = CHORD[name].notes;
      add(s16(t, 8), 'vibe', { f: hz(ns[3]) * 2, d: 0.3, g: 0.7 });
      add(s16(t, 10), 'vibe', { f: hz(ns[2]) * 2, d: 0.3, g: 0.6 });
      add(s16(t, 13), 'vibe', { f: hz(ns[1]) * 2, d: 0.45, g: 0.6 });
    }
  }
  // the bar of the jump: one hit on its downbeat, cut, and then nothing
  add(stop, 'kick', { g: 1.1 });
  add(stop + LATE, 'snare', { g: 0.9 });
  chop(stop, 'G7', BEAT * 0.5, 1);
  add(stop, 'bass', { f: hz('G1'), d: BEAT * 0.5 });

  // ---- S09, what the four are doing (his note, 2026-12-15: "add in sound effects there, their jumps, landing, railing") ----
  // wheels under the whole street until the last of them is off the ground; then each hop, lock, grind, pop and landing where
  // the picture has it. Each skater's grind is pitched a little apart so four on one rail are four, not one loud one.
  if (street.length) {
    const air = street.filter(m => m.kind === 'jump').map(m => m.s),
      gone = air.length ? Math.max(...air) : S.S10 - S.S09;
    add(S.S09, 'wheels', { d: gone, g: 1 });
    for (const m of street) {
      const t = S.S09 + m.s;
      if (m.kind === 'hop') add(t, 'hop', { g: 0.8 });
      else if (m.kind === 'jump') add(t, 'hop', { g: 1.15, f: 1.25 });
      else if (m.kind === 'land') add(t, 'land', { g: 1 });
      else if (m.kind === 'kick') add(t, 'land', { g: 0.5 });
      else if (m.kind === 'turn') add(t, 'hop', { g: 0.45, f: 0.8 });
      else if (m.kind === 'lock') {
        add(t, m.rail ? 'clank' : 'rim', { g: m.rail ? 0.4 : 1 });
        add(t, 'grind', { d: m.len ?? 0.5, f: 1 + (m.who - 1.5) * 0.09, cut: m.rail ? 3000 : 1500, g: 1 });
      }
    }
  }

  // ---- S10: the freeze. Everything at once, held; a hit again when the crew's name lands (0.3 of the shot) ----
  const d10 = S.S11 - S.S10;
  add(S.S10 - 0.09, 'scratch', { g: 1.1 });
  add(S.S10, 'kick', { g: 1.15 });
  add(S.S10 + LATE, 'snare', { g: 1 });
  add(S.S10, 'crash', { g: 0.8 });
  chop(S.S10, 'Cm9', d10 * 0.85, 1.1);
  add(S.S10, 'bass', { f: hz('C2'), d: d10 * 0.8 });
  add(S.S10 + d10 * 0.3, 'kick', { g: 1 });
  add(S.S10 + d10 * 0.3, 'vibe', { f: hz('G5'), d: 0.5, g: 0.9 });
  roll(S.S11, 'G7', 3);

  // ---- S11: the title. The beat back for one bar, ending on a hit that rings into the menu ----
  add(S.S11, 'crash', {});
  loop(S.S11, 'Cm9', true);
  drums(S.S11, true);
  const end = S.S11 + BAR;
  if (end < c.total - 0.2) {
    add(end, 'kick', { g: 1.2 });
    add(end + LATE, 'snare', { g: 1 });
    add(end, 'crash', { g: 0.9 });
    add(end, 'bass', { f: hz('C2'), d: 0.5 });
    chop(end, 'Cm9', 0.42, 1.1);
    add(end, 'vibe', { f: hz('C6'), d: 0.5, g: 0.8 });
  }
  return ev.sort((a, b) => a.t - b.t);
}
