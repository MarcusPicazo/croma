import * as THREE from 'three';
import { hexToRgb, srgbToLinear } from '../engine/color';
import { FlashGuard } from '../experience/flash-guard';
import { SpaceAudio } from './audio';
import { captionFor, type CaptionWords } from './captions';
import { LookControls } from './controls';
import { bandColor, bandIndex, BANDS, resolveStyle } from './event-style';
import { DEG, dirFromYawPitch, yawPitchFromDir } from './geometry';
import { paintEquirect, ProceduralSoundscape } from './procedural';
import { PARTICLE_FRAG, PARTICLE_VERT, PULSE_FRAG, PULSE_VERT, SPHERE_FRAG, SPHERE_VERT } from './shaders';
import { VideoTimeline, type Timeline } from './timeline';
import type { Lang, SpaceEvent, SpaceScene } from './types';

export type SpaceSource = { kind: 'video'; url: string } | { kind: 'procedural' };

export interface SpacePlayerOptions {
  container: HTMLElement;
  scene: SpaceScene;
  source: SpaceSource;
  lang: Lang;
  captionWords: CaptionWords;
  reducedMotion: boolean;
  /** Editor: faint markers at every event + highlighted selection. */
  editor?: boolean;
  onTime?: (t: number, duration: number, paused: boolean) => void;
  onCaptions?: (lines: string[]) => void;
  onLoading?: (state: 'loading' | 'ready' | 'error') => void;
  onLowPower?: () => void;
  onXrChange?: (presenting: boolean) => void;
}

const SPHERE_R = 50;
const PULSE_R = 30;
const POOL = 56;
const SHAPES = { rings: 0, glow: 1, sparkle: 2, burst: 3 } as const;
/** Per shape: base spawn interval (s), life (s), quad size (world units), jitter (deg). */
const SHAPE_TIMING = {
  rings: { every: 0.6, life: 2.6, size: 18, jitter: 0 },
  glow: { every: 1.1, life: 2.4, size: 14, jitter: 2 },
  sparkle: { every: 0.32, life: 1.3, size: 12, jitter: 7 },
  burst: { every: 0.9, life: 1.5, size: 15, jitter: 0 },
} as const;

interface RuntimeEvent {
  e: SpaceEvent;
  color: THREE.Vector3; // linear rgb
  css: string;
  shape: keyof typeof SHAPE_TIMING;
  band: number;
  dir: THREE.Vector3;
  nextSpawn: number;
  level: number;
}

interface Pulse {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  born: number;
  life: number;
  alive: boolean;
}

const linear = (hex: string, out: THREE.Vector3) => {
  const [r, g, b] = hexToRgb(hex);
  return out.set(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b));
};

/**
 * Synesthetic Spaces player (three.js). Framework-agnostic: the React UI
 * drives it through this API. Loaded with a dynamic import so three.js never
 * touches the rest of the site.
 */
export class SpacePlayer {
  readonly scene: SpaceScene;
  private opts: SpacePlayerOptions;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;
  private world = new THREE.Scene();
  private sphereMat: THREE.ShaderMaterial;
  private texture: THREE.Texture;
  private video: HTMLVideoElement | null = null;
  private audio: SpaceAudio;
  private soundscape: ProceduralSoundscape | null = null;
  private timeline!: Timeline;
  private controls: LookControls;
  private events: RuntimeEvent[] = [];
  private pulses: Pulse[] = [];
  private particles: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private markers: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | null = null;
  private guard = new FlashGuard();
  private lastFrame = 0;
  private indicatorEls: HTMLDivElement[] = [];
  private mix = 1;
  private solo = false;
  private lastUi = 0;
  private lastCaption = '';
  private wasPlaying = false;
  private fpsEma = 1 / 60;
  private slow = 0;
  private quality: number;
  private lowPower = false;
  private disposed = false;
  private ro: ResizeObserver;
  // Scratch objects (no allocations in the frame loop).
  private v = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private up = new THREE.Vector3();
  private qInv = new THREE.Quaternion();
  private euler = new THREE.Euler();
  private qGyro = new THREE.Quaternion();
  private qX = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // −90° about X
  private qZ = new THREE.Quaternion();
  private qYaw = new THREE.Quaternion();
  private zAxis = new THREE.Vector3(0, 0, 1);
  private yAxis = new THREE.Vector3(0, 1, 0);
  private tmp = { x: 0, y: 0, z: 0 };

