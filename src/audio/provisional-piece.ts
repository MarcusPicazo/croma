import type { StemKind } from '../config/sound-colors';

/**
 * PROVISIONAL PIECE — a ≈2-minute stand-in for Marcus's piece, synthesized in
 * the browser so act II works before the real stems exist. Five stems that
 * imitate the real ones (bass, voice, keys, percussion, pads), each rendered
 * offline (OfflineAudioContext, off the main thread) to a mono AudioBuffer.
 *
 * A minor, 84 BPM, 42 bars (= 120 s): intro → verse → chorus (voice enters)
 * → bridge (Dm Am F E) → final chorus → outro ending on A3.
 * Node creation is chunked (yields every few dozen notes) so no task is long.
 */

export const PROVISIONAL_RATE = 22050;
export const BPM = 84;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
export const BARS = 42;
export const PROVISIONAL_DURATION = BARS * BAR; // 120 s

const t = (bar: number, beat = 0) => bar * BAR + beat * BEAT;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const yieldTask = () => new Promise<void>((r) => setTimeout(r, 0));

interface Chord {
  root: number;
  pad: readonly number[];
}
const CHORDS: Record<string, Chord> = {
  Am: { root: 45, pad: [57, 60, 64, 69] },
  F: { root: 41, pad: [53, 57, 60, 65] },
  C: { root: 48, pad: [55, 60, 64, 67] },
  G: { root: 43, pad: [55, 59, 62, 67] },
  Dm: { root: 38, pad: [57, 62, 65, 69] },
  E: { root: 40, pad: [56, 59, 64, 68] },
};

const LOOP = ['Am', 'F', 'C', 'G'];
const BRIDGE = ['Dm', 'Am', 'F', 'E'];
const FORM: readonly string[] = [
  ...LOOP, // 0–3 intro
  ...LOOP, ...LOOP, // 4–11 verse
  ...LOOP, ...LOOP, // 12–19 chorus
  ...BRIDGE, ...BRIDGE, // 20–27 bridge
  ...LOOP, ...LOOP, // 28–35 final chorus
  ...LOOP, 'Am', 'Am', // 36–41 outro
];

/** [midi | null (rest), beats] — melody A (4 bars) and the bridge line. */
type Phrase = readonly (readonly [number | null, number])[];
const MELODY_A1: Phrase = [[64, 2], [60, 1], [62, 1], [60, 2], [57, 2], [55, 1], [57, 1], [60, 2], [62, 3], [null, 1]];
const MELODY_A2: Phrase = [[64, 2], [60, 1], [62, 1], [60, 2], [57, 2], [55, 1], [57, 1], [60, 2], [59, 3], [null, 1]];
const MELODY_B: Phrase = [[65, 2], [64, 1], [62, 1], [64, 4], [60, 2], [62, 2], [59, 2], [56, 2]];

export type ProgressFn = (done: number) => void;

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  return b;
}

async function buildPads(ctx: OfflineAudioContext): Promise<void> {
  const out = new GainNode(ctx, { gain: 0.11 });
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 950, Q: 0.5 });
  const lfo = new OscillatorNode(ctx, { frequency: 0.06 });
  const lfoDepth = new GainNode(ctx, { gain: 380 });
  lfo.connect(lfoDepth).connect(lp.frequency);
  lfo.start(0);
  lp.connect(out).connect(ctx.destination);
  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[FORM[bar]!]!;
    const start = t(bar) - (bar === 0 ? 0 : 0.35);
    const last = bar === BARS - 1;
    const end = last ? t(bar) + BAR * 1.6 : t(bar + 1) + 0.25;
    const peak = bar < 4 ? 0.12 + bar * 0.05 : last ? 0.3 : 0.3;
    for (const m of chord.pad) {
      const env = new GainNode(ctx, { gain: 0 });
      env.gain.setValueAtTime(0, Math.max(0, start));
      env.gain.linearRampToValueAtTime(peak, start + 0.9);
      env.gain.setValueAtTime(peak, end - 0.4);
      env.gain.linearRampToValueAtTime(0, end + (last ? 2.5 : 1.1));
      env.connect(lp);
      for (const det of [-8, 7]) {
        const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: mtof(m), detune: det });
        o.connect(env);
        o.start(Math.max(0, start));
        o.stop(end + (last ? 2.6 : 1.2));
      }
    }
    if (bar % 6 === 5) await yieldTask();
  }
}

