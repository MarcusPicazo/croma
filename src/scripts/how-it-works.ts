import { hexToRgb } from '../engine/color';
import { prefersReducedMotion } from '../lib/lazy-engine';
import { onMotionReady } from './motion';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * "Sound → Frequency → Color": a noisy waveform resolves into a pure sine
 * (A4), which then takes its color from the synesthesia map and blooms.
 * Driven by scroll progress (pinned with ScrollTrigger) plus a slow drift
 * while on screen. Canvas 2D: crisp, cheap, no extra WebGL context.
 */
export function initHowItWorks(section: HTMLElement): void {
  const canvas = section.querySelector<HTMLCanvasElement>('[data-how-canvas]');
  const pinEl = section.querySelector<HTMLElement>('[data-how-pin]');
  const steps = Array.from(section.querySelectorAll<HTMLElement>('[data-step]'));
  const ctx = canvas?.getContext('2d');
  if (!canvas || !pinEl || !ctx) return;

  const [cr, cg, cb] = hexToRgb(canvas.dataset.color ?? '#7a5cff').map((v) => Math.round(v * 255)) as [
    number,
    number,
    number,
  ];
  const reduced = prefersReducedMotion();

  let progress = reduced ? 1 : 0;
  let phase = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let visible = false;
  let raf = 0;
  let last = 0;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  };

  function setActive(i: number) {
    if (section.dataset.active === String(i)) return;
    section.dataset.active = String(i);
    steps.forEach((s, k) => (k === i ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current')));
  }

  function draw() {
    const p = progress;
    const noise = 1 - smooth(0.18, 0.48, p);
    const tint = smooth(0.55, 0.8, p);
    const bloom = smooth(0.72, 1, p);

    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.46;

    // Color bloom behind the wave (step 3).
    if (bloom > 0.001) {
      const R = Math.min(w, h) * (0.18 + 0.32 * bloom);
      const g = ctx!.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.5 * bloom})`);
      g.addColorStop(0.45, `rgba(${cr},${cg},${cb},${0.18 * bloom})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx!.fillStyle = g;
      ctx!.fillRect(0, 0, w, h);
    }

    // Wave.
    const amp = h * 0.16;
    const k = (Math.PI * 2 * 3.2) / w; // ~3 cycles across
    const sr = Math.round(245 + (cr - 245) * tint);
    const sg = Math.round(245 + (cg - 245) * tint);
    const sb = Math.round(247 + (cb - 247) * tint);
    ctx!.lineWidth = 1.6 + tint * 1.2;
    ctx!.lineJoin = 'round';
    ctx!.lineCap = 'round';
    ctx!.strokeStyle = `rgb(${sr},${sg},${sb})`;
    ctx!.shadowColor = `rgba(${cr},${cg},${cb},${0.9 * tint})`;
    ctx!.shadowBlur = 22 * tint;
    ctx!.beginPath();
    const step = 2;
    for (let x = 0; x <= w; x += step) {
      const env = Math.sin((Math.PI * x) / w); // taper at the edges
      const pure = Math.sin(k * x - phase);
      const rough =
        0.55 * Math.sin(k * 2.31 * x + 1.3 - phase * 1.7) +
        0.32 * Math.sin(k * 5.07 * x + 2.1 + phase * 2.3) +
        0.2 * Math.sin(k * 9.71 * x + 0.4 - phase * 3.1) +
        0.12 * Math.sin(k * 17.3 * x + 4.2);
      const y = cy + amp * env * ((1 - noise) * pure + noise * (0.55 * pure + rough));
      if (x === 0) ctx!.moveTo(x, y);
      else ctx!.lineTo(x, y);
    }
    ctx!.stroke();
    ctx!.shadowBlur = 0;

    // Baseline hairline.
    ctx!.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx!.lineWidth = 1;
    ctx!.beginPath();
    ctx!.moveTo(0, cy);
    ctx!.lineTo(w, cy);
    ctx!.stroke();
  }

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    phase += dt * (1.2 + progress * 0.8);
    draw();
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible && !reduced) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });
  io.observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (visible && !reduced) raf = requestAnimationFrame(loop);
  });

  if (reduced) {
    delete section.dataset.active;
    return;
  }

  setActive(0);
  onMotionReady(({ ScrollTrigger }) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${window.innerHeight * 2}`,
      pin: pinEl,
      scrub: true,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progress = self.progress;
        setActive(Math.min(2, Math.floor(progress * 3)));
        if (!visible) draw();
      },
    });
  });
}
