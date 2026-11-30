import { HERO_TUNING, type HeroTuning } from '../config/hero-tuning';
import type { NoteName, Timbre } from '../config/synesthesia-map';
import { buildPalette, writeNoteColor } from './color';
import { GLCore, acquireSharedCore, releaseSharedCore } from './gl-core';
import { MAX_DROPS } from './shaders';

export { ChromaEngineUnsupportedError } from './gl-core';

/** A single "drop" of sound-as-light. */
export interface ChromaDrop {
  /** Horizontal position, 0 (left) → 1 (right), relative to the canvas. */
  x: number;
  /** Vertical position, 0 (top) → 1 (bottom), relative to the canvas. */
  y: number;
  /** Pitch class as a name ('C#') or number (0–11). */
  note: NoteName | number;
  /** Octave in scientific pitch notation (C4 = middle C). */
  octave: number;
  /** Loudness / energy, 0–1. Drives amplitude. */
  velocity: number;
  /** Optional brightness multiplier (default 1). */
  brightness?: number;
  /** Optional timbre family, see synesthesia-map. */
  timbre?: Timbre;
}

export interface ChromaEngineOptions {
  /** Initial tuning, merged over HERO_TUNING. */
  tuning?: Partial<HeroTuning>;
  /** Observe the canvas size and resize automatically (default true). */
  autoResize?: boolean;
  /** Pause when the tab is hidden or the canvas is off-screen (default true). */
  autoPause?: boolean;
  /** Lower internal resolution if frames are consistently slow (default true). */
  adaptiveQuality?: boolean;
  /** Called once per animation frame before rendering. Must not allocate. */
  onFrame?: (time: number, dt: number) => void;
  /** Called after the first frame is presented. */
  onReady?: () => void;
  /** Called if the GPU program fails to compile/link (the engine stops itself). */
  onError?: (error: Error) => void;
  /**
   * Render through the page's single shared offscreen WebGL2 context and copy
   * into this canvas (2D). Use for small section instances; keep the
   * full-screen hero dedicated. Default false.
   */
  sharedContext?: boolean;
  /**
   * Called once if sustained frame rate drops below 45 fps: the engine then
   * enters low-power mode (lower resolution, one ring fewer).
   */
  onLowPower?: () => void;
}

const NEVER = -1e9;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
/** Rebase the clock after this many seconds (when idle) to keep float32 precision. */
const REBASE_AFTER = 1800;

/**
 * ChromaEngine — a reusable WebGL2 renderer of sound as light.
 *
 * Independent of any UI or input: anything (a cursor, an audio analyser, MIDI)
 * can call `emit()`. Holds a ring buffer of 64 drops; the render loop performs
 * zero allocations.
 */
