import { NOTE_NAMES } from '../config/synesthesia-map';
import { noteFrequency } from '../engine/music';
import { dirFromYawPitch } from './geometry';
import type { Timeline } from './timeline';
import type { SpaceEvent } from './types';

/**
 * Placeholder for scenes without a hosted recording yet ("metro-procedural"):
 * - `paintEquirect`: a stylized, brand-free 360° platform (equirectangular).
 * - `ProceduralSoundscape`: a Timeline that synthesizes each event's sound and
 *   places it in 3D with HRTF panners, so turning your head moves the sound.
 */

export function paintEquirect(canvas: HTMLCanvasElement): void {
  const W = (canvas.width = 2048);
  const H = (canvas.height = 1024);
  const c = canvas.getContext('2d')!;
  // u = 0.5 + yaw/360, v = 0.5 − pitch/180 (yaw 0 is the initial view, center of the image).
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#05060a');
  g.addColorStop(0.45, '#0b0d14');
  g.addColorStop(0.56, '#121318');
  g.addColorStop(1, '#050505');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  // Ceiling light rows (fluorescent tubes), dimmer towards the poles.
  for (const v of [0.18, 0.27, 0.34]) {
    for (let i = 0; i < 24; i++) {
      const x = (i + 0.5) * (W / 24);
      c.fillStyle = `rgba(220,230,255,${0.55 - Math.abs(v - 0.3)})`;
      c.fillRect(x - 26, v * H, 52, 5);
      const glow = c.createRadialGradient(x, v * H, 0, x, v * H, 70);
      glow.addColorStop(0, 'rgba(200,215,255,0.10)');
      glow.addColorStop(1, 'rgba(200,215,255,0)');
      c.fillStyle = glow;
      c.fillRect(x - 70, v * H - 70, 140, 140);
    }
  }

  // Track pit in front (yaw −72…72) and the yellow safety line.
  c.fillStyle = '#030304';
  c.fillRect(W * 0.3, H * 0.55, W * 0.4, H * 0.07);
  c.fillStyle = 'rgba(255,210,63,0.75)';
  c.fillRect(W * 0.3, H * 0.545, W * 0.4, 4);
  // Rails.
  c.fillStyle = 'rgba(160,170,190,0.35)';
  c.fillRect(W * 0.3, H * 0.585, W * 0.4, 2);
  c.fillRect(W * 0.3, H * 0.605, W * 0.4, 2);

  // Tunnel mouths left (yaw −90) and right (yaw +90).
  for (const u of [0.25, 0.75]) {
    const x = u * W;
    c.fillStyle = '#010101';
    c.beginPath();
    c.ellipse(x, H * 0.53, 120, 105, 0, Math.PI, 0);
    c.fillRect(x - 120, H * 0.53, 240, H * 0.09);
    c.fill();
    c.strokeStyle = 'rgba(255,120,40,0.35)';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(x, H * 0.53, 124, 109, 0, Math.PI, 0);
    c.stroke();
  }

  // Wall behind the viewer (yaw ±180): tiled, with a bench and abstract posters.
  for (const [u0, u1] of [
    [0, 0.2],
    [0.8, 1],
  ] as const) {
    c.fillStyle = '#14161d';
    c.fillRect(u0 * W, H * 0.36, (u1 - u0) * W, H * 0.2);
    c.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let y = H * 0.36; y < H * 0.56; y += 18) {
      c.beginPath();
      c.moveTo(u0 * W, y);
      c.lineTo(u1 * W, y);
      c.stroke();
    }
  }
  const posters: [number, string][] = [
    [0.06, '#3d2fe0'],
    [0.13, '#ffb347'],
    [0.87, '#b450ff'],
    [0.94, '#2fd6c4'],
  ];
  for (const [u, col] of posters) {
    c.fillStyle = col;
    c.globalAlpha = 0.18;
    c.fillRect(u * W - 40, H * 0.39, 80, 110);
    c.globalAlpha = 1;
  }
  c.fillStyle = '#1b1d24';
  c.fillRect(0.02 * W, H * 0.53, 0.07 * W, 10);
  c.fillRect(0.91 * W, H * 0.53, 0.07 * W, 10);

  // Floor tiles (perspective-ish lines towards the nadir).
  c.strokeStyle = 'rgba(255,255,255,0.035)';
  for (let y = H * 0.64; y < H; y += 26) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * W;
    c.beginPath();
    c.moveTo(x, H * 0.64);
    c.lineTo(x, H);
    c.stroke();
  }
}

