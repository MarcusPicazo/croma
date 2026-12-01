import { PitchDetector } from 'pitchy';

/**
 * Local analysis of a short recording (a name, ≤ 4 s). Runs on the device —
 * the audio is never stored or sent. Pure function of the samples, so the
 * same voice always gives the same signature (and the same portrait).
 *
 *   frames of 2048 samples, hop 512 (≈ 11 ms at 44.1 kHz)
 *   → RMS (dBFS) · pitch (McLeod, pitchy) · spectral centroid (FFT, Hann)
 *   → voiced span, syllables (peaks of the smoothed energy), melodic contour,
 *     dominant note, direction, energy, brightness, seed.
 */

export interface ContourPoint {
  /** Seconds from the first voiced frame. */
  t: number;
  /** MIDI (fractional). */
  midi: number;
  /** 0–1 loudness of that frame. */
  level: number;
}

export interface VoiceSignature {
  /** Voiced duration (s). */
  duration: number;
  /** Approximate syllables (energy peaks). */
  syllables: number;
  /** Times (s, from voice start) of the syllable peaks. */
  peaks: number[];
  /** Melodic contour of voiced frames (median-filtered). */
  contour: ContourPoint[];
  /** Most present note (rounded MIDI), weighted by loudness. */
  dominant: number;
  /** Distinct notes in order of appearance (≤ 8). */
  notes: number[];
  /** Lowest / highest / mean MIDI. */
  low: number;
  high: number;
  mean: number;
  /** Melodic direction: slope sign of the contour. */
  direction: 'rising' | 'falling' | 'level';
  /** 0–1: mean loudness of the voiced part. */
  energy: number;
  /** Mean spectral centroid (Hz) and its 0–1 mapping (brightness). */
  centroid: number;
  brightness: number;
  /** Deterministic seed for the portrait. */
  seed: number;
}

const FRAME = 2048;
const HOP = 512;

/** In-place iterative radix-2 FFT (re, im of length 2^k). */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Spectral centroid (Hz) of one frame, 80 Hz – 8 kHz, Hann window. */
export function centroidOf(frame: ArrayLike<number>, rate: number, re = new Float64Array(FRAME), im = new Float64Array(FRAME)): number {
  const n = re.length;
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    re[i] = (frame[i] ?? 0) * w;
    im[i] = 0;
  }
  fft(re, im);
  let num = 0;
  let den = 0;
  const lo = Math.ceil((80 * n) / rate);
  const hi = Math.min(n / 2, Math.floor((8000 * n) / rate));
  for (let k = lo; k <= hi; k++) {
    const mag = Math.hypot(re[k]!, im[k]!);
    num += mag * ((k * rate) / n);
    den += mag;
  }
  return den > 0 ? num / den : 0;
}

/** FNV-1a over integers → 32-bit seed. */
export function hashInts(values: readonly number[]): number {
  let h = 0x811c9dc5;
  for (const v of values) {
    let x = Math.round(v) | 0;
    for (let b = 0; b < 4; b++) {
      h ^= x & 0xff;
      h = Math.imul(h, 0x01000193);
      x >>>= 8;
    }
  }
  return h >>> 0;
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)]!;
};

