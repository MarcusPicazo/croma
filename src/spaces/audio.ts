import { getAudioContext, resumeAudio } from '../engine/audio/context';

type FOARenderer = import('omnitone').FOARenderer;

/** Band edges in Hz: low (rumble, engines), mid (voices, music), high (brakes, chimes, steps). */
const BANDS: readonly [number, number][] = [
  [25, 250],
  [250, 2000],
  [2000, 9000],
];

/**
 * Audio for a Space: master → limiter → speakers, with an analyser tap that
 * yields smoothed energy per band (0…1). Video audio can be stereo, or
 * first-order ambisonics (AmbiX, 4 ch) decoded to binaural by Omnitone and
 * rotated with the camera every frame.
 */
export class SpaceAudio {
  readonly ctx: AudioContext;
  /** Everything that should be heard (and analysed) connects here. */
  readonly input: GainNode;
  private analyser: AnalyserNode;
  private spectrum: Float32Array<ArrayBuffer>;
  private binHz: number;
  private foa: FOARenderer | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  /** Smoothed band energies: [low, mid, high]. */
  readonly energy = new Float32Array(3);

  constructor() {
    this.ctx = getAudioContext();
    this.input = new GainNode(this.ctx, { gain: 1 });
    const limiter = new DynamicsCompressorNode(this.ctx, { threshold: -10, knee: 6, ratio: 12, attack: 0.003, release: 0.2 });
    this.analyser = new AnalyserNode(this.ctx, { fftSize: 2048, smoothingTimeConstant: 0.7 });
    this.input.connect(limiter).connect(this.ctx.destination);
    this.input.connect(this.analyser);
    this.spectrum = new Float32Array(this.analyser.frequencyBinCount);
    this.binHz = this.ctx.sampleRate / this.analyser.fftSize;
  }

  resume(): Promise<AudioContext> {
    return resumeAudio();
  }

  /** Routes a <video>'s audio. FOA (AmbiX ACN/SN3D) is decoded binaurally with Omnitone. */
  async connectVideo(video: HTMLVideoElement, layout: 'stereo' | 'foa-ambix' | 'none'): Promise<void> {
    if (layout === 'none') return;
    this.source ??= this.ctx.createMediaElementSource(video);
    if (layout === 'foa-ambix') {
      try {
        const { default: Omnitone } = await import('omnitone');
        const foa = Omnitone.createFOARenderer(this.ctx, { channelMap: [0, 1, 2, 3] }); // AmbiX = ACN order
        await foa.initialize();
        this.source.channelCount = 4;
        this.source.connect(foa.input);
        foa.output.connect(this.input);
        this.foa = foa;
        return;
      } catch (err) {
        console.warn('[Croma] FOA decoder unavailable, falling back to stereo', err);
      }
    }
    this.source.connect(this.input);
  }

  /** Camera world matrix (column-major 4×4) → ambisonic rotation. No-op for stereo. */
  setRotation(matrixWorld: ArrayLike<number>): void {
    this.foa?.setRotationMatrix4(matrixWorld);
  }

  /** Updates `energy` (call once per frame). Allocation-free. */
  update(dt: number): void {
    this.analyser.getFloatFrequencyData(this.spectrum);
    for (let b = 0; b < 3; b++) {
      const [lo, hi] = BANDS[b]!;
      const i0 = Math.max(1, Math.floor(lo / this.binHz));
      const i1 = Math.min(this.spectrum.length - 1, Math.ceil(hi / this.binHz));
      let sum = 0;
      for (let i = i0; i <= i1; i++) sum += Math.pow(10, this.spectrum[i]! / 20);
      const db = 20 * Math.log10(sum / (i1 - i0 + 1) + 1e-9);
      const target = Math.min(1, Math.max(0, (db + 80) / 50));
      const prev = this.energy[b]!;
      // Fast attack, slower release (feels like light reacting to sound).
      const k = target > prev ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 4);
      this.energy[b] = prev + (target - prev) * k;
    }
  }

  dispose(): void {
    this.source?.disconnect();
    this.input.disconnect();
    this.analyser.disconnect();
  }
}
