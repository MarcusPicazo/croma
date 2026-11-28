import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { NOTE_NAMES, SYNESTHESIA_MAP } from '../config/synesthesia-map';
import { noteFrequency } from '../engine/music';
import { mountLazyEngine, type LazyEngineHandle } from '../lib/lazy-engine';
import { getSynth, isSoundOn } from '../lib/sound-store';

interface Props {
  title: string;
  hint: string;
  groupLabel: string;
  /** Display names C → B (localized). */
  noteNames: string[];
  /** Accessible names C → B (localized). */
  noteLabels: string[];
}

const OCTAVE = 4;
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Position of each white key (0–6) and the white key each black key sits after. */
const WHITE_INDEX: Record<number, number> = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };
const BLACK_AFTER: Record<number, number> = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };
/** Visual order for keyboard navigation (chromatic, left to right). */
const ORDER = NOTE_NAMES.map((_, i) => i);

const TUNING = {
  waveSpeed: 105,
  ringSpacing: 13,
  ringThickness: 1.9,
  ringCount: 3,
  dropLife: 2.6,
  coreGlow: 0.9,
  exposure: 1.6,
  dprCap: 1.5,
};

export default function NoteKeyboard({ title, hint, groupLabel, noteNames, noteLabels }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<LazyEngineHandle | null>(null);
  const keysRef = useRef<(HTMLButtonElement | null)[]>([]);
  const lastPlay = useRef<{ i: number; t: number }>({ i: -1, t: 0 });
  const [active, setActive] = useState(9); // A
  const [lit, setLit] = useState<number | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    handle.current = mountLazyEngine(canvas, { tuning: TUNING, adaptiveQuality: true });
    return () => handle.current?.destroy();
  }, []);

  const play = useCallback((i: number, velocity: number) => {
    const now = performance.now();
    // Debounce repeated triggers of the same key (hover jitter).
    if (lastPlay.current.i === i && now - lastPlay.current.t < 180) return;
    lastPlay.current = { i, t: now };
    setActive(i);
    setLit(i);
    window.setTimeout(() => setLit((cur) => (cur === i ? null : cur)), 260);

    const note = NOTE_NAMES[i]!;
    const engine = handle.current?.engine;
    if (engine) {
      const key = keysRef.current[i];
      const canvas = canvasRef.current;
      let x = (i + 0.5) / 12;
      if (key && canvas) {
        const kr = key.getBoundingClientRect();
        const cr = canvas.getBoundingClientRect();
        x = (kr.left + kr.width / 2 - cr.left) / cr.width;
      }
      engine.emit({ x, y: 0.42 + Math.random() * 0.2, note, octave: OCTAVE, velocity });
    }
    if (isSoundOn()) getSynth()?.play(noteFrequency(note, OCTAVE), { velocity: 0.35 + velocity * 0.5, hold: 0.4 });
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const pos = ORDER.indexOf(i);
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = ORDER[(pos + 1) % 12]!;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = ORDER[(pos + 11) % 12]!;
    else if (e.key === 'Home') next = ORDER[0]!;
    else if (e.key === 'End') next = ORDER[11]!;
    if (next < 0) return;
    e.preventDefault();
    setFocusIdx(next);
    keysRef.current[next]?.focus();
    play(next, 0.7);
  };

  const activeColor = SYNESTHESIA_MAP.notes[NOTE_NAMES[active]!];

  return (
    <div className="kb" style={{ ['--active' as string]: activeColor }}>
      <div className="kb__stage">
        <canvas ref={canvasRef} className="kb__canvas" aria-hidden="true" />
        <div className="kb__readout" aria-hidden="true">
          <span className="kb__note">{noteNames[active]}</span>
          <span className="kb__hex">{activeColor.toUpperCase()}</span>
        </div>
        <p className="kb__title">{title}</p>
      </div>

      <div className="kb__keys" role="group" aria-label={groupLabel}>
        {NOTE_NAMES.map((name, i) => {
          const black = BLACK.has(i);
          const pos = black ? BLACK_AFTER[i]! : WHITE_INDEX[i]!;
          return (
            <button
              key={name}
              ref={(el) => {
                keysRef.current[i] = el;
              }}
              type="button"
              className={`kb__key ${black ? 'kb__key--black' : 'kb__key--white'}${lit === i ? ' is-lit' : ''}`}
              style={{ ['--key' as string]: SYNESTHESIA_MAP.notes[name], ['--pos' as string]: pos }}
              aria-label={noteLabels[i]}
              tabIndex={focusIdx === i ? 0 : -1}
              onPointerEnter={(e) => e.pointerType === 'mouse' && play(i, 0.55)}
              onPointerDown={() => play(i, 0.85)}
              onClick={(e) => e.detail === 0 && play(i, 0.75)}
              onFocus={() => setFocusIdx(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <span className="kb__label" aria-hidden="true">
                {noteNames[i]}
              </span>
            </button>
          );
        })}
      </div>
      <p className="kb__hint">{hint}</p>
    </div>
  );
}
