import { NOTE_COLORS, NOTE_NAMES } from '../config/synesthesia-map';

/**
 * The last note heard anywhere on the home page (cursor, stems, act III, UI).
 * The custom cursor and the living type take its color.
 */
type Listener = (hex: string, midi: number) => void;
const listeners = new Set<Listener>();
let last = { hex: NOTE_COLORS.A, midi: 69 };

export function noteHex(midi: number): string {
  const pc = ((Math.round(midi) % 12) + 12) % 12;
  return NOTE_COLORS[NOTE_NAMES[pc]!];
}

export function announceNote(midi: number): void {
  last = { hex: noteHex(midi), midi };
  listeners.forEach((fn) => fn(last.hex, midi));
}

export function lastNote(): { hex: string; midi: number } {
  return last;
}

export function onNote(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
