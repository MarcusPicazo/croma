import { noteAt, pentatonicScale } from '../engine/music';
import { mountLazyEngine } from '../lib/lazy-engine';

const SCALE = pentatonicScale(3, 2);

/**
 * 404: drops of light fall only on the glyphs of a giant "404", so the number
 * emerges subtly from interfering ripples. The pointer also paints.
 */
export function initNotFound(root: HTMLElement): void {
  // Spanish copy for /es/… URLs (single static 404 page served by Netlify).
  if (location.pathname.startsWith('/es')) {
    try {
      const es = JSON.parse(root.dataset.es ?? '{}') as { title?: string; body?: string; back?: string };
      document.documentElement.lang = 'es';
      const set = (sel: string, v?: string) => {
        const el = root.querySelector<HTMLElement>(sel);
        if (el && v) el.textContent = v;
      };
      set('[data-nf-title]', es.title);
      set('[data-nf-body]', es.body);
      set('[data-nf-back]', es.back);
      root.querySelector<HTMLAnchorElement>('[data-nf-back]')?.setAttribute('href', '/es/');
      document.querySelectorAll<HTMLAnchorElement>('a[hreflang]').forEach((a) => {
        if (a.hreflang === 'es') a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    } catch {
      /* keep English */
    }
  }

  const canvas = root.querySelector<HTMLCanvasElement>('[data-nf-canvas]');
  if (!canvas) return;

  // Sample points inside the "404" glyphs (normalized 0..1).
  let points = new Float32Array(0);
  const sample = () => {
    const r = canvas.getBoundingClientRect();
    const W = 320;
    const H = Math.max(1, Math.round((W * r.height) / Math.max(1, r.width)));
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const c = off.getContext('2d', { willReadFrequently: true });
    if (!c) return;
    const size = Math.min(W * 0.42, H * 0.55);
    c.font = `600 ${size}px Geist, system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.fillText('404', W / 2, H / 2);
    const data = c.getImageData(0, 0, W, H).data;
    const out: number[] = [];
    for (let y = 0; y < H; y += 3) {
      for (let x = 0; x < W; x += 3) {
        if (data[(y * W + x) * 4 + 3]! > 128) out.push(x / W, y / H);
      }
    }
    points = new Float32Array(out);
  };

  let nextAt = 0;
  let lastX = -1;
  let lastY = -1;

  const handle = mountLazyEngine(
    canvas,
    {
      tuning: {
        waveSpeed: 70,
        ringSpacing: 12,
        ringThickness: 1.8,
        ringCount: 2,
        dropLife: 2.6,
        exposure: 1.25,
        coreGlow: 0.9,
        dprCap: 1.5,
      },
      onReady: () => (root.dataset.live = 'true'),
      onFrame: (t) => {
        const n = points.length / 2;
        if (n === 0 || t < nextAt) return;
        nextAt = t + 0.07 + Math.random() * 0.06;
        const i = Math.floor(Math.random() * n);
        const x = points[i * 2]!;
        const y = points[i * 2 + 1]!;
        const { note, octave } = noteAt(SCALE, x);
        handle.engine?.emit({ x, y, note, octave, velocity: 0.3 + Math.random() * 0.25 });
      },
    },
    {
      onCreate: () => {
        void document.fonts.ready.then(sample);
        new ResizeObserver(sample).observe(canvas);
      },
      onFallback: () => (root.dataset.fallback = 'true'),
    },
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      const engine = handle.engine;
      if (!engine) return;
      if (lastX >= 0 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 36) return;
      lastX = e.clientX;
      lastY = e.clientY;
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const { note, octave } = noteAt(SCALE, x);
      engine.emit({ x, y: (e.clientY - r.top) / r.height, note, octave, velocity: 0.6 });
    },
    { passive: true },
  );
}
