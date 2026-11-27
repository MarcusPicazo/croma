/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║                                                                          ║
 * ║   PROVISIONAL — REEMPLAZAR CON LOS COLORES REALES DE MARCUS              ║
 * ║                                                                          ║
 * ║   These colors are a placeholder: a smooth, harmonic spectrum that walks ║
 * ║   the hue wheel once across the chromatic scale (C → B). They are NOT    ║
 * ║   Marcus's chromesthesia. Phase 2 of the roadmap replaces every value    ║
 * ║   below with the colors he actually perceives — per note, per octave     ║
 * ║   and, where he perceives it, per timbre.                                ║
 * ║                                                                          ║
 * ║   Everything that renders color (ChromaEngine, posters, icons) reads     ║
 * ║   from this file, so swapping the values here re-themes the whole site.  ║
 * ║                                                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

/** Pitch class → color (sRGB hex). PROVISIONAL. */
export const NOTE_COLORS: Record<NoteName, string> = {
  C: '#ff3b4e', //  warm red
  'C#': '#ff6a3d', // vermilion
  D: '#ff9f2e', //  amber
  'D#': '#ffd23f', // gold
  E: '#c9f04a', //  chartreuse
  F: '#5fe08a', //  spring green
  'F#': '#2fd6c4', // aqua
  G: '#33b4ff', //  sky
  'G#': '#4d7bff', // cobalt
  A: '#7a5cff', //  indigo-violet
  'A#': '#b450ff', // violet
  B: '#ff4fb8', //  magenta
};

/**
 * How an octave transforms the base color of its note.
 * Low octaves read deeper (darker, more saturated, larger slower waves);
 * high octaves read more luminous (brighter, whiter, smaller waves).
 */
export interface OctaveParams {
  /** Linear brightness multiplier (1 = unchanged). */
  gain: number;
  /** Saturation multiplier around the color's own luminance (1 = unchanged). */
  saturation: number;
  /** 0..1 mix toward white — the "luminous" quality of high notes. */
  whiten: number;
  /** Size multiplier for the wave (ring spacing, thickness, speed). */
  waveScale: number;
}

/** Octave number (scientific pitch notation, C4 = middle C) → params. PROVISIONAL. */
export const OCTAVE_PARAMS: Record<number, OctaveParams> = {
  0: { gain: 0.42, saturation: 1.3, whiten: 0.0, waveScale: 1.6 },
  1: { gain: 0.52, saturation: 1.25, whiten: 0.0, waveScale: 1.45 },
  2: { gain: 0.64, saturation: 1.2, whiten: 0.0, waveScale: 1.3 },
  3: { gain: 0.8, saturation: 1.12, whiten: 0.0, waveScale: 1.15 },
  4: { gain: 0.95, saturation: 1.0, whiten: 0.05, waveScale: 1.0 },
  5: { gain: 1.05, saturation: 0.95, whiten: 0.14, waveScale: 0.88 },
  6: { gain: 1.12, saturation: 0.88, whiten: 0.24, waveScale: 0.78 },
  7: { gain: 1.18, saturation: 0.8, whiten: 0.36, waveScale: 0.7 },
  8: { gain: 1.22, saturation: 0.72, whiten: 0.48, waveScale: 0.64 },
};

/** Timbre families the platform will recognise later (audio analysis in /experience). */
export type Timbre = 'sine' | 'piano' | 'strings' | 'voice' | 'brass' | 'percussion';

/** Optional per-timbre modifiers, applied on top of note + octave. PROVISIONAL. */
export interface TimbreParams {
  saturation?: number;
  gain?: number;
  whiten?: number;
}

export const TIMBRE_PARAMS: Partial<Record<Timbre, TimbreParams>> = {
  sine: { saturation: 1.0, gain: 1.0 },
  piano: { saturation: 0.95, gain: 1.05, whiten: 0.04 },
  strings: { saturation: 1.1, gain: 0.95 },
  voice: { saturation: 0.9, gain: 1.0, whiten: 0.08 },
};

export const SYNESTHESIA_MAP = {
  notes: NOTE_COLORS,
  octaves: OCTAVE_PARAMS,
  timbres: TIMBRE_PARAMS,
} as const;
