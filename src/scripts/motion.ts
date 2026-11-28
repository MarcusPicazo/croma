/**
 * Motion system: Lenis smooth scroll + GSAP ScrollTrigger reveals.
 *
 * - Loaded lazily (dynamic import at idle) so it never blocks first paint.
 * - Completely skipped with `prefers-reduced-motion: reduce` (content is
 *   always visible by default; GSAP only hides it right before animating).
 * - Other modules register with `onMotionReady(cb)`.
 */
import type { gsap as GSAP } from 'gsap';
import type { ScrollTrigger as ST } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

export interface MotionApi {
  gsap: typeof GSAP;
  ScrollTrigger: typeof ST;
  lenis: Lenis;
}

let api: MotionApi | null = null;
let started = false;
const queue: ((m: MotionApi) => void)[] = [];

export function onMotionReady(cb: (m: MotionApi) => void): void {
  if (api) cb(api);
  else queue.push(cb);
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const headerOffset = () =>
  -(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64);

/** Same-page anchor links → smooth scroll (Lenis) + move focus for keyboard users. */
function wireAnchors(scrollTo: (el: HTMLElement) => void): void {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href*="#"]') as HTMLAnchorElement | null;
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    scrollTo(target);
    history.pushState(null, '', url.hash);
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });
}

function setupReveals(m: MotionApi): void {
  const { gsap } = m;
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 28,
      opacity: 0,
      duration: 1.3,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  // Word-by-word statement: each word lights up (grey → white / its note
  // color) as you scroll. Color, not opacity, so every state keeps ≥ 3:1
  // contrast for large text (WCAG AA).
  gsap.utils.toArray<HTMLElement>('[data-words]').forEach((el) => {
    const words = Array.from(el.querySelectorAll<HTMLElement>('.w'));
    const finals = words.map((w) => getComputedStyle(w).color);
    gsap.fromTo(
      words,
      { color: '#69696f' },
      {
        color: (i: number) => finals[i] ?? '#f5f5f7',
        ease: 'none',
        stagger: 0.1,
        scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 45%', scrub: 0.6 },
      },
    );
  });
}

async function boot(): Promise<void> {
  const [{ gsap }, { ScrollTrigger }, { default: LenisCtor }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
    import('lenis'),
  ]);
  gsap.registerPlugin(ScrollTrigger);

  const lenis = new LenisCtor({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  api = { gsap, ScrollTrigger, lenis };
  wireAnchors((el) => lenis.scrollTo(el, { offset: headerOffset(), duration: 1.4 }));
  setupReveals(api);
  queue.splice(0).forEach((cb) => cb(api!));

  ScrollTrigger.refresh();
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

export function initMotion(): void {
  if (started) return;
  started = true;
  if (reduced()) {
    wireAnchors((el) => el.scrollIntoView({ block: 'start' }));
    return;
  }
  // Boot on the first sign of intent to scroll (or a few seconds after load):
  // nothing is hidden before GSAP runs, so loading it late costs nothing
  // visually and keeps the main thread free while the page loads.
  const INTENT = ['wheel', 'touchstart', 'keydown', 'scroll', 'pointerdown'] as const;
  let timer = 0;
  let booted = false;
  const run = () => {
    if (booted) return;
    booted = true;
    INTENT.forEach((ev) => window.removeEventListener(ev, run));
    window.clearTimeout(timer);
    void boot().catch((err) => console.warn('[Croma] motion disabled', err));
  };
  INTENT.forEach((ev) => window.addEventListener(ev, run, { once: true, passive: true }));
  const later = () => (timer = window.setTimeout(run, 3500));
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
  // Arriving with a hash (e.g. /#waitlist) or mid-page: start right away.
  if (location.hash || window.scrollY > 0) run();
}
