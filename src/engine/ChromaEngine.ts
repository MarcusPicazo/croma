import { HERO_TUNING, type HeroTuning } from '../config/hero-tuning';
import type { NoteName, Timbre } from '../config/synesthesia-map';
import { writeNoteColor } from './color';
import { FRAGMENT_SHADER, MAX_DROPS, MAX_RINGS, VERTEX_SHADER } from './shaders';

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
}

export class ChromaEngineUnsupportedError extends Error {
  constructor() {
    super('WebGL2 is not available');
    this.name = 'ChromaEngineUnsupportedError';
  }
}

type UniformName =
  | 'uPixelRatio' | 'uTime' | 'uCount' | 'uDrops' | 'uColors' | 'uSpeed' | 'uLife'
  | 'uThickness' | 'uRingSpacing' | 'uRings' | 'uExposure' | 'uDispersion' | 'uCore'
  | 'uInterference' | 'uGrain' | 'uFrame';

const UNIFORMS: readonly UniformName[] = [
  'uPixelRatio', 'uTime', 'uCount', 'uDrops', 'uColors', 'uSpeed', 'uLife', 'uThickness',
  'uRingSpacing', 'uRings', 'uExposure', 'uDispersion', 'uCore', 'uInterference', 'uGrain', 'uFrame',
];

