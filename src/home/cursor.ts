import { onNote } from './note-bus';

/**
 * Custom cursor: a point of light in the color of the last note, which grows
 * over anything interactive. Mouse / pen only (hidden on touch); follows the
 * pointer exactly with reduced motion, with a soft lag otherwise.
 */
const INTERACTIVE = 'a, button, input, select, textarea, label, [role="tab"], [role="slider"], summary';

export function initCursor(el: HTMLElement, reduced: boolean): void {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!fine.matches) return;
  const root = document.documentElement;
  let x = -100;
  let y = -100;
  let cx = -100;
  let cy = -100;
  let raf = 0;
  let visible = false;

  const frame = () => {
    raf = 0;
    const k = reduced ? 1 : 0.28;
    cx += (x - cx) * k;
    cy += (y - cy) * k;
    el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    if (Math.abs(x - cx) + Math.abs(y - cy) > 0.3) raf = requestAnimationFrame(frame);
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') {
        root.classList.remove('has-cursor');
        visible = false;
        return;
      }
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        cx = x;
        cy = y;
        root.classList.add('has-cursor');
      }
      if (!raf) raf = requestAnimationFrame(frame);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    root.classList.remove('has-cursor');
    visible = false;
  });
  document.addEventListener(
    'pointerover',
    (e) => {
      const hit = (e.target as Element | null)?.closest?.(INTERACTIVE);
      el.style.setProperty('--cursor-scale', hit ? '3.2' : '1');
    },
    { passive: true },
  );
  onNote((hex) => el.style.setProperty('--cursor', hex));
}
