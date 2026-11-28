import { NOTE_NAMES, SYNESTHESIA_MAP, type NoteName } from '../config/synesthesia-map';

export interface RichWord {
  word: string;
  /** Hex color from the synesthesia map when the word is a keyword. */
  color?: string;
  note?: NoteName;
}

const TOKEN = /\[([^|\]]+)\|([^\]]+)\]|([^\s[]+)/g;

function isNote(v: string): v is NoteName {
  return (NOTE_NAMES as readonly string[]).includes(v);
}

/**
 * Splits a RichText string ("… sound arrives with [color|G] …") into words.
 * Keywords get their note's color from synesthesia-map.ts.
 */
export function richWords(text: string): RichWord[] {
  const out: RichWord[] = [];
  for (const m of text.matchAll(TOKEN)) {
    if (m[1] && m[2]) {
      const note = m[2].trim();
      const color = isNote(note) ? SYNESTHESIA_MAP.notes[note] : undefined;
      for (const w of m[1].split(/\s+/).filter(Boolean)) {
        out.push(isNote(note) ? { word: w, color, note } : { word: w });
      }
    } else if (m[3]) {
      // Attach trailing punctuation that followed a keyword ("[glow|F#]," → "glow" + ",").
      const prev = out[out.length - 1];
      if (prev && /^[.,;:!?…]+$/.test(m[3])) prev.word += m[3];
      else out.push({ word: m[3] });
    }
  }
  return out;
}