async function buildBass(ctx: OfflineAudioContext): Promise<void> {
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420, Q: 0.7 });
  lp.connect(new GainNode(ctx, { gain: 0.5 })).connect(ctx.destination);
  const note = (m: number, at: number, dur: number, vel: number) => {
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(vel, at + 0.015);
    env.gain.setTargetAtTime(vel * 0.6, at + 0.015, 0.25);
    env.gain.setTargetAtTime(0, at + dur, 0.07);
    env.connect(lp);
    const sine = new OscillatorNode(ctx, { type: 'sine', frequency: mtof(m) });
    const tri = new OscillatorNode(ctx, { type: 'triangle', frequency: mtof(m) });
    const triG = new GainNode(ctx, { gain: 0.35 });
    sine.connect(env);
    tri.connect(triG).connect(env);
    sine.start(at);
    tri.start(at);
    sine.stop(at + dur + 0.6);
    tri.stop(at + dur + 0.6);
  };
  for (let bar = 4; bar < 40; bar++) {
    const chord = CHORDS[FORM[bar]!]!;
    const vel = bar >= 20 && bar < 28 ? 0.7 : 0.85;
    note(chord.root, t(bar), BEAT * 2.7, vel);
    note(chord.root + 7, t(bar, 3), BEAT * 0.85, vel * 0.7);
    if (bar % 8 === 7) await yieldTask();
  }
}

async function buildKeys(ctx: OfflineAudioContext): Promise<void> {
  const bus = new GainNode(ctx, { gain: 0.42 });
  bus.connect(ctx.destination);
  const note = (m: number, at: number, vel: number, decay = 1.1) => {
    const f = mtof(m);
    const car = new OscillatorNode(ctx, { type: 'sine', frequency: f });
    const mod = new OscillatorNode(ctx, { type: 'sine', frequency: f * 2 });
    const depth = new GainNode(ctx, { gain: f * 1.6 * vel });
    depth.gain.setTargetAtTime(f * 0.08, at, 0.12);
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.3 * vel, at + 0.004);
    env.gain.setTargetAtTime(0, at + 0.004, decay / 4);
    mod.connect(depth).connect(car.frequency);
    car.connect(env).connect(bus);
    const stop = at + decay * 1.4;
    car.start(at);
    mod.start(at);
    car.stop(stop);
    mod.stop(stop);
  };
  note(69, 0.02, 0.9, 3.2); // the first note of the piece (the gate's note): A4
  const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
  let n = 0;
  for (let bar = 4; bar < 41; bar++) {
    const pad = CHORDS[FORM[bar]!]!.pad;
    if (bar < 36) {
      for (let i = 0; i < 8; i++) {
        const accent = i === 0 ? 1 : i % 2 === 0 ? 0.72 : 0.58;
        note(pad[ARP[i]!]! + 12, t(bar, i / 2), accent * (bar < 12 ? 0.75 : 0.9));
        if (++n % 48 === 0) await yieldTask();
      }
    } else {
      const fade = 1 - (bar - 36) / 6;
      [0, 2, 1, 3].forEach((k, i) => note(pad[k]! + 12, t(bar, i), 0.75 * fade, 1.6));
    }
  }
  note(57, t(41), 0.85, 5.5); // the last note: A3
}

