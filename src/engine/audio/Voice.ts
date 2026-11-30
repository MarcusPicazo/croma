import { audioSupported, getAudioContext } from './context';

/**
 * Soft bell synth for ChromaEngine.
 *
 *   carrier (sine) ← light FM (sine, ratio 3.5, decaying index)
 *        → low-pass → ADSR amp → bus ─┬─────────────→ master → limiter → out
 *                                     └→ reverb send ↗  (ConvolverNode, IR generated in code)
 *
 * Max 8 voices (oldest is stolen with a short fade), low master level and a
 * brick-wall-ish compressor so it can never clip.
 */

export interface VoiceOptions {
  /** 0–1. Maps to peak level. */
  velocity: number;
  /** Seconds before release starts (default 0.35). */
  hold?: number;
  /** Detune in cents (default 0). */
  detune?: number;
  /** Bypass the note-on throttle (deliberate playing: keyboards, MIDI, chords). */
  force?: boolean;
}

const MAX_VOICES = 8;
const MIN_INTERVAL = 0.05; // s — throttle between note-ons
const MASTER_LEVEL = 0.42;
const REVERB_SEND = 0.32;

const ADSR = { attack: 0.012, decay: 0.45, sustain: 0.28, release: 1.1 };
const FM = { ratio: 3.5, index: 1.1, indexDecay: 0.35 };

/** One-shot voice: built per note, garbage-collected after it ends. */
export class Voice {
  readonly startedAt: number;
  readonly endsAt: number;
  private readonly ctx: AudioContext;
  private readonly carrier: OscillatorNode;
  private readonly modulator: OscillatorNode;
  private readonly amp: GainNode;
  private stopped = false;

  constructor(ctx: AudioContext, destination: AudioNode, frequency: number, opts: VoiceOptions) {
    this.ctx = ctx;
    const t0 = ctx.currentTime + 0.004;
    const v = Math.max(0, Math.min(1, opts.velocity));
    // Gentle equal-loudness tilt: highs slightly quieter.
    const tilt = Math.min(1, Math.pow(260 / frequency, 0.18));
    const peak = (0.05 + 0.16 * v * v) * tilt;
    const hold = opts.hold ?? 0.35;

    this.carrier = new OscillatorNode(ctx, { type: 'sine', frequency, detune: opts.detune ?? 0 });
    this.modulator = new OscillatorNode(ctx, { type: 'sine', frequency: frequency * FM.ratio });

    // FM depth in Hz = index × modulator frequency; decays fast → bell "ting".
    const modDepth = new GainNode(ctx, { gain: 0 });
    const depth = FM.index * frequency * FM.ratio * (0.4 + 0.6 * v);
    modDepth.gain.setValueAtTime(depth, t0);
    modDepth.gain.setTargetAtTime(depth * 0.06, t0, FM.indexDecay / 3);

    const filter = new BiquadFilterNode(ctx, {
      type: 'lowpass',
      frequency: Math.min(9000, frequency * (5 + 6 * v)),
      Q: 0.5,
    });

    this.amp = new GainNode(ctx, { gain: 0 });
    const g = this.amp.gain;
    const { attack, decay, sustain, release } = ADSR;
    g.setValueAtTime(0, t0);
    g.linearRampToValueAtTime(peak, t0 + attack);
    g.setTargetAtTime(peak * sustain, t0 + attack, decay / 3);
    const relAt = t0 + attack + hold;
    g.setTargetAtTime(0, relAt, release / 4);

    this.modulator.connect(modDepth).connect(this.carrier.frequency);
    this.carrier.connect(filter).connect(this.amp).connect(destination);

    this.startedAt = t0;
    this.endsAt = relAt + release + 0.1;
    this.modulator.start(t0);
    this.carrier.start(t0);
    this.modulator.stop(this.endsAt);
    this.carrier.stop(this.endsAt);
    this.carrier.onended = () => this.dispose();
  }

  get done(): boolean {
    return this.stopped || this.ctx.currentTime >= this.endsAt;
  }

