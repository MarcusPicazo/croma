import { writeNoteColor } from '../engine/color';
import type { VoiceSignature } from './analyse';

/**
 * The portrait as a score: given a voice signature, which light enters the
 * fluid, where and when. Deterministic (seeded by the voice), so the same voice
 * always paints the same portrait.
 *
 *   notes (Marcus's map)  → colors (two strands in the note, one in its octave)
 *   melodic contour        → the path and direction of the ribbons
 *   energy                 → intensity, width and speed of the ink
 *   spectral centroid      → brightness (whiter strands, higher exposure)
 *   syllables              → drops with a ring where each one peaks
 *   dominant note          → a deep pool of light underneath everything
 */

export interface Painter {
  readonly width: number;
  readonly height: number;
  ink(x: number, y: number, r: number, g: number, b: number, radius: number): void;
  force(x: number, y: number, vx: number, vy: number, radius?: number): void;
  accent(kind: 'ring' | 'spark', x: number, y: number, r: number, g: number, b: number, amp: number, size?: number, age?: number): void;
}

export interface ScoreOptions {
  /** Vertical band (0–1 of the height) the ribbons live in; the signature sits below. */
  top: number;
  bottom: number;
  /** Overall ink gain (the page world uses less than a portrait). */
  gain?: number;
}

/** Seconds the voice takes in the portrait (its real length, bounded). */
export const voiceSpan = (sig: VoiceSignature) => Math.min(4, Math.max(1.2, sig.duration));
/** Seconds the light keeps moving after the voice. */
export const SETTLE = 1.7;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tmp = new Float32Array(3);
function color(midi: number, brightness: number, whiten = 0): Float32Array {
  const m = Math.round(midi);
  writeNoteColor(tmp, 0, ((m % 12) + 12) % 12, Math.floor(m / 12) - 1, 'voice', brightness);
  if (whiten > 0) for (let i = 0; i < 3; i++) tmp[i] = tmp[i]! + (brightness - tmp[i]!) * whiten;
  return tmp;
}

export class PortraitScore {
  private readonly sig: VoiceSignature;
  private readonly p: Painter;
  private readonly o: Required<ScoreOptions>;
  private readonly span: number;
  private readonly rand: () => number;
  private readonly phase: number[];
  private readonly flip: number;
  private nextPeak = 0;
  private started = false;
  private lastX: number[] = [-1, -1, -1];
  private lastY: number[] = [-1, -1, -1];

  constructor(sig: VoiceSignature, painter: Painter, opts: ScoreOptions) {
    this.sig = sig;
    this.p = painter;
    this.o = { gain: 1, ...opts };
    this.span = voiceSpan(sig);
    this.rand = mulberry32(sig.seed || 1);
    this.phase = [this.rand() * 6.28, this.rand() * 6.28, this.rand() * 6.28];
    this.flip = this.rand() < 0.5 ? 1 : -1;
  }

  get duration(): number {
    return this.span + SETTLE;
  }

  private get unit(): number {
    return Math.min(this.p.width, this.p.height) / 540;
  }

  /** Voice state at fraction u (0–1): note, level, voiced. */
  private at(u: number): { midi: number; level: number; voiced: boolean } {
    const sig = this.sig;
    const t = u * sig.duration;
    const c = sig.contour;
    if (c.length) {
      let best = c[0]!;
      for (const p of c) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
      if (Math.abs(best.t - t) < 0.06) return { midi: best.midi, level: best.level, voiced: true };
      return { midi: best.midi, level: 0, voiced: false };
    }
    // Unpitched voice (whisper): voiced around each syllable.
    const near = sig.peaks.some((p) => Math.abs(p - t) < 0.12);
    return { midi: sig.dominant, level: near ? 0.7 : 0, voiced: near };
  }

  /** Where the ribbon is at fraction u (CSS px, y down). */
  pathAt(u: number, midi: number, strand = 0): [number, number] {
    const { width: W, height: H } = this.p;
    const { top, bottom } = this.o;
    const sig = this.sig;
    const span = bottom - top;
    let base: number;
    if (sig.direction === 'rising') base = bottom - span * (0.12 + 0.76 * u);
    else if (sig.direction === 'falling') base = top + span * (0.12 + 0.76 * u);
    else base = top + span * (0.5 + 0.18 * Math.sin(Math.PI * u) * this.flip);
    const range = Math.max(4, (sig.high - sig.low) / 2);
    const pitchY = -((midi - sig.mean) / range) * 0.16 * span;
    const wobble = Math.sin(u * (5 + strand * 1.7) + this.phase[strand]!) * 0.035 * span;
    const offset = (strand - 1) * (0.035 + 0.03 * sig.energy) * span;
    const x = W * (0.12 + 0.76 * u);
    const y = H * Math.min(bottom + 0.04, Math.max(top - 0.04, base + pitchY + wobble + offset));
    return [x, y];
  }

