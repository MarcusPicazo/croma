import { PitchDetector } from 'pitchy';
import { STEM_KINDS, STEM_STYLES, type StemKind } from '../config/sound-colors';
import { PIECE } from './piece-config';
import type { Mixer } from './mixer';
import { PROVISIONAL_DURATION, renderProvisionalPiece } from './provisional-piece';

/**
 * PiecePlayer — Marcus's piece as five synchronized stems.
 *
 *   per stem:  source ─→ fade (per playback group) ─→ stem bus ─┬→ analyser (RMS, onset, pitch)
 *                                                               └→ pan → mixer.music
 *
 * Playback is sample-accurate (AudioBufferSourceNodes started together).
 * Seeking crossfades between two playback groups (no clicks); pausing fades
 * out. The analysis runs every frame and is read by the light (StemInk).
 */

export interface StemAnalysis {
  /** RMS (linear) and dBFS. */
  rms: number;
  db: number;
  /** True on the frame an onset is detected. */
  onset: boolean;
  /** Onset strength (energy / slow average). */
  strength: number;
  /** Detected MIDI note (fractional) or −1. */
  midi: number;
  clarity: number;
  /** Slow-smoothed energy (0–1-ish), for continuous shapes. */
  level: number;
}

interface Group {
  sources: AudioBufferSourceNode[];
  fades: GainNode[];
  startCtx: number;
  offset: number;
}

const FADE = 0.22;
const yieldTask = () => new Promise<void>((r) => setTimeout(r, 0));

/** Decodes real stems (when not provisional). Bass + voice are downmixed to mono; phones get mono for all. */
async function loadStems(onProgress: (p: number) => void): Promise<Record<StemKind, AudioBuffer>> {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const rate = coarse ? 32000 : 44100;
  const out = {} as Record<StemKind, AudioBuffer>;
  let done = 0;
  for (const kind of STEM_KINDS) {
    const res = await fetch(PIECE.stems[kind]);
    if (!res.ok) throw new Error(`stem ${kind}: HTTP ${res.status}`);
    const data = await res.arrayBuffer();
    // An OfflineAudioContext decodes without needing a user gesture.
    const decoder = new OfflineAudioContext(1, 1, rate);
    let buf = await decoder.decodeAudioData(data);
    if (buf.numberOfChannels > 1 && (coarse || kind === 'bass' || kind === 'voice')) buf = downmix(buf);
    out[kind] = buf;
    onProgress(++done / STEM_KINDS.length);
    await yieldTask();
  }
  return out;
}

function downmix(buf: AudioBuffer): AudioBuffer {
  const mono = new AudioBuffer({ numberOfChannels: 1, length: buf.length, sampleRate: buf.sampleRate });
  const dst = mono.getChannelData(0);
  const n = buf.numberOfChannels;
  for (let c = 0; c < n; c++) {
    const src = buf.getChannelData(c);
    for (let i = 0; i < src.length; i++) dst[i]! += src[i]! / n;
  }
  return mono;
}

export class PiecePlayer {
  readonly provisional = PIECE.provisional;
  duration = PIECE.provisional ? PROVISIONAL_DURATION : PIECE.duration;
  buffers: Record<StemKind, AudioBuffer> | null = null;
  readonly analysis = {} as Record<StemKind, StemAnalysis>;

  private mixer: Mixer | null = null;
  private buses = {} as Record<StemKind, GainNode>;
  private analysers = {} as Record<StemKind, AnalyserNode>;
  private bufs = {} as Record<StemKind, Float32Array<ArrayBuffer>>;
  private detectors = {} as Partial<Record<StemKind, PitchDetector<Float32Array>>>;
  private slow = {} as Record<StemKind, number>;
  private lastOnset = {} as Record<StemKind, number>;
  private group: Group | null = null;
  private pausedAt = 0;
  private loading: Promise<void> | null = null;

  constructor() {
    for (const k of STEM_KINDS) {
      this.analysis[k] = { rms: 0, db: -100, onset: false, strength: 0, midi: -1, clarity: 0, level: 0 };
      this.slow[k] = 0;
      this.lastOnset[k] = -1;
    }
  }

  /** Loads (or synthesizes) the stems. Safe to call before any user gesture. */
  load(onProgress: (p: number) => void = () => {}): Promise<void> {
    this.loading ??= (async () => {
      const buffers = PIECE.provisional ? await renderProvisionalPiece(onProgress) : await loadStems(onProgress);
      this.buffers = buffers;
      if (!PIECE.provisional) this.duration = Math.max(...STEM_KINDS.map((k) => buffers[k].duration));
    })();
    return this.loading;
  }

  get ready(): boolean {
    return this.buffers !== null;
  }

