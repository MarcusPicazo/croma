import { resumeAudio } from '../engine/audio/context';

export const ACCEPTED_AUDIO = 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/wave,audio/mp4,audio/x-m4a,audio/aac,.mp3,.wav,.m4a';

/** One spectral band (≈ one octave) with onset detection state. */
interface Band {
  lo: number; // bin index (inclusive)
  hi: number; // bin index (exclusive)
  avg: number; // running energy average
  lastEmit: number; // seconds
}

export interface BandHit {
  frequency: number;
  /** 0…1 */
  strength: number;
  band: number;
}

const FFT_SIZE = 4096;
/** Octave edges (C1 … C9) in Hz. */
const EDGES = [32.7, 65.4, 130.8, 261.6, 523.3, 1046.5, 2093, 4186, 8372];

/**
 * Plays a local audio file (object URL — it never leaves the device) through
 * an AnalyserNode and finds, per octave band, the dominant frequency whenever
 * that band has an onset (energy jump over its running average).
 */
export class FilePlayer {
  readonly audio: HTMLAudioElement;
  private url: string | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private spectrum = new Float32Array(FFT_SIZE / 2);
  private bands: Band[] = [];
  private binHz = 0;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.crossOrigin = 'anonymous';
  }

  async load(file: File): Promise<void> {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(file);
    this.audio.src = this.url;
    this.audio.load();
    const ctx = await resumeAudio();
    if (!this.source) {
      // A media element can only be wired to one source node, ever.
      this.source = ctx.createMediaElementSource(this.audio);
      this.analyser = new AnalyserNode(ctx, { fftSize: FFT_SIZE, smoothingTimeConstant: 0.5 });
      this.source.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.binHz = ctx.sampleRate / FFT_SIZE;
      this.bands = [];
      for (let i = 0; i < EDGES.length - 1; i++) {
        const lo = Math.max(1, Math.floor(EDGES[i]! / this.binHz));
        const hi = Math.min(FFT_SIZE / 2, Math.ceil(EDGES[i + 1]! / this.binHz));
        if (hi > lo) this.bands.push({ lo, hi, avg: 0, lastEmit: 0 });
      }
    }
  }

  async play(): Promise<void> {
    await resumeAudio();
    await this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  /**
   * Calls `onHit` for each band with an onset this frame. `t` in seconds.
   * Returns the loudest band's dominant frequency (0 if silent) for the readout.
   */
  analyse(t: number, onHit: (hit: BandHit) => void): number {
    if (!this.analyser || this.audio.paused) return 0;
    this.analyser.getFloatFrequencyData(this.spectrum); // dB
    let loudest = -Infinity;
    let loudestFreq = 0;
    for (let b = 0; b < this.bands.length; b++) {
      const band = this.bands[b]!;
      let energy = 0;
      let peakDb = -Infinity;
      let peakBin = band.lo;
      for (let i = band.lo; i < band.hi; i++) {
        const db = this.spectrum[i]!;
        energy += Math.pow(10, db / 20);
        if (db > peakDb) {
          peakDb = db;
          peakBin = i;
        }
      }
      energy /= band.hi - band.lo;
      const onset = energy > band.avg * 1.45 && peakDb > -62 && t - band.lastEmit > 0.16;
      band.avg += (energy - band.avg) * 0.08;
      // Parabolic interpolation around the peak bin for a finer frequency.
      const a = this.spectrum[peakBin - 1] ?? peakDb;
      const c = this.spectrum[peakBin + 1] ?? peakDb;
      const denom = a - 2 * peakDb + c;
      const offset = denom !== 0 ? (0.5 * (a - c)) / denom : 0;
      const freq = (peakBin + Math.max(-0.5, Math.min(0.5, offset))) * this.binHz;
      if (peakDb > loudest) {
        loudest = peakDb;
        loudestFreq = freq;
      }
      if (onset) {
        band.lastEmit = t;
        onHit({ frequency: freq, strength: Math.min(1, Math.max(0, (peakDb + 70) / 50)), band: b });
      }
    }
    return loudest > -65 ? loudestFreq : 0;
  }

  destroy(): void {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.source?.disconnect();
    this.analyser?.disconnect();
  }
}
