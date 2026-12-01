import type { Mixer } from '../audio/mixer';
import type { Narration } from '../audio/narration';
import type { PiecePlayer } from '../audio/piece-player';
import { STEM_KINDS, type StemKind } from '../config/sound-colors';
import { noteFrequency } from '../engine/music';
import { getSynth, isSoundOn } from '../lib/sound-store';
import { announceNote, lastNote, noteHex, onNote } from './note-bus';
import { StemInk } from './stem-ink';
import type { World } from './world';

/**
 * The acts of the home page, driven by scroll (and Lenis/GSAP smoothing) and
 * by time (narration, music). One frame hook does everything in two phases:
 * read all layout first, then write — never interleaved.
 *
 *   I    Silence   — the phrase appears word by word with the narration.
 *   II   My world  — the piece advances with the scroll; stems paint the fluid.
 *   III  Physics   — scroll or slider walks the 12 notes: physics vs. Marcus.
 *   IV   Your turn — a slow listening pulse (entry point for name painting).
 *   Rooms, credits — doors that leak their color; credits roll as the light goes out.
 */

interface Act3Note {
  midi: number;
  name: string;
  label: string;
  hz: string;
  n: number;
  thz: string;
  nm: string;
  physics: string;
  marcus: string;
  hue: number;
  verdict: 'match' | 'close' | 'different';
}

export interface ActsDeps {
  world: World;
  piece: PiecePlayer;
  narration: Narration;
  reduced: boolean;
  mixer: () => Mixer | null;
  /** Creates/resumes audio from a user gesture (transport button). */
  ensureAudio: () => void;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const LISTEN = [57, 60, 62, 64, 67];

export class Acts {
  private readonly d: ActsDeps;
  private readonly ink: StemInk;

  // Elements
  private silence!: HTMLElement;
  private words: HTMLElement[] = [];
  private caption: HTMLElement | null = null;
  private worldAct!: HTMLElement;
  private cues: HTMLElement[] = [];
  private cueTimes: number[] = [];
  private toggle: HTMLButtonElement | null = null;
  private toggleLabel: HTMLElement | null = null;
  private timeline: HTMLElement | null = null;
  private dots = {} as Record<StemKind, HTMLElement | null>;
  private stage: HTMLElement | null = null;
  private slider: HTMLInputElement | null = null;
  private act3Live: HTMLElement | null = null;
  private act3Fields: HTMLElement[] = [];
  private act3Swatches: HTMLElement[] = [];
  private act3Marks: HTMLElement[] = [];
  private act3Notes: Act3Note[] = [];
  private act3Verdicts: Record<string, string> = {};
  private yourTurn: HTMLElement | null = null;
  private credits: HTMLElement | null = null;
  private roll: HTMLElement | null = null;
  private liveHeads: HTMLElement[] = [];

  // State
  private wordTimes: number[] = [];
  private lit = 0;
  private narrating = false;
  private mismatch = false;
  private userPaused = false;
  private ended = false;
  private lastSeek = 0;
  private lastScrollY = 0;
  private inactiveFor = 0;
  private activeCue = -2;
  private progressPct = -1;
  private noteIndex = -1;
  private scrollIndex = -1;
  private pulseAt = 0;
  private pulseN = 0;
  private lastPlayed = false;
  private live = 0;
  private liveWritten = -1;
  private fadeTarget = 1;
  private rollH = 0;

  constructor(deps: ActsDeps) {
    this.d = deps;
    this.ink = new StemInk(deps.world);
  }

