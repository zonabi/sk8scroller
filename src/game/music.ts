import type { ScoreEvent, Voice } from '../cine/score';

/**
 * The voices of a score (src/cine/score.ts) in WebAudio, and the player that keeps them in step with a film's clock.
 * Synthesised like the game's effects: no audio files. Each voice is a few short-lived nodes; the three beds (crackle, hum,
 * hiss) are one looped noise source each.
 *
 * Written for a phone's speaker, which gives almost nothing under about 200 Hz: the kick has a knock above its thump and
 * the bass a sawtooth over its sine, so both are heard there and felt on headphones.
 *
 * Nobody who wrote this has heard it. `npm run film -- --sound` renders it for a video; levels are checked by measurement.
 */
type Ctx = BaseAudioContext;
type Play = (c: Ctx, out: AudioNode, t: number, e: ScoreEvent, keep: (n: AudioScheduledSourceNode) => void) => void;

const bufs = new WeakMap<Ctx, { white: AudioBuffer; dust: AudioBuffer }>();
/** Two seconds of deterministic noise, and two of vinyl dust: silence with a tick here and there. */
function buffers(c: Ctx): { white: AudioBuffer; dust: AudioBuffer } {
  let b = bufs.get(c);
  if (!b) {
    const n = c.sampleRate * 2,
      white = c.createBuffer(1, n, c.sampleRate),
      dust = c.createBuffer(1, n, c.sampleRate),
      w = white.getChannelData(0),
      d = dust.getChannelData(0);
    let s = 22222;
    const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let i = 0; i < n; i++) w[i] = rnd();
    for (let k = 0; k < 14; k++) {
      const at = Math.floor(((rnd() + 1) / 2) * (n - 80)),
        amp = 0.3 + ((rnd() + 1) / 2) * 0.7;
      for (let i = 0; i < 40; i++) d[at + i] = rnd() * amp * (1 - i / 40);
    }
    bufs.set(c, (b = { white, dust }));
  }
  return b;
}
const noise = (c: Ctx, t: number, loop = false, dust = false): AudioBufferSourceNode => {
  const n = c.createBufferSource();
  n.buffer = dust ? buffers(c).dust : buffers(c).white;
  n.loop = true;
  n.start(t, loop ? 0 : (t * 7.3) % 1.5);
  return n;
};
/** A gain that rises fast to `peak` and dies away over `dur`. */
const env = (c: Ctx, out: AudioNode, t: number, peak: number, dur: number, attack = 0.003): GainNode => {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
};
/** A gain that rises, holds for `hold`, and lets go: for notes with a length. */
const held = (c: Ctx, out: AudioNode, t: number, peak: number, hold: number, attack = 0.008, release = 0.09): GainNode => {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.setValueAtTime(Math.max(0.0002, peak), t + Math.max(attack, hold));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack, hold) + release);
  g.connect(out);
  return g;
};
const osc = (c: Ctx, to: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, dur: number, detune = 0): void => {
  const o = c.createOscillator();
  o.type = type;
  o.detune.value = detune;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  o.connect(to);
  o.start(t);
  o.stop(t + dur + 0.05);
};
const burst = (c: Ctx, to: AudioNode, t: number, type: BiquadFilterType, f0: number, f1: number, q: number, dur: number): void => {
  const n = noise(c, t),
    f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  n.connect(f);
  f.connect(to);
  n.stop(t + dur + 0.05);
};
const lowpass = (c: Ctx, out: AudioNode, t: number, f0: number, f1: number, dur: number, q = 1): BiquadFilterNode => {
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = q;
  lp.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) lp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  lp.connect(out);
  return lp;
};

