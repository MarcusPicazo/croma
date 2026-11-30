import { lastNote } from '../home/note-bus';

/**
 * The color "flows" into the next page.
 *
 * - Browsers with cross-document View Transitions (Chrome 126+, Safari 18.2+):
 *   CSS does the work (global.css → @view-transition); we only remember the
 *   color and the click position so the next page grows from that point.
 *   The next page reads them before its first paint (inline script in Base).
 * - Others: a short wash of that color, then navigate; the next page fades it
 *   out in pure CSS (html[data-flow-in='wash'], set before first paint).
 * - Reduced motion: plain navigation.
 */
const KEY = 'croma:flow';

export function initPageFlow(): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const crossDoc = 'CSSViewTransitionRule' in window;

  const root = document.documentElement;

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    const flow = {
      color: lastNote().hex,
      x: `${((e.clientX / window.innerWidth) * 100).toFixed(1)}%`,
      y: `${((e.clientY / window.innerHeight) * 100).toFixed(1)}%`,
      t: Date.now(),
      wash: !crossDoc && !reduced,
    };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(flow));
    } catch {
      return;
    }
    if (!flow.wash) return;
    e.preventDefault();
    root.style.setProperty('--flow-color', flow.color);
    root.style.setProperty('--flow-x', flow.x);
    root.style.setProperty('--flow-y', flow.y);
    const wash = document.createElement('div');
    wash.className = 'flow-wash';
    wash.setAttribute('aria-hidden', 'true');
    document.body.append(wash);
    requestAnimationFrame(() => wash.classList.add('is-on'));
    setTimeout(() => location.assign(url.href), 300);
  });
}