interface Playing {
  stop(when?: number): void;
}

const MAX_LOOK = 0.3; // seconds of lookahead

/** Synthesized, spatialized soundscape that loops over `duration`. */
export class ProceduralSoundscape implements Timeline {
  readonly duration: number;
  private ctx: AudioContext;
  private out: AudioNode;
  private events: SpaceEvent[] = [];
  private noise: AudioBuffer;
  private playing = false;
  private startCtx = 0; // ctx time at which timeline time 0 of loop 0 happened
  private pausedAt = 0;
  private scheduled = new Set<number>();
  private active: Playing[] = [];
  private room: Playing | null = null;
  private tmp = { x: 0, y: 0, z: 0 };

  constructor(ctx: AudioContext, out: AudioNode, events: SpaceEvent[], duration: number) {
    this.ctx = ctx;
    this.out = out;
    this.duration = duration;
    this.setEvents(events);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setEvents(events: SpaceEvent[]): void {
    this.events = [...events].sort((a, b) => a.start - b.start);
    if (this.playing) this.seek(this.currentTime);
  }

  get paused() {
    return !this.playing;
  }

  get currentTime(): number {
    if (!this.playing) return this.pausedAt;
    const t = this.ctx.currentTime - this.startCtx;
    return ((t % this.duration) + this.duration) % this.duration;
  }

  async play(): Promise<void> {
    if (this.playing) return;
    if (this.ctx.state !== 'running') await this.ctx.resume();
    this.playing = true;
    this.startCtx = this.ctx.currentTime - this.pausedAt;
    this.scheduled.clear();
    this.room = this.roomTone();
    this.resumeInProgress(this.pausedAt);
  }

  pause(): void {
    if (!this.playing) return;
    this.pausedAt = this.currentTime;
    this.playing = false;
    this.stopAll();
  }

  seek(t: number): void {
    const target = Math.max(0, Math.min(this.duration - 0.01, t));
    if (!this.playing) {
      this.pausedAt = target;
      return;
    }
    this.stopAll();
    this.startCtx = this.ctx.currentTime - target;
    this.scheduled.clear();
    this.room = this.roomTone();
    this.resumeInProgress(target);
  }

  /** Call every frame: schedules upcoming events and steers the listener with the camera. */
  tick(forward: { x: number; y: number; z: number }, up: { x: number; y: number; z: number }): void {
    const L = this.ctx.listener;
    if (L.forwardX) {
      L.forwardX.value = forward.x;
      L.forwardY.value = forward.y;
      L.forwardZ.value = forward.z;
      L.upX.value = up.x;
      L.upY.value = up.y;
      L.upZ.value = up.z;
    } else {
      // Older Firefox/Safari: legacy API (no AudioParams on the listener).
      const legacy = L as unknown as { setOrientation?: (...a: number[]) => void };
      legacy.setOrientation?.(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
    if (!this.playing) return;
    const abs = this.ctx.currentTime - this.startCtx;
    const loop = Math.floor(abs / this.duration);
    for (let k = loop; k <= loop + 1; k++) {
      for (let i = 0; i < this.events.length; i++) {
        const e = this.events[i]!;
        const at = k * this.duration + e.start;
        const key = k * 10000 + i;
        if (at >= abs && at < abs + MAX_LOOK && !this.scheduled.has(key)) {
          this.scheduled.add(key);
          this.startEvent(e, this.startCtx + at, 0);
        }
      }
    }
    if (this.active.length > 64) this.active.splice(0, this.active.length - 64);
  }

  private resumeInProgress(t: number): void {
    const loop = Math.floor((this.ctx.currentTime - this.startCtx) / this.duration);
    this.events.forEach((e, i) => {
      if (e.start <= t && t < e.end) {
        this.scheduled.add(loop * 10000 + i);
        this.startEvent(e, this.ctx.currentTime + 0.02, t - e.start);
      }
    });
  }

  private stopAll(): void {
    const now = this.ctx.currentTime;
    this.active.forEach((p) => p.stop(now));
    this.active = [];
    this.room?.stop(now);
    this.room = null;
  }

  private panner(e: SpaceEvent): PannerNode {
    const d = dirFromYawPitch(e.direction.yaw, e.direction.pitch, this.tmp);
    const p = new PannerNode(this.ctx, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: 1,
      positionX: d.x * 2,
      positionY: d.y * 2,
      positionZ: d.z * 2,
    });
    p.connect(this.out);
    return p;
  }

  private noiseSource(): AudioBufferSourceNode {
    return new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true, loopStart: Math.random() });
  }

