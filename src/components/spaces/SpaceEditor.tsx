import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SOUND_COLORS, SOUND_TYPES, type SoundShape, type SoundType } from '../../config/sound-colors';
import { NOTE_NAMES, type NoteName } from '../../config/synesthesia-map';
import { unlockAudioOnGesture } from '../../engine/audio/context';
import { downloadBlob } from '../../experience/download';
import { resolveStyle } from '../../spaces/event-style';
import type { SpacePlayer, SpaceSource } from '../../spaces/player';
import type { SpaceEvent, SpaceScene } from '../../spaces/types';

/**
 * DEV-ONLY editor for Synesthetic Spaces (route injected by `astro dev` only).
 * Look at a sound and press E to drop an event at the current time/direction;
 * edit it in the panel; export the scene JSON into src/content/spaces/.
 * (English-only on purpose: it's a production tool for Marcus, not public UI.)
 */
interface Props {
  scenes: SpaceScene[];
}

const SHAPES: SoundShape[] = ['rings', 'glow', 'sparkle', 'burst'];
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

const CAPTION_WORDS = {
  template: '{label} · {color} · {where}',
  noteColor: 'the color of',
  where: { ahead: 'ahead', right: 'to your right', left: 'to your left', behind: 'behind you', above: 'above you', below: 'below you' },
};