async function buildVoice(ctx: OfflineAudioContext): Promise<void> {
  // One continuous "throat": two detuned saws through vowel formants (≈ "ah").
  const src = [new OscillatorNode(ctx, { type: 'sawtooth' }), new OscillatorNode(ctx, { type: 'sawtooth', detune: 6 })];
  const vib = new OscillatorNode(ctx, { frequency: 5.4 });
  const vibDepth = new GainNode(ctx, { gain: 2.2 });
  vib.connect(vibDepth);
  const amp = new GainNode(ctx, { gain: 0 });
  const sum = new GainNode(ctx, { gain: 1 });
  for (const [f, q, g] of [[760, 6, 1], [1150, 8, 0.55], [2850, 9, 0.18]] as const) {
    const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f, Q: q });
    const bg = new GainNode(ctx, { gain: g * 2.4 });
    sum.connect(bp).connect(bg).connect(amp);
  }
  const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3400 });
  amp.connect(lp).connect(ctx.destination);
  for (const o of src) {
    o.connect(sum);
    vibDepth.connect(o.frequency);
    o.start(t(12) - 0.5);
    o.stop(t(36));
  }
  vib.start(t(12) - 0.5);
  vib.stop(t(36));

  const sing = (phrase: Phrase, bar: number) => {
    let beat = 0;
    let prevRest = true;
    phrase.forEach(([m, beats], i) => {
      const at = t(bar, beat);
      const end = at + beats * BEAT;
      const next = phrase[i + 1];
      if (m !== null) {
        for (const o of src) o.frequency.setTargetAtTime(mtof(m), prevRest ? at - 0.01 : at, prevRest ? 0.005 : 0.035);
        if (prevRest) {
          amp.gain.setTargetAtTime(0.32, at, 0.06);
        }
        if (!next || next[0] === null) amp.gain.setTargetAtTime(0, end - 0.12, 0.08);
      }
      prevRest = m === null;
      beat += beats;
    });
  };
  for (let bar = 12; bar < 20; bar += 8) {
    sing(MELODY_A1, bar);
    sing(MELODY_A2, bar + 4);
  }
  sing(MELODY_B, 20);
  sing(MELODY_B, 24);
  sing(MELODY_A1, 28);
  sing(MELODY_A2, 32);
  await yieldTask();
}

async function buildPercussion(ctx: OfflineAudioContext): Promise<void> {
  const noise = noiseBuffer(ctx);
  const bus = new GainNode(ctx, { gain: 0.6 });
  bus.connect(ctx.destination);
  const kick = (at: number, vel: number) => {
    const o = new OscillatorNode(ctx, { type: 'sine', frequency: 140 });
    o.frequency.setValueAtTime(140, at);
    o.frequency.exponentialRampToValueAtTime(46, at + 0.11);
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0.95 * vel, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.42);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(at + 0.45);
  };
  const hit = (at: number, type: BiquadFilterType, f: number, q: number, level: number, decay: number) => {
    const s = new AudioBufferSourceNode(ctx, { buffer: noise });
    const flt = new BiquadFilterNode(ctx, { type, frequency: f, Q: q });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + decay);
    s.connect(flt).connect(g).connect(bus);
    s.start(at, (at * 7.31) % 0.8);
    s.stop(at + decay + 0.02);
  };
  for (let bar = 12; bar < 36; bar++) {
    const bridge = bar >= 20 && bar < 28;
    const final = bar >= 28;
    kick(t(bar), bridge ? 0.55 : 0.9);
    if (!bridge) kick(t(bar, 2), 0.75);
    if (final) kick(t(bar, 2.5), 0.45);
    if (!bridge) {
      hit(t(bar, 1), 'bandpass', 1900, 0.8, 0.42, 0.16);
      hit(t(bar, 3), 'bandpass', 1900, 0.8, 0.42, 0.16);
    }
    for (let i = 0; i < 8; i++) hit(t(bar, i / 2), 'highpass', 7000, 0.7, i % 2 ? 0.1 : 0.16, 0.045);
    if (bar % 4 === 3) await yieldTask();
  }
}

const BUILDERS: Record<StemKind, (ctx: OfflineAudioContext) => Promise<void>> = {
  pads: buildPads,
  bass: buildBass,
  keys: buildKeys,
  voice: buildVoice,
  percussion: buildPercussion,
};

/** Renders all five stems (mono, 22.05 kHz). `onProgress` receives 0–1. */
export async function renderProvisionalPiece(onProgress?: ProgressFn): Promise<Record<StemKind, AudioBuffer>> {
  const kinds = Object.keys(BUILDERS) as StemKind[];
  const length = Math.ceil((PROVISIONAL_DURATION + 3) * PROVISIONAL_RATE);
  let done = 0;
  const out = {} as Record<StemKind, AudioBuffer>;
  // Build graphs one after another (main thread, chunked), render in parallel (audio threads).
  const renders: Promise<void>[] = [];
  for (const kind of kinds) {
    const ctx = new OfflineAudioContext(1, length, PROVISIONAL_RATE);
    await BUILDERS[kind](ctx);
    renders.push(
      ctx.startRendering().then((buf) => {
        out[kind] = buf;
        onProgress?.(++done / kinds.length);
      }),
    );
    await yieldTask();
  }
  await Promise.all(renders);
  return out;
}