  /** Quick fade-out used for voice stealing. */
  steal(): void {
    if (this.stopped) return;
    const now = this.ctx.currentTime;
    const g = this.amp.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + 0.03);
    try {
      this.carrier.stop(now + 0.04);
      this.modulator.stop(now + 0.04);
    } catch {
      /* already stopped */
    }
    this.stopped = true;
  }

  private dispose(): void {
    this.stopped = true;
    this.carrier.disconnect();
    this.modulator.disconnect();
    this.amp.disconnect();
  }
}

/** Generates a short, dark, stereo reverb impulse (≈1.4 s) — no audio files needed. */
function createImpulse(ctx: BaseAudioContext, seconds = 1.4, decay = 3.2): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const pre = Math.floor(rate * 0.012);
  const ir = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / (length - pre);
      // Low-pass that closes over time → the tail darkens like a real room.
      const k = 0.55 - 0.45 * t;
      lp += k * (Math.random() * 2 - 1 - lp);
      data[i] = lp * Math.pow(1 - t, decay) * 0.9;
    }
  }
  return ir;
}

/**
 * Optional external output (the home page's mixer bus). When set before the
 * synth is built, its voices go there instead of the synth's own limiter.
 */
let externalOutput: AudioNode | null = null;
export function routeSynthTo(node: AudioNode | null): void {
  externalOutput = node;
}

/** Polyphonic synth (max 8 voices). Create once; call `enable()` from a user gesture. */
export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private voices: Voice[] = [];
  private lastNoteAt = -Infinity;
  private enabled = false;
  private routed = false;
  /** Global volume (0–1) when the synth drives the speakers itself. */
  private volume = 1;

  static isSupported(): boolean {
    return audioSupported();
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Must be called from a user gesture the first time (autoplay policy). */
  async enable(): Promise<void> {
    if (!Synth.isSupported()) return;
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    if (ctx.state !== 'running') await ctx.resume();
    this.enabled = true;
    this.applyLevel();
  }

  /** Global volume 0–1 (ignored when routed to a mixer, which owns the volume). */
  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.enabled) this.applyLevel();
  }

  private applyLevel(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const level = MASTER_LEVEL * (this.routed ? 1 : this.volume * this.volume);
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(level, now, 0.05);
  }

  async disable(): Promise<void> {
    this.enabled = false;
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, 0.06);
    // The context is shared (mic, file playback), so it is never suspended here.
  }

  /** Plays a note. Throttled; returns false if skipped. */
  play(frequency: number, opts: VoiceOptions): boolean {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || !this.bus || ctx.state !== 'running') return false;
    const now = ctx.currentTime;
    if (!opts.force && now - this.lastNoteAt < MIN_INTERVAL) return false;
    this.lastNoteAt = now;

    // Note log for the submission-video recorder (scripts/press/record-video.mjs).
    // Inert unless that script defines window.__cromaNoteLog.
    const log = (globalThis as { __cromaNoteLog?: { t: number; f: number; v: number }[] }).__cromaNoteLog;
    if (log) log.push({ t: performance.now(), f: frequency, v: opts.velocity });

    this.voices = this.voices.filter((v) => !v.done);
    while (this.voices.length >= MAX_VOICES) this.voices.shift()!.steal();
    this.voices.push(new Voice(ctx, this.bus, frequency, opts));
    return true;
  }

  destroy(): void {
    this.enabled = false;
    this.voices.forEach((v) => v.steal());
    this.voices = [];
    this.master?.disconnect();
    this.ctx = null;
  }

  private build(): void {
    const ctx = getAudioContext();
    const limiter = new DynamicsCompressorNode(ctx, {
      threshold: -14,
      knee: 8,
      ratio: 12,
      attack: 0.003,
      release: 0.25,
    });
    const master = new GainNode(ctx, { gain: 0 });
    const bus = new GainNode(ctx, { gain: 1 });
    const send = new GainNode(ctx, { gain: REVERB_SEND });
    const reverb = new ConvolverNode(ctx, { buffer: createImpulse(ctx), disableNormalization: false });

    bus.connect(master);
    bus.connect(send).connect(reverb).connect(master);
    if (externalOutput && externalOutput.context === ctx) {
      master.connect(externalOutput);
      this.routed = true;
    } else {
      master.connect(limiter).connect(ctx.destination);
    }

    this.ctx = ctx;
    this.master = master;
    this.bus = bus;
  }
}
