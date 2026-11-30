import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { unlockAudioOnGesture } from '../../engine/audio/context';
import type { SpacesDict } from '../../i18n/types';
import { LookControls } from '../../spaces/controls';
import { pickSource } from '../../spaces/source';
import type { Lang, SpaceScene } from '../../spaces/types';
import type { SpacePlayer } from '../../spaces/player';

interface Props {
  scene: SpaceScene;
  lang: Lang;
  dict: SpacesDict;
  noteNames: string[];
  galleryHref: string;
  captionFiles: { en: string; es: string };
}

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

const fmt = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;

/**
 * Synesthetic Spaces player UI. The pre-screen is server-rendered (poster =
 * LCP); three.js and the player load only after "Enter" (a user gesture that
 * also unlocks audio and video playback).
 */
export default function SpaceView({ scene, lang, dict, noteNames, galleryHref, captionFiles }: Props) {
  const t = dict.player;
  const pre = dict.pre;
  const meta = scene.meta;
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const player = useRef<SpacePlayer | null>(null);
  const ids = useId();

  const [phase, setPhase] = useState<'pre' | 'starting' | 'live'>('pre');
  const [loading, setLoading] = useState<'loading' | 'ready' | 'error'>('ready');
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(meta.duration);
  const [mix, setMix] = useState(100);
  const [solo, setSolo] = useState(false);
  const [cc, setCc] = useState(false);
  const [captions, setCaptions] = useState<string[]>([]);
  const [gyro, setGyro] = useState(false);
  const [gyroAvailable, setGyroAvailable] = useState(false);
  const [xr, setXr] = useState(false);
  const [xrOn, setXrOn] = useState(false);
  const [fsAvailable, setFsAvailable] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    unlockAudioOnGesture();
    setReduced(matchMedia('(prefers-reduced-motion: reduce)').matches);
    setGyroAvailable(LookControls.gyroAvailable());
    const d = document as FsDoc;
    setFsAvailable(!!(d.fullscreenEnabled || d.webkitFullscreenEnabled));
    const onFs = () => setIsFs(!!(d.fullscreenElement || d.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  const enter = async () => {
    // iOS motion permission must be requested synchronously inside the tap.
    const wantGyro = gyroAvailable && !reduced;
    const gyroPermission = wantGyro ? LookControls.requestPermission() : Promise.resolve(false);
    setPhase('starting');
    const stage = stageRef.current;
    if (!stage) return;
    const { SpacePlayer } = await import('../../spaces/player');
    const p = await SpacePlayer.create({
      container: stage,
      scene,
      source: pickSource(meta),
      lang,
      captionWords: { ...dict.caption, noteNames },
      reducedMotion: reduced,
      onTime: (time, dur, isPaused) => {
        if (rangeRef.current && document.activeElement !== rangeRef.current) rangeRef.current.value = String(time);
        if (timeRef.current) timeRef.current.textContent = fmt(time);
        rangeRef.current?.setAttribute('aria-valuetext', `${fmt(time)} / ${fmt(dur)}`);
        setDuration((d) => (Math.abs(d - dur) > 0.5 ? dur : d));
        setPaused(isPaused);
      },
      onCaptions: setCaptions,
      onLoading: setLoading,
      onLowPower: () => setLowPower(true),
      onXrChange: setXrOn,
    });
    player.current = p;
    setPhase('live');
    if (wantGyro && (await gyroPermission)) setGyro(await p.enableGyro());
    void (await import('../../spaces/player')).SpacePlayer.xrSupported().then(setXr);
    requestAnimationFrame(() => document.getElementById(`${ids}-play`)?.focus());
  };

  const togglePlay = useCallback(() => {
    const p = player.current;
    if (!p) return;
    if (p.paused) void p.play();
    else p.pause();
    setPaused(!p.paused);
  }, []);

  // Space toggles playback (unless typing / on a control that uses Space).
  useEffect(() => {
    if (phase !== 'live') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.code !== 'Space' || (el && /^(INPUT|BUTTON|SELECT|TEXTAREA|A)$/.test(el.tagName))) return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, togglePlay]);

  useEffect(() => player.current?.setMix(mix / 100), [mix]);
  useEffect(() => player.current?.setSolo(solo), [solo]);

  const toggleGyro = async () => {
    const p = player.current;
    if (!p) return;
    if (gyro) {
      p.disableGyro();
      setGyro(false);
    } else setGyro(await p.enableGyro());
  };

  const toggleFullscreen = () => {
    const d = document as FsDoc;
    const el = rootRef.current as FsEl | null;
    if (!el) return;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) void d.exitFullscreen();
      else d.webkitExitFullscreen?.();
    } else if (el.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    else el.webkitRequestFullscreen?.();
  };

  const isPreview = !meta.video['2k'] && !meta.video['4k'];

  return (
    <div ref={rootRef} className="sp" data-phase={phase}>
      <div ref={stageRef} className="sp-stage">
        <img className="sp-poster" src={meta.poster} alt="" width={2048} height={1024} fetchPriority="high" decoding="async" />
        {phase !== 'pre' && loading === 'loading' && (
          <p className="sp-status" role="status">
            {t.loading}
          </p>
        )}
        {loading === 'error' && (
          <p className="sp-status sp-status--error" role="alert">
            {t.error}
          </p>
        )}
        {phase === 'live' && cc && captions.length > 0 && (
          <div className="sp-captions" aria-hidden="true">
            {captions.map((c) => (
              <p key={c}>{c}</p>
            ))}
          </div>
        )}
        <p className="visually-hidden" aria-live="polite">
          {cc ? captions.join('. ') : ''}
        </p>
      </div>

      {phase === 'pre' && (
        <div className="sp-pre">
          <div className="sp-pre__card">
            <p className="eyebrow">{meta.location[lang]}</p>
            <h1 className="sp-pre__title">{meta.title[lang]}</h1>
            <p className="sp-pre__desc">{meta.description[lang]}</p>
            <div className="sp-pre__grid">
              <div className="sp-pre__item">
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <rect x="3" y="14" width="4" height="6" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <rect x="17" y="14" width="4" height="6" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <div>
                  <h2>{pre.headphones}</h2>
                  <p>{pre.headphonesBody}</p>
                </div>
              </div>
              <div className="sp-pre__item">
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17" fill="none" stroke="currentColor" strokeWidth="1.2" />
                </svg>
                <div>
                  <h2>{pre.controlsTitle}</h2>
                  <ul>
                    {pre.controls.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="sp-pre__item">
                <span className="sp-notice-dot" aria-hidden="true" />
                <div>
                  <h2>{pre.noticeTitle}</h2>
                  <p>{pre.notice}</p>
                  {reduced && <p>{pre.reducedMotion}</p>}
                </div>
              </div>
            </div>
            <div className="sp-pre__actions">
              <button type="button" className="cta" onClick={() => void enter()}>
                {pre.enter}
                <span aria-hidden="true">→</span>
              </button>
              <a className="link-arrow" href={galleryHref}>
                {pre.back}
              </a>
            </div>
            <p className="sp-pre__meta">
              {isPreview && <span className="sp-badge">{t.preview}</span>}
              <span>
                {pre.captions}:{' '}
                <a href={captionFiles.en} hrefLang="en" download>
                  EN
                </a>{' '}
                ·{' '}
                <a href={captionFiles.es} hrefLang="es" download>
                  ES
                </a>
              </span>
            </p>
            <p className="sp-pre__credits">{meta.credits[lang]}</p>
          </div>
        </div>
      )}

      {phase === 'starting' && (
        <p className="sp-status" role="status">
          {t.loading}
        </p>
      )}

      {phase === 'live' && (
        <>
          <div className="sp-top">
            <a className="sp-tool" href={galleryHref}>
              <span aria-hidden="true">←</span> {t.back}
            </a>
            <div className="sp-top__right">
              {isPreview && <span className="sp-badge">{t.preview}</span>}
              {lowPower && <span className="xp-badge">{t.lowPower}</span>}
            </div>
          </div>
          <div className="sp-bar" role="group" aria-label={meta.title[lang]}>
            <button id={`${ids}-play`} type="button" className="sp-play" aria-pressed={!paused} onClick={togglePlay}>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                {paused ? <path d="M6 4l10 6-10 6z" fill="currentColor" /> : <path d="M6 4h3v12H6zM11 4h3v12h-3z" fill="currentColor" />}
              </svg>
              <span className="visually-hidden">{paused ? t.play : t.pause}</span>
            </button>
            <span ref={timeRef} className="sp-time">
              0:00
            </span>
            <input
              ref={rangeRef}
              className="sp-range sp-range--time"
              type="range"
              min={0}
              max={duration}
              step={0.1}
              defaultValue={0}
              aria-label={t.progress}
              onChange={(e) => player.current?.seek(Number(e.target.value))}
            />
            <span className="sp-time">{fmt(duration)}</span>
            <label className="sp-mix">
              <span>{t.synesthesia}</span>
              <input
                className="sp-range"
                type="range"
                min={0}
                max={100}
                value={mix}
                aria-valuetext={`${mix}%`}
                onChange={(e) => setMix(Number(e.target.value))}
              />
              <span className="sp-mix__value" aria-hidden="true">
                {mix}%
              </span>
            </label>
            <div className="sp-toggles">
              <button type="button" className="sp-tool" aria-pressed={solo} onClick={() => setSolo((v) => !v)}>
                {t.solo}
              </button>
              <button type="button" className="sp-tool" aria-pressed={cc} onClick={() => setCc((v) => !v)}>
                CC<span className="visually-hidden"> — {t.captions}</span>
              </button>
              {gyroAvailable && (
                <button type="button" className="sp-tool" aria-pressed={gyro} onClick={() => void toggleGyro()}>
                  {t.motion}
                </button>
              )}
              {xr && !xrOn && (
                <button type="button" className="sp-tool" onClick={() => void player.current?.enterVR()}>
                  {t.vr}
                </button>
              )}
              {fsAvailable && (
                <button type="button" className="sp-tool" aria-pressed={isFs} onClick={toggleFullscreen}>
                  {isFs ? t.exitFullscreen : t.fullscreen}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