const NEVER = -1e9;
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
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  /** Shaders compile asynchronously (KHR_parallel_shader_compile); true once linked. */
  private programReady = false;
  private parallelCompile: { COMPLETION_STATUS_KHR: number } | null = null;
  private shaders: WebGLShader[] = [];
  private vao: WebGLVertexArrayObject | null = null;
  private loc = {} as Record<UniformName, WebGLUniformLocation | null>;

  private tuning: HeroTuning;
  private tuningDirty = true;
  private readonly opts: Required<Pick<ChromaEngineOptions, 'autoResize' | 'autoPause' | 'adaptiveQuality'>> &
    Pick<ChromaEngineOptions, 'onFrame' | 'onReady' | 'onError'>;

  // Ring buffer (normalized positions) and per-frame upload buffers (CSS px).
  private readonly ringPos = new Float32Array(MAX_DROPS * 4); // x, y, t0, scale
  private readonly ringCol = new Float32Array(MAX_DROPS * 4); // r, g, b, amp
  private readonly upPos = new Float32Array(MAX_DROPS * 4);
  private readonly upCol = new Float32Array(MAX_DROPS * 4);
  private head = 0;
  private live = 0;

  // Clock & loop state.
  private epoch = performance.now();
  private lastT = 0;
  private frameIndex = 0;
  private raf = 0;
  private wanted = false;
  private running = false;
  private blankPresented = false;
  private readyFired = false;
  private contextLost = false;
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
    };

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
      desynchronized: true,
    });
    if (!gl) throw new ChromaEngineUnsupportedError();
    this.gl = gl;
    this.parallelCompile = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;

    for (let i = 0; i < MAX_DROPS; i++) this.ringPos[i * 4 + 2] = NEVER;

    this.initGL();

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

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
    const scale = writeNoteColor(this.ringCol, o, drop.note, drop.octave, drop.timbre, drop.brightness ?? 1);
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
    this.tuning = { ...this.tuning, ...partial };
    this.tuningDirty = true;
    this.blankPresented = false;
    if (dprChanged) this.resize();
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
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    const gl = this.gl;
    for (const sh of this.shaders) gl.deleteShader(sh);
    if (this.program) gl.deleteProgram(this.program);
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.shaders = [];
    this.program = null;
    this.programReady = false;
    this.vao = null;
  }

  // ───────────────────────────── Internals ─────────────────────────────

  /**
   * Kicks off shader compilation without blocking: status is only queried once
   * the driver reports completion (see `pollProgram`), so the main thread never
   * stalls on the compiler.
   */
  private initGL(): void {
    const gl = this.gl;
    const program = gl.createProgram();
    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!program || !vs || !fs) return; // context lost; restored handler retries
    gl.shaderSource(vs, VERTEX_SHADER);
    gl.shaderSource(fs, FRAGMENT_SHADER);
    gl.compileShader(vs);
    gl.compileShader(fs);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    this.shaders = [vs, fs];
    this.program = program;
    this.programReady = false;
    this.vao = gl.createVertexArray();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.tuningDirty = true;
    this.blankPresented = false;
  }

  /** Returns true once the program is linked and usable. */
  private pollProgram(): boolean {
    if (this.programReady) return true;
    const gl = this.gl;
    const program = this.program;
    if (!program) return false;
    if (this.parallelCompile && !gl.getProgramParameter(program, this.parallelCompile.COMPLETION_STATUS_KHR)) {
      return false;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      const logs = [gl.getProgramInfoLog(program), ...this.shaders.map((sh) => gl.getShaderInfoLog(sh))];
      this.fail(new Error(`ChromaEngine: shader link failed\n${logs.filter(Boolean).join('\n')}`));
      return false;
    }
    for (const sh of this.shaders) {
      gl.detachShader(program, sh);
      gl.deleteShader(sh);
    }
    this.shaders = [];
    for (const name of UNIFORMS) this.loc[name] = gl.getUniformLocation(program, name);
    this.programReady = true;
    return true;
  }

  private fail(error: Error): void {
    this.stop();
    if (this.opts.onError) this.opts.onError(error);
    else console.error(error);
  }

  private updateRunning(): void {
    const should = this.wanted && !this.docHidden && this.onScreen && !this.contextLost;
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
    if (!this.pollProgram()) return;

    // Compact live drops into the upload buffers (CSS px, y-up).
    const life = this.tuning.dropLife;
    const W = this.cssW;
    const H = this.cssH;
    let n = 0;
    for (let i = 0; i < MAX_DROPS; i++) {
      const o = i * 4;
      const age = t - this.ringPos[o + 2]!;
      if (age < 0 || age >= life) continue;
      const u = n * 4;
      this.upPos[u] = this.ringPos[o]! * W;
      this.upPos[u + 1] = (1 - this.ringPos[o + 1]!) * H;
      this.upPos[u + 2] = this.ringPos[o + 2]!;
      this.upPos[u + 3] = this.ringPos[o + 3]!;
      this.upCol[u] = this.ringCol[o]!;
      this.upCol[u + 1] = this.ringCol[o + 1]!;
      this.upCol[u + 2] = this.ringCol[o + 2]!;
      this.upCol[u + 3] = this.ringCol[o + 3]!;
      n++;
    }
    this.live = n;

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

  private draw(t: number, n: number): void {
    const gl = this.gl;
    if (!this.program) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    if (this.tuningDirty) {
      const tu = this.tuning;
      gl.uniform1f(this.loc.uSpeed, tu.waveSpeed);
      gl.uniform1f(this.loc.uLife, tu.dropLife);
      gl.uniform1f(this.loc.uThickness, tu.ringThickness);
      gl.uniform1f(this.loc.uRingSpacing, tu.ringSpacing);
      gl.uniform1i(this.loc.uRings, Math.max(1, Math.min(MAX_RINGS, Math.round(tu.ringCount))));
      gl.uniform1f(this.loc.uExposure, tu.exposure);
      gl.uniform1f(this.loc.uDispersion, tu.dispersion);
      gl.uniform1f(this.loc.uCore, tu.coreGlow);
      gl.uniform1f(this.loc.uInterference, tu.interference);
      gl.uniform1f(this.loc.uGrain, tu.grain);
      this.tuningDirty = false;
    }

    gl.uniform1f(this.loc.uPixelRatio, this.canvas.width / this.cssW);
    gl.uniform1f(this.loc.uTime, t);
    gl.uniform1i(this.loc.uCount, n);
    gl.uniform1ui(this.loc.uFrame, this.frameIndex++ & 0xffff);
    if (n > 0) {
      gl.uniform4fv(this.loc.uDrops, this.upPos, 0, n * 4);
      gl.uniform4fv(this.loc.uColors, this.upCol, 0, n * 4);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Drops resolution (never below 50%) if frames stay slow; never oscillates back up. */
  private trackPerformance(dt: number): void {
    this.drawnFrames++;
    if (this.drawnFrames < 30 || dt <= 0) return;
    this.frameEma += (dt - this.frameEma) * 0.1;
    if (this.frameEma > 1 / 48) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 45 && this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality * 0.85);
      this.slowFrames = 0;
      this.frameEma = 1 / 60;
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

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.program = null;
    this.programReady = false;
    this.shaders = [];
    this.vao = null;
    this.updateRunning();
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.initGL();
    this.resize();
    this.updateRunning();
  };
}
