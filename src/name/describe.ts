import { writeNoteColor } from '../engine/color';
import { hexToOklab, linearToSrgb, rgbToHex } from '../physics/light';
import type { VoiceSignature } from './analyse';

/**
 * The portrait in words — for screen readers, for the image's alt text and as
 * the caption people share: "Your name sounds like A3: deep blue ribbons
 * rising, warm, three syllables."
 */
type Locale = 'en' | 'es';

/** OKLCh hue buckets → color words (EN, ES feminine plural for "cintas"). */
const HUES: [number, string, string][] = [
  [15, 'crimson', 'carmesí'],
  [40, 'red', 'rojas'],
  [65, 'orange', 'naranjas'],
  [95, 'amber', 'ámbar'],
  [120, 'golden', 'doradas'],
  [135, 'lime', 'lima'],
  [165, 'green', 'verdes'],
  [210, 'aqua', 'aguamarina'],
  [245, 'sky-blue', 'celestes'],
  [272, 'blue', 'azules'],
  [295, 'indigo', 'índigo'],
  [325, 'violet', 'violetas'],
  [361, 'magenta', 'magenta'],
];

const NUM_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const NUM_ES = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];

/** sRGB hex of a note as the portrait paints it (Marcus's map, octave included). */
export function noteColorHex(midi: number): string {
  const out = new Float32Array(3);
  writeNoteColor(out, 0, ((midi % 12) + 12) % 12, Math.floor(midi / 12) - 1);
  const max = Math.max(out[0]!, out[1]!, out[2]!, 1);
  return rgbToHex([linearToSrgb(out[0]! / max), linearToSrgb(out[1]! / max), linearToSrgb(out[2]! / max)]);
}

export function noteLabel(midi: number, names: readonly string[]): string {
  return `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

export function noteHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function colorWords(hex: string): { en: string; es: string } {
  const [L, a, b] = hexToOklab(hex);
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const [, en, es] = HUES.find(([max]) => h < max) ?? HUES[0]!;
  if (L < 0.55) return { en: `deep ${en}`, es: `${es} profundas` };
  if (L > 0.85) return { en: `pale ${en}`, es: `${es} pálidas` };
  return { en, es };
}

export function describe(sig: VoiceSignature, locale: Locale, names: readonly string[], typed: boolean): string {
  const note = noteLabel(sig.dominant, names);
  const hz = Math.round(noteHz(sig.dominant));
  const color = colorWords(noteColorHex(sig.dominant));
  const n = Math.min(8, sig.syllables);
  if (locale === 'es') {
    const dir = { rising: 'que suben', falling: 'que caen', level: 'que cruzan' }[sig.direction];
    const tone = sig.brightness > 0.66 ? 'brillante' : sig.brightness > 0.33 ? 'cálida' : 'cálida y oscura';
    const force = sig.energy > 0.7 ? ', con fuerza' : sig.energy < 0.3 ? ', en voz baja' : '';
    const syl = `${NUM_ES[n]} ${n === 1 ? 'sílaba' : 'sílabas'}`;
    return `${typed ? 'Tu nombre escrito' : 'Tu nombre'} suena a ${note} (${hz} Hz): cintas ${color.es} ${dir}, luz ${tone}${force}, ${syl}.`;
  }
  const dir = { rising: 'rising', falling: 'falling', level: 'drifting across' }[sig.direction];
  const tone = sig.brightness > 0.66 ? 'bright' : sig.brightness > 0.33 ? 'warm' : 'warm and dark';
  const force = sig.energy > 0.7 ? ', bold' : sig.energy < 0.3 ? ', quiet' : '';
  const syl = `${NUM_EN[n]} ${n === 1 ? 'syllable' : 'syllables'}`;
  return `${typed ? 'Your typed name' : 'Your name'} sounds like ${note} (${hz} Hz): ${color.en} ribbons ${dir}, ${tone}${force}, ${syl}.`;
}
