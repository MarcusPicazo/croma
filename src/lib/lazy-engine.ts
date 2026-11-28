import { ChromaEngine, type ChromaEngineOptions } from '../engine/ChromaEngine';

export interface LazyEngineHandle {
  readonly engine: ChromaEngine | null;
  destroy(): void;
}

export const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Creates a ChromaEngine only when the canvas approaches the viewport
 * (a WebGL context is expensive; most sections are below the fold).
 * The engine then pauses itself whenever it leaves the viewport, and renders
 * through the page's single shared WebGL2 context unless told otherwise.
 * With reduced motion or without WebGL2 it never starts and `onFallback` runs.
 */
export function mountLazyEngine(
  canvas: HTMLCanvasElement,
  options: ChromaEngineOptions,
  hooks: { onCreate?: (engine: ChromaEngine) => void; onFallback?: () => void } = {},
): LazyEngineHandle {
  let engine: ChromaEngine | null = null;
  let io: IntersectionObserver | null = null;

  const fallback = () => hooks.onFallback?.();

  if (prefersReducedMotion() || !ChromaEngine.isSupported()) {
    fallback();
  } else {
    io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || engine) return;
        io?.disconnect();
        io = null;
        try {
          engine = new ChromaEngine(canvas, {
            sharedContext: true, // one WebGL context for all section instances
            ...options,
            onError: (err) => {
              console.warn('[Croma] engine error', err);
              fallback();
            },
          });
          engine.start();
          hooks.onCreate?.(engine);
        } catch (err) {
          console.warn('[Croma] WebGL2 unavailable', err);
          fallback();
        }
      },
      { rootMargin: '200px 0px' },
    );
    io.observe(canvas);
  }

  return {
    get engine() {
      return engine;
    },
    destroy() {
      io?.disconnect();
      engine?.destroy();
      engine = null;
    },
  };
}
