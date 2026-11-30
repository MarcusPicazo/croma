import { FLUID_TUNING } from '../config/fluid-tuning';
import { hexToRgb, pitchClass, srgbToLinear, writeNoteColor } from '../engine/color';
import { FluidEngine } from '../engine/fluid/FluidEngine';
import { noteAt, noteFrequency, pentatonicScale } from '../engine/music';
import { getSynth, isSoundOn } from '../lib/sound-store';
import { announceNote, noteHex } from './note-bus';

/**
 * World — the single continuous light behind the whole home page.
 *
 * `fluid`: the FluidEngine (liquid light).
 * `field`: reduced motion, no WebGL2 or no float targets — two slow, soft
 *          color fields in CSS that drift toward the last colors injected.
 *
 * Everything else on the page talks to the world in musical terms
 * (`note(midi, x, y, …)`), never in pixels of color.
 */

export type FrameHook = (dt: number, t: number) => void;

const SCALE = pentatonicScale(3, 2);

function linearOf(hex: string): [number, number, number] {
  return hexToRgb(hex).map(srgbToLinear) as [number, number, number];
}
const tmp = new Float32Array(3);

export class World {
  mode: 'fluid' | 'field' = 'field';
  engine: FluidEngine | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly field: HTMLElement;
  private hooks = new Set<FrameHook>();
  private fieldSlot = 0;
  private fieldAt = 0;
  private pointerWired = false;
  private px = -1;
  private py = -1;
  private sx = -1;
  private sy = -1;
  private travel = 0;
  private lastMove = 0;
  private initPromise: Promise<void> | null = null;

  constructor(canvas: HTMLCanvasElement, field: HTMLElement) {
    this.canvas = canvas;
    this.field = field;
  }

  /** Creates the engine and compiles its shaders (no user gesture needed). */
  init(reducedMotion: boolean): Promise<void> {
    this.initPromise ??= (async () => {
      if (reducedMotion) return this.useField();
      try {
        // Visible before the engine measures it (a hidden canvas has no size).
        this.canvas.hidden = false;
        const engine = new FluidEngine(this.canvas, {
          mobile: window.matchMedia('(pointer: coarse)').matches,
          onFrame: (dt, t) => this.hooks.forEach((h) => h(dt, t)),
          onLowPower: (level) => document.documentElement.setAttribute('data-low-power', String(level)),
        });
        await engine.ready;
        this.engine = engine;
        this.mode = 'fluid';
        this.canvas.hidden = false;
        this.field.hidden = true;
        window.addEventListener('resize', () => engine.resize(), { passive: true });
        if (import.meta.env.DEV) (window as unknown as { __croma: unknown }).__croma = { world: engine };
      } catch (err) {
        if (err instanceof Error && !/unsupported|WebGL2/i.test(err.message)) console.warn('[Croma] liquid light unavailable, using color fields', err);
        this.useField();
      }
    })();
    return this.initPromise;
  }

  private useField(): void {
    this.mode = 'field';
    this.canvas.hidden = true;
    this.field.hidden = false;
  }

