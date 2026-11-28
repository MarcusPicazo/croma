import type { NoteName } from '../config/synesthesia-map';
import { SYNESTHESIA_MAP, NOTE_NAMES } from '../config/synesthesia-map';
import { ChromaEngine } from '../engine/ChromaEngine';
import { FlashGuard } from './flash-guard';

export interface StageDrop {
  x: number;
  y: number;
  note: NoteName;
  octave: number;
  velocity: number;
}

export interface StageOptions {
  onLowPower?: () => void;
  onModeChange?: (mode: 'engine' | 'field') => void;
}

/** Tuning for the platform stage: calmer than the hero, softer cores (fewer flashes). */
const STAGE_TUNING = {
  waveSpeed: 175,
  dropLife: 2.8,
  ringThickness: 2.6,
  ringCount: 3,
  ringSpacing: 22,
  exposure: 1.35,
  coreGlow: 0.35,
  interference: 0.4,
  dprCap: 1.75,
};

/**
 * The visual output of /experience. Every input mode calls `emit()`.
 * - Normal: a dedicated ChromaEngine (ripples).
 * - Reduced motion or no WebGL2: a soft color field that cross-fades slowly
 *   (≤ 1 change / 0.9 s, 1.6 s transitions) — color without fast motion.
 * All drops pass through the FlashGuard (≤ 3 flashes per second).
 */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly field: HTMLElement;
  private engine: ChromaEngine | null = null;
  private guard = new FlashGuard();
  private palette: readonly string[] | null = null;
  private lastField = -Infinity;
  private mql: MediaQueryList;
  private opts: StageOptions;
  /** The GL engine is only created once armed (after the notice / first input). */
  private armed = false;

  constructor(canvas: HTMLCanvasElement, field: HTMLElement, opts: StageOptions = {}) {
    this.canvas = canvas;
    this.field = field;
    this.opts = opts;
    this.mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.mql.addEventListener('change', this.applyMotion);
    this.applyMotion();
  }

  get mode(): 'engine' | 'field' {
    return this.engine ? 'engine' : 'field';
  }

  /**
   * Creates the WebGL engine. Deferred until the visitor has acknowledged the
   * notice or interacted: the stage is black until the first sound anyway, and
   * creating a GL context is the most expensive thing this page does.
   */
  arm(): void {
    if (this.armed) return;
    this.armed = true;
    this.applyMotion();
  }

  private readonly applyMotion = (): void => {
    if (this.mql.matches || !ChromaEngine.isSupported()) {
      this.engine?.destroy();
      this.engine = null;
    } else if (!this.armed) {
      return;
    } else if (!this.engine) {
      try {
        this.engine = new ChromaEngine(this.canvas, {
          tuning: STAGE_TUNING,
          onLowPower: this.opts.onLowPower,
          onError: () => {
            this.engine?.destroy();
            this.engine = null;
            this.opts.onModeChange?.('field');
          },
        });
        this.engine.setPalette(this.palette);
        this.engine.start();
      } catch {
        this.engine = null;
      }
    }
    this.opts.onModeChange?.(this.mode);
  };

  /** Seconds, monotonic. */
  now(): number {
    return performance.now() / 1000;
  }

  /** Returns false if the drop was skipped by the flash guard. */
  emit(drop: StageDrop): boolean {
    if (!this.armed) this.arm();
    const v = this.guard.regulate(this.now(), drop.velocity);
    if (v < 0) return false;
    if (this.engine) {
      this.engine.emit({ x: drop.x, y: drop.y, note: drop.note, octave: drop.octave, velocity: v });
    } else {
      const t = this.now();
      if (t - this.lastField < 0.9) return true;
      this.lastField = t;
      this.field.style.setProperty('--field-color', this.colorOf(drop.note));
      this.field.style.setProperty('--field-x', `${Math.round(drop.x * 100)}%`);
      this.field.style.setProperty('--field-y', `${Math.round(drop.y * 100)}%`);
    }
    return true;
  }

  colorOf(note: NoteName): string {
    const i = NOTE_NAMES.indexOf(note);
    return this.palette?.[i] ?? SYNESTHESIA_MAP.notes[note];
  }

  setPalette(hexes: readonly string[] | null): void {
    this.palette = hexes;
    this.engine?.setPalette(hexes);
  }

  /** PNG of the current stage (ripples, or the color field) with a discreet signature. */
  async capture(signature: string): Promise<Blob | null> {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(rect.width * dpr));
    out.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, out.width, out.height);
    const src = this.engine?.snapshot() ?? null;
    if (src) {
      ctx.drawImage(src, 0, 0, out.width, out.height);
    } else {
      const color = getComputedStyle(this.field).getPropertyValue('--field-color').trim() || '#7a5cff';
      const g = ctx.createRadialGradient(out.width / 2, out.height / 2, 0, out.width / 2, out.height / 2, out.width * 0.6);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.globalAlpha = 1;
    }
    await document.fonts?.load(`500 ${Math.round(16 * dpr)}px Geist`).catch(() => undefined);
    ctx.font = `500 ${Math.round(14 * dpr)}px Geist, system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(245,245,247,0.75)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(signature, out.width - 20 * dpr, out.height - 18 * dpr);
    return new Promise((resolve) => out.toBlob((b) => resolve(b), 'image/png'));
  }

  destroy(): void {
    this.mql.removeEventListener('change', this.applyMotion);
    this.engine?.destroy();
    this.engine = null;
  }
}
