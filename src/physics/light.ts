/**
 * The physics of act III: from a musical note to visible light.
 *
 * A note of frequency f, raised n octaves, has frequency f·2ⁿ. Around
 * n ≈ 40 it lands in the visible band (≈ 400–790 THz, λ ≈ 380–750 nm).
 * Because 790 / 400 < 2, the visible spectrum is *less than one octave* wide:
 * each pitch class lands in it at most once.
 *
 * Color of monochromatic light: chromaticity from the CIE 1931 2° spectral
 * locus → XYZ → linear sRGB (D65) → OKLab; spectral light is outside every
 * display gamut, so it is shown as the most vivid sRGB color with the same
 * perceived hue (OKLCh). Brightness is normalized; the luminous efficiency
 * ȳ(λ) (multi-lobe fit of Wyman, Sloan & Shirley, JCGT 2013) is reported
 * separately.
 *
 * Self-contained (no imports) so it runs in Node's test runner as-is:
 *   npm test  (tests/light.test.ts)
 */

/** Speed of light in vacuum (m/s), exact by definition of the metre. */
export const SPEED_OF_LIGHT = 299_792_458;

/** Visible band used by Croma (Hz). */
export const VISIBLE_MIN_HZ = 400e12;
export const VISIBLE_MAX_HZ = 790e12;

/** Equal temperament, A4 = 440 Hz. MIDI 60 = C4. */
export function midiFrequency(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export interface LightOctave {
  /** Octaves raised. */
  n: number;
  /** Frequency after raising (Hz). */
  frequency: number;
  /** Wavelength in vacuum (nm). */
  wavelength: number;
  /** True if the raised frequency falls inside [VISIBLE_MIN_HZ, VISIBLE_MAX_HZ]. */
  visible: boolean;
}

/** Wavelength (nm) of light of frequency f (Hz): λ = c / f. */
export function wavelengthNm(frequencyHz: number): number {
  return (SPEED_OF_LIGHT / frequencyHz) * 1e9;
}

/** Frequency (Hz) of light of wavelength λ (nm). */
export function frequencyFromNm(nm: number): number {
  return SPEED_OF_LIGHT / (nm * 1e-9);
}

/**
 * Smallest n ≥ 0 with f·2ⁿ ≥ VISIBLE_MIN_HZ. `visible` tells whether that
 * octave is still below VISIBLE_MAX_HZ (it is for every equal-tempered note).
 */
export function octavesToLight(frequencyHz: number): LightOctave {
  if (!(frequencyHz > 0)) throw new RangeError('frequency must be > 0');
  const n = Math.max(0, Math.ceil(Math.log2(VISIBLE_MIN_HZ / frequencyHz) - 1e-12));
  const frequency = frequencyHz * Math.pow(2, n);
  return {
    n,
    frequency,
    wavelength: wavelengthNm(frequency),
    visible: frequency >= VISIBLE_MIN_HZ && frequency <= VISIBLE_MAX_HZ,
  };
}

/* ─────────────────────────── CIE 1931 2° observer ─────────────────────────── */

function lobe(x: number, mu: number, s1: number, s2: number): number {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}

/** CIE 1931 2° color-matching functions x̄, ȳ, z̄ at λ (nm) — Wyman et al. 2013 fit. */
export function cie1931(nm: number): [number, number, number] {
  const x = 1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2);
  const y = 0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1);
  const z = 1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8);
  return [x, y, z];
}

/** XYZ (D65) → linear sRGB (IEC 61966-2-1). */
export function xyzToLinearSrgb(x: number, y: number, z: number): [number, number, number] {
  return [
    3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    -0.969266 * x + 1.8760108 * y + 0.041556 * z,
    0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  ];
}

