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
