import { NOTE_NAMES, type NoteName } from '../config/synesthesia-map';
import { pitchClass } from './color';

export interface PitchedNote {
  note: NoteName;
  octave: number;
}

/** Major pentatonic degrees (C D E G A): always consonant, no wrong notes. */
const PENTATONIC = [0, 2, 4, 7, 9] as const;

/**
 * Builds a pentatonic ladder spanning `octaves` octaves from `baseOctave`,
 * closed with the tonic on top (e.g. 2 octaves → 11 notes, C3 … C5).
 */
export function pentatonicScale(baseOctave = 3, octaves = 2, root = 0): readonly PitchedNote[] {
  const out: PitchedNote[] = [];
  for (let o = 0; o < octaves; o++) {
    for (const step of PENTATONIC) {
      const semis = root + step;
      out.push({ note: NOTE_NAMES[semis % 12]!, octave: baseOctave + o + Math.floor(semis / 12) });
    }
  }
  out.push({ note: NOTE_NAMES[root % 12]!, octave: baseOctave + octaves + Math.floor(root / 12) });
  return out;
}

/** Maps x ∈ [0,1] (left → right) onto a scale (low → high). */
export function noteAt(scale: readonly PitchedNote[], x: number): PitchedNote {
  const i = Math.min(scale.length - 1, Math.max(0, Math.floor(x * scale.length)));
  return scale[i]!;
}

/** Equal-tempered frequency, A4 = 440 Hz. */
export function noteFrequency(note: NoteName | number, octave: number): number {
  const midi = 12 * (octave + 1) + pitchClass(note);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