/** Yields to the event loop every `every` frames when given (keeps the UI responsive). */
export async function analyseVoice(
  samples: Float32Array,
  rate: number,
  opts: { yieldEvery?: number } = {},
): Promise<VoiceSignature | null> {
  const n = Math.max(0, Math.floor((samples.length - FRAME) / HOP) + 1);
  if (n < 4) return null;
  const detector = PitchDetector.forFloat32Array(FRAME);
  detector.minVolumeDecibels = -60;
  const re = new Float64Array(FRAME);
  const im = new Float64Array(FRAME);
  const db: number[] = [];
  const hz: number[] = [];
  const cent: number[] = [];
  for (let f = 0; f < n; f++) {
    const frame = samples.subarray(f * HOP, f * HOP + FRAME);
    let sum = 0;
    for (let i = 0; i < FRAME; i++) sum += frame[i]! * frame[i]!;
    const rms = Math.sqrt(sum / FRAME);
    db.push(rms > 1e-7 ? 20 * Math.log10(rms) : -140);
    const [p, clarity] = detector.findPitch(frame, rate);
    hz.push(clarity >= 0.8 && p >= 60 && p <= 700 ? p : 0);
    cent.push(centroidOf(frame, rate, re, im));
    if (opts.yieldEvery && f % opts.yieldEvery === opts.yieldEvery - 1) await new Promise((r) => setTimeout(r, 0));
  }

  // Voiced span: frames within 30 dB of the loudest (never below −55 dBFS).
  const peakDb = Math.max(...db);
  const floor = Math.max(-55, peakDb - 30);
  const voiced = db.map((d) => d > floor);
  const first = voiced.indexOf(true);
  const last = voiced.lastIndexOf(true);
  if (first < 0 || peakDb < -60) return null;
  const dt = HOP / rate;
  const t0 = first * dt;
  const duration = Math.max(dt, (last - first + 1) * dt);
  const level = (d: number) => Math.min(1, Math.max(0, (d - floor) / Math.max(6, peakDb - floor)));

  // Contour: pitched voiced frames → MIDI, median of 5.
  const raw: ContourPoint[] = [];
  for (let f = first; f <= last; f++) {
    if (!voiced[f] || hz[f]! <= 0) continue;
    raw.push({ t: f * dt - t0, midi: 69 + 12 * Math.log2(hz[f]! / 440), level: level(db[f]!) });
  }
  const contour = raw.map((p, i) => ({
    ...p,
    midi: median(raw.slice(Math.max(0, i - 2), i + 3).map((q) => q.midi)),
  }));

  // Syllables: local maxima of the smoothed energy, ≥ 6 dB above the valleys, ≥ 120 ms apart.
  const smooth: number[] = [];
  const half = Math.max(1, Math.round(0.025 / dt)); // ±25 ms
  for (let f = first; f <= last; f++) {
    const w = db.slice(Math.max(first, f - half), Math.min(last, f + half) + 1);
    smooth.push(w.reduce((a, b) => a + b, 0) / w.length);
  }
  const minGap = Math.round(0.12 / dt);
  const peaks: number[] = [];
  let lastPeak = -Infinity;
  let valley = Infinity;
  for (let i = 0; i < smooth.length; i++) {
    valley = Math.min(valley, smooth[i]!);
    const isMax = (i === 0 || smooth[i]! >= smooth[i - 1]!) && (i === smooth.length - 1 || smooth[i]! > smooth[i + 1]!);
    if (!isMax) continue;
    const ahead = smooth.slice(i, i + minGap * 3);
    const nextValley = Math.min(...ahead);
    const prominent = smooth[i]! - Math.max(valley === Infinity ? -140 : valley, i === smooth.length - 1 ? -140 : nextValley) >= 6 ||
      (peaks.length === 0 && smooth[i]! > floor + 6);
    if (prominent && i - lastPeak >= minGap) {
      peaks.push(i * dt);
      lastPeak = i;
      valley = Infinity;
    }
  }
  if (peaks.length === 0) peaks.push(duration / 2);

  // Dominant note (loudness-weighted histogram), distinct notes, range, direction.
  const weights = new Map<number, number>();
  const notes: number[] = [];
  for (const p of contour) {
    const m = Math.round(p.midi);
    weights.set(m, (weights.get(m) ?? 0) + 0.2 + p.level);
    if (notes[notes.length - 1] !== m && !notes.includes(m) && notes.length < 8) notes.push(m);
  }
  let dominant = 57; // A3 when the voice is unpitched (whisper)
  let best = -1;
  for (const [m, w] of weights) if (w > best || (w === best && m < dominant)) [dominant, best] = [m, w];
  const midis = contour.map((p) => p.midi);
  const low = midis.length ? Math.min(...midis) : dominant;
  const high = midis.length ? Math.max(...midis) : dominant;
  const mean = midis.length ? midis.reduce((a, b) => a + b, 0) / midis.length : dominant;
  let slope = 0;
  if (contour.length > 2) {
    const mt = contour.reduce((a, p) => a + p.t, 0) / contour.length;
    let num = 0;
    let den = 0;
    for (const p of contour) {
      num += (p.t - mt) * (p.midi - mean);
      den += (p.t - mt) * (p.t - mt);
    }
    slope = den > 0 ? (num / den) * duration : 0; // semitones across the name
  }
  const direction = slope > 1.5 ? 'rising' : slope < -1.5 ? 'falling' : 'level';

  const vDb = db.slice(first, last + 1).filter((_, i) => voiced[first + i]);
  const meanDb = vDb.reduce((a, b) => a + b, 0) / vDb.length;
  const energy = Math.min(1, Math.max(0, (meanDb + 42) / 32));
  const vCent = cent.slice(first, last + 1).filter((_, i) => voiced[first + i] && cent[first + i]! > 0);
  const centroid = vCent.length ? vCent.reduce((a, b) => a + b, 0) / vCent.length : 1000;
  const brightness = Math.min(1, Math.max(0, Math.log2(centroid / 500) / 3)); // 500 Hz → 0, 4 kHz → 1

  const seed = hashInts([
    dominant,
    peaks.length,
    Math.round(duration * 20),
    Math.round(energy * 16),
    Math.round(brightness * 16),
    ...notes,
    ...peaks.map((p) => Math.round(p * 20)),
  ]);

  return {
    duration,
    syllables: peaks.length,
    peaks,
    contour,
    dominant,
    notes: notes.length ? notes : [dominant],
    low,
    high,
    mean,
    direction,
    energy,
    centroid,
    brightness,
    seed,
  };
}
