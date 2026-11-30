/**
 * The entrance: black, one line ("Put on headphones."), Enter / Enter without
 * sound, and a thin line of color that fills while light and sound load
 * behind it. Choosing is the user gesture that unlocks the AudioContext.
 * Remembered for the session (sessionStorage, guarded).
 */
export type GateChoice = 'sound' | 'silent';
const KEY = 'croma:entered';

export function rememberedChoice(): GateChoice | null {
  try {
    const v = sessionStorage.getItem(KEY);
    return v === 'sound' || v === 'silent' ? v : null;
  } catch {
    return null;
  }
}

function remember(choice: GateChoice): void {
  try {
    sessionStorage.setItem(KEY, choice);
  } catch {
    /* private mode: the gate simply shows again next time */
  }
}

export interface GateOptions {
  /** Synchronous work inside the click (audio unlock). */
  onChoose: (choice: GateChoice) => void;
  /** Resolves when the world can show the first color. */
  whenReady: () => Promise<void>;
  /** Called when the page starts appearing (the first color is born). */
  onOpen: () => void;
  reduced: boolean;
}

export class Gate {
  private readonly root: HTMLElement;
  private readonly fill: HTMLElement | null;
  private readonly bar: HTMLElement | null;
  private readonly inert: HTMLElement[];
  private chosen = false;

  constructor(root: HTMLElement, private readonly opts: GateOptions) {
    this.root = root;
    this.fill = root.querySelector('[data-gate-fill]');
    this.bar = root.querySelector('[data-gate-progress]');
    this.inert = Array.from(document.querySelectorAll<HTMLElement>('[data-page], .skip-link'));
    this.inert.forEach((el) => (el.inert = true));
    const enter = root.querySelector<HTMLButtonElement>('[data-gate-enter]');
    const silent = root.querySelector<HTMLButtonElement>('[data-gate-silent]');
    enter?.addEventListener('click', () => this.choose('sound'));
    silent?.addEventListener('click', () => this.choose('silent'));
  }

  progress(p: number): void {
    const v = Math.max(0, Math.min(1, p));
    this.fill?.style.setProperty('--p', v.toFixed(3));
    this.bar?.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    if (v >= 1 && this.bar) this.bar.setAttribute('aria-valuetext', this.bar.dataset.readyText ?? '');
  }

  private choose(choice: GateChoice): void {
    if (this.chosen) return;
    this.chosen = true;
    remember(choice);
    this.opts.onChoose(choice);
    void this.opts.whenReady().then(() => this.open());
  }

  private open(): void {
    const html = document.documentElement;
    html.dataset.gate = 'opening';
    this.inert.forEach((el) => (el.inert = false));
    this.opts.onOpen();
    const duration = this.opts.reduced ? 500 : 1700;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      this.root.style.setProperty('--open', `${(eased * 120).toFixed(2)}%`);
      if (k < 1) requestAnimationFrame(step);
      else {
        html.dataset.gate = 'done';
        document.getElementById('main')?.focus({ preventScroll: true });
      }
    };
    requestAnimationFrame(step);
  }
}