  /** Light for the frame at time t (s since the start). */
  step(t: number, dt: number): void {
    const sig = this.sig;
    const { width: W, height: H } = this.p;
    const s = this.unit;
    const g = this.o.gain;
    const { top, bottom } = this.o;
    if (!this.started) {
      this.started = true;
      // The dominant note: a deep pool underneath, and its fifth as a faint haze above.
      const c = color(sig.dominant - 12, 1);
      this.p.ink(W * 0.5, H * (bottom - 0.06), c[0]! * 0.11 * g, c[1]! * 0.11 * g, c[2]! * 0.11 * g, Math.min(W, H) * 0.2);
      this.p.force(W * 0.5, H * (bottom - 0.04), 0, -90 * s, Math.min(W, H) * 0.22);
      const h = color(sig.dominant + 7, 1, 0.2);
      this.p.ink(W * 0.5, H * (top + 0.04), h[0]! * 0.05 * g, h[1]! * 0.05 * g, h[2]! * 0.05 * g, Math.min(W, H) * 0.38);
    }
    if (t > this.span) return;
    const u = Math.min(1, t / this.span);
    const v = this.at(u);
    if (!v.voiced) {
      this.lastX = [-1, -1, -1];
      return;
    }
    const intensity = (0.026 + 0.03 * sig.energy) * (0.5 + 0.5 * v.level) * g * (dt * 60);
    const radius = (3.6 + 2.8 * sig.energy) * s;
    const speed = (110 + 150 * sig.energy) * s;
    for (let k = 0; k < 3; k++) {
      // One identity per portrait: the note, the same note deeper, and its octave in light.
      const midi = k === 2 ? v.midi + 12 : v.midi;
      const [x, y] = this.pathAt(u, v.midi, k);
      const px = this.lastX[k]!;
      const py = this.lastY[k]!;
      this.lastX[k] = x;
      this.lastY[k] = y;
      const c = color(midi, 1, k === 2 ? 0.15 + 0.45 * sig.brightness : 0.05 + 0.2 * sig.brightness);
      const amt = intensity * (k === 0 ? 1 : k === 1 ? 0.6 : 0.45);
      this.p.ink(x, y, c[0]! * amt, c[1]! * amt, c[2]! * amt, radius * (k === 0 ? 1 : 0.75));
      if (px >= 0) {
        const dx = x - px;
        const dy = y - py;
        const len = Math.hypot(dx, dy) || 1;
        this.p.force(x, y, (dx / len) * speed, (dy / len) * speed, radius * 2.2);
      }
    }
    // Syllables: a drop of light and a ring where each one peaks.
    while (this.nextPeak < sig.peaks.length && sig.peaks[this.nextPeak]! / sig.duration <= u) {
      const pu = sig.peaks[this.nextPeak]! / sig.duration;
      const [x, y] = this.pathAt(pu, v.midi, 0);
      const c = color(v.midi, 1, 0.1);
      const a = 0.12 * g;
      this.p.ink(x, y, c[0]! * a, c[1]! * a, c[2]! * a, 14 * s);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + this.rand();
        this.p.force(x + Math.cos(ang) * 8 * s, y + Math.sin(ang) * 8 * s, Math.cos(ang) * 150 * s, Math.sin(ang) * 150 * s, 10 * s);
      }
      this.p.accent('ring', x, y, c[0]!, c[1]!, c[2]!, 0.3 * g, 0.6 * s);
      this.nextPeak++;
    }
  }

  /**
   * For still images: rings frozen mid-expansion at every syllable (accents
   * otherwise fade before the last frame), sized by their order.
   */
  freezeRings(): void {
    const sig = this.sig;
    sig.peaks.forEach((p, i) => {
      const u = p / sig.duration;
      const m = this.at(u).midi;
      const [x, y] = this.pathAt(u, m, 0);
      const c = color(m, 1, 0.1);
      this.p.accent('ring', x, y, c[0]!, c[1]!, c[2]!, 0.28 * this.o.gain, 0.55 * this.unit, 0.18 + 0.14 * ((i + sig.seed) % 4));
    });
  }
}
