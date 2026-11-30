import { PitchDetector } from 'pitchy';
import { resumeAudio, setAudioSession } from '../engine/audio/context';

export type MicError = 'denied' | 'notfound' | 'insecure' | 'unsupported' | 'unknown';

/** Mutable reading, reused every frame (allocation-free analysis loop). */
export interface PitchReading {
  /** Detected fundamental (Hz), or 0 when none. */
  frequency: number;
  /** McLeod clarity 0…1. */
  clarity: number;
  /** Level in dBFS (−100…0). */
  db: number;
}

const FFT_SIZE = 2048;

/**
 * Microphone → AnalyserNode → pitchy (McLeod Pitch Method).
 * The stream is analysed in memory only: never recorded, never sent anywhere,
 * and not connected to the speakers (no feedback).
 */
export class MicAnalyser {
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private buffer = new Float32Array(FFT_SIZE);
  private detector = PitchDetector.forFloat32Array(FFT_SIZE);
  private sampleRate = 48000;
  readonly reading: PitchReading = { frequency: 0, clarity: 0, db: -100 };

  static isSupported(): boolean {
    return !!navigator.mediaDevices?.getUserMedia;
  }

  get active(): boolean {
    return !!this.stream;
  }

  /** Call from a user gesture. Resolves to an error code on failure. */
  async start(): Promise<MicError | null> {
    if (!window.isSecureContext) return 'insecure';
    if (!MicAnalyser.isSupported()) return 'unsupported';
    try {
      setAudioSession('play-and-record'); // iOS: allow capture while playing
      const ctx = await resumeAudio(); // iOS: resume inside the gesture
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
      this.source = ctx.createMediaStreamSource(this.stream);
      this.analyser = new AnalyserNode(ctx, { fftSize: FFT_SIZE, smoothingTimeConstant: 0 });
      this.source.connect(this.analyser);
      this.sampleRate = ctx.sampleRate;
      this.detector.minVolumeDecibels = -60;
      if (ctx.state !== 'running') await ctx.resume();
      return null;
    } catch (err) {
      this.stop();
      const name = (err as DOMException | undefined)?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
      if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'notfound';
      return 'unknown';
    }
  }

  /** Analyses the latest audio block into `this.reading`. */
  analyse(): PitchReading {
    const r = this.reading;
    if (!this.analyser) {
      r.frequency = 0;
      r.db = -100;
      return r;
    }
    this.analyser.getFloatTimeDomainData(this.buffer);
    let sum = 0;
    for (let i = 0; i < this.buffer.length; i++) sum += this.buffer[i]! * this.buffer[i]!;
    const rms = Math.sqrt(sum / this.buffer.length);
    r.db = rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
    const [pitch, clarity] = this.detector.findPitch(this.buffer, this.sampleRate);
    r.clarity = clarity;
    r.frequency = pitch;
    return r;
  }

  stop(): void {
    if (this.stream) setAudioSession('playback');
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.analyser = null;
  }
}
