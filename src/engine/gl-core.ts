import type { HeroTuning } from '../config/hero-tuning';
import { FRAGMENT_SHADER, MAX_RINGS, VERTEX_SHADER } from './shaders';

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

/**
 * GLCore — one WebGL2 context + the ripple program.
 *
 * Used two ways by ChromaEngine:
 * - **dedicated**: the core renders straight into the engine's visible canvas
 *   (the full-screen hero, the 404);
 * - **shared**: a single offscreen core renders every small section instance in
 *   turn, and each instance copies its pixels into its own 2D canvas. One GPU
 *   context for the whole page, however many sections use the engine.
 */
export class GLCore {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
  /** Set if the program failed to compile/link (permanent). */
  error: Error | null = null;
  lost = false;

  private program: WebGLProgram | null = null;
  private programReady = false;
  private shaders: WebGLShader[] = [];
  private vao: WebGLVertexArrayObject | null = null;
  private loc = {} as Record<UniformName, WebGLUniformLocation | null>;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  /** Identity of the tuning object last uploaded (skip redundant uniform uploads). */
  private uploadedTuning: HeroTuning | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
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
    this.parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    this.init();
    canvas.addEventListener('webglcontextlost', this.onLost, false);
    canvas.addEventListener('webglcontextrestored', this.onRestored, false);
  }

  /**
   * Starts shader compilation without blocking: status is only queried once the
   * driver reports completion (see `poll`), so the main thread never stalls.
   */
  private init(): void {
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
    this.uploadedTuning = null;
    this.vao = gl.createVertexArray();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
  }

  /** True once the program is linked and the context is usable. */
  poll(): boolean {
    if (this.programReady) return !this.lost;
    if (this.lost || this.error) return false;
    const gl = this.gl;
    const program = this.program;
    if (!program) return false;
    if (this.parallel && !gl.getProgramParameter(program, this.parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      const logs = [gl.getProgramInfoLog(program), ...this.shaders.map((sh) => gl.getShaderInfoLog(sh))];
      this.error = new Error(`ChromaEngine: shader link failed\n${logs.filter(Boolean).join('\n')}`);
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

  /** Grows (never shrinks) the drawing buffer so a `w × h` viewport fits. */
  ensureSize(w: number, h: number): void {
    if (this.canvas.width < w) this.canvas.width = w;
    if (this.canvas.height < h) this.canvas.height = h;
  }

  /** Renders one instance into the bottom-left `width × height` region. Allocation-free. */
  draw(
    width: number,
    height: number,
    pixelRatio: number,
    time: number,
    count: number,
    pos: Float32Array,
    col: Float32Array,
    tuning: HeroTuning,
    frame: number,
  ): void {
    const gl = this.gl;
    if (!this.program) return;
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    if (this.uploadedTuning !== tuning) {
      gl.uniform1f(this.loc.uSpeed, tuning.waveSpeed);
      gl.uniform1f(this.loc.uLife, tuning.dropLife);
      gl.uniform1f(this.loc.uThickness, tuning.ringThickness);
      gl.uniform1f(this.loc.uRingSpacing, tuning.ringSpacing);
      gl.uniform1i(this.loc.uRings, Math.max(1, Math.min(MAX_RINGS, Math.round(tuning.ringCount))));
      gl.uniform1f(this.loc.uExposure, tuning.exposure);
      gl.uniform1f(this.loc.uDispersion, tuning.dispersion);
      gl.uniform1f(this.loc.uCore, tuning.coreGlow);
      gl.uniform1f(this.loc.uInterference, tuning.interference);
      gl.uniform1f(this.loc.uGrain, tuning.grain);
      this.uploadedTuning = tuning;
    }

    gl.uniform1f(this.loc.uPixelRatio, pixelRatio);
    gl.uniform1f(this.loc.uTime, time);
    gl.uniform1i(this.loc.uCount, count);
    gl.uniform1ui(this.loc.uFrame, frame & 0xffff);
    if (count > 0) {
      gl.uniform4fv(this.loc.uDrops, pos, 0, count * 4);
      gl.uniform4fv(this.loc.uColors, col, 0, count * 4);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * Reads the bottom-left `w × h` region of the drawing buffer as RGBA rows
   * (bottom-up, GL order). Call right after `draw()`, in the same task.
   */
  readPixels(w: number, h: number): Uint8Array {
    const out = new Uint8Array(w * h * 4);
    const gl = this.gl;
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out;
  }

  destroy(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    const gl = this.gl;
    for (const sh of this.shaders) gl.deleteShader(sh);
    if (this.program) gl.deleteProgram(this.program);
    if (this.vao) gl.deleteVertexArray(this.vao);
    this.shaders = [];
    this.program = null;
    this.programReady = false;
    this.vao = null;
  }

  private readonly onLost = (e: Event): void => {
    e.preventDefault();
    this.lost = true;
    this.program = null;
    this.programReady = false;
    this.shaders = [];
    this.vao = null;
  };

  private readonly onRestored = (): void => {
    this.lost = false;
    this.init();
  };
}

// ───────────────────────── Shared offscreen core ─────────────────────────

let shared: GLCore | null = null;
let refs = 0;

/** One offscreen WebGL2 context for every "shared" engine on the page. */
export function acquireSharedCore(): GLCore {
  shared ??= new GLCore(document.createElement('canvas'));
  refs++;
  return shared;
}

export function releaseSharedCore(core: GLCore): void {
  if (core !== shared) return;
  refs = Math.max(0, refs - 1);
  if (refs === 0) {
    shared.destroy();
    shared.gl.getExtension('WEBGL_lose_context')?.loseContext();
    shared = null;
  }
}
