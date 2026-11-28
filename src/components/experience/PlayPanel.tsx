import { useCallback, useEffect, useRef, useState } from 'react';
import { NOTE_NAMES } from '../../config/synesthesia-map';
import { connectMidi, type MidiConnection, type MidiStatus } from '../../experience/midi';
import { frequencyToX, midiToFrequency, midiToNote } from '../../experience/notes';
import { getSynth } from '../../lib/sound-store';
import { fill, useExperience } from './context';

/**
 * Computer keyboard as a piano, by physical key (event.code) so it works on any
 * layout: A S D F G H J K L ; ' = white keys, W E T Y U O P = black keys.
 * Offsets in semitones from the lowest C shown.
 */
const KEYMAP: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
  KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17,
};
const BLACK = new Set([1, 3, 6, 8, 10]);
const MIN_OCT = 2;
const MAX_OCT = 6;

export default function PlayPanel() {
  const { dict, stage, readout, noteNames, blocked } = useExperience();
  const t = dict.play;
  const [octave, setOctave] = useState(4);
  const [lit, setLit] = useState<ReadonlySet<number>>(new Set());
  const [midiStatus, setMidiStatus] = useState<MidiStatus | null>(null);
  const [midiInputs, setMidiInputs] = useState<string[]>([]);
  const midi = useRef<MidiConnection | null>(null);
  const octaveRef = useRef(octave);
  octaveRef.current = octave;

  const flash = useCallback((m: number) => {
    setLit((prev) => new Set(prev).add(m));
    window.setTimeout(
      () =>
        setLit((prev) => {
          const next = new Set(prev);
          next.delete(m);
          return next;
        }),
      220,
    );
  }, []);

  /** Plays + shows a MIDI note. */
  const playMidi = useCallback(
    (m: number, velocity = 0.75) => {
      const s = stage.current;
      const { note, octave: oct } = midiToNote(m);
      const freq = midiToFrequency(m);
      getSynth()?.play(freq, { velocity, hold: 0.45, force: true });
      if (s) {
        s.emit({ x: frequencyToX(freq), y: 0.45 + (Math.random() - 0.5) * 0.3, note, octave: oct, velocity });
        readout.current?.show(NOTE_NAMES.indexOf(note), oct, freq, s.colorOf(note));
      }
      flash(m);
    },
    [stage, readout, flash],
  );

  // Computer keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (blocked || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.code === 'KeyZ') {
        setOctave((o) => Math.max(MIN_OCT, o - 1));
        return;
      }
      if (e.code === 'KeyX') {
        setOctave((o) => Math.min(MAX_OCT, o + 1));
        return;
      }
      const off = KEYMAP[e.code];
      if (off === undefined) return;
      e.preventDefault();
      playMidi(12 * (octaveRef.current + 1) + off);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [blocked, playMidi]);

  useEffect(() => () => midi.current?.disconnect(), []);

  const connect = async () => {
    midi.current?.disconnect();
    const conn = await connectMidi(
      (m, v) => playMidi(m, 0.3 + v * 0.7),
      (inputs) => {
        setMidiInputs(inputs);
        setMidiStatus(inputs.length ? 'connected' : 'none');
      },
    );
    midi.current = conn;
    setMidiStatus(conn.status);
    setMidiInputs(conn.inputs);
  };

  const base = 12 * (octave + 1); // MIDI of the lowest C shown
  const keys = Array.from({ length: 24 }, (_, i) => base + i);
  const whites = keys.filter((m) => !BLACK.has(m % 12));

  return (
    <div className="xp-play">
      <div className="xp-play__bar">
        <div className="xp-octave" role="group" aria-label={t.octave}>
          <button
            type="button"
            className="xp-icon-btn"
            aria-label={t.octaveDown}
            disabled={octave <= MIN_OCT}
            onClick={() => setOctave((o) => Math.max(MIN_OCT, o - 1))}
          >
            −
          </button>
          <span className="xp-octave__value" aria-live="polite">
            {t.octave} {octave}–{octave + 1}
          </span>
          <button
            type="button"
            className="xp-icon-btn"
            aria-label={t.octaveUp}
            disabled={octave >= MAX_OCT}
            onClick={() => setOctave((o) => Math.min(MAX_OCT, o + 1))}
          >
            +
          </button>
        </div>
        <button type="button" className="xp-btn" onClick={() => void connect()}>
          {t.midiConnect}
        </button>
      </div>
      {midiStatus && (
        <p className="xp-note" role="status">
          {midiStatus === 'connected' ? fill(t.midi.connected, { names: midiInputs.join(', ') }) : t.midi[midiStatus]}
        </p>
      )}

      <div className="xp-piano" role="group" aria-label={t.keyboardLabel}>
        {keys.map((m) => {
          const pc = m % 12;
          const black = BLACK.has(pc);
          const whiteIndex = whites.indexOf(black ? m - 1 : m);
          const { octave: o } = midiToNote(m);
          return (
            <button
              key={m}
              type="button"
              className={`xp-key ${black ? 'xp-key--black' : 'xp-key--white'}${lit.has(m) ? ' is-lit' : ''}`}
              style={{
                ['--key' as string]: stage.current?.colorOf(NOTE_NAMES[pc]!) ?? '#fff',
                ['--i' as string]: whiteIndex,
              }}
              aria-label={`${noteNames[pc]}${o}`}
              onPointerDown={(e) => {
                e.preventDefault();
                playMidi(m, 0.8);
              }}
              onClick={(e) => e.detail === 0 && playMidi(m, 0.75)}
            >
              {!black && pc === 0 && (
                <span className="xp-key__label" aria-hidden="true">
                  {noteNames[0]}
                  {o}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="xp-hint">{t.hint}</p>
    </div>
  );
}
