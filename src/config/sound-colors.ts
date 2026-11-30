/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║  PROVISIONAL — REEMPLAZAR CON LOS COLORES REALES DE MARCUS               ║
 * ║  Colors for non-musical sounds (Synesthetic Spaces). Musical events use   ║
 * ║  their note's color from synesthesia-map.ts instead.                      ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

/** Visual "modes", the same family as ChromaEngine's ripples. */
export type SoundShape = 'rings' | 'glow' | 'sparkle' | 'burst';
/** Frequency band whose live energy modulates the event. */
export type SoundBand = 'low' | 'mid' | 'high';

export const SOUND_TYPES = [
  'train-arrival',
  'train-brakes',
  'train-departure',
  'door-chime',
  'voice',
  'crowd',
  'announcement',
  'footsteps',
  'music',
  'ambience',
] as const;
export type SoundType = (typeof SOUND_TYPES)[number];

export interface SoundColor {
  /** sRGB hex. */
  color: string;
  shape: SoundShape;
  band: SoundBand;
  /** Label for captions and the editor. */
  name: { en: string; es: string };
  /** Human color name for captions (accessibility). */
  colorName: { en: string; es: string };
}

export const SOUND_COLORS: Record<SoundType, SoundColor> = {
  'train-arrival': {
    color: '#3d2fe0',
    shape: 'rings',
    band: 'low',
    name: { en: 'Train arriving', es: 'Tren llegando' },
    colorName: { en: 'deep indigo', es: 'índigo profundo' },
  },
  'train-brakes': {
    color: '#dff1ff',
    shape: 'sparkle',
    band: 'high',
    name: { en: 'Brakes screeching', es: 'Frenos chirriando' },
    colorName: { en: 'icy white', es: 'blanco helado' },
  },
  'train-departure': {
    color: '#2a1f9a',
    shape: 'rings',
    band: 'low',
    name: { en: 'Train leaving', es: 'Tren partiendo' },
    colorName: { en: 'dark indigo', es: 'índigo oscuro' },
  },
  'door-chime': {
    color: '#c9f04a',
    shape: 'burst',
    band: 'high',
    name: { en: 'Door chime', es: 'Timbre de puertas' },
    colorName: { en: 'bright chartreuse', es: 'verde lima brillante' },
  },
  voice: {
    color: '#ffb347',
    shape: 'glow',
    band: 'mid',
    name: { en: 'Voices', es: 'Voces' },
    colorName: { en: 'warm amber', es: 'ámbar cálido' },
  },
  crowd: {
    color: '#c98a5a',
    shape: 'glow',
    band: 'mid',
    name: { en: 'Crowd murmur', es: 'Murmullo de gente' },
    colorName: { en: 'soft copper', es: 'cobre suave' },
  },
  announcement: {
    color: '#ffd23f',
    shape: 'glow',
    band: 'mid',
    name: { en: 'Announcement', es: 'Aviso por altavoz' },
    colorName: { en: 'gold', es: 'dorado' },
  },
  footsteps: {
    color: '#8fd3c7',
    shape: 'sparkle',
    band: 'mid',
    name: { en: 'Footsteps', es: 'Pasos' },
    colorName: { en: 'pale aqua', es: 'aguamarina pálido' },
  },
  music: {
    color: '#b450ff',
    shape: 'rings',
    band: 'mid',
    name: { en: 'Music', es: 'Música' },
    colorName: { en: 'violet', es: 'violeta' },
  },
  ambience: {
    color: '#1d2a5a',
    shape: 'glow',
    band: 'low',
    name: { en: 'Ambience', es: 'Ambiente' },
    colorName: { en: 'night blue', es: 'azul noche' },
  },
};

/** Background particles per band: lows are deep and slow, highs small and bright. */
export const BAND_COLORS: Record<SoundBand, string> = {
  low: '#2b1f8a',
  mid: '#b8743a',
  high: '#e6f0ff',
};

/* ─────────────────────────── Home: the piece's stems ─────────────────────────── */

/**
 * The five stems of Marcus's piece (home, act II). Each one is analysed live
 * (RMS, onsets, pitch) and injects light into the fluid world in its own way.
 * Color always comes from the synesthesia map (the detected note, or the last
 * note heard); these styles only decide *how* the light enters. PROVISIONAL —
 * tune them by ear and eye once the real stems exist.
 */
export const STEM_KINDS = ['bass', 'voice', 'keys', 'percussion', 'pads'] as const;
export type StemKind = (typeof STEM_KINDS)[number];

/**
 * pool   — large, slow, deep stains rising from the bottom (bass)
 * ribbon — silky continuous ribbons that follow the melody (voice)
 * drop   — crisp drops with one ring accent (keys / piano)
 * spark  — brief sparks and small bursts of particles (percussion)
 * mist   — wide, soft haze (pads)
 */
export type InkShape = 'pool' | 'ribbon' | 'drop' | 'spark' | 'mist';

export interface StemStyle {
  shape: InkShape;
  /** Detect pitch on this stem (pitchy) to choose the color; otherwise use the last note heard. */
  pitched: boolean;
  /** Octave assumed for color when the pitch is unknown. */
  octave: number;
  /** Ink radius (CSS px at 1440 px wide; scales with the viewport). */
  radius: number;
  /** Ink amount per injection (linear light). */
  intensity: number;
  /** Velocity given to the flow (CSS px/s). */
  force: number;
  /** Extra mix toward white (0–1): sparks read as hot light. */
  whiten: number;
  /** Silence gate (dBFS RMS). */
  gate: number;
  /** Onset: current energy / slow average above this ratio triggers. */
  onset: number;
  /** Minimum seconds between injections (continuous shapes) or onsets. */
  interval: number;
  /** Stereo position in the provisional mix (−1 … 1). */
  pan: number;
  name: { en: string; es: string };
}

export const STEM_STYLES: Record<StemKind, StemStyle> = {
  bass: {
    shape: 'pool', pitched: true, octave: 2, radius: 220, intensity: 0.17, force: 140,
    whiten: 0, gate: -46, onset: 1.5, interval: 0.45, pan: 0,
    name: { en: 'Bass', es: 'Bajo' },
  },
  voice: {
    shape: 'ribbon', pitched: true, octave: 4, radius: 28, intensity: 0.035, force: 240,
    whiten: 0.05, gate: -44, onset: 1.4, interval: 1 / 30, pan: 0,
    name: { en: 'Voice', es: 'Voz' },
  },
  keys: {
    shape: 'drop', pitched: true, octave: 5, radius: 36, intensity: 0.26, force: 60,
    whiten: 0.04, gate: -44, onset: 1.35, interval: 0.09, pan: 0.25,
    name: { en: 'Keys', es: 'Teclas' },
  },
  percussion: {
    shape: 'spark', pitched: false, octave: 6, radius: 12, intensity: 0.38, force: 520,
    whiten: 0.45, gate: -42, onset: 1.6, interval: 0.07, pan: -0.15,
    name: { en: 'Percussion', es: 'Percusión' },
  },
  pads: {
    shape: 'mist', pitched: true, octave: 3, radius: 380, intensity: 0.026, force: 24,
    whiten: 0, gate: -48, onset: 2, interval: 0.6, pan: 0,
    name: { en: 'Pads', es: 'Pads' },
  },
};