  /** Builds the live graph (needs the running AudioContext — after the gate). */
  attach(mixer: Mixer): void {
    if (this.mixer) return;
    this.mixer = mixer;
    const ctx = mixer.ctx;
    let send: GainNode | null = null;
    if (this.provisional) {
      // The synthesized stems are dry: give them a room.
      send = new GainNode(ctx, { gain: 0.22 });
      const verb = new ConvolverNode(ctx, { buffer: impulse(ctx, 2.6) });
      send.connect(verb).connect(mixer.music);
    }
    for (const k of STEM_KINDS) {
      const bus = new GainNode(ctx, { gain: 1 });
      const size = k === 'bass' ? 4096 : 2048;
      const an = new AnalyserNode(ctx, { fftSize: size, smoothingTimeConstant: 0 });
      const pan = new StereoPannerNode(ctx, { pan: STEM_STYLES[k].pan });
      bus.connect(an);
      bus.connect(pan).connect(mixer.music);
      if (send) pan.connect(send);
      this.buses[k] = bus;
      this.analysers[k] = an;
      this.bufs[k] = new Float32Array(size);
      if (STEM_STYLES[k].pitched) this.detectors[k] = PitchDetector.forFloat32Array(size);
    }
  }

  /** Current position (s). */
  get time(): number {
    const g = this.group;
    if (!g || !this.mixer) return this.pausedAt;
    return Math.min(this.duration, g.offset + (this.mixer.ctx.currentTime - g.startCtx));
  }

  get playing(): boolean {
    return this.group !== null && this.time < this.duration - 0.05;
  }

  /** Starts (or jumps) at `at` seconds with a crossfade. */
  play(at = this.pausedAt): void {
    if (!this.mixer || !this.buffers) return;
    const ctx = this.mixer.ctx;
    const offset = Math.max(0, Math.min(this.duration - 0.1, at));
    const startCtx = ctx.currentTime + 0.03;
    const old = this.group;
    const group: Group = { sources: [], fades: [], startCtx, offset };
    for (const k of STEM_KINDS) {
      const buf = this.buffers[k];
      const src = new AudioBufferSourceNode(ctx, { buffer: buf });
      const fade = new GainNode(ctx, { gain: 0 });
      fade.gain.setValueAtTime(0, startCtx);
      fade.gain.linearRampToValueAtTime(1, startCtx + (offset < 0.05 ? 0.01 : FADE));
      src.connect(fade).connect(this.buses[k]);
      src.start(startCtx, Math.min(offset, buf.duration - 0.01));
      group.sources.push(src);
      group.fades.push(fade);
    }
    this.group = group;
    if (old) this.release(old, FADE);
  }

  seek(to: number): void {
    if (this.group) this.play(to);
    else this.pausedAt = Math.max(0, Math.min(this.duration, to));
  }

  /** Fades out and remembers the position. */
  pause(fade = 0.6): void {
    if (!this.group) return;
    this.pausedAt = this.time;
    this.release(this.group, fade);
    this.group = null;
  }

  private release(g: Group, fade: number): void {
    const now = this.mixer!.ctx.currentTime;
    for (const f of g.fades) {
      f.gain.cancelScheduledValues(now);
      f.gain.setValueAtTime(f.gain.value, now);
      f.gain.linearRampToValueAtTime(0, now + fade);
    }
    for (const s of g.sources) {
      try {
        s.stop(now + fade + 0.05);
      } catch {
        /* already stopped */
      }
      s.onended = () => s.disconnect();
    }
  }

  /** Per-frame analysis (allocation-free). `now` in seconds. */
  analyse(dt: number, now: number): void {
    if (!this.mixer) return;
    const rate = this.mixer.ctx.sampleRate;
    const kSlow = 1 - Math.exp(-dt / 0.35);
    const kLevel = 1 - Math.exp(-dt / 0.12);
    const active = this.group !== null;
    for (const k of STEM_KINDS) {
      const a = this.analysis[k];
      const style = STEM_STYLES[k];
      a.onset = false;
      if (!active) {
        a.rms *= 0.9;
        a.level *= 0.94;
        a.db = -100;
        a.midi = -1;
        continue;
      }
      const buf = this.bufs[k];
      this.analysers[k].getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
      const rms = Math.sqrt(sum / buf.length);
      const db = rms > 1e-6 ? 20 * Math.log10(rms) : -120;
      a.rms = rms;
      a.db = db;
      a.level += (Math.min(1, rms * 4) - a.level) * kLevel;
      const e = rms * rms;
      const slow = this.slow[k];
      a.strength = slow > 1e-9 ? e / slow : e > 1e-7 ? 10 : 0;
      if (db > style.gate && a.strength > style.onset && now - this.lastOnset[k] > style.interval) {
        a.onset = true;
        this.lastOnset[k] = now;
      }
      this.slow[k] = slow + (e - slow) * kSlow;
      const det = this.detectors[k];
      if (det && db > style.gate) {
        const [hz, clarity] = det.findPitch(buf, rate);
        a.clarity = clarity;
        a.midi = clarity > 0.82 && hz > 35 && hz < 2200 ? 69 + 12 * Math.log2(hz / 440) : -1;
      } else {
        a.midi = -1;
        a.clarity = 0;
      }
    }
  }
}

function impulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const ir = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      lp += (0.5 - 0.4 * x) * (Math.random() * 2 - 1 - lp);
      d[i] = lp * Math.pow(1 - x, 2.6) * 0.8;
    }
  }
  return ir;
}
