/**
 * The intro's sound, as data: every hit, note and noise with the second it happens, in the film's own time. Pure like the rest
 * of src/cine — no WebAudio here. `src/game/music.ts` turns each event into sound; the game schedules them a second ahead
 * of the picture (so sound follows the film's clock, a skip or a slow frame included) and `npm run film -- --sound` renders
 * them all at once for a review video.
 *
 * The plan is the storyboard's Sound column (docs/story/boards/intro.shots.md), and his word for the music: boom-bap hip hop.
 *  - S01–S08 is scored to the picture: city hum, wheels rolling up, a kick that starts on the push-in, a ratchet on each
 *    buckle, and a slow head-nod (kick on the cut, snare a second later) under the four name cards, a scratch and a stab on
 *    each; then the beat drops out for the rail: clank, and a grind hiss that climbs.
 *  - S09 is the beat: 92.3 beats a minute, so a bar is 2.6 s and the shot is five of them — a two-beat pick-up while the camera
 *    is tight, the full beat on the pull-out, four bars down the street, and the drums cut for the last beats: silence in the air.
 *  - S10 is one held chord and a scratch; S11 is the beat back for one bar, ending on a hit.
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
  | 'scratch'
  | 'click'
  | 'clank'
  | 'hiss'
  | 'crash'
  | 'crackle'
  | 'hum'
  | 'roll';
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
}

// notes, by name: equal temperament from A4 = 440
const NOTE: Record<string, number> = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
export const hz = (name: string): number => {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  return m ? 440 * 2 ** ((NOTE[m[1]] + (Number(m[2]) - 4) * 12) / 12) : 440;
};
// the changes: A minor, dusty — Am9, Fmaj7, Dm9, E7#9
const CHORD: Record<string, { root: string; notes: string[] }> = {
  Am9: { root: 'A1', notes: ['G3', 'B3', 'C4', 'E4'] },
  Fmaj7: { root: 'F1', notes: ['E3', 'A3', 'C4', 'E4'] },
  Dm9: { root: 'D2', notes: ['F3', 'A3', 'C4', 'E4'] },
  E7: { root: 'E1', notes: ['G#3', 'D4', 'G4'] },
};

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

export const BPM = 92.3,
  BEAT = 60 / BPM,
  BAR = BEAT * 4;
/** Swing: how late the off sixteenths fall, as a share of an eighth (0.5 = straight). */
const SWING = 0.58;

