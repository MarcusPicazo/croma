import { NOTE_NAMES, SYNESTHESIA_MAP } from '../config/synesthesia-map';
import { noteFrequency, pentatonicScale } from '../engine/music';
import { mountLazyEngine } from '../lib/lazy-engine';
import { getSynth, isSoundOn } from '../lib/sound-store';

const SCALE = pentatonicScale(3, 2);

/** A short pentatonic phrase: [scale index, beats]. Loops forever. */
const MELODY: readonly (readonly [number, number])[] = [
  [5, 1], [7, 1], [8, 2], [7, 1], [5, 1], [3, 2],
  [4, 1], [5, 1], [7, 1.5], [9, 0.5], [8, 2], [6, 2],
  [5, 1], [3, 1], [2, 1], [3, 1], [5, 3], [0, 1],
];
const BEAT = 0.34; // seconds

/**
 * Animated mockup of the future /experience: a melody "heard" and rendered
 * as ripples by a small ChromaEngine. Runs only while on screen (the engine
 * pauses itself off-screen, and the sequencer lives in its frame hook).
 */
export function initTeaser(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-teaser-canvas]');
  const noteEl = root.querySelector<HTMLElement>('[data-teaser-note]');
  const freqEl = root.querySelector<HTMLElement>('[data-teaser-freq]');
  const frame = root.querySelector<HTMLElement>('.frame');
  if (!canvas || !noteEl || !freqEl || !frame) return;

  let names: string[] = [];
  try {
    names = JSON.parse(root.dataset.noteNames ?? '[]') as string[];
  } catch {
    names = [...NOTE_NAMES];
  }

  let step = 0;
  let nextAt = 0;
  let level = 0;
  let shownLevel = -1;

  const handle = mountLazyEngine(canvas, {
    tuning: {
      waveSpeed: 120,
      ringSpacing: 15,
      ringThickness: 2.2,
      dropLife: 2.8,
      exposure: 1.6,
      coreGlow: 0.7,
      dprCap: 1.5,
    },
    onFrame: (t, dt) => {
      level *= Math.exp(-dt * 3.5);
      if (t >= nextAt) {
        const [idx, beats] = MELODY[step % MELODY.length]!;
        step++;
        nextAt = (nextAt > 0 && t - nextAt < 0.5 ? nextAt : t) + beats * BEAT;
        const { note, octave } = SCALE[idx]!;
        const velocity = 0.55 + 0.35 * Math.min(1, beats / 2);
        handle.engine?.emit({
          x: 0.12 + (0.76 * idx) / (SCALE.length - 1),
          y: 0.4 + 0.2 * Math.sin(step * 1.3),
          note,
          octave,
          velocity,
        });
        const pc = NOTE_NAMES.indexOf(note);
        noteEl.textContent = `${names[pc] ?? note}${octave}`;
        freqEl.textContent = `${noteFrequency(note, octave).toFixed(1)} Hz`;
        frame.style.setProperty('--note', SYNESTHESIA_MAP.notes[note]);
        level = velocity;
        if (isSoundOn()) getSynth()?.play(noteFrequency(note, octave), { velocity: velocity * 0.45, hold: 0.25 });
      }
      if (Math.abs(level - shownLevel) > 0.02) {
        shownLevel = level;
        frame.style.setProperty('--level', level.toFixed(2));
      }
    },
  });
}
