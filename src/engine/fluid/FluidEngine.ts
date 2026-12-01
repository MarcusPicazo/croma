import { FLUID_TUNING, type FluidTuning } from '../../config/fluid-tuning';
import {
  ADVECT,
  BASE_VERTEX,
  BLOOM_PREFILTER,
  BLUR,
  COMPOSITE,
  CURL,
  DIVERGENCE,
  GRADIENT_SUBTRACT,
  MAX_ACCENTS,
  MAX_SPLATS,
  PRESSURE,
  SCALE,
  SPLAT,
  VORTICITY,
} from './shaders';

/**
 * FluidEngine — "liquid light". A 2D stable-fluids simulation on the GPU
 * (WebGL2, no libraries) whose dye is light:
 *
 *   splats → curl → vorticity → divergence → pressure (Jacobi ×N) →
 *   gradient subtract → advect velocity → advect dye → bloom → composite
 *
 * The simulation runs at a fraction of the screen (1/4 desktop, 1/8 phones)
 * and is upscaled with a B-spline filter; ring/spark accents are drawn
 * analytically at full resolution in the composite. Zero allocations per frame.
 *
 * UI-agnostic: callers push light with `splat()`, `ink()`, `force()` and
 * `accent()` (CSS px, y down) — from the cursor, stems, narration…
 */

export class FluidUnsupportedError extends Error {
  constructor(reason: string) {
    super(`FluidEngine unsupported: ${reason}`);
    this.name = 'FluidUnsupportedError';
  }
}

export interface FluidEngineOptions {
  tuning?: Partial<FluidTuning>;
  /** Phones / coarse pointers: lower simulation resolution. */
  mobile?: boolean;
  /** Called once per frame before the simulation step (inject here). dt in s. */
  onFrame?: (dt: number, time: number) => void;
  /** Called when quality steps down (level 1–3). */
  onLowPower?: (level: number) => void;
  /**
   * Offscreen renders (name portraits): a fixed CSS size and pixel ratio instead of
   * the element's layout box. Use `advance()` to step by hand (no rAF, no adaptive
   * quality, no sleeping) — deterministic for a given input.
   */
  size?: { width: number; height: number; pixelRatio: number };
  /** Keep the last frame readable (drawImage / toBlob after the frame). */
  preserveDrawingBuffer?: boolean;
}

interface Program {
  prog: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  loc: Map<string, WebGLUniformLocation | null>;
  linked: boolean;
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface DoubleTarget {
  read: Target;
  write: Target;
  w: number;
  h: number;
}

type ProgramName =
  | 'splat' | 'advect' | 'divergence' | 'curl' | 'vorticity' | 'pressure'
  | 'gradient' | 'scale' | 'prefilter' | 'blur' | 'composite';

const SOURCES: Record<ProgramName, string> = {
  splat: SPLAT,
  advect: ADVECT,
  divergence: DIVERGENCE,
  curl: CURL,
  vorticity: VORTICITY,
  pressure: PRESSURE,
  gradient: GRADIENT_SUBTRACT,
  scale: SCALE,
  prefilter: BLOOM_PREFILTER,
  blur: BLUR,
  composite: COMPOSITE,
};

const ACCENT_SLOTS = 48;
const QUEUE = 64;

export class FluidEngine {
  readonly canvas: HTMLCanvasElement;
  /** Resolves once every program is compiled and linked. */
  readonly ready: Promise<void>;
  tuning: FluidTuning;
  /** Smoothed frames per second (for the low-power badge / debugging). */
  fps = 60;
  /** Current quality level (0 = full). */
  quality = 0;

  private gl: WebGL2RenderingContext;
  private mobile: boolean;
  private onFrame?: FluidEngineOptions['onFrame'];
  private onLowPower?: FluidEngineOptions['onLowPower'];
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private programs = {} as Record<ProgramName, Program>;
  private vao: WebGLVertexArrayObject | null = null;
  private formats!: { rgba: number; rg: number; r: number; rgFmt: number; rFmt: number };

  private velocity!: DoubleTarget;
  private dye!: DoubleTarget;
  private pressure!: DoubleTarget;
  private divergence!: Target;
  private curl!: Target;
  private bloomA!: Target;
  private bloomB!: Target;

