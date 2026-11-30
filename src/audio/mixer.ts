import { getAudioContext } from '../engine/audio/context';
import { routeSynthTo } from '../engine/audio/Voice';
import { getVolume, isSoundOn, subscribeSound, subscribeVolume } from '../lib/sound-store';

/**
 * Home page mix:
 *
 *   music ──→ duck ─┐
 *   narration ──────┼→ master (volume × on/off) → glue compressor → limiter → out
 *   ui (synth) ─────┘                         └→ meter (RMS, drives living type)
 *
 * The glue compressor is gentle (3:1 from −20 dBFS); the limiter catches peaks
 * at −1.5 dBFS so nothing ever clips. Music ducks ≈ −10 dB under narration.
 * Analysis happens *before* the master, so the visuals keep listening even
 * with the sound off ("Enter without sound").
 */
export class Mixer {
  readonly ctx: AudioContext;
  readonly music: GainNode;
  readonly narration: GainNode;
  readonly ui: GainNode;
  readonly master: GainNode;
  private readonly duckGain: GainNode;
  private readonly meter: AnalyserNode;
  private readonly meterBuf: Float32Array<ArrayBuffer>;
  private ducked = false;

  private static instance: Mixer | null = null;

  /** Creates (once) the shared mixer. Call inside a user gesture the first time. */
  static get(): Mixer {
    Mixer.instance ??= new Mixer();
    return Mixer.instance;
  }

  static peek(): Mixer | null {
    return Mixer.instance;
  }

  private constructor() {
    const ctx = getAudioContext();
    this.ctx = ctx;
    this.music = new GainNode(ctx, { gain: 1 });
    this.duckGain = new GainNode(ctx, { gain: 1 });
    this.narration = new GainNode(ctx, { gain: 1 });
    this.ui = new GainNode(ctx, { gain: 0.9 });
    this.master = new GainNode(ctx, { gain: 0 });
    const glue = new DynamicsCompressorNode(ctx, { threshold: -20, knee: 12, ratio: 3, attack: 0.012, release: 0.28 });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -1.5, knee: 0, ratio: 20, attack: 0.002, release: 0.12 });
    this.meter = new AnalyserNode(ctx, { fftSize: 1024, smoothingTimeConstant: 0 });
    this.meterBuf = new Float32Array(this.meter.fftSize);

    this.music.connect(this.duckGain).connect(this.master);
    this.narration.connect(this.master);
    this.ui.connect(this.master);
    this.master.connect(glue).connect(limiter).connect(ctx.destination);
    this.duckGain.connect(this.meter);
    this.narration.connect(this.meter);

    routeSynthTo(this.ui);
    subscribeSound(() => this.applyLevel());
    subscribeVolume(() => this.applyLevel());
    this.applyLevel();
  }

  private applyLevel(): void {
    const v = getVolume();
    const target = isSoundOn() ? v * v : 0; // perceptual taper
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.08);
  }

  /** Music under the narration: −10 dB with a smooth attack/release. */
  duck(on: boolean): void {
    if (on === this.ducked) return;
    this.ducked = on;
    const now = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setTargetAtTime(on ? 0.32 : 1, now, on ? 0.12 : 0.6);
  }

  /** RMS (0–1, linear) of music + narration, pre-master. Allocation-free. */
  level(): number {
    this.meter.getFloatTimeDomainData(this.meterBuf);
    let sum = 0;
    for (let i = 0; i < this.meterBuf.length; i++) sum += this.meterBuf[i]! * this.meterBuf[i]!;
    return Math.sqrt(sum / this.meterBuf.length);
  }
}
