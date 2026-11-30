import { pentatonicScale } from '../engine/music';
import { mountLazyEngine, type LazyEngineHandle } from '../lib/lazy-engine';

const SCALE = pentatonicScale(3, 2);

/**
 * /about-project banner: slow, sparse ripples behind the title.
 * It's the only canvas on the page, so it uses its own WebGL context (no
 * shared-context copy), and — like the hero — it starts on the first
 * interaction or once the page has settled, never during load.
 */
export function initCaseBanner(canvas: HTMLCanvasElement): void {
  let next = 0;
  let handle: LazyEngineHandle | null = null;
  const start = () => {
    if (handle) return;
    events.forEach((e) => window.removeEventListener(e, start));
    window.clearTimeout(timer);
    handle = mountLazyEngine(canvas, {
      sharedContext: false,
      tuning: { waveSpeed: 80, dropLife: 4.5, ringSpacing: 18, exposure: 1.2, coreGlow: 0.4, dprCap: 1.25 },
      onFrame: (t) => {
        if (t < next) return;
        next = t + 0.7 + Math.random() * 0.8;
        const i = Math.floor(Math.random() * SCALE.length);
        const { note, octave } = SCALE[i]!;
        handle?.engine?.emit({ x: 0.08 + (0.84 * i) / (SCALE.length - 1), y: 0.15 + Math.random() * 0.45, note, octave, velocity: 0.35 + Math.random() * 0.25 });
      },
    });
  };
  const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
  events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
  let timer = 0;
  const later = () => (timer = window.setTimeout(start, 3500));
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