export const VOICES: Record<Voice, Play> = {
  // drums: hit hard. Short, loud at the front, and sent through the drive (ScorePlayer) so they crunch like pads, not a drum machine
  kick: (c, o, t, e) => {
    const g = e.g ?? 1;
    osc(c, env(c, o, t, 0.95 * g, 0.2, 0.001), t, 'sine', 190, 50, 0.09); // the thump, fast
    osc(c, env(c, o, t, 0.6 * g, 0.07, 0.001), t, 'triangle', 380, 130, 0.05); // the knock a phone can play
    burst(c, env(c, o, t, 0.4 * g, 0.016, 0.0005), t, 'bandpass', 3200, 1400, 0.8, 0.016); // the stick
  },
  snare: (c, o, t, e) => {
    const g = e.g ?? 1;
    burst(c, env(c, o, t, 0.75 * g, 0.13, 0.001), t, 'bandpass', 2300, 1700, 0.7, 0.13); // the crack
    burst(c, env(c, o, t, 0.4 * g, 0.2, 0.001), t, 'highpass', 4200, 3600, 0.7, 0.2); // the wires
    osc(c, env(c, o, t, 0.55 * g, 0.08, 0.001), t, 'triangle', 260, 180, 0.07); // the body
    // a clap laid on it: three hands, a few milliseconds apart
    for (let k = 0; k < 3; k++) burst(c, env(c, o, t + 0.009 * k, 0.22 * g, 0.05, 0.001), t + 0.009 * k, 'bandpass', 1300, 1100, 1.4, 0.05);
  },
  rim: (c, o, t, e) => {
    const g = e.g ?? 1;
    osc(c, env(c, o, t, 0.22 * g, 0.035, 0.001), t, 'square', 820, 780, 0.035);
    burst(c, env(c, o, t, 0.12 * g, 0.03, 0.001), t, 'bandpass', 2600, 2600, 2, 0.03);
  },
  hat: (c, o, t, e) => burst(c, env(c, o, t, 0.2 * (e.g ?? 1), 0.04, 0.001), t, 'highpass', 6800, 6800, 0.9, 0.04),
  ohat: (c, o, t, e) => burst(c, env(c, o, t, 0.18 * (e.g ?? 1), 0.22, 0.002), t, 'highpass', 6200, 6200, 0.8, 0.22),
  crash: (c, o, t, e) => {
    burst(c, env(c, o, t, 0.16 * (e.g ?? 1), 1.3, 0.004), t, 'highpass', 4200, 3600, 0.5, 1.3);
    burst(c, env(c, o, t, 0.07 * (e.g ?? 1), 0.5, 0.004), t, 'bandpass', 9000, 8000, 1.5, 0.5);
  },
  // a round bass with enough edge to be heard small
  bass: (c, o, t, e) => {
    const f = e.f ?? 55,
      d = e.d ?? 0.4,
      g = e.g ?? 1;
    osc(c, held(c, o, t, 0.36 * g, d, 0.004, 0.05), t, 'sine', f, f, d + 0.1);
    osc(c, lowpass(c, held(c, o, t, 0.24 * g, d, 0.004, 0.05), t, 900, 320, d + 0.1, 2), t, 'sawtooth', f * 2, f * 2, d + 0.1);
  },
  // an electric piano through a dusty sampler: soft, a bell on top, slightly out of tune with itself
  keys: (c, o, t, e) => {
    const f = e.f ?? 220,
      d = e.d ?? 0.5,
      g = (e.g ?? 1) * 0.12,
      lp = lowpass(c, held(c, o, t, g, d, 0.006, 0.22), t, 2400, 1100, d + 0.2);
    osc(c, lp, t, 'triangle', f, f, d + 0.3, -6);
    osc(c, lp, t, 'sine', f, f, d + 0.3, 7);
    osc(c, env(c, lp, t, 0.5, 0.22, 0.002), t, 'sine', f * 4, f * 4, 0.24); // the tine
  },
  // one note of the chopped loop: a slice of an old record — strings and a horn section smeared together, band-limited, a
  // little flat — that starts at full level and is cut dead, the way a pad plays a sample
  chop: (c, o, t, e) => {
    const f = e.f ?? 220,
      d = e.d ?? 0.3,
      g = (e.g ?? 1) * 0.085,
      a = c.createGain(),
      hp = c.createBiquadFilter(),
      lp = c.createBiquadFilter();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(g, t + 0.003);
    a.gain.setValueAtTime(g * 0.8, t + Math.max(0.004, d - 0.012));
    a.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.01, d)); // cut, not faded
    a.connect(o);
    hp.type = 'highpass';
    hp.frequency.value = 180;
    hp.connect(a);
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.value = e.cut ?? 3000;
    lp.connect(hp);
    osc(c, lp, t, 'sawtooth', f, f, d + 0.03, -19);
    osc(c, lp, t, 'sawtooth', f, f, d + 0.03, -5);
    osc(c, lp, t, 'square', f * 2, f * 2, d + 0.03, -12);
    const dust = c.createGain();
    dust.gain.value = 0.25;
    dust.connect(lp);
    burst(c, dust, t, 'bandpass', 2400, 2400, 0.5, d + 0.02);
  },
  // a vibraphone bar: a struck sine with its octave and a slow wobble
  vibe: (c, o, t, e) => {
    const f = e.f ?? 880,
      d = (e.d ?? 0.4) + 0.5,
      trem = c.createGain(),
      lfo = c.createOscillator(),
      depth = c.createGain();
    trem.gain.value = 0.8;
    lfo.frequency.value = 5.5;
    depth.gain.value = 0.2;
    lfo.connect(depth);
    depth.connect(trem.gain);
    lfo.start(t);
    lfo.stop(t + d + 0.05);
    trem.connect(env(c, o, t, 0.16 * (e.g ?? 1), d, 0.002));
    osc(c, trem, t, 'sine', f, f, d);
    const top = c.createGain();
    top.gain.value = 0.3;
    top.connect(trem);
    osc(c, top, t, 'sine', f * 4, f * 4, 0.12);
  },
  // a horn stab: two saws opening and shutting
  brass: (c, o, t, e) => {
    const f = e.f ?? 440,
      d = e.d ?? 0.3,
      lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2.5;
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.04);
    lp.frequency.exponentialRampToValueAtTime(900, t + d + 0.1);
    lp.connect(held(c, o, t, 0.1 * (e.g ?? 1), d, 0.012, 0.1));
    osc(c, lp, t, 'sawtooth', f, f, d + 0.15, -8);
    osc(c, lp, t, 'sawtooth', f, f, d + 0.15, 8);
    osc(c, lp, t, 'sawtooth', f / 2, f / 2, d + 0.15);
  },
  // a record pulled back and let go: a band of noise swept up and down, with a pitch riding it
  scratch: (c, o, t, e) => {
    const g = e.g ?? 1,
      n = noise(c, t),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'bandpass';
    f.Q.value = 5;
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(3400, t + 0.05);
    f.frequency.exponentialRampToValueAtTime(600, t + 0.12);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.7 * g, t + 0.012);
    a.gain.setValueAtTime(0.7 * g, t + 0.045);
    a.gain.exponentialRampToValueAtTime(0.05 * g, t + 0.06);
    a.gain.exponentialRampToValueAtTime(0.4 * g, t + 0.075);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + 0.16);
    const p = c.createOscillator();
    p.type = 'sawtooth';
    p.frequency.setValueAtTime(260, t);
    p.frequency.exponentialRampToValueAtTime(880, t + 0.05);
    p.frequency.exponentialRampToValueAtTime(220, t + 0.12);
    p.connect(env(c, o, t, 0.08 * g, 0.13, 0.01));
    p.start(t);
    p.stop(t + 0.16);
  },
  // a buckle's ratchet: three teeth
  click: (c, o, t, e) => {
    for (let k = 0; k < 3; k++) {
      const at = t + k * 0.022,
        g = (e.g ?? 1) * (k === 2 ? 1 : 0.6);
      burst(c, env(c, o, at, 0.3 * g, 0.014, 0.001), at, 'highpass', 3600, 3600, 0.7, 0.014);
      osc(c, env(c, o, at, 0.12 * g, 0.01, 0.001), at, 'square', 1900 + k * 240, 1700, 0.01);
    }
    osc(c, env(c, o, t + 0.044, 0.2 * (e.g ?? 1), 0.06), t + 0.044, 'triangle', 420, 240, 0.06); // it seats
  },
  // steel on steel
  clank: (c, o, t, e) => {
    const g = e.g ?? 1;
    for (const [f, type, d] of [
      [2140, 'square', 0.4],
      [3210, 'square', 0.3],
      [1380, 'triangle', 0.5],
      [690, 'triangle', 0.25],
    ] as const)
      osc(c, env(c, o, t, (type === 'square' ? 0.11 : 0.3) * g, d, 0.001), t, type, f, f * 0.995, d);
    burst(c, env(c, o, t, 0.4 * g, 0.06, 0.001), t, 'bandpass', 3000, 2000, 1, 0.06);
  },
  // a grind coming toward the camera: it climbs and gets louder for as long as it lasts
  hiss: (c, o, t, e, keep) => {
    const d = e.d ?? 1.5,
      n = noise(c, t, true),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'bandpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(1800, t);
    f.frequency.exponentialRampToValueAtTime(4400, t + d);
    a.gain.setValueAtTime(0.02, t);
    a.gain.exponentialRampToValueAtTime(0.5 * (e.g ?? 1), t + d);
    a.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.04);
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + d + 0.1);
    keep(n);
  },
  // wheels rolling up on pavement, and stopping
  roll: (c, o, t, e, keep) => {
    const d = e.d ?? 1,
      n = noise(c, t, true),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(640, t);
    f.frequency.exponentialRampToValueAtTime(300, t + d);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.18 * (e.g ?? 1), t + d * 0.35);
    a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + d + 0.1);
    keep(n);
  },
  // ---- what the skaters do on the street: the game's own sounds, re-made here so a film can place them to the frame ----
  // leaving the ground: a short rush of air going up, and the wheels letting go. `f`: how high-pitched (1 = a hop)
  hop: (c, o, t, e) => {
    const g = e.g ?? 1,
      k = e.f ?? 1;
    burst(c, env(c, o, t, 0.6 * g, 0.11, 0.004), t, 'highpass', 1500 * k, 4200 * k, 0.7, 0.11);
    osc(c, env(c, o, t, 0.5 * g, 0.1, 0.003), t, 'triangle', 200 * k, 460 * k, 0.1);
  },
  // wheels meeting the pavement again: a thud and the clack of two frames
  land: (c, o, t, e) => {
    const g = e.g ?? 1;
    osc(c, env(c, o, t, 0.9 * g, 0.12, 0.002), t, 'sine', 170, 70, 0.1);
    burst(c, env(c, o, t, 0.8 * g, 0.05, 0.001), t, 'bandpass', 900, 500, 0.8, 0.05);
    burst(c, env(c, o, t + 0.035, 0.5 * g, 0.04, 0.001), t + 0.035, 'bandpass', 1300, 800, 1, 0.04);
  },
  // a grind held for `d`: a scrape (`cut` is where it sits: steel high, a planter's edge low), and on steel a ring. `f` shifts its pitch
  grind: (c, o, t, e, keep) => {
    const d = Math.max(0.08, e.d ?? 0.5),
      k = e.f ?? 1,
      at = (e.cut ?? 3000) * k,
      steel = (e.cut ?? 3000) > 2000,
      n = noise(c, t, true),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'bandpass';
    f.Q.value = steel ? 5 : 1.6;
    f.frequency.setValueAtTime(at * 0.9, t);
    f.frequency.linearRampToValueAtTime(at * 1.1, t + d);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.45 * (e.g ?? 1), t + 0.02);
    a.gain.setValueAtTime(0.45 * (e.g ?? 1), t + d - 0.03);
    a.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.03);
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + d + 0.1);
    keep(n);
    if (steel) {
      const ring = c.createGain();
      ring.gain.value = 0.035;
      ring.connect(a);
      osc(c, ring, t, 'square', 2140 * k, 2140 * k, d + 0.05);
      osc(c, ring, t, 'square', 3210 * k, 3210 * k, d + 0.05);
    }
  },
  // four pairs of skates rolling: the game's roll loop, steady, for as long as they are on the ground
  wheels: (c, o, t, e, keep) => {
    const d = e.d ?? 4,
      n = noise(c, t, true),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'bandpass';
    f.Q.value = 0.8;
    f.frequency.value = 760;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.17 * (e.g ?? 1), t + 0.4);
    a.gain.setValueAtTime(0.17 * (e.g ?? 1), t + Math.max(0.5, d - 0.15));
    a.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.6, d));
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + d + 0.2);
    keep(n);
  },
  // the dust on the record, the whole way through
  crackle: (c, o, t, e, keep) => {
    const d = e.d ?? 30,
      n = noise(c, t, true, true),
      hp = c.createBiquadFilter(),
      a = c.createGain();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    a.gain.value = 0.11 * (e.g ?? 1);
    n.connect(hp);
    hp.connect(a);
    a.connect(o);
    const bed = noise(c, t, true),
      bf = c.createBiquadFilter(),
      bg = c.createGain();
    bf.type = 'bandpass';
    bf.frequency.value = 5200;
    bf.Q.value = 0.4;
    bg.gain.value = 0.006 * (e.g ?? 1);
    bed.connect(bf);
    bf.connect(bg);
    bg.connect(o);
    n.stop(t + d);
    bed.stop(t + d);
    keep(n);
    keep(bed);
  },
  // the city at night: a low wash that fades in and out
  hum: (c, o, t, e, keep) => {
    const d = e.d ?? 4,
      n = noise(c, t, true),
      f = c.createBiquadFilter(),
      a = c.createGain();
    f.type = 'lowpass';
    f.frequency.value = 420;
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(0.16 * (e.g ?? 1), t + Math.min(0.8, d / 3));
    a.gain.setValueAtTime(0.16 * (e.g ?? 1), t + d - Math.min(0.6, d / 3));
    a.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(f);
    f.connect(a);
    a.connect(o);
    n.stop(t + d + 0.1);
    keep(n);
  },
};