  mount(): void {
    const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
    this.silence = $('[data-act="silence"]')!;
    this.words = Array.from(this.silence.querySelectorAll<HTMLElement>('[data-phrase] .w'));
    this.caption = $('[data-caption]', this.silence);

    this.worldAct = $('[data-act="world"]')!;
    this.worldAct.classList.add('is-live');
    this.cues = Array.from(this.worldAct.querySelectorAll<HTMLElement>('[data-cues] li'));
    this.cueTimes = this.cues.map((c) => Number(c.dataset.time));
    this.toggle = $('[data-piece-toggle]', this.worldAct);
    this.toggleLabel = $('[data-piece-label]', this.worldAct);
    this.timeline = $('[data-piece-progress]', this.worldAct);
    for (const k of STEM_KINDS) this.dots[k] = $(`[data-stem-dot="${k}"]`, this.worldAct);
    this.toggle?.addEventListener('click', () => this.onToggle());

    const physics = $('[data-act="physics"]');
    if (physics) this.mountPhysics(physics);
    this.yourTurn = $('[data-act="yourturn"]');
    this.credits = $('[data-act="credits"]');
    this.roll = $('[data-credits-roll]');
    document.documentElement.classList.add('credits-live');
    this.liveHeads = this.d.reduced ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-live-type]'));
    onNote((hex) => this.liveHeads.forEach((h) => h.style.setProperty('--note-live', hex)));

    document.querySelectorAll<HTMLElement>('[data-room-note]').forEach((room) => {
      const glow = () => {
        const r = room.getBoundingClientRect();
        const midi = Number(room.dataset.roomNote);
        const s = this.d.world.scale;
        this.d.world.note(midi, r.left + r.width / 2, r.bottom - 40, 0.45, 110 * s, 0, -240 * s);
        this.d.world.ring(midi, r.left + r.width / 2, r.bottom - 40, 0.35, 1.2);
        announceNote(midi);
      };
      room.addEventListener('pointerenter', glow);
      room.addEventListener('focus', glow);
    });

    const measure = () => (this.rollH = this.roll?.offsetHeight ?? 0);
    measure();
    window.addEventListener('resize', measure, { passive: true });
    this.lastScrollY = window.scrollY;
  }

  /** Every frame (world clock). Read layout, then write. */
  frame = (dt: number, t: number): void => {
    const vh = window.innerHeight;
    const sy = window.scrollY;
    const dy = sy - this.lastScrollY;
    this.lastScrollY = sy;
    const rSilence = this.silence.getBoundingClientRect();
    const rWorld = this.worldAct.getBoundingClientRect();
    const rStage = this.stage?.getBoundingClientRect();
    const rTurn = this.yourTurn?.getBoundingClientRect();
    const rCredits = this.credits?.getBoundingClientRect();
    const mixer = this.d.mixer();
    const level = mixer ? mixer.level() : 0;

    this.actSilence(rSilence, vh);
    this.actWorld(dt, t, rWorld, vh, dy);
    if (rStage) this.actPhysics(rStage, vh);
    if (rTurn) this.actYourTurn(t, rTurn, vh);
    if (rCredits) this.actCredits(rCredits, vh);
    this.livingType(dt, level);
  };

  /* ───────────────────────── I · Silence ───────────────────────── */

  /** After the gate: Marcus speaks, the phrase appears word by word. */
  async beginNarration(): Promise<void> {
    const n = this.d.narration;
    await n.load();
    const words = n.words();
    const fromVtt = words.map((w) => norm(w.w));
    const inDom = this.words.map((w) => norm(w.textContent ?? ''));
    this.mismatch = fromVtt.join(' ') !== inDom.join(' ');
    if (!this.mismatch) this.wordTimes = words.map((w) => w.t);
    else {
      // Captions differ from the phrase: spread the words over the narration, show captions.
      const end = Math.max(4, n.duration || this.words.length * 0.45);
      this.wordTimes = this.words.map((_, i) => 0.6 + (i / Math.max(1, this.words.length)) * (end - 0.6));
    }
    if (this.d.reduced) {
      this.revealAll();
      n.play(this.d.mixer());
      return;
    }
    this.silence.classList.add('is-narrating');
    this.narrating = true;
    this.lit = 0;
    n.play(this.d.mixer());
  }

  revealAll(): void {
    this.words.forEach((w) => w.classList.add('is-lit'));
    this.lit = this.words.length;
  }

