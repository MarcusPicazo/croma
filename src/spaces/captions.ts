import { eventColorName, eventLabel } from './event-style';
import { relativeDirection, type Relative } from './geometry';
import type { Lang, SpaceEvent } from './types';

export interface CaptionWords {
  /** "{label} · {color} · {where}" */
  template: string;
  where: Record<Relative, string>;
  /** Prefix for note colors, e.g. "the color of" → "the color of E". */
  noteColor: string;
  /** Localized note names C → B (C / Do …). */
  noteNames?: readonly string[];
}

export function captionFor(e: SpaceEvent, lang: Lang, words: CaptionWords, viewYaw: number): string {
  return words.template
    .replace('{label}', eventLabel(e, lang, words.noteNames))
    .replace('{color}', eventColorName(e, lang, words.noteColor, words.noteNames))
    .replace('{where}', words.where[relativeDirection(e.direction.yaw, e.direction.pitch, viewYaw)]);
}

const ts = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${sec.toFixed(3).padStart(6, '0')}`;
};

/** WebVTT describing every sound and its color (directions relative to the initial view). */
export function buildVtt(events: readonly SpaceEvent[], lang: Lang, words: CaptionWords, initialYaw: number): string {
  const cues = [...events]
    .sort((a, b) => a.start - b.start)
    .map((e, i) => `${i + 1}\n${ts(e.start)} --> ${ts(e.end)}\n[${captionFor(e, lang, words, initialYaw)}]`);
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}