  private cssW = 1;
  private cssH = 1;
  private pixelRatio = 1;
  private running = false;
  private raf = 0;
  private last = 0;
  private time = 0;
  private frame = 0;
  private lastActivity = -1e9;
  private lowSince = -1;
  private destroyed = false;
  private isReady = false;
  private resolveReady!: () => void;
  private rejectReady!: (e: unknown) => void;
  private lost = false;
  private fixedSize: FluidEngineOptions['size'];
  /** Context restored: old GPU objects are gone, nothing to carry over or delete. */
  private restoring = false;

  // Global brightness (credits fade-out) — smoothed toward a target.
  private fade = 1;
  private fadeTarget = 1;
  private fadeRate = 1;

  // Splat queues (CSS px, y down): x, y, radius, vx, vy | r, g, b
  private velQ = new Float32Array(QUEUE * 5);
  private velN = 0;
  private dyeQ = new Float32Array(QUEUE * 6);
  private dyeN = 0;
  private uA = new Float32Array(MAX_SPLATS * 4);
  private uB = new Float32Array(MAX_SPLATS * 4);

  // Accent ring buffer: t0, x, y, kind, r, g, b, amp, size
  private acc = new Float32Array(ACCENT_SLOTS * 9);
  private accHead = 0;
  private accA = new Float32Array(MAX_ACCENTS * 4);
  private accB = new Float32Array(MAX_ACCENTS * 4);

  constructor(canvas: HTMLCanvasElement, opts: FluidEngineOptions = {}) {
    this.canvas = canvas;
    this.tuning = { ...FLUID_TUNING, ...opts.tuning };
    this.mobile = !!opts.mobile;
    this.onFrame = opts.onFrame;
    this.onLowPower = opts.onLowPower;
    this.fixedSize = opts.size;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new FluidUnsupportedError('no WebGL2');
    this.gl = gl;
    this.parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new FluidUnsupportedError('no float render targets');
    }
    this.formats = this.pickFormats();
    this.ready = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    this.acc.fill(0);
    for (let i = 0; i < ACCENT_SLOTS; i++) this.acc[i * 9] = -1e9;
    canvas.addEventListener('webglcontextlost', this.onLost, false);
    canvas.addEventListener('webglcontextrestored', this.onRestored, false);
    this.compile().catch((e: unknown) => this.rejectReady(e));
  }