  private actSilence(r: DOMRect, vh: number): void {
    if (!this.narrating) return;
    const n = this.d.narration;
    const time = n.time;
    if (r.bottom < vh * 0.25) {
      // The visitor moved on: finish the sentence at once.
      this.revealAll();
      this.narrating = false;
      n.stop();
      return;
    }
    while (this.lit < this.words.length && time >= (this.wordTimes[this.lit] ?? Infinity)) {
      const w = this.words[this.lit]!;
      w.classList.add('is-lit');
      const b = w.getBoundingClientRect();
      const s = this.d.world.scale;
      const keyword = w.classList.contains('w--note');
      const midi = keyword ? 69 : 57 + ((this.lit * 5) % 12);
      this.d.world.note(midi, b.left + b.width / 2, b.top + b.height / 2, keyword ? 0.7 : 0.05, (keyword ? 80 : 42) * s, 0, -40);
      if (keyword) {
        this.d.world.ring(midi, b.left + b.width / 2, b.top + b.height / 2, 0.6, 1.2);
        announceNote(midi);
      }
      this.lit++;
    }
    if (this.caption) {
      const cue = this.mismatch ? n.cueAt(time) : null;
      const text = cue?.text ?? '';
      if (this.caption.textContent !== text) this.caption.textContent = text;
      this.caption.hidden = !text;
    }
    if (this.lit >= this.words.length && time > n.duration + 0.4) {
      this.narrating = false;
      n.stop();
      if (this.caption) this.caption.hidden = true;
    }
  }

  /* ───────────────────────── II · My world ───────────────────────── */

  private onToggle(): void {
    const p = this.d.piece;
    this.d.ensureAudio();
    if (p.playing) {
      this.userPaused = true;
      p.pause(0.4);
    } else {
      this.userPaused = false;
      this.ended = false;
      p.play();
    }
    this.syncToggle();
  }

  private syncToggle(): void {
    if (!this.toggle || !this.toggleLabel) return;
    const playing = this.d.piece.playing;
    const text = playing ? this.toggle.dataset.pause : this.toggle.dataset.play;
    if (this.toggleLabel.textContent !== text) this.toggleLabel.textContent = text ?? '';
    this.toggle.dataset.state = playing ? 'playing' : 'paused';
  }

