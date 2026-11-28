import {
  NOTE_NAMES,
  SYNESTHESIA_MAP,
  type NoteName,
  type OctaveParams,
  type Timbre,
} from '../config/synesthesia-map';

/** sRGB [0..1] → linear light. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (x) => x + x) : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Pitch-class index (0–11) for a note name or number. */
export function pitchClass(note: NoteName | number): number {
  if (typeof note === 'number') return ((Math.round(note) % 12) + 12) % 12;
  const i = NOTE_NAMES.indexOf(note);
  return i < 0 ? 0 : i;
}

/** Precomputed linear-light base colors, one per pitch class (12 × rgb). */
const BASE_LINEAR = new Float32Array(36);
NOTE_NAMES.forEach((name, i) => {
  const [r, g, b] = hexToRgb(SYNESTHESIA_MAP.notes[name]);
  BASE_LINEAR[i * 3] = srgbToLinear(r);
  BASE_LINEAR[i * 3 + 1] = srgbToLinear(g);
  BASE_LINEAR[i * 3 + 2] = srgbToLinear(b);
});

/**
 * Builds a linear-light palette table (12 × rgb) from 12 hex colors, C → B.
 * Used for user-defined maps ("My colors").
 */
export function buildPalette(hexes: readonly string[]): Float32Array {
  const out = new Float32Array(36);
  for (let i = 0; i < 12; i++) {
    const [r, g, b] = hexToRgb(hexes[i] ?? '#ffffff');
    out[i * 3] = srgbToLinear(r);
    out[i * 3 + 1] = srgbToLinear(g);
    out[i * 3 + 2] = srgbToLinear(b);
  }
  return out;
}

const FALLBACK_OCTAVE: OctaveParams = { gain: 1, saturation: 1, whiten: 0, waveScale: 1 };

export function octaveParams(octave: number): OctaveParams {
  const o = Math.max(0, Math.min(8, Math.round(octave)));
  return SYNESTHESIA_MAP.octaves[o] ?? FALLBACK_OCTAVE;
}

/**
 * Writes the linear-light color of (note, octave, timbre) into `out[offset..offset+2]`.
 * Allocation-free so it can run in hot paths. Returns the octave's wave scale.
 */
export function writeNoteColor(
  out: Float32Array,
  offset: number,
  note: NoteName | number,
  octave: number,
  timbre?: Timbre,
  brightness = 1,
  /** Optional palette from `buildPalette` (defaults to Marcus's map). */
  base: Float32Array = BASE_LINEAR,
): number {
  const pc = pitchClass(note);
  const oct = octaveParams(octave);
  const tm = timbre ? SYNESTHESIA_MAP.timbres[timbre] : undefined;

  const sat = oct.saturation * (tm?.saturation ?? 1);
  const gain = oct.gain * (tm?.gain ?? 1) * brightness;
  const whiten = Math.min(1, oct.whiten + (tm?.whiten ?? 0));

  let r = base[pc * 3]!;
  let g = base[pc * 3 + 1]!;
  let b = base[pc * 3 + 2]!;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  r = Math.max(0, lum + (r - lum) * sat);
  g = Math.max(0, lum + (g - lum) * sat);
  b = Math.max(0, lum + (b - lum) * sat);
  r += (1 - r) * whiten;
  g += (1 - g) * whiten;
  b += (1 - b) * whiten;

  out[offset] = r * gain;
  out[offset + 1] = g * gain;
  out[offset + 2] = b * gain;
  return oct.waveScale;
}