/** How far ahead of the film the player schedules, seconds. Long enough to ride out a slow frame, short enough that a skip is quiet at once. */
const AHEAD = 0.5;

/**
 * Plays a score in step with a film. The film owns the clock: every frame it says what second it is at (`pump`), and events
 * due within the next half second are handed to WebAudio at the audio time that matches. So a film that started silent (no
 * tap yet), stalled for a frame, or was left early stays with its sound.
 */
/** The kit, which goes through the drive. */
const DRUMS: ReadonlySet<Voice> = new Set<Voice>(['kick', 'snare', 'rim', 'hat', 'ohat']);
/** A soft clip: the louder a hit, the squarer it comes out. What makes pads sound smashed. */
function driveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024,
    curve = new Float32Array(new ArrayBuffer(n * 4)),
    norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) curve[i] = Math.tanh(((i * 2) / (n - 1) - 1) * amount) / norm;
  return curve;
}

export class ScorePlayer {
  private next = 0;
  private bus: GainNode;
  private kit: AudioNode;
  private live = new Set<AudioScheduledSourceNode>();
  private keep = (n: AudioScheduledSourceNode): void => {
    this.live.add(n);
  };
  constructor(
    private c: Ctx,
    out: AudioNode,
    private events: readonly ScoreEvent[],
    level = 0.52, // his note on 0.34.0: "a bit too high" — 3 dB down
  ) {
    this.bus = c.createGain();
    this.bus.gain.value = level;
    this.bus.connect(out);
    // the kit's own path: pushed into a soft clip and brought back down, so the fronts of the hits are flattened and loud
    const push = c.createGain(),
      drive = c.createWaveShaper(),
      back = c.createGain();
    push.gain.value = 2.4;
    drive.curve = driveCurve(2.2);
    drive.oversample = '2x';
    back.gain.value = 0.42;
    push.connect(drive);
    drive.connect(back);
    back.connect(this.bus);
    this.kit = push;
  }
  private to(v: Voice): AudioNode {
    return DRUMS.has(v) ? this.kit : this.bus;
  }
  /** `filmTime`: the film's second now. Call once a frame. */
  pump(filmTime: number): void {
    const now = this.c.currentTime;
    while (this.next < this.events.length && this.events[this.next].t < filmTime + AHEAD) {
      const e = this.events[this.next++],
        late = filmTime - e.t;
      if (late <= 0.03) VOICES[e.v](this.c, this.to(e.v), now + Math.max(0.005, -late), e, this.keep);
      // joined part way through (the sound came on after the film started): a bed carries on from here, a hit that has gone is gone
      else if (e.d !== undefined && e.d - late > 0.3 && (e.v === 'crackle' || e.v === 'hum' || e.v === 'wheels'))
        VOICES[e.v](this.c, this.bus, now + 0.005, { ...e, d: e.d - late }, this.keep);
    }
  }
  /** Everything at once, from the top: for rendering the score offline. */
  all(): void {
    for (const e of this.events) VOICES[e.v](this.c, this.to(e.v), e.t + 0.02, e, this.keep);
    this.next = this.events.length;
  }
  /** Quiet in a tenth of a second and the beds stopped — or, with `ring`, nothing new and what is sounding left to die away. */
  stop(ring = false): void {
    const t = this.c.currentTime;
    this.next = this.events.length;
    if (!ring) {
      this.bus.gain.cancelScheduledValues(t);
      this.bus.gain.setTargetAtTime(0, t, 0.03);
    }
    for (const n of this.live) {
      try {
        n.stop(t + (ring ? 1.5 : 0.2));
      } catch {
        // already stopped
      }
    }
    this.live.clear();
  }
}

/** The whole score as 16-bit mono PCM at 44.1 kHz (through the game's own compressor), with what it measures. For the film tool. */
export async function renderScore(
  events: readonly ScoreEvent[],
  seconds: number,
): Promise<{ pcm: Int16Array; peak: number; rms: number; rate: number }> {
  const rate = 44100,
    oc = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate),
    comp = oc.createDynamicsCompressor(),
    master = oc.createGain();
  comp.threshold.value = -14;
  comp.ratio.value = 6;
  comp.connect(oc.destination);
  master.gain.value = 0.8;
  master.connect(comp);
  new ScorePlayer(oc, master, events).all();
  const d = (await oc.startRendering()).getChannelData(0),
    pcm = new Int16Array(d.length);
  let peak = 0,
    sum = 0;
  for (let i = 0; i < d.length; i++) {
    const a = Math.abs(d[i]);
    if (a > peak) peak = a;
    sum += d[i] * d[i];
    pcm[i] = Math.max(-32767, Math.min(32767, Math.round(d[i] * 32767)));
  }
  return { pcm, peak, rms: Math.sqrt(sum / d.length), rate };
}