export default function SpaceEditor({ scenes }: Props) {
  const [slug, setSlug] = useState(scenes[0]?.slug ?? '');
  const base = useMemo(() => scenes.find((s) => s.slug === slug)!, [scenes, slug]);
  const [events, setEvents] = useState<SpaceEvent[]>(() => structuredClone(base?.events ?? []));
  const [selected, setSelected] = useState<string | null>(null);
  const [newType, setNewType] = useState<SoundType>('voice');
  const [videoUrl, setVideoUrl] = useState('');
  const [layout, setLayout] = useState<'scene' | 'stereo' | 'foa-ambix' | 'none'>('scene');
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState({ yaw: 0, pitch: 0 });
  const [copied, setCopied] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const player = useRef<SpacePlayer | null>(null);

  useEffect(() => {
    unlockAudioOnGesture();
    return () => player.current?.destroy();
  }, []);

  useEffect(() => {
    setEvents(structuredClone(base?.events ?? []));
    setSelected(null);
  }, [base]);

  useEffect(() => {
    player.current?.setEvents(events);
    player.current?.updateMarkers(selected);
  }, [events, selected]);

  const start = async () => {
    player.current?.destroy();
    const stage = stageRef.current;
    if (!stage || !base) return;
    const source: SpaceSource = videoUrl.trim()
      ? { kind: 'video', url: videoUrl.trim() }
      : base.meta.video['2k']
        ? { kind: 'video', url: base.meta.video['2k'] }
        : { kind: 'procedural' };
    const { SpacePlayer } = await import('../../spaces/player');
    const meta = layout === 'scene' ? base.meta : { ...base.meta, video: { ...base.meta.video, audio: layout } };
    player.current = await SpacePlayer.create({
      container: stage,
      scene: { ...base, meta, events },
      source,
      lang: 'en',
      captionWords: CAPTION_WORDS,
      reducedMotion: false,
      editor: true,
      onTime: (t, _d, p) => {
        setTime(t);
        setPaused(p);
        if (player.current) setView(player.current.getView());
      },
    });
    player.current.updateMarkers(selected);
    setStarted(true);
  };

  const addEvent = useCallback(() => {
    const p = player.current;
    if (!p) return;
    const v = p.getView();
    const t = p.currentTime;
    const id = `${newType}-${Math.round(t * 10)}-${Math.random().toString(36).slice(2, 5)}`;
    const ev: SpaceEvent = {
      id,
      start: round(t),
      end: round(Math.min(p.duration, t + 2)),
      type: newType,
      direction: { yaw: round(v.yaw, 1), pitch: round(v.pitch, 1) },
      intensity: 0.7,
    };
    setEvents((list) => [...list, ev].sort((a, b) => a.start - b.start));
    setSelected(id);
  }, [newType]);

  // Shortcuts: E add · Space play/pause · [ ] seek ±2 s · Delete remove selected.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const p = player.current;
      if (!p) return;
      if (e.code === 'KeyE') addEvent();
      else if (e.code === 'Space') {
        e.preventDefault();
        if (p.paused) void p.play();
        else p.pause();
      } else if (e.code === 'BracketLeft') p.seek(p.currentTime - 2);
      else if (e.code === 'BracketRight') p.seek(p.currentTime + 2);
      else if ((e.code === 'Delete' || e.code === 'Backspace') && selected) {
        setEvents((list) => list.filter((x) => x.id !== selected));
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addEvent, selected]);

  const update = (id: string, patch: Partial<SpaceEvent>) =>
    setEvents((list) => list.map((e) => (e.id === id ? clean({ ...e, ...patch }) : e)));

  const sel = events.find((e) => e.id === selected) ?? null;

  const json = () => {
    const out = { meta: base.meta, events: [...events].sort((a, b) => a.start - b.start).map(clean) };
    return JSON.stringify(out, null, 2) + '\n';
  };

  return (
    <div className="ed">
      <div className="ed-stage" ref={stageRef}>
        {!started && (
          <div className="ed-start">
            <button type="button" className="cta" onClick={() => void start()}>
              Start editor
            </button>
          </div>
        )}
        <span className="ed-cross" aria-hidden="true" />
        <p className="ed-hud">
          {time.toFixed(2)} s · yaw {view.yaw.toFixed(1)}° · pitch {view.pitch.toFixed(1)}° · {paused ? 'paused' : 'playing'}
        </p>
      </div>

      <aside className="ed-panel">
        <h1>Spaces editor (dev)</h1>
        <label className="ed-field">
          Scene
          <select value={slug} onChange={(e) => setSlug(e.target.value)}>
            {scenes.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.slug}
              </option>
            ))}
          </select>
        </label>
        <label className="ed-field">
          Video URL (optional: preview a local recording, e.g. /spaces-media/metro-2k.mp4)
          <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="(scene default)" />
        </label>
        <label className="ed-field">
          Audio layout of that video
          <select value={layout} onChange={(e) => setLayout(e.target.value as typeof layout)}>
            <option value="scene">scene default ({base?.meta.video.audio})</option>
            <option value="stereo">stereo</option>
            <option value="foa-ambix">FOA AmbiX (4 ch) → binaural</option>
            <option value="none">none</option>
          </select>
        </label>
        <button type="button" className="xp-btn" onClick={() => void start()}>
          {started ? 'Reload player' : 'Start'}
        </button>

        <div className="ed-row">
          <label className="ed-field">
            New event type
            <select value={newType} onChange={(e) => setNewType(e.target.value as SoundType)}>
              {SOUND_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="cta" onClick={addEvent} disabled={!started}>
            Add at view (E)
          </button>
        </div>
        <p className="ed-help">Space play/pause · [ ] seek ±2 s · E add event · Delete remove selected · drag / arrows to look.</p>

        <ol className="ed-list">
          {events.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="ed-item"
                aria-pressed={e.id === selected}
                onClick={() => {
                  setSelected(e.id);
                  player.current?.seek(e.start);
                }}
              >
                <span className="ed-dot" style={{ background: resolveStyle(e).color }} />
                {e.start.toFixed(1)}–{e.end.toFixed(1)} s · {e.type}
                {e.note ? ` · ${e.note}${e.octave ?? ''}` : ''}
              </button>
            </li>
          ))}
        </ol>

        {sel && (
          <fieldset className="ed-form">
            <legend>{sel.id}</legend>
            <label className="ed-field">
              Type
              <select value={sel.type} onChange={(e) => update(sel.id, { type: e.target.value as SoundType })}>
                {SOUND_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t} — {SOUND_COLORS[t].name.en}
                  </option>
                ))}
              </select>
            </label>
            <div className="ed-row">
              <label className="ed-field">
                Start (s)
                <input type="number" step={0.1} value={sel.start} onChange={(e) => update(sel.id, { start: Number(e.target.value) })} />
              </label>
              <label className="ed-field">
                End (s)
                <input type="number" step={0.1} value={sel.end} onChange={(e) => update(sel.id, { end: Number(e.target.value) })} />
              </label>
            </div>
            <div className="ed-row">
              <label className="ed-field">
                Yaw (°)
                <input type="number" step={1} value={sel.direction.yaw} onChange={(e) => update(sel.id, { direction: { ...sel.direction, yaw: Number(e.target.value) } })} />
              </label>
              <label className="ed-field">
                Pitch (°)
                <input type="number" step={1} value={sel.direction.pitch} onChange={(e) => update(sel.id, { direction: { ...sel.direction, pitch: Number(e.target.value) } })} />
              </label>
              <button type="button" className="xp-btn" onClick={() => update(sel.id, { direction: { yaw: round(view.yaw, 1), pitch: round(view.pitch, 1) } })}>
                Use current view
              </button>
            </div>
            <div className="ed-row">
              <label className="ed-field">
                Note
                <select
                  value={sel.note ?? ''}
                  onChange={(e) => update(sel.id, { note: (e.target.value || undefined) as NoteName | undefined, octave: e.target.value ? (sel.octave ?? 4) : undefined })}
                >
                  <option value="">— (use type color)</option>
                  {NOTE_NAMES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ed-field">
                Octave
                <input type="number" min={0} max={8} value={sel.octave ?? ''} disabled={!sel.note} onChange={(e) => update(sel.id, { octave: Number(e.target.value) })} />
              </label>
            </div>
            <div className="ed-row">
              <label className="ed-field">
                Color override
                <input type="color" value={sel.color ?? resolveStyle(sel).color} onChange={(e) => update(sel.id, { color: e.target.value })} />
              </label>
              <button type="button" className="xp-btn xp-btn--ghost" onClick={() => update(sel.id, { color: undefined })}>
                Clear color
              </button>
            </div>
            <div className="ed-row">
              <label className="ed-field">
                Shape
                <select value={sel.shape ?? ''} onChange={(e) => update(sel.id, { shape: (e.target.value || undefined) as SoundShape | undefined })}>
                  <option value="">auto ({SOUND_COLORS[sel.type].shape})</option>
                  {SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ed-field">
                Intensity {sel.intensity.toFixed(2)}
                <input type="range" min={0} max={1} step={0.05} value={sel.intensity} onChange={(e) => update(sel.id, { intensity: Number(e.target.value) })} />
              </label>
            </div>
            <label className="ed-field">
              Label EN
              <input value={sel.label?.en ?? ''} onChange={(e) => update(sel.id, { label: { en: e.target.value, es: sel.label?.es ?? '' } })} />
            </label>
            <label className="ed-field">
              Label ES
              <input value={sel.label?.es ?? ''} onChange={(e) => update(sel.id, { label: { en: sel.label?.en ?? '', es: e.target.value } })} />
            </label>
            <button
              type="button"
              className="xp-btn xp-btn--ghost"
              onClick={() => {
                setEvents((list) => list.filter((x) => x.id !== sel.id));
                setSelected(null);
              }}
            >
              Delete event
            </button>
          </fieldset>
        )}

        <div className="ed-row">
          <button type="button" className="cta" onClick={() => downloadBlob(new Blob([json()], { type: 'application/json' }), `${slug}.json`)}>
            Export JSON
          </button>
          <button
            type="button"
            className="xp-btn"
            onClick={() => {
              void navigator.clipboard.writeText(json()).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? 'Copied' : 'Copy JSON'}
          </button>
        </div>
        <p className="ed-help">Save the export as src/content/spaces/{slug}.json — the build validates it.</p>
      </aside>
    </div>
  );
}

/** Drops empty optional fields so the exported JSON stays tidy (and schema-valid). */
function clean(e: SpaceEvent): SpaceEvent {
  const out: SpaceEvent = { ...e };
  if (!out.note) {
    delete out.note;
    delete out.octave;
  }
  if (!out.color) delete out.color;
  if (!out.shape) delete out.shape;
  if (!out.label || (!out.label.en && !out.label.es)) delete out.label;
  if (out.end <= out.start) out.end = round(out.start + 0.5);
  return out;
}