  /* ─────────────────────────── public API ─────────────────────────── */

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running || this.destroyed) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  setTuning(partial: Partial<FluidTuning>): void {
    const resize = partial.simScale !== undefined || partial.simScaleMobile !== undefined ||
      partial.dyeScale !== undefined || partial.dprCap !== undefined;
    Object.assign(this.tuning, partial);
    if (resize && this.isReady) this.resize(true);
    this.wake();
  }

  /** Global brightness 0–1 (e.g. the credits switch the light off). */
  setFade(target: number, seconds = 1.5): void {
    this.fadeTarget = Math.max(0, Math.min(1, target));
    this.fadeRate = 1 / Math.max(0.05, seconds);
    this.wake();
  }

  /** Velocity + color in one gaussian. Position/radius in CSS px, velocity px/s, color linear. */
  splat(x: number, y: number, vx: number, vy: number, r: number, g: number, b: number, radius: number): void {
    this.force(x, y, vx, vy, radius);
    this.ink(x, y, r, g, b, radius);
  }

  /** Pushes the flow only (cursor). */
  force(x: number, y: number, vx: number, vy: number, radius = this.tuning.pointerRadius): void {
    if (this.velN >= QUEUE || (vx === 0 && vy === 0)) return;
    const o = this.velN++ * 5;
    this.velQ[o] = x;
    this.velQ[o + 1] = y;
    this.velQ[o + 2] = radius;
    this.velQ[o + 3] = vx;
    this.velQ[o + 4] = vy;
    this.wake();
  }

  /** Adds light (dye) only. */
  ink(x: number, y: number, r: number, g: number, b: number, radius: number): void {
    if (this.dyeN >= QUEUE) return;
    const k = this.tuning.inkGain;
    const o = this.dyeN++ * 6;
    this.dyeQ[o] = x;
    this.dyeQ[o + 1] = y;
    this.dyeQ[o + 2] = radius;
    this.dyeQ[o + 3] = r * k;
    this.dyeQ[o + 4] = g * k;
    this.dyeQ[o + 5] = b * k;
    this.wake();
  }

  /** A ring (keys) or a spark (percussion) drawn at full resolution on top of the fluid. */
  accent(kind: 'ring' | 'spark', x: number, y: number, r: number, g: number, b: number, amp: number, size = 1, age = 0): void {
    const o = this.accHead * 9;
    this.accHead = (this.accHead + 1) % ACCENT_SLOTS;
    this.acc[o] = this.time - age;
    this.acc[o + 1] = x;
    this.acc[o + 2] = y;
    this.acc[o + 3] = kind === 'ring' ? 0 : 1;
    this.acc[o + 4] = r;
    this.acc[o + 5] = g;
    this.acc[o + 6] = b;
    this.acc[o + 7] = amp;
    this.acc[o + 8] = size;
    this.wake();
  }

  /** Engine clock (s), for callers that schedule against it. */
  now(): number {
    return this.time;
  }

  get width(): number {
    return this.cssW;
  }

  get height(): number {
    return this.cssH;
  }

  /** Re-reads the canvas CSS size. `force` rebuilds targets even if the size is unchanged. */
  resize(force = false): void {
    if (!this.isReady || this.lost) return;
    // A hidden / unlaid canvas reports 0: fall back to the viewport.
    const fixed = this.fixedSize;
    const w = fixed ? fixed.width : Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = fixed ? fixed.height : Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const changed = force || Math.abs(w - this.cssW) > 0 || Math.abs(h - this.cssH) > 80;
    this.cssW = w;
    this.cssH = h;
    const t = this.tuning;
    const qDpr = this.quality >= 1 ? 1 : t.dprCap;
    this.pixelRatio = fixed ? fixed.pixelRatio : Math.min(window.devicePixelRatio || 1, qDpr);
    this.canvas.width = Math.round(w * this.pixelRatio);
    this.canvas.height = Math.round(h * this.pixelRatio);
    if (changed || !this.velocity || this.restoring) this.buildTargets();
    this.wake();
  }

  destroy(): void {
    this.destroyed = true;
    this.stop();
    this.canvas.removeEventListener('webglcontextlost', this.onLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored, false);
    const gl = this.gl;
    this.deleteTargets();
    for (const p of Object.values(this.programs)) gl.deleteProgram(p.prog);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  /* ─────────────────────────── setup ─────────────────────────── */

  private pickFormats(): FluidEngine['formats'] {
    const gl = this.gl;
    const ok = (internal: number, format: number) => {
      const tex = gl.createTexture();
      const fbo = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, format, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
      return complete;
    };
    if (!ok(gl.RGBA16F, gl.RGBA)) throw new FluidUnsupportedError('RGBA16F not renderable');
    const rg = ok(gl.RG16F, gl.RG);
    const r = ok(gl.R16F, gl.RED);
    return {
      rgba: gl.RGBA16F,
      rg: rg ? gl.RG16F : gl.RGBA16F,
      rgFmt: rg ? gl.RG : gl.RGBA,
      r: r ? gl.R16F : gl.RGBA16F,
      rFmt: r ? gl.RED : gl.RGBA,
    };
  }

  /** Compiles programs one per task so no single task blocks the main thread. */
  private async compile(): Promise<void> {
    const gl = this.gl;
    const yieldTask = () => new Promise<void>((r) => setTimeout(r, 0));
    this.vao = gl.createVertexArray();
    for (const name of Object.keys(SOURCES) as ProgramName[]) {
      if (this.destroyed) return;
      const prog = gl.createProgram();
      const vs = gl.createShader(gl.VERTEX_SHADER);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      if (!prog || !vs || !fs) return;
      gl.shaderSource(vs, BASE_VERTEX);
      gl.shaderSource(fs, SOURCES[name]);
      gl.compileShader(vs);
      gl.compileShader(fs);
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      this.programs[name] = { prog, vs, fs, loc: new Map(), linked: false };
      await yieldTask();
    }
    // Wait for the driver (parallel compile) without blocking.
    for (;;) {
      if (this.destroyed) return;
      let pending = false;
      for (const p of Object.values(this.programs)) {
        if (p.linked) continue;
        if (this.parallel && !gl.getProgramParameter(p.prog, this.parallel.COMPLETION_STATUS_KHR)) {
          pending = true;
          continue;
        }
        if (!gl.getProgramParameter(p.prog, gl.LINK_STATUS)) {
          const log = [gl.getProgramInfoLog(p.prog), gl.getShaderInfoLog(p.vs), gl.getShaderInfoLog(p.fs)];
          throw new Error(`FluidEngine: link failed\n${log.filter(Boolean).join('\n')}`);
        }
        gl.detachShader(p.prog, p.vs);
        gl.detachShader(p.prog, p.fs);
        gl.deleteShader(p.vs);
        gl.deleteShader(p.fs);
        p.linked = true;
        await yieldTask();
      }
      if (!pending) break;
      await new Promise((r) => setTimeout(r, 16));
    }
    this.isReady = true;
    this.resize(true);
    this.resolveReady();
  }

  private u(p: Program, name: string): WebGLUniformLocation | null {
    let l = p.loc.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(p.prog, name);
      p.loc.set(name, l);
    }
    return l;
  }

  private createTarget(w: number, h: number, internal: number, format: number, linear: boolean): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const f = linear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  }

  private createDouble(w: number, h: number, internal: number, format: number, linear: boolean): DoubleTarget {
    return {
      read: this.createTarget(w, h, internal, format, linear),
      write: this.createTarget(w, h, internal, format, linear),
      w,
      h,
    };
  }

  private deleteTarget(t?: Target): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fbo);
  }

  private deleteTargets(): void {
    for (const d of [this.velocity, this.dye, this.pressure]) {
      if (!d) continue;
      this.deleteTarget(d.read);
      this.deleteTarget(d.write);
    }
    for (const t of [this.divergence, this.curl, this.bloomA, this.bloomB]) this.deleteTarget(t);
  }

  private buildTargets(): void {
    const t = this.tuning;
    const f = this.formats;
    const gl = this.gl;
    let scale = this.mobile ? t.simScaleMobile : t.simScale;
    if (this.quality >= 2) scale *= 0.6;
    const dyeScale = this.quality >= 2 ? Math.max(1, t.dyeScale * 0.75) : t.dyeScale;
    const sw = Math.max(16, Math.round(this.cssW * scale));
    const sh = Math.max(16, Math.round(this.cssH * scale));
    const dw = Math.max(16, Math.round(sw * dyeScale));
    const dh = Math.max(16, Math.round(sh * dyeScale));
    const bw = Math.max(8, Math.round(dw / 2));
    const bh = Math.max(8, Math.round(dh / 2));

    const oldVel = this.velocity;
    const oldDye = this.dye;
    const nextVel = this.createDouble(sw, sh, f.rg, f.rgFmt, true);
    const nextDye = this.createDouble(dw, dh, f.rgba, gl.RGBA, true);
    // Carry the current light over (resampled) so a resize never blanks the world.
    if (oldVel && oldDye && !this.restoring && this.programs.scale?.linked) {
      this.blit(this.programs.scale, nextVel.read, oldVel.read.tex, 1);
      this.blit(this.programs.scale, nextDye.read, oldDye.read.tex, 1);
    }
    if (!this.restoring) this.deleteTargets();
    this.restoring = false;
    this.velocity = nextVel;
    this.dye = nextDye;
    this.pressure = this.createDouble(sw, sh, f.r, f.rFmt, false);
    this.divergence = this.createTarget(sw, sh, f.r, f.rFmt, false);
    this.curl = this.createTarget(sw, sh, f.r, f.rFmt, false);
    this.bloomA = this.createTarget(bw, bh, f.rgba, gl.RGBA, true);
    this.bloomB = this.createTarget(bw, bh, f.rgba, gl.RGBA, true);
  }

  private blit(p: Program, target: Target, source: WebGLTexture, value: number): void {
    const gl = this.gl;
    gl.useProgram(p.prog);
    gl.uniform2f(this.u(p, 'uTexel'), 1 / target.w, 1 / target.h);
    this.bind(p, 'uSource', source, 0);
    gl.uniform1f(this.u(p, 'uValue'), value);
    this.draw(target);
  }

  /* ─────────────────────────── frame ─────────────────────────── */

  private wake(): void {
    this.lastActivity = this.time;
  }

  private bind(p: Program, name: string, tex: WebGLTexture, unit: number): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.u(p, name), unit);
  }

  private draw(target: Target | null): void {
    const gl = this.gl;
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.w, target.h);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private swap(d: DoubleTarget): void {
    const r = d.read;
    d.read = d.write;
    d.write = r;
  }

  private loop = (nowMs: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const rawDt = (nowMs - this.last) / 1000;
    this.last = nowMs;
    if (document.hidden || this.lost || !this.isReady) return;
    const dt = Math.min(Math.max(rawDt, 0.001), 1 / 30);
    this.time += dt;
    this.frame++;
    this.trackFps(rawDt);

    this.onFrame?.(dt, this.time);

    // Fade toward its target.
    const k = 1 - Math.exp(-dt * this.fadeRate * 3);
    this.fade += (this.fadeTarget - this.fade) * k;
    if (Math.abs(this.fade - this.fadeTarget) > 0.002) this.wake();

    // Sleep when nothing has happened for a while (the light has long faded).
    if (this.time - this.lastActivity > 16 && this.velN === 0 && this.dyeN === 0) return;

    this.step(dt);
    this.render();
  };

  /**
   * Manual stepping (offscreen renders): runs the frame hook, one simulation step
   * of `dt` seconds and, if `present`, the composite. Same input ⇒ same image.
   */
  advance(dt: number, present = true): void {
    if (!this.isReady || this.lost) return;
    this.time += dt;
    this.frame++;
    this.onFrame?.(dt, this.time);
    const k = 1 - Math.exp(-dt * this.fadeRate * 3);
    this.fade += (this.fadeTarget - this.fade) * k;
    this.step(dt);
    if (present) this.render();
  }

  /** Composite only (after manual steps). */
  present(): void {
    if (this.isReady && !this.lost) this.render();
  }

  private trackFps(rawDt: number): void {
    if (rawDt <= 0 || rawDt > 0.5) return;
    this.fps += (1 / rawDt - this.fps) * 0.05;
    if (this.time < 3 || this.quality >= 3) return;
    if (this.fps < this.tuning.lowFps) {
      if (this.lowSince < 0) this.lowSince = this.time;
      else if (this.time - this.lowSince > 2) {
        this.quality++;
        this.lowSince = -1;
        this.fps = this.tuning.lowFps + 5; // give the new level a fair start
        if (this.quality <= 2) this.resize(true);
        this.onLowPower?.(this.quality);
      }
    } else this.lowSince = -1;
  }

  private flushSplats(target: DoubleTarget, queue: Float32Array, n: number, stride: number, velocity: boolean): void {
    if (n === 0) return;
    const gl = this.gl;
    const p = this.programs.splat;
    const aspect = this.cssW / this.cssH;
    const velScale = target.w / this.cssW; // CSS px/s → simulation texels/s
    for (let start = 0; start < n; start += MAX_SPLATS) {
      const count = Math.min(MAX_SPLATS, n - start);
      for (let i = 0; i < count; i++) {
        const o = (start + i) * stride;
        this.uA[i * 4] = queue[o]! / this.cssW;
        this.uA[i * 4 + 1] = 1 - queue[o + 1]! / this.cssH;
        this.uA[i * 4 + 2] = queue[o + 2]! / this.cssH;
        if (velocity) {
          this.uB[i * 4] = queue[o + 3]! * velScale;
          this.uB[i * 4 + 1] = -queue[o + 4]! * velScale;
          this.uB[i * 4 + 2] = 0;
        } else {
          this.uB[i * 4] = queue[o + 3]!;
          this.uB[i * 4 + 1] = queue[o + 4]!;
          this.uB[i * 4 + 2] = queue[o + 5]!;
        }
      }
      gl.useProgram(p.prog);
      gl.uniform2f(this.u(p, 'uTexel'), 1 / target.w, 1 / target.h);
      this.bind(p, 'uTarget', target.read.tex, 0);
      gl.uniform1f(this.u(p, 'uAspect'), aspect);
      gl.uniform1i(this.u(p, 'uCount'), count);
      gl.uniform4fv(this.u(p, 'uA[0]'), this.uA);
      gl.uniform4fv(this.u(p, 'uB[0]'), this.uB);
      this.draw(target.write);
      this.swap(target);
    }
  }

  private step(dt: number): void {
    const gl = this.gl;
    const t = this.tuning;
    const P = this.programs;
    gl.disable(gl.BLEND);

    this.flushSplats(this.velocity, this.velQ, this.velN, 5, true);
    this.flushSplats(this.dye, this.dyeQ, this.dyeN, 6, false);
    this.velN = 0;
    this.dyeN = 0;

    const vel = this.velocity;
    const tx = 1 / vel.w;
    const ty = 1 / vel.h;

    gl.useProgram(P.curl.prog);
    gl.uniform2f(this.u(P.curl, 'uTexel'), tx, ty);
    this.bind(P.curl, 'uVelocity', vel.read.tex, 0);
    this.draw(this.curl);

    gl.useProgram(P.vorticity.prog);
    gl.uniform2f(this.u(P.vorticity, 'uTexel'), tx, ty);
    this.bind(P.vorticity, 'uVelocity', vel.read.tex, 0);
    this.bind(P.vorticity, 'uCurl', this.curl.tex, 1);
    gl.uniform1f(this.u(P.vorticity, 'uCurlStrength'), t.curl);
    gl.uniform1f(this.u(P.vorticity, 'uDt'), dt);
    this.draw(vel.write);
    this.swap(vel);

    gl.useProgram(P.divergence.prog);
    gl.uniform2f(this.u(P.divergence, 'uTexel'), tx, ty);
    this.bind(P.divergence, 'uVelocity', vel.read.tex, 0);
    this.draw(this.divergence);

    gl.useProgram(P.scale.prog);
    gl.uniform2f(this.u(P.scale, 'uTexel'), tx, ty);
    this.bind(P.scale, 'uSource', this.pressure.read.tex, 0);
    gl.uniform1f(this.u(P.scale, 'uValue'), t.pressureDecay);
    this.draw(this.pressure.write);
    this.swap(this.pressure);

    const iterations = this.quality >= 1 ? Math.min(12, t.pressureIterations) : t.pressureIterations;
    gl.useProgram(P.pressure.prog);
    gl.uniform2f(this.u(P.pressure, 'uTexel'), tx, ty);
    this.bind(P.pressure, 'uDivergence', this.divergence.tex, 1);
    for (let i = 0; i < iterations; i++) {
      this.bind(P.pressure, 'uPressure', this.pressure.read.tex, 0);
      this.draw(this.pressure.write);
      this.swap(this.pressure);
    }

    gl.useProgram(P.gradient.prog);
    gl.uniform2f(this.u(P.gradient, 'uTexel'), tx, ty);
    this.bind(P.gradient, 'uPressure', this.pressure.read.tex, 0);
    this.bind(P.gradient, 'uVelocity', vel.read.tex, 1);
    this.draw(vel.write);
    this.swap(vel);

    gl.useProgram(P.advect.prog);
    gl.uniform2f(this.u(P.advect, 'uTexel'), tx, ty);
    gl.uniform2f(this.u(P.advect, 'uVelTexel'), tx, ty);
    gl.uniform1f(this.u(P.advect, 'uDt'), dt);
    this.bind(P.advect, 'uVelocity', vel.read.tex, 0);
    this.bind(P.advect, 'uSource', vel.read.tex, 1);
    gl.uniform1f(this.u(P.advect, 'uDissipation'), t.velocityDissipation);
    this.draw(vel.write);
    this.swap(vel);

    const dye = this.dye;
    gl.uniform2f(this.u(P.advect, 'uTexel'), 1 / dye.w, 1 / dye.h);
    this.bind(P.advect, 'uVelocity', vel.read.tex, 0);
    this.bind(P.advect, 'uSource', dye.read.tex, 1);
    gl.uniform1f(this.u(P.advect, 'uDissipation'), t.dyeDissipation);
    this.draw(dye.write);
    this.swap(dye);
  }

  private render(): void {
    const gl = this.gl;
    const t = this.tuning;
    const P = this.programs;
    const bloomOn = this.quality < 3 && t.bloomIntensity > 0;

    if (bloomOn) {
      const a = this.bloomA;
      const b = this.bloomB;
      gl.useProgram(P.prefilter.prog);
      gl.uniform2f(this.u(P.prefilter, 'uTexel'), 1 / a.w, 1 / a.h);
      this.bind(P.prefilter, 'uSource', this.dye.read.tex, 0);
      gl.uniform1f(this.u(P.prefilter, 'uThreshold'), t.bloomThreshold);
      this.draw(a);
      gl.useProgram(P.blur.prog);
      gl.uniform2f(this.u(P.blur, 'uTexel'), 1 / a.w, 1 / a.h);
      for (let i = 0; i < 2; i++) {
        const spread = 1 + i;
        this.bind(P.blur, 'uSource', a.tex, 0);
        gl.uniform2f(this.u(P.blur, 'uDir'), spread / a.w, 0);
        this.draw(b);
        this.bind(P.blur, 'uSource', b.tex, 0);
        gl.uniform2f(this.u(P.blur, 'uDir'), 0, spread / a.h);
        this.draw(a);
      }
    }

    // Accents → uniforms (age-based envelopes on the CPU).
    let n = 0;
    const life = t.ringLife;
    for (let i = 0; i < ACCENT_SLOTS && n < MAX_ACCENTS; i++) {
      const o = i * 9;
      const age = this.time - this.acc[o]!;
      const kind = this.acc[o + 3]!;
      const size = this.acc[o + 8]!;
      const span = kind === 0 ? life * size : 0.42;
      if (age < 0 || age > span) continue;
      const a = age / span;
      let radius: number;
      let env: number;
      if (kind === 0) {
        radius = t.ringSpeed * size * age * (1 - 0.3 * a);
        env = this.acc[o + 7]! * Math.min(1, age / 0.05) * Math.exp(-2.6 * a) * (1 - a);
      } else {
        radius = size * (1 + 1.5 * a);
        env = this.acc[o + 7]! * (1 - a) * (1 - a);
      }
      if (env < 0.0004) continue;
      this.accA[n * 4] = this.acc[o + 1]!;
      this.accA[n * 4 + 1] = this.cssH - this.acc[o + 2]!;
      this.accA[n * 4 + 2] = radius;
      this.accA[n * 4 + 3] = kind;
      this.accB[n * 4] = this.acc[o + 4]!;
      this.accB[n * 4 + 1] = this.acc[o + 5]!;
      this.accB[n * 4 + 2] = this.acc[o + 6]!;
      this.accB[n * 4 + 3] = env;
      n++;
    }
    if (n > 0) this.wake();

    const c = P.composite;
    gl.useProgram(c.prog);
    gl.uniform2f(this.u(c, 'uTexel'), 1 / this.canvas.width, 1 / this.canvas.height);
    this.bind(c, 'uDye', this.dye.read.tex, 0);
    this.bind(c, 'uBloom', this.bloomA.tex, 1);
    gl.uniform2f(this.u(c, 'uDyeSize'), this.dye.w, this.dye.h);
    gl.uniform2f(this.u(c, 'uCss'), this.cssW, this.cssH);
    gl.uniform1f(this.u(c, 'uPixelRatio'), this.pixelRatio);
    gl.uniform1f(this.u(c, 'uExposure'), t.exposure);
    gl.uniform1f(this.u(c, 'uSaturation'), t.saturation);
    gl.uniform1f(this.u(c, 'uBloomIntensity'), bloomOn ? t.bloomIntensity : 0);
    gl.uniform1f(this.u(c, 'uGrain'), t.grain);
    gl.uniform1f(this.u(c, 'uVignette'), t.vignette);
    gl.uniform1f(this.u(c, 'uFade'), this.fade);
    gl.uniform1f(this.u(c, 'uRingWidth'), t.ringWidth);
    gl.uniform1i(this.u(c, 'uFrame'), this.frame);
    gl.uniform1i(this.u(c, 'uAccCount'), n);
    if (n > 0) {
      gl.uniform4fv(this.u(c, 'uAccA[0]'), this.accA);
      gl.uniform4fv(this.u(c, 'uAccB[0]'), this.accB);
    }
    this.draw(null);
  }

  /* ─────────────────────────── context loss ─────────────────────────── */

  private onLost = (e: Event): void => {
    e.preventDefault();
    this.lost = true;
  };

  private onRestored = (): void => {
    this.lost = false;
    this.isReady = false;
    this.programs = {} as Record<ProgramName, Program>;
    this.restoring = true;
    this.compile().catch((e: unknown) => console.warn('[Croma] fluid restore failed', e));
  };
}