/** Linear → sRGB-encoded component (0–1). */
export function linearToSrgb(c: number): number {
  const v = Math.max(0, Math.min(1, c));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/** sRGB-encoded → linear component. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * CIE 1931 2° spectral locus: chromaticity (x, y) of monochromatic light,
 * 380–780 nm every 10 nm (CIE 015:2018 tables). Beyond 700 nm the locus is
 * constant. Interpolated linearly in between.
 */
const LOCUS: readonly (readonly [number, number])[] = [
  [0.1741, 0.005], [0.1738, 0.0049], [0.1733, 0.0048], [0.1726, 0.0048], [0.1714, 0.0051],
  [0.1689, 0.0069], [0.1644, 0.0109], [0.1566, 0.0177], [0.144, 0.0297], [0.1241, 0.0578],
  [0.0913, 0.1327], [0.0454, 0.295], [0.0082, 0.5384], [0.0139, 0.7502], [0.0743, 0.8338],
  [0.1547, 0.8059], [0.2296, 0.7543], [0.3016, 0.6923], [0.3731, 0.6245], [0.4441, 0.5547],
  [0.5125, 0.4866], [0.5752, 0.4242], [0.627, 0.3725], [0.6658, 0.334], [0.6915, 0.3083],
  [0.7079, 0.292], [0.719, 0.2809], [0.726, 0.274], [0.73, 0.27], [0.732, 0.268],
  [0.7334, 0.2666], [0.7344, 0.2656], [0.7347, 0.2653],
];
const LOCUS_START = 380;
const LOCUS_STEP = 10;

/** Chromaticity (x, y) of monochromatic light of wavelength λ (nm), 380–780 nm. */
export function spectralChromaticity(nm: number): [number, number] {
  const f = (Math.max(380, Math.min(780, nm)) - LOCUS_START) / LOCUS_STEP;
  const i = Math.min(LOCUS.length - 1, Math.floor(f));
  const j = Math.min(LOCUS.length - 1, i + 1);
  const t = f - i;
  const a = LOCUS[i]!;
  const b = LOCUS[j]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Linear sRGB → OKLab (Ottosson 2020). Accepts out-of-gamut (negative) values. */
export function linearToOklab([R, G, B]: readonly number[]): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * R! + 0.5363325363 * G! + 0.0514459929 * B!);
  const m = Math.cbrt(0.2119034982 * R! + 0.6806995451 * G! + 0.1073969566 * B!);
  const s = Math.cbrt(0.0883024619 * R! + 0.2817188376 * G! + 0.6299787005 * B!);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab → linear sRGB. */
export function oklabToLinear(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (c: readonly number[]) => c.every((v) => v >= -1e-7 && v <= 1 + 1e-7);

/**
 * The most chromatic sRGB color with a given OKLCh hue (the gamut "cusp"):
 * the most vivid way a display can show that hue.
 */
export function cuspForHue(hueRad: number): [number, number, number] {
  const ca = Math.cos(hueRad);
  const sa = Math.sin(hueRad);
  let best: [number, number, number] = [1, 1, 1];
  let bestC = -1;
  for (let L = 0.3; L <= 0.99; L += 0.01) {
    let lo = 0;
    let hi = 0.5;
    for (let k = 0; k < 22; k++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToLinear(L, mid * ca, mid * sa))) lo = mid;
      else hi = mid;
    }
    if (lo > bestC) {
      bestC = lo;
      best = oklabToLinear(L, lo * ca, lo * sa);
    }
  }
  return best.map((v) => Math.max(0, Math.min(1, v))) as [number, number, number];
}

export interface SpectralColor {
  /** Linear sRGB of the displayed color, brightest channel = 1. */
  linear: [number, number, number];
  /** sRGB hex. */
  hex: string;
  /** Chromaticity (x, y) of the light itself. */
  xy: [number, number];
  /** Perceived hue of the light (OKLCh, degrees), kept exactly when displayed. */
  hue: number;
  /** Relative luminous efficiency ȳ(λ) (≈ 1 at 555 nm): how bright it looks per watt. */
  luminance: number;
}

/**
 * Displayable color of monochromatic light of wavelength λ (nm).
 *
 * Pure spectral light lies outside every display's gamut. We take its exact
 * chromaticity (spectral locus), find its perceived hue in OKLCh, and show the
 * most vivid sRGB color of that same hue (hue-preserving gamut mapping, as in
 * CSS Color 4). Brightness is normalized; ȳ(λ) is reported separately.
 */
export function spectralColor(nm: number): SpectralColor {
  const [x, y] = spectralChromaticity(nm);
  const lin = xyzToLinearSrgb(x / y, 1, (1 - x - y) / y);
  const max = Math.max(...lin.map(Math.abs));
  const [, a, b] = linearToOklab(lin.map((v) => v / max));
  const hueRad = Math.atan2(b, a);
  const linear = cuspForHue(hueRad);
  const peak = Math.max(...linear, 1e-9);
  const norm = linear.map((v) => v / peak) as [number, number, number];
  const hue = ((hueRad * 180) / Math.PI + 360) % 360;
  return {
    linear: norm,
    hex: rgbToHex(norm.map(linearToSrgb) as [number, number, number]),
    xy: [x, y],
    hue,
    luminance: cie1931(nm)[1],
  };
}

/* ─────────────────────────── color comparison (OKLab) ─────────────────────────── */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (x) => x + x) : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  const to = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** sRGB hex → OKLab (Ottosson 2020): [L, a, b]. */
export function hexToOklab(hex: string): [number, number, number] {
  return linearToOklab(hexToRgb(hex).map(srgbToLinear));
}

/** OKLCh hue angle in degrees [0, 360). */
export function hueDeg(hex: string): number {
  const [, a, b] = hexToOklab(hex);
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

/** Smallest angle between two hues (0–180°). */
export function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/** Euclidean distance in OKLab. */
export function deltaEOk(hex1: string, hex2: string): number {
  const p = hexToOklab(hex1);
  const q = hexToOklab(hex2);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export type Agreement = 'match' | 'close' | 'different';

/** Thresholds on the hue difference (°). Hue is what a color *is*; lightness differs by design. */
export const AGREEMENT = { match: 20, close: 45 } as const;

export function agreement(physicsHex: string, perceivedHex: string): { hue: number; deltaE: number; verdict: Agreement } {
  const hue = hueDistance(hueDeg(physicsHex), hueDeg(perceivedHex));
  const verdict: Agreement = hue <= AGREEMENT.match ? 'match' : hue <= AGREEMENT.close ? 'close' : 'different';
  return { hue, deltaE: deltaEOk(physicsHex, perceivedHex), verdict };
}

/** Everything act III shows for one note (MIDI number). */
export interface NoteLight extends LightOctave {
  midi: number;
  /** Frequency of the audible note (Hz). */
  audible: number;
  color: SpectralColor;
}

export function noteToLight(midi: number): NoteLight {
  const audible = midiFrequency(midi);
  const oct = octavesToLight(audible);
  return { midi, audible, ...oct, color: spectralColor(oct.wavelength) };
}