  private constructor(opts: SpacePlayerOptions) {
    this.opts = opts;
    this.scene = opts.scene;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.quality = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.quality);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shaders handle display space
    this.renderer.xr.enabled = true;
    this.renderer.domElement.className = 'sp-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    opts.container.prepend(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 200);
    this.camera.rotation.order = 'YXZ';

    // Video / placeholder sphere (inside-out). Rotated so u = 0.5 faces yaw 0 (−Z).
    if (opts.source.kind === 'video') {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.playsInline = true;
      video.loop = true;
      video.preload = 'auto';
      video.src = opts.source.url;
      video.setAttribute('playsinline', '');
      this.video = video;
      this.texture = new THREE.VideoTexture(video);
    } else {
      const canvas = document.createElement('canvas');
      paintEquirect(canvas);
      this.texture = new THREE.CanvasTexture(canvas);
    }
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.sphereMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.texture }, uDim: { value: 1 }, uDesat: { value: 0 } },
      vertexShader: SPHERE_VERT,
      fragmentShader: SPHERE_FRAG,
      depthWrite: false,
    });
    const geo = new THREE.SphereGeometry(SPHERE_R, 64, 32);
    geo.scale(-1, 1, 1);
    const sphere = new THREE.Mesh(geo, this.sphereMat);
    sphere.rotation.y = -Math.PI / 2;
    sphere.renderOrder = 0;
    this.world.add(sphere);

    // Pulse pool (additive quads facing the viewer).
    const quad = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Vector3(1, 1, 1) },
          uAge: { value: 0 },
          uLife: { value: 1 },
          uAmp: { value: 0 },
          uMix: { value: 1 },
          uSeed: { value: Math.random() },
          uShape: { value: 0 },
          uExposure: { value: 1.5 },
        },
        vertexShader: PULSE_VERT,
        fragmentShader: PULSE_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(quad, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.world.add(mesh);
      this.pulses.push({ mesh, born: 0, life: 1, alive: false });
    }

    this.particles = this.makeParticles(opts.reducedMotion ? 160 : mobile ? 380 : 640);
    this.world.add(this.particles);

    // Edge indicators for important sounds outside the view.
    for (let i = 0; i < 4; i++) {
      const d = document.createElement('div');
      d.className = 'sp-indicator';
      d.setAttribute('aria-hidden', 'true');
      opts.container.appendChild(d);
      this.indicatorEls.push(d);
    }

    this.audio = new SpaceAudio();
    this.controls = new LookControls(this.renderer.domElement, {
      yaw: opts.scene.meta.initialView.yaw,
      pitch: opts.scene.meta.initialView.pitch,
      reducedMotion: opts.reducedMotion,
    });
    this.setEvents(opts.scene.events);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(opts.container);
    this.resize();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.renderer.xr.addEventListener('sessionstart', () => opts.onXrChange?.(true));
    this.renderer.xr.addEventListener('sessionend', () => opts.onXrChange?.(false));
  }

  /** Creates the player; call from the user's "Enter" gesture (audio + video autoplay). */
  static async create(opts: SpacePlayerOptions): Promise<SpacePlayer> {
    const p = new SpacePlayer(opts);
    await p.start();
    return p;
  }

  private async start(): Promise<void> {
    const ctx = await this.audio.resume();
    if (this.video) {
      const video = this.video;
      this.opts.onLoading?.('loading');
      this.timeline = new VideoTimeline(video, this.scene.meta.duration);
      video.addEventListener('canplay', () => this.opts.onLoading?.('ready'), { once: true });
      video.addEventListener('error', () => this.opts.onLoading?.('error'), { once: true });
      await this.audio.connectVideo(video, this.scene.meta.video.audio);
      try {
        await video.play();
      } catch {
        /* autoplay refused: the UI's play button will start it */
      }
    } else {
      this.soundscape = new ProceduralSoundscape(ctx, this.audio.input, this.scene.events, this.scene.meta.duration);
      this.timeline = this.soundscape;
      this.opts.onLoading?.('ready');
      await this.soundscape.play();
    }
    this.lastFrame = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  // ───────────────────────────── Public API ─────────────────────────────

  get currentTime() {
    return this.timeline.currentTime;
  }
  get duration() {
    return this.timeline.duration;
  }
  get paused() {
    return this.timeline.paused;
  }
  get isLowPower() {
    return this.lowPower;
  }

  play() {
    return this.timeline.play();
  }
  pause() {
    this.timeline.pause();
  }
  seek(t: number) {
    this.timeline.seek(t);
    for (const r of this.events) r.nextSpawn = 0;
  }

  /** 0 = plain 360 video … 1 = Marcus's full perception. */
  setMix(m: number) {
    this.mix = Math.max(0, Math.min(1, m));
    this.applyLook();
  }

  /** "Synesthesia only": the video fades almost to black. */
  setSolo(on: boolean) {
    this.solo = on;
    this.applyLook();
  }

  setEvents(events: SpaceEvent[]) {
    this.events = events.map((e) => {
      const s = resolveStyle(e);
      const dir = new THREE.Vector3();
      const d = dirFromYawPitch(e.direction.yaw, e.direction.pitch, this.tmp);
      dir.set(d.x, d.y, d.z);
      return {
        e,
        color: linear(s.color, new THREE.Vector3()),
        css: s.color,
        shape: s.shape,
        band: bandIndex(s.band),
        dir,
        nextSpawn: 0,
        level: 0,
      };
    });
    this.soundscape?.setEvents(events);
    if (this.opts.editor) this.updateMarkers(null);
  }

  /** Editor: highlight one event's marker. */
  updateMarkers(selectedId: string | null) {
    if (this.markers) {
      this.world.remove(this.markers);
      this.markers.geometry.dispose();
      this.markers.material.dispose();
    }
    const pos = new Float32Array(this.events.length * 3);
    const col = new Float32Array(this.events.length * 3);
    this.events.forEach((r, i) => {
      pos.set([r.dir.x * PULSE_R, r.dir.y * PULSE_R, r.dir.z * PULSE_R], i * 3);
      const c = new THREE.Color(r.css);
      const k = r.e.id === selectedId ? 1 : 0.55;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.markers = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.9, vertexColors: true, depthTest: false, transparent: true, opacity: 0.9 }),
    );
    this.markers.renderOrder = 3;
    this.world.add(this.markers);
  }

  /** Current view direction in the scene's yaw/pitch convention. */
  getView(): { yaw: number; pitch: number } {
    const cam = this.renderer.xr.isPresenting ? this.renderer.xr.getCamera() : this.camera;
    cam.getWorldDirection(this.v);
    return yawPitchFromDir(this.v.x, this.v.y, this.v.z);
  }

  enableGyro() {
    return this.controls.enableGyro();
  }
  disableGyro() {
    this.controls.disableGyro();
  }

  static async xrSupported(): Promise<boolean> {
    try {
      return !!(await navigator.xr?.isSessionSupported('immersive-vr'));
    } catch {
      return false;
    }
  }

  async enterVR(): Promise<void> {
    if (!navigator.xr) return;
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    await this.renderer.xr.setSession(session);
  }

  destroy(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.ro.disconnect();
    this.controls.dispose();
    this.timeline?.pause();
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
    }
    this.audio.dispose();
    this.indicatorEls.forEach((d) => d.remove());
    this.world.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | undefined;
      mat?.dispose();
    });
    this.texture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ───────────────────────────── Internals ─────────────────────────────

  private applyLook() {
    const m = this.mix;
    this.sphereMat.uniforms.uDim!.value = this.solo ? 0.04 : 1 - 0.5 * m;
    this.sphereMat.uniforms.uDesat!.value = this.solo ? 1 : 0.35 * m;
  }

  private makeParticles(count: number) {
    const pos = new Float32Array(count * 3);
    const band = new Float32Array(count);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Uniform on a sphere, biased away from the poles.
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const y = u * 0.8;
      const r = Math.sqrt(1 - y * y);
      const R = 22 + Math.random() * 8;
      pos.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
      const k = Math.random();
      band[i] = k < 0.14 ? 0 : k < 0.5 ? 1 : 2;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aBand', new THREE.BufferAttribute(band, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const colors = BANDS.map((b) => linear(bandColor(b), new THREE.Vector3()));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: new THREE.Vector3() },
        uPixelRatio: { value: this.quality },
        uMotion: { value: this.opts.reducedMotion ? 0.3 : 1 },
        uColors: { value: colors },
        uMix: { value: 1 },
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const pts = new THREE.Points(g, mat);
    pts.renderOrder = 1;
    pts.frustumCulled = false;
    return pts;
  }

  private resize() {
    const r = this.opts.container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private spawn(r: RuntimeEvent, now: number, level: number) {
    const timing = SHAPE_TIMING[r.shape];
    let amp = Math.min(1, level);
    // Photosensitivity: strong pulses are counted as flashes (≤ 3 per second).
    const v = this.guard.regulate(now, amp);
    if (v < 0) return;
    amp = v;
    let slot = this.pulses.find((p) => !p.alive);
    if (!slot) {
      slot = this.pulses.reduce((a, b) => (a.born < b.born ? a : b));
    }
    const life = timing.life * (this.opts.reducedMotion ? 1.3 : 1);
    const mesh = slot.mesh;
    const u = mesh.material.uniforms;
    u.uColor!.value.copy(r.color);
    u.uShape!.value = SHAPES[r.shape];
    u.uLife!.value = life;
    u.uAmp!.value = amp;
    u.uSeed!.value = Math.random();
    // Position: the event direction (+ jitter for scattered shapes), facing the viewer.
    const j = timing.jitter;
    const d = dirFromYawPitch(
      r.e.direction.yaw + (Math.random() - 0.5) * 2 * j,
      r.e.direction.pitch + (Math.random() - 0.5) * 2 * j,
      this.tmp,
    );
    mesh.position.set(d.x * PULSE_R, d.y * PULSE_R, d.z * PULSE_R);
    mesh.lookAt(0, 0, 0);
    const size = timing.size * (0.6 + 0.6 * r.e.intensity);
    mesh.scale.set(size, size, 1);
    mesh.visible = true;
    slot.born = now;
    slot.life = life;
    slot.alive = true;
  }

  private readonly tick = (time: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.1, Math.max(0, (time - this.lastFrame) / 1000));
    this.lastFrame = time;
    const now = time / 1000;
    const xr = this.renderer.xr.isPresenting;

    // View.
    this.controls.update(dt);
    if (!xr) {
      const g = this.controls.gyro;
      if (g.enabled && g.has) {
        this.euler.set(g.beta * DEG, g.alpha * DEG, -g.gamma * DEG, 'YXZ');
        this.qGyro.setFromEuler(this.euler).multiply(this.qX).multiply(this.qZ.setFromAxisAngle(this.zAxis, -g.orient * DEG));
        this.qYaw.setFromAxisAngle(this.yAxis, -this.controls.gyroYawOffset * DEG);
        this.camera.quaternion.copy(this.qYaw).multiply(this.qGyro);
      } else {
        this.camera.rotation.set(this.controls.pitch * DEG, -this.controls.yaw * DEG, 0, 'YXZ');
      }
      if (this.camera.fov !== this.controls.fov) {
        this.camera.fov = this.controls.fov;
        this.camera.updateProjectionMatrix();
      }
    }
    const cam = xr ? this.renderer.xr.getCamera() : this.camera;
    cam.updateMatrixWorld();

    // Audio: analysis + spatial orientation.
    this.audio.update(dt);
    this.audio.setRotation(cam.matrixWorld.elements);
    cam.getWorldDirection(this.fwd);
    this.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    this.soundscape?.tick(this.fwd, this.up);

    // Events → pulses.
    const t = this.timeline.currentTime;
    const playing = !this.timeline.paused;
    const energy = this.audio.energy;
    const slowdown = this.opts.reducedMotion ? 1.8 : 1;
    for (const r of this.events) {
      const active = t >= r.e.start && t < r.e.end;
      const level = active ? r.e.intensity * (0.35 + 0.65 * energy[r.band]!) : 0;
      r.level = level;
      if (!active || !playing || this.mix <= 0.001) continue;
      if (now >= r.nextSpawn) {
        this.spawn(r, now, level);
        r.nextSpawn = now + (SHAPE_TIMING[r.shape].every * slowdown) / (0.5 + level);
      }
    }
    for (const p of this.pulses) {
      if (!p.alive) continue;
      const age = now - p.born;
      if (age >= p.life) {
        p.alive = false;
        p.mesh.visible = false;
        continue;
      }
      const u = p.mesh.material.uniforms;
      u.uAge!.value = age;
      u.uMix!.value = this.mix;
    }

    // Background particles follow the band energies.
    const pu = this.particles.material.uniforms;
    pu.uTime!.value = now;
    (pu.uEnergy!.value as THREE.Vector3).set(energy[0]!, energy[1]!, energy[2]!);
    pu.uMix!.value = this.mix;
    this.particles.visible = this.mix > 0.001;

    if (!xr) this.updateIndicators(cam);
    this.renderer.render(this.world, this.camera);
    this.trackPerformance(dt);

    // UI callbacks (throttled).
    if (now - this.lastUi > 0.25) {
      this.lastUi = now;
      this.opts.onTime?.(t, this.timeline.duration, this.timeline.paused);
      this.updateCaptions(t);
    }
  };

  private updateIndicators(cam: THREE.Camera) {
    this.qInv.copy(cam.quaternion).invert();
    const halfV = (this.camera.fov * DEG) / 2;
    const halfH = Math.atan(Math.tan(halfV) * this.camera.aspect);
    let n = 0;
    for (const r of this.events) {
      if (n >= this.indicatorEls.length) break;
      if (r.level < 0.3 || this.mix < 0.05) continue;
      this.v.copy(r.dir).applyQuaternion(this.qInv); // camera space: −Z forward, +X right, +Y up
      const inView = this.v.z < 0 && Math.abs(Math.atan2(this.v.x, -this.v.z)) < halfH * 0.9 && Math.abs(Math.atan2(this.v.y, -this.v.z)) < halfV * 0.9;
      if (inView) continue;
      let ang = Math.atan2(this.v.y, this.v.x);
      if (Math.abs(this.v.x) < 0.05 && Math.abs(this.v.y) < 0.05) ang = -Math.PI / 2;
      const el = this.indicatorEls[n++]!;
      el.style.setProperty('--x', `${(50 + Math.cos(ang) * 47).toFixed(1)}%`);
      el.style.setProperty('--y', `${(50 - Math.sin(ang) * 45).toFixed(1)}%`);
      el.style.setProperty('--c', r.css);
      el.style.setProperty('--s', (0.4 + 0.6 * Math.min(1, r.level) * this.mix).toFixed(2));
      el.dataset.on = 'true';
    }
    for (let i = n; i < this.indicatorEls.length; i++) this.indicatorEls[i]!.dataset.on = 'false';
  }

  private updateCaptions(t: number) {
    if (!this.opts.onCaptions) return;
    const viewYaw = this.getView().yaw;
    const lines: string[] = [];
    for (const r of this.events) {
      if (t >= r.e.start && t < r.e.end) lines.push(captionFor(r.e, this.opts.lang, this.opts.captionWords, viewYaw));
    }
    const key = lines.join('|');
    if (key !== this.lastCaption) {
      this.lastCaption = key;
      this.opts.onCaptions(lines);
    }
  }

  /** Low-power mode when frames stay slow (desktop < 50 fps, phone < 28 fps). */
  private trackPerformance(dt: number) {
    if (dt <= 0) return;
    this.fpsEma += (dt - this.fpsEma) * 0.05;
    const mobile = this.quality <= 1.25;
    const limit = mobile ? 1 / 28 : 1 / 50;
    this.slow = this.fpsEma > limit ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 90 && this.quality > 0.6) {
      this.slow = 0;
      this.quality = Math.max(0.6, this.quality * 0.8);
      this.renderer.setPixelRatio(this.quality);
      this.particles.material.uniforms.uPixelRatio!.value = this.quality;
      const count = this.particles.geometry.getAttribute('position').count;
      this.particles.geometry.setDrawRange(0, Math.floor(count * 0.6));
      this.resize();
      if (!this.lowPower) {
        this.lowPower = true;
        this.opts.onLowPower?.();
      }
    }
  }

  private readonly onVisibility = () => {
    if (document.hidden) {
      this.wasPlaying = !this.timeline.paused;
      this.timeline.pause();
      this.renderer.setAnimationLoop(null);
    } else {
      this.lastFrame = performance.now();
      this.renderer.setAnimationLoop(this.tick);
      if (this.wasPlaying) void this.timeline.play();
    }
  };
}