  start(): void {
    this.engine?.start();
    if (!this.engine) {
      // The field still needs a clock for the frame hooks (act logic).
      let last = performance.now();
      let t = 0;
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        t += dt;
        if (!document.hidden) this.hooks.forEach((h) => h(dt, t));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  onFrame(hook: FrameHook): () => void {
    this.hooks.add(hook);
    return () => this.hooks.delete(hook);
  }

  get width(): number {
    return this.engine?.width ?? window.innerWidth;
  }

  get height(): number {
    return this.engine?.height ?? window.innerHeight;
  }

  /** Radius scale so shapes keep their proportion from phone to 2560 px. */
  get scale(): number {
    return Math.max(0.55, Math.min(1.6, this.width / 1440));
  }

  /** Linear color of a note (Marcus's map), optional brightness and whiten. */
  color(midi: number, brightness = 1, whiten = 0): Float32Array {
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    const octave = Math.floor(Math.round(midi) / 12) - 1;
    writeNoteColor(tmp, 0, pc, octave, undefined, brightness);
    if (whiten > 0) for (let i = 0; i < 3; i++) tmp[i] = tmp[i]! + (brightness - tmp[i]!) * whiten;
    return tmp;
  }

  /** Light of a note: ink (+ optional push) at (x, y) CSS px. */
  note(midi: number, x: number, y: number, amount: number, radius: number, vx = 0, vy = 0, whiten = 0): void {
    const c = this.color(midi, 1, whiten);
    if (this.engine) {
      const k = amount;
      if (vx !== 0 || vy !== 0) this.engine.force(x, y, vx, vy, radius * 0.9);
      this.engine.ink(x, y, c[0]! * k, c[1]! * k, c[2]! * k, radius);
    } else this.fieldColor(midi);
  }

  /** Light of an arbitrary sRGB color (act III: the color physics predicts). */
  inkHex(hex: string, x: number, y: number, amount: number, radius: number): void {
    const [r, g, b] = linearOf(hex);
    if (this.engine) this.engine.ink(x, y, r * amount, g * amount, b * amount, radius);
    else this.field.style.setProperty((this.fieldSlot = 1 - this.fieldSlot) ? '--c1' : '--c2', hex);
  }

  ringHex(hex: string, x: number, y: number, amp: number, size = 1): void {
    const [r, g, b] = linearOf(hex);
    this.engine?.accent('ring', x, y, r, g, b, amp, size);
  }

  ring(midi: number, x: number, y: number, amp: number, size = 1): void {
    if (!this.engine) return this.fieldColor(midi);
    const c = this.color(midi, 1, 0.05);
    this.engine.accent('ring', x, y, c[0]!, c[1]!, c[2]!, amp, size);
  }

  spark(midi: number, x: number, y: number, amp: number, size: number, whiten = 0.4): void {
    if (!this.engine) return;
    const c = this.color(midi, 1, whiten);
    this.engine.accent('spark', x, y, c[0]!, c[1]!, c[2]!, amp, size);
  }

  push(x: number, y: number, vx: number, vy: number, radius?: number): void {
    this.engine?.force(x, y, vx, vy, radius);
  }

  setFade(target: number, seconds = 1.5): void {
    if (this.engine) this.engine.setFade(target, seconds);
    else this.field.style.opacity = String(target);
  }

  /** The gate opens: the first note's color is born in the centre and expands. */
  bloom(midi: number): void {
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const s = this.scale;
    if (!this.engine) return this.fieldColor(midi, true);
    this.note(midi, cx, cy, 0.85, 64 * s);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      this.engine.force(cx + Math.cos(a) * 30 * s, cy + Math.sin(a) * 30 * s, Math.cos(a) * 520 * s, Math.sin(a) * 520 * s, 56 * s);
    }
    this.ring(midi, cx, cy, 0.9, 1.4);
  }

  /** Reduced-motion field: two soft lights that slowly take on recent colors. */
  private fieldColor(midi: number, immediate = false): void {
    const now = performance.now();
    if (!immediate && now - this.fieldAt < 1600) return;
    this.fieldAt = now;
    this.fieldSlot = 1 - this.fieldSlot;
    this.field.style.setProperty(this.fieldSlot ? '--c1' : '--c2', noteHex(midi));
  }

  /**
   * The cursor moves inside the light: its velocity pushes the fluid, and every
   * `noteSpacing` px of travel it plays a note (X → pitch) that adds its color.
   */
  wirePointer(): void {
    if (this.pointerWired) return;
    this.pointerWired = true;
    const t = FLUID_TUNING;
    window.addEventListener(
      'pointermove',
      (e) => {
        this.px = e.clientX;
        this.py = e.clientY;
        if (this.sx < 0) {
          this.sx = this.px;
          this.sy = this.py;
        }
      },
      { passive: true },
    );
    window.addEventListener('pointerdown', (e) => {
      if ((e.target as Element | null)?.closest('a, button, input, label, select, textarea')) return;
      this.playAt(e.clientX, e.clientY, 0.7);
    }, { passive: true });
    this.onFrame((dt) => {
      if (this.px < 0) return;
      const k = 1 - Math.pow(1 - t.cursorLerp, dt * 60);
      const nx = this.sx + (this.px - this.sx) * k;
      const ny = this.sy + (this.py - this.sy) * k;
      const dx = nx - this.sx;
      const dy = ny - this.sy;
      this.sx = nx;
      this.sy = ny;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.05) return;
      const vx = dx / dt;
      const vy = dy / dt;
      this.push(nx, ny, vx * t.pointerForce, vy * t.pointerForce);
      this.travel += dist;
      const now = performance.now();
      if (this.travel >= t.noteSpacing * this.scale && now - this.lastMove > 90) {
        this.travel = 0;
        this.lastMove = now;
        const speed = Math.min(1, Math.hypot(vx, vy) / 2400);
        this.playAt(nx, ny, 0.25 + 0.55 * speed);
      }
    });
  }

  private playAt(x: number, y: number, velocity: number): void {
    const p = noteAt(SCALE, x / Math.max(1, this.width));
    const midi = 12 * (p.octave + 1) + pitchClass(p.note);
    const s = this.scale;
    this.note(midi, x, y, 0.18 + 0.32 * velocity, 24 * s);
    announceNote(midi);
    if (isSoundOn()) getSynth()?.play(noteFrequency(p.note, p.octave), { velocity: velocity * 0.8, hold: 0.25 });
  }
}
