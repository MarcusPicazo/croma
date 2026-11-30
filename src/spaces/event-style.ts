import { BAND_COLORS, SOUND_COLORS, type SoundBand, type SoundShape } from '../config/sound-colors';
import { NOTE_NAMES, SYNESTHESIA_MAP, type NoteName } from '../config/synesthesia-map';
import type { Lang, SpaceEvent } from './types';

export interface ResolvedStyle {
  color: string;
  shape: SoundShape;
  band: SoundBand;
}

/** Color priority: explicit `color` → note (synesthesia map) → sound type (sound-colors). */
export function resolveStyle(e: SpaceEvent): ResolvedStyle {
  const base = SOUND_COLORS[e.type];
  const color = e.color ?? (e.note ? SYNESTHESIA_MAP.notes[e.note] : base.color);
  return { color, shape: e.shape ?? base.shape, band: base.band };
}

export const BANDS: readonly SoundBand[] = ['low', 'mid', 'high'];
export const bandIndex = (b: SoundBand) => BANDS.indexOf(b);
export const bandColor = (b: SoundBand) => BAND_COLORS[b];

const noteLabel = (n: NoteName, names?: readonly string[]) => names?.[NOTE_NAMES.indexOf(n)] ?? n.replace('#', '♯');

/** Caption label for an event, e.g. "Door chime (E5)" / "Timbre de puertas (Mi5)". */
export function eventLabel(e: SpaceEvent, lang: Lang, noteNames?: readonly string[]): string {
  const name = e.label?.[lang] ?? SOUND_COLORS[e.type].name[lang];
  return e.note ? `${name} (${noteLabel(e.note, noteNames)}${e.octave ?? ''})` : name;
}

/** Spoken color name for captions. */
export function eventColorName(e: SpaceEvent, lang: Lang, noteColorWord: string, noteNames?: readonly string[]): string {
  if (e.color) return e.color.toUpperCase();
  if (e.note) return `${noteColorWord} ${noteLabel(e.note, noteNames)}`;
  return SOUND_COLORS[e.type].colorName[lang];
}
