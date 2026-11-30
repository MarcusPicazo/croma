import { noteFrequency } from '../engine/music';
import { getSynth, isSoundOn } from '../lib/sound-store';
import { announceNote } from './note-bus';

/**
 * Interface sound: hovering and clicking interactive elements plays notes in
 * the piece's key (A minor pentatonic) — soft bell tones, never beeps. Each
 * element keeps its own note, so the page becomes a quiet instrument.
 */
const SCALE = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79]; // A3 … G5
const INTERACTIVE = 'a, button, [role="tab"], input[type="range"], input[type="radio"], summary';
const notes = new WeakMap<Element, number>();
let counter = 0;
let lastAt = 0;

function noteFor(el: Element): number {
  let n = notes.get(el);
  if (n === undefined) {
    n = SCALE[counter++ % SCALE.length]!;
    notes.set(el, n);
  }
  return n;
}

function play(midi: number, velocity: number): void {
  const now = performance.now();
  if (now - lastAt < 70) return;
  lastAt = now;
  announceNote(midi);
  if (!isSoundOn()) return;
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  getSynth()?.play(noteFrequency(pc, octave), { velocity, hold: 0.08 });
}

export function initUiSound(): void {
  let current: Element | null = null;
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as Element | null)?.closest?.(INTERACTIVE) ?? null;
      if (el === current) return;
      current = el;
      if (el && !el.closest('[data-gate]')) play(noteFor(el) + 12, 0.14);
    },
    { passive: true },
  );
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.(INTERACTIVE);
      if (el && !el.closest('[data-gate]') && !el.closest('.sound-controls')) play(noteFor(el), 0.3);
    },
    { passive: true },
  );
}
