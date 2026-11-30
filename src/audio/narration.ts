import narration from '../content/narration.json';
import type { Mixer } from './mixer';

/**
 * Narration for act I: Marcus's voice + WebVTT captions.
 *
 * - Words get times from inline WebVTT timestamps (`<00:00:01.200>word`) when
 *   present, otherwise they are spread across their cue by length.
 * - While `audio` is null in src/content/narration.json the narration is a
 *   *silent placeholder*: the same timeline runs on a clock, so the words still
 *   appear in rhythm and nothing 404s.
 * - Music ducks while the voice speaks.
 */

export interface Cue {
  start: number;
  end: number;
  text: string;
  words: { t: number; w: string }[];
}

type Locale = 'en' | 'es';
interface NarrationEntry {
  audio: string | null;
  captions: string;
}

const CONFIG = narration as { act1: Record<Locale, NarrationEntry> };

function parseTime(s: string): number {
  const p = s.trim().split(':').map(Number);
  return p.length === 3 ? p[0]! * 3600 + p[1]! * 60 + p[2]! : p[0]! * 60 + p[1]!;
}

/** Minimal WebVTT parser: cues + optional inline (karaoke) timestamps. */
export function parseVtt(src: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of src.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter(Boolean);
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const [a, b] = lines[ti]!.split('-->');
    const start = parseTime(a!);
    const end = parseTime(b!.trim().split(/\s+/)[0]!);
    const raw = lines.slice(ti + 1).join(' ');
    const words: Cue['words'] = [];
    let cursor = start;
    const timed = /<(\d{1,2}:)?\d{2}:\d{2}\.\d{3}>/.test(raw);
    if (timed) {
      for (const part of raw.split(/(<(?:\d{1,2}:)?\d{2}:\d{2}\.\d{3}>)/)) {
        const m = part.match(/^<(.+)>$/);
        if (m) cursor = parseTime(m[1]!);
        else for (const w of part.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean)) words.push({ t: cursor, w });
      }
    } else {
      const list = raw.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean);
      const total = list.reduce((n, w) => n + w.length + 1, 0);
      let acc = 0;
      for (const w of list) {
        words.push({ t: start + ((end - start) * acc) / Math.max(1, total), w });
        acc += w.length + 1;
      }
    }
    cues.push({ start, end, text: raw.replace(/<[^>]+>/g, '').trim(), words });
  }
  return cues;
}

export class Narration {
  cues: Cue[] = [];
  duration = 0;
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private mixer: Mixer | null = null;
  private startedAt = -1;
  private clockStart = -1;
  private loading: Promise<void> | null = null;
  private readonly entry: NarrationEntry;

  constructor(locale: Locale) {
    this.entry = CONFIG.act1[locale];
  }

  get hasAudio(): boolean {
    return this.entry.audio !== null;
  }

  load(): Promise<void> {
    this.loading ??= (async () => {
      const res = await fetch(this.entry.captions);
      if (res.ok) this.cues = parseVtt(await res.text());
      this.duration = this.cues.length ? this.cues[this.cues.length - 1]!.end : 0;
      if (this.entry.audio) {
        const a = await fetch(this.entry.audio);
        if (a.ok) {
          const decoder = new OfflineAudioContext(1, 1, 44100);
          this.buffer = await decoder.decodeAudioData(await a.arrayBuffer());
          this.duration = Math.max(this.duration, this.buffer.duration);
        }
      }
    })().catch((e: unknown) => console.warn('[Croma] narration unavailable', e));
    return this.loading;
  }

  /** Flattened word timeline. */
  words(): { t: number; w: string }[] {
    return this.cues.flatMap((c) => c.words);
  }

  /** Starts the narration (audio when available, a silent clock otherwise). */
  play(mixer: Mixer | null): void {
    this.stop();
    this.mixer = mixer;
    this.clockStart = performance.now() / 1000;
    if (mixer && this.buffer) {
      const src = new AudioBufferSourceNode(mixer.ctx, { buffer: this.buffer });
      src.connect(mixer.narration);
      this.startedAt = mixer.ctx.currentTime + 0.05;
      src.start(this.startedAt);
      src.onended = () => {
        if (this.source === src) {
          mixer.duck(false);
          this.source = null;
        }
      };
      this.source = src;
      mixer.duck(true);
    }
  }

  stop(): void {
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        /* already stopped */
      }
      this.source = null;
    }
    this.mixer?.duck(false);
    this.clockStart = -1;
  }

  /** Seconds since play() (−1 if not playing). */
  get time(): number {
    if (this.source && this.mixer) return this.mixer.ctx.currentTime - this.startedAt;
    if (this.clockStart < 0) return -1;
    return performance.now() / 1000 - this.clockStart;
  }

  /** Text of the cue at `t` (for captions). */
  cueAt(t: number): Cue | null {
    for (const c of this.cues) if (t >= c.start && t < c.end) return c;
    return null;
  }
}