export class ChromaEngine {
  /**
   * Cheap capability check (does not create a context). The constructor still
   * throws ChromaEngineUnsupportedError if a context can't be obtained.
   */
  static isSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.WebGL2RenderingContext !== 'undefined';
  }

  readonly canvas: HTMLCanvasElement;
  private readonly core: GLCore;
  /** 2D context of the visible canvas (shared mode only). */
  private readonly ctx2d: CanvasRenderingContext2D | null = null;
  private readonly shared: boolean;

  private tuning: HeroTuning;
  private readonly opts: Required<Pick<ChromaEngineOptions, 'autoResize' | 'autoPause' | 'adaptiveQuality'>> &
    Pick<ChromaEngineOptions, 'onFrame' | 'onReady' | 'onError' | 'onLowPower'>;

  // Ring buffer (normalized positions) and per-frame upload buffers (CSS px).
  private readonly ringPos = new Float32Array(MAX_DROPS * 4); // x, y, t0, scale
  private readonly ringCol = new Float32Array(MAX_DROPS * 4); // r, g, b, amp
  private readonly upPos = new Float32Array(MAX_DROPS * 4);
  private readonly upCol = new Float32Array(MAX_DROPS * 4);
  private readonly upPar = new Float32Array(MAX_DROPS * 4);
  private head = 0;
  private live = 0;
  /** Custom palette (null ⇒ Marcus's map). */
  private palette: Float32Array | undefined;
  private lowPower = false;

  // Clock & loop state.
  private epoch = performance.now();
  private lastT = 0;
  private frameIndex = 0;
  private raf = 0;
  private wanted = false;
  private running = false;
  private blankPresented = false;
  private readyFired = false;
  private failed = false;
  private docHidden = typeof document !== 'undefined' && document.hidden;
  private onScreen = true;

  // Sizing & adaptive quality.
  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private quality = 1;
  private frameEma = 1 / 60;
  private slowFrames = 0;
  private drawnFrames = 0;

  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  constructor(canvas: HTMLCanvasElement, options: ChromaEngineOptions = {}) {
    this.canvas = canvas;
    this.tuning = { ...HERO_TUNING, ...options.tuning };
    this.opts = {
      autoResize: options.autoResize ?? true,
      autoPause: options.autoPause ?? true,
      adaptiveQuality: options.adaptiveQuality ?? true,
      onFrame: options.onFrame,
      onReady: options.onReady,
      onError: options.onError,
      onLowPower: options.onLowPower,
    };

    this.shared = options.sharedContext ?? false;
    if (this.shared) {
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
      if (!ctx) throw new Error('ChromaEngine: 2D context unavailable');
      this.ctx2d = ctx;
      this.core = acquireSharedCore();
    } else {
      this.core = new GLCore(canvas);
    }

    for (let i = 0; i < MAX_DROPS; i++) this.ringPos[i * 4 + 2] = NEVER;

    if (this.opts.autoResize && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    }
    if (this.opts.autoPause) {
      document.addEventListener('visibilitychange', this.handleVisibility);
      if (typeof IntersectionObserver !== 'undefined') {
        this.intersectionObserver = new IntersectionObserver(this.handleIntersection, { threshold: 0 });
        this.intersectionObserver.observe(canvas);
      }
    }
    this.resize();
  }

  // ───────────────────────────── Public API ─────────────────────────────

  /** Emits a drop. Coordinates are normalized to the canvas (0..1, top-left origin). */
  emit(drop: ChromaDrop): void {
    const i = this.head;
    this.head = (this.head + 1) % MAX_DROPS;
    const o = i * 4;
    const scale = writeNoteColor(
      this.ringCol,
      o,
      drop.note,
      drop.octave,
      drop.timbre,
      drop.brightness ?? 1,
      this.palette,
    );
    const v = drop.velocity < 0 ? 0 : drop.velocity > 1 ? 1 : drop.velocity;
    this.ringCol[o + 3] = 0.3 + 0.7 * v;
    this.ringPos[o] = drop.x;
    this.ringPos[o + 1] = drop.y;
    this.ringPos[o + 2] = this.now();
    this.ringPos[o + 3] = scale;
  }

  start(): void {
    this.wanted = true;
    this.updateRunning();
  }

  stop(): void {
    this.wanted = false;
    this.updateRunning();
  }

  /** Re-reads the canvas CSS size and device pixel ratio. */
  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, rect.width);
    this.cssH = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.tuning.dprCap);
    const scale = this.dpr * this.quality;
    const w = Math.max(1, Math.round(this.cssW * scale));
    const h = Math.max(1, Math.round(this.cssH * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.blankPresented = false;
  }

  setTuning(partial: Partial<HeroTuning>): void {
    const dprChanged = partial.dprCap !== undefined && partial.dprCap !== this.tuning.dprCap;
    this.tuning = { ...this.tuning, ...partial }; // new identity ⇒ GLCore re-uploads uniforms
    this.blankPresented = false;
    if (dprChanged) this.resize();
  }

  /** Use a custom 12-color map (C → B, hex) for new drops; `null` restores Marcus's map. */
  setPalette(hexes: readonly string[] | null): void {
    this.palette = hexes ? buildPalette(hexes) : undefined;
  }

  /** True once the engine has switched to low-power mode. */
  get isLowPower(): boolean {
    return this.lowPower;
  }

  /**
   * Renders the current state now and returns an independent 2D canvas copy
   * (for "Capture"). Pixels are read back explicitly with readPixels: the
   * WebGL buffer is neither preserved nor reliably readable later (low-latency
   * canvases), so drawImage on the live canvas is not dependable.
   */
  snapshot(): HTMLCanvasElement | null {
    if (!this.core.poll()) return null;
    const t = this.now();
    this.draw(t, this.compact(t));
    this.blankPresented = false;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const px = this.core.readPixels(w, h);
    // GL rows are bottom-up; flip into a top-down ImageData.
    const img = new ImageData(w, h);
    const row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    out.getContext('2d')?.putImageData(img, 0, 0);
    return out;
  }

  getTuning(): Readonly<HeroTuning> {
    return this.tuning;
  }

  /** Number of drops currently alive. */
  get liveDrops(): number {
    return this.live;
  }

  /** Engine clock in seconds. */
  now(): number {
    return (performance.now() - this.epoch) / 1000;
  }

  destroy(): void {
    this.stop();
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.shared) releaseSharedCore(this.core);
    else this.core.destroy();
  }

  // ───────────────────────────── Internals ─────────────────────────────

  private fail(error: Error): void {
    if (this.failed) return;
    this.failed = true;
    this.stop();
    if (this.opts.onError) this.opts.onError(error);
    else console.error(error);
  }

  private updateRunning(): void {
    const should = this.wanted && !this.docHidden && this.onScreen && !this.failed;
    if (should === this.running) return;
    this.running = should;
    if (should) {
      this.lastT = this.now();
      this.frameEma = 1 / 60;
      this.slowFrames = 0;
      this.blankPresented = false;
      this.raf = requestAnimationFrame(this.frame);
    } else {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private readonly frame = (): void => {
    this.raf = requestAnimationFrame(this.frame);

    const t = this.now();
    const dt = Math.min(0.1, Math.max(0, t - this.lastT));
    this.lastT = t;

    // Moving the window between monitors changes DPR without a resize event.
    if (Math.min(window.devicePixelRatio || 1, this.tuning.dprCap) !== this.dpr) this.resize();

    this.opts.onFrame?.(t, dt);
    if (!this.core.poll()) {
      if (this.core.error) this.fail(this.core.error);
      return;
    }

    const n = this.compact(t);

    if (n === 0) {
      if (t > REBASE_AFTER) this.rebaseClock();
      // Nothing alive: present one black frame, then idle the GPU.
      if (this.blankPresented) return;
    }

    this.draw(t, n);
    this.blankPresented = n === 0;

    if (!this.readyFired) {
      this.readyFired = true;
      this.opts.onReady?.();
    }
    if (n > 0 && this.opts.adaptiveQuality) this.trackPerformance(dt);
  };

  /** Compacts live drops into the upload buffers (CSS px, y-up). Returns the count. */
  private compact(t: number): number {
    const tu = this.tuning;
    const life = tu.dropLife;
    const W = this.cssW;
    const H = this.cssH;
    let n = 0;
    for (let i = 0; i < MAX_DROPS; i++) {
      const o = i * 4;
      const age = t - this.ringPos[o + 2]!;
      if (age < 0 || age >= life) continue;
      // Everything that depends only on the drop's age is computed here, once
      // per drop per frame, instead of once per pixel in the shader.
      const a = age / life;
      const sc = this.ringPos[o + 3]!;
      const env = this.ringCol[o + 3]! * smoothstep(0, 0.045, age) * Math.exp(-2.8 * a) * (1 - smoothstep(0.72, 1, a));
      if (env < 0.0003) continue; // imperceptible tail: don't pay for it on the GPU
      const u = n * 4;
      this.upPos[u] = this.ringPos[o]! * W;
      this.upPos[u + 1] = (1 - this.ringPos[o + 1]!) * H;
      this.upPos[u + 2] = tu.waveSpeed * sc * age * (1 - 0.25 * a); // radius: gentle deceleration
      this.upPos[u + 3] = tu.ringThickness * sc * (0.45 + 0.55 * Math.exp(-1.8 * a)); // width decays
      this.upCol[u] = this.ringCol[o]!;
      this.upCol[u + 1] = this.ringCol[o + 1]!;
      this.upCol[u + 2] = this.ringCol[o + 2]!;
      this.upCol[u + 3] = env;
      this.upPar[u] = a;
      this.upPar[u + 1] = sc;
      this.upPar[u + 2] = tu.coreGlow * Math.exp(-5 * a);
      this.upPar[u + 3] = tu.dispersion * (0.35 + 1.1 * a); // dispersion grows as it travels
      n++;
    }
    this.live = n;
    return n;
  }

  private draw(t: number, n: number): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const core = this.core;
    if (this.shared) core.ensureSize(w, h);
    core.draw(w, h, w / this.cssW, t, n, this.upPos, this.upCol, this.upPar, this.tuning, this.frameIndex++);
    // Shared mode: copy the freshly rendered bottom-left region into our canvas
    // (same task, so the drawing buffer is still valid).
    if (this.ctx2d) this.ctx2d.drawImage(core.canvas, 0, core.canvas.height - h, w, h, 0, 0, w, h);
  }

  /** Low-power mode if frames stay under 45 fps: resolution steps down (never below 50%). */
  private trackPerformance(dt: number): void {
    this.drawnFrames++;
    if (this.drawnFrames < 30 || dt <= 0) return;
    this.frameEma += (dt - this.frameEma) * 0.1;
    if (this.frameEma > 1 / 45) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && this.quality > 0.5) {
      // Below 45 fps for ~0.75 s: low-power mode (lower DPR, one ring fewer).
      this.quality = Math.max(0.5, this.quality * 0.8);
      this.slowFrames = 0;
      this.frameEma = 1 / 60;
      if (!this.lowPower) {
        this.lowPower = true;
        this.tuning = { ...this.tuning, ringCount: Math.max(1, this.tuning.ringCount - 1) };
        this.opts.onLowPower?.();
      }
      this.resize();
    }
  }

  private rebaseClock(): void {
    this.epoch = performance.now();
    this.lastT = 0;
    for (let i = 0; i < MAX_DROPS; i++) this.ringPos[i * 4 + 2] = NEVER;
  }

  private readonly handleVisibility = (): void => {
    this.docHidden = document.hidden;
    this.updateRunning();
  };

  private readonly handleIntersection = (entries: IntersectionObserverEntry[]): void => {
    const entry = entries[entries.length - 1];
    if (!entry) return;
    this.onScreen = entry.isIntersecting;
    this.updateRunning();
  };
}