  private actWorld(dt: number, t: number, r: DOMRect, vh: number, dy: number): void {
    const p = this.d.piece;
    const span = Math.max(1, r.height - vh);
    const progress = clamp01(-r.top / span);
    const active = r.top < vh * 0.35 && r.bottom > vh * 0.65;
    const near = r.top < vh && r.bottom > 0;
    const canPlay = p.ready && this.d.mixer() !== null;
    if (this.toggle && this.toggle.hidden && p.ready) this.toggle.hidden = false;

    if (canPlay) {
      const target = progress * p.duration;
      if (active) {
        this.inactiveFor = 0;
        if (this.ended && target < p.duration - 2) this.ended = false;
        if (!p.playing && !this.userPaused && !this.ended) {
          p.play(target);
        } else if (p.playing && Math.abs(dy) > 0.5) {
          // The scroll is the timeline: when it overtakes the music (or goes back), the music jumps there.
          const now = performance.now();
          const ahead = dy > 0 && target > p.time + 1.2;
          const behind = dy < 0 && target < p.time - 1.2;
          if ((ahead || behind) && now - this.lastSeek > 350) {
            this.lastSeek = now;
            p.seek(target);
          }
        }
        if (p.time >= p.duration - 0.06 && p.playing) this.ended = true;
      } else if (p.playing) {
        this.inactiveFor += dt;
        if (this.inactiveFor > 0.25) p.pause(0.9);
      }
      p.analyse(dt, t);
      this.ink.gain += ((active ? 1 : 0) - this.ink.gain) * Math.min(1, dt * 3);
      this.ink.update(dt, t, p.analysis);
    }

    if (!near) return;
    this.syncToggle();
    const time = canPlay && (p.playing || p.time > 0) ? p.time : progress * p.duration;
    let cue = -1;
    for (let i = 0; i < this.cueTimes.length; i++) if (time >= this.cueTimes[i]! - 0.2) cue = i;
    if (cue === -1 && progress < 0.02) cue = 0;
    if (cue !== this.activeCue) {
      if (this.activeCue >= 0) this.cues[this.activeCue]?.removeAttribute('data-active');
      if (cue >= 0) {
        const el = this.cues[cue]!;
        el.setAttribute('data-active', '');
        if (active) {
          const b = el.getBoundingClientRect();
          const midi = lastNote().midi;
          this.d.world.note(midi, b.left + b.width * 0.3, b.top + b.height / 2, 0.1, 200 * this.d.world.scale);
        }
      }
      this.activeCue = cue;
    }
    if (this.timeline) {
      const played = clamp01(time / p.duration);
      this.timeline.style.setProperty('--played', played.toFixed(4));
      this.timeline.style.setProperty('--target', progress.toFixed(4));
      const pct = Math.round(played * 100);
      if (pct !== this.progressPct) {
        this.progressPct = pct;
        this.timeline.setAttribute('aria-valuenow', String(pct));
      }
    }
    if (active && canPlay) {
      for (const k of STEM_KINDS) {
        const dot = this.dots[k];
        if (!dot) continue;
        const a = p.analysis[k];
        dot.style.setProperty('--lvl', a.level.toFixed(3));
        if (a.midi >= 0) dot.style.setProperty('--dot', noteHex(a.midi));
        else if (a.level > 0.02 && !dot.style.getPropertyValue('--dot')) dot.style.setProperty('--dot', lastNote().hex);
      }
    }
  }

  /* ───────────────────────── III · Physics ───────────────────────── */

  private mountPhysics(root: HTMLElement): void {
    this.stage = root.querySelector('[data-act3-stage]');
    this.slider = root.querySelector('[data-note-slider]');
    this.act3Live = root.querySelector('[data-act3-live]');
    this.act3Fields = Array.from(root.querySelectorAll<HTMLElement>('[data-f]'));
    this.act3Swatches = Array.from(root.querySelectorAll<HTMLElement>('[data-swatch]'));
    this.act3Marks = Array.from(root.querySelectorAll<HTMLElement>('[data-mark]'));
    try {
      const data = JSON.parse(root.querySelector('[data-act3-notes]')?.textContent ?? '{}') as {
        notes: Act3Note[];
        verdicts: Record<string, string>;
      };
      this.act3Notes = data.notes;
      this.act3Verdicts = data.verdicts;
    } catch {
      this.act3Notes = [];
    }
    this.noteIndex = Number(this.slider?.value ?? 9);
    this.slider?.addEventListener('input', () => this.setNote(Number(this.slider!.value), true));
  }

  private setNote(i: number, fromSlider: boolean): void {
    const n = this.act3Notes[i];
    if (!n || i === this.noteIndex) return;
    this.noteIndex = i;
    for (const el of this.act3Fields) {
      const f = el.dataset.f!;
      let v: string;
      if (f === 'verdict') {
        v = this.act3Verdicts[n.verdict] ?? '';
        el.dataset.v = n.verdict;
      } else if (f === 'hex') v = n.marcus.toUpperCase();
      else v = String((n as unknown as Record<string, unknown>)[f] ?? '');
      if (el.textContent !== v) el.textContent = v;
    }
    for (const sw of this.act3Swatches) sw.style.setProperty('--c', sw.dataset.swatch === 'physics' ? n.physics : n.marcus);
    this.act3Marks.forEach((m, k) => m.classList.toggle('is-on', k === i));
    if (this.slider) {
      if (!fromSlider) this.slider.value = String(i);
      this.slider.setAttribute('aria-valuetext', `${n.label} — ${n.nm} nm`);
    }
    if (fromSlider && this.act3Live) this.act3Live.textContent = `${n.label}: ${n.nm} nm. ${this.act3Verdicts[n.verdict] ?? ''}`;

    // Light: physics on the left, Marcus on the right.
    const w = this.d.world;
    const s = w.scale;
    const y = w.height * 0.46;
    w.inkHex(n.physics, w.width * 0.24, y, 0.5, 100 * s);
    w.ringHex(n.physics, w.width * 0.24, y, 0.4, 1);
    w.note(n.midi, w.width * 0.76, y, 0.5, 100 * s);
    w.ring(n.midi, w.width * 0.76, y, 0.4, 1);
    announceNote(n.midi);
    if (isSoundOn()) getSynth()?.play(noteFrequency(n.midi % 12, 4), { velocity: 0.35, hold: 0.3 });
  }

