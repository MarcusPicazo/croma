/**
 * Note readout ("A4 · 440 Hz" + color dot) updated straight in the DOM — the
 * analysis loops run every frame and must not re-render React. Screen readers
 * get a polite announcement at most every 1.5 s.
 */
export class Readout {
  private label = '';
  private lastAnnounce = 0;
  private hidden = true;

  constructor(
    private root: HTMLElement,
    private noteEl: HTMLElement,
    private freqEl: HTMLElement,
    private live: HTMLElement,
    private srTemplate: string,
    private noteNames: readonly string[],
  ) {}

  show(pitchClass: number, octave: number, frequency: number, color: string): void {
    const name = `${this.noteNames[pitchClass] ?? ''}${octave}`;
    const label = `${name}|${Math.round(frequency)}`;
    if (label !== this.label) {
      this.label = label;
      this.noteEl.textContent = name;
      this.freqEl.textContent = `${Math.round(frequency)} Hz`;
      this.root.style.setProperty('--note', color);
    }
    if (this.hidden) {
      this.hidden = false;
      this.root.dataset.visible = 'true';
    }
    const now = performance.now();
    if (now - this.lastAnnounce > 1500 && this.live.textContent !== this.srTemplate.replace('{note}', name)) {
      this.lastAnnounce = now;
      this.live.textContent = this.srTemplate.replace('{note}', name);
    }
  }

  hide(): void {
    if (this.hidden) return;
    this.hidden = true;
    this.root.dataset.visible = 'false';
    this.label = '';
  }
}
