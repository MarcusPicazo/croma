import type { StemKind } from '../config/sound-colors';
import piece from '../content/piece.json';

/** Act II piece (src/content/piece.json): stems, duration and cue points. */
export interface PieceConfig {
  title: string;
  provisional: boolean;
  duration: number;
  bpm: number;
  key: string;
  stems: Record<StemKind, string>;
  cues: { time: number; text_en: string; text_es: string }[];
  firstNote: { note: string; octave: number };
  lastNote: { note: string; octave: number };
}

export const PIECE = piece as PieceConfig;
