import { HERO_TUNING, type HeroTuning } from '../../config/hero-tuning';
import { ChromaEngine } from '../../engine/ChromaEngine';
import { noteAt, noteFrequency, pentatonicScale } from '../../engine/music';
import { getSynth, isSoundOn } from '../../lib/sound-store';

/** 2 octaves of C major pentatonic, C3 (left) → C5 (right). */
const SCALE = pentatonicScale(3, 2);

type HeroState = 'loading' | 'live' | 'fallback';

/**
 * Wires pointer input, the idle "breathing" and sound to a ChromaEngine.
 * Returns a cleanup function.
 *
 * `root` is the hero section: it receives `data-state` (loading | live | fallback)
 * and `data-interacted` (fades the hint) for CSS.
 */
export function mountHero(canvas: HTMLCanvasElement, root: HTMLElement): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tuning: HeroTuning = { ...HERO_TUNING };
  const setState = (s: HeroState) => (root.dataset.state = s);

  let engine: ChromaEngine | null = null;

  // ── Brush state (CSS px, relative to the canvas) ──
  let rect = canvas.getBoundingClientRect();
  let pointerX = 0;
  let pointerY = 0;
  let brushX = 0;
  let brushY = 0;
  let prevBrushX = 0;
  let prevBrushY = 0;
  let pointerActive = false;
  let travelled = 0;
  let speed = 0;
  let lastEmitAt = -Infinity;
  let lastInteraction = 0;
  let nextIdleAt = 0;
  let interacted = false;

  const clock = () => (engine ? engine.now() : performance.now() / 1000);

  function emit(x: number, y: number, velocity: number, quiet = false): void {
    const { note, octave } = noteAt(SCALE, x);
    engine?.emit({ x, y, note, octave, velocity, brightness: 1.15 - 0.3 * y });
    if (isSoundOn()) {
      getSynth()?.play(noteFrequency(note, octave), {
        velocity: quiet ? velocity * 0.55 : 0.25 + 0.75 * velocity,
        hold: quiet ? 0.2 : 0.3,
      });
    }
  }

  function markInteraction(): void {
    boot();
    lastInteraction = clock();
    if (!interacted) {
      interacted = true;
      root.dataset.interacted = 'true';
    }
  }

  function toLocal(e: PointerEvent): boolean {
    pointerX = e.clientX - rect.left;
    pointerY = e.clientY - rect.top;
    return pointerX >= 0 && pointerY >= 0 && pointerX <= rect.width && pointerY <= rect.height;
  }

  function snapBrush(): void {
    brushX = prevBrushX = pointerX;
    brushY = prevBrushY = pointerY;
    travelled = 0;
    speed = 0;
  }

  // ── Pointer handlers ──
  const onPointerMove = (e: PointerEvent) => {
    const inside = toLocal(e);
    if (!inside) {
      if (e.pointerType === 'mouse') pointerActive = false;
      return;
    }
    if (e.pointerType === 'touch' && e.buttons === 0 && !pointerActive) return;
    if (!pointerActive) {
      pointerActive = true;
      snapBrush();
    }
    markInteraction();
    if (!engine) stepBrush(1 / 60, true); // fallback (no visuals): sound only, no smoothing
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!toLocal(e)) return;
    pointerActive = true;
    snapBrush();
    markInteraction();
    const t = clock();
    if (t - lastEmitAt > 0.06) {
      lastEmitAt = t;
      emit(pointerX / rect.width, pointerY / rect.height, 0.75);
    }
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') pointerActive = false;
  };

  const onLeave = () => {
    pointerActive = false;
  };

  const updateRect = () => {
    rect = canvas.getBoundingClientRect();
  };

  // ── Per-frame logic (runs inside the engine's rAF; allocation-free) ──
  function stepBrush(dt: number, immediate = false): void {
    if (!pointerActive || dt <= 0) return;
    const k = immediate ? 1 : 1 - Math.pow(1 - tuning.cursorLerp, dt * 60);
    brushX += (pointerX - brushX) * k;
    brushY += (pointerY - brushY) * k;

    const dx = brushX - prevBrushX;
    const dy = brushY - prevBrushY;
    const d = Math.hypot(dx, dy);
    prevBrushX = brushX;
    prevBrushY = brushY;

    speed += (d / dt - speed) * 0.25;
    travelled += d;

    const t = clock();
    if (travelled >= tuning.dropSpacing && t - lastEmitAt >= 1 / tuning.maxDropsPerSecond) {
      travelled = Math.min(travelled - tuning.dropSpacing, tuning.dropSpacing);
      lastEmitAt = t;
      const velocity = Math.max(0.15, 1 - Math.exp(-speed / 900));
      emit(brushX / rect.width, brushY / rect.height, velocity);
    }
  }

  function breathe(t: number): void {
    if (t - lastInteraction < tuning.idleDelay || t < nextIdleAt) return;
    nextIdleAt = t + tuning.idleInterval * (0.6 + Math.random() * 0.8);
    // Gaussian-ish scatter near the centre.
    const gx = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const gy = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const x = Math.min(0.95, Math.max(0.05, 0.5 + gx * 0.28));
    const y = Math.min(0.9, Math.max(0.1, 0.5 + gy * 0.22));
    emit(x, y, tuning.idleIntensity * (0.7 + Math.random() * 0.3), true);
  }

  const onFrame = (t: number, dt: number) => {
    stepBrush(dt);
    breathe(t);
  };

  // ── Engine lifecycle ──
  function startEngine(): void {
    if (engine) {
      engine.start();
      setState('live');
      return;
    }
    if (!ChromaEngine.isSupported()) {
      setState('fallback');
      return;
    }
    try {
      engine = new ChromaEngine(canvas, {
        tuning,
        onFrame,
        onReady: () => setState('live'),
        onError: (err) => {
          console.warn('[Croma] GPU program failed, showing static poster.', err);
          setState('fallback');
        },
      });
      // Without a prior interaction, start "breathing" almost immediately
      // (the boot itself already waited out the idle delay).
      lastInteraction = interacted ? engine.now() : engine.now() - tuning.idleDelay + 0.4;
      engine.start();
      if (import.meta.env.DEV) {
        (window as unknown as { __croma: unknown }).__croma = {
          engine,
          setTuning: (p: Partial<HeroTuning>) => {
            Object.assign(tuning, p);
            engine?.setTuning(p);
          },
        };
      }
    } catch (err) {
      console.warn('[Croma] WebGL2 unavailable, showing static poster.', err);
      engine?.destroy();
      engine = null;
      setState('fallback');
    }
  }

  function applyMotionPreference(): void {
    if (reducedMotion.matches) {
      engine?.stop();
      setState('fallback');
    } else {
      startEngine();
    }
  }

  setState('loading');
  // Create the GL context off the critical path (keeps hydration snappy).
  // The canvas is pure black until the first drop, so the GL context can be
  // created off the critical path: on the first interaction, or shortly after
  // load (well before the idle "breathing" starts).
  let destroyed = false;
  let booted = false;
  let bootTimer = 0;
  const boot = () => {
    if (booted || destroyed) return;
    booted = true;
    window.clearTimeout(bootTimer);
    applyMotionPreference();
  };
  const scheduleBoot = () => {
    bootTimer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(boot, { timeout: 1000 });
      else boot();
    }, tuning.idleDelay * 1000 - 500);
  };
  if (document.readyState === 'complete') scheduleBoot();
  else window.addEventListener('load', scheduleBoot, { once: true });

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerEnd, { passive: true });
  window.addEventListener('pointercancel', onPointerEnd, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  window.addEventListener('resize', updateRect, { passive: true });
  window.addEventListener('scroll', updateRect, { passive: true });
  reducedMotion.addEventListener('change', applyMotionPreference);
  const ro = new ResizeObserver(updateRect);
  ro.observe(canvas);

  return () => {
    destroyed = true;
    window.clearTimeout(bootTimer);
    window.removeEventListener('load', scheduleBoot);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerEnd);
    window.removeEventListener('pointercancel', onPointerEnd);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', updateRect);
    window.removeEventListener('scroll', updateRect);
    reducedMotion.removeEventListener('change', applyMotionPreference);
    ro.disconnect();
    engine?.destroy();
    engine = null;
  };
}
