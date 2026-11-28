import { useEffect, useId, useRef, useState } from 'react';
import { NOTE_NAMES } from '../../config/synesthesia-map';
import { ACCEPTED_AUDIO } from '../../experience/file-player';
import { frequencyToNote, frequencyToX } from '../../experience/notes';
import { useExperience } from './context';

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${Math.floor(s % 60)
    .toString()
    .padStart(2, '0')}`;
};

export default function ListenPanel() {
  const { dict, stage, readout, player, droppedFile, clearDroppedFile } = useExperience();
  const t = dict.listen;
  const inputId = useId();
  const rangeRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  // Resume UI state if a song was already loaded (tab switch).
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const audio = p.audio;
    if (audio.currentSrc) {
      setFileName(audio.dataset.name ?? null);
      setDuration(audio.duration || 0);
    }
    const onMeta = () => setDuration(audio.duration || 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onErr = () => {
      if (audio.getAttribute('src')) setError(true);
    };
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onPause);
    audio.addEventListener('error', onErr);
    return () => {
      audio.pause(); // leaving the tab pauses (resources stay loaded)
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onPause);
      audio.removeEventListener('error', onErr);
    };
  }, [player]);

  // Analysis + progress loop while playing.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let shownSecond = -1;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = player.current;
      const s = stage.current;
      if (!p || !s) return;
      const now = performance.now() / 1000;
      const freq = p.analyse(now, (hit) => {
        const n = frequencyToNote(hit.frequency);
        s.emit({
          x: frequencyToX(hit.frequency),
          y: 0.5 + (Math.random() - 0.5) * 0.5,
          note: n.note,
          octave: n.octave,
          velocity: 0.25 + 0.65 * hit.strength,
        });
      });
      if (freq > 0) {
        const n = frequencyToNote(freq);
        readout.current?.show(NOTE_NAMES.indexOf(n.note), n.octave, freq, s.colorOf(n.note));
      } else readout.current?.hide();
      const cur = p.audio.currentTime;
      if (rangeRef.current && document.activeElement !== rangeRef.current) rangeRef.current.value = String(cur);
      const sec = Math.floor(cur);
      if (sec !== shownSecond && timeRef.current) {
        shownSecond = sec;
        timeRef.current.textContent = fmt(cur);
        rangeRef.current?.setAttribute('aria-valuetext', `${fmt(cur)} / ${fmt(p.audio.duration)}`);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, player, stage, readout]);

  const load = async (file: File) => {
    const p = player.current;
    if (!p) return;
    setError(false);
    try {
      await p.load(file);
      p.audio.dataset.name = file.name;
      setFileName(file.name);
      await p.play();
    } catch {
      setError(true);
    }
  };

  useEffect(() => {
    if (droppedFile) {
      void load(droppedFile);
      clearDroppedFile();
    }
  }, [droppedFile]);

  const toggle = async () => {
    const p = player.current;
    if (!p) return;
    try {
      if (p.audio.paused) await p.play();
      else p.pause();
    } catch {
      setError(true);
    }
  };

  return (
    <div className="xp-listen">
      {!fileName && (
        <div className="xp-intro xp-intro--compact">
          <h2 className="xp-intro__title">{t.title}</h2>
          <p className="xp-intro__body">{t.body}</p>
        </div>
      )}
      <div className="xp-listen__row">
        <input
          id={inputId}
          className="xp-file"
          type="file"
          accept={ACCEPTED_AUDIO}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = '';
          }}
        />
        <label htmlFor={inputId} className={fileName ? 'xp-btn' : 'cta'}>
          {t.choose}
        </label>
        <span className="xp-note">
          {fileName ?? (
            <>
              {t.formats} · {t.drop}
            </>
          )}
        </span>
      </div>

      {fileName && (
        <div className="xp-transport">
          <button type="button" className="xp-play-btn" aria-pressed={playing} onClick={() => void toggle()}>
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              {playing ? <path d="M6 4h3v12H6zM11 4h3v12h-3z" fill="currentColor" /> : <path d="M6 4l10 6-10 6z" fill="currentColor" />}
            </svg>
            <span className="visually-hidden">{playing ? t.pause : t.play}</span>
          </button>
          <span ref={timeRef} className="xp-time">
            0:00
          </span>
          <input
            ref={rangeRef}
            className="xp-progress"
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            defaultValue={0}
            aria-label={t.progress}
            onChange={(e) => {
              const p = player.current;
              if (p) p.audio.currentTime = Number(e.target.value);
            }}
          />
          <span className="xp-time">{fmt(duration)}</span>
        </div>
      )}
      {error && (
        <p className="xp-error" role="alert">
          {t.error}
        </p>
      )}
    </div>
  );
}
