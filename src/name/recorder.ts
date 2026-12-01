import { PitchDetector } from 'pitchy';
import { setAudioSession } from '../engine/audio/context';

/**
 * Records a name (≤ 4 s) entirely in the page: the microphone stream goes to a
 * MediaRecorder held in memory (decoded once, then dropped) and to an analyser
 * for the live view. Never routed to the speakers, never uploaded, never
 * stored. The microphone is released as soon as the take ends.
 */
export type MicError = 'denied' | 'notfound' | 'insecure' | 'unsupported' | 'unknown';

export interface LiveVoice {
  db: number;
  /** MIDI (fractional) or −1. */
  midi: number;
  /** Rough formants: energy of the F1 (250–900 Hz) and F2 (900–2800 Hz) bands, 0–1. */
  f1: number;
  f2: number;
}

export function micSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
}

export class NameRecorder {
  private readonly ctx: AudioContext;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private time = new Float32Array(2048);
  private freq = new Float32Array(1024);
  private detector = PitchDetector.forFloat32Array(2048);
  private readonly live: LiveVoice = { db: -100, midi: -1, f1: 0, f2: 0 };

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  get isOpen(): boolean {
    return this.stream !== null;
  }

  async open(): Promise<void> {
    if (this.stream) return;
    if (!window.isSecureContext) throw 'insecure' satisfies MicError;
    if (!micSupported()) throw 'unsupported' satisfies MicError;
    setAudioSession('play-and-record');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
      });
    } catch (e) {
      setAudioSession('playback');
      const name = (e as { name?: string }).name;
      throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' ? 'notfound' : 'unknown') satisfies MicError;
    }
    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = new AnalyserNode(this.ctx, { fftSize: 2048, smoothingTimeConstant: 0.3 });
    this.source.connect(this.analyser); // analysis only: never connected to the speakers
  }

  start(): void {
    if (!this.stream) return;
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream);
    this.recorder.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.recorder.start();
  }

  /** Stops the take and decodes it (in memory). Releases the microphone. */
  async stop(): Promise<AudioBuffer | null> {
    const rec = this.recorder;
    this.recorder = null;
    if (!rec || rec.state === 'inactive') {
      this.close();
      return null;
    }
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.stop();
    await done;
    this.close();
    const blob = new Blob(this.chunks, { type: rec.mimeType });
    this.chunks = [];
    if (blob.size === 0) return null;
    try {
      return await this.ctx.decodeAudioData(await blob.arrayBuffer());
    } catch {
      return null;
    }
  }

  /** Live analysis for the fluid (allocation-free). */
  read(): LiveVoice {
    const an = this.analyser;
    const v = this.live;
    if (!an) return v;
    an.getFloatTimeDomainData(this.time);
    let sum = 0;
    for (let i = 0; i < this.time.length; i++) sum += this.time[i]! * this.time[i]!;
    const rms = Math.sqrt(sum / this.time.length);
    v.db = rms > 1e-6 ? 20 * Math.log10(rms) : -120;
    const [hz, clarity] = this.detector.findPitch(this.time, this.ctx.sampleRate);
    v.midi = clarity > 0.85 && hz > 60 && hz < 900 ? 69 + 12 * Math.log2(hz / 440) : -1;
    an.getFloatFrequencyData(this.freq);
    const bin = this.ctx.sampleRate / an.fftSize;
    const band = (lo: number, hi: number) => {
      let s = 0;
      let n = 0;
      for (let k = Math.floor(lo / bin); k <= Math.ceil(hi / bin); k++) {
        s += Math.pow(10, (this.freq[k] ?? -120) / 20);
        n++;
      }
      return Math.min(1, (s / Math.max(1, n)) * 40);
    };
    v.f1 = band(250, 900);
    v.f2 = band(900, 2800);
    return v;
  }

  close(): void {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    } catch {
      /* already stopped */
    }
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.analyser = null;
    setAudioSession('playback');
  }
}
