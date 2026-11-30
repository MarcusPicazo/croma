import { STEM_KINDS, STEM_STYLES, type StemKind } from '../config/sound-colors';
import type { StemAnalysis } from '../audio/piece-player';
import { announceNote } from './note-bus';
import type { World } from './world';

/**
 * StemInk — turns the live analysis of each stem into light, by shape
 * (see STEM_STYLES in src/config/sound-colors.ts):
 *
 *   bass → pool    large slow stains rising from the bottom
 *   voice → ribbon silky continuous ribbon following the melody (height = pitch)
 *   keys → drop    crisp drop + one ring accent (x = pitch)
 *   percussion → spark  brief sparks and a small burst of particles
 *   pads → mist    wide soft haze
 *
 * Deterministic pseudo-random placement, no allocations per frame.
 */
export class StemInk {
  /** 0–1: how much of the piece is allowed into the light (act envelope). */
  gain = 1;
  private readonly world: World;
  private seed = 9;
  private lastNote: Record<StemKind, number> = { bass: 45, voice: 69, keys: 69, percussion: 81, pads: 57 };
  private lastInject: Record<StemKind, number> = { bass: 0, voice: 0, keys: 0, percussion: 0, pads: 0 };
  private ribbonY = -1;
  private ribbonX = -1;
  private ribbonPhase = 0;

  constructor(world: World) {
    this.world = world;
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  update(dt: number, t: number, analysis: Record<StemKind, StemAnalysis>): void {
    if (this.gain <= 0.01) return;
    for (const kind of STEM_KINDS) {
      const a = analysis[kind];
      if (a.midi >= 0) this.lastNote[kind] = Math.round(a.midi);
    }
    // Colorless stems borrow the last melodic note.
    this.lastNote.percussion = (this.lastNote.keys % 12) + 72;

    const W = this.world.width;
    const H = this.world.height;
    const s = this.world.scale;
    const g = this.gain;

    for (const kind of STEM_KINDS) {
      const a = analysis[kind];
      const st = STEM_STYLES[kind];
      if (a.db < st.gate) {
        if (kind === 'voice') this.ribbonY = -1;
        continue;
      }
      const midi = this.lastNote[kind];
      const since = t - this.lastInject[kind];
      switch (st.shape) {
        case 'pool': {
          if (!a.onset) break;
          const x = W * (0.15 + 0.7 * this.rand());
          const amount = st.intensity * g * Math.min(1.6, 0.5 + a.level);
          this.world.note(midi, x, H * 1.02, amount, st.radius * s, (this.rand() - 0.5) * 40, -st.force * s * (0.8 + 0.4 * a.level));
          this.lastInject[kind] = t;
          break;
        }
        case 'ribbon': {
          if (since < st.interval) break;
          this.lastInject[kind] = t;
          this.ribbonPhase += dt * 0.35;
          const pitch = a.midi >= 0 ? a.midi : midi;
          const targetY = H * (0.8 - 0.6 * Math.min(1, Math.max(0, (pitch - 52) / 30)));
          const targetX = W * (0.5 + 0.34 * Math.sin(this.ribbonPhase) * Math.cos(this.ribbonPhase * 0.37));
          if (this.ribbonY < 0) {
            this.ribbonY = targetY;
            this.ribbonX = targetX;
          }
          const px = this.ribbonX;
          const py = this.ribbonY;
          this.ribbonX += (targetX - this.ribbonX) * 0.08;
          this.ribbonY += (targetY - this.ribbonY) * 0.12;
          const vx = (this.ribbonX - px) / Math.max(dt, since);
          const vy = (this.ribbonY - py) / Math.max(dt, since);
          const len = Math.hypot(vx, vy) || 1;
          const f = st.force * s;
          this.world.note(midi, this.ribbonX, this.ribbonY, st.intensity * g * (0.4 + a.level), st.radius * s, (vx / len) * f, (vy / len) * f, st.whiten);
          break;
        }
        case 'drop': {
          if (!a.onset) break;
          this.lastInject[kind] = t;
          const x = W * (0.1 + 0.8 * Math.min(1, Math.max(0, (midi - 48) / 48)));
          const y = H * (0.3 + 0.4 * this.rand());
          this.world.note(midi, x, y, st.intensity * g, st.radius * s, 0, -st.force * s, st.whiten);
          this.world.ring(midi, x, y, 0.28 * g, 0.7 + 0.3 * s);
          announceNote(midi);
          break;
        }
        case 'spark': {
          if (!a.onset) break;
          this.lastInject[kind] = t;
          const x = W * (0.12 + 0.76 * this.rand());
          const y = H * (0.2 + 0.6 * this.rand());
          const n = 3 + Math.floor(this.rand() * 3);
          for (let i = 0; i < n; i++) {
            const ang = this.rand() * Math.PI * 2;
            const sp = st.force * s * (0.5 + this.rand());
            this.world.note(midi, x, y, st.intensity * g * 0.35, st.radius * s, Math.cos(ang) * sp, Math.sin(ang) * sp, st.whiten);
          }
          this.world.spark(midi, x, y, 0.55 * g, 5 * s, st.whiten);
          break;
        }
        case 'mist': {
          if (since < st.interval) break;
          this.lastInject[kind] = t;
          const x = W * (0.1 + 0.8 * this.rand());
          const y = H * (0.15 + 0.55 * this.rand());
          this.world.note(midi, x, y, st.intensity * g * (0.4 + a.level * 2), st.radius * s, (this.rand() - 0.5) * st.force, (this.rand() - 0.5) * st.force);
          break;
        }
      }
    }
  }
}
