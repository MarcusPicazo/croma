import { NOTE_NAMES, type NoteName } from '../config/synesthesia-map';

export interface NoteReading {
  note: NoteName;
  octave: number;
  /** Deviation from the equal-tempered note, in cents (−50…50). */
  cents: number;
  midi: number;
  frequency: number;
}

/** Frequency (Hz) → nearest equal-tempered note (A4 = 440 Hz). */
export function frequencyToNote(frequency: number): NoteReading {
  const exact = 69 + 12 * Math.log2(frequency / 440);
  const midi = Math.round(exact);
  return {
    note: NOTE_NAMES[((midi % 12) + 12) % 12]!,
    octave: Math.floor(midi / 12) - 1,
    cents: Math.round((exact - midi) * 100),
    midi,
    frequency,
  };
}

export function midiToNote(midi: number): { note: NoteName; octave: number } {
  return { note: NOTE_NAMES[((midi % 12) + 12) % 12]!, octave: Math.floor(midi / 12) - 1 };
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Log-frequency position across the stage (≈ C2 left → ≈ C7 right), clamped 0.06…0.94. */
export function frequencyToX(frequency: number): number {
  const lo = Math.log2(65);
  const hi = Math.log2(2100);
  const x = (Math.log2(Math.max(1, frequency)) - lo) / (hi - lo);
  return Math.min(0.94, Math.max(0.06, x));
}