  /** Low room tone so the lows never go fully silent (feeds the deep background particles). */
  private roomTone(): Playing {
    const src = this.noiseSource();
    const lp = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 180 });
    const g = new GainNode(this.ctx, { gain: 0.05 });
    src.connect(lp).connect(g).connect(this.out);
    src.start();
    return { stop: (w) => src.stop(w) };
  }

  /** Synthesizes one event starting at ctx time `when`, `offset` seconds into it. */
  private startEvent(e: SpaceEvent, when: number, offset: number): void {
    const dur = Math.max(0.1, e.end - e.start - offset);
    const end = when + dur;
    const out = this.panner(e);
    const level = 0.25 + 0.75 * e.intensity;
    /** Continuous sources: started at `when`, stopped at the event end. */
    const nodes: AudioScheduledSourceNode[] = [];
    /** Short bursts (clacks, steps, notes) that schedule their own start/stop. */
    const bursts: AudioScheduledSourceNode[] = [];
    const ctx = this.ctx;
    const env = new GainNode(ctx, { gain: 0 });
    env.connect(out);
    const fadeIn = Math.min(0.4, dur / 4);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(level, when + fadeIn);
    env.gain.setValueAtTime(level, Math.max(when + fadeIn, end - 0.4));
    env.gain.linearRampToValueAtTime(0, end);

    switch (e.type) {
      case 'train-arrival':
      case 'train-departure': {
        const n = this.noiseSource();
        const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 120, Q: 0.7 });
        const swell = new GainNode(ctx, { gain: 0.15 });
        const arriving = e.type === 'train-arrival';
        lp.frequency.setValueAtTime(arriving ? 110 : 700, when);
        lp.frequency.exponentialRampToValueAtTime(arriving ? 900 : 110, end);
        swell.gain.setValueAtTime(arriving ? 0.12 : 1, when);
        swell.gain.exponentialRampToValueAtTime(arriving ? 1 : 0.1, end);
        n.connect(lp).connect(swell).connect(env);
        const rumble = new OscillatorNode(ctx, { type: 'sine', frequency: 46 });
        const rg = new GainNode(ctx, { gain: 0.5 });
        rumble.connect(rg).connect(swell);
        // Wheel clacks speeding up (or slowing down).
        let t = when;
        let gap = arriving ? 0.55 : 0.18;
        while (t < end - 0.1) {
          const c = this.noiseSource();
          const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 220, Q: 2 });
          const cg = new GainNode(ctx, { gain: 0 });
          cg.gain.setValueAtTime(0.6, t);
          cg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
          c.connect(bp).connect(cg).connect(swell);
          c.start(t);
          c.stop(t + 0.1);
          bursts.push(c);
          t += gap;
          gap = arriving ? Math.max(0.16, gap * 0.94) : Math.min(0.6, gap * 1.06);
        }
        nodes.push(n, rumble);
        break;
      }
      case 'train-brakes': {
        for (const f of [2870, 3420, 4150]) {
          const o = new OscillatorNode(ctx, { type: 'sine', frequency: f });
          const lfo = new OscillatorNode(ctx, { type: 'sine', frequency: 5 + Math.random() * 3 });
          const depth = new GainNode(ctx, { gain: 18 });
          lfo.connect(depth).connect(o.frequency);
          const g = new GainNode(ctx, { gain: 0.09 });
          o.connect(g).connect(env);
          nodes.push(o, lfo);
        }
        const hiss = this.noiseSource();
        const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 4500 });
        const hg = new GainNode(ctx, { gain: 0.12 });
        hiss.connect(hp).connect(hg).connect(env);
        nodes.push(hiss);
        break;
      }
      case 'door-chime': {
        const base = noteFrequency(e.note ?? 'E', e.octave ?? 5);
        [base, base * 0.8].forEach((f, k) => {
          const t = when + k * 0.55;
          if (t >= end) return;
          const o = new OscillatorNode(ctx, { type: 'sine', frequency: f });
          const g = new GainNode(ctx, { gain: 0 });
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.5, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
          o.connect(g).connect(env);
          o.start(t);
          o.stop(t + 1.5);
          bursts.push(o);
        });
        break;
      }
      case 'voice':
      case 'crowd':
      case 'announcement': {
        // Babble: buzzy sources through moving vowel formants, in syllables.
        for (const f0 of e.type === 'crowd' ? [110, 150, 190, 230] : [118, 205]) {
          const o = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f0 });
          const f1 = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 700, Q: 6 });
          const f2 = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1200, Q: 8 });
          const syl = new GainNode(ctx, { gain: 0 });
          const mix = new GainNode(ctx, { gain: 0.35 });
          o.connect(f1).connect(syl);
          o.connect(f2).connect(syl);
          syl.connect(mix).connect(env);
          let t = when + Math.random() * 0.3;
          while (t < end) {
            const len = 0.09 + Math.random() * 0.2;
            syl.gain.setValueAtTime(0, t);
            syl.gain.linearRampToValueAtTime(0.8, t + 0.03);
            syl.gain.linearRampToValueAtTime(0, t + len);
            f1.frequency.setValueAtTime(300 + Math.random() * 600, t);
            f2.frequency.setValueAtTime(900 + Math.random() * 1400, t);
            o.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.25), t);
            t += len + (Math.random() < 0.25 ? 0.35 : 0.04);
          }
          nodes.push(o);
        }
        break;
      }
      case 'footsteps': {
        let t = when;
        let k = 0;
        while (t < end) {
          const s = this.noiseSource();
          const bp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: k % 2 ? 1300 : 1600, Q: 1.2 });
          const g = new GainNode(ctx, { gain: 0 });
          g.gain.setValueAtTime(0.9, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
          s.connect(bp).connect(g).connect(env);
          s.start(t);
          s.stop(t + 0.08);
          bursts.push(s);
          t += 0.52 + (k++ % 2) * 0.04;
        }
        break;
      }
      case 'music': {
        // A plucked pentatonic arpeggio around the event's note.
        const root = NOTE_NAMES.indexOf(e.note ?? 'A');
        const oct = e.octave ?? 3;
        const steps = [0, 3, 7, 12, 10, 7, 5, 3];
        let t = when;
        let i = 0;
        while (t < end - 0.1) {
          const semis = root + steps[i % steps.length]!;
          const f = noteFrequency(semis % 12, oct + Math.floor(semis / 12));
          const o = new OscillatorNode(ctx, { type: 'triangle', frequency: f });
          const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: f * 6 });
          const g = new GainNode(ctx, { gain: 0 });
          g.gain.setValueAtTime(0.45, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
          o.connect(lp).connect(g).connect(env);
          o.start(t);
          o.stop(t + 1);
          bursts.push(o);
          t += 0.3;
          i++;
        }
        break;
      }
      case 'ambience':
      default: {
        const n = this.noiseSource();
        const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 400 });
        n.connect(lp).connect(env);
        nodes.push(n);
      }
    }

    for (const n of nodes) {
      n.start(when);
      n.stop(end + 0.05);
    }
    this.active.push({
      stop: (w = ctx.currentTime) => {
        env.gain.cancelScheduledValues(w);
        env.gain.setValueAtTime(env.gain.value, w);
        env.gain.linearRampToValueAtTime(0, w + 0.05);
        for (const n of [...nodes, ...bursts]) {
          try {
            n.stop(w + 0.06);
          } catch {
            /* not started yet in some engines — harmless */
          }
        }
      },
    });
  }
}