  private actPhysics(r: DOMRect, vh: number): void {
    if (r.top > vh || r.bottom < 0) return;
    const pinned = r.height > vh * 1.5;
    const p = pinned ? clamp01(-r.top / (r.height - vh)) : clamp01((vh - r.top) / (r.height + vh));
    const i = Math.min(11, Math.floor(p * 12));
    if (i !== this.scrollIndex) {
      this.scrollIndex = i;
      this.setNote(i, false);
    }
  }

  /* ───────────────────────── IV · Your turn ───────────────────────── */

  private actYourTurn(t: number, r: DOMRect, vh: number): void {
    if (r.top > vh * 0.6 || r.bottom < vh * 0.4) return;
    if (this.yourTurn?.dataset.state !== 'idle') return;
    if (t - this.pulseAt < 3.2) return;
    this.pulseAt = t;
    const w = this.d.world;
    const midi = LISTEN[this.pulseN++ % LISTEN.length]! + 12;
    w.ring(midi, w.width / 2, w.height * 0.5, 0.35, 1.8);
    w.note(midi, w.width / 2, w.height * 0.5, 0.1, 64 * w.scale);
  }

  /* ───────────────────────── Credits ───────────────────────── */

  private actCredits(r: DOMRect, vh: number): void {
    if (r.top > vh || r.bottom < 0) {
      if (this.fadeTarget !== 1 && r.top > vh) {
        this.fadeTarget = 1;
        this.d.world.setFade(1, 1);
      }
      return;
    }
    const p = clamp01(-r.top / Math.max(1, r.height - vh));
    if (this.roll) {
      const start = vh * 0.5 + this.rollH * 0.5;
      const end = -this.rollH * 0.5 + 80;
      this.roll.style.setProperty('--roll', `${(start + (end - start) * p).toFixed(1)}px`);
    }
    const fade = 1 - 0.97 * smooth(0.4, 0.96, p);
    if (Math.abs(fade - this.fadeTarget) > 0.01) {
      this.fadeTarget = fade;
      this.d.world.setFade(fade, 0.5);
    }
    if (p > 0.9 && !this.lastPlayed) {
      this.lastPlayed = true;
      // The last note of the piece: A3. It stays while the light goes out.
      const w = this.d.world;
      w.note(57, w.width / 2, w.height / 2, 0.8, 120 * w.scale);
      w.ring(57, w.width / 2, w.height / 2, 0.7, 1.6);
      announceNote(57);
      if (isSoundOn()) getSynth()?.play(noteFrequency('A', 3), { velocity: 0.7, hold: 2.4, force: true });
    } else if (p < 0.6) this.lastPlayed = false;
  }

  /* ───────────────────────── Living type ───────────────────────── */

  private livingType(dt: number, level: number): void {
    if (!this.liveHeads.length) return;
    const target = Math.min(1, level * 5.5);
    const k = 1 - Math.exp(-dt / (target > this.live ? 0.05 : 0.35));
    this.live += (target - this.live) * k;
    if (Math.abs(this.live - this.liveWritten) < 0.01) return;
    this.liveWritten = this.live;
    const v = this.live.toFixed(3);
    for (const h of this.liveHeads) h.style.setProperty('--live', v);
  }
}
