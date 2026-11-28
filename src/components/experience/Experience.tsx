import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { unlockAudioOnGesture } from '../../engine/audio/context';
import { downloadBlob } from '../../experience/download';
import { FilePlayer } from '../../experience/file-player';
import { Readout } from '../../experience/readout';
import { Stage } from '../../experience/stage';
import type { ExperienceDict } from '../../i18n/types';
import { isSoundOn, setSound } from '../../lib/sound-store';
import { Ctx, type ExperienceCtx } from './context';
import ColorsPanel from './ColorsPanel';
import ListenPanel from './ListenPanel';
import PlayPanel from './PlayPanel';
import VoicePanel from './VoicePanel';

type Mode = 'voice' | 'play' | 'listen' | 'colors';
const MODES: readonly Mode[] = ['voice', 'play', 'listen', 'colors'];
const NOTICE_KEY = 'croma:xp-notice-ack';

interface Props {
  dict: ExperienceDict;
  noteNames: string[];
  signature: string;
}

function sessionFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

/**
 * /experience — the platform shell: stage (ChromaEngine or soft color field),
 * photosensitivity notice, mode tabs, capture & fullscreen. Each mode panel
 * owns its input (mic, keyboard/MIDI, file, color map) and feeds the stage.
 */
export default function Experience({ dict, noteNames, signature }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const freqRef = useRef<HTMLSpanElement>(null);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const stage = useRef<Stage | null>(null);
  const readout = useRef<Readout | null>(null);
  const player = useRef<FilePlayer | null>(null);

  const [mode, setMode] = useState<Mode>('voice');
  const [noticeOpen, setNoticeOpen] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const [fsAvailable, setFsAvailable] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const [status, setStatus] = useState('');
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const autoSound = useRef(false);
  const noticeWasOpen = useRef(false);
  const ids = useId();

  // Mount: stage, readout, player, notice state, fullscreen support.
  useEffect(() => {
    const canvas = canvasRef.current;
    const field = fieldRef.current;
    if (!canvas || !field) return;
    unlockAudioOnGesture();
    stage.current = new Stage(canvas, field, {
      onLowPower: () => setLowPower(true),
      onModeChange: (m) => (rootRef.current!.dataset.stage = m),
    });
    readout.current = new Readout(readoutRef.current!, noteRef.current!, freqRef.current!, liveRef.current!, dict.srNote, noteNames);
    player.current = new FilePlayer();
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMql = () => setReducedMotion(mql.matches);
    onMql();
    mql.addEventListener('change', onMql);
    let armTimer = 0;
    const arm = () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('pointerdown', arm, true);
      window.removeEventListener('keydown', arm, true);
      stage.current?.arm();
    };
    if (sessionFlag(NOTICE_KEY)) {
      // Notice already acknowledged this session: create the GL engine on the
      // first interaction, or once the page has settled.
      setNoticeOpen(false);
      window.addEventListener('pointerdown', arm, true);
      window.addEventListener('keydown', arm, true);
      armTimer = window.setTimeout(arm, 3500);
    }
    const d = document as FsDoc;
    setFsAvailable(!!(d.fullscreenEnabled || d.webkitFullscreenEnabled));
    const onFs = () => setIsFs(!!(d.fullscreenElement || d.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener('pointerdown', arm, true);
      window.removeEventListener('keydown', arm, true);
      mql.removeEventListener('change', onMql);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
      player.current?.destroy();
      stage.current?.destroy();
      stage.current = null;
    };
  }, [dict.srNote, noteNames]);

  useEffect(() => {
    if (noticeOpen) continueRef.current?.focus();
  }, [noticeOpen]);

  const acknowledge = () => {
    try {
      window.sessionStorage.setItem(NOTICE_KEY, '1');
    } catch {
      /* fine: we'll just ask again next visit */
    }
    noticeWasOpen.current = true;
    stage.current?.arm();
    setNoticeOpen(false);
  };

  // After the notice closes (and the dock is no longer inert), move focus to the active tab.
  useEffect(() => {
    if (!noticeOpen && noticeWasOpen.current) {
      noticeWasOpen.current = false;
      tabRefs.current[MODES.indexOf(mode)]?.focus();
    }
  }, [noticeOpen, mode]);

  const selectMode = useCallback((m: Mode) => {
    setMode(m);
    readout.current?.hide();
    // "Play" is about sound: turn it on the first time (this click is a user gesture).
    if (m === 'play' && !autoSound.current && !isSoundOn()) {
      autoSound.current = true;
      void setSound(true);
    }
  }, []);

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (i + 1) % MODES.length;
    else if (e.key === 'ArrowLeft') next = (i + MODES.length - 1) % MODES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = MODES.length - 1;
    if (next < 0) return;
    e.preventDefault();
    selectMode(MODES[next]!);
    tabRefs.current[next]?.focus();
  };

  const capture = async () => {
    const blob = await stage.current?.capture(signature);
    if (!blob) return;
    downloadBlob(blob, `croma-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`);
    setStatus(dict.toolbar.captured);
    window.setTimeout(() => setStatus(''), 2500);
  };

  const toggleFullscreen = () => {
    const d = document as FsDoc;
    const el = rootRef.current as FsEl | null;
    if (!el) return;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) void d.exitFullscreen();
      else d.webkitExitFullscreen?.();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => undefined);
    } else {
      el.webkitRequestFullscreen?.();
    }
  };

  // Drag & drop an audio file anywhere on the stage → Listen mode.
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('audio')) return;
    setDroppedFile(file);
    selectMode('listen');
  };

  const ctx: ExperienceCtx = useMemo(
    () => ({
      dict,
      noteNames,
      stage,
      readout,
      player,
      droppedFile,
      clearDroppedFile: () => setDroppedFile(null),
      blocked: noticeOpen,
    }),
    [dict, noteNames, droppedFile, noticeOpen],
  );

  const tabId = (m: Mode) => `${ids}-tab-${m}`;
  const panelId = `${ids}-panel`;

  return (
    <Ctx.Provider value={ctx}>
      <div
        ref={rootRef}
        className="xp"
        data-mode={mode}
        data-dragging={dragging || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <div className="xp-stage">
          <div ref={fieldRef} className="xp-field" aria-hidden="true" />
          <canvas ref={canvasRef} className="xp-canvas" aria-hidden="true" />
          <div ref={readoutRef} className="xp-readout" data-visible="false" aria-hidden="true">
            <span className="xp-readout__dot" />
            <span ref={noteRef} className="xp-readout__note" />
            <span ref={freqRef} className="xp-readout__freq" />
          </div>
          <p ref={liveRef} className="visually-hidden" aria-live="polite" />
        </div>

        <div className="xp-toolbar" inert={noticeOpen}>
          {lowPower && <span className="xp-badge">{dict.toolbar.lowPower}</span>}
          <button type="button" className="xp-tool" onClick={() => void capture()}>
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <rect x="2.5" y="5" width="15" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="10" cy="10.5" r="3" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M7 5l1.2-2h3.6L13 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span>{dict.toolbar.capture}</span>
          </button>
          {fsAvailable && (
            <button type="button" className="xp-tool" aria-pressed={isFs} onClick={toggleFullscreen}>
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <path
                  d={isFs ? 'M7 3v4H3M13 3v4h4M7 17v-4H3M13 17v-4h4' : 'M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4'}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
              <span>{isFs ? dict.toolbar.exitFullscreen : dict.toolbar.fullscreen}</span>
            </button>
          )}
        </div>

        <div className="xp-dock" inert={noticeOpen}>
          <div className="xp-tabs" role="tablist" aria-label={dict.tabsLabel}>
            {MODES.map((m, i) => (
              <button
                key={m}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={tabId(m)}
                type="button"
                role="tab"
                className="xp-tab"
                aria-selected={mode === m}
                aria-controls={panelId}
                tabIndex={mode === m ? 0 : -1}
                onClick={() => selectMode(m)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {dict.tabs[m]}
              </button>
            ))}
          </div>
          <div id={panelId} className="xp-panel" role="tabpanel" aria-labelledby={tabId(mode)}>
            {mode === 'voice' && <VoicePanel />}
            {mode === 'play' && <PlayPanel />}
            {mode === 'listen' && <ListenPanel />}
            {mode === 'colors' && <ColorsPanel />}
          </div>
        </div>

        <p className="visually-hidden" role="status">
          {status}
        </p>
        {status && (
          <div className="xp-toast" aria-hidden="true">
            {status}
          </div>
        )}

        {noticeOpen && (
          <div className="xp-notice" role="dialog" aria-modal="true" aria-labelledby={`${ids}-notice-title`}>
            <div className="xp-notice__card">
              <span className="xp-notice__icon" aria-hidden="true" />
              <h2 id={`${ids}-notice-title`}>{dict.notice.title}</h2>
              <p>{dict.notice.body}</p>
              <p className="xp-notice__limits">{dict.notice.limits}</p>
              {reducedMotion && <p className="xp-notice__limits">{dict.notice.reducedMotion}</p>}
              <button ref={continueRef} type="button" className="cta" onClick={acknowledge}>
                {dict.notice.continue}
              </button>
            </div>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
