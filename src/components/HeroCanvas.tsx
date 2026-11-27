import { useEffect, useRef } from 'react';
import { mountHero } from './hero/hero-controller';

/**
 * React island for the hero's WebGL canvas. All logic lives in
 * `hero-controller.ts` (framework-agnostic); this only manages its lifecycle.
 */
export default function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.closest<HTMLElement>('[data-hero]');
    if (!canvas || !root) return;
    return mountHero(canvas, root);
  }, []);

  return <canvas ref={ref} className="hero__canvas" aria-hidden="true" />;
}