export function introScore(c: Cues): ScoreEvent[] {
  const ev: ScoreEvent[] = [],
    add = (t: number, v: Voice, o: Omit<ScoreEvent, 't' | 'v'> = {}): void => {
      if (t >= 0 && t < c.total + 1) ev.push({ t, v, ...o });
    },
    chord = (t: number, name: string, d: number, g = 1): void => {
      for (const n of CHORD[name].notes) add(t, 'keys', { f: hz(n), d, g });
    };
  const S = c.at;

  // ---- the room: vinyl crackle under everything, the city under the first shot ----
  add(0, 'crackle', { d: c.total, g: 1 });
  add(0, 'hum', { d: S.S02 + 0.3, g: 1 });
  // S01: CRUZ rolls up and stops (0.30–0.60 of the shot); the kick starts on the push-in (0.64)
  const d1 = S.S02 - S.S01;
  add(S.S01 + d1 * 0.3, 'roll', { d: d1 * 0.3 });
  add(S.S01 + d1 * 0.6, 'rim', { g: 0.7 });
  for (let k = 0; k < 3; k++) add(S.S01 + d1 * 0.64 + k * 0.5, 'kick', { g: 0.8 + k * 0.1 });

  // ---- S02–S03: a ratchet on each buckle, where the picture punches in ----
  for (const [id, hit] of [
    ['S02', 0.5],
    ['S03a', 0.35],
    ['S03b', 0.35],
    ['S03c', 0.35],
  ] as const) {
    const len = (id === 'S03c' ? S.S04 : id === 'S03b' ? S.S03c : id === 'S03a' ? S.S03b : S.S03a) - S[id];
    add(S[id] + len * hit, 'click', {});
    add(S[id] + len * hit, 'kick', { g: 0.9 });
  }
  add(S.S02, 'bass', { f: hz('A1'), d: 1.2, g: 0.8 });

  // ---- S04–S07: the roll call. A scratch into each card, a stab and a bass note on it, and a slow head-nod under it ----
  const cards = ['S04', 'S05', 'S06', 'S07'],
    walk = ['Am9', 'Fmaj7', 'Dm9', 'E7'];
  cards.forEach((id, i) => {
    const t = S[id],
      len = (i < 3 ? S[cards[i + 1]] : S.S08) - t,
      q = len / 4; // the card is one bar of four
    add(t - 0.11, 'scratch', {});
    add(t, 'kick', {});
    add(t, 'brass', { f: hz(CHORD[walk[i]].notes[CHORD[walk[i]].notes.length - 1]), d: 0.32, g: 0.9 });
    chord(t, walk[i], q * 1.6, 0.8);
    add(t, 'bass', { f: hz(CHORD[walk[i]].root), d: q * 1.5 });
    add(t + q * 1.5, 'kick', { g: 0.7 });
    add(t + q * 2, 'snare', {});
    add(t + q * 2.5 + q * (SWING - 0.5), 'bass', { f: hz(CHORD[walk[i]].root) * 2, d: q * 0.4, g: 0.7 });
    for (let k = 0; k < 8; k++) add(t + (k * q) / 2 + (k % 2 ? q * (SWING - 0.5) : 0), 'hat', { g: k % 2 ? 0.55 : 0.9 });
    if (i === 3) add(t + q * 3.5, 'snare', { g: 0.7 }); // a pick-up into the rail
  });

  // ---- S08: the beat drops out. Clank on the lock (0.25 of the shot), the grind climbing toward us ----
  const d8 = S.S09 - S.S08;
  add(S.S08 + d8 * 0.25, 'clank', {});
  add(S.S08 + d8 * 0.25, 'hiss', { d: d8 * 0.75, g: 1 });
  add(S.S09 - BEAT * 0.5, 'snare', { g: 0.6 });
  add(S.S09 - BEAT * 0.25, 'snare', { g: 0.85 });

  // ---- S09: the beat. A two-beat pick-up, then bars from the pull-out ----
  const drop = S.S09 + BEAT * 2, // the pull-out
    bars = Math.max(1, Math.floor((S.S10 - drop) / BAR)), // whole bars before the jump
    cut = drop + bars * BAR; // the drums stop here: silence in the air
  const s16 = (bar: number, step: number): number => bar + Math.floor(step / 2) * (BEAT / 2) + (step % 2 ? (BEAT / 2) * SWING : 0);
  // pick-up: hats and a bass walk up to the root
  for (let k = 0; k < 4; k++) add(S.S09 + (k * BEAT) / 2 + (k % 2 ? (BEAT / 2) * (SWING - 0.5) : 0), 'hat', { g: k % 2 ? 0.6 : 0.9 });
  add(S.S09, 'bass', { f: hz('E2'), d: BEAT * 0.8, g: 0.8 });
  add(S.S09 + BEAT, 'bass', { f: hz('G2'), d: BEAT * 0.8, g: 0.8 });
  add(drop, 'crash', { g: 0.8 });
  const prog = ['Am9', 'Am9', 'Fmaj7', 'Dm9'];
  /** One bar of the beat at `t`: kick and snare in the pocket, swung hats, the bass under the kick, a chopped chord. */
  const bar = (t: number, name: string, last: boolean): void => {
    const root = hz(CHORD[name].root);
    // kick: 1, the "a" of 2, the "and" of 3 — snare on 2 and 4, a ghost before 4
    for (const st of [0, 7, 10]) add(s16(t, st), 'kick', { g: st ? 0.85 : 1 });
    add(s16(t, 4), 'snare', {});
    add(s16(t, 12), 'snare', {});
    add(s16(t, 11), 'rim', { g: 0.45 });
    for (let st = 0; st < 16; st += 2) add(s16(t, st), 'hat', { g: st % 4 ? 0.6 : 0.9 });
    add(s16(t, 15), 'hat', { g: 0.4 });
    if (last) add(s16(t, 14), 'ohat', { g: 0.7 });
    add(s16(t, 0), 'bass', { f: root, d: BEAT * 1.2 });
    add(s16(t, 7), 'bass', { f: root, d: BEAT * 0.5, g: 0.85 });
    add(s16(t, 10), 'bass', { f: root * 1.5, d: BEAT * 0.45, g: 0.8 });
    add(s16(t, 14), 'bass', { f: root * 2, d: BEAT * 0.3, g: 0.7 });
    // the chop: the chord on 1, again short on the "and" of 2
    chord(s16(t, 0), name, BEAT * 1.1);
    chord(s16(t, 6), name, BEAT * 0.4, 0.7);
  };
  for (let b = 0; b < bars; b++) {
    const name = prog[b % prog.length];
    bar(drop + b * BAR, name, b === bars - 1);
    // a horn answer every second bar: three notes down the chord
    if (b % 2 === 1) {
      const ns = CHORD[name].notes;
      [ns[ns.length - 1], ns[ns.length - 2], ns[0]].forEach((n, k) =>
        add(s16(drop + b * BAR, 8 + k * 2), 'brass', { f: hz(n) * 2, d: BEAT * 0.4, g: 0.6 }),
      );
    }
  }
  // the last beats before the jump: a turnaround on E7, then nothing
  if (S.S10 - cut > BEAT * 0.9) {
    add(cut, 'kick', {});
    chord(cut, 'E7', BEAT * 0.8);
    add(cut, 'bass', { f: hz('E1'), d: BEAT * 0.8 });
    add(cut + BEAT * 0.5, 'snare', { g: 0.8 });
    add(cut + BEAT * 0.75, 'snare', { g: 0.95 });
  }

  // ---- S10: the freeze. One held chord, a scratch stab; a hit when the crew's name lands (0.3 of the shot) ----
  const d10 = S.S11 - S.S10;
  add(S.S10, 'scratch', { g: 1.1 });
  add(S.S10, 'kick', {});
  chord(S.S10, 'Am9', d10 * 0.95, 1.1);
  add(S.S10, 'bass', { f: hz('A1'), d: d10 * 0.9 });
  add(S.S10 + d10 * 0.3, 'kick', { g: 0.9 });
  add(S.S10 + d10 * 0.3, 'brass', { f: hz('E5'), d: 0.35, g: 0.8 });

  // ---- S11: the title. The beat back for one bar, ending on a hit ----
  add(S.S11, 'crash', {});
  bar(S.S11, 'Am9', true);
  const end = S.S11 + BAR;
  if (end < c.total) {
    add(end, 'kick', { g: 1.1 });
    add(end, 'snare', { g: 0.9 });
    add(end, 'crash', { g: 0.9 });
    add(end, 'bass', { f: hz('A1'), d: 0.9 });
    chord(end, 'Am9', 1.0, 1.1);
    add(end, 'brass', { f: hz('A4'), d: 0.5, g: 0.9 });
  }
  return ev.sort((a, b) => a.t - b.t);
}
