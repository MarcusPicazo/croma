import { pentatonicScale } from '../engine/music';
import { mountLazyEngine } from '../lib/lazy-engine';

/** Low register: big, slow, deep rings (octaves 2–3). */
const SCALE = pentatonicScale(2, 2);

/**
 * Spaces poster: an ambient field of slow, deep waves on black. Renders through
 * the shared WebGL context and pauses off-screen. The pointer adds a ripple.
 */
export function initSpaces(root: HTMLElement): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-spaces-canvas]');
  if (!canvas) return;

  let nextAt = 0;
  let lastX = -1;
  let lastY = -1;

  const handle = mountLazyEngine(canvas, {
    tuning: {
      waveSpeed: 52,
      ringSpacing: 24,
      ringThickness: 2.4,
      ringCount: 3,
      dropLife: 5.5,
      exposure: 1.3,
      coreGlow: 0.45,
      interference: 0.5,
      dispersion: 2.4,
      dprCap: 1.5,
    },
    onFrame: (t) => {
      if (t < nextAt) return;
      nextAt = t + 0.9 + Math.random() * 0.9;
      const i = Math.floor(Math.random() * SCALE.length);
      const { note, octave } = SCALE[i]!;
      handle.engine?.emit({
        x: 0.1 + Math.random() * 0.8,
        y: 0.12 + Math.random() * 0.5, // upper area, away from the copy
        note,
        octave,
        velocity: 0.35 + Math.random() * 0.3,
      });
    },
  });

  root.addEventListener(
    'pointermove',
    (e) => {
      const engine = handle.engine;
      if (!engine) return;
      if (lastX >= 0 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 70) return;
      lastX = e.clientX;
      lastY = e.clientY;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const { note, octave } = SCALE[Math.min(SCALE.length - 1, Math.floor(x * SCALE.length))]!;
      engine.emit({ x, y: (e.clientY - r.top) / r.height, note, octave, velocity: 0.5 });
    },
    { passive: true },
  );
}
