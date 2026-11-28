import { useEffect, useRef, useState } from 'react';
import { NOTE_NAMES } from '../../config/synesthesia-map';
import { MicAnalyser, type MicError } from '../../experience/mic';
import { frequencyToNote, frequencyToX } from '../../experience/notes';
import { useExperience } from './context';

/** Pitch range we trust for voice/instruments (Hz). */
const MIN_HZ = 60;
const MAX_HZ = 1600;
const MIN_CLARITY = 0.88;

export default function VoicePanel() {
  const { dict, stage, readout } = useExperience();
  const t = dict.voice;
  const mic = useRef<MicAnalyser | null>(null);
  const meterRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  const [sensitivity, setSensitivity] = useState(60);
  const gate = useRef(-54);

  useEffect(() => {
    // 0…100 → noise gate −30…−70 dBFS (more sensitive = lower gate).
    gate.current = -30 - sensitivity * 0.4;
  }, [sensitivity]);

  // Analysis loop while the mic is on. Allocation-free except on note changes.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let lastMidi = -1;
    let lastEmit = 0;
    let lastVoiced = 0;
    let meterShown = -1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const m = mic.current;
      const s = stage.current;
      if (!m || !s) return;
      const r = m.analyse();
      const now = performance.now() / 1000;
      const level = Math.min(1, Math.max(0, (r.db + 70) / 60));
      if (Math.abs(level - meterShown) > 0.02 && meterRef.current) {
        meterShown = level;
        meterRef.current.style.transform = `scaleX(${level.toFixed(3)})`;
      }
      const voiced = r.db > gate.current && r.clarity >= MIN_CLARITY && r.frequency >= MIN_HZ && r.frequency <= MAX_HZ;
      if (voiced) {
        lastVoiced = now;
        const n = frequencyToNote(r.frequency);
        const loud = Math.min(1, Math.max(0, (r.db - gate.current) / 30));
        // Louder → more frequent drops; a new note always emits at once.
        const interval = 0.42 - 0.3 * loud;
        if (n.midi !== lastMidi || now - lastEmit > interval) {
          lastMidi = n.midi;
          lastEmit = now;
          s.emit({
            x: frequencyToX(r.frequency),
            y: 0.5 + (Math.random() - 0.5) * 0.36,
            note: n.note,
            octave: n.octave,
            velocity: 0.3 + 0.6 * loud,
          });
        }
        readout.current?.show(NOTE_NAMES.indexOf(n.note), n.octave, r.frequency, s.colorOf(n.note));
      } else if (now - lastVoiced > 0.5) {
        lastMidi = -1;
        readout.current?.hide();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, stage, readout]);

  // Always release the microphone when leaving the tab/page.
  useEffect(() => () => mic.current?.stop(), []);

  const start = async () => {
    setBusy(true);
    setError(null);
    mic.current ??= new MicAnalyser();
    const err = await mic.current.start();
    setBusy(false);
    if (err) setError(err);
    else setActive(true);
  };

  const stop = () => {
    mic.current?.stop();
    setActive(false);
    readout.current?.hide();
  };

  if (!active) {
    return (
      <div className="xp-intro">
        <h2 className="xp-intro__title">{t.title}</h2>
        <p className="xp-intro__body">{t.body}</p>
        <p className="xp-privacy">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <rect x="4.5" y="9" width="11" height="8" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          {t.privacy}
        </p>
        <button type="button" className="cta" onClick={() => void start()} disabled={busy} aria-busy={busy}>
          {t.allow}
        </button>
        {error && (
          <p className="xp-error" role="alert">
            {t.errors[error]}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="xp-controls">
      <p className="xp-live">
        <span className="xp-live__dot" aria-hidden="true" />
        {t.listening}
      </p>
      <div className="xp-meter" role="presentation" title={t.level}>
        <span ref={meterRef} className="xp-meter__fill" />
      </div>
      <label className="xp-range">
        <span>{t.sensitivity}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={sensitivity}
          onChange={(e) => setSensitivity(Number(e.target.value))}
        />
      </label>
      <button type="button" className="xp-btn" onClick={stop}>
        {t.stop}
      </button>
    </div>
  );
}
