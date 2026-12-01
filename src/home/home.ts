import { Mixer } from '../audio/mixer';
import { Narration } from '../audio/narration';
import { PiecePlayer } from '../audio/piece-player';
import { PIECE } from '../audio/piece-config';
import { audioSupported, resumeAudio } from '../engine/audio/context';
import { pitchClass } from '../engine/color';
import { noteFrequency } from '../engine/music';
import type { NoteName } from '../config/synesthesia-map';
import { getSynth, setSound } from '../lib/sound-store';
import { initMotion } from '../scripts/motion';
import { Acts } from './acts';
import { initCursor } from './cursor';
import { Gate, rememberedChoice, type GateChoice } from './gate';
import { announceNote } from './note-bus';
import { initNameAct } from './name-act';
import { initUiSound } from './ui-sound';
import { World } from './world';

/**
 * Home page orchestration.
 *
 * First visit in a session: the gate. Light and sound load behind it (on the
 * first sign of intent, or 3.5 s after load, so nothing competes with the
 * first paint). "Enter" unlocks audio, plays the first note of the piece and
 * the first color is born in the centre, opening the page.
 *
 * Later in the same session: no gate; the light starts right away and sound
 * returns (per the earlier choice) on the first gesture.
 */
export function initHome(): void {
  const main = document.querySelector<HTMLElement>('[data-home]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-world-canvas]');
  const field = document.querySelector<HTMLElement>('[data-world-field]');
  if (!main || !canvas || !field) return;
  const locale = main.dataset.home === 'es' ? 'es' : 'en';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const world = new World(canvas, field);
  const piece = new PiecePlayer();
  const narration = new Narration(locale);
  let mixer: Mixer | null = null;
  let choice: GateChoice | null = rememberedChoice();

  const attachPiece = () => {
    if (mixer && piece.ready) piece.attach(mixer);
  };
  /** Must run inside a user gesture. */
  const ensureAudio = () => {
    if (!audioSupported()) return;
    if (!mixer) {
      mixer = Mixer.get();
      attachPiece();
    }
    void resumeAudio();
    if (choice === 'sound') void setSound(true);
  };

  const acts = new Acts({ world, piece, narration, reduced, mixer: () => mixer, ensureAudio });
  acts.mount();
  const nameRoot = document.querySelector<HTMLElement>('[data-name-entry]');
  if (nameRoot) initNameAct(nameRoot, { world, mixer: () => mixer, ensureAudio, reduced });
  initMotion();
  initUiSound();
  const cursorEl = document.querySelector<HTMLElement>('[data-cursor]');
  if (cursorEl) initCursor(cursorEl, reduced);

  // Preload: fonts, shaders, audio. Weighted progress for the gate's line.
  let preloading: Promise<void> | null = null;
  let worldReady: Promise<void> | null = null;
  const parts = { fonts: 0, world: 0, audio: 0 };
  let onProgress: (p: number) => void = () => {};
  const report = () => onProgress(parts.fonts * 0.1 + parts.world * 0.3 + parts.audio * 0.6);
  const preload = () => {
    preloading ??= (async () => {
      const fonts = (document.fonts?.ready ?? Promise.resolve()).then(() => {
        parts.fonts = 1;
        report();
      });
      worldReady = world.init(reduced).then(() => {
        parts.world = 1;
        report();
      });
      const audio = piece
        .load((p) => {
          parts.audio = p;
          report();
        })
        .then(attachPiece)
        .catch((e: unknown) => console.warn('[Croma] piece unavailable', e));
      void narration.load();
      await Promise.all([fonts, worldReady, audio]);
    })();
    return preloading;
  };
  const whenWorldReady = async () => {
    void preload();
    await worldReady;
  };

  let started = false;
  const startWorld = () => {
    if (started) return;
    started = true;
    world.start();
    world.wirePointer();
    world.onFrame(acts.frame);
  };

  const gateEl = document.querySelector<HTMLElement>('[data-gate]');
  const html = document.documentElement;
  if (gateEl && html.dataset.gate === 'show') {
    const gate = new Gate(gateEl, {
      reduced,
      onChoose: (c) => {
        choice = c;
        ensureAudio();
        if (c === 'silent') void setSound(false);
        // The first note of the piece.
        const { note, octave } = PIECE.firstNote;
        const freq = noteFrequency(pitchClass(note as NoteName), octave);
        if (c === 'sound') void setSound(true).then(() => getSynth()?.play(freq, { velocity: 0.75, hold: 1.4, force: true }));
      },
      whenReady: whenWorldReady,
      onOpen: () => {
        startWorld();
        world.bloom(69);
        announceNote(69);
        void acts.beginNarration();
      },
    });
    onProgress = (p) => gate.progress(p);
    // Start loading on the first sign of intent, or shortly after load.
    const INTENT = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
    const go = () => {
      INTENT.forEach((e) => window.removeEventListener(e, go));
      void preload();
    };
    INTENT.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    const later = () => window.setTimeout(go, 3500);
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
  } else {
    // Already entered this session: everything visible, light starts, sound on the first gesture.
    acts.revealAll();
    void whenWorldReady().then(startWorld);
    const GESTURE = ['pointerdown', 'keydown', 'touchend'] as const;
    const unlock = () => {
      GESTURE.forEach((e) => window.removeEventListener(e, unlock, true));
      ensureAudio();
    };
    GESTURE.forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));
  }
}
