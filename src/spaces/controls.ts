/**
 * Look-around controls for a 360° view: drag (mouse/touch) with inertia,
 * pinch / wheel zoom (FOV, limited), held arrow keys, +/- zoom, and an optional
 * gyroscope (DeviceOrientation; iOS needs `requestGyroPermission()` from a tap).
 * Pure state: the player turns yaw/pitch/fov (+ device angles) into a camera.
 */
export const FOV_MIN = 35;
export const FOV_MAX = 90;

type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

export class LookControls {
  yaw = 0;
  pitch = 0;
  fov = 75;
  /** Device angles (degrees) when the gyroscope is on. */
  gyro = { enabled: false, alpha: 0, beta: 0, gamma: 0, orient: 0, has: false };
  /** Yaw correction applied on top of the gyroscope (dragging while gyro is on). */
  gyroYawOffset = 0;

  private el: HTMLElement;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private vx = 0;
  private vy = 0;
  private keys = new Set<string>();
  private reduced: boolean;

  constructor(el: HTMLElement, opts: { yaw?: number; pitch?: number; reducedMotion?: boolean } = {}) {
    this.el = el;
    this.yaw = opts.yaw ?? 0;
    this.pitch = opts.pitch ?? 0;
    this.reduced = opts.reducedMotion ?? false;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  static gyroAvailable(): boolean {
    return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;
  }

  /**
   * iOS asks for motion permission; call this synchronously inside a tap
   * handler (before any other await). Elsewhere it resolves to true.
   */
  static async requestPermission(): Promise<boolean> {
    const Ctor = window.DeviceOrientationEvent as OrientationCtor | undefined;
    if (!Ctor) return false;
    if (typeof Ctor.requestPermission !== 'function') return true;
    try {
      return (await Ctor.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }

  /** Resolves to whether the gyro is now on. Call from a user gesture on iOS. */
  async enableGyro(): Promise<boolean> {
    if (!(await LookControls.requestPermission())) return false;
    window.addEventListener('deviceorientation', this.onOrient);
    this.gyro.enabled = true;
    this.gyro.has = false;
    return true;
  }

  disableGyro(): void {
    window.removeEventListener('deviceorientation', this.onOrient);
    this.gyro.enabled = false;
  }

  /** Integrates inertia and held keys. Call every frame. */
  update(dt: number): void {
    const keyRate = 70 * dt;
    if (this.keys.has('ArrowLeft')) this.turn(-keyRate, 0);
    if (this.keys.has('ArrowRight')) this.turn(keyRate, 0);
    if (this.keys.has('ArrowUp')) this.turn(0, keyRate);
    if (this.keys.has('ArrowDown')) this.turn(0, -keyRate);
    if (this.pointers.size === 0 && (Math.abs(this.vx) > 0.01 || Math.abs(this.vy) > 0.01)) {
      this.turn(this.vx * dt * 60, this.vy * dt * 60);
      const damp = Math.exp(-dt * (this.reduced ? 9 : 4.5));
      this.vx *= damp;
      this.vy *= damp;
    }
  }

  setView(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.max(-85, Math.min(85, pitch));
  }

  private turn(dYaw: number, dPitch: number): void {
    if (this.gyro.enabled) this.gyroYawOffset += dYaw;
    else this.yaw += dYaw;
    this.pitch = Math.max(-85, Math.min(85, this.pitch + dPitch));
  }

  private zoom(delta: number): void {
    this.fov = Math.max(FOV_MIN, Math.min(FOV_MAX, this.fov + delta));
  }

  private readonly onDown = (e: PointerEvent) => {
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.vx = this.vy = 0;
    if (this.pointers.size === 2) this.pinchDist = this.distance();
  };

  private readonly onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (this.pointers.size === 2) {
      p.x = e.clientX;
      p.y = e.clientY;
      const d = this.distance();
      if (this.pinchDist > 0) this.zoom((this.pinchDist - d) * 0.12);
      this.pinchDist = d;
      return;
    }
    const k = (0.12 * this.fov) / 75;
    const dx = (e.clientX - p.x) * k;
    const dy = (e.clientY - p.y) * k;
    p.x = e.clientX;
    p.y = e.clientY;
    // Drag the world: moving the pointer right turns the view left.
    this.turn(-dx, dy);
    this.vx = -dx;
    this.vy = dy;
  };

  private readonly onUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchDist = 0;
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom(e.deltaY * 0.03);
  };

  private readonly onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (e.key.startsWith('Arrow')) {
      // Leave arrows to focused sliders/buttons that use them.
      if (t && t.getAttribute('role') === 'slider') return;
      e.preventDefault();
      this.keys.add(e.key);
    } else if (e.key === '+' || e.key === '=') this.zoom(-5);
    else if (e.key === '-' || e.key === '_') this.zoom(5);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key);
  };

  private readonly onBlur = () => {
    this.keys.clear();
    this.pointers.clear();
  };

  private readonly onOrient = (e: DeviceOrientationEvent) => {
    if (e.alpha === null) return;
    this.gyro.alpha = e.alpha;
    this.gyro.beta = e.beta ?? 0;
    this.gyro.gamma = e.gamma ?? 0;
    // screen.orientation is missing on older iOS: fall back to window.orientation.
    this.gyro.orient = screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0;
    this.gyro.has = true;
  };

  private distance(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  dispose(): void {
    this.disableGyro();
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    this.el.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
